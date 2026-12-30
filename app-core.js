var _jsxFileName = ""; function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }// React hooks are available globally via window.React when loaded via CDN
const { useState, useEffect, useMemo } = React;

// ═══════════════════════════════════════════════════════════════════════════════
// TEMA CONDIVISO
// ═══════════════════════════════════════════════════════════════════════════════
const C = {
  bg:"#f4f6fa", surface:"#ffffff", surfaceHover:"#eef2f9", surface2:"#e8edf5",
  border:"#d0d9eb", borderHover:"#a8b9d8",
  gold:"#1a4fa0", goldDim:"#123a7a", goldBg:"#e8edf5", goldLight:"#2e69c4",
  text:"#111827", textMuted:"#6b7280", textDim:"#9ca3af",
  green:"#15803d", greenBg:"#f0fdf4", greenBorder:"#bbf7d0",
  red:"#8c1818",  redBg:"#fff5f5",   redBorder:"#fca5a5",
  blue:"#1a4fa0", blueBg:"#eff6ff",  blueBorder:"#bfdbfe",
  orange:"#c2410c",orangeBg:"#fff7ed",orangeBorder:"#fed7aa",
  purple:"#6d28d9",purpleBg:"#f5f3ff",purpleBorder:"#c4b5fd",
  teal:"#0e7490", tealBg:"#f0f9ff",  tealBorder:"#a5f3fc",
  orange2:"#b45309", orange2Bg:"#fffbeb", orange2Border:"#fde68a",
  // Sidebar specific
  sidebar:"#1a4fa0", sidebarActive:"#123a7a", sidebarText:"rgba(255,255,255,0.85)", sidebarActiveTxt:"#ffffff",
};

// [FM-COLL-CONVOCATI] Docenti convocati (oltre al docente principale) a una lezione collettiva.
// Salvati sulla lezione come array di id docente (stringhe) in `docentiConvocati`
// (colonna DB `docenti_convocati`, jsonb).
function fmConvocatiIds(l) {
  const v = l && l.docentiConvocati;
  return Array.isArray(v) ? v.map(String).filter(Boolean) : [];
}
// true se il docente (per id, in subordine per nome) è tra i convocati della lezione
function fmDocenteConvocato(l, docenteId, nome) {
  const ids = fmConvocatiIds(l);
  if (!ids.length) return false;
  if (docenteId != null && docenteId !== '' && ids.includes(String(docenteId))) return true;
  const n = String(nome || '').toLowerCase().trim();
  if (!n) return false;
  const lista = (window.__FM_DATA__ && window.__FM_DATA__.docenti) || [];
  return lista.some(d => ids.includes(String(d.id)) && String(d.nome || d.name || '').toLowerCase().trim() === n);
}

// [FM-PROVE-COMPENSO] Lezioni create dalla tab PROVE di un concerto (l.provaConcertoId = id del concerto).
// Sono pagate a TUTTI i docenti coinvolti (principale + convocati) con la voce "PROVE CONCERTO":
// [FM-COMPENSO-A-ORE] a ore effettive (tariffa oraria / 60 × minuti), purché la presenza sia segnata (isLezionePagabile).
const fmIsProvaConcerto = (l) => !!(l && l.provaConcertoId);
// [FM-CONVOCATI-COMPENSO] Un docente CONVOCATO a una lezione (qualunque lezione, non solo le prove del concerto) è pagato
// a ore effettive ([FM-COMPENSO-A-ORE], vedi fmImportoLezione), con le stesse regole di presenza delle altre lezioni. Il nome della funzione resta
// per compatibilità con i punti d'uso: vale per i convocati di ogni lezione; il teacherId conta solo per le PROVE CONCERTO
// (per le altre lezioni il docente principale si riconosce già dal nome, come sempre).
const fmProvaConcertoDelDocente = (l, docenteId) => {
  if (!l || docenteId == null || docenteId === '') return false;
  const id = String(docenteId);
  if (fmConvocatiIds(l).includes(id)) return true;
  return fmIsProvaConcerto(l) && String(l.teacherId == null ? '' : l.teacherId) === id;
};

// ─── [FM-COMPENSO-A-ORE] COMPENSO DEL DOCENTE PER SINGOLA LEZIONE ───────────────
// Regola UNICA usata da Docenti (Compenso, Bilancio, stampa), Dashboard del docente e Registra spesa:
//  • PROVE CONCERTO (docente principale e convocati) e CONVOCAZIONI a lezioni di altri docenti:
//    tariffa oraria / 60 × minuti effettivi (es. 16:00–16:30 = mezza tariffa, 90 min = una tariffa e mezza);
//  • tutte le altre lezioni (docente principale): 1 lezione = 1 tariffa, qualunque sia la durata.
const fmMinutiLezione = (l) => {
  const n = Number(l && l.durata);
  if (n > 0) return n;
  return l && (l.tipo === 'collettivo' || l.tipo === 'collettiva') ? 60 : 45;   // stessi default di fm_sync.js
};
// true se il docente è quello principale della lezione (stesso confronto di matchTeacher in Docenti)
const fmDocentePrincipale = (l, d) => {
  const t = String((l && (l.teacher || l.docente)) || '').toLowerCase().trim();
  if (!t || !d) return false;
  return [d.teacherKey, d.nome || d.name].map(x => String(x || '').toLowerCase().trim()).filter(Boolean)
    .some(k => t === k || t.includes(k) || k.includes(t));
};
const fmPagataAOre = (l, d) => !!l && !!d && (fmIsProvaConcerto(l)
  || (fmConvocatiIds(l).includes(String(d.id)) && !fmDocentePrincipale(l, d)));
const fmImportoLezione = (l, d) => {
  const tar = Number(d && d.tariffaOra) || 0;
  return fmPagataAOre(l, d) ? tar * fmMinutiLezione(l) / 60 : tar;
};
// Somma su un elenco di lezioni. Si arrotonda al centesimo solo il TOTALE: 4 prove da 15 minuti = 1 tariffa esatta.
const fmCompensoLezioni = (lezioni, d) => {
  const r = { tot: 0, nIntere: 0, nOre: 0, minutiOre: 0 };
  (lezioni || []).forEach(l => {
    r.tot += fmImportoLezione(l, d);
    if (fmPagataAOre(l, d)) { r.nOre++; r.minutiOre += fmMinutiLezione(l); } else r.nIntere++;
  });
  r.tot = Math.round((r.tot + 1e-9) * 100) / 100;
  return r;
};
// Importo in formato italiano: senza decimali se intero, altrimenti sempre 2 (12,50)
const fmNumEuro = (n) => {
  const v = Math.round(((Number(n) || 0) + 1e-9) * 100) / 100;
  return v.toLocaleString('it-IT', Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
const fmDurataTesto = (min) => {
  const h = Math.floor(min / 60), m = min % 60;
  return [h ? `${h} h` : '', m || !h ? `${m} min` : ''].filter(Boolean).join(' ');
};
// Es. "12 × €12,50 + 2 h 45 min × €12,50/h"
const fmFormulaCompenso = (lezioni, d) => {
  const r = fmCompensoLezioni(lezioni, d), t = '€' + fmNumEuro(d && d.tariffaOra);
  return [r.nIntere || !r.nOre ? `${r.nIntere} × ${t}` : '', r.nOre ? `${fmDurataTesto(r.minutiOre)} × ${t}/h` : ''].filter(Boolean).join(' + ');
};
// Ordine cronologico: data, poi orario (accetta anche "9:00" senza zero iniziale)
const fmCmpDataOra = (a, b) => {
  const k = (l) => String(l.date || '') + ' ' + String(l.hour || '').padStart(5, '0');
  return k(a).localeCompare(k(b));
};

// ─── COLORE ACCENTO PERSONALIZZABILE ───────────────────────────────────────────
// C è un oggetto condiviso letto "dal vivo" ad ogni render da tutti i componenti
// (C.gold, C.sidebar, ecc. non vengono mai copiati in variabili locali stabili).
// Per questo, MUTARE le sue proprietà quando l'admin sceglie un nuovo colore
// accento in Impostazioni fa sì che l'intera app si aggiorni, senza dover
// toccare ogni singolo utilizzo di C.gold sparso nel codice.
const _shadeHex = (hex, percent) => {
  hex = String(hex||'#1a4fa0').replace('#','');
  if (hex.length===3) hex = hex.split('').map(c=>c+c).join('');
  const num = parseInt(hex,16) || 0x1a4fa0;
  const amt = Math.round(255*percent/100);
  let r = ((num>>16)&0xff) + amt, g = ((num>>8)&0xff) + amt, b = (num&0xff) + amt;
  r = Math.max(0,Math.min(255,r)); g = Math.max(0,Math.min(255,g)); b = Math.max(0,Math.min(255,b));
  return '#' + ((r<<16)|(g<<8)|b).toString(16).padStart(6,'0');
};
const _hexToRgba = (hex, alpha) => {
  hex = String(hex||'#1a4fa0').replace('#','');
  if (hex.length===3) hex = hex.split('').map(c=>c+c).join('');
  const num = parseInt(hex,16) || 0x1a4fa0;
  const r=(num>>16)&0xff, g=(num>>8)&0xff, b=num&0xff;
  return `rgba(${r},${g},${b},${alpha})`;
};
// Applica il colore accento scelto in Impostazioni → Stile grafico a tutta l'app.
// Richiamata da un useEffect nel componente App ogni volta che cambia config.accentColor.
const applyAccentColor = (hex) => {
  if (!hex) return;
  C.gold = hex;
  C.goldDim = _shadeHex(hex, -22);
  C.goldLight = _shadeHex(hex, 18);
  C.goldBg = _hexToRgba(hex, 0.09);
  C.blue = hex; // "blue" nella palette è di fatto un alias dell'accento principale
  C.blueBg = _hexToRgba(hex, 0.07);
  C.sidebar = hex;
  C.sidebarActive = _shadeHex(hex, -22);
};

// ═══════════════════════════════════════════════════════════════════════════════
// TEMA PER FASCIA D'ETÀ — bambino / teenager / adulto
// Stesso identico principio di applyAccentColor: si muta C (stesso oggetto
// condiviso, mai riassegnato) e si forza un re-render dal componente App.
// La scelta è SEMPRE per-dispositivo (localStorage), MAI sincronizzata su
// Supabase: un genitore che usa il telefono del figlio può passare a "adulto"
// su quel dispositivo senza toccare l'account, e viceversa.
// ═══════════════════════════════════════════════════════════════════════════════
const TEMA_STORAGE_KEY = 'fm_tema_dispositivo';
const TEMA_SFONDO_TEEN_KEY = 'fm_sfondo_teen_dispositivo';

// Snapshot del tema "adulto" = esattamente i valori attuali di C, presi PRIMA
// di qualunque mutazione — permette di tornare all'aspetto originale in ogni momento.
const TEMA_ADULTO = { ...C };

const TEMA_BAMBINO = {
  bg:"#fff9e6", surface:"#ffffff", surfaceHover:"#fff3cc", surface2:"#ffedb3",
  border:"#ffd54f", borderHover:"#ffca28",
  gold:"#ff6f61", goldDim:"#e2574a", goldBg:"#ffe8e5", goldLight:"#ff8a7a",
  text:"#3d2b1f", textMuted:"#8a6a52", textDim:"#b39a86",
  green:"#2e9e5b", greenBg:"#eafff1", greenBorder:"#a8f0c6",
  red:"#e5484d",  redBg:"#fff0f0",   redBorder:"#ffb3b5",
  blue:"#42a5f5", blueBg:"#e3f2fd",  blueBorder:"#90caf9",
  orange:"#ff9800",orangeBg:"#fff3e0",orangeBorder:"#ffcc80",
  purple:"#ab47bc",purpleBg:"#f3e5f5",purpleBorder:"#e1bee7",
  teal:"#26c6da", tealBg:"#e0f7fa",  tealBorder:"#80deea",
  orange2:"#ffb300", orange2Bg:"#fff8e1", orange2Border:"#ffe082",
  sidebar:"#7e57c2", sidebarActive:"#5e35b1", sidebarText:"#ffffff", sidebarActiveTxt:"#ffffff",
};

// Il teen ha una palette propria: più scura/moderna e vivace, ben distinta sia
// dal bambino (troppo infantile) sia dall'adulto (troppo "ufficio"). Sopra a
// questa base resta comunque disponibile lo sfondo personalizzabile (vedi
// TEMA_SFONDO_PRESET sotto e applyTema()).
const TEMA_TEEN = {
  bg:"#0f172a", surface:"#1e293b", surfaceHover:"#273549", surface2:"#334155",
  border:"#334155", borderHover:"#475569",
  gold:"#a78bfa", goldDim:"#8b5cf6", goldBg:"rgba(167,139,250,0.14)", goldLight:"#c4b5fd",
  text:"#f1f5f9", textMuted:"#94a3b8", textDim:"#64748b",
  green:"#4ade80", greenBg:"rgba(74,222,128,0.12)", greenBorder:"#4ade8060",
  red:"#fb7185",  redBg:"rgba(251,113,133,0.12)",   redBorder:"#fb718560",
  blue:"#60a5fa", blueBg:"rgba(96,165,250,0.12)",   blueBorder:"#60a5fa60",
  orange:"#fb923c",orangeBg:"rgba(251,146,60,0.12)",orangeBorder:"#fb923c60",
  purple:"#a78bfa",purpleBg:"rgba(167,139,250,0.14)",purpleBorder:"#a78bfa60",
  teal:"#22d3ee", tealBg:"rgba(34,211,238,0.12)",   tealBorder:"#22d3ee60",
  orange2:"#fbbf24", orange2Bg:"rgba(251,191,36,0.12)", orange2Border:"#fbbf2460",
  sidebar:"#1e1b4b", sidebarActive:"#312e81", sidebarText:"rgba(255,255,255,0.85)", sidebarActiveTxt:"#ffffff",
};

const TEMA_PALETTE = { adulto: TEMA_ADULTO, bambino: TEMA_BAMBINO, teen: TEMA_TEEN };

// Preset di sfondo per i teenager (oltre alla possibilità di caricare un'immagine propria)
const TEMA_SFONDO_PRESET = [
  { id:'blu',      label:'Blu notte',    css:'linear-gradient(160deg,#1e293b,#0f172a)' },
  { id:'tramonto', label:'Tramonto',     css:'linear-gradient(160deg,#ff9a8b,#ff6a88,#a86bd1)' },
  { id:'oceano',   label:'Oceano',       css:'linear-gradient(160deg,#0ea5e9,#0369a1)' },
  { id:'foresta',  label:'Foresta',      css:'linear-gradient(160deg,#22c55e,#166534)' },
  { id:'neon',     label:'Neon',         css:'linear-gradient(160deg,#f72585,#7209b7,#3a0ca3)' },
  { id:'chiaro',   label:'Chiaro',       css:'linear-gradient(160deg,#f8fafc,#e2e8f0)' },
];

// Applica un tema per età: muta C esattamente come applyAccentColor(), quindi
// chi chiama deve SEMPRE forzare un re-render subito dopo (mutare l'oggetto
// da solo non fa ripartire React).
const applyTema = (nomeTema) => {
  const palette = TEMA_PALETTE[nomeTema] || TEMA_ADULTO;
  Object.assign(C, palette);
};

// Calcola la fascia d'età di default da usare per un allievo, in base alla
// data di nascita. Ritorna 'adulto' se la data manca o non è valida (mai
// bloccare/rompere l'app per un dato assente).
const fasciaEtaDefault = (birthdate) => {
  if (!birthdate) return 'adulto';
  const eta = age(birthdate);
  if (typeof eta !== 'number') return 'adulto';
  if (eta <= 10) return 'bambino';
  if (eta <= 17) return 'teen';
  return 'adulto';
};

// ── Persistenza per-dispositivo (mai su Supabase) ──────────────────────────
const getTemaDispositivo = () => {
  try { return localStorage.getItem(TEMA_STORAGE_KEY) || null; } catch(e) { return null; }
};
const setTemaDispositivo = (nomeTema) => {
  try {
    if (nomeTema) localStorage.setItem(TEMA_STORAGE_KEY, nomeTema);
    else localStorage.removeItem(TEMA_STORAGE_KEY);
  } catch(e) {}
};
const getSfondoTeenDispositivo = () => {
  try {
    const raw = localStorage.getItem(TEMA_SFONDO_TEEN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch(e) { return null; }
};
const setSfondoTeenDispositivo = (sfondo) => {
  try {
    if (sfondo) localStorage.setItem(TEMA_SFONDO_TEEN_KEY, JSON.stringify(sfondo));
    else localStorage.removeItem(TEMA_SFONDO_TEEN_KEY);
  } catch(e) { /* immagine troppo grande per localStorage: ignorata silenziosamente,
                  chi chiama (SelettoreTemaModal) mostra già un avviso preventivo */ }
};

// CSS extra per il tema bambino (testo/pulsanti più grandi, angoli più morbidi) e
// per il layer di sfondo del tema teen. Tenuto SEPARATO dalla stringa G (il resto
// del CSS globale dell'app) per poterlo rigenerare ad ogni cambio tema senza dover
// toccare gli 8 punti sparsi nei vari file che iniettano G.
const buildTemaCSS = (nomeTema) => `
  [data-fm-tema="bambino"] { font-size: 108%; }
  [data-fm-tema="bambino"] button, [data-fm-tema="bambino"] input, [data-fm-tema="bambino"] select,
  [data-fm-tema="bambino"] .card, [data-fm-tema="bambino"] textarea {
    border-radius: 16px !important;
  }
  [data-fm-tema="teen"] #fm-sfondo-teen-layer {
    display: block !important;
  }
`;

const G = `
  @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=Libre+Baskerville:ital,wght@0,400;1,400&family=Open+Sans:wght@300;400;500;600&display=swap');
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
  html,body,#root{height:100%;background:${C.bg};}
  body{color:${C.text};font-family:'Open Sans',sans-serif;overflow-x:hidden;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-track{background:${C.bg};}
  ::-webkit-scrollbar-thumb{background:${C.goldDim};border-radius:2px;}
  input::placeholder,textarea::placeholder{color:${C.textDim};}
  input:focus,textarea:focus,select:focus{outline:none;}

  @keyframes fadeUp   {from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
  @keyframes fadeIn   {from{opacity:0}to{opacity:1}}
  @keyframes overlayIn{from{opacity:0}to{opacity:1}}
  @keyframes slideIn  {from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:translateX(0)}}
  @keyframes slideDrawer{from{transform:translateX(100%)}to{transform:translateX(0)}}
  @keyframes pulse    {0%,100%{opacity:1}50%{opacity:.4}}
  @keyframes tick     {from{transform:scaleY(0);transform-origin:bottom}to{transform:scaleY(1);transform-origin:bottom}}
  @keyframes slideR   {from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:translateX(0)}}
  @keyframes spin     {to{transform:rotate(360deg)}}
  @keyframes countUp  {from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
  @keyframes floatA   {0%,100%{transform:translateY(0) rotate(0deg)}50%{transform:translateY(-12px) rotate(1deg)}}
  @keyframes floatB   {0%,100%{transform:translateY(0) rotate(0deg)}50%{transform:translateY(-8px) rotate(-1.5deg)}}
  @keyframes floatC   {0%,100%{transform:translateY(0)}50%{transform:translateY(-16px)}}

  .kpi-card{animation:fadeUp 0.5s ease both;}
  .kpi-card:nth-child(1){animation-delay:0.05s}
  .kpi-card:nth-child(2){animation-delay:0.10s}
  .kpi-card:nth-child(3){animation-delay:0.15s}
  .kpi-card:nth-child(4){animation-delay:0.20s}
  .kpi-card:nth-child(5){animation-delay:0.25s}
  .section{animation:fadeUp 0.6s ease both;}
  .section:nth-child(1){animation-delay:0.25s}
  .section:nth-child(2){animation-delay:0.35s}
  .section:nth-child(3){animation-delay:0.45s}
  .alert-row{animation:slideR 0.35s ease both;}
  .hover-row{cursor:pointer;transition:background 0.12s;}
  .hover-row:hover{background:${C.surfaceHover}!important;}
  .lesson-row{transition:background 0.12s;}
  .lesson-row:hover{background:${C.surfaceHover}!important;}
  .bar-fill{animation:tick 0.6s cubic-bezier(.4,0,.2,1) both;}
  .nav-btn{transition:all 0.15s;}
  .nav-btn:hover{background:${C.surfaceHover}!important;}
  .quick-action{transition:all 0.18s;}
  .quick-action:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(0,0,0,0.4);}
  .btn-gold{transition:all .18s;}
  .btn-gold:hover{filter:brightness(1.12);transform:translateY(-1px);}
  .st1{animation:fadeUp .5s ease both}
  .st2{animation:fadeUp .5s .1s ease both}
  .st3{animation:fadeUp .5s .2s ease both}
  .st4{animation:fadeUp .5s .3s ease both}
  .st5{animation:fadeUp .5s .4s ease both}
  .inp:focus-within label{color:${C.gold}!important;}
  .inp:focus-within div{border-color:${C.goldDim}!important;}
  /* ── RESPONSIVE ── */

  /* layout grids (desktop defaults) */
  .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
  .stat-strip{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;}
  .stat-strip-3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;}
  .form-2col{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
  .form-3col{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;}
  .cards-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;}
  .table-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;}
  .week-grid{overflow-x:auto;-webkit-overflow-scrolling:touch;}

  @media (max-width:767px){
    /* navigation */
    .sidebar-desktop{display:none!important;}
    .bottom-nav{display:flex!important;}
    .login-left-panel{display:none!important;}
    .hide-mobile{display:none!important;}

    /* modal */
    .modal-wide{max-width:calc(100vw - 16px)!important;width:calc(100vw - 16px)!important;margin:8px!important;border-radius:14px!important;}

    /* toolbar */
    .cal-toolbar{flex-wrap:wrap!important;gap:8px!important;}
    .cal-toolbar-right{flex-wrap:wrap!important;gap:6px!important;}
    .toolbar-wrap{flex-wrap:wrap!important;gap:8px!important;}

    /* grids */
    .info-grid{grid-template-columns:1fr!important;}
    .stat-strip{grid-template-columns:1fr 1fr!important;}
    .stat-strip-3{grid-template-columns:1fr 1fr!important;}
    .form-2col{grid-template-columns:1fr!important;}
    .form-3col{grid-template-columns:1fr 1fr!important;}
    .cards-grid{grid-template-columns:1fr 1fr!important;}
    .grid-resp-1{grid-template-columns:1fr!important;}
    .grid-resp-2{grid-template-columns:1fr 1fr!important;}

    /* spacing */
    .view-pad{padding:12px 12px!important;}
    .inner-pad{padding:12px 12px!important;}
    .main-scroll{padding-bottom:calc(60px + env(safe-area-inset-bottom, 0px) + 8px)!important;}

    /* table */
    .table-scroll{overflow-x:auto!important;-webkit-overflow-scrolling:touch!important;}
    .table-scroll > *{min-width:480px;}
    .week-grid > *{min-width:580px;}

    /* flex */
    .flex-wrap-mob{flex-wrap:wrap!important;gap:8px!important;}
    .btn-group-mob{flex-wrap:wrap!important;gap:6px!important;}

    /* login */
    .login-form-wrap{padding:24px 20px!important;}
  }

  @media (max-width:480px){
    .stat-strip{grid-template-columns:1fr 1fr!important;}
    .cards-grid{grid-template-columns:1fr!important;}
    .info-grid{grid-template-columns:1fr!important;}
    .modal-wide{max-width:100vw!important;width:100vw!important;margin:0!important;border-radius:0 0 16px 16px!important;max-height:96vh!important;}
    .view-pad{padding:10px 10px!important;}
    .hide-xxs{display:none!important;}
  }

  @media (min-width:768px){
    .bottom-nav{display:none!important;}
    .modal-resp{align-self:center;border-radius:16px!important;margin:24px auto!important;max-height:92vh!important;}
    .modal-resp-outer{align-items:center!important;padding:24px!important;}
  }
  @media (max-width:767px){
    .modal-resp{border-radius:16px 16px 0 0!important;max-height:92vh!important;}
  }

  /* ── TABLET (max 1024px) ── */
  @media (max-width:1024px){
    .cards-grid{grid-template-columns:1fr 1fr!important;}
    .stat-strip{grid-template-columns:1fr 1fr!important;}
    .form-3col{grid-template-columns:1fr 1fr!important;}
  }

  /* ── RESPONSIVE TABLE COLUMNS ── */
  .hide-mobile{display:table-cell;}
  @media (max-width:700px){
    .hide-mobile{display:none!important;}
    .cal-toolbar-right{flex-wrap:wrap!important;}
    .tb-label{display:none!important;}
  }
  @media (max-width:480px){
    .hide-mobile{display:none!important;}
    .resp-hide{display:none!important;}
  }
  
  /* Ensure overflow containers work */
  .table-outer{overflow-x:auto;-webkit-overflow-scrolling:touch;}
  .table-outer table{min-width:520px;}
  
  /* Fix allievi table minimum width */
  @media (max-width:700px){
    th.hide-mobile, td.hide-mobile{display:none!important;}
  }

  /* ── UNIVERSAL FIXES ── */
  .view-content{padding:20px 24px;}
  .view-header{padding:0 24px;height:56px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;}
  .view-inner{padding:16px 24px;overflow:auto;flex:1;}
  .toolbar-btns{display:flex;gap:8px;flex-wrap:wrap;}
  .cal-filter-bar{flex-wrap:wrap;gap:6px;}
  .resp-select{min-width:100px!important;max-width:160px!important;}
  .resp-table{overflow-x:auto;-webkit-overflow-scrolling:touch;}
  .resp-table-inner{min-width:480px;}
  .resp-grid-detail{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
  .resp-stat-4{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;}
  .resp-stat-3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;}
  .resp-cards-3{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;}
  .resp-form-2{display:grid;grid-template-columns:1fr 1fr;gap:12px;}

  @media (max-width:767px){
    .view-content{padding:12px!important;}
    .view-header{padding:0 12px!important;height:52px!important;}
    .view-inner{padding:12px!important;}
    .toolbar-btns{gap:6px!important;}
    .toolbar-btns .tb-label{display:none!important;}
    .resp-select{min-width:80px!important;}
    .resp-stat-4{grid-template-columns:1fr 1fr!important;}
    .resp-stat-3{grid-template-columns:1fr 1fr!important;}
    .resp-cards-3{grid-template-columns:1fr!important;}
    .resp-form-2{grid-template-columns:1fr!important;}
    .resp-grid-detail{grid-template-columns:1fr!important;}
    .resp-hide{display:none!important;}
    .modal-box{max-width:calc(100vw - 16px)!important;max-height:94vh!important;border-radius:14px!important;}
    .modal-box-full{max-width:100vw!important;width:100vw!important;border-radius:12px 12px 0 0!important;position:fixed!important;bottom:0!important;max-height:90vh!important;}
    .modal-scroll{max-height:70vh!important;overflow-y:auto!important;}
    .week-view-wrap{overflow-x:auto!important;-webkit-overflow-scrolling:touch!important;}
    .week-view-wrap > div{min-width:560px!important;}
    .resp-table{overflow-x:auto!important;}
    .resp-table-inner{min-width:420px!important;}
    .btn-icon-only .btn-txt{display:none!important;}
    .filter-bar-mob{flex-direction:column!important;align-items:stretch!important;}
    .cal-toolbar{gap:6px!important;padding:10px 12px!important;}
    .cal-nav-label{font-size:14px!important;}
    .entrate-cols .col-cat{display:none!important;}
    .att-row{flex-wrap:wrap!important;gap:4px!important;}
    .att-row button{flex:1 1 calc(50% - 4px)!important;}
  }

  @media (max-width:480px){
    .view-content{padding:8px!important;}
    .view-header{padding:0 8px!important;}
    .view-inner{padding:8px!important;}
    .resp-stat-4{grid-template-columns:1fr 1fr!important;}
    .resp-cards-3{grid-template-columns:1fr!important;}
    .modal-box{max-width:100vw!important;width:100vw!important;border-radius:12px 12px 0 0!important;max-height:96vh!important;}
  }

  /* Safe area per iPhone/Android con barra di navigazione */
  .modal-resp { padding-bottom: env(safe-area-inset-bottom, 0px); }
  .modal-footer-safe { padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px)) !important; }
  /* Su mobile PWA: spinge il contenuto fuori dalla zona della Dynamic Island/notch */
  @media (max-width:767px) {
    .main-scroll { padding-top: env(safe-area-inset-top, 0px) !important; }
  }
  /* Nascondi pulsante Sito Web esterno */
  #sito-web-fab, .sito-web-btn, a[href*="futuro-musica"], a[href*="index.html"].fab { display:none!important; }

  /* ── TABELLE: sempre scorrevoli in orizzontale su mobile/PWA ──────────────────
     Rete di sicurezza globale: garantisce lo scroll orizzontale anche per le
     tabelle non già racchiuse in .table-scroll / .table-outer / .resp-table.
     display:block sulla tabella genera un contesto a blocco scrollabile mentre
     thead/tbody/tr mantengono il layout tabellare tramite box anonimi. */
  @media (max-width:767px){
    table{ display:block!important; max-width:100%; overflow-x:auto!important; -webkit-overflow-scrolling:touch!important; }
  }
  `;

// ── RESPONSIVE HOOK ──────────────────────────────────────────────────────────
const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return isMobile;
};



// ═══════════════════════════════════════════════════════════════════════════════
// ICONE — superset di tutti i moduli
// ═══════════════════════════════════════════════════════════════════════════════
// ─── LOGO SCUOLA (bucket Storage pubblico "branding") ──────────────────────────
// URL prevedibile e costante (stesso nome file sempre sovrascritto all'upload),
// così funziona ANCHE nelle schermate pre-login (login/registrazione) senza
// dover interrogare il database — indipendente dalle policy RLS sulle tabelle.
const SCHOOL_LOGO_URL = (size) =>
  `https://ocsxrjommtrjelnbihfr.supabase.co/storage/v1/object/public/branding/icon-${size}.png`;

const Ic = ({ n, size=16, stroke="currentColor", fill="none" }) => {
  const p = {
    users:    React.createElement(React.Fragment, null, React.createElement('path', { d: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"          , __self: this, __source: {fileName: _jsxFileName, lineNumber: 253}}), React.createElement('circle', { cx: "9", cy: "7", r: "4", __self: this, __source: {fileName: _jsxFileName, lineNumber: 253}}), React.createElement('path', { d: "M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"            , __self: this, __source: {fileName: _jsxFileName, lineNumber: 253}})),
    music:    React.createElement(React.Fragment, null, React.createElement('path', { d: "M9 18V5l12-2v13" , __self: this, __source: {fileName: _jsxFileName, lineNumber: 254}}), React.createElement('circle', { cx: "6", cy: "18", r: "3", __self: this, __source: {fileName: _jsxFileName, lineNumber: 254}}), React.createElement('circle', { cx: "18", cy: "16", r: "3", __self: this, __source: {fileName: _jsxFileName, lineNumber: 254}})),
    note:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M9 18V5l12-2v13" , __self: this, __source: {fileName: _jsxFileName, lineNumber: 255}}), React.createElement('circle', { cx: "6", cy: "18", r: "3", __self: this, __source: {fileName: _jsxFileName, lineNumber: 255}}), React.createElement('circle', { cx: "18", cy: "16", r: "3", __self: this, __source: {fileName: _jsxFileName, lineNumber: 255}})),
    calendar: React.createElement(React.Fragment, null, React.createElement('rect', { x: "3", y: "4", width: "18", height: "18", rx: "2", ry: "2", __self: this, __source: {fileName: _jsxFileName, lineNumber: 256}}), React.createElement('line', { x1: "16", y1: "2", x2: "16", y2: "6", __self: this, __source: {fileName: _jsxFileName, lineNumber: 256}}), React.createElement('line', { x1: "8", y1: "2", x2: "8", y2: "6", __self: this, __source: {fileName: _jsxFileName, lineNumber: 256}}), React.createElement('line', { x1: "3", y1: "10", x2: "21", y2: "10", __self: this, __source: {fileName: _jsxFileName, lineNumber: 256}})),
    cal:      React.createElement(React.Fragment, null, React.createElement('rect', { x: "3", y: "4", width: "18", height: "17", rx: "2", __self: this, __source: {fileName: _jsxFileName, lineNumber: 257}}), React.createElement('path', { d: "M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"         , __self: this, __source: {fileName: _jsxFileName, lineNumber: 257}})),
    day:      React.createElement(React.Fragment, null, React.createElement('rect', { x: "3", y: "4", width: "18", height: "17", rx: "2"}), React.createElement('path', { d: "M16 2v4M8 2v4M3 10h18"}), React.createElement('circle', { cx: "12", cy: "15", r: "2.4", fill: "currentColor", stroke: "none"})),
    week:     React.createElement(React.Fragment, null, React.createElement('rect', { x: "3", y: "4", width: "18", height: "17", rx: "2"}), React.createElement('path', { d: "M16 2v4M8 2v4M3 10h18"}), React.createElement('path', { d: "M8 14v5M12 14v5M16 14v5"})),
    euro:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M4 10h12M4 14h12M19 6a7 7 0 1 0 0 12"         , __self: this, __source: {fileName: _jsxFileName, lineNumber: 258}})),
    euro2:    React.createElement(React.Fragment, null, React.createElement('circle', { cx: "12", cy: "12", r: "10", __self: this, __source: {fileName: _jsxFileName, lineNumber: 259}}), React.createElement('path', { d: "M15 9.354a4 4 0 1 0 0 5.292M8.5 10H13M8.5 14H13"         , __self: this, __source: {fileName: _jsxFileName, lineNumber: 259}})),
    chart:    React.createElement(React.Fragment, null, React.createElement('path', { d: "M3 3v18h18" , __self: this, __source: {fileName: _jsxFileName, lineNumber: 260}}), React.createElement('path', { d: "m19 9-5 5-4-4-3 3"   , __self: this, __source: {fileName: _jsxFileName, lineNumber: 260}})),
    alert:    React.createElement(React.Fragment, null, React.createElement('path', { d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"                  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 261}}), React.createElement('line', { x1: "12", y1: "9", x2: "12", y2: "13", __self: this, __source: {fileName: _jsxFileName, lineNumber: 261}}), React.createElement('line', { x1: "12", y1: "17", x2: "12.01", y2: "17", __self: this, __source: {fileName: _jsxFileName, lineNumber: 261}})),
    warn:     React.createElement(React.Fragment, null, React.createElement('path', { d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"                  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 262}}), React.createElement('line', { x1: "12", y1: "9", x2: "12", y2: "13", __self: this, __source: {fileName: _jsxFileName, lineNumber: 262}}), React.createElement('line', { x1: "12", y1: "17", x2: "12.01", y2: "17", __self: this, __source: {fileName: _jsxFileName, lineNumber: 262}})),
    check:    React.createElement('path', { d: "M20 6 9 17l-5-5"   , __self: this, __source: {fileName: _jsxFileName, lineNumber: 263}}),
    clock:    React.createElement(React.Fragment, null, React.createElement('circle', { cx: "12", cy: "12", r: "10", __self: this, __source: {fileName: _jsxFileName, lineNumber: 264}}), React.createElement('polyline', { points: "12 6 12 12 16 14"     , __self: this, __source: {fileName: _jsxFileName, lineNumber: 264}})),
    user:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"          , __self: this, __source: {fileName: _jsxFileName, lineNumber: 265}}), React.createElement('circle', { cx: "12", cy: "7", r: "4", __self: this, __source: {fileName: _jsxFileName, lineNumber: 265}})),
    solo:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"          , __self: this, __source: {fileName: _jsxFileName, lineNumber: 266}}), React.createElement('circle', { cx: "12", cy: "7", r: "4", __self: this, __source: {fileName: _jsxFileName, lineNumber: 266}})),
    group:    React.createElement(React.Fragment, null, React.createElement('path', { d: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"          , __self: this, __source: {fileName: _jsxFileName, lineNumber: 267}}), React.createElement('circle', { cx: "9", cy: "7", r: "4", __self: this, __source: {fileName: _jsxFileName, lineNumber: 267}}), React.createElement('path', { d: "M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"            , __self: this, __source: {fileName: _jsxFileName, lineNumber: 267}})),
    up:       React.createElement(React.Fragment, null, React.createElement('path', { d: "m5 12 7-7 7 7"    , __self: this, __source: {fileName: _jsxFileName, lineNumber: 268}}), React.createElement('path', { d: "M12 19V5" , __self: this, __source: {fileName: _jsxFileName, lineNumber: 268}})),
    down:     React.createElement(React.Fragment, null, React.createElement('path', { d: "m19 12-7 7-7-7"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 269}}), React.createElement('path', { d: "M12 5v14" , __self: this, __source: {fileName: _jsxFileName, lineNumber: 269}})),
    star:     React.createElement('polygon', { points: "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"                     , __self: this, __source: {fileName: _jsxFileName, lineNumber: 270}}),
    flag:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"            , __self: this, __source: {fileName: _jsxFileName, lineNumber: 271}}), React.createElement('line', { x1: "4", y1: "22", x2: "4", y2: "15", __self: this, __source: {fileName: _jsxFileName, lineNumber: 271}})),
    pin:      React.createElement(React.Fragment, null, React.createElement('path', { d: "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"          , __self: this, __source: {fileName: _jsxFileName, lineNumber: 272}}), React.createElement('circle', { cx: "12", cy: "10", r: "3", __self: this, __source: {fileName: _jsxFileName, lineNumber: 272}})),
    bell:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"          , __self: this, __source: {fileName: _jsxFileName, lineNumber: 273}}), React.createElement('path', { d: "M13.73 21a2 2 0 0 1-3.46 0"      , __self: this, __source: {fileName: _jsxFileName, lineNumber: 273}})),
    plus:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M12 5v14M5 12h14"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 274}})),
    grid:     React.createElement(React.Fragment, null, React.createElement('rect', { x: "3", y: "3", width: "7", height: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 275}}), React.createElement('rect', { x: "14", y: "3", width: "7", height: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 275}}), React.createElement('rect', { x: "14", y: "14", width: "7", height: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 275}}), React.createElement('rect', { x: "3", y: "14", width: "7", height: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 275}})),
    settings: React.createElement(React.Fragment, null, React.createElement('circle', { cx: "12", cy: "12", r: "3", __self: this, __source: {fileName: _jsxFileName, lineNumber: 276}}), React.createElement('path', { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"                                                                                                                                 , __self: this, __source: {fileName: _jsxFileName, lineNumber: 276}})),
    receipt:  React.createElement(React.Fragment, null, React.createElement('path', { d: "M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"                , __self: this, __source: {fileName: _jsxFileName, lineNumber: 277}}), React.createElement('path', { d: "M16 8H8M16 12H8M12 16H8"   , __self: this, __source: {fileName: _jsxFileName, lineNumber: 277}})),
    x:        React.createElement(React.Fragment, null, React.createElement('path', { d: "M18 6 6 18"   , __self: this, __source: {fileName: _jsxFileName, lineNumber: 278}}), React.createElement('path', { d: "m6 6 12 12"   , __self: this, __source: {fileName: _jsxFileName, lineNumber: 278}})),
    chevD:    React.createElement('path', { d: "m6 9 6 6 6-6"    , __self: this, __source: {fileName: _jsxFileName, lineNumber: 279}}),
    info:     React.createElement(React.Fragment, null, React.createElement('circle', { cx: "12", cy: "12", r: "10", __self: this, __source: {fileName: _jsxFileName, lineNumber: 280}}), React.createElement('path', { d: "M12 16v-4M12 8h.01"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 280}})),
    edit:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"                 , __self: this, __source: {fileName: _jsxFileName, lineNumber: 281}}), React.createElement('path', { d: "M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"           , __self: this, __source: {fileName: _jsxFileName, lineNumber: 281}})),
    trash:    React.createElement(React.Fragment, null, React.createElement('polyline', { points: "3 6 5 6 21 6"     , __self: this, __source: {fileName: _jsxFileName, lineNumber: 282}}), React.createElement('path', { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"            , __self: this, __source: {fileName: _jsxFileName, lineNumber: 282}}), React.createElement('path', { d: "M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"              , __self: this, __source: {fileName: _jsxFileName, lineNumber: 282}})),
    search:   React.createElement(React.Fragment, null, React.createElement('circle', { cx: "11", cy: "11", r: "8", __self: this, __source: {fileName: _jsxFileName, lineNumber: 283}}), React.createElement('path', { d: "m21 21-4.35-4.35" , __self: this, __source: {fileName: _jsxFileName, lineNumber: 283}})),
    back:     React.createElement('path', { d: "m15 18-6-6 6-6"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 284}}),
    arrow:    React.createElement('path', { d: "m9 18 6-6-6-6"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 285}}),
    right:    React.createElement('path', { d: "m9 18 6-6-6-6"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 286}}),
    left:     React.createElement('path', { d: "m15 18-6-6 6-6"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 287}}),
    eye:      React.createElement(React.Fragment, null, React.createElement('path',{d:"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"}), React.createElement('circle',{cx:"12",cy:"12",r:"3"})),
    "eye-off":React.createElement(React.Fragment, null, React.createElement('path',{d:"M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"}), React.createElement('line',{x1:"1",y1:"1",x2:"23",y2:"23"})),
    refresh:  React.createElement(React.Fragment, null, React.createElement('polyline',{points:"23 4 23 10 17 10"}), React.createElement('polyline',{points:"1 20 1 14 7 14"}), React.createElement('path',{d:"M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"})),
    mail:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"           , __self: this, __source: {fileName: _jsxFileName, lineNumber: 288}}), React.createElement('polyline', { points: "22,6 12,13 2,6"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 288}})),
    lock:     React.createElement(React.Fragment, null, React.createElement('rect', { x: "3", y: "11", width: "18", height: "11", rx: "2", __self: this, __source: {fileName: _jsxFileName, lineNumber: 289}}), React.createElement('path', { d: "M7 11V7a5 5 0 0 1 10 0v4"       , __self: this, __source: {fileName: _jsxFileName, lineNumber: 289}})),
    eye:      React.createElement(React.Fragment, null, React.createElement('path', { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"        , __self: this, __source: {fileName: _jsxFileName, lineNumber: 290}}), React.createElement('circle', { cx: "12", cy: "12", r: "3", __self: this, __source: {fileName: _jsxFileName, lineNumber: 290}})),
    eyeOff:   React.createElement(React.Fragment, null, React.createElement('path', { d: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"                                  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 291}}), React.createElement('line', { x1: "1", y1: "1", x2: "23", y2: "23", __self: this, __source: {fileName: _jsxFileName, lineNumber: 291}})),
    send:     React.createElement(React.Fragment, null, React.createElement('line', { x1: "22", y1: "2", x2: "11", y2: "13", __self: this, __source: {fileName: _jsxFileName, lineNumber: 292}}), React.createElement('polygon', { points: "22 2 15 22 11 13 2 9 22 2"         , __self: this, __source: {fileName: _jsxFileName, lineNumber: 292}})),
    shield:   React.createElement(React.Fragment, null, React.createElement('path', { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"        , __self: this, __source: {fileName: _jsxFileName, lineNumber: 293}})),
    filter:   React.createElement('polygon', { points: "22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"             , __self: this, __source: {fileName: _jsxFileName, lineNumber: 294}}),
    phone:    React.createElement('path', { d: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.36 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.19 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21 16.92z"                                                            , __self: this, __source: {fileName: _jsxFileName, lineNumber: 295}}),
    tag:      React.createElement(React.Fragment, null, React.createElement('path', { d: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"               , __self: this, __source: {fileName: _jsxFileName, lineNumber: 296}}), React.createElement('line', { x1: "7", y1: "7", x2: "7.01", y2: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 296}})),
    repeat:   React.createElement(React.Fragment, null, React.createElement('polyline', { points: "17 1 21 5 17 9"     , __self: this, __source: {fileName: _jsxFileName, lineNumber: 297}}), React.createElement('path', { d: "M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"        , __self: this, __source: {fileName: _jsxFileName, lineNumber: 297}}), React.createElement('path', { d: "M21 13v2a4 4 0 0 1-4 4H3"      , __self: this, __source: {fileName: _jsxFileName, lineNumber: 297}})),
    today:    React.createElement(React.Fragment, null, React.createElement('rect', { x: "3", y: "4", width: "18", height: "17", rx: "2", __self: this, __source: {fileName: _jsxFileName, lineNumber: 298}}), React.createElement('path', { d: "M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"         , __self: this, __source: {fileName: _jsxFileName, lineNumber: 298}})),
    courses:  React.createElement('path', { d: "M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"            , __self: this, __source: {fileName: _jsxFileName, lineNumber: 299}}),
    list:     React.createElement(React.Fragment, null, React.createElement('path', { d: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"      , __self: this, __source: {fileName: _jsxFileName, lineNumber: 300}})),
    ban:      React.createElement(React.Fragment, null, React.createElement('circle', { cx: "12", cy: "12", r: "10", __self: this, __source: {fileName: _jsxFileName, lineNumber: 301}}), React.createElement('line', { x1: "4.93", y1: "4.93", x2: "19.07", y2: "19.07", __self: this, __source: {fileName: _jsxFileName, lineNumber: 301}})),
    unlock:   React.createElement(React.Fragment, null, React.createElement('rect', { x: "3", y: "11", width: "18", height: "11", rx: "2", ry: "2", __self: this, __source: {fileName: _jsxFileName, lineNumber: 302}}), React.createElement('path', { d: "M7 11V7a5 5 0 0 1 9.9-1"      , __self: this, __source: {fileName: _jsxFileName, lineNumber: 302}})),
    copy:     React.createElement(React.Fragment, null, React.createElement('rect', { x: "9", y: "9", width: "13", height: "13", rx: "2", ry: "2", __self: this, __source: {fileName: _jsxFileName, lineNumber: 303}}), React.createElement('path', { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"                , __self: this, __source: {fileName: _jsxFileName, lineNumber: 303}})),
    mic:      React.createElement(React.Fragment, null, React.createElement('path', { d: "M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"                , __self: this, __source: {fileName: _jsxFileName, lineNumber: 304}}), React.createElement('path', { d: "M19 10v2a7 7 0 0 1-14 0v-2"      , __self: this, __source: {fileName: _jsxFileName, lineNumber: 304}}), React.createElement('line', { x1: "12", y1: "19", x2: "12", y2: "23", __self: this, __source: {fileName: _jsxFileName, lineNumber: 304}}), React.createElement('line', { x1: "8", y1: "23", x2: "16", y2: "23", __self: this, __source: {fileName: _jsxFileName, lineNumber: 304}})),
    ticket:   React.createElement(React.Fragment, null, React.createElement('path', { d: "M15 5v2M15 11v2M15 17v2M5 5h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2z"                                   , __self: this, __source: {fileName: _jsxFileName, lineNumber: 305}})),
    star2:    React.createElement(React.Fragment, null, React.createElement('path', { d: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"            , __self: this, __source: {fileName: _jsxFileName, lineNumber: 306}})),
    map:      React.createElement(React.Fragment, null, React.createElement('polygon', { points: "3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"               , __self: this, __source: {fileName: _jsxFileName, lineNumber: 307}}), React.createElement('line', { x1: "9", y1: "3", x2: "9", y2: "18", __self: this, __source: {fileName: _jsxFileName, lineNumber: 307}}), React.createElement('line', { x1: "15", y1: "6", x2: "15", y2: "21", __self: this, __source: {fileName: _jsxFileName, lineNumber: 307}})),
    qr:       React.createElement(React.Fragment, null, React.createElement('rect', { x: "3", y: "3", width: "7", height: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 308}}), React.createElement('rect', { x: "14", y: "3", width: "7", height: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 308}}), React.createElement('rect', { x: "14", y: "14", width: "7", height: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 308}}), React.createElement('rect', { x: "3", y: "14", width: "7", height: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 308}}), React.createElement('rect', { x: "5", y: "5", width: "3", height: "3", fill: "currentColor", __self: this, __source: {fileName: _jsxFileName, lineNumber: 308}}), React.createElement('rect', { x: "16", y: "5", width: "3", height: "3", fill: "currentColor", __self: this, __source: {fileName: _jsxFileName, lineNumber: 308}}), React.createElement('rect', { x: "16", y: "16", width: "3", height: "3", fill: "currentColor", __self: this, __source: {fileName: _jsxFileName, lineNumber: 308}}), React.createElement('rect', { x: "5", y: "16", width: "3", height: "3", fill: "currentColor", __self: this, __source: {fileName: _jsxFileName, lineNumber: 308}})),
    report:   React.createElement(React.Fragment, null, React.createElement('path', { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"                 , __self: this, __source: {fileName: _jsxFileName, lineNumber: 309}}), React.createElement('polyline', { points: "14 2 14 8 20 8"     , __self: this, __source: {fileName: _jsxFileName, lineNumber: 309}}), React.createElement('line', { x1: "16", y1: "13", x2: "8", y2: "13", __self: this, __source: {fileName: _jsxFileName, lineNumber: 309}}), React.createElement('line', { x1: "16", y1: "17", x2: "8", y2: "17", __self: this, __source: {fileName: _jsxFileName, lineNumber: 309}}), React.createElement('polyline', { points: "10 9 9 9 8 9"     , __self: this, __source: {fileName: _jsxFileName, lineNumber: 309}})),
    globe:    React.createElement(React.Fragment, null, React.createElement('circle', { cx: "12", cy: "12", r: "10"}), React.createElement('line', { x1: "2", y1: "12", x2: "22", y2: "12"}), React.createElement('path', { d: "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"})),
    paperclip: React.createElement('path', { d: "m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"}),
    download: React.createElement(React.Fragment, null, React.createElement('path',{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"}), React.createElement('polyline',{points:"7 10 12 15 17 10"}), React.createElement('line',{x1:"12",y1:"15",x2:"12",y2:"3"})),
    upload:   React.createElement(React.Fragment, null, React.createElement('path',{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"}), React.createElement('polyline',{points:"17 8 12 3 7 8"}), React.createElement('line',{x1:"12",y1:"3",x2:"12",y2:"15"})),
    drum:     React.createElement(React.Fragment, null,
      React.createElement('circle',{cx:"12",cy:"13",r:"5"}),
      React.createElement('path',{d:"M9 8 Q10 2 12 1 Q14 2 15 8"}),
      React.createElement('path',{d:"M7 7 Q5 2 7 0"}),
      React.createElement('path',{d:"M17 7 Q19 2 17 0"}),
      React.createElement('line',{x1:"10",y1:"14",x2:"10",y2:"14.5",strokeWidth:"2",strokeLinecap:"round"}),
      React.createElement('line',{x1:"14",y1:"14",x2:"14",y2:"14.5",strokeWidth:"2",strokeLinecap:"round"}),
      React.createElement('path',{d:"M10 17 Q12 19 14 17",strokeLinecap:"round",fill:"none"})),
  };
  return (
    React.createElement('svg', { width: size, height: size, viewBox: "0 0 24 24"   , fill: fill,
      stroke: stroke, strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", __self: this, __source: {fileName: _jsxFileName, lineNumber: 312}}
      , p[n] || null
    )
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// FILE PREVIEW MODAL — anteprima inline di un file (Allegati, Manuali/Biblioteca)
// Uso: <FilePreviewModal file={{url,name,type}} onClose={...}/>. Immagini e PDF
// vengono mostrati inline; audio/video con player nativo; per tutto il resto (zip,
// doc, xls...) mostra un messaggio con link per aprire/scaricare il file.
// ═══════════════════════════════════════════════════════════════════════════════
const FilePreviewModal = ({ file, onClose }) => {
  useFMBackClose(onClose); // gesto/tasto indietro chiude
  if (!file || !file.url) return null;
  const url = file.url, name = file.name || 'File', mime = (file.type||'').toLowerCase();
  const ext = (name.includes('.') ? name.slice(name.lastIndexOf('.')+1) : '').toLowerCase();
  const isImage = mime.startsWith('image/') || ['png','jpg','jpeg','gif','webp','svg','bmp'].includes(ext);
  const isPdf   = mime === 'application/pdf' || ext === 'pdf';
  const isAudio = mime.startsWith('audio/') || ['mp3','wav','ogg','m4a','aac'].includes(ext);
  const isVideo = mime.startsWith('video/') || ['mp4','webm','mov','m4v'].includes(ext);
  const wide = isImage || isVideo || isPdf;
  return React.createElement('div', {
      style:{position:'fixed',inset:0,zIndex:9600,background:'rgba(0,0,0,0.85)',backdropFilter:'blur(4px)',
        display:'flex',alignItems:'center',justifyContent:'center',padding:20},
      onClick:onClose}
    , React.createElement('div', {
        style:{background:C.surface,borderRadius:14,width:'100%',maxWidth:wide?900:480,maxHeight:'92vh',
          display:'flex',flexDirection:'column',border:`1px solid ${C.border}`,
          boxShadow:'0 24px 80px rgba(0,0,0,0.6)',overflow:'hidden'},
        onClick:e=>e.stopPropagation()}
      , React.createElement('div', {style:{display:'flex',alignItems:'center',justifyContent:'space-between',
          padding:'14px 18px',borderBottom:`1px solid ${C.border}`,flexShrink:0,gap:12}}
        , React.createElement('div', {style:{fontSize:14,fontWeight:600,color:C.text,overflow:'hidden',
            textOverflow:'ellipsis',whiteSpace:'nowrap'}}, name)
        , React.createElement('div', {style:{display:'flex',gap:8,flexShrink:0}}
          , React.createElement('a', {href:url, target:'_blank', rel:'noopener noreferrer',
              style:{display:'flex',alignItems:'center',gap:5,fontSize:12,color:C.gold,textDecoration:'none',
                padding:'6px 10px',borderRadius:7,border:`1px solid ${C.goldDim}`,background:C.goldBg,whiteSpace:'nowrap'}}
            , React.createElement(Ic,{n:'download',size:12,stroke:C.gold}), 'Apri/Scarica')
          , React.createElement('button', {onClick:onClose,
              style:{background:'none',border:'none',cursor:'pointer',color:C.textMuted,padding:6,display:'flex'}}
            , React.createElement(Ic,{n:'x',size:16,stroke:'currentColor'}))
        )
      )
      , React.createElement('div', {style:{flex:1,overflow:'auto',display:'flex',alignItems:'center',
          justifyContent:'center',background:C.bg,minHeight:220}}
        , isImage ? React.createElement('img', {src:url, style:{maxWidth:'100%',maxHeight:'82vh',objectFit:'contain'}})
        : isPdf   ? React.createElement('iframe', {src:url, title:name, style:{width:'100%',height:'78vh',border:'none'}})
        : isAudio ? React.createElement('audio', {src:url, controls:true, style:{width:'92%',margin:'40px 0'}})
        : isVideo ? React.createElement('video', {src:url, controls:true, style:{maxWidth:'100%',maxHeight:'78vh'}})
        : React.createElement('div', {style:{padding:'44px 30px',textAlign:'center',color:C.textMuted}}
            , React.createElement(Ic,{n:'report',size:38,stroke:C.textDim})
            , React.createElement('div', {style:{marginTop:14,fontSize:13,lineHeight:1.5}},
                "Anteprima non disponibile per questo tipo di file.", React.createElement('br'),
                "Usa \"Apri/Scarica\" per visualizzarlo.")
          )
      )
    )
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// PRIMITIVI CONDIVISI
// ═══════════════════════════════════════════════════════════════════════════════
const uid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = Math.random() * 16 | 0;
  return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
});

const initials = (nome) => nome ? nome.split(" ").map(p=>p[0]).join("").slice(0,2).toUpperCase() : "??";
const age = (dataN) => { if(!dataN) return "—"; const d=new Date(dataN); const now=new Date(); let a=now.getFullYear()-d.getFullYear(); if(now.getMonth()<d.getMonth()||(now.getMonth()===d.getMonth()&&now.getDate()<d.getDate()))a--; return a; };
const fmtDate = (s) => { if(!s) return "—"; const d=new Date(s+"T00:00:00"); return d.toLocaleDateString("it-IT",{day:"2-digit",month:"2-digit",year:"numeric"}); };
const yyyymmdd = (d) => { const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,"0"), dd=String(d.getDate()).padStart(2,"0"); return `${y}-${m}-${dd}`; };

// ── Festività italiane ───────────────────────────────────────────────────────
// Calcola la Pasqua (algoritmo di Gauss) e tutte le festività fisse + mobili
const getItalianHolidays = (year) => {
  // Pasqua (algoritmo anonimo gregoriano)
  const a = year % 19, b = Math.floor(year/100), c = year % 100;
  const d = Math.floor(b/4), e = b % 4, f = Math.floor((b+8)/25);
  const g = Math.floor((b-f+1)/3), h = (19*a+b-d-g+15) % 30;
  const i = Math.floor(c/4), k = c % 4;
  const l = (32+2*e+2*i-h-k) % 7;
  const m2 = Math.floor((a+11*h+22*l)/451);
  const month = Math.floor((h+l-7*m2+114)/31);
  const day   = ((h+l-7*m2+114) % 31) + 1;
  const easter = new Date(year, month-1, day);

  const pad = n => String(n).padStart(2,'0');
  const fmt = (y,m,d2) => `${y}-${pad(m)}-${pad(d2)}`;
  const addDays = (date, n) => { const d2=new Date(date); d2.setDate(d2.getDate()+n); return d2; };

  const easterStr    = fmt(easter.getFullYear(), easter.getMonth()+1, easter.getDate());
  const easterMonday = addDays(easter, 1);
  const easterMonStr = fmt(easterMonday.getFullYear(), easterMonday.getMonth()+1, easterMonday.getDate());

  return {
    [fmt(year,1,1)]:  { label:"Capodanno",                emoji:"🎆" },
    [fmt(year,1,6)]:  { label:"Epifania",                  emoji:"⭐" },
    [easterStr]:      { label:"Pasqua",                    emoji:"🐣" },
    [easterMonStr]:   { label:"Pasquetta",                 emoji:"🐣" },
    [fmt(year,4,25)]: { label:"Liberazione",               emoji:"🇮🇹" },
    [fmt(year,5,1)]:  { label:"Festa del Lavoro",          emoji:"🔨" },
    [fmt(year,6,2)]:  { label:"Repubblica",                emoji:"🇮🇹" },
    [fmt(year,8,15)]: { label:"Ferragosto",                emoji:"☀️" },
    [fmt(year,11,1)]: { label:"Ognissanti",                emoji:"🕯️" },
    [fmt(year,12,8)]: { label:"Immacolata",                emoji:"✝️" },
    [fmt(year,12,25)]:{ label:"Natale",                    emoji:"🎄" },
    [fmt(year,12,26)]:{ label:"Santo Stefano",             emoji:"🎄" },
  };
};
// Cache per non ricalcolare ogni render
const _holidayCache = {};
const getHoliday = (dateStr) => {
  if (!dateStr) return null;
  const year = parseInt(dateStr.slice(0,4));
  if (!_holidayCache[year]) _holidayCache[year] = getItalianHolidays(year);
  return _holidayCache[year][dateStr] || null;
};

// Verifica se una data è chiusa (festività o chiusura personalizzata)
// Ritorna null se aperta, oppure { tipo, label, emoji, color, bg, bd }
const isGiornoChiuso = (dateStr, config) => {
  if (!dateStr || !config) return null;
  // 1. Chiusure personalizzate [{da, a, etichetta}]
  const chiusure = Array.isArray(config.giorniChiusi) ? config.giorniChiusi : [];
  for (const c of chiusure) {
    if (!c.da) continue;
    const fine = c.a || c.da;
    if (dateStr >= c.da && dateStr <= fine) {
      return { tipo:'chiusura', label: c.etichetta||'Scuola chiusa', emoji:'🔒', color:'#374151', bg:'rgba(55,65,81,0.07)', bd:'rgba(55,65,81,0.25)' };
    }
  }
  // 2. Festività nazionale marcata come chiusa
  const holiday = getHoliday(dateStr);
  if (holiday) {
    const festivitaConfig = config.festivitaConfig || {};
    // Default chiuso; se esplicitamente false = scuola aperta quella festività
    if (festivitaConfig[dateStr] !== false) {
      return { tipo:'festività', label: holiday.label, emoji: holiday.emoji, color:'#b91c1c', bg:'rgba(220,38,38,0.06)', bd:'rgba(220,38,38,0.22)' };
    }
  }
  return null;
};

// ── [FM-REMINDER-CHIUSURE] Reminder (push / WhatsApp) durante chiusure e festività ──────────
// Regole:
//  • festività nazionale segnata come CHIUSA in Impostazioni → Anno & Ricevute: nessun reminder, mai;
//  • chiusura personalizzata: i reminder sono BLOCCATI finché l'admin non decide (banner in Dashboard).
//    La decisione è salvata sulla chiusura stessa: c.reminder = { push:bool, whatsapp:bool, giorni:['YYYY-MM-DD',..] }
//    Un giorno della chiusura riceve i reminder di un canale solo se il canale è true E il giorno è in `giorni`.
// canale: 'push' | 'whatsapp'
const fmReminderCanaleBloccato = (dateStr, canale, config) => {
  if (!dateStr || !config) return false;
  const holiday = getHoliday(dateStr);
  if (holiday && (config.festivitaConfig || {})[dateStr] !== false) return true; // festività chiusa
  const chiusure = Array.isArray(config.giorniChiusi) ? config.giorniChiusi : [];
  let inChiusura = false;
  for (const c of chiusure) {
    if (!c || !c.da) continue;
    if (dateStr < c.da || dateStr > (c.a || c.da)) continue;
    inChiusura = true;
    const r = c.reminder;
    const consentito = !!(r && r[canale] === true && Array.isArray(r.giorni) && r.giorni.includes(dateStr));
    if (!consentito) return true; // non deciso, oppure non abilitato per questo canale/giorno
  }
  return false;
};

// Giorni (YYYY-MM-DD) di una chiusura personalizzata, max 120 per sicurezza
const fmGiorniChiusura = (c) => {
  if (!c || !c.da) return [];
  const fine = c.a && c.a >= c.da ? c.a : c.da;
  const out = [];
  let d = new Date(c.da + 'T00:00:00');
  while (out.length < 120) {
    const s = yyyymmdd(d);
    if (s > fine) break;
    out.push(s);
    d.setDate(d.getDate() + 1);
  }
  return out;
};

// Chiusure personalizzate non ancora finite per le quali l'admin NON ha ancora deciso sui reminder
const fmChiusureReminderDaDecidere = (config, oggiStr) => {
  const oggi = oggiStr || yyyymmdd(new Date());
  const chiusure = Array.isArray(config && config.giorniChiusi) ? config.giorniChiusi : [];
  const out = [];
  chiusure.forEach((c, idx) => {
    if (!c || !c.da) return;
    if ((c.a && c.a >= c.da ? c.a : c.da) < oggi) return; // già conclusa
    if (c.reminder && c.reminder.deciso === true) return;
    out.push({ idx, c });
  });
  return out;
};

// Elenco dei giorni bloccati per canale nei prossimi `giorniAvanti` giorni.
// Viene pubblicato su sito_config.reminderBloccati così le Edge Function (send-push,
// whatsapp-reminder) possono controllarlo senza replicare la logica delle festività.
const fmCalcolaReminderBloccati = (config, giorniAvanti) => {
  const n = giorniAvanti || 400;
  const res = { push: [], whatsapp: [] };
  const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - 1);
  for (let i = 0; i < n; i++) {
    const s = yyyymmdd(d);
    if (fmReminderCanaleBloccato(s, 'push', config)) res.push.push(s);
    if (fmReminderCanaleBloccato(s, 'whatsapp', config)) res.whatsapp.push(s);
    d.setDate(d.getDate() + 1);
  }
  return res;
};

// Pattern CSS per giorno chiuso (righe oblique)
const CHIUSO_PATTERN = 'repeating-linear-gradient(135deg,transparent,transparent 5px,rgba(0,0,0,0.04) 5px,rgba(0,0,0,0.04) 10px)';

const Badge = ({ label, color="gold", stato, variant }) => {
  const lbl = label || stato;
  const col = color !== "gold" ? color : variant ? variant :
    stato === "attivo"    ? "green" : stato === "inattivo"  ? "red" :
    stato === "sospeso"   ? "orange": stato === "invitato"  ? "blue" :
    stato === "pagato"    ? "green" : stato === "scaduto"   ? "red"  :
    stato === "attesa"    ? "orange": color;
  const map = {
    green:  {bg:C.greenBg,  c:C.green,  b:C.greenBorder},
    red:    {bg:C.redBg,    c:C.red,    b:C.redBorder},
    gold:   {bg:C.goldBg,   c:C.gold,   b:C.goldDim},
    orange: {bg:C.orangeBg, c:C.orange, b:C.orangeBorder},
    blue:   {bg:C.blueBg,   c:C.blue,   b:C.blueBorder},
    teal:   {bg:C.tealBg,   c:C.teal,   b:C.tealBorder},
    purple: {bg:C.purpleBg, c:C.purple, b:C.purpleBorder},
    gray:   {bg:C.surface,  c:C.textMuted, b:C.border},
  };
  const s = map[col] || map.gold;
  return (
    React.createElement('span', { style: {background:s.bg,color:s.c,border:`1px solid ${s.b}`,borderRadius:4,
      padding:"2px 8px",fontSize:11,fontWeight:500,letterSpacing:"0.04em",
      textTransform:"uppercase",whiteSpace:"nowrap",display:"inline-block"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 348}}
      , lbl
    )
  );
};

const Btn = ({ children, onClick, variant:_variantRaw, small:_smallRaw, danger:_dangerRaw, disabled:_disabledRaw, style:_extraStyleRaw }) => {
  const variant = _variantRaw||"primary"; const small=_smallRaw||false; const danger=_dangerRaw||false; const disabled=_disabledRaw||false; const extraStyle=_extraStyleRaw||{};
  const base = {display:"flex",alignItems:"center",gap:6,border:"none",borderRadius:0,
    cursor:disabled?"not-allowed":"pointer",fontFamily:"'Open Sans',sans-serif",fontWeight:600,
    transition:"all 0.15s",opacity:disabled?0.5:1,fontSize:small?12:13,
    padding:small?"6px 12px":"10px 18px"};
  const v = {
    primary:   {background:C.gold,color:"#ffffff"},
    secondary: {background:"transparent",color:C.textMuted,border:`1px solid ${C.border}`},
    ghost:     {background:"transparent",color:C.textMuted},
    danger:    {background:C.red,color:"#ffffff",border:`1px solid ${C.red}`},
  };
  return React.createElement('button', { onClick: disabled?undefined:onClick, style: {...base,...v[danger?"danger":variant],...extraStyle}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 368}}, children);
};

// [FM-GENERI] Generi suggeriti per i brani di repertorio (suggerimenti nel campo Genere + ordine nel filtro).
// Il campo resta a testo libero: si può scrivere anche un genere diverso.
const FM_GENERI_SUGGERITI = ['Classica','Pop','Jazz','Swing','Funk','Rock','Soul','R&B','Ballad','Dance','Elettronica','Natale','Popolare','Tradizionale','Appunti'];
const fmGeneriDatalist = () => React.createElement('datalist', { id: 'fm-generi-suggeriti' },
  FM_GENERI_SUGGERITI.map(g => React.createElement('option', { key: g, value: g })));
// Generi presenti nei brani, senza doppioni (maiuscole/minuscole ignorate): [{key, label, n}]
// Prima quelli suggeriti (nell'ordine sopra), poi gli altri in ordine alfabetico.
function fmGeneriInUso(brani) {
  const m = new Map();
  (brani || []).forEach(b => {
    const raw = ((b && b.genere) || '').trim(); if (!raw) return;
    const key = raw.toLowerCase();
    if (!m.has(key)) {
      const sug = FM_GENERI_SUGGERITI.find(g => g.toLowerCase() === key);
      m.set(key, { key, label: sug || (raw.charAt(0).toUpperCase() + raw.slice(1)), n: 0 });
    }
    m.get(key).n++;
  });
  const idx = k => FM_GENERI_SUGGERITI.findIndex(g => g.toLowerCase() === k);
  return [...m.values()].sort((a, b) => {
    const ia = idx(a.key), ib = idx(b.key);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1; if (ib >= 0) return 1;
    return a.label.localeCompare(b.label, 'it');
  });
}

const Input = ({ label, error, ...props }) => (
  React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 372}}
    , label && React.createElement('label', { style: {fontSize:12,color:C.textMuted,letterSpacing:"0.06em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 373}}, label)
    , React.createElement('input', { style: {background:C.surface,border:`1px solid ${error?C.red:C.border}`,borderRadius:0,
      color:C.text,fontSize:14,padding:"10px 14px",width:"100%",fontFamily:"'Open Sans',sans-serif"}, ...props, __self: this, __source: {fileName: _jsxFileName, lineNumber: 374}})
    , error && React.createElement('span', { style: {fontSize:11,color:C.red}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 376}}, error)
  )
);

const Sel = ({ label, options:_optionsRaw, error, value, onChange, ...props }) => {
  const options = _optionsRaw || [];
  return (
  React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 383}}
    , label && React.createElement('label', { style: {fontSize:12,color:C.textMuted,letterSpacing:"0.06em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 384}}, label)
    , React.createElement('select', { value: value, onChange: onChange,
      style: {background:C.surface,border:`1px solid ${error?C.red:C.border}`,borderRadius:0,
        color:C.text,fontSize:14,padding:"10px 14px",width:"100%",
        fontFamily:"'Open Sans',sans-serif",appearance:"none"}, ...props, __self: this, __source: {fileName: _jsxFileName, lineNumber: 385}}
      , React.createElement('option', { value: "", __self: this, __source: {fileName: _jsxFileName, lineNumber: 389}}, "— seleziona —"  )
      , options.map(o=>React.createElement('option', { key: o.value||o, value: o.value||o, __self: this, __source: {fileName: _jsxFileName, lineNumber: 390}}, o.label||o))
    )
    , error && React.createElement('span', { style: {fontSize:11,color:C.red}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 392}}, error)
  )
);
}

const Textarea = ({ label, ...props }) => (
  React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 398}}
    , label && React.createElement('label', { style: {fontSize:12,color:C.textMuted,letterSpacing:"0.06em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 399}}, label)
    , React.createElement('textarea', { rows: 3, style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:0,
      color:C.text,fontSize:14,padding:"10px 14px",width:"100%",
      fontFamily:"'Open Sans',sans-serif",resize:"vertical"}, ...props, __self: this, __source: {fileName: _jsxFileName, lineNumber: 400}})
  )
);

// ─── REFRESH BUTTON — usato negli header di tutte le viste ────────────────────
const RefreshBtn = function() {
  return React.createElement('button', {
    onClick: function(){ if(window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__(false); },
    title: "Aggiorna dati",
    style: {
      background:"none", border:"1px solid "+C.border, borderRadius:8,
      padding:"6px 8px", cursor:"pointer", display:"flex", alignItems:"center",
      color:C.textMuted, transition:"all .15s", flexShrink:0
    },
    onMouseEnter: function(e){ e.currentTarget.style.borderColor=C.gold; e.currentTarget.style.color=C.gold; },
    onMouseLeave: function(e){ e.currentTarget.style.borderColor=C.border; e.currentTarget.style.color=C.textMuted; }
  }, React.createElement(Ic, {n:"refresh", size:15, stroke:"currentColor"}));
};

// Pulsante richiesta permesso notifiche push (solo in PWA, solo se non ancora concesso)
// ── Salva la push subscription su Supabase ──────────────────────────────────
async function savePushSubscriptionToDB(subscription) {
  const sb = window.supabaseClient;
  if (!sb || !subscription) return;
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;

  // Recupera user_id e profilo corrente
  let userId = null, ruolo = 'admin', nome = '';
  try {
    const { data: { user } } = await sb.auth.getUser();
    if (user) {
      userId = user.id;
      const { data: profilo } = await sb.from('profili').select('ruolo, nome').eq('id', user.id).maybeSingle();
      if (profilo) { ruolo = profilo.ruolo || 'admin'; nome = profilo.nome || ''; }
    }
  } catch(e) {}

  try {
    await sb.from('push_subscriptions').upsert({
      user_id:  userId,
      endpoint: json.endpoint,
      p256dh:   json.keys.p256dh,
      auth:     json.keys.auth,
      ruolo,
      nome,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,endpoint' });
    console.log('[FM] Push subscription salvata su DB');
  } catch(e) {
    console.warn('[FM] Errore salvataggio push subscription:', e);
  }
}

// ── Sottoscrivi ai push (richiede permesso + salva su DB) ────────────────────
async function subscribeAndSavePush(vapidPublicKey) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    // Controlla se esiste già
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      // Crea nuova subscription
      const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }
    await savePushSubscriptionToDB(sub);
    return sub;
  } catch(e) {
    console.warn('[FM] Errore subscribe push:', e);
    return null;
  }
}

// Utility: converti VAPID public key da base64url a Uint8Array
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

// VAPID public key (deve corrispondere a quella in .env dell'Edge Function)
const VAPID_PUBLIC_KEY = 'BHTTzvpknRzvw9GeoWwbWn7izHORW3cDv1RiSaJSplmUBqd6J_4fdbmsjpqQVuQGReXOMlh-8rZk3SEF6ujifZ8';

const NotifPermBtn = function() {
  const [perm, setPerm] = React.useState(
    ('Notification' in window) ? Notification.permission : 'denied'
  );

  // Se il permesso è già granted ma non abbiamo ancora la subscription, salvala
  React.useEffect(() => {
    if (perm === 'granted' && IS_PWA) {
      subscribeAndSavePush(VAPID_PUBLIC_KEY);
    }
  }, [perm]);

  if (!IS_PWA || !('Notification' in window) || perm !== 'default') return null;

  return React.createElement('button', {
    onClick: async function() {
      const p = await Notification.requestPermission();
      setPerm(p);
      if (p === 'granted') {
        const sub = await subscribeAndSavePush(VAPID_PUBLIC_KEY);
        // Notifica di conferma
        navigator.serviceWorker.ready.then(function(reg) {
          reg.showNotification('✅ Notifiche attivate', {
            body: 'Riceverai un avviso prima di ogni lezione, anche con l\'app chiusa.',
            icon: '/icons/icon-192.png',
          });
        }).catch(function() {
          new Notification('✅ Notifiche attivate', {
            body: 'Riceverai un avviso prima di ogni lezione.',
          });
        });
      }
    },
    title: "Attiva notifiche push",
    style: {
      background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8,
      padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center',
      gap: 5, color: '#f97316', fontSize: 11, fontWeight: 600,
      fontFamily: "'Open Sans',sans-serif", flexShrink: 0,
    }
  },
    React.createElement(Ic, {n:'bell', size:13, stroke:'#f97316'}),
    ' Attiva notifiche'
  );
};


// ═══════════════════════════════════════════════════════════════════════════════
// GESTI PWA — "Indietro" (swipe / tasto di sistema) e "Trascina giù per aggiornare"
// ═══════════════════════════════════════════════════════════════════════════════
// FMBack: pila di azioni "indietro" collegata alla cronologia del browser.
//  • Ogni Modal aperto e ogni cambio di vista aggiunge una voce (history.pushState).
//    Vale ovunque: PWA, browser mobile e browser desktop (tasti Indietro/Avanti, tasti
//    laterali del mouse, swipe del trackpad). Le voci di vista contengono il nome
//    della vista, così funziona anche "Avanti".
//    Debug: localStorage.fm_debug_back='1' → log in console; FMBack.stato() → situazione.
//  • Il gesto/tasto indietro di Android (e il pulsante indietro del browser) genera
//    un 'popstate': chiudiamo l'ultima voce aperta invece di uscire dall'app.
//  • Se una finestra viene chiusa dall'interfaccia (X, Annulla, Salva), la sua voce
//    viene tolta con un history.back() "silenzioso" per non lasciare voci vuote.
//  • Su iPhone (PWA installata) il gesto di sistema non esiste: lo ricreiamo con lo
//    swipe dal bordo sinistro, che chiama semplicemente history.back().
window.FMBack = window.FMBack || (function () {
  let seq = 0;
  let curDepth = 0;        // profondità della voce di cronologia corrente
  let ignore = 0;          // popstate da ignorare (history.back() fatti da noi)
  let inAttesa = [];       // push richiesti mentre un nostro back è in corso
  let timerAttesa = null;
  const stack = [];        // finestre aperte: {id, depth, fn, vivo}
  const api = { onVista: null };

  const DEBUG = () => { try { return localStorage.getItem('fm_debug_back') === '1'; } catch (e) { return false; } };
  const dbg = (...a) => { if (DEBUG()) console.log('[FMBack]', ...a); };

  // [FM-SWIPE-ANDROID] Chrome/Edge (Android compreso) SALTANO con il gesto/tasto indietro
  // le voci di cronologia aggiunte SENZA un'interazione dell'utente avvenuta DOPO la voce
  // precedente ("history manipulation intervention"). Prima controllavamo
  // navigator.userActivation.isActive, che resta vero per ~5 secondi: se lo stesso tocco
  // apriva due voci (es. cambio vista + finestra, notifica → vista + dettaglio) la seconda
  // veniva marcata "da saltare" da Chrome → lo swipe indietro saltava due livelli o
  // chiudeva l'app (comportamento "a volte funziona, a volte no", tipico di Android 14-16).
  // Ora replichiamo la regola di Chrome: UNA voce per ogni interazione reale dell'utente.
  // Gli eventi sono quelli che per Chrome attivano la pagina (touchend / pointerup non-mouse,
  // mousedown, keydown non-Esc), ascoltati in fase di cattura prima di qualsiasi onClick.
  let attivazioneFresca = false;
  const _segnaAttivazione = (e) => {
    if (e.type === 'keydown' && (e.key === 'Escape' || e.key === 'Esc')) return;
    if (e.type === 'pointerup' && e.pointerType === 'mouse') return;
    attivazioneFresca = true;
  };
  ['touchend', 'pointerup', 'mousedown', 'keydown'].forEach(ev =>
    window.addEventListener(ev, _segnaAttivazione, { capture: true, passive: true }));
  const haAttivazione = () => attivazioneFresca;

  try {
    const st = history.state;
    if (!st || typeof st.fmDepth !== 'number') history.replaceState(Object.assign({}, st || {}, { fmDepth: 0 }), '');
    else curDepth = st.fmDepth;
  } catch (e) {}

  function _svuotaAttesa() {
    clearTimeout(timerAttesa); timerAttesa = null;
    const q = inAttesa; inAttesa = [];
    q.forEach(f => f());
  }
  function _pushState(extra) {
    attivazioneFresca = false;          // l'interazione è "spesa" da questa voce
    curDepth = curDepth + 1;
    try { history.pushState(Object.assign({}, history.state || {}, extra || {}, { fmDepth: curDepth }), ''); } catch (e) {}
    return curDepth;
  }
  function _pushFinestra(voce) {
    voce.depth = _pushState();
    stack.push(voce);
    dbg('+ finestra', voce.id, 'depth', voce.depth);
  }
  // Finestra aperta (Modal, overlay): aggiunge una voce; il gesto indietro la chiude
  function push(fn) {
    const voce = { id: ++seq, depth: 0, fn, vivo: true };
    if (!haAttivazione()) {
      // Nessuna interazione nuova (es. finestra aperta dallo stesso tocco che ha cambiato vista):
      // una voce nuova sarebbe saltata da Chrome. La finestra si aggancia alla voce corrente,
      // così il gesto indietro la chiude comunque (insieme a quella voce) invece di uscire dall'app.
      voce.depth = curDepth; voce.condivisa = true; stack.push(voce);
      dbg('finestra senza interazione nuova → agganciata alla voce', curDepth);
      return voce;
    }
    if (ignore > 0) inAttesa.push(() => { if (voce.vivo) _pushFinestra(voce); });
    else _pushFinestra(voce);
    return voce;
  }
  // Cambio di vista fatto dall'utente: nuova voce con il nome della vista (serve anche per "avanti")
  function pushVista(vista) {
    if (!haAttivazione()) { annota({ fmView: vista }); return; }
    const fai = () => { _pushState({ fmView: vista }); dbg('+ vista', vista, 'depth', curDepth); };
    if (ignore > 0) inAttesa.push(fai); else fai();
  }
  // Aggiorna i dati della voce corrente senza crearne una nuova
  function annota(extra) {
    try { history.replaceState(Object.assign({}, history.state || {}, extra, { fmDepth: curDepth }), ''); } catch (e) {}
  }
  // Chiusura dall'interfaccia (X, Annulla, Salva): toglie la voce senza eseguirla
  function remove(voce) {
    if (!voce || !voce.vivo) return;
    voce.vivo = false;
    const i = stack.indexOf(voce);
    if (i < 0) return;                 // mai entrata in cronologia o già tolta
    stack.splice(i, 1);
    if (voce.condivisa) { dbg('- finestra agganciata (UI)', voce.id); return; } // la voce di cronologia non è sua
    // Altre finestre agganciate alla stessa voce ancora aperte: la voce passa a loro
    const erede = stack.find(v => v.vivo && v.condivisa && v.depth === voce.depth);
    if (erede) { erede.condivisa = false; dbg('- finestra (UI)', voce.id, '→ voce passata a', erede.id); return; }
    if (voce.depth === curDepth) {     // era in cima: la togliamo anche dalla cronologia
      ignore++;
      dbg('- finestra (UI)', voce.id, '→ back silenzioso');
      try { history.back(); } catch (e) { ignore--; }
      clearTimeout(timerAttesa);
      timerAttesa = setTimeout(() => { ignore = 0; _svuotaAttesa(); }, 600); // rete di sicurezza
    }
  }
  window.addEventListener('popstate', function (e) {
    const st = e.state || {};
    const target = typeof st.fmDepth === 'number' ? st.fmDepth : 0;
    curDepth = target;
    attivazioneFresca = false;         // anche per Chrome la navigazione "consuma" l'interazione
    if (ignore > 0) { ignore--; if (ignore === 0) _svuotaAttesa(); return; }
    dbg('popstate → depth', target, 'vista', st.fmView);
    // 1) Indietro: chiude (dall'alto) le finestre più profonde della posizione raggiunta
    while (stack.length && stack[stack.length - 1].depth > target) {
      const voce = stack.pop();
      voce.vivo = false;
      try { voce.fn(); } catch (err) { console.warn('[FM] back handler:', err); }
      // Finestra rimasta aperta (es. conferma "modifiche non salvate" annullata): ridiamo la voce
      setTimeout(() => { if (voce._montato && !voce._richiusa) { voce.vivo = true; _pushFinestra(voce); } }, 350);
    }
    // 2) Indietro/Avanti tra le viste: la voce raggiunta dice quale vista mostrare
    if (st.fmView && typeof api.onVista === 'function') api.onVista(st.fmView);
  });
  api.push = push;
  api.pushVista = pushVista;
  api.annota = annota;
  api.remove = remove;
  api.depth = () => curDepth;
  api.aperte = () => stack.length;
  api.stato = () => ({ depth: curDepth, finestre: stack.map(v => v.id + '@' + v.depth), history: history.state, ignore });
  return api;
})();

// ═════════════════════════════════════════════════════════════════
// fmApriStampa — anteprima di stampa che non "intrappola" l'utente
// ═════════════════════════════════════════════════════════════════
// Nella PWA installata (e sui dispositivi touch) window.open apre una finestra senza
// alcun modo di tornare all'app. Qui il documento viene invece mostrato in un overlay
// a tutto schermo DENTRO l'app, con barra "‹ Indietro" / "Stampa", registrato in FMBack:
// lo swipe dal bordo sinistro (iPhone), il gesto/tasto indietro (Android) e il tasto
// Esc lo chiudono. Su desktop resta la classica finestra separata.
//   fmApriStampa(html, { titolo, autoPrint=true, features })
window.fmApriStampa = function (html, opts) {
  opts = opts || {};
  const autoPrint = opts.autoPrint !== false;
  const isPwa = window.__IS_PWA__ || window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true || sessionStorage.getItem('fm_pwa') === '1';
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (!isPwa && !touch) {
    const w = window.open('', '_blank', opts.features || 'width=900,height=700');
    if (w) {
      w.document.write(html); w.document.close();
      if (autoPrint) setTimeout(() => { try { w.print(); } catch (e) {} }, 500);
      return;
    }
    // popup bloccato → ripiega sull'overlay interno
  }
  const vecchio = document.getElementById('fm-stampa'); if (vecchio && vecchio._chiudi) vecchio._chiudi(true);
  const col = (k, d) => { try { return (C && C[k]) || d; } catch (e) { return d; } };
  const ov = document.createElement('div');
  ov.id = 'fm-stampa';
  ov.style.cssText = 'position:fixed;inset:0;z-index:9700;background:#fff;display:flex;flex-direction:column;'
    + 'padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);';
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;'
    + 'border-bottom:1px solid ' + col('border', '#e5e7eb') + ';background:' + col('surface', '#fff') + ';flex-shrink:0;';
  const btnSt = 'display:flex;align-items:center;gap:6px;padding:9px 16px;border-radius:9px;font-size:14px;font-weight:600;'
    + "cursor:pointer;font-family:'Open Sans',sans-serif;";
  const indietro = document.createElement('button');
  indietro.type = 'button';
  indietro.textContent = '‹ Indietro';
  indietro.style.cssText = btnSt + 'border:1px solid ' + col('border', '#d0d9eb') + ';background:none;color:' + col('text', '#1a1a2e') + ';';
  const titolo = document.createElement('div');
  titolo.textContent = opts.titolo || 'Anteprima di stampa';
  titolo.style.cssText = 'flex:1;min-width:0;text-align:center;font-size:13px;color:' + col('textMuted', '#6b7280')
    + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
  const stampa = document.createElement('button');
  stampa.type = 'button';
  stampa.textContent = '🖨\uFE0F Stampa';
  stampa.style.cssText = btnSt + 'border:none;background:' + col('gold', '#1a4fa0') + ';color:#fff;';
  bar.appendChild(indietro); bar.appendChild(titolo); bar.appendChild(stampa);
  const box = document.createElement('div');
  box.style.cssText = 'flex:1;position:relative;overflow:auto;-webkit-overflow-scrolling:touch;';
  const frame = document.createElement('iframe');
  frame.title = opts.titolo || 'Anteprima di stampa';
  frame.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#fff;';
  // Striscia sul bordo sinistro: i tocchi dentro l'iframe non arrivano al documento
  // dell'app, quindi lo swipe "indietro" deve partire da qui.
  const bordo = document.createElement('div');
  bordo.style.cssText = 'position:absolute;left:0;top:0;bottom:0;width:24px;z-index:2;';
  box.appendChild(frame); box.appendChild(bordo);
  ov.appendChild(bar); ov.appendChild(box);

  let voce = null, chiuso = false;
  const onKey = (e) => { if (e.key === 'Escape') chiudi(true); };
  function chiudi(daUI) {
    if (chiuso) return;
    chiuso = true;
    document.removeEventListener('keydown', onKey);
    ov.remove();
    if (daUI && voce && window.FMBack) window.FMBack.remove(voce);  // toglie la voce di cronologia
  }
  ov._chiudi = chiudi;
  const stampaOra = () => {
    try { frame.contentWindow.focus(); frame.contentWindow.print(); }
    catch (e) { console.warn('[FM] stampa:', e); }
  };
  indietro.onclick = () => chiudi(true);
  stampa.onclick = stampaOra;
  document.addEventListener('keydown', onKey);
  let primoLoad = true;
  frame.onload = () => { if (primoLoad && autoPrint) { primoLoad = false; setTimeout(stampaOra, 400); } };
  document.body.appendChild(ov);
  frame.srcdoc = html;
  if (window.FMBack) voce = window.FMBack.push(() => chiudi(false));  // swipe / tasto indietro
};

// fmFinestraStampa — sostituto "drop-in" di window.open('','_blank') per le stampe:
// restituisce un oggetto con document.write/close; alla close() il documento viene
// mostrato con fmApriStampa (overlay interno con Indietro/swipe nella PWA, finestra
// separata su desktop). Le pagine che si stampano da sole (script window.print) restano
// invariate: per questo autoPrint è false di default.
window.fmFinestraStampa = function (opts) {
  opts = Object.assign({ autoPrint: false }, opts || {});
  let buf = '', aperta = false;
  const doc = {
    open() { buf = ''; },
    write(...h) { buf += h.join(''); },
    writeln(...h) { buf += h.join('') + '\n'; },
    close() { if (aperta) return; aperta = true; window.fmApriStampa(buf, opts); },
  };
  return { document: doc, focus() {}, print() {}, close() {} };
};

// ═══════════════════════════════════════════════════════════════════════════════
// FMRoute — indirizzi (link) delle schede e apertura in nuova finestra
// ═══════════════════════════════════════════════════════════════════════════════
// Formato hash: #/<vista>[/<sotto-scheda>][?qa=<azione rapida>]
//   es. #/contabilita/quote   #/allievi/4043   #/calendario?qa=showCalendario
//  • L'URL segue la scheda aperta (senza creare voci di cronologia: quelle restano a FMBack).
//  • All'avvio l'App legge l'hash e apre direttamente quella scheda (così una nuova
//    finestra/scheda del browser parte dal punto in cui si è cliccato).
//  • fmLink(onClick, rotta): props per un pulsante di navigazione — clic normale invariato,
//    clic con la rotellina (o Ctrl/⌘+clic) apre la stessa scheda in una nuova finestra.
window.FMRoute = window.FMRoute || (function () {
  const api = {};
  api.parse = function (hash) {
    const h = String(hash || '');
    if (!/^#\//.test(h)) return null;                  // es. token di invito Supabase: non è una rotta
    const [path, query] = h.slice(2).split('?');
    const parti = path.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (!parti[0]) return null;
    let qa = null;
    if (query) { try { qa = new URLSearchParams(query).get('qa'); } catch (e) {} }
    return { view: parti[0], sub: parti[1] || null, qa: qa || null };
  };
  api.build = function (r) {
    if (!r || !r.view) return '';
    let h = '#/' + encodeURIComponent(r.view);
    if (r.sub != null && r.sub !== '') h += '/' + encodeURIComponent(String(r.sub));
    if (r.qa) h += '?qa=' + encodeURIComponent(r.qa);
    return h;
  };
  api.url = function (r) { return location.pathname + location.search + api.build(r); };
  // Rotta di avvio: letta una volta sola; ogni vista "consuma" la propria sotto-scheda
  api.iniziale = api.parse(location.hash);
  const consumati = {};
  api.prendi = function (view) {
    const r = api.iniziale;
    if (!r || r.view !== view || consumati[view]) return null;
    consumati[view] = true;
    return r.sub;
  };
  api.corrente = function () { return api.parse(location.hash) || {}; };
  // Aggiorna l'URL (rinviato di un tick: così avviene DOPO l'eventuale nuova voce di
  // cronologia creata da FMBack.pushVista nello stesso ciclo di render)
  function _scrivi(r) {
    const nuovo = api.url(r);
    if (location.pathname + location.search + location.hash === nuovo) return;
    try { history.replaceState(history.state, '', nuovo); } catch (e) {}
  }
  // Cambio di vista: se l'URL è già su questa vista, conserva la sotto-scheda
  api.setVista = function (view) {
    setTimeout(function () {
      const c = api.corrente();
      _scrivi(c.view === view ? { view: view, sub: c.sub } : { view: view });
    }, 0);
  };
  // Cambio di sotto-scheda dentro una vista
  api.setSub = function (view, sub) { setTimeout(function () { _scrivi({ view: view, sub: sub }); }, 0); };
  api.apriNuova = function (r) {
    const w = window.open(api.url(r), '_blank');
    if (w) { try { w.opener = null; } catch (e) {} }
  };
  return api;
})();

// Props per un elemento di navigazione: clic normale → onClick; rotellina o Ctrl/⌘+clic →
// stessa scheda in una nuova finestra. Uso: React.createElement('button', {...fmLink(()=>setView('x'), {view:'x'}), style})
function fmLink(onClick, rotta) {
  return {
    onClick: function (e) {
      if (e && (e.ctrlKey || e.metaKey) && rotta && !IS_PWA_FMR()) { e.preventDefault(); e.stopPropagation(); window.FMRoute.apriNuova(rotta); return; }
      if (onClick) onClick(e);
    },
    onAuxClick: function (e) {
      if (!e || e.button !== 1 || !rotta) return;
      e.preventDefault(); e.stopPropagation();
      window.FMRoute.apriNuova(rotta);
    },
    // evita lo scorrimento automatico del browser alla pressione della rotellina
    onMouseDown: function (e) { if (e && e.button === 1 && rotta) e.preventDefault(); },
  };
}
// Nella PWA installata (finestra standalone) Ctrl+clic non ha senso: resta il clic normale
function IS_PWA_FMR() {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch (e) { return false; }
}

// Hook: collega un componente "finestra" al gesto indietro.
// onClose viene chiamato quando l'utente fa indietro; alla chiusura normale la voce si toglie da sola.
function useFMBackClose(onClose, attivo) {
  const ref = React.useRef(onClose);
  ref.current = onClose;
  const on = attivo === undefined ? true : !!attivo;
  React.useEffect(() => {
    if (!on || !window.FMBack || typeof ref.current !== 'function') return;
    const voce = window.FMBack.push(() => { if (ref.current) ref.current(); });
    voce._montato = true;
    return () => { voce._montato = false; voce._richiusa = true; window.FMBack.remove(voce); };
  }, [on]);
}

// ── [FM-SWIPE-CALENDARIO] Swipe orizzontale su un elemento (destra/sinistra) ──────
// useFMSwipeOrizzontale(ref, onSwipe, attivo): onSwipe(+1) con swipe verso SINISTRA
// (avanti), onSwipe(-1) con swipe verso DESTRA (indietro).
//  • non parte dai 30px laterali dello schermo (riservati al gesto indietro di Android/iOS);
//  • ignora campi di testo, gesti in prevalenza verticali (scroll) e gesti lenti;
//  • se il dito è su un contenitore che può ancora scorrere in orizzontale, scorre quello;
//  • non agisce con una finestra aperta sopra;
//  • listener passivi: lo scroll normale non viene mai bloccato.
function useFMSwipeOrizzontale(ref, onSwipe, attivo) {
  const cbRef = React.useRef(onSwipe);
  cbRef.current = onSwipe;
  const on = attivo === undefined ? true : !!attivo;
  React.useEffect(() => {
    const el = ref && ref.current;
    if (!on || !el || !('ontouchstart' in window)) return;
    const BORDO = 30, MIN_DX = 60, MAX_MS = 800;
    let g = null;
    const scrollerOrizzontale = (n) => {
      for (; n && n !== el.parentElement; n = n.parentElement) {
        if (n.scrollWidth > n.clientWidth + 2) {
          const ox = getComputedStyle(n).overflowX;
          if (ox === 'auto' || ox === 'scroll') return n;
        }
      }
      return null;
    };
    const start = (e) => {
      g = null;
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      if (t.clientX < BORDO || t.clientX > window.innerWidth - BORDO) return;
      const tg = e.target;
      if (tg && tg.closest && tg.closest('input,textarea,select,[contenteditable="true"]')) return;
      if (window.FMBack && window.FMBack.aperte && window.FMBack.aperte() > 0) return;
      g = { x0: t.clientX, y0: t.clientY, t0: Date.now(), sc: scrollerOrizzontale(tg) };
    };
    const move = (e) => {
      if (!g) return;
      const t = e.touches[0];
      const dx = t.clientX - g.x0, dy = t.clientY - g.y0;
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) g = null;   // è uno scroll verticale
    };
    const end = (e) => {
      if (!g) return;
      const t = e.changedTouches && e.changedTouches[0];
      const st = g; g = null;
      if (!t) return;
      const dx = t.clientX - st.x0, dy = t.clientY - st.y0;
      if (Date.now() - st.t0 > MAX_MS || Math.abs(dx) < MIN_DX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (st.sc) {
        const maxL = st.sc.scrollWidth - st.sc.clientWidth;
        if (dx < 0 && st.sc.scrollLeft < maxL - 1) return;   // il contenuto può ancora scorrere a destra
        if (dx > 0 && st.sc.scrollLeft > 1) return;          // ... o a sinistra
      }
      const dir = dx < 0 ? 1 : -1;
      try { cbRef.current && cbRef.current(dir); } catch (err) { console.warn('[FM] swipe:', err); }
      if (el.animate) try {
        el.animate([{ transform: `translateX(${dir > 0 ? 28 : -28}px)`, opacity: 0.35 }, { transform: 'none', opacity: 1 }],
          { duration: 200, easing: 'ease-out' });
      } catch (err) {}
    };
    const cancel = () => { g = null; };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: true });
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', cancel);
    };
  }, [on, ref, ref && ref.current]);   // riaggancia se l'elemento viene ri-montato
}

// ── Gesti touch: solo nella PWA installata ───────────────────────────────────
(function installaGestiPWA() {
  const isPwa = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
    || sessionStorage.getItem('fm_pwa') === '1';
  if (!isPwa || !('ontouchstart' in window)) return;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const col = (k, d) => { try { return (C && C[k]) || d; } catch (e) { return d; } };
  const freccia = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
  const giro = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>';
  if (!document.getElementById('fm-gesti-css')) {
    const st = document.createElement('style'); st.id = 'fm-gesti-css';
    st.textContent = '@keyframes fmGiro{to{transform:rotate(360deg)}}'
      + '.main-scroll{overscroll-behavior-y:contain}'
      + '.fm-gesto{position:fixed;z-index:190;width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;pointer-events:none;box-shadow:0 2px 10px rgba(0,0,0,.25);opacity:0}';
    document.head.appendChild(st);
  }
  const creaBolla = (html) => {
    const d = document.createElement('div'); d.className = 'fm-gesto'; d.innerHTML = html;
    d.style.background = col('surface', '#fff'); d.style.color = col('textMuted', '#6b7280');
    d.style.border = '1px solid ' + col('border', '#d0d9eb');
    document.body.appendChild(d); return d;
  };
  // C'è una finestra/overlay a tutto schermo sopra la vista? (in quel caso niente "aggiorna")
  const overlayAperto = () => Array.from(document.querySelectorAll('body *')).some(el => {
    if (el.classList && el.classList.contains('fm-gesto')) return false;
    const s = el.style; if (!s || s.position !== 'fixed') return false;
    const z = parseInt(s.zIndex || '0', 10); if (z < 150) return false;
    const r = el.getBoundingClientRect(); return r.width > innerWidth * 0.8 && r.height > innerHeight * 0.6;
  });
  // Un contenitore scrollabile tra il dito e .main-scroll non è in cima?
  const scrollatoSopra = (el, fine) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n.scrollTop > 0) return true;
      if (n === fine) break;
    }
    return false;
  };

  // ── 1) Trascina giù per aggiornare ─────────────────────────────────────────
  const SOGLIA_PTR = 70, MAX_PTR = 110;
  let ptr = null, bollaPtr = null, aggiornando = false;
  document.addEventListener('touchstart', function (e) {
    if (aggiornando || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (isIOS && t.clientX < 24) return;                  // riservato allo swipe indietro
    const main = e.target.closest && e.target.closest('.main-scroll');
    if (!main || main.scrollTop > 0 || scrollatoSopra(e.target, main) || overlayAperto()) return;
    ptr = { y0: t.clientY, x0: t.clientX, pull: 0, attivo: false };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!ptr) return;
    const t = e.touches[0], dy = t.clientY - ptr.y0, dx = t.clientX - ptr.x0;
    if (!ptr.attivo) {
      if (dy < 0 || Math.abs(dx) > Math.abs(dy)) { ptr = null; return; } // scroll normale o gesto laterale
      if (dy < 10) return;
      ptr.attivo = true;
      bollaPtr = bollaPtr || creaBolla(giro);
    }
    e.preventDefault();                                   // niente "rimbalzo" iOS mentre tiriamo
    ptr.pull = Math.min((dy - 10) * 0.5, MAX_PTR);
    const p = Math.min(ptr.pull / SOGLIA_PTR, 1);
    bollaPtr.style.transition = 'none';
    bollaPtr.style.left = 'calc(50% - 20px)';
    bollaPtr.style.top = 'calc(env(safe-area-inset-top, 0px) - 44px)';
    bollaPtr.style.opacity = String(p);
    bollaPtr.style.transform = `translateY(${ptr.pull + 8}px) rotate(${p * 270}deg)`;
    bollaPtr.style.color = p >= 1 ? col('gold', '#1a4fa0') : col('textMuted', '#6b7280');
  }, { passive: false });
  const fineTrascina = async function () {
    if (!ptr) return;
    const pronto = ptr.attivo && ptr.pull >= SOGLIA_PTR;
    ptr = null;
    if (!bollaPtr) return;
    const b = bollaPtr;
    b.style.transition = 'transform .2s ease, opacity .2s ease';
    if (!pronto || typeof window.__FM_FORCE_REFRESH__ !== 'function') {
      b.style.transform = 'translateY(0) rotate(0deg)'; b.style.opacity = '0'; return;
    }
    aggiornando = true;
    b.style.transform = `translateY(${SOGLIA_PTR * 0.8}px)`; b.style.opacity = '1';
    const icona = b.firstChild; if (icona) icona.style.animation = 'fmGiro .8s linear infinite';
    if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
    try { await window.__FM_FORCE_REFRESH__(false); } catch (e) { console.warn('[FM] aggiorna:', e); }
    if (icona) icona.style.animation = '';
    b.style.transform = 'translateY(0)'; b.style.opacity = '0';
    aggiornando = false;
  };
  document.addEventListener('touchend', fineTrascina, { passive: true });
  document.addEventListener('touchcancel', fineTrascina, { passive: true });

  // ── 2) Swipe dal bordo sinistro per tornare indietro (solo iPhone/iPad) ─────
  // Su Android il gesto indietro è già di sistema e arriva come 'popstate' a FMBack.
  if (!isIOS) return;
  const SOGLIA_BACK = 80;
  let sw = null, bollaBack = null;
  document.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX > 24) return;
    sw = { x0: t.clientX, y0: t.clientY, dx: 0, attivo: false };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!sw) return;
    const t = e.touches[0], dx = t.clientX - sw.x0, dy = t.clientY - sw.y0;
    if (!sw.attivo) {
      if (dx < 0 || Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
      if (dx < 12) return;
      sw.attivo = true;
      bollaBack = bollaBack || creaBolla(freccia);
    }
    e.preventDefault();
    sw.dx = dx;
    const possibile = window.FMBack && window.FMBack.depth() > 0;
    const p = Math.min(dx / SOGLIA_BACK, 1);
    bollaBack.style.transition = 'none';
    bollaBack.style.left = '-44px';
    bollaBack.style.top = (t.clientY - 20) + 'px';
    bollaBack.style.opacity = String(possibile ? p : p * 0.35);
    bollaBack.style.transform = `translateX(${Math.min(dx * 0.6, 70)}px)`;
    bollaBack.style.color = (possibile && p >= 1) ? col('gold', '#1a4fa0') : col('textMuted', '#6b7280');
  }, { passive: false });
  const fineSwipe = function () {
    if (!sw) return;
    const ok = sw.attivo && sw.dx >= SOGLIA_BACK && window.FMBack && window.FMBack.depth() > 0;
    sw = null;
    if (bollaBack) {
      bollaBack.style.transition = 'transform .2s ease, opacity .2s ease';
      bollaBack.style.transform = 'translateX(0)'; bollaBack.style.opacity = '0';
    }
    if (ok) { if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {} history.back(); }
  };
  document.addEventListener('touchend', fineSwipe, { passive: true });
  document.addEventListener('touchcancel', fineSwipe, { passive: true });
})();

const Modal = ({ title, onClose, children, footer, wide=false }) => {
  useFMBackClose(onClose); // gesto/tasto indietro chiude la finestra
  // [FM-MODAL-DRAG-CLOSE-FIX] Chiusura cliccando sullo sfondo SOLO se il mouse è stato premuto E rilasciato
  // sullo sfondo. Prima bastava il "click" sull'overlay: se si premeva il mouse dentro un campo (scrivendo o
  // selezionando testo) e lo si rilasciava fuori dal pannello, il browser generava il click sull'overlay
  // (antenato comune) e la finestra si chiudeva perdendo quanto scritto.
  const _panelRef = React.useRef(null);
  const _downInPanel = React.useRef(false);
  // Detect mobile/PWA — full-screen layout; desktop — centered overlay
  const isMob = typeof useIsMobile === 'function' ? useIsMobile() : false;
  const isPwa = typeof window !== 'undefined' &&
    (window.__IS_PWA__ || window.matchMedia('(display-mode: standalone)').matches);
  const fullScreen = isMob || isPwa;

  if (fullScreen) {
    // ── MOBILE / PWA — full-screen come le schede native ────────────────────
    return React.createElement('div', { style: {
        position:"fixed", inset:0, zIndex:200,
        display:"flex", flexDirection:"column",
        background:C.surface, animation:"fadeIn 0.2s ease"
      }, __self: this, __source: {fileName: _jsxFileName, lineNumber: 407}}

      /* Header con safe-area per notch/Dynamic Island */
      , React.createElement('div', { style: {
          paddingTop:"env(safe-area-inset-top, 0px)",
          background:C.surface, borderBottom:`1px solid ${C.border}`, flexShrink:0
        }, __self: this, __source: {fileName: _jsxFileName, lineNumber: 409}}
        , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 20px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 421}}
          , React.createElement('h2', { style: {fontFamily:"'Oswald',sans-serif",fontSize:18,fontWeight:600,margin:0,letterSpacing:"0.05em",textTransform:"uppercase",color:C.gold}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 423}}, title)
          , React.createElement('button', { onClick: onClose, style: {background:"none",border:"none",cursor:"pointer",color:C.textMuted,display:"flex",padding:4,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 424}}
            , React.createElement(Ic, { n:"x", size:22, stroke:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 426}})
          )
        )
      )
      /* Contenuto scrollabile */
      , React.createElement('div', { style: {flex:1,overflow:"auto",WebkitOverflowScrolling:"touch",width:"100%",boxSizing:"border-box"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 430}}, children)
      /* Footer sopra la bottom nav */
      , footer && React.createElement('div', { style: {flexShrink:0,borderTop:`1px solid ${C.border}`,background:C.surface,paddingBottom:"calc(env(safe-area-inset-bottom, 0px) + 60px)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 433}}, footer)
    );
  }

  // ── DESKTOP — centered overlay classico ─────────────────────────────────
  return React.createElement('div', { className: "modal-resp-outer", style: {
      position:"fixed",inset:0,zIndex:200,
      display:"flex",alignItems:"center",justifyContent:"center",padding:"20px"
    }, onMouseDown: e => { _downInPanel.current = !!(_panelRef.current && _panelRef.current.contains(e.target)); },
    onClick: e => {
      const iniziatoNelPannello = _downInPanel.current;
      _downInPanel.current = false;
      if (iniziatoNelPannello) return; // trascinamento partito dal pannello e finito fuori: NON chiudere
      if (_panelRef.current && _panelRef.current.contains(e.target)) return;
      if (onClose) onClose();
    }, __self: this, __source: {fileName: _jsxFileName, lineNumber: 407}}
    /* Backdrop */
    , React.createElement('div', { style: {position:"absolute",inset:0,background:"rgba(0,0,0,0.75)",backdropFilter:"blur(4px)",animation:"overlayIn 0.2s ease"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 409}})
    /* Pannello centrale */
    , React.createElement('div', { ref: _panelRef, onClick: e=>e.stopPropagation(), className:"modal-resp"+(wide?" modal-wide":""),
        style: {
          position:"relative",background:C.surface,border:`1px solid ${C.border}`,
          borderRadius:16,width:"100%",maxWidth:wide?900:520,
          maxHeight:"90vh",overflow:"hidden",
          display:"flex",flexDirection:"column",animation:"fadeUp 0.22s ease",
          boxSizing:"border-box"
        }, __self: this, __source: {fileName: _jsxFileName, lineNumber: 411}}
      /* Header */
      , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"16px 22px",borderBottom:`1px solid ${C.border}`,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 421}}
        , React.createElement('h2', { style: {fontFamily:"'Oswald',sans-serif",fontSize:18,fontWeight:600,margin:0,letterSpacing:"0.05em",textTransform:"uppercase",color:C.gold}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 423}}, title)
        , React.createElement('button', { onClick: onClose, style: {background:"none",border:"none",cursor:"pointer",color:C.textMuted,display:"flex",padding:4,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 424}}
          , React.createElement(Ic, { n:"x", size:18, stroke:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 426}})
        )
      )
      /* Contenuto scrollabile */
      , React.createElement('div', { style: {overflow:"auto",flex:1,WebkitOverflowScrolling:"touch"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 430}}, children)
      /* Footer */
      , footer && React.createElement('div', { style: {flexShrink:0,borderTop:`1px solid ${C.border}`,background:C.surface}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 433}}, footer)
    )
  );
};

const Toggle = ({ value, checked, onChange, label }) => (
  React.createElement('div', { style: {display:"flex",alignItems:"center",gap:10,cursor:"pointer"},
    onClick: ()=>onChange(!(checked!==undefined?checked:!!value)), __self: this, __source: {fileName: _jsxFileName, lineNumber: 444}}
    , React.createElement('div', { style: {width:38,height:21,borderRadius:11,
      background:(checked!==undefined?checked:!!value)?C.gold:C.border,
      position:"relative",transition:"background 0.2s",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 446}}
      , React.createElement('div', { style: {width:15,height:15,borderRadius:"50%",background:C.bg,
        boxShadow:"0 1px 3px rgba(0,0,0,0.4)",position:"absolute",top:3,
        left:(checked!==undefined?checked:!!value)?20:3,transition:"left 0.2s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 449}})
    )
    , label&&React.createElement('span', { style: {fontSize:13,color:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 453}}, label)
  )
);

const Avatar = ({ initials:ini, hex=C.gold, size=36 }) => (
  React.createElement('div', { style: {width:size,height:size,borderRadius:"50%",background:`${hex}20`,
    border:`1.5px solid ${hex}40`,display:"flex",alignItems:"center",justifyContent:"center",
    fontSize:size*0.35,fontWeight:700,color:hex,flexShrink:0,letterSpacing:"0.02em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 458}}
    , ini
  )
);

const Field = ({ label, value, onChange, type="text", placeholder, error, disabled, hint, children }) => (
  React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 466}}
    , React.createElement('label', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 467}}, label)
    , children ? children : React.createElement('input', {
        type: type, value: value!==undefined&&value!==null?value:'', onChange: onChange,
        placeholder: placeholder, disabled: disabled,
        style: {background:disabled?C.surface2:C.bg,border:`1px solid ${error?C.red:C.border}`,borderRadius:8,
          color:disabled?C.textDim:C.text,fontSize:13,padding:"9px 13px",width:"100%",boxSizing:"border-box",
          fontFamily:"'Open Sans',sans-serif",cursor:disabled?"not-allowed":"text",outline:"none"}
      })
    , hint&&React.createElement('span', { style: {fontSize:11,color:C.textDim,lineHeight:1.4} }, hint)
    , error&&React.createElement('span', { style: {fontSize:11,color:C.red,display:"flex",alignItems:"center",gap:5} }
        , React.createElement(Ic, { n: "alert", size: 12, stroke: C.red }), error
      )
  )
);

const SectionDivider = ({ label }) => (
  React.createElement('div', { style: {display:"flex",alignItems:"center",gap:10,margin:"8px 0 4px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 473}}
    , React.createElement('div', { style: {flex:1,height:1,background:C.border}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 474}})
    , React.createElement('span', { style: {fontSize:10,color:C.textDim,letterSpacing:"0.1em",textTransform:"uppercase",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 475}}, label)
    , React.createElement('div', { style: {flex:1,height:1,background:C.border}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 476}})
  )
);

const ConfirmDel = ({ title="Conferma eliminazione", testo, label, description, onConfirm, onClose }) => (
  React.createElement(Modal, { title: title, onClose: onClose, __self: this, __source: {fileName: _jsxFileName, lineNumber: 481}}
    , React.createElement('div', { style: {padding:24,display:"flex",flexDirection:"column",gap:16,alignItems:"center",textAlign:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 482}}
      , React.createElement('div', { style: {width:56,height:56,borderRadius:"50%",background:C.redBg,
        border:`1px solid ${C.redBorder}`,display:"flex",alignItems:"center",justifyContent:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 483}}
        , React.createElement(Ic, { n: "warn", size: 24, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 485}})
      )
      , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 487}}
        , label && React.createElement('p', { style: {fontSize:16,fontWeight:500,marginBottom:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 488}}, "Eliminare "
           , React.createElement('strong', { style: {color:C.gold}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 489}}, label), "?"
        )
        , React.createElement('p', { style: {fontSize:13,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 491}}, testo||description||"Questa azione è irreversibile.")
      )
    )
    , React.createElement('div', { style: {padding:"16px 24px",borderTop:`1px solid ${C.border}`,position:"sticky",bottom:0,background:C.surface,zIndex:2,paddingBottom:"env(safe-area-inset-bottom,12px)",display:"flex",justifyContent:"center",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 494}}
      , React.createElement(Btn, { variant: "secondary", onClick: onClose, __self: this, __source: {fileName: _jsxFileName, lineNumber: 495}}, "Annulla")
      , React.createElement(Btn, { danger: true, onClick: onConfirm, __self: this, __source: {fileName: _jsxFileName, lineNumber: 496}}, React.createElement(Ic, { n: "trash", size: 14, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 496}}), "Conferma")
    )
  )
);

const ConfirmDelete = ConfirmDel; // alias — alcuni componenti usano ConfirmDelete

// ─── RICEVUTA MODAL + PRINT ───────────────────────────────────────────────────
const PRINT_CSS = `
@media print {
  body > * { display: none !important; }
  #ricevuta-print-root { display: block !important; }
  @page { margin: 18mm 20mm; size: A4; }
}
#ricevuta-print-root {
  display: none;
  font-family: 'Open Sans',sans-serif;
  color: #1a1a2e;
  background: #fff;
}
.ric-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 28px; border-bottom: 2px solid #1a4fa0; padding-bottom: 16px; }
.ric-logo   { font-size: 22px; font-weight: 700; letter-spacing: 0.03em; }
.ric-scuola-sub { font-size: 11px; color: #666; margin-top: 2px; letter-spacing: 0.06em; text-transform: uppercase; }
.ric-num    { text-align: right; }
.ric-num .num { font-size: 28px; font-weight: 700; color: #1a4fa0; line-height: 1; }
.ric-num .lbl { font-size: 10px; color: #888; letter-spacing: 0.1em; text-transform: uppercase; }
.ric-body   { margin-bottom: 24px; }
.ric-row    { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; font-size: 13px; }
.ric-row:last-child { border-bottom: none; }
.ric-row .k { color: #666; }
.ric-row .v { font-weight: 600; }
.ric-importo { text-align: center; margin: 28px 0; padding: 20px; border: 2px solid #1a4fa0; border-radius: 8px; }
.ric-importo .val { font-size: 42px; font-weight: 700; color: #1a4fa0; font-family: 'Oswald',sans-serif; }
.ric-importo .lbl { font-size: 11px; color: #888; letter-spacing: 0.12em; text-transform: uppercase; margin-top: 2px; }
.ric-footer { font-size: 10px; color: #888; text-align: center; margin-top: 32px; padding-top: 12px; border-top: 1px solid #ddd; line-height: 1.6; }
.ric-firma  { margin-top: 40px; display: flex; justify-content: space-between; }
.ric-firma-box { text-align: center; width: 180px; }
.ric-firma-line { border-top: 1px solid #333; margin-bottom: 6px; }
.ric-firma-lbl  { font-size: 10px; color: #888; text-transform: uppercase; letter-spacing: 0.08em; }
`;

const RICEVUTA_STYLE_DEFAULT = {
  accentColor: "#1a4fa0",
  fontBody: "Open Sans",
  fontTitle: "Oswald",
  showIndirizzo: true,
  showFirme: true,
  showFooter: true,
  showDataNascita: true,
  notePersonalizzate: "",
  firmaPresidenteUrl: "",
};

const RicevutaModal = ({ entrata, righeExtra, student, students:_studentsRM, config, onClose }) => {
  const cfg = config || CONFIG_DEFAULT;
  const stile = {...RICEVUTA_STYLE_DEFAULT, ...(cfg.ricevutaStyle||{})};
  const voci = [entrata, ...((righeExtra||[]).filter(v=>v && v.id!==entrata.id))];
  const isMultiVoce = voci.length > 1;

  const numRic = entrata.noRicevuta ? "—" : (entrata.numRicevuta || (String(cfg.progressivoRicevute||1).padStart(3,"0") + "/" + (entrata.anno||new Date().getFullYear())));
  // ── Convenzione ──────────────────────────────────────────────────────────
  // La ricevuta è INTESTATA all'ente convenzionato (dati "fotografati" sull'entrata al momento
  // dell'emissione). Il SOCIO (o i SOCI, se ci sono più quote) è l'adulto iscritto a FM:
  // il "nome per ricevuta" dell'allievo (genitore/tutore) oppure l'allievo stesso se maggiorenne.
  const _convSrc = voci.find(v=>v && (v.ricevutaIntestatario || v.convenzioneId)) || null;
  const isConv = !!_convSrc;
  const convIntestatario = isConv ? ((_convSrc.ricevutaIntestatario||"").trim() || _convSrc.convenzioneNome || "—") : "";
  const convCf = isConv ? (_convSrc.ricevutaCf||"") : "";
  const convIndirizzo = isConv ? (_convSrc.ricevutaIndirizzo||"") : "";
  // Anagrafica allievi per risalire al socio di ogni voce (prop, oppure store globale esposto da App)
  const _anagrafica = (_studentsRM && _studentsRM.length ? _studentsRM : (window.__fmStudents__ || []));
  const _studentDi = (v) => {
    if (!v) return null;
    if (student && v.studentId != null && String(student.id) === String(v.studentId)) return student;
    return _anagrafica.find(s => v.studentId != null && String(s.id) === String(v.studentId)) || null;
  };
  const socioDi = (v) => {
    const st = _studentDi(v);
    return (st && st.nomeRicevuta && st.nomeRicevuta.trim()) || (st && st.name) || v.studentName || "";
  };
  // Voci di allievi diversi sulla stessa ricevuta: nel dettaglio pagamento ogni voce riporta
  // il nome del SOCIO (mai il nome dell'allievo).
  const allieviVoci = [...new Set(voci.map(v=>v.studentId!=null?String(v.studentId):v.studentName).filter(Boolean))];
  const multiAllievo = allieviVoci.length > 1;
  const sociVoci = [...new Set(voci.map(socioDi).filter(Boolean))];
  const _stSingolo = sociVoci.length === 1 ? _studentDi(voci.find(v=>socioDi(v)===sociVoci[0])) : null;
  const intestatario = isConv
    ? (sociVoci.join(", ") || "—")
    : ((student && student.nomeRicevuta && student.nomeRicevuta.trim()) || (student && student.name) || entrata.studentName || "—");
  const cfIntestatario = isConv ? ((_stSingolo && _stSingolo.codiceFiscale) || "") : (student && student.codiceFiscale) || "";
  const labelIntestatario = isConv && sociVoci.length > 1 ? "SOCI" : "SOCIO";
  // Note dell'entrata (campo "Note" del modale Nuova Entrata): in convenzione vanno stampate in ricevuta
  const noteEntrata = isConv ? ((voci.find(v=>v && v.note && String(v.note).trim())||{}).note||"").trim() : "";
  const descVoce = (v) => { const so = socioDi(v); return (v.desc||"—") + (multiAllievo && so ? ` — ${so}` : ""); };
  const ibanConv = isConv ? String(cfg.iban||"").trim() : "";
  const _esc = (t) => String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  const MESI_N = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
  const dataStampa = new Date().toLocaleDateString("it-IT",{day:"2-digit",month:"2-digit",year:"numeric"});
  const dataPag    = entrata.data ? new Date(entrata.data+"T00:00:00").toLocaleDateString("it-IT") : dataStampa;
  const meseLabel  = entrata.mese ? MESI_N[entrata.mese-1]+" "+(entrata.anno||new Date().getFullYear()) : "";
  const importoTotale = voci.reduce((t,v)=>t+(Number(v.importo)||0),0);
  const importoStr = `€ ${importoTotale.toLocaleString("it-IT",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const ac = stile.accentColor;

  // Genera HTML puro per la stampa in popup
  const buildHtml = () => {
    const indirizzoHtml = stile.showIndirizzo!==false && cfg.indirizzo ? `<div style="font-size:11px;color:#666;margin-top:3px">${cfg.indirizzo}</div>` : "";
    const cfHtml = cfg.codiceFiscale ? `<div style="font-size:11px;color:#666">CF: ${cfg.codiceFiscale}</div>` : "";
    const nascitaRow = !isConv && stile.showDataNascita!==false && student && student.birthdate
      ? `<tr><td class="k">Data di nascita</td><td class="v">${new Date(student.birthdate+"T00:00:00").toLocaleDateString("it-IT")}</td></tr>` : "";
    const meseRow = stile.showCompetenza!==false && meseLabel && !isMultiVoce ? `<tr><td class="k">Competenza</td><td class="v">${meseLabel}</td></tr>` : "";
    const noteRow = stile.noteFooter ? `<tr><td class="k">Note</td><td class="v">${stile.noteFooter}</td></tr>` : "";
    const descrizioneHtml = isMultiVoce
      ? `<tr><td colspan="2" style="padding-top:14px;padding-bottom:4px;border-bottom:none;"><div style="font-size:10px;color:#888;text-transform:uppercase;letter-spacing:.08em;border-top:1px solid #eee;padding-top:10px;">Dettaglio pagamento</div></td></tr>`
        + voci.map(v=>`<tr><td class="k">${descVoce(v)}</td><td class="v">€ ${(Number(v.importo)||0).toLocaleString("it-IT",{minimumFractionDigits:2,maximumFractionDigits:2})}</td></tr>`).join("")
      : (stile.showDescrizione!==false?`<tr><td class="k">Descrizione</td><td class="v">${entrata.desc||"Quota mensile"}</td></tr>`:"");
    const firmaImg = stile.firmaPresidenteUrl ? `<img src="${stile.firmaPresidenteUrl}" style="height:42px;max-width:160px;object-fit:contain;display:block;margin:0 auto 4px;" alt="firma">` : `<div class="firma-line"></div>`;
    const firmeHtml = stile.showFirme!==false ? `
      <div class="firma-wrap">
        <div class="firma-box">${firmaImg}<div class="firma-lbl">${stile.labelCassiere||"Il cassiere / responsabile"}</div></div>
      </div>` : "";
    const footerHtml = stile.showFooter!==false && stile.noteFooter ? `<div class="footer">${stile.noteFooter}</div>` : "";

    return `<!DOCTYPE html><html><head><meta charset="utf-8">
    <title>Ricevuta ${numRic}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=Libre+Baskerville:ital,wght@0,400;1,400&family=Open+Sans:wght@300;400;500;600&display=swap');
      @page { margin: 18mm 20mm; size: A4; }
      * { margin:0; padding:0; box-sizing:border-box; }
      body { font-family:'${stile.fontBody}',Arial,sans-serif; color:#1a1a2e; background:#fff; }
      .header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:28px; border-bottom:2px solid ${ac}; padding-bottom:16px; }
      .logo { font-family:'${stile.fontTitle}',Georgia,serif; font-size:22px; font-weight:700; }
      .sub  { font-size:10px; color:#888; letter-spacing:.1em; text-transform:uppercase; margin-top:2px; }
      .num-box { text-align:right; }
      .num-lbl { font-size:10px; color:#888; letter-spacing:.1em; text-transform:uppercase; }
      .num-val { font-family:'${stile.fontTitle}',Georgia,serif; font-size:28px; font-weight:700; color:${ac}; line-height:1; }
      .num-date { font-size:11px; color:#888; margin-top:4px; }
      table { width:100%; border-collapse:collapse; margin-bottom:24px; }
      td { padding:9px 0; border-bottom:1px solid #eee; font-size:13px; vertical-align:middle; }
      tr:last-child td { border-bottom:none; }
      td.k { color:#666; width:50%; }
      td.v { font-weight:600; text-align:right; }
      .importo-box { text-align:center; margin:24px 0; padding:20px; border:2px solid ${ac}; border-radius:8px; background:${ac}12; }
      .importo-val { font-family:'${stile.fontTitle}',Georgia,serif; font-size:44px; font-weight:700; color:${ac}; line-height:1; }
      .importo-lbl { font-size:11px; color:#888; letter-spacing:.12em; text-transform:uppercase; margin-top:4px; }
      .firma-wrap { display:flex; justify-content:flex-end; margin-top:44px; }
      .firma-box  { text-align:center; width:200px; }
      .firma-line { border-top:1px solid #333; margin-bottom:6px; }
      .firma-lbl  { font-size:10px; color:#888; text-transform:uppercase; letter-spacing:.08em; }
      .ente-box { margin:-8px 0 22px auto; text-align:right; max-width:60%; }
      .ente-lbl { font-size:10px; color:#888; letter-spacing:.1em; text-transform:uppercase; }
      .ente-nome { font-size:15px; font-weight:700; margin-top:2px; }
      .ente-det { font-size:12px; color:#444; margin-top:2px; }
      .iban-box { font-size:12px; color:#444; text-align:center; margin:-8px 0 16px; line-height:1.6; }
      .iban-val { font-family:'Courier New',monospace; font-size:15px; font-weight:700; letter-spacing:.06em; color:#1a1a2e; }
      .iban-int { font-size:11px; color:#888; }
      .footer { font-size:10px; color:#888; text-align:center; margin-top:32px; padding-top:12px; border-top:1px solid #ddd; line-height:1.7; }
    </style></head><body>
    <div class="header">
      <div>
        <div class="logo">${cfg.nomeScuola||"Accademia Musicale"}</div>
        <div class="sub">${cfg.tipoEnte||""}</div>
        ${indirizzoHtml}${cfHtml}
      </div>
      <div class="num-box">
        <div class="num-lbl">Ricevuta n°</div>
        <div class="num-val">${numRic}</div>
        <div class="num-date">del ${dataStampa}</div>
      </div>
    </div>
    ${isConv?`<div class="ente-box">
      <div class="ente-lbl">Spett.le</div>
      <div class="ente-nome">${_esc(convIntestatario)}</div>
      ${convIndirizzo?`<div class="ente-det">${_esc(convIndirizzo)}</div>`:""}
      ${convCf?`<div class="ente-det">c.f. ${_esc(convCf)}</div>`:""}
    </div>`:""}
    <table>
      ${stile.showNominativo!==false?`<tr><td class="k">${labelIntestatario}</td><td class="v">${_esc(intestatario)}</td></tr>`:""}
      ${cfIntestatario?`<tr><td class="k">Codice fiscale${isConv?" socio":""}</td><td class="v">${cfIntestatario}</td></tr>`:""}
      ${noteEntrata?`<tr><td class="k">Note</td><td class="v" style="white-space:pre-wrap">${noteEntrata.replace(/</g,"&lt;")}</td></tr>`:""}
      ${nascitaRow}
      ${stile.showDataPagamento!==false?`<tr><td class="k">Data pagamento</td><td class="v">${dataPag}</td></tr>`:""}
      ${descrizioneHtml}
      ${meseRow}
      ${stile.showMetodo!==false?`<tr><td class="k">Metodo di pagamento</td><td class="v">${entrata.metodo||"—"}</td></tr>`:""}
      ${noteRow}
    </table>
    <div class="importo-box">
      <div class="importo-val">${importoStr}</div>
      <div class="importo-lbl">Importo ricevuto</div>
    </div>
    ${ibanConv?`<div class="iban-box">Il versamento può essere effettuato sul c/c di ${_esc(cfg.nomeScuola||"")} al seguente IBAN:
      <div class="iban-val">${_esc(ibanConv)}</div>${cfg.intestatarioConto?`<div class="iban-int">intestato a ${_esc(cfg.intestatarioConto)}</div>`:""}</div>`:""}
    ${firmeHtml}
    ${footerHtml}
    <script>window.onload=function(){window.print();}<\/script>
    </body></html>`;
  };

  const handlePrint = () => {
    const w = window.fmFinestraStampa({ titolo: `Ricevuta ${numRic||''}` });
    if(!w) { alert("Abilita i popup per stampare"); return; }
    w.document.write(buildHtml());
    w.document.close();
  };

  const handleExportPdf = async () => {
    // Usa la Print API con destinazione file su browser moderni
    // Su iOS/Safari → apre dialog stampa → "Salva come PDF"
    // Su Chrome/Edge → usa jsPDF o print-to-PDF
    try {
      // Prova con jsPDF se disponibile
      if (window.jspdf || window.jsPDF) {
        const jsPDF = window.jspdf ? window.jspdf.jsPDF : window.jsPDF;
        const doc = new jsPDF({ unit:'mm', format:'a4' });
        const html = buildHtml();
        const iframe = document.createElement('iframe');
        iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:210mm;height:297mm;border:none';
        document.body.appendChild(iframe);
        iframe.contentDocument.write(html);
        iframe.contentDocument.close();
        setTimeout(() => {
          doc.html(iframe.contentDocument.body, {
            callback: (doc2) => {
              doc2.save(`Ricevuta_${numRic.replace('/','_')}_${(isConv?convIntestatario:intestatario).replace(/\s+/g,'_')}.pdf`);
              document.body.removeChild(iframe);
            },
            x:0, y:0, width:210, windowWidth:794
          });
        }, 500);
      } else {
        // Fallback: apri in popup e stampa
        const w = window.fmFinestraStampa({ titolo: `Ricevuta ${numRic||''} — PDF` });
        if(!w) { alert("Abilita i popup per esportare il PDF"); return; }
        // Modifica l'HTML per non auto-stampare ma salvare come PDF
        const pdfHtml = buildHtml().replace(
          'window.onload=function(){window.print();}',
          `window.onload=function(){
            const btn=document.createElement('button');
            btn.innerText='Salva come PDF';
            btn.style='position:fixed;top:12px;right:12px;padding:10px 18px;background:#1a4fa0;color:#fff;border:none;borderRadius:6px;cursor:pointer;fontSize:14px;zIndex:9999;fontFamily:Arial';
            btn.onclick=function(){window.print();};
            document.body.insertBefore(btn,document.body.firstChild);
          }`
        );
        w.document.write(pdfHtml);
        w.document.close();
      }
    } catch(e) {
      console.warn('[FM] exportPdf error:', e);
      handlePrint();
    }
  };

  const rows = [
    {k:"Ricevuta n°", v:numRic},
    {k:"Data stampa",  v:dataStampa},
    ...(isConv ? [{k:"Intestata a", v:convIntestatario + (convCf?` (c.f. ${convCf})`:"")}] : []),
    ...(isConv && convIndirizzo ? [{k:"Indirizzo ente", v:convIndirizzo}] : []),
    {k:isConv?(sociVoci.length>1?"Soci":"Socio"):"Nominativo",   v:intestatario},
    ...(cfIntestatario ? [{k:isConv?"Codice fiscale socio":"Codice fiscale", v:cfIntestatario}] : []),
    ...(noteEntrata ? [{k:"Note", v:noteEntrata}] : []),
    {k:"Data pagamento", v:dataPag},
    ...(!isMultiVoce ? [{k:"Descrizione",  v:entrata.desc||"Quota mensile"}] : []),
    ...(!isMultiVoce && meseLabel ? [{k:"Competenza", v:meseLabel}] : []),
    {k:"Metodo",       v:entrata.metodo||"—"},
    ...(ibanConv ? [{k:"IBAN per il versamento", v:ibanConv}] : []),
    ...(stile.notePersonalizzate ? [{k:"Note", v:stile.notePersonalizzate}] : []),
  ];

  const Toggle2 = ({checked, onChange, label}) => React.createElement('label', {style:{display:"flex",alignItems:"center",gap:8,cursor:"pointer",fontSize:12,color:checked?C.text:C.textMuted}}
    , React.createElement('div', {
        onClick:()=>onChange(!checked),
        style:{width:32,height:18,borderRadius:9,background:checked?ac:"#444",position:"relative",cursor:"pointer",transition:"background .15s",flexShrink:0}}
      , React.createElement('div', {style:{position:"absolute",top:2,left:checked?14:2,width:14,height:14,borderRadius:"50%",background:"#fff",transition:"left .15s"}})
    )
    , label
  );

  return React.createElement(Modal, { title: "Ricevuta — anteprima e stampa", onClose, wide: true }
    , React.createElement('div', {style:{display:"flex",gap:0,maxHeight:"75vh",overflow:"hidden"}}

      /* ── ANTEPRIMA ── */
      , React.createElement('div', {style:{flex:1,overflow:"auto",padding:"20px 24px",background:"#f0ede8"}}
        , React.createElement('div', {style:{background:"#fff",borderRadius:10,overflow:"hidden",
            boxShadow:"0 4px 32px rgba(0,0,0,0.22)",maxWidth:560,margin:"0 auto",padding:"24px 28px"}}
          /* Header */
          , React.createElement('div', {style:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",
              marginBottom:24,borderBottom:`2px solid ${ac}`,paddingBottom:14}}
            , React.createElement('div', null
              , React.createElement('div', {style:{fontFamily:`'${stile.fontTitle}',Georgia,serif`,fontSize:20,fontWeight:700,color:"#1a1a2e",lineHeight:1}}, cfg.nomeScuola)
              , cfg.tipoEnte && React.createElement('div', {style:{fontSize:10,color:"#888",letterSpacing:".1em",textTransform:"uppercase",marginTop:2}}, cfg.tipoEnte)
              , stile.showIndirizzo && cfg.indirizzo && React.createElement('div', {style:{fontSize:11,color:"#666",marginTop:3}}, cfg.indirizzo)
              , cfg.codiceFiscale && React.createElement('div', {style:{fontSize:11,color:"#666"}}, "CF: ", cfg.codiceFiscale)
            )
            , React.createElement('div', {style:{textAlign:"right"}}
              , React.createElement('div', {style:{fontSize:10,color:"#888",letterSpacing:".1em",textTransform:"uppercase"}}, "Ricevuta n°")
              , React.createElement('div', {style:{fontFamily:`'${stile.fontTitle}',Georgia,serif`,fontSize:26,fontWeight:700,color:ac,lineHeight:1}}, numRic)
              , React.createElement('div', {style:{fontSize:11,color:"#888",marginTop:2}}, "del ", dataStampa)
            )
          )
          /* Rows */
          , React.createElement('div', {style:{marginBottom:20}}
            , rows.map((r,i)=>React.createElement('div', {key:i, style:{display:"flex",justifyContent:"space-between",alignItems:"center",
                padding:"8px 0",borderBottom:i<rows.length-1?"1px solid #eee":"none"}}
                , React.createElement('span', {style:{fontSize:12,color:"#666"}}, r.k)
                , React.createElement('span', {style:{fontSize:13,fontWeight:600,color:"#1a1a2e"}}, r.v)
              ))
          )
          /* Dettaglio voci multiple (quota + iscrizione ecc. sulla stessa ricevuta) */
          , isMultiVoce && React.createElement('div', {style:{marginBottom:20,borderTop:"1px solid #eee",paddingTop:12}}
            , React.createElement('div', {style:{fontSize:10,color:"#888",textTransform:"uppercase",letterSpacing:".08em",marginBottom:8}}, "Dettaglio pagamento")
            , voci.map((v,i)=>React.createElement('div', {key:v.id||i, style:{display:"flex",justifyContent:"space-between",alignItems:"center",
                padding:"6px 0",borderBottom:i<voci.length-1?"1px solid #f3f3f3":"none"}}
                , React.createElement('span', {style:{fontSize:12,color:"#666"}}, descVoce(v))
                , React.createElement('span', {style:{fontSize:13,fontWeight:600,color:"#1a1a2e"}}, `€ ${(Number(v.importo)||0).toLocaleString("it-IT",{minimumFractionDigits:2,maximumFractionDigits:2})}`)
              ))
          )
          /* Nota: stile globale gestito in Impostazioni > Ricevuta */
          /* Importo */
          , React.createElement('div', {style:{textAlign:"center",margin:"20px 0",padding:"18px",
              border:`2px solid ${ac}`,borderRadius:8,background:ac+"12"}}
            , React.createElement('div', {style:{fontFamily:`'${stile.fontTitle}',Georgia,serif`,fontSize:36,fontWeight:700,color:ac,lineHeight:1}}, importoStr)
            , React.createElement('div', {style:{fontSize:10,color:"#888",letterSpacing:".12em",textTransform:"uppercase",marginTop:4}}, isMultiVoce?`Totale ricevuto (${voci.length} voci)`:"Importo ricevuto")
          )
          /* Firme */
          , stile.showFirme && React.createElement('div', {style:{display:"flex",justifyContent:"space-between",marginTop:36}}
            , [
                {label:stile.labelPagante||"Il pagante", img:null},
                {label:stile.labelCassiere||"Il cassiere / responsabile", img:stile.firmaPresidenteUrl}
              ].map(({label:l,img})=>React.createElement('div', {key:l, style:{textAlign:"center",width:160}}
                , img && React.createElement('img',{src:img,style:{height:32,objectFit:"contain",display:"block",margin:"0 auto 2px"}})
                , React.createElement('div', {style:{borderTop:"1px solid #333",marginBottom:5}})
                , React.createElement('div', {style:{fontSize:10,color:"#888",textTransform:"uppercase",letterSpacing:".08em"}}, l)
              ))
          )
          /* Footer */
          , stile.showFooter && React.createElement('div', {style:{marginTop:24,paddingTop:10,borderTop:"1px solid #eee",textAlign:"center"}}
            , React.createElement('div', {style:{fontSize:10,color:"#888",lineHeight:1.7}}, cfg.notaRicevuta)
            , React.createElement('div', {style:{fontSize:10,color:"#aaa",marginTop:1}}, cfg.nomeScuola, " · ", cfg.annoScolastico)
          )
        )
      )

    )

    /* ── Footer modal ── */
    , React.createElement('div', {style:{padding:"14px 24px",borderTop:`1px solid ${C.border}`,
        display:"flex",justifyContent:"flex-end",gap:10,background:C.surface}}
      , React.createElement(Btn, {variant:"secondary", onClick:onClose}, "Chiudi")
      , React.createElement(Btn, {variant:"secondary", onClick:handleExportPdf}
        , React.createElement(Ic,{n:"download",size:14,stroke:C.textMuted}), " Esporta PDF"
      )
      , React.createElement(Btn, {onClick:handlePrint}
        , React.createElement(Ic,{n:"receipt",size:14,stroke:"#ffffff"}), " Stampa ricevuta"
      )
    )
  );
};

// SField usato dal SettingsDrawer della dashboard
const SField = ({ label, sub, ...props }) => (
  React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 676}}
    , React.createElement('label', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 677}}, label)
    , sub && React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:-3}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 678}}, sub)
    , React.createElement('input', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:0,
      color:C.text,fontSize:13,padding:"9px 13px",width:"100%",fontFamily:"'Open Sans',sans-serif"},
      ...props, __self: this, __source: {fileName: _jsxFileName, lineNumber: 679}})
  )
);




// ════════════════════════════════════════════════════════════════════════════════

// AUTH — Input con icone e form login/registrazione/recupero

// ════════════════════════════════════════════════════════════════════════════════

// ─── INPUT COMPONENTE ─────────────────────────────────────────────────────────
const AuthInput = ({label,type="text",value,onChange,error,icon,right})=>{
  const [show,setShow]=useState(false);
  const t=type==="password"?(show?"text":"password"):type;
  return(
    React.createElement('div', { className: "inp", style: {display:"flex",flexDirection:"column",gap:7}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 699}}
      , React.createElement('label', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase",fontWeight:500,transition:"color .2s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 700}}, label)
      , React.createElement('div', { style: {display:"flex",alignItems:"center",background:C.surface,border:`1px solid ${error?C.red:C.border}`,
        borderRadius:0,overflow:"hidden",transition:"border-color .2s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 701}}
        , icon&&React.createElement('div', { style: {padding:"0 12px",color:C.textDim,flexShrink:0,display:"flex"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 703}}, React.createElement(Ic, { n: icon, size: 15, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 703}}))
        , React.createElement('input', { type: t, value: value, onChange: onChange,
          style: {flex:1,background:"transparent",border:"none",color:C.text,fontSize:14,
            padding:icon?"11px 0":"11px 14px",fontFamily:"'Open Sans',sans-serif",width:"100%"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 704}})
        , type==="password"&&(
          React.createElement('button', { onClick: ()=>setShow(p=>!p), style: {background:"none",border:"none",cursor:"pointer",
            padding:"0 13px",color:C.textDim,display:"flex",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 708}}
            , React.createElement(Ic, { n: show?"eyeOff":"eye", size: 15, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 710}})
          )
        )
        , right&&React.createElement('div', { style: {padding:"0 12px",color:C.textDim,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 713}}, right)
      )
      , error&&React.createElement('span', { style: {fontSize:11,color:C.red,display:"flex",alignItems:"center",gap:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 715}}
        , React.createElement(Ic, { n: "alert", size: 12, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 716}}), error
      )
    )
  );
};

// ─── PANNELLO SINISTRA ────────────────────────────────────────────────────────
const PanelloSinistra = ()=>{
  // Elementi decorativi geometrici — cerchi/linee ispirate a pentagrammi
  const righeDecorative = [0,1,2,3,4];
  const note = [
    {x:"18%",y:"22%",delay:0,  size:18,anim:"floatA 6s ease-in-out infinite"},
    {x:"72%",y:"15%",delay:1.2,size:13,anim:"floatB 7s 1.2s ease-in-out infinite"},
    {x:"85%",y:"55%",delay:0.5,size:22,anim:"floatC 5.5s .5s ease-in-out infinite"},
    {x:"12%",y:"68%",delay:2,  size:16,anim:"floatA 8s 2s ease-in-out infinite"},
    {x:"60%",y:"75%",delay:1,  size:12,anim:"floatB 6.5s 1s ease-in-out infinite"},
    {x:"40%",y:"30%",delay:1.8,size:10,anim:"floatC 7.5s 1.8s ease-in-out infinite"},
  ];

  // Nome scuola: window.__FM_DATA__ viene popolato PRIMA del mount React
  // (vedi fm_sync.js), quindi è già disponibile anche in questa schermata
  // pre-login se la tabella sito_config è leggibile pubblicamente.
  const _schoolCfg = (typeof window !== 'undefined' && window.__FM_DATA__ && window.__FM_DATA__.config) || {};
  const nomeScuolaDisplay = _schoolCfg.nomeScuola || "Futuro Musica";

  // Logo: prova l'immagine caricata dalla scuola, fallback al logo di default
  // (icona nota musicale) se non è mai stata caricata nessuna immagine.
  const [logoOk, setLogoOk] = useState(true);

  return(
    React.createElement('div', { style: {flex:"0 0 46%",background:`linear-gradient(160deg,#123a7a 0%,#1a4fa0 40%,#0d2d6b 100%)`,
      position:"relative",overflow:"hidden",display:"flex",flexDirection:"column",
      justifyContent:"space-between",padding:"48px 52px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 736}}

      /* Righe pentagramma */
      , React.createElement('div', { style: {position:"absolute",inset:0,pointerEvents:"none"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 741}}
        , righeDecorative.map((i)=>(
          React.createElement('div', { key: i, style: {position:"absolute",left:0,right:0,
            top:`${30+i*8}%`,height:"1px",
            background:`linear-gradient(90deg,transparent 0%,rgba(255,255,255,0.15) 20%,rgba(255,255,255,0.15) 80%,transparent 100%)`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 743}})
        ))
      )

      /* Cerchio decorativo grande */
      , React.createElement('div', { style: {position:"absolute",right:"-120px",top:"50%",transform:"translateY(-50%)",
        width:400,height:400,borderRadius:"50%",
        border:`1px solid rgba(255,255,255,0.12)`,pointerEvents:"none"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 750}})
      , React.createElement('div', { style: {position:"absolute",right:"-80px",top:"50%",transform:"translateY(-50%)",
        width:300,height:300,borderRadius:"50%",
        border:`1px solid rgba(255,255,255,0.15)`,pointerEvents:"none"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 753}})

      /* Note musicali flottanti */
      , note.map((n,i)=>(
        React.createElement('div', { key: i, style: {position:"absolute",left:n.x,top:n.y,
          animation:n.anim,pointerEvents:"none",opacity:.2,color:"rgba(255,255,255,0.5)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 759}}
          , React.createElement(Ic, { n: "music", size: n.size, stroke: "rgba(255,255,255,0.5)", __self: this, __source: {fileName: _jsxFileName, lineNumber: 761}})
        )
      ))

      /* Contenuto */
      , React.createElement('div', { style: {position:"relative",zIndex:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 766}}
        , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:10,marginBottom:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 767}}
          , logoOk
            ? React.createElement('img', {src:SCHOOL_LOGO_URL(192), onError:()=>setLogoOk(false),
                style:{width:34,height:34,borderRadius:6,objectFit:'contain',background:'#fff',flexShrink:0}})
            : React.createElement('div', { style: {width:34,height:34,borderRadius:0,background:"#8c1818",
                display:"flex",alignItems:"center",justifyContent:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 768}}
                , React.createElement(Ic, { n: "music", size: 17, stroke: "#fff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 770}})
              )
          , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:16,fontWeight:600,letterSpacing:"0.08em",textTransform:"uppercase",color:"#fff"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 772}}, nomeScuolaDisplay

          )
        )
      )

      , React.createElement('div', { style: {position:"relative",zIndex:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 778}}
        , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontWeight:500,fontSize:48,
          lineHeight:1.1,letterSpacing:"0.02em",marginBottom:20,textTransform:"uppercase",color:"#fff"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 779}}, "La musica"
           , React.createElement('br', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 781}})
          , React.createElement('em', { style: {color:"#e88080",fontStyle:"normal"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 782}}, "inizia qui." )
        )
        , React.createElement('p', { style: {fontSize:14,color:"rgba(255,255,255,0.75)",lineHeight:1.75,maxWidth:320}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 784}}, "Gestisci lezioni, repertorio, pagamenti e allievi della tua scuola di musica in un'unica piattaforma."

        )
      )

      , React.createElement('div', { style: {position:"relative",zIndex:1,display:"flex",flexDirection:"column",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 789}}
        , [
          {icon:"music",   label:"Calendario e lezioni",    desc:"Vista giornaliera, settimanale e mensile"},
          {icon:"shield",  label:"Gestione pagamenti",      desc:"Rate, ricevute e contabilità"},
          {icon:"edit",    label:"Repertorio musicale",     desc:"Catalogo brani e progressi allievi"},
        ].map(f=>(
          React.createElement('div', { key: f.label, style: {display:"flex",alignItems:"center",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 795}}
            , React.createElement('div', { style: {width:32,height:32,borderRadius:0,background:"rgba(255,255,255,0.15)",
              border:`1px solid rgba(255,255,255,0.25)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 796}}
              , React.createElement(Ic, { n: f.icon, size: 14, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 798}})
            )
            , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 800}}
              , React.createElement('div', { style: {fontSize:12,fontWeight:600,color:"#ffffff"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 801}}, f.label)
              , React.createElement('div', { style: {fontSize:11,color:"rgba(255,255,255,0.6)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 802}}, f.desc)
            )
          )
        ))
      )
    )
  );
};

// ─── FORM LOGIN ───────────────────────────────────────────────────────────────
const FormLogin = ({onSuccess,onRegistrazione,onRecupero,onBand})=>{
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [loading,  setLoading]  = useState(false);
  const [err,      setErr]      = useState({});

  const validate=()=>{
    const e={};
    if(!email.trim())    e.email="Email obbligatoria";
    else if(!/\S+@\S+\.\S+/.test(email)) e.email="Email non valida";
    if(!password.trim()) e.password="Password obbligatoria";
    return e;
  };

  const handleLogin=()=>{
    const e=validate(); if(Object.keys(e).length){setErr(e);return;}
    setLoading(true);
    (async()=>{
      try {
        if(window.FM_AUTH){
          const {user, profilo} = await window.FM_AUTH.signIn(email.trim().toLowerCase(), password);
          if(!profilo){ setErr({form:"Profilo non trovato. Contatta l'amministratore."}); setLoading(false); return; }
          if(profilo.stato==='sospeso'){ setErr({form:"Il tuo account è stato sospeso. Contatta l'amministratore."}); setLoading(false); return; }
          if(profilo.stato==='invitato'){ setErr({form:"Account non ancora attivato. Imposta la password dal link nell'email di invito."}); setLoading(false); return; }
          onSuccess({email:user.email, nome:profilo.nome, ruolo:profilo.ruolo, userId:user.id, docenteId:profilo.docente_id||null, allievoId:profilo.allievo_id||null, allieviIds:fmAllieviIdsDaProfilo(profilo), bellPrefs:profilo.bell_prefs||{}});
        } else {
          // Fallback DEMO (sviluppo locale senza Supabase)
          const DEMO={"admin@accademia.it":{password:"admin123",nome:"Marco Bianchi",ruolo:"admin"},"rossi@accademia.it":{password:"musica2024",nome:"Prof. Rossi",ruolo:"docente"},"sofia@accademia.it":{password:"sofia2024",nome:"Sofia Marchetti",ruolo:"allievo"}};
          const u=DEMO[email.toLowerCase()];
          if(u&&u.password===password){ onSuccess({email,nome:u.nome,ruolo:u.ruolo}); }
          else { setErr({form:"Credenziali non valide."}); setLoading(false); }
        }
      } catch(ex){
        setErr({form: ex.message==="Invalid login credentials" ? "Email o password errati." : (ex.message||"Errore di accesso.")});
        setLoading(false);
      }
    })();
  };

  const handleKeyDown=(e)=>{if(e.key==="Enter")handleLogin();};

  return(
    React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:22}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 850}}
      , React.createElement('div', { className: "st1", __self: this, __source: {fileName: _jsxFileName, lineNumber: 851}}
        , React.createElement('h1', { style: {fontFamily:"'Oswald',sans-serif",fontSize:30,fontWeight:600,marginBottom:6,letterSpacing:"0.03em",textTransform:"uppercase",color:C.gold}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 852}}, "Bentornato"

        )
        , React.createElement('p', { style: {fontSize:13,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 855}}, "Accedi al tuo account per continuare"     )
      )

      , err.form&&(
        React.createElement('div', { style: {background:C.redBg,border:`1px solid ${C.redBorder}`,borderRadius:10,padding:"11px 14px",
          display:"flex",alignItems:"flex-start",gap:9,animation:"slideIn .25s ease"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 859}}
          , React.createElement(Ic, { n: "alert", size: 15, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 861}})
          , React.createElement('span', { style: {fontSize:13,color:C.red,lineHeight:1.5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 862}}, err.form)
        )
      )

      , React.createElement('div', { className: "st2", style: {display:"flex",flexDirection:"column",gap:14}, onKeyDown: handleKeyDown, __self: this, __source: {fileName: _jsxFileName, lineNumber: 866}}
        , React.createElement(AuthInput, { label: "Indirizzo email" , type: "email", icon: "mail", value: email,
          onChange: e=>{setEmail(e.target.value);setErr(p=>({...p,email:"",form:""}));},
          error: err.email, placeholder: "nome@accademia.it", __self: this, __source: {fileName: _jsxFileName, lineNumber: 867}})
        , React.createElement(AuthInput, { label: "Password", type: "password", icon: "lock", value: password,
          onChange: e=>{setPassword(e.target.value);setErr(p=>({...p,password:"",form:""}));},
          error: err.password, placeholder: "••••••••", __self: this, __source: {fileName: _jsxFileName, lineNumber: 870}})
      )

      , React.createElement('div', { className: "st3", style: {display:"flex",justifyContent:"flex-end"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 875}}
        , React.createElement('button', { onClick: onRecupero, style: {background:"none",border:"none",cursor:"pointer",
          fontSize:12,color:C.textMuted,fontFamily:"'Open Sans',sans-serif",
          textDecoration:"underline",textDecorationColor:C.border}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 876}}, "Password dimenticata?"

        )
      )

      , React.createElement('div', { className: "st4", __self: this, __source: {fileName: _jsxFileName, lineNumber: 883}}
        , React.createElement('button', { className: "btn-gold", onClick: handleLogin, disabled: loading,
          style: {width:"100%",padding:"14px 0",borderRadius:0,border:"none",
            background:loading?C.goldDim:C.gold,color:"#ffffff",fontSize:14,fontWeight:600,
            cursor:loading?"not-allowed":"pointer",fontFamily:"'Oswald',sans-serif",
            display:"flex",alignItems:"center",justifyContent:"center",gap:8,letterSpacing:"0.08em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 884}}
          , loading?(
            React.createElement('svg', { width: 18, height: 18, viewBox: "0 0 24 24"   , style: {animation:"spin 1s linear infinite"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 890}}
              , React.createElement('circle', { cx: "12", cy: "12", r: "10", fill: "none", stroke: "#ffffff", strokeWidth: "2.5", strokeDasharray: "31.4", strokeDashoffset: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 891}})
            )
          ):React.createElement(Ic, { n: "check", size: 15, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 893}})
          , loading?"Accesso in corso…":"Accedi"
        )
      )



      , React.createElement('div', { style: {textAlign:"center",paddingTop:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 915}}
        , React.createElement('span', { style: {fontSize:13,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 916}}, "Non hai un account? "    )
        , React.createElement('button', { onClick: onRegistrazione, style: {background:"none",border:"none",cursor:"pointer",
          fontSize:13,color:C.gold,fontFamily:"'Open Sans',sans-serif",fontWeight:500,textDecoration:"underline"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 917}}, "Richiedi accesso"
        )
      )
      /* Link accesso rapido sala prove per band */
      , React.createElement('div', { style: {textAlign:"center",paddingTop:0} }
        , React.createElement('div', {style:{height:1,background:C.border,margin:"4px 0 12px"}})
        , React.createElement('button', { onClick: onBand, style: {background:"none",border:`1px solid ${C.orange2Border}`,borderRadius:8,cursor:"pointer",
          padding:"8px 16px",fontSize:12,color:C.orange2,fontFamily:"'Open Sans',sans-serif",fontWeight:600,
          display:"inline-flex",alignItems:"center",gap:6,transition:"all .15s"},
          onMouseEnter:e=>{e.currentTarget.style.background=C.orange2Bg;},
          onMouseLeave:e=>{e.currentTarget.style.background="none";} }
          , React.createElement(Ic,{n:"drum",size:13,stroke:C.orange2})
          , "🎸 Prenota Sala Prove (band/ensemble)"
        )
      )
    )
  );
};

// ─── FORM RICHIEDI ACCESSO ────────────────────────────────────────────────────
const FormRegistrazione = ({onBack})=>{
  const [step,    setStep]    = useState(1); // 1=dati, 2=inviato
  const [f,       setF]       = useState({nome:"",email:"",nomeSocio:"",ruolo:"docente",messaggio:""});
  const [loading, setLoading] = useState(false);
  const [err,     setErr]     = useState({});
  const set=(k,v)=>setF(p=>({...p,[k]:v}));

  const RUOLI=[
    {id:"docente", label:"Docente", desc:"Lezioni assegnate, allievi propri, repertorio"},
    {id:"allievo", label:"Allievo", desc:"Dashboard personale, calendario e concerti propri"},
  ];

  const validate=()=>{
    const e={};
    if(!f.nome.trim())  e.nome="Nome obbligatorio";
    if(!f.email.trim()||!/\S+@\S+\.\S+/.test(f.email)) e.email="Email non valida";
    if(!f.nomeSocio.trim()) e.nomeSocio="Campo obbligatorio";
    return e;
  };

  const handleInvia=()=>{
    const e=validate(); if(Object.keys(e).length){setErr(e);return;}
    setLoading(true);
    (async()=>{
      try {
        if(window.FM_AUTH){
          await window.FM_AUTH.inviaRichiesta({nome:f.nome.trim(),email:f.email.trim().toLowerCase(),nomeSocio:f.nomeSocio.trim(),ruolo:f.ruolo,messaggio:f.messaggio||''});
        }
        setLoading(false); setStep(2);
      } catch(ex){
        console.error('[FM] inviaRichiesta error:', ex);
        setErr({form: ex.message||"Errore nell'invio della richiesta. Riprova."});
        setLoading(false);
      }
    })();
  };

  if(step===2) return(
    React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:22,alignItems:"center",textAlign:"center",paddingTop:20}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 954}}
      , React.createElement('div', { style: {width:64,height:64,borderRadius:"50%",background:C.greenBg,border:`2px solid ${C.greenBorder}`,
        display:"flex",alignItems:"center",justifyContent:"center",animation:"fadeUp .4s ease both"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 955}}
        , React.createElement(Ic, { n: "send", size: 28, stroke: C.green, __self: this, __source: {fileName: _jsxFileName, lineNumber: 957}})
      )
      , React.createElement('div', { style: {animation:"fadeUp .4s .1s ease both"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 959}}
        , React.createElement('h2', { style: {fontFamily:"'Oswald',sans-serif",fontSize:26,fontWeight:600,marginBottom:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 960}}, "Richiesta inviata!"

        )
        , React.createElement('p', { style: {fontSize:14,color:C.textMuted,lineHeight:1.7}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 963}}, "La tua richiesta è stata inviata agli amministratori."
                 , React.createElement('br', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 964}}), "Riceverai un'email a "
             , React.createElement('strong', { style: {color:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 965}}, f.email), React.createElement('br', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 965}}), "quando il tuo account sarà attivato."

        )
      )
      , React.createElement('div', { style: {background:C.goldBg,border:`1px solid rgba(26,79,160,0.25)`,borderRadius:10,
        padding:"12px 18px",animation:"fadeUp .4s .2s ease both"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 969}}
        , React.createElement('p', { style: {fontSize:12,color:C.textMuted,lineHeight:1.6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 971}}, "Solitamente l'attivazione avviene entro "
              , React.createElement('strong', { style: {color:C.gold}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 972}}, "24 ore" ), ".", React.createElement('br', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 972}}), "Se non ricevi notizie, contatta l'amministratore."

        )
      )
      , React.createElement('button', { onClick: onBack,
        style: {padding:"12px 28px",borderRadius:10,background:"transparent",
          border:`1px solid ${C.border}`,color:C.textMuted,cursor:"pointer",
          fontSize:13,fontFamily:"'Open Sans',sans-serif",display:"flex",alignItems:"center",gap:6,
          transition:"all .15s"},
        onMouseEnter: e=>{e.currentTarget.style.borderColor=C.borderHover;e.currentTarget.style.color=C.text;},
        onMouseLeave: e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.textMuted;}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 976}}
        , React.createElement(Ic, { n: "left", size: 14, stroke: "currentColor", __self: this, __source: {fileName: _jsxFileName, lineNumber: 983}}), "Torna al login"
      )
    )
  );

  return(
    React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:20}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 989}}
      , React.createElement('div', { className: "st1", __self: this, __source: {fileName: _jsxFileName, lineNumber: 990}}
        , React.createElement('button', { onClick: onBack, style: {display:"flex",alignItems:"center",gap:6,background:"none",
          border:"none",cursor:"pointer",color:C.textMuted,fontSize:12,fontFamily:"'Open Sans',sans-serif",
          marginBottom:16,padding:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 991}}
          , React.createElement(Ic, { n: "left", size: 14, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 994}}), "Torna al login"
        )
        , React.createElement('h1', { style: {fontFamily:"'Oswald',sans-serif",fontSize:28,fontWeight:600,marginBottom:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 996}}, "Richiedi accesso"

        )
        , React.createElement('p', { style: {fontSize:13,color:C.textMuted,lineHeight:1.5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 999}}, "Compila il modulo. Un amministratore approverà la tua richiesta."

        )
      )

      , React.createElement('div', { className: "st2", style: {display:"flex",flexDirection:"column",gap:13}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1004}}
        , React.createElement(AuthInput, { label: "Nome completo *"  , icon: "user", value: f.nome,
          onChange: e=>{set("nome",e.target.value);setErr(p=>({...p,nome:""}));},
          error: err.nome, placeholder: "Es. Mario Rossi"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 1005}})
        , React.createElement(AuthInput, { label: "Email *" , type: "email", icon: "mail", value: f.email,
          onChange: e=>{set("email",e.target.value);setErr(p=>({...p,email:""}));},
          error: err.email, placeholder: "mario@esempio.it", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1008}})
        , React.createElement(AuthInput, { label: "Nome socio *", icon: "user", value: f.nomeSocio,
          onChange: e=>{set("nomeSocio",e.target.value);setErr(p=>({...p,nomeSocio:""}));},
          error: err.nomeSocio, placeholder: "Es. Anna Rossi (chi seguirà le lezioni)" })
        , React.createElement('p', { style: {fontSize:11,color:C.textMuted,lineHeight:1.5,marginTop:-6} },
          "Indica il nome della persona che utilizzerà effettivamente l'app (es. l'allievo), se diverso da chi compila questo modulo."
        )
      )

      /* Ruolo */
      , React.createElement('div', { className: "st3", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1014}}
        , React.createElement('div', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1015}}, "Ruolo richiesto" )
        , React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:7}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1016}}
          , RUOLI.map(r=>(
            React.createElement('button', { key: r.id, onClick: ()=>set("ruolo",r.id),
              style: {display:"flex",alignItems:"center",gap:12,padding:"11px 14px",borderRadius:10,
                border:`1.5px solid ${f.ruolo===r.id?C.gold:C.border}`,
                background:f.ruolo===r.id?C.goldBg:C.surface2,
                cursor:"pointer",textAlign:"left",transition:"all .15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1018}}
              , React.createElement('div', { style: {width:8,height:8,borderRadius:"50%",
                background:f.ruolo===r.id?C.gold:C.border,flexShrink:0,transition:"background .15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1023}})
              , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 1025}}
                , React.createElement('div', { style: {fontSize:13,fontWeight:500,color:f.ruolo===r.id?C.gold:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1026}}, r.label)
                , React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1027}}, r.desc)
              )
            )
          ))
        )
      )

      /* Messaggio */
      , React.createElement('div', { className: "st4", style: {display:"flex",flexDirection:"column",gap:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1035}}
        , React.createElement('label', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1036}}, "Messaggio (opzionale)"

        )
        , React.createElement('textarea', { value: f.messaggio, onChange: e=>set("messaggio",e.target.value), rows: 2,
          placeholder: "Presentati brevemente e spiega il tuo ruolo nell'accademia..."       ,
          style: {background:C.surface2,border:`1px solid ${C.border}`,borderRadius:10,
            color:C.text,fontSize:13,padding:"11px 14px",width:"100%",
            fontFamily:"'Open Sans',sans-serif",resize:"none"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1039}})
      )

      , React.createElement('div', { className: "st5", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1046}}
        , React.createElement('button', { className: "btn-gold", onClick: handleInvia, disabled: loading,
          style: {width:"100%",padding:"14px 0",borderRadius:12,border:"none",
            background:loading?C.goldDim:C.gold,color:"#ffffff",fontSize:14,fontWeight:600,
            cursor:loading?"not-allowed":"pointer",fontFamily:"'Open Sans',sans-serif",
            display:"flex",alignItems:"center",justifyContent:"center",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1047}}
          , loading?(
            React.createElement('svg', { width: 18, height: 18, viewBox: "0 0 24 24"   , style: {animation:"spin 1s linear infinite"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1053}}
              , React.createElement('circle', { cx: "12", cy: "12", r: "10", fill: "none", stroke: "#ffffff", strokeWidth: "2.5", strokeDasharray: "31.4", strokeDashoffset: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1054}})
            )
          ):React.createElement(Ic, { n: "send", size: 14, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1056}})
          , loading?"Invio in corso…":"Invia richiesta"
        )
      )
    )
  );
};

// ─── FORM REGISTRAZIONE BAND / SALA PROVE ────────────────────────────────────
const FormRegistrazioneBand = ({onBack})=>{
  const [step, setStep] = useState(1);
  const [f, setF] = useState({nome:"",email:"",nomeBand:"",telefono:"",messaggio:""});
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState({});
  const set=(k,v)=>setF(p=>({...p,[k]:v}));

  const validate=()=>{
    const e={};
    if(!f.nome.trim()) e.nome="Nome obbligatorio";
    if(!f.email.trim()||!/\S+@\S+\.\S+/.test(f.email)) e.email="Email non valida";
    return e;
  };

  const handleInvia=()=>{
    const e=validate(); if(Object.keys(e).length){setErr(e);return;}
    setLoading(true);
    (async()=>{
      try {
        if(window.FM_AUTH){
          const msg=[f.nomeBand?"Band: "+f.nomeBand:"",f.telefono?"Tel: "+f.telefono:"",f.messaggio||""].filter(Boolean).join(" · ");
          await window.FM_AUTH.inviaRichiesta({nome:f.nome.trim(),email:f.email.trim().toLowerCase(),ruolo:"band",messaggio:msg||"Richiesta accesso sala prove"});
        }
        setLoading(false); setStep(2);
      } catch(ex){ setErr({form:ex.message||"Errore. Riprova."}); setLoading(false); }
    })();
  };

  const inpS={width:"100%",padding:"10px 13px",border:"1px solid "+C.border,borderRadius:8,fontSize:13,color:C.text,background:C.bg,fontFamily:"'Open Sans',sans-serif",boxSizing:"border-box"};

  if(step===2) return React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:22,alignItems:"center",textAlign:"center",paddingTop:20}}
    ,React.createElement("div",{style:{width:64,height:64,borderRadius:"50%",background:"rgba(234,88,12,0.1)",border:"2px solid rgba(234,88,12,0.3)",display:"flex",alignItems:"center",justifyContent:"center"}},React.createElement(Ic,{n:"drum",size:28,stroke:C.orange2}))
    ,React.createElement("h2",{style:{fontFamily:"'Oswald',sans-serif",fontSize:24,fontWeight:600}},"Richiesta inviata! 🎸")
    ,React.createElement("p",{style:{fontSize:13,color:C.textMuted,lineHeight:1.7}},"Riceverai un email a ",React.createElement("strong",null,f.email)," quando il tuo account sarà attivato.")
    ,React.createElement("div",{style:{background:"rgba(234,88,12,0.06)",border:"1px solid rgba(234,88,12,0.2)",borderRadius:10,padding:"12px 16px",fontSize:12,color:"#92400e",lineHeight:1.6,maxWidth:320,textAlign:"left"}}
      ,"🥁 Con l'account Sala Prove potrai vedere la disponibilità e prenotare la sala.")
    ,React.createElement("button",{onClick:onBack,style:{padding:"10px 24px",borderRadius:8,background:"transparent",border:"1px solid "+C.border,color:C.textMuted,cursor:"pointer",fontSize:13,fontFamily:"'Open Sans',sans-serif",display:"flex",alignItems:"center",gap:6}},React.createElement(Ic,{n:"left",size:14,stroke:"currentColor"})," Torna al login")
  );

  return React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:16}}
    ,React.createElement("div",null
      ,React.createElement("button",{onClick:onBack,style:{display:"flex",alignItems:"center",gap:6,background:"none",border:"none",cursor:"pointer",color:C.textMuted,fontSize:12,fontFamily:"'Open Sans',sans-serif",marginBottom:12,padding:0}},React.createElement(Ic,{n:"left",size:14,stroke:C.textMuted})," Torna al login")
      ,React.createElement("div",{style:{display:"flex",alignItems:"center",gap:10,marginBottom:4}}
        ,React.createElement("div",{style:{width:38,height:38,borderRadius:10,background:"rgba(234,88,12,0.1)",border:"1px solid rgba(234,88,12,0.2)",display:"flex",alignItems:"center",justifyContent:"center"}},React.createElement(Ic,{n:"drum",size:19,stroke:C.orange2}))
        ,React.createElement("div",null
          ,React.createElement("h1",{style:{fontFamily:"'Oswald',sans-serif",fontSize:22,fontWeight:600,marginBottom:1}},"Prenota Sala Prove")
          ,React.createElement("p",{style:{fontSize:12,color:C.textMuted}},"Registrati — l'accesso sarà approvato dall'admin")
        )
      )
    )
    ,err.form&&React.createElement("div",{style:{background:C.redBg,border:"1px solid "+C.redBorder,borderRadius:8,padding:"9px 12px",fontSize:12,color:C.red}},err.form)
    ,React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:11}}
      ,React.createElement("div",null
        ,React.createElement("label",{style:{fontSize:11,color:C.textMuted,textTransform:"uppercase",letterSpacing:".06em",display:"block",marginBottom:4}},"Nome e cognome *")
        ,React.createElement("input",{value:f.nome,onChange:e=>{set("nome",e.target.value);setErr(p=>({...p,nome:""}));},placeholder:"Es. Mario Rossi",style:inpS})
        ,err.nome&&React.createElement("div",{style:{fontSize:11,color:C.red,marginTop:2}},err.nome)
      )
      ,React.createElement("div",null
        ,React.createElement("label",{style:{fontSize:11,color:C.textMuted,textTransform:"uppercase",letterSpacing:".06em",display:"block",marginBottom:4}},"Email *")
        ,React.createElement("input",{type:"email",value:f.email,onChange:e=>{set("email",e.target.value);setErr(p=>({...p,email:""}));},placeholder:"mario@esempio.it",style:inpS})
        ,err.email&&React.createElement("div",{style:{fontSize:11,color:C.red,marginTop:2}},err.email)
      )
      ,React.createElement("div",{className:"form-2col"}
        ,React.createElement("div",null
          ,React.createElement("label",{style:{fontSize:11,color:C.textMuted,textTransform:"uppercase",letterSpacing:".06em",display:"block",marginBottom:4}},"Nome band")
          ,React.createElement("input",{value:f.nomeBand,onChange:e=>set("nomeBand",e.target.value),placeholder:"Es. The Rockets",style:inpS})
        )
        ,React.createElement("div",null
          ,React.createElement("label",{style:{fontSize:11,color:C.textMuted,textTransform:"uppercase",letterSpacing:".06em",display:"block",marginBottom:4}},"Telefono")
          ,React.createElement("input",{type:"tel",value:f.telefono,onChange:e=>set("telefono",e.target.value),placeholder:"333 1234567",style:inpS})
        )
      )
      ,React.createElement("div",null
        ,React.createElement("label",{style:{fontSize:11,color:C.textMuted,textTransform:"uppercase",letterSpacing:".06em",display:"block",marginBottom:4}},"Note (opzionale)")
        ,React.createElement("textarea",{value:f.messaggio,onChange:e=>set("messaggio",e.target.value),rows:2,placeholder:"Es. Prove settimanali, genere rock...",style:{...inpS,resize:"none"}})
      )
    )
    ,React.createElement("div",{style:{background:"rgba(234,88,12,0.06)",border:"1px solid rgba(234,88,12,0.2)",borderRadius:10,padding:"9px 13px",fontSize:12,color:"#92400e",lineHeight:1.6}},"ℹ️ Dopo l'approvazione riceverai le credenziali via email. Potrai vedere la disponibilità e prenotare la sala.")
    ,React.createElement("button",{onClick:handleInvia,disabled:loading,style:{width:"100%",padding:"12px 0",borderRadius:8,border:"none",background:loading?"rgba(234,88,12,0.5)":C.orange2,color:"#fff",fontSize:14,fontWeight:600,cursor:loading?"not-allowed":"pointer",fontFamily:"'Open Sans',sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}
      ,loading?"Invio in corso…":React.createElement(React.Fragment,null,React.createElement(Ic,{n:"send",size:14,stroke:"#fff"})," Invia richiesta")
    )
  );
};


// ─── FORM RECUPERO PASSWORD ───────────────────────────────────────────────────
const FormRecupero = ({onBack, onCodiceOk, avviso})=>{
  const [email,   setEmail]   = useState("");
  const [loading, setLoading] = useState(false);
  const [sent,    setSent]    = useState(false);
  const [err,     setErr]     = useState("");
  // [FM-AUTH-LINK] verifica con codice a 6 cifre (alternativa al link)
  const [codice,  setCodice]  = useState("");
  const [cLoad,   setCLoad]   = useState(false);
  const [cErr,    setCErr]    = useState("");
  const [rinvio,  setRinvio]  = useState("");

  // [FM-AUTH-LINK] prima era un setTimeout finto: ora invia davvero l'email via Supabase
  const handleInvia=async()=>{
    if(!email.trim()||!/\S+@\S+\.\S+/.test(email)){setErr("Email non valida");return;}
    setLoading(true); setErr("");
    try {
      if(!window.FM_AUTH||!window.FM_AUTH.inviaLinkPassword) throw new Error("Servizio non disponibile, riprova tra poco");
      await window.FM_AUTH.inviaLinkPassword(email);
      setSent(true);
    } catch(e) {
      const m = (e&&e.message)||"";
      // Non riveliamo se l'account esiste: errori "utente non trovato" → stessa schermata di successo
      if(/rate limit|too many|seconds/i.test(m)) setErr("Troppe richieste ravvicinate: attendi qualche minuto e riprova");
      else if(/not found|no user/i.test(m)) setSent(true);
      else setErr(m||"Invio non riuscito, riprova");
    } finally { setLoading(false); }
  };

  const handleRinvia=async()=>{
    setRinvio("…");
    try { await window.FM_AUTH.inviaLinkPassword(email); setRinvio("Email reinviata ✓"); }
    catch(e){ setRinvio(/rate limit|too many|seconds/i.test((e&&e.message)||"")?"Attendi qualche minuto prima di un nuovo invio":"Invio non riuscito"); }
  };

  const handleCodice=async()=>{
    const c=codice.replace(/\D/g,"");
    if(c.length<6){setCErr("Inserisci il codice di 6 cifre ricevuto via email");return;}
    setCLoad(true); setCErr("");
    try {
      await window.FM_AUTH.verificaCodice(email, c);
      if(onCodiceOk) onCodiceOk();
    } catch(e) {
      setCErr("Codice non valido o scaduto. Richiedi una nuova email.");
      setCLoad(false);
    }
  };

  if(sent) return(
    React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:20,alignItems:"center",textAlign:"center",paddingTop:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1078}}
      , React.createElement('div', { style: {width:60,height:60,borderRadius:"50%",background:C.greenBg,border:`2px solid ${C.greenBorder}`,
        display:"flex",alignItems:"center",justifyContent:"center",animation:"fadeUp .4s ease both"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1079}}
        , React.createElement(Ic, { n: "mail", size: 26, stroke: C.green, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1081}})
      )
      , React.createElement('div', { style: {animation:"fadeUp .4s .1s ease both"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1083}}
        , React.createElement('h2', { style: {fontFamily:"'Oswald',sans-serif",fontSize:24,fontWeight:600,marginBottom:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1084}}, "Email inviata" )
        , React.createElement('p', { style: {fontSize:13,color:C.textMuted,lineHeight:1.7}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1085}}, "Se l'account esiste, riceverai le istruzioni"
               , React.createElement('br', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 1086}}), "per reimpostare la password a"    , React.createElement('br', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 1086}})
          , React.createElement('strong', { style: {color:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1087}}, email)
        )
        , React.createElement('p', {style:{fontSize:12,color:C.textMuted,lineHeight:1.6,marginTop:10}},
            "Non la trovi? Controlla Spam / Posta indesiderata (Hotmail, Outlook, Libero). Se l'email contiene un codice a 6 cifre puoi inserirlo qui sotto.")
      )
      // [FM-AUTH-LINK] inserimento codice OTP
      , React.createElement('div', {style:{width:"100%",display:"flex",flexDirection:"column",gap:10,textAlign:"left"}}
        , React.createElement(AuthInput, { label: "Codice dall'email (facoltativo)", type: "text", icon: "lock", value: codice,
            onChange: e=>{setCodice(e.target.value.replace(/\D/g,"").slice(0,10));setCErr("");},
            error: cErr, placeholder: "123456" })
        , React.createElement('button', { className: "btn-gold", onClick: handleCodice, disabled: cLoad,
            style:{width:"100%",padding:"12px 0",borderRadius:12,border:"none",background:cLoad?C.goldDim:C.gold,color:"#ffffff",
              fontSize:14,fontWeight:600,cursor:cLoad?"not-allowed":"pointer",fontFamily:"'Open Sans',sans-serif"}}
          , cLoad?"Verifica in corso…":"Verifica codice")
        , React.createElement('button', { onClick: handleRinvia,
            style:{background:"none",border:"none",color:C.textMuted,fontSize:12,cursor:"pointer",textDecoration:"underline",fontFamily:"'Open Sans',sans-serif"}}
          , rinvio && rinvio!=="…" ? rinvio : (rinvio==="…"?"Invio…":"Non è arrivata? Reinvia l'email"))
      )
      , React.createElement('button', { onClick: onBack,
        style: {padding:"11px 24px",borderRadius:10,background:"transparent",
          border:`1px solid ${C.border}`,color:C.textMuted,cursor:"pointer",
          fontSize:13,fontFamily:"'Open Sans',sans-serif",display:"flex",alignItems:"center",gap:6,
          transition:"all .15s"},
        onMouseEnter: e=>{e.currentTarget.style.borderColor=C.borderHover;e.currentTarget.style.color=C.text;},
        onMouseLeave: e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.textMuted;}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1090}}
        , React.createElement(Ic, { n: "left", size: 14, stroke: "currentColor", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1097}}), "Torna al login"
      )
    )
  );

  return(
    React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:22}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1103}}
      , React.createElement('div', { className: "st1", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1104}}
        , React.createElement('button', { onClick: onBack, style: {display:"flex",alignItems:"center",gap:6,background:"none",
          border:"none",cursor:"pointer",color:C.textMuted,fontSize:12,fontFamily:"'Open Sans',sans-serif",
          marginBottom:16,padding:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1105}}
          , React.createElement(Ic, { n: "left", size: 14, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1108}}), "Torna al login"
        )
        , React.createElement('h1', { style: {fontFamily:"'Oswald',sans-serif",fontSize:28,fontWeight:600,marginBottom:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1110}}, "Password dimenticata?"

        )
        , React.createElement('p', { style: {fontSize:13,color:C.textMuted,lineHeight:1.6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1113}}, "Inserisci la tua email e ti invieremo un link per impostare o reimpostare la password. Vale anche se sei stato approvato ma non hai mai ricevuto l'email di invito."

        )
        , avviso && React.createElement('div', {style:{marginTop:12,background:"rgba(234,88,12,0.06)",border:"1px solid rgba(234,88,12,0.25)",
            borderRadius:10,padding:"9px 13px",fontSize:12,color:"#92400e",lineHeight:1.6}}, avviso)
      )
      , React.createElement('div', { className: "st2", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1117}}
        , React.createElement(AuthInput, { label: "Indirizzo email" , type: "email", icon: "mail", value: email,
          onChange: e=>{setEmail(e.target.value);setErr("");},
          error: err, placeholder: "nome@accademia.it", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1118}})
      )
      , React.createElement('div', { className: "st3", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1122}}
        , React.createElement('button', { className: "btn-gold", onClick: handleInvia, disabled: loading,
          style: {width:"100%",padding:"14px 0",borderRadius:12,border:"none",
            background:loading?C.goldDim:C.gold,color:"#ffffff",fontSize:14,fontWeight:600,
            cursor:loading?"not-allowed":"pointer",fontFamily:"'Open Sans',sans-serif",
            display:"flex",alignItems:"center",justifyContent:"center",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1123}}
          , loading?(
            React.createElement('svg', { width: 18, height: 18, viewBox: "0 0 24 24"   , style: {animation:"spin 1s linear infinite"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 1129}}
              , React.createElement('circle', { cx: "12", cy: "12", r: "10", fill: "none", stroke: "#ffffff", strokeWidth: "2.5", strokeDasharray: "31.4", strokeDashoffset: "7", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1130}})
            )
          ):React.createElement(Ic, { n: "send", size: 14, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 1132}})
          , loading?"Invio in corso…":"Invia link di reset"
        )
      )
    )
  );
};

// ─── APP ─────────────────────────────────────────────────────────────────────


// ════════════════════════════════════════════════════════════════════════════════

// DASHBOARD

// ════════════════════════════════════════════════════════════════════════════════

// ─── COSTANTI ─────────────────────────────────────────────────────────────────
// ─── FORM IMPOSTA PASSWORD (da link invito/reset) ─────────────────────────────
const FormSetPassword = ({onSuccess}) => {
  const [pw1,     setPw1]     = useState("");
  const [pw2,     setPw2]     = useState("");
  const [loading, setLoading] = useState(false);
  const [err,     setErr]     = useState("");
  const [done,    setDone]    = useState(false);

  const handleSave = async () => {
    if (pw1.length < 8) { setErr("La password deve essere di almeno 8 caratteri"); return; }
    if (pw1 !== pw2)    { setErr("Le password non coincidono"); return; }
    setLoading(true); setErr("");
    try {
      const sb = window.supabaseClient;
      const { error } = await sb.auth.updateUser({ password: pw1 });
      if (error) throw error;
      setDone(true);
      setTimeout(() => onSuccess(), 2000);
    } catch(e) {
      setErr(e.message || "Errore durante il salvataggio");
      setLoading(false);
    }
  };

  if (done) return (
    React.createElement('div', {style:{display:"flex",flexDirection:"column",gap:20,alignItems:"center",textAlign:"center",paddingTop:16}}
      , React.createElement('div', {style:{width:60,height:60,borderRadius:"50%",background:C.greenBg,border:`2px solid ${C.greenBorder}`,
          display:"flex",alignItems:"center",justifyContent:"center"}}
        , React.createElement(Ic, {n:"check",size:26,stroke:C.green})
      )
      , React.createElement('div', null
        , React.createElement('h2', {style:{fontFamily:"'Oswald',sans-serif",fontSize:24,fontWeight:600,marginBottom:8}}, "Password impostata!")
        , React.createElement('p', {style:{fontSize:13,color:C.textMuted,lineHeight:1.7}}, "Accesso in corso...")
      )
    )
  );

  return (
    React.createElement('div', {style:{display:"flex",flexDirection:"column",gap:22}}
      , React.createElement('div', null
        , React.createElement('h2', {style:{fontFamily:"'Oswald',sans-serif",fontSize:28,fontWeight:600,marginBottom:6}}, "Imposta la password")
        , React.createElement('p', {style:{fontSize:13,color:C.textMuted,lineHeight:1.6}}, "Scegli una password per accedere al portale.")
      )
      , React.createElement(Input, {label:"Nuova password *", type:"password",
          value:pw1, onChange:e=>{setPw1(e.target.value);setErr("");}})
      , React.createElement(Input, {label:"Conferma password *", type:"password",
          value:pw2, onChange:e=>{setPw2(e.target.value);setErr("");}})
      , err && React.createElement('div', {style:{fontSize:12,color:C.red,background:C.redBg,
          border:`1px solid ${C.redBorder}`,borderRadius:8,padding:"10px 14px"}}, err)
      , React.createElement('button', {onClick:handleSave, disabled:loading,
          style:{padding:"13px",borderRadius:10,background:C.gold,border:"none",
            color:"#ffffff",cursor:loading?"not-allowed":"pointer",fontSize:14,
            fontWeight:600,fontFamily:"'Open Sans',sans-serif",opacity:loading?0.7:1}}
        , loading ? "Salvataggio..." : "Imposta password e accedi"
      )
    )
  );
};


const oggi   = new Date();

// ── Persistenza immediata ordine/visibilità pannelli Dashboard ──────────────
// Prima, il riordino (frecce ▲▼) e i toggle visibilità aggiornavano SOLO lo stato
// React locale (setPanels/onPanels): la scrittura su Supabase avveniva solo come
// effetto collaterale del salvataggio (slegato) in Impostazioni Generali. Se l'utente
// riordinava le card senza mai aprire e salvare quella scheda, l'ordine si perdeva
// al riavvio. Questo helper scrive subito la chiave 'dashboardPanels' in sito_config,
// indipendentemente da dove viene richiamato il riordino (Dashboard o Impostazioni).
window.__FM_PERSIST_PANELS__ = function(newPanels) {
  const sb = window.supabaseClient;
  if (!sb) { console.warn('[FM] __FM_PERSIST_PANELS__: supabaseClient non disponibile'); return; }
  (async () => {
    try {
      const del = await sb.from('sito_config').delete().eq('chiave', 'dashboardPanels');
      if (del && del.error) {
        console.warn('[FM] errore DELETE dashboardPanels:', del.error.message);
        alert('Impossibile salvare l\'ordine: permessi insufficienti sul database (RLS - DELETE su sito_config).\n' + del.error.message);
        return;
      }
      const { error } = await sb.from('sito_config').insert({ chiave: 'dashboardPanels', valore: JSON.stringify(newPanels || {}) });
      if (error) {
        console.warn('[FM] errore INSERT dashboardPanels:', error.message);
        alert('Impossibile salvare l\'ordine: permessi insufficienti sul database (RLS - INSERT su sito_config).\n' + error.message);
        return;
      }
      console.log('[FM] Ordine pannelli salvato su sito_config:', newPanels);
    } catch(e) {
      console.warn('[FM] errore salvataggio ordine pannelli:', e && e.message);
      alert('Errore durante il salvataggio dell\'ordine: ' + (e && e.message));
    }
  })();
};

/* ═══════════════════════════════════════════════════════════════════════════
   COLLEGAMENTO PROFILO UTENTE ↔ RECORD ALLIEVO/DOCENTE
   Il login dell'allievo/docente funziona per ID (profili.allievo_id / docente_id).
   Se l'ID manca, l'app ricade sul confronto per nome, che fallisce appena l'utente
   si registra con un nome diverso da quello in anagrafica (es. "Rossi Mario" vs
   "Mario Rossi", nome del genitore, accenti, secondo nome...).
   fmSuggerisciCollegamento() propone il record giusto all'admin in fase di
   approvazione: email → nome socio → nome (ordine parole/accenti ignorati).
   ═══════════════════════════════════════════════════════════════════════════ */
const fmNormNome = (s) => String(s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9\s]/g, ' ')
  .split(/\s+/).filter(Boolean).sort().join(' ');

const fmSuggerisciCollegamento = (req, students, docenti) => {
  const ruolo = req && req.ruolo;
  const lista = ruolo === 'allievo' ? (students || []) : ruolo === 'docente' ? (docenti || []) : [];
  const vuoto = { id: null, motivo: null, candidati: [] };
  if (!lista.length) return vuoto;
  const nomeDi = r => r.name || r.nome || '';
  const email = String(req.email || '').trim().toLowerCase();
  const criteri = [
    ['email',      r => !!email && String(r.email || '').trim().toLowerCase() === email],
    ['nome socio', r => !!fmNormNome(req.nomeSocio) && fmNormNome(nomeDi(r)) === fmNormNome(req.nomeSocio)],
    ['nome',       r => !!fmNormNome(req.nome) && fmNormNome(nomeDi(r)) === fmNormNome(req.nome)],
  ];
  for (const [motivo, test] of criteri) {
    const trovati = lista.filter(test);
    if (trovati.length === 1) return { id: String(trovati[0].id), ids: [String(trovati[0].id)], motivo, candidati: trovati };
    // Email di famiglia condivisa da più allievi (es. genitore con due figli iscritti):
    // l'email è verificata dall'invito, quindi li proponiamo TUTTI come collegati.
    if (trovati.length > 1 && motivo === 'email' && ruolo === 'allievo')
      return { id: String(trovati[0].id), ids: trovati.map(t => String(t.id)), motivo: 'email di famiglia', candidati: trovati };
    if (trovati.length > 1)  return { id: null, motivo: motivo + ' (più corrispondenze)', candidati: trovati };
  }
  // Nessuna corrispondenza esatta: candidati parziali (almeno un cognome/nome in comune)
  const tok = new Set([fmNormNome(req.nome), fmNormNome(req.nomeSocio)].join(' ').split(' ').filter(t => t.length > 2));
  const parziali = tok.size ? lista.filter(r => fmNormNome(nomeDi(r)).split(' ').some(t => tok.has(t))) : [];
  return { id: null, motivo: null, candidati: parziali.slice(0, 8) };
};

/* Elenco degli allievi collegati a un profilo (genitore con più figli iscritti).
   profili.allievi_ids (jsonb) contiene tutti gli ID; profili.allievo_id è quello ATTIVO,
   usato da tutte le viste per filtrare. Profili vecchi senza allievi_ids → [allievo_id]. */
const fmAllieviIdsDaProfilo = (p) => {
  if (!p) return [];
  let arr = p.allievi_ids;
  if (typeof arr === 'string') { try { arr = JSON.parse(arr); } catch (e) { arr = []; } }
  const out = (Array.isArray(arr) ? arr : []).filter(v => v != null && v !== '').map(String);
  if (p.allievo_id != null && !out.includes(String(p.allievo_id))) out.unshift(String(p.allievo_id));
  return [...new Set(out)];
};

/* ── [FM-DOPPIO-RUOLO] Docente che è anche allievo ───────────────────────────
   Un utente registrato come DOCENTE può essere anche ALLIEVO (studia uno strumento
   o porta i figli a lezione). Il profilo resta ruolo='docente' su Supabase, con in
   più profili.allievi_ids (sé stesso e/o figli). Nell'app l'utente sceglie la
   "modalità" attiva: tutte le viste continuano a ragionare su user.ruolo, quindi
   in modalità allievo l'oggetto utente diventa a tutti gli effetti un allievo
   (ruolo='allievo', allievoId attivo, docenteId=null) e viceversa — nessuna vista
   va riscritta. La scelta resta salvata SOLO su questo dispositivo.
   user.ruoloBase conserva il ruolo reale del profilo ('docente'). */
const FM_MODALITA_KEY = 'fm_modalita_';
const fmPuoEssereAllievo = (u) =>
  !!u && (u.ruoloBase || u.ruolo) === 'docente' && Array.isArray(u.allieviIds) && u.allieviIds.length > 0;
const fmLeggiModalita = (u) => {
  try {
    const raw = localStorage.getItem(FM_MODALITA_KEY + ((u && u.userId) || ''));
    const s = raw ? JSON.parse(raw) : null;
    return (s && (s.modalita === 'allievo' || s.modalita === 'docente')) ? s : null;
  } catch (e) { return null; }
};
const fmSalvaModalita = (u, modalita, allievoId) => {
  try { localStorage.setItem(FM_MODALITA_KEY + ((u && u.userId) || ''), JSON.stringify({ modalita, allievoId: allievoId != null ? String(allievoId) : null })); } catch (e) {}
};
// Restituisce l'utente "effettivo" per la modalità scelta (o quella salvata sul dispositivo).
// Utenti che non sono docenti con allievi collegati tornano invariati.
const fmApplicaModalita = (u, scelta) => {
  if (!u) return u;
  const base = u.ruoloBase || u.ruolo;
  if (base !== 'docente') return u;
  const orig = u._idsOriginali || { docenteId: u.docenteId || null, allievoId: u.allievoId || null };
  const out = { ...u, ruoloBase: base, _idsOriginali: orig };
  if (!fmPuoEssereAllievo(out)) return { ...out, ruolo: 'docente', docenteId: orig.docenteId };
  const ids = out.allieviIds.map(String);
  const s = scelta !== undefined ? scelta : fmLeggiModalita(u);
  if (s && s.modalita === 'allievo') {
    const aid = ids.includes(String(s.allievoId)) ? String(s.allievoId)
              : (orig.allievoId != null && ids.includes(String(orig.allievoId))) ? String(orig.allievoId)
              : ids[0];
    return { ...out, ruolo: 'allievo', allievoId: aid, docenteId: null };
  }
  return { ...out, ruolo: 'docente', docenteId: orig.docenteId, allievoId: null };
};

/* ── [FM-TESTO-FORMATTATO] Testo formattato per Argomento ed Esercizi ────────
   Formattazione "markdown leggero" salvata come TESTO SEMPLICE nelle colonne
   esistenti (lezioni.topic / lezioni.exercises): nessuna migrazione, i testi già
   scritti restano identici. Il rendering crea elementi React (mai innerHTML),
   quindi non c'è rischio di HTML/script iniettato.
     **grassetto**  *corsivo*  __sottolineato__  ~~barrato~~  ==evidenziato==
     righe "- testo" → elenco puntato · righe "1. testo" → elenco numerato    */
const _FM_FMT_BOLD = '\\*\\*(?!\\s)(?:[^\\n]*?[^\\s])?\\*\\*(?!\\*)';
const _FM_FMT_ITAL = '(?<![\\w*])\\*(?![\\s*])(?:[^*\\n]*?[^\\s*])?\\*(?![\\w*])';
const _FM_FMT_RE = new RegExp('(' + _FM_FMT_BOLD + '|__[^\\n]+?__|~~[^\\n]+?~~|==[^\\n]+?==|' + _FM_FMT_ITAL + ')');
const _FM_FMT_TAG = { '**':'strong', '__':'u', '~~':'s', '==':'mark', '*':'em' };
const _fmRigaElenco = (riga) => {
  let m = /^\s*[-•]\s+(.*)$/.exec(riga);
  if (m) return { tipo: 'ul', testo: m[1] };
  m = /^\s*(\d+)[.)]\s+(.*)$/.exec(riga);
  if (m) return { tipo: 'ol', testo: m[2], n: parseInt(m[1], 10) };
  return null;
};
const fmInlineFormattato = (testo, chiave) => {
  const out = [];
  let resto = String(testo == null ? '' : testo), i = 0;
  while (resto) {
    const m = _FM_FMT_RE.exec(resto);
    if (!m) { out.push(resto); break; }
    if (m.index > 0) out.push(resto.slice(0, m.index));
    const tok = m[0];
    const mk = ['**','__','~~','=='].find(k => tok.startsWith(k) && tok.endsWith(k) && tok.length > 4) || '*';
    const inner = tok.slice(mk.length, tok.length - mk.length);
    const tag = _FM_FMT_TAG[mk];
    const st = tag === 'mark' ? { background: 'rgba(250,204,21,.35)', color: 'inherit', padding: '0 2px', borderRadius: 3 } : undefined;
    out.push(React.createElement(tag, { key: (chiave || 'f') + '-' + (i++), style: st }, ...fmInlineFormattato(inner, (chiave || 'f') + '-' + i)));
    resto = resto.slice(m.index + tok.length);
  }
  return out;
};
// Componente di sola lettura: testo formattato (righe, elenchi, stili inline)
const FMTestoFormattato = ({ testo, style, vuoto }) => {
  const s = String(testo == null ? '' : testo);
  if (!s.trim()) return vuoto != null ? React.createElement('div', { style }, vuoto) : null;
  const righe = s.split('\n');
  const blocchi = [];
  righe.forEach((r) => {
    const el = _fmRigaElenco(r);
    const ult = blocchi[blocchi.length - 1];
    if (el && ult && ult.tipo === el.tipo) ult.voci.push(el);
    else if (el) blocchi.push({ tipo: el.tipo, voci: [el] });
    else blocchi.push({ tipo: 'p', testo: r });
  });
  return React.createElement('div', { style: { whiteSpace: 'normal', wordBreak: 'break-word', ...(style || {}) } },
    blocchi.map((b, i) => {
      if (b.tipo === 'p') return b.testo.trim()
        ? React.createElement('div', { key: i }, ...fmInlineFormattato(b.testo, 'p' + i))
        : React.createElement('div', { key: i, style: { height: '0.6em' } });
      return React.createElement(b.tipo, { key: i, start: b.tipo === 'ol' ? (b.voci[0].n || 1) : undefined,
          style: { margin: '2px 0', paddingLeft: 22 } },
        b.voci.map((v, j) => React.createElement('li', { key: j }, ...fmInlineFormattato(v.testo, 'l' + i + '-' + j))));
    }));
};
// Versione "piana" per contesti su una riga (liste, tooltip, messaggi, stampe)
const fmTestoPiano = (testo) => {
  let s = String(testo == null ? '' : testo);
  for (let k = 0; k < 3; k++) {
    s = s.replace(new RegExp(_FM_FMT_BOLD, 'g'), m => m.slice(2, -2)).replace(/__([^\n]+?)__/g, '$1')
         .replace(/~~([^\n]+?)~~/g, '$1').replace(/==([^\n]+?)==/g, '$1')
         .replace(new RegExp(_FM_FMT_ITAL, 'g'), m => m.slice(1, -1));
  }
  return s.split('\n').map(r => { const el = _fmRigaElenco(r); return el ? (el.tipo === 'ul' ? '• ' : el.n + '. ') + el.testo : r; })
          .map(r => r.trim()).filter(Boolean).join(' · ');
};
// Editor con barra di formattazione (textarea + pulsanti + anteprima)
const FMEditorTesto = ({ label, value, onChange, onBlur, placeholder, rows, borderColor, background, labelStyle }) => {
  const ref = React.useRef(null);
  const [anteprima, setAnteprima] = React.useState(false);
  const val = String(value == null ? '' : value);
  const bc = borderColor || C.border;
  const applica = (nuovo, selA, selB) => {
    onChange(nuovo);
    requestAnimationFrame(() => {
      const ta = ref.current; if (!ta) return;
      ta.focus();
      try { ta.setSelectionRange(selA, selB); } catch (e) {}
    });
  };
  const avvolgi = (mk) => {
    const ta = ref.current; if (!ta) return;
    const a = ta.selectionStart, b = ta.selectionEnd;
    const prima = val.slice(0, a), sel = val.slice(a, b), dopo = val.slice(b);
    // già formattato → rimuove la formattazione (toggle)
    if (prima.endsWith(mk) && dopo.startsWith(mk) && !(mk === '*' && (prima.endsWith('**') || dopo.startsWith('**')))) {
      return applica(prima.slice(0, -mk.length) + sel + dopo.slice(mk.length), a - mk.length, b - mk.length);
    }
    if (sel.length > 2 * mk.length && sel.startsWith(mk) && sel.endsWith(mk)) {
      const inner = sel.slice(mk.length, sel.length - mk.length);
      return applica(prima + inner + dopo, a, a + inner.length);
    }
    // gli spazi ai bordi della selezione restano fuori dai simboli
    const lead = sel.match(/^\s*/)[0], trail = sel.slice(lead.length).match(/\s*$/)[0];
    const core = sel.slice(lead.length, sel.length - trail.length);
    const nuovo = prima + lead + mk + core + mk + trail + dopo;
    const ini = a + lead.length + mk.length;
    applica(nuovo, ini, ini + core.length);
  };
  const elenco = (tipo) => {
    const ta = ref.current; if (!ta) return;
    const a = ta.selectionStart, b = ta.selectionEnd;
    const iniRiga = val.lastIndexOf('\n', a - 1) + 1;
    let fineRiga = val.indexOf('\n', b); if (fineRiga < 0) fineRiga = val.length;
    const righe = val.slice(iniRiga, fineRiga).split('\n');
    const tutteGia = righe.every(r => { const el = _fmRigaElenco(r); return el && el.tipo === tipo; });
    const nuove = righe.map((r, i) => {
      const el = _fmRigaElenco(r);
      const base = el ? el.testo : r;
      if (tutteGia) return base;
      return (tipo === 'ul' ? '- ' : (i + 1) + '. ') + base;
    });
    const blocco = nuove.join('\n');
    applica(val.slice(0, iniRiga) + blocco + val.slice(fineRiga), iniRiga + blocco.length, iniRiga + blocco.length);
  };
  const onKeyDown = (e) => {
    const k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (k === 'b' || k === 'i' || k === 'u')) {
      e.preventDefault(); avvolgi(k === 'b' ? '**' : k === 'i' ? '*' : '__'); return;
    }
    // Invio dentro un elenco: continua l'elenco (o lo chiude se la voce è vuota)
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      const ta = e.target, a = ta.selectionStart;
      if (a !== ta.selectionEnd) return;
      const iniRiga = val.lastIndexOf('\n', a - 1) + 1;
      const riga = val.slice(iniRiga, a);
      const el = _fmRigaElenco(riga + 'x');
      if (!el) return;
      e.preventDefault();
      if (!el.testo.replace(/x$/, '').trim()) {
        return applica(val.slice(0, iniRiga) + val.slice(a), iniRiga, iniRiga);
      }
      const pref = '\n' + (el.tipo === 'ul' ? '- ' : (el.n + 1) + '. ');
      applica(val.slice(0, a) + pref + val.slice(a), a + pref.length, a + pref.length);
    }
  };
  const btn = (key, contenuto, titolo, azione, extraStyle) => React.createElement('button', {
    key, type: 'button', title: titolo, disabled: anteprima && key !== 'prev',
    onPointerDown: e => e.preventDefault(), onMouseDown: e => e.preventDefault(),
    onClick: azione,
    style: { minWidth: 28, height: 26, padding: '0 7px', borderRadius: 6, border: `1px solid ${key === 'prev' && anteprima ? C.gold : 'transparent'}`,
      background: key === 'prev' && anteprima ? C.goldBg : 'transparent', color: key === 'prev' && anteprima ? C.gold : C.textMuted,
      cursor: anteprima && key !== 'prev' ? 'default' : 'pointer', opacity: anteprima && key !== 'prev' ? .35 : 1,
      fontSize: 13, fontFamily: "'Open Sans',sans-serif", lineHeight: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', ...(extraStyle || {}) }
  }, contenuto);
  const sep = (k) => React.createElement('span', { key: k, style: { width: 1, height: 16, background: C.border, margin: '0 3px', flexShrink: 0 } });
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } }
    , label && React.createElement('label', { style: { fontSize: 12, color: C.textMuted, letterSpacing: '0.06em', textTransform: 'uppercase', ...(labelStyle || {}) } }, label)
    , React.createElement('div', { style: { border: `1px solid ${bc}`, borderRadius: 7, background: background || 'rgba(255,255,255,0.08)', overflow: 'hidden' } }
      , React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 2, padding: '3px 5px', borderBottom: `1px solid ${bc}`, overflowX: 'auto', whiteSpace: 'nowrap' } }
        , btn('b', React.createElement('strong', null, 'B'), 'Grassetto (Ctrl+B)', () => avvolgi('**'))
        , btn('i', React.createElement('em', { style: { fontFamily: 'Georgia,serif' } }, 'I'), 'Corsivo (Ctrl+I)', () => avvolgi('*'))
        , btn('u', React.createElement('u', null, 'U'), 'Sottolineato (Ctrl+U)', () => avvolgi('__'))
        , btn('s', React.createElement('s', null, 'S'), 'Barrato', () => avvolgi('~~'))
        , btn('h', React.createElement('span', { style: { background: 'rgba(250,204,21,.45)', padding: '0 3px', borderRadius: 2, color: C.text } }, 'A'), 'Evidenziato', () => avvolgi('=='))
        , sep('s1')
        , btn('ul', '• ≡', 'Elenco puntato', () => elenco('ul'))
        , btn('ol', '1. ≡', 'Elenco numerato', () => elenco('ol'))
        , React.createElement('span', { key: 'sp', style: { flex: 1 } })
        , btn('prev', anteprima ? '✎ Modifica' : '👁 Anteprima', anteprima ? 'Torna alla modifica' : 'Mostra il testo formattato', () => {
            if (!anteprima && onBlur) onBlur(); // salva prima di nascondere la casella
            setAnteprima(p => !p);
          }, { fontSize: 11 })
      )
      , anteprima
        ? React.createElement(FMTestoFormattato, { testo: val, vuoto: 'Nessun testo',
            style: { padding: '8px 10px', minHeight: (rows || 3) * 21, fontSize: 13, color: val.trim() ? C.text : C.textDim, lineHeight: 1.6 } })
        : React.createElement('textarea', { ref, value: val, rows: rows || 3, placeholder,
            onChange: e => onChange(e.target.value), onBlur, onKeyDown,
            style: { display: 'block', width: '100%', boxSizing: 'border-box', padding: '8px 10px', border: 'none', background: 'transparent',
              color: C.text, fontSize: 13, fontFamily: "'Open Sans',sans-serif", outline: 'none', resize: 'vertical', lineHeight: 1.5 } })
    )
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// [FM-FILE-UNIVERSALI] Helper condivisi per i file universali dei brani
// (usati dal modale "Modifica brano" e dalla scheda di visualizzazione in Repertorio)
// ═══════════════════════════════════════════════════════════════════════════════
// Nome file sicuro per Supabase Storage (niente accenti, spazi, parentesi, ecc.)
const fmSafeStorageName = (n) => String(n||'file').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9._-]+/g,'_').replace(/^_+|_+$/g,'') || 'file';
// Dimensione leggibile (KB/MB); stringa vuota se sconosciuta
const fmFmtFileSize = (b) => (b==null||b==='') ? '' : (b < 1024*1024 ? Math.max(1,Math.round(b/1024))+' KB' : (b/1024/1024).toFixed(1)+' MB');
// Carica uno o più file (QUALSIASI estensione) nel bucket "allegati", cartella brani/universali/.
// Non tocca il database: restituisce { ok:[oggetti file pronti da salvare], ko:['nome (motivo)'], fatal?:'messaggio' }
const fmUploadFileUniversali = async (fileList) => {
  const files = Array.from(fileList||[]);
  const ok = [], ko = [];
  if (!files.length) return { ok, ko };
  const sb = window.supabaseClient;
  if (!sb) return { ok, ko, fatal: 'Connessione a Supabase non disponibile: impossibile caricare i file' };
  for (const file of files) {
    const path = `brani/universali/${Date.now()}_${Math.random().toString(36).slice(2,6)}_${fmSafeStorageName(file.name)}`;
    try {
      const { error } = await sb.storage.from('allegati').upload(path, file, { upsert: true, contentType: file.type || 'application/octet-stream' });
      if (error) throw error;
      const { data: u } = sb.storage.from('allegati').getPublicUrl(path);
      ok.push({ id:'fu_'+Date.now()+'_'+Math.random().toString(36).slice(2,6), fileName:file.name, fileUrl:(u&&u.publicUrl)||null, fileType:file.type||'', size:file.size, storagePath:path });
    } catch(er) { ko.push(file.name+' ('+((er&&er.message)||'errore')+')'); }
  }
  return { ok, ko };
};

// [FM-DOCENTE-COLLETTIVO] Restituisce il corso COLLETTIVO dell'allievo (s.complementaryCourse) se il docente
// indicato lo insegna (corso.docenti contiene il suo id), altrimenti null. Serve a far risultare al docente
// anche gli allievi iscritti solo a un collettivo (es. corso "obbligatorio" senza corso individuale),
// per i quali s.teacher / s.extraTeachers sono vuoti. Vale SOLO per i collettivi con categoria 'obbligatorio'.
const fmCorsoCollettivoDelDocente = (s, docenteId, courses) => {
  if (!s || !s.complementaryCourse || docenteId == null || docenteId === '') return null;
  const list = courses || (typeof window !== 'undefined' && window.__FM_DATA__ && window.__FM_DATA__.courses) || [];
  const c = list.find(x => String(x.id) === String(s.complementaryCourse));
  if (!c || c.type !== 'collettivo') return null;
  // Solo i collettivi OBBLIGATORI sono il "corso principale" dell'allievo e lo assegnano al docente;
  // i collettivi complementari (es. Musica d'insieme, ~40 iscritti) NON entrano nel conteggio allievi del docente.
  if (c.categoria !== 'obbligatorio') return null;
  return (c.docenti || []).map(String).includes(String(docenteId)) ? c : null;
};
