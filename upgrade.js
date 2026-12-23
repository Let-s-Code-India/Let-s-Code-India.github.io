(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 1. Scroll progress bar
  const bar = document.body.appendChild(document.createElement('div'));
  bar.className = 'progress';
  addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  }, { passive: true });

  // 2. Sections appear as you reach them; menu shows where you are
  const sections = document.querySelectorAll('main section[id]');
  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('js');
    const show = new IntersectionObserver((list) => list.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); show.unobserve(e.target); }
    }), { rootMargin: '0px 0px -60px' });
    document.querySelectorAll('.section-heading, .intro-grid > div').forEach((el) => { el.classList.add('rise'); show.observe(el); });
    const spy = new IntersectionObserver((list) => list.forEach((e) => {
      if (!e.isIntersecting) return;
      document.querySelectorAll('.sidebar nav a[href^="#"]').forEach((a) => {
        if (a.hash === '#' + e.target.id) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    }), { rootMargin: '-40% 0px -55%' });
    sections.forEach((s) => spy.observe(s));
  }

  // 3. Moving "network" behind the hero, with a pause button
  const hero = document.querySelector('.hero');
  if (hero && !still) {
    const canvas = hero.insertBefore(document.createElement('canvas'), hero.firstChild);
    canvas.className = 'hero-net';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    const dots = Array.from({ length: innerWidth < 700 ? 25 : 55 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) / 2500, vy: (Math.random() - .5) / 2500 }));
    let paused = false, visible = true, frame = 0;
    function draw() {
      const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
      ctx.fillStyle = ctx.strokeStyle = '#8a5cff';
      dots.forEach((d, i) => {
        d.x = (d.x + d.vx + 1) % 1; d.y = (d.y + d.vy + 1) % 1;
        ctx.globalAlpha = .8; ctx.fillRect(d.x * w, d.y * h, 3, 3);
        dots.slice(i + 1).forEach((o) => {
          const gap = Math.hypot((d.x - o.x) * w, (d.y - o.y) * h);
          if (gap < 130) { ctx.globalAlpha = 1 - gap / 130; ctx.beginPath(); ctx.moveTo(d.x * w, d.y * h); ctx.lineTo(o.x * w, o.y * h); ctx.stroke(); }
        });
      });
      frame = paused || !visible ? 0 : requestAnimationFrame(draw);
    }
    const resume = () => { if (!frame && !paused && visible) frame = requestAnimationFrame(draw); };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; resume(); }).observe(hero);
    const button = hero.appendChild(document.createElement('button'));
    button.type = 'button'; button.className = 'motion-toggle'; button.textContent = 'Pause motion';
    button.addEventListener('click', () => {
      paused = !paused; hero.classList.toggle('paused', paused);
      button.textContent = paused ? 'Play motion' : 'Pause motion'; resume();
    });
    resume();
  }

  // 4. Projects hosted elsewhere, listed in data/platforms.json
  const list = document.querySelector('#platform-list');
  if (list) fetch('data/platforms.json').then((r) => r.json()).then((items) => {
    items.filter((p) => /^https:\/\//.test(p.url)).forEach((p) => {
      const card = list.appendChild(document.createElement('article'));
      card.className = 'website-card';
      const title = card.appendChild(document.createElement('h3'));
      const tag = card.appendChild(document.createElement('span'));
      const link = card.appendChild(document.createElement('a'));
      title.textContent = p.name; tag.className = 'platform-tag'; tag.textContent = 'Hosted on ' + p.platform;
      link.href = p.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'Visit website ↗';
    });
    if (list.children.length) { document.querySelector('#platforms').hidden = false; document.querySelector('[data-platform-link]').hidden = false; }
  }).catch(() => {});
})();

// 5. Quick search (Ctrl+K) and live "pulse" built from data/repos.json
(function () {
  const make = (tag, parent, text, cls) => {
    const el = parent.appendChild(document.createElement(tag));
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const box = make('dialog', document.body, '', 'finder');
  box.setAttribute('aria-label', 'Quick search');
  const input = make('input', box);
  input.type = 'search'; input.placeholder = 'Search pages and projects'; input.setAttribute('aria-label', 'Search pages and projects');
  const results = make('div', box);
  const open = make('button', document.body, 'Search (Ctrl+K)', 'finder-open');
  open.type = 'button';
  const items = [['Home', '/'], ['Contact', '/contact/'], ['Privacy', '/privacy/'], ['Terms', '/terms/'], ['Security', '/security/'], ['Licenses', '/licenses/']];
  function render() {
    results.replaceChildren();
    const q = input.value.trim().toLowerCase();
    const found = items.filter((i) => i[0].toLowerCase().includes(q)).slice(0, 8);
    found.forEach(([name, url]) => { make('a', results, name).href = url; });
    if (!found.length) make('p', results, 'Nothing found. Try a shorter word.');
  }
  const show = () => { if (!box.open) { input.value = ''; render(); box.showModal(); } };
  open.addEventListener('click', show);
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') results.querySelector('a')?.click(); });
  box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('a')) box.close(); });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); show(); } });

  fetch('/data/repos.json').then((r) => r.json()).then((all) => {
    const repos = all.filter((r) => !r.fork && !r.archived && r.name !== '.github');
    repos.forEach((r) => items.push([r.name, r.html_url]));
    const pulse = document.querySelector('#pulse-body');
    if (!pulse || !repos.length) return;
    const recent = make('div', pulse);
    make('h3', recent, 'Recently updated');
    [...repos].sort((a, b) => Date.parse(b.pushed_at) - Date.parse(a.pushed_at)).slice(0, 5).forEach((r) => {
      const row = make('a', recent, '', 'pulse-row');
      row.href = r.html_url;
      make('span', row, r.name);
      make('span', row, new Date(r.pushed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }));
    });
    const mix = make('div', pulse);
    make('h3', mix, 'Projects by main language');
    const count = {};
    repos.forEach((r) => { if (r.language) count[r.language] = (count[r.language] || 0) + 1; });
    const top = Math.max(...Object.values(count));
    Object.entries(count).sort((a, b) => b[1] - a[1]).forEach(([name, n]) => {
      const row = make('div', mix, '', 'pulse-row');
      make('span', row, name); make('span', row, String(n));
      make('i', row).style.width = `${(n / top) * 100}%`;
    });
    document.querySelector('#pulse').hidden = false;
  }).catch(() => {});
})();
