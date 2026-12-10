const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const test = require('node:test');
const {runInNewContext} = require('node:vm');

const browser = {};
runInNewContext(readFileSync(require.resolve('../farmbook/buddy-deals.js'), 'utf8'), {window: browser});

test('an open deal panel follows listing closure and reopening without losing the offer', () => {
  const panel = {innerHTML:'', querySelector:() => null, querySelectorAll:() => []};
  const deal = {status:'pending', by:'buyer', quantity:'20 kg', arrangement:'Public market', totalCents:48000};
  const stopped = [];
  let updateAvailability;
  const api = {
    session:() => ({uid:'seller', account:{profile:{}}}),
    registered:() => true,
    observer:() => false,
    backend:{
      watchDeal:id => {
        assert.equal(id,'thread-id');
        return () => stopped.push('deal');
      },
      watchListingAvailability:(id, next) => {
        assert.equal(id,'listing-id');
        updateAvailability = next;
        return () => stopped.push('listing');
      }
    }
  };

  const stop = browser.BuddyDeals.attach(panel,
    {id:'thread-id', listingId:'listing-id', deal}, {id:'listing-id'}, api);
  assert.match(panel.innerHTML,/Accept offer/);
  updateAvailability(false);
  assert.doesNotMatch(panel.innerHTML,/Accept offer/);
  assert.match(panel.innerHTML,/This listing is closed/);
  assert.match(panel.innerHTML,/Decline/);
  updateAvailability(true);
  assert.match(panel.innerHTML,/Accept offer/);
  assert.match(panel.innerHTML,/20 kg/);
  stop();
  assert.deepEqual(stopped,['deal','listing']);
});

test('only an accepted hauling deal exposes sequential updates to its transporter', async () => {
  const clicks = [];
  const button = {dataset:{delivery:'scheduled'}};
  const panel = {
    innerHTML:'',
    querySelector:selector => selector === '[data-delivery]' && panel.innerHTML.includes('data-delivery=') ? button : null,
    querySelectorAll:selector => selector === 'button' ? [button] : []
  };
  const offer = {id:'offer-id',status:'pending',by:'buyer',quantity:'1 trip',arrangement:'Public market',totalCents:48000};
  const thread = {id:'thread-id',listingId:'listing-id',ownerUid:'seller',buyerUid:'buyer',deal:offer};
  let updateDeal, updateListing;
  const api = {
    session:() => ({uid:'seller',account:{profile:{role:'Transporter'}}}),
    registered:() => true,
    observer:() => false,
    toast(message) { assert.fail(message); },
    backend:{
      watchDeal(id, next) { updateDeal = next; return () => {}; },
      watchListingAvailability(id, next) { updateListing = next; return () => {}; },
      async advanceDelivery(...args) { clicks.push(args); }
    }
  };
  browser.BuddyDeals.attach(panel,thread,{title:'Haul vegetables'},api);
  updateListing(true,{category:'Logistics',kind:'Selling'});
  assert.doesNotMatch(panel.innerHTML,/Delivery tracker/);
  updateDeal({...offer,status:'accepted'});
  assert.match(panel.innerHTML,/Awaiting scheduling/);
  assert.match(panel.innerHTML,/data-delivery="scheduled"/);
  await button.onclick();
  assert.deepEqual(clicks,[['thread-id','offer-id','scheduled']]);
  updateListing(false,{category:'Logistics',kind:'Selling'});
  updateDeal({...offer,status:'accepted',delivery:{status:'scheduled'}});
  assert.match(panel.innerHTML,/aria-current="step">Scheduled/);
  assert.match(panel.innerHTML,/data-delivery="picked-up"/);
  updateDeal({...offer,status:'accepted',delivery:{status:'delivered'}});
  assert.match(panel.innerHTML,/aria-current="step">Delivered/);
  assert.doesNotMatch(panel.innerHTML,/data-delivery=/);

  const accepted = {...thread,deal:{...offer,status:'accepted',delivery:{status:'in-transit'}}};
  const viewer = {...api,session:() => ({uid:'buyer',account:{profile:{role:'Buyer'}}})};
  browser.BuddyDeals.attach(panel,accepted,{category:'Logistics',kind:'Selling'},viewer);
  assert.match(panel.innerHTML,/aria-current="step">In transit/);
  assert.doesNotMatch(panel.innerHTML,/data-delivery=/);
  browser.BuddyDeals.attach(panel,accepted,{category:'Logistics',kind:'Looking for'},viewer);
  assert.match(panel.innerHTML,/Switch to Logistics \/ Transporter mode/);
  browser.BuddyDeals.attach(panel,accepted,{category:'Logistics',kind:'Looking for'},
    {...viewer,session:() => ({uid:'buyer',account:{profile:{role:'Transporter'}}})});
  assert.match(panel.innerHTML,/data-delivery="delivered"/);
  browser.BuddyDeals.attach(panel,accepted,{category:'Crops',kind:'Selling'},api);
  assert.doesNotMatch(panel.innerHTML,/Delivery tracker/);
});
