/* Belena web deck engine: offline, no dependencies.
   Keys: → / Space / PageDown / Enter / click = next   ← / PageUp = back
         F = fullscreen   T = timer   Home / End = first / last slide   G = go to slide number */
(function () {
  const deck = document.querySelector('.deck');
  const slides = [...document.querySelectorAll('.slide')];
  const params = new URLSearchParams(location.search);
  const PRINT = params.has('print');
  let cur = 0, step = 0;

  // ---------- scaling ----------
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    deck.style.transform = `translate(-50%,-50%) scale(${s})`;
  }
  addEventListener('resize', fit); fit();

  // ---------- split words ----------
  document.querySelectorAll('.words').forEach(el => {
    const base = +(el.dataset.wd || 0), gap = +(el.dataset.wg || 0.07); let i = 0;
    [...el.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w'; w.textContent = t;
          w.style.transitionDelay = (base + i++ * gap).toFixed(2) + 's'; frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') {
        n.classList.add('w'); n.style.transitionDelay = (base + i++ * gap).toFixed(2) + 's';
      }
    });
  });

  // ---------- steps ----------
  function stepsOf(slide) {
    let m = 0;
    slide.querySelectorAll('[data-step]').forEach(e => { m = Math.max(m, +e.dataset.step); });
    return m;
  }
  slides.forEach(s => { s._max = stepsOf(s); });

  function shown(el) {
    for (let n = el; n && n !== document; n = n.parentElement) {
      if (n.classList && n.classList.contains('slide')) return n.classList.contains('active');
      if (n.dataset && n.dataset.step !== undefined) {
        if (!n.classList.contains('on') || n.classList.contains('gone')) return false;
      }
    }
    return true;
  }

  function countUp(el) {
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0);
    const pre = el.dataset.pre || '', suf = el.dataset.suf || '';
    const dur = +(el.dataset.dur || 1400), t0 = performance.now();
    cancelAnimationFrame(el._raf);
    const tick = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = pre + (to * e).toFixed(dec) + suf;
      if (k < 1) el._raf = requestAnimationFrame(tick);
    };
    el._raf = requestAnimationFrame(tick);
  }

  function apply(slide, s, instant) {
    slide.dataset.s = s;
    slide.querySelectorAll('[data-acc]').forEach(a => {
      const m = a.dataset.acc.split(','), v = m[Math.min(s, m.length - 1)];
      a.classList.remove('x1', 'x2', 'x3'); if (v !== '0') a.classList.add('x' + v);
    });
    slide.querySelectorAll('[data-step]').forEach(e => {
      const a = +e.dataset.step, b = e.dataset.until !== undefined ? +e.dataset.until : Infinity;
      e.classList.toggle('on', s >= a);
      e.classList.toggle('gone', s >= b);
    });
    // count-ups
    slide.querySelectorAll('[data-count]').forEach(el => {
      const vis = shown(el);
      if (vis && !el._done) { el._done = true; if (instant) { el.textContent = (el.dataset.pre||'') + (+el.dataset.count).toFixed(+(el.dataset.dec||0)) + (el.dataset.suf||''); } else setTimeout(() => countUp(el), +(el.dataset.delay || 300)); }
      if (!vis) { el._done = false; el.textContent = (el.dataset.pre||'') + '0' + (el.dataset.suf||''); }
    });
    // videos: play the ones that are visible
    slide.querySelectorAll('video').forEach(v => {
      if (shown(v)) { if (v.paused) { const p = v.play(); if (p) p.catch(() => {}); } }
      else v.pause();
    });
  }

  function go(i, s, instant) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    const prev = slides[cur];
    if (i !== cur || !prev.classList.contains('active')) {
      prev.classList.remove('active');
      prev.querySelectorAll('video').forEach(v => v.pause());
      prev.querySelectorAll('[data-count]').forEach(el => { el._done = false; });
      cur = i;
      const sl = slides[cur];
      sl.classList.add('active');
      sl.querySelectorAll('video').forEach(v => { try { v.currentTime = 0; } catch (e) {} });
    }
    step = Math.max(0, Math.min(s, slides[cur]._max));
    apply(slides[cur], step, instant);
    history.replaceState(null, '', '#' + (cur + 1) + (step ? '.' + step : ''));
    bar.style.width = ((cur + (step / (slides[cur]._max + 1))) / (slides.length - 1) * 100) + '%';
  }
  const next = () => { if (step < slides[cur]._max) go(cur, step + 1); else if (cur < slides.length - 1) go(cur + 1, 0); };
  const prev = () => { if (step > 0) go(cur, step - 1); else if (cur > 0) go(cur - 1, slides[cur - 1]._max, true); };

  // ---------- UI ----------
  const bar = document.createElement('div'); bar.className = 'progress'; document.body.appendChild(bar);
  const timer = document.createElement('div'); timer.className = 'timer'; document.body.appendChild(timer);
  let t0 = null, tShow = false;
  setInterval(() => {
    if (!t0) return;
    const sec = Math.floor((Date.now() - t0) / 1000);
    timer.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
    timer.classList.toggle('warn', sec >= 13 * 60);
  }, 500);

  addEventListener('keydown', e => {
    if (!t0 && ['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key)) t0 = Date.now();
    switch (e.key) {
      case 'ArrowRight': case ' ': case 'PageDown': case 'Enter': case 'ArrowDown': e.preventDefault(); next(); break;
      case 'ArrowLeft': case 'PageUp': case 'Backspace': case 'ArrowUp': e.preventDefault(); prev(); break;
      case 'Home': go(0, 0); break;
      case 'End': go(slides.length - 1, 0); break;
      case 'f': case 'F': document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); break;
      case 't': case 'T': tShow = !tShow; timer.classList.toggle('show', tShow); if (!t0) t0 = Date.now(); break;
      case 'r': case 'R': t0 = Date.now(); break;
      case 'g': case 'G': { const n = prompt('Go to slide (1–' + slides.length + ')'); if (n) go(+n - 1, 0); break; }
    }
  });
  addEventListener('click', e => {
    if (e.target.closest('a, button, .noclick')) return;
    if (!t0) t0 = Date.now();
    (e.clientX < innerWidth * 0.15) ? prev() : next();
  });

  // ---------- print / capture mode ----------
  window.__deck = { go, count: slides.length, max: i => slides[i]._max, slides };

  // start
  const h = location.hash.replace('#', '').split('.');
  if (PRINT) document.documentElement.classList.add('print');
  go(h[0] ? (+h[0] - 1) : 0, h[1] ? +h[1] : 0, true);
  document.documentElement.classList.add('ready');
})();
