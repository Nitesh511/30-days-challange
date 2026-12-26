// The app icon: a one-day tear-off calendar page, crossed off by hand. 1024 units = 108 dp.
// Visible after the mask: 171..853. Safe circle: centre 512, radius 313. Light comes from the top left.
const fs = require('fs'), path = require('path');
const WALL = { deep: ['#3C8783', '#1F605F', '#113F42'], mid: ['#6FA39D', '#4A8580', '#2F6562'], app: ['#A9C5BF', '#8FAFAA', '#75958F'] };

const defs = `<defs>
<filter id="far" x="-40%" y="-40%" width="190%" height="200%"><feGaussianBlur stdDeviation="24"/></filter>
<filter id="near" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="tiny" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="4" seed="4" result="n"/><feDiffuseLighting in="n" surfaceScale="1.6" lighting-color="#fff"><feDistantLight azimuth="225" elevation="58"/></feDiffuseLighting></filter>
<filter id="plaster" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .014" numOctaves="4" seed="11" result="n"/><feDiffuseLighting in="n" surfaceScale="4" lighting-color="#fff"><feDistantLight azimuth="225" elevation="56"/></feDiffuseLighting></filter>
<linearGradient id="paper" x1="0" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#FFFEFC"/><stop offset=".6" stop-color="#F6F5F1"/><stop offset="1" stop-color="#E3E0D8"/></linearGradient>
<linearGradient id="band" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B3E47"/><stop offset=".5" stop-color="#26282F"/><stop offset="1" stop-color="#1A1B20"/></linearGradient>
<linearGradient id="metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8E939D"/><stop offset=".3" stop-color="#FCFDFF"/><stop offset=".62" stop-color="#B9BEC8"/><stop offset="1" stop-color="#6B707A"/></linearGradient>
<filter id="lamp" color-interpolation-filters="sRGB"><feColorMatrix values=".83 0 0 0 0 0 .79 0 0 0 0 0 .73 0 0 0 0 0 1 0"/></filter>
</defs>`;


// The cross. The first stroke is short; the second is pulled up and away like a tick, so it says "done", not "delete".
// Drawn by the app's own marker (marker.sksl) into ink.png; the flat shapes below follow the same two lines.
const X = { k: 6.2, a: [386, 474, 636, 686], b: [370, 702, 662, 462], half: 45 };
const png = f => 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, f)).toString('base64');
const inkPage = () => { const v = a => `vec4(${a.map(n => n.toFixed(4)).join(',')})`, d = a => v(a.map(n => n / X.k)), h = X.half / X.k;
  const u = { lineA: d(X.a), bendA: v([2.2, -0.5, 21, 0.25]), feltA: v([h, 0.5, 0.8, 0.8]), endA: v([0.75, 0, 1, 0]), lineB: d(X.b), bendB: v([2.6, 0.5, 57, -0.3]), feltB: v([h * 1.02, 0.62, 0.9, 0.3]), endB: v([0.75, 0.7, -1, 0]), head: 'vec2(1.)', rest: 'vec2(1.)', take: `vec3(${[0xc4, 0x16, 0x1c].map(c => (-Math.log(c / 255)).toFixed(4)).join(',')})`, strength: '1.0' };
  let s = fs.readFileSync(path.join(__dirname, 'marker.sksl'), 'utf8').replace(/uniform[^;]*;/g, '').replace(/float(\d)/g, 'vec$1').replace(/half4 main[\s\S]*$/, m => m.replace('half4 main(float2 p)', '').replace('half4 main(vec2 p)', 'vec3 mark(vec2 p)').replace(/float low[\s\S]*$/, 'return left;\n}'));
  s = '#version 300 es\nprecision highp float; out vec4 o;\n' + Object.entries(u).map(([k, x]) => `#define ${k} ${x}`).join('\n').replace(/#define (head|rest|take|strength) /g, '#define $1 ') + '\n' + s + `\nvoid main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += mark((vec2(gl_FragCoord.x, 1024. - gl_FragCoord.y) + vec2(i & 1, i >> 1) * .5 - .25) / ${X.k.toFixed(2)}); o = vec4(c / 4., 1.); }`;
  return `<canvas id="k" width="1024" height="1024"></canvas><script>const g=k.getContext('webgl2',{preserveDrawingBuffer:true}),p=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,'#version 300 es\\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}'],[g.FRAGMENT_SHADER,${JSON.stringify(s)}]]){const h=g.createShader(t);g.shaderSource(h,s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))console.error(g.getShaderInfoLog(h));g.attachShader(p,h)}g.linkProgram(p);g.useProgram(p);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);g.drawArrays(g.TRIANGLES,0,3)</script>`; };

const L = 298, T = 304, W = 428, H = 436, B = 108; // page
const ring = x => `<ellipse cx="${x}" cy="${T + 44}" rx="19" ry="17" fill="#0B0C0F"/><rect x="${x - 7}" y="${T - 30}" width="26" height="78" rx="13" fill="#000" opacity=".45" filter="url(#tiny)"/><rect x="${x - 13}" y="${T - 38}" width="26" height="86" rx="13" fill="url(#metal)"/><rect x="${x - 13}" y="${T - 38}" width="26" height="86" rx="13" fill="none" stroke="#3c4048" stroke-width="2.5" opacity=".7"/>`;
const sheet = (dx, dy, c) => `<rect x="${L + dx}" y="${T + dy}" width="${W}" height="${H}" rx="13" fill="${c}"/>`;
const front = `M${L} ${T + 14}a14 14 0 0 1 14-14H${L + W - 14}a14 14 0 0 1 14 14V${T + H - 64}C${L + W - 1} ${T + H - 34} ${L + W - 8} ${T + H - 14} ${L + W - 26} ${T + H - 5}C${L + W - 60} ${T + H + 1} ${L + W - 100} ${T + H} ${L + W - 150} ${T + H}H${L + 12}a12 12 0 0 1-12-12Z`;
const calendar = () => `<g transform="rotate(-5 512 512) translate(512 507) scale(.965) translate(-512 -512)">
<rect x="${L + 26}" y="${T + 40}" width="${W}" height="${H}" rx="20" fill="#000" opacity=".42" filter="url(#far)"/>
<rect x="${L + 7}" y="${T + 18}" width="${W}" height="${H}" rx="14" fill="#000" opacity=".5" filter="url(#near)"/>
${sheet(3, 15, '#A9A59A')}${sheet(2, 12, '#EFEDE6')}${sheet(2, 9, '#B9B5AA')}${sheet(1, 7, '#F4F2EC')}${sheet(1, 3.500, '#ACA89D')}
<path d="${front}" fill="#000" opacity=".3" transform="translate(3 5)" filter="url(#tiny)"/>
<clipPath id="pg"><path d="${front}"/></clipPath>
<g clip-path="url(#pg)" style="isolation:isolate"><path d="${front}" fill="url(#paper)"/>
<path d="M${L + W - 170} ${T + H + 10}Q${L + W - 40} ${T + H - 40} ${L + W + 10} ${T + H - 190}V${T + H + 20}Z" fill="#8b8676" opacity=".2" filter="url(#soft)"/>
<path d="M${L + W - 60} ${T + H + 6}Q${L + W - 16} ${T + H - 20} ${L + W + 4} ${T + H - 74}" stroke="#fff" stroke-width="9" fill="none" opacity=".9" filter="url(#tiny)"/>
<rect x="${L}" y="${T}" width="${W}" height="${B}" fill="url(#band)"/><rect x="${L}" y="${T}" width="${W}" height="4" fill="#fff" opacity=".22"/>
<rect x="${L}" y="${T + B}" width="${W}" height="9" fill="#000" opacity=".12" filter="url(#tiny)"/>
<text x="512" y="${T + 87}" text-anchor="middle" font-family="Print" font-weight="900" font-size="92" fill="#F6F5F1">30</text>
<rect x="${L}" y="${T}" width="${W}" height="${H}" filter="url(#grain)" style="mix-blend-mode:multiply" opacity=".3"/>
<image href="${png('ink.png')}" width="1024" height="1024" style="mix-blend-mode:multiply"/></g>
${ring(388)}${ring(636)}</g>`;

const wall = (k = 'deep') => { const c = WALL[k]; return `<defs><radialGradient id="wall" cx=".3" cy=".26" r=".85"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#wall)"/><rect width="1024" height="1024" filter="url(#plaster)" style="mix-blend-mode:soft-light" opacity=".45"/>`; };

// One colour: a solid page, the cross and the header line cut out.
const flatCross = w => `<path d="M${X.a[0]} ${X.a[1]}L${X.a[2]} ${X.a[3]}M${X.b[0]} ${X.b[1]}L${X.b[2] - 8} ${X.b[3] + 8}" stroke="#000" stroke-width="${w}" stroke-linecap="round"/>`;
const flat = c => `<defs><mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="#fff"/><path d="M${L} ${T + 98}H${L + W}" stroke="#000" stroke-width="22"/>${flatCross(70)}<g fill="#000"><rect x="${388 - 33}" y="200" width="66" height="${T - 200 + 66}" rx="33"/><rect x="${636 - 33}" y="200" width="66" height="${T - 200 + 66}" rx="33"/></g></mask></defs><g transform="rotate(-5 512 512) translate(512 507) scale(.965) translate(-512 -512)" fill="${c}"><rect x="${L}" y="${T}" width="${W}" height="${H}" rx="34" mask="url(#cut)"/><rect x="${388 - 14}" y="${T - 38}" width="28" height="84" rx="14"/><rect x="${636 - 14}" y="${T - 38}" width="28" height="84" rx="14"/></g>`;

// Status bar: 24 dp, white, on the pixel grid. Page with two rings, the cross cut out.
const note = px => `<svg width="${px}" height="${px}" viewBox="0 0 24 24"><mask id="n" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><path d="M0 0h24v24H0Z" fill="#fff"/><path d="M8 0V6.500M16 0V6.500" stroke="#000" stroke-width="4.500" stroke-linecap="round"/><path d="M8 11.200 16 19M8 19 16.500 10.700" stroke="#000" stroke-width="2.600" stroke-linecap="round"/></mask><rect x="2.500" y="3.500" width="19" height="19" rx="2.500" fill="#fff" mask="url(#n)"/><path d="M8 2.500V6M16 2.500V6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;

module.exports = { note, inkPage, png, defs, calendar, wall, flat, WALL };
