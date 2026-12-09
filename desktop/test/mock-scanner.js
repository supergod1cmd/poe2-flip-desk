const fs = require('fs'),
  rl = require('readline');
const path = require('path');
const dir = process.argv[process.argv.length - 1];
const log = m => fs.appendFileSync(dir + '/mock-log.txt', m + '\n');
const send = o => process.stdout.write('@@' + JSON.stringify(o) + '\n');
const EP = +(process.env.PFD_TEST_EPOCH || 0);
const rec = (t, ex) => ({
  t,
  dev: 'friend-pc',
  by: 'friend',
  want: { id: 'orb-of-annulment', name: 'Orb of Annulment' },
  have: { id: 'exalted-orb', name: 'Exalted Orb' },
  A: [[1, ex, 10]],
  C: [[ex + 5, 1, 10]],
  mr: null
});
send({ hello: 1, ocr: true, lang: 'en-US', langs: 'en-US', err: '', ps: 'mock', max: 10000 });
rl.createInterface({ input: process.stdin })
  .on('line', ln => {
    if (!ln.trim()) return;
    let c;
    try {
      c = JSON.parse(ln);
    } catch (e) {
      return;
    }
    log(c.op + ' ' + (c.method || '') + ' ' + decodeURIComponent(c.url || ''));
    if (c.op === 'ping') return send({ id: c.id, pong: 1 });
    if (c.op === 'http') {
      let body = '';
      if (c.method === 'GET' && /readings\?select=id,player,rec/.test(c.url))
        body = JSON.stringify([
          { id: 5, player: 'friend', rec: rec(EP - 3600e3, 99) },
          { id: 6, player: 'friend', rec: rec(EP + 60e3, 150) }
        ]);
      else if (c.method === 'GET') body = '[]';
      fs.writeFileSync(c.file.replace(/\\/g, '/'), body);
      return send({ id: c.id, code: c.method === 'GET' ? 200 : 201 });
    }
    if (c.op === 'quit') process.exit(0);
    send({ id: c.id, err: 'mock: ' + c.op + ' not supported' });
  })
  .on('close', () => process.exit(0));
