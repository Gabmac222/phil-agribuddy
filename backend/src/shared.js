import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, connectAuthEmulator, EmailAuthProvider, indexedDBLocalPersistence,
  initializeAuth, linkWithCredential, onIdTokenChanged, reload, sendEmailVerification,
  sendPasswordResetEmail, signInAnonymously, signInWithEmailAndPassword, signOut
} from 'firebase/auth';
import {
  Bytes, collection, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getDocsFromServer, getFirestore, limit, onSnapshot,
  orderBy, query, runTransaction, serverTimestamp, setDoc, where
} from 'firebase/firestore';

const toMillis = value => value?.toMillis() || 0;
const row = snapshot => ({ ...snapshot.data({serverTimestamps: 'estimate'}), id: snapshot.id });
const jpegPrefix = 'data:image/jpeg;base64,';
const photoLimit = 48 * 1024;
const videoLimit = 750 * 1024;

function photoBytes(url) {
  if (url === undefined || url === null || url === '') return null;
  const invalid = () => new Error('Choose a JPEG preview of 48 KiB or less.');
  if (typeof url !== 'string' || !url.startsWith(jpegPrefix + '/9j/') ||
      url.length > jpegPrefix.length + 4 * Math.ceil(photoLimit / 3)) throw invalid();
  const encoded = url.slice(jpegPrefix.length);
  if (encoded.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw invalid();
  const bytes = Bytes.fromBase64String(encoded);
  const raw = bytes.toUint8Array();
  if (raw.length < 5 || raw.length > photoLimit || raw[raw.length-2] !== 255 || raw[raw.length-1] !== 217) throw invalid();
  return bytes;
}

function videoType(bytes) {
  if (bytes.length < 16 || bytes.length > videoLimit) return '';
  const header = String.fromCharCode(...bytes.subarray(0, 256));
  if (header.slice(4,8) === 'ftyp') return 'video/mp4';
  if (header.startsWith('\x1a\x45\xdf\xa3') && header.includes('webm',4)) return 'video/webm';
  return '';
}

async function prepareVideo(file) {
  if (!file) return null;
  const invalid = () => Object.assign(new Error('Choose an MP4 or WebM clip up to 750 KiB.'), {code:'invalid-video'});
  if (file.size < 16 || file.size > videoLimit) throw invalid();
  const raw = new Uint8Array(await file.arrayBuffer());
  const type = videoType(raw);
  if (!type) throw invalid();
  return {type, bytes:Bytes.fromUint8Array(raw)};
}

function validProfile(input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const place = typeof input?.place === 'string' ? input.place.trim() : '';
  if (!name || name.length > 60 || !place || place.length > 48 ||
      !['Farmer','Buyer','Seller','Investor','Transporter','Observer'].includes(input?.role)) {
    throw new Error('Enter a name, municipality, and market role.');
  }
  return {name, place, role:input.role};
}

function accountError(error) {
  switch (error?.code) {
    case 'auth/network-request-failed': case 'unavailable':
      return new Error('Check your connection and try again.');
    case 'auth/too-many-requests':
      return new Error('Too many requests. Wait a little before trying again.');
    case 'auth/invalid-email':
      return new Error('Enter a valid email address.');
    case 'auth/email-already-in-use': case 'auth/credential-already-in-use':
      return new Error('Registration could not be completed with these details. Try signing in or resetting your password.');
    case 'auth/invalid-credential': case 'auth/user-not-found': case 'auth/wrong-password': case 'auth/user-disabled':
      return new Error('Sign-in failed. Check your email and password.');
    case 'auth/weak-password': case 'auth/password-does-not-meet-requirements':
      return new Error('Choose a stronger password with at least 8 characters.');
    default:
      return new Error('The account request could not be completed. Please try again.');
  }
}

async function createSession(config, emulator, callbacks, reportReadError) {
  const app = initializeApp(config);
  const auth = initializeAuth(app, {persistence: [indexedDBLocalPersistence, browserLocalPersistence]});
  const db = getFirestore(app);
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true});
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);
  const memberUid = auth.currentUser.uid;
  const subscriptions = new Set();
  let active = true;
  let profile = null;
  const current = () => active && auth.currentUser?.uid === memberUid;
  const uid = () => current() ? memberUid : '';
  function user() {
    if (!current()) throw new Error('Your account changed. Reopen the market.');
    return auth.currentUser;
  }
  function account() {
    if (!current()) return null;
    const member = user();
    return {isAnonymous:member.isAnonymous, email:member.email || '', emailVerified:member.emailVerified, profile};
  }
  function changed() {
    if (!active) return;
    active = false;
    for (const stop of subscriptions) stop();
    subscriptions.clear();
    callbacks.onIdentityChange?.();
    callbacks.onThreads?.([]);
    callbacks.onListings?.([]);
    window.location.reload();
  }
  function observe(ref, next, fail, options = {}) {
    const stop = onSnapshot(ref, options, snapshot => {
      if (current()) next(snapshot);
    }, () => { if (current()) fail(); });
    subscriptions.add(stop);
    return () => { stop(); subscriptions.delete(stop); };
  }
  const profileRef = doc(db, 'farmbookProfiles', memberUid);
  let profileLoad;
  function loadProfile() {
    if (!profileLoad) {
      profileLoad = getDocFromServer(profileRef).then(initial => {
        user();
        profile = initial.data() || null;
        observe(profileRef, snapshot => {
          profile = snapshot.data() || null;
          callbacks.onAccount?.();
        }, reportReadError);
      }).catch(error => { profileLoad = undefined; throw error; });
    }
    return profileLoad;
  }
  subscriptions.add(onIdTokenChanged(auth, member => {
    if (member?.uid !== memberUid) { changed(); return; }
    if (!current()) return;
    callbacks.onAccount?.();
    if (!member.isAnonymous) loadProfile().catch(reportReadError);
  }));
  if (!user().isAnonymous) await loadProfile();
  const listings = collection(db, 'farmbookListings');
  const threads = collection(db, 'farmbookThreads');
  const proRef = doc(db, 'farmbookProPlans', memberUid);

  async function readFarmPro() {
    user();
    const status = (await getDocFromServer(proRef)).data()?.status;
    user();
    if (status !== 'active') return {status};
    const owned = await getDocsFromServer(query(listings, where('ownerUid', '==', memberUid)));
    user();
    return {status, listings:owned.docs.map(row)};
  }

  function requestFarmPro() {
    user();
    return runTransaction(db, async tx => {
      const plan = await tx.get(proRef);
      user();
      if (plan.exists()) return plan.data().status;
      tx.set(proRef, {status:'requested', requestedAt:serverTimestamp()});
      return 'requested';
    });
  }

  // Wait for a server-confirmed read before enabling shared writes.
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      stop();
      reject(new Error('Shared market connection timed out.'));
    }, 18000);
    const stop = observe(query(listings, orderBy('createdAt', 'desc'), limit(125)), snapshot => {
      callbacks.onListings?.(snapshot.docs.map(row));
      if (!snapshot.metadata.fromCache) { clearTimeout(timeout); resolve(); }
    }, () => { clearTimeout(timeout); stop(); reportReadError(); reject(new Error('Unable to read listings.')); }, {includeMetadataChanges:true});
  });
  observe(query(threads, where('members','array-contains',memberUid)), snapshot => {
    const list = snapshot.docs.map(thread => {
      const value = row(thread);
      return {...value, updatedAt: toMillis(value.updatedAt)};
    });
    callbacks.onThreads?.(list.sort((a,b) => b.updatedAt - a.updatedAt));
  }, reportReadError);

  async function createListing(item, photoDataUrl, videoFile) {
    user();
    if (!/^post-[A-Za-z0-9-]{1,70}$/.test(item.id)) throw new Error('Invalid listing ID.');
    const photo = photoBytes(photoDataUrl), video = await prepareVideo(videoFile);
    const ownerUid = user().uid;
    if (video && item.video) throw new Error('Choose a video upload or a link.');
    const ref = doc(listings, item.id);
    const preview = doc(ref, 'photos', 'preview');
    const clip = doc(ref, 'videos', 'clip');
    const fields = Object.fromEntries(['title','category','kind','price','unit','quantity','place','person','role','image','detail'].map(key => [key, item[key] ?? '']));
    for (const key of ['video','destination']) {
      if (item[key]) fields[key] = item[key];
    }
    return runTransaction(db, async tx => {
      const existing = await tx.get(ref);
      if (existing.exists()) {
        const previous = existing.data();
        if (previous.ownerUid !== ownerUid || (previous.hasPhoto === true) !== Boolean(photo) ||
            (previous.hasVideo === true) !== Boolean(video) ||
            Object.keys(fields).some(key => fields[key] !== previous[key]) ||
            item.transport !== previous.transport ||
            item.retail?.shop !== previous.retail?.shop || item.retail?.pickup !== previous.retail?.pickup) {
          throw new Error('A different listing already uses this ID.');
        }
        if (photo && !(await tx.get(preview)).data()?.jpeg?.isEqual(photo)) {
          throw new Error('A different photo already uses this listing ID.');
        }
        if (video) {
          const stored = (await tx.get(clip)).data();
          if (stored?.type !== video.type || !stored?.bytes?.isEqual(video.bytes)) {
            throw new Error('A different video already uses this listing ID.');
          }
        }
      } else {
        const data = {...fields, ownerUid, createdAt:serverTimestamp()};
        if (item.transport) data.transport = item.transport;
        if (item.retail) data.retail = {shop:item.retail.shop, pickup:item.retail.pickup};
        if (photo) {
          data.hasPhoto = true;
          tx.set(preview, {jpeg:photo});
        }
        if (video) {
          data.hasVideo = true;
          tx.set(clip, video);
        }
        tx.set(ref, data);
      }
      return ref.id;
    });
  }

  async function readListingPhoto(id) {
    user();
    if (!/^post-[A-Za-z0-9-]{1,70}$/.test(id)) return null;
    const snapshot = await getDocFromServer(doc(listings, id, 'photos', 'preview'));
    user();
    const jpeg = snapshot.data()?.jpeg;
    return jpeg instanceof Bytes ? jpegPrefix + jpeg.toBase64() : null;
  }

  async function readListingVideo(id) {
    user();
    if (!/^post-[A-Za-z0-9-]{1,70}$/.test(id)) return null;
    const snapshot = await getDocFromServer(doc(listings, id, 'videos', 'clip'));
    user();
    const clip = snapshot.data();
    if (!(clip?.bytes instanceof Bytes)) return null;
    const type = videoType(clip.bytes.toUint8Array());
    if (!type || type !== clip.type) return null;
    return `data:${clip.type};base64,${clip.bytes.toBase64()}`;
  }

  async function setAvailability(item, available) {
    const ref = doc(listings, item.id);
    await runTransaction(db, async tx => {
      const listing = await tx.get(ref);
      if (!listing.exists() || listing.data().ownerUid !== uid()) throw new Error('Only the author may change this listing.');
      if (Boolean(listing.data().closed) === !available) return;
      tx.update(ref, {closed: !available});
    });
  }

  async function openThread(item, buyerName) {
    if (!item.ownerUid || item.ownerUid === uid()) throw new Error('Choose another member’s listing.');
    const ref = doc(threads, item.id + '~' + uid());
    return runTransaction(db, async tx => {
      const existing = await tx.get(ref);
      if (existing.exists()) {
        const value = row(existing);
        return {...value, updatedAt: toMillis(value.updatedAt)};
      }
      const value = {listingId:item.id, title:item.title, ownerUid:item.ownerUid, ownerName:item.person,
        buyerUid:uid(), buyerName, members:[item.ownerUid, uid()]};
      tx.set(ref, {...value, updatedAt:serverTimestamp()});
      return {id:ref.id, ...value, updatedAt:Date.now()};
    });
  }
  function watchMessages(id, onMessages, onError) {
    const recent = query(collection(threads, id, 'messages'), orderBy('sentAt','desc'), limit(200));
    return observe(recent, snapshot => {
      const messages = snapshot.docs.map(message => {
        const value = row(message);
        return {id:value.id, senderUid:value.senderUid, text:value.text, time:toMillis(value.sentAt)};
      });
      onMessages(messages.reverse());
    }, () => onError?.(new Error('Unable to load this conversation.')));
  }
  async function sendMessage(id, text) {
    const cleaned = String(text).trim();
    if (!cleaned || cleaned.length > 1000) throw new Error('Enter a message of up to 1,000 characters.');
    const ref = doc(threads, id);
    const message = doc(collection(ref, 'messages'));
    await runTransaction(db, async tx => {
      const existing = await tx.get(message);
      if (existing.exists()) return;
      tx.set(message, {text:cleaned, senderUid:uid(), sentAt:serverTimestamp()});
      tx.update(ref, {updatedAt:serverTimestamp()});
    });
  }
  function watchListingAvailability(id, next, fail) {
    return observe(doc(listings,id), snapshot => {
      const listing = snapshot.data();
      next(Boolean(listing && !listing.closed), listing);
    }, fail);
  }
  function watchDeal(id, next, fail) {
    return observe(doc(threads,id), snapshot => next(snapshot.data()?.deal), fail);
  }
  function updateDeal(id, resolve) {
    const ref = doc(threads, id);
    return runTransaction(db, async tx => {
      const currentThread = (await tx.get(ref)).data();
      if (!currentThread?.members.includes(user().uid)) throw new Error('Conversation unavailable.');
      tx.update(ref, {deal:resolve(currentThread.deal), updatedAt:serverTimestamp()});
    });
  }
  function proposeDeal(threadId, terms) {
    const id = crypto.randomUUID();
    return updateDeal(threadId, previous => {
      if (['pending','accepted'].includes(previous?.status)) throw new Error('The existing offer is still active.');
      return {...terms, id, by:user().uid, status:'pending'};
    });
  }
  function respondDeal(threadId, id, status) {
    return updateDeal(threadId, previous => {
      const own = previous?.by === user().uid;
      const allowed = own ? ['withdrawn'] : ['accepted','declined'];
      if (previous?.id !== id || previous.status !== 'pending' || !allowed.includes(status)) {
        throw new Error('This offer changed.');
      }
      return {...previous,status};
    });
  }
  function advanceDelivery(threadId, dealId, status) {
    const ref = doc(threads, threadId);
    const stages = ['scheduled', 'picked-up', 'in-transit', 'delivered'];
    return runTransaction(db, async tx => {
      const member = user();
      const chat = (await tx.get(ref)).data();
      const deal = chat?.deal;
      if (!chat?.members.includes(member.uid) || deal?.status !== 'accepted' || deal.id !== dealId) {
        throw new Error('An accepted hauling deal is required.');
      }
      const listing = (await tx.get(doc(listings, chat.listingId))).data();
      const transporter = listing?.kind === 'Selling' ? chat.ownerUid === member.uid :
        listing?.kind === 'Looking for' && chat.buyerUid === member.uid && profile?.role === 'Transporter';
      if (listing?.category !== 'Logistics' || !transporter || member.isAnonymous || !profile || profile.role === 'Observer') {
        throw new Error('Only the transporter may update this delivery.');
      }
      const previous = deal.delivery?.status;
      if (previous === status) return;
      const next = stages[stages.indexOf(previous) + 1];
      if (!next || status !== next) throw new Error('Delivery status has changed.');
      tx.update(ref, {'deal.delivery':{status, updatedAt:serverTimestamp()}, updatedAt:serverTimestamp()});
    });
  }
  const posts = collection(db, 'buddyPosts');
  const activity = postId => collection(posts, postId, 'activity');
  const reviews = farmerUid => collection(db, 'buddyFarmerRatings', farmerUid, 'reviews');
  const observeRows = (ref, onRows, fail) => observe(ref, snapshot => {
    onRows(snapshot.docs.map(snap => {
      const value = row(snap);
      return {...value, time:toMillis(value.createdAt)};
    }));
  }, fail);

  function publishCommunity(post) {
    return setDoc(doc(posts), {...post, authorUid:user().uid, createdAt:serverTimestamp()});
  }
  function communityActivity(postId, note, liked) {
    const authorUid = user().uid;
    const ref = activity(postId);
    if (note.kind === 'like') {
      const reaction = doc(ref, 'like-' + authorUid);
      return liked ? setDoc(reaction, {kind:'like', authorUid}) : deleteDoc(reaction);
    }
    return setDoc(doc(ref), {...note, authorUid, createdAt:serverTimestamp()});
  }
  function saveReview(farmerUid, threadId, rating) {
    return setDoc(doc(reviews(farmerUid), user().uid), {...rating, threadId, createdAt:serverTimestamp()});
  }

  async function saveProfile(input) {
    const member = user();
    if (member.isAnonymous) throw new Error('Register to save a profile across devices.');
    const data = validProfile(input);
    try {
      await runTransaction(db, async tx => { user(); tx.set(profileRef, data); });
      await loadProfile();
      user();
      profile = data;
      callbacks.onAccount?.();
    } catch (error) { throw accountError(error); }
  }

  async function register(email, password, input) {
    const member = user();
    if (!member.isAnonymous) throw new Error('This session already has an account.');
    const data = validProfile(input);
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      throw new Error('Use 8 to 128 characters for your password.');
    }
    try {
      const credential = EmailAuthProvider.credential(email.trim(), password);
      await linkWithCredential(member, credential);
    } catch (error) { throw accountError(error); }
    // Linking is already committed. Report optional follow-up failures independently
    // so a network interruption never invites the user to create a second account.
    const [saved, sent] = await Promise.allSettled([saveProfile(data), sendVerification()]);
    callbacks.onAccount?.();
    return {profileSaved:saved.status === 'fulfilled', verificationSent:sent.status === 'fulfilled'};
  }
  async function signIn(email, password) {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!current()) changed();
    } catch (error) { throw accountError(error); }
  }
  async function logout() {
    try { await signOut(auth); changed(); }
    catch (error) { throw accountError(error); }
  }
  async function sendVerification() {
    const member = user();
    if (member.isAnonymous) throw new Error('Register before requesting a verification email.');
    if (member.emailVerified) return;
    try { await sendEmailVerification(member); }
    catch (error) { throw accountError(error); }
  }
  async function refreshVerification() {
    const member = user();
    try {
      await reload(member);
      await member.getIdToken(true);
      callbacks.onAccount?.();
      return user().emailVerified;
    } catch (error) { throw accountError(error); }
  }
  async function resetPassword(email) {
    try { await sendPasswordResetEmail(auth, email.trim()); }
    catch (error) {
      if (error.code !== 'auth/user-not-found' && error.code !== 'auth/user-disabled') throw accountError(error);
    }
  }
  return {
    uid, account, register, signIn, logout, sendVerification, refreshVerification, resetPassword, saveProfile, readFarmPro, requestFarmPro,
    createListing, readListingPhoto, readListingVideo, setAvailability, openThread, watchMessages, sendMessage,
    publishCommunity, communityActivity, saveReview, watchListingAvailability, watchDeal, proposeDeal, respondDeal, advanceDelivery,
    watchCommunity: (next, fail) => observeRows(query(posts, orderBy('createdAt','desc'), limit(60)), next, fail),
    watchCommunityActivity: (postId, next, fail) => observeRows(activity(postId), next, fail),
    watchReviews: (farmerUid, next, fail) => observeRows(reviews(farmerUid), next, fail)
  };
}
window.createFarmbookSession = createSession;
