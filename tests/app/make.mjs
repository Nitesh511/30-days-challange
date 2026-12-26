// Writes the stage 2 job files into tests/app/jobs/. It does not open a browser.   node tests/app/make.mjs
// Every check prints "ok ..." or "FAIL ..."; run.mjs counts them.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// The words on the screen, from HomeScreen.tsx, src/ui and WallCalendar.tsx.
const L = { first: 'Your first daily task', add: 'Add a task', input: 'New task', undo: 'Undo', settings: 'Settings', sound: 'Marker sound', reminder: 'Evening reminder', again: 'Start the next 30 days', close: 'Close', back: 'Back to today', save: 'Save' };
const change = n => 'Change ' + n, del = n => 'Delete ' + n;
const T = '2026-12-26', NOW = T + 'T19:40';
const plus = (k, n) => new Date(Date.parse(k + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
const plan = (start, crossed, titles = ['Exercise', 'Drink water', 'Read'], more = {}) => {
  const tasks = titles.map((title, i) => ({ id: 't' + i, title, from: start }));
  return { version: 1, startDay: start, tasks, done: Object.fromEntries(crossed.map(n => [plus(start, n), tasks.map(t => t.id)])), rest: [], reminder: { on: false, hour: 20, minute: 0 }, sound: false, ...more };
};
const upTo = n => Array.from({ length: n }, (_, i) => i);

const P = `JSON.parse(localStorage.getItem('plan')||'null')`, day = k => `(${P}?.done?.['${k}']??[]).length`;
const text = w => `(document.body.innerText.includes(${JSON.stringify(w)})||[...document.querySelectorAll('[aria-label]')].some(e=>e.getAttribute('aria-label').includes(${JSON.stringify(w)})))`;
const check = (name, value, want = true) => ({ js: `(()=>{let v;try{v=${value}}catch(e){v=String(e)}return (JSON.stringify(v)===${JSON.stringify(JSON.stringify(want))}?'ok   ':'FAIL ')+${JSON.stringify(name)}+' -> '+JSON.stringify(v)})()` });
const tap = (l, wait = 500, shot) => ({ tapLabel: l, wait, ...(shot ? { shot } : {}) });
const reload = [{ js: 'void location.reload()', wait: 3500 }];
// A task's row in the open sheet has the same label as the row behind it, so the last one gets a name of its own.
const inSheet = (l, wait = 600, shot) => [{ js: `void[...document.querySelectorAll('[role=checkbox]')].filter(e=>e.getAttribute('aria-label')===${JSON.stringify(l)}).pop().setAttribute('aria-label','SHEET '+${JSON.stringify(l)})` }, tap('SHEET ' + l, wait, shot), { js: `void document.querySelector('[aria-label^="SHEET "]')?.setAttribute('aria-label',${JSON.stringify(l)})` }];
const write = (words, wait = 700, shot) => [{ js: 'void document.activeElement.select?.()' }, { type: words, wait: 150 }, { key: 'Enter', wait, ...(shot ? { shot } : {}) }];
const titles = `${P}.tasks.filter(t=>!t.until).map(t=>t.title)`;
const clock = (ms, wait, shot) => ({ js: `void(window.__shift+=${ms})`, wait, ...(shot ? { shot } : {}) });
const fits = check('nothing wider than the screen', `[...document.querySelectorAll('#root *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)&&e.innerText?.trim()}).map(e=>e.innerText.slice(0,30))`, []);
const targets = check('every button has a label and is at least 44 high and wide (41 wide for a square at 320)', `[...document.querySelectorAll('[role=button],[role=checkbox],[role=switch],button,input')].filter(e=>!e.closest('[aria-hidden=true]')).filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.width<(innerWidth<350?41:44)||r.height<44||!(e.getAttribute('aria-label')||e.placeholder||e.textContent.trim()))}).map(e=>[e.getAttribute('aria-label')||e.textContent.slice(0,20),Math.round(e.getBoundingClientRect().width),Math.round(e.getBoundingClientRect().height)])`, []);
const day5 = plan(plus(T, -4), upTo(4)), missed = plan(plus(T, -4), [0, 1, 2]);

const jobs = {
  // The ten that matter most.
  '01-finish-today': { seed: { plan: day5 }, steps: [{ shot: '01-open' }, fits, targets, tap('Exercise'), tap('Drink water', 700, '01-part'), check('two saved', day(T), 2), check('not finished yet', text('Done for today'), false),
    tap('Read', 250, '01-x-a'), { wait: 150, shot: '01-x-b' }, { wait: 300, shot: '01-x-c' }, { wait: 2500, shot: '01-after' }, check('says done', text('Done for today')), check('5 in a row', text('5 days in a row')), check('all saved', day(T), 3),
    tap('Read', 1200, '01-uncrossed'), check('uncrossed', day(T), 2), check('no longer says done', text('Done for today'), false), tap('Read', 2500), { js: 'void location.reload()', wait: 7000, shot: '01-reopened' }, check('still finished', text('26 December, today, finished'))] },
  '02-undo': { seed: { plan: day5 }, steps: [tap(change('Drink water'), 500, '02-edit'), tap(del('Drink water'), 700, '02-deleted'), check('gone', titles, ['Exercise', 'Read']), tap(L.undo, 900, '02-undo'), check('back in its place', titles, ['Exercise', 'Drink water', 'Read']),
    tap('Exercise', 700), tap('26 December', 2500, '02-all'), check('all crossed', day(T), 3), tap(L.undo, 1000, '02-all-undone'), check('only what was crossed before stays', day(T), 1),
    tap('26 December', 2500), tap('26 December', 900, '02-day-sheet'), check('second tap takes nothing away', day(T), 3), check('day sheet is open', text('Saturday 26 December')), tap(L.close, 900)] },
  '03-older-days': { seed: { plan: missed }, steps: [{ shot: '03-missed' }, tap('27 December', 600), tap('20 December', 600), check('future and early days do nothing', `Object.keys(${P}.done).length`, 3), tap('25 December', 900, '03-sheet'), ...inSheet('Exercise'), ...inSheet('Drink water'), ...inSheet('Read', 900, '03-crossed'),
    check('yesterday crossed', day(plus(T, -1)), 3), check('today untouched', day(T), 0), { js: `void[...document.querySelectorAll('[aria-label="Close"]')].pop().setAttribute('aria-label','SHUT')` }, tap('SHUT', 700, '03-x-coming'), { wait: 1500, shot: '03-closed' }, check('row of 4', text('4 days in a row'))] },
  '04-midnight': { now: T + 'T23:58:00', seed: { plan: day5 }, steps: [tap('Exercise'), check('goes to the 26th', day(T), 1), tap(L.add, 500), { type: 'half writt', wait: 200 }, clock(120000, 16500, '04-new-day'), check('moved to the 27th by itself', text('27 December, today')), check('half-written words are still there', `[...document.querySelectorAll('input')].map(i=>i.value)`, ['half writt']),
    tap('Exercise', 900, '04-crossed'), check('goes to the 27th', day(plus(T, 1)), 1), check('the 26th is as it was', day(T), 1)] },
  '05-day-30-31': { seed: { plan: plan(plus(T, -29), upTo(28)) }, steps: [{ shot: '05-day30' }, check('day 30', text('Day 30 of 30')), tap('26 December', 3000, '05-day30-done'), check('not over yet', text(L.again), false), clock(864e5, 16500, '05-day31'), check('29 of 30', text('You crossed off 29 of 30 days')), tap('25 December', 900, '05-forgot'), ...inSheet('Exercise'), ...inSheet('Drink water'), ...inSheet('Read'),
    { js: `void[...document.querySelectorAll('[aria-label="Close"]')].pop().setAttribute('aria-label','SHUT')` }, tap('SHUT', 2000), check('30 of 30', text('You crossed off 30 of 30 days')), tap(L.again, 1200, '05-again'), check('day 1 is the 27th', `${P}.startDay`, plus(T, 1)), check('old crosses stay', `Object.keys(${P}.done).length`, 30)] },
  '06-rename-nepali': { seed: { plan: day5 }, steps: [tap(change('Exercise'), 500, '06-edit'), ...write('व्यायाम गर्ने', 800, '06-nepali'), check('renamed', titles, ['व्यायाम गर्ने', 'Drink water', 'Read']), tap(change('Read'), 500), { js: 'void document.activeElement.select()' }, { type: 'Read a book' }, tap(L.save, 700), check('saved with the button', `${titles}[2]`, 'Read a book'),
    tap(change('Drink water'), 500), ...write('   ', 700, '06-empty'), check('an empty name changes nothing', `${titles}[1]`, 'Drink water'), tap(change('Drink water'), 500), { js: 'void document.activeElement.select()' }, { type: 'Water' }, tap('व्यायाम गर्ने', 900, '06-tap-other'), check('saved by tapping elsewhere', `${titles}[1]`, 'Water'), { js: `'and that tap crossed: '+JSON.stringify(${P}.done['${T}']??[])` },
    tap(L.add, 500), ...write('बिहान एक गिलास पानी पिउने', 900, '06-new'), check('new Nepali task', `${titles}[3]`, 'बिहान एक गिलास पानी पिउने')] },
  '07-twelve': { seed: { plan: plan(plus(T, -1), [0], upTo(11).map(i => 'Task ' + (i + 1))) }, steps: [{ js: `void[...document.querySelectorAll('[role=button]')].find(e=>e.textContent==='Add a task').scrollIntoView({block:'center'})`, wait: 500 }, tap(L.add, 700, '07-adding'), ...write('Twelve', 900, '07-twelve'), check('12 tasks', `${titles}.length`, 12), check('says it is full', text('The list is full with 12 tasks')),
    check('the writing line stays open', `document.activeElement.tagName`, 'INPUT'), { js: `'inputs: '+JSON.stringify([...document.querySelectorAll('input')].map(i=>i.value))+' focus '+document.activeElement.tagName` }, check('and the person can see that without scrolling', `(()=>{const e=[...document.querySelectorAll('#root *')].filter(e=>e.textContent.startsWith('The list is full')).pop().getBoundingClientRect();return e.top>=0&&e.bottom<=innerHeight})()`), ...write('Thirteen', 900, '07-thirteen'), check('still 12', `${titles}.length`, 12), check('the words of a 13th stay', `[...document.querySelectorAll('input')].map(i=>i.value)`, ['Thirteen'])] },
  '08-fast-taps': { seed: { plan: day5 }, steps: [tap('Exercise', 0), tap('Exercise', 0), tap('Exercise', 900, '08-three'), check('three quick taps = crossed', day(T), 1), tap('Drink water', 0), tap('Drink water', 900), check('two quick taps = not crossed', day(T), 1),
    tap('Drink water', 0), tap('Read', 60), tap('Go to January', 2500, '08-turned-during-x'), check('all saved', day(T), 3), tap(L.back, 2500, '08-back'), ...upTo(3).map(() => ({ tap: [346, 62], wait: 0 })), { wait: 2500, shot: '08-three-months' }, { js: `'page: '+[...document.querySelectorAll('[role=heading]')].map(e=>e.getAttribute('aria-label')||e.textContent).join(' | ')` }, tap(L.back, 60), tap('Go to', 60), tap('Go to', 2500, '08-end')] },
  '09-look-320-dark': { w: 320, h: 640, dark: true, seed: { plan: 0 }, steps: [] },
  '10-first-open-still': { reduce: true, steps: [{ shot: '10-empty' }, fits, targets, tap(L.first, 400), ...write('Exercise', 900, '10-first'), check('one task saved', titles, ['Exercise']), check('day 1 is today', `${P}.startDay`, T), check('reminder stays off', `${P}.reminder.on`, false), tap('26 December', 80, '10-at-once'), { wait: 1500, shot: '10-later' }, check('crossed', day(T), 1)] },
  // After these.
  '16-undo-and-double-tap': { seed: { plan: day5 }, steps: [tap(change('Drink water'), 500), tap(del('Drink water'), 600), tap('Exercise', 600, '16-delete-then-cross'), tap(L.undo, 700), check('Undo of a delete works after crossing another task', titles, ['Exercise', 'Drink water', 'Read']), check('and that cross stays', day(T), 1),
    tap('26 December', 60), tap('26 December', 2500, '16-double-tap-today'), check('a double tap on today does not open the day sheet', `document.querySelectorAll('[aria-label="Close"]').length`, 0), check('all crossed', day(T), 3), tap('Read', 700), check('Undo of the whole day ends when a task is changed by hand', `!!document.querySelector('[aria-label="Undo"]')`, false),
    tap('Read', 2500), tap('26 December', 900), check('a later tap does open the day sheet', `document.querySelectorAll('[aria-label="Close"]').length`, 2)] },
  '11-broken-save': { seed: { plan: JSON.stringify(day5).slice(0, 200) }, steps: [{ shot: '11-broken' }, check('broken text is kept aside', `localStorage.getItem('plan-broken').length`, 200), tap(L.first, 300), ...write('New', 800, '11-goes-on'), check('works again', titles, ['New'])] },
  '12-odd-save': { seed: { plan: { ...day5, tasks: [...day5.tasks, day5.tasks[0], { id: '__proto__', title: 'Proto', from: T }, { id: 'n' }], done: 'x', rest: 5, reminder: [] } }, steps: [{ shot: '12-odd' }, tap('Read'), check('can be crossed', day(T), 1)] },
  '13-settings': { seed: { plan: { ...day5, sound: true } }, steps: [tap(L.settings, 900, '13-sheet'), targets, tap(L.sound, 500), check('sound off saved', `${P}.sound`, false), tap(L.reminder, 900, '13-reminder'), check('on at 8 in the evening', `${P}.reminder`, { on: true, hour: 20, minute: 0 }), tap('Minute, later', 0), tap('Hour, later', 1000), check('9:05', `${P}.reminder`, { on: true, hour: 21, minute: 5 }), check('30 or 31 reminders', `__reminders.length>=26`)] },
  '14-settings-blocked': { url: '/?blocked', seed: { plan: day5 }, steps: [tap(L.settings, 900), tap(L.reminder, 1200, '14-blocked'), check('says so', text('does not let this app')), check('stays off', `${P}.reminder.on`, false)] },
  '15-months': { now: '2027-01-31T21:00', seed: { plan: plan('2027-01-05', upTo(26)) }, steps: [{ shot: '15-jan-six-rows' }, tap('Go to February', 1500, '15-feb'), tap('Go to January', 1500), tap('Go to December', 1500, '15-dec')] },
};
const long = ['Exercise for thirty minutes before dinner, then stretch well', 'व्यायाम गर्ने र बिहान पानी पिउने, हरेक दिन तीस मिनेट', 'Supercalifragilisticexpialidocious'.repeat(2).slice(0, 60), 'Push ups 💪🏽 👨‍👩‍👧'];
for (const w of [320, 360, 392, 480]) for (const dark of [false, true]) {
  const first = w === 320 && dark, name = first ? '09-look-320-dark' : `20-look-${w}-${dark ? 'dark' : 'light'}`, shot = name.slice(0, 3) + w + (dark ? '-dark' : '-light');
  jobs[name] = { w, h: w === 320 ? 640 : 850, dark, seed: { plan: plan(plus(T, -9), [0, 1, 2, 4, 5, 7, 8], long, {}) }, steps: [{ shot }, fits, targets, tap('26 December', 3000, shot + '-done'), tap(L.settings, 900, shot + '-settings'), fits] };
}

const dir = fileURLToPath(new URL('./jobs/', import.meta.url));
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
for (const [name, j] of Object.entries(jobs)) fs.writeFileSync(`${dir}${name}.json`, JSON.stringify({ url: '/', now: NOW, settle: 6000, out: '.look/tester', ...j }, null, 1));
console.log(Object.keys(jobs).length + ' job files written');
