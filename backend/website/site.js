// Ivora AI website: live prices, tutors, FAQ and support links from the same server the app uses.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  $('#yr').textContent = new Date().getFullYear();

  // nav
  const nav = $('#nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
  $('#burger').onclick = () => $('#links').classList.toggle('open');
  document.querySelectorAll('#links a').forEach((a) => (a.onclick = () => $('#links').classList.remove('open')));

  // reveal on scroll
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  document.querySelectorAll('.fcard, .tcard, .step, .pcard, .w, .goalgrid > *, .faq details').forEach((el) => { el.classList.add('reveal'); io.observe(el); });

  // tutors talk when visible / hovered
  const vio = new IntersectionObserver((es) => es.forEach((e) => { const v = e.target; if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }), { threshold: 0.4 });
  document.querySelectorAll('.tv video').forEach((v) => vio.observe(v));

  // live data
  fetch('/api/app-config').then((r) => r.json()).then((c) => {
    const app = c.app || {};
    if (c.limits?.freeDailyMinutes) $('#freeMin').textContent = c.limits.freeDailyMinutes;
    if (app.supportEmail) { $('#mail').textContent = app.supportEmail; $('#mail').href = `mailto:${app.supportEmail}`; }
    if (app.supportPhone) { const w = $('#wa'); w.hidden = false; w.textContent = `WhatsApp ${app.supportPhone}`; w.href = `https://wa.me/${String(app.supportPhone).replace(/\D/g, '')}`; }
    const plans = c.plans || [];
    const perks = ['More minutes of video & voice calls', 'All role-plays unlocked', 'Detailed feedback after every call', 'Certificates for every level'];
    $('#prices').insertAdjacentHTML('beforeend', plans.map((p) => `
      <div class="pcard ${p.badge ? 'hot' : ''}">${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}
        <h3>${esc(p.title)}</h3><div class="amt">₹${Number(p.price).toLocaleString('en-IN')}</div><p class="pnote">${esc(p.note || `${p.days} days`)}</p>
        <ul>${(c.limits?.premiumDailyMinutes ? [`<b>${c.limits.premiumDailyMinutes}</b> minutes of calls every day`] : []).concat(perks.slice(1)).map((x) => `<li>${x}</li>`).join('')}</ul>
        <a href="/download" class="btn ${p.badge ? 'grad' : 'ghost'} dl-link">Get ${esc(p.title)}</a></div>`).join(''));
    (c.tutors || []).forEach((t) => { const card = document.querySelector(`.tcard[data-id="${t.id}"]`); if (card) { if (t.name) $('h3', card).textContent = t.name; if (t.tagline) $('p', card).textContent = t.tagline; } });
  }).catch(() => {});

  fetch('/api/content/faq').then((r) => r.json()).then((d) => {
    const groups = d.groups || [];
    if (!groups.length) return;
    $('#faqList').innerHTML = groups.map((g) => `<p class="cat">${esc(g.title)}</p>` + g.items.map((x) => `<details><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join('')).join('');
  }).catch(() => {});

  fetch('/download/info').then((r) => r.json()).then((d) => {
    if (!d.available) {
      document.querySelectorAll('.dl-link').forEach((a) => { a.href = '#download'; });
      $('#dlInfo').textContent = 'The app is launching soon — check back shortly.';
    } else if (d.version) {
      $('#dlInfo').textContent = `Version ${d.version}${d.sizeMb ? ` · ${d.sizeMb} MB` : ''} · Android 7.0 or newer · iPhone app coming soon`;
    }
  }).catch(() => {});
})();
