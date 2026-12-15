// Himlakroppen bakom sidan: en enda shader som flyttar sig mellan elementen med data-orb.
(() => {
  const cv = document.getElementById('himmel'), gl = cv.getContext('webgl', { antialias: false });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!gl) return;
  const fs = `precision highp float;
uniform vec2 C; uniform float R, T, ring, rim, flare, comet, arcs, A, ang;
const vec3 DEEP = vec3(.0,.17,1.), MID = vec3(.02,.55,1.), CORE = vec3(.94,.99,1.);
float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 p = (gl_FragCoord.xy - C) / R; float d = length(p); vec2 u = p / max(d, 1e-4);
  vec2 L = vec2(cos(ang), sin(ang)); float f = .5 + .5*dot(u, L), e = d - 1., px = 1./R;
  float outside = smoothstep(-px, px, e);
  // ljusstyrka runt kanten
  float b = ring*(.42 + 2.6*pow(f, 2.2)) + rim*pow(f, 5.) + flare*1.6*pow(f, 7.);
  float w = .0045 + .05*ring*pow(f, 2.6) + .011*flare*pow(f, 8.);
  float core = b*exp(-min(80., pow(min(abs(e)/w, 99.), 1.25)));
  float near = b*exp(-abs(e)*9.)*(1. - .45*rim);
  float wide = b*exp(-abs(e)*3.1);
  vec3 col = DEEP*wide*.75 + MID*near*.7 + CORE*core*1.5;
  // solen som bryter fram vid förmörkelsen
  vec2 q = p - L*1.02; float s = length(q*vec2(1., 1.5));
  col += flare*outside*(vec3(.75,.93,1.)*exp(-s*5.5)*1.5 + vec3(.0,.32,1.)*exp(-s*1.7)*.9);
  // bågar som vandrar inuti ringen
  for(int i=0;i<2;i++){ float k=float(i), a=sin(T*(.3+.11*k)+k*2.1); vec2 o=vec2(a*.16, -1.02); float r=.56-.17*k; vec2 g=p-o; float m=length(g)-r;
    float h=pow(max(0., dot(normalize(g), normalize(vec2(a*.95, .8)))), 16.)*(1.-.55*k);
    col += arcs*(1.-outside)*h*(CORE*exp(-abs(m)*150.)*1.2 + vec3(.0,.3,1.)*exp(-abs(m)*11.)*.8); }
  // kometen
  vec2 cd = normalize(vec2(1.,.5)), c0 = vec2(.22,.5) + cd*.05*sin(T*.5); vec2 z = p - c0; float al = -dot(z, cd), ac = abs(dot(z, vec2(-cd.y, cd.x)));
  float tail = smoothstep(0., .06, al)*exp(-al*1.9)*exp(-ac/(.025+max(al,0.)*.3)*1.6);
  float head = exp(-ac*70.)*smoothstep(.24,.0,al)*smoothstep(-.03,.0,al);
  col += comet*(1.-outside)*(vec3(.02,.42,1.)*tail*.8 + CORE*head);
  col += vec3(.0,.07,.2)*rim*(1.-outside)*smoothstep(.2,1.,d)*f;
  col = (1. - exp(-col*1.25))*A + vec3(.008,.024,.075) + (n(gl_FragCoord.xy)-.5)/190.;
  gl_FragColor = vec4(col, 1.);
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['C', 'R', 'T', 'ring', 'rim', 'flare', 'comet', 'arcs', 'A', 'ang'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
  const LOOK = {
    ring:    { ring: 1, rim: 0, flare: 0, comet: 0, arcs: 1, ang: Math.PI / 2 },
    planet:  { ring: 0, rim: 1, flare: 0, comet: 1, arcs: 0, ang: .55 },
    eclipse: { ring: 0, rim: 0, flare: 1, comet: 0, arcs: 0, ang: Math.PI }
  };
  const orbs = [...document.querySelectorAll('[data-orb]')].map(el => ({ el, look: LOOK[el.dataset.orb] }));
  const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
  // Upplösningen sänks stegvis om datorn inte hinner med (sankHimmel anropas från script.js)
  const info = gl.getExtension('WEBGL_debug_renderer_info'), soft = info && /swiftshader|software|basic render|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  let W, H, D, last = '', q = soft ? .35 : 1, drawn = 0, lastY = -1;
  const size = () => { W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.8e6 / (W * H))) * q; cv.width = W * D; cv.height = H * D; gl.viewport(0, 0, cv.width, cv.height); last = ''; };
  addEventListener('resize', size); size();
  window.sankHimmel = () => { if (q > .3) { q *= .7; size(); } };
  const t0 = performance.now();
  function frame(now) {
    const t = Math.max(0, now - t0) / 1000, y = scrollY;
    if (y === lastY && now - drawn < 15 && last) return;      // står sidan still räcker 60 bilder i sekunden
    lastY = y; drawn = now;
    const at = orbs.map((o, i) => { const r = o.el.getBoundingClientRect(), cy = r.top + r.height / 2; return { x: r.left + r.width / 2, y: cy, r: r.width / 2, home: i ? cy + y - H * .42 : 0, look: o.look }; });
    const [ring, planet, sun] = at, v = {};
    let alpha;
    if (y < planet.home) {           // ringen scrollar bort, planeten tänds
      const s = y < H ? ring : planet;
      Object.assign(v, s.look, { x: s.x, y: s.y, r: s.r });
      alpha = s === ring ? 1 - ease(H * .45, H * .95, y) : ease(planet.home - H * .75, planet.home - H * .1, y);
    } else {                         // planeten blir förmörkelsen
      const k = ease(.2, .85, (y - planet.home) / (sun.home - planet.home));
      for (const n in sun.look) v[n] = mix(planet.look[n], sun.look[n], k);
      v.x = mix(planet.x, sun.x, k); v.y = mix(planet.y, sun.y, k); v.r = mix(planet.r, sun.r, k);
      alpha = 1 - ease(sun.home + H * .35, sun.home + H * .85, y);
    }
    if (!still && y < H) { const g = ease(0, 2.1, t), o = 1 - Math.pow(1 - g, 2); v.r *= mix(1.35, 1, o); v.y -= ring.r * .35 * (1 - o); alpha *= g; }
    const key = [v.x, v.y, v.r, alpha].join();
    if ((still || alpha < .004) && key === last) return;
    last = key;
    cv.style.visibility = alpha < .004 ? 'hidden' : '';
    if (alpha < .004) return;
    gl.uniform2f(U.C, v.x * D, (H - v.y) * D); gl.uniform1f(U.R, v.r * D); gl.uniform1f(U.T, still ? 3 : t); gl.uniform1f(U.A, alpha);
    for (const n of ['ring', 'rim', 'flare', 'comet', 'arcs', 'ang']) gl.uniform1f(U[n], v[n]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  window.ritaHimmel = frame;
})();
