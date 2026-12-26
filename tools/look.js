// Takes pictures of the app in a private headless browser. No internet: only localhost is reachable.
// node tools/look.js job.json      (see design/BRIEF.md for the job format)
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const W = job.w ?? 392, H = job.h ?? 850, prof = fs.mkdtempSync(path.join(process.env.LOOK_TMP ?? os.tmpdir(), 'look-'));
const b = spawn('brave-browser', ['--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + prof, '--no-first-run', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let id = 0, buf = ''; const waiting = {}, errs = [];
b.stdio[4].on('data', d => { buf += d; let i; while ((i = buf.indexOf('\0')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
  if (m.id) { waiting[m.id]?.(m); delete waiting[m.id]; }
  else if (m.method === 'Runtime.exceptionThrown') errs.push('ERROR ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 500));
  else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) errs.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300)); } });
const send = (method, params = {}, sessionId) => new Promise(r => { waiting[++id] = r; b.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
const z = ms => new Promise(r => setTimeout(r, ms));
const end = code => { console.log(errs.length ? 'messages:\n' + [...new Set(errs)].join('\n') : 'no errors'); b.once('exit', () => { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); process.exit(code); }); b.kill(); };
(async () => {
  const t = (await send('Target.createTarget', { url: 'about:blank' })).result.targetId;
  const s = (await send('Target.attachToTarget', { targetId: t, flatten: true })).result.sessionId;
  const c = (m, p) => send(m, p, s);
  const js = async e => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) errs.push('JS ' + (r.result.exceptionDetails.exception?.description ?? '').slice(0, 300)); return r.result?.result?.value; };
  await c('Runtime.enable'); await c('Page.enable');
  await c('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: job.dpr ?? 2, mobile: true });
  await c('Emulation.setTouchEmulationEnabled', { enabled: true });
  await c('Emulation.setTimezoneOverride', { timezoneId: job.tz ?? 'Asia/Kathmandu' });
  await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: job.dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: job.reduce ? 'reduce' : 'no-preference' }] });
  if (job.transparent) await c('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  let boot = '';
  if (job.now) boot += `{const D=Date;window.__shift=new D(${JSON.stringify(job.now)}).getTime()-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+window.__shift)}static now(){return D.now()+window.__shift}}}`;
  if (job.seed) boot += `if(!sessionStorage.__s){sessionStorage.__s=1;for(const[k,v]of Object.entries(${JSON.stringify(job.seed)}))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}`;
  if (boot) await c('Page.addScriptToEvaluateOnNewDocument', { source: boot });
  await c('Page.navigate', { url: 'http://localhost:8090' + (job.url ?? '/') });
  for (let i = 0; i < 300 && !(await js("!!document.querySelector('#root > *')")); i++) await z(100);
  await z(job.settle ?? 900);
  for (const st of job.steps ?? [{ shot: 'look' }]) {
    if (st.js) { const v = await js(st.js); if (v !== undefined) console.log(typeof v === 'string' ? v : JSON.stringify(v)); }
    let at = st.tap;
    if (st.tapLabel) { at = await js(`(()=>{const q=${JSON.stringify(st.tapLabel)};const e=[...document.querySelectorAll('[aria-label],[role=button],[role=checkbox],button')].find(x=>x.getAttribute('aria-label')===q)||[...document.querySelectorAll('[aria-label],[role=button],[role=checkbox],[role=switch],button')].find(x=>(x.getAttribute('aria-label')||x.textContent).includes(q));if(!e)return null;const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`); if (!at) errs.push('NOT FOUND ' + st.tapLabel); }
    if (at) { const p = [{ x: at[0], y: at[1] }]; await c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p }); await z(40); await c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    if (st.type) await c('Input.insertText', { text: st.type });
    if (st.key) for (const type of ['keyDown', 'keyUp']) await c('Input.dispatchKeyEvent', { type, key: st.key, code: st.key, windowsVirtualKeyCode: { Enter: 13, Escape: 27, Tab: 9 }[st.key], ...(st.key === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}) });
    if (st.wait) await z(st.wait);
    if (st.shot) fs.writeFileSync(path.join(job.out ?? '.', st.shot + '.png'), Buffer.from((await c('Page.captureScreenshot', { format: 'png', ...(st.clip ? { clip: { x: st.clip[0], y: st.clip[1], width: st.clip[2], height: st.clip[3], scale: 1 } } : {}) })).result.data, 'base64'));
  }
  end(0);
})();
setTimeout(() => { errs.push('TIMEOUT'); end(1); }, job.timeout ?? 55000);
