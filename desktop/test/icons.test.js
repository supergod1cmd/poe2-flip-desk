// Without the built-in icon sprite (public builds), the base orbs, catalysts etc. must get
// downloaded pictures. The stand-in scanner plays poe.ninja and the image host.
const { _electron: electron } = require('playwright-core');
const fs = require('fs'),
  os = require('os'),
  path = require('path');

(async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pfd-i-'));
  const app = await electron.launch({
    args: [
      '--no-sandbox',
      '--disable-gpu',
      '--user-data-dir=' + path.join(home, 'electron'),
      path.join(__dirname, '..')
    ],
    env: Object.assign({}, process.env, {
      PFD_TEST_PLATFORM: 'win32',
      PFD_TEST_PS: path.join(__dirname, 'mock-scanner.js'),
      PFD_TEST_HOME: home
    })
  });
  const w = await app.firstWindow();
  const errs = [];
  w.on('pageerror', e => errs.push(e.message));
  const ids = ['exalted-orb', 'chaos-orb', 'divine-orb', 'orb-of-annulment', 'flesh-catalyst'];
  let r = null;
  for (let i = 0; i < 40; i++) {
    await w.waitForTimeout(500);
    r = await w.evaluate(ids => {
      const fd = window.__fd;
      return {
        sprite: fd.ICONS_HAS_SPRITE,
        have: ids.filter(id => /^data:image\//.test(fd.ICONS[id] || '')),
        img: ids.filter(id => /<img /.test(fd.icon(fd.item(id), 24)))
      };
    }, ids);
    if (r.img.length === ids.length) break;
  }
  // the app saves icons.json when its download loop ends, a moment after the pictures appear
  const file = path.join(home, 'PoE2 Flip Desk', 'icons.json');
  let saved = [];
  for (let i = 0; i < 30; i++) {
    try {
      saved = Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')));
    } catch (e) {}
    if (ids.every(id => saved.includes(id))) break;
    await w.waitForTimeout(500);
  }
  await app.close();
  console.log(
    JSON.stringify(
      {
        builtInSprite: r.sprite,
        downloaded: r.have,
        shownAsPicture: r.img,
        savedToIconsJson: ids.filter(id => saved.includes(id))
      },
      null,
      1
    )
  );
  const ok =
    r.sprite === false && r.img.length === ids.length && ids.every(id => saved.includes(id)) && !errs.length;
  console.log(ok ? 'ICON TEST PASSED' : 'ICON TEST FAILED', errs);
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
