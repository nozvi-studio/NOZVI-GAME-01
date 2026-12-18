// Minimal CDP client for the app WebView (forwarded to 127.0.0.1:9222).
// usage: node cdp.mjs eval "<expr>" | tap <cssX> <cssY> | swipe x1 y1 x2 y2 ms | metrics | canvases
const [, , cmd, ...args] = process.argv;
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = list.find((t) => t.url.startsWith('https://localhost'));
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.onmessage = (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
};
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const i = ++id;
    pending.set(i, resolve);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  return r.result?.exceptionDetails ? r.result.exceptionDetails : r.result?.result?.value;
};
const touch = (type, x, y) =>
  send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });

if (cmd === 'eval') console.log(JSON.stringify(await evaluate(args[0]), null, 1));
if (cmd === 'tap') {
  const [x, y] = args.map(Number);
  await touch('touchStart', x, y);
  await sleep(60);
  await touch('touchEnd', x, y);
  console.log('tapped', x, y);
}
if (cmd === 'swipe') {
  const [x1, y1, x2, y2, ms = 400] = args.map(Number);
  const steps = Math.max(5, Math.round(ms / 16));
  await touch('touchStart', x1, y1);
  for (let s = 1; s <= steps; s++) {
    await touch('touchMove', x1 + ((x2 - x1) * s) / steps, y1 + ((y2 - y1) * s) / steps);
    await sleep(ms / steps);
  }
  await touch('touchEnd', x2, y2);
  console.log('swiped');
}
if (cmd === 'metrics') {
  await send('Performance.enable');
  const m = (await send('Performance.getMetrics')).result.metrics;
  const pick = ['JSHeapUsedSize', 'JSHeapTotalSize', 'Nodes', 'TaskDuration', 'ScriptDuration', 'LayoutDuration'];
  console.log(Object.fromEntries(m.filter((x) => pick.includes(x.name)).map((x) => [x.name, x.value])));
}
if (cmd === 'images') {
  await send('Runtime.enable');
  const proto = await send('Runtime.evaluate', { expression: 'HTMLImageElement.prototype' });
  const q = await send('Runtime.queryObjects', { prototypeObjectId: proto.result.result.objectId });
  const r = await send('Runtime.callFunctionOn', { objectId: q.result.objects.objectId, functionDeclaration: 'function(){return this.map(i=>({w:i.naturalWidth,h:i.naturalHeight,mb:+(i.naturalWidth*i.naturalHeight*4/1048576).toFixed(2),src:(i.src||"").slice(0,60)}))}', returnByValue: true });
  const all = r.result.result.value; all.sort((a, b) => b.mb - a.mb);
  console.log('images: ' + all.length + ', total ' + all.reduce((n, c) => n + c.mb, 0).toFixed(1) + ' MB');
  console.log(JSON.stringify(all.slice(0, 30), null, 0));
}
if (cmd === 'canvases') {
  // Every live canvas (Phaser Text, CanvasTexture, game canvas) with its pixel size.
  await send('Runtime.enable');
  const proto = await send('Runtime.evaluate', { expression: 'HTMLCanvasElement.prototype' });
  const q = await send('Runtime.queryObjects', { prototypeObjectId: proto.result.result.objectId });
  const r = await send('Runtime.callFunctionOn', {
    objectId: q.result.objects.objectId,
    functionDeclaration:
      'function(){return this.map(c=>({w:c.width,h:c.height,mb:+(c.width*c.height*4/1048576).toFixed(2)}))}',
    returnByValue: true,
  });
  const all = r.result.result.value;
  all.sort((a, b) => b.mb - a.mb);
  const total = all.reduce((n, c) => n + c.mb, 0);
  console.log(`canvases: ${all.length}, total ${total.toFixed(1)} MB (RGBA)`);
  console.log(JSON.stringify(all.slice(0, 25)));
}

if (cmd === 'profile') {
  const secs = Number(args[0] ?? 5);
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: 500 });
  await send('Profiler.start');
  await sleep(secs * 1000);
  const { profile } = (await send('Profiler.stop')).result;
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas;
  profile.samples.forEach((sid, i) => {
    const n = byId.get(sid);
    const f = n.callFrame;
    const key = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber + 1}:${f.columnNumber + 1}`;
    self.set(key, (self.get(key) ?? 0) + (dt[i] ?? 0));
  });
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  const idle = [...self.entries()].filter(([k]) => k.startsWith('(idle)')).reduce((a, [, v]) => a + v, 0);
  console.log(`sampled ${(total / 1000).toFixed(0)} ms, idle ${(idle / 1000).toFixed(0)} ms, busy ${((total - idle) / total * 100).toFixed(0)}%`);
  [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log(`${(v / 1000).toFixed(0).padStart(6)} ms  ${k}`));
  if (args[1]) require('fs');
}
ws.close();
process.exit(0);
