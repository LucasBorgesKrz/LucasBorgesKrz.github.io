(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  /* ---------- boot ---------- */
  const lines = $$('#boot [data-line]');
  let started = false;
  function start() {
    if (started) return; started = true;
    $('#boot').classList.add('off');
    document.body.classList.add('ready');
    setTimeout(() => document.dispatchEvent(new Event('app-ready')), 0);   // depois de todos os scripts registrarem seus ouvintes
  }
  let seen = false;
  try { seen = sessionStorage.getItem('boot') === '1'; sessionStorage.setItem('boot', '1'); } catch (e) {}
  if (reduce || seen) { lines.forEach(l => l.classList.add('on')); start(); }
  else {
    lines.forEach((l, i) => setTimeout(() => l.classList.add('on'), 80 + i * 150));
    setTimeout(start, 850);
  }

  /* ---------- relógio e coordenadas do HUD ---------- */
  const t0 = Date.now(), clock = $('#clock'), coords = $('#coords');
  const pad = n => String(n).padStart(2, '0');
  setInterval(() => {
    const s = Math.floor((Date.now() - t0) / 1000);
    clock.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }, 1000);

  /* ---------- progresso, seção ativa, parallax ---------- */
  const prog = $('#prog'), cam = $('#camlabel');
  const secs = $$('[data-cam]').filter(el => el.tagName !== 'A');
  const rail = $$('.rail a');
  const heroVideo = $('.hero-video');
  let tick = false;
  function onScroll() {
    if (tick) return; tick = true;
    requestAnimationFrame(() => {
      tick = false;
      const h = document.documentElement.scrollHeight - innerHeight;
      prog.style.width = (h > 0 ? scrollY / h * 100 : 0) + '%';
      const mid = scrollY + innerHeight * 0.45;
      let cur = secs[0];
      for (const s of secs) if (s.offsetTop <= mid) cur = s;
      const label = cur.dataset.cam;
      if (cam.textContent !== label) cam.textContent = label;
      rail.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + (cur.id || 'topo') || a.dataset.cam === label));
      if (!reduce && scrollY < innerHeight * 1.2) heroVideo.style.transform = `translateY(${scrollY * 0.18}px) scale(${1 + scrollY / 4000})`;
    });
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- reveal ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
  }), { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  const io2 = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in-view'); io2.unobserve(e.target);
  }), { threshold: .4 });
  $$('.labelstage').forEach(el => io2.observe(el));

  /* ---------- contadores e barras ---------- */
  function count(el) {
    const to = +el.dataset.count;
    if (reduce) { el.textContent = to; return; }
    const dur = 1400, t = performance.now();
    (function step(n) {
      const p = Math.min(1, (n - t) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * e);
      if (p < 1) requestAnimationFrame(step);
    })(t);
  }
  const io3 = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target; io3.unobserve(el);
    if (el.dataset.count) count(el);
    if (el.dataset.fill) el.style.width = el.dataset.fill + '%';
  }), { threshold: .3 });
  document.addEventListener('app-ready', () => {
    $$('[data-count],[data-fill]').forEach(el => io3.observe(el));
  });

  /* ---------- scramble de texto ---------- */
  const GL = 'ABCDEFGHJKLMNPRSTUVXZ0123456789';
  function scramble(el, final, ms = 800) {
    if (reduce) { el.textContent = final; return; }
    const t = performance.now();
    (function step(n) {
      const p = Math.min(1, (n - t) / ms), k = Math.floor(p * final.length);
      el.textContent = final.split('').map((c, i) => i < k || c === ' ' ? c : GL[Math.random() * GL.length | 0].toLowerCase()).join('');
      if (p < 1) requestAnimationFrame(step); else el.textContent = final;
    })(t);
  }
  $$('[data-scramble]').forEach(el => {
    const f = el.dataset.scramble;
    document.addEventListener('app-ready', () => setTimeout(() => scramble(el, f, 1100), 700));
    el.addEventListener('mouseenter', () => scramble(el, f, 500));
  });

  /* ---------- leitura da placa ---------- */
  const plate = $('#plate'), chars = $$('#plate .chars b');
  const FINAL = 'SNC4G97'.split('');
  const L = 'ABCDEFGHJKLMNPRSTUVXZ', D = '0123456789';
  let plateRun = 0;
  function readPlate() {
    const run = ++plateRun;
    plate.classList.remove('done');
    chars.forEach(b => { b.className = b.className.replace(/\b(guess|lock|wobble)\b/g, '').trim(); b.classList.add('guess'); });
    const lockAt = [650, 850, 1050, 1250, 3100, 1450, 1650];
    const t0 = performance.now();
    const pool = i => i < 3 ? L : (i === 4 ? '6506G6' : D);
    (function step(n) {
      if (run !== plateRun) return;
      const dt = n - t0; let all = true;
      chars.forEach((b, i) => {
        if (dt >= lockAt[i]) {
          if (!b.classList.contains('lock')) { b.textContent = FINAL[i]; b.classList.remove('guess', 'wobble'); b.classList.add('lock'); }
        } else {
          all = false;
          const p = pool(i);
          b.textContent = p[Math.random() * p.length | 0];
          if (i === 4 && dt > 1700) b.classList.add('wobble');
        }
      });
      if (all) plate.classList.add('done'); else setTimeout(() => requestAnimationFrame(step), 55);
    })(t0);
  }
  $('#plate-again').addEventListener('click', readPlate);
  if (reduce) { chars.forEach((b, i) => { b.textContent = FINAL[i]; b.classList.add('lock'); }); plate.classList.add('done'); }
  else document.addEventListener('app-ready', () => setTimeout(readPlate, 500));

  /* ---------- JSON do evento (digita ao vivo) ---------- */
  const jg = $('#json-garagem');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const jsonGaragem = [
    ['{', ''],
    ['  "placa": ', '"OJI1239"', 's'],
    ['  "status": ', '"auto"', 's'],
    ['  "leituras_ocr": ', '{ "iguais": 223, "total": 223 }', 'n'],
    ['  "usou_cadastro": ', 'false', 'n'],
    ['  "origem": ', '"teste1_garagem.mp4"', 's'],
    ['}', '']
  ];
  let typed = false;
  function typeJson() {
    if (typed && !reduce) { /* reexecuta rápido */ }
    typed = true;
    const flat = jsonGaragem.map(r => ({ k: r[0], v: r[1], c: r[2] }));
    let li = 0, ci = 0, out = '';
    const full = flat.map(r => r.k + r.v);
    const render = () => {
      let html = '';
      flat.forEach((r, i) => {
        if (i < li) html += `<span class="k">${esc(r.k)}</span><span class="${r.c || ''}">${esc(r.v)}</span>\n`;
        else if (i === li) {
          const s = full[i].slice(0, ci), kk = Math.min(ci, r.k.length);
          html += `<span class="k">${esc(r.k.slice(0, kk))}</span><span class="${r.c || ''}">${esc(s.slice(kk))}</span>▌`;
        }
      });
      jg.innerHTML = html;
    };
    if (reduce) { li = flat.length; render(); return; }
    (function step() {
      ci += 2;
      if (ci > full[li].length) { li++; ci = 0; }
      render();
      if (li < flat.length) setTimeout(step, 22); else jg.innerHTML = jg.innerHTML.replace('▌', '');
    })();
  }
  new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { typeJson(); o.disconnect(); } }), { threshold: .4 }).observe(jg);
  $('#v-garagem').addEventListener('play', () => { if (typed) typeJson(); });

  /* ---------- votação do caminhão ---------- */
  const vp = $('#vote-plate'), vn = $('#vote-note');
  const VOTE = {
    simple: ['SNC4597', 'bad', 'Sem peso, cada quadro vale o mesmo e o "G" vira 5. A placa sai errada. Como as duas votações discordam, a regra de estabilidade manda o status para <b class="amber">conferência</b>.'],
    weighted: ['SNC4G97', 'good', 'Cada leitura pesa confiança do OCR × nitidez². Os quadros mais nítidos mandam mais e a leitura passa a SNC4G97. Mesmo assim, por discordar da votação simples, fica em <b class="amber">conferência</b>.']
  };
  function setVote(k) {
    const [txt, cls, note] = VOTE[k];
    scramble(vp, txt, 500);
    vp.className = 'vote-plate mono ' + cls; void vp.offsetWidth; vp.classList.add('pop');
    vn.innerHTML = note;
    $$('[data-vote]').forEach(b => b.setAttribute('aria-selected', b.dataset.vote === k));
  }
  $$('[data-vote]').forEach(b => b.addEventListener('click', () => setVote(b.dataset.vote)));
  vp.textContent = VOTE.weighted[0]; vp.className = 'vote-plate mono good'; vn.innerHTML = VOTE.weighted[2];

  /* ---------- gap_seg ---------- */
  const sa = $('#seg-a'), sb = $('#seg-b'), gn = $('#gap-n'), gr = $('#gap-reads');
  function setGap(v) {
    if (v === '2') {
      sa.style.width = '5.2%'; sb.style.width = '94.8%'; sa.dataset.r = ''; sb.dataset.r = '560 leituras';
      gn.textContent = '2 passagens'; gr.textContent = '31 + 560 leituras';
    } else {
      sa.style.width = '100%'; sb.style.width = '0%'; sa.dataset.r = '591 leituras'; sb.dataset.r = '';
      gn.textContent = '1 passagem'; gr.textContent = '591 leituras';
    }
    $$('[data-gap]').forEach(b => b.setAttribute('aria-selected', b.dataset.gap === v));
  }
  $$('[data-gap]').forEach(b => b.addEventListener('click', () => setGap(b.dataset.gap)));
  setGap('8');

  /* ---------- alertas sonoros (mesmas notas do notebook) ---------- */
  let ac;
  function nota(freq, seg, vol = .5) {
    const n = Math.floor(ac.sampleRate * seg), b = new Float32Array(n), at = Math.floor(ac.sampleRate * .005);
    for (let i = 0; i < n; i++) {
      const t = i / ac.sampleRate;
      let v = Math.sin(2 * Math.PI * freq * t) + .3 * Math.sin(2 * Math.PI * 2 * freq * t);
      let env = Math.exp(-5 * t / seg); if (i < at) env *= i / at;
      b[i] = vol * v / 1.3 * env;
    }
    return b;
  }
  const sil = s => new Float32Array(Math.floor(ac.sampleRate * s));
  const cat = arr => { const o = new Float32Array(arr.reduce((a, x) => a + x.length, 0)); let p = 0; arr.forEach(x => { o.set(x, p); p += x.length; }); return o; };
  const SND = {
    auto: () => cat([nota(880, .2), nota(1175, .35)]),
    conf: () => cat([nota(660, .25), nota(440, .4)]),
    none: () => { const b = nota(300, .14, .6); return cat([b, sil(.08), b, sil(.08), b]); }
  };
  const BAN = { auto: ['ok', 'PLACA IDENTIFICADA: SNC4G97'], conf: ['warn', 'CONFERIR PLACA: SNC4G97'], none: ['bad', 'PASSAGEM SEM PLACA LEGÍVEL - CONFERIR'] };
  const banner = $('#banner'); let bt;
  $$('[data-snd]').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.snd;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      const data = SND[k](), buf = ac.createBuffer(1, data.length, ac.sampleRate);
      buf.copyToChannel(data, 0);
      const src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.start();
    } catch (e) { /* sem áudio: só a faixa */ }
    btn.classList.remove('play'); void btn.offsetWidth; btn.classList.add('play');
    banner.className = 'banner show ' + BAN[k][0]; banner.textContent = BAN[k][1];
    clearTimeout(bt); bt = setTimeout(() => banner.classList.remove('show'), 2600);
  }));

  /* ---------- vídeos só tocam quando visíveis ---------- */
  const vio = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) { if (!reduce) v.play().catch(() => {}); } else v.pause();
  }), { threshold: .25 });
  $$('.hero-video,[data-lazy]').forEach(v => vio.observe(v));

  /* ---------- cursor de detector ---------- */
  if (fine && !reduce) {
    document.documentElement.classList.add('has-cursor');
    const cur = $('#cursor'), ch = $('.ch', cur), cl = $('.cl', cur);
    let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my, target = null;
    addEventListener('mousemove', e => {
      mx = e.clientX; my = e.clientY;
      coords.textContent = `x ${String(mx).padStart(3, '0')} · y ${String(my).padStart(3, '0')}`;
    }, { passive: true });
    const lock = el => {
      target = el;
      cur.classList.add('lock');
      cl.textContent = '▸ ' + el.dataset.detect;
    };
    const unlock = () => {
      target = null; cur.classList.remove('lock');
      ch.style.cssText = '';
    };
    document.addEventListener('mouseover', e => {
      const el = e.target.closest('[data-detect]');
      if (el) lock(el); else if (target) unlock();
    });
    document.addEventListener('mouseleave', unlock);
    (function loop() {
      let tx = mx, ty = my, r = null;
      if (target) {
        r = target.getBoundingClientRect();
        const m = 8;   // destrava se o ponteiro saiu do alvo, se o alvo sumiu ou saiu da tela
        if (!target.isConnected || !r.width || mx < r.left - m || mx > r.right + m || my < r.top - m || my > r.bottom + m) { unlock(); r = null; }
      }
      if (target && r) {
        tx = r.left; ty = r.top;
        Object.assign(ch.style, { left: '0px', top: '0px', width: r.width + 'px', height: r.height + 'px' });
        cx += (tx - cx) * .35; cy += (ty - cy) * .35;
      } else { cx += (tx - cx) * .28; cy += (ty - cy) * .28; }
      cur.style.transform = `translate(${cx}px,${cy}px)`;
      requestAnimationFrame(loop);
    })();
  }
})();
