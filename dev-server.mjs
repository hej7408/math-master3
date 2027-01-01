/* 수학박사 로컬 서버 — 내 컴퓨터에서 AI 기능까지 시험할 때 씁니다.
 *   1) npm install          (처음 한 번)
 *   2) .env.example 을 .env 로 복사해 값 채우기
 *   3) npm run dev          → http://localhost:5199
 * 이 컴퓨터(127.0.0.1)에서만 열리고, .env 같은 숨김 파일은 절대 내보내지 않습니다.
 */
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 5199;
if (existsSync(path.join(ROOT, ".env"))) process.loadEnvFile(path.join(ROOT, ".env"));

let ai = null, aiErr = "";
try { ai = (await import("./netlify/functions/ai.mjs")).default; } catch (e) { aiErr = e.code === "ERR_MODULE_NOT_FOUND" ? "npm install 을 먼저 실행해 주세요." : e.message; }

const TYPE = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".mp3": "audio/mpeg", ".cur": "image/x-icon", ".md": "text/plain" };

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (url.pathname === "/api/ai") {
      if (!ai) { res.writeHead(503, { "content-type": "application/json; charset=utf-8" }); return res.end(JSON.stringify({ error: "no_sdk", message: aiErr })); }
      const chunks = []; for await (const c of req) chunks.push(c);
      const r = await ai(new Request(url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) }), { ip: "local" });
      res.writeHead(r.status, Object.fromEntries(r.headers)); return r.body ? Readable.fromWeb(r.body).pipe(res) : res.end();
    }
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html", file = path.resolve(ROOT, rel);
    const hidden = path.relative(ROOT, file).split(path.sep).some((s) => s.startsWith(".") || s === "node_modules");
    if (hidden || !(await stat(file)).isFile()) throw 0;
    res.writeHead(200, { "content-type": (TYPE[path.extname(file).toLowerCase()] || "application/octet-stream") + "; charset=utf-8", "cache-control": "no-store" });
    res.end(await readFile(file));
  } catch { if (!res.headersSent) res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); res.end("없는 파일이에요."); }
}).listen(PORT, "127.0.0.1", () => {
  const ok = process.env.ANTHROPIC_API_KEY && process.env.CLASS_CODE;
  console.log(`수학박사 → http://localhost:${PORT}\nAI: ${!ai ? "꺼짐 — " + aiErr : ok ? "켜짐 (실제 API 요금이 나갑니다)" : "꺼짐 — .env 에 ANTHROPIC_API_KEY 와 CLASS_CODE 를 넣어 주세요."}`);
});
