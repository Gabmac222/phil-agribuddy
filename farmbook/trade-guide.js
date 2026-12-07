'use strict';
(() => {
  // Text stays on the device. A model may choose and order question IDs only.
  const questions = {
    pickup: 'Kailan at saan puwedeng mag-pickup?',
    transport: 'Sino po ang sasagot sa gastos sa biyahe?',
    available: 'Gaano karami ang available ngayon?',
    pack: 'Paano naka-pack ang produkto?',
    grade: 'Anong klase o kalidad ang kailangan ninyo?',
    check: 'Puwede bang tingnan ang kalidad bago magkasundo?',
    deadline: 'Kailan ninyo kailangan ang buong order?',
    partial: 'Puwede bang bahagi muna ng order ang i-supply ko?',
    repeat: 'Isang order lang po ba ito o regular ang kailangan?',
    bulk: 'May presyo ba kayo para sa maramihang order?',
    weighing: 'Paano natin kukumpirmahin ang timbang sa pickup?',
    operator: 'Kasama ba ang operator at krudo sa renta?',
    hours: 'Ilang oras ang sakop ng isang araw na renta?',
    dates: 'Anong petsa kailangan ang makina?',
    area: 'Gaano kalawak ang bukid na tatrabahuhin?',
    access: 'Saan ang pasok ng makina papunta sa bukid?',
    job: 'Anong trabaho sa bukid ang ipapagawa?',
    input_label: 'Puwede bang makita ang label at laman ng bawat pakete?',
    input_spec: 'Anong klase at laki ng pakete ang kailangan ninyo?',
    input_date: 'Kailan ninyo kailangan ang supplies?',
    fees: 'May iba pa bang bayarin bukod sa interes?',
    repayments: 'Kailan at magkano ang bawat hulog?',
    written: 'Puwede bang makita ang mga kondisyon sa sulat?',
    purpose: 'Saan gagamitin ang puhunan sa bukid?',
    season: 'Kailan inaasahan ang kita mula sa proyektong ito?',
    plan: 'Anong iskedyul ng hulog ang tugma sa anihan o bentahan?',
    live_weight: 'Timbang na buhay ba ang basehan ng presyo?',
    animal_view: 'Kailan puwedeng makita at timbangin ang mga hayop?',
    terms: 'Ano ang kasama sa presyong nakalagay?',
    timing: 'Kailan po puwedeng pag-usapan ang detalye?'
  };
  // The first two IDs are the editorial selection when no model snapshot is available.
  const scenarios = {
    crop_offer: {description:'A member asks a grower or producer about a crop for sale.', allowed:['available','check','pickup','pack']},
    crop_buyer: {description:'A buyer is sourcing crops from a grower or producer who posted an offer.', allowed:['available','bulk','check','pickup','pack']},
    crop_request: {description:'A member responds to a buyer sourcing a crop or processed farm product.', allowed:['grade','deadline','partial','transport']},
    crop_grower: {description:'A farmer is considering supplying some or all of a buyer’s crop order.', allowed:['partial','grade','deadline','repeat','transport']},
    rental_offer: {description:'A member wants to hire a listed farm machine.', allowed:['operator','hours','transport']},
    rental_request: {description:'A member is responding to a request to rent farm machinery.', allowed:['dates','job','area']},
    rental_supplier: {description:'An equipment seller is assessing a farmer’s machinery rental request.', allowed:['area','dates','access','job']},
    input_offer: {description:'A member is checking farm supplies offered for sale.', allowed:['input_label','available','transport','pickup']},
    input_request: {description:'A member may supply the farm inputs requested by a grower.', allowed:['input_spec','input_date','transport']},
    funding_offer: {description:'A prospective borrower is clarifying a farm funding offer.', allowed:['repayments','fees','written']},
    funding_request: {description:'A member is clarifying a farmer’s request for working capital.', allowed:['purpose','season','plan']},
    funding_investor: {description:'An investor is evaluating the timing and use of a farmer’s requested capital.', allowed:['purpose','plan','season']},
    livestock_offer: {description:'A member asks about buying live animals from a farm.', allowed:['animal_view','weighing','transport','pickup']},
    livestock_weight: {description:'Live animals are offered by the kilogram. Head count is not sale weight.', allowed:['live_weight','animal_view','weighing','transport']},
    general: {description:'Listing has an unfamiliar category or intent. Ask about terms without assuming a sale.', allowed:['terms','timing','transport']}
  };
  const baseline = {
    version:1, source:'curated',
    rankings:Object.fromEntries(Object.entries(scenarios).map(([id, scenario]) => [id, scenario.allowed.slice(0,2)]))
  };
  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const exactKeys = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length &&
    keys.every(key => Object.hasOwn(value,key));
  function validate(doc) {
    if (!exactKeys(doc,['version','source','rankings']) || doc.version !== 1 ||
        !['curated','model'].includes(doc.source) || !exactKeys(doc.rankings,Object.keys(scenarios))) return false;
    return Object.entries(scenarios).every(([id, scenario]) => {
      const ids = doc.rankings[id];
      return Array.isArray(ids) && ids.length === 2 && ids[0] !== ids[1] &&
        scenario.allowed.includes(ids[0]) && scenario.allowed.includes(ids[1]);
    });
  }
  function scenarioFor(role, item) {
    switch (item?.category) {
      case 'Crops':
        if (item.kind === 'Selling') return ['Buyer','Transporter'].includes(role) ? 'crop_buyer' : 'crop_offer';
        if (item.kind === 'Buying') return role === 'Farmer' ? 'crop_grower' : 'crop_request';
        break;
      case 'Equipment':
        if (item.kind === 'For rent') return 'rental_offer';
        if (item.kind === 'Looking for') return role === 'Seller' ? 'rental_supplier' : 'rental_request';
        break;
      case 'Inputs':
        if (item.kind === 'Selling') return 'input_offer';
        if (item.kind === 'Looking for') return 'input_request';
        break;
      case 'Capital':
        if (item.kind === 'Funding') return 'funding_offer';
        if (item.kind === 'Looking for') return role === 'Investor' ? 'funding_investor' : 'funding_request';
        break;
      case 'Livestock':
        if (item.kind === 'Selling') return item.unit === 'kg' ? 'livestock_weight' : 'livestock_offer';
        break;
    }
    return 'general';
  }
  let active = baseline;
  function forListing(role, item) {
    const ids = active.rankings[scenarioFor(role,item)];
    return {questions:ids.map(id => questions[id]), source:active.source};
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {catalog:{questions,scenarios}, baseline, validate, forListing};
    return;
  }
  if (validate(window.FarmbookTradeSnapshot)) active = window.FarmbookTradeSnapshot;
  const endpoint = 'https://gabmac222.github.io/phil-agribuddy/api/v1/trade-guide.json';
  let request;
  async function loadGuide() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),3000);
    try {
      const response = await fetch(endpoint,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
      if (!response.ok || Number(response.headers.get('Content-Length')) > 8192) return;
      const body = await response.text();
      if (body.length > 8192) return;
      const data = JSON.parse(body);
      if (validate(data)) active = data;
    } catch { /* Keep the bundled questions when offline, timed out, or the document is invalid. */ }
    finally { clearTimeout(timeout); }
  }
  function refresh() {
    if (!navigator.onLine) return Promise.resolve();
    if (!request) request = loadGuide();
    return request;
  }
  window.FarmbookTradeGuide = {forListing,refresh};
})();
