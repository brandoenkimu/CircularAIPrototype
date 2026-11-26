/* =====================================================================
   CircularAI role pages (assets/js/roles.js)
   Dashboards (generator, collector, buyer, support) and the working pages
   they link to: listings, pickups, routes, orders, analytics, notifications,
   profile, support desk. Data comes from localStorage helpers in core.js.
   ===================================================================== */

const mine = u => CA.listings().filter(l => l.by === u.email || l.seller === u.name);

const statusBadge = s =>
  `<span class="badge badge-soft ${{
    requested: 'warn',
    accepted: '',
    collected: 'ok',
    completed: 'ok',
    pending: 'warn',
    accepted_offer: 'ok',
    rejected: 'bad',
    open: 'warn',
    closed: ''
  }[s] || ''}">${s}</span>`;

const matName = k => CA.MAT[k] ? CA.MAT[k].n : k;


/* ----- Landing page dynamic bits ----- */
CA.P.home = u => {
  const L = CA.listings().slice(0, 4);
  $('#homeListings').innerHTML = L.map(l => CA.listCard(l, u)).join('');

  const F = CA.facts();
  const v = [sum(F, 'kg') / 1000, sum(F, 'co2') / 1000, sum(F, 'kes') / 1e6];

  $$('[data-count]').forEach((el, i) => {
    const to = v[i], d = +el.dataset.dec, t0 = performance.now();
    const f = now => {
      const p = Math.min(1, (now - t0) / 1400);
      el.textContent = (to * (1 - Math.pow(1 - p, 3))).toFixed(d);
      if (p < 1) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });

  if (u) $('#heroCta').innerHTML = `<a class="btn btn-accent btn-lg" href="${CA.roleHome[u.role]}">Go to your dashboard</a>`;
};

const sum = (A, k) => A.reduce((a, b) => a + b[k], 0);


/* ----- Generator ----- */
CA.P.dashGenerator = u => {
  CA.P._cur = () => CA.P.dashGenerator(u);

  const L = mine(u),
        P = CA.pickups().filter(p => p.who === u.email),
        S = store.get('scans', []).filter(s => s.u === u.email),
        O = store.get('offers', []).filter(o => L.some(l => l.id === o.lid));

  const kg = L.reduce((a, l) => a + l.kg, 0),
        val = L.reduce((a, l) => a + l.kg * CA.MAT[l.mat].rate * l.price, 0),
        co = L.reduce((a, l) => a + l.kg * CA.MAT[l.mat].co2 * .4, 0);

  const byMat = Object.keys(CA.MAT)
    .map(k => ({
      l: CA.MAT[k].n.split(' ')[0],
      v: L.filter(l => l.mat === k).reduce((a, l) => a + l.kg, 0),
      c: CA.MAT[k].c
    }))
    .filter(x => x.v);

  $('#view').innerHTML = `${CA.head('Hello, ' + esc(u.name.split(' ')[0]), 'Your waste, recovery and offers at a glance.', `<a class="btn btn-accent" href="scan.html">${ic('scan')} New scan</a><a class="btn btn-soft" href="pickups.html">${ic('truck')} Request pickup</a>`)}
  <div class="row g-3 mb-3">${CA.kpi('Listed material', fmt(kg) + ' kg', L.length + ' listings')}${CA.kpi('Expected value', 'KES ' + fmt(val), 'after recovery losses')}${CA.kpi('CO₂e avoided', f1(co) + ' kg', 'indicative')}${CA.kpi('Open pickups', P.filter(p => p.status !== 'completed').length, P.length + ' total')}</div>
  <div class="row g-3"><div class="col-lg-7"><div class="card h-100"><div class="card-body"><h3 class="h6">Offers on your listings</h3>${O.length ? `<div class="table-responsive"><table class="table table-hover align-middle"><thead><tr><th>Offer</th><th>Material</th><th>KES/kg</th><th>Status</th><th></th></tr></thead><tbody>${O.slice(0, 6).map(o => `<tr><td>${o.id}</td><td>${matName(o.mat)}</td><td class="tnum">${o.price}</td><td>${statusBadge(o.status)}</td><td class="text-end">${o.status === 'pending' ? `<button class="btn btn-sm btn-accent" data-offer="${o.id}" data-v="accepted_offer">Accept</button> <button class="btn btn-sm btn-soft" data-offer="${o.id}" data-v="rejected">Decline</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="text-secondary small mb-0">No offers yet. List material from a scan to receive offers.</p>'}</div></div></div>
  <div class="col-lg-5"><div class="card h-100"><div class="card-body"><h3 class="h6">Your material (kg)</h3>${byMat.length ? C.bars(byMat, { h: 190 }) : '<p class="text-secondary small mb-0">Nothing listed yet.</p>'}</div></div></div>
  <div class="col-12"><div class="card"><div class="card-body"><div class="d-flex"><h3 class="h6">Recent scans</h3><a class="ms-auto small" href="scan.html">Scan now</a></div>${S.length ? `<div class="table-responsive"><table class="table"><thead><tr><th>Material</th><th>Quantity</th><th>Recovered</th><th>Value</th><th>When</th></tr></thead><tbody>${S.slice(0, 5).map(s => `<tr><td>${matName(s.k)}</td><td class="tnum">${s.kg} kg</td><td class="tnum">${f1(s.rc)} kg</td><td class="tnum">KES ${fmt(s.val)}</td><td>${ago(s.t)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="text-secondary small mb-0">No saved scans yet. Run a scan and press List on marketplace to save it.</p>'}</div></div></div></div>`;
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-offer]');
  if (!b) return;
  const O = store.get('offers', []);
  const o = O.find(x => x.id === b.dataset.offer);
  if (!o) return;
  o.status = b.dataset.v;
  store.set('offers', O);
  CA.audit('offer.' + o.status, o.id);
  CA.notify(o.by, {
    title: 'Offer ' + (o.status === 'accepted_offer' ? 'accepted' : 'declined'),
    body: o.id + ' on ' + o.lid,
    kind: o.status === 'rejected' ? 'warn' : 'ok',
    link: 'orders.html'
  });
  CA.toast('Offer updated', o.id + ' marked ' + o.status.replace('_offer', ''), 'ok');
  (CA.P._cur && CA.P._cur());
});


/* ----- Collector ----- */
CA.P.dashCollector = u => {
  const P = CA.pickups(),
        open = P.filter(p => p.status === 'requested'),
        mineP = P.filter(p => p.by === u.email),
        done = mineP.filter(p => p.status === 'completed');

  const earn = done.reduce((a, p) => a + p.kg * 3.5, 0);

  $('#view').innerHTML = `${CA.head('Collector dashboard', 'Pickup requests near you, your routes and earnings.', `<a class="btn btn-accent" href="pickups.html">${ic('truck')} View requests</a><a class="btn btn-soft" href="routes.html">${ic('route')} Plan route</a>`)}<div class="row g-3 mb-3">${CA.kpi('Open requests', open.length, 'waiting for a collector')}${CA.kpi('Accepted', mineP.filter(p => p.status === 'accepted').length, 'to collect')}${CA.kpi('Completed', done.length, fmt(done.reduce((a, p) => a + p.kg, 0)) + ' kg moved')}${CA.kpi('Earnings', 'KES ' + fmt(earn), 'KES 3.5 per kg (demo rate)')}</div>
  <div class="row g-3"><div class="col-lg-7"><div class="card h-100"><div class="card-body"><h3 class="h6">Newest requests</h3>${pickTable(open.slice(0, 5), u)}</div></div></div><div class="col-lg-5"><div class="card h-100"><div class="card-body"><h3 class="h6">Request locations</h3>${routeMap(open.map(p => p.area).map(a => ({ a })), null)}</div></div></div></div>`;

  bindPick(u, () => CA.P.dashCollector(u));
};

function pickTable(L, u) {
  return L.length
    ? `<div class="table-responsive"><table class="table table-hover align-middle"><thead><tr><th>ID</th><th>Material</th><th>kg</th><th>Area</th><th>Status</th><th></th></tr></thead><tbody>${L.map(p => `<tr><td>${p.id}</td><td>${matName(p.mat)}</td><td class="tnum">${p.kg}</td><td>${esc(p.area)}</td><td>${statusBadge(p.status)}</td><td class="text-end">${u.role === 'collector' ? (p.status === 'requested' ? `<button class="btn btn-sm btn-accent" data-pk="${p.id}" data-v="accepted">Accept</button>` : p.status === 'accepted' && p.by === u.email ? `<button class="btn btn-sm btn-soft" data-pk="${p.id}" data-v="completed">Mark done</button>` : '') : ''}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="text-secondary small mb-0">No requests.</p>';
}

function bindPick(u, redraw) {
  $('#view').onclick = e => {
    const b = e.target.closest('[data-pk]');
    if (!b) return;
    const P = CA.pickups(), p = P.find(x => x.id === b.dataset.pk);
    if (!p) return;
    if (b.dataset.v === 'accepted' && p.status !== 'requested') return;
    p.status = b.dataset.v;
    if (b.dataset.v === 'accepted') p.by = u.email;
    store.set('pickups', P);
    CA.audit('pickup.' + p.status, p.id);
    CA.notify(p.who, {
      title: 'Pickup ' + p.status,
      body: p.id + ' · ' + matName(p.mat) + ' ' + p.kg + ' kg',
      kind: 'ok',
      link: 'pickups.html'
    });
    CA.toast('Pickup ' + p.status, p.id, 'ok');
    redraw();
  };
}


/* ----- Buyer ----- */
CA.P.dashBuyer = u => {
  const L = CA.listings()
        .filter(l => l.status === 'open')
        .sort((a, b) => CA.score(b, u) - CA.score(a, u)),
        O = store.get('offers', []).filter(o => o.by === u.email);

  $('#view').innerHTML = `${CA.head('Buyer dashboard', 'Best-matched supply for your business.', `<a class="btn btn-accent" href="marketplace.html">${ic('store')} Browse all</a><button class="btn btn-soft" id="demandBtn">${ic('plus')} Post demand</button>`)}<div class="row g-3 mb-3">${CA.kpi('Open listings', L.length, 'on the marketplace')}${CA.kpi('Best match', CA.score(L[0], u) + '%', matName(L[0].mat))}${CA.kpi('My offers', O.length, O.filter(o => o.status === 'accepted_offer').length + ' accepted')}${CA.kpi('Supply in reach', fmt(L.filter(l => CA.score(l, u) >= 60).reduce((a, l) => a + l.kg, 0)) + ' kg', 'match ≥ 60%')}</div><h3 class="h6 mb-2">Top matches for you</h3><div class="row g-3">${L.slice(0, 4).map(l => CA.listCard(l, u)).join('')}</div>`;

  $('#demandBtn').onclick = () => {
    CA.modal(`<h4>Post a demand</h4><p class="text-secondary small">Tell generators what you want to buy.</p><div class="mb-2"><label class="form-label small" for="dm">Material</label><select class="form-select" id="dm">${Object.entries(CA.MAT).map(([k, m]) => `<option value="${k}">${m.n}</option>`).join('')}</select></div><div class="mb-3"><label class="form-label small" for="dk">Quantity wanted (kg)</label><input class="form-control" id="dk" type="number" min="1" max="100000" value="500"></div><button class="btn btn-accent" id="dgo">Publish demand</button>`);
    $('#dgo').onclick = () => {
      const k = +$('#dk').value;
      if (!(k > 0)) {
        CA.toast('Enter a quantity', 'Use a number above zero.', 'bad');
        return;
      }
      CA.audit('demand.posted', $('#dm').value + ' ' + k + ' kg');
      CA.closeModal();
      CA.notifyRole('generator', {
        title: 'Buyer is looking for ' + matName($('#dm').value),
        body: u.name + ' wants ' + k + ' kg',
        link: 'marketplace.html',
        kind: 'ok'
      });
      CA.toast('Demand published', 'Generators were notified.', 'ok');
    };
  };
};

CA.P.orders = u => {
  const draw = () => {
    const O = store.get('offers', []).filter(o => o.by === u.email);
    $('#view').innerHTML = `${CA.head('Orders and offers', 'Offers you have sent and their status.')}<div class="card"><div class="card-body">${O.length ? `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>Offer</th><th>Listing</th><th>Material</th><th>kg</th><th>KES/kg</th><th>Status</th><th>Sent</th></tr></thead><tbody>${O.map(o => `<tr><td>${o.id}</td><td>${o.lid}</td><td>${matName(o.mat)}</td><td class="tnum">${o.kg}</td><td class="tnum">${o.price}</td><td>${statusBadge(o.status)}</td><td>${ago(o.t)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="text-secondary mb-0">No offers yet. Open the marketplace and press Make offer.</p>'}</div></div>`;
  };
  CA.P._cur = draw;
  draw();
};


/* ----- My listings (generator) ----- */
CA.P.myListings = u => {
  const draw = () => {
    const L = mine(u);
    const O = store.get('offers', []);
    $('#view').innerHTML = `${CA.head('My listings', 'Material you have put on the marketplace.', `<a class="btn btn-accent" href="scan.html">${ic('plus')} New listing from scan</a>`)}<div class="card"><div class="card-body">${L.length ? `<div class="table-responsive"><table class="table table-hover align-middle"><thead><tr><th>ID</th><th>Material</th><th>kg</th><th>KES/kg</th><th>Grade</th><th>Offers</th><th>Status</th><th></th></tr></thead><tbody>${L.map(l => `<tr><td>${l.id}</td><td>${matName(l.mat)}</td><td class="tnum">${fmt(l.kg)}</td><td style="width:110px"><input class="form-control form-control-sm" type="number" min="1" max="100000" value="${l.price}" data-price="${l.id}" aria-label="Price"></td><td>${l.grade}</td><td>${O.filter(o => o.lid === l.id).length}</td><td>${statusBadge(l.status)}</td><td class="text-end"><button class="btn btn-sm btn-soft" data-close="${l.id}">${l.status === 'open' ? 'Close' : 'Reopen'}</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="text-secondary mb-0">You have no listings yet. Run an AI scan and list the result.</p>'}</div></div>`;
  };
  CA.P._cur = draw;
  draw();

  $('#view').addEventListener('change', e => {
    const i = e.target.closest('[data-price]');
    if (!i) return;
    const v = +i.value;
    if (!(v > 0 && v < 100000)) {
      CA.toast('Invalid price', 'Enter a price between 1 and 99,999.', 'bad');
      draw();
      return;
    }
    const L = CA.listings();
    const l = L.find(x => x.id === i.dataset.price);
    if (l && (l.by === u.email || l.seller === u.name)) {
      l.price = v;
      store.set('listings', L);
      CA.audit('listing.price', l.id + ' → ' + v);
      CA.toast('Price updated', l.id + ' is now KES ' + v + '/kg', 'ok');
    }
  });

  $('#view').addEventListener('click', e => {
    const b = e.target.closest('[data-close]');
    if (!b) return;
    const L = CA.listings(), l = L.find(x => x.id === b.dataset.close);
    if (l && (l.by === u.email || l.seller === u.name)) {
      l.status = l.status === 'open' ? 'closed' : 'open';
      store.set('listings', L);
      CA.audit('listing.' + l.status, l.id);
      draw();
    }
  });
};


/* ----- Pickups (generator requests, collector accepts) ----- */
CA.P.pickups = u => {
  const draw = () => {
    const P = CA.pickups();
    const L = u.role === 'collector' ? P : P.filter(p => p.who === u.email);
    $('#view').innerHTML = `${CA.head(u.role === 'collector' ? 'Pickup requests' : 'My pickups', u.role === 'collector' ? 'Accept jobs, then plan a route.' : 'Request a collector for material you cannot deliver.', u.role === 'generator' ? `<button class="btn btn-accent" id="newPk">${ic('plus')} Request pickup</button>` : `<a class="btn btn-accent" href="routes.html">${ic('route')} Plan route</a>`)}<div class="card"><div class="card-body">${pickTable(L, u)}</div></div>`;
    bindPick(u, draw);

    const n = $('#newPk');
    if (n) n.onclick = () => {
      CA.modal(`<h4>Request a pickup</h4><div class="my-3"><label class="form-label small" for="pm">Material</label><select class="form-select" id="pm">${Object.entries(CA.MAT).map(([k, m]) => `<option value="${k}">${m.n}</option>`).join('')}</select></div><div class="mb-3"><label class="form-label small" for="pk">Quantity (kg)</label><input class="form-control" id="pk" type="number" min="1" max="20000" value="100"></div><button class="btn btn-accent" id="pgo">Send request</button>`);
      $('#pgo').onclick = () => {
        const k = +$('#pk').value;
        if (!(k > 0 && k <= 20000)) {
          CA.toast('Enter a quantity', 'Use 1 to 20,000 kg.', 'bad');
          return;
        }
        const P = CA.pickups();
        P.unshift({
          id: 'P' + (201 + P.length),
          mat: $('#pm').value,
          kg: k,
          area: u.area,
          who: u.email,
          status: 'requested',
          t: Date.now()
        });
        store.set('pickups', P);
        CA.audit('pickup.requested', $('#pm').value + ' ' + k + ' kg');
        CA.notifyRole('collector', {
          title: 'New pickup request',
          body: matName($('#pm').value) + ' · ' + k + ' kg in ' + u.area,
          link: 'pickups.html',
          kind: 'warn'
        });
        CA.closeModal();
        CA.toast('Pickup requested', 'Collectors have been notified.', 'ok');
        draw();
      };
    };
  };
  CA.P._cur = draw;
  draw();
};


/* ----- Routes: nearest-neighbour tour improved by 2-opt ----- */
const DEPOT = 'Kutus', KM = .9;
const dist = (a, b) => Math.hypot(CA.AREAS[a][0] - CA.AREAS[b][0], CA.AREAS[a][1] - CA.AREAS[b][1]) * KM;
const tourLen = t => t.reduce((s, x, i) => i ? s + dist(t[i - 1], x) : 0, 0);

function nearest(pts) {
  const left = [...pts], t = [DEPOT];
  while (left.length) {
    let bi = 0;
    left.forEach((x, i) => {
      if (dist(t[t.length - 1], x) < dist(t[t.length - 1], left[bi])) bi = i;
    });
    t.push(left.splice(bi, 1)[0]);
  }
  t.push(DEPOT);
  return t;
}

function twoOpt(t) {
  let best = [...t], imp = true;
  while (imp) {
    imp = false;
    for (let i = 1; i < best.length - 2; i++)
      for (let k = i + 1; k < best.length - 1; k++) {
        const n = [...best.slice(0, i), ...best.slice(i, k + 1).reverse(), ...best.slice(k + 1)];
        if (tourLen(n) < tourLen(best) - 1e-9) {
          best = n;
          imp = true;
        }
      }
  }
  return best;
}

function routeMap(stops, tour) {
  const w = 400, h = 300,
        X = a => CA.AREAS[a][0] * 3.6 + 20,
        Y = a => CA.AREAS[a][1] * 2.6 + 20;

  let g = Object.keys(CA.AREAS)
    .map(a => `<circle cx="${X(a)}" cy="${Y(a)}" r="3" fill="var(--line)"/><text x="${X(a) + 6}" y="${Y(a) + 4}">${a}</text>`)
    .join('');

  if (tour) g += `<polyline points="${tour.map(a => X(a) + ',' + Y(a)).join(' ')}" fill="none" stroke="var(--a1)" stroke-width="3" stroke-linejoin="round" stroke-dasharray="6 4"><animate attributeName="stroke-dashoffset" from="20" to="0" dur="1s" repeatCount="indefinite"/></polyline>`;

  (tour ? tour.slice(0, -1) : stops.map(s => s.a)).forEach((a, i) =>
    g += `<circle cx="${X(a)}" cy="${Y(a)}" r="11" fill="${i === 0 && tour ? 'var(--a2)' : 'var(--a1)'}"/><text x="${X(a)}" y="${Y(a) + 4}" text-anchor="middle" style="fill:var(--on-a);font-weight:700">${tour ? (i === 0 ? 'D' : i) : ''}</text>`
  );

  return `<svg class="map" viewBox="0 0 ${w} ${h}" role="img" aria-label="Route map">${g}</svg>`;
}

CA.P.routes = u => {
  const draw = () => {
    const A = CA.pickups().filter(p => p.status === 'accepted' && p.by === u.email);
    const areas = [...new Set(A.map(p => p.area))].filter(a => a !== DEPOT);
    const nn = nearest(areas), opt = twoOpt(nn);
    const l0 = tourLen(nn), l1 = tourLen(opt);

    $('#view').innerHTML = `${CA.head('Route planner', 'Accepted pickups ordered to cut distance. Depot: ' + DEPOT + '.', `<a class="btn btn-soft" href="pickups.html">Accept more jobs</a>`)}<div class="row g-3"><div class="col-lg-7"><div class="card"><div class="card-body">${areas.length ? routeMap(A, opt) : `<p class="text-secondary">No accepted pickups yet. Accept some jobs, then return here.</p>${routeMap([], null)}`}</div></div></div><div class="col-lg-5"><div class="card mb-3"><div class="card-body"><h3 class="h6">Result</h3>${areas.length ? `<div class="row g-2"><div class="col-6"><div class="node kpi"><span class="xs text-secondary">Nearest-neighbour</span><div class="v h5 m-0">${f1(l0)} km</div></div></div><div class="col-6"><div class="node kpi"><span class="xs text-secondary">After 2-opt</span><div class="v h5 m-0">${f1(l1)} km</div></div></div></div><p class="small mt-2 mb-1 ${l1 < l0 ? 'text-success' : 'text-secondary'}">${l1 < l0 ? 'Saved ' + f1(l0 - l1) + ' km (' + Math.round((l0 - l1) / l0 * 100) + '%)' : 'Tour already optimal'}</p><ol class="small mb-0">${opt.map((a, i) => `<li>${a}${i === 0 || i === opt.length - 1 ? ' (depot)' : ''}</li>`).join('')}</ol>` : '<p class="text-secondary small mb-0">Waiting for accepted pickups.</p>'}</div></div><div class="card"><div class="card-body"><h3 class="h6">Method</h3><p class="small text-secondary mb-0">Nearest-neighbour builds a first tour, then 2-opt reverses segments while that shortens the total. Phase 2 adds OR-Tools with time windows and vehicle capacity.</p></div></div></div></div>`;
  };
  CA.P._cur = draw;
  draw();
};


/* ----- Analytics (role scoped) ----- */
CA.P.analytics = u => {
  const F = CA.facts();
  const f = u.role === 'generator' ? F.filter(x => x.area === u.area) : F;
  const bym = CA.MONTHS.map((_, i) => f.filter(x => x.month === i).reduce((a, b) => a + b.kg, 0));
  const fc = CA.forecast(bym, 3);
  const bymat = Object.keys(CA.MAT).map(k => ({
    l: CA.MAT[k].n.split(' ')[0],
    v: f.filter(x => x.mat === k).reduce((a, b) => a + (u.role === 'collector' ? b.kg : b.kes), 0),
    c: CA.MAT[k].c
  }));

  const title = { generator: 'My impact', collector: 'Volume and earnings', buyer: 'Supply analytics' }[u.role] || 'Analytics';

  $('#view').innerHTML = `${CA.head(title, 'Based on the demo dataset' + (u.role === 'generator' ? ' for your area (' + u.area + ')' : '') + '.')}<div class="row g-3 mb-3">${CA.kpi('Volume', fmt(bym.reduce((a, b) => a + b) / 1000) + ' t')}${CA.kpi('Value', 'KES ' + f1(f.reduce((a, b) => a + b.kes, 0) / 1e6) + 'M')}${CA.kpi('CO₂e avoided', f1(f.reduce((a, b) => a + b.co2, 0) / 1000) + ' t')}${CA.kpi('Transactions', fmt(f.length))}</div><div class="row g-3"><div class="col-lg-7"><div class="card h-100"><div class="card-body"><h3 class="h6">Monthly volume with forecast (kg)</h3>${C.line([{ v: [...bym, 0, 0, 0], area: 1 }, { v: [...Array(11).fill(0), bym[11], ...fc], dash: 1 }], [...CA.MONTHS, '+1', '+2', '+3'])}</div></div></div><div class="col-lg-5"><div class="card h-100"><div class="card-body"><h3 class="h6">By material (${u.role === 'collector' ? 'kg' : 'KES'})</h3>${C.bars(bymat)}</div></div></div></div>`;
};


/* ----- Notifications ----- */
CA.P.notifications = u => {
  const draw = () => {
    const N = CA.notes(u.email);
    $('#view').innerHTML = `${CA.head('Notifications', 'Updates from the platform and the people you work with.', `<button class="btn btn-soft" id="allRead">Mark all read</button><button class="btn btn-soft" id="testSnd">${ic('vol')} Test sound</button>`)}<div class="card"><div class="list-group list-group-flush">${N.length ? N.map(n => `<a class="list-group-item bg-transparent d-flex gap-3 align-items-start ${n.read ? 'opacity-50' : ''}" href="${esc(n.link)}" data-n="${n.id}"><span class="dot ${n.kind === 'bad' ? 'bad' : n.kind === 'warn' ? 'warn' : ''} mt-2"></span><div><b>${esc(n.title)}</b><div class="small text-secondary">${esc(n.body)}</div></div><span class="xs text-secondary ms-auto">${ago(n.t)}</span></a>`).join('') : '<p class="p-4 text-secondary mb-0">Nothing yet.</p>'}</div></div>`;

    $('#allRead').onclick = () => {
      const L = store.get('notes', []);
      L.forEach(x => {
        if (x.to === u.email) x.read = true;
      });
      store.set('notes', L);
      CA.refreshBell();
      draw();
    };

    $('#testSnd').onclick = () => CA.sound('notify');
  };

  CA.P._cur = draw;
  draw();

  const old = CA.onNote;
  CA.onNote = n => {
    old(n);
    draw();
  };
};


/* ----- Profile and settings ----- */
CA.P.profile = u => {
  const s = sec.get();
  $('#view').innerHTML = `${CA.head('Profile and settings', 'Your account, preferences and security.')}<div class="row g-3"><div class="col-lg-6"><div class="card h-100"><div class="card-body"><h3 class="h6 mb-3">Profile</h3><div class="mb-2"><label class="form-label small" for="pn">Full name</label><input class="form-control" id="pn" value="${esc(u.name)}" maxlength="60"></div><div class="mb-2"><label class="form-label small" for="po">Organisation</label><input class="form-control" id="po" value="${esc(u.org || '')}" maxlength="60"></div><div class="mb-2"><label class="form-label small" for="pa">Area</label><select class="form-select" id="pa">${Object.keys(CA.AREAS).map(a => `<option ${a === u.area ? 'selected' : ''}>${a}</option>`).join('')}</select></div>${u.role === 'buyer' ? `<div class="mb-2"><div class="form-label small">Materials you buy (used in match scores)</div><div class="d-flex flex-wrap gap-2">${Object.entries(CA.MAT).map(([k, m]) => `<label class="badge badge-soft"><input type="checkbox" class="form-check-input me-1" data-pref="${k}" ${(u.pref || ['pet', 'alu', 'paper', 'metal']).includes(k) ? 'checked' : ''}>${m.n}</label>`).join('')}</div></div>` : ''}<div class="small text-secondary mb-3">Email: ${esc(u.email)} · Role: ${CA.roleLabel[u.role]}</div><button class="btn btn-accent" id="saveP">Save changes</button></div></div></div>
  <div class="col-lg-6"><div class="card mb-3"><div class="card-body"><h3 class="h6 mb-3">Security</h3><div class="mb-2"><label class="form-label small" for="cp">Current password</label><input class="form-control" id="cp" type="password" autocomplete="current-password"></div><div class="mb-2"><label class="form-label small" for="np">New password</label><input class="form-control" id="np" type="password" autocomplete="new-password"></div><button class="btn btn-soft" id="chPw">Change password</button><hr><div class="small text-secondary">Passwords are hashed with PBKDF2-SHA256 (120,000 rounds, per-user salt). Sessions end after 20 idle minutes or when the tab closes.</div><div class="small mt-2">Session started ${s ? ago(s.start) : ''} · <button class="btn btn-link btn-sm p-0" id="outAll">Log out now</button></div></div></div>
  <div class="card"><div class="card-body"><h3 class="h6 mb-3">Preferences</h3><div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" id="pSnd" ${CA.S.sound !== false ? 'checked' : ''}><label class="form-check-label" for="pSnd">Notification sounds</label></div><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="pLive" ${store.get('live', true) !== false ? 'checked' : ''}><label class="form-check-label" for="pLive">Simulated live events (demo)</label></div><p class="xs text-secondary mt-2 mb-0">Theme, accent and language are in the palette menu in the top bar.</p></div></div></div></div>`;

  $('#saveP').onclick = () => {
    const U = CA.users(), x = CA.userBy(u.email);
    const i = U.findIndex(y => y.email === u.email);
    const n = $('#pn').value.trim();
    if (n.length < 3) {
      CA.toast('Name too short', 'Use at least 3 characters.', 'bad');
      return;
    }
    U[i] = { ...U[i], name: n, org: $('#po').value.trim(), area: $('#pa').value };
    if (u.role === 'buyer') U[i].pref = $$('[data-pref]:checked').map(c => c.dataset.pref);
    store.set('users', U);
    CA.audit('profile.updated', '');
    CA.toast('Profile saved', '', 'ok');
  };

  $('#chPw').onclick = async () => {
    const cp = $('#cp').value, np = $('#np').value;
    if (await sec.hash(cp, u.salt) !== u.pw) {
      CA.toast('Current password is wrong', '', 'bad');
      return;
    }
    if (np.length < 8 || !/\d/.test(np)) {
      CA.toast('Weak password', 'Use 8+ characters including a number.', 'bad');
      return;
    }
    const U = CA.users(), i = U.findIndex(y => y.email === u.email);
    U[i].salt = sec.salt();
    U[i].pw = await sec.hash(np, U[i].salt);
    store.set('users', U);
    CA.audit('auth.password_changed', '');
    $('#cp').value = $('#np').value = '';
    CA.toast('Password changed', 'Use it next time you log in.', 'ok');
  };

  $('#outAll').onclick = () => CA.logout();

  $('#pSnd').onchange = e => {
    CA.S.sound = e.target.checked;
    store.set('sound', CA.S.sound);
  };

  $('#pLive').onchange = e => store.set('live', e.target.checked);
};


/* ----- Support dashboard and ticket desk ----- */
CA.P.dashSupport = u => {
  const T = store.get('tickets', []);
  const open = T.filter(t => t.status === 'open');
  $('#view').innerHTML = `${CA.head('Support dashboard', 'Tickets and live chats.', `<a class="btn btn-accent" href="support-desk.html">${ic('help')} Open ticket desk</a><a class="btn btn-soft" href="chat.html">${ic('chat')} Live chat</a>`)}<div class="row g-3 mb-3">${CA.kpi('Open tickets', open.length)}${CA.kpi('Resolved', T.filter(t => t.status === 'resolved').length)}${CA.kpi('Unread chats', store.get('msgs', []).filter(m => m.b === u.email && m.st !== 'read').length)}${CA.kpi('Median first reply', '4 min', 'demo value')}</div><div class="card"><div class="card-body"><h3 class="h6">Latest tickets</h3>${tickets(T.slice(0, 5))}</div></div>`;
};

const tickets = T => T.length
  ? `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>ID</th><th>From</th><th>Message</th><th>Status</th><th>When</th><th></th></tr></thead><tbody>${T.map(t => `<tr><td>${t.id}</td><td>${esc(t.email)}</td><td style="max-width:320px">${esc(t.msg)}</td><td>${statusBadge(t.status)}</td><td>${ago(t.t)}</td><td class="text-end"><button class="btn btn-sm btn-soft" data-tk="${t.id}">${t.status === 'open' ? 'Resolve' : 'Reopen'}</button></td></tr>`).join('')}</tbody></table></div>`
  : '<p class="text-secondary small mb-0">No tickets yet. Guests can create them from the Support page.</p>';

CA.P.supportDesk = u => {
  const draw = () => {
    $('#view').innerHTML = `${CA.head('Ticket desk', 'All tickets from guests and users.')}<div class="card"><div class="card-body">${tickets(store.get('tickets', []))}</div></div>`;

    $('#view').onclick = e => {
      const b = e.target.closest('[data-tk]');
      if (!b) return;
      const T = store.get('tickets', []), t = T.find(x => x.id === b.dataset.tk);
      t.status = t.status === 'open' ? 'resolved' : 'open';
      store.set('tickets', T);
      CA.audit('ticket.' + t.status, t.id);
      draw();
    };
  };
  CA.P._cur = draw;
  draw();
};