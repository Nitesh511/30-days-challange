// The in-app icon family. 24 grid, 2 px stroke, round ends and joins (a bullet-tip marker), 2 px margin.
// Render to src/icons/png with: node assets/icon-source/render.js ui
const cog = (() => {            // six flat teeth: a real cog, so it cannot be read as a sun
  const T = 6, ro = 9.4, ri = 6.7, a = 0.235, b = 0.36, p = [];
  for (let i = 0; i < T; i++) { const m = (i / T) * 2 * Math.PI - Math.PI / 2;
    for (const [r, d] of [[ri, -b], [ro, -a], [ro, a], [ri, b]]) p.push([12 + r * Math.cos(m + d), 12 + r * Math.sin(m + d)]); }
  const q = p.map(([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2));
  return 'M' + q.map((s, i) => (i === 0 ? s : i % 4 === 0 ? `A${ri} ${ri} 0 0 1 ${s}` : i % 4 === 2 ? `A${ro} ${ro} 0 0 1 ${s}` : 'L' + s)).join('') + `A${ri} ${ri} 0 0 1 ${q[0]}Z`;
})();
const bell = 'M6 9a6 6 0 0 1 12 0c0 3.600.9 5.400 2 7.200H4c1.100-1.800 2-3.600 2-7.200Z';
const clapper = 'M9.900 19.900a2.200 2.200 0 0 0 4.200 0';
const speaker = 'M3 9.500h3.500L11 5.500v13L6.500 14.500H3Z';
const slash = 'M3.500 3.500 20.500 20.500';
module.exports = {
  plus: { d: ['M12 5v14', 'M5 12h14'] },
  check: { d: ['M4.800 12.600 9.700 17.500 19.200 6.800'] },
  close: { d: ['M6.200 6.200 17.800 17.800', 'M17.800 6.200 6.200 17.800'] },
  left: { d: ['M14.500 5.750 8.250 12l6.250 6.250'] },
  right: { d: ['M9.500 5.750 15.750 12 9.500 18.250'] },
  more: { dots: [[12, 5.250], [12, 12], [12, 18.750]] },
  bell: { d: [bell, clapper] },
  'bell-off': { d: [bell, clapper], slash },
  sound: { d: [speaker, 'M14.800 9.200a4 4 0 0 1 0 5.600', 'M17.900 6.100a8.350 8.350 0 0 1 0 11.800'] },
  'sound-off': { d: [speaker, 'M17.900 6.100a8.350 8.350 0 0 1 0 11.800'], slash },
  settings: { d: [cog, 'M14.700 12a2.700 2.700 0 1 1-5.400 0a2.700 2.700 0 1 1 5.400 0Z'] },
  trash: { d: ['M3.500 6.500h17', 'M9 6.500V4.500C9 3.700 9.700 3 10.500 3h3C14.300 3 15 3.700 15 4.500v2', 'M5.300 6.500l.9 12.600c.1 1.100.9 1.900 2 1.900h7.600c1.100 0 1.900-.8 2-1.900L18.700 6.500', 'M10 11v5.500', 'M14 11v5.500'] },
  edit: { d: ['M4 20l1-4.500L16.300 4.200c.7-.7 1.800-.7 2.500 0l1 1c.7.7.7 1.800 0 2.500L8.500 19 4 20Z', 'M13.800 6.700l3.500 3.500'] },
  flame: { d: ['M12.600 2.800C13 6.900 19 8.800 19 14.600A7 7 0 0 1 5 14.600C5 12.300 5.800 10.300 7.100 8.800C7.400 10.900 8.400 12.200 10.200 12.500C9 8.700 9.900 5.100 12.600 2.800Z'] },
};
// slash: the line is cut free from the drawing with a gap on its lower-left side only, so no crumbs are left
module.exports.svg = (name, px, color = '#fff') => {
  const i = module.exports[name], id = 'm' + name + px;
  const body = (i.d ?? []).map(d => `<path d="${d}"/>`).join('') + (i.dots ?? []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.750" fill="${color}" stroke="none"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    (i.slash ? `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><path d="M0 0h24v24H0Z" fill="#fff" stroke="none"/><path d="M2.400 5.400 18.600 21.600" stroke="#000" stroke-width="3.200" stroke-linecap="butt"/></mask><g mask="url(#${id})">${body}</g><path d="${i.slash}"/>` : body) + '</svg>';
};
