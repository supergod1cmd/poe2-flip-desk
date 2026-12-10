// Makes a pretend 1.0.x data folder for the end-to-end test: a desk with a few prices, two readings,
// a temporary download file that 1.1 should clean up, and a capture picture for the reader stand-in.
// node --experimental-strip-types e2e/make-home.ts <home>
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { defaults, liveInit } from '../core/src/index.ts';

const home = process.argv[2];
const data = path.join(home, 'PoE2 Flip Desk');
fs.mkdirSync(path.join(data, 'captures'), { recursive: true });
const st: any = liveInit(defaults());
st.rates.c = '100';
st.rates.divC = '6';
const it = st.items.find((i: any) => i.id === 'orb-of-annulment');
it.r.ex.b = ['1', '45', ''];
fs.writeFileSync(path.join(data, 'state.json'), '﻿' + JSON.stringify(st));
fs.writeFileSync(
  path.join(data, 'scans.jsonl'),
  [
    { t: Date.now() - 60e3, want: 'orb-of-annulment', have: 'exalted-orb', A: [[1, 45, 3]], C: [[1, 40, 9]], mr: [1, 44] },
    { t: Date.now() - 30e3, fail: 'Currency Exchange not found on screen.' }
  ]
    .map(x => JSON.stringify(x))
    .join('\n') + '\n'
);
fs.writeFileSync(path.join(data, 'ninja.json'), '{}');

// a 640×400 grey picture (PNG written by hand: no packages needed)
const W = 640,
  H = 400;
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) raw.fill(40 + ((x ^ y) & 31), y * (W * 3 + 1) + 1 + x * 3, y * (W * 3 + 1) + 4 + x * 3);
const crcT = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b: Buffer) => {
  let c = 0xffffffff;
  for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (t: string, d: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(d.length);
  const td = Buffer.concat([Buffer.from(t), d]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr.set([8, 2, 0, 0, 0], 8);
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
fs.writeFileSync(path.join(home, 'capture.png'), png);
fs.writeFileSync(path.join(home, 'ocr.json'), JSON.stringify([{ lines: [{ t: 'I want', w: [['I', 50, 20, 8, 20], ['want', 62, 20, 40, 20]] }] }]));
console.log('pretend 1.0.x folder in', data);
