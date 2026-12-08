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
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 5l3 3M15 7l2 2"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    theater: '<path d="M2 10s2-6 10-6 10 6 10 6-2 8-10 8S2 10 2 10z"/><path d="M8 10h.01M16 10h.01M9 14s1 1 3 1 3-1 3-1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    clock2: '',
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
  // Sidebar: groups → menus → submenus. Each leaf is a route (#/path?query). `v` = view, `a` = args for the view.
  const R = (name) => ({ v: 'resource', a: [name] });
  const NAV = [
    { group: 'Overview', items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'dash', sub: 'How Ivora is doing today' },
      { label: 'Analytics', icon: 'chart', children: [
        { id: 'analytics/funnel', label: 'Signup funnel', v: 'anFunnel', sub: 'From install to paid — where learners drop off' },
        { id: 'analytics/retention', label: 'Retention', v: 'anRetention', sub: 'Weekly cohorts, DAU / WAU / MAU' },
        { id: 'analytics/usage', label: 'Usage & AI cost', v: 'anUsage', sub: 'Calls, minutes, peak hours and estimated AI spend' },
        { id: 'analytics/revenue', label: 'Revenue', v: 'anRevenue', sub: 'Sales, plans, conversion and coupons', role: 'support' },
        { id: 'analytics/learning', label: 'Learning', v: 'anLearning', sub: 'Lesson completion, levels, goals, languages, cities' },
        { id: 'analytics/engagement', label: 'Engagement', v: 'anEngagement', sub: 'Streaks, top learners, referrers, badges, notifications' },
      ] },
    ] },
    { group: 'Learners', items: [
      { label: 'Learners', icon: 'users', children: [
        { id: 'users', label: 'All learners', sub: 'Everyone using the app — search, filter, edit' },
        { id: 'users?status=new7', label: 'New this week', v: 'users', a: [{ status: 'new7' }], sub: 'Joined in the last 7 days' },
        { id: 'users?status=active7', label: 'Active this week', v: 'users', a: [{ status: 'active7' }], sub: 'Opened the app in the last 7 days' },
        { id: 'users?plan=premium', label: 'Premium', v: 'users', a: [{ plan: 'premium' }], sub: 'Paying members' },
        { id: 'users?status=expiring', label: 'Premium expiring', v: 'users', a: [{ status: 'expiring' }], sub: 'Premium ends within 7 days — good time for an offer' },
        { id: 'users?plan=free', label: 'Free', v: 'users', a: [{ plan: 'free' }], sub: 'Not paying yet' },
        { id: 'users?status=inactive', label: 'Inactive 7d+', v: 'users', a: [{ status: 'inactive' }], sub: 'Bring them back with a message' },
        { id: 'users?status=not_onboarded', label: 'Not onboarded', v: 'users', a: [{ status: 'not_onboarded' }], sub: 'Signed up but didn\'t finish setup' },
        { id: 'users?status=streak7', label: 'Streak 7+', v: 'users', a: [{ status: 'streak7' }], sub: 'Your most loyal learners' },
        { id: 'users?status=wallet', label: 'Wallet balance', v: 'users', a: [{ status: 'wallet' }], sub: 'Learners with money in their wallet' },
        { id: 'users?status=no_push', label: 'No push device', v: 'users', a: [{ status: 'no_push' }], sub: 'Can\'t receive push notifications' },
        { id: 'users?status=blocked', label: 'Blocked', v: 'users', a: [{ status: 'blocked' }], sub: 'Cannot use the app' },
      ] },
      { label: 'Learner activity', icon: 'pulse', children: [
        { id: 'r/vocab', label: 'Saved words', ...R('vocab') },
        { id: 'r/progress', label: 'Lesson progress', ...R('progress') },
        { id: 'r/user-badges', label: 'Badges earned', ...R('user-badges') },
        { id: 'r/challenge-done', label: 'Challenge completions', ...R('challenge-done') },
      ] },
    ] },
    { group: 'Practice', items: [
      { label: 'Calls & chats', icon: 'phone', children: [
        { id: 'calls', label: 'All sessions', sub: 'Every practice session with transcripts and scores' },
        { id: 'calls?mode=talk', label: 'Video talks', v: 'calls', a: [{ mode: 'talk' }], sub: 'Free talk on video' },
        { id: 'calls?mode=voice', label: 'Voice chats', v: 'calls', a: [{ mode: 'voice' }], sub: 'Audio-only voice chats' },
        { id: 'calls?mode=lesson', label: 'Lesson calls', v: 'calls', a: [{ mode: 'lesson' }], sub: 'Video lessons with a tutor' },
        { id: 'calls?mode=help', label: 'Ask a doubt', v: 'calls', a: [{ mode: 'help' }], sub: 'Quick doubt calls' },
        { id: 'calls?mode=onboarding', label: 'Welcome calls', v: 'calls', a: [{ mode: 'onboarding' }], sub: 'First call after signup' },
      ] },
      { id: 'r/scenarios', label: 'Role-play scenarios', icon: 'theater', ...R('scenarios') },
      { id: 'r/audiences', label: 'Voice chat modes', icon: 'mic', ...R('audiences') },
      { id: 'tutors', label: 'Tutors & AI', icon: 'bot', sub: 'Faces (Simli / D-ID), voices, accent and models' },
    ] },
    { group: 'Learning', items: [
      { id: 'learning', label: 'Course & lessons', icon: 'book', sub: 'Course map, completion and AI-generated content' },
      { id: 'certificates', label: 'Certificates', icon: 'award', sub: 'Issued certificates — verify, revoke or restore' },
      { label: 'Daily content', icon: 'sun', children: [
        { id: 'r/words', label: 'Word of the day', ...R('words') },
        { id: 'r/challenges', label: 'Daily challenges', ...R('challenges') },
      ] },
      { id: 'r/options', label: 'Onboarding choices', icon: 'list', ...R('options') },
    ] },
    { group: 'Gamification', items: [
      { id: 'r/badges', label: 'Badges', icon: 'trophy', ...R('badges') },
      { id: 'analytics/engagement', label: 'Leaders & streaks', icon: 'fire', v: 'anEngagement', sub: 'Top XP, streaks and referrers' },
      { id: 'plans?tab=referral', label: 'Invite rewards', icon: 'gift', v: 'plans', sub: 'Referral bonuses (in Plans & limits)' },
    ] },
    { group: 'Engagement', items: [
      { label: 'Notifications', icon: 'bell', children: [
        { id: 'notifications', label: 'Send now', sub: 'Push + in-app message to any group' },
        { id: 'r/scheduled', label: 'Scheduled', ...R('scheduled') },
        { id: 'r/templates', label: 'Templates', ...R('templates') },
        { id: 'r/broadcasts', label: 'History', ...R('broadcasts') },
        { id: 'r/notifications', label: 'In-app inbox log', ...R('notifications') },
      ] },
      { id: 'r/banners', label: 'Home banners', icon: 'image', ...R('banners') },
      { id: 'settings?tab=announce', label: 'Announcement', icon: 'megaphone', v: 'settings', sub: 'Banner text on Home (in App settings)' },
    ] },
    { group: 'Money', role: 'support', items: [
      { label: 'Payments', icon: 'money', children: [
        { id: 'payments', label: 'Orders', sub: 'Razorpay orders' },
        { id: 'payments?tab=wallet', label: 'Wallet transactions', v: 'payments', a: ['wallet'], sub: 'Wallet ledger' },
        { id: 'r/wallet-ledger', label: 'Wallet ledger (table)', ...R('wallet-ledger') },
      ] },
      { label: 'Coupons', icon: 'tag', children: [
        { id: 'r/coupons', label: 'Coupon codes', ...R('coupons') },
        { id: 'r/coupon-uses', label: 'Redemptions', ...R('coupon-uses') },
      ] },
      { id: 'plans', label: 'Plans & limits', icon: 'star', sub: 'Pricing, free minutes, wallet top-ups and referral bonuses' },
    ] },
    { group: 'Support', items: [
      { label: 'Help desk', icon: 'inbox', badge: 'tickets', children: [
        { id: 'tickets', label: 'All tickets', v: 'tickets', a: [''], sub: 'Questions and problems from learners' },
        { id: 'tickets?status=open', label: 'Open', v: 'tickets', a: ['open'], sub: 'Waiting for our reply' },
        { id: 'tickets?status=pending', label: 'Pending', v: 'tickets', a: ['pending'], sub: 'We replied — waiting for the learner' },
        { id: 'tickets?status=resolved', label: 'Resolved', v: 'tickets', a: ['resolved'], sub: 'Solved' },
        { id: 'tickets?status=closed', label: 'Closed', v: 'tickets', a: ['closed'], sub: 'Closed tickets' },
      ] },
      { id: 'r/faq', label: 'FAQ', icon: 'help', ...R('faq') },
      { id: 'r/pages', label: 'Pages (privacy, terms…)', icon: 'file', ...R('pages') },
    ] },
    { group: 'Configure', items: [
      { label: 'App settings', icon: 'gear', children: [
        { id: 'settings', label: 'General', sub: 'Maintenance, announcements, links' },
        { id: 'settings?tab=features', label: 'Features on/off', v: 'settings', sub: 'Switch any part of the app on or off' },
        { id: 'settings?tab=reminders', label: 'Reminders', v: 'settings', sub: 'Daily practice reminders' },
      ] },
      { id: 'firebase', label: 'Firebase & push', icon: 'flame', sub: 'Push notifications with one JSON file' },
    ] },
    { group: 'System', items: [
      { id: 'system', label: 'System health', icon: 'pulse', sub: 'API keys, providers and server status' },
      { id: 'keys', label: 'Server keys (.env)', icon: 'key', role: 'owner', v: 'keys', sub: 'Every backend key and setting — save here and it is live at once (encrypted)' },
      { id: 'admins', label: 'Admins & roles', icon: 'shield', role: 'owner', sub: 'Who can access this console' },
      { label: 'Audit', icon: 'list', role: 'admin', children: [
        { id: 'audit', label: 'Audit log', sub: 'Every change made in the console' },
        { id: 'r/audit', label: 'Search & export', ...R('audit') },
      ] },
      { id: 'export', label: 'Data export', icon: 'download', role: 'admin', v: 'exportAll', sub: 'Download any collection as CSV' },
    ] },
  ];
  let RES = {}; // resource schemas from the server
  const leaves = () => NAV.flatMap((g) => g.items.flatMap((it) => (it.children ? it.children.map((c) => ({ ...c, group: g.group, parent: it, role: c.role || it.role || g.role })) : [{ ...it, group: g.group, role: it.role || g.role }])));
  const leafTitle = (l) => (l.v === 'resource' && RES[l.a[0]] ? RES[l.a[0]].label : l.label);
  const leafSub = (l) => l.sub || (l.v === 'resource' && RES[l.a[0]] ? (RES[l.a[0]].ro ? 'View, search, export' : 'Add, edit, switch on/off, delete') : '');
  let openGroups = {};
  try { openGroups = JSON.parse(localStorage.getItem('ivora_nav') || '{}'); } catch {}
  function shell() {
    const visible = (x) => !x.role || can(x.role);
    const navHtml = NAV.filter(visible).map((g) => {
      const items = g.items.filter(visible).map((it) => {
        if (!it.children) return `<a class="nav" data-nav="${it.id}" href="#/${it.id}">${ic(it.icon)}<span>${esc(it.label)}</span></a>`;
        const kids = it.children.filter(visible);
        const key = it.label;
        return `<div class="navgroup ${openGroups[key] ? 'open' : ''}" data-key="${esc(key)}"><button class="nav parent" type="button">${ic(it.icon)}<span>${esc(it.label)}</span>${it.badge ? `<em class="nbadge" data-badge="${it.badge}"></em>` : ''}<i class="chev">${ic('chev')}</i></button>
          <div class="subnav">${kids.map((c) => `<a class="nav sub" data-nav="${c.id}" href="#/${c.id}"><span>${esc(c.label)}</span></a>`).join('')}</div></div>`;
      }).join('');
      return items ? `<div class="navlabel">${g.group}</div>${items}` : '';
    }).join('');
    $('#root').innerHTML = `<div class="layout">
      <aside class="side" id="side">
        <div class="brand"><img src="logo.webp" alt=""><div><b>IVORA AI</b><span>Admin console</span></div></div>
        <div class="navsearch"><input id="navq" placeholder="Jump to…  ( / )"></div>
        <nav id="navlist">${navHtml}</nav>
        <div class="spacer"></div>
        <div class="me"><div class="av">${initials(me.name || me.email)}</div><div class="who">${esc(me.name || me.email)}<small>${esc(me.role)}</small></div>
          <button class="btn sm" id="pwBtn" title="Change password" style="background:transparent;border-color:rgba(255,255,255,.15);color:#fff">${ic('gear')}</button>
          <button class="btn sm" id="outBtn" title="Sign out" style="background:transparent;border-color:rgba(255,255,255,.15);color:#fff">${ic('logout')}</button></div>
      </aside>
      <div class="main">
        <div class="top"><button class="btn sm burger" id="burger">${ic('menu')}</button><div class="title"><div class="crumbs" id="pc"></div><h1 id="pt"></h1><p id="ps"></p></div><div id="pa" class="row"></div></div>
        <div class="content" id="page"></div>
      </div></div>`;
    $$('.navgroup > .parent').forEach((b) => (b.onclick = () => {
      const g = b.parentElement; g.classList.toggle('open');
      openGroups[g.dataset.key] = g.classList.contains('open');
      try { localStorage.setItem('ivora_nav', JSON.stringify(openGroups)); } catch {}
    }));
    $('#navq').oninput = (e) => {
      const q = e.target.value.trim().toLowerCase();
      $$('#navlist .nav:not(.parent)').forEach((n) => (n.style.display = !q || n.textContent.toLowerCase().includes(q) ? '' : 'none'));
      $$('#navlist .navgroup').forEach((g) => { if (q) g.classList.add('open'); else g.classList.toggle('open', !!openGroups[g.dataset.key]); });
    };
    $('#navq').onkeydown = (e) => { if (e.key === 'Enter') { const n = $$('#navlist a.nav').find((x) => x.style.display !== 'none'); if (n) { location.hash = n.getAttribute('href'); e.target.value = ''; e.target.oninput({ target: e.target }); } } };
    document.addEventListener('keydown', (e) => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); $('#navq')?.focus(); } });
    $('#outBtn').onclick = logout;
    $('#burger').onclick = () => $('#side').classList.toggle('open');
    $('#pwBtn').onclick = async () => {
      const v = await promptBox('Change password', [
        { name: 'current', label: 'Current password', type: 'password' },
        { name: 'next', label: 'New password (8+ characters)', type: 'password' },
      ]);
      if (v) await run(null, () => api('/me/password', { body: v }), 'Password changed — please sign in again').then(() => setTimeout(logout, 1200));
    };
    refreshCounters();
  }
  async function refreshCounters() {
    try {
      const c = await api('/counters');
      $$('[data-badge="tickets"]').forEach((b) => { b.textContent = c.tickets || ''; b.style.display = c.tickets ? '' : 'none'; });
    } catch {}
  }
  const charts = [];
  let current = null;
  function route() {
    const hash = location.hash.replace(/^#\//, '') || 'dashboard';
    const [path, qs] = hash.split('?');
    const all = leaves().filter((l) => !l.role || can(l.role));
    const leaf = all.find((l) => l.id === hash) || all.find((l) => l.id === path) || all[0];
    current = { leaf, query: Object.fromEntries(new URLSearchParams(qs || '')) };
    $$('.nav').forEach((n) => n.classList.toggle('active', n.dataset.nav === leaf.id));
    const grp = $(`.nav[data-nav="${CSS.escape(leaf.id)}"]`)?.closest('.navgroup');
    if (grp) grp.classList.add('open');
    $('#pc').innerHTML = `${esc(leaf.group)}${leaf.parent ? ` <span>›</span> ${esc(leaf.parent.label)}` : ''}`;
    $('#pt').textContent = leafTitle(leaf); $('#ps').textContent = leafSub(leaf); $('#pa').innerHTML = '';
    $('#side')?.classList.remove('open');
    charts.splice(0).forEach((c) => c.destroy());
    $('#page').innerHTML = '<div class="loading"><span class="spinner"></span></div>';
    const view = VIEWS[leaf.v || leaf.id] || VIEWS.dashboard;
    Promise.resolve(view(...(leaf.a || [])))
      .then(() => {
        const t = current.query.tab && $('#sec-' + current.query.tab);
        if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1600); }
      })
      .catch((e) => ($('#page').innerHTML = `<div class="banner bad">${esc(e.message)}</div>`));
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
  VIEWS.users = async (preset) => {
    if (preset !== undefined || !VIEWS.users.kept) Object.assign(uState, { q: '', plan: '', level: '', status: '', page: 1, sort: '-createdAt' }, preset || {});
    VIEWS.users.kept = false;
    $('#pa').innerHTML = `<button class="btn primary" id="addU">${ic('plus')} Add learner</button>` + (can('admin') ? `<a class="btn" href="${API}/users/export.csv" id="exp">${ic('download')} Export CSV</a>` : '');
    $('#addU').onclick = async () => {
      const v = await promptBox('Add a learner', [
        { name: 'phone', label: 'Mobile number', placeholder: '98765 43210', hint: 'Indian number; they sign in with WhatsApp OTP on this number' },
        { name: 'name', label: 'Name' },
        { name: 'city', label: 'City' },
        { name: 'level', label: 'Level', type: 'select', value: 'beginner', options: [['beginner', 'Beginner'], ['elementary', 'Elementary'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']] },
        { name: 'premiumDays', label: 'Give Premium (days, 0 = none)', type: 'number', value: 0 },
        { name: 'adminNote', label: 'Private note', type: 'textarea' },
      ], 'Add learner');
      if (!v) return;
      const r = await run(null, () => api('/users', { body: v }), 'Learner added');
      if (r) { loadUsers(); openUser(r.user.id); }
    };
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
        <select class="input" id="us" style="width:auto"><option value="">Any status</option><option value="new7">New this week</option><option value="active7">Active this week</option><option value="expiring">Premium expiring</option><option value="inactive">Inactive 7d+</option><option value="not_onboarded">Not onboarded</option><option value="streak7">Streak 7+</option><option value="wallet">Has wallet money</option><option value="no_push">No push device</option><option value="blocked">Blocked</option></select>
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
    const [d, x] = await Promise.all([api('/users/' + id).catch((e) => { toast(e.message, true); closeDrawer(); }), api(`/users/${id}/extra`).catch(() => null)]);
    if (!d) return;
    const u = d.user;
    const tabs = { calls: 'Calls', payments: 'Payments', wallet: 'Wallet', certificates: 'Certificates', badges: 'Badges', support: 'Help desk', notifications: 'Inbox' };
    const tabBody = {
      calls: d.calls.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>Type</th><th>Topic</th><th>Tutor</th><th>Length</th><th>Score</th></tr></thead><tbody>${d.calls.map((c) => `<tr data-call="${c._id}"><td>${fmtD(c.createdAt)}</td><td>${esc(c.mode)}${c.audience ? ' · ' + esc(c.audience) : ''}</td><td>${esc(c.scenarioId)}</td><td>${esc(c.tutorId || '')}</td><td>${mins(c.durationSeconds)}</td><td>${c.feedback?.overallScore ?? '—'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="faint">No calls yet.</p>',
      payments: d.payments.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>For</th><th>Amount</th><th>Status</th></tr></thead><tbody>${d.payments.map((p) => `<tr><td>${fmtD(p.createdAt)}</td><td>${esc(p.purpose)} ${esc(p.planId || '')}</td><td>${fmtR(p.amount / 100)}</td><td>${pill(p.status)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="faint">No payments.</p>',
      wallet: d.txns.length ? `<div class="tablewrap"><table><thead><tr><th>When</th><th>What</th><th>Amount</th><th>Balance</th></tr></thead><tbody>${d.txns.map((t) => `<tr><td>${fmtD(t.createdAt)}</td><td class="wrap">${esc(t.title)}</td><td style="color:${t.type === 'credit' ? 'var(--green)' : 'var(--red)'}">${t.type === 'credit' ? '+' : '−'}${fmtR(t.amount / 100)}</td><td>${fmtR(t.balanceAfter / 100)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="faint">No wallet activity.</p>',
      certificates: d.certificates.length ? d.certificates.map((c) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="grow"><b>${esc(c.title)}</b> <span class="muted small">${esc(c.levelTitle || '')} · ${fmtDay(c.issuedAt)} · ${c.averageScore}%</span></span>${c.revoked ? pill('revoked') : ''}<code>${esc(c.code)}</code></div>`).join('') : '<p class="faint">No certificates yet.</p>',
      badges: x ? `<p class="muted small">${fmtN(x.words)} words saved · ${fmtN(x.challenges)} daily challenges done${x.coupons.length ? ' · coupons: ' + x.coupons.map((c) => esc(c.coupon?.code || '')).join(', ') : ''}</p>${x.badges.length ? `<div class="row">${x.badges.map((b) => `<span class="pill vio">🏅 ${esc(b.key)}</span>`).join('')}</div>` : '<p class="faint">No badges yet.</p>'}` : '<p class="faint">—</p>',
      support: x && x.tickets.length ? x.tickets.map((t) => `<div class="row" data-tk="${t._id}" style="padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer"><span class="grow"><b>${esc(t.subject)}</b> <span class="faint small">${ago(t.updatedAt)}</span></span>${pill(t.status)}</div>`).join('') : '<p class="faint">No help requests.</p>',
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
    $$('[data-tk]', $('#drawer')).forEach((r) => (r.onclick = () => openTicket(r.dataset.tk)));
    $('#saveNote').onclick = (e) => run(e.target, () => api('/users/' + id, { method: 'PATCH', body: { adminNote: $('#note').value } }), 'Note saved');
    const refresh = () => { openUser(id, tab); if ($('#ut')) loadUsers(); };
    $$('[data-act]', $('#drawer')).forEach((b) => (b.onclick = async () => {
      const a = b.dataset.act;
      if (a === 'edit') {
        const v = await promptBox('Edit learner', [
          { name: 'name', label: 'Name', value: u.name },
          { name: 'city', label: 'City', value: u.city || '' },
          { name: 'level', label: 'Level', type: 'select', value: u.level, options: [['beginner', 'Beginner'], ['elementary', 'Elementary'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']] },
          { name: 'tutorId', label: 'Tutor', type: 'select', value: u.tutorId, options: [['ivora', 'Ivora'], ['meera', 'Meera'], ['arjun', 'Arjun'], ['kabir', 'Kabir'], ['anaya', 'Anaya']] },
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
  VIEWS.calls = async (preset) => {
    Object.assign(cState, { mode: '', tutor: '', page: 1 }, preset || {});
    $('#page').innerHTML = `<div class="card"><div class="row" style="margin-bottom:14px">
      <select class="input" id="cm" style="width:auto"><option value="">All types</option><option value="talk">Video talk</option><option value="lesson">Video lesson</option><option value="voice">Voice chat</option><option value="help">Ask a doubt</option><option value="onboarding">Welcome call</option></select>
      <select class="input" id="ct" style="width:auto"><option value="">All tutors</option><option>ivora</option><option>meera</option><option>arjun</option><option>kabir</option><option>anaya</option></select>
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
    const [h, fb, tp] = await Promise.all([api('/broadcasts'), api('/firebase'), api('/r/templates?limit=100').catch(() => ({ items: [] }))]);
    $('#page').innerHTML = `${!fb.enabled ? `<div class="banner">${ic('flame')}<div>Push is off — messages still go to every learner's in-app inbox. <a href="#/firebase">Set up Firebase</a> to send phone notifications with sound.</div></div>` : ''}
      <div class="grid g2">
      <div class="card"><header><h2>New message</h2>${tp.items.length ? `<select class="input" id="tpl" style="width:auto"><option value="">Use a template…</option>${tp.items.map((t, i) => `<option value="${i}">${esc(t.key)} — ${esc(t.title)}</option>`).join('')}</select>` : ''}</header><form class="form" id="bf">
        <label class="field"><span>Title</span><input class="input" name="title" maxlength="80" required placeholder="e.g. New: Voice chat for kids 🎉"></label>
        <label class="field"><span>Message</span><textarea class="input prose" name="body" maxlength="300" rows="3" placeholder="One or two short lines"></textarea></label>
        <div class="form cols">
          <label class="field"><span>Send to</span><select class="input" name="segment" id="seg"><option value="all">Everyone</option><option value="free">Free learners</option><option value="premium">Premium members</option><option value="inactive7">Inactive for 7+ days</option><option value="new7">Joined in last 7 days</option><option value="not_onboarded">Didn't finish setup</option><option value="city">One city…</option></select></label>
          <label class="field"><span>Opens</span><select class="input" name="link"><option value="">Home</option><option value="learn">Learn</option><option value="voice">Voice chat</option><option value="vocab">My words</option><option value="wallet">Wallet</option><option value="invite">Invite friends</option><option value="certificates">Certificates</option><option value="leaderboard">Leaderboard</option><option value="premium">Premium</option><option value="badges">Badges</option><option value="help">Help</option></select></label>
        </div>
        <label class="field"><span>When</span><input class="input" type="datetime-local" name="sendAt"><small class="faint">Leave empty to send now · or pick a time to schedule (see Notifications → Scheduled)</small></label>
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
    if ($('#tpl')) $('#tpl').onchange = (e) => { const t = tp.items[e.target.value]; if (!t) return; f.title.value = t.title; f.body.value = t.body || ''; f.link.value = t.link || ''; f.oninput(); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (!can('editor')) return toast('Needs editor access', true);
      if (f.sendAt.value) {
        const v = Object.fromEntries(new FormData(f));
        await run(e.submitter, () => api('/r/scheduled', { body: { ...v, sendAt: new Date(v.sendAt).toISOString(), repeat: 'none', status: 'scheduled' } }), 'Scheduled');
        return;
      }
      if (!(await confirmBox('Send this message?', `“${f.title.value}” goes to: ${f.segment.options[f.segment.selectedIndex].text}.`, 'Send now'))) return;
      const v = Object.fromEntries(new FormData(f)); delete v.sendAt;
      await run(e.submitter, () => api('/broadcast', { body: v }), 'Sending… it appears below in a moment');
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
    const cartesia = [['3b554273-4299-48b9-9aaf-eefd438e3941', 'Indian Lady'], ['ff1bb1a9-c582-4570-9670-5f46169d0fc8', 'Indian Customer Support Lady'], ['c1abd502-9231-4558-a054-10ac950c356d', 'Hindi Narrator Woman'], ['ac7ee4fa-25db-420d-bfff-f590d740aeb2', 'Hindi Calm Man'], ['7f423809-0011-4658-ba48-a411f5e516ba', 'Hindi Narrator Man'], ['a167e0f3-df7e-4d52-a9c3-f949145efdab', 'Customer Support Man (American)']];
    const sa = s.simliAuto || {};
    const voiceSel = (cur) => `<select class="input" name="simliVoiceId">${(cartesia.some(([v]) => v === cur) ? cartesia : [[cur, cur]].concat(cartesia)).map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    $('#page').innerHTML = `${readOnly()}
      <div class="card"><header><h2>How live calls work</h2><a class="btn sm" href="#/keys">Server keys & test call</a></header>
        <div class="setting"><div class="t"><b>Call engine</b><small><b>Simli Auto</b> (recommended): Simli runs the whole tutor — listens, thinks, speaks in an Indian-English Cartesia voice and moves the face. Needs only the Simli key.<br><b>OpenAI Realtime</b>: OpenAI is the brain and voice, Simli/D-ID only draw the face. Needs OpenAI credits. D-ID tutors always use this.</small></div>
          <select class="input" id="engine" style="width:200px"><option value="simli_auto">Simli Auto</option><option value="realtime">OpenAI Realtime</option></select></div>
        <form class="form cols" id="saF" style="margin-top:12px">
          <label class="field"><span>Voice provider</span><select class="input" name="ttsProvider">${['Cartesia', 'ElevenLabs', 'Inworld'].map((v) => `<option ${v === sa.ttsProvider ? 'selected' : ''}>${v}</option>`).join('')}</select><small class="faint">Cartesia needs no extra key</small></label>
          <label class="field"><span>Voice model (not for Cartesia)</span><input class="input" name="ttsModel" value="${esc(sa.ttsModel || '')}"><small class="faint">Leave empty with Cartesia</small></label>
          <label class="field"><span>Lip-sync model</span><input class="input" name="model" value="${esc(sa.model || 'fasttalk')}"><small class="faint">fasttalk = lowest delay</small></label>
          <label class="field"><span>End call after silence (seconds)</span><input class="input" type="number" name="maxIdleTime" value="${esc(sa.maxIdleTime || 300)}"></label>
          <label class="field"><span>Own LLM model (only with an LLM key)</span><input class="input" name="llmModel" value="${esc(sa.llmModel || '')}"></label>
          <label class="field"><span>Speech language</span><input class="input" name="language" value="${esc(sa.language || 'en')}"></label>
          ${can('admin') ? '<div class="row" style="grid-column:1/-1;justify-content:flex-end"><button class="btn primary">Save call settings</button></div>' : ''}
        </form>
      </div>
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
            <label class="field"><span>Simli Auto face ID</span><input class="input" name="simliAutoFaceId" value="${esc(t.simliAutoFaceId || '')}" placeholder="app.simli.com/avatars"></label>
            <label class="field"><span>Simli Auto voice (Indian English)</span>${voiceSel(t.simliVoiceId || '')}</label>
            <label class="field"><span>Simli face ID (Realtime engine)</span><input class="input" name="simliFaceId" value="${esc(t.simliFaceId || '')}" placeholder="from Simli dashboard"></label>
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
    $('#engine').value = s.avatar.engine || 'simli_auto';
    $('#engine').onchange = (e) => can('admin') && saveSettings(null, { avatar: { engine: e.target.value } });
    $('#saF').onsubmit = (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      v.maxIdleTime = Number(v.maxIdleTime) || 300;
      saveSettings(e.submitter, { simliAuto: v });
    };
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
          <label class="field"><span>Text chat — free messages per day</span><input class="input" type="number" name="chatFreeDaily" value="${s.limits.chatFreeDaily ?? 40}"></label>
          <label class="field"><span>Text chat — Premium messages per day</span><input class="input" type="number" name="chatPremiumDaily" value="${s.limits.chatPremiumDaily ?? 400}"></label>
          <label class="field"><span>Quiz — most XP per day</span><input class="input" type="number" name="quizXpDailyCap" value="${s.limits.quizXpDailyCap ?? 300}"></label>
          ${can('admin') ? '<button class="btn primary">Save limits</button>' : ''}</form></div>
        <div class="card" id="sec-referral"><header><h2>Wallet & referrals</h2></header><form class="form" id="refF">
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
    const F = { videoCall: 'Video calls with tutors', voiceChat: 'Voice chat (ChatGPT style)', roleplay: 'Role-play scenarios', lessons: 'Lessons & quizzes', vocab: 'My words (vocabulary)', leaderboard: 'Weekly leaderboard', badges: 'Badges', dailyChallenge: 'Daily speaking challenge', wordOfDay: 'Word of the day', banners: 'Home banners', referral: 'Invite friends', payments: 'Premium payments (Razorpay)', coupons: 'Coupon codes', wallet: 'Wallet', helpDesk: 'Help desk (tickets)', hindiHelp: 'Hindi help in calls', chat: 'Text chat with tutor', quiz: 'Quiz zone (adaptive + revision)' };
    $('#page').innerHTML = `${readOnly()}
      <div class="card" id="sec-announce"><header><h2>Maintenance & announcement</h2></header><form class="form" id="appF">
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
        <div class="card" id="sec-features"><header><h2>Features</h2></header><form id="featF">${Object.entries(F).map(([k, l]) => `<div class="setting"><div class="t"><b>${l}</b></div>${tog(k, s.features[k] !== false)}</div>`).join('')}</form></div>
        <div class="card" id="sec-reminders"><header><h2>Daily reminders</h2></header><form class="form" id="remF">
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
        ${row('OpenAI (brain, voice, feedback)', p.openai)}${row('Simli (video face)', p.simli)}${row('D-ID (video face)', p.did || 'not_configured')}${row('AI brain fallback (chat, quiz)', p.brain || 'not_configured')}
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


  // ---------- Generic content manager (schema from /resources) ----------
  async function loadResources() {
    const d = await api('/resources');
    RES = Object.fromEntries(d.resources.map((r) => [r.name, r]));
  }
  const toLocalInput = (d) => { if (!d) return ''; const x = new Date(d); return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  function cellOf(f, v) {
    if (!f) return esc(v);
    if (f.type === 'bool') return v ? (f.k === 'active' ? pill('active') : '✓') : f.k === 'active' ? '<span class="pill">off</span>' : '—';
    if (f.type === 'user') return v ? `<div class="user-cell"><div class="av">${initials(v.name)}</div><div><b>${esc(v.name || '—')}</b><div class="faint small">+${esc(v.phone || '')}</div></div></div>` : '—';
    if (f.type === 'ref') return v ? esc(v.code || v.title || v._id) : '—';
    if (f.type === 'datetime') return fmtD(v);
    if (f.type === 'color') return `<span class="swatch" style="background:${esc(v)}"></span> ${esc(v)}`;
    if (f.type === 'list') return esc((v || []).slice(0, 3).join(', ')) + ((v || []).length > 3 ? '…' : '');
    if (f.type === 'number') return `<span class="num">${fmtN(v)}</span>`;
    if (f.k === 'status' || f.k === 'type' || f.k === 'rule' || f.k === 'group' || f.k === 'audience' || f.k === 'segment' || f.k === 'source') return pill(v || '—');
    const t = String(v ?? '');
    return `<span class="clip">${esc(t.length > 70 ? t.slice(0, 70) + '…' : t) || '—'}</span>`;
  }
  const rState = {};
  VIEWS.resource = async (name) => {
    if (!RES[name]) await loadResources();
    const r = RES[name];
    if (!r) throw new Error('This section is not available for your role');
    const st = (rState[name] = rState[name] || { q: '', page: 1, filters: {}, sel: new Set() });
    st.sel = new Set();
    const editable = !r.ro && can(r.role || 'editor');
    $('#pa').innerHTML = `${editable ? `<button class="btn primary" id="rAdd">${ic('plus')} Add</button>` : ''}${can('admin') ? `<button class="btn" id="rExp">${ic('download')} CSV</button>` : ''}`;
    if ($('#rAdd')) $('#rAdd').onclick = () => editRecord(name, null);
    if ($('#rExp')) $('#rExp').onclick = () => downloadCsv(name);
    const filt = Object.entries(r.filters || {}).map(([k, vals]) => `<select class="input" data-f="${k}" style="width:auto"><option value="">All ${esc(k)}</option>${vals.map((v) => `<option ${st.filters[k] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`).join('');
    const hasActive = r.fields.some((f) => f.k === 'active');
    $('#page').innerHTML = `<div class="card">
      <div class="row" style="margin-bottom:14px">
        <div class="grow" style="position:relative"><input class="input" id="rq" placeholder="Search…" value="${esc(st.q)}" style="padding-left:36px"><span style="position:absolute;left:11px;top:10px;width:16px;color:#9a9db5">${ic('search')}</span></div>
        ${filt}${hasActive ? `<select class="input" data-f="active" style="width:auto"><option value="">On + off</option><option value="true" ${st.filters.active === 'true' ? 'selected' : ''}>On</option><option value="false" ${st.filters.active === 'false' ? 'selected' : ''}>Off</option></select>` : ''}
      </div>
      <div class="row bulk" id="rBulk" style="display:none"><b id="rSelN"></b><span class="grow"></span>
        ${editable && hasActive ? '<button class="btn sm" data-bulk="activate">Switch on</button><button class="btn sm" data-bulk="deactivate">Switch off</button>' : ''}
        ${(editable || (r.ro && can('admin'))) && name !== 'audit' ? '<button class="btn sm danger" data-bulk="delete">Delete</button>' : ''}</div>
      <div id="rl"><div class="loading"><span class="spinner"></span></div></div></div>`;
    let t;
    $('#rq').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; st.page = 1; loadRecords(name); }, 300); };
    $$('[data-f]').forEach((sel) => (sel.onchange = () => { st.filters[sel.dataset.f] = sel.value; st.page = 1; loadRecords(name); }));
    $$('[data-bulk]').forEach((b) => (b.onclick = async () => {
      const ids = [...st.sel];
      if (b.dataset.bulk === 'delete' && !(await confirmBox(`Delete ${ids.length} item(s)?`, 'This cannot be undone.', 'Delete', true))) return;
      await run(b, () => api(`/r/${name}/bulk`, { body: { ids, action: b.dataset.bulk } }), 'Done');
      st.sel.clear(); loadRecords(name);
    }));
    await loadRecords(name);
  };
  async function loadRecords(name) {
    const r = RES[name];
    const st = rState[name];
    const qs = new URLSearchParams({ q: st.q, page: st.page, ...Object.fromEntries(Object.entries(st.filters).filter(([, v]) => v)) });
    const d = await api(`/r/${name}?${qs}`);
    const el = $('#rl');
    if (!el) return;
    const cols = r.list.map((k) => r.fields.find((f) => f.k === k) || { k, label: k });
    const bulkable = !r.ro || can('admin');
    el.innerHTML = d.items.length ? `<div class="tablewrap"><table><thead><tr>${bulkable ? '<th style="width:34px"><input type="checkbox" id="rAll"></th>' : ''}${cols.map((c) => `<th>${esc(c.label)}</th>`).join('')}<th></th></tr></thead><tbody>
      ${d.items.map((it) => `<tr data-id="${it._id}">${bulkable ? `<td data-nc><input type="checkbox" data-sel="${it._id}"></td>` : ''}${cols.map((c) => `<td>${cellOf(c, it[c.k])}</td>`).join('')}<td class="rowact" data-nc>${!r.ro && can(r.role || 'editor') ? `<button class="btn sm" data-edit="${it._id}" title="Edit">${ic('edit')}</button><button class="btn sm danger" data-del="${it._id}" title="Delete">${ic('trash')}</button>` : `<button class="btn sm" data-view="${it._id}">View</button>`}</td></tr>`).join('')}
    </tbody></table></div>${pager(d)}` : `<div class="empty">${ic('inbox')}<p>Nothing here yet.</p>${!r.ro && can(r.role || 'editor') ? '<button class="btn primary" id="rAdd2">Add the first one</button>' : ''}</div>`;
    const items = Object.fromEntries(d.items.map((x) => [x._id, x]));
    if ($('#rAdd2')) $('#rAdd2').onclick = () => editRecord(name, null);
    const syncBulk = () => { const n = st.sel.size; $('#rBulk').style.display = n ? 'flex' : 'none'; $('#rSelN').textContent = `${n} selected`; };
    $$('[data-sel]', el).forEach((c) => (c.onchange = () => { c.checked ? st.sel.add(c.dataset.sel) : st.sel.delete(c.dataset.sel); syncBulk(); }));
    if ($('#rAll')) $('#rAll').onchange = (e) => { $$('[data-sel]', el).forEach((c) => { c.checked = e.target.checked; c.onchange(); }); };
    $$('tbody tr', el).forEach((row) => (row.onclick = (e) => {
      if (e.target.closest('[data-nc]')) return;
      const it = items[row.dataset.id];
      !r.ro && can(r.role || 'editor') ? editRecord(name, it) : viewRecord(name, it);
    }));
    $$('[data-edit]', el).forEach((b) => (b.onclick = () => editRecord(name, items[b.dataset.edit])));
    $$('[data-view]', el).forEach((b) => (b.onclick = () => viewRecord(name, items[b.dataset.view])));
    $$('[data-del]', el).forEach((b) => (b.onclick = async () => {
      if (await confirmBox('Delete this item?', 'This cannot be undone.', 'Delete', true)) { await run(b, () => api(`/r/${name}/${b.dataset.del}`, { method: 'DELETE' }), 'Deleted'); loadRecords(name); }
    }));
    bindPager(el, (p) => { st.page = p; loadRecords(name); });
    syncBulk();
  }
  function viewRecord(name, it) {
    const r = RES[name];
    openDrawer(`<header><h2 class="grow">${esc(r.label)}</h2><button class="btn sm" id="dx">${ic('x')}</button></header><div class="body"><div class="card"><dl class="kv">
      ${r.fields.map((f) => `<dt>${esc(f.label)}</dt><dd>${f.type === 'user' ? cellOf(f, it[f.k]) : f.type === 'textarea' || f.type === 'markdown' ? `<div class="pre">${esc(it[f.k] || '')}</div>` : cellOf(f, it[f.k])}</dd>`).join('')}
      ${it.details ? `<dt>Details</dt><dd><pre class="pre">${esc(JSON.stringify(it.details, null, 2))}</pre></dd>` : ''}
    </dl></div>${it.user?._id ? `<button class="btn" id="openU">${ic('users')} Open learner</button>` : ''}</div>`);
    $('#dx').onclick = closeDrawer;
    if ($('#openU')) $('#openU').onclick = () => openUser(it.user._id);
  }
  function fieldInput(f, v) {
    const val = v === undefined ? f.default ?? '' : v;
    const name = `name="${f.k}"`;
    const ro = f.readonly ? 'disabled' : '';
    switch (f.type) {
      case 'bool': return `<div class="setting"><div class="t"><b>${esc(f.label)}</b>${f.help ? `<small>${esc(f.help)}</small>` : ''}</div><label class="toggle"><input type="checkbox" ${name} ${val ? 'checked' : ''} ${ro}><span></span></label></div>`;
      case 'select': return `<select class="input" ${name} ${ro}>${f.required ? '' : '<option value="">—</option>'}${(f.options || []).map((o) => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
      case 'textarea': case 'markdown': return `<textarea class="input ${f.type === 'markdown' ? '' : 'prose'}" ${name} rows="${f.rows || 3}" ${ro}>${esc(val)}</textarea>`;
      case 'list': return `<textarea class="input prose" ${name} rows="${Math.min(10, Math.max(3, (val || []).length + 1))}" ${ro}>${esc((val || []).join('\n'))}</textarea>`;
      case 'number': return `<input class="input" type="number" step="any" ${name} value="${esc(val)}" ${ro}>`;
      case 'date': return `<input class="input" type="date" ${name} value="${esc(val || '')}" ${ro}>`;
      case 'datetime': return `<input class="input" type="datetime-local" ${name} value="${toLocalInput(val)}" ${ro}>`;
      case 'color': return `<div class="row"><input type="color" ${name} value="${esc(val || '#5B6BFF')}" ${ro} style="width:48px;height:38px;border:0;background:none"><span class="faint small">${esc(val || '')}</span></div>`;
      case 'image': return `<div class="row"><input class="input grow" ${name} value="${esc(val)}" ${ro} placeholder="https://… or app picture">${/^https?:/.test(val || '') ? `<img src="${esc(val)}" class="thumb" alt="">` : ''}</div>`;
      default: return `<input class="input" ${name} value="${esc(val)}" ${ro}>`;
    }
  }
  function editRecord(name, it) {
    const r = RES[name];
    const isNew = !it;
    const fields = r.fields.filter((f) => !['user', 'ref'].includes(f.type) && !['createdAt', 'updatedAt'].includes(f.k) && !(isNew && f.readonly));
    const wide = (f) => ['textarea', 'markdown', 'list', 'bool'].includes(f.type);
    openDrawer(`<header><div class="grow"><h2>${isNew ? 'Add' : 'Edit'} · ${esc(r.label)}</h2>${!isNew ? `<span class="faint small">Updated ${fmtD(it.updatedAt)}</span>` : ''}</div><button class="btn sm" id="dx">${ic('x')}</button></header>
      <form class="body" id="recF"><div class="card form cols">${fields.map((f) => f.type === 'bool' ? `<div style="grid-column:1/-1">${fieldInput(f, it?.[f.k])}</div>` : `<label class="field" style="${wide(f) ? 'grid-column:1/-1' : ''}"><span>${esc(f.label)}${f.required ? ' *' : ''}</span>${fieldInput(f, it?.[f.k])}${f.help ? `<small class="faint">${esc(f.help)}</small>` : ''}</label>`).join('')}</div>
      ${name === 'pages' ? `<div class="card"><header><h3>Preview</h3>${!isNew ? `<a class="btn sm" target="_blank" href="/p/${esc(it.slug)}">Open public page</a>` : ''}</header><div id="mdPrev" class="md"></div></div>` : ''}
      <div class="row" style="justify-content:flex-end">${!isNew ? '<button type="button" class="btn danger" id="recDel">Delete</button><span class="grow"></span>' : ''}<button type="button" class="btn" id="recCancel">Cancel</button><button class="btn primary">${isNew ? 'Add' : 'Save changes'}</button></div></form>`);
    $('#dx').onclick = closeDrawer; $('#recCancel').onclick = closeDrawer;
    const md = () => { if ($('#mdPrev')) $('#mdPrev').innerHTML = miniMd($('#recF [name=body]').value); };
    if ($('#mdPrev')) { md(); $('#recF [name=body]').oninput = md; }
    if ($('#recDel')) $('#recDel').onclick = async () => {
      if (await confirmBox('Delete this item?', 'This cannot be undone.', 'Delete', true)) { await run(null, () => api(`/r/${name}/${it._id}`, { method: 'DELETE' }), 'Deleted'); closeDrawer(); loadRecords(name); }
    };
    $('#recF').onsubmit = async (e) => {
      e.preventDefault();
      const body = {};
      for (const f of fields) {
        if (f.readonly) continue;
        const el = e.target.elements[f.k];
        if (!el) continue;
        body[f.k] = f.type === 'bool' ? el.checked : f.type === 'datetime' ? (el.value ? new Date(el.value).toISOString() : '') : el.value;
      }
      const ok = await run(e.submitter, () => api(isNew ? `/r/${name}` : `/r/${name}/${it._id}`, { method: isNew ? 'POST' : 'PUT', body }), isNew ? 'Added' : 'Saved — live in the app');
      if (ok) { closeDrawer(); loadRecords(name); }
    };
  }
  function miniMd(t) {
    let out = ''; let list = false;
    for (const raw of String(t || '').split('\n')) {
      const l = raw.trim();
      const inl = (x) => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      if (/^[-*] /.test(l)) { if (!list) { out += '<ul>'; list = true; } out += `<li>${inl(l.slice(2))}</li>`; continue; }
      if (list) { out += '</ul>'; list = false; }
      if (!l) continue;
      const h = l.match(/^(#{1,3}) (.*)$/);
      out += h ? `<h${h[1].length + 1}>${inl(h[2])}</h${h[1].length + 1}>` : `<p>${inl(l)}</p>`;
    }
    return out + (list ? '</ul>' : '');
  }
  async function downloadCsv(name) {
    const res = await fetch(`${API}/export/${name}`, { headers: { Authorization: 'Bearer ' + token } });
    if (!res.ok) return toast('Export failed', true);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await res.blob()); a.download = `ivora-${name}.csv`; a.click();
  }
  VIEWS.exportAll = async () => {
    await loadResources();
    $('#page').innerHTML = `<div class="card"><header><h2>Download data</h2><span class="muted small">CSV, opens in Excel / Google Sheets</span></header>
      <div class="grid g3">${[['users', 'Learners', 'users']].map(([k, l, i]) => `<button class="btn exp" data-u="${k}">${ic(i)} ${l}</button>`).join('')}
      ${Object.values(RES).map((r) => `<button class="btn exp" data-x="${r.name}">${ic(r.icon || 'list')} ${esc(r.label)}</button>`).join('')}</div></div>`;
    $$('[data-x]').forEach((b) => (b.onclick = () => run(b, () => downloadCsv(b.dataset.x))));
    $$('[data-u]').forEach((b) => (b.onclick = () => run(b, async () => {
      const res = await fetch(`${API}/users/export.csv`, { headers: { Authorization: 'Bearer ' + token } });
      const a = document.createElement('a'); a.href = URL.createObjectURL(await res.blob()); a.download = 'ivora-users.csv'; a.click();
    })));
  };


  // ---------- Server keys (.env) ----------
  const svcLabel = { simli: 'Simli video tutor', openai: 'OpenAI', razorpay: 'Razorpay', otp: 'WhatsApp OTP', firebase: 'Firebase push', did: 'D-ID', brain: 'AI brain (chat / quiz)' };
  const svcPill = (v) => {
    const t = String(v || 'not_configured');
    const cls = t.startsWith('ok') ? 'ok' : t === 'not_configured' ? '' : t.startsWith('dev') ? 'warn' : 'bad';
    const txt = { not_configured: 'not set', invalid_key: 'wrong key', no_credits: 'no credits', unreachable: 'unreachable' }[t] || t;
    return `<span class="pill ${cls}">${esc(txt)}</span>`;
  };
  const srcPill = (k) => ({ console: '<span class="pill ok">saved in admin</span>', env: '<span class="pill info">from .env</span>', default: '<span class="pill">default</span>', missing: '<span class="pill bad">required</span>', empty: '<span class="pill">not set</span>' }[k.source] || '');
  function envInput(k) {
    const ph = k.default ? `default: ${k.default}` : '';
    if (k.secret) {
      const big = k.type === 'textarea-secret';
      const hint = k.preview ? `saved ${k.preview} — paste to replace` : 'paste here';
      return big
        ? `<textarea class="input mono" rows="3" data-env="${k.key}" data-secret placeholder="${esc(hint)}"></textarea>`
        : `<div class="row nowrap"><input class="input mono" type="password" autocomplete="new-password" data-env="${k.key}" data-secret placeholder="${esc(hint)}"><button type="button" class="btn sm" data-eye title="Show">${ic('eye')}</button></div>`;
    }
    if (k.type === 'bool') return `<select class="input" data-env="${k.key}" data-orig="${esc(k.source === 'default' ? '' : k.value)}"><option value="">Default (${esc(k.default || 'off')})</option><option value="true" ${k.source !== 'default' && k.value === 'true' ? 'selected' : ''}>On</option><option value="false" ${k.source !== 'default' && k.value === 'false' ? 'selected' : ''}>Off</option></select>`;
    if (k.type === 'select') return `<select class="input" data-env="${k.key}" data-orig="${esc(k.source === 'default' ? '' : k.value)}"><option value="">Default (${esc(k.default || '—')})</option>${k.options.map((o) => `<option ${k.source !== 'default' && k.value === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    if (k.type === 'textarea') return `<textarea class="input" rows="3" data-env="${k.key}" data-orig="${esc(k.value)}" placeholder="${esc(ph)}">${esc(k.value)}</textarea>`;
    return `<input class="input ${k.type === 'number' ? '' : 'mono'}" ${k.type === 'number' ? 'type="number" step="any"' : ''} data-env="${k.key}" data-orig="${esc(k.source === 'default' ? '' : k.value)}" value="${esc(k.source === 'default' ? '' : k.value)}" placeholder="${esc(ph)}">`;
  }
  let envServices = null;
  VIEWS.keys = async () => {
    const d = await api('/env');
    const required = d.groups.reduce((n, g) => n + g.missing, 0);
    $('#pa').innerHTML = `<button class="btn" id="eCheck">${ic('pulse')} Check all services</button>`;
    $('#page').innerHTML = `
      <div class="card"><header><h2>Service status</h2><span class="muted small" id="eWhen">${envServices ? 'just checked' : 'checking…'}</span></header>
        <div class="svcgrid" id="eSvc">${Object.keys(svcLabel).map((k) => `<div class="svc"><b>${svcLabel[k]}</b><span data-svc="${k}">${envServices ? svcPill(envServices[k]) : '<span class="spinner sm"></span>'}</span></div>`).join('')}
          ${d.server.filter((x) => x.key === 'MONGODB_URI' || x.key === 'REDIS_URL').map((x) => `<div class="svc"><b>${esc(x.label)}</b><span>${svcPill(x.status === 'connected' || x.status === 'ready' ? 'ok' : x.status === 'memory' ? 'ok (memory)' : x.status)}</span></div>`).join('')}</div>
        ${required ? `<div class="banner bad" style="margin-top:12px">${ic('shield')}<div><b>${required} required key${required > 1 ? 's' : ''} missing</b> — fill the fields marked <span class="pill bad">required</span>.</div></div>` : '<div class="banner ok" style="margin-top:12px">All required keys are set.</div>'}
      </div>
      <div class="banner info">${ic('shield')}<div>Saved values are <b>encrypted</b> and used by the server <b>immediately</b> — no redeploy. A value saved here replaces the one in the server .env; <b>Reset</b> goes back to it. Secret keys are never shown again after saving.</div></div>
      <div class="row" style="margin-bottom:14px"><div class="grow" style="position:relative"><input class="input" id="eq" placeholder="Search keys, e.g. SIMLI, razorpay, OTP" style="padding-left:36px"><span style="position:absolute;left:11px;top:10px;width:16px;color:#9a9db5">${ic('search')}</span></div></div>
      ${d.groups.map((g) => `<div class="card envgroup" data-g="${g.id}"><header><div class="grow"><h2>${ic(g.icon || 'gear')} ${esc(g.title)}</h2><span class="muted small">${esc(g.note || '')}</span></div>${g.service ? `<span data-svc="${g.service}">${envServices ? svcPill(envServices[g.service]) : ''}</span>` : ''}</header>
        <div class="envrows">${g.keys.map((k) => `<div class="envrow" data-k="${k.key}" data-s="${esc((k.key + ' ' + k.label + ' ' + g.title).toLowerCase())}">
          <div class="el"><b>${esc(k.label)}</b>${k.danger ? ' <span class="pill warn">careful</span>' : ''}<div><code>${k.key}</code> ${srcPill(k)}</div>${k.hint ? `<small class="faint">${esc(k.hint)}</small>` : ''}</div>
          <div class="ei">${envInput(k)}</div>
          <div class="ea">${k.source === 'console' ? `<button type="button" class="btn sm" data-reset="${k.key}" title="Go back to the .env / default value">Reset</button>` : ''}</div></div>`).join('')}</div>
        <div class="row envfoot"><span class="muted small grow" data-msg></span>${g.id === 'simli' ? `<button type="button" class="btn" data-testcall>${ic('phone')} Test video call</button>` : ''}<button type="button" class="btn primary" data-save="${g.id}">Save ${esc(g.title.split(' — ')[0])}</button></div>
      </div>`).join('')}
      <div class="card"><header><h2>${ic('shield')} Server (read-only)</h2><span class="muted small">Change these only in the server .env — they need a restart</span></header>
        <div class="tablewrap"><table><tbody>${d.server.map((x) => `<tr><td><b>${esc(x.label)}</b><div><code>${x.key}</code></div></td><td>${svcPill(['connected', 'ready', 'set'].includes(x.status) ? 'ok' : x.status === 'memory' ? 'ok (memory)' : x.status === 'missing' ? 'not_configured' : x.status)}</td></tr>`).join('')}</tbody></table></div></div>`;

    const loadStatus = async () => {
      try {
        const r = await api('/env/status');
        envServices = r.services;
        $$('[data-svc]').forEach((el) => (el.innerHTML = svcPill(envServices[el.dataset.svc])));
        if ($('#eWhen')) $('#eWhen').textContent = 'checked ' + new Date().toLocaleTimeString();
      } catch (e) { toast(e.message, true); }
    };
    loadStatus();
    $('#eCheck').onclick = (e) => run(e.currentTarget, loadStatus, 'Checked');
    $('#eq').oninput = (e) => {
      const q = e.target.value.trim().toLowerCase();
      $$('.envrow').forEach((r) => (r.style.display = !q || r.dataset.s.includes(q) ? '' : 'none'));
      $$('.envgroup').forEach((g) => (g.style.display = $$('.envrow', g).some((r) => r.style.display !== 'none') ? '' : 'none'));
    };
    $$('[data-eye]').forEach((b) => (b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; }));
    const changedIn = (g) => {
      const values = {};
      $$('[data-env]', g).forEach((el) => {
        const v = el.value.trim();
        if (el.hasAttribute('data-secret')) { if (v) values[el.dataset.env] = v; }
        else if (v !== (el.dataset.orig || '')) values[el.dataset.env] = v;
      });
      return values;
    };
    $$('[data-env]').forEach((el) => (el.oninput = el.onchange = () => {
      const g = el.closest('.envgroup');
      const n = Object.keys(changedIn(g)).length;
      g.querySelector('[data-msg]').textContent = n ? `${n} unsaved change${n > 1 ? 's' : ''}` : '';
      el.closest('.envrow').classList.toggle('dirty', el.hasAttribute('data-secret') ? !!el.value.trim() : el.value.trim() !== (el.dataset.orig || ''));
    }));
    $$('[data-save]').forEach((b) => (b.onclick = async () => {
      const g = b.closest('.envgroup');
      const values = changedIn(g);
      if (!Object.keys(values).length) return toast('Nothing changed');
      const r = await run(b, () => api('/env', { method: 'PUT', body: { values, check: true } }), 'Saved — active now');
      if (r) { envServices = r.services || envServices; await VIEWS.keys(); const ng = $(`.envgroup[data-g="${g.dataset.g}"]`); if (ng) { ng.scrollIntoView({ block: 'start' }); ng.classList.add('flash'); const svc = ng.querySelector('[data-svc]'); ng.querySelector('[data-msg]').innerHTML = svc ? `Saved. Service now: ${svc.innerHTML}` : 'Saved.'; } }
    }));
    $$('[data-reset]').forEach((b) => (b.onclick = async () => {
      if (!(await confirmBox('Reset this value?', 'The value from the server .env (or the default) will be used again.', 'Reset'))) return;
      const r = await run(b, () => api('/env', { method: 'PUT', body: { values: { [b.dataset.reset]: '' }, check: true } }), 'Reset');
      if (r) { envServices = r.services || envServices; VIEWS.keys(); }
    }));
    $$('[data-testcall]').forEach((b) => (b.onclick = async () => {
      const r = await run(b, () => api('/keys/test-call', { body: { tutorId: 'ivora' } }), 'Tutor is ready');
      if (r) b.closest('.envgroup').querySelector('[data-msg]').innerHTML = `Tutor started. <a class="btn sm primary" target="_blank" rel="noopener" href="${esc(r.roomUrl)}">Open & talk</a> (allow the microphone · ends after 90 s)`;
    }));
  };

  // ---------- Help desk ----------
  VIEWS.tickets = async (status = '', page = 1, q = '') => {
    const d = await api(`/tickets?status=${status}&page=${page}&q=${encodeURIComponent(q)}`);
    const c = d.counts || {};
    $('#page').innerHTML = `<div class="grid g4">${['open', 'pending', 'resolved', 'closed'].map((k) => `<a class="card kpi" href="#/tickets?status=${k}"><div class="ic">${ic(k === 'open' ? 'inbox' : k === 'pending' ? 'clock' : 'shield')}</div><div><div class="v">${fmtN(c[k] || 0)}</div><div class="l">${k[0].toUpperCase() + k.slice(1)}</div></div></a>`).join('')}</div>
      <div class="card"><div class="row" style="margin-bottom:14px"><div class="grow" style="position:relative"><input class="input" id="tq" placeholder="Search subject" value="${esc(q)}" style="padding-left:36px"><span style="position:absolute;left:11px;top:10px;width:16px;color:#9a9db5">${ic('search')}</span></div></div>
      ${d.items.length ? `<div class="tablewrap"><table><thead><tr><th>Subject</th><th>Learner</th><th>Category</th><th>Priority</th><th>Status</th><th>Updated</th></tr></thead><tbody>
      ${d.items.map((t) => `<tr data-t="${t._id}"><td class="wrap"><b>${esc(t.subject)}</b></td><td>${esc(t.user?.name || '—')}<div class="faint small">+${esc(t.user?.phone || '')}</div></td><td>${esc(t.category)}</td><td>${pill(t.priority === 'high' ? 'failed' : t.priority === 'low' ? 'free' : 'active').replace(/failed|free|active/, t.priority)}</td><td>${pill(t.status === 'open' ? 'created' : t.status === 'resolved' ? 'ok' : t.status).replace('created', 'open')}</td><td>${ago(t.updatedAt)}</td></tr>`).join('')}
      </tbody></table></div>${pager(d)}` : '<div class="empty">No tickets here. 🎉</div>'}</div>`;
    let tm;
    $('#tq').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => VIEWS.tickets(status, 1, e.target.value), 350); };
    $$('[data-t]').forEach((r) => (r.onclick = () => openTicket(r.dataset.t, () => VIEWS.tickets(status, page, q))));
    bindPager($('#page'), (p) => VIEWS.tickets(status, p, q));
  };
  async function openTicket(id, after) {
    const { ticket: t } = await api('/tickets/' + id);
    openDrawer(`<header><div class="grow"><h2>${esc(t.subject)}</h2><span class="muted small">${esc(t.category)} · opened ${fmtD(t.createdAt)}</span></div><button class="btn sm" id="dx">${ic('x')}</button></header>
      <div class="body">
        <div class="card row"><div class="user-cell grow"><div class="av">${initials(t.user?.name)}</div><div><b>${esc(t.user?.name || 'Learner')}</b><div class="faint small">+${esc(t.user?.phone || '')} · ${esc(t.user?.plan || '')} · ${esc(t.user?.level || '')}${t.user?.city ? ' · ' + esc(t.user.city) : ''}</div></div></div>${t.user ? '<button class="btn sm" id="tUser">Open learner</button>' : ''}</div>
        <div class="card"><div class="transcript">${t.messages.map((m) => `<div class="msg ${m.from === 'admin' ? 'user' : 'tutor'}"><b>${m.from === 'admin' ? esc(m.by || 'Support') : 'Learner'} · ${fmtD(m.at)}</b>${esc(m.text).replace(/\n/g, '<br>')}</div>`).join('')}</div></div>
        <form class="card form" id="tR">
          <label class="field"><span>Reply (the learner gets a notification)</span><textarea class="input prose" name="text" rows="4" placeholder="Hi! Thanks for writing to us…"></textarea></label>
          <div class="form cols">
            <label class="field"><span>Status</span><select class="input" name="status">${['open', 'pending', 'resolved', 'closed'].map((s) => `<option ${s === t.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
            <label class="field"><span>Priority</span><select class="input" name="priority">${['low', 'normal', 'high'].map((s) => `<option ${s === t.priority ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
          </div>
          <div class="row" style="justify-content:flex-end"><button class="btn primary">${ic('send')} Send / update</button></div>
        </form></div>`);
    $('#dx').onclick = closeDrawer;
    if ($('#tUser')) $('#tUser').onclick = () => openUser(t.user._id);
    $('#tR').onsubmit = async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      const ok = await run(e.submitter, () => api(`/tickets/${id}/reply`, { body: v }), 'Updated');
      if (ok) { openTicket(id, after); after && after(); refreshCounters(); }
    };
  }

  // ---------- Analytics ----------
  const cOpts = () => ({ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 10, color: '#9a9db5' } }, y: { beginAtZero: true, grid: { color: '#eef0f7' }, ticks: { color: '#9a9db5', precision: 0 } } } });
  const barsOf = (arr, fmt = fmtN) => { const max = Math.max(1, ...arr.map((x) => x.n)); return arr.length ? `<div class="bars">${arr.map((x) => `<div class="bar"><span class="muted clip">${esc(String(x.k ?? '—').replace(/_/g, ' '))}</span><div class="track"><i style="width:${(x.n / max) * 100}%"></i></div><b class="num">${fmt(x.n)}</b></div>`).join('')}</div>` : '<p class="faint">No data yet</p>'; };
  const rangeSel = (cur, fn) => { $('#pa').innerHTML = `<select class="input" id="rng" style="width:auto">${[7, 30, 90, 365].map((d) => `<option value="${d}" ${d === cur ? 'selected' : ''}>Last ${d} days</option>`).join('')}</select>`; $('#rng').onchange = (e) => fn(Number(e.target.value)); };
  const kpiC = (icon, v, l, sub) => `<div class="card kpi"><div class="ic">${ic(icon)}</div><div><div class="v">${v}</div><div class="l">${l}</div>${sub ? `<div class="d">${sub}</div>` : ''}</div></div>`;

  VIEWS.anFunnel = async (days = 30) => {
    rangeSel(days, VIEWS.anFunnel);
    const d = await api('/analytics/funnel?days=' + days);
    const top = d.steps[0][1] || 1;
    $('#page').innerHTML = `<div class="card"><header><h2>Signup → paid</h2><span class="muted small">learners who joined in the last ${d.days} days</span></header>
      <div class="funnel">${d.steps.map(([l, n], i) => `<div class="fstep"><div class="fl"><b>${esc(l)}</b><span class="muted small">${i ? `${Math.round((n / Math.max(1, d.steps[i - 1][1])) * 100)}% of previous step` : 'start'}</span></div><div class="fbar"><i style="width:${Math.max(2, (n / top) * 100)}%"></i></div><b class="num">${fmtN(n)}</b><span class="pill info">${Math.round((n / top) * 100)}%</span></div>`).join('')}</div></div>
      <div class="banner info">${ic('help')}<div>Biggest drop-off: <b>${(() => { let w = null; let worst = 2; d.steps.forEach(([l, n], i) => { if (i) { const r = n / Math.max(1, d.steps[i - 1][1]); if (r < worst) { worst = r; w = `${d.steps[i - 1][0]} → ${l}`; } } }); return esc(w || '—'); })()}</b>. Try a push message or a banner aimed at that step.</div></div>`;
  };
  VIEWS.anRetention = async () => {
    const d = await api('/analytics/retention');
    const shade = (v) => (v == null ? '' : `background:rgba(91,107,255,${0.08 + (v / 100) * 0.8});color:${v > 45 ? '#fff' : 'inherit'}`);
    $('#page').innerHTML = `<div class="grid g4">${kpiC('pulse', fmtN(d.dau), 'Daily active')}${kpiC('users', fmtN(d.wau), 'Weekly active')}${kpiC('chart', fmtN(d.mau), 'Monthly active')}${kpiC('star', d.stickiness + '%', 'Stickiness (DAU/MAU)')}</div>
      <div class="card"><header><h2>Weekly cohorts</h2><span class="muted small">% of each week's new learners who practised in later weeks</span></header>
      <div class="tablewrap"><table class="cohort"><thead><tr><th>Joined week of</th><th>Learners</th>${[1, 2, 3, 4, 5].map((k) => `<th>Week ${k}</th>`).join('')}</tr></thead><tbody>
      ${d.rows.map((r) => `<tr><td>${fmtDay(r.week)}</td><td class="num">${fmtN(r.size)}</td>${r.cells.map((v) => `<td style="${shade(v)}" class="num">${v == null ? '' : v + '%'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  };
  VIEWS.anUsage = async (days = 30) => {
    rangeSel(days, VIEWS.anUsage);
    const d = await api('/analytics/usage?days=' + days);
    const modeName = (k) => ({ talk: 'Video talk', lesson: 'Video lesson', voice: 'Voice chat', help: 'Ask a doubt', onboarding: 'Welcome call' }[k] || k);
    $('#page').innerHTML = `<div class="grid g4">${kpiC('phone', fmtN(d.calls.reduce((a, b) => a + b, 0)), 'Sessions')}${kpiC('clock', fmtN(d.totalMinutes), 'Minutes spoken')}${kpiC('money', fmtR(d.estCostInr), 'Estimated AI cost', 'at ~₹6 per minute')}${kpiC('users', d.totalMinutes && d.calls.length ? (d.totalMinutes / Math.max(1, d.calls.reduce((a, b) => a + b, 0))).toFixed(1) + ' min' : '—', 'Average session')}</div>
      <div class="card"><header><h2>Sessions & minutes per day</h2></header><div class="chart"><canvas id="u1"></canvas></div></div>
      <div class="grid g3"><div class="card"><header><h2>By type</h2></header>${barsOf(d.byMode.map((x) => ({ k: modeName(x.k), n: x.n })))}</div>
      <div class="card"><header><h2>By tutor</h2></header>${barsOf(d.byTutor)}</div>
      <div class="card"><header><h2>By face service</h2></header>${barsOf(d.byProvider.map((x) => ({ k: x.k === 'none' ? 'voice only' : x.k, n: x.n })))}</div></div>
      <div class="card"><header><h2>Peak hours (IST)</h2></header><div class="chart" style="height:200px"><canvas id="u2"></canvas></div></div>`;
    if (!window.Chart) return;
    charts.push(new Chart($('#u1'), { type: 'bar', data: { labels: d.days.map((x) => x.slice(5)), datasets: [{ label: 'Sessions', data: d.calls, backgroundColor: '#22c8ff', borderRadius: 4 }, { label: 'Minutes', data: d.minutes, backgroundColor: '#8b1cff', borderRadius: 4 }] }, options: { ...cOpts(), plugins: { legend: { display: true } } } }));
    charts.push(new Chart($('#u2'), { type: 'bar', data: { labels: d.hours.map((_, h) => `${h}:00`), datasets: [{ data: d.hours, backgroundColor: '#5b6bff', borderRadius: 4 }] }, options: cOpts() }));
  };
  VIEWS.anRevenue = async (days = 30) => {
    rangeSel(days, VIEWS.anRevenue);
    const d = await api('/analytics/revenue?days=' + days);
    $('#page').innerHTML = `<div class="grid g4">${kpiC('money', fmtR(d.totalRevenue), 'Revenue', `last ${days} days`)}${kpiC('users', fmtN(d.payers), 'Paying learners (all time)')}${kpiC('chart', d.conversion + '%', 'Free → paid conversion')}${kpiC('tag', fmtN(d.coupons.used), 'Coupons used', `${fmtR(d.coupons.discount)} discount given`)}</div>
      <div class="card"><header><h2>Revenue per day</h2></header><div class="chart"><canvas id="v1"></canvas></div></div>
      <div class="grid g2"><div class="card"><header><h2>By plan</h2></header>${barsOf(d.byPlan.map((x) => ({ k: x.k, n: x.r })), fmtR)}</div>
      <div class="card"><header><h2>Plans vs wallet</h2></header>${barsOf(d.byPurpose.map((x) => ({ k: x.k === 'plan' ? 'Premium plans' : 'Wallet top-ups', n: x.r })), fmtR)}<p class="muted small" style="margin-top:12px">Average revenue per paying learner: <b>${fmtR(d.arppu)}</b></p></div></div>`;
    if (window.Chart) charts.push(new Chart($('#v1'), { type: 'line', data: { labels: d.days.map((x) => x.slice(5)), datasets: [{ data: d.revenue, borderColor: '#12a26f', backgroundColor: 'rgba(18,162,111,.12)', fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2.5 }] }, options: cOpts() }));
  };
  VIEWS.anLearning = async () => {
    const d = await api('/analytics/learning');
    $('#page').innerHTML = `<div class="grid g4">${kpiC('star', d.avgScore + '/100', 'Average call score', `${fmtN(d.scored)} scored calls`)}${kpiC('award', fmtN(d.certificates), 'Certificates')}${kpiC('book', fmtN(d.words), 'Words saved')}${kpiC('target', fmtN(d.challenges), 'Challenges done')}</div>
      <div class="card"><header><h2>Lessons</h2><span class="muted small">most started first</span></header>${d.lessons.length ? `<div class="tablewrap"><table><thead><tr><th>Lesson</th><th>Started</th><th>Completed</th><th>Completion</th><th>Avg best score</th></tr></thead><tbody>${d.lessons.map((l) => `<tr><td>${esc(l.id)}</td><td class="num">${fmtN(l.started)}</td><td class="num">${fmtN(l.done)}</td><td><div class="track mini"><i style="width:${l.rate}%"></i></div> ${l.rate}%</td><td class="num">${l.avg}</td></tr>`).join('')}</tbody></table></div>` : '<p class="faint">No lessons taken yet.</p>'}</div>
      <div class="grid g2"><div class="card"><header><h2>Levels</h2></header>${barsOf(d.levels)}</div><div class="card"><header><h2>Goals</h2></header>${barsOf(d.goals)}</div></div>
      <div class="grid g2"><div class="card"><header><h2>Home languages</h2></header>${barsOf(d.langs)}</div><div class="card"><header><h2>Cities</h2></header>${barsOf(d.cities)}</div></div>`;
  };
  VIEWS.anEngagement = async () => {
    const d = await api('/analytics/engagement');
    const people = (arr, val) => arr.length ? `<div class="tablewrap"><table><tbody>${arr.map((u, i) => `<tr><td style="width:30px" class="muted">${i + 1}</td><td><b>${esc(u.name)}</b><div class="faint small">+${esc(u.phone)}${u.city ? ' · ' + esc(u.city) : ''}</div></td><td class="num">${val(u)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="faint">No data yet</p>';
    $('#page').innerHTML = `<div class="grid g2"><div class="card"><header><h2>Streaks</h2><span class="muted small">current streak of every learner</span></header>${barsOf(d.streaks)}</div>
      <div class="card"><header><h2>Badges earned</h2></header>${barsOf(d.badges)}</div></div>
      <div class="grid g2"><div class="card"><header><h2>Top learners (XP)</h2></header>${people(d.topXp, (u) => `${fmtN(u.xp)} XP · ${u.streak}🔥`)}</div>
      <div class="card"><header><h2>Top inviters</h2></header>${people(d.topReferrers, (u) => `${fmtN(u.n)} friends`)}</div></div>
      <div class="card"><header><h2>Notifications (30 days)</h2></header>${d.notifications.length ? `<div class="tablewrap"><table><thead><tr><th>Type</th><th>Sent</th><th>Opened in app</th></tr></thead><tbody>${d.notifications.map((n) => `<tr><td>${pill(n.k)}</td><td class="num">${fmtN(n.n)}</td><td>${n.readRate}%</td></tr>`).join('')}</tbody></table></div>` : '<p class="faint">None yet</p>'}</div>`;
  };

  // ---------- Boot ----------
  async function boot() {
    if (!token) return renderLogin();
    try { me = (await api('/me')).admin; } catch { return renderLogin(); }
    shell();
    loadResources().catch(() => {}).finally(route);
    setInterval(() => me && refreshCounters(), 60000);
  }
  boot();
})();
