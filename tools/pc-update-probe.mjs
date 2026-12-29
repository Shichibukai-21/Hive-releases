// Windows only (pc-update-probe.yml): installs a published Hive Beta, starts it, and asks its own updater for the newest one,
// printing how long each step takes and the real error, which the app doesn't show. Nothing is installed over it.
//   node tools/pc-update-probe.mjs <setup.exe>
import { execFileSync, spawn } from "node:child_process";
import { join, resolve } from "node:path";
const PORT = 9333, wait = (ms) => new Promise((r) => setTimeout(r, ms));
execFileSync(resolve(process.argv[2]), ["/S"], { timeout: 180_000 });
const app = spawn(join(process.env.LOCALAPPDATA, "Hive Beta", "hive-beta.exe"), [], { env: { ...process.env, HIVE_TEST_PORT: String(PORT) }, stdio: "ignore" });
let page;
for (let i = 0; i < 45 && !page; i++) { await wait(1000); page = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json()).then((l) => l.find((t) => t.type === "page" && /tauri/.test(t.url))).catch(() => null); }
if (!page) { console.log("no page"); app.kill(); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let n = 0; const waiting = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) waiting.get(m.id)?.(m.result); };
const ask = (expression) => new Promise((r) => { waiting.set(++n, r); ws.send(JSON.stringify({ id: n, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } })); }).then((x) => x?.result?.value);
for (let i = 0; i < 40 && !(await ask("!!window.__TAURI_INTERNALS__?.invoke")); i++) await wait(500);
console.log("running", await ask("window.__TAURI_INTERNALS__.invoke('plugin:app|version')"));
for (let i = 1; i <= 3; i++) {
  console.log(`try ${i}:`, await ask(`(async () => {
    const T = window.__TAURI_INTERNALS__, t0 = performance.now(), at = () => ((performance.now() - t0) / 1000).toFixed(1) + "s", out = [];
    try {
      const u = await T.invoke("plugin:updater|check", { timeout: 60000 });
      out.push("check " + at() + " " + (u ? u.version : "nothing new"));
      if (u) {
        let got = 0, first = "";
        const id = T.transformCallback((m) => { const e = m?.message ?? m; if (e?.event === "Started" && !first) first = at(); if (e?.event === "Progress") got += e.data.chunkLength; });
        try { await T.invoke("plugin:updater|download", { rid: u.rid, onEvent: "__CHANNEL__:" + id, timeout: 60000 }); out.push("download done " + at()); }
        catch (e) { out.push("download FAILED " + at() + ": " + String(e?.message ?? e)); }
        out.push("first byte " + (first || "never") + ", got " + got);
      }
    } catch (e) { out.push("check FAILED " + at() + ": " + String(e?.message ?? e)); }
    return out.join(" | ");
  })()`));
}
ws.close(); app.kill(); process.exit(0);
