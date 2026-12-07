const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {validate,match,isStale} = require('../../farmbook/prices.js');
const source=fs.readFileSync(require.resolve('../../farmbook/prices.js'),'utf8');
const endpoint='https://gabmac222.github.io/phil-agribuddy/api/v1/prices.json';
const now=Date.parse('2026-12-04T02:00:00Z');
const tomato={agency:'PSA',commodity:'tomato',label:'Tomato',grade:'',priceType:'farmgate',unit:'kg',price:45,area:'Pangasinan',level:'province',periodStart:'2026-09-01',periodEnd:'2026-09-30',sourceUrl:'https://openstat.psa.gov.ph/pxweb/',statistic:'average'};
const fresh={version:1,checkedAt:new Date(now).toISOString(),sources:{psa:{status:'ok',lastSuccessAt:new Date(now).toISOString()},da:{status:'unavailable',lastSuccessAt:null}},observations:[tomato]};
const listing={title:'Kamatis',category:'Crops',kind:'Selling',price:30,unit:'kg',place:'Bayambang'};
const merged=(a,b)=>({...a,...b});

test('compares fresh farmgate observations for the same product, grade, unit and area',()=>{
  const national=merged(tomato,{level:'national',area:'Philippines',price:48});
  const retail=merged(tomato,{agency:'DA',priceType:'retail',price:85});
  const pick=(item,rows)=>match({...listing,...item},rows,now);
  assert.deepEqual(pick({},[national,retail,tomato]),{status:'match',row:tomato});
  assert.deepEqual(pick({place:'Makati'},[tomato,national]),{status:'match',row:national});
  assert.equal(pick({place:'Makati'},[tomato,retail]).status,'missing');
  assert.equal(pick({place:'constructor'},[tomato]).status,'missing');
  assert.equal(pick({},[retail]).status,'missing');
  assert.equal(pick({unit:'sack'},[tomato]).status,'unit');
  assert.equal(pick({retail:{}},[tomato]).status,'inapplicable');
  assert.equal(pick({title:'Kamatis sauce'},[tomato]).status,'missing');
  assert.equal(pick({},[tomato,merged(tomato,{price:44})]).status,'ambiguous');
  const old=merged(tomato,{periodStart:'2025-09-01',periodEnd:'2025-09-30'});
  assert.deepEqual(pick({},[old,national]),{status:'match',row:national});
  assert.equal(pick({},[old]).status,'stale');
  assert.equal(isStale(merged(tomato,{periodStart:'2026-11-01',periodEnd:'2026-11-01'}),now),true);
});

test('qualified descriptions distinguish dried palay, long purple eggplants, and slaughter-weight hogs',()=>{
  const palay=merged(tomato,{commodity:'palay',label:'Palay [Paddy] Other Variety, dry (conv. to 14% mc)',grade:'Other variety, dry, 14% moisture'});
  const rice={...listing,title:'Dry palay',detail:'Other variety, dried to 14% moisture. Bagged for pickup.'};
  assert.equal(match(rice,[palay],now).status,'match');
  for(const changes of [{title:'Bigas'},{title:'Palay',detail:''},{detail:'Dry, 14% MC.'},{detail:'Other variety, 18% moisture.'},{detail:'Other variety, 15.14% moisture.'},{detail:'Other variety, 13–14% moisture.'}])
    assert.equal(match({...rice,...changes},[palay],now).status,'missing');
  const eggplant=merged(tomato,{commodity:'eggplant',label:'Eggplant, long, purple',grade:'Long, purple'});
  assert.equal(match({...listing,title:'Talong',detail:'Fresh long purple eggplants.'},[eggplant],now).status,'match');
  assert.equal(match({...listing,title:'Talong',detail:'Round variety.'},[eggplant],now).status,'missing');
  const hog=merged(tomato,{commodity:'hog',label:'Hog for Slaughter',grade:'Liveweight, for slaughter'});
  assert.equal(match({...listing,title:'Baboy',detail:'Timbang buhay, pangkatay.',category:'Livestock'},[hog],now).status,'match');
  assert.equal(match({...listing,title:'Baboy',detail:'Live weight only.',category:'Livestock'},[hog],now).status,'missing');
});

test('validates source domains, period, price, types and source status',()=>{
  assert.ok(validate(fresh));
  for(const changes of [{sourceUrl:'https://www.da.gov.ph/report'},{sourceUrl:'https://psa.gov.ph.untrusted.example/report'},{sourceUrl:'https://username@psa.gov.ph/report'},{sourceUrl:'javascript:alert(1)'},{priceType:'market'},{unit:'lb'},{periodEnd:'2026-02-31'},{periodEnd:'2027-12-31'},{price:0}]) {
    assert.equal(validate({...fresh,observations:[{...tomato,...changes}]}),false);
  }
  assert.ok(validate({...fresh,observations:[{...tomato,agency:'DA',sourceUrl:'https://pca.gov.ph/report'}]}));
  assert.equal(validate({...fresh,observations:[]}),false);
});

function browser(fetch,storage=new Map(),online=true) {
  const window={FarmbookPriceSnapshot:fresh};
  const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  vm.runInNewContext(source,{window,fetch,localStorage,navigator:{onLine:online},URL,Date,AbortController,TextDecoder,setTimeout,clearTimeout});
  return window.FarmbookPrices;
}
test('one credential-free public fetch updates the cache and a malformed response or offline reload keeps observations',async()=>{
  const storage=new Map();
  const update={...fresh,checkedAt:'2026-12-04T02:01:00Z',observations:[{...tomato,price:46}]};
  let calls=0;
  const client=browser(async(url,options)=>{
    calls++;assert.equal(url,endpoint);assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
    return new Response(JSON.stringify(update));
  },storage);
  await Promise.all([client.refresh(),client.refresh()]);
  assert.equal(client.snapshot().observations[0].price,46);
  await client.refresh();assert.equal(calls,1);
  const offline=browser(()=>{throw Error();},storage,false);
  await offline.refresh();assert.equal(offline.snapshot().observations[0].price,46);
  assert.equal(offline.state(),'offline');
  const invalid=browser(async()=>new Response('z'.repeat(525000)),storage);
  await invalid.refresh(true);assert.equal(invalid.snapshot().observations[0].price,46);
  assert.equal(invalid.state(),'offline');
});
