import { createServer } from "node:http";
import { open } from "node:fs/promises";
import { resolve, sep, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";

const root = fileURLToPath(new URL("../farmbook/", import.meta.url)).replace(/[/\\]$/, "");
const media = fileURLToPath(new URL("../public-media/", import.meta.url));
const tourFiles = new Map([
  ["/media/farmbook-features-portrait.mp4","farmbook-features-portrait-web.mp4"],
  ["/media/farmbook-features-landscape.mp4","farmbook-features-landscape-web.mp4"],
  ["/media/farmbook-features.vtt","farmbook-features.vtt"],
  ["/media/farmbook-features-fil.vtt","farmbook-features-fil.vtt"]
]);
const port = Number(process.env.FARMBOOK_PORT || 4173);
const types = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".webp":"image/webp",".gif":"image/gif",".png":"image/png",".woff2":"font/woff2",".txt":"text/plain; charset=utf-8",".mp4":"video/mp4",".vtt":"text/vtt; charset=utf-8"};
const server = createServer(async (request, response) => {
  if (!["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, {Allow:"GET, HEAD"}).end(); return;
  }
  let file;
  try {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const tour = tourFiles.get(path);
    const target = tour ? resolve(media,tour) : resolve(root, "." + (path === "/" ? "/index.html" : path));
    if (!tour && !target.startsWith(root + sep)) { response.writeHead(403).end(); return; }
    file = await open(target, "r");
    const meta = await file.stat();
    if (!meta.isFile()) { response.writeHead(404).end(); return; }
    const headers = {"Content-Type":types[extname(target)] || "application/octet-stream", "Content-Length":meta.size, "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff"};
    let code=200, stream={autoClose:false};
    if (extname(target) === ".mp4") {
      headers["Accept-Ranges"]="bytes";
      const range=request.headers.range;
      if (range) {
        const parts=/^bytes=(\d*)-(\d*)$/.exec(range);
        const start=parts?.[1] ? Number(parts[1]) : Math.max(0,meta.size-Number(parts?.[2]));
        const end=parts?.[1] && parts[2] ? Math.min(meta.size-1,Number(parts[2])) : meta.size-1;
        if (!parts || !(parts[1] || parts[2]) || !Number.isSafeInteger(start) || start>end) {
          response.writeHead(416,{"Content-Range":"bytes */"+meta.size}).end(); return;
        }
        headers["Content-Range"]="bytes "+start+"-"+end+"/"+meta.size;
        headers["Content-Length"]=end-start+1;
        stream={autoClose:false,start,end};
        code=206;
      }
    }
    response.writeHead(code, headers);
    if (request.method === "HEAD") response.end();
    else await pipeline(file.createReadStream(stream), response);
  } catch {
    if (!response.headersSent) response.writeHead(404);
    response.end();
  } finally { await file?.close(); }
});
server.on("error", error => {
  console.error(error.code === "EADDRINUSE" ? "Preview port is busy. Set FARMBOOK_PORT to another port." : "Could not start the local preview.");
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () => console.log("Agri Buddy preview at http://127.0.0.1:" + server.address().port));
