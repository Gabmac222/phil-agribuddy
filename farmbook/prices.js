'use strict';
(() => {
  const day = 86400000;
  const maxBytes = 512 * 1024;
  const endpoint = 'https://gabmac222.github.io/phil-agribuddy/api/v1/prices.json';
  const types = {farmgate:'Farmgate', retail:'Retail', wholesale:'Wholesale', procurement:'Procurement'};
  const scopes = {national:'National', region:'Regional', province:'Provincial', municipality:'Municipal', market:'Market'};
  const norm = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const shortText = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
  const isoDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  const instant = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
  function officialSource(value, agency) {
    try {
      const url = new URL(value);
      const domains = agency === 'DA' ? ['da.gov.ph','pca.gov.ph'] : ['psa.gov.ph'];
      return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
        domains.some(host => url.hostname === host || url.hostname.endsWith('.' + host));
    } catch { return false; }
  }
  function validate(doc) {
    if (doc?.version !== 1 || !instant(doc.checkedAt) || !doc.sources || !Array.isArray(doc.observations) ||
        !doc.observations.length || doc.observations.length > 600 || Date.parse(doc.checkedAt) > Date.now()+day) return false;
    return ['psa','da'].every(key => {
      const source = doc.sources[key];
      return source && ['ok','unavailable'].includes(source.status) &&
        ((instant(source.lastSuccessAt) && Date.parse(source.lastSuccessAt) <= Date.parse(doc.checkedAt)) ||
        (source.status === 'unavailable' && source.lastSuccessAt === null));
    }) && doc.observations.every(r => r && ['PSA','DA'].includes(r.agency) &&
      shortText(r.commodity,80) && shortText(r.label,180) && typeof r.grade === 'string' && r.grade.length <= 180 &&
      shortText(r.area,180) && Object.hasOwn(scopes,r.level) && Object.hasOwn(types,r.priceType) &&
      r.unit === 'kg' && Number.isFinite(r.price) && r.price > 0 &&
      (r.statistic === undefined || shortText(r.statistic,100)) &&
      isoDay(r.periodStart) && isoDay(r.periodEnd) && r.periodStart <= r.periodEnd &&
      Math.floor((Date.parse(doc.checkedAt)+8*3600000)/day) >= Date.parse(r.periodEnd)/day &&
      officialSource(r.sourceUrl,r.agency));
  }

  const dateFormat = new Intl.DateTimeFormat('en-PH',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  const monthFormat = new Intl.DateTimeFormat('en-PH',{timeZone:'UTC',month:'short',year:'numeric'});
  const shortDay = new Intl.DateTimeFormat('en-PH',{timeZone:'UTC',day:'numeric',month:'short'});
  function periodLabel(row) {
    const start = new Date(row.periodStart), end = new Date(row.periodEnd);
    if (row.periodStart === row.periodEnd) return dateFormat.format(end);
    const last = new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0));
    if (row.periodStart.slice(0,7) === row.periodEnd.slice(0,7) && start.getUTCDate() === 1 && +end === +last) {
      return monthFormat.format(end);
    }
    return (start.getUTCFullYear() === end.getUTCFullYear() ? shortDay : dateFormat).format(start) + ' – ' + dateFormat.format(end);
  }
  function isStale(row, now = Date.now()) {
    // Reference age follows the observation period, never the time Farmbook checked its source.
    const span = (Date.parse(row.periodEnd)-Date.parse(row.periodStart))/day + 1;
    const age = Math.floor((now + 8*3600000)/day) - Date.parse(row.periodEnd)/day;
    return age < 0 || span > 93 || age > (span <= 7 ? 14 : span <= 31 ? 93 : 120);
  }

  const aliases = {
    tomato:['tomato','tomatoes','kamatis'], eggplant:['eggplant','eggplants','talong'], rice:['bigas','milled rice','white rice'],
    palay:['palay','unhusked rice','paddy rice'], onion:['onion','onions','sibuyas'],
    ube:['ube','purple yam'], hog:['hog','live hog','baboy'], corn:['corn','maize','mais'],
    squash:['kalabasa','squash'], banana:['saging','banana'], sweetpotato:['kamote','sweet potato'],
    stringbeans:['sitaw','string beans','yardlong beans']
  };
  function search(row, query) {
    const key = row.commodity;
    const names = Object.hasOwn(aliases,key) ? aliases[key] : [];
    const words = norm([row.label,key,row.grade,row.area,row.agency,row.priceType,...names].join(' '));
    return norm(query).split(' ').every(word => words.includes(word));
  }
  function productMatches(item, row) {
    const title = norm(item.title), label = norm(row.label), grade = norm(row.grade);
    const names = Object.hasOwn(aliases,row.commodity) ? aliases[row.commodity] : [norm(row.commodity)];
    if (!grade) return names.includes(title) || title === label;
    if (title === label && title.includes(grade)) return true;
    if (names.some(name => title === name + ' ' + grade || title === grade + ' ' + name)) return true;
    // Only consult grade details after identifying a raw product. A tomato sauce or a piglet is a different item.
    const variants = {
      palay:['dry palay','dried palay','tuyong palay','palay tuyo','dry paddy rice'],
      eggplant:['long purple eggplant','long purple eggplants','long purple talong','mahabang talong','talong na mahaba'],
      ube:['fresh ube','whole ube'], hog:['hog for slaughter','baboy pangkatay','live hog for slaughter'],
      onion:['red creole onion','bermuda red onion','sibuyas red creole']
    };
    if (!names.includes(title) && !(Object.hasOwn(variants,row.commodity) && variants[row.commodity].includes(title))) return false;
    if (norm(item.grade) === grade) return true;
    const description = (item.title + '. ' + (item.detail || '')).toLowerCase();
    // Ambiguous or unconfirmed grades need a conversation before using a grade-specific price.
    if (/\b(?:not|unknown|unconfirmed|unsure|uncertain|hindi|approximately|approx|around)\b/i.test(description)) return false;
    const words = norm(description);
    if (grade === 'other variety dry 14 moisture') {
      const moisture = description.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:moisture|mc)\b|\b(?:moisture(?: content)?|mc)\s*(?:is|at|of|[:=])?\s*(\d+(?:\.\d+)?)\s*(?:%|percent)/);
      return /\b(?:other variety|ibang variety)\b/.test(words) && /\b(?:dry|dried|tuyo|tuyong)\b/.test(words) &&
        moisture && Number(moisture[1] || moisture[2]) === 14 && !/[0-9]\s*[-–]\s*14\s*%/.test(description);
    }
    if (grade === 'long purple') return /\b(?:long purple|long and purple|mahaba(?:ng)? (?:at )?(?:kulay )?lila)\b/.test(words);
    if (grade === 'liveweight for slaughter') return /\b(?:liveweight|live weight|timbang buhay)\b/.test(words) && /\b(?:slaughter|pangkatay)\b/.test(words);
    if (grade === 'red creole bermuda red') return /\b(?:red creole|bermuda red)\b/.test(words);
    return (' '+words+' ').includes(' '+grade+' ');
  }
  // Place fields are free text. Only explicit locations and these known localities can narrow a reference.
  const pilotPlaces = {
    bayambang:['pangasinan','ilocos region'], urdaneta:['pangasinan','ilocos region'],
    'urdaneta city':['pangasinan','ilocos region'], pangasinan:['ilocos region'],
    'quezon city':['national capital region','ncr','metro manila'], makati:['national capital region','ncr','metro manila'],
    'makati city':['national capital region','ncr','metro manila']
  };
  function areaRank(place, row) {
    const parts = String(place || '').split(/[,;]/).map(norm).filter(Boolean);
    if (!parts.length) return 0;
    if (row.level === 'national') return norm(row.area) === 'philippines' ? 1 : 0;
    if (row.level === 'market') return 0;
    const known = new Set(parts.flatMap(p => Object.hasOwn(pilotPlaces,p) ? [p,...pilotPlaces[p]] : [p]));
    const area = norm(row.area);
    return known.has(area) ? ({region:2,province:3,municipality:4}[row.level] || 0) : 0;
  }
  function match(item, rows, now = Date.now()) {
    if (item?.retail || !['Crops','Livestock'].includes(item?.category) ||
        !['Buying','Selling'].includes(item.kind)) return {status:'inapplicable'};
    if (item.unit !== 'kg') return {status:'unit'};
    const candidates = rows.filter(row => row.priceType === 'farmgate' && row.unit === item.unit &&
      productMatches(item,row) && areaRank(item.place,row) > 0);
    if (!candidates.length) return {status:'missing'};
    const fresh = candidates.filter(r => !isStale(r,now));
    const ordered = (fresh.length ? fresh : candidates).sort((a,b) =>
      areaRank(item.place,b)-areaRank(item.place,a) || b.periodEnd.localeCompare(a.periodEnd));
    const row = ordered[0];
    if (!fresh.length) return {status:'stale',row};
    if (ordered.some(other => other.periodEnd === row.periodEnd &&
        areaRank(item.place,other) === areaRank(item.place,row) && other.price !== row.price)) return {status:'ambiguous'};
    return {status:'match',row};
  }
  const helpers = {types,scopes,validate,match,isStale,periodLabel,areaRank,search};
  if (typeof module !== 'undefined' && module.exports) { module.exports = helpers; return; }

  const storageKey = 'farmbook.officialPrices.v1';
  let active = validate(window.FarmbookPriceSnapshot) ? window.FarmbookPriceSnapshot : null;
  let state = 'saved', request, lastRequest = 0, lastDownload = 0;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw && raw.length <= maxBytes + 256) {
      const stored = JSON.parse(raw);
      if (validate(stored.data) && (!active || Date.parse(stored.data.checkedAt) >= Date.parse(active.checkedAt))) {
        active = stored.data;
        if (Number.isFinite(stored.time) && stored.time <= Date.now()) lastDownload = stored.time;
      }
    }
  } catch { /* A fresh install or restricted storage uses the bundled report. */ }

  async function readFeed(response) {
    if (!response.ok || Number(response.headers.get('Content-Length')) > maxBytes) throw new Error('Unavailable');
    if (!response.body?.getReader) {
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > maxBytes) throw new Error('Too large');
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let size = 0, raw = '';
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new Error('Too large'); }
      raw += decoder.decode(value,{stream:true});
    }
    return JSON.parse(raw + decoder.decode());
  }
  function refresh(force = false) {
    if (request) return request;
    if (navigator.onLine === false) { state = 'offline'; return Promise.resolve(false); }
    if (!force && (Date.now()-lastDownload < 6*3600000 || Date.now()-lastRequest < 60000)) return Promise.resolve(false);
    lastRequest = Date.now();
    state = 'checking';
    request = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(),8000);
      try {
        const response = await fetch(endpoint,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-cache',signal:controller.signal});
        const incoming = await readFeed(response);
        if (!validate(incoming) || Date.parse(incoming.checkedAt) > Date.now()+day) throw new Error('Invalid prices');
        const changed = !active || Date.parse(incoming.checkedAt) > Date.parse(active.checkedAt);
        if (changed) active = incoming;
        lastDownload = Date.now();
        try { localStorage.setItem(storageKey,JSON.stringify({time:lastDownload,data:active})); } catch { /* Memory remains available. */ }
        state = 'saved';
        return changed;
      } catch {
        state = 'offline';
        return false;
      } finally { clearTimeout(timeout); request = undefined; }
    })();
    return request;
  }
  window.FarmbookPrices = {...helpers, snapshot:() => active, state:() => state, refresh};
})();
