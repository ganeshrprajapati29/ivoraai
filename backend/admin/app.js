/* Ivora Admin — single-page app, no build step. Talks to /admin-api. */
(() => {
  'use strict';
  const API = '/admin-api';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtN = (n) => Number(n || 0).toLocaleString('en-IN');
  const fmtR = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const fmtD = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
  const fmtDay = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const mins = (s) => `${Math.floor((s || 0) / 60)}m ${String((s || 0) % 60).padStart(2, '0')}s`;
  const ago = (d) => {
    if (!d) return 'never';
    const s = (Date.now() - new Date(d)) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  };
  const initials = (n) => esc((n || '?').trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase());
  const ROLES = { owner: 4, admin: 3, editor: 2, support: 1 };

  // ---------- Icons (24px stroke) ----------
  const P = {
    dash: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    phone: '<path d="M15.6 11a4 4 0 0 0-4.6-4.6M19 11a8 8 0 0 0-8-8"/><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M8 7h8M8 11h6"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.5 13 17 22l-5-3-5 3 1.5-9"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    bot: '<rect x="3" y="8" width="18" height="12" rx="3"/><path d="M12 4v4M8 14h.01M16 14h.01M9 18h6"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    fire: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.3.4 1.5 1.3 2.8 2.5 2.8z"/>',
    pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    flame: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7z"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

  // ---------- API ----------
  let token = null;
  try { token = localStorage.getItem('ivora_admin'); } catch {}
  let me = null;
  async function api(path, opts = {}) {
    const res = await fetch(API + path, {
      method: opts.method || (opts.body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    if (res.status === 401 && !path.startsWith('/auth')) { logout(); throw new Error('Session expired'); }
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('json') ? await res.json().catch(() => ({})) : await res.text();
    if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
    return data;
  }
  const can = (role) => me && ROLES[me.role] >= ROLES[role];

  // ---------- UI helpers ----------
  function toast(msg, err = false) {
    const t = $('#toast');
    t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = 'toast'), 2600);
  }
  async function run(btn, fn, okMsg) {
    const old = btn?.innerHTML;
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>'; }
    try { const r = await fn(); if (okMsg) toast(okMsg); return r; }
    catch (e) { toast(e.message, true); }
    finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
  }
  function openDrawer(html) { $('#drawer').innerHTML = html; $('#drawer').classList.add('open'); $('#scrim').classList.add('open'); }
  function closeDrawer() { $('#drawer').classList.remove('open'); $('#scrim').classList.remove('open'); }
  function openModal(html) { $('#modal').innerHTML = html; $('#modal').classList.add('open'); $('#mscrim').classList.add('open'); }
  function closeModal() { $('#modal').classList.remove('open'); $('#mscrim').classList.remove('open'); }
  function confirmBox(title, text, okLabel = 'Confirm', danger = false) {
    return new Promise((resolve) => {
      openModal(`<header><h2>${esc(title)}</h2></header><div class="body"><p class="muted">${esc(text)}</p></div>
        <footer><button class="btn" data-a="no">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-a="yes">${esc(okLabel)}</button></footer>`);
      $('#modal').onclick = (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) { closeModal(); resolve(a === 'yes'); } };
    });
  }
  function promptBox(title, fields, okLabel = 'Save') {
    return new Promise((resolve) => {
      openModal(`<header><h2>${esc(title)}</h2></header><div class="body form">${fields.map((f) => `
        <label class="field"><span>${esc(f.label)}</span>${f.type === 'textarea'
          ? `<textarea class="input prose" name="${f.name}" rows="3">${esc(f.value || '')}</textarea>`
          : f.type === 'select'
            ? `<select class="input" name="${f.name}">${f.options.map((o) => `<option value="${esc(o[0])}" ${o[0] === f.value ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`
            : `<input class="input" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder || '')}">`}
        ${f.hint ? `<small class="faint">${esc(f.hint)}</small>` : ''}</label>`).join('')}</div>
        <footer><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">${esc(okLabel)}</button></footer>`);
      $('#modal').onclick = (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (!a) return;
        const vals = {};
        $$('#modal [name]').forEach((el) => (vals[el.name] = el.value));
        closeModal();
        resolve(a === 'yes' ? vals : null);
      };
    });
  }
  $('#scrim').onclick = closeDrawer;
  $('#mscrim').onclick = closeModal;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); closeDrawer(); } });

  const pill = (status) => {
    const map = { ok: 'ok', ready: 'ok', paid: 'ok', done: 'ok', ended: 'ok', active: 'info', created: 'warn', sending: 'warn', queued: 'warn', memory: 'warn', not_configured: '', failed: 'bad', no_credits: 'bad', invalid_key: 'bad', error: 'bad', unreachable: 'bad', blocked: 'bad', premium: 'vio', free: '' };
    return `<span class="pill ${map[status] ?? 'info'}"><span class="dot"></span>${esc(String(status).replace(/_/g, ' '))}</span>`;
  };
  const pager = (d, go) => `<div class="pager"><span>${fmtN(d.total)} total · page ${d.page} of ${Math.max(1, d.pages)}</span>
    <button class="btn sm" data-page="${d.page - 1}" ${d.page <= 1 ? 'disabled' : ''}>‹ Prev</button>
    <button class="btn sm" data-page="${d.page + 1}" ${d.page >= d.pages ? 'disabled' : ''}>Next ›</button></div>`;
  function bindPager(el, go) { $$('[data-page]', el).forEach((b) => (b.onclick = () => go(Number(b.dataset.page)))); }

  // ---------- Login ----------
  function renderLogin() {
    $('#root').innerHTML = `<div class="login">
      <div class="art">
        <div class="row"><img src="wordmark.webp" alt="Ivora AI" style="height:44px;filter:brightness(0) invert(1)"></div>
        <div><h1>Run Ivora AI from one place.</h1><p>Learners, calls, lessons, payments, tutors, notifications and every setting — live, without a redeploy.</p></div>
        <p class="small">© Ivora AI · Admin console</p>
      </div>
      <div class="box"><form id="lf">
        <img src="logo.webp" alt="" style="width:52px">
        <div><h1>Welcome back</h1><p class="muted">Sign in to the admin console</p></div>
        <label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="username" required></label>
        <label class="field"><span>Password</span><input class="input" name="password" type="password" autocomplete="current-password" required></label>
        <button class="btn grad" style="justify-content:center;padding:12px">Sign in</button>
        <p class="faint small">First login uses ADMIN_EMAIL and ADMIN_PASSWORD from the server's .env.</p>
      </form></div></div>`;
    $('#lf').onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      await run(e.submitter, async () => {
        const r = await api('/auth/login', { body: { email: f.get('email'), password: f.get('password') } });
        token = r.token; me = r.admin;
        try { localStorage.setItem('ivora_admin', token); } catch {}
        boot();
      });
    };
  }
  function logout() {
    token = null; me = null;
    try { localStorage.removeItem('ivora_admin'); } catch {}
    renderLogin();
  }

  // ---------- Shell ----------
  const PAGES = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dash', group: 'Overview', title: 'Dashboard', sub: 'How Ivora is doing today' },
    { id: 'users', label: 'Learners', icon: 'users', group: 'Overview', title: 'Learners', sub: 'Everyone using the app' },
    { id: 'calls', label: 'Calls & chats', icon: 'phone', group: 'Overview', title: 'Calls & voice chats', sub: 'Every practice session with transcripts and scores' },
    { id: 'payments', label: 'Payments', icon: 'money', group: 'Overview', title: 'Payments & wallet', sub: 'Razorpay orders and wallet ledger', role: 'support' },
    { id: 'learning', label: 'Lessons & quizzes', icon: 'book', group: 'Content', title: 'Lessons & quizzes', sub: 'Course map, completion and AI-generated content' },
    { id: 'certificates', label: 'Certificates', icon: 'award', group: 'Content', title: 'Certificates', sub: 'Issued certificates — verify, revoke or restore' },
    { id: 'notifications', label: 'Notifications', icon: 'bell', group: 'Content', title: 'Notifications', sub: 'Send push + in-app messages to any group' },
    { id: 'tutors', label: 'Tutors & AI', icon: 'bot', group: 'Configure', title: 'Tutors & AI', sub: 'Faces (Simli / D-ID), voices, accent and models' },
    { id: 'plans', label: 'Plans & limits', icon: 'tag', group: 'Configure', title: 'Plans, limits & rewards', sub: 'Pricing, free minutes, wallet top-ups and referral bonuses' },
    { id: 'settings', label: 'App settings', icon: 'gear', group: 'Configure', title: 'App settings', sub: 'Maintenance, announcements, features and links' },
    { id: 'firebase', label: 'Firebase & push', icon: 'flame', group: 'Configure', title: 'Firebase & push', sub: 'Push notifications with one JSON file' },
    { id: 'system', label: 'System health', icon: 'pulse', group: 'System', title: 'System health', sub: 'API keys, providers and server status' },
    { id: 'admins', label: 'Admins', icon: 'shield', group: 'System', title: 'Admins & roles', sub: 'Who can access this console', role: 'owner' },
    { id: 'audit', label: 'Audit log', icon: 'list', group: 'System', title: 'Audit log', sub: 'Every change made in the console', role: 'admin' },
  ];
  function shell() {
    let group = '';
    const nav = PAGES.filter((p) => !p.role || can(p.role)).map((p) => {
      const g = p.group !== group ? `<div class="navlabel">${p.group}</div>` : '';
      group = p.group;
      return `${g}<a class="nav" data-nav="${p.id}" href="#/${p.id}">${ic(p.icon)}<span>${p.label}</span></a>`;
    }).join('');
    $('#root').innerHTML = `<div class="layout">
      <aside class="side" id="side">
        <div class="brand"><img src="logo.webp" alt=""><div><b>IVORA AI</b><span>Admin console</span></div></div>
        ${nav}
        <div class="spacer"></div>
        <div class="me"><div class="av">${initials(me.name || me.email)}</div><div class="who">${esc(me.name || me.email)}<small>${esc(me.role)}</small></div>
          <button class="btn sm" id="pwBtn" title="Change password" style="background:transparent;border-color:rgba(255,255,255,.15);color:#fff">${ic('gear')}</button>
          <button class="btn sm" id="outBtn" title="Sign out" style="background:transparent;border-color:rgba(255,255,255,.15);color:#fff">${ic('logout')}</button></div>
      </aside>
      <div class="main">
        <div class="top"><button class="btn sm burger" id="burger">${ic('menu')}</button><div class="title"><h1 id="pt"></h1><p id="ps"></p></div><div id="pa" class="row"></div></div>
        <div class="content" id="page"></div>
      </div></div>`;
    $('#outBtn').onclick = logout;
    $('#burger').onclick = () => $('#side').classList.toggle('open');
    $('#pwBtn').onclick = async () => {
      const v = await promptBox('Change password', [
        { name: 'current', label: 'Current password', type: 'password' },
        { name: 'next', label: 'New password (8+ characters)', type: 'password' },
      ]);
      if (v) await run(null, () => api('/me/password', { body: v }), 'Password changed — please sign in again').then(() => setTimeout(logout, 1200));
    };
  }
  const charts = [];
  function route() {
    const id = (location.hash.replace('#/', '').split('?')[0] || 'dashboard');
    const p = PAGES.find((x) => x.id === id && (!x.role || can(x.role))) || PAGES[0];
    $$('.nav').forEach((n) => n.classList.toggle('active', n.dataset.nav === p.id));
    $('#pt').textContent = p.title; $('#ps').textContent = p.sub; $('#pa').innerHTML = '';
    $('#side')?.classList.remove('open');
    charts.splice(0).forEach((c) => c.destroy());
    $('#page').innerHTML = '<div class="loading"><span class="spinner"></span></div>';
    (VIEWS[p.id] || VIEWS.dashboard)().catch((e) => ($('#page').innerHTML = `<div class="banner bad">${esc(e.message)}</div>`));
  }
  window.addEventListener('hashchange', () => me && route());

  // ---------- Views ----------
  const VIEWS = {};

  VIEWS.dashboard = async () => {
    const d = await api('/dashboard');
    const k = d.kpis;
    const h = d.health;
    $('#pa').innerHTML = `<button class="btn" id="rf">${ic('refresh')} Refresh</button>`;
    $('#rf').onclick = route;
    const kpi = (icon, v, l, sub) => `<div class="card kpi"><div class="ic">${ic(icon)}</div><div><div class="v">${v}</div><div class="l">${l}</div>${sub ? `<div class="d">${sub}</div>` : ''}</div></div>`;
    const bars = (arr, label = (x) => x) => {
      const max = Math.max(1, ...arr.map((x) => x.n));
      return arr.length ? `<div class="bars">${arr.map((x) => `<div class="bar"><span class="muted">${esc(label(x.k))}</span><div class="track"><i style="width:${(x.n / max) * 100}%"></i></div><b class="num">${fmtN(x.n)}</b></div>`).join('')}</div>` : '<p class="faint">No data yet</p>';
    };
    $('#page').innerHTML = `
      ${h.openai !== 'ok' || (h.simli !== 'ok' && h.did !== 'ok') ? `<div class="banner bad">${ic('pulse')}<div><b>AI provider problem:</b> OpenAI ${esc(h.openai)} · Simli ${esc(h.simli)} · D-ID ${esc(h.did)}. Calls may fail until fixed — see <a href="#/system">System health</a>.</div></div>` : ''}
      <div class="grid g4">
        ${kpi('users', fmtN(k.users), 'Total learners', `+${fmtN(k.newToday)} today · +${fmtN(k.new7)} this week`)}
        ${kpi('pulse', fmtN(k.active1), 'Active today', `${fmtN(k.active7)} active this week`)}
        ${kpi('star', fmtN(k.premium), 'Premium members', `${k.users ? Math.round((k.premium / k.users) * 100) : 0}% of learners`)}
        ${kpi('money', fmtR(k.revenueToday), 'Revenue today', `${fmtR(k.revenue30)} last 30 days`)}
        ${kpi('phone', fmtN(k.callsToday), 'Calls today', `${fmtN(k.calls7)} this week`)}
        ${kpi('clock', fmtN(k.minutesToday), 'Minutes spoken today', '')}
        ${kpi('book', fmtN(k.lessons7), 'Lessons completed (7d)', `${fmtN(k.vocab)} words saved`)}
        ${kpi('award', fmtN(k.certificates), 'Certificates issued', `${fmtN(k.pushUsers)} phones with push`)}
      </div>
      <div class="grid g2">
        <div class="card"><header><h2>New learners</h2><span class="muted small">last 30 days</span></header><div class="chart"><canvas id="c1"></canvas></div></div>
        <div class="card"><header><h2>Practice</h2><span class="muted small">calls & minutes</span></header><div class="chart"><canvas id="c2"></canvas></div></div>
      </div>
      <div class="grid g3">
        <div class="card"><header><h2>Revenue</h2><span class="muted small">₹ per day</span></header><div class="chart"><canvas id="c3"></canvas></div></div>
        <div class="card"><header><h2>Session types</h2></header>${bars(d.breakdown.modes, (k) => ({ talk: 'Video talk', lesson: 'Video lesson', voice: 'Voice chat', help: 'Ask a doubt', onboarding: 'Welcome call' }[k] || k))}</div>
        <div class="card"><header><h2>Top topics</h2></header>${bars(d.breakdown.scenarios, (k) => String(k).replace(/_/g, ' '))}</div>
      </div>
      <div class="grid g3">
        <div class="card"><header><h2>Levels</h2></header>${bars(d.breakdown.levels)}</div>
        <div class="card"><header><h2>Tutors chosen</h2></header>${bars(d.breakdown.tutors)}</div>
        <div class="card"><header><h2>Top cities</h2></header>${bars(d.breakdown.cities)}</div>
      </div>
      <div class="card"><header><h2>Services</h2></header><div class="row">
        <span>OpenAI ${pill(h.openai)}</span><span>Simli ${pill(h.simli)}</span><span>D-ID ${pill(h.did)}</span>
        <span>Push ${pill(h.push.enabled ? 'ok' : 'not_configured')}</span><span>Payments ${pill(h.payments ? 'ok' : 'not_configured')}</span>
        <span>Redis ${pill(h.redis)}</span><span>Database ${pill(h.db ? 'ok' : 'error')}</span></div></div>`;
    if (!window.Chart) return;
    const labels = d.series.days.map((x) => x.slice(5));
    const base = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 8, color: '#9a9db5' } }, y: { beginAtZero: true, grid: { color: '#eef0f7' }, ticks: { color: '#9a9db5', precision: 0 } } } };
    const grad = (ctx) => { const g = ctx.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, 'rgba(91,107,255,.28)'); g.addColorStop(1, 'rgba(91,107,255,0)'); return g; };
    const c1 = $('#c1').getContext('2d');
    charts.push(new Chart(c1, { type: 'line', data: { labels, datasets: [{ data: d.series.signups, borderColor: '#5b6bff', backgroundColor: grad(c1), fill: true, tension: .35, pointRadius: 0, borderWidth: 2.5 }] }, options: base }));
    charts.push(new Chart($('#c2'), { type: 'bar', data: { labels, datasets: [{ label: 'Calls', data: d.series.calls, backgroundColor: '#22c8ff', borderRadius: 4 }, { label: 'Minutes', data: d.series.minutes, backgroundColor: '#8b1cff', borderRadius: 4 }] }, options: { ...base, plugins: { legend: { display: true, labels: { boxWidth: 10, color: '#6b6f8e' } } } } }));
    charts.push(new Chart($('#c3'), { type: 'line', data: { labels, datasets: [{ data: d.series.revenue, borderColor: '#12a26f', backgroundColor: 'rgba(18,162,111,.12)', fill: true, tension: .35, pointRadius: 0, borderWidth: 2.5 }] }, options: base }));
  };

  // Users
  const uState = { q: '', plan: '', level: '', status: '', page: 1, sort: '-createdAt' };
  VIEWS.users = async () => {
    $('#pa').innerHTML = can('admin') ? `<a class="btn" href="${API}/users/export.csv" id="exp">${ic('download')} Export CSV</a>` : '';
    if ($('#exp')) $('#exp').onclick = async (e) => {
      e.preventDefault();
      const res = await fetch(`${API}/users/export.csv`, { headers: { Authorization: 'Bearer ' + token } });
      const blob = await res.blob();
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ivora-users.csv'; a.click();
    };
    $('#page').innerHTML = `<div class="card">
      <div class="row" style="margin-bottom:14px">
        <div class="grow" style="position:relative"><input class="input" id="uq" placeholder="Search name, phone, city or invite code" value="${esc(uState.q)}" style="padding-left:36px"><span style="position:absolute;left:11px;top:10px;width:16px;color:#9a9db5">${ic('search')}</span></div>
        <select class="input" id="up" style="width:auto"><option value="">All plans</option><option value="premium">Premium</option><option value="free">Free</option></select>
        <select class="input" id="ul" style="width:auto"><option value="">All levels</option><option>beginner</option><option>elementary</option><option>intermediate</option><option>advanced</option></select>
        <select class="input" id="us" style="width:auto"><option value="">Any status</option><option value="inactive">Inactive 7d+</option><option value="not_onboarded">Not onboarded</option><option value="blocked">Blocked</option></select>
        <select class="input" id="uo" style="width:auto"><option value="-createdAt">Newest</option><option value="-lastSeenAt">Recently active</option><option value="-xp">Most XP</option><option value="-streak">Longest streak</option><option value="-totalSeconds">Most practice</option></select>
      </div><div id="ut"><div class="loading"><span class="spinner"></span></div></div></div>`;
    $('#up').value = uState.plan; $('#ul').value = uState.level; $('#us').value = uState.status; $('#uo').value = uState.sort;
    let t;
    $('#uq').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { uState.q = e.target.value; uState.page = 1; loadUsers(); }, 300); };
    [['#up', 'plan'], ['#ul', 'level'], ['#us', 'status'], ['#uo', 'sort']].forEach(([s, k]) => ($(s).onchange = (e) => { uState[k] = e.target.value; uState.page = 1; loadUsers(); }));
    await loadUsers();
  };
  async function loadUsers() {
    const qs = new URLSearchParams(Object.entries(uState).filter(([, v]) => v !== '')).toString();
    const d = await api('/users?' + qs);
    const el = $('#ut');
    if (!el) return;
    el.innerHTML = d.items.length ? `<div class="tablewrap"><table><thead><tr><th>Learner</th><th>Plan</th><th>Level</th><th>City</th><th>XP</th><th>Streak</th><th>Wallet</th><th>Last seen</th><th>Joined</th></tr></thead><tbody>
      ${d.items.map((u) => `<tr data-id="${u.id}"><td><div class="user-cell"><div class="av">${initials(u.name)}</div><div><b>${esc(u.name || '—')}</b>${u.blocked ? ' ' + pill('blocked') : ''}<div class="faint small">+${esc(u.phone)}</div></div></div></td>
        <td>${pill(u.plan)}</td><td>${esc(u.level)}</td><td>${esc(u.city || '—')}</td><td class="num">${fmtN(u.xp)}</td><td class="num">${u.streak}🔥</td><td class="num">${fmtR(u.wallet / 100)}</td><td>${ago(u.lastSeenAt)}</td><td>${fmtDay(u.createdAt)}</td></tr>`).join('')}
      </tbody></table></div>${pager(d)}` : '<div class="empty">No learners match these filters.</div>';
    $$('tbody tr', el).forEach((r) => (r.onclick = () => openUser(r.dataset.id)));
    bindPager(el, (p) => { uState.page = p; loadUsers(); });
  }

  async function openUser(id, tab = 'calls') {
    openDrawer('<div class="loading"><span class="spinner"></span></div>');
    const d = await api('/users/' + id).catch((e) => { toast(e.message, true); closeDrawer(); });
    if (!d) return;
    const u = d.user;
    const tabs = { calls: 'Calls', payments: 'Payments', wallet: 'Wallet', certificates: 'Certificates', notifications: 'Inbox' };
    const tabBody = {
      calls: d.calls.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>Type</th><th>Topic</th><th>Tutor</th><th>Length</th><th>Score</th></tr></thead><tbody>${d.calls.map((c) => `<tr data-call="${c._id}"><td>${fmtD(c.createdAt)}</td><td>${esc(c.mode)}${c.audience ? ' · ' + esc(c.audience) : ''}</td><td>${esc(c.scenarioId)}</td><td>${esc(c.tutorId || '')}</td><td>${mins(c.durationSeconds)}</td><td>${c.feedback?.overallScore ?? '—'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="faint">No calls yet.</p>',
      payments: d.payments.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>For</th><th>Amount</th><th>Status</th></tr></thead><tbody>${d.payments.map((p) => `<tr><td>${fmtD(p.createdAt)}</td><td>${esc(p.purpose)} ${esc(p.planId || '')}</td><td>${fmtR(p.amount / 100)}</td><td>${pill(p.status)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="faint">No payments.</p>',
      wallet: d.txns.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>What</th><th>Amount</th><th>Balance</th></tr></thead><tbody>${d.txns.map((t) => `<tr><td>${fmtD(t.createdAt)}</td><td class="wrap">${esc(t.title)}</td><td style="color:${t.type === 'credit' ? 'var(--green)' : 'var(--red)'}">${t.type === 'credit' ? '+' : '−'}${fmtR(t.amount / 100)}</td><td>${fmtR(t.balanceAfter / 100)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="faint">No wallet activity.</p>',
      certificates: d.certificates.length ? d.certificates.map((c) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="grow"><b>${esc(c.title)}</b> <span class="muted small">${esc(c.levelTitle || '')} · ${fmtDay(c.issuedAt)} · ${c.averageScore}%</span></span>${c.revoked ? pill('revoked') : ''}<code>${esc(c.code)}</code></div>`).join('') : '<p class="faint">No certificates yet.</p>',
      notifications: d.notifications.length ? d.notifications.map((n) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${esc(n.title)}</b> <span class="faint small">${fmtD(n.createdAt)}</span><div class="muted">${esc(n.body)}</div></div>`).join('') : '<p class="faint">Inbox is empty.</p>',
    };
    openDrawer(`<header><div class="user-cell grow"><div class="av" style="width:44px;height:44px">${initials(u.name)}</div><div><h2>${esc(u.name || 'Learner')}</h2><span class="muted">+${esc(u.phone)} · joined ${fmtDay(u.createdAt)}</span></div></div><button class="btn sm" id="dx">${ic('x')}</button></header>
      <div class="body">
        <div class="row">${pill(u.plan)}${u.blocked ? pill('blocked') : ''}<span class="pill">${esc(u.level)}</span><span class="pill">Tutor: ${esc(u.tutorId)}</span>${u.city ? `<span class="pill">${esc(u.city)}</span>` : ''}<span class="pill">${u.fcm} push device${u.fcm === 1 ? '' : 's'}</span></div>
        <div class="grid g4">
          <div class="card kpi" style="padding:12px"><div><div class="v">${fmtN(u.xp)}</div><div class="l">XP</div></div></div>
          <div class="card kpi" style="padding:12px"><div><div class="v">${u.streak}🔥</div><div class="l">Streak</div></div></div>
          <div class="card kpi" style="padding:12px"><div><div class="v">${fmtN(u.totalMinutes)}</div><div class="l">Minutes</div></div></div>
          <div class="card kpi" style="padding:12px"><div><div class="v">${fmtR(u.wallet / 100)}</div><div class="l">Wallet</div></div></div>
        </div>
        <div class="card"><dl class="kv">
          <dt>Goal</dt><dd>${esc(u.goal || '—')}</dd><dt>Native language</dt><dd>${esc(u.nativeLanguage)}</dd>
          <dt>Interests</dt><dd>${esc((u.interests || []).join(', ') || '—')}</dd><dt>Daily goal</dt><dd>${u.dailyGoalMinutes} min</dd>
          <dt>Premium until</dt><dd>${u.premiumUntil ? fmtDay(u.premiumUntil) : '—'}</dd><dt>Lessons</dt><dd>${d.lessons.completed} completed · ${d.lessons.started} started</dd>
          <dt>Saved words</dt><dd>${fmtN(d.vocab)}</dd><dt>Invite code</dt><dd>${esc(u.referralCode || '—')}</dd>
          <dt>Last seen</dt><dd>${ago(u.lastSeenAt)}</dd><dt>Reminder</dt><dd>${u.notify ? `${String(u.reminderHour).padStart(2, '0')}:${String(u.reminderMinute).padStart(2, '0')} IST` : 'off'}</dd>
        </dl></div>
        <div class="card"><header><h3>Actions</h3></header><div class="row">
          <button class="btn" data-act="edit">Edit profile</button>
          <button class="btn" data-act="notify">${ic('send')} Send message</button>
          ${can('admin') ? `<button class="btn" data-act="premium">${ic('star')} Premium</button><button class="btn" data-act="wallet">${ic('wallet')} Wallet</button>` : ''}
          <button class="btn" data-act="usage">${ic('clock')} Reset today's minutes</button>
          <button class="btn ${u.blocked ? '' : 'danger'}" data-act="block">${u.blocked ? 'Unblock' : 'Block'}</button>
          ${can('admin') ? '<button class="btn danger" data-act="delete">Delete</button>' : ''}
        </div>
        <label class="field" style="margin-top:14px"><span>Private note (only admins see this)</span><textarea class="input prose" id="note" rows="2">${esc(u.adminNote)}</textarea></label>
        <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn sm" id="saveNote">Save note</button></div></div>
        <div class="card"><div class="tabs">${Object.entries(tabs).map(([k, v]) => `<div class="tab ${k === tab ? 'active' : ''}" data-tab="${k}">${v}</div>`).join('')}</div><div id="tb">${tabBody[tab]}</div></div>
      </div>`);
    $('#dx').onclick = closeDrawer;
    $$('.tab', $('#drawer')).forEach((t) => (t.onclick = () => openUser(id, t.dataset.tab)));
    $$('[data-call]', $('#drawer')).forEach((r) => (r.onclick = () => openCall(r.dataset.call)));
    $('#saveNote').onclick = (e) => run(e.target, () => api('/users/' + id, { method: 'PATCH', body: { adminNote: $('#note').value } }), 'Note saved');
    const refresh = () => { openUser(id, tab); if ($('#ut')) loadUsers(); };
    $$('[data-act]', $('#drawer')).forEach((b) => (b.onclick = async () => {
      const a = b.dataset.act;
      if (a === 'edit') {
        const v = await promptBox('Edit learner', [
          { name: 'name', label: 'Name', value: u.name },
          { name: 'city', label: 'City', value: u.city || '' },
          { name: 'level', label: 'Level', type: 'select', value: u.level, options: [['beginner', 'Beginner'], ['elementary', 'Elementary'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']] },
          { name: 'tutorId', label: 'Tutor', type: 'select', value: u.tutorId, options: [['ivora', 'Ivora'], ['meera', 'Meera'], ['arjun', 'Arjun'], ['kabir', 'Kabir']] },
          { name: 'dailyGoalMinutes', label: 'Daily goal (minutes)', type: 'select', value: String(u.dailyGoalMinutes), options: [['5', '5'], ['10', '10'], ['15', '15'], ['20', '20'], ['30', '30']] },
        ]);
        if (v) await run(null, () => api('/users/' + id, { method: 'PATCH', body: { ...v, dailyGoalMinutes: Number(v.dailyGoalMinutes) } }), 'Saved').then(refresh);
      }
      if (a === 'notify') {
        const v = await promptBox('Send a message', [
          { name: 'title', label: 'Title', placeholder: 'e.g. We miss you!' },
          { name: 'body', label: 'Message', type: 'textarea' },
          { name: 'link', label: 'Open in app', type: 'select', value: '', options: [['', 'Home'], ['learn', 'Learn'], ['voice', 'Voice chat'], ['vocab', 'My words'], ['wallet', 'Wallet'], ['certificates', 'Certificates'], ['invite', 'Invite friends']] },
        ], 'Send');
        if (v) await run(null, () => api(`/users/${id}/notify`, { body: v }), 'Sent').then(refresh);
      }
      if (a === 'premium') {
        const v = await promptBox('Give Premium', [{ name: 'days', label: 'Days to add (0 removes Premium)', type: 'number', value: 30 }], 'Apply');
        if (v) await run(null, () => api(`/users/${id}/premium`, { body: { days: Number(v.days) } }), 'Premium updated').then(refresh);
      }
      if (a === 'wallet') {
        const v = await promptBox('Wallet credit / debit', [
          { name: 'amount', label: 'Amount in ₹ (negative to deduct)', type: 'number', value: 50 },
          { name: 'note', label: 'Shown to the learner', value: 'Gift from Ivora team' },
        ], 'Apply');
        if (v) await run(null, () => api(`/users/${id}/wallet`, { body: { amount: Number(v.amount), note: v.note } }), 'Wallet updated').then(refresh);
      }
      if (a === 'usage') await run(b, () => api(`/users/${id}/reset-usage`, { body: {} }), 'Today\'s minutes reset');
      if (a === 'block') {
        if (await confirmBox(u.blocked ? 'Unblock learner?' : 'Block learner?', u.blocked ? 'They can use the app again.' : 'They will be signed out and cannot use the app.', u.blocked ? 'Unblock' : 'Block', !u.blocked))
          await run(null, () => api('/users/' + id, { method: 'PATCH', body: { blocked: !u.blocked } }), 'Done').then(refresh);
      }
      if (a === 'delete') {
        if (await confirmBox('Delete this learner?', 'Their profile, calls, progress and words are deleted for good. Payments stay for accounting.', 'Delete', true)) {
          await run(null, () => api('/users/' + id, { method: 'DELETE' }), 'Learner deleted');
          closeDrawer(); if ($('#ut')) loadUsers();
        }
      }
    }));
  }

  // Calls
  const cState = { mode: '', tutor: '', page: 1 };
  VIEWS.calls = async () => {
    $('#page').innerHTML = `<div class="card"><div class="row" style="margin-bottom:14px">
      <select class="input" id="cm" style="width:auto"><option value="">All types</option><option value="talk">Video talk</option><option value="lesson">Video lesson</option><option value="voice">Voice chat</option><option value="help">Ask a doubt</option><option value="onboarding">Welcome call</option></select>
      <select class="input" id="ct" style="width:auto"><option value="">All tutors</option><option>ivora</option><option>meera</option><option>arjun</option><option>kabir</option></select>
      </div><div id="cl"></div></div>`;
    $('#cm').value = cState.mode; $('#ct').value = cState.tutor;
    $('#cm').onchange = (e) => { cState.mode = e.target.value; cState.page = 1; loadCalls(); };
    $('#ct').onchange = (e) => { cState.tutor = e.target.value; cState.page = 1; loadCalls(); };
    await loadCalls();
  };
  async function loadCalls() {
    const d = await api(`/calls?mode=${cState.mode}&tutor=${cState.tutor}&page=${cState.page}`);
    const el = $('#cl');
    el.innerHTML = d.items.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>Learner</th><th>Type</th><th>Topic</th><th>Tutor</th><th>Length</th><th>Score</th><th>Status</th></tr></thead><tbody>
      ${d.items.map((c) => `<tr data-id="${c._id}"><td>${fmtD(c.createdAt)}</td><td>${esc(c.user?.name || '—')}<div class="faint small">+${esc(c.user?.phone || '')}</div></td><td>${esc(c.mode)}${c.audience ? ' · ' + esc(c.audience) : ''}</td><td>${esc(c.scenarioId)}</td><td>${esc(c.tutorId || '')}</td><td>${mins(c.durationSeconds)}</td><td>${c.feedback?.overallScore ?? '—'}</td><td>${pill(c.status)}</td></tr>`).join('')}
      </tbody></table></div>${pager(d)}` : '<div class="empty">No sessions yet.</div>';
    $$('tbody tr', el).forEach((r) => (r.onclick = () => openCall(r.dataset.id)));
    bindPager(el, (p) => { cState.page = p; loadCalls(); });
  }
  async function openCall(id) {
    openDrawer('<div class="loading"><span class="spinner"></span></div>');
    const { call: c } = await api('/calls/' + id);
    const f = c.feedback || {};
    openDrawer(`<header><div class="grow"><h2>${esc(c.scenarioId)} · ${esc(c.mode)}</h2><span class="muted">${esc(c.user?.name || '')} · ${fmtD(c.createdAt)} · ${mins(c.durationSeconds)}</span></div><button class="btn sm" id="dx">${ic('x')}</button></header>
      <div class="body">
        <div class="grid g4">${['overallScore', 'fluencyScore', 'grammarScore', 'confidenceScore'].map((k) => `<div class="card kpi" style="padding:12px"><div><div class="v">${f[k] ?? '—'}</div><div class="l">${k.replace('Score', '')}</div></div></div>`).join('')}</div>
        ${f.summary ? `<div class="card"><h3>Summary</h3><p>${esc(f.summary)}</p>${f.summaryNative ? `<p class="muted">${esc(f.summaryNative)}</p>` : ''}</div>` : ''}
        ${(f.corrections || []).length ? `<div class="card"><h3>Corrections</h3>${f.corrections.map((x) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><s class="muted">${esc(x.original)}</s><div><b>${esc(x.corrected)}</b></div>${x.natural ? `<div style="color:var(--violet)">✨ ${esc(x.natural)}</div>` : ''}<div class="faint small">${esc(x.explanation)}</div></div>`).join('')}</div>` : ''}
        ${f.memory ? `<div class="card"><h3>Tutor memory</h3><p class="muted">${esc(f.memory)}</p></div>` : ''}
        <div class="card"><h3 style="margin-bottom:10px">Transcript</h3><div class="transcript">${(c.transcript || []).map((t) => `<div class="msg ${t.role}"><b>${t.role === 'user' ? 'Learner' : 'Tutor'}</b>${esc(t.text)}</div>`).join('') || '<p class="faint">No transcript.</p>'}</div></div>
      </div>`);
    $('#dx').onclick = closeDrawer;
  }

  // Payments
  VIEWS.payments = async (tab = 'orders', page = 1) => {
    const isOrders = tab === 'orders';
    const d = await api(isOrders ? `/payments?page=${page}` : `/wallet-txns?page=${page}`);
    $('#page').innerHTML = `${isOrders && d.totals ? `<div class="grid g3">${d.totals.map((t) => `<div class="card kpi"><div class="ic">${ic('money')}</div><div><div class="v">${fmtR(t.amount)}</div><div class="l">${t.purpose === 'plan' ? 'Premium plans' : 'Wallet top-ups'} · ${fmtN(t.count)} paid</div></div></div>`).join('') || '<div class="card muted">No paid orders yet.</div>'}</div>` : ''}
      <div class="card"><div class="tabs"><div class="tab ${isOrders ? 'active' : ''}" data-t="orders">Razorpay orders</div><div class="tab ${!isOrders ? 'active' : ''}" data-t="wallet">Wallet ledger</div></div>
      ${d.items.length ? `<div class="tablewrap"><table><thead><tr>${isOrders ? '<th>When</th><th>Learner</th><th>For</th><th>Amount</th><th>Order</th><th>Status</th>' : '<th>When</th><th>Learner</th><th>What</th><th>Amount</th><th>Balance after</th>'}</tr></thead><tbody>
        ${d.items.map((x) => isOrders
          ? `<tr><td>${fmtD(x.createdAt)}</td><td>${esc(x.user?.name || '—')}<div class="faint small">+${esc(x.user?.phone || '')}</div></td><td>${esc(x.purpose)} ${esc(x.planId || '')}</td><td>${fmtR(x.amount / 100)}</td><td><code class="small">${esc(x.orderId)}</code></td><td>${pill(x.status)}</td></tr>`
          : `<tr><td>${fmtD(x.createdAt)}</td><td>${esc(x.user?.name || '—')}</td><td class="wrap">${esc(x.title)}</td><td style="color:${x.type === 'credit' ? 'var(--green)' : 'var(--red)'}">${x.type === 'credit' ? '+' : '−'}${fmtR(x.amount / 100)}</td><td>${fmtR(x.balanceAfter / 100)}</td></tr>`).join('')}
      </tbody></table></div>${pager(d)}` : '<div class="empty">Nothing here yet.</div>'}</div>`;
    $$('[data-t]').forEach((t) => (t.onclick = () => VIEWS.payments(t.dataset.t)));
    bindPager($('#page'), (p) => VIEWS.payments(tab, p));
  };

  // Learning
  VIEWS.learning = async () => {
    const d = await api('/curriculum');
    $('#page').innerHTML = `<div class="banner info">${ic('book')}<div>Lesson content (phrases, grammar tip and 8 quiz types — choice, fill-the-blank, translate, listening, word order, match the pairs, speaking) is written by AI once per lesson and language, then cached. You can view, edit or regenerate it here.</div></div>
      <div class="tree">${d.levels.map((lv, i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(lv.title)} <span class="muted small">· ${lv.units.reduce((s, u) => s + u.lessons.length, 0)} lessons</span></summary>
        ${lv.units.map((u) => `<div style="margin:12px 0 4px"><b>${esc(u.emoji)} ${esc(u.title)}</b> <span class="muted small">📍 ${esc(u.area)}</span></div>
          <div class="lesson-row faint small"><span></span><span>Lesson</span><span class="hide-m">Started</span><span class="hide-m">Completed</span><span class="hide-m">Avg score</span><span></span></div>
          ${u.lessons.map((l) => `<div class="lesson-row"><span>${esc(l.emoji)}</span><span><b>${esc(l.title)}</b><div class="faint small">${esc(l.place)} · ${esc(l.grammar)} · content: ${l.languages.length ? esc(l.languages.join(', ')) : 'not generated yet'}</div></span><span class="hide-m num">${fmtN(l.started)}</span><span class="hide-m num">${fmtN(l.completed)}</span><span class="hide-m num">${l.avgScore}%</span><span><button class="btn sm" data-lesson="${l.id}" data-title="${esc(l.title)}">Content</button></span></div>`).join('')}`).join('')}
      </details>`).join('')}</div>`;
    $$('[data-lesson]').forEach((b) => (b.onclick = () => openLesson(b.dataset.lesson, b.dataset.title)));
  };
  async function openLesson(id, title, lang = 'Hindi') {
    openDrawer(`<header><div class="grow"><h2>${esc(title)}</h2><span class="muted">Lesson ${esc(id)} · ${esc(lang)}</span></div><button class="btn sm" id="dx">${ic('x')}</button></header><div class="body"><div class="loading"><span class="spinner"></span><p class="muted">Loading (first time it is written by AI — takes ~20s)</p></div></div>`);
    $('#dx').onclick = closeDrawer;
    let r;
    try { r = await api(`/lessons/${id}/content?lang=${encodeURIComponent(lang)}`); }
    catch (e) { $('#drawer .body').innerHTML = `<div class="banner bad">${esc(e.message)}</div>`; return; }
    const c = r.content;
    const qLabel = { mcq: 'Choice', fill: 'Fill the blank', translate: 'Translate', listen: 'Listening', order: 'Word order', match: 'Match pairs', speak: 'Speaking' };
    $('#drawer .body').innerHTML = `
      <div class="row"><label class="field grow"><span>Learner's language</span><select class="input" id="lg">${['Hindi', 'Marathi', 'Bengali', 'Tamil', 'Telugu', 'Gujarati', 'Punjabi', 'Kannada', 'Malayalam', 'Urdu'].map((x) => `<option ${x === lang ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        ${can('editor') ? '<button class="btn" id="regen" style="align-self:end">Regenerate with AI</button>' : ''}</div>
      <div class="card"><h3>Intro</h3><p>${esc(c.intro)}</p><p class="muted">${esc(c.introNative)}</p></div>
      <div class="card"><h3>Phrases</h3>${c.phrases.map((p) => `<div style="padding:6px 0;border-bottom:1px solid var(--line)"><b>${esc(p.en)}</b> — <span class="muted">${esc(p.native)}</span><div class="faint small">${esc(p.example)}</div></div>`).join('')}</div>
      <div class="card"><h3>Grammar: ${esc(c.grammar?.title)}</h3><p class="muted">${esc(c.grammar?.explanation)}</p></div>
      <div class="card"><h3>Quiz (${c.quiz.length})</h3>${c.quiz.map((q, i) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="pill info">${qLabel[q.type] || q.type}</span> <b>${i + 1}. ${esc(q.question || q.text || '')}</b>
        ${q.options ? `<ol style="margin:6px 0 0 18px">${q.options.map((o, j) => `<li ${j === q.answer ? 'style="color:var(--green);font-weight:600"' : ''}>${esc(o)}</li>`).join('')}</ol>` : ''}
        ${q.sentence ? `<div class="muted">✔ ${esc(q.sentence)}</div>` : ''}${q.pairs ? `<div class="muted">${q.pairs.map((p) => `${esc(p.en)} = ${esc(p.native)}`).join(' · ')}</div>` : ''}${q.text && q.type === 'speak' ? '' : ''}</div>`).join('')}</div>
      ${can('editor') ? `<div class="card"><h3>Edit as JSON</h3><p class="muted small">Advanced: change any text, options or answers and save. Learners see it immediately.</p><textarea class="input" id="lj" rows="16">${esc(JSON.stringify(c, null, 2))}</textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn primary" id="ls">Save content</button></div></div>` : ''}`;
    $('#lg').onchange = (e) => openLesson(id, title, e.target.value);
    if ($('#regen')) $('#regen').onclick = async (e) => {
      if (await confirmBox('Regenerate this lesson?', 'AI writes fresh phrases and quiz for this language. The current version is replaced.', 'Regenerate'))
        await run(e.target, () => api(`/lessons/${id}/regenerate`, { body: { lang } }), 'New content ready').then(() => openLesson(id, title, lang));
    };
    if ($('#ls')) $('#ls').onclick = async (e) => {
      let content;
      try { content = JSON.parse($('#lj').value); } catch { return toast('That is not valid JSON', true); }
      await run(e.target, () => api(`/lessons/${id}/content`, { method: 'PUT', body: { lang, content } }), 'Saved').then(() => openLesson(id, title, lang));
    };
  }

  // Certificates
  VIEWS.certificates = async (q = '', page = 1) => {
    const d = await api(`/certificates?q=${encodeURIComponent(q)}&page=${page}`);
    $('#page').innerHTML = `<div class="card"><div class="row" style="margin-bottom:14px"><input class="input grow" id="cq" placeholder="Search by code or learner name" value="${esc(q)}"></div>
      ${d.items.length ? `<div class="tablewrap"><table><thead><tr><th>Code</th><th>Learner</th><th>Certificate</th><th>Score</th><th>Issued</th><th>Status</th><th></th></tr></thead><tbody>
      ${d.items.map((c) => `<tr><td><code>${esc(c.code)}</code></td><td>${esc(c.learnerName || c.user?.name || '—')}</td><td>${esc(c.title)}<div class="faint small">${esc(c.levelTitle || '')}</div></td><td>${c.averageScore}%</td><td>${fmtDay(c.issuedAt)}</td><td>${c.revoked ? pill('revoked') : pill('ok')}</td>
        <td><a class="btn sm" target="_blank" href="${esc(d.publicBase || '')}/certificates/${esc(c.code)}">View</a> ${can('admin') ? `<button class="btn sm ${c.revoked ? '' : 'danger'}" data-rv="${esc(c.code)}" data-on="${c.revoked ? 0 : 1}">${c.revoked ? 'Restore' : 'Revoke'}</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>${pager(d)}` : '<div class="empty">No certificates yet. Learners earn one by finishing all 4 lessons of a unit.</div>'}</div>`;
    let t;
    $('#cq').oninput = (e) => { clearTimeout(t); t = setTimeout(() => VIEWS.certificates(e.target.value), 350); };
    $$('[data-rv]').forEach((b) => (b.onclick = async (e) => {
      e.stopPropagation();
      const on = b.dataset.on === '1';
      if (on && !(await confirmBox('Revoke certificate?', 'The public verification page will show it as revoked.', 'Revoke', true))) return;
      await run(b, () => api(`/certificates/${b.dataset.rv}/revoke`, { body: { revoke: on } }), on ? 'Revoked' : 'Restored');
      VIEWS.certificates(q, page);
    }));
    bindPager($('#page'), (p) => VIEWS.certificates(q, p));
  };

  // Notifications
  VIEWS.notifications = async () => {
    const [h, fb] = await Promise.all([api('/broadcasts'), api('/firebase')]);
    $('#page').innerHTML = `${!fb.enabled ? `<div class="banner">${ic('flame')}<div>Push is off — messages still go to every learner's in-app inbox. <a href="#/firebase">Set up Firebase</a> to send phone notifications with sound.</div></div>` : ''}
      <div class="grid g2">
      <div class="card"><header><h2>New message</h2></header><form class="form" id="bf">
        <label class="field"><span>Title</span><input class="input" name="title" maxlength="80" required placeholder="e.g. New: Voice chat for kids 🎉"></label>
        <label class="field"><span>Message</span><textarea class="input prose" name="body" maxlength="300" rows="3" placeholder="One or two short lines"></textarea></label>
        <div class="form cols">
          <label class="field"><span>Send to</span><select class="input" name="segment" id="seg"><option value="all">Everyone</option><option value="free">Free learners</option><option value="premium">Premium members</option><option value="inactive7">Inactive for 7+ days</option><option value="new7">Joined in last 7 days</option><option value="not_onboarded">Didn't finish setup</option><option value="city">One city…</option></select></label>
          <label class="field"><span>Opens</span><select class="input" name="link"><option value="">Home</option><option value="learn">Learn</option><option value="voice">Voice chat</option><option value="vocab">My words</option><option value="wallet">Wallet</option><option value="invite">Invite friends</option><option value="certificates">Certificates</option><option value="leaderboard">Leaderboard</option></select></label>
        </div>
        <label class="field" id="cityF" style="display:none"><span>City</span><input class="input" name="city" placeholder="e.g. Jaipur"></label>
        <div class="row"><span class="muted grow" id="reach">—</span><button type="button" class="btn" id="pv">Check reach</button><button class="btn grad">${ic('send')} Send</button></div>
      </form></div>
      <div class="card"><header><h2>Phone preview</h2></header>
        <div style="background:#f0f2fa;border-radius:18px;padding:16px"><div style="background:#fff;border-radius:14px;padding:12px 14px;box-shadow:var(--shadow);display:flex;gap:10px">
          <img src="logo.webp" style="width:34px;height:34px;border-radius:8px"><div><b id="pvT">Title</b><div class="muted" id="pvB">Message</div></div></div></div>
        <p class="faint small" style="margin-top:10px">Plays the notification sound on Android & iOS. Also saved in the learner's in-app inbox.</p></div>
      </div>
      <div class="card"><header><h2>Sent</h2></header>${h.items.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>Title</th><th>To</th><th>Recipients</th><th>Push sent</th><th>Status</th><th>By</th></tr></thead><tbody>
        ${h.items.map((b) => `<tr><td>${fmtD(b.createdAt)}</td><td class="wrap"><b>${esc(b.title)}</b><div class="muted small">${esc(b.body)}</div></td><td>${esc(b.segment)}${b.city ? ' · ' + esc(b.city) : ''}</td><td>${fmtN(b.recipients)}</td><td>${fmtN(b.pushSent)}${b.pushFailed ? ` <span class="faint">(${b.pushFailed} failed)</span>` : ''}</td><td>${pill(b.status)}</td><td class="small">${esc(b.createdBy)}</td></tr>`).join('')}
      </tbody></table></div>` : '<p class="faint">Nothing sent yet.</p>'}</div>`;
    const f = $('#bf');
    f.oninput = () => { $('#pvT').textContent = f.title.value || 'Title'; $('#pvB').textContent = f.body.value || 'Message'; $('#cityF').style.display = f.segment.value === 'city' ? '' : 'none'; };
    $('#pv').onclick = (e) => run(e.target, async () => { const r = await api('/broadcast/preview', { body: { segment: f.segment.value, city: f.city.value } }); $('#reach').textContent = `${fmtN(r.users)} learners · ${fmtN(r.withPush)} with push`; });
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (!can('editor')) return toast('Needs editor access', true);
      if (!(await confirmBox('Send this message?', `“${f.title.value}” goes to: ${f.segment.options[f.segment.selectedIndex].text}.`, 'Send now'))) return;
      await run(e.submitter, () => api('/broadcast', { body: Object.fromEntries(new FormData(f)) }), 'Sending… it appears below in a moment');
      setTimeout(route, 1500);
    };
  };

  // Settings helpers
  let S = null;
  async function loadSettings() { S = await api('/settings'); return S; }
  async function saveSettings(btn, patch, msg = 'Saved — live in the app within 30 seconds') {
    await run(btn, async () => { const r = await api('/settings', { method: 'PUT', body: { settings: patch } }); S.settings = r.settings; }, msg);
  }
  const tog = (name, on) => `<label class="toggle"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span></span></label>`;
  const readOnly = () => (!can('admin') ? '<div class="banner info">You can view these settings. Changing them needs admin access.</div>' : '');

  // Tutors & AI
  VIEWS.tutors = async () => {
    await loadSettings();
    const s = S.settings;
    const voicesF = [['en-IN-NeerjaNeural', 'Neerja (Indian, female)'], ['en-IN-AashiNeural', 'Aashi (Indian, female)'], ['en-IN-AnanyaNeural', 'Ananya (Indian, female)'], ['en-IN-KavyaNeural', 'Kavya (Indian, female)']];
    const voicesM = [['en-IN-PrabhatNeural', 'Prabhat (Indian, male)'], ['en-IN-AaravNeural', 'Aarav (Indian, male)'], ['en-IN-KunalNeural', 'Kunal (Indian, male)'], ['en-IN-RehaanNeural', 'Rehaan (Indian, male)']];
    const oaVoices = ['marin', 'cedar', 'coral', 'shimmer', 'verse', 'sage', 'alloy', 'ash', 'ballad', 'echo'];
    $('#page').innerHTML = `${readOnly()}
      <div class="card"><header><h2>Talking face for video calls</h2></header>
        <div class="setting"><div class="t"><b>Default face service</b><small>Simli lip-syncs to the AI's own voice (fastest). D-ID speaks the tutor's reply with a Microsoft Indian-English voice. Each tutor can override this below. If the chosen one has no key, the app automatically uses the other.</small></div>
          <select class="input" id="defProv" style="width:180px"><option value="simli">Simli</option><option value="did">D-ID</option></select></div>
        <div class="row small muted">Keys in .env: Simli ${pill(S.env.SIMLI_API_KEY ? 'ok' : 'not_configured')} · D-ID ${pill(S.env.DID_API_KEY ? 'ok' : 'not_configured')} · D-ID female agent ${pill(S.env.DID_AGENT_ID_FEMALE ? 'ok' : 'not_configured')} · D-ID male agent ${pill(S.env.DID_AGENT_ID_MALE ? 'ok' : 'not_configured')}</div>
      </div>
      <div class="grid g2">${S.tutors.map((t) => `<div class="card" data-tutor="${t.id}">
        <div class="tutor-card"><img src="/static/tutors/${t.id}.webp" alt=""><div class="form">
          <div class="row"><h2 class="grow">${esc(t.name)}</h2><span class="pill">${t.gender}</span>${pill(t.provider)}${tog('enabled', t.enabled !== false)}</div>
          <label class="field"><span>Name</span><input class="input" name="name" value="${esc(t.name)}"></label>
        </div></div>
        <div class="form" style="margin-top:12px">
          <label class="field"><span>Tagline (shown in the app)</span><input class="input" name="tagline" value="${esc(t.tagline)}"></label>
          <label class="field"><span>Teaching style (how the AI behaves)</span><textarea class="input prose" name="style" rows="2">${esc(t.style)}</textarea></label>
          <div class="form cols">
            <label class="field"><span>Face service</span><select class="input" name="provider"><option value="">App default</option><option value="simli">Simli</option><option value="did">D-ID</option></select></label>
            <label class="field"><span>AI voice (Simli / voice chat)</span><select class="input" name="voice">${oaVoices.map((v) => `<option ${v === t.voice ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
            <label class="field"><span>Simli face ID</span><input class="input" name="simliFaceId" value="${esc(t.simliFaceId || '')}" placeholder="from Simli dashboard"></label>
            <label class="field"><span>D-ID agent ID</span><input class="input" name="didAgentId" value="${esc(t.didAgentId || '')}" placeholder="from D-ID Studio"></label>
            <label class="field"><span>D-ID voice</span><select class="input" name="didVoice">${(t.gender === 'male' ? voicesM.concat(voicesF) : voicesF.concat(voicesM)).map(([v, l]) => `<option value="${v}" ${v === t.didVoice ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          </div>
          ${can('admin') ? '<div class="row" style="justify-content:flex-end"><button class="btn primary" data-save-tutor>Save tutor</button></div>' : ''}
        </div></div>`).join('')}</div>
      <div class="card"><header><h2>AI brain & accent</h2></header><form class="form" id="aiF">
        <label class="field"><span>Accent & speaking style (added to every tutor)</span><textarea class="input prose" name="accent" rows="2">${esc(s.ai.accent)}</textarea></label>
        <label class="field"><span>Extra rules for all tutors (optional)</span><textarea class="input prose" name="extraRules" rows="2" placeholder="e.g. Always praise the learner's effort first.">${esc(s.ai.extraRules)}</textarea></label>
        <div class="form cols">
          <label class="field"><span>Realtime model</span><input class="input" name="realtimeModel" value="${esc(s.ai.realtimeModel)}"></label>
          <label class="field"><span>Feedback & lessons model</span><input class="input" name="feedbackModel" value="${esc(s.ai.feedbackModel)}"></label>
          <label class="field"><span>Speech-to-text model</span><input class="input" name="transcribeModel" value="${esc(s.ai.transcribeModel)}"></label>
          <label class="field"><span>How quickly the tutor replies</span><select class="input" name="eagerness"><option value="high">Fast (recommended)</option><option value="medium">Balanced</option><option value="low">Patient — waits longer</option><option value="auto">Auto</option></select></label>
        </div>
        ${can('admin') ? '<div class="row" style="justify-content:flex-end"><button class="btn primary">Save AI settings</button></div>' : ''}</form></div>
      <div class="card"><header><h2>Voice chat modes</h2><span class="muted small">Kids, homemakers, students, office, everyday</span></header>
        <div class="grid g3">${S.audiences.map((a) => `<div style="padding:10px;border:1px solid var(--line);border-radius:12px"><b>${esc(a.emoji)} ${esc(a.title)}</b><div class="muted small">${esc(a.subtitle)}</div><div class="faint small" style="margin-top:6px">${a.starters.map(esc).join(' · ')}</div></div>`).join('')}</div></div>`;
    $('#defProv').value = s.avatar.provider;
    $('#aiF').eagerness.value = s.ai.eagerness;
    S.tutors.forEach((t) => { const card = $(`[data-tutor="${t.id}"]`); card.querySelector('[name=provider]').value = (s.tutors?.[t.id]?.provider) || ''; });
    $('#defProv').onchange = (e) => can('admin') && saveSettings(null, { avatar: { provider: e.target.value } });
    $$('[data-save-tutor]').forEach((b) => (b.onclick = () => {
      const card = b.closest('[data-tutor]');
      const v = {};
      $$('[name]', card).forEach((el) => (v[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim()));
      saveSettings(b, { tutors: { [card.dataset.tutor]: v } }).then(() => VIEWS.tutors());
    }));
    $('#aiF').onsubmit = (e) => { e.preventDefault(); saveSettings(e.submitter, { ai: Object.fromEntries(new FormData(e.target)) }); };
  };

  // Plans & limits
  VIEWS.plans = async () => {
    await loadSettings();
    const s = S.settings;
    const planRow = (p, i) => `<tr data-i="${i}"><td><input class="input" name="id" value="${esc(p.id)}" style="width:110px"></td><td><input class="input" name="title" value="${esc(p.title)}"></td><td><input class="input" name="price" type="number" value="${p.price}" style="width:100px"></td><td><input class="input" name="days" type="number" value="${p.days}" style="width:90px"></td><td><input class="input" name="note" value="${esc(p.note || '')}"></td><td><input class="input" name="badge" value="${esc(p.badge || '')}" style="width:120px"></td><td>${tog('active', p.active !== false)}</td><td><button class="btn sm danger" data-del>✕</button></td></tr>`;
    $('#page').innerHTML = `${readOnly()}
      <div class="card"><header><h2>Premium plans</h2><button class="btn sm" id="addPlan">+ Add plan</button></header>
        <div class="tablewrap"><table id="pt2"><thead><tr><th>ID</th><th>Title</th><th>Price ₹</th><th>Days</th><th>Note</th><th>Badge</th><th>On</th><th></th></tr></thead><tbody>${s.plans.map(planRow).join('')}</tbody></table></div>
        ${can('admin') ? '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" id="savePlans">Save plans</button></div>' : ''}</div>
      <div class="grid g2">
        <div class="card"><header><h2>Daily talk-time</h2></header><form class="form" id="limF">
          <label class="field"><span>Free learners — minutes per day</span><input class="input" type="number" name="freeDailyMinutes" value="${s.limits.freeDailyMinutes}"></label>
          <label class="field"><span>Premium — minutes per day</span><input class="input" type="number" name="premiumDailyMinutes" value="${s.limits.premiumDailyMinutes}"></label>
          <label class="field"><span>Longest single call (seconds)</span><input class="input" type="number" name="maxCallSeconds" value="${s.limits.maxCallSeconds}"></label>
          <label class="field"><span>Free welcome call (seconds)</span><input class="input" type="number" name="welcomeCallSeconds" value="${s.limits.welcomeCallSeconds}"></label>
          ${can('admin') ? '<button class="btn primary">Save limits</button>' : ''}</form></div>
        <div class="card"><header><h2>Wallet & referrals</h2></header><form class="form" id="refF">
          <label class="field"><span>Wallet top-up buttons (₹, comma separated)</span><input class="input" name="topups" value="${esc(s.topups.join(', '))}"></label>
          <label class="field"><span>Friend gets (₹) when they use an invite code</span><input class="input" type="number" name="friendBonus" value="${s.referral.friendBonus}"></label>
          <label class="field"><span>Inviter gets (₹) after friend's first practice</span><input class="input" type="number" name="inviterBonus" value="${s.referral.inviterBonus}"></label>
          ${can('admin') ? '<button class="btn primary">Save</button>' : ''}</form></div>
      </div>`;
    const tb = $('#pt2 tbody');
    const bindDel = () => $$('[data-del]', tb).forEach((b) => (b.onclick = () => b.closest('tr').remove()));
    bindDel();
    $('#addPlan').onclick = () => { tb.insertAdjacentHTML('beforeend', planRow({ id: 'new', title: 'New plan', price: 99, days: 7, active: true }, tb.children.length)); bindDel(); };
    if ($('#savePlans')) $('#savePlans').onclick = (e) => {
      const plans = $$('tr', tb).map((r) => ({ id: r.querySelector('[name=id]').value.trim(), title: r.querySelector('[name=title]').value.trim(), price: Number(r.querySelector('[name=price]').value), days: Number(r.querySelector('[name=days]').value), note: r.querySelector('[name=note]').value.trim(), badge: r.querySelector('[name=badge]').value.trim(), active: r.querySelector('[name=active]').checked }));
      if (plans.some((p) => !p.id || p.price <= 0 || p.days <= 0)) return toast('Every plan needs an ID, a price and days', true);
      saveSettings(e.target, { plans });
    };
    $('#limF').onsubmit = (e) => { e.preventDefault(); saveSettings(e.submitter, { limits: Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, Number(v)])) }); };
    $('#refF').onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      saveSettings(e.submitter, { topups: f.topups.value.split(',').map((x) => Number(x.trim())).filter((x) => x > 0), referral: { friendBonus: Number(f.friendBonus.value), inviterBonus: Number(f.inviterBonus.value) } });
    };
  };

  // App settings
  VIEWS.settings = async () => {
    await loadSettings();
    const s = S.settings;
    const F = { videoCall: 'Video calls with tutors', voiceChat: 'Voice chat (ChatGPT style)', lessons: 'Lessons & quizzes', leaderboard: 'Weekly leaderboard', referral: 'Invite friends', payments: 'Premium payments (Razorpay)', wallet: 'Wallet' };
    $('#page').innerHTML = `${readOnly()}
      <div class="card"><header><h2>Maintenance & announcement</h2></header><form class="form" id="appF">
        <div class="setting"><div class="t"><b>Maintenance mode</b><small>Learners see the message below instead of the app's features. Admin console keeps working.</small></div>${tog('maintenance', s.app.maintenance)}</div>
        <label class="field"><span>Maintenance message</span><input class="input" name="maintenanceMessage" value="${esc(s.app.maintenanceMessage)}"></label>
        <label class="field"><span>Announcement banner on Home (empty = none)</span><input class="input" name="announcement" value="${esc(s.app.announcement)}" placeholder="e.g. 🎉 Diwali offer: 40% off yearly plan"></label>
        <div class="form cols">
          <label class="field"><span>App name</span><input class="input" name="name" value="${esc(s.app.name)}"></label>
          <label class="field"><span>Minimum app version (older apps are asked to update)</span><input class="input" name="minAppVersion" value="${esc(s.app.minAppVersion)}"></label>
          <label class="field"><span>Support email</span><input class="input" name="supportEmail" value="${esc(s.app.supportEmail)}"></label>
          <label class="field"><span>Support phone / WhatsApp</span><input class="input" name="supportPhone" value="${esc(s.app.supportPhone)}"></label>
          <label class="field"><span>Privacy policy URL</span><input class="input" name="privacyUrl" value="${esc(s.app.privacyUrl)}"></label>
          <label class="field"><span>Terms URL</span><input class="input" name="termsUrl" value="${esc(s.app.termsUrl)}"></label>
          <label class="field"><span>App download link (used in invites)</span><input class="input" name="downloadUrl" value="${esc(s.app.downloadUrl)}"></label>
        </div>
        ${can('admin') ? '<div class="row" style="justify-content:flex-end"><button class="btn primary">Save</button></div>' : ''}</form></div>
      <div class="grid g2">
        <div class="card"><header><h2>Features</h2></header><form id="featF">${Object.entries(F).map(([k, l]) => `<div class="setting"><div class="t"><b>${l}</b></div>${tog(k, s.features[k] !== false)}</div>`).join('')}</form></div>
        <div class="card"><header><h2>Daily reminders</h2></header><form class="form" id="remF">
          <div class="setting"><div class="t"><b>Send daily practice reminders</b><small>At each learner's chosen time (IST), only if they haven't practised.</small></div>${tog('enabled', s.reminders.enabled)}</div>
          <label class="field"><span>Default reminder hour for new learners (0–23)</span><input class="input" type="number" min="0" max="23" name="defaultHour" value="${s.reminders.defaultHour}"></label>
          ${can('admin') ? '<button class="btn primary">Save</button>' : ''}</form>
          ${can('owner') ? '<hr style="border:0;border-top:1px solid var(--line);margin:16px 0"><button class="btn danger" id="resetAll">Reset all settings to .env defaults</button>' : ''}</div>
      </div>`;
    $('#appF').onsubmit = (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      v.maintenance = e.target.maintenance.checked;
      saveSettings(e.submitter, { app: v });
    };
    $$('#featF input').forEach((i) => (i.onchange = () => can('admin') ? saveSettings(null, { features: { [i.name]: i.checked } }) : toast('Needs admin access', true)));
    $('#remF').onsubmit = (e) => { e.preventDefault(); saveSettings(e.submitter, { reminders: { enabled: e.target.enabled.checked, defaultHour: Number(e.target.defaultHour.value) } }); };
    if ($('#resetAll')) $('#resetAll').onclick = async (e) => {
      if (await confirmBox('Reset everything?', 'All changes made in this console (plans, tutors, limits, features…) go back to the .env defaults.', 'Reset', true))
        await run(e.target, () => api('/settings/reset', { body: {} }), 'Reset done').then(route);
    };
  };

  // Firebase
  VIEWS.firebase = async () => {
    const fb = await api('/firebase');
    $('#page').innerHTML = `
      <div class="card"><header><h2>Status</h2></header><div class="row">${pill(fb.enabled ? 'ok' : 'not_configured')}${fb.projectId ? `<span>Project <b>${esc(fb.projectId)}</b></span>` : ''}${fb.error ? `<span class="muted">${esc(fb.error)}</span>` : ''}</div></div>
      <div class="grid g2">
        <div class="card"><header><h2>1 · Server: service-account JSON</h2></header>
          <p class="muted">Firebase console → Project settings → Service accounts → <b>Generate new private key</b>. Upload that .json here — push turns on instantly, no redeploy. (Or put it in GitHub secret <code>FIREBASE_SERVICE_ACCOUNT</code>.)</p>
          ${can('owner') ? `<input type="file" id="saFile" accept=".json,application/json" class="input">
          <details style="margin-top:10px"><summary class="muted">…or paste the JSON</summary><textarea class="input" id="saText" rows="6" placeholder='{"type":"service_account", ...}'></textarea></details>
          <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" id="saSave">Turn on push</button></div>` : '<div class="banner info">Only the owner can change Firebase credentials.</div>'}
        </div>
        <div class="card"><header><h2>2 · App: google-services.json</h2></header>
          <p class="muted">Firebase console → Add app → Android, package <code>com.ivoraai.ivora_ai</code> → download <b>google-services.json</b>. Paste its full text into GitHub secret <code>GOOGLE_SERVICES_JSON</code>; the next APK build includes it automatically.</p>
          <p class="muted">Learners must open the new app once to register their phone for push.</p></div>
      </div>
      <div class="card"><header><h2>Send a test push</h2></header><div class="row"><input class="input grow" id="tu" placeholder="Learner ID (open a learner → copy from the address of their row or the export)"><button class="btn" id="tp">${ic('send')} Send test</button></div></div>`;
    if ($('#saSave')) $('#saSave').onclick = async (e) => {
      let txt = $('#saText').value.trim();
      const file = $('#saFile').files[0];
      if (file) txt = await file.text();
      if (!txt) return toast('Choose the .json file first', true);
      await run(e.target, () => api('/firebase', { body: { serviceAccount: txt } }), 'Push notifications are on').then(route);
    };
    $('#tp').onclick = (e) => run(e.target, async () => { const r = await api('/firebase/test', { body: { userId: $('#tu').value.trim() } }); toast(`Sent to ${r.sent} device(s)`); });
  };

  // System
  VIEWS.system = async (deep = false) => {
    const d = await api('/system' + (deep ? '?deep=1' : ''));
    $('#pa').innerHTML = `<button class="btn" id="dc">${ic('pulse')} Live check of AI accounts</button>`;
    $('#dc').onclick = () => VIEWS.system(true);
    const p = d.providers;
    const why = { no_credits: 'Account has no credits — add billing', invalid_key: 'API key is wrong or revoked', not_configured: 'No key in .env', invalid_agent: 'Agent ID not found', invalid_face_id: 'Face ID not found', unreachable: 'Server could not reach it' };
    const row = (name, st, help) => `<div class="setting"><div class="t"><b>${name}</b><small>${esc(why[st] || help || '')}</small></div>${pill(st)}</div>`;
    $('#page').innerHTML = `<div class="grid g2">
      <div class="card"><header><h2>AI & services</h2><span class="muted small">${deep ? 'live check' : 'from recent calls'}</span></header>
        ${row('OpenAI (brain, voice, feedback)', p.openai)}${row('Simli (video face)', p.simli)}${row('D-ID (video face)', p.did || 'not_configured')}
        ${row('Firebase push', d.firebase.enabled ? 'ok' : 'not_configured', d.firebase.error)}${row('Redis cache', d.redis)}${row('MongoDB', d.db ? 'ok' : 'error')}</div>
      <div class="card"><header><h2>Keys in .env</h2></header>${Object.entries(d.env).map(([k, v]) => `<div class="setting"><div class="t"><code>${k}</code></div>${typeof v === 'boolean' ? (k === 'OTP_DEV_MODE' ? pill(v ? 'warn' : 'ok') : pill(v ? 'ok' : 'not_configured')) : `<span class="muted small">${esc(v || '—')}</span>`}</div>`).join('')}
        <p class="faint small">Keys live only on the server (.env, written from GitHub Secrets on deploy). They are never shown here.</p></div>
      </div>
      <div class="card"><header><h2>Server</h2></header><dl class="kv"><dt>Version</dt><dd>${esc(d.version)}</dd><dt>Uptime</dt><dd>${Math.floor(d.uptime / 3600)}h ${Math.floor((d.uptime % 3600) / 60)}m</dd><dt>Memory</dt><dd>${d.memoryMb} MB</dd><dt>Node</dt><dd>${esc(d.node)}</dd></dl>
        ${can('admin') ? `<div class="row" style="margin-top:14px"><button class="btn" id="rr">${ic('bell')} Run reminders now</button></div>` : ''}</div>`;
    if ($('#rr')) $('#rr').onclick = (e) => run(e.target, async () => { const r = await api('/system/run-reminders', { body: {} }); toast(`${r.sent} reminders sent`); });
  };

  // Admins
  VIEWS.admins = async () => {
    const d = await api('/admins');
    $('#pa').innerHTML = `<button class="btn primary" id="na">+ Add admin</button>`;
    const roleHelp = { owner: 'Everything + manage admins & Firebase', admin: 'Everything except admins', editor: 'Lessons, certificates view, notifications', support: 'Learners: view, message, block' };
    $('#page').innerHTML = `<div class="card"><div class="tablewrap"><table><thead><tr><th>Admin</th><th>Role</th><th>Status</th><th>Last login</th><th></th></tr></thead><tbody>
      ${d.items.map((a) => `<tr><td><b>${esc(a.name || '—')}</b><div class="faint small">${esc(a.email)}</div></td><td>${pill(a.role)}<div class="faint small">${roleHelp[a.role]}</div></td><td>${a.active ? pill('active') : pill('blocked')}</td><td>${fmtD(a.lastLoginAt)}</td>
        <td>${a.id !== me.id ? `<button class="btn sm" data-ed="${a.id}">Edit</button> <button class="btn sm danger" data-rm="${a.id}">Remove</button>` : '<span class="faint">you</span>'}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    $('#na').onclick = async () => {
      const v = await promptBox('Add admin', [
        { name: 'name', label: 'Name' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'password', label: 'Temporary password (8+)', type: 'password' },
        { name: 'role', label: 'Role', type: 'select', value: 'support', options: Object.entries(roleHelp).map(([k, v]) => [k, `${k} — ${v}`]) },
      ], 'Create');
      if (v) await run(null, () => api('/admins', { body: v }), 'Admin added').then(route);
    };
    $$('[data-ed]').forEach((b) => (b.onclick = async () => {
      const a = d.items.find((x) => x.id === b.dataset.ed);
      const v = await promptBox('Edit admin', [
        { name: 'name', label: 'Name', value: a.name },
        { name: 'role', label: 'Role', type: 'select', value: a.role, options: Object.keys(roleHelp).map((k) => [k, k]) },
        { name: 'active', label: 'Access', type: 'select', value: a.active ? '1' : '0', options: [['1', 'Active'], ['0', 'Disabled']] },
        { name: 'password', label: 'New password (leave empty to keep)', type: 'password' },
      ]);
      if (v) await run(null, () => api('/admins/' + a.id, { method: 'PATCH', body: { name: v.name, role: v.role, active: v.active === '1', ...(v.password ? { password: v.password } : {}) } }), 'Saved').then(route);
    }));
    $$('[data-rm]').forEach((b) => (b.onclick = async () => {
      if (await confirmBox('Remove admin?', 'They lose access immediately.', 'Remove', true)) await run(b, () => api('/admins/' + b.dataset.rm, { method: 'DELETE' }), 'Removed').then(route);
    }));
  };

  // Audit
  VIEWS.audit = async (page = 1) => {
    const d = await api('/audit?page=' + page);
    $('#page').innerHTML = `<div class="card">${d.items.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th><th>IP</th></tr></thead><tbody>
      ${d.items.map((a) => `<tr><td>${fmtD(a.createdAt)}</td><td>${esc(a.adminEmail)}</td><td><span class="pill info">${esc(a.action)}</span></td><td class="small">${esc(a.target)}</td><td class="wrap small muted" style="max-width:360px">${esc(a.details ? JSON.stringify(a.details).slice(0, 200) : '')}</td><td class="small faint">${esc(a.ip || '')}</td></tr>`).join('')}
    </tbody></table></div>${pager(d)}` : '<div class="empty">No activity yet.</div>'}</div>`;
    bindPager($('#page'), (p) => VIEWS.audit(p));
  };

  // ---------- Boot ----------
  async function boot() {
    if (!token) return renderLogin();
    try { me = (await api('/me')).admin; } catch { return renderLogin(); }
    shell();
    route();
  }
  boot();
})();
