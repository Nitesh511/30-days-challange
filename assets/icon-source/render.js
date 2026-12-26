// node assets/icon-source/render.js ui | app     (the preview server must be running on 8090)
// ui = src/icons/png    app = assets/*.png (first the marker ink, then the pictures)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '../..'), tmp = path.join(root, 'public/icons-tmp'), look = path.join(root, '.look');
const FONT = `@font-face{font-family:Print;src:url(data:font/ttf;base64,${fs.readFileSync(path.join(root, 'assets/fonts/Besley-Bold.ttf')).toString('base64')})}`;
// shots: [file, html, w, h] placed on one see-through page and cut out one by one
function render(name, shots) {
  fs.mkdirSync(tmp, { recursive: true }); fs.mkdirSync(look, { recursive: true });
  let y = 0, w = 0; const steps = [], html = [];
  for (const [file, h, W, H] of shots) { html.push(`<div style="position:absolute;left:0;top:${y}px;width:${W}px;height:${H}px;overflow:hidden">${h}</div>`); steps.push({ shot: file.replace(/\.png$/, ''), clip: [0, y, W, H] }); y += H; w = Math.max(w, W); }
  fs.writeFileSync(path.join(tmp, name + '.html'), `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>${FONT}*{margin:0;padding:0}svg,canvas{display:block}</style><div id=root><div>${html.join('')}</div></div>`);
  const job = path.join(look, name + '.job.json');
  fs.writeFileSync(job, JSON.stringify({ url: `/icons-tmp/${name}.html`, w, h: y, dpr: 1, transparent: true, out: root, steps }));
  console.log(execFileSync('node', [path.join(root, 'tools/look.js'), job], { cwd: root, env: { ...process.env, LOOK_TMP: look } }).toString().trim());
  fs.rmSync(job); fs.rmSync(path.join(tmp, name + '.html'));
  for (const [file, , W, H] of shots) { const b = fs.readFileSync(path.join(root, file)); if (b.readUInt32BE(16) !== W || b.readUInt32BE(20) !== H) throw Error(file + ' has the wrong size'); }
}
module.exports = render;
if (require.main === module) {
  const what = process.argv[2] ?? 'ui';
  if (what === 'ui') {
    const ui = require('./ui-icons.js');
    render('ui', Object.keys(ui).filter(n => n !== 'svg').flatMap(n => [1, 2, 3, 4].map(k => [`src/icons/png/${n}${k > 1 ? `@${k}x` : ''}.png`, ui.svg(n, 24 * k), 24 * k, 24 * k])));
  }
  if (what === 'app') {
    let a = require('./app-icon.js');
    render('ink', [['assets/icon-source/ink.png', a.inkPage(), 1024, 1024]]);
    const full = '0 0 1024 1024', seen = '170.667 170.667 682.667 682.667';   // seen = the 72 dp that a launcher shows
    // Android cuts the splash picture to a circle of radius 341: the soft shadow must be gone before that line.
    const fade = art => `<defs><radialGradient id="fd" gradientUnits="userSpaceOnUse" cx="512" cy="512" r="338"><stop offset=".905" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient><mask id="fm" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="url(#fd)"/></mask></defs><g mask="url(#fm)">${art}</g>`;
    const svg = (px, box, art) => `<svg width="${px}" height="${px}" viewBox="${box}">${a.defs}${art}</svg>`;
    render('app', [
      ['assets/icon.png', svg(1024, seen, a.wall() + a.calendar()), 1024, 1024],
      ['assets/android-icon-foreground.png', svg(1024, full, a.calendar()), 1024, 1024],
      ['assets/android-icon-background.png', svg(1024, full, a.wall()), 1024, 1024],
      ['assets/android-icon-monochrome.png', svg(1024, full, a.flat('#fff')), 1024, 1024],
      ['assets/splash-icon.png', svg(1024, full, fade(a.calendar())), 1024, 1024],
      ['assets/splash-icon-dark.png', svg(1024, full, fade(`<g filter="url(#lamp)">${a.calendar()}</g>`)), 1024, 1024],   // the lamp is low, as in the dark theme
      ['assets/notification-icon.png', a.note(96), 96, 96],
      ['assets/favicon.png', `<div style="border-radius:22%;overflow:hidden">${svg(64, seen, a.wall() + a.calendar())}</div>`, 64, 64],
    ]);
  }
}
