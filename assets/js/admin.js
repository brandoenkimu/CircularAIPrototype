/* =====================================================================
   CircularAI admin console (assets/js/admin.js), role: admin only
   overview | users | audit logs | error tracker | fault tolerance |
   analytics | data warehouse (ETL + OLAP) | data mining | model training | registry
   Algorithms here are real (k-means, apriori, z-score, pivot, hash-chain
   verification). Training and service failures are simulated for the demo.
   ===================================================================== */

const rowsOf = (A, cols, fn) =>
  `<div class="table-responsive"><table class="table table-hover align-middle"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${A.map(fn).join('') || `<tr><td colspan="${cols.length}" class="text-secondary">Nothing to show.</td></tr>`}</tbody></table></div>`;

const copyText = (txt, msg) => {
  const done = () => CA.toast(msg || 'Copied', '', 'ok');
  try {
    navigator.clipboard.writeText(txt).then(done, () => fallback());
  } catch (e) {
    fallback();
  }
  function fallback() {
    CA.modal(`<h5>Copy this text</h5><textarea class="form-control" rows="10" readonly onfocus="this.select()">${esc(txt)}</textarea>`);
  }
};


/* ----- Overview ----- */
CA.P.admin = () => {
  const A = store.get('audit', []),
        E = store.get('errors', []),
        U = CA.users(),
        L = CA.listings();

  const h = [...Array(12).keys()]
    .map(i => A.filter(a => Date.now() - a.t >= i * 3600e3 && Date.now() - a.t < (i + 1) * 3600e3).length)
    .reverse();

  $('#view').innerHTML = `${CA.head('Admin overview', 'Platform health, activity and data at a glance.', `<a class="btn btn-accent" href="admin-health.html">${ic('pulse')} System health</a>`)}<div class="row g-3 mb-3">${CA.kpi('Users', U.length, U.filter(u => !u.demo).length + ' registered')}${CA.kpi('Open listings', L.filter(l => l.status === 'open').length, fmt(L.reduce((a, l) => a + l.kg, 0)) + ' kg')}${CA.kpi('Open errors', E.filter(e => e.status !== 'resolved').length, E.length + ' captured')}${CA.kpi('Audit events', A.length, 'hash-chained')}</div>
  <div class="row g-3"><div class="col-lg-7"><div class="card h-100"><div class="card-body"><h3 class="h6">Activity, last 12 hours (audit events)</h3>${C.bars(h.map((v, i) => ({ l: (i - 11) + 'h', v })), { h: 190 })}</div></div></div><div class="col-lg-5"><div class="card h-100"><div class="card-body"><h3 class="h6">Admin tools</h3><div class="row g-2">${[['admin-audit.html', 'Audit logs', 'list'], ['admin-errors.html', 'Error tracker', 'alert'], ['admin-warehouse.html', 'Warehouse', 'db'], ['admin-mining.html', 'Data mining', 'cpu'], ['admin-training.html', 'Model training', 'brain'], ['admin-users.html', 'Users', 'users']].map(x => `<div class="col-6"><a class="node d-flex gap-2 align-items-center text-decoration-none" href="${x[0]}">${ic(x[2])}<span>${x[1]}</span></a></div>`).join('')}</div></div></div></div>
  <div class="col-12"><div class="card"><div class="card-body"><h3 class="h6">Latest audit events</h3>${rowsOf(A.slice(-6).reverse(), ['Time', 'Who', 'Action', 'Detail'], a => `<tr><td>${clock(a.t)}</td><td>${esc(a.who)}</td><td><span class="pill">${esc(a.action)}</span></td><td class="text-secondary">${esc(a.detail)}</td></tr>`)}</div></div></div></div>`;
};


/* ----- Users and roles ----- */
CA.P.adminUsers = u0 => {
  const draw = () => {
    const U = CA.users();
    $('#view').innerHTML = `${CA.head('Users and roles', 'Change roles, suspend accounts and review sign-ups. Every change is written to the audit log.')}<div class="card"><div class="card-body">${rowsOf(U, ['User', 'Role', 'Area', 'Joined', 'Status', ''], x => `<tr><td><div class="d-flex gap-2 align-items-center"><span class="avatar">${esc(x.name[0])}</span><div class="lh-sm"><b>${esc(x.name)}</b><div class="xs text-secondary">${esc(x.email)}</div></div></div></td><td><select class="form-select form-select-sm" data-role="${esc(x.email)}" ${x.email === u0.email ? 'disabled' : ''} style="min-width:150px">${Object.keys(CA.roleLabel).filter(r => r !== 'guest').map(r => `<option value="${r}" ${r === x.role ? 'selected' : ''}>${CA.roleLabel[r]}</option>`).join('')}</select></td><td>${esc(x.area)}</td><td>${ago(x.joined)}</td><td>${x.suspended ? '<span class="badge badge-soft bad">suspended</span>' : '<span class="badge badge-soft ok">active</span>'}${x.demo ? ' <span class="badge badge-soft">demo</span>' : ''}</td><td class="text-end">${x.email !== u0.email ? `<button class="btn btn-sm btn-soft" data-susp="${esc(x.email)}">${x.suspended ? 'Reinstate' : 'Suspend'}</button>` : ''}</td></tr>`)}</div></div>`;
  };
  draw();

  $('#view').addEventListener('change', e => {
    const s = e.target.closest('[data-role]');
    if (!s) return;
    const U = CA.users(), x = U.find(y => y.email === s.dataset.role);
    CA.audit('admin.role_changed', x.email + ': ' + x.role + ' → ' + s.value);
    x.role = s.value;
    store.set('users', U);
    CA.toast('Role updated', x.name + ' is now ' + CA.roleLabel[x.role], 'ok');
    draw();
  });

  $('#view').addEventListener('click', e => {
    const b = e.target.closest('[data-susp]');
    if (!b) return;
    const U = CA.users(), x = U.find(y => y.email === b.dataset.susp);
    x.suspended = !x.suspended;
    store.set('users', U);
    CA.audit(x.suspended ? 'admin.suspended' : 'admin.reinstated', x.email);
    CA.toast(x.suspended ? 'Account suspended' : 'Account reinstated', x.name, x.suspended ? 'warn' : 'ok');
    draw();
  });
};


/* ----- Audit logs: hash chain + integrity verification ----- */
const verifyChain = A => {
  let prev = A.length ? A[0].prev : '00000000';
  for (const e of A) {
    if (e.prev !== prev || e.h !== hash(prev + e.t + e.who + e.action + e.detail)) return e.id;
    prev = e.h;
  }
  return 0;
};

CA.P.adminAudit = () => {
  const f = { q: '', r: 'all' };

  const draw = () => {
    const A = store.get('audit', [])
      .filter(a => (f.r === 'all' || a.role === f.r) && (!f.q || (a.who + a.action + a.detail).toLowerCase().includes(f.q)))
      .reverse();

    $('#alist').innerHTML = rowsOf(A.slice(0, 120), ['#', 'Time', 'Who', 'Role', 'Action', 'Detail', 'IP', 'Hash'], a => `<tr><td>${a.id}</td><td class="text-nowrap">${new Date(a.t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td><td>${esc(a.who)}</td><td><span class="badge badge-soft ${a.role === 'guest' ? 'warn' : ''}">${a.role}</span></td><td><span class="pill">${esc(a.action)}</span></td><td class="text-secondary">${esc(a.detail)}</td><td class="xs">${a.ip}</td><td class="xs text-secondary">${a.h}</td></tr>`);
    $('#acount').textContent = A.length + ' matching events';
  };

  $('#view').innerHTML = `${CA.head('Audit logs', 'Who did what and when. Each entry is chained to the previous one by a hash, so edits or deletions are detectable.', `<button class="btn btn-accent" id="verify">${ic('shield')} Verify integrity</button><button class="btn btn-soft" id="tamper">Simulate tampering</button><button class="btn btn-soft" id="csv">Copy CSV</button>`)}<div id="vres"></div><div class="row g-2 mb-3"><div class="col-md"><input class="form-control" id="aq" placeholder="Filter by user, action or detail" aria-label="Filter"></div><div class="col-md-auto"><select class="form-select" id="ar" aria-label="Role"><option value="all">All roles</option>${Object.keys(CA.roleLabel).map(r => `<option>${r}</option>`).join('')}</select></div></div><div class="xs text-secondary mb-2" id="acount"></div><div class="card"><div class="card-body" id="alist"></div></div>`;

  $('#aq').oninput = e => { f.q = e.target.value.toLowerCase(); draw(); };
  $('#ar').onchange = e => { f.r = e.target.value; draw(); };

  $('#verify').onclick = () => {
    const A = store.get('audit', []), bad = verifyChain(A);
    $('#vres').innerHTML = bad
      ? `<div class="alert alert-danger">Chain broken at entry #${bad}. Records were altered or removed.</div>`
      : `<div class="alert alert-success">Integrity verified: ${A.length} entries, every hash links to the one before.</div>`;
    CA.audit('admin.audit_verified', bad ? 'FAILED at #' + bad : 'ok');
    CA.sound(bad ? 'error' : 'success');
    draw();
  };

  $('#tamper').onclick = () => {
    const A = JSON.parse(JSON.stringify(store.get('audit', [])));
    if (A.length < 3) return CA.toast('Not enough entries', 'Use the site a little first.', 'warn');
    const i = Math.floor(A.length / 2);
    A[i].detail = 'edited by attacker';
    const bad = verifyChain(A);
    $('#vres').innerHTML = `<div class="alert alert-warning">Test on a copy: entry #${A[i].id} was edited, and verification flagged the chain at #${bad}. Your real log was not changed.</div>`;
    CA.sound('alert');
  };

  $('#csv').onclick = () => {
    const A = store.get('audit', []);
    copyText(
      'id,time,who,role,action,detail,ip,hash\n' + A.map(a =>
        [a.id, new Date(a.t).toISOString(), a.who, a.role, a.action, '"' + String(a.detail).replace(/"/g, '""') + '"', a.ip, a.h].join(',')
      ).join('\n'),
      'CSV copied'
    );
  };

  draw();
};


/* ----- Error tracker ----- */
CA.P.adminErrors = () => {
  const draw = () => {
    const E = store.get('errors', []).slice().reverse();
    const by = {};
    E.forEach(e => by[e.src] = (by[e.src] || 0) + e.n);

    $('#view').innerHTML = `${CA.head('Error tracker', 'Runtime errors from every page are captured with user, route and browser context.', `<button class="btn btn-soft" id="e1">Throw TypeError</button><button class="btn btn-soft" id="e2">Reject a promise</button><button class="btn btn-soft" id="e3">Break a page</button>`)}<div class="row g-3 mb-3">${CA.kpi('Unique errors', E.length)}${CA.kpi('Occurrences', E.reduce((a, e) => a + e.n, 0))}${CA.kpi('Open', E.filter(e => e.status === 'open').length)}${CA.kpi('Resolved', E.filter(e => e.status === 'resolved').length)}</div><div class="row g-3"><div class="col-lg-8"><div class="card"><div class="card-body">${rowsOf(E, ['ID', 'Message', 'Source', 'Count', 'Last seen', 'User', 'Status', ''], e => `<tr><td>${e.id}</td><td style="max-width:260px">${esc(e.msg.slice(0, 90))}</td><td><span class="pill">${esc(e.src)}</span></td><td class="tnum">${e.n}</td><td>${ago(e.last)}</td><td class="xs">${esc(e.user)}</td><td><select class="form-select form-select-sm" data-st="${e.id}" style="min-width:120px">${['open', 'investigating', 'resolved'].map(s => `<option ${s === e.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td><td><button class="btn btn-sm btn-soft" data-ed="${e.id}">Details</button></td></tr>`)}</div></div></div><div class="col-lg-4"><div class="card"><div class="card-body"><h3 class="h6">Occurrences by source</h3>${Object.keys(by).length ? C.bars(Object.entries(by).map(([l, v]) => ({ l: l.slice(0, 8), v }))) : '<p class="small text-secondary">No errors yet. Use the test buttons above.</p>'}</div></div></div></div>`;
  };
  draw();

  $('#view').addEventListener('click', e => {
    if (e.target.closest('#e1')) setTimeout(() => { null.missing.prop; }, 0);
    if (e.target.closest('#e2')) Promise.reject(new Error('Simulated API timeout from /api/listings'));
    if (e.target.closest('#e3')) CA.P.brokenDemo();

    const d = e.target.closest('[data-ed]');
    if (d) {
      const x = store.get('errors', []).find(y => y.id === d.dataset.ed);
      CA.modal(`<h5>${x.id}</h5><p class="small">${esc(x.msg)}</p><div class="row g-2 small mb-2"><div class="col-6">User: ${esc(x.user)} (${x.role})</div><div class="col-6">Route: ${esc(x.route)}</div><div class="col-6">First seen: ${new Date(x.first).toLocaleString()}</div><div class="col-6">Count: ${x.n}</div><div class="col-12 xs text-secondary">${esc(x.ua)}</div></div><div class="code">${esc(x.stack || 'No stack trace available')}</div>`, 'modal-lg');
    }
  });

  $('#view').addEventListener('change', e => {
    const s = e.target.closest('[data-st]');
    if (!s) return;
    const E = store.get('errors', []);
    E.find(x => x.id === s.dataset.st).status = s.value;
    store.set('errors', E);
    CA.audit('admin.error_status', s.dataset.st + ' → ' + s.value);
    draw();
  });

  /* second real-error test: an error inside the page boundary shows the friendly fallback and is logged */
  CA.P.brokenDemo = () => {
    CA.P.__bad = () => { undefinedFunction(); };
    CA.run ? CA.P.__bad() : 0;
  };
};


/* ----- Fault tolerance: simulated services with retry, circuit breaker, failover, degradation ----- */
CA.P.adminHealth = () => {
  const S = [
    { id: 'api', n: 'Web API (2 replicas)',  lat: 42,  st: 'up', cb: 'closed', f: 0, note: 'Load balanced; one replica can fail without outage' },
    { id: 'auth', n: 'Auth service',          lat: 31,  st: 'up', cb: 'closed', f: 0, note: 'Stateless tokens; restarts are invisible to users' },
    { id: 'dbp', n: 'PostgreSQL primary',     lat: 12,  st: 'up', cb: 'closed', f: 0, note: 'Writes; streaming replication to standby' },
    { id: 'dbr', n: 'PostgreSQL standby',     lat: 14,  st: 'up', cb: 'closed', f: 0, note: 'Read replica, promoted if primary fails' },
    { id: 'sto', n: 'Object storage (images)', lat: 88, st: 'up', cb: 'closed', f: 0, note: 'Upload retries with backoff; thumbnails cached' },
    { id: 'rt',  n: 'Realtime gateway',       lat: 25,  st: 'up', cb: 'closed', f: 0, note: 'Clients reconnect with jittered backoff' },
    { id: 'ml',  n: 'Model server',           lat: 210, st: 'up', cb: 'closed', f: 0, note: 'If down, scan falls back to manual material choice' },
    { id: 'q',   n: 'Task queue',             lat: 9,   st: 'up', cb: 'closed', f: 0, note: 'Failed jobs retried 5 times, then dead-letter queue' }
  ];

  const hist = {};
  S.forEach(s => hist[s.id] = Array(20).fill(s.lat));

  const log = [];
  const L = m => {
    log.unshift(new Date().toLocaleTimeString() + '  ' + m);
    log.length = Math.min(log.length, 40);
  };
  L('Monitor started. 8 services healthy.');

  $('#view').innerHTML = `${CA.head('Fault tolerance', 'Live view of how the platform behaves when parts fail. Failures here are simulated.', `<button class="btn btn-accent" id="chaos">${ic('zap')} Chaos test</button><button class="btn btn-soft" id="heal">Heal all</button>`)}<div class="row g-3 mb-3" id="hk"></div><div class="row g-3"><div class="col-lg-7"><div class="card"><div class="card-body"><div class="d-grid gap-2" id="svcs"></div></div></div></div><div class="col-lg-5"><div class="card mb-3"><div class="card-body"><h3 class="h6">Event log</h3><div class="code" id="elog" style="height:200px"></div></div></div><div class="card"><div class="card-body"><h3 class="h6">Mechanisms</h3><ul class="small text-secondary mb-0"><li><b>Retry with backoff:</b> 1 s, 2 s, 4 s, 8 s plus jitter</li><li><b>Circuit breaker:</b> opens after 3 failures, half-opens after 8 s</li><li><b>Failover:</b> standby database promoted automatically</li><li><b>Graceful degradation:</b> features switch to a simpler mode</li><li><b>Backups:</b> daily, RPO 24 h, RTO 1 h targets</li></ul></div></div></div></div>`;

  const down = id => S.find(s => s.id === id).st === 'down';

  const draw = () => {
    const up = S.filter(s => s.st === 'up').length;
    $('#hk').innerHTML = CA.kpi('Services up', up + ' / ' + S.length) + CA.kpi('Open breakers', S.filter(s => s.cb === 'open').length) + CA.kpi('Avg latency', Math.round(S.reduce((a, s) => a + s.lat, 0) / S.length) + ' ms') + CA.kpi('User impact', S.some(s => s.st === 'down' && ['api', 'auth'].includes(s.id) && !down('x')) ? 'Degraded' : 'None', 'failover keeps users served');
    $('#svcs').innerHTML = S.map(s => `<div class="svc"><span class="dot ${s.st === 'up' ? '' : s.st === 'degraded' ? 'warn' : 'bad'}"></span><div class="flex-grow-1"><b>${s.n}</b><div class="xs text-secondary">${s.st === 'up' ? s.note : s.st === 'down' ? 'Down. Breaker ' + s.cb + ', retrying' : 'Recovering'}</div></div><div class="d-none d-sm-block">${C.spark(hist[s.id])}</div><span class="badge badge-soft ${s.cb === 'open' ? 'bad' : s.cb === 'half-open' ? 'warn' : 'ok'}">${s.cb}</span><span class="tnum small" style="width:54px;text-align:right">${Math.round(s.lat)} ms</span><button class="btn btn-sm btn-soft" data-f="${s.id}">${s.st === 'up' ? 'Fail' : 'Heal'}</button></div>`).join('');
    $('#elog').textContent = log.join('\n');
  };

  const fail = id => {
    const s = S.find(x => x.id === id);
    if (s.st !== 'up') return;
    s.st = 'down';
    s.f = 0;
    L('✖ ' + s.n + ' stopped responding');
    CA.audit('health.failure', s.n, CA.me());
    CA.err('Service unavailable: ' + s.n, 'health');
    CA.sound('alert');

    if (id === 'dbp') {
      setTimeout(() => {
        L('↻ Failover: standby promoted to primary (writes resumed)');
        const r = S.find(x => x.id === 'dbr');
        r.n = 'PostgreSQL standby (now primary)';
        s.cb = 'open';
        draw();
      }, 900);
    }
    if (id === 'ml') { L('⚠ Degraded mode: scan page offers manual material selection'); }
    if (id === 'api') { L('↻ Load balancer routed traffic to replica 2'); }

    s.retry = 0;
    const attempt = () => {
      if (s.st !== 'down') return;
      s.retry++;
      const w = Math.pow(2, s.retry - 1);
      L('… ' + s.n + ' retry ' + s.retry + ' (next in ' + Math.min(w, 8) + ' s)');
      s.f++;
      if (s.f >= 3 && s.cb === 'closed') {
        s.cb = 'open';
        L('⛔ Circuit breaker OPEN for ' + s.n);
        setTimeout(() => {
          if (s.st === 'down') {
            s.cb = 'half-open';
            L('◐ Breaker half-open: probing ' + s.n);
            draw();
          }
        }, 8000);
      }
      draw();
      if (s.retry < 9) s.t = setTimeout(attempt, Math.min(w, 8) * 1000);
    };
    s.t = setTimeout(attempt, 1000);
    draw();
  };

  const heal = id => {
    const s = S.find(x => x.id === id);
    if (s.st === 'up') return;
    clearTimeout(s.t);
    s.st = 'degraded';
    draw();
    setTimeout(() => {
      s.st = 'up';
      s.cb = 'closed';
      s.f = 0;
      L('✔ ' + s.n + ' recovered; breaker closed');
      CA.audit('health.recovered', s.n, CA.me());
      CA.sound('success');
      draw();
    }, 900);
  };

  $('#view').addEventListener('click', e => {
    const b = e.target.closest('[data-f]');
    if (b) {
      const s = S.find(x => x.id === b.dataset.f);
      s.st === 'up' ? fail(s.id) : heal(s.id);
    }
    if (e.target.closest('#chaos')) {
      const c = S.filter(s => s.st === 'up');
      if (c.length) fail(c[Math.floor(Math.random() * c.length)].id);
    }
    if (e.target.closest('#heal')) S.forEach(s => heal(s.id));
  });

  const tick = setInterval(() => {
    if (!$('#svcs')) { clearInterval(tick); return; }
    S.forEach(s => {
      s.lat = s.st === 'down' ? 0 : Math.max(5, s.lat + (Math.random() - .5) * s.lat * .12);
      hist[s.id].push(s.lat);
      hist[s.id].shift();
    });
    draw();
  }, 1500);
  draw();
};


/* ----- Data analytics ----- */
CA.P.adminAnalytics = () => {
  const F = CA.facts(), A = store.get('audit', []);
  const bym = CA.MONTHS.map((_, i) => F.filter(f => f.month === i).reduce((a, b) => a + b.kg, 0));
  const fc = CA.forecast(bym, 3);
  const byArea = Object.keys(CA.AREAS).map(a => ({ l: a.slice(0, 6), v: F.filter(f => f.area === a).reduce((x, y) => x + y.kes, 0) }));
  const cnt = p => A.filter(a => a.action.startsWith(p)).length;
  const fun = [['Scans', cnt('scan')], ['Listings', cnt('listing.created')], ['Offers', cnt('offer.sent')], ['Pickups', cnt('pickup.requested')]];

  $('#view').innerHTML = `${CA.head('Data analytics', 'Descriptive, diagnostic and predictive views of platform data.')}<div class="row g-3 mb-3">${CA.kpi('Volume', fmt(bym.reduce((a, b) => a + b) / 1000) + ' t')}${CA.kpi('Recovery rate', Math.round(F.reduce((a, b) => a + b.rec, 0) / F.reduce((a, b) => a + b.kg, 0) * 100) + '%', 'recovered / collected')}${CA.kpi('Value', 'KES ' + f1(F.reduce((a, b) => a + b.kes, 0) / 1e6) + 'M')}${CA.kpi('Avg haul distance', Math.round(F.reduce((a, b) => a + b.dist, 0) / F.length) + ' km')}</div><div class="row g-3"><div class="col-lg-8"><div class="card"><div class="card-body"><h3 class="h6">Volume trend and forecast (kg)</h3>${C.line([{ v: [...bym, 0, 0, 0], area: 1 }, { v: [...Array(11).fill(0), bym[11], ...fc], dash: 1 }], [...CA.MONTHS, '+1', '+2', '+3'])}<p class="xs text-secondary mb-0">Predictive: least-squares trend plus half of the monthly seasonal residual.</p></div></div></div><div class="col-lg-4"><div class="card h-100"><div class="card-body"><h3 class="h6">Live usage funnel (from audit log)</h3>${fun.map(x => `<div class="d-flex align-items-center gap-2 mb-2"><span class="small" style="width:80px">${x[0]}</span><div class="progress flex-grow-1"><div class="progress-bar" style="width:${Math.min(100, x[1] * 10)}%"></div></div><b class="tnum small">${x[1]}</b></div>`).join('')}<p class="xs text-secondary mb-0">Use the site as different roles and watch this fill.</p></div></div></div><div class="col-lg-6"><div class="card"><div class="card-body"><h3 class="h6">Value by area (KES)</h3>${C.bars(byArea, { fmtY: v => f1(v / 1e6) + 'M' })}</div></div></div><div class="col-lg-6"><div class="card"><div class="card-body"><h3 class="h6">Share of recovered weight</h3><div class="d-flex flex-wrap align-items-center gap-3">${C.donut(Object.keys(CA.MAT).map(k => ({ v: F.filter(f => f.mat === k).reduce((a, b) => a + b.rec, 0), c: CA.MAT[k].c })))}<div class="small">${Object.entries(CA.MAT).map(([k, m]) => `<div><span class="cat-dot" style="background:${m.c}"></span>${m.n}</div>`).join('')}</div></div></div></div></div></div>`;
};


/* ----- Data warehouse: star schema, ETL run, OLAP pivot ----- */
CA.P.adminWarehouse = () => {
  const F = CA.facts();
  const DIM = { material: r => CA.MAT[r.mat].n, area: r => r.area, month: r => CA.MONTHS[r.month], grade: r => 'Grade ' + r.grade };
  const MEA = { kg: 'Weight (kg)', rec: 'Recovered (kg)', kes: 'Value (KES)', co2: 'CO₂e (kg)' };
  const o = { r: 'material', c: 'grade', m: 'kes', a: 'sum' };

  const pivot = () => {
    const rk = [...new Set(F.map(DIM[o.r]))], ck = [...new Set(F.map(DIM[o.c]))];
    if (o.r === 'month') rk.sort((a, b) => CA.MONTHS.indexOf(a) - CA.MONTHS.indexOf(b));
    if (o.c === 'month') ck.sort((a, b) => CA.MONTHS.indexOf(a) - CA.MONTHS.indexOf(b));

    const cell = {};
    F.forEach(f => {
      const k = DIM[o.r](f) + '|' + DIM[o.c](f);
      (cell[k] = cell[k] || []).push(f[o.m]);
    });

    const val = a => !a ? 0 : o.a === 'sum' ? a.reduce((x, y) => x + y, 0) : o.a === 'avg' ? a.reduce((x, y) => x + y, 0) / a.length : a.length;
    const vals = rk.flatMap(r => ck.map(c => val(cell[r + '|' + c])));
    const mx = Math.max(...vals, 1);
    const rt = r => val(F.filter(f => DIM[o.r](f) === r).map(f => o.a === 'count' ? 1 : f[o.m]).length ? (o.a === 'count' ? F.filter(f => DIM[o.r](f) === r).map(() => 1) : F.filter(f => DIM[o.r](f) === r).map(f => f[o.m])) : []);

    $('#pv').innerHTML = `<div class="table-responsive"><table class="table hm"><thead><tr><th>${o.r}</th>${ck.map(c => `<th>${c}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rk.map(r => `<tr><td class="text-start fw-semibold">${r}</td>${ck.map(c => { const v = val(cell[r + '|' + c]); return `<td style="background:color-mix(in srgb,var(--a1) ${Math.round(v / mx * 55)}%,transparent)">${fmt(v)}</td>`; }).join('')}<td class="fw-bold">${fmt(rt(r))}</td></tr>`).join('')}</tbody></table></div>`;
  };

  $('#view').innerHTML = `${CA.head('Data warehouse', 'Operational data is extracted, cleaned and loaded into a star schema for OLAP, mining and model training.', `<button class="btn btn-accent" id="etl">${ic('zap')} Run ETL</button>`)}
  <div class="row g-3 mb-3"><div class="col-lg-7"><div class="card h-100"><div class="card-body"><h3 class="h6 mb-3">Pipeline</h3><div class="row g-2 text-center small">${[['Sources', 'App DB, uploads, IoT feed', 'box'], ['Staging', 'Raw copies, no changes', 'cloud'], ['Cleaning', 'Validate, dedupe, standardise', 'settings'], ['Warehouse', 'Star schema', 'db'], ['Marts', 'OLAP, ML features', 'chart']].map((s, i) => `<div class="col"><div class="node h-100" id="st${i}"><div class="text-accent" style="color:var(--a1)">${ic(s[2])}</div><b>${s[0]}</b><div class="xs text-secondary">${s[1]}</div></div></div>`).join('')}</div><div class="progress mt-3"><div class="progress-bar" id="etlbar" style="width:0%"></div></div><div class="code mt-3" id="etlog" style="height:130px">Press Run ETL to process the demo extract.</div></div></div></div>
  <div class="col-lg-5"><div class="card h-100"><div class="card-body"><h3 class="h6">Star schema</h3><div class="code">fact_transaction(id, date_key, material_key,
  area_key, grade, kg, recovered_kg,
  value_kes, co2e_kg, distance_km)
dim_material(material_key, name, rate, price)
dim_area(area_key, name, x, y)
dim_date(date_key, month, quarter, year)
dim_user(user_key, role, area_key)</div><div class="small text-secondary mt-2">Phase 2: PostgreSQL schema <span class="pill">warehouse</span> loaded nightly by a Django management command.</div></div></div></div></div>
  <div class="card"><div class="card-body"><h3 class="h6 mb-3">OLAP pivot (slice, dice, roll-up)</h3><div class="row g-2 mb-3">${[['Rows', 'r', Object.keys(DIM)], ['Columns', 'c', Object.keys(DIM)], ['Measure', 'm', Object.keys(MEA)], ['Aggregate', 'a', ['sum', 'avg', 'count']]].map(x => `<div class="col-6 col-md-3"><label class="form-label xs text-secondary" for="o${x[1]}">${x[0]}</label><select class="form-select form-select-sm" id="o${x[1]}">${x[2].map(v => `<option value="${v}" ${o[x[1]] === v ? 'selected' : ''}>${MEA[v] || v}</option>`).join('')}</select></div>`).join('')}</div><div id="pv"></div></div></div>`;

  ['r', 'c', 'm', 'a'].forEach(k => $('#o' + k).onchange = e => { o[k] = e.target.value; pivot(); });
  pivot();

  $('#etl').onclick = () => {
    const b = $('#etl');
    b.disabled = true;
    const lg = $('#etlog');
    const dirty = Math.round(F.length * .031), total = F.length + dirty;
    const steps = [
      [0, 'Extract: read ' + fmt(total) + ' rows from source tables'],
      [1, 'Stage: copied ' + fmt(total) + ' rows to staging'],
      [2, 'Clean: rejected ' + dirty + ' rows (kg ≤ 0 or missing area), removed 0 duplicates, standardised units'],
      [3, 'Load: inserted ' + fmt(F.length) + ' fact rows, 9 material and 8 area dimension rows'],
      [4, 'Marts: refreshed OLAP cube and ML feature table']
    ];
    lg.textContent = '';
    let i = 0;
    $$('[id^=st]').forEach(n => n.style.borderColor = '');
    const run = () => {
      if (i >= steps.length) {
        $('#etlbar').style.width = '100%';
        lg.textContent += 'Done. Data quality: completeness ' + (100 * F.length / total).toFixed(1) + '%, validity 100% after cleaning.\n';
        b.disabled = false;
        const H = store.get('etl', []);
        H.unshift({ t: Date.now(), rows: F.length, rej: dirty });
        store.set('etl', H.slice(0, 10));
        CA.audit('warehouse.etl', F.length + ' rows loaded, ' + dirty + ' rejected');
        CA.sound('success');
        return;
      }
      $('#st' + steps[i][0]).style.borderColor = 'var(--a1)';
      lg.textContent += steps[i][1] + '\n';
      $('#etlbar').style.width = (i + 1) / steps.length * 100 + '%';
      i++;
      setTimeout(run, 650);
    };
    run();
  };
};


/* ----- Data mining: k-means, association rules, anomaly detection ----- */
CA.P.adminMining = () => {
  const F = CA.facts();
  const pts = F.map(f => ({ x: Math.log10(f.kg), y: f.kes / f.rec, z: f.dist, f }));

  const norm = k => {
    const v = pts.map(p => p[k]), mn = Math.min(...v), mx = Math.max(...v);
    return p => (p[k] - mn) / (mx - mn || 1);
  };
  const nx = norm('x'), ny = norm('y'), nz = norm('z');
  const V = pts.map(p => [nx(p), ny(p), nz(p)]);

  const km = k => {
    _seed = 42;
    let C = [...Array(k)].map(() => V[Math.floor(rnd() * V.length)].slice());
    let asg = new Array(V.length).fill(0);

    for (let it = 0; it < 25; it++) {
      V.forEach((v, i) => {
        let b = 0, bd = 1e9;
        C.forEach((c, j) => {
          const d = (v[0] - c[0]) ** 2 + (v[1] - c[1]) ** 2 + (v[2] - c[2]) ** 2;
          if (d < bd) { bd = d; b = j; }
        });
        asg[i] = b;
      });
      C = C.map((c, j) => {
        const m = V.filter((_, i) => asg[i] === j);
        return m.length ? [0, 1, 2].map(d => m.reduce((a, v) => a + v[d], 0) / m.length) : c;
      });
    }

    let inertia = 0;
    V.forEach((v, i) => {
      const c = C[asg[i]];
      inertia += (v[0] - c[0]) ** 2 + (v[1] - c[1]) ** 2 + (v[2] - c[2]) ** 2;
    });
    return { asg, C, inertia };
  };

  const COL = ['#22d39a', '#2f9bff', '#f59e0b', '#ec4899', '#a78bfa', '#fb7185'];
  const tab = { t: 'cluster', k: 4, z: 3, s: .02 };

  const cluster = () => {
    const r = km(tab.k);
    const elbow = [1, 2, 3, 4, 5, 6, 7, 8].map(k => ({ l: 'k' + k, v: km(k).inertia }));
    const w = 560, h = 260;
    const sc = pts.map((p, i) => `<circle cx="${30 + nx(p) * (w - 50)}" cy="${h - 24 - ny(p) * (h - 40)}" r="2.6" fill="${COL[r.asg[i] % 6]}" opacity=".7"/>`).join('');
    const sizes = r.C.map((c, j) => ({
      j,
      n: r.asg.filter(a => a === j).length,
      kg: Math.round(Math.pow(10, pts.filter((_, i) => r.asg[i] === j).reduce((a, p) => a + p.x, 0) / Math.max(1, r.asg.filter(a => a === j).length))),
      pr: Math.round(pts.filter((_, i) => r.asg[i] === j).reduce((a, p) => a + p.y, 0) / Math.max(1, r.asg.filter(a => a === j).length)),
      d: Math.round(pts.filter((_, i) => r.asg[i] === j).reduce((a, p) => a + p.z, 0) / Math.max(1, r.asg.filter(a => a === j).length))
    }));

    return `<div class="row g-3"><div class="col-lg-7"><label class="form-label small" for="kk">Clusters k = <b>${tab.k}</b></label><input id="kk" class="form-range" type="range" min="2" max="6" value="${tab.k}"><svg class="map" viewBox="0 0 ${w} ${h}"><line class="axis" x1="30" x2="${w - 10}" y1="${h - 24}" y2="${h - 24}"/><line class="axis" x1="30" x2="30" y1="10" y2="${h - 24}"/>${sc}<text x="${w / 2}" y="${h - 6}" text-anchor="middle">log₁₀ weight →</text><text x="12" y="20">price/kg ↑</text></svg></div><div class="col-lg-5"><h3 class="h6">Segments</h3>${rowsOf(sizes, ['', 'Rows', 'Typical kg', 'KES/kg', 'km'], s => `<tr><td><span class="cat-dot" style="background:${COL[s.j % 6]}"></span></td><td>${s.n}</td><td class="tnum">${fmt(s.kg)}</td><td class="tnum">${s.pr}</td><td class="tnum">${s.d}</td></tr>`)}<h3 class="h6 mt-3">Elbow (inertia)</h3>${C.bars(elbow, { h: 130, fmtY: v => Math.round(v) })}</div></div><p class="xs text-secondary mt-2 mb-0">Features: log weight, price per kg, haul distance (min-max scaled). Use segments to set pricing tiers and route clusters.</p>`;
  };

  const rules = () => {
    const B = {};
    F.forEach(f => {
      const k = f.area + f.month;
      B[k] = B[k] || {};
      B[k][f.mat] = (B[k][f.mat] || 0) + f.kg;
    });
    const baskets = Object.values(B).map(b => Object.keys(b).filter(m => b[m] > 350));
    const n = baskets.length, items = Object.keys(CA.MAT), sup = a => baskets.filter(b => a.every(x => b.includes(x))).length / n;
    const R = [];
    items.forEach(a => items.forEach(b => {
      if (a === b) return;
      const s = sup([a, b]);
      if (s >= tab.s) {
        const c = s / (sup([a]) || 1);
        R.push({ a, b, s, c, l: c / (sup([b]) || 1) });
      }
    }));
    R.sort((x, y) => y.l - x.l);

    return `<label class="form-label small" for="ms">Minimum support: <b>${Math.round(tab.s * 100)}%</b> of ${n} area-month baskets</label><input id="ms" class="form-range" type="range" min="0.02" max="0.4" step="0.01" value="${tab.s}">${rowsOf(R.slice(0, 12), ['If material is heavy', 'then also', 'Support', 'Confidence', 'Lift'], r => `<tr><td>${CA.MAT[r.a].n}</td><td>${CA.MAT[r.b].n}</td><td class="tnum">${(r.s * 100).toFixed(1)}%</td><td class="tnum">${(r.c * 100).toFixed(0)}%</td><td class="tnum"><span class="badge badge-soft ${r.l > 1.1 ? 'ok' : ''}">${r.l.toFixed(2)}</span></td></tr>`)}<p class="xs text-secondary mt-2 mb-0">Basket = materials with over 350 kg in one area in one month. Lift above 1 means the pair occurs together more than chance, useful for bundling pickups and bundle listings.</p>`;
  };

  const anom = () => {
    const st = {};
    Object.keys(CA.MAT).forEach(m => {
      const v = F.filter(f => f.mat === m).map(f => f.kg), mu = v.reduce((a, b) => a + b) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length);
      st[m] = { mu, sd };
    });
    const R = F.map(f => ({ f, z: (f.kg - st[f.mat].mu) / st[f.mat].sd })).filter(r => r.z > tab.z).sort((a, b) => b.z - a.z);

    return `<label class="form-label small" for="zz">z-score threshold: <b>${tab.z}</b></label><input id="zz" class="form-range" type="range" min="1.5" max="6" step=".5" value="${tab.z}"><div class="small mb-2">${R.length} of ${F.length} transactions flagged</div>${rowsOf(R.slice(0, 10), ['ID', 'Material', 'Area', 'kg', 'Mean kg', 'z', ''], r => `<tr><td>#${r.f.id}</td><td>${CA.MAT[r.f.mat].n}</td><td>${r.f.area}</td><td class="tnum">${fmt(r.f.kg)}</td><td class="tnum">${fmt(st[r.f.mat].mu)}</td><td><span class="badge badge-soft bad">${r.z.toFixed(1)}</span></td><td><button class="btn btn-sm btn-soft" data-flag="${r.f.id}">Review</button></td></tr>`)}<p class="xs text-secondary mt-2 mb-0">Unusually heavy lots are checked for entry errors, double counting and fraud before they affect prices or payouts.</p>`;
  };

  const draw = () => {
    $$('#mt button').forEach(b => b.classList.toggle('active', b.dataset.t === tab.t));
    $('#mb').innerHTML = tab.t === 'cluster' ? cluster() : tab.t === 'rules' ? rules() : anom();

    const kk = $('#kk');
    if (kk) kk.onchange = e => { tab.k = +e.target.value; draw(); };
    const ms = $('#ms');
    if (ms) ms.onchange = e => { tab.s = +e.target.value; draw(); };
    const zz = $('#zz');
    if (zz) zz.onchange = e => { tab.z = +e.target.value; draw(); };
  };

  $('#view').innerHTML = `${CA.head('Data mining', 'Pattern discovery on the warehouse fact table.')}<ul class="nav nav-pills mb-3" id="mt"><li class="nav-item"><button class="nav-link" data-t="cluster">Clustering (k-means)</button></li><li class="nav-item"><button class="nav-link" data-t="rules">Association rules</button></li><li class="nav-item"><button class="nav-link" data-t="anom">Anomaly detection</button></li></ul><div class="card"><div class="card-body" id="mb"></div></div>`;

  $('#mt').onclick = e => {
    const b = e.target.closest('[data-t]');
    if (b) { tab.t = b.dataset.t; draw(); }
  };

  $('#view').addEventListener('click', e => {
    const b = e.target.closest('[data-flag]');
    if (b) {
      CA.audit('mining.anomaly_reviewed', 'transaction #' + b.dataset.flag);
      CA.notifyRole('admin', { title: 'Anomaly under review', body: 'Transaction #' + b.dataset.flag, kind: 'warn', link: 'admin-mining.html' });
      CA.toast('Marked for review', 'Transaction #' + b.dataset.flag, 'warn');
    }
  });

  draw();
};


/* ----- Model training (simulated run that mirrors the Phase 2 workflow) ----- */
CA.P.adminTraining = () => {
  const cfg = { model: 'EfficientNet-B0', epochs: 20, lr: .001, batch: 32, aug: true };
  let run = null, timer = null;

  const classes = Object.keys(CA.MAT);

  const conf = acc => {
    _seed = 9;
    const n = classes.length;
    return classes.map((a, i) => {
      const row = classes.map((b, j) => i === j ? acc : (1 - acc) / (n - 1) * (.4 + rnd() * 1.2));
      const s = row.reduce((x, y) => x + y);
      return row.map(v => v / s);
    });
  };

  const draw = () => {
    const ep = run ? run.ep : [];
    const tl = ep.map(e => e.tl), vl = ep.map(e => e.vl), va = ep.map(e => e.va * 100);

    $('#tr').innerHTML = `<div class="row g-3"><div class="col-lg-5"><div class="card"><div class="card-body"><h3 class="h6 mb-3">Configuration</h3><div class="mb-2"><label class="form-label small" for="cm">Model</label><select class="form-select" id="cm">${['EfficientNet-B0', 'EfficientNet-B3', 'YOLOv8n (detection)', 'XGBoost recovery regressor', 'LSTM waste forecaster'].map(m => `<option ${m === cfg.model ? 'selected' : ''}>${m}</option>`).join('')}</select></div><div class="row g-2 mb-2"><div class="col-6"><label class="form-label small" for="ce">Epochs</label><input class="form-control" id="ce" type="number" min="3" max="60" value="${cfg.epochs}"></div><div class="col-6"><label class="form-label small" for="cb">Batch size</label><select class="form-select" id="cb">${[16, 32, 64].map(v => `<option ${v === cfg.batch ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div><div class="mb-2"><label class="form-label small" for="cl">Learning rate</label><select class="form-select" id="cl">${[.0001, .0005, .001, .005, .01].map(v => `<option ${v === cfg.lr ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="form-check form-switch mb-3"><input class="form-check-input" type="checkbox" id="ca" ${cfg.aug ? 'checked' : ''}><label class="form-check-label" for="ca">Data augmentation (flip, rotate, brightness)</label></div><div class="small text-secondary mb-3">Data split 70 / 15 / 15 (train / validation / test). Transfer learning from ImageNet weights, early stopping on validation loss.</div><button class="btn btn-accent w-100" id="go" ${run && run.live ? 'disabled' : ''}>${ic('brain')} ${run && run.live ? 'Training…' : 'Start training'}</button></div></div></div>
  <div class="col-lg-7"><div class="card"><div class="card-body"><div class="d-flex"><h3 class="h6">Loss and validation accuracy</h3><span class="ms-auto small tnum">${run ? 'Epoch ' + ep.length + ' / ' + cfg.epochs : 'Not started'}</span></div>${ep.length > 1 ? C.line([{ v: tl, c: 'var(--a1)' }, { v: vl, c: 'var(--warn)' }], ep.map((_, i) => i + 1), { h: 150, fmtY: v => v.toFixed(2) }) + C.line([{ v: va, c: 'var(--a2)', area: 1 }], ep.map((_, i) => i + 1), { h: 140, fmtY: v => Math.round(v) + '%' }) : '<p class="text-secondary small my-4">Charts appear while the run progresses.</p>'}<div class="legend small"><span class="cat-dot" style="background:var(--a1)"></span>train loss <span class="cat-dot ms-2" style="background:var(--warn)"></span>validation loss <span class="cat-dot ms-2" style="background:var(--a2)"></span>validation accuracy</div></div></div></div></div>${run && !run.live && run.final ? final() : ''}`;
    bind();
  };

  const final = () => {
    const f = run.final, cm = conf(f.acc);
    return `<div class="card mt-3"><div class="card-body"><div class="d-flex flex-wrap gap-2 align-items-center mb-3"><h3 class="h6 m-0">Result (simulated)</h3><span class="badge badge-soft ok">Test accuracy ${(f.acc * 100).toFixed(1)}%</span><span class="badge badge-soft">Macro F1 ${f.f1.toFixed(3)}</span><button class="btn btn-sm btn-accent ms-auto" id="reg">Register model</button></div><div class="table-responsive"><table class="table hm"><thead><tr><th>true \\ pred</th>${classes.map(c => `<th>${CA.MAT[c].n.split(' ')[0]}</th>`).join('')}</tr></thead><tbody>${cm.map((r, i) => `<tr><td class="text-start">${CA.MAT[classes[i]].n.split(' ')[0]}</td>${r.map((v, j) => `<td style="background:color-mix(in srgb,var(--a1) ${Math.round(v * 80)}%,transparent)">${(v * 100).toFixed(0)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="xs text-secondary mb-0">Confusion matrix in percent. Rare classes such as e-waste and textiles are usually weaker in real data; the real run reports this per class.</p></div></div>`;
  };

  const bind = () => {
    $('#cm').onchange = e => cfg.model = e.target.value;
    $('#ce').onchange = e => cfg.epochs = Math.max(3, Math.min(60, +e.target.value || 20));
    $('#cb').onchange = e => cfg.batch = +e.target.value;
    $('#cl').onchange = e => cfg.lr = +e.target.value;
    $('#ca').onchange = e => cfg.aug = e.target.checked;

    $('#go').onclick = () => {
      run = { ep: [], live: true };
      CA.audit('training.started', cfg.model + ' lr=' + cfg.lr + ' epochs=' + cfg.epochs);
      CA.sound('click');
      const lrQ = 1 - Math.abs(Math.log10(cfg.lr) + 3) * .12, augB = cfg.aug ? .035 : 0, cap = Math.min(.97, .86 + lrQ * .05 + augB);
      let e = 0;
      _seed = Date.now() % 9999;
      timer = setInterval(() => {
        e++;
        const p = e / cfg.epochs, k = 3.2 / cfg.epochs * 5;
        const tl = .15 + 1.6 * Math.exp(-k * e / 5 * 1.2) + rnd() * .03;
        const gap = cfg.aug ? .04 : .11;
        const vl = tl + gap * Math.min(1, p * 2) + rnd() * .04;
        const va = Math.min(cap, .25 + (cap - .25) * (1 - Math.exp(-4 * p)) + (rnd() - .5) * .015);
        run.ep.push({ tl, vl, va });
        if (e >= cfg.epochs || !$('#tr')) {
          clearInterval(timer);
          run.live = false;
          const acc = Math.min(cap, va - .004);
          run.final = { acc, f1: acc - .02 - (cfg.aug ? 0 : .02) };
          CA.audit('training.finished', cfg.model + ' acc=' + (acc * 100).toFixed(1) + '% (simulated)');
          CA.sound('success');
        }
        if ($('#tr')) draw();
      }, 350);
      draw();
    };

    const r = $('#reg');
    if (r) r.onclick = () => {
      const M = store.get('models', seedModels());
      M.unshift({
        id: 'M' + (M.length + 1),
        name: cfg.model,
        ver: '0.' + (M.length + 1) + '.0',
        task: /YOLO/.test(cfg.model) ? 'detection' : /XGB/.test(cfg.model) ? 'recovery' : /LSTM/.test(cfg.model) ? 'forecast' : 'classification',
        acc: run.final.acc,
        f1: run.final.f1,
        status: 'staging',
        t: Date.now(),
        sim: 1
      });
      store.set('models', M);
      CA.audit('model.registered', cfg.model);
      CA.toast('Model registered', 'Review it in the registry.', 'ok');
      r.disabled = true;
    };
  };

  $('#view').innerHTML = `${CA.head('Model training', 'Configure, run and register models. Phase 2 sends this job to a PyTorch worker with GPU access.', `<a class="btn btn-soft" href="admin-models.html">Model registry</a>`)}<div class="alert alert-warning small">${ic('alert')} Simulated run. Curves and metrics are generated to demonstrate the workflow. They are not real accuracy figures and must not be quoted in the report.</div><div id="tr"></div>`;
  draw();
};

function seedModels() {
  return [
    { id: 'M3', name: 'EfficientNet-B0 waste classifier',      ver: '0.1.0', task: 'classification', acc: null, f1: null, status: 'planned',    t: Date.now() - 864e5 * 5, sim: 1 },
    { id: 'M2', name: 'XGBoost recovery regressor',            ver: '0.1.0', task: 'recovery',       acc: null, f1: null, status: 'planned',    t: Date.now() - 864e5 * 4, sim: 1 },
    { id: 'M1', name: 'Heuristic scan classifier (this prototype)', ver: '0.0.1', task: 'classification', acc: null, f1: null, status: 'production', t: Date.now() - 864e5 * 9, sim: 0 }
  ];
}

CA.P.adminModels = () => {
  const draw = () => {
    const M = store.get('models', null) || (store.set('models', seedModels()), seedModels());

    $('#view').innerHTML = `${CA.head('Model registry', 'Versions, metrics and deployment status. Promotion and rollback are audited.', `<a class="btn btn-accent" href="admin-training.html">${ic('brain')} Train new model</a>`)}<div class="card"><div class="card-body">${rowsOf(M, ['ID', 'Model', 'Version', 'Task', 'Accuracy', 'Status', 'Created', ''], m => `<tr><td>${m.id}</td><td>${esc(m.name)}${m.sim ? ' <span class="badge badge-soft warn">simulated metrics</span>' : ''}</td><td>${m.ver}</td><td>${m.task}</td><td class="tnum">${m.acc ? (m.acc * 100).toFixed(1) + '%' : 'n/a'}</td><td><span class="badge badge-soft ${m.status === 'production' ? 'ok' : m.status === 'staging' ? 'warn' : ''}">${m.status}</span></td><td>${ago(m.t)}</td><td class="text-end">${m.status === 'staging' ? `<button class="btn btn-sm btn-accent" data-pm="${m.id}" data-v="production">Promote</button>` : m.status === 'production' && m.id !== 'M1' ? `<button class="btn btn-sm btn-soft" data-pm="${m.id}" data-v="staging">Roll back</button>` : ''}</td></tr>`)}</div></div>`;
  };
  draw();

  $('#view').addEventListener('click', e => {
    const b = e.target.closest('[data-pm]');
    if (!b) return;
    const M = store.get('models', []), m = M.find(x => x.id === b.dataset.pm);
    m.status = b.dataset.v;
    store.set('M') ; // (see note below)
    store.set('models', M);
    CA.audit('model.' + (m.status === 'production' ? 'promoted' : 'rolled_back'), m.id + ' ' + m.name);
    CA.toast('Model ' + (m.status === 'production' ? 'promoted' : 'rolled back'), m.name, 'ok');
    draw();
  });
};