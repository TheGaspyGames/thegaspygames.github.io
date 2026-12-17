'use strict';

(() => {
  const header = document.querySelector('header');
  const toggle = header.querySelector('.toggle');
  const links = header.querySelector('.links');
  const compact = matchMedia('(max-width: 48rem)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const expanded = () => toggle.getAttribute('aria-expanded') === 'true';
  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  }
  function resizeNav() {
    if (compact.matches && links.contains(document.activeElement)) {
      toggle.hidden = false;
      toggle.focus({ preventScroll: true });
    }
    if (!compact.matches && document.activeElement === toggle) {
      links.querySelector('a').focus({ preventScroll: true });
    }
    toggle.hidden = !compact.matches;
    setMenu(false);
  }

  toggle.addEventListener('click', () => setMenu(!expanded()));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && expanded()) {
      setMenu(false);
      toggle.focus({ preventScroll: true });
    }
  });
  document.addEventListener('click', event => {
    if (expanded() && !toggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (expanded() && !header.contains(event.target)) setMenu(false);
  });
  compact.addEventListener('change', resizeNav);
  resizeNav();
  header.classList.add('enhanced');

  // One scroll listener. Re-read geometry after resizing or changing font metrics.
  const progress = header.querySelector('.reading-progress');
  const sections = [...document.querySelectorAll('main section[id]')];
  const anchors = [...links.querySelectorAll('a[href^="#"]')];
  let thresholds = [];
  let active;
  let frame;
  let distance;

  function update() {
    frame = 0;
    const y = Math.max(0, window.scrollY);
    progress.style.transform = 'scaleX(' + (distance > 0 ? Math.min(1, y / distance) : 0) + ')';
    let selected = '';
    for (const { top, hash } of thresholds) {
      if (top > y) break;
      selected = hash;
    }
    if (distance > 0 && y >= distance - 1) selected = '#sobre-mi';
    if (selected === active) return;
    active = selected;
    for (const a of anchors) {
      if (a.hash === active) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function measure() {
    const offset = header.offsetHeight + 40;
    distance = document.documentElement.scrollHeight - innerHeight;
    thresholds = sections.map(section => ({
      top: section.getBoundingClientRect().top + scrollY - offset,
      hash: '#' + section.id
    }));
    schedule();
  }
  addEventListener('resize', measure);
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('pageshow', measure);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body);
  measure();

  const handle = document.querySelector('#profile-handle');
  const copy = document.querySelector('#copy-handle');
  const announcement = document.querySelector('.copy-status');
  let timer;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    clearTimeout(timer);
    const alias = handle.textContent.trim();
    try {
      await navigator.clipboard.writeText(alias);
      announcement.textContent = '¡Listo! Copiaste ' + alias + '.';
    } catch {
      // File previews, insecure contexts or denied permissions: leave the actual text selected.
      const selection = window.getSelection();
      if (selection) {
        selection.removeAllRanges();
        const range = document.createRange();
        range.selectNodeContents(handle);
        selection.addRange(range);
      }
      announcement.textContent = selection ? 'Copia el usuario de Discord seleccionado.' : 'Copia el usuario que aparece arriba.';
    }
    timer = setTimeout(() => { announcement.textContent = ''; }, 4000);
  });

  // A short, one-time reveal keeps the original motion without offscreen timers.
  if (!reduced.matches && 'IntersectionObserver' in window && Element.prototype.animate) {
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (reduced.matches || target.matches(':focus-within')) continue;
        target.animate([
          { opacity: .68, translate: '0 12px' },
          { opacity: 1, translate: '0 0' }
        ], { duration: 320, easing: 'ease-out' });
      }
    });
    document.querySelectorAll('.project, .community, .record').forEach(item => observer.observe(item));
  }

  // Optional read-only Discord profile. No service is necessary for the static site.
  const endpoint = document.querySelector('meta[name="discord-profile-endpoint"]').content.trim();
  if (!endpoint) return;
  let url;
  try {
    url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.username || url.password) return;
  } catch { return; }

  const avatar = document.getElementById('profile-avatar');
  const fallback = avatar.getAttribute('src');
  const displayName = document.getElementById('profile-name');
  let applied = fallback;
  let running = false;

  async function syncProfile() {
    if (running || document.hidden) return;
    running = true;
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(5000), credentials: 'omit', cache: 'no-store', redirect: 'error'
      });
      if (!res.ok) return;
      const profile = await res.json();
      if (typeof profile.username !== 'string' || !profile.username.trim() || profile.username.length > 80) return;
      handle.textContent = profile.username.trim();
      displayName.textContent = typeof profile.displayName === 'string' && profile.displayName.trim() &&
        profile.displayName.length <= 80 ? profile.displayName : profile.username;
      if (reduced.matches) return;

      let next = fallback;
      if (typeof profile.avatarUrl === 'string') {
        try {
          const candidate = new URL(profile.avatarUrl);
          const avatarPath = /^\/(avatars\/\d{17,20}\/(?:a_)?[0-9a-f]{32}\.(?:webp|gif|png)|embed\/avatars\/[0-5]\.png)$/;
          if (candidate.protocol === 'https:' && candidate.hostname === 'cdn.discordapp.com' &&
              !candidate.username && !candidate.password && avatarPath.test(candidate.pathname)) {
            next = candidate.href;
          }
        } catch { /* Non-URL values keep the original avatar. */ }
      }
      if (next !== applied) {
        const image = new Image();
        image.referrerPolicy = 'no-referrer';
        image.onload = () => { if (applied === next) avatar.src = next; };
        image.onerror = () => { if (applied === next) applied = avatar.getAttribute('src') || fallback; };
        applied = next;
        image.src = next;
      }
    } catch { /* Keep the last valid profile on network or endpoint failures. */ }
    finally { running = false; }
  }
  syncProfile();
  setInterval(syncProfile, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncProfile(); });
})();
