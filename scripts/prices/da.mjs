import { spawnSync } from 'node:child_process';

const origin = 'https://ilocos.da.gov.ph';
const archive = origin + '/?page_id=10634';
const months = 'january february march april may june july august september october november december'.split(' ');

// The printed sections distinguish local and imported rice with identical row labels.
const products = new Map([
  ['LOCAL COMMERCIAL RICE', [
    ['Well Milled', 'rice', 'Bigas', 'Local, well-milled'],
    ['Regular Milled', 'rice', 'Bigas', 'Local, regular-milled'],
    ['Glutinous', 'glutinous-rice', 'Malagkit', 'Local, glutinous'],
  ]],
  ['LOWLAND VEGETABLES', [
    ['Eggplant', 'eggplant', 'Talong', ''],
    ['Tomato', 'tomato', 'Kamatis', ''],
    ['Ampalaya', 'bitter-gourd', 'Ampalaya', ''],
    ['Sitao', 'string-bean', 'Sitaw', ''],
  ]],
  ['HIGHLAND VEGETABLES', [
    ['Carrots', 'carrot', 'Karot', ''],
    ['White Potato', 'potato', 'Patatas', 'White'],
    ['Chayote', 'chayote', 'Sayote', ''],
  ]],
]);

function reportDate(value) {
  const match = /\b([a-z]+)\s+(\d{1,2}),\s*(20\d\d)\b/i.exec(value);
  if (!match) return null;
  const month = months.indexOf(match[1].toLowerCase()) + 1;
  const day = Number(match[2]), year = Number(match[3]);
  if (!month || !day || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;
  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

export function daReport(index, now) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Manila',
    year:'numeric', month:'2-digit', day:'2-digit' }).format(now);
  let latest;
  for (const { value } of index) {
    if (typeof value?.date !== 'string' || !/daily price index|\bDPI\b/i.test(value.date)) continue;
    const date = reportDate(value.date);
    if (!date || date > today || (latest && latest.date >= date)) continue;
    const url = URL.canParse(value.link) && new URL(value.link);
    if (!url || url.origin !== origin || !/^\/wp-content\/uploads\/[\w./%-]+\.pdf$/i.test(url.pathname)
        || url.username || url.password || url.search || url.hash) continue;
    latest = { date, url:url.href };
  }
  if (!latest) throw new Error('DA Ilocos has no dated price report in its public archive.');
  return latest;
}

export function parseDaReport(text, report) {
  const pages = text.split('\f');
  if (!/agri[- ]fishery commodities except egg[s]?\s*:\s*pesos? per (?:kg|kilogram)/i.test(text)) {
    throw new Error('DA Ilocos peso-per-kilogram unit note is missing.');
  }
  const retailPage = /DAILY PRICE INDEX\s+Ilocos Region\s*\(/i;
  const cover = pages[0];
  const datedCover = !retailPage.test(cover) && /^\s*DEPARTMENT OF AGRICULTURE\s+REGIONAL FIELD OFFICE I\s+DAILY PRICE INDEX\s*\(/i.test(cover)
    && reportDate(cover.slice(0, 420)) === report.date;
  const rows = [], found = new Set();
  let observationDate;
  for (const page of pages) {
    // The file includes a cover and unrelated product groups. Use only dated retail tables.
    if (!retailPage.test(page)) continue;
    const date = reportDate(page.slice(0, 420));
    // A later bulletin can carry forward the previous market day's tables.
    if (!date || date > report.date || (!datedCover && date !== report.date)
        || (observationDate && date !== observationDate) || !/PREVAILING RETAIL/i.test(page)) {
      throw new Error('DA Ilocos report date or retail table header differs from the archive.');
    }
    observationDate = date;
    let section;
    for (const line of page.split(/\r?\n/)) {
      const clean = line.trim();
      if (!clean) continue;
      if (products.has(clean) || /^[A-Z][A-Z &-]+$/.test(clean)) {
        section = products.get(clean);
        continue;
      }
      if (!section) continue;
      const [name, ...cells] = clean.split(/\s{2,}/);
      const product = section.find(([row]) => row === name);
      if (!product) continue;
      const [, commodity, label, variety] = product;
      const key = commodity + '/' + variety;
      if (found.has(key)) throw new Error('Ambiguous duplicate in DA Ilocos retail table.');
      found.add(key);
      const rawPrice = cells.pop();
      if (/^(?:ND\s*\/\s*NS|N\s*\/\s*A|ND|NS|[-–—]+)$/i.test(rawPrice)) continue;
      if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/.test(rawPrice || '')) {
        throw new Error('Unrecognized price column in DA Ilocos report.');
      }
      const price = Number(rawPrice.replace(/,/g, ''));
      if (price <= 0 || cells.length > 1) throw new Error('Invalid DA Ilocos retail price row.');
      rows.push({commodity, label, grade:[variety, ...cells].filter(Boolean).join(' · '),
        area:'Ilocos Region', level:'region', priceType:'retail', statistic:'prevailing',
        unit:'kg', price, periodStart:observationDate, periodEnd:observationDate, sourceUrl:report.url});
    }
  }
  // Recognize the three core groups even if a seasonal product is unavailable.
  if (!found.has('rice/Local, well-milled') || !found.has('tomato/') || !found.has('carrot/') || !rows.length) {
    throw new Error('DA Ilocos retail table layout is incomplete or has changed.');
  }
  return rows;
}

async function download(fetchImpl, url, maximum) {
  const response = await fetchImpl(url, {signal:AbortSignal.timeout(35000), redirect:'error',
    headers:{'User-Agent':'AgriBuddy-price-monitor/1.0 (+https://github.com/Gabmac222/phil-agribuddy)'}});
  if (!response.ok) throw new Error('DA Ilocos returned HTTP ' + response.status + '.');
  if (Number(response.headers.get('content-length')) > maximum) throw new Error('DA Ilocos file exceeds expected size.');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maximum) throw new Error('DA Ilocos file exceeds expected size.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function fetchDa({fetchImpl=fetch, now=new Date()}={}) {
  const html = (await download(fetchImpl, archive, 3_000_000)).toString('utf8');
  // The public archive's table widget provides a time-limited read URL in its HTML.
  const match = /"data_request_url"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(html);
  const url = match && new URL(JSON.parse(match[1]));
  if (!url || url.origin !== origin || url.pathname !== '/wp-admin/admin-ajax.php' ||
      url.searchParams.get('action') !== 'wp_ajax_ninja_tables_public_action' ||
      url.searchParams.get('target_action') !== 'get-all-data' || url.searchParams.get('table_id') !== '10640') {
    throw new Error('DA Ilocos public price table is unavailable.');
  }
  const index = JSON.parse((await download(fetchImpl, url, 5_000_000)).toString('utf8'));
  if (!Array.isArray(index)) throw new Error('DA Ilocos archive returned an unexpected response.');
  const report = daReport(index, now);
  const pdf = await download(fetchImpl, report.url, 12_000_000);
  if (!pdf.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('DA Ilocos report is not a PDF.');
  const result = spawnSync('pdftotext', ['-f','1','-l','25','-layout','-enc','UTF-8','-','-'], {
    input:pdf, encoding:'utf8', timeout:15000, maxBuffer:2_000_000,
  });
  if (result.error || result.status !== 0) throw new Error('Could not read DA Ilocos PDF. Install Poppler pdftotext and check the report.');
  return parseDaReport(result.stdout, report);
}
