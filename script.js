// Adressen som förfrågningar skickas till. Står också i index.html och integritet.html.
const EPOST = 'kontakt@nordtagg.se';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = x => Math.min(1, Math.max(0, x)), ease = x => (x = clamp(x), x * x * (3 - 2 * x));

// Meny
const burger = $('.burger'), nav = $('nav');
const menu = on => { nav.classList.toggle('open', on); burger.setAttribute('aria-expanded', on); };
burger.onclick = () => menu(!nav.classList.contains('open'));
nav.onclick = e => e.target.closest('a') && menu(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); burger.focus(); } });

// Menyn visar vilket avsnitt man är i
const here = new IntersectionObserver(es => es.forEach(e => { const a = $(`nav a[href="#${e.target.id}"]`); if (a) e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }), { rootMargin: '-50% 0px -50% 0px' });
$$('main > section').forEach(s => here.observe(s));

// Mjuk scroll: sidan följer hjulet som en dämpad fjäder, utan ryck när man börjar, ändrar sig eller stannar.
// Högre MJUKHET ger längre glid. Pekskärm, tangenter och rullningslist sköter webbläsaren själv.
const MJUKHET = .3;
let glide = () => {};
if (!still) {
  let goal = 0, pos = 0, speed = 0, time = MJUKHET, on = false;
  const stop = () => { on = false; speed = 0; };
  glide = dt => {
    if (!on) return;
    if (Math.abs(scrollY - pos) > 3) return stop();            // något annat flyttade sidan, släpp taget
    const w = 2 / time, x = w * dt, k = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = pos - goal, m = (speed + w * d) * dt;
    speed = (speed - w * m) * k; pos = goal + (d + m) * k;
    if (Math.abs(goal - pos) < .5 && Math.abs(speed) < 12) { pos = goal; stop(); }
    scrollTo({ top: pos, behavior: 'instant' });
  };
  addEventListener('wheel', e => {
    const step = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (e.ctrlKey || e.shiftKey || !step || e.defaultPrevented) return;
    const box = e.target.closest('textarea');
    if (box && box.scrollHeight > box.clientHeight) return;
    e.preventDefault();
    if (!on) { pos = goal = scrollY; speed = 0; on = true; }
    time = Math.abs(step) < 30 ? .12 : MJUKHET;                // styrplattor är redan mjuka
    // Målet får ligga högst drygt en skärm bort, så att ett snabbt snurr inte drar iväg
    const reach = innerHeight * 1.4, end = document.documentElement.scrollHeight - innerHeight;
    goal = Math.min(end, Math.max(0, Math.min(pos + reach, Math.max(pos - reach, goal + step))));
  }, { passive: false });
  ['pointerdown', 'keydown', 'touchstart', 'resize'].forEach(n => addEventListener(n, stop, { passive: true }));
}

// Skissen: en kopia av exempelsidan, ritad i streck
const view = $('.view'), wire = $('.site').cloneNode(true), scan = document.createElement('div');
wire.classList.add('wire'); $('.screen').append($('.site').cloneNode(true)); scan.className = 'scan'; view.prepend(wire); view.append(scan);
const mark = (els, n) => els.forEach((el, i) => i === n ? el.setAttribute('aria-current', 'step') : el.removeAttribute('aria-current'));
const through = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
// Knapparna hoppar till sitt läge i scenen. Med minskad rörelse byts läget direkt.
const seek = (els, scene, at, set) => els.forEach((b, i) => b.onclick = () => still ? set(at[i]) : scrollTo({ top: scene.offsetTop + (scene.offsetHeight - innerHeight) * at[i], behavior: 'smooth' }));
const stages = $$('.stages button'), build = $('.build');
let buildAt = 1, screenAt = .3;
seek(stages, build, [.26, .57, .95], x => { buildAt = x; drawBuild(); });
let lastBuild = -1;
function drawBuild() {
  const p = still ? buildAt : through(build); if (p === lastBuild) return; lastBuild = p;
  const w = ease((p - .34) / .46);
  view.style.setProperty('--p', p + .09); view.style.setProperty('--w', w); view.style.setProperty('--s', w > 0 && w < 1 ? 1 : 0);
  mark(stages, w >= 1 ? 2 : p > .34 ? 1 : 0);
}

// Prickarna: ett klot som lägger sig som ram runt skärmen. Sidan i ramen är samma sida hela tiden.
const cv = $('#prickar'), cx = cv.getContext('2d'), screens = $('.screens'), devs = $$('.devices button'), device = $('.device'), scr = $('.screen'), N = 1800, ROWS = 4;
const ball = Array.from({ length: N }, (_, i) => { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
let cw, ch, dpr, lastDots = '';
// Färgerna räknas ut en gång, och prickar med samma färg ritas tillsammans
const TONES = 24, tone = Array.from({ length: TONES }, (_, i) => { const l = i / (TONES - 1); return `rgba(${200 * l * l | 0},${130 + 115 * l | 0},255,${.12 + l * .88})`; }), piles = tone.map(() => []);
const fit = () => { dpr = Math.min(devicePixelRatio || 1, 2); cw = cv.clientWidth; ch = cv.clientHeight; cv.width = cw * dpr; cv.height = ch * dpr; lastDots = ''; };
addEventListener('resize', fit); fit();
seek(devs, screens, [.28, .6, .95], x => { screenAt = x; drawDots(0); });
// Punkt på en rundad rektangels kant, t går 0..1 runt om
function edge(t, w, h, r) {
  const a = w - 2 * r, b = h - 2 * r, q = Math.PI * r / 2; let d = t * (2 * a + 2 * b + 4 * q);
  for (const [len, x, y, dx, dy] of [[a, -a / 2, -h / 2, 1, 0], [b, w / 2, -b / 2, 0, 1], [a, a / 2, h / 2, -1, 0], [b, -w / 2, b / 2, 0, -1]]) {
    if (d <= len) return [x + dx * d, y + dy * d]; d -= len;
    if (d <= q) { const k = d / r, ex = x + dx * len + dy * -r, ey = y + dy * len + dx * r; return [ex + (dy * Math.cos(k) + dx * Math.sin(k)) * r, ey + (-dx * Math.cos(k) + dy * Math.sin(k)) * r]; } d -= q;
  }
  return [-a / 2, -h / 2];
}
const mix = (v, m) => m < 1 ? v[0] + (v[1] - v[0]) * m : v[1] + (v[2] - v[1]) * (m - 1);
function drawDots(t) {
  const r = screens.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
  const p = still ? screenAt : through(screens), on = ease((p - .02) / .2);
  if (on === 1 && lastDots === p) return;                     // inget har ändrats
  lastDots = p;
  const m = ease((p - .36) / .16) + ease((p - .68) / .16);
  mark(devs, on < .5 ? -1 : Math.round(m));
  // Skärmens mått, och den bredd sidan tror att den har
  const H = ch - 56, dw = Math.min(cw - 64, H * 1.7, 1000), w = mix([dw, H * .75, H * .5], m), h = mix([dw / 1.7, H, H], m), vw = mix([960, 560, 320], m), z = w / vw, rad = mix([12, 20, 30], m) * Math.min(1, H / 420);
  device.style.cssText = `width:${w}px;height:${h}px;border-radius:${rad}px;opacity:${ease((on - .75) / .25)}`;
  scr.style.cssText = `width:${vw}px;height:${h / z}px;transform:scale(${z})`;
  const S = Math.min(ch * .46, cw * .4), an = t * .00025, c = Math.cos(an), q = Math.sin(an), n4 = N / ROWS;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, cw, ch);
  for (let n = 0; n < N; n++) {
    const b = ball[n], k = ease(on * 1.5 - (n * 7919 % N) / N * .5), row = n % ROWS, off = 7 + row * 6;
    const X = b[0] * c - b[2] * q, Z = b[0] * q + b[2] * c, f = 3.6 / (3.6 + Z), e = edge(((n - row) / ROWS + row * .5) / n4 % 1, w + off * 2, h + off * 2, rad + off);
    const x = X * S * f * (1 - k) + e[0] * k, y = b[1] * S * f * (1 - k) + e[1] * k, l = clamp(.8 - Z * .6) * (1 - k) + [1, .7, .42, .2][row] * k, g = 1.2 + l * 1.1;
    piles[l * (TONES - 1) + .5 | 0].push(cw / 2 + x - g / 2, ch / 2 + y - g / 2, g);
  }
  piles.forEach((a, i) => { if (!a.length) return; cx.fillStyle = tone[i]; cx.beginPath(); for (let j = 0; j < a.length; j += 3) cx.rect(a[j], a[j + 1], a[j + 2], a[j + 2]); cx.fill(); a.length = 0; });
}
// Uppvärmning: avsnitten längre ner ritas en gång nästan osynligt medan sidan startar.
// Annars förbereder webbläsaren grafiken mitt i första scrollningen, och då rycker det.
function warmUp() {
  const box = document.createElement('div'); box.className = 'warm'; box.inert = true; box.setAttribute('aria-hidden', 'true');
  ['.panel', '.seen .center', '.two', '.steps .center', '.line', '.device', 'form'].forEach(s => { const c = $(s).cloneNode(true); c.removeAttribute('role'); box.append(c); });
  const v = $('.view', box); v.style.setProperty('--p', 1); v.style.setProperty('--w', .8); v.style.setProperty('--s', 1);
  // Skärmen får sina mått först när man scrollar dit, så kopiorna behöver egna.
  // Halvgenomskinlig och helt synlig ritas på olika sätt, därför en av varje
  const d = $('.device', box), d2 = d.cloneNode(true);
  [d, d2].forEach((e, i) => {
    e.style.cssText = `width:803.3px;height:472.5px;border-radius:12px;opacity:${i ? 1 : .5}`;
    $('.screen', e).style.cssText = 'width:960px;height:564.7px;transform:scale(.83677)';
  });
  box.append(d, d2);
  document.body.append(box); setTimeout(() => box.remove(), 1500);
}
Promise.all($$('.s-pic img').map(i => i.decode().catch(() => {}))).then(warmUp);

// En enda klocka: först scrollen, sedan allt som följer den, så att inget hamnar en bild efter
let before = 0, slow = 0;
function tick(now) {
  const ms = now - before; before = now;
  glide(Math.min(ms, 34) / 1000);
  window.ritaHimmel?.(now); drawBuild(); drawDots(now);
  slow = ms > 20 && ms < 250 ? slow + 1 : Math.max(0, slow - .5);
  if (slow > 12) { slow = 0; window.sankHimmel?.(); }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
if (still) addEventListener('scroll', () => drawDots(0), { passive: true });

// Formulär: öppnar besökarens e-postprogram med allt ifyllt
const form = $('form'), status_ = $('.status'), fields = $$('input, textarea', form);
const check = el => {
  const v = el.value.trim(), msg = el.required && !v ? 'Fyll i det här fältet.' : el.type === 'email' && !/^\S+@\S+\.\S+$/.test(v) ? 'Skriv en giltig e-postadress.' : '';
  let e = $('.err', el.parentNode);
  if (!e) { e = document.createElement('span'); e.className = 'err'; e.id = 'fel-' + el.name; el.after(e); el.setAttribute('aria-describedby', e.id); }
  e.textContent = msg; el.setAttribute('aria-invalid', !!msg); return !msg;
};
fields.forEach(el => { el.addEventListener('input', () => el.getAttribute('aria-invalid') === 'true' && check(el)); el.addEventListener('blur', () => el.value.trim() && check(el)); });
form.onsubmit = e => {
  e.preventDefault();
  const bad = fields.filter(el => !check(el)); status_.textContent = '';
  if (bad.length) return bad[0].focus();
  const f = new FormData(form), body = `Namn: ${f.get('namn')}\nE-post: ${f.get('epost')}\nNuvarande hemsida: ${f.get('sida') || 'ingen'}\n\n${f.get('text')}`;
  location.href = `mailto:${EPOST}?subject=${encodeURIComponent('Ny hemsida')}&body=${encodeURIComponent(body)}`;
  status_.textContent = `Ditt e-postprogram öppnas, skicka mejlet därifrån. Händer inget? Mejla ${EPOST}.`;
};
