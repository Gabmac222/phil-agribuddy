const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {baseline, catalog, validate, forListing} = require('../farmbook/trade-guide.js');
const code = fs.readFileSync(require.resolve('../farmbook/trade-guide.js'),'utf8');
const endpoint = 'https://gabmac222.github.io/phil-agribuddy/api/v1/trade-guide.json';

test('all selections use two distinct questions from the corresponding scenario', () => {
  assert.ok(validate(baseline));
  for (const scenario of Object.values(catalog.scenarios)) {
    assert.equal(new Set(scenario.allowed).size,scenario.allowed.length);
    for (const id of scenario.allowed) assert.ok(catalog.questions[id].endsWith('?'));
  }
  for (const mutate of [
    d => { delete d.rankings.crop_grower; },
    d => { d.rankings.other = ['available','pickup']; },
    d => { d.rankings.crop_offer = ['available','available']; },
    d => { d.rankings.crop_offer = ['available','repayments']; },
    d => { d.rankings.crop_offer = ['available','<img onerror=invalid>']; },
    d => { d.rankings.crop_offer = ['pickup']; },
    d => { d.rankings.crop_offer = ['available','pickup','check']; },
    d => { d.rankings = []; },
    d => { d.version = '1'; },
    d => { d.source = 'unknown'; },
    d => { d.extra = true; }
  ]) {
    const doc = structuredClone(baseline);
    mutate(doc);
    assert.equal(validate(doc),false);
  }
  for (const doc of [null,false,'',[],{}]) assert.equal(validate(doc),false);
});

test('roles, intent, and livestock units choose the appropriate counterparty questions', () => {
  const examples = [
    ['Farmer','Crops','Buying','kg','crop_grower'], ['Seller','Crops','Buying','jar','crop_request'],
    ['Buyer','Crops','Selling','kg','crop_buyer'], ['Investor','Crops','Selling','kg','crop_offer'],
    ['Farmer','Equipment','For rent','day','rental_offer'], ['Buyer','Equipment','Looking for','day','rental_request'],
    ['Seller','Equipment','Looking for','day','rental_supplier'], ['Farmer','Inputs','Selling','sack','input_offer'],
    ['Seller','Inputs','Looking for','sack','input_request'], ['Farmer','Capital','Funding','loan','funding_offer'],
    ['Investor','Capital','Looking for','loan','funding_investor'], ['Seller','Capital','Looking for','loan','funding_request'],
    ['Buyer','Livestock','Selling','head','livestock_offer'], ['Buyer','Livestock','Selling','kg','livestock_weight'],
    ['Buyer','Capital','Selling','loan','general'], ['Guest','__proto__','__proto__','','general']
  ];
  for (const [role,category,kind,unit,scenario] of examples) {
    assert.deepEqual(forListing(role,{category,kind,unit}),{
      questions:baseline.rankings[scenario].map(id=>catalog.questions[id]),source:'curated'
    });
  }
  assert.deepEqual(forListing('Farmer',null),forListing('Guest',{}));
});

function runBrowser(snapshot, fetch, online = true) {
  const window = {FarmbookTradeSnapshot:snapshot};
  const navigator = {onLine:online};
  vm.runInNewContext(code,{window,navigator,fetch,setTimeout,clearTimeout,AbortController});
  return {guide:window.FarmbookTradeGuide,navigator};
}

test('offline snapshot and fixed public GET expose only prewritten question text', async () => {
  const model = structuredClone(baseline);
  model.source = 'model';
  model.rankings.crop_grower = ['repeat','transport'];
  assert.ok(validate(model));
  const calls = [];
  const {guide,navigator} = runBrowser(baseline, (url,opts) => {
    calls.push({url,opts});
    return new Response(JSON.stringify(model));
  },false);
  const item = {category:'Crops',kind:'Buying',quote:'Private negotiation text',person:'Private Member'};
  await guide.refresh();
  assert.equal(calls.length,0);
  assert.equal(guide.forListing('Farmer',item).source,'curated');
  navigator.onLine = true;
  await Promise.all([guide.refresh(),guide.refresh()]);
  await guide.refresh();
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,endpoint);
  assert.deepEqual(Object.keys(calls[0].opts).sort(),['credentials','redirect','referrerPolicy','signal']);
  assert.equal(calls[0].opts.credentials,'omit');
  assert.equal(calls[0].opts.referrerPolicy,'no-referrer');
  assert.equal(calls[0].opts.redirect,'error');
  assert.equal(guide.forListing('Farmer',item).source,'model');
  assert.deepEqual(Array.from(guide.forListing('Farmer',item).questions),model.rankings.crop_grower.map(id=>catalog.questions[id]));
  const bundled = runBrowser(model,() => { throw Error('unavailable'); });
  await bundled.guide.refresh();
  assert.equal(bundled.guide.forListing('Farmer',item).source,'model');
});

test('network errors and malformed or overlarge updates preserve the usable selection', async () => {
  const partial = {version:1,source:'model',rankings:{crop_buyer:['bulk','available']}};
  for (const response of [
    new Response(JSON.stringify(partial)), new Response('bad'), new Response('x'.repeat(8193)),
    new Response(JSON.stringify(baseline),{headers:{'Content-Length':'99999'}}), new Response(null,{status:503})
  ]) {
    const {guide} = runBrowser(partial,() => response);
    await guide.refresh();
    assert.equal(guide.forListing('Buyer',{category:'Crops',kind:'Selling'}).source,'curated');
  }
});
