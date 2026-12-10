import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename, join } from "node:path";
import catalog from "../farmbook/crop-catalog.js";
import tradeGuide from "../farmbook/trade-guide.js";
import tradeSnapshot from "../farmbook/trade-snapshot.js";
import prices from "../farmbook/prices.js";
import priceSnapshot from "../farmbook/price-snapshot.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const base = "https://phil-agribuddy.web.app";
const pages = process.argv.includes("--github-pages");
const out = join(root, "dist-site");
const stamp = join(out, ".farmbook-build");
if (!tradeGuide.validate(tradeSnapshot)) throw new Error("The bundled trade guide is invalid.");
if (!prices.validate(priceSnapshot)) throw new Error("The official price snapshot is invalid.");
if (existsSync(out) && !existsSync(stamp)) {
  throw new Error("dist-site already exists outside the Agri Buddy build. Move it before building.");
}
if (existsSync(out)) await rm(out, {recursive:true});
await mkdir(out);
await writeFile(stamp,"Agri Buddy static output\n");

async function copy(source,destination) {
  await cp(join(root,source),join(out,destination),{recursive:true,filter:path=>!basename(path).startsWith(".")});
}
for (const name of ["index.html","landing.css","landing.js"]) {
  await copy("landing/"+name,name);
}
if (existsSync(join(root,"landing/assets"))) await copy("landing/assets","assets");
await copy("qr","qr");
await copy("public-media/farmbook-pitch.pdf","media/farmbook-pitch.pdf");
await copy("Farmbook - Mula sa Bukid.mp4","media/farmbook.mp4");
for (const format of ["landscape","portrait"]) {
  await copy("public-media/farmbook-features-"+format+"-web.mp4","media/farmbook-features-"+format+".mp4");
}
await copy("public-media/farmbook-features.vtt","media/farmbook-features.vtt");
await copy("public-media/farmbook-features-fil.vtt","media/farmbook-features-fil.vtt");
await copy("farmbook/assets","app/assets");
await copy("farmbook/mark.svg","app/mark.svg");
if (pages) {
  await mkdir(join(out,"api/v1"),{recursive:true});
  await writeFile(join(out,"api/v1/crops.json"),JSON.stringify(catalog)+"\n");
  await writeFile(join(out,"api/v1/trade-guide.json"),JSON.stringify(tradeSnapshot)+"\n");
  await writeFile(join(out,"api/v1/prices.json"),JSON.stringify(priceSnapshot)+"\n");
  const landing=await readFile(join(out,"index.html"),"utf8");
  await writeFile(join(out,"index.html"),landing.replaceAll('href="./app/', 'href="'+base+'/app/').replaceAll('href="./download"', 'href="'+base+'/download"'));
  const app=base+"/app/";
  await writeFile(join(out,"app/index.html"),'<!doctype html><html lang="en"><meta charset="utf-8"><title>Open Agri Buddy</title><meta http-equiv="refresh" content="0;url='+app+'"><script>location.replace("'+app+'"+location.search+location.hash)</script><p><a href="'+app+'">Open the Agri Buddy market</a></p></html>');
} else {
  for (const file of ["index.html","app.js","flows.js","listing-photos.js","backend-config.js","backend.js","firebase-shared.js","market-data.js","price-snapshot.js","prices.js","farmbook.css","flows.css","crop-catalog.js","trade-guide.js","trade-snapshot.js","accounts.css","accounts.js","farm-pro.js","film.css","film.js","buddy.css","buddy-media.js","buddy-deals.js","buddy.js"]) {
    await copy("farmbook/"+file,"app/"+file);
  }
}
console.log("Built the Agri Buddy " + (pages ? "GitHub Pages" : "Firebase Hosting") + " site in dist-site/.");
