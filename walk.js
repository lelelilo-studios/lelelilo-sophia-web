const $ = id => document.getElementById(id);
const ask = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches;
const small = ask.has('phone') || (!ask.has('computer') && touch && Math.min(screen.width, screen.height) < 1100);
const canvas = $('lelelilo');
let house = null, build = '', begun = false;
const show = id => { for (const s of ['loading', 'unsupported', 'failed']) $(s).classList.toggle('hidden', s !== id); };
const fail = e => { console.error(e); $('errtext').textContent = String(e && e.message || e); show('failed'); };
const kept = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { return; } } };
const ever = { get: k => { try { return localStorage.getItem('sophia-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('sophia-' + k, v); } catch { return; } } };
const WINDOWS = 40;
function ring() {
  let out = '';
  for (let i = 0; i < WINDOWS; i++) out += `<path transform="rotate(${i * 360 / WINDOWS + 4.5})" d="M-3.6 -74v-14a3.6 3.6 0 0 1 7.2 0v14z"/>`;
  $('ring').innerHTML = $('wait').innerHTML = out;
}
const light = share => { [...$('ring').children].forEach((w, i) => w.classList.toggle('lit', i < Math.round(share * WINDOWS))); };
async function whyNot() {
  if (!navigator.gpu) return 'This browser has no WebGPU.';
  try { return await navigator.gpu.requestAdapter() ? null : 'WebGPU is there but found no graphics card it can use.'; } catch (e) { return 'WebGPU could not start: ' + e.message; }
}
async function get(url, note) {
  for (let turn = 0; ; turn++) {
    try {
      const res = await fetch(`${url}?v=${build}`);
      if (!res.ok) throw new Error(`could not download ${url} (${res.status})`);
      if (!note) return new Uint8Array(await res.arrayBuffer());
      const reader = res.body.getReader(), parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length; note(got, +res.headers.get('content-length') || 0);
      }
      const all = new Uint8Array(got);
      let at = 0;
      for (const p of parts) { all.set(p, at); at += p.length; }
      return all;
    } catch (e) {
      if (turn >= 3) throw e;
      await new Promise(r => setTimeout(r, 600 * 3 ** turn));
    }
  }
}
const packs = new Map();
let there = new Set();
function bring(name, note) {
  if (!packs.has(name)) {
    const come = get(`./packs/${name}`, note).then(pack => house.give(name, pack));
    come.catch(() => packs.delete(name));
    packs.set(name, come);
  }
  return packs.get(name);
}
const looks = new Map();
function sight(n, note) {
  if (!looks.has(n)) {
    const come = Promise.all(house.first(small, n).map((name, i) => bring(name, note && note(i)))).then(() => house.look_given(n));
    come.catch(() => looks.delete(n));
    looks.set(n, come);
  }
  return looks.get(n);
}
function entries(pack) {
  const view = new DataView(pack.buffer, pack.byteOffset, pack.byteLength), text = new TextDecoder(), out = new Map();
  let at = 8;
  for (let n = view.getUint32(4, true); n > 0; n--) {
    const long = view.getUint32(at, true), name = text.decode(pack.subarray(at + 4, at + 4 + long));
    at += 4 + long;
    const size = view.getUint32(at, true);
    out.set(name, pack.subarray(at + 4, at + 4 + size));
    at += 4 + size;
  }
  return out;
}
export async function open(id) {
  build = id;
  window.__lelelilo_build = id;
  ring();
  $('again').addEventListener('click', e => { e.preventDefault(); location.reload(); });
  const why = await whyNot();
  if (why) {
    $('why').textContent = why;
    if (/Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent)) {
      $('linux-help').innerHTML = 'On Linux, WebGPU is still switched off. In Chrome, Chromium, Brave or Edge:<ol><li>open <code>chrome://flags</code> and set Unsafe WebGPU Support to Enabled,</li><li>Vulkan to Enabled,</li><li>Preferred Ozone platform to X11,</li><li>then start the browser again.</li></ol>';
      $('linux-help').classList.remove('hidden');
    }
    show('unsupported');
    return;
  }
  addEventListener('lelelilo-error', e => fail(e.detail));
  addEventListener('lelelilo-lost', again);
  addEventListener('lelelilo-ready', ready, { once: true });
  try {
    const got = [], sizes = [8e5, 5.2e6];
    const sum = all => all.reduce((a, b) => a + (b || 0), 0);
    const note = i => (now, all) => { got[i] = now; sizes[i] = Math.max(all, now); light(0.95 * sum(got) / Math.max(sum(sizes), small ? 1e7 : 1.45e7)); };
    const start = get('./packs/start.pak', note(1));
    start.catch(() => undefined);
    const [module, wasm] = await Promise.all([import(`./pkg/sophia.js?v=${id}`), get('./pkg/sophia_bg.wasm', note(0))]);
    await module.default({ module_or_path: new Response(wasm, { headers: { 'Content-Type': 'application/wasm' } }) });
    house = module;
    window.__house = module;
    const room = house.rooms().findIndex(r => r.startsWith(ask.get('at') + '\t')), place = kept.get('place');
    if (room >= 0) house.visit(room);
    else if (place && !ask.has('capture') && !ask.has('demo')) house.put(new Float32Array(place.split(',').map(Number)));
    if (ask.has('demo')) house.demo(+ask.get('demo') || 0, +ask.get('seed') || 1);
    const first = sight(house.bound(), i => note(2 + i));
    first.catch(() => undefined);
    const pack = await start;
    const files = entries(pack);
    there = new Set(new TextDecoder().decode(files.get('start/packs.txt')).split('\n'));
    plans(files);
    house.begin(pack, small);
    await first;
  } catch (e) { fail(e); }
}
function again() {
  const times = (kept.get('lost') || '').split(',').map(Number).filter(t => Date.now() - t < 60000);
  if (times.length >= 3) { fail('The graphics card was lost again and again.'); return; }
  kept.set('lost', [...times, Date.now()].join(','));
  location.reload();
}
async function ready() {
  light(1);
  begun = true;
  setTimeout(() => { $('loading').classList.add('gone'); $('over').classList.add('on'); hints(); }, 250);
  canvas.focus({ preventScroll: true });
  setInterval(look, 200);
  if (ask.has('capture') && !ask.has('all')) return;
  hush(ever.get('hush') === '1');
  get('./packs/sound.pak').then(house.sounds).catch(e => console.warn(e.message));
  const queue = house.packs(small, house.told()[6] ?? -1, ask.has('demo')).filter(name => there.has(name)), next = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) await bring(name).catch(e => console.warn(e.message));
  };
  await Promise.all([next(), next(), next(), next()]);
  house.all_given();
  window.__lelelilo_all = true;
}
let here = -1, since = 0;
function look() {
  const t = house.told();
  if (!t.length) return;
  kept.set('place', [...t.slice(0, 5)].map(v => v.toFixed(3)).join(','));
  $('to-fly').setAttribute('aria-pressed', t[5] > 0);
  if (t[15] >= 0) sight(t[15]).catch(e => console.warn(e.message));
  else if (t[16] > 0) bring('inner.pak').catch(e => console.warn(e.message));
  $('wait').classList.toggle('on', t[16] > 0);
  if (t[6] !== here && t[6] >= 0) {
    here = t[6]; since = performance.now();
    $('name').textContent = rooms[here].name;
    $('says').textContent = rooms[here].says;
    $('name').classList.remove('quiet');
  } else if (performance.now() - since > 6000) $('name').classList.add('quiet');
  if ($('plan').classList.contains('on')) mark(t);
}
$('name').addEventListener('click', () => { const on = $('name').getAttribute('aria-expanded') !== 'true'; $('name').setAttribute('aria-expanded', on); canvas.focus({ preventScroll: true }); });
let steps = [], moved = false, turned = false;
function hints() {
  if (ask.has('demo') || ask.has('capture')) return;
  steps = touch ? [['Your <b>left thumb</b> walks, your <b>right thumb</b> looks round', () => moved && turned], ['Push further to walk <b>faster</b>. The <b>plan</b> takes you anywhere', null]]
    : [['<b>Click</b> to look round with the mouse, <b>W A S D</b> to walk', () => moved && turned], ['<b>Shift</b> walks faster, <b>M</b> opens the plan, <b>F</b> flies', null]];
  hint(0);
}
function hint(i) {
  if (i >= steps.length) { $('hint').classList.remove('on'); return; }
  const [text, done] = steps[i], from = performance.now();
  $('hint').innerHTML = text;
  $('hint').classList.add('on');
  const wait = setInterval(() => {
    const t = performance.now() - from;
    if (t < 2500 || (done ? !done() && t < 14000 : t < 6000)) return;
    clearInterval(wait);
    $('hint').classList.remove('on');
    setTimeout(() => hint(i + 1), 800);
  }, 200);
}
function say(text) {
  steps = [[text, null]];
  hint(0);
}
const held = new Set();
const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const stick = { id: null, x: 0, y: 0, go: [0, 0], far: false };
const flying = () => house && house.told()[5] > 0;
function send() {
  if (!house) return;
  let [x, y] = stick.go, rise = 0;
  if (!sheet()) {
    for (const k of held) { if (KEYS[k]) { x += KEYS[k][0]; y += KEYS[k][1]; } }
    if (held.has('Space')) rise += 1;
    if (held.has('KeyC') || held.has('ControlLeft') || held.has('ControlRight')) rise -= 1;
  }
  if (x || y) moved = true;
  house.walk(x, y, rise, stick.far || held.has('ShiftLeft') || held.has('ShiftRight'));
}
let spin = 0, spun = 0;
function whirl(now) {
  const way = (held.has('KeyQ') ? 1 : 0) - (held.has('KeyE') ? 1 : 0);
  if (!way || !house) { spin = 0; return; }
  house.turn(way * Math.min(0.05, (now - spun) / 1000) * 1.5, 0);
  turned = true;
  spun = now;
  spin = requestAnimationFrame(whirl);
}
addEventListener('keydown', e => {
  if (!begun || e.metaKey || e.altKey || (e.ctrlKey && !flying())) return;
  if (e.code === 'Escape' && sheet()) { shut(); return; }
  if (!e.repeat) {
    if (e.code === 'KeyM') { sheet() ? shut() : unfold('plan'); return; }
    if (e.code === 'KeyI') { sheet() ? shut() : unfold('about'); return; }
    if (e.code === 'KeyN') { hush(!quiet); return; }
    if (e.code === 'KeyF' && !sheet()) { wing(); return; }
  }
  if (sheet()) return;
  if (KEYS[e.code] || ['Space', 'KeyC', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight'].includes(e.code)) {
    if (!(e.target instanceof HTMLButtonElement && e.code === 'Space')) e.preventDefault();
    held.add(e.code);
    if ((e.code === 'KeyQ' || e.code === 'KeyE') && !spin) { spun = performance.now(); spin = requestAnimationFrame(whirl); }
    send();
  }
});
addEventListener('keyup', e => { if (held.delete(e.code)) send(); });
const release = () => { held.clear(); stick.id = null; stick.go = [0, 0]; stick.far = false; $('stick').style.display = 'none'; fingers.clear(); send(); };
addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
addEventListener('beforeunload', e => { if (held.has('ControlLeft') || held.has('ControlRight')) e.preventDefault(); });
let quiet = false;
function hush(out) {
  if (out !== quiet) ever.set('hush', out ? '1' : '0');
  quiet = out;
  $('to-sound').setAttribute('aria-checked', !out);
  house.hush(out);
}
$('to-sound').addEventListener('click', () => { hush(!quiet); canvas.focus({ preventScroll: true }); });
function wing() {
  const on = !flying();
  house.fly(on);
  if (on) say(touch ? 'You fly where you look. The wing sets you down again' : 'You fly where you look. <b>Space</b> rises, <b>Ctrl</b> or <b>C</b> sinks, <b>F</b> lands');
}
$('to-fly').addEventListener('click', () => { wing(); canvas.focus({ preventScroll: true }); });
const fingers = new Map();
let pinch = 0;
const locked = () => document.pointerLockElement === canvas;
canvas.addEventListener('pointerdown', e => {
  if (!begun) return;
  canvas.focus({ preventScroll: true });
  if (e.pointerType === 'mouse') {
    if (!locked()) {
      const no = () => undefined;
      try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(no); }); } catch { no(); }
    }
    fingers.set(e.pointerId, { mouse: true, x: e.clientX, y: e.clientY });
    return;
  }
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch { return; }
  if (stick.id === null && e.clientX < innerWidth * 0.45) {
    Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, go: [0, 0], far: false });
    Object.assign($('stick').style, { display: 'block', left: `${e.clientX}px`, top: `${e.clientY}px` });
    $('stick').firstElementChild.style.transform = '';
    $('stick').classList.remove('far');
  } else fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  pinch = 0;
});
addEventListener('pointermove', e => {
  if (!begun) return;
  if (locked()) {
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 600) return;
    house.turn(-e.movementX * 0.0021, -e.movementY * 0.0021);
    if (e.movementX) turned = true;
    return;
  }
  if (e.pointerId === stick.id) {
    const dx = e.clientX - stick.x, dy = e.clientY - stick.y, long = Math.hypot(dx, dy), k = Math.min(1, 56 / (long || 1));
    const push = Math.max(0, Math.min(1, (long - 6) / 40)) / (long || 1);
    stick.go = [dx * push, -dy * push];
    stick.far = long > 84;
    $('stick').firstElementChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    $('stick').classList.toggle('far', stick.far);
    send();
    return;
  }
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  f.x = e.clientX; f.y = e.clientY;
  const two = [...fingers.values()].filter(g => !g.mouse);
  if (two.length === 2) {
    const apart = Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y);
    if (pinch) house.zoom(Math.log(apart / pinch));
    pinch = apart;
    return;
  }
  const fine = f.mouse ? 0.003 : 0.0052;
  house.turn(dx * fine, dy * fine);
  if (Math.abs(dx) + Math.abs(dy) > 0) turned = true;
});
const lift = e => {
  pinch = 0;
  fingers.delete(e.pointerId);
  if (e.pointerId === stick.id) { stick.id = null; stick.go = [0, 0]; stick.far = false; $('stick').style.display = 'none'; send(); }
};
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (begun) house.zoom(-Math.sign(e.deltaY) * Math.min(0.12, Math.abs(e.deltaY) * 0.0012)); }, { passive: false });
const rooms = [];
let levels = [], level = 0;
const sheet = () => document.querySelector('.sheet.on');
function unfold(id) {
  release();
  if (document.pointerLockElement) document.exitPointerLock();
  shut();
  $(id).classList.add('on');
  if (id === 'plan') {
    const t = house.told();
    let best = 0;
    levels.forEach((l, i) => { if (t[0] > l.box[0] && t[0] < l.box[1] && t[1] > l.box[2] && t[1] < l.box[3] && Math.abs(t[2] - l.floor) < 6) best = i; });
    turnTo(best);
    mark(t);
  }
  $(id).querySelector('.close').focus({ preventScroll: true });
}
function shut() {
  for (const s of document.querySelectorAll('.sheet')) s.classList.remove('on');
  canvas.focus({ preventScroll: true });
}
$('to-plan').addEventListener('click', () => unfold('plan'));
$('to-about').addEventListener('click', () => unfold('about'));
for (const b of document.querySelectorAll('.sheet .close')) b.addEventListener('click', shut);
function plans(files) {
  for (const line of house.rooms()) {
    const [id, name, says, floor, x, y] = line.split('\t');
    rooms.push({ id, name, says, floor: +floor, x: +x, y: +y });
  }
  levels = house.plans().map(line => {
    const [id, name, floor, ...box] = line.split('\t'), bytes = files.get(`plan/${id}.webp`);
    return { id, name, floor: +floor, box: box.map(Number), url: bytes ? URL.createObjectURL(new Blob([bytes], { type: 'image/webp' })) : '' };
  });
  $('paper').innerHTML = '<img alt=""><div id="me"><svg viewBox="-32 -32 64 64"><path d="M0 0L30 -17A34 34 0 0 1 30 17z" fill="#e2b45c" opacity=".5"/><circle r="5.5" fill="#e2b45c" stroke="#15110c" stroke-width="1.5"/></svg></div>';
  levels.forEach((l, i) => {
    const b = document.createElement('button');
    b.textContent = l.name;
    b.setAttribute('role', 'tab');
    b.addEventListener('click', () => { turnTo(i); mark(house.told()); });
    $('levels').append(b);
  });
  rooms.forEach((r, i) => {
    const b = document.createElement('button'), s = document.createElement('div');
    b.textContent = r.name;
    s.className = 'spot';
    b.addEventListener('click', () => { house.visit(i); shut(); });
    b.addEventListener('pointerenter', () => { if (!on(levels[level], r)) turnTo(levels.findIndex(l => on(l, r))); s.classList.add('on'); });
    b.addEventListener('pointerleave', () => s.classList.remove('on'));
    $('list').append(b);
    $('paper').append(s);
    r.button = b; r.spot = s;
  });
}
const within = (l, r) => r.x > l.box[0] && r.x < l.box[1] && r.y > l.box[2] && r.y < l.box[3];
const on = (l, r) => l && within(l, r) && Math.abs(l.floor - r.floor) < 0.1 + Math.min(...levels.filter(k => within(k, r)).map(k => Math.abs(k.floor - r.floor)));
const put = (el, l, x, y) => { el.style.left = `${(x - l.box[0]) / (l.box[1] - l.box[0]) * 100}%`; el.style.top = `${(l.box[3] - y) / (l.box[3] - l.box[2]) * 100}%`; };
function turnTo(i) {
  if (i < 0) return;
  level = i;
  const l = levels[i];
  [...$('levels').children].forEach((b, k) => b.setAttribute('aria-selected', k === i));
  $('paper').querySelector('img').src = l.url;
  $('paper').style.setProperty('--shape', (l.box[1] - l.box[0]) / (l.box[3] - l.box[2]));
  for (const r of rooms) { r.spot.style.display = on(l, r) ? 'block' : 'none'; put(r.spot, l, r.x, r.y); }
}
function mark(t) {
  const l = levels[level], me = $('me');
  me.style.display = Math.abs(t[2] - l.floor) < 7 || t[5] > 0 ? 'block' : 'none';
  put(me, l, t[0], t[1]);
  me.style.transform = `rotate(${-t[3]}rad)`;
  rooms.forEach((r, i) => r.button.classList.toggle('here', i === t[6]));
}
$('paper').addEventListener('click', e => {
  const l = levels[level], b = $('paper').getBoundingClientRect();
  house.stand_at(l.box[0] + (e.clientX - b.left) / b.width * (l.box[1] - l.box[0]), l.box[3] - (e.clientY - b.top) / b.height * (l.box[3] - l.box[2]), l.floor);
  shut();
});
