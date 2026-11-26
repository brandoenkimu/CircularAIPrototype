/* =====================================================================
   CircularAI real-time messaging (assets/js/chat.js)
   - Transport: BroadcastChannel between tabs (Phase 2: Django Channels / WebSocket)
   - Storage:   localStorage 'msgs' (Phase 2: PostgreSQL)
   - Delivery:  sent -> delivered (recipient tab acks) -> read (thread opened)
   - Who can talk: only roles that work together (generator <-> collector <-> buyer),
     plus the support desk and admins for everyone.
   - If a demo persona has no open tab, it replies automatically so the flow can be tried alone.
   ===================================================================== */
const RELATED = {
  generator: ['collector', 'buyer', 'support'],
  collector: ['generator', 'buyer', 'support'],
  buyer: ['generator', 'collector', 'support'],
  support: ['generator', 'collector', 'buyer', 'admin'],
  admin: ['support', 'generator', 'collector', 'buyer']
};

CA.contactsFor = u => CA.users().filter(x => x.email !== u.email && (RELATED[u.role] || []).includes(x.role));

const thread = (a, b) => store.get('msgs', []).filter(m => (m.a === a && m.b === b) || (m.a === b && m.b === a)).sort((x, y) => x.t - y.t);
const unreadFrom = (me, peer) => store.get('msgs', []).filter(m => m.a === peer && m.b === me && m.st !== 'read').length;

const PERSONA = {
  generator: ['Thanks, I have about 120 kg ready. Can you collect tomorrow morning?', 'The material is sorted and dry. Which price can you offer?', 'Gate is open from 8 am. Call when you arrive.'],
  collector: ['I can be there within two hours. Is the load bagged?', 'Route is planned. I will confirm the time shortly.', 'Understood. Please keep glass separate from plastics.'],
  buyer: ['We can offer the listed price for grade A. Send a photo of the lot.', 'Delivery to our Sagana yard works. We pay within 48 hours.', 'Please confirm the quantity and contamination level.'],
  support: ['Hello, this is the support desk. How can we help?', 'Thanks for the details. We are checking this now.', 'Fixed on our side. Please try again and tell us if it persists.'],
  admin: ['Received. We are looking into it.', 'Thanks for reporting this.']
};

let me = null, peer = null, typingT = null;

CA.chatStart = u => { me = u; };

/* Incoming bus messages: new message, delivery ack, read receipt */
const prevBus = CA.onBus;
CA.onBus = d => {
  if (prevBus) prevBus(d);
  if (!me) return;

  if (d.type === 'msg' && d.msg.b === me.email) {
    CA.bus.postMessage({ type: 'ack', id: d.msg.id, by: me.email });
    const isOpen = peer === d.msg.a && document.getElementById('msgs');
    if (isOpen) {
      markRead(d.msg.a);
      drawThread();
    } else {
      const s = CA.userBy(d.msg.a);
      CA.toast(s ? s.name : 'New message', d.msg.text.slice(0, 80), '', 'message');
    }
    drawList();
    CA.refreshBell && CA.refreshBell();
  }

  if (d.type === 'ack' || d.type === 'read') {
    drawThread();
    drawList();
  }
};

function markRead(p) {
  const L = store.get('msgs', []);
  const ids = [];
  L.forEach(m => {
    if (m.a === p && m.b === me.email && m.st !== 'read') {
      m.st = 'read';
      ids.push(m.id);
    }
  });
  if (ids.length) {
    store.set('msgs', L);
    CA.bus.postMessage({ type: 'read', ids, by: me.email });
  }
}

function setSt(id, st) {
  const L = store.get('msgs', []);
  const m = L.find(x => x.id === id);
  if (m && m.st === 'sent' && st === 'delivered' || m && st === 'read') {
    m.st = st;
    store.set('msgs', L);
  }
}

CA.sendMsg = (to, text) => {
  text = text.trim().slice(0, 1000);
  if (!text) return;
  const m = { id: uid(), a: me.email, b: to, text, t: Date.now(), st: 'sent' };
  const L = store.get('msgs', []);
  L.push(m);
  store.set('msgs', L.slice(-1000));
  CA.bus.postMessage({ type: 'msg', msg: m });
  CA.audit('chat.sent', to + ' (' + text.length + ' chars)');
  CA.sound('click');

  const target = CA.userBy(to);
  let acked = false;
  const h = e => { if (e.data && e.data.type === 'ack' && e.data.id === m.id) acked = true; };
  CA.bus.addEventListener && CA.bus.addEventListener('message', h);

  setTimeout(() => {
    CA.bus.removeEventListener && CA.bus.removeEventListener('message', h);
    if (acked) {
      setSt(m.id, 'delivered');
    } else if (target && target.demo) {
      setSt(m.id, 'delivered');
      personaReply(target, m);
    }
    drawThread();
  }, 900);
};

function personaReply(p, m) {
  if (peer !== p.email) {}
  showTyping(true);
  const pool = PERSONA[p.role] || PERSONA.support;
  const q = m.text.toLowerCase();
  const txt = /price|pay|kes|offer/.test(q) ? 'We can discuss price once I see quantity and grade. What is your best offer?' : /pickup|collect|when/.test(q) ? pool[0] : pool[Math.floor(Math.random() * pool.length)];

  setTimeout(() => {
    showTyping(false);
    const L = store.get('msgs', []);
    const r = { id: uid(), a: p.email, b: me.email, text: txt, t: Date.now(), st: peer === p.email ? 'read' : 'delivered' };
    L.push(r);
    store.set('msgs', L);
    if (peer === p.email && $('#msgs')) {
      drawThread();
    } else {
      CA.toast(p.name, txt.slice(0, 80), '', 'message');
    }
    if (peer === p.email) CA.sound('message');
    drawList();
  }, 1400 + Math.random() * 900);
}

function showTyping(on) {
  const b = $('#msgs');
  if (!b) return;
  let t = $('#typing');
  if (on && !t) {
    t = document.createElement('div');
    t.id = 'typing';
    t.className = 'typing';
    t.innerHTML = '<i></i><i></i><i></i>';
    b.appendChild(t);
    b.scrollTop = b.scrollHeight;
  }
  if (!on && t) t.remove();
}

function drawList() {
  const l = $('#clist');
  if (!l || !me) return;
  l.innerHTML = CA.contactsFor(me).map(c => {
    const T = thread(me.email, c.email), last = T[T.length - 1], un = unreadFrom(me.email, c.email);
    return `<div class="ci ${peer === c.email ? 'on' : ''}" data-peer="${esc(c.email)}" tabindex="0" role="button"><span class="avatar">${esc(c.name[0])}</span><div class="t"><b>${esc(c.name)}</b><span class="xs text-secondary">${last ? esc(last.text) : CA.roleLabel[c.role]}</span></div>${un ? `<span class="badge rounded-pill text-bg-danger">${un}</span>` : ''}</div>`;
  }).join('');
}

function drawThread() {
  const b = $('#msgs');
  if (!b || !peer) return;
  const T = thread(me.email, peer);
  const ty = $('#typing');
  b.innerHTML = T.length ? T.map(m => `<div class="m ${m.a === me.email ? 'me' : ''}">${esc(m.text)}<small>${clock(m.t)}${m.a === me.email ? ' ' + (m.st === 'read' ? '✓✓ read' : m.st === 'delivered' ? '✓✓' : '✓') : ''}</small></div>`).join('') : '<p class="text-secondary small m-auto">No messages yet. Say hello.</p>';
  if (ty) b.appendChild(ty);
  b.scrollTop = b.scrollHeight;
}

/* Page entry for chat.html */
CA.chatPage = u => {
  me = u;
  const cs = CA.contactsFor(u), want = new URLSearchParams(location.search).get('with') || CA.S.chatWith;

  $('#view').innerHTML = `${CA.head('Messages', 'Real-time conversations with people you work with. Open this page in a second tab as another role to chat live.')}<div class="card chat p-0" id="chatbox"><div class="cl" id="clist" aria-label="Contacts"></div><div class="cm" id="cmain"><div class="d-flex align-items-center gap-2 p-3 border-bottom"><button class="btn btn-sm btn-soft d-lg-none" id="chatBack" aria-label="Back">←</button><span class="avatar" id="chAv">?</span><div><b id="chName">Select a conversation</b><div class="xs text-secondary" id="chRole"></div></div></div><div class="msgs" id="msgs"><p class="text-secondary small m-auto">Choose a contact on the left.</p></div><form class="d-flex gap-2 p-3 border-top" id="chatForm"><input class="form-control" id="chatIn" maxlength="1000" placeholder="Type a message" autocomplete="off" aria-label="Message"><button class="btn btn-accent" type="submit" aria-label="Send">${ic('send')}</button></form></div></div>`;

  const open = p => {
    peer = p;
    const c = CA.userBy(p);
    $('#chName').textContent = c.name;
    $('#chRole').textContent = CA.roleLabel[c.role] + ' · ' + (c.demo ? 'demo persona replies if offline' : 'registered user');
    $('#chAv').textContent = c.name[0];
    $('#chatbox').classList.add('thread');
    markRead(p);
    drawThread();
    drawList();
    CA.refreshBell && CA.refreshBell();
  };

  $('#clist').addEventListener('click', e => {
    const c = e.target.closest('[data-peer]');
    if (c) open(c.dataset.peer);
  });

  $('#clist').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const c = e.target.closest('[data-peer]');
      if (c) open(c.dataset.peer);
    }
  });

  $('#chatBack').onclick = () => {
    $('#chatbox').classList.remove('thread');
    peer = null;
    drawList();
  };

  $('#chatForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!peer) return;
    const i = $('#chatIn');
    CA.sendMsg(peer, i.value);
    i.value = '';
    setTimeout(drawThread, 30);
  });

  drawList();
  if (want && cs.find(c => c.email === want)) open(want);
};

/* Simulated live events so a lone tester can see notifications arrive (clearly labelled as simulated) */
CA.liveEvents = u => {
  if (store.get('live', true) === false) return;
  const EV = {
    generator: [
      ['Offer received', 'A buyer offered KES 27/kg for your PET listing', 'ok', 'marketplace.html'],
      ['Pickup accepted', 'A collector accepted your pickup request', 'ok', 'pickups.html']
    ],
    collector: [
      ['New pickup request', 'Aluminium · 55 kg in Kutus', 'warn', 'pickups.html'],
      ['Route updated', 'Your planned route is 3.2 km shorter', '', 'routes.html']
    ],
    buyer: [
      ['New listing near you', 'PET plastic · 300 kg in Kerugoya', 'ok', 'marketplace.html'],
      ['Price alert', 'Aluminium moved above KES 125/kg', 'warn', 'marketplace.html']
    ],
    support: [
      ['New ticket', 'A guest asked about pickup scheduling', 'warn', 'support-desk.html']
    ],
    admin: [
      ['Anomaly flagged', 'A listing weight is far above its z-score threshold', 'warn', 'admin-mining.html'],
      ['Health check', 'All services reported healthy', 'ok', 'admin-health.html']
    ]
  };
  const list = EV[u.role] || [];
  if (!list.length) return;
  let i = 0;
  setTimeout(function go() {
    const e = list[i++ % list.length];
    CA.notify(u.email, { title: e[0], body: e[1] + ' (simulated event)', kind: e[2], link: e[3] });
    setTimeout(go, 45000 + Math.random() * 30000);
  }, 25000 + Math.random() * 15000);
};