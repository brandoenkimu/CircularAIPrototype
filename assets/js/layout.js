/* =====================================================================
   CircularAI layout (assets/js/layout.js)
   Shared chrome injected into every page: navbar, role sidebar, footer,
   theme/accent/language controls, modal helper, chart helpers.
   Usage on a page:  CA.mount({sidebar:true, active:'pickups'})
   ===================================================================== */

/* ---------- Preferences (persisted) ---------- */
Object.assign(CA.S, {
  skin: store.get('skin', 'aurora'),
  accent: store.get('accent', 'emerald'),
  lang: store.get('lang', 'en'),
  sound: store.get('sound', true)
});

CA.applyTheme = () => {
  const r = document.documentElement;
  r.dataset.skin = CA.S.skin;
  r.dataset.accent = CA.S.accent;
  r.dataset.bsTheme = CA.S.skin === 'daylight' ? 'light' : 'dark';
};
CA.applyTheme(); /* run immediately to avoid a flash of the wrong theme */

const SKINS = [
  ['aurora', 'Aurora', '#0e1a38'],
  ['midnight', 'Midnight', '#05080f'],
  ['graphite', 'Graphite', '#222630'],
  ['daylight', 'Daylight', '#ffffff']
];
const ACCS = [
  ['emerald', '#22d39a', '#2f9bff'],
  ['ocean', '#38bdf8', '#6366f1'],
  ['violet', '#a78bfa', '#ec4899'],
  ['amber', '#fbbf24', '#f97316'],
  ['rose', '#fb7185', '#e11d48']
];

/* ---------- Chart helpers (hand-written SVG, no libraries, theme-aware) ---------- */
const C = {
  line(series, labels, { h = 200, fmtY = fmt } = {}) {
    const w = 640, p = 34, mx = Math.max(1, ...series.flatMap(s => s.v)), n = labels.length;
    const X = i => p + i * (w - p - 10) / (n - 1 || 1),
      Y = v => h - 24 - (v / mx) * (h - 44);
    let g = '';
    for (let k = 0; k <= 4; k++) {
      const y = Y(mx * k / 4);
      g += `<line class="axis" x1="${p}" x2="${w - 10}" y1="${y}" y2="${y}"/><text x="${p - 6}" y="${y + 4}" text-anchor="end">${fmtY(mx * k / 4)}</text>`;
    }
    labels.forEach((l, i) => {
      if (n < 14 || i % 2 == 0) g += `<text x="${X(i)}" y="${h - 6}" text-anchor="middle">${l}</text>`;
    });
    series.forEach((s, si) => {
      const pts = s.v.map((v, i) => `${X(i)},${Y(v)}`);
      const col = s.c || (si ? 'var(--a2)' : 'var(--a1)');
      const dash = s.dash ? 'stroke-dasharray="5 5"' : '';
      if (s.area) g += `<path d="M${X(0)},${h - 24} L${pts.join(' L')} L${X(n - 1)},${h - 24}Z" fill="${col}" opacity=".14"/>`;
      g += `<polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" ${dash}/>`;
      const li = s.v.length - 1;
      g += `<circle cx="${X(li)}" cy="${Y(s.v[li])}" r="4" fill="${col}"/>`;
    });
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img">${g}</svg>`;
  },
  bars(items, { h = 200, fmtY = fmt, color } = {}) {
    const w = 640, p = 34, mx = Math.max(1, ...items.map(i => i.v)), n = items.length, bw = (w - p - 10) / n;
    let g = '';
    for (let k = 0; k <= 4; k++) {
      const y = h - 28 - (mx * k / 4 / mx) * (h - 48);
      g += `<line class="axis" x1="${p}" x2="${w - 10}" y1="${y}" y2="${y}"/><text x="${p - 6}" y="${y + 4}" text-anchor="end">${fmtY(mx * k / 4)}</text>`;
    }
    items.forEach((it, i) => {
      const bh = (it.v / mx) * (h - 48), x = p + i * bw + bw * .18;
      g += `<rect x="${x}" y="${h - 28 - bh}" width="${bw * .64}" height="${bh}" rx="5" fill="${it.c || color || 'var(--a1)'}"/><text x="${x + bw * .32}" y="${h - 10}" text-anchor="middle">${esc(it.l)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img">${g}</svg>`;
  },
  donut(items, size = 170) {
    const tot = items.reduce((a, b) => a + b.v, 0) || 1;
    let a0 = -Math.PI / 2, g = '';
    items.forEach(it => {
      const a1 = a0 + it.v / tot * Math.PI * 2,
        r = 62, R = 80, c = Math.cos, s = Math.sin,
        large = a1 - a0 > Math.PI ? 1 : 0;
      g += `<path d="M${90 + R * c(a0)} ${90 + R * s(a0)} A${R} ${R} 0 ${large} 1 ${90 + R * c(a1 - .001)} ${90 + R * s(a1 - .001)} L${90 + r * c(a1 - .001)} ${90 + r * s(a1 - .001)} A${r} ${r} 0 ${large} 0 ${90 + r * c(a0)} ${90 + r * s(a0)}Z" fill="${it.c}"/>`;
      a0 = a1;
    });
    return `<svg viewBox="0 0 180 180" width="${size}" height="${size}" role="img">${g}<text x="90" y="95" text-anchor="middle" style="font-size:16px;fill:var(--fg);font-weight:700">${fmt(tot)}</text></svg>`;
  },
  spark(v, w = 90, h = 28) {
    const mx = Math.max(...v), mn = Math.min(...v), n = v.length;
    const pts = v.map((x, i) => `${i * (w / (n - 1))},${h - 3 - (x - mn) / (mx - mn || 1) * (h - 6)}`).join(' ');
    return `<svg width="${w}" height="${h}"><polyline points="${pts}" fill="none" stroke="var(--a1)" stroke-width="2"/></svg>`;
  }
};
CA.C = C;

CA.forecast = (y, k) => {
  const n = y.length,
    xs = [...Array(n).keys()],
    mx = (n - 1) / 2,
    my = y.reduce((a, b) => a + b) / n;
  const b = xs.reduce((a, x, i) => a + (x - mx) * (y[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0),
    a = my - b * mx;
  const sea = y.map((v, i) => v - (a + b * i));
  return [...Array(k).keys()].map(j => Math.max(0, a + b * (n + j) + sea[j % n] * .5));
};

/* ---------- Modal helper (Bootstrap Modal) ---------- */
CA.modal = (html, size = '') => {
  CA.closeModal();
  const el = document.createElement('div');
  el.className = 'modal fade';
  el.id = 'caModal';
  el.tabIndex = -1;
  el.innerHTML = `<div class="modal-dialog modal-dialog-centered ${size}"><div class="modal-content"><div class="modal-body p-4">${html}</div></div></div>`;
  document.body.appendChild(el);
  el.addEventListener('hidden.bs.modal', () => el.remove());
  CA._m = new bootstrap.Modal(el);
  CA._m.show();
};
CA.closeModal = () => { if (CA._m) { CA._m.hide(); CA._m = null; } };
CA.needLogin = why => CA.modal(`<h4>Sign in to continue</h4><p class="text-secondary small my-3">${esc(why)}</p><div class="d-flex gap-2 flex-wrap"><a class="btn btn-accent" href="login.html">Login</a><a class="btn btn-soft" href="signup.html">Create account</a><button class="btn btn-link text-secondary" data-bs-dismiss="modal">Not now</button></div>`);

/* ---------- Navigation model ---------- */
CA.navLinks = () => [
  ['index.html', t('home'), 'home'],
  ['marketplace.html', t('market'), 'store'],
  ['scan.html', t('scan'), 'scan'],
  ['how-it-works.html', t('how'), 'book'],
  ['impact.html', t('impact'), 'leaf'],
  ['support.html', t('support'), 'help']
];

CA.SIDE = {
  generator: [
    ['Overview', [['dashboard-generator.html', 'Dashboard', 'home'], ['scan.html', 'AI scan', 'scan'], ['my-listings.html', 'My listings', 'box'], ['pickups.html', 'Pickups', 'truck'], ['marketplace.html', 'Marketplace', 'store']]],
    ['Insights', [['analytics.html', 'My impact', 'chart']]],
    ['Communicate', [['chat.html', 'Messages', 'chat'], ['notifications.html', 'Notifications', 'bell']]],
    ['Account', [['profile.html', 'Profile and settings', 'user']]]
  ],
  collector: [
    ['Overview', [['dashboard-collector.html', 'Dashboard', 'home'], ['pickups.html', 'Pickup requests', 'truck'], ['routes.html', 'Route planner', 'route']]],
    ['Insights', [['analytics.html', 'Earnings and volume', 'chart']]],
    ['Communicate', [['chat.html', 'Messages', 'chat'], ['notifications.html', 'Notifications', 'bell']]],
    ['Account', [['profile.html', 'Profile and settings', 'user']]]
  ],
  buyer: [
    ['Overview', [['dashboard-buyer.html', 'Dashboard', 'home'], ['marketplace.html', 'Marketplace', 'store'], ['orders.html', 'Orders and offers', 'box']]],
    ['Insights', [['analytics.html', 'Supply analytics', 'chart']]],
    ['Communicate', [['chat.html', 'Messages', 'chat'], ['notifications.html', 'Notifications', 'bell']]],
    ['Account', [['profile.html', 'Profile and settings', 'user']]]
  ],
  support: [
    ['Overview', [['dashboard-support.html', 'Dashboard', 'home'], ['support-desk.html', 'Tickets', 'help'], ['chat.html', 'Live chat', 'chat']]],
    ['Account', [['notifications.html', 'Notifications', 'bell'], ['profile.html', 'Profile and settings', 'user']]]
  ],
  admin: [
    ['Platform', [['admin.html', 'Overview', 'home'], ['admin-users.html', 'Users and roles', 'users'], ['admin-audit.html', 'Audit logs', 'list'], ['admin-errors.html', 'Error tracker', 'alert'], ['admin-health.html', 'Fault tolerance', 'pulse']]],
    ['Data and AI', [['admin-analytics.html', 'Data analytics', 'chart'], ['admin-warehouse.html', 'Data warehouse', 'db'], ['admin-mining.html', 'Data mining', 'cpu'], ['admin-training.html', 'Model training', 'brain'], ['admin-models.html', 'Model registry', 'shield']]],
    ['Communicate', [['chat.html', 'Messages', 'chat'], ['support-desk.html', 'Tickets', 'help'], ['notifications.html', 'Notifications', 'bell']]],
    ['Account', [['profile.html', 'Profile and settings', 'user']]]
  ]
};

/* ---------- Navbar ---------- */
const cur = () => location.pathname.split('/').pop() || 'index.html';

const themeMenu = () => `<div class="dropdown-menu dropdown-menu-end p-3" style="width:290px"><div class="xs text-secondary mb-2">THEME</div><div class="row g-2">${SKINS.map(s => `<div class="col-6"><button class="skin-btn ${CA.S.skin === s[0] ? 'on' : ''}" data-skin="${s[0]}"><i style="background:${s[2]}"></i>${s[1]}</button></div>`).join('')}</div><div class="xs text-secondary mt-3 mb-2">ACCENT</div><div class="sw d-flex gap-2 flex-wrap">${ACCS.map(a => `<button class="${CA.S.accent === a[0] ? 'on' : ''}" style="--c1:${a[1]};--c2:${a[2]}" data-accent="${a[0]}" title="${a[0]}" aria-label="${a[0]} accent"></button>`).join('')}</div><div class="xs text-secondary mt-3 mb-2">LANGUAGE</div><div class="row g-2"><div class="col-6"><button class="skin-btn ${CA.S.lang === 'en' ? 'on' : ''}" data-lang="en">English</button></div><div class="col-6"><button class="skin-btn ${CA.S.lang === 'sw' ? 'on' : ''}" data-lang="sw">Kiswahili</button></div></div></div>`;

CA.navHTML = u => `<div class="container-xl"><nav class="navbar navbar-expand-lg py-2" aria-label="Main">
<a class="brand me-3" href="${u ? CA.roleHome[u.role] : 'index.html'}" aria-label="CircularAI home">${logo(true)}<span>Circular<b class="grad">AI</b></span></a>
<div class="d-flex align-items-center gap-2 ms-auto order-lg-3">
<button class="iconbtn d-none d-sm-inline-grid" id="soundBtn" title="Notification sounds" aria-label="Toggle sound">${ic(CA.S.sound === false ? 'mute' : 'vol')}</button>
<div class="dropdown"><button class="iconbtn" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-label="Themes and accents">${ic('palette')}</button>${themeMenu()}</div>
${u ? `<div class="dropdown"><button class="iconbtn" id="bellBtn" data-bs-toggle="dropdown" aria-label="Notifications">${ic('bell')}<span class="badge rounded-pill" id="bellCnt" hidden></span></button><div class="dropdown-menu dropdown-menu-end p-2" id="bellMenu" style="width:340px"></div></div>
<div class="dropdown"><button class="iconbtn p-0" data-bs-toggle="dropdown" aria-label="Account"><span class="avatar">${esc(u.name.split(' ').map(x => x[0]).slice(0, 2).join(''))}</span></button><div class="dropdown-menu dropdown-menu-end p-2"><div class="d-flex gap-2 align-items-center px-2 pb-2"><span class="avatar">${esc(u.name[0])}</span><div><b>${esc(u.name)}</b><div class="xs text-secondary">${CA.roleLabel[u.role]}</div></div></div><a class="dropdown-item rounded" href="${CA.roleHome[u.role]}">${ic('home')} Dashboard</a><a class="dropdown-item rounded" href="profile.html">${ic('user')} Profile and settings</a><button class="dropdown-item rounded" id="logoutBtn">${ic('out')} ${t('logout')}</button></div></div>`
    : `<a class="btn btn-soft btn-sm d-none d-sm-inline-block" href="login.html">${t('login')}</a><a class="btn btn-accent btn-sm" href="signup.html">${t('signup')}</a>`}
<button class="iconbtn d-lg-none" data-bs-toggle="collapse" data-bs-target="#navLinks" aria-label="Menu" aria-controls="navLinks">${ic('menu')}</button></div>
<div class="collapse navbar-collapse order-lg-2" id="navLinks"><ul class="navbar-nav ms-lg-3 gap-lg-1">${CA.navLinks().map(l => `<li class="nav-item"><a class="nav-link ${cur() === l[0] ? 'active' : ''}" href="${l[0]}">${l[1]}</a></li>`).join('')}${u ? `<li class="nav-item"><a class="nav-link ${cur() === CA.roleHome[u.role] ? 'active' : ''}" href="${CA.roleHome[u.role]}">${t('dash')}</a></li>` : ''}</ul></div></nav></div>`;

CA.refreshBell = () => {
  const u = CA.me();
  if (!u) return;
  const n = CA.notes(u.email), c = n.filter(x => !x.read).length, b = $('#bellCnt');
  if (b) { b.hidden = !c; b.textContent = c; }
  const m = $('#bellMenu');
  if (m) m.innerHTML = `<div class="d-flex align-items-center mb-2 px-1"><b>Notifications</b><button class="btn btn-sm btn-link ms-auto text-decoration-none" id="readAll">Mark all read</button></div>${n.slice(0, 6).map(x => `<a class="dropdown-item rounded d-flex gap-2 align-items-start ${x.read ? 'opacity-50' : ''}" href="${esc(x.link)}" style="white-space:normal"><span class="dot ${x.kind === 'bad' ? 'bad' : x.kind === 'warn' ? 'warn' : ''} mt-2"></span><div><b class="small">${esc(x.title)}</b><div class="xs text-secondary">${esc(x.body)} · ${ago(x.t)}</div></div></a>`).join('') || '<p class="text-secondary small px-2">You are all caught up.</p>'}<a class="btn btn-soft btn-sm w-100 mt-2" href="notifications.html">View all</a>`;
  const ra = $('#readAll');
  if (ra) ra.onclick = e => {
    e.stopPropagation();
    const L = store.get('notes', []);
    L.forEach(x => { if (x.to === u.email) x.read = true; });
    store.set('notes', L);
    CA.refreshBell();
  };
};

/* ---------- Sidebar ---------- */
CA.sideHTML = u => (CA.SIDE[u.role] || []).map(g => `<h6>${g[0]}</h6>${g[1].map(l => `<a href="${l[0]}" class="${cur() === l[0] ? 'on' : ''}">${ic(l[2])}<span>${l[1]}</span>${l[0] === 'notifications.html' ? `<span class="badge text-bg-danger cnt" id="sideCnt" hidden></span>` : ''}</a>`).join('')}`).join('');

/* ---------- Footer ---------- */
CA.footHTML = () => `<footer class="foot"><div class="container-xl"><div class="row g-4"><div class="col-md-4"><div class="brand mb-2">${logo(false)}<span>Circular<b class="grad">AI</b></span></div><p class="text-secondary small mb-0">AI-driven circular economy platform for waste classification, recovery prediction and resource exchange. Circular AI 26/27 kyu Project.</p></div><div class="col-6 col-md-2"><h6 class="small">Explore</h6><a href="marketplace.html">Marketplace</a><a href="scan.html">AI scan</a><a href="impact.html">Impact</a></div><div class="col-6 col-md-2"><h6 class="small">Platform</h6><a href="how-it-works.html">How it works</a><a href="support.html">Support</a><a href="login.html">Login</a></div><div class="col-md-4"><h6 class="small">Status</h6><p class="text-secondary small mb-0"><span class="dot"></span> Phase 1 web prototype with demo data. Phase 2 adds Django, PostgreSQL and Supabase.</p></div></div></div></footer>`;

/* ---------- Mount: call once per page after the guard ---------- */
CA.mount = async (o = {}) => {
  await CA.ready;
  const u = CA.me();
  const nav = $('#nav');
  if (nav) { nav.className = 'app-nav'; nav.innerHTML = CA.navHTML(u); }
  const at = $('#authTheme');
  if (at) at.outerHTML = themeMenu().replace('class="dropdown-menu dropdown-menu-end p-3"', 'class="dropdown-menu dropdown-menu-end p-3" id="authTheme"');
  const f = $('#foot');
  if (f) f.innerHTML = CA.footHTML();
  const s = $('#side');
  if (s && u) { s.className = 'side'; s.innerHTML = CA.sideHTML(u); }

  /* theme / accent / language / sound handlers (event delegation) */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-skin],[data-accent],[data-lang],#soundBtn,#logoutBtn');
    if (!b) return;
    if (b.dataset.skin) { CA.S.skin = b.dataset.skin; store.set('skin', CA.S.skin); }
    if (b.dataset.accent) { CA.S.accent = b.dataset.accent; store.set('accent', CA.S.accent); }
    if (b.dataset.lang) { CA.S.lang = b.dataset.lang; store.set('lang', CA.S.lang); location.reload(); return; }
    if (b.id === 'soundBtn') {
      CA.S.sound = CA.S.sound === false;
      store.set('sound', CA.S.sound);
      b.innerHTML = ic(CA.S.sound ? 'vol' : 'mute');
      if (CA.S.sound) CA.sound('success');
    }
    if (b.id === 'logoutBtn') { CA.logout(); return; }
    CA.applyTheme();
    $$('[data-skin]').forEach(x => x.classList.toggle('on', x.dataset.skin === CA.S.skin));
    $$('[data-accent]').forEach(x => x.classList.toggle('on', x.dataset.accent === CA.S.accent));
    $$('[data-lang]').forEach(x => x.classList.toggle('on', x.dataset.lang === CA.S.lang));
  });

  if (u) {
    CA.refreshBell();
    const sc = $('#sideCnt');
    const upd = () => {
      const c = CA.notes(u.email).filter(x => !x.read).length;
      if (sc) { sc.hidden = !c; sc.textContent = c; }
    };
    upd();
    const old = CA.refreshBell;
    CA.refreshBell = () => { old(); upd(); };
    CA.chatStart && CA.chatStart(u);
    CA.liveEvents && CA.liveEvents(u);
  }

  $$('[data-logo]').forEach(e => e.innerHTML = logo(true));
  $$('[data-ic]').forEach(e => e.outerHTML = ic(e.dataset.ic));
  document.documentElement.classList.add('ca-ready');
  return u;
};

/* Small utility shared by pages: page header block */
CA.head = (title, sub = '', actions = '') => `<div class="d-flex flex-wrap align-items-end gap-3 mb-4"><div><h1 class="h3 mb-1">${title}</h1>${sub ? `<p class="text-secondary mb-0 small">${sub}</p>` : ''}</div><div class="ms-auto d-flex gap-2 flex-wrap">${actions}</div></div>`;

CA.kpi = (label, val, sub = '', trend) => `<div class="col-6 col-lg-3"><div class="card h-100"><div class="card-body kpi"><span class="text-secondary small">${label}</span><div class="v tnum">${val}</div><span class="xs ${sub.startsWith('+') ? 'text-success' : sub.startsWith('-') ? 'text-danger' : 'text-secondary'}">${sub}</span>${trend ? `<div class="mt-1">${C.spark(trend)}</div>` : ''}</div></div></div>`;