/* =====================================================================
   CircularAI public + shared page logic (assets/js/pages.js)
   Entry point on every page:  CA.run('pageName', access)
     access = 'public' | 'auth' | ['role', ...]
   Each CA.P.<pageName>(user) renders into #view. Errors are caught by an
   error boundary, logged to the admin error tracker and shown with Retry.
   ===================================================================== */

CA.P = {};

CA.run = async (name, access = 'public') => {
  const u = await CA.guard(access);
  await CA.mount();

  const go = async () => {
    try {
      await CA.P[name](u);
    } catch (e) {
      CA.err(e.message || String(e), name, e.stack || '');
      const v = $('#view');
      if (v) {
        v.innerHTML = `<div class="card"><div class="card-body text-center py-5"><div class="fico mx-auto">${ic('alert')}</div><h4>Something went wrong on this page</h4><p class="text-secondary small">The error was recorded for the admin team. You can try again.</p><button class="btn btn-accent" id="retry">Retry</button></div></div>`;
        $('#retry') && ($('#retry').onclick = go);
      }
    }
  };

  await go();
};


/* ---------- Listing card + matching score (marketplace) ---------- */
/* S = 0.40 material + 0.25 distance + 0.20 quantity fit + 0.15 reliability */
CA.score = (l, u) => {
  const m = (u && u.pref) || ['pet', 'alu', 'paper', 'metal'];
  const base = CA.AREAS[(u && u.area) || 'Sagana'];
  const a = CA.AREAS[l.area];
  const d = Math.hypot(a[0] - base[0], a[1] - base[1]);

  const mat = m.includes(l.mat) ? 1 : .35;
  const dist = Math.max(0, 1 - d / 70);
  const qty = Math.min(1, l.kg / 400);
  const rel = { A: 1, B: .8, C: .55 }[l.grade];

  return Math.round(100 * (.4 * mat + .25 * dist + .2 * qty + .15 * rel));
};

CA.listCard = (l, u) => {
  const m = CA.MAT[l.mat];
  const s = u ? CA.score(l, u) : null;

  return `<div class="col-sm-6 col-lg-4 col-xl-3"><div class="card card-hov h-100"><div class="card-body d-flex flex-column gap-2"><div class="d-flex align-items-center gap-2"><span class="fico m-0" style="color:${m.c}">${ic(m.ico)}</span><div class="lh-sm"><b>${m.n}</b><div class="xs text-secondary">${esc(l.id)} · ${ago(l.t)}</div></div>${s != null ? `<span class="badge badge-soft ms-auto" title="Match score S = 0.4 material + 0.25 distance + 0.2 quantity + 0.15 reliability">${s}% match</span>` : ''}</div><div class="d-flex flex-wrap gap-2 align-items-center small"><span class="tnum"><b>${fmt(l.kg)}</b> kg</span><span class="text-secondary">·</span><span class="tnum">KES <b>${l.price}</b>/kg</span><span class="badge badge-soft ms-auto">Grade ${l.grade}</span></div><div class="xs text-secondary">${ic('map')} ${esc(l.area)} · ${esc(l.seller)}</div><div class="d-flex gap-2 mt-auto pt-1"><button class="btn btn-accent btn-sm flex-grow-1" data-act="offer" data-id="${esc(l.id)}">Make offer</button><button class="btn btn-soft btn-sm" data-act="contact" data-id="${esc(l.id)}" aria-label="Contact seller">${ic('chat')}</button></div></div></div></div>`;
};


/* ---------- Marketplace (public) ---------- */
CA.P.marketplace = u => {
  const f = { m: 'all', q: '', s: 'new' };

  const draw = () => {
    let L = CA.listings().filter(l =>
      l.status === 'open' &&
      (f.m === 'all' || l.mat === f.m) &&
      (!f.q || (l.seller + l.area + CA.MAT[l.mat].n).toLowerCase().includes(f.q.toLowerCase()))
    );

    L.sort((a, b) =>
      f.s === 'price' ? b.price - a.price :
      f.s === 'kg'    ? b.kg - a.kg :
      f.s === 'match' && u ? CA.score(b, u) - CA.score(a, u) :
      b.t - a.t
    );

    $('#mgrid').innerHTML = L.length
      ? L.map(l => CA.listCard(l, u)).join('')
      : '<p class="text-secondary">No listings match. Try another material.</p>';
    $('#mcount').textContent = L.length + ' listings';
  };

  $('#view').innerHTML = `<div class="eyebrow">Marketplace</div><h1 class="display-6 mb-1">Recyclable material for sale</h1><p class="text-secondary mb-4">Open to guests. ${u ? 'Match scores are calculated for your profile.' : 'Sign in to make offers and message sellers.'}</p>
  <div class="row g-2 mb-3"><div class="col-md"><input class="form-control" id="mq" placeholder="Search seller, area or material" aria-label="Search"></div><div class="col-md-auto"><select class="form-select" id="ms" aria-label="Sort"><option value="new">Newest</option><option value="price">Price high to low</option><option value="kg">Quantity high to low</option>${u ? '<option value="match">Best match</option>' : ''}</select></div></div>
  <div class="d-flex flex-wrap gap-2 mb-3" id="mchips"><button class="badge badge-soft border-0" data-m="all">All</button>${Object.entries(CA.MAT).map(([k, m]) => `<button class="badge badge-soft border-0" data-m="${k}">${m.n}</button>`).join('')}</div><div class="xs text-secondary mb-2" id="mcount"></div><div class="row g-3" id="mgrid"></div>`;

  let tm;
  $('#mq').addEventListener('input', e => {
    clearTimeout(tm);
    tm = setTimeout(() => {
      f.q = e.target.value.slice(0, 60);
      draw();
    }, 150);
  });

  $('#ms').onchange = e => {
    f.s = e.target.value;
    draw();
  };

  const chips = () => $$('#mchips button').forEach(b => b.style.opacity = b.dataset.m === f.m ? 1 : .55);

  $('#mchips').onclick = e => {
    const b = e.target.closest('[data-m]');
    if (b) {
      f.m = b.dataset.m;
      chips();
      draw();
    }
  };

  chips();
  draw();
};

/* Delegated actions for listing cards (offer / contact) */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const u = CA.me();

  if (a.dataset.act === 'offer') {
    if (!u) return CA.needLogin('Log in to make an offer on this listing.');
    const l = CA.listings().find(x => x.id === a.dataset.id);
    if (!l) return;
    const O = store.get('offers', []);
    O.unshift({
      id: 'O' + (501 + O.length),
      lid: l.id,
      mat: l.mat,
      kg: l.kg,
      price: l.price,
      by: u.email,
      t: Date.now(),
      status: 'pending'
    });
    store.set('offers', O);
    CA.audit('offer.sent', l.id + ' ' + CA.MAT[l.mat].n);
    CA.toast('Offer sent', 'The seller has been notified of your offer on ' + l.id + '.', 'ok');
    CA.notify('amina@circularai.app', {
      title: 'New offer on ' + l.id,
      body: u.name + ' offered KES ' + l.price + '/kg',
      link: 'chat.html',
      kind: 'ok'
    });
  }

  if (a.dataset.act === 'contact') {
    if (!u) return CA.needLogin('Log in to message this seller.');
    const t = CA.contactsFor(u)[0];
    if (t) location.href = 'chat.html?with=' + encodeURIComponent(t.email);
  }
});


/* ---------- AI scan (public; saving needs login) ---------- */
CA.PROTO = {
  pet:     { h: 200, s: .19, v: .59, x: .36 },
  hdpe:    { h: 215, s: .45, v: .75, x: .18 },
  glass:   { h: 140, s: .4,  v: .5,  x: .35 },
  alu:     { h: 210, s: .07, v: .57, x: .52 },
  paper:   { h: 32,  s: .4,  v: .62, x: .2  },
  organic: { h: 90,  s: .55, v: .38, x: .5  },
  ewaste:  { h: 240, s: .12, v: .22, x: .55 },
  textile: { h: 320, s: .6,  v: .55, x: .3  },
  metal:   { h: 25,  s: .3,  v: .4,  x: .28 }
};

function rgb2hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, mx ? d / mx : 0, mx];
}

CA.classify = cv => {
  const s = 48, o = document.createElement('canvas');
  o.width = o.height = s;
  const x = o.getContext('2d');
  x.drawImage(cv, 0, 0, s, s);
  const d = x.getImageData(0, 0, s, s).data;
  let H = 0, Sx = 0, V = 0, hx = 0, hy = 0, n = s * s, vals = [];

  for (let i = 0; i < d.length; i += 4) {
    const [h, sa, v] = rgb2hsv(d[i], d[i + 1], d[i + 2]);
    hx += Math.cos(h * Math.PI / 180) * sa;
    hy += Math.sin(h * Math.PI / 180) * sa;
    Sx += sa;
    V += v;
    vals.push(v);
  }

  const avgS = Sx / n, avgV = V / n;
  let hue = Math.atan2(hy, hx) * 180 / Math.PI;
  if (hue < 0) hue += 360;
  let vr = 0;
  vals.forEach(v => vr += (v - avgV) ** 2);
  const tex = Math.min(1, Math.sqrt(vr / n) * 2.2);

  const sc = {};
  let tot = 0;
  for (const k in CA.PROTO) {
    const p = CA.PROTO[k];
    let dh = Math.abs(hue - p.h);
    dh = Math.min(dh, 360 - dh) / 180;
    const dist = (avgS < .12 ? 0 : dh * Math.min(1, avgS * 2.5)) ** 2 * 5
      + ((avgS - p.s) * 1.6) ** 2
      + ((avgV - p.v) * 1.8) ** 2
      + ((tex - p.x) * 1.4) ** 2;
    sc[k] = Math.exp(-dist * 5);
    tot += sc[k];
  }

  const out = Object.entries(sc).map(([k, v]) => ({ k, p: v / tot })).sort((a, b) => b.p - a.p);

  const cells = [], g = 8, cw = s / g;
  for (let gy = 0; gy < g; gy++)
    for (let gx = 0; gx < g; gx++) {
      let m = 0, q = 0, c = 0;
      for (let y = gy * cw; y < (gy + 1) * cw; y++)
        for (let xx = gx * cw; xx < (gx + 1) * cw; xx++) {
          const v = vals[y * s + xx];
          m += v;
          q += v * v;
          c++;
        }
      cells.push(Math.sqrt(Math.max(0, q / c - (m / c) ** 2)));
    }

  return { top: out.slice(0, 3), cells, hue, avgS, avgV, tex };
};

CA.sampleCanvas = k => {
  const cv = document.createElement('canvas');
  cv.width = 320;
  cv.height = 240;
  const x = cv.getContext('2d'), p = CA.PROTO[k];
  x.fillStyle = `hsl(${p.h},${p.s * 100}%,${p.v * 45}%)`;
  x.fillRect(0, 0, 320, 240);
  _seed = k.length * 13 + p.h;
  for (let i = 0; i < 420; i++) {
    const bright = p.v * 100 * (.5 + rnd() * (.5 + p.x * 1.6));
    x.fillStyle = `hsl(${p.h + rnd() * 14 - 7},${p.s * 100}%,${Math.min(95, bright)}%)`;
    const w = 3 + rnd() * 16;
    x.fillRect(rnd() * 320, rnd() * 240, w, w * (.4 + rnd()));
  }
  return cv;
};

CA.P.scan = u => {
  const q = { kg: 50, qual: .85 };
  let last = null;

  $('#view').innerHTML = `<div class="eyebrow">AI Waste Recognition</div><h1 class="display-6 mb-1">Scan and estimate recovery</h1><p class="text-secondary mb-2">Upload a photo or pick a sample. ${u ? '' : 'Guests can scan; sign in to save results or list material.'}</p><span class="badge badge-soft warn mb-4">${ic('alert')} Demo classifier. The production EfficientNet model replaces it in Phase 2.</span>
  <div class="row g-4"><div class="col-lg-6"><label class="drop mb-3" id="drop" for="file"><input id="file" type="file" accept="image/*" hidden>${ic('scan')}<div class="mt-2"><b>Drop a photo here or click to upload</b></div><div class="xs text-secondary">Images stay in your browser</div></label><div class="xs text-secondary mb-1">OR TRY A SAMPLE</div><div class="d-flex flex-wrap gap-2 mb-3">${Object.entries(CA.MAT).map(([k, m]) => `<button class="badge badge-soft border-0" data-k="${k}">${m.n}</button>`).join('')}</div><div class="scanbox" id="sbox" hidden><canvas id="cv" width="320" height="240"></canvas><canvas id="ov" width="320" height="240" style="position:absolute;inset:0"></canvas><div class="scanline" id="sline" hidden></div></div></div><div class="col-lg-6"><div class="card"><div class="card-body" id="sres"><p class="text-secondary mb-0">Results appear here. The heat map highlights regions that drive the prediction.</p></div></div></div></div>`;

  const show = r => {
    const top = r.top[0], m = CA.MAT[top.k];

    $('#sres').innerHTML = `<div class="d-flex align-items-center gap-2 mb-3"><span class="fico m-0" style="color:${m.c}">${ic(m.ico)}</span><div><div class="xs text-secondary">Predicted material</div><h3 class="h5 m-0">${m.n}</h3></div><span class="badge badge-soft ok ms-auto">${Math.round(top.p * 100)}% confidence</span></div>${r.top.map(x => `<div class="d-flex align-items-center gap-2 mb-1"><span class="small" style="width:130px">${CA.MAT[x.k].n}</span><div class="progress flex-grow-1"><div class="progress-bar" style="width:${x.p * 100}%"></div></div><span class="small tnum">${Math.round(x.p * 100)}%</span></div>`).join('')}
    <label class="form-label small text-secondary mt-3" for="qk">Quantity: <b id="qkv">${q.kg}</b> kg</label><input id="qk" class="form-range" type="range" min="5" max="1000" step="5" value="${q.kg}"><label class="form-label small text-secondary" for="qq">Condition</label><select id="qq" class="form-select mb-3"><option value=".95">Clean and sorted (×0.95)</option><option value=".85" selected>Slightly mixed (×0.85)</option><option value=".6">Contaminated (×0.60)</option></select><div class="row g-2" id="rv"></div><p class="xs text-secondary mt-3 mb-3">${ic('leaf')} ${m.tip}</p><div class="d-flex gap-2 flex-wrap"><button class="btn btn-accent" id="saveBtn">${ic('plus')} ${u ? 'List on marketplace' : 'Sign in to list'}</button><button class="btn btn-soft" id="pickBtn">${ic('truck')} Request pickup</button></div>`;

    const upd = () => {
      q.kg = +$('#qk').value;
      q.qual = +$('#qq').value;
      const rc = q.kg * m.rate * q.qual;
      $('#qkv').textContent = q.kg;
      $('#rv').innerHTML = [
        ['Recoverable', f1(rc) + ' kg'],
        ['Value', 'KES ' + fmt(rc * m.price)],
        ['CO₂e avoided', f1(q.kg * m.co2 * .4) + ' kg']
      ].map(x => `<div class="col-4"><div class="node kpi"><span class="xs text-secondary">${x[0]}</span><div class="v h5 m-0">${x[1]}</div></div></div>`).join('');
      last = { kg: q.kg, rc, val: rc * m.price, k: top.k };
    };

    upd();
    $('#qk').oninput = upd;
    $('#qq').onchange = upd;
    CA.audit('scan.run', m.n + ' ' + Math.round(top.p * 100) + '%');

    $('#saveBtn').onclick = () => {
      if (!u) return CA.needLogin('Create an account or log in to list this material on the marketplace.');
      const L = CA.listings();
      L.unshift({
        id: 'L' + (101 + L.length),
        mat: last.k,
        kg: last.kg,
        price: CA.MAT[last.k].price,
        area: u.area,
        seller: u.name,
        grade: 'B',
        t: Date.now(),
        status: 'open',
        by: u.email
      });
      store.set('listings', L);
      const sc = store.get('scans', []);
      sc.unshift({ ...last, u: u.email, t: Date.now() });
      store.set('scans', sc.slice(0, 60));
      CA.audit('listing.created', CA.MAT[last.k].n + ' ' + last.kg + ' kg');
      CA.toast('Listed on marketplace', CA.MAT[last.k].n + ' · ' + last.kg + ' kg', 'ok');
      CA.notifyRole('buyer', {
        title: 'New listing',
        body: CA.MAT[last.k].n + ' · ' + last.kg + ' kg in ' + u.area,
        link: 'marketplace.html'
      });
    };

    $('#pickBtn').onclick = () => {
      if (!u) return CA.needLogin('Log in to request a collector.');
      const P = CA.pickups();
      P.unshift({
        id: 'P' + (201 + P.length),
        mat: last.k,
        kg: last.kg,
        area: u.area,
        who: u.email,
        status: 'requested',
        t: Date.now()
      });
      store.set('pickups', P);
      CA.audit('pickup.requested', CA.MAT[last.k].n + ' ' + last.kg + ' kg');
      CA.toast('Pickup requested', 'Nearby collectors have been notified.', 'ok');
      CA.notifyRole('collector', {
        title: 'New pickup request',
        body: CA.MAT[last.k].n + ' · ' + last.kg + ' kg in ' + u.area,
        link: 'pickups.html',
        kind: 'warn'
      });
    };
  };

  const run = cv => {
    $('#sbox').hidden = false;
    $('#cv').getContext('2d').drawImage(cv, 0, 0);
    const ov = $('#ov').getContext('2d');
    ov.clearRect(0, 0, 320, 240);
    $('#sline').hidden = false;
    $('#sres').innerHTML = '<div class="skeleton" style="height:140px"></div>';
    CA.sound('click');

    setTimeout(() => {
      const r = CA.classify(cv);
      $('#sline').hidden = true;
      const mx = Math.max(...r.cells, .001);
      r.cells.forEach((c, i) => {
        ov.fillStyle = `rgba(255,${Math.round(180 - c / mx * 150)},60,${c / mx * .55})`;
        ov.fillRect((i % 8) * 40, Math.floor(i / 8) * 30, 40, 30);
      });
      show(r);
    }, 900);
  };

  $('#view').addEventListener('click', e => {
    const b = e.target.closest('[data-k]');
    if (b) run(CA.sampleCanvas(b.dataset.k));
  });

  const f = $('#file'), d = $('#drop');

  f.addEventListener('change', () => {
    const fl = f.files[0];
    if (!fl) return;
    if (!fl.type.startsWith('image/') || fl.size > 8e6) {
      CA.toast('Cannot use this file', 'Choose a JPG or PNG under 8 MB.', 'bad');
      return;
    }
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = 320;
      cv.height = 240;
      const x = cv.getContext('2d'), r = Math.max(320 / img.width, 240 / img.height);
      x.drawImage(img, (320 - img.width * r) / 2, (240 - img.height * r) / 2, img.width * r, img.height * r);
      run(cv);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => CA.toast('Could not read image', 'Try another file.', 'bad');
    img.src = URL.createObjectURL(fl);
  });

  ['dragover', 'dragenter'].forEach(ev => d.addEventListener(ev, e => {
    e.preventDefault();
    d.classList.add('on');
  }));

  ['dragleave', 'drop'].forEach(ev => d.addEventListener(ev, e => {
    e.preventDefault();
    d.classList.remove('on');
    if (ev === 'drop' && e.dataTransfer.files[0]) {
      f.files = e.dataTransfer.files;
      f.dispatchEvent(new Event('change'));
    }
  }));
};


/* ---------- Impact (public analytics, computed from the demo fact table) ---------- */
CA.P.impact = () => {
  const F = CA.facts();
  const sum = (k, fl = F) => fl.reduce((a, b) => a + b[k], 0);
  const bym = CA.MONTHS.map((_, i) => sum('kg', F.filter(f => f.month === i)));
  const bymat = Object.keys(CA.MAT).map(k => ({
    l: CA.MAT[k].n.split(' ')[0],
    v: sum('rec', F.filter(f => f.mat === k)),
    c: CA.MAT[k].c
  }));
  const fc = CA.forecast(bym, 3);

  $('#view').innerHTML = `<div class="eyebrow">Impact</div><h1 class="display-6 mb-1">Impact dashboard</h1><p class="text-secondary mb-4">Calculated live from the demo dataset (${fmt(F.length)} transactions). Production data replaces it in Phase 2.</p><div class="row g-3 mb-3">${CA.kpi('Collected', fmt(sum('kg') / 1000) + ' t')}${CA.kpi('Recovered', fmt(sum('rec') / 1000) + ' t')}${CA.kpi('CO₂e avoided', f1(sum('co2') / 1000) + ' t')}${CA.kpi('Value', 'KES ' + f1(sum('kes') / 1e6) + 'M')}</div>
  <div class="row g-3"><div class="col-lg-6"><div class="card h-100"><div class="card-body"><h3 class="h6">Monthly volume and 3-month forecast (kg)</h3>${C.line([{ v: [...bym, ...fc.map(() => 0)].map((x, i) => i < 12 ? x : 0), area: 1 }, { v: [...Array(11).fill(0), bym[11], ...fc], dash: 1 }], [...CA.MONTHS, '+1', '+2', '+3'])}<p class="xs text-secondary mb-0">Dashed: linear trend with seasonality, starting after December.</p></div></div></div><div class="col-lg-6"><div class="card h-100"><div class="card-body"><h3 class="h6">Recovered weight by material (kg)</h3>${C.bars(bymat)}</div></div></div></div>`;
};


/* ---------- Support (guest ticket form / signed-in chat) ---------- */
CA.P.support = u => {
  $('#tkArea').innerHTML = u
    ? `<p class="text-secondary small">Open a live thread with the support desk.</p><a class="btn btn-accent" href="chat.html?with=help%40circularai.app">${ic('chat')} Open support chat</a>`
    : `<p class="text-secondary small">Guests can leave a ticket. We reply by email.</p><form id="tkf" novalidate><div class="mb-3"><label class="form-label small" for="tke">Email</label><input class="form-control" id="tke" type="email" required placeholder="you@example.com"></div><div class="mb-3"><label class="form-label small" for="tkm">How can we help?</label><textarea class="form-control" id="tkm" rows="4" maxlength="800" required></textarea></div><button class="btn btn-accent" type="submit">Submit ticket</button></form>`;

  const f = $('#tkf');
  f && f.addEventListener('submit', e => {
    e.preventDefault();
    const em = $('#tke').value.trim(), m = $('#tkm').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(em) || m.length < 5) {
      CA.toast('Check your details', 'Enter a valid email and a short message.', 'bad');
      return;
    }
    const T = store.get('tickets', []);
    T.unshift({ id: 'T' + (T.length + 301), email: em, msg: m, t: Date.now(), status: 'open' });
    store.set('tickets', T);
    CA.audit('ticket.created', em);
    CA.notifyRole('support', { title: 'New ticket', body: em, link: 'support-desk.html', kind: 'warn' });
    f.reset();
    CA.toast('Ticket sent', 'Our team will reply by email.', 'ok');
  });
};


/* ---------- Login and signup ---------- */
const cityscape = () => {
  _seed = 5;
  let b = '', x = 0;
  while (x < 1200) {
    const w = 34 + rnd() * 60, h = 40 + rnd() * 170;
    b += `<rect x="${x}" y="${300 - h}" width="${w}" height="${h}" fill="#0b1a45" opacity="${.5 + rnd() * .5}"/>`;
    for (let wy = 300 - h + 10; wy < 290; wy += 14)
      for (let wx = x + 6; wx < x + w - 8; wx += 12)
        if (rnd() > .55)
          b += `<rect x="${wx}" y="${wy}" width="4" height="6" fill="#4aa8ff" opacity="${.3 + rnd() * .7}"/>`;
    x += w + 2;
  }
  return `<svg class="city" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b6cff" stop-opacity="0"/><stop offset="1" stop-color="#2b6cff" stop-opacity=".45"/></linearGradient></defs><rect width="1200" height="300" fill="url(#cg)"/>${b}</svg>`;
};

const starsEl = () => {
  _seed = 3;
  let s = '';
  for (let i = 0; i < 46; i++)
    s += `<i style="left:${rnd() * 100}%;top:${rnd() * 60}%;animation-delay:${rnd() * 3}s"></i>`;
  return `<div class="stars">${s}</div>`;
};

CA.authHero = el => {
  el.innerHTML = `${starsEl()}<div style="position:relative;z-index:1"><div class="tag">Close the loop on waste with AI</div></div><div style="position:relative;z-index:1"><div style="width:110px;margin-bottom:6px">${logo(true)}</div>${el.dataset.h}<p class="sub">${el.dataset.sub}</p></div><div style="height:60px"></div>${cityscape()}`;
};

/* eye toggle + google notice shared by both auth forms */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-eye],[data-google],[data-demo],[data-forgot]');
  if (!a) return;

  if (a.dataset.eye !== undefined) {
    const i = a.parentElement.querySelector('input');
    i.type = i.type === 'password' ? 'text' : 'password';
    a.innerHTML = ic(i.type === 'password' ? 'eye' : 'eyeoff');
  }

  if (a.dataset.google !== undefined)
    CA.toast('Google sign-in is a Phase 2 feature', 'It needs the Django backend with OAuth. Use a demo account for now.', 'warn');

  if (a.dataset.demo) doLogin(a.dataset.demo, 'demo1234');

  if (a.dataset.forgot !== undefined) {
    e.preventDefault();
    CA.modal(`<h4>Reset password</h4><p class="text-secondary small my-3">Enter your email and we would send a reset link. In this prototype no email is sent.</p><input class="form-control mb-3" id="fe" type="email" placeholder="you@example.com" aria-label="Email"><div class="d-flex gap-2"><button class="btn btn-accent" id="fgo">Send link</button><button class="btn btn-link text-secondary" data-bs-dismiss="modal">Cancel</button></div>`);
    $('#fgo').onclick = () => {
      CA.audit('auth.reset.requested', $('#fe').value.slice(0, 80));
      CA.closeModal();
      CA.toast('Check your inbox', 'Prototype only: no email was sent.', 'ok');
    };
  }
});

const after = u => {
  const n = new URLSearchParams(location.search).get('next');
  const ok = n && /^[a-z0-9-]+\.html$/.test(n);
  CA.toast('Welcome, ' + u.name.split(' ')[0], 'Signed in as ' + CA.roleLabel[u.role] + '.', 'ok');
  setTimeout(() =>
    location.href = ok && n !== 'login.html' && n !== 'signup.html' ? n : CA.roleHome[u.role],
  500);
};

async function doLogin(email, pw) {
  const ee = $('#lee'), pe = $('#lpe');
  ee.textContent = pe.textContent = '';

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    ee.textContent = 'Enter a valid email address.';
    return;
  }
  if (!pw) {
    pe.textContent = 'Enter your password.';
    return;
  }

  const btn = $('#lbtn');
  btn.disabled = true;
  const r = await CA.login(email.trim().toLowerCase(), pw);
  btn.disabled = false;

  if (r.err) {
    pe.textContent = r.err;
    $('.box').classList.remove('shake');
    void $('.box').offsetWidth;
    $('.box').classList.add('shake');
    CA.sound('error');
    return;
  }

  after(r.user);
}

CA.P.login = async () => {
  await CA.ready;
  CA.authHero($('#hero'));
  $('#lf').addEventListener('submit', e => {
    e.preventDefault();
    doLogin($('#le').value, $('#lp').value);
  });
  if (CA.me()) location.replace(CA.roleHome[CA.me().role]);
};

CA.P.signup = async () => {
  await CA.ready;
  CA.authHero($('#hero'));

  const p = $('#sp');
  p.addEventListener('input', () => {
    const v = p.value;
    let s = 0;
    if (v.length >= 8) s++;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
    if (/\d/.test(v)) s++;
    if (/[^A-Za-z0-9]/.test(v)) s++;
    const b = $('#pwb');
    b.style.width = s * 25 + '%';
    b.style.background = s < 3 ? 'var(--bad)' : 'var(--ok)';
  });

  $('#sf').addEventListener('submit', async e => {
    e.preventDefault();
    const n = $('#sn').value.trim().slice(0, 60),
          em = $('#se').value.trim().toLowerCase(),
          pw = p.value,
          c = $('#sc').value;
    let ok = true;

    const E = (id, m) => {
      $(id).textContent = m;
      if (m) ok = false;
    };

    E('#sne', n.length < 3 ? 'Enter your full name.' : '');
    E('#see', !/^\S+@\S+\.\S+$/.test(em) ? 'Enter a valid email address.' : CA.userBy(em) ? 'An account with this email already exists.' : '');
    E('#spe', pw.length < 8 || !/\d/.test(pw) ? 'Use at least 8 characters including a number.' : '');
    E('#sce', c !== pw ? 'Passwords do not match.' : '');
    E('#ste', $('#st').checked ? '' : 'Please accept the terms to continue.');

    if (!ok) {
      CA.sound('error');
      return;
    }

    $('#sbtn').disabled = true;
    const r = await CA.signup({ name: n, email: em, pw, role: $('#sr').value });
    $('#sbtn').disabled = false;

    if (r.err) {
      E('#see', r.err);
      return;
    }

    after(r.user);
  });
};

CA.P.none = () => {};
CA.P.chatP = u => CA.chatPage(u);