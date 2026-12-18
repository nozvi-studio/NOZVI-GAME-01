const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = list.find((t) => t.url.startsWith('https://localhost'));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const p = new Map(); const events = []; let done;
const finished = new Promise((r) => (done = r));
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.method === 'Tracing.dataCollected') events.push(...m.params.value); else if (m.method === 'Tracing.tracingComplete') done(); else if (p.has(m.id)) { p.get(m.id)(m); p.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; p.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.enable');
await send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,blink,cc,gpu', transferMode: 'ReportEvents' });
await send('Page.reload');
await sleep(3600);
await send('Tracing.end');
await finished;
console.log("events", events.length);
const navEv = events.find((e) => e.name === "navigationStart"); const t0 = navEv ? navEv.ts : Math.min(...events.filter((e) => e.ts > 0).map((e) => e.ts)); console.log("nav", !!navEv);
const sum = {};
for (const e of events) {
  if (e.ph !== 'X' || !e.dur) continue;
  const rel = (e.ts - t0) / 1000; if (rel > 3500) continue;
  const k = `${e.name} [${e.tid === events.find((x) => x.name === 'thread_name' && x.args?.name === 'CrRendererMain')?.tid ? 'main' : e.tid}]`;
  sum[k] = sum[k] || { n: 0, ms: 0, max: 0 }; sum[k].n++; sum[k].ms += e.dur / 1000; sum[k].max = Math.max(sum[k].max, e.dur / 1000);
}
const threads = Object.fromEntries(events.filter((e) => e.name === 'thread_name').map((e) => [e.tid, e.args.name]));
const top = Object.entries(sum).sort((a, b) => b[1].ms - a[1].ms).slice(0, 22).map(([k, v]) => { const tid = k.match(/\[(.*)\]/)[1]; return `${v.ms.toFixed(0).padStart(6)} ms  n=${String(v.n).padStart(4)}  max=${v.max.toFixed(0).padStart(4)}  ${k.replace(/\[.*\]/, '')} [${threads[tid] || tid}]`; });
console.log(top.join('\n'));
ws.close(); process.exit(0);
