import assert from 'node:assert/strict';
import test from 'node:test';
import { daReport, fetchDa, parseDaReport } from './da.mjs';

const report = {date:'2026-12-03', url:'https://ilocos.da.gov.ph/wp-content/uploads/December-03-2026-DPI-Ilocos-Region.pdf'};
const pageHeader = 'DAILY PRICE INDEX\nIlocos Region\n(Thursday, December 03, 2026)\nPREVAILING RETAIL\nCOMMODITY    SPECIFICATION    PRICE PER UNIT';
const sample = [
  pageHeader, 'IMPORTED COMMERCIAL RICE', 'Well Milled    Bran streak/kg    52.00',
  'LOCAL COMMERCIAL RICE', 'Well Milled    1-19% bran streak/kg    47.25',
  'Regular Milled    20-40% bran streak/kg    ND/NS',
  '\f' + pageHeader, 'LOWLAND VEGETABLES', 'Eggplant    3-4 Small Bundles    67.75',
  'Tomato    15-18 pcs/kg    67.25', 'HIGHLAND VEGETABLES', 'Carrots    8-10 pcs/kg    118.06',
  'Agri-fishery commodities except egg: peso per kg',
].join('\n');

test('national-subdomain archive selects the newest eligible report in Manila, ignoring order, invalid dates and off-site documents', () => {
  const row = (date, link=report.url) => ({value:{date:date + '-Daily Price Index | Ilocos Region',link}});
  const dates = [row('December 01, 2026'), row('December 03, 2026'), row('December 02, 2026'),
    row('December 04, 2026'), row('December 12, 2026', 'https://example.org/document.pdf')];
  assert.deepEqual(daReport(dates, new Date('2026-12-02T17:00:00Z')), report);
  assert.throws(() => daReport([row('February 30, 2026'), row('December 02, 2026', 'https://example.org/a.pdf')],new Date('2026-12-04')), /no dated/);
});

test('reads the current retail price, records grade and skips unavailable or imported rice', () => {
  const rows = parseDaReport(sample, report);
  assert.deepEqual(rows.map(r=>[r.commodity,r.price]), [['rice',47.25],['eggplant',67.75],['tomato',67.25],['carrot',118.06]]);
  assert(rows.every(r=>r.priceType==='retail' && r.unit==='kg' && r.statistic==='prevailing' &&
    r.area==='Ilocos Region' && r.periodStart===report.date && r.periodEnd===report.date && r.sourceUrl===report.url));
  assert.equal(rows[0].grade,'Local, well-milled · 1-19% bran streak/kg');
});

test('uses the retail observation date when an authenticated Ilocos cover republishes older tables', () => {
  const next = {...report,date:'2026-12-06',url:report.url.replace('-03-','-06-')};
  const cover = 'DEPARTMENT OF AGRICULTURE\nREGIONAL FIELD OFFICE I\nDAILY PRICE INDEX\n(SUNDAY, DECEMBER 06, 2026)\f';
  const rows = parseDaReport(cover + sample,next);
  assert.equal(rows.length,4);
  assert.ok(rows.every(row=>row.periodStart===report.date && row.periodEnd===report.date && row.sourceUrl===next.url));
  assert.throws(()=>parseDaReport(cover.replace('DECEMBER 06','DECEMBER 05') + sample,next),/differs/);
  assert.throws(()=>parseDaReport(cover + sample.replace('December 03','December 07'),next),/differs/);
  assert.throws(()=>parseDaReport(cover + sample.replace('December 03','December 04'),next),/differs/);
});

test('rejects contradictory dates, changed units, misaligned or duplicated columns and incomplete reports', () => {
  for (const [needle,replacement] of [
    ['December 03','November 03'], ['except egg: peso per kg','per crate'],
    ['67.25','67.25 to 75'], ['67.25','20    67.25'], ['67.25','67.25\nTomato    70.00'],
    ['LOWLAND VEGETABLES','OTHER PRODUCTS'], ['PREVAILING RETAIL','PREVAILING WHOLESALE'],
  ]) assert.throws(()=>parseDaReport(sample.replace(needle,replacement), report));
});

test('refuses wrong archive origins, HTML posing as PDF and oversized responses', async () => {
  let requests = 0;
  const feed = 'https://ilocos.da.gov.ph/wp-admin/admin-ajax.php?action=wp_ajax_ninja_tables_public_action&table_id=10640&target_action=get-all-data';
  const fixture = ['{"data_request_url":'+JSON.stringify(feed)+'}',
    JSON.stringify([{value:{date:'December 03, 2026-Daily Price Index | Ilocos Region',link:report.url}}]),'HTML instead of PDF'];
  await assert.rejects(fetchDa({fetchImpl:async ()=>new Response(fixture[requests++]), now:new Date('2026-12-04')}), /not a PDF/);
  assert.equal(requests, 3);
  await assert.rejects(fetchDa({fetchImpl:async()=>new Response(fixture[0].replace('ilocos.da.gov.ph','example.org'))}), /table is unavailable/);
  await assert.rejects(fetchDa({fetchImpl:async()=>new Response('short', {headers:{'Content-Length':40_000_000}})}), /exceeds/);
});
