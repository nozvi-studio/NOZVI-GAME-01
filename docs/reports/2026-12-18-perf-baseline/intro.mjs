const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = list.find((t) => t.url.startsWith('https://localhost'));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const p = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (p.has(m.id)) { p.get(m.id)(m); p.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; p.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.enable');
const probe = `(() => {
  const s = window.__introStats = { frames: [], long: [], t0: performance.now() };
  const tick = (t) => { s.frames.push(t); if (t - s.t0 < 4200) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => s.long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true }); } catch {}
})();`;
const { result } = await send('Page.addScriptToEvaluateOnNewDocument', { source: probe });
await send('Page.reload', { ignoreCache: false });
await sleep(5000);
const r = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const s = window.__introStats; const d = s.frames.slice(1).map((x, i) => x - s.frames[i]); const buckets = [0,1000,2000,3000,4200].map((b, i, a) => { if (i === a.length - 1) return null; const seg = []; let t = s.frames[0]; for (let k = 0; k < d.length; k++) { t += d[k]; const rel = t - s.t0; if (rel >= b && rel < a[i+1]) seg.push(d[k]); } seg.sort((x, y) => x - y); return { from: b, fps: +(seg.length / ((a[i+1] - b) / 1000)).toFixed(1), p50: seg[Math.floor(seg.length*.5)]?.toFixed(1), max: seg[seg.length-1]?.toFixed(1) }; }).filter(Boolean); return { buckets, slow: d.filter((x) => x > 34).length, total: d.length, long: s.long, fonts: [...document.fonts].filter(f => f.family.includes('Unbounded')).map(f => f.weight + ':' + f.status) }; })()` });
console.log(JSON.stringify(r.result.result.value, null, 1));
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: result.identifier });
ws.close(); process.exit(0);
