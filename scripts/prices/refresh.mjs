import {readFile, rename, writeFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {fetchDa} from './da.mjs';
import {fetchPsa} from './psa.mjs';
import prices from '../../farmbook/prices.js';

const bundled = new URL('../../farmbook/price-snapshot.js', import.meta.url);
const live = 'https://gabmac222.github.io/phil-agribuddy/api/v1/prices.json';
const agencies = {psa:fetchPsa, da:fetchDa};

function seriesKey(row) {
  return JSON.stringify([row.agency, row.commodity, row.grade, row.area, row.level, row.priceType, row.unit, row.statistic || '']);
}

export async function refreshPrices(previous, {now=new Date(), adapters=agencies, warn=console.warn}={}) {
  const checkedAt = now.toISOString();
  const observations = new Map((previous?.observations || []).map(row=>[seriesKey(row),row]));
  const sources = {};
  const outcomes = await Promise.allSettled(Object.keys(agencies).map(key=>adapters[key]({now})));
  for (const [index, key] of Object.keys(agencies).entries()) {
    const outcome = outcomes[index];
    const lastSuccessAt = previous?.sources[key]?.lastSuccessAt || null;
    try {
      if (outcome.status === 'rejected') throw outcome.reason;
      const rows = outcome.value.map(record=>({...record, agency:key.toUpperCase()}));
      const knownSources = Object.fromEntries(Object.keys(agencies).map(source=>[source, {
        status:source===key ? 'ok' : 'unavailable', lastSuccessAt:source===key ? checkedAt : null
      }]));
      if (!rows.length || !prices.validate({version:1,checkedAt,sources:knownSources,observations:rows})) {
        throw new Error('Invalid price records');
      }
      const through = now.toLocaleDateString('en-CA',{timeZone:'Asia/Manila'});
      if (rows.some(row=>row.periodEnd>through) || new Set(rows.map(seriesKey)).size!==rows.length) {
        throw new Error('Conflicting records or future report date');
      }
      for (const row of rows) {
        const series = seriesKey(row);
        const old = observations.get(series);
        // A republished report may correct a value for the same period.
        if (!old || row.periodEnd>=old.periodEnd) observations.set(series,row);
      }
      sources[key] = {status:'ok',lastSuccessAt:checkedAt};
    } catch (err) {
      warn(key.toUpperCase()+' check failed. Keeping any previously verified prices. '+String(err?.message || 'Source unavailable').slice(0,220));
      sources[key] = {status:'unavailable',lastSuccessAt};
    }
  }
  const snapshot = {version:1,checkedAt,sources,observations:[...observations.values()].sort((a,b)=>seriesKey(a).localeCompare(seriesKey(b),'en'))};
  if (!prices.validate(snapshot)) throw new Error('No valid snapshot available. Existing output was preserved.');
  return snapshot;
}

async function previousSnapshot(usePublished) {
  let prior = null;
  try {
    const {default:value} = await import(bundled);
    if (!prices.validate(value)) throw new Error('Bundled prices failed validation');
    prior = value;
  } catch (err) { if (err.code!=='ERR_MODULE_NOT_FOUND') throw err; }
  if (usePublished) {
    let res;
    for (const delay of [0,1500,4000]) {
      if (delay) await new Promise(resolve=>setTimeout(resolve,delay));
      try {
        res = await fetch(live,{cache:'no-store',signal:AbortSignal.timeout(15000)});
        if (res.ok || res.status === 404) break;
      } catch (err) { if (delay===4000) throw err; }
    }
    if (res.status!==404) {
      if (!res.ok) throw new Error('Cannot verify the previously published price feed: HTTP '+res.status);
      const raw = await res.text();
      if (Buffer.byteLength(raw)>512*1024) throw new Error('Unexpected published price feed size');
      const data = JSON.parse(raw);
      if (!prices.validate(data)) throw new Error('Invalid previously published price feed');
      if (!prior || data.checkedAt>=prior.checkedAt) prior=data;
    }
  }
  return prior;
}

function sourceFile(snapshot) {
  return "'use strict';\n(() => {\n  const snapshot = "+JSON.stringify(snapshot).replaceAll('<','\\u003c')+
    ";\n  if (typeof module === 'object' && module.exports) module.exports = snapshot;\n  else window.FarmbookPriceSnapshot = snapshot;\n})();\n";
}

async function writeBundle(snapshot) {
  const output = sourceFile(snapshot);
  const path = fileURLToPath(bundled);
  // Keep the previous bundle intact if a source, validation or a file write fails.
  if (await readFile(path,'utf8').catch(()=>null)!==output) {
    const temp = path+'.'+process.pid+'.tmp';
    await writeFile(temp,output);
    await rename(temp,path);
  }
}

async function run() {
  if (process.argv.includes('--archive-published')) {
    const baseline = await previousSnapshot(false);
    const published = await previousSnapshot(true);
    if (published && published.checkedAt > (baseline?.checkedAt || '') &&
        JSON.stringify(published.observations)!==JSON.stringify(baseline?.observations)) {
      await writeBundle(published);
    }
    return;
  }
  const prior = await previousSnapshot(process.argv.includes('--with-published'));
  const snapshot = await refreshPrices(prior);
  await writeBundle(snapshot);
  for (const [key,source] of Object.entries(snapshot.sources)) {
    const rows = snapshot.observations.filter(row=>row.agency===key.toUpperCase());
    console.log(key.toUpperCase()+' · '+source.status+' · '+rows.length+' series · latest period ending '+(rows.map(row=>row.periodEnd).sort().at(-1)||'unavailable'));
    if (source.status!=='ok' && process.env.GITHUB_ACTIONS) console.log('::warning::'+key.toUpperCase()+' was unavailable. See the check result and dated prices in the published feed.');
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  run().catch(err=>{ console.error(err.message); process.exitCode=1; });
}
