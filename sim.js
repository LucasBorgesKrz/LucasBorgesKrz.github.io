/* Simulador de votação — usa as leituras reais do OCR (leituras.js).
   Reproduz a regra do notebook: escolhe o formato (Mercosul ou antiga) pelo peso total,
   depois vota letra a letra dentro do formato vencedor. */
(() => {
  'use strict';
  const D = window.LEITURAS;
  const root = document.getElementById('sim');
  if (!D || !root) return;

  const $ = s => root.querySelector(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TRUE_PLATE = 'SNC4G97';   // placa cadastrada do caminhão
  const reads = D.dados.map(([t, p, c, n]) => ({ t, p, c, n }));
  const fmt = p => (/\d/.test(p[4]) ? 'antiga' : 'mercosul');

  const state = { mode: 'weighted', k: 2 };
  const weightOf = (r, mode = state.mode, k = state.k) =>
    mode === 'count' ? 1 : mode === 'conf' ? r.c : r.c * Math.pow(r.n, k);

  function vote(mode, k) {
    const pos = { mercosul: Array.from({ length: 7 }, () => ({})), antiga: Array.from({ length: 7 }, () => ({})) };
    const fw = { mercosul: 0, antiga: 0 };
    for (const r of reads) {
      const w = weightOf(r, mode, k), f = fmt(r.p);
      fw[f] += w;
      for (let i = 0; i < 7; i++) pos[f][i][r.p[i]] = (pos[f][i][r.p[i]] || 0) + w;
    }
    const f = fw.mercosul >= fw.antiga ? 'mercosul' : 'antiga';
    const cols = pos[f].map(o => {
      const e = Object.entries(o).sort((a, b) => b[1] - a[1]);
      const tot = e.reduce((s, x) => s + x[1], 0);
      return { ch: e[0][0], share: e[0][1] / tot };
    });
    return { plate: cols.map(c => c.ch).join(''), format: f, fw, cols, dom: cols.reduce((s, c) => s + c.share, 0) / 7 };
  }

  /* ---------- canvas: tempo x nitidez (escala log), raio = peso ---------- */
  const cv = $('#sim-cv'), ctx = cv.getContext('2d');
  const tMin = Math.min(...reads.map(r => r.t)), tMax = Math.max(...reads.map(r => r.t));
  const nMin = Math.log(Math.min(...reads.map(r => r.n))), nMax = Math.log(Math.max(...reads.map(r => r.n)));
  let W = 0, H = 0, radii = reads.map(() => 2), target = radii.slice(), raf = 0, hover = -1;
  const css = getComputedStyle(document.documentElement);
  const col = n => (css.getPropertyValue(n) || '').trim();
  const colors = () => ({ ok: col('--ok') || '#3dff8f', bad: col('--bad') || '#ff4d4d', mute: '#5d6b72', line: col('--line') || '#1e2a30', tx: '#aebcc1' });
  const px = r => 46 + (r.t - tMin) / (tMax - tMin || 1) * (W - 46 - 14);
  const py = r => H - 26 - (Math.log(r.n) - nMin) / (nMax - nMin || 1) * (H - 26 - 14);

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2), b = cv.getBoundingClientRect();
    W = b.width; H = b.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function draw() {
    const c = colors();
    ctx.clearRect(0, 0, W, H);
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = c.tx; ctx.strokeStyle = c.line; ctx.lineWidth = 1;
    for (const v of [50, 100, 300, 1000]) {
      const y = H - 26 - (Math.log(v) - nMin) / (nMax - nMin) * (H - 26 - 14);
      if (y < 8 || y > H - 20) continue;
      ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 8, y); ctx.stroke();
      ctx.fillText(v, 6, y + 3);
    }
    ctx.fillText('nitidez', 6, 10);
    ctx.fillText('tempo no vídeo →', W - 104, H - 8);
    // cinzas primeiro, depois vermelho, depois verde por cima
    const order = ['o', 'bad', 'ok'];
    for (const g of order) {
      reads.forEach((r, i) => {
        const cls = r.p === TRUE_PLATE ? 'ok' : r.p === 'SNC4597' ? 'bad' : 'o';
        if (cls !== g) return;
        ctx.globalAlpha = cls === 'o' ? .45 : .8;
        ctx.fillStyle = cls === 'ok' ? c.ok : cls === 'bad' ? c.bad : c.mute;
        ctx.beginPath(); ctx.arc(px(r), py(r), radii[i], 0, 6.2832); ctx.fill();
      });
    }
    ctx.globalAlpha = 1;
    if (hover >= 0) { const r = reads[hover]; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(px(r), py(r), radii[hover] + 3, 0, 6.2832); ctx.stroke(); }
  }

  function setTargets() {
    const ws = reads.map(r => weightOf(r)), mx = Math.max(...ws);
    target = ws.map(w => 2 + 9 * Math.sqrt(w / mx));
    if (reduce) { radii = target.slice(); draw(); return; }
    cancelAnimationFrame(raf);
    const step = () => {
      let moving = false;
      radii = radii.map((v, i) => { const d = target[i] - v; if (Math.abs(d) > .05) { moving = true; return v + d * .2; } return target[i]; });
      draw();
      if (moving) raf = requestAnimationFrame(step);
    };
    step();
  }

  ['pointermove', 'pointerdown'].forEach(ev => cv.addEventListener(ev, e => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    let best = -1, bd = 14 * 14;
    reads.forEach((r, i) => { const d = (px(r) - x) ** 2 + (py(r) - y) ** 2; if (d < bd) { bd = d; best = i; } });
    if (best !== hover) { hover = best; draw(); }
    const tip = $('#sim-tip');
    if (best < 0) { tip.textContent = 'Passe o mouse sobre um ponto para ver a leitura.'; return; }
    const r = reads[best];
    tip.textContent = `${r.p} · confiança ${r.c.toFixed(2)} · nitidez ${Math.round(r.n)} · ${r.t.toFixed(1)} s`;
  }));
  cv.addEventListener('mouseleave', () => { hover = -1; draw(); });

  /* ---------- painel de resultado ---------- */
  const pct = x => (x * 100 < 10 ? (x * 100).toFixed(1) : Math.round(x * 100)).toString().replace('.', ',') + '%';
  const modeLabel = (m, k) => m === 'count' ? 'contagem simples' : m === 'conf' ? 'confiança do OCR' : `confiança × nitidez^${String(k).replace('.', ',')}`;

  function render() {
    const res = vote(state.mode, state.k);
    const ref = state.mode === 'weighted' ? vote('conf', 0) : vote('weighted', 2);   // a regra do projeto compara a votação com e sem nitidez
    const ok = res.plate === TRUE_PLATE;

    $('#sim-plate').innerHTML = [...res.plate].map((ch, i) =>
      `<b class="${ch === TRUE_PLATE[i] ? '' : 'wrong'}">${ch}</b>`).join('');
    $('#sim-plate').classList.toggle('good', ok);
    $('#sim-plate').classList.toggle('badp', !ok);

    const tot = res.fw.mercosul + res.fw.antiga;
    const fm = res.fw.mercosul / tot, fa = res.fw.antiga / tot;
    $('#sim-fm').style.width = (fm * 100).toFixed(1) + '%';
    $('#sim-fa').style.width = (fa * 100).toFixed(1) + '%';
    $('#sim-fm-v').textContent = pct(fm);
    $('#sim-fa-v').textContent = pct(fa);
    $('#sim-fm-row').classList.toggle('win', res.format === 'mercosul');
    $('#sim-fa-row').classList.toggle('win', res.format === 'antiga');

    // fatia dos quadros x fatia do peso da placa correta
    const nTrue = reads.filter(r => r.p === TRUE_PLATE).length;
    const wTrue = reads.filter(r => r.p === TRUE_PLATE).reduce((s, r) => s + weightOf(r), 0);
    const wAll = reads.reduce((s, r) => s + weightOf(r), 0);
    $('#sim-insight').innerHTML =
      `<b class="mono">${TRUE_PLATE}</b> aparece em <b>${pct(nTrue / reads.length)}</b> dos quadros e fica com <b>${pct(wTrue / wAll)}</b> do peso neste modo.`;

    const stable = res.plate === ref.plate;
    const st = $('#sim-status');
    st.className = 'sim-status ' + (stable ? 'ok' : 'warn');
    st.innerHTML = stable
      ? `<b>Votações coincidem.</b> Com e sem o peso de nitidez o resultado é <span class="mono">${res.plate}</span>, então a regra de estabilidade não pede conferência.`
      : `<b>Conferência.</b> A leitura muda conforme o peso: <span class="mono">${res.plate}</span> neste modo e <span class="mono">${ref.plate}</span> no outro. Por isso o sistema pede conferência humana, em vez de cravar a placa.`;

    $('#sim-verdict').textContent = ok
      ? `Neste modo (${modeLabel(state.mode, state.k)}) a placa correta vence.`
      : `Neste modo (${modeLabel(state.mode, state.k)}) a placa lida é ${res.plate}, diferente da placa do caminhão.`;
    setTargets();
  }

  /* ---------- controles ---------- */
  root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    state.mode = b.dataset.mode;
    root.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-selected', x === b ? 'true' : 'false'));
    $('#sim-kwrap').classList.toggle('off', state.mode !== 'weighted');
    render();
  }));
  const kIn = $('#sim-k');
  kIn.addEventListener('input', () => { state.k = +kIn.value; $('#sim-kv').textContent = String(state.k).replace('.', ','); render(); });

  size();
  new ResizeObserver(size).observe(cv);
  render();
})();
