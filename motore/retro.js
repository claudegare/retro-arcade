/* =====================================================================
   RETRO.JS  —  piccolo motore per giochi in stile anni '70 / '80 / '90
   ---------------------------------------------------------------------
   Nessuna dipendenza, funziona aprendo il file HTML con un doppio clic.
   Tutto il mondo di gioco è disegnato su una tela a bassa risoluzione
   ingrandita a pixel interi: i pixel restano sempre "quadrati".

   Uso minimo:
     Retro.avvia({
       titolo: 'Il mio gioco', era: '80',
       scene: { titolo: {...}, gioco: {...} }, scenaIniziale: 'titolo'
     });

   Ogni scena è un oggetto con (tutti facoltativi):
     entra(dati)     chiamata quando si entra nella scena
     aggiorna(dt)    logica, 60 volte al secondo (dt = 1/60)
     disegna(R)      disegno, R è l'oggetto Retro
     pausabile       true se il tasto P mette in pausa
   ===================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------
     PALETTE PER EPOCA
     --------------------------------------------------------------- */
  const PALETTE_70 = {
    nero: '#000000', scuro: '#0a3d1c', verde: '#1d9e45',
    fosforo: '#39ff6a', bianco: '#e9ffe9', ambra: '#ffb22e',
  };

  const PALETTE_80 = {
    nero: '#0b0b1a', notte: '#1b1f4b', blu: '#2741c4', azzurro: '#3a8dff',
    acqua: '#2ee6d6', verde: '#1fae5b', lime: '#9be22d', giallo: '#ffd93d',
    arancio: '#ff8a1f', rosso: '#f2304b', magenta: '#ff3ea5', viola: '#6b2fbf',
    rosa: '#ffa3c8', pesca: '#ffc89a', grigio: '#8b8fa8', bianco: '#fff8ec',
  };

  const PALETTE_90 = Object.assign({}, PALETTE_80, {
    carbone: '#2b2840', ombra: '#4b3d7a', lavanda: '#b59cff', cielo: '#9ad8ff',
    menta: '#a3f7c9', oro: '#e9b23a', marrone: '#8a4f2c', corallo: '#ff6f5e',
  });

  const ERE = {
    '70': { larghezza: 160, altezza: 120, palette: PALETTE_70, accento: '#39ff6a' },
    '80': { larghezza: 256, altezza: 224, palette: PALETTE_80, accento: '#ff3ea5' },
    '90': { larghezza: 320, altezza: 224, palette: PALETTE_90, accento: '#b59cff' },
  };

  /* ---------------------------------------------------------------
     FONT A PIXEL 3x5 (ogni carattere = 5 righe da 3 pixel)
     --------------------------------------------------------------- */
  const FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011',
    D: '110101101101110', E: '111100110100111', F: '111100110100100',
    G: '011100101101011', H: '101101111101101', I: '111010010010111',
    J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010',
    P: '110101110100100', Q: '010101101110011', R: '110101110101101',
    S: '011100010001110', T: '111010010010010', U: '101101101101111',
    V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111',
    0: '111101101101111', 1: '010110010010111', 2: '110001010100111',
    3: '110001010001110', 4: '101101111001001', 5: '111100110001110',
    6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
    9: '111101111001110',
    ' ': '000000000000000', '.': '000000000000010', ',': '000000000010100',
    '!': '010010010000010', '?': '110001010000010', ':': '000010000010000',
    '-': '000000111000000', '+': '000010111010000', '/': '001001010100100',
    "'": '010010000000000', '(': '001010010010001', ')': '100010010010100',
    '=': '000111000111000', '>': '100010001010100', '<': '001010100010001',
    '*': '101010101000000', '#': '101111101111101', '%': '101001010100101',
    '_': '000000000000111', '"': '101101000000000', '♥': '000101111111010',
  };

  /* ---------------------------------------------------------------
     STATO INTERNO
     --------------------------------------------------------------- */
  const R = {};                 // l'oggetto pubblico "Retro"
  let tela, ctx, schermo, cfg;
  let scene = {}, scena = null, nomeScena = '', prossima = null;
  let inPausa = false;
  let particelle = [];
  let tremore = { forza: 0, durata: 0, x: 0, y: 0 };

  /* ---------------------------------------------------------------
     AVVIO
     --------------------------------------------------------------- */
  R.avvia = function (opzioni) {
    const era = ERE[opzioni.era || '80'] || ERE['80'];
    cfg = Object.assign({
      titolo: 'Gioco Retro', era: '80', ritorno: null, comandi: null,
    }, opzioni);
    cfg.larghezza = opzioni.larghezza || era.larghezza;
    cfg.altezza = opzioni.altezza || era.altezza;
    cfg.accento = opzioni.accento || era.accento;

    R.L = cfg.larghezza;              // larghezza logica
    R.A = cfg.altezza;                // altezza logica
    R.C = Object.assign({}, era.palette, opzioni.colori || {});
    R.era = cfg.era;
    R.tempo = 0;                      // frame trascorsi dall'avvio

    preparaPagina();
    scene = opzioni.scene || {};
    R.vaiA(opzioni.scenaIniziale || Object.keys(scene)[0]);
    requestAnimationFrame(ciclo);
  };

  R.vaiA = function (nome, dati) {
    if (!scene[nome]) { console.error('Scena inesistente:', nome); return; }
    prossima = { nome, dati };
  };

  function cambiaScena() {
    if (!prossima) return;
    const { nome, dati } = prossima;
    prossima = null;
    nomeScena = nome;
    scena = scene[nome];
    particelle = [];
    inPausa = false;
    if (scena.entra) scena.entra(dati || {});
  }

  /* ---------------------------------------------------------------
     PAGINA HTML, SCALA E EFFETTO TV
     --------------------------------------------------------------- */
  const CSS = `
    html,body{margin:0;height:100%;overflow:hidden;
      background:radial-gradient(circle at 50% 25%,#2a1a5e 0%,#0d0a24 55%,#05040f 100%);
      color:#fff;font-family:Consolas,'Courier New',ui-monospace,monospace}
    .retro-pagina{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}
    .retro-schermo{position:relative;border-radius:6px;overflow:hidden;
      box-shadow:0 0 0 4px #000,0 0 0 8px var(--accento),0 0 50px var(--accento)}
    .retro-schermo canvas{display:block;image-rendering:pixelated;image-rendering:crisp-edges}
    .era-70 .retro-schermo canvas{filter:drop-shadow(0 0 3px #39ff6a)}
    .retro-crt{position:absolute;inset:0;pointer-events:none;
      background:
        repeating-linear-gradient(to bottom,transparent 0,transparent calc(var(--riga) - 1px),rgba(0,0,0,.28) calc(var(--riga) - 1px),rgba(0,0,0,.28) var(--riga)),
        radial-gradient(ellipse at center,transparent 60%,rgba(0,0,0,.5) 100%)}
    .crt-spento .retro-crt{display:none}
    .retro-comandi{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 18px;
      font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#c9c2ff;max-width:95vw}
    .retro-comandi kbd{font-family:inherit;background:#2b2160;color:#fff;border:1px solid #6a58d6;
      border-bottom-width:3px;border-radius:4px;padding:1px 6px;margin-right:4px}
    .retro-ritorno{position:fixed;top:12px;left:16px;color:#ffd93d;text-decoration:none;
      font-weight:bold;letter-spacing:1px;font-size:14px}
    .retro-ritorno:hover{color:#fff}
    .retro-stato{position:fixed;top:12px;right:16px;font-size:12px;color:#c9c2ff;letter-spacing:1px}
  `;

  const COMANDI_BASE = [
    ['FRECCE', 'muovi'], ['Z / SPAZIO', 'azione'], ['X', 'azione 2'],
    ['INVIO', 'start'], ['P', 'pausa'],
  ];

  function preparaPagina() {
    document.title = cfg.titolo;
    const stile = document.createElement('style');
    stile.textContent = CSS;
    document.head.appendChild(stile);

    document.body.className = 'era-' + cfg.era;
    document.body.style.setProperty('--accento', cfg.accento);

    const comandi = (cfg.comandi || COMANDI_BASE)
      .concat([['M', 'audio'], ['C', 'effetto TV'], ['F', 'schermo intero']]);

    document.body.innerHTML = `
      ${cfg.ritorno ? `<a class="retro-ritorno" href="${cfg.ritorno}">◀ SALA GIOCHI</a>` : ''}
      <div class="retro-stato" id="retro-stato"></div>
      <div class="retro-pagina">
        <div class="retro-schermo" id="retro-schermo">
          <canvas id="retro-tela"></canvas><div class="retro-crt"></div>
        </div>
        <div class="retro-comandi">
          ${comandi.map(([t, a]) => `<span><kbd>${t}</kbd>${a}</span>`).join('')}
        </div>
      </div>`;

    tela = document.getElementById('retro-tela');
    schermo = document.getElementById('retro-schermo');
    tela.width = cfg.larghezza;
    tela.height = cfg.altezza;
    ctx = tela.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    R.ctx = ctx;

    adatta();
    window.addEventListener('resize', adatta);
    document.addEventListener('fullscreenchange', adatta);
    aggiornaStato();
  }

  function adatta() {
    const pieno = !!document.fullscreenElement;
    const spazioL = window.innerWidth - (pieno ? 0 : 40);
    const spazioA = window.innerHeight - (pieno ? 0 : 110);
    const scala = Math.max(1, Math.floor(Math.min(spazioL / cfg.larghezza, spazioA / cfg.altezza)));
    tela.style.width = cfg.larghezza * scala + 'px';
    tela.style.height = cfg.altezza * scala + 'px';
    schermo.style.setProperty('--riga', scala + 'px');
  }

  function aggiornaStato() {
    const el = document.getElementById('retro-stato');
    if (el) el.textContent = muto ? '🔇 AUDIO SPENTO' : '';
  }

  /* ---------------------------------------------------------------
     CICLO PRINCIPALE (logica a 60 passi fissi al secondo)
     --------------------------------------------------------------- */
  const PASSO = 1 / 60;
  let ultimo = 0, accumulo = 0;

  function ciclo(ora) {
    if (!ultimo) ultimo = ora;
    accumulo += Math.min(0.25, (ora - ultimo) / 1000);
    ultimo = ora;
    while (accumulo >= PASSO) {
      aggiorna(PASSO);
      accumulo -= PASSO;
    }
    disegna();
    requestAnimationFrame(ciclo);
  }

  function aggiorna(dt) {
    cambiaScena();
    leggiInput();
    if (scena && scena.pausabile && R.premuto('PAUSA')) {
      inPausa = !inPausa;
      R.suono('blip');
    }
    if (inPausa) return;
    if (scena && scena.aggiorna) scena.aggiorna(dt);
    aggiornaParticelle(dt);
    aggiornaTremore(dt);
    R.tempo++;
  }

  function disegna() {
    if (!scena) return;
    ctx.save();
    ctx.translate(Math.round(tremore.x), Math.round(tremore.y));
    if (scena.disegna) scena.disegna(R);
    disegnaParticelle();
    ctx.restore();
    if (inPausa) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, R.L, R.A);
      R.testo('PAUSA', R.L / 2, R.A / 2 - 8, 'bianco', { scala: 3, allinea: 'centro', ombra: 'nero' });
      R.testo('PREMI P PER CONTINUARE', R.L / 2, R.A / 2 + 14, 'grigio', { allinea: 'centro' });
    }
  }

  /* ---------------------------------------------------------------
     DISEGNO
     --------------------------------------------------------------- */
  R.colore = (c) => (c && R.C[c]) || c || '#ff00ff';

  R.pulisci = function (c) {
    ctx.fillStyle = R.colore(c || 'nero');
    ctx.fillRect(-8, -8, R.L + 16, R.A + 16);
  };

  R.rett = function (x, y, w, h, c) {
    ctx.fillStyle = R.colore(c);
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  R.cornice = function (x, y, w, h, c, spessore) {
    const s = spessore || 1;
    R.rett(x, y, w, s, c); R.rett(x, y + h - s, w, s, c);
    R.rett(x, y, s, h, c); R.rett(x + w - s, y, s, h, c);
  };

  R.pixel = function (x, y, c) { R.rett(x, y, 1, 1, c); };

  R.linea = function (x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    ctx.fillStyle = R.colore(c);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };

  R.cerchio = function (cx, cy, r, c, vuoto) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    ctx.fillStyle = R.colore(c);
    if (!vuoto) {
      for (let dy = -r; dy <= r; dy++) {
        const dx = Math.floor(Math.sqrt(r * r - dy * dy));
        ctx.fillRect(cx - dx, cy + dy, dx * 2 + 1, 1);
      }
      return;
    }
    let x = r, y = 0, err = 1 - r;
    while (x >= y) {
      [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]]
        .forEach(([a, b]) => ctx.fillRect(cx + a, cy + b, 1, 1));
      y++;
      if (err < 0) err += 2 * y + 1; else { x--; err += 2 * (y - x) + 1; }
    }
  };

  /* Poligono pieno (o solo contorno con vuoto = true). punti = [[x, y], ...] */
  R.poligono = function (punti, c, vuoto) {
    const n = punti.length;
    if (vuoto) {
      for (let i = 0; i < n; i++) {
        const [ax, ay] = punti[i], [bx, by] = punti[(i + 1) % n];
        R.linea(ax, ay, bx, by, c);
      }
      return;
    }
    ctx.fillStyle = R.colore(c);
    const ys = punti.map((p) => p[1]);
    const y0 = Math.round(Math.min(...ys)), y1 = Math.round(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < n; i++) {
        const [ax, ay] = punti[i], [bx, by] = punti[(i + 1) % n];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.round(xs[k]), xb = Math.round(xs[k + 1]);
        if (xb > xa) ctx.fillRect(xa, y, xb - xa, 1);
      }
    }
  };

  /* Riquadro per interfacce: fondo + bordo doppio stile "finestra" */
  R.riquadro = function (x, y, w, h, opz) {
    const o = Object.assign({ fondo: 'notte', bordo: 'bianco', ombra: 'nero' }, opz);
    if (o.ombra) R.rett(x + 2, y + 2, w, h, o.ombra);
    R.rett(x, y, w, h, o.fondo);
    R.cornice(x, y, w, h, o.bordo);
    R.cornice(x + 2, y + 2, w - 4, h - 4, o.bordo);
  };

  /* Testo a pixel. opz: { scala, allinea: 'sinistra'|'centro'|'destra', ombra } */
  function pulisciTesto(s) {
    return String(s).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  R.larghezzaTesto = function (s, scala) {
    const k = scala || 1;
    const righe = pulisciTesto(s).split('\n');
    return Math.max(...righe.map((r) => r.length * 4 * k - k));
  };

  R.testo = function (s, x, y, c, opz) {
    const o = opz || {};
    const k = o.scala || 1;
    if (o.ombra) R.testo(s, x + k, y + k, o.ombra, Object.assign({}, o, { ombra: null }));
    ctx.fillStyle = R.colore(c || 'bianco');
    pulisciTesto(s).split('\n').forEach((riga, i) => {
      let px = Math.round(x);
      const w = riga.length * 4 * k - k;
      if (o.allinea === 'centro') px = Math.round(x - w / 2);
      else if (o.allinea === 'destra') px = Math.round(x - w);
      const py = Math.round(y + i * 7 * k);
      for (const ch of riga) {
        const g = FONT[ch] || FONT['?'];
        for (let j = 0; j < 15; j++) {
          if (g[j] === '1') ctx.fillRect(px + (j % 3) * k, py + Math.floor(j / 3) * k, k, k);
        }
        px += 4 * k;
      }
    });
  };

  /* Sprite da disegno a caratteri:
       const nave = Retro.creaSprite(['..1..', '.111.', '11211'], { 1: 'azzurro', 2: 'bianco' });
     '.' e ' ' sono trasparenti. Si può creare anche prima di Retro.avvia:
     i colori vengono letti alla prima volta che lo sprite viene disegnato. */
  R.creaSprite = function (righe, mappa) {
    return {
      width: Math.max(...righe.map((r) => r.length)),
      height: righe.length,
      righe, mappa, tela: null,
    };
  };

  function telaSprite(spr) {
    if (spr.tela) return spr.tela;
    const c = document.createElement('canvas');
    c.width = spr.width;
    c.height = spr.height;
    const g = c.getContext('2d');
    spr.righe.forEach((riga, y) => {
      [...riga].forEach((ch, x) => {
        if (ch === '.' || ch === ' ' || !spr.mappa[ch]) return;
        g.fillStyle = R.colore(spr.mappa[ch]);
        g.fillRect(x, y, 1, 1);
      });
    });
    spr.tela = c;
    return c;
  }

  /* Rotazione "a pixel" (vicino più prossimo) in 32 posizioni, con cache. */
  const PASSI_ROTAZIONE = 32;
  function telaRuotata(spr, angolo) {
    const giro = Math.PI * 2;
    const passo = ((Math.round(angolo / giro * PASSI_ROTAZIONE) % PASSI_ROTAZIONE) + PASSI_ROTAZIONE) % PASSI_ROTAZIONE;
    spr.ruotate = spr.ruotate || [];
    if (spr.ruotate[passo]) return spr.ruotate[passo];
    const a = passo / PASSI_ROTAZIONE * giro, cos = Math.cos(a), sin = Math.sin(a);
    const D = Math.ceil(Math.hypot(spr.width, spr.height));
    const c = document.createElement('canvas');
    c.width = c.height = D;
    const g = c.getContext('2d');
    for (let ty = 0; ty < D; ty++) {
      for (let tx = 0; tx < D; tx++) {
        const dx = tx + 0.5 - D / 2, dy = ty + 0.5 - D / 2;
        const sx = Math.floor(cos * dx + sin * dy + spr.width / 2);
        const sy = Math.floor(-sin * dx + cos * dy + spr.height / 2);
        const ch = spr.righe[sy] && spr.righe[sy][sx];
        if (!ch || ch === '.' || ch === ' ' || !spr.mappa[ch]) continue;
        g.fillStyle = R.colore(spr.mappa[ch]);
        g.fillRect(tx, ty, 1, 1);
      }
    }
    spr.ruotate[passo] = c;
    return c;
  }

  /* opz: { scala, specchia (orizzontale), capovolgi (verticale),
           angolo (radianti, 0 = come disegnato; ruota attorno al centro) } */
  R.sprite = function (spr, x, y, opz) {
    const o = opz || {};
    const k = o.scala || 1;
    const w = spr.width * k, h = spr.height * k;
    if (o.angolo) {
      const t = telaRuotata(spr, o.angolo);
      const D = t.width * k;
      ctx.drawImage(t, Math.round(x + w / 2 - D / 2), Math.round(y + h / 2 - D / 2), D, D);
      return;
    }
    ctx.save();
    ctx.translate(Math.round(x) + (o.specchia ? w : 0), Math.round(y) + (o.capovolgi ? h : 0));
    ctx.scale(o.specchia ? -1 : 1, o.capovolgi ? -1 : 1);
    ctx.drawImage(telaSprite(spr), 0, 0, w, h);
    ctx.restore();
  };

  /* ---------------------------------------------------------------
     INPUT: tastiera + gamepad
     Tasti logici: SU GIU SINISTRA DESTRA A B START PAUSA
     --------------------------------------------------------------- */
  const MAPPA_TASTI = {
    ArrowUp: 'SU', KeyW: 'SU', ArrowDown: 'GIU', KeyS: 'GIU',
    ArrowLeft: 'SINISTRA', KeyA: 'SINISTRA', ArrowRight: 'DESTRA', KeyD: 'DESTRA',
    KeyZ: 'A', Space: 'A', KeyJ: 'A', KeyX: 'B', KeyK: 'B',
    Enter: 'START', KeyP: 'PAUSA', Escape: 'PAUSA',
  };
  const tenutiTastiera = new Set();
  const inArrivo = new Set();
  let tenuti = new Set(), premuti = new Set();
  let padPrima = new Set();

  window.addEventListener('keydown', (e) => {
    sbloccaAudio();
    if (e.code === 'KeyM') { R.muto(!muto); return; }
    if (e.code === 'KeyC') { document.body.classList.toggle('crt-spento'); return; }
    if (e.code === 'KeyF') { schermoIntero(); return; }
    const t = MAPPA_TASTI[e.code];
    if (!t) return;
    e.preventDefault();
    if (!e.repeat) inArrivo.add(t);
    tenutiTastiera.add(t);
  });
  window.addEventListener('keyup', (e) => {
    const t = MAPPA_TASTI[e.code];
    if (t) tenutiTastiera.delete(t);
  });
  window.addEventListener('blur', () => tenutiTastiera.clear());
  window.addEventListener('pointerdown', sbloccaAudio);

  function leggiPad() {
    const ora = new Set();
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const b = (i) => p.buttons[i] && p.buttons[i].pressed;
      if (b(0)) ora.add('A');
      if (b(1) || b(2)) ora.add('B');
      if (b(9)) ora.add('START');
      if (b(8)) ora.add('PAUSA');
      if (b(12) || p.axes[1] < -0.5) ora.add('SU');
      if (b(13) || p.axes[1] > 0.5) ora.add('GIU');
      if (b(14) || p.axes[0] < -0.5) ora.add('SINISTRA');
      if (b(15) || p.axes[0] > 0.5) ora.add('DESTRA');
    }
    return ora;
  }

  function leggiInput() {
    const pad = leggiPad();
    premuti = new Set(inArrivo);
    inArrivo.clear();
    for (const t of pad) if (!padPrima.has(t)) { premuti.add(t); sbloccaAudio(); }
    padPrima = pad;
    tenuti = new Set([...tenutiTastiera, ...pad]);
  }

  R.tieni = (t) => tenuti.has(t);      // tasto tenuto giù
  R.premuto = (t) => premuti.has(t);   // tasto appena premuto (solo 1 frame)
  R.conferma = () => premuti.has('START') || premuti.has('A');

  function schermoIntero() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (schermo.requestFullscreen) schermo.requestFullscreen();
  }

  /* ---------------------------------------------------------------
     AUDIO: effetti chiptune + musica a passi
     --------------------------------------------------------------- */
  let audio = null, uscita = null, muto = false;
  let branoInAttesa = null;

  function sbloccaAudio() {
    if (!audio) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio = new AC();
      uscita = audio.createGain();
      uscita.gain.value = muto ? 0 : 0.25;
      uscita.connect(audio.destination);
    }
    if (audio.state === 'suspended') audio.resume();
    if (branoInAttesa) { const b = branoInAttesa; branoInAttesa = null; R.musica(b); }
  }

  R.muto = function (si) {
    muto = !!si;
    if (uscita) uscita.gain.value = muto ? 0 : 0.25;
    aggiornaStato();
  };

  function tono(o) {
    if (!audio) return;
    const t = audio.currentTime + (o.ritardo || 0);
    const osc = audio.createOscillator(), g = audio.createGain();
    osc.type = o.onda || 'square';
    osc.frequency.setValueAtTime(o.da, t);
    if (o.a) osc.frequency.exponentialRampToValueAtTime(o.a, t + o.durata);
    g.gain.setValueAtTime(o.vol || 0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + o.durata);
    osc.connect(g); g.connect(uscita);
    osc.start(t); osc.stop(t + o.durata + 0.02);
  }

  let bufferRumore = null;
  function rumore(o) {
    if (!audio) return;
    if (!bufferRumore) {
      bufferRumore = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const d = bufferRumore.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = audio.currentTime + (o.ritardo || 0);
    const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    src.buffer = bufferRumore;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(o.da || 3000, t);
    f.frequency.exponentialRampToValueAtTime(o.a || 100, t + o.durata);
    g.gain.setValueAtTime(o.vol || 0.6, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + o.durata);
    src.connect(f); f.connect(g); g.connect(uscita);
    src.start(t); src.stop(t + o.durata + 0.02);
  }

  const arpeggio = (note, passo, onda, vol) =>
    note.forEach((f, i) => tono({ da: f, durata: passo * 1.4, ritardo: i * passo, onda, vol }));

  const SUONI = {
    blip:          () => tono({ da: 880, durata: 0.06, vol: 0.3 }),
    scelta:        () => tono({ da: 660, a: 990, durata: 0.07, vol: 0.3 }),
    moneta:        () => { tono({ da: 988, durata: 0.07 }); tono({ da: 1319, durata: 0.25, ritardo: 0.07 }); },
    salto:         () => tono({ da: 220, a: 700, durata: 0.18, vol: 0.35 }),
    sparo:         () => tono({ da: 900, a: 120, durata: 0.12, vol: 0.25 }),
    colpito:       () => { tono({ da: 320, a: 60, durata: 0.3, onda: 'sawtooth', vol: 0.35 }); rumore({ durata: 0.15, vol: 0.3 }); },
    esplosione:    () => rumore({ da: 2500, a: 60, durata: 0.6, vol: 0.7 }),
    potenziamento: () => arpeggio([523, 659, 784, 1047, 1319], 0.06),
    via:           () => arpeggio([392, 523, 659, 784], 0.08),
    fine:          () => arpeggio([523, 440, 349, 262, 196], 0.16, 'triangle', 0.5),
    motore:        () => rumore({ da: 700, a: 200, durata: 0.09, vol: 0.22 }),
    scudo:         () => { tono({ da: 300, a: 1200, durata: 0.25, onda: 'triangle', vol: 0.4 }); tono({ da: 600, a: 2400, durata: 0.25, vol: 0.12 }); },
  };

  R.suono = function (nome) {
    sbloccaAudio();
    if (!audio || muto) return;
    (SUONI[nome] || SUONI.blip)();
  };

  /* Musica: ogni "passo" è un ottavo. Note tipo C4, F#5, Bb3; '-' = pausa;
     'C4:3' = nota lunga 3 passi.
       Retro.musica({ bpm: 140, loop: true, tracce: [
         { note: 'C5 E5 G5 E5', onda: 'square', vol: 0.12 },
         { note: 'C3 - G2 -',   onda: 'triangle', vol: 0.25 } ] }); */
  let timerMusica = null;

  function frequenza(nota) {
    const m = /^([A-G])(#|b)?(\d)$/.exec(nota);
    if (!m) return 0;
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
    const midi = 12 * (+m[3] + 1) + base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function leggiTraccia(testo) {
    const eventi = [];
    let passo = 0;
    testo.trim().split(/\s+/).forEach((tok) => {
      const [n, d] = tok.split(':');
      const durata = +d || 1;
      if (n !== '-') eventi.push({ passo, f: frequenza(n), durata });
      passo += durata;
    });
    return { eventi, lunghezza: passo };
  }

  R.musica = function (brano) {
    R.fermaMusica();
    if (!audio) { branoInAttesa = brano; return; }   // parte al primo tasto premuto
    const durPasso = 60 / (brano.bpm || 120) / 2;
    const tracce = brano.tracce.map((t) => Object.assign({}, t, leggiTraccia(t.note)));
    const lunghezza = Math.max(...tracce.map((t) => t.lunghezza));
    let passo = 0, tempoPasso = audio.currentTime + 0.05;
    timerMusica = setInterval(() => {
      while (tempoPasso < audio.currentTime + 0.12) {
        if (!muto) {
          for (const t of tracce) {
            for (const e of t.eventi) {
              if (e.passo !== passo || !e.f) continue;
              const osc = audio.createOscillator(), g = audio.createGain();
              const fine = tempoPasso + e.durata * durPasso * 0.9;
              osc.type = t.onda || 'square';
              osc.frequency.value = e.f;
              g.gain.setValueAtTime(t.vol || 0.12, tempoPasso);
              g.gain.setValueAtTime(t.vol || 0.12, fine - 0.02);
              g.gain.linearRampToValueAtTime(0.0001, fine);
              osc.connect(g); g.connect(uscita);
              osc.start(tempoPasso); osc.stop(fine + 0.01);
            }
          }
        }
        tempoPasso += durPasso;
        passo++;
        if (passo >= lunghezza) {
          if (brano.loop === false) { R.fermaMusica(); return; }
          passo = 0;
        }
      }
    }, 25);
  };

  R.fermaMusica = function () {
    clearInterval(timerMusica);
    timerMusica = null;
    branoInAttesa = null;
  };

  /* ---------------------------------------------------------------
     EFFETTI: particelle e tremore dello schermo
     --------------------------------------------------------------- */
  R.esplodi = function (x, y, opz) {
    const o = Object.assign({ colori: ['giallo', 'arancio', 'rosso'], quante: 14, velocita: 70, vita: 0.6, gravita: 120, dimensione: 2 }, opz);
    for (let i = 0; i < o.quante; i++) {
      const ang = Math.random() * Math.PI * 2, v = o.velocita * (0.4 + Math.random() * 0.8);
      particelle.push({
        x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - o.velocita * 0.3,
        vita: o.vita * (0.6 + Math.random() * 0.6), g: o.gravita, d: o.dimensione,
        c: o.colori[i % o.colori.length],
      });
    }
  };

  function aggiornaParticelle(dt) {
    for (const p of particelle) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vita -= dt;
    }
    particelle = particelle.filter((p) => p.vita > 0);
  }

  function disegnaParticelle() {
    for (const p of particelle) R.rett(p.x, p.y, p.d, p.d, p.c);
  }

  R.trema = function (forza, durata) {
    tremore.forza = forza || 3;
    tremore.durata = durata || 0.3;
  };

  function aggiornaTremore(dt) {
    if (tremore.durata > 0) {
      tremore.durata -= dt;
      tremore.x = (Math.random() * 2 - 1) * tremore.forza;
      tremore.y = (Math.random() * 2 - 1) * tremore.forza;
    } else { tremore.x = tremore.y = 0; }
  }

  /* ---------------------------------------------------------------
     MENU SEMPLICE (SU/GIU per scegliere, INVIO/Z per confermare)
       const m = Retro.menu(['GIOCA', 'ESCI']);
       in aggiorna: const s = m.aggiorna(); if (s === 0) ...
       in disegna:  m.disegna(R.L / 2, 120);
     --------------------------------------------------------------- */
  R.menu = function (voci, opz) {
    const o = Object.assign({ colore: 'grigio', attivo: 'giallo', scala: 1, spazio: 12 }, opz);
    return {
      scelta: 0,
      aggiorna() {
        if (R.premuto('SU')) { this.scelta = (this.scelta + voci.length - 1) % voci.length; R.suono('blip'); }
        if (R.premuto('GIU')) { this.scelta = (this.scelta + 1) % voci.length; R.suono('blip'); }
        if (R.conferma()) { R.suono('scelta'); return this.scelta; }
        return -1;
      },
      disegna(x, y) {
        voci.forEach((v, i) => {
          const sel = i === this.scelta;
          const testo = sel ? '> ' + v + ' <' : v;
          R.testo(testo, x, y + i * o.spazio * o.scala, sel ? o.attivo : o.colore,
            { scala: o.scala, allinea: 'centro', ombra: 'nero' });
        });
      },
    };
  };

  /* ---------------------------------------------------------------
     UTILITÀ
     --------------------------------------------------------------- */
  R.caso = (a, b) => a + Math.random() * (b - a);
  R.casoIntero = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  R.scegli = (lista) => lista[Math.floor(Math.random() * lista.length)];
  R.limita = (v, a, b) => Math.max(a, Math.min(b, v));
  R.distanza = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  /* collisione tra rettangoli {x, y, w, h} */
  R.tocca = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  /* true per metà del tempo: utile per scritte che lampeggiano */
  R.lampeggia = (frame) => R.tempo % ((frame || 30) * 2) < (frame || 30);

  /* Record salvati nel browser */
  const chiaveRecord = (k) => 'retro:' + cfg.titolo + ':' + (k || 'record');
  R.record = function (k) {
    try { return +localStorage.getItem(chiaveRecord(k)) || 0; } catch (e) { return 0; }
  };
  R.salvaRecord = function (punti, k) {
    if (punti <= R.record(k)) return false;
    try { localStorage.setItem(chiaveRecord(k), String(punti)); } catch (e) { /* niente */ }
    return true;
  };

  R.nomeScena = () => nomeScena;
  window.Retro = R;
})();
