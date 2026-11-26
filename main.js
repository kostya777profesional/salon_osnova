/* ============================================================
   ОСНОВА — interactions
   - header state, phone bar, mobile menu
   - gentle reveals (one pass, respectful)
   - colour stories: pinned, scroll-scrubbed, no library
   ============================================================ */
(function () {
  'use strict';

  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phoneMQ = window.matchMedia('(max-width: 820px)');

  /* ---------------- header + phone bar ---------------- */
  const nav = $('[data-nav]');
  const hero = $('.hero');
  const phonebar = $('[data-phonebar]');
  let heroBottom = 0;

  function measureHero() {
    heroBottom = hero ? hero.offsetHeight - 80 : 500;
  }

  function onScrollHeader() {
    const y = window.scrollY;
    if (nav) nav.classList.toggle('is-solid', y > heroBottom);
    if (phonebar) {
      const show = y > heroBottom && !document.body.classList.contains('menu-open');
      phonebar.classList.toggle('is-visible', show);
    }
  }

  measureHero();
  onScrollHeader();

  const closeSection = document.getElementById('booking');
  if (closeSection && 'IntersectionObserver' in window) {
    const closeIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => document.body.classList.toggle('at-close', e.isIntersecting));
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.02 });
    closeIO.observe(closeSection);
  }
  window.addEventListener('scroll', onScrollHeader, { passive: true });
  window.addEventListener('resize', measureHero);

  /* ---------------- mobile menu ---------------- */
  const burger = $('[data-burger]');
  const menu = $('[data-menu]');
  const menuClose = $('[data-menu-close]');
  let lastFocus = null;

  function openMenu() {
    if (!menu || !burger) return;
    lastFocus = document.activeElement;
    menu.hidden = false;
    burger.setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open');
    document.body.style.overflow = 'hidden';
    if (phonebar) phonebar.classList.remove('is-visible');
    const first = $('a', menu);
    if (first) first.focus({ preventScroll: true });
  }

  function closeMenu() {
    if (!menu || !burger) return;
    menu.hidden = true;
    burger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    onScrollHeader();
  }

  if (burger) burger.addEventListener('click', openMenu);
  if (menuClose) menuClose.addEventListener('click', closeMenu);
  $$('a', menu || document.createElement('div')).forEach((a) => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu && !menu.hidden) closeMenu();
  });

  /* ---------------- gentle reveals ---------------- */
  const reveals = $$('.reveal');
  if (reveals.length) {
    if (reduced.matches || !('IntersectionObserver' in window)) {
      reveals.forEach((el) => el.classList.add('is-in'));
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
      reveals.forEach((el) => io.observe(el));
      setTimeout(() => reveals.forEach((el) => el.classList.add('is-in')), 3500);
    }
  }

  /* ---------------- open now (Yekaterinburg) ---------------- */
  const openEl = $('[data-open-now]');
  if (openEl) {
    try {
      const parts = new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'Asia/Yekaterinburg', hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(new Date());
      const get = (t) => parts.find((p) => p.type === t).value;
      const mins = parseInt(get('hour'), 10) * 60 + parseInt(get('minute'), 10);
      const OPEN = 9 * 60 + 15;
      const CLOSE = 21 * 60;
      if (mins >= OPEN && mins < CLOSE) {
        openEl.textContent = 'Сейчас открыто · до 21:00';
        openEl.classList.add('is-open');
      } else if (mins < OPEN) {
        openEl.textContent = 'Сейчас закрыто · откроется в 9:15';
      } else {
        openEl.textContent = 'Сейчас закрыто · откроется завтра в 9:15';
      }
    } catch (e) {
      openEl.remove();
    }
  }

  /* ---------------- colour stories ---------------- */
  const section = $('[data-stories]');
  if (!section) return;
  const stage = $('[data-stories-stage]', section);
  const stories = $$('[data-story]', section);
  const frames = stories.map((s) => $('.story__frame', s));
  const imgs = frames.map((f) => f ? $('img', f) : null);
  const copies = stories.map((s) => $('.story-copy', s));
  const currentEl = $('[data-stories-current]', section);
  const tickEls = $$('[data-stories-ticks] button', section);
  const indexBtns = $$('[data-stories-index] button', section);
  const hint = $('.stories__hint', section);
  const n = stories.length;

  if (!n) return;

  const parse = (hex) => {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const bgs = stories.map((s) => parse(s.dataset.bg || '#f4f1ea'));
  const inks = stories.map((s) => parse(s.dataset.ink || '#141312'));
  const mix = (a, b, t) => [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
  const rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';

  let active = -1;
  let raf = null;
  let live = false;

  function update() {
    raf = null;
    if (!live) return;
    const vh = window.innerHeight;
    const rect = section.getBoundingClientRect();
    if (rect.bottom < -vh || rect.top > vh) {
      document.body.classList.remove('in-stories');
      return;
    }
    const total = section.offsetHeight - vh;
    if (total <= 0) return;
    const p = clamp(-rect.top / total, 0, 1);
    const pos = p * (n - 1);

    const idx = clamp(Math.floor(pos + 0.25), 0, n - 1);
    stage.style.backgroundColor = rgb(bgs[idx]);
    stage.style.color = rgb(inks[idx]);
    stage.style.setProperty('--soft', stories[idx].dataset.soft || '');

    for (let i = 0; i < n; i++) {
      const d = pos - i;
      const frame = frames[i];
      if (frame) {
        const reveal = d < 0 ? clamp((0.5 + d) / 0.5, 0, 1) : 1;
        const clip = (1 - reveal) * 100;
        frame.style.clipPath = 'inset(' + clip.toFixed(3) + '% 0 0 0)';
      }
      const img = imgs[i];
      if (img) {
        const s = 1 + 0.03 * Math.min(1, Math.abs(d));
        img.style.transform = 'scale(' + s.toFixed(4) + ')';
      }
      const copy = copies[i];
      if (copy) copy.classList.toggle('is-active', i === idx);
    }

    if (idx !== active) {
      active = idx;
      if (currentEl) currentEl.textContent = String(idx + 1).padStart(2, '0');
      tickEls.concat(indexBtns).forEach((el) => {
        const i = parseInt(el.dataset.goto || '0', 10);
        el.classList.toggle('is-current', i === idx);
        if (i === idx) el.setAttribute('aria-current', 'true');
        else el.removeAttribute('aria-current');
      });
    }
    if (hint) hint.style.opacity = p > 0.02 ? '0' : '';
    section.classList.toggle('is-scrolled', p > 0.02);
    document.body.classList.toggle('in-stories', p < 0.999);
  }

  function onScrollStories() {
    if (raf) return;
    raf = requestAnimationFrame(update);
  }

  function enable() {
    if (live) return;
    live = true;
    section.classList.add('is-live');
    active = -1;
    update();
  }

  function disable() {
    if (!live) return;
    live = false;
    section.classList.remove('is-live');
    stage.style.backgroundColor = '';
    stage.style.color = '';
    frames.forEach((f) => { if (f) f.style.clipPath = ''; });
    imgs.forEach((im) => { if (im) im.style.transform = ''; });
    copies.forEach((c) => { if (c) { c.style.opacity = ''; c.style.transform = ''; c.classList.remove('is-active'); } });
    if (currentEl) currentEl.textContent = '01';
    tickEls.concat(indexBtns).forEach((el) => {
      el.classList.toggle('is-current', el.dataset.goto === '0');
      el.classList.remove('is-done');
    });
    document.body.classList.remove('in-stories');
  }

  function syncMode() {
    if (reduced.matches) {
      disable();
    } else {
      enable();
    }
  }

  syncMode();

  tickEls.concat(indexBtns).forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = parseInt(btn.dataset.goto || '0', 10);
      const vh = window.innerHeight;
      const total = section.offsetHeight - vh;
      const top = section.getBoundingClientRect().top + window.scrollY;
      const target = top + (i / (n - 1)) * total + (i === n - 1 ? -2 : 1);
      window.scrollTo({ top: target, behavior: reduced.matches ? 'auto' : 'smooth' });
    });
  });

  window.addEventListener('scroll', onScrollStories, { passive: true });
  window.addEventListener('resize', () => {
    measureHero();
    onScrollStories();
  });
  if (reduced.addEventListener) reduced.addEventListener('change', syncMode);
  if (phoneMQ.addEventListener) phoneMQ.addEventListener('change', onScrollStories);

  /* pause when the tab is hidden */
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) onScrollStories();
  });
})();
