import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  getAuth, signInAnonymously, connectAuthEmulator, EmailAuthProvider, linkWithCredential,
  signInWithEmailAndPassword, sendEmailVerification, applyActionCode, reload, signOut,
  sendPasswordResetEmail, verifyPasswordResetCode, confirmPasswordReset
} from 'firebase/auth';
import { Bytes, getFirestore, setLogLevel, connectFirestoreEmulator, setDoc, updateDoc, deleteDoc, getDoc, getDocs, query, collection, doc, serverTimestamp, where, writeBatch } from 'firebase/firestore';

setLogLevel('silent');

test('two members can negotiate a shared listing and keep messages private', async t => {
  const clients = [];
  async function client(name, signIn=true) {
    const app = initializeApp({projectId:'demo-phil-agribuddy', apiKey:'demo-phil-agribuddy-emulator-key'}, name);
    clients.push(app);
    const auth = getAuth(app);
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings:true});
    const db = getFirestore(app);
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    if (signIn) await signInAnonymously(auth);
    return {db, auth, uid:auth.currentUser?.uid};
  }
  t.after(async () => { await Promise.all(clients.map(deleteApp)); });
  const [owner,buyer,other,guest] = await Promise.all([client('owner'),client('buyer'),client('other'),client('guest',false)]);
  const id = 'post-' + crypto.randomUUID();
  const path = 'farmbookListings/' + id;
  const listing = {title:'Ube', category:'Crops', kind:'Selling', price:50, unit:'kg', quantity:'2 kg', place:'Bayambang', person:'Test grower', role:'Farmer', image:'', detail:'', ownerUid:owner.uid, createdAt:serverTimestamp()};
  await setDoc(doc(owner.db,path),listing);
  await t.test('one bounded JPEG is published atomically, readable by members, and immutable', async () => {
    const denied = {code:'permission-denied'};
    const newPath = () => 'farmbookListings/post-' + crypto.randomUUID();
    const previewPath = root => root + '/photos/preview';
    const buffer = new Uint8Array(48 * 1024);
    buffer.set([255,216,255,224]);
    buffer.set([255,217],buffer.length-2);
    const jpeg = Bytes.fromUint8Array(buffer);
    function publish(db, root, metadata, photo) {
      const batch = writeBatch(db);
      batch.set(doc(db,root), metadata);
      batch.set(doc(db,previewPath(root)), photo);
      return batch.commit();
    }
    const metadata = {...listing,hasPhoto:true};
    const withPhoto = newPath();
    await publish(owner.db,withPhoto,metadata,{jpeg});
    assert.equal((await getDoc(doc(buyer.db,previewPath(withPhoto)))).data().jpeg.isEqual(jpeg),true);
    const feedItem = (await getDoc(doc(buyer.db,withPhoto))).data();
    assert.equal(feedItem.hasPhoto,true);
    assert.equal('jpeg' in feedItem,false);
    await updateDoc(doc(owner.db,withPhoto),{closed:true});
    assert.equal((await getDoc(doc(buyer.db,previewPath(path)))).exists(),false);
    await assert.rejects(getDoc(doc(guest.db,previewPath(withPhoto))),denied);
    await assert.rejects(getDocs(collection(buyer.db,withPhoto,'photos')),denied);
    for (const db of [owner.db,other.db]) {
      await assert.rejects(updateDoc(doc(db,previewPath(withPhoto)),{jpeg:Bytes.fromUint8Array(buffer.slice(0,20))}),denied);
      await assert.rejects(deleteDoc(doc(db,previewPath(withPhoto))),denied);
    }
    await assert.rejects(setDoc(doc(owner.db,withPhoto,'photos','original'),{jpeg}),denied);
    await assert.rejects(updateDoc(doc(owner.db,path),{hasPhoto:true}),denied);
    await assert.rejects(setDoc(doc(owner.db,previewPath(path)),{jpeg}),denied);
    await assert.rejects(setDoc(doc(owner.db,previewPath(newPath())),{jpeg}),denied);
    await assert.rejects(setDoc(doc(owner.db,newPath()),metadata),denied);
    await assert.rejects(setDoc(doc(owner.db,newPath()),{...listing,hasPhoto:false}),denied);
    const oversize = new Uint8Array(buffer.length+1);
    oversize.set(buffer);
    for (const [db, record, photo] of [
      [other.db, metadata, {jpeg}],
      [guest.db, metadata, {jpeg}],
      [owner.db, listing, {jpeg}],
      [owner.db, metadata, {jpeg, extra:true}],
      [owner.db, metadata, {jpeg:'invalid'}],
      [owner.db, metadata, {jpeg:Bytes.fromUint8Array(new Uint8Array(8))}],
      [owner.db, metadata, {jpeg:Bytes.fromUint8Array(buffer.slice(0,20))}],
      [owner.db, metadata, {jpeg:Bytes.fromUint8Array(oversize)}],
    ]) {
      const rejected = newPath();
      await assert.rejects(publish(db,rejected,record,photo),denied);
      assert.equal((await getDoc(doc(buyer.db,rejected))).exists(),false);
      assert.equal((await getDoc(doc(buyer.db,previewPath(rejected)))).exists(),false);
    }
  });
  const retailId='post-'+crypto.randomUUID();
  const retailPath='farmbookListings/'+retailId;
  const shop={shop:'Sample grower stall',pickup:'Market pickup counter'};
  await setDoc(doc(owner.db,retailPath),{...listing,retail:shop});
  assert.deepEqual((await getDoc(doc(buyer.db,retailPath))).data().retail,shop);
  const invalidRetail=doc(owner.db,'farmbookListings','post-'+crypto.randomUUID());
  for (const bad of [{retail:{shop:'Stall'}},{retail:{...shop,pickup:''}},{role:'Buyer'},{kind:'Buying'},{unit:'loan'},{transport:'delivery'}]) {
    await assert.rejects(setDoc(invalidRetail,{...listing,retail:shop,...bad}),{code:'permission-denied'});
  }
  const transportListing = 'farmbookListings/post-' + crypto.randomUUID();
  await assert.rejects(setDoc(doc(owner.db,transportListing),{...listing,transport:'other'}),{code:'permission-denied'});
  await setDoc(doc(owner.db,transportListing),{...listing,transport:'both'});
  assert.equal((await getDoc(doc(buyer.db,transportListing))).data().transport,'both');
  assert.equal((await getDoc(doc(buyer.db,path))).data().title, 'Ube');
  await assert.rejects(getDoc(doc(guest.db,path)), {code:'permission-denied'});
  await assert.rejects(setDoc(doc(other.db,path), {...listing,price:1}), {code:'permission-denied'});
  const threadId = id + '~' + buyer.uid, threadPath = 'farmbookThreads/' + threadId;
  assert.equal((await getDoc(doc(buyer.db,threadPath))).exists(),false);
  const thread = {listingId:id, title:'Ube', ownerUid:owner.uid, ownerName:'Test grower', buyerUid:buyer.uid, buyerName:'Test buyer', members:[owner.uid,buyer.uid], updatedAt:serverTimestamp()};
  await setDoc(doc(buyer.db,threadPath),thread);
  await updateDoc(doc(owner.db,path),{closed:true});
  await assert.rejects(updateDoc(doc(other.db,path),{closed:false}), {code:'permission-denied'});
  await assert.rejects(updateDoc(doc(owner.db,path),{price:1}), {code:'permission-denied'});
  const secondThread = {...thread, buyerUid:other.uid, buyerName:'Second buyer', members:[owner.uid,other.uid]};
  await assert.rejects(setDoc(doc(other.db,'farmbookThreads',id+'~'+other.uid),secondThread), {code:'permission-denied'});
  const messagePath = threadPath + '/messages/check';
  await setDoc(doc(buyer.db,messagePath),{senderUid:buyer.uid,text:'Pwede ba ang pickup?',sentAt:serverTimestamp()});
  assert.equal((await getDoc(doc(owner.db,messagePath))).data().text,'Pwede ba ang pickup?');
  await setDoc(doc(owner.db,threadPath,'messages','reply'),{senderUid:owner.uid,text:'Oo, bukas.',sentAt:serverTimestamp()});
  assert.equal((await getDocs(collection(buyer.db,threadPath,'messages'))).size,2);
  await updateDoc(doc(owner.db,path),{closed:false});
  assert.equal((await getDoc(doc(buyer.db,path))).data().closed,false);
  assert.equal((await getDocs(query(collection(owner.db,'farmbookThreads'),where('members','array-contains',owner.uid)))).size,1);
  await assert.rejects(getDoc(doc(other.db,messagePath)), {code:'permission-denied'});
  await assert.rejects(setDoc(doc(other.db,threadPath,'messages','third'),{senderUid:other.uid,text:'Hello',sentAt:serverTimestamp()}), {code:'permission-denied'});
  await t.test('community, hauling, observer permissions and one rating per buyer', async () => {
    const denied = {code:'permission-denied'};
    const postPath = 'buddyPosts/' + crypto.randomUUID();
    const post = {authorUid:owner.uid,name:'Test grower',body:'Farm update',video:'https://youtu.be/aqz-KE-bpKQ',createdAt:serverTimestamp()};
    await setDoc(doc(owner.db,postPath),post);
    assert.equal((await getDoc(doc(buyer.db,postPath))).data().video,post.video);
    await assert.rejects(getDoc(doc(guest.db,postPath)),denied);
    const likePath = postPath+'/activity/like-'+buyer.uid;
    await setDoc(doc(buyer.db,likePath),{kind:'like',authorUid:buyer.uid});
    await assert.rejects(deleteDoc(doc(other.db,likePath)),denied);
    await deleteDoc(doc(buyer.db,likePath));
    const comment = {kind:'comment',authorUid:buyer.uid,name:'Test buyer',body:'Thanks!',createdAt:serverTimestamp()};
    await setDoc(doc(buyer.db,postPath,'activity','comment'),comment);

    const hauling = {...listing,title:'Farm hauling',category:'Logistics',role:'Transporter',unit:'trip',destination:'Urdaneta'};
    const route = doc(owner.db,'farmbookListings','post-'+crypto.randomUUID());
    await assert.rejects(setDoc(route,{...hauling,destination:''}),denied);
    await setDoc(route,hauling);
    assert.equal((await getDoc(doc(buyer.db,route.path))).data().destination,'Urdaneta');

    const reviewPath = ['buddyFarmerRatings',owner.uid,'reviews',buyer.uid];
    const review = {stars:5,name:'Test buyer',body:'On time.',threadId,createdAt:serverTimestamp()};
    await assert.rejects(setDoc(doc(buyer.db,...reviewPath),review),denied);
    await linkWithCredential(buyer.auth.currentUser,EmailAuthProvider.credential(crypto.randomUUID()+'@example.invalid',crypto.randomUUID()));
    await buyer.auth.currentUser.getIdToken(true);
    await assert.rejects(setDoc(doc(buyer.db,...reviewPath),review),denied);
    const makeOffer = () => ({id:crypto.randomUUID(),by:buyer.uid,status:'pending',quantity:'2 kg',totalCents:10000,arrangement:'Pickup at the market.'});
    const first = makeOffer();
    const deal = (db, terms) => updateDoc(doc(db,threadPath),{deal:terms,updatedAt:serverTimestamp()});
    await assert.rejects(deal(other.db,first),denied);
    await assert.rejects(deal(buyer.db,{...first,totalCents:100.5}),denied);
    await assert.rejects(deal(buyer.db,first),denied);
    await setDoc(doc(buyer.db,'farmbookProfiles',buyer.uid),{name:'Test buyer',place:'Bayambang',role:'Buyer'});
    await deal(buyer.db,first);
    await assert.rejects(deal(buyer.db,{...first,status:'accepted'}),denied);
    await assert.rejects(deal(buyer.db,makeOffer()),denied);
    await deal(buyer.db,{...first,status:'withdrawn'});
    const revised = makeOffer();
    await deal(buyer.db,revised);
    await linkWithCredential(owner.auth.currentUser,EmailAuthProvider.credential(crypto.randomUUID()+'@example.invalid',crypto.randomUUID()));
    await owner.auth.currentUser.getIdToken(true);
    await assert.rejects(deal(owner.db,{...revised,status:'accepted'}),denied);
    await setDoc(doc(owner.db,'farmbookProfiles',owner.uid),{name:'Test seller',place:'Bayambang',role:'Farmer'});
    await assert.rejects(deal(owner.db,{...revised,status:'accepted',totalCents:1}),denied);
    await updateDoc(doc(owner.db,path),{closed:true});
    await assert.rejects(deal(owner.db,{...revised,status:'accepted'}),denied);
    await updateDoc(doc(owner.db,path),{closed:false});
    await deal(owner.db,{...revised,status:'accepted'});
    await assert.rejects(deal(owner.db,{...revised,status:'declined'}),denied);
    await assert.rejects(deal(buyer.db,makeOffer()),denied);
    assert.equal((await getDoc(doc(buyer.db,threadPath))).data().deal.status,'accepted');
    await assert.rejects(setDoc(doc(buyer.db,...reviewPath),{...review,threadId:'missing'}),denied);
    await assert.rejects(setDoc(doc(buyer.db,...reviewPath),{...review,stars:6}),denied);
    await setDoc(doc(buyer.db,...reviewPath),review);
    await setDoc(doc(buyer.db,...reviewPath),{...review,stars:4});
    assert.equal((await getDocs(collection(owner.db,'buddyFarmerRatings',owner.uid,'reviews'))).size,1);
    assert.equal((await getDoc(doc(owner.db,...reviewPath))).data().stars,4);

    await setDoc(doc(buyer.db,'farmbookProfiles',buyer.uid),{name:'Test observer',place:'Bayambang',role:'Observer'});
    assert.equal((await getDoc(doc(buyer.db,postPath))).exists(),true);
    await assert.rejects(setDoc(doc(buyer.db,postPath,'activity','observer'),comment),denied);
    await assert.rejects(setDoc(doc(buyer.db,...reviewPath),review),denied);
  });
});

test('guest upgrade, verification, private profiles and password recovery across devices', async t => {
  const clients = [];
  function client() {
    const app = initializeApp({projectId:'demo-phil-agribuddy',apiKey:'demo-phil-agribuddy-emulator-key'}, crypto.randomUUID());
    clients.push(app);
    const auth = getAuth(app);
    connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
    const db = getFirestore(app);
    connectFirestoreEmulator(db,'127.0.0.1',8080);
    return {auth,db};
  }
  t.after(async () => { await Promise.all(clients.map(deleteApp)); });
  const owner = client(), other = client(), secondDevice = client();
  await Promise.all([signInAnonymously(owner.auth), signInAnonymously(other.auth)]);
  const {uid} = owner.auth.currentUser;
  const id = 'post-' + crypto.randomUUID();
  const listing = doc(owner.db,'farmbookListings',id);
  const request = {ownerUid:uid,title:'Need bigas',kind:'Buying',category:'Crops',role:'Transporter',price:60,unit:'kg',quantity:'100 kg',place:'Quezon City',person:'Test buyer',detail:'',image:'',createdAt:serverTimestamp()};
  await setDoc(listing, request);
  assert.equal((await getDoc(doc(other.db,'farmbookListings',id))).data().role,'Transporter');
  const invalidListing = doc(owner.db,'farmbookListings','post-'+crypto.randomUUID());
  await assert.rejects(setDoc(invalidListing,{...request,kind:'Selling'}),{code:'permission-denied'});
  const email = crypto.randomUUID()+'@example.invalid';
  const password = crypto.randomUUID();
  const newPassword = crypto.randomUUID();
  await linkWithCredential(owner.auth.currentUser,EmailAuthProvider.credential(email,password));
  assert.equal(owner.auth.currentUser.uid,uid);
  assert.equal(owner.auth.currentUser.isAnonymous,false);
  const profile = {name:'Test buyer',place:'Quezon City',role:'Transporter'};
  const profilePath = 'farmbookProfiles/'+uid;
  await setDoc(doc(owner.db,profilePath),profile);
  await assert.rejects(getDoc(doc(other.db,profilePath)),{code:'permission-denied'});
  await assert.rejects(setDoc(doc(other.db,profilePath),profile),{code:'permission-denied'});
  await assert.rejects(getDocs(collection(owner.db,'farmbookProfiles')),{code:'permission-denied'});
  await assert.rejects(updateDoc(doc(owner.db,profilePath),{role:'Administrator'}),{code:'permission-denied'});
  await assert.rejects(updateDoc(doc(owner.db,profilePath),{email}),{code:'permission-denied'});
  await assert.rejects(updateDoc(doc(owner.db,profilePath),{place:'x'.repeat(49)}),{code:'permission-denied'});
  // The emulator intercepts both email types. Only read the codes in process memory.
  async function localCode(type) {
    const response = await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-phil-agribuddy/oobCodes');
    assert.equal(response.status,200);
    const data = await response.json();
    const action = data.oobCodes.find(row => row.email === email && row.requestType === type);
    assert.ok(action,'Expected a local email action');
    return action.oobCode;
  }
  await sendEmailVerification(owner.auth.currentUser);
  await applyActionCode(owner.auth,await localCode('VERIFY_EMAIL'));
  await reload(owner.auth.currentUser);
  assert.equal(owner.auth.currentUser.emailVerified,true);
  await signOut(owner.auth);
  await sendPasswordResetEmail(secondDevice.auth,email);
  const code = await localCode('PASSWORD_RESET');
  assert.equal(await verifyPasswordResetCode(secondDevice.auth,code),email);
  await confirmPasswordReset(secondDevice.auth,code,newPassword);
  await assert.rejects(signInWithEmailAndPassword(secondDevice.auth,email,password));
  await signInWithEmailAndPassword(secondDevice.auth,email,newPassword);
  assert.equal(secondDevice.auth.currentUser.uid,uid);
  assert.deepEqual((await getDoc(doc(secondDevice.db,profilePath))).data(),profile);
  await updateDoc(doc(secondDevice.db,'farmbookListings',id),{closed:true});
  assert.equal((await getDoc(doc(secondDevice.db,'farmbookListings',id))).data().closed,true);
});
