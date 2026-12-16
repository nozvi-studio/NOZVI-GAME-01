import { writeFileSync } from 'node:fs';
const [,, outDir, ...names] = process.argv;
const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const page = list.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map();
ws.onmessage = m => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
for (const n of names) {
  const expr = `(async () => {
    const buf = await (await fetch('${n}.m4a')).arrayBuffer();
    const dec = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(buf);
    let peak = 0; for (let c = 0; c < dec.numberOfChannels; c++) { const x = dec.getChannelData(c); for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > peak) peak = a; } }
    const SR = 22050, off = new OfflineAudioContext(1, Math.ceil(dec.duration * SR), SR);
    const s = off.createBufferSource(); s.buffer = dec; s.connect(off.destination); s.start();
    const d = (await off.startRendering()).getChannelData(0);
    const i16 = new Int16Array(d.length); for (let i = 0; i < d.length; i++) i16[i] = Math.max(-1, Math.min(1, d[i])) * 32767;
    const u8 = new Uint8Array(i16.buffer); let bin = ''; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return JSON.stringify({ duration: dec.duration, sampleRate: dec.sampleRate, channels: dec.numberOfChannels, peak, sr: SR, pcm: btoa(bin) });
  })()`;
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) { console.log(n, 'ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 300)); continue; }
  writeFileSync(`${outDir}/${n}.json`, r.result.result.value); console.log(n, 'ok', r.result.result.value.length);
}
ws.close();
