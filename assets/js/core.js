/* =====================================================================
   CircularAI core (assets/js/core.js)
   Loaded first on every page. Sections:
   1 helpers  2 storage  3 i18n+icons  4 logo  5 sound+toast
   6 audit log + error tracker  7 demo data  8 security  9 notifications
   ===================================================================== */
/* ===== CircularAI core: helpers, storage, i18n, icons, logo, sound, toasts, audit, errors, data ===== */
const CA = { act: {}, S: {} };
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = {};
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem('ca_' + k);
      return v == null ? d : JSON.parse(v);
    } catch (e) {
      return k in mem ? mem[k] : d;
    }
  },
  set(k, v) {
    mem[k] = v;
    try {
      localStorage.setItem('ca_' + k, JSON.stringify(v));
    } catch (e) {}
  }
};
const fmt = n => Math.round(n).toLocaleString('en-KE'),
  f1 = n => (Math.round(n * 10) / 10).toLocaleString('en-KE');
const ago = t => {
  const s = (Date.now() - t) / 1000;
  return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago';
};
const clock = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const uid = () => Math.random().toString(36).slice(2, 9);
let _seed = 7;
const rnd = () => {
  _seed = (_seed * 1664525 + 1013904223) % 4294967296;
  return _seed / 4294967296;
};
const hash = s => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0');
};

/* i18n */
const T = {
  en: { home: 'Home', market: 'Marketplace', scan: 'AI Scan', how: 'How it works', impact: 'Impact', support: 'Support', login: 'Login', signup: 'Sign up', dash: 'Dashboard', logout: 'Log out' },
  sw: { home: 'Nyumbani', market: 'Soko', scan: 'Skani ya AI', how: 'Jinsi inavyofanya kazi', impact: 'Athari', support: 'Msaada', login: 'Ingia', signup: 'Jisajili', dash: 'Dashibodi', logout: 'Toka' }
};
const t = k => (T[CA.S.lang] || T.en)[k] || T.en[k] || k;

/* icons (stroke paths) */
const IC = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  store: 'M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6',
  scan: 'M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
  leaf: 'M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l8-8',
  help: 'M12 17h.01M9.1 9a3 3 0 115.8 1c-.6 1.2-2.2 1.6-2.9 2.6',
  bell: 'M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 118 0v4',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  eyeoff: 'M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.8M6.5 6.8C3.6 8.6 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1',
  chat: 'M21 12a8 8 0 01-11.6 7.1L3 21l1.9-5.4A8 8 0 1121 12z',
  chart: 'M4 20V8M10 20V4M16 20v-9M22 20H2',
  truck: 'M2 6h11v10H2zM13 10h4l3 3v3h-7M6 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z',
  box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  db: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  brain: 'M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 0V7a3 3 0 00-3-3zM15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 0',
  users: 'M16 11a3 3 0 100-6M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M17 14a6 6 0 015 6',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2 1-2 3-2-1a7 7 0 01-2 1l-.5 2h-3L11 16a7 7 0 01-2-1l-2 1-2-3 2-1V10L5 9l2-3 2 1a7 7 0 012-1l.5-2h3L15 6a7 7 0 012 1l2-1 2 3-2 1z',
  pulse: 'M3 12h4l3-8 4 16 3-8h4',
  route: 'M6 19a2 2 0 100-4 2 2 0 000 4zM18 9a2 2 0 100-4 2 2 0 000 4zM8 17h6a4 4 0 000-8h-4a3 3 0 010-6h6',
  check: 'M5 12l5 5 9-10',
  plus: 'M12 5v14M5 12h14',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  sun: 'M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  palette: 'M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 003-3c0-5-4-11-8-11zM7.5 11h.01M10 7h.01M15 7h.01',
  vol: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14',
  mute: 'M11 5L6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  out: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
  google: 'M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5a4.3 4.3 0 01-1.9 2.8v2.3h3c1.8-1.6 2.9-4 2.9-6.8zM12 21c2.6 0 4.7-.9 6.3-2.3l-3-2.3c-.8.6-1.9.9-3.3.9-2.5 0-4.7-1.7-5.4-4H3.5v2.4A9 9 0 0012 21zM6.6 13.3a5.4 5.4 0 010-3.4V7.5H3.5a9 9 0 000 8.2zM12 6.6c1.4 0 2.7.5 3.7 1.4l2.8-2.8A9 9 0 003.5 7.5l3.1 2.4c.7-2.300 2.9-3.300 5.400-3.300z',
  x: 'M6 6l12 12M18 6L6 18',
  cloud: 'M7 18a4 4 0 010-8 6 6 0 0111.5 1.5A3.5 3.5 0 0118 18z',
  zap: 'M13 2L3 14h8l-1 8 10-12h-8z',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  cpu: 'M7 7h10v10H7zM9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  recycle: 'M7 19H4l3-5M7 19l-3-5M17 5h3l-3 5M12 3l3 5M9 21H5.5M14.500 21H18l-1.500-2.500',
  star: 'M12 2l3 7 7 .6-5.300 4.700L18.200 22 12 18l-6.200 4 1.500-7.700L2 9.600 9 9z',
  phone: 'M5 4h4l2 5-2.500 1.500a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z'
};
const ic = (n, c = '') => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n] || IC.help}"/></svg>`;

/* logo: two chasing recycle arrows around a leaf with a circuit vein */
let _lg = 0;
function logo(animated = true, id = 'l' + (++_lg)) {
  const arc = 'M16.77 44.27 A46 46 0 0 1 103.23 44.27',
    head = '106.65,53.67 110.75,41.53 95.71,47.01';
  return `<svg viewBox="0 0 120 120" role="img" aria-label="CircularAI logo"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--a1)"/><stop offset="1" stop-color="var(--a2)"/></linearGradient></defs>
<g ${animated ? `style="transform-origin:60px 60px;animation:spin 18s linear infinite"` : ''}><g fill="none" stroke="url(#${id})" stroke-width="8" stroke-linecap="round"><path d="${arc}"/><path d="${arc}" transform="rotate(180 60 60)"/></g><g fill="url(#${id})"><polygon points="${head}"/><polygon points="${head}" transform="rotate(180 60 60)"/></g></g>
<path d="M42 80 C36 55 52 34 82 33 C84 62 68 82 42 80Z" fill="url(#${id})"/>
<g stroke="var(--logo-cut)" stroke-width="2.4" stroke-linecap="round" fill="none"><path d="M42 80 L74 40"/><path d="M52 68 L52 56M60 58 L72 58M66 50 L66 44"/></g>
<g fill="var(--logo-cut)"><circle cx="52" cy="55" r="2.6" ${animated ? 'class="pls"' : ''}/><circle cx="73.500" cy="58" r="2.6" ${animated ? 'class="pls"' : ''}/><circle cx="66" cy="43" r="2.6" ${animated ? 'class="pls"' : ''}/></g></svg>`;
}

/* sound (WebAudio, only after first interaction) */
let _ac;
const SND = {
  notify: [[880, 0, .1], [1318, .11, .2]],
  message: [[660, 0, .07], [990, .08, .12]],
  success: [[523, 0, .09], [659, .09, .09], [784, .18, .22]],
  error: [[196, 0, .16], [147, .16, .28]],
  alert: [[988, 0, .08], [988, .14, .08], [740, .28, .2]],
  click: [[1200, 0, .03]]
};
CA.sound = (n = 'notify') => {
  if (CA.S.sound === false) return;
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
    if (_ac.state === 'suspended') _ac.resume();
    const now = _ac.currentTime;
    (SND[n] || SND.notify).forEach(([f, d, l]) => {
      const o = _ac.createOscillator(), g = _ac.createGain();
      o.type = n === 'error' ? 'triangle' : 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, now + d);
      g.gain.linearRampToValueAtTime(.12, now + d + .012);
      g.gain.exponentialRampToValueAtTime(.0001, now + d + l);
      o.connect(g);
      g.connect(_ac.destination);
      o.start(now + d);
      o.stop(now + d + l + .05);
    });
  } catch (e) {}
};

/* toasts */
CA.toast = (title, body = '', kind = '', snd) => {
  let box = $('#toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    box.className = 'toast-wrap';
    box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
  }
  const d = document.createElement('div');
  d.className = 'ca-toast ' + kind;
  d.innerHTML = `<b>${esc(title)}</b><span class="text-secondary small">${esc(body)}</span>`;
  d.onclick = () => d.remove();
  box.appendChild(d);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => d.remove(), 5200);
  if (snd !== false) CA.sound(snd || (kind === 'bad' ? 'error' : kind === 'ok' ? 'success' : 'notify'));
};

/* audit log: hash-chained so tampering is detectable */
CA.audit = (action, detail = '', who) => {
  const L = store.get('audit', []);
  const u = who || CA.S.user;
  const prev = L.length ? L[L.length - 1].h : '00000000';
  const e = { id: L.length ? L[L.length - 1].id + 1 : 1, t: Date.now(), who: u ? u.email : 'guest', role: u ? u.role : 'guest', action, detail, ip: '41.89.' + (hash(u ? u.email : 'g').charCodeAt(0) % 200) + '.' + (hash(action).charCodeAt(1) % 250) };
  e.h = hash(prev + e.t + e.who + action + detail);
  e.prev = prev;
  L.push(e);
  if (L.length > 400) L.shift();
  store.set('audit', L);
  return e;
};

/* error tracker: captures real runtime errors and failed actions */
CA.err = (msg, src = 'ui', stack = '') => {
  const L = store.get('errors', []);
  const u = CA.S.user;
  let e = L.find(x => x.msg === msg && x.src === src);
  if (e) {
    e.n++;
    e.last = Date.now();
  } else {
    e = { id: 'ERR-' + String(L.length + 1).padStart(4, '0'), msg, src, stack, n: 1, first: Date.now(), last: Date.now(), status: 'open', user: u ? u.email : 'guest', role: u ? u.role : 'guest', route: location.hash || '#home', ua: navigator.userAgent.slice(0, 60) };
    L.push(e);
  }
  store.set('errors', L.slice(-100));
  CA.audit('error.captured', msg.slice(0, 80), u);
  return e;
};
window.addEventListener('error', e => { CA.err(e.message || 'Script error', (e.filename || '').split('/').pop() || 'script', (e.error && e.error.stack) || ''); });
window.addEventListener('unhandledrejection', e => { CA.err('Unhandled promise: ' + (e.reason && e.reason.message || e.reason), 'promise'); });

/* ===== data ===== */
CA.MAT = {
  pet: { n: 'PET plastic', rate: .85, price: 28, co2: 1.5, c: '#38bdf8', ico: 'recycle', tip: 'Rinse, remove cap, crush flat.' },
  hdpe: { n: 'HDPE plastic', rate: .8, price: 24, co2: 1.4, c: '#60a5fa', ico: 'recycle', tip: 'Keep labels on, do not mix with PET.' },
  glass: { n: 'Glass', rate: .9, price: 6, co2: .3, c: '#34d399', ico: 'box', tip: 'Sort by colour, remove lids.' },
  alu: { n: 'Aluminium', rate: .92, price: 130, co2: 9, c: '#cbd5e1', ico: 'zap', tip: 'Crush cans and keep dry.' },
  paper: { n: 'Cardboard and paper', rate: .75, price: 9, co2: .9, c: '#fbbf24', ico: 'book', tip: 'Keep dry and flatten.' },
  organic: { n: 'Organic waste', rate: .6, price: 3, co2: .5, c: '#a3e635', ico: 'leaf', tip: 'Separate for compost or biogas.' },
  ewaste: { n: 'E-waste', rate: .7, price: 90, co2: 12, c: '#c084fc', ico: 'cpu', tip: 'Do not break batteries; hand to certified collector.' },
  textile: { n: 'Textiles', rate: .55, price: 15, co2: 2, c: '#f472b6', ico: 'user', tip: 'Wash and bag by fabric.' },
  metal: { n: 'Scrap metal', rate: .95, price: 45, co2: 1.8, c: '#fb923c', ico: 'settings', tip: 'Separate ferrous from non-ferrous.' }
};
CA.AREAS = { Kerugoya: [22, 40], Kutus: [40, 28], Sagana: [58, 58], Wanguru: [32, 70], Baricho: [74, 36], Kagio: [48, 46], Ngurubani: [64, 22], Mwea: [80, 66] };
CA.USERS0 = [
  { email: 'amina@circularai.app', name: 'Amina Wanjiru', role: 'generator', area: 'Kerugoya', org: 'Wanjiru Apartments' },
  { email: 'kevin@circularai.app', name: 'Kevin Mwangi', role: 'collector', area: 'Kutus', org: 'Mwangi Haulage' },
  { email: 'greenloop@circularai.app', name: 'GreenLoop Recyclers', role: 'buyer', area: 'Sagana', org: 'GreenLoop Ltd' },
  { email: 'help@circularai.app', name: 'Support Desk', role: 'support', area: 'Kerugoya', org: 'CircularAI' },
  { email: 'admin@circularai.app', name: 'Platform Admin', role: 'admin', area: 'Kerugoya', org: 'CircularAI' }
].map(u => ({ ...u, demo: 1, joined: Date.now() - 86400000 * 90 }));
CA.LIST0 = [
  ['pet', 320, 26, 'Kerugoya', 'Amina Wanjiru', 'A'],
  ['alu', 85, 125, 'Kutus', 'Kutus Bar & Grill', 'A'],
  ['paper', 900, 8, 'Sagana', 'Sagana Print Hub', 'B'],
  ['glass', 640, 5, 'Wanguru', 'Wanguru Hotel', 'B'],
  ['ewaste', 48, 85, 'Baricho', 'Baricho Tech Repair', 'B'],
  ['hdpe', 210, 22, 'Kagio', 'Kagio Dairy', 'A'],
  ['organic', 1500, 2, 'Mwea', 'Mwea Rice Mill', 'C'],
  ['metal', 430, 42, 'Ngurubani', 'Ngurubani Garage', 'A'],
  ['textile', 160, 14, 'Kerugoya', 'Kerugoya Tailors', 'B'],
  ['pet', 540, 27, 'Mwea', 'Mwea Water Co.', 'A'],
  ['paper', 380, 9, 'Kutus', 'Kutus Primary School', 'B'],
  ['alu', 60, 128, 'Kagio', 'Kagio Market', 'B']
].map((r, i) => ({ id: 'L' + (101 + i), mat: r[0], kg: r[1], price: r[2], area: r[3], seller: r[4], grade: r[5], t: Date.now() - i * 5400000, status: 'open' }));
CA.listings = () => {
  let L = store.get('listings');
  if (!L) {
    L = CA.LIST0;
    store.set('listings', L);
  }
  return L;
};
CA.PICK0 = [
  { id: 'P201', mat: 'pet', kg: 120, area: 'Kerugoya', who: 'amina@circularai.app', status: 'requested', t: Date.now() - 3600e3 },
  { id: 'P202', mat: 'paper', kg: 300, area: 'Kutus', who: 'amina@circularai.app', status: 'requested', t: Date.now() - 7200e3 },
  { id: 'P203', mat: 'alu', kg: 40, area: 'Kagio', who: 'amina@circularai.app', status: 'requested', t: Date.now() - 9000e3 },
  { id: 'P204', mat: 'glass', kg: 260, area: 'Wanguru', who: 'amina@circularai.app', status: 'requested', t: Date.now() - 12000e3 },
  { id: 'P205', mat: 'metal', kg: 180, area: 'Ngurubani', who: 'amina@circularai.app', status: 'requested', t: Date.now() - 15000e3 }
];
CA.pickups = () => {
  let L = store.get('pickups');
  if (!L) {
    L = CA.PICK0;
    store.set('pickups', L);
  }
  return L;
};
CA.users = () => store.get('users', []);
CA.userBy = e => CA.users().find(u => u.email === e);
CA.roleLabel = { generator: 'Waste generator', collector: 'Collector', buyer: 'Recycler / buyer', support: 'Support agent', admin: 'Administrator', guest: 'Guest' };

/* data warehouse source: seeded fact rows */
CA.facts = () => {
  if (CA._f) return CA._f;
  _seed = 11;
  const mats = Object.keys(CA.MAT), areas = Object.keys(CA.AREAS), F = [];
  for (let i = 0; i < 1400; i++) {
    const m = mats[Math.floor(rnd() * mats.length)], a = areas[Math.floor(rnd() * areas.length)], mo = Math.floor(rnd() * 12), kg = Math.round(20 + rnd() * rnd() * 900), q = ['A', 'B', 'C'][Math.floor(rnd() * 3)];
    const qf = { A: 1, B: .85, C: .6 }[q];
    const price = CA.MAT[m].price * (.85 + rnd() * .35);
    F.push({ id: i + 1, mat: m, area: a, month: mo, kg, grade: q, rec: kg * CA.MAT[m].rate * qf, kes: kg * CA.MAT[m].rate * qf * price, co2: kg * CA.MAT[m].co2 * .4, dist: Math.round(3 + rnd() * 40) });
  }
  [17, 203, 611, 902, 1250].forEach(i => { F[i].kg *= 9; F[i].kes *= 9; });
  return CA._f = F;
};
CA.MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* ===== 8. Security: PBKDF2 hashing, sessions, idle timeout, lockout, route guards ===== */
const sec = {
  /* Derive a 256-bit key with PBKDF2-SHA256 (Web Crypto). Phase 2 uses Django's PBKDF2/Argon2 on the server. */
  async hash(pw, salt) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120000, hash: 'SHA-256' }, k, 256);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  },
  salt() {
    return [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
  },
  /* Sessions live in sessionStorage: one login per browser tab, cleared when the tab closes. */
  get() {
    try {
      return JSON.parse(sessionStorage.getItem('ca_session') || 'null');
    } catch (e) {
      return mem.session || null;
    }
  },
  set(v) {
    mem.session = v;
    try {
      v ? sessionStorage.setItem('ca_session', JSON.stringify(v)) : sessionStorage.removeItem('ca_session');
    } catch (e) {}
  },
  IDLE: 20 * 60 * 1000
};
CA.me = () => {
  const s = sec.get();
  return s ? CA.userBy(s.email) : null;
};
CA.userBy = e => CA.users().find(u => u.email === e);
Object.defineProperty(CA.S, 'user', { get: () => CA.me() }); /* audit + error tracker read the signed-in user here */
CA.roleHome = { generator: 'dashboard-generator.html', collector: 'dashboard-collector.html', buyer: 'dashboard-buyer.html', support: 'dashboard-support.html', admin: 'admin.html' };

/* Seed demo users once (with salted PBKDF2 hashes). Pages await CA.ready before reading users. */
CA.ready = (async () => {
  if (!store.get('users') || store.get('users').some(u => !u.salt)) {
    const U = [];
    for (const u of CA.USERS0) {
      const salt = sec.salt();
      U.push({ ...u, salt, pw: await sec.hash('demo1234', salt) });
    }
    store.set('users', U);
  }
})();

/* Login: validates, rate-limits (5 fails = 30 s lock), verifies hash, audits every outcome. */
CA.login = async (email, pw) => {
  await CA.ready;
  const L = store.get('lock', {}), k = L[email] || { n: 0, until: 0 };
  if (k.until > Date.now()) return { err: 'Too many attempts. Try again in ' + Math.ceil((k.until - Date.now()) / 1000) + ' s.' };
  const u = CA.userBy(email);
  if (u && u.suspended) {
    CA.audit('auth.blocked', email, u);
    return { err: 'This account is suspended. Contact support.' };
  }
  const ok = u && await sec.hash(pw, u.salt) === u.pw;
  if (!ok) {
    k.n++;
    if (k.n >= 5) {
      k.until = Date.now() + 30000;
      k.n = 0;
    }
    L[email] = k;
    store.set('lock', L);
    CA.audit('auth.failed', email, { email, role: 'guest' });
    return { err: 'Email or password is incorrect.' };
  }
  delete L[email];
  store.set('lock', L);
  sec.set({ email: u.email, start: Date.now(), last: Date.now() });
  CA.audit('auth.login', CA.roleLabel[u.role], u);
  return { user: u };
};
CA.logout = (why) => {
  const u = CA.me();
  if (u) CA.audit(why || 'auth.logout', '', u);
  sec.set(null);
  location.href = 'login.html';
};
CA.signup = async ({ name, email, pw, role }) => {
  await CA.ready;
  if (CA.userBy(email)) return { err: 'An account with this email already exists.' };
  if (!['generator', 'collector', 'buyer'].includes(role)) return { err: 'Invalid role.' };
  const salt = sec.salt();
  const u = { email, name, role, area: 'Kerugoya', org: '', salt, pw: await sec.hash(pw, salt), joined: Date.now() };
  const U = CA.users();
  U.push(u);
  store.set('users', U);
  CA.audit('auth.signup', CA.roleLabel[u.role], u);
  CA.notify(u.email, { title: 'Welcome to CircularAI', body: 'Start by scanning your first item.', link: 'scan.html' });
  sec.set({ email: u.email, start: Date.now(), last: Date.now() });
  return { user: u };
};
/* Route guard: roles = 'public' | 'auth' | [allowed roles]. Denials are written to the audit log. */
CA.guard = async (roles) => {
  await CA.ready;
  const u = CA.me();
  if (roles === 'public') return u;
  if (!u) {
    location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop()));
    return new Promise(() => {});
  }
  if (Array.isArray(roles) && !roles.includes(u.role)) {
    CA.audit('access.denied', location.pathname.split('/').pop(), u);
    location.replace(CA.roleHome[u.role]);
    return new Promise(() => {});
  }
  return u;
};
/* Idle timeout: refresh "last" on activity, log out after 20 idle minutes. */
(function () {
  let tick = 0;
  ['click', 'keydown', 'pointerdown'].forEach(ev => addEventListener(ev, () => {
    const n = Date.now();
    if (n - tick > 15000) {
      tick = n;
      const s = sec.get();
      if (s) {
        s.last = n;
        sec.set(s);
      }
    }
  }, { passive: true }));
  setInterval(() => {
    const s = sec.get();
    if (s && Date.now() - s.last > sec.IDLE) {
      CA.logout('auth.idle_timeout');
    }
  }, 30000);
})();

/* ===== 9. Notifications (persisted + broadcast across tabs) ===== */
CA.bus = (() => {
  try {
    return new BroadcastChannel('circularai');
  } catch (e) {
    return { postMessage() {}, onmessage: null };
  }
})();
CA.notes = email => store.get('notes', []).filter(n => n.to === email).sort((a, b) => b.t - a.t);
CA.notify = (to, n) => {
  const L = store.get('notes', []);
  const note = { id: uid(), to, t: Date.now(), read: false, kind: '', link: 'notifications.html', ...n };
  L.push(note);
  store.set('notes', L.slice(-300));
  CA.bus.postMessage({ type: 'note', note });
  const me = CA.me();
  if (me && me.email === to) CA.onNote(note);
};
CA.notifyRole = (role, n) => CA.users().filter(u => u.role === role).forEach(u => CA.notify(u.email, n));
CA.onNote = n => {
  CA.toast(n.title, n.body, n.kind || '', n.kind === 'bad' ? 'alert' : 'notify');
  CA.refreshBell && CA.refreshBell();
};
CA.bus.onmessage = e => {
  const d = e.data || {};
  const me = CA.me();
  if (d.type === 'note' && me && d.note.to === me.email) CA.onNote(d.note);
  if (CA.onBus) CA.onBus(d);
};