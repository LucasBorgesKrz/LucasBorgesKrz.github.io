(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const MEDIA = 'assets/media/';
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* ================= PAINEL DE CASOS ================= */
  const CASES = [
    { id: 'garagem', n: 'Carro · garagem', src: 'garagem_alerta.mp4', poster: 'poster_garagem.jpg', audio: true,
      chip: ['ok', 'identificada'], tag: 'câmera de mão · dia · com alerta sonoro',
      meta: [['Placa', 'OJI1239'], ['Leituras do OCR', '223 de 223 iguais'], ['Cadastro', 'não usado']],
      note: 'A faixa verde aparece no instante em que a placa é identificada. Ative o som para ouvir o alerta.',
      json: { placa: 'OJI1239', status: 'auto', leituras_ocr: { iguais: 223, total: 223 }, usou_cadastro: false } },
    { id: 'carro', n: 'Carro prata', src: 'carro_prata.mp4', poster: 'poster_carro_prata.jpg',
      chip: ['warn', 'conferir → identificada'], tag: 'câmera de mão · dia · vertical',
      meta: [['Cena', 'carro se aproximando, outros carros ao fundo'], ['Caixa', 'laranja (conferir), depois verde (identificada)']],
      note: 'A caixa começa laranja e passa a verde conforme a leitura se estabiliza entre os quadros. Quando não estabiliza, o sistema prefere pedir conferência a cravar uma placa.',
      json: { tipo: 'carro', deteccao: 'placa', status: 'conferencia → auto', motivo: 'leitura estabilizou entre quadros' } },
    { id: 'moto', n: 'Moto', src: 'moto.mp4', poster: 'poster_moto.jpg',
      chip: ['ok', 'detecção'], tag: 'câmera de mão · dia · vertical',
      meta: [['Cena', 'moto em movimento, vista traseira'], ['Desafio', 'placa pequena e em ângulo']],
      note: 'Placa bem menor que a de um carro, em movimento e de lado. A caixa verde acompanha a placa enquanto a moto cruza o quadro.',
      json: { tipo: 'moto', deteccao: 'placa', observacao: 'placa pequena, em movimento' } },
    { id: 'caminhao', n: 'Caminhão · noite', src: 'caminhao_alerta.mp4', poster: 'poster_caminhao.jpg', audio: true,
      chip: ['warn', 'conferir'], tag: 'câmera fixa · noite · 1 min',
      meta: [['Placa', 'SNC4G97'], ['Passagem', '1 passagem · 591 leituras'], ['Desafio', 'farol, neblina, "G" lido como 6, 5 ou 0']],
      note: 'A leitura muda conforme o peso da votação (SNC4597 sem peso, SNC4G97 com peso). Por isso o status é conferência, não identificação automática.',
      json: { placa: 'SNC4G97', status: 'conferencia', motivo: 'leitura muda conforme o peso da votação', leituras: 591 } },
    { id: 'saida', n: 'Basculante · saída', src: 'saida_cheio_pct.mp4', poster: 'poster_saida_cheio.jpg',
      chip: ['ok', 'resultado'], tag: 'câmera Saída Basculante · noite',
      meta: [['Estado', 'BASCULANTE CHEIO'], ['Valor do modelo', '52% a 66% neste trecho']],
      note: 'Primeira geração: a caixa acompanha a caçamba e o estado é escrito direto no vídeo. Há uma segunda versão do mesmo trecho com valor e cor, mais abaixo.',
      json: { camera: 'Saída Basculante', basculante: 'cheio', valor_modelo: '0,52 a 0,66' } },
    { id: 'entrada', n: 'Basculante · entrada', src: 'entrada_vazio.mp4', poster: 'poster_entrada.jpg',
      chip: ['ok', 'resultado'], tag: 'câmera Entrada Basculante · dia',
      meta: [['Evento', 'CAMINHÃO DETECTADO'], ['Estado', 'BASCULANTE VAZIO'], ['Veículo', 'caçamba longa, entrando na balança']],
      note: 'Na entrada, o sistema avisa quando o caminhão é detectado e já informa o estado da caçamba. É daqui que vem a frente "limpa ou suja", em andamento.',
      json: { camera: 'Entrada Basculante', evento: 'caminhao_detectado', basculante: 'vazio' } }
  ];

  const list = $('#lab-list'), vid = $('#lab-video'), screen = $('#lab-screen');
  const tag = $('#lab-tag'), sndBtn = $('#lab-snd'), prog = $('#lab-prog'), playBtn = $('#lab-play');
  const chip = $('#lab-chip'), title = $('#lab-title'), meta = $('#lab-meta'), note = $('#lab-note'), jsonEl = $('#lab-json');
  const bg = document.createElement('i'); bg.className = 'lab-bg'; screen.prepend(bg);
  let cur = -1, typeTimer;

  CASES.forEach((c, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<button role="tab" data-detect="${c.n}" aria-selected="false">
      <img src="${MEDIA + c.poster}" alt="" loading="lazy"><span class="n mono">${i + 1}</span>
      <span class="t"><b>${c.n}</b><small class="mono ${c.chip[0]}">${c.chip[1]}</small></span></button>`;
    li.firstElementChild.addEventListener('click', () => select(i));
    list.appendChild(li);
  });

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function fmt(o, ind = 1) {
    const pad = '  '.repeat(ind), end = '  '.repeat(ind - 1);
    return '{\n' + Object.entries(o).map(([k, v]) => {
      const val = v && typeof v === 'object' ? fmt(v, ind + 1) : (typeof v === 'string' ? `<span class="s">"${esc(v)}"</span>` : `<span class="n">${v}</span>`);
      return `${pad}<span class="k">"${k}"</span>: ${val}`;
    }).join(',\n') + '\n' + end + '}';
  }
  function typeHtml(el, html) {
    clearInterval(typeTimer);
    if (reduce) { el.innerHTML = html; return; }
    // revela por "tokens" para não quebrar as tags
    const tokens = html.match(/<[^>]+>|[^<]/g) || [];
    let i = 0, out = '', open = [];
    typeTimer = setInterval(() => {
      for (let k = 0; k < 5 && i < tokens.length; k++, i++) {
        const t = tokens[i]; out += t;
        if (t[0] === '<') { if (t[1] === '/') open.pop(); else open.push(t); }
      }
      el.innerHTML = out + open.map(() => '</span>').join('') + (i < tokens.length ? '▌' : '');
      if (i >= tokens.length) clearInterval(typeTimer);
    }, 14);
  }

  function select(i, scroll, first) {
    i = (i + CASES.length) % CASES.length;
    if (i === cur) { if (!first && vid.readyState === 0) { playBtn.textContent = '❚❚'; vid.play().catch(() => {}); } return; }   // 1º caso ainda não carregado: clicar nele inicia o vídeo
    cur = i; const c = CASES[i];
    $$('button', list).forEach((b, k) => { b.setAttribute('aria-selected', k === i); });
    screen.classList.remove('glitch'); void screen.offsetWidth; screen.classList.add('glitch');
    vid.pause(); vid.src = MEDIA + c.src; vid.poster = MEDIA + c.poster; vid.muted = true;
    bg.style.backgroundImage = `url(${MEDIA + c.poster})`;
    if (!first) vid.play().catch(() => {});      // no carregamento inicial, só baixa o vídeo quando a seção aparecer
    playBtn.textContent = '❚❚';
    tag.textContent = c.tag;
    sndBtn.hidden = !c.audio; sndBtn.textContent = '🔇 som';
    chip.className = 'chip ' + c.chip[0]; chip.textContent = c.chip[1];
    title.textContent = c.n;
    meta.innerHTML = c.meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    note.textContent = c.note;
    typeHtml(jsonEl, fmt(c.json));
    screen.classList.toggle('portrait', /carro_prata|moto/.test(c.src));
    if (scroll) $('#casos').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
  vid.addEventListener('timeupdate', () => { if (vid.duration) prog.style.width = (vid.currentTime / vid.duration * 100) + '%'; });
  $('.lab-prog').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect();
    if (vid.duration) vid.currentTime = (e.clientX - r.left) / r.width * vid.duration;
  });
  playBtn.addEventListener('click', () => {
    if (vid.paused) { vid.play(); playBtn.textContent = '❚❚'; } else { vid.pause(); playBtn.textContent = '▶'; }
  });
  sndBtn.addEventListener('click', () => { vid.muted = !vid.muted; sndBtn.textContent = vid.muted ? '🔇 som' : '🔊 som'; });
  $('#lab-prev').addEventListener('click', () => select(cur - 1));
  $('#lab-next').addEventListener('click', () => select(cur + 1));

  // só toca quando visível
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { if (!reduce && playBtn.textContent === '❚❚') vid.play().catch(() => {}); }
    else vid.pause();
  }), { threshold: .2 }).observe($('#lab'));
  select(0, false, true);

  const inView = el => { const r = el.getBoundingClientRect(); return r.top < innerHeight * .7 && r.bottom > innerHeight * .3; };

  /* ================= PALETA DE COMANDOS ================= */
  const pal = $('#pal'), palIn = $('#pal-in'), palList = $('#pal-list');
  const go = id => () => { const el = $(id); if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
  const ITEMS = [
    ['Visão geral e ficha técnica', 'seção', go('#projeto')],
    ['Painel de casos', 'seção', go('#casos')],
    ['Carro de dia: placa lida', 'detalhe', go('#placa')],
    ['Caminhão à noite e alertas sonoros', 'detalhe', go('#caminhao')],
    ['Simulador de votação', 'seção', go('#simulador')],
    ['Basculante', 'seção', go('#basculante')],
    ['Validação e decisões', 'seção', go('#decisoes')],
    ['Contato', 'seção', go('#contato')],
    ...CASES.map((c, i) => ['Caso: ' + c.n, 'vídeo', () => select(i, true)]),
    ['Enviar e-mail', 'ação', () => { location.href = 'mailto:lucasborgesk0@gmail.com'; }],
    ['Abrir GitHub', 'ação', () => window.open('https://github.com/LucasBorgesKrz', '_blank', 'noopener')],
    ['Abrir LinkedIn', 'ação', () => window.open('https://www.linkedin.com/in/lucas-borges-krziminski', '_blank', 'noopener')]
  ];
  let shown = [], sel = 0;
  function render() {
    const q = norm(palIn.value.trim());
    shown = ITEMS.filter(it => !q || norm(it[0] + ' ' + it[1]).includes(q));
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    palList.innerHTML = shown.length ? shown.map((it, i) =>
      `<li role="option" class="${i === sel ? 'on' : ''}" data-i="${i}"><span>${esc(it[0])}</span><small class="mono">${it[1]}</small></li>`).join('')
      : '<li class="none">Nada encontrado</li>';
  }
  function openPal() { pal.hidden = false; palIn.value = ''; sel = 0; render(); palIn.focus(); }
  function closePal() { pal.hidden = true; }
  function run(i) { const it = shown[i]; if (!it) return; closePal(); setTimeout(it[2], 60); }
  palIn.addEventListener('input', () => { sel = 0; render(); });
  palList.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) run(+li.dataset.i); });
  palList.addEventListener('mousemove', e => { const li = e.target.closest('li[data-i]'); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; render(); } });
  pal.addEventListener('click', e => { if (e.target === pal) closePal(); });
  $('#kbd-hint').addEventListener('click', openPal);

  addEventListener('keydown', e => {
    const typing = /input|textarea|select/i.test(e.target.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.hidden ? openPal() : closePal(); return; }
    if (!pal.hidden) {
      if (e.key === 'Escape') closePal();
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, shown.length - 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
      return;
    }
    if (typing) return;
    if (e.key === '/') { e.preventDefault(); openPal(); return; }
    if (!inView($('#lab'))) return;
    if (/^[1-6]$/.test(e.key)) select(+e.key - 1);
    else if (e.key === 'ArrowRight') { e.preventDefault(); select(cur + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); select(cur - 1); }
    else if (e.key === ' ') { e.preventDefault(); playBtn.click(); }
  });

  /* ================= INCLINAÇÃO 3D NOS CARTÕES ================= */
  if (fine && !reduce) {
    $$('.plate-card,.fact,.find,.lab-screen,.links a').forEach(el => {
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.style.transition = 'transform .08s';
        el.style.transform = `perspective(900px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateZ(0)`;
      });
      el.addEventListener('mouseleave', () => { el.style.transition = 'transform .5s'; el.style.transform = ''; });
    });
  }
})();
