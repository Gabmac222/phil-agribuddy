// Run against the release containing this dated PSA observation. Requires Playwright with
// Chromium, FFmpeg, the local Farmbook preview and Auth/Firestore emulators for demo-farmbook.
// FARMBOOK_PREVIEW=http://127.0.0.1:4187 NODE_PATH=path/to/node_modules node scripts/capture-demo.cjs
const assert = require('node:assert/strict');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const {performance} = require('node:perf_hooks');
const {mkdtemp, mkdir, writeFile, rename, rm, copyFile} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');

const exec = promisify(execFile);
const wait = ms=>new Promise(resolve=>setTimeout(resolve,Math.max(0,ms)));
const root = path.resolve(__dirname,'../..');
const out = path.join(root,'farmbook-ad/public/demo');
const preview = new URL(process.env.FARMBOOK_PREVIEW || 'http://127.0.0.1:4173/');
assert.equal(preview.hostname,'127.0.0.1');
const savedPrices = require(path.join(root,'farmbook/price-snapshot.js'));
const knownPeriod = savedPrices.observations.find(r=>r.area==='Pangasinan' && r.commodity==='palay' && r.priceType==='farmgate');
assert.equal(knownPeriod.price,24.72,'The advertised value and observation period must match the bundled official record.');
assert.equal(knownPeriod.periodEnd,'2026-10-31');

async function actor(browser, role, name, place) {
  const ctx = await browser.newContext({viewport:{width:390,height:720},deviceScaleFactor:2,isMobile:true,hasTouch:true,
    locale:'en-PH',timezoneId:'Asia/Manila',reducedMotion:'no-preference'});
  // Use the dated official data in this build, even when reproducing offline.
  await ctx.route('**/*',route=>{
    const url = new URL(route.request().url());
    if (url.hostname==='127.0.0.1') return route.continue();
    if (url.href==='https://gabmac222.github.io/phil-agribuddy/api/v1/prices.json') {
      return route.fulfill({json:savedPrices,headers:{'Access-Control-Allow-Origin':'*'}});
    }
    return route.abort();
  });
  await ctx.addInitScript(({role,name,place})=>{
    localStorage.setItem('farmbook.connection','emulator');
    localStorage.setItem('farmbook.welcomeSeen','true');
    localStorage.setItem('farmbook.role',JSON.stringify(role));
    localStorage.setItem('farmbook.profile',JSON.stringify({name,place}));
  },{role,name,place});
  const page=await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.setFixedTime(new Date(savedPrices.checkedAt));
  await page.goto(preview.href);
  await page.waitForFunction(()=>document.querySelector('#market-connection')?.textContent==='Local test market');
  await page.evaluate(()=>document.fonts.ready);
  assert.match(await page.locator('#role-pill').innerText(),new RegExp(role));
  return page;
}

// Add just the tap indicator. Every screen, price, photo and message is rendered by Farmbook.
async function tap(target, action) {
  await target.scrollIntoViewIfNeeded();
  await target.evaluate(el=>{
    const rect=el.getBoundingClientRect(), marker=document.createElement('span');
    const x=rect.x+Math.min(rect.width*.78,rect.width-14), y=rect.y+rect.height/2;
    Object.assign(marker.style,{position:'fixed',left:(x-13)+'px',top:(y-13)+'px',width:'26px',height:'26px',
      borderRadius:'50%',border:'2px solid #187448',background:'rgba(187,255,176,.58)',boxShadow:'0 0 0 2px #fff',
      zIndex:'2147483647',pointerEvents:'none',boxSizing:'border-box'});
    (el.closest('dialog') || document.body).append(marker);
    const a=marker.animate([{transform:'scale(.66)',opacity:1},{transform:'scale(1.45)',opacity:0}],{duration:530});
    a.onfinish=()=>marker.remove();
  });
  await wait(155);
  if (action) await action(); else await target.click();
}
async function frameElement(el, top=115, smooth=false) {
  await el.evaluate((node,opts)=>{window.scrollBy({top:node.getBoundingClientRect().top-opts.top,behavior:opts.smooth?'smooth':'instant'});},{top,smooth});
  if (smooth) await wait(470);
}
async function enter(field, value, delay=58) {
  await tap(field);
  await field.selectText();
  await field.pressSequentially(value,{delay});
}
async function record(page, name, seconds, script) {
  const work=await mkdtemp(path.join(tmpdir(),'farmbook-demo-'));
  let finished=false;
  const stamps=[];
  const start=performance.now();
  const at=t=>wait(start+t*1000-performance.now());
  // Sample Chrome at full device resolution and retain its actual frame timing.
  const capture=(async()=>{
    while (!finished || stamps.length<2) {
      const time=performance.now()-start;
      const data=await page.screenshot({type:'jpeg',quality:91,scale:'device',timeout:8000});
      const file=String(stamps.length).padStart(4,'0')+'.jpg';
      await writeFile(path.join(work,file),data);
      stamps.push({file,time:Math.max(0,time)});
      await wait(1000/25-(performance.now()-start-time));
    }
  })();
  try {
    await script(at);
    await at(seconds);
  } catch (error) {
    finished=true;
    await capture.finally(()=>rm(work,{recursive:true,force:true}));
    throw error;
  }
  finished=true;
  try {
    await capture;
    const manifest=[];
    for(let i=0;i<stamps.length;i++){
      const stop=stamps[i+1]?.time ?? seconds*1000;
      const duration=(Math.min(stop,seconds*1000)-(i?stamps[i].time:0))/1000;
      if(duration<=0)break;
      manifest.push('file '+stamps[i].file,'duration '+duration.toFixed(5));
    }
    manifest.push('file '+stamps.at(-1).file);
    await writeFile(path.join(work,'frames.txt'),manifest.join('\n')+'\n');
    const file=path.join(work,name+'.mp4');
    await exec('ffmpeg',['-v','error','-nostdin','-f','concat','-safe','0','-i',path.join(work,'frames.txt'),'-an','-vf','fps=30,format=yuv420p','-t',String(seconds),'-c:v','libx264','-preset','fast','-crf','16','-movflags','+faststart',file]);
    const probe=await exec('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height,nb_frames','-of','json',file]);
    const stream=JSON.parse(probe.stdout).streams[0];
    assert.deepEqual([stream.width,stream.height,Number(stream.nb_frames)],[780,1440,seconds*30]);
    const temp=path.join(out,name+'.new.mp4');
    await copyFile(file,temp);
    await rename(temp,path.join(out,name+'.mp4'));
    console.log(name+' captured: '+seconds+'s, '+stamps.length+' source frames.');
  } finally {await rm(work,{recursive:true,force:true});}
}

async function main(){
  await mkdir(out,{recursive:true});
  const browser=await chromium.launch();
  try {
    const [farmer,buyer]=await Promise.all([actor(browser,'Farmer','John Misa','Bayambang'),actor(browser,'Buyer','Coco Mart','Quezon City')]);
    await farmer.locator('[data-act="role-post"]').click();
    const f=farmer.locator('#fb-post-form');
    const title=f.locator('[name="title"]'), price=f.locator('[name="price"]'), qty=f.locator('[name="qty"]');
    const details=f.locator('textarea');
    // Stage the farmer's grade/pickup details, then record entering the sellable lot and posting it.
    await details.fill('Other variety, dried to 14% moisture. Pickup in Bayambang.');
    await title.fill('');await price.fill('');await qty.fill('');
    await frameElement(f,100);
    await record(farmer,'post',14,async at=>{
      await at(.4);await enter(title,'Dry palay',62);
      await at(1.7);await enter(price,'24',115);
      await at(2.7);await enter(qty,'80 kg',90);
      await at(4.2);await frameElement(f.locator('.fb-photo'),150,true);
      await tap(f.locator('.fb-photo-pick'),()=>f.locator('[type=file]').setInputFiles(path.join(root,'farmbook/assets/palay.webp')));
      await farmer.waitForFunction(()=>document.querySelector('.fb-photo-status')?.textContent==='Photo ready.');
      await at(6.2);await frameElement(f.locator('.fb-photo'),76,true);
      await at(7.5);await tap(f.locator('[type=submit]'));
      await farmer.locator('[data-publish]').waitFor();
      await frameElement(farmer.locator('.fb-review'),90);
      await at(10.3);await tap(farmer.locator('[data-publish]'));
      const ownerCard=farmer.locator('article.listing').filter({has:farmer.locator('[data-availability]')}).first();
      await ownerCard.waitFor();
      await frameElement(ownerCard,70);
    });
    const id=await farmer.locator('article.listing [data-availability]').first().getAttribute('data-availability');
    const card=buyer.locator('article.listing').filter({has:buyer.locator('[data-chat="'+id+'"]')});
    await card.waitFor();
    assert.match(await card.innerText(),/₱0\.72/);
    // Load the owner's actual uploaded thumbnail for the buyer before filming the benchmark.
    await card.locator('[data-view-photo]').click();
    await buyer.locator('.photo-viewer img').waitFor();
    await buyer.locator('#market-dialog [data-close]').click();
    await frameElement(card,83);
    await record(buyer,'price',11,async at=>{
      await at(2);await tap(card.locator('[data-price-item]'));
      await buyer.locator('#listing-price-details').waitFor();
      const data=await buyer.locator('#listing-price-details').innerText();
      assert.match(data,/₱24\.72/);assert.match(data,/₱0\.72\/kg below/);assert.match(data,/Pangasinan/);assert.match(data,/Oct 2026/);
    });
    await buyer.locator('#market-dialog [data-close]').click();
    await frameElement(card,80);
    await farmer.locator('#navigation a[href="#chat"]').click();
    await record(buyer,'chat',14,async at=>{
      await at(1);await tap(card.locator('[data-chat]'));
      await buyer.locator('.fb-chat-dialog[open]').waitFor();
      await at(3);await tap(buyer.locator('[data-reply="2"]'));
      const field=buyer.locator('.fb-send input');
      await at(4.8);await enter(field,'Bukas po, puwede?',55);
      await tap(buyer.locator('.fb-send button'));
      const thread=farmer.locator('[data-live-thread]').filter({hasText:'Coco Mart'}).first();
      await thread.click();
      await farmer.locator('.fb-messages').getByText('Bukas po, puwede?',{exact:true}).waitFor();
      await farmer.locator('.fb-send input').fill('Oo, 8 AM sa Bayambang. Kita tayo!');
      await at(8);await farmer.locator('.fb-send button').click();
      await buyer.locator('.fb-messages .fb-them').filter({hasText:'8 AM sa Bayambang'}).waitFor();
      await at(10.8);await tap(buyer.locator('[data-reply="0"]'));
      await farmer.locator('.fb-messages .fb-them').filter({hasText:'Deal'}).waitFor();
    });
    await buyer.locator('.fb-close').click();
    await buyer.evaluate(()=>window.scrollTo(0,0));await wait(150);
    await record(buyer,'retail',9,async at=>{
      await at(.7);await tap(buyer.locator('a[href="#retail"]'));
      const shelf=buyer.locator('.retail-card').first();
      await shelf.waitFor();await frameElement(shelf,85,true);
      assert.match(await shelf.innerText(),/Ube jam/);
      await at(4.2);await buyer.evaluate(()=>window.scrollTo({top:0,behavior:'smooth'}));await wait(480);
      await tap(buyer.locator('#role-pill'));
      await buyer.locator('[data-role="Investor"]').waitFor();
      await at(7);await tap(buyer.locator('[data-role="Investor"]'));
      await buyer.waitForFunction(()=>document.querySelector('#role-pill')?.innerText.includes('Investor'));
    });
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
