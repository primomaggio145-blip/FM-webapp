var _jsxFileName = ""; function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }// React hooks are available globally via window.React when loaded via CDN
// ─── DATI DOCENTI ESTESI ──────────────────────────────────────────────────────
const INIT_DOCENTI_EXT = [
  { id:"d1", corsi:["c1","c3","c7","c8","c10"], nome:"Prof. Marco Rossi",   teacherKey:"Prof. Rossi",   email:"m.rossi@accademia.it",    phone:"338 1122334", strumenti:"Pianoforte · Violino",   bio:"Diplomato al Conservatorio di Milano. 15 anni di esperienza.", tariffaOra:35, contratto:"Tempo indeterminato", dataInizio:"2015-09-01", colore:C.gold    },
  { id:"d2", corsi:["c2","c4","c7","c10"], nome:"Prof. Luca Bianchi",  teacherKey:"Prof. Bianchi", email:"l.bianchi@accademia.it",  phone:"347 5566778", strumenti:"Chitarra · Flauto",      bio:"Specializzato in musica moderna e jazz. Masterclass annuali.", tariffaOra:35, contratto:"Tempo determinato",    dataInizio:"2018-01-15", colore:C.teal    },
  { id:"d3", corsi:["c5","c8","c10"], nome:"Prof. Mario Verde",   teacherKey:"Prof. Verde",   email:"m.verde@accademia.it",    phone:"333 9988776", strumenti:"Batteria · Percussioni", bio:"Batterista professionista, collabora con diverse orchestre.",   tariffaOra:35, contratto:"Collaborazione",        dataInizio:"2020-03-01", colore:C.blue    },
  { id:"d4", corsi:["c9","c10"], nome:"Prof.ssa Lia Marino", teacherKey:"Prof. Marino",  email:"l.marino@accademia.it",   phone:"366 3344556", strumenti:"Canto · Solfeggio",      bio:"Soprano lirico, docente di tecnica vocale e teoria musicale.",  tariffaOra:35, contratto:"Tempo indeterminato", dataInizio:"2017-09-01", colore:C.purple  },
];

// ─── BILANCIO DOCENTI (tab "Bilancio" nella lista Docenti, solo admin) ─────────
// Funzioni PURE (nessun hook/stato) → testabili isolatamente.
// Le quote mensili (tabella quote, categoria "quota") NON registrano il corso: se un
// allievo segue più corsi individuali con docenti diversi, la sua quota viene
// ripartita in parti uguali tra i corsi (es. 2 corsi → 1/2 a ciascun docente).
const fmNumCorsiIndividuali = (s) => {
  let n = (s && s.instrument && s.teacher) ? 1 : 0;
  if (s && s.extraTeachers && typeof s.extraTeachers === 'object') {
    const attivi = new Set(s.extraInstruments || []);
    Object.entries(s.extraTeachers).forEach(([corso, t]) => { if (corso && t && attivi.has(corso)) n++; });
  }
  return n;
};
// Nel resoconto si distinguono SOLO "Contanti" e "PayPal / Satispay": ogni altro metodo
// (bonifico, carta/POS, assegno, …) confluisce in un unico gruppo "BANCA".
const FM_ORDINE_METODI = ['Contanti', 'PayPal / Satispay', 'BANCA', 'Compensazione', 'Da definire'];
const fmNormMetodo = (m) => {
  const t = String(m || '').trim().toLowerCase();
  if (t.includes('compensaz')) return 'Compensazione'; // [FM-COMPENSAZIONE-DOCENTE] non è un incasso di cassa
  if (t.includes('contant')) return 'Contanti';
  if (t.includes('paypal') || t.includes('satispay')) return 'PayPal / Satispay';
  return 'BANCA';
};
const fmOrdinaMetodi = (obj) => Object.entries(obj || {}).sort((a, b) => {
  const ia = FM_ORDINE_METODI.indexOf(a[0]), ib = FM_ORDINE_METODI.indexOf(b[0]);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
});
// Lezione INDIVIDUALE attribuita a un allievo: per ID, oppure per nome ESATTO se la
// lezione non ha studentId (niente match parziale: "Anna" non deve prendere "Annalisa").
const fmLezioneDiAllievo = (l, s) => {
  if (!l || l.tipo === 'collettivo') return false;
  if (l.studentId != null && l.studentId !== '') return String(l.studentId) === String(s.id);
  const ln = String(l.student || l.contactName || '').trim().toLowerCase();
  return !!ln && ln === String(s.name || '').trim().toLowerCase();
};
// Tipo di un pagamento al docente (spesa con docenteId):
//  'acconto'  → anticipo sul compenso del mese
//  'extra'    → competenza aggiuntiva (bonus, rimborso…): AUMENTA quanto spetta al docente
//  'compenso' → pagamento del compenso mensile delle lezioni
// I record registrati prima del campo is_extra (isExtra null) sono classificati dalla
// descrizione: quella automatica del modulo spese inizia con "Compenso…".
const fmTipoVoceDocente = (s) => {
  if (!s) return 'compenso';
  if (s.isAcconto) return 'acconto';
  if (s.isExtra === true) return 'extra';
  if (s.isExtra === false) return 'compenso';
  return /^\s*compenso/i.test(String(s.desc || s.descrizione || '')) ? 'compenso' : 'extra';
};
// [FM-DASH-COMPENSO-ALLINEATO] Altre competenze del docente = extra/rimborsi/bonus MENO gli acconti. Il pagamento del compenso
// mensile NON è una competenza aggiuntiva (altrimenti verrebbe contato due volte). Regola unica: usata dalla scheda Docenti
// (totaleAltreCompetenzeMese) e dalla Dashboard del docente.
const fmIsAltraCompetenza = (s) => !!s && fmTipoVoceDocente(s) !== 'compenso';
const fmValoreAltraCompetenza = (s) => s.isAcconto ? -(Number(s.importo)||0) : (Number(s.importo)||0);
const fmQuotaDiAllievo = (q, s) => {
  const qid = q.studentId != null && q.studentId !== '' ? String(q.studentId) : null;
  if (qid) return qid === String(s.id);
  return !!(q.studentName && s.name && q.studentName.trim().toLowerCase() === s.name.trim().toLowerCase());
};
// allieviD: output di allievi(d) (ogni allievo ha _corsiConDocente)
// entrate: quote/entrate (mese 1-12); compensoLezioni: n.lezioni × tariffa del mese
// versati: TUTTE le spese con docenteId del mese (compensi, acconti, extra) = già versato al docente
// extraVoci: (compatibilità) usato solo se versati non è passato
// lezioni: lezioni del docente nel mese che contano per il compenso (output di lezioniMese)
// docente: record del docente → importo di ogni lezione da fmImportoLezione ([FM-COMPENSO-A-ORE]: prove concerto e convocazioni a ore)
// compensazione: quote da allievo del docente stesso (o dei figli) trattenute dal compenso
// (output .totale di fmCalcCompensazioneMese) — riduce quanto resta da versare.
const fmCalcBilancioDocente = ({ allieviD, entrate, m, y, compensoLezioni, extraVoci, lezioni, docente, versati, compensazione }) => {
  const impLez = (arr) => fmCompensoLezioni(arr, docente).tot;
  const lezArr = Array.isArray(lezioni) ? lezioni : null;
  const lezAttribuite = new Set();
  const quoteMese = (entrate || []).filter(e => e && (e.categoria || 'quota') === 'quota'
    && Number(e.mese) === Number(m) && Number(e.anno) === Number(y));
  const righe = [];
  (allieviD || []).forEach(s => {
    // [FM-DOCENTE-COLLETTIVO] allievo che con questo docente ha SOLO un collettivo ma ha corsi individuali con altri docenti:
    // la sua quota è già ripartita tra i docenti dei corsi individuali → qui non va contata di nuovo.
    if (s._soloCollettivoDoc && fmNumCorsiIndividuali(s) > 0) return;
    const nDoc = (s._nCorsiIndDoc != null ? s._nCorsiIndDoc : (s._corsiConDocente || []).length) || 1;
    const nTot = Math.max(fmNumCorsiIndividuali(s), nDoc);
    const quotaParte = nDoc / nTot;
    const qs = quoteMese.filter(q => fmQuotaDiAllievo(q, s));
    const attivo = (s.status || 'attivo') === 'attivo';
    const lezS = lezArr ? lezArr.filter(l => !lezAttribuite.has(l) && fmLezioneDiAllievo(l, s)) : [];
    lezS.forEach(l => lezAttribuite.add(l));
    if (!attivo && qs.length === 0 && lezS.length === 0) return; // inattivo, nessuna quota né lezione → non mostrare
    const pagate = qs.filter(q => q.stato === 'pagato');
    const pagatoTot = pagate.reduce((t, q) => t + (Number(q.importo) || 0), 0);
    const metodi = {};
    pagate.forEach(q => { const k = fmNormMetodo(q.metodo); metodi[k] = (metodi[k] || 0) + (Number(q.importo) || 0) * quotaParte; });
    const stato = pagate.length > 0 ? 'pagato' : (qs.some(q => q.stato === 'ritardo') ? 'ritardo' : 'attesa');
    const previsto = attivo ? (Number(s.monthlyFee) || 0) * quotaParte : 0;
    // Metodo con cui pagare al docente le lezioni di questo allievo = metodo con cui
    // l'allievo ha pagato (gruppo prevalente se ha pagato con più metodi).
    // [FM-COMPENSAZIONE-DOCENTE] una quota compensata non porta denaro in cassa: il docente
    // dell'allievo va pagato comunque con un metodo reale → si esclude 'Compensazione'.
    const metodiReali = Object.entries(metodi).filter(([k]) => k !== 'Compensazione');
    // [FM-BILANCIO-BANCA] Se il metodo non si può ricavare (quota non pagata, oppure saldata solo
    // tramite compensazione) le lezioni NON restano "Da definire": vanno su BANCA (pagamento
    // tracciato) e vengono segnalate con un alert che ne riporta l'importo.
    const motivoDaDefinire = stato !== 'pagato' ? 'quota non pagata'
      : (metodiReali.length ? null : 'quota compensata');
    const metodoDocente = motivoDaDefinire ? 'BANCA'
      : metodiReali.sort((p, q) => q[1] - p[1])[0][0];
    righe.push({
      s, corsi: s._corsiConDocente || [], quotaParte, nTot, stato,
      nLez: lezS.length, compLez: impLez(lezS), formulaLez: fmFormulaCompenso(lezS, docente), metodoDocente,
      daDefinire: !!motivoDaDefinire, motivoDaDefinire,
      pagatoTot, pagatoQuota: pagatoTot * quotaParte, previsto,
      daIncassare: stato === 'pagato' ? 0 : previsto,
      metodi, metodiLabel: Object.keys(metodi).join(' + '),
      data: pagate.map(q => q.dataPagamento || q.data).filter(Boolean).sort().pop() || '',
    });
  });
  righe.sort((a, b) => (a.s.name || '').localeCompare(b.s.name || ''));
  const incassato   = righe.reduce((t, r) => t + r.pagatoQuota, 0);
  const daIncassare = righe.reduce((t, r) => t + r.daIncassare, 0);
  const metodiTot = {};
  righe.forEach(r => Object.entries(r.metodi).forEach(([k, v]) => { metodiTot[k] = (metodiTot[k] || 0) + v; }));
  // Da pagare al docente per metodo (solo lezioni individuali attribuite agli allievi)
  const pagaDocentePerMetodo = {};
  righe.forEach(r => { if (r.compLez > 0) pagaDocentePerMetodo[r.metodoDocente] = (pagaDocentePerMetodo[r.metodoDocente] || 0) + r.compLez; });
  // [FM-BILANCIO-BANCA] parte di BANCA attribuita d'ufficio (metodo non ricavabile dalla quota)
  const pagaDocenteDaDefinire = righe.reduce((t, r) => t + (r.daDefinire && r.compLez > 0 ? r.compLez : 0), 0);
  // Lezioni non attribuibili a un allievo in elenco (collettive, allievi di altri anni, ecc.)
  const lezNonAttrArr = lezArr ? lezArr.filter(l => !lezAttribuite.has(l)) : [];
  const lezNonAttribuite = lezNonAttrArr.length;
  const compLezNonAttribuite = impLez(lezNonAttrArr);
  const voci = Array.isArray(versati) ? versati : (extraVoci || []);
  const sommaTipo = (t) => voci.filter(v => fmTipoVoceDocente(v) === t).reduce((a, v) => a + (Number(v.importo) || 0), 0);
  const extra   = sommaTipo('extra');
  const acconti = sommaTipo('acconto');
  // Già versato al docente nel mese (compensi + acconti + extra), per metodo e per tipo
  const versatiList = Array.isArray(versati) ? versati.slice().sort((p, q) => String(p.data || '').localeCompare(String(q.data || ''))) : [];
  const versato = versatiList.reduce((a, v) => a + (Number(v.importo) || 0), 0);
  const versatoPerMetodo = {};
  versatiList.forEach(v => { const k = fmNormMetodo(v.metodo); versatoPerMetodo[k] = (versatoPerMetodo[k] || 0) + (Number(v.importo) || 0); });
  const versatoPerTipo = { compenso: sommaTipo('compenso'), acconto: acconti, extra };
  // Costo del docente per la scuola nel mese = lezioni × tariffa + extra.
  // Gli acconti sono una PARTE già anticipata di questo importo (non un costo in più).
  const compLezTot = lezArr ? impLez(lezArr) : (Number(compensoLezioni) || 0);
  const compenso = compLezTot + extra;
  return {
    righe, incassato, daIncassare, metodiTot, compensoLezioni: compLezTot,
    pagaDocentePerMetodo, pagaDocenteDaDefinire, lezNonAttribuite, compLezNonAttribuite,
    extra, acconti, compenso, saldo: incassato - compenso,
    saldoPrevisto: incassato + daIncassare - compenso,
    versatiList, versato, versatoPerMetodo, versatoPerTipo,
    // [FM-COMPENSAZIONE-DOCENTE] quote da allievo trattenute dal compenso
    compensazione: Number(compensazione) || 0,
    // [FM-EXTRA-SOMMATI] Gli extra sono già SOMMATI nel compenso (come in scheda docente → compenso):
    // dal dovuto si detraggono solo compensi già pagati e acconti, NON gli extra.
    versatoDetratto: versato - extra,
    // Quanto resta da versare al docente (negativo = versato più del dovuto)
    daVersare: compenso - (versato - extra) - (Number(compensazione) || 0),
    // Saldo di cassa = incassato − già versato (quanto resta oggi in cassa per questo docente)
    saldoCassa: incassato - versato,
  };
};

/* ═══════════════════════════════════════════════════════════════════════════
   [FM-COMPENSAZIONE-DOCENTE] Docente che è anche allievo (sé stesso e/o figli)
   Le quote mensili di questi allievi si COMPENSANO col compenso del docente:
   netto da versare = compenso (lezioni × tariffa + extra − acconti) − compensazione.
   Allievi compensati di un docente:
     • 'se_stesso' → studenti.docente_id = docente (scheda allievo → "È anche docente")
     • 'collegato' → profili.allievi_ids del profilo docente (Utenti → "Anche allievo": figli)
   Stato della quota di un mese, per ciascun allievo:
     • registrata    → c'è una quota col metodo "Compensazione…": vale il suo importo
     • pagata/esonero→ quota già saldata in altro modo: niente da compensare
     • da_registrare → quota dovuta e non ancora registrata: vale la quota mensile
     • non_dovuta    → mese futuro, fuori dai mesi di lezione, prima dell'iscrizione,
                       allievo non attivo o quota mensile a 0
   ═══════════════════════════════════════════════════════════════════════════ */
const FM_METODO_COMPENSAZIONE = 'Compensazione compenso docente';
const fmIsCompensazione = (m) => /compensaz/i.test(String(m || ''));
const fmMeseKey = (y, m) => Number(y) * 12 + (Number(m) - 1);

// links: righe dell'RPC fm_allievi_compensazione (normalizzate) oppure null se non disponibile.
const fmAllieviCompensazione = ({ docenteId, students, links }) => {
  if (docenteId == null || docenteId === '') return [];
  const did = String(docenteId);
  const out = new Map();
  const locale = (id) => (students || []).find(x => String(x.id) === String(id)) || null;
  (links || []).forEach(r => {
    if (!r || String(r.docenteId) !== did) return;
    const s = locale(r.studenteId);
    out.set(String(r.studenteId), {
      id: String(r.studenteId),
      name: (s && (s.name || s.nome)) || r.nome || '',
      monthlyFee: s ? (Number(s.monthlyFee) || 0) : (Number(r.monthlyFee) || 0),
      status: (s && s.status) || r.status || 'attivo',
      enrollDate: (s && s.enrollDate) || r.enrollDate || '',
      relazione: r.relazione === 'se_stesso' ? 'se_stesso' : 'collegato',
      quote: Array.isArray(r.quote) ? r.quote : [],
    });
  });
  // Collegamento appena salvato in scheda allievo (l'RPC potrebbe non averlo ancora)
  (students || []).forEach(s => {
    if (!s || s.docenteId == null || s.docenteId === '' || String(s.docenteId) !== did) return;
    const k = String(s.id);
    if (out.has(k)) { out.get(k).relazione = 'se_stesso'; return; }
    out.set(k, { id: k, name: s.name || s.nome || '', monthlyFee: Number(s.monthlyFee) || 0,
      status: s.status || 'attivo', enrollDate: s.enrollDate || '', relazione: 'se_stesso', quote: [] });
  });
  return [...out.values()].sort((a, b) =>
    (a.relazione === b.relazione ? 0 : a.relazione === 'se_stesso' ? -1 : 1) || String(a.name).localeCompare(String(b.name)));
};

// allievi: output di fmAllieviCompensazione · entrate: quote locali (mese 1-12)
// mesiAttivi: mesi di lezione dell'a.s. (0-11, come anni_scolastici.mesi_attivi) — opzionale
// soloEntrateLocali: true per l'admin (vede tutte le quote: lo stato locale è il più aggiornato)
const fmCalcCompensazioneMese = ({ allievi, entrate, m, y, oggi, mesiAttivi, soloEntrateLocali }) => {
  const k = fmMeseKey(y, m);
  const now = oggi instanceof Date ? oggi : new Date(oggi || Date.now());
  const kNow = fmMeseKey(now.getFullYear(), now.getMonth() + 1);
  const meseDiLezione = !Array.isArray(mesiAttivi) || mesiAttivi.length === 0
    || mesiAttivi.map(Number).includes(Number(m) - 1);
  const somma = (arr) => arr.reduce((t, q) => t + (Number(q.importo) || 0), 0);
  const righe = (allievi || []).map(a => {
    const perId = new Map();
    if (!soloEntrateLocali) (a.quote || []).forEach(q => { if (q && q.id != null) perId.set(String(q.id), { ...q, studentId: a.id }); });
    (entrate || []).forEach(q => {
      if (q && q.id != null && fmQuotaDiAllievo(q, { id: a.id, name: a.name })) perId.set(String(q.id), q);
    });
    const qm = [...perId.values()].filter(q => (q.categoria || 'quota') === 'quota'
      && Number(q.mese) === Number(m) && Number(q.anno) === Number(y));
    const comp = qm.filter(q => fmIsCompensazione(q.metodo));
    if (comp.length) return { a, stato: 'registrata', importo: somma(comp), quote: comp };
    if (qm.some(q => q.agevolazione === 'esonero')) return { a, stato: 'esonero', importo: 0, quote: qm };
    if (qm.length) return { a, stato: 'pagata', importo: 0, quote: qm };
    const [ey, em] = String(a.enrollDate || '').split('-').map(Number);
    const kEnroll = (ey && em) ? fmMeseKey(ey, em) : null;
    const dovuta = (a.status || 'attivo') === 'attivo' && k <= kNow && meseDiLezione
      && (kEnroll == null || k >= kEnroll) && (Number(a.monthlyFee) || 0) > 0;
    return dovuta
      ? { a, stato: 'da_registrare', importo: Number(a.monthlyFee) || 0, quote: [] }
      : { a, stato: 'non_dovuta', importo: 0, quote: [] };
  });
  const registrata = righe.filter(r => r.stato === 'registrata').reduce((t, r) => t + r.importo, 0);
  const daRegistrare = righe.filter(r => r.stato === 'da_registrare').reduce((t, r) => t + r.importo, 0);
  return { righe, registrata, daRegistrare, totale: registrata + daRegistrare };
};

// Quote da creare in Contabilità per le compensazioni ancora da registrare di un mese.
const fmQuoteCompensazioneDaRegistrare = ({ calc, docente, m, y, oggiISO, nuovoId }) => {
  const MESI = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
  const data = oggiISO || new Date().toISOString().slice(0, 10);
  return ((calc && calc.righe) || []).filter(r => r.stato === 'da_registrare' && r.importo > 0).map(r => ({
    id: nuovoId(), categoria: 'quota', studentId: r.a.id, studentName: r.a.name,
    importo: r.importo, mese: Number(m), anno: Number(y), stato: 'pagato',
    metodo: FM_METODO_COMPENSAZIONE, data, dataPagamento: data,
    desc: `Quota ${MESI[Number(m) - 1]} ${y} — compensata con il compenso di ${(docente && docente.nome) || 'docente'}`,
    note: 'Compensazione automatica (docente anche allievo)',
    numRicevuta: '', noRicevuta: true,
  }));
};

/* ═══════════════════════════════════════════════════════════════════════════
   [FM-RIPARTIZIONE-COMPENSO] Ripartizione del compenso del mese (Docenti → Bilancio)
   Parte alta (automatica, non modificabile):
       Compenso dovuto (lezioni × tariffa + extra)
     − acconti già versati
     − compensi ed extra già versati nel mese
     − compensazione quote allievo (sé stesso / figli)
     = DA VERSARE (uguale al resoconto)
   Parte bassa (inserita dall'admin): compenso in contanti + compenso tracciato.
   La loro somma deve essere UGUALE al Da versare: così non si può versare il lordo.
   ═══════════════════════════════════════════════════════════════════════════ */
const fmArrot2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmNumeroIT = (v) => {
  if (v === null || v === undefined) return 0;
  const t = String(v).trim().replace(/\s|€/g, '');
  if (!t) return 0;
  // "1.234,50" → 1234.50 · "87,5" → 87.5 · "87.5" → 87.5
  const n = Number(/,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t);
  return isFinite(n) ? n : 0;
};
const fmCalcRipartizioneCompenso = ({ b, contanti, tracciato }) => {
  const dovuto = Number(b && b.compenso) || 0;                 // lezioni × tariffa + extra
  const acconti = Number(b && b.acconti) || 0;
  // [FM-EXTRA-SOMMATI] solo i compensi già pagati: gli extra sono nel dovuto e non si detraggono
  const altriVersati = (Number(b && b.versato) || 0) - acconti - (Number(b && b.extra) || 0);
  const compensazione = Number(b && b.compensazione) || 0;
  const calcolo = [
    { k: 'dovuto',        label: 'Compenso dovuto (lezioni + extra)',                 segno: 1,  importo: dovuto, sempre: true },
    { k: 'acconti',       label: 'Acconti già versati',             segno: -1, importo: acconti },
    { k: 'altriVersati',  label: 'Compensi già versati',   segno: -1, importo: altriVersati },
    { k: 'compensazione', label: 'Compensazione quote allievo',     segno: -1, importo: compensazione },
  ];
  const daVersare = fmArrot2(b && b.daVersare);
  const c = fmNumeroIT(contanti), t = fmNumeroIT(tracciato);
  const ripartito = fmArrot2(c + t);
  const differenza = fmArrot2(ripartito - daVersare);
  return {
    calcolo, dovuto: fmArrot2(dovuto), daVersare,
    // controllo interno: la parte alta deve tornare col Da versare del resoconto
    daVersareCalcolato: fmArrot2(calcolo.reduce((tot, v) => tot + v.segno * v.importo, 0)),
    contanti: fmArrot2(c), tracciato: fmArrot2(t), ripartito, differenza,
    quadra: Math.abs(differenza) < 0.01,
    vuota: !String(contanti == null ? '' : contanti).trim() && !String(tracciato == null ? '' : tracciato).trim(),
  };
};
// Proposta dal resoconto, già al NETTO:
//  1) lezioni: contanti = lezioni da pagare in contanti, il resto è tracciato
//     (BANCA, PayPal/Satispay, quote da definire, collettive non attribuite);
//  2) ogni extra si somma al metodo con cui è stato pagato;
//  3) ogni importo già versato (acconti, compensi, extra) si toglie dal metodo con cui è stato pagato;
//  4) la compensazione quote allievo (non è denaro) si toglie dal tracciato;
//  5) un eventuale negativo si scala dall'altro metodo.
const fmSuggerisciRipartizione = (b) => {
  const lez = Number(b && b.compensoLezioni) || 0;
  let c = Math.min(lez, Number(b && b.pagaDocentePerMetodo && b.pagaDocentePerMetodo['Contanti']) || 0);
  let t = lez - c;
  const inContanti = (v) => fmNormMetodo(v && v.metodo) === 'Contanti';
  const versati = (b && Array.isArray(b.versatiList)) ? b.versatiList : [];
  versati.forEach(v => {
    const imp = Number(v.importo) || 0;
    // [FM-EXTRA-SOMMATI] l'extra si SOMMA al metodo con cui è pagato e non si detrae (a differenza di acconti/compensi)
    if (fmTipoVoceDocente(v) === 'extra') { if (inContanti(v)) c += imp; else t += imp; return; }
    if (inContanti(v)) c -= imp; else t -= imp;
  });
  t -= Number(b && b.compensazione) || 0;
  if (c < 0) { t += c; c = 0; }
  if (t < 0) { c += t; t = 0; }
  return { contanti: fmArrot2(Math.max(0, c)), tracciato: fmArrot2(Math.max(0, t)) };
};

// Salva le disponibilità recuperi di un docente su Supabase VERIFICANDO l'esito reale:
// un UPDATE bloccato da RLS (o su un id non trovato) non restituisce errore ma aggiorna 0 righe,
// e prima la UI mostrava comunque gli slot come "salvati" (perdendoli al ricaricamento).
// Ritorna {ok:boolean, msg:string}.
async function fmSalvaDisponibilitaRecuperi(docId, slots) {
  const sb = window.supabaseClient;
  if (!sb) return { ok:false, msg:"Connessione al database non disponibile: slot NON salvati." };
  if (!docId) return { ok:false, msg:"Docente non identificato: slot NON salvati." };
  try {
    const slotsJson = JSON.stringify(Array.isArray(slots) ? slots : []);
    // 1) Via preferita: funzione SQL SECURITY DEFINER che aggiorna SOLO questa colonna e verifica
    //    che l'utente sia admin o il docente stesso. Necessaria perché la RLS su 'docenti' consente
    //    la scrittura solo all'admin (un UPDATE diretto del docente aggiorna 0 righe, senza errore).
    const rpc = await sb.rpc('fm_salva_disponibilita_recuperi', { p_docente_id: String(docId), p_slots: slotsJson });
    const funzioneAssente = rpc.error && (rpc.error.code === 'PGRST202' || rpc.error.code === '42883' ||
      /could not find the function|does not exist|schema cache/i.test(rpc.error.message||''));
    if (!rpc.error) {
      const r = rpc.data || {};
      if (r.ok === true) return { ok:true, msg:"✓ Disponibilità salvate" };
      console.warn('[FM] disponibilita rpc rifiutata:', r);
      if (r.motivo === 'non_autorizzato') return { ok:false, msg:"Il tuo account non risulta collegato a questo docente (profilo non collegato): chiedi all'amministratore di collegarlo da Impostazioni › Utenti. Slot NON salvati." };
      if (r.motivo === 'non_autenticato') return { ok:false, msg:"Sessione scaduta: esci e rientra nell'app. Slot NON salvati." };
      return { ok:false, msg:"Docente non trovato sul database. Slot NON salvati." };
    }
    if (!funzioneAssente) {
      console.warn('[FM] disponibilita rpc error:', rpc.error.message, rpc.error);
      return { ok:false, msg:"Errore di salvataggio: " + (rpc.error.message||"sconosciuto") + ". Slot NON salvati." };
    }
    // 2) Fallback (funzione SQL non ancora installata): UPDATE diretto, funziona solo per l'admin
    const payload = { disponibilita_recuperi: slotsJson };
    const { data, error } = await sb.from('docenti').update(payload).eq('id', docId).select('id');
    if (error) {
      console.warn('[FM] disponibilita save error:', error.message, error);
      const colMancante = /disponibilita_recuperi/i.test(error.message||'') && /column|colonna|schema cache/i.test(error.message||'');
      return { ok:false, msg: colMancante
        ? "Colonna 'disponibilita_recuperi' mancante sul database: eseguire la migrazione SQL. Slot NON salvati."
        : "Errore di salvataggio: " + (error.message||"sconosciuto") + ". Slot NON salvati." };
    }
    if (!data || data.length === 0) {
      console.warn('[FM] disponibilita save: 0 righe aggiornate per docente', docId, '(permessi/RLS o id non trovato)');
      return { ok:false, msg:"Il database non ha accettato la modifica (permessi): installare sul database la funzione 'fm_salva_disponibilita_recuperi' (file SQL fix_rls_disponibilita_recuperi.sql). Slot NON salvati." };
    }
    return { ok:true, msg:"✓ Disponibilità salvate" };
  } catch(e) {
    console.warn('[FM] disponibilita save exception:', e);
    return { ok:false, msg:"Errore di salvataggio: " + (e && e.message ? e.message : e) + ". Slot NON salvati." };
  }
}

const DocentiView = ({ students:_studentsRaw, lessons:_lessonsRaw, docenti, setDocenti, annoInizioAttivo, courses:_coursesDocView, userRuolo:_ruoloDocView, appUser:_appUserDocView, quickAction:_qaDocView, clearQuickAction:_clearQaDocView, iscrizioniAnno:_propIscrizioniDV, anniScolastici:_propAnniDV, spese:_speseDocView, entrate:_entrateDocView, setEntrate:_setEntrateDocView, repertorio:_repertorioDocView }) => {
  const ruoloDocView = _ruoloDocView || "admin";
  const isMobile = useIsMobile();
  const students = _studentsRaw || [];
  const lessons = _lessonsRaw || [];
  const spese = _speseDocView || [];
  const entrateDV = _entrateDocView || (window.__FM_DATA__ && window.__FM_DATA__.entrate) || [];

  // Auto-seleziona il proprio record se loggato come docente
  const _myDocRecord = React.useMemo(() => {
    if (ruoloDocView !== "docente") return null;
    const did = (_appUserDocView && _appUserDocView.docenteId) || null;
    if (did) return (docenti||[]).find(d => String(d.id) === String(did)) || null;
    const ln  = (_appUserDocView && _appUserDocView.nome) || "";
    if (!ln) return null;
    return (docenti||[]).find(d => d.teacherKey===ln || (d.nome||"").toLowerCase().includes(ln.toLowerCase())) || null;
  }, [ruoloDocView, docenti, _appUserDocView]);

  const [selected,  setSelected]  = useState(null);
  const [tab,       setTab]       = useState("profilo");
  const [modal,     setModal]     = useState(null);
  const [draft,     setDraft]     = useState({});
  const [allievoEspanso, setAllievoEspanso] = useState(null); // riga allievo espansa nella tab "Allievi" del dettaglio docente — dichiarato qui (non dopo l'eventuale return della vista lista) per rispettare le Rules of Hooks

  // Quando arrivano i dati da Supabase, aggiorna selected per il docente loggato
  // MA NON durante un salvataggio attivo (evita di sovrascrivere le modifiche)
  React.useEffect(() => {
    if (ruoloDocView !== "docente") return;
    // Non aggiornare se c'è un profiloForm attivo o un salvataggio in corso
    if (docSettings.profiloForm || docSettings.savingProfilo) return;
    if (_myDocRecord) setSelected(_myDocRecord);
  }, [_myDocRecord, ruoloDocView]);

  // Rotta dall'URL (#/docenti/<id>): scheda docente aperta in nuova finestra con la rotellina
  const _rottaDVRef = React.useRef(ruoloDocView !== "docente" && window.FMRoute ? window.FMRoute.prendi("docenti") : null);
  React.useEffect(() => {
    const r = _rottaDVRef.current;
    if (!r) return;
    const found = (docenti||[]).find(d => String(d.id) === String(r));
    if (found) { setSelected(found); setTab("profilo"); _rottaDVRef.current = null; }
  }, [docenti]);
  React.useEffect(() => {
    if (!window.FMRoute || _rottaDVRef.current || ruoloDocView === "docente") return;
    window.FMRoute.setSub("docenti", selected && selected.id != null ? selected.id : null);
  }, [selected && selected.id]);

  // Per admin: sincronizza selected con l'array docenti aggiornato
  React.useEffect(() => {
    if (ruoloDocView === "docente") return;
    if (!selected) return;
    const updated = (_studentsRaw ? null : null) || docenti.find(d => d.id === selected.id);
    if (updated && JSON.stringify(updated) !== JSON.stringify(selected)) {
      setSelected(updated);
    }
  }, [docenti]);

  // Carica disponibilità recuperi dal record selezionato quando cambia
  React.useEffect(() => {
    if (!selected) return;
    const disp = selected.disponibilitaRecuperi || [];
    const parsed = typeof disp === "string" ? (()=>{ try{return JSON.parse(disp);}catch(e){return [];} })() : disp;
    setDocSettings(p => ({ ...p, disponibilita: Array.isArray(parsed) ? parsed : [] }));
  }, [selected?.id]);

  // Gestisce quickAction — apre tab specifico
  React.useEffect(() => {
    if (_qaDocView === "showImpostazioni") {
      setTab("impostazioni");
      if (_clearQaDocView) _clearQaDocView();
    } else if (_qaDocView === "showCompenso") {
      setTab("compenso");
      if (_clearQaDocView) _clearQaDocView();
    } else if (_qaDocView === "showProfiloDocente") {
      // "Dati docente" nel footer sidebar: torna sempre alla tab Profilo,
      // anche se in precedenza era stata aperta la tab Impostazioni.
      setTab("profilo");
      if (_clearQaDocView) _clearQaDocView();
    }
  }, [_qaDocView]);

  const initDoc = { nome:"", email:"", phone:"", bio:"", tariffaOra:35, contratto:"Collaborazione", dataInizio:"", colore:C.gold, corsi:[] };

  const openNew  = () => { setDraft({...initDoc}); setModal("new"); };
  const openEdit = (d) => {
    // Ricava i corsi assegnati dal docente dalla lista corsi (junction corsi_docenti)
    // Se d.corsi è vuoto (come viene dal DB senza join dedicato), usa la lista courses
    const corsiCalcolati = (_coursesDocView||[])
      .filter(c => (c.docenti||[]).map(String).includes(String(d.id)))
      .map(c => c.id);
    setDraft({...d, corsi: (d.corsi||[]).length > 0 ? d.corsi : corsiCalcolati});
    setModal("edit");
  };
  const saveDoc  = async () => {
    const isNew = modal === "new";
    const saved = isNew
      ? {...draft, id:uid(), colore:draft.colore||C.gold, teacherKey:draft.teacherKey||draft.nome, annoCreazione:annoInizio}
      : {...draft};
    if(isNew)  setDocenti(p=>{ const next=[...p, saved]; if (window.__FM_UPDATE_PREV__) window.__FM_UPDATE_PREV__({ docenti: next }); return next; });
    if(!isNew) { setDocenti(p=>{ const next=p.map(d=>d.id===saved.id?saved:d); if (window.__FM_UPDATE_PREV__) window.__FM_UPDATE_PREV__({ docenti: next }); return next; }); if(_optionalChain([selected, 'optionalAccess', _83 => _83.id])===saved.id) setSelected(saved); }
    setModal(null);

    // Persiste corsi_docenti su Supabase
    const sb = window.supabaseClient;
    if (sb && saved.id) {
      try {
        // Prima: elimina tutte le associazioni esistenti per questo docente
        await sb.from('corsi_docenti').delete().eq('docente_id', saved.id);
        // Poi: inserisce le nuove associazioni
        const nuovi = (saved.corsi||[]).map(corsoId => ({ docente_id: saved.id, corso_id: corsoId }));
        if (nuovi.length > 0) {
          const { error } = await sb.from('corsi_docenti').insert(nuovi);
          if (error) console.warn('[FM] corsi_docenti insert:', error.message);
        }
        // Aggiorna immediatamente il campo docenti di ogni corso in React state
        // così l'UI riflette subito senza aspettare realtime
        if (window.__FM_RELOAD__ && window.__FM_DATA__) {
          const updatedCourses = (window.__FM_DATA__.courses || []).map(c => {
            const wasAssigned = (c.docenti||[]).map(String).includes(String(saved.id));
            const nowAssigned = (saved.corsi||[]).map(String).includes(String(c.id));
            if (wasAssigned === nowAssigned) return c;
            const newDocenti = nowAssigned
              ? [...(c.docenti||[]).filter(id=>String(id)!==String(saved.id)), saved.id]
              : (c.docenti||[]).filter(id=>String(id)!==String(saved.id));
            return { ...c, docenti: newDocenti };
          });
          window.__FM_DATA__.courses = updatedCourses;
          window.__FM_RELOAD__({ courses: updatedCourses });
        }
        // Aggiorna la tabella docenti con i nomi colonne del DB (non campi app)
        // NON usare FMAdapter.docente (è DB→App); costruiamo il row App→DB qui
        const strumentiDb = typeof saved.strumenti === 'string' && saved.strumenti
          ? saved.strumenti.split(' · ').map(s=>s.trim()).filter(Boolean)
          : (Array.isArray(saved.strumenti) ? saved.strumenti : null);
        const row = {
          id:          saved.id,
          nome:        saved.nome        || '',
          email:       saved.email       || null,
          phone:       saved.phone       || null,
          strumenti:   strumentiDb,
          colore:      saved.colore      || null,
          teacher_key: saved.teacherKey  || saved.nome || '',
          bio:         saved.bio         || null,
          tariffa_ora: parseFloat(saved.tariffaOra) || 0,
          contratto:   saved.contratto   || null,
          data_inizio: saved.dataInizio  || null,
          attivo:      saved.attivo !== false,
          anno_creazione: isNew ? annoInizio : undefined,
        };
        // rimuove undefined
        Object.keys(row).forEach(k => { if (row[k] === undefined) delete row[k]; });
        if (isNew) {
          await sb.from('docenti').insert(row);
        } else {
          await sb.from('docenti').update(row).eq('id', saved.id);
        }
      } catch(e) { console.warn('[FM] saveDoc Supabase error:', e); }
    }
  };
  const delDoc = (id) => { setDocenti(p=>p.filter(d=>d.id!==id)); if(_optionalChain([selected, 'optionalAccess', _84 => _84.id])===id) setSelected(null); setModal(null); };

  // Helpers — match tramite teacherKey (campo dedicato per corrispondenza esatta)
  const matchTeacher = (d, teacherField) => {
    if(!teacherField) return false;
    const tf = teacherField.toLowerCase().trim();
    const key = (d.teacherKey || d.nome || '').toLowerCase().trim();
    const nom = (d.nome || '').toLowerCase().trim();
    if(!key && !nom) return false;
    return tf === key || tf === nom || tf.includes(key) || key.includes(tf)
        || tf.includes(nom) || nom.includes(tf);
  };
  // Restituisce, per ogni allievo assegnato a questo docente, l'elenco dei corsi
  // individuali che QUESTO docente gli insegna — corso principale (★) ed extra
  // sono trattati ESATTAMENTE allo stesso livello: entrambi contano, e viene
  // mostrato il corso giusto per il docente giusto (non sempre il ★).
  const corsiConDocente = (d, s) => {
    const corsi = [];
    if (s.instrument && matchTeacher(d, s.teacher)) corsi.push(s.instrument);
    if (s.extraTeachers && typeof s.extraTeachers === 'object') {
      // Considera SOLO le voci di extraTeachers che corrispondono a un corso
      // ancora effettivamente presente in extraInstruments: se un corso è stato
      // rimosso dall'allievo, la sua voce in extraTeachers non deve più contare
      // (protegge anche eventuali dati salvati prima di questa correzione).
      const extraAttivi = new Set(s.extraInstruments||[]);
      Object.entries(s.extraTeachers).forEach(([corso, teacherName]) => {
        if (corso && extraAttivi.has(corso) && matchTeacher(d, teacherName)) corsi.push(corso);
      });
    }
    return corsi;
  };
  const allievi = (d) => {
    // Filtra per anno scolastico selezionato (rilevante solo per l'admin, che può sfogliare
    // anni passati — il docente non ha questo selettore, resta sempre sull'anno attivo).
    const annoTarget = (typeof annoSelDoc !== 'undefined' && annoSelDoc != null) ? annoSelDoc : annoInizio;
    let base;
    if (String(annoTarget) === String(annoInizio)) {
      // Anno scolastico ATTIVO: l'assegnazione corrente (corsiConDocente, applicata più sotto)
      // è già la fonte di verità — non serve passare da iscrizioni_anno. BUG CORRETTO: la
      // condizione precedente controllava se l'intera tabella iscrizioni_anno (di TUTTI i
      // docenti) avesse almeno una riga per l'anno, non se l'avesse questo specifico docente:
      // bastava che un solo allievo di un altro docente fosse iscritto correttamente per far
      // scattare comunque il filtro stretto, nascondendo allievi reali con iscrizione mancante
      // o non sincronizzata (es. appena creati).
      base = students;
    } else {
      // Anno PASSATO sfogliato dall'admin: qui iscrizioni_anno resta l'unica fonte storica.
      const iscrAnnoList = _propIscrizioniDV || [];
      const idsIscrittiAnno = new Set(
        iscrAnnoList.filter(i => String(i.annoInizio) === String(annoTarget)).map(i => String(i.studentId))
      );
      if (idsIscrittiAnno.size > 0) {
        base = students.filter(s => idsIscrittiAnno.has(String(s.id)));
      } else {
        // Fallback: nessuna iscrizione registrata per quell'anno passato (es. mai importata) —
        // usa le lezioni effettive con QUESTO docente in quell'anno.
        const idsConLezioniDocente = new Set(
          lessons.flatMap(l => {
            if (!matchTeacher(d, l.teacher)) return [];
            const [ly] = (l.date||'').split('-').map(Number);
            const lm = parseInt((l.date||'').split('-')[1]||'0');
            const inAnno = (lm>=9 && ly===Number(annoTarget)) || (lm<=8 && ly===Number(annoTarget)+1);
            if (!inAnno) return [];
            const ids = [];
            if (l.studentId) ids.push(String(l.studentId));
            (l.students||[]).forEach(s => { if (s && s.id) ids.push(String(s.id)); });
            return ids;
          })
        );
        base = idsConLezioniDocente.size > 0
          ? students.filter(s => idsConLezioniDocente.has(String(s.id)))
          : students; // ultimo fallback: nessun dato storico disponibile
      }
    }
    // [FM-DOCENTE-COLLETTIVO] oltre ai corsi individuali, conta anche il corso COLLETTIVO insegnato dal docente
    // (allievi con solo un collettivo obbligatorio non hanno teacher/extraTeachers). _nCorsiIndDoc / _soloCollettivoDoc
    // permettono al bilancio di non alterare il riparto delle quote.
    return base
      .map(s => {
        const ind = corsiConDocente(d, s);
        const cc = fmCorsoCollettivoDelDocente(s, d.id, _coursesDocView);
        return { ...s, _corsiConDocente: cc ? [...ind, cc.name || cc.nome] : ind, _nCorsiIndDoc: ind.length, _soloCollettivoDoc: !!cc && ind.length === 0 };
      })
      .filter(s => s._corsiConDocente.length > 0);
  };
  const lezioniD = (d) => lessons.filter(l => l.date && (matchTeacher(d, l.teacher) || fmProvaConcertoDelDocente(l, d.id)) && l.attendance !== 'recuperata'); // [FM-PROVE-COMPENSO]

  // Calcoli mensili basati su lezioni effettive
  const nowDate   = new Date(today);
  const curYear   = nowDate.getFullYear();
  const curMonth  = nowDate.getMonth()+1;
  const prevMonth = curMonth===1 ? 12 : curMonth-1;
  const prevYear  = curMonth===1 ? curYear-1 : curYear;

  // Lezioni del mese di un docente: la presenza "presente", "assente", "recupero" o "non_recuperata" contano per il
  // compenso (in_recupero, vuoto → non retribuiti). [FM-NON-RECUPERATA-PAGATA] Una lezione NON RECUPERATA è comunque
  // dovuta al docente: l'allievo non l'ha recuperata, ma il docente era a disposizione → va pagata.
  // Le lezioni di PROVA non vanno mai pagate al docente, anche se svolte e marcate presente/assente.
  const lezioniMese = (d, m, y) => lessons.filter(l => {
    if(l.attendance === 'recuperata') return false;
    if(isProva(l)) return false;
    if(l.tipo === 'riunione') return false;   // [FM-RIUNIONE] nessun compenso, nemmeno ai convocati
    if(!(matchTeacher(d, l.teacher) || fmProvaConcertoDelDocente(l, d.id))) return false;   // [FM-PROVE-COMPENSO] prove concerto: pagate anche ai convocati
    const att = l.attendance || '';
    if(att !== 'presente' && att !== 'assente' && att !== 'recupero' && att !== 'non_recuperata') return false;
    const [ly,lm] = (l.date||'').split("-").map(Number);
    return ly===y && lm===m;
  });
  // Nota: lezioniMese già funziona per collettive perché l.teacher è sempre valorizzato

  // Altre competenze registrate per il docente (spese con docenteId collegato:
  // es. compensi extra, rimborsi, bonus) — DIVERSE dal calcolo automatico lezioni×tariffa.
  // Nota: in "spese" il campo mese è 0-indexed (getMonth()), qui usiamo 1-indexed → +1
  // Tutti i pagamenti al docente registrati nel mese (compensi, acconti, extra)
  const versatiDocenteMese = (d, m, y) => spese.filter(s => {
    if (!s || String(s.docenteId) !== String(d.id)) return false;
    const sMese = (Number(s.mese)||0) + 1;
    return sMese === m && Number(s.anno) === y;
  });
  // Solo extra e acconti: il pagamento del compenso mensile NON è una competenza aggiuntiva
  // (prima veniva sommato al compenso → l'importo risultava contato due volte).
  const altreCompetenzeMese = (d, m, y) => spese.filter(s => {
    if (!s || String(s.docenteId) !== String(d.id)) return false;
    if (fmTipoVoceDocente(s) === 'compenso') return false;
    const sMese = (Number(s.mese)||0) + 1;
    return sMese === m && Number(s.anno) === y;
  });
  // Un ACCONTO è un anticipo già versato al docente: va SOTTRATTO dal compenso del mese in
  // cui è stato richiesto (non sommato come competenza extra) — altrimenti finirebbe pagato due volte.
  const totaleAltreCompetenzeMese = (d, m, y) => altreCompetenzeMese(d,m,y).reduce((t,s)=>t+(s.isAcconto ? -(Number(s.importo)||0) : (Number(s.importo)||0)), 0);

  // [FM-COMPENSO-A-ORE] compenso delle sole lezioni del mese (prove concerto e convocazioni a minuti effettivi)
  const compensoLezMese = (d, m, y) => fmCompensoLezioni(lezioniMese(d,m,y), d).tot;
  // Compenso mensile = lezioni (presente/assente/recupero/non recuperata) × tariffa oraria + altre competenze registrate nel mese
  const stipendioMese = (d, m=curMonth, y=curYear) => compensoLezMese(d,m,y) + totaleAltreCompetenzeMese(d,m,y);

  // Tutte le lezioni del mese di un docente (per conteggio totale)
  const tutteLezioniMese = (d, m, y) => lessons.filter(l => {
    if(l.attendance === 'recuperata') return false;
    if(!(matchTeacher(d, l.teacher) || fmProvaConcertoDelDocente(l, d.id))) return false;   // [FM-PROVE-COMPENSO]
    const [ly,lm] = (l.date||'').split("-").map(Number);
    return ly===y && lm===m;
  });

  // Corsi assegnati a un docente: derivati SEMPRE dai corsi realmente assegnati
  // (controllo bidirezionale d.corsi <-> corso.docenti, per riflettere l'assegnazione
  // anche se sincronizzata da un solo lato) — non usa più il vecchio campo testo
  // libero "strumenti", che poteva restare disallineato dopo una nuova assegnazione
  const corsiAssegnatiDocente = (d) => {
    const corsiIds = (d.corsi || []).map(String);
    const nomi = (_coursesDocView || [])
      .filter(c => corsiIds.includes(String(c.id)) || (c.docenti||[]).map(String).includes(String(d.id)))
      .map(c => c.name);
    return nomi.length > 0 ? nomi.join(' · ') : '—';
  };

  // Anno scolastico — usa il prop dall'admin (fallback: auto da data corrente)
  // Supporta sia annoInizioAttivo (integer) sia label "YYYY/YYYY" dal config
  const annoInizio = (() => {
    if (annoInizioAttivo) return Number(annoInizioAttivo);
    // Fallback: ricava dall'anno scolastico corrente basandosi sulla data
    return curMonth >= 9 ? curYear : curYear - 1;
  })();
  const MESI_AS = [
    {m:9, y:annoInizio},{m:10,y:annoInizio},{m:11,y:annoInizio},{m:12,y:annoInizio},
    {m:1, y:annoInizio+1},{m:2,y:annoInizio+1},{m:3,y:annoInizio+1},
    {m:4, y:annoInizio+1},{m:5,y:annoInizio+1},{m:6,y:annoInizio+1},
    {m:7, y:annoInizio+1},{m:8,y:annoInizio+1},
  ];
  // Aggiunge SOLO il mese corrente se, per qualche motivo (es. annoInizioAttivo non ancora
  // configurato per l'anno in corso), non rientrasse nel range dell'anno scolastico sopra
  if (!MESI_AS.some(x => x.m===curMonth && x.y===curYear)) {
    MESI_AS.push({m:curMonth, y:curYear});
  }
  const isFuture = (x) => new Date(x.y, x.m-1, 1) > new Date(curYear, curMonth-1, 1);
  const defaultSelMese = MESI_AS.find(x=>x.m===curMonth && x.y===curYear) || MESI_AS[MESI_AS.length-1];
  // ← useState QUI, prima di qualsiasi return condizionale
  const [selMese, setSelMese] = useState(defaultSelMese);
  // ── [FM-COMPENSAZIONE-DOCENTE] allievi (sé stesso / figli) le cui quote si compensano col compenso ──
  // RPC SECURITY DEFINER: il docente in modalità docente non vede per RLS le quote dei figli.
  // Se la migrazione non è stata eseguita (RPC assente) si ripiega sui dati locali
  // (studenti.docente_id + quote visibili), senza bloccare la vista.
  const [compLinks, setCompLinks] = useState(null);
  const [compTick, setCompTick] = useState(0);
  const [compSalvando, setCompSalvando] = useState(false);
  React.useEffect(() => {
    const sb = window.supabaseClient;
    if (!sb || !sb.rpc) return;
    let annullato = false;
    sb.rpc('fm_allievi_compensazione').then(({ data, error }) => {
      if (annullato) return;
      if (error) { console.warn('[FM] fm_allievi_compensazione non disponibile (eseguire fm_docente_allievo_compensazione.sql):', error.message); setCompLinks(null); return; }
      setCompLinks((data || []).map(r => ({
        docenteId: String(r.docente_id), studenteId: String(r.studente_id),
        relazione: r.relazione, nome: r.nome || '', monthlyFee: Number(r.monthly_fee) || 0,
        status: r.status || 'attivo', enrollDate: r.enroll_date || '',
        quote: (Array.isArray(r.quote) ? r.quote : []).map(q => ({
          id: String(q.id), studentId: String(r.studente_id), mese: Number(q.mese), anno: Number(q.anno),
          importo: Number(q.importo) || 0, metodo: q.metodo || '', agevolazione: q.agevolazione || null,
          categoria: q.categoria || 'quota' })),
      })));
    }, (e) => { if (!annullato) setCompLinks(null); });
    return () => { annullato = true; };
  }, [selected && selected.id, compTick, (students || []).length]);
  const mesiAttiviDi = (m, y) => {
    const ai = Number(m) >= 9 ? Number(y) : Number(y) - 1;
    const as = (_propAnniDV || []).find(a => Number(a.annoInizio) === ai);
    return as && Array.isArray(as.mesiAttivi) ? as.mesiAttivi : null;
  };
  const allieviCompDi = (d) => d ? fmAllieviCompensazione({ docenteId: d.id, students, links: compLinks }) : [];
  const compensazioneMese = (d, m, y, allieviPre) => fmCalcCompensazioneMese({
    allievi: allieviPre || allieviCompDi(d), entrate: entrateDV, m, y, oggi: new Date(),
    mesiAttivi: mesiAttiviDi(m, y), soloEntrateLocali: ruoloDocView === 'admin',
  });
  const registraCompensazione = (d, m, y) => {
    if (ruoloDocView !== 'admin' || typeof _setEntrateDocView !== 'function' || compSalvando) return;
    const calc = compensazioneMese(d, m, y);
    const nuove = fmQuoteCompensazioneDaRegistrare({ calc, docente: d, m, y,
      oggiISO: (typeof yyyymmdd === 'function') ? yyyymmdd(new Date()) : new Date().toISOString().slice(0, 10),
      nuovoId: (typeof uid === 'function') ? uid : () => String(Date.now()) + Math.random().toString(36).slice(2) });
    if (!nuove.length) return;
    const tot = nuove.reduce((t, q) => t + q.importo, 0);
    if (!window.confirm(`Registrare in Contabilità ${nuove.length} quot${nuove.length === 1 ? 'a' : 'e'} (€${tot.toLocaleString('it-IT')}) come pagate tramite compensazione con il compenso di ${d.nome}?`)) return;
    setCompSalvando(true);
    _setEntrateDocView(p => [...(p || []), ...nuove]);
    setTimeout(() => { setCompSalvando(false); setCompTick(t => t + 1); }, 1500);
  };
  const [sortKeyDP, sortDirDP, handleSortDP, sortFnDP] = useSortable("mese", "asc");
  const [sortKeyDC, sortDirDC, handleSortDC, sortFnDC] = useSortable("mese", "asc");
  // [FM-COMPENSO-NASCONDI-PAGATE] mostra/nasconde l'elenco delle lezioni pagate nel dettaglio mese
  const [nascondiLezPagate, setNascondiLezPagate] = useState(false);
  // Mostra/nascondi importi (per il docente loggato)
  const [showAmountsDoc, setShowAmountsDoc] = useState(false);
  // Selettore anno scolastico per admin
  const [annoSelDoc, setAnnoSelDoc] = useState(annoInizio);
  // Tab della vista lista (admin): "elenco" (card docenti) | "bilancio" (compensi vs incassi)
  const [listTabDoc, setListTabDoc] = useState("elenco");
  const [bilMese, setBilMese] = useState({ m: curMonth, y: curYear });
  const [bilEspanso, setBilEspanso] = useState(null);
  // ── [FM-RIPARTIZIONE-COMPENSO] contanti / tracciato per docente e mese (tabella Supabase) ──
  const [ripDB, setRipDB] = useState({});        // chiave "docente-anno-mese" → riga salvata
  const [ripDraft, setRipDraft] = useState({});  // chiave → { contanti, tracciato, note } in modifica
  const [ripStato, setRipStato] = useState({});  // chiave → 'saving' | 'saved' | messaggio d'errore
  const [ripTabellaMancante, setRipTabellaMancante] = useState(false);
  const ripKey = (did, m, y) => `${did}-${y}-${m}`;
  React.useEffect(() => {
    if (ruoloDocView !== 'admin' || listTabDoc !== 'bilancio') return;
    const sb = window.supabaseClient;
    if (!sb) return;
    let annullato = false;
    const { m, y } = bilMese;
    sb.from('docenti_ripartizione_compenso').select('*').eq('anno', y).eq('mese', m).then(({ data, error }) => {
      if (annullato) return;
      if (error) {
        console.warn('[FM] docenti_ripartizione_compenso:', error.message);
        if (/does not exist|relation|schema cache|Could not find/i.test(error.message || '')) setRipTabellaMancante(true);
        return;
      }
      setRipTabellaMancante(false);
      const map = {};
      (data || []).forEach(r => { map[ripKey(r.docente_id, r.mese, r.anno)] = r; });
      setRipDB(p => ({ ...p, ...map }));
    });
    return () => { annullato = true; };
  }, [ruoloDocView, listTabDoc, bilMese.m, bilMese.y]);
  const ripValori = (did, m, y) => {
    const k = ripKey(did, m, y);
    if (ripDraft[k]) return ripDraft[k];
    const r = ripDB[k];
    const fmt = (v) => (v == null ? '' : String(v).replace('.', ','));
    return r ? { contanti: fmt(r.contanti), tracciato: fmt(r.tracciato), note: r.note || '' } : { contanti: '', tracciato: '', note: '' };
  };
  const ripSet = (did, m, y, campo, valore) => {
    const k = ripKey(did, m, y);
    setRipDraft(p => ({ ...p, [k]: { ...ripValori(did, m, y), [campo]: valore } }));
    setRipStato(p => { const n = { ...p }; delete n[k]; return n; });
  };
  const ripSalva = async (did, m, y) => {
    const sb = window.supabaseClient;
    const k = ripKey(did, m, y);
    const v = ripValori(did, m, y);
    if (!sb) { setRipStato(p => ({ ...p, [k]: 'Offline: impossibile salvare' })); return; }
    setRipStato(p => ({ ...p, [k]: 'saving' }));
    const row = {
      docente_id: isNaN(Number(did)) ? did : Number(did), anno: Number(y), mese: Number(m),
      contanti: fmArrot2(fmNumeroIT(v.contanti)), tracciato: fmArrot2(fmNumeroIT(v.tracciato)),
      note: (v.note || '').trim() || null, updated_at: new Date().toISOString(),
    };
    const { data, error } = await sb.from('docenti_ripartizione_compenso')
      .upsert(row, { onConflict: 'docente_id,anno,mese' }).select().single();
    if (error) {
      const mancante = /does not exist|relation|schema cache|Could not find/i.test(error.message || '');
      if (mancante) setRipTabellaMancante(true);
      setRipStato(p => ({ ...p, [k]: mancante ? 'Tabella mancante: esegui fm_ripartizione_compenso.sql su Supabase' : ('Errore: ' + error.message) }));
      return;
    }
    setRipDB(p => ({ ...p, [k]: data || row }));
    setRipDraft(p => { const n = { ...p }; delete n[k]; return n; });
    setRipStato(p => ({ ...p, [k]: 'saved' }));
  };
  // Cambiando anno scolastico, il mese del bilancio si sposta dentro quell'anno
  React.useEffect(() => {
    const a = Number(annoSelDoc);
    const dentro = (bilMese.m >= 9 && bilMese.y === a) || (bilMese.m <= 8 && bilMese.y === a + 1);
    if (dentro) return;
    const corrDentro = (curMonth >= 9 && curYear === a) || (curMonth <= 8 && curYear === a + 1);
    setBilMese(corrDentro ? { m: curMonth, y: curYear } : { m: 9, y: a });
  }, [annoSelDoc]);
  // Impostazioni docente (dashboard panels + profilo personale)
  const [docSettings, setDocSettings] = useState({
    panels: { lezioni:true, allievi:true, compenso:true, repertorio:true, allegati:true },
    profiloForm: null,
    pwForm: null,
    savingProfilo: false,
    savingPw: false,
    msgProfilo: null,
    msgPw: null,
    disponibilita: [], // [{giorno:"lunedi", oraInizio:"15:00", oraFine:"18:00"}]
    showDisp: false,
    newSlot: { giorno:"lunedi", oraInizio:"15:00", oraFine:"18:00" },
  });

  // Lezioni collettive frequentate dagli allievi individuali del docente selezionato, ANCHE SE
  // condotte da un altro docente — per dare visibilità sul lavoro fatto nelle collettive
  // (prima non compariva mai, perché la tab "Lezioni" filtra solo per docente registrato
  // sulla lezione stessa). Una lezione può comparire più volte se più "miei" allievi vi
  // hanno partecipato: ogni riga elenca tutti quelli coinvolti.
  // Dichiarato qui — sempre, incondizionatamente, e DOPO tutte le useState (in particolare
  // annoSelDoc, che allievi() legge internamente: dichiararlo prima causava un
  // "Cannot access before initialization" ogni volta che si apriva un docente) — per
  // rispettare le Rules of Hooks di React senza incorrere in un riferimento prematuro.
  const collettiveConMieiAllievi = React.useMemo(() => {
    if (!selected) return [];
    const mieiAllievi = allievi(selected);
    const mappa = new Map(); // id lezione -> { lezione, mieiAllievi:[] }
    (lessons||[]).forEach(l => {
      if (!isColl(l)) return;
      const mieiInLezione = mieiAllievi.filter(s =>
        studentInLesson(l, s.name, s.id) && studAttendance(l, s.name, s.id) !== 'recuperata'
      );
      if (mieiInLezione.length === 0) return;
      mappa.set(l.id, { lezione: l, mieiAllievi: mieiInLezione });
    });
    return [...mappa.values()].sort((a,b) => (b.lezione.date||'').localeCompare(a.lezione.date||'') || (b.lezione.hour||'').localeCompare(a.lezione.hour||''));
  }, [lessons, selected, annoSelDoc]);

  // FormModal inline JSX (evita re-mount su ogni keystroke)
  const formModalJSX = (modal && modal !== "del") ? (
    React.createElement(Modal, { title: modal==="new"?"Nuovo docente":"Modifica docente", onClose: ()=>setModal(null), wide: true, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9935}}
      , React.createElement('div', { style: {padding:24,display:"flex",flexDirection:"column",gap:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9936}}
        , React.createElement('div', { className: "form-2col", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9937}}
          , React.createElement(Input, { label: "Nome completo *"  , value: draft.nome||"", onChange: e=>setDraft(p=>({...p,nome:e.target.value})), placeholder: "Prof. Nome Cognome"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 9938}})
          , React.createElement(Input, { label: "Email", type: "email", value: draft.email||"", onChange: e=>setDraft(p=>({...p,email:e.target.value})), placeholder: "nome@accademia.it", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9939}})
          , React.createElement(Input, { label: "Telefono", value: draft.phone||"", onChange: e=>setDraft(p=>({...p,phone:e.target.value})), placeholder: "333 0000000" , __self: this, __source: {fileName: _jsxFileName, lineNumber: 9940}})
          , React.createElement('div', { style:{gridColumn:"1/-1"} }
            , React.createElement('label', { style:{fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",display:"block",marginBottom:8} }, "Corsi assegnati")
            , (() => {
                const tuttiCorsi = (_coursesDocView||[]);
                if (tuttiCorsi.length === 0) return React.createElement('div', {style:{fontSize:12,color:C.textDim,fontStyle:"italic",padding:"8px 0"}}, "Nessun corso disponibile — aggiungili prima nella sezione Corsi");
                return React.createElement('div', {style:{display:"flex",flexWrap:"wrap",gap:6}}
                  , tuttiCorsi.map(c => {
                    const isSelected = (draft.corsi||[]).map(String).includes(String(c.id));
                    const isInd = c.type==="individuale";
                    const hex = isInd ? C.gold : C.purple;
                    return React.createElement('button', {
                      key:c.id,
                      onClick: () => setDraft(p => {
                        const corsi = (p.corsi||[]).map(String);
                        const cid = String(c.id);
                        return { ...p, corsi: isSelected ? corsi.filter(x=>x!==cid) : [...corsi, cid] };
                      }),
                      style:{padding:"5px 14px",borderRadius:6,cursor:"pointer",fontSize:12,fontFamily:"'Open Sans',sans-serif",transition:"all .12s",
                        border:`2px solid ${isSelected?hex:C.border}`,
                        background: isSelected ? hex+"22" : C.bg,
                        color: isSelected ? hex : C.textMuted,
                        fontWeight: isSelected ? 600 : 400}
                    }, (isSelected ? '✓ ' : '') + c.name);
                  })
                );
              })()
          )
          , React.createElement(Input, { label: "Tariffa oraria (€)"  , type: "number", value: draft.tariffaOra!=null ? draft.tariffaOra : 35, onChange: e=>setDraft(p=>({...p,tariffaOra:e.target.value===""?0:+e.target.value})), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9942}})
          , React.createElement(Sel, { label: "Tipo contratto" , value: draft.contratto||"", onChange: e=>setDraft(p=>({...p,contratto:e.target.value})),
            options: ["Tempo indeterminato","Tempo determinato","Collaborazione","Partita IVA"], __self: this, __source: {fileName: _jsxFileName, lineNumber: 9943}})
          , React.createElement(Input, { label: "Data inizio" , type: "date", value: draft.dataInizio||"", onChange: e=>setDraft(p=>({...p,dataInizio:e.target.value})), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9945}})
        )
        , React.createElement(Textarea, { label: "Biografia", value: draft.bio||"", onChange: e=>setDraft(p=>({...p,bio:e.target.value})), placeholder: "Formazione, esperienza..." , __self: this, __source: {fileName: _jsxFileName, lineNumber: 9947}})
      )
      , React.createElement('div', { style: {padding:"14px 24px",borderTop:`1px solid ${C.border}`,position:"sticky",bottom:0,background:C.surface,zIndex:2,paddingBottom:(window.__IS_PWA__||window.matchMedia('(display-mode:standalone)').matches||window.innerWidth<=768)?"calc(env(safe-area-inset-bottom,0px) + 64px)":"env(safe-area-inset-bottom,12px)",display:"flex",justifyContent:"flex-end",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9949}}
        , React.createElement(Btn, { variant: "secondary", onClick: ()=>setModal(null), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9950}}, "Annulla")
        , React.createElement(Btn, { onClick: saveDoc, disabled: !_optionalChain([draft, 'access', _85 => _85.nome, 'optionalAccess', _86 => _86.trim, 'call', _87 => _87()]), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9951}}, React.createElement(Ic, { n: "check", size: 14, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9951}}), "Salva")
      )
    )
  ) : null;

  // ── TAB BILANCIO (solo admin) ───────────────────────────────────────────────
  const renderBilancioDocenti = () => {
    const eur = (v) => '€' + (Math.round((Number(v)||0)*100)/100).toLocaleString('it-IT', {minimumFractionDigits:0, maximumFractionDigits:2});
    const MESI_N = ["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
    const MESI_L = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
    const a = Number(annoSelDoc);
    const mesiAnno = [9,10,11,12,1,2,3,4,5,6,7,8].map(m => ({ m, y: m >= 9 ? a : a + 1 }));
    const { m, y } = bilMese;
    const dati = (docenti||[]).map(d => {
      const lezM = lezioniMese(d, m, y);
      const nLez = lezM.length;
      const b = fmCalcBilancioDocente({
        allieviD: allievi(d), entrate: entrateDV, m, y,
        lezioni: lezM, docente: d,
        versati: versatiDocenteMese(d, m, y),
        compensazione: compensazioneMese(d, m, y).totale, // [FM-COMPENSAZIONE-DOCENTE]
      });
      return { d, nLez, formula: fmFormulaCompenso(lezM, d), b };
    }).filter(x => x.b.righe.length > 0 || x.nLez > 0 || x.b.compenso > 0 || x.b.versato > 0);
    const tot = dati.reduce((t, x) => ({
      incassato: t.incassato + x.b.incassato, daIncassare: t.daIncassare + x.b.daIncassare,
      compenso: t.compenso + x.b.compenso, saldo: t.saldo + x.b.saldo,
      versato: t.versato + x.b.versato, daVersare: t.daVersare + x.b.daVersare, saldoCassa: t.saldoCassa + x.b.saldoCassa,
    }), { incassato:0, daIncassare:0, compenso:0, saldo:0, versato:0, daVersare:0, saldoCassa:0 });
    const versatoMetodiTot = {};
    dati.forEach(x => Object.entries(x.b.versatoPerMetodo).forEach(([k,v]) => { versatoMetodiTot[k] = (versatoMetodiTot[k]||0) + v; }));
    const sgn = (v) => (v>=0?'+':'') + eur(v);
    const TIPO_LBL = { compenso:'Compenso', acconto:'Acconto', extra:'Extra' };
    const chip = (k, label, v, bg, bd) => React.createElement('span', {key:k, style:{fontSize:12,background:bg||C.surface,border:`1px solid ${bd||C.border}`,borderRadius:10,padding:'3px 10px'}}, label, ': ', React.createElement('b', null, eur(v)));
    const chipRow = (titolo, children, mb) => React.createElement('div', {style:{display:'flex',gap:6,flexWrap:'wrap',marginBottom:mb||8,alignItems:'center'}}
      , React.createElement('span', {style:{fontSize:11,color:C.textMuted,fontWeight:600,marginRight:4,minWidth:150}}, titolo), children);
    const metodiTot = {};
    dati.forEach(x => Object.entries(x.b.metodiTot).forEach(([k,v]) => { metodiTot[k] = (metodiTot[k]||0) + v; }));
    const statoBadge = (st) => {
      const map = { pagato:{l:'Pagato',c:C.green,bg:C.greenBg,b:C.greenBorder}, ritardo:{l:'In ritardo',c:C.red,bg:C.redBg,b:C.redBorder}, attesa:{l:'Da pagare',c:C.orange,bg:C.orangeBg,b:C.orangeBorder} };
      const x = map[st] || map.attesa;
      return React.createElement('span', {style:{fontSize:11,fontWeight:700,color:x.c,background:x.bg,border:`1px solid ${x.b}`,borderRadius:10,padding:'2px 8px',whiteSpace:'nowrap'}}, x.l);
    };
    const kpi = (label, value, hex, sub) => React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:'12px 14px',minWidth:0}}
      , React.createElement('div', {style:{fontSize:10,color:C.textDim,textTransform:'uppercase',letterSpacing:'.08em',marginBottom:4}}, label)
      , React.createElement('div', {style:{fontFamily:"'Oswald',sans-serif",fontSize:22,fontWeight:600,color:hex,lineHeight:1.1}}, value)
      , sub && React.createElement('div', {style:{fontSize:11,color:C.textMuted,marginTop:3}}, sub)
    );
    const th = (t, right) => React.createElement('th', {style:{textAlign:right?'right':'left',fontSize:10,color:C.textDim,textTransform:'uppercase',letterSpacing:'.07em',padding:'8px 10px',borderBottom:`1px solid ${C.border}`,whiteSpace:'nowrap',fontWeight:600}}, t);
    const td = (c, extra) => React.createElement('td', {style:{fontSize:13,padding:'8px 10px',borderBottom:`1px solid ${C.border}`,verticalAlign:'top',...(extra||{})}}, c);
    // [FM-RIPARTIZIONE-COMPENSO] tabella in fondo al resoconto del docente:
    // sopra il calcolo del DA VERSARE (automatico), sotto contanti + tracciato (modificabili)
    const renderRipartizione = (d, b) => {
      const k = ripKey(d.id, m, y);
      const v = ripValori(d.id, m, y);
      const r = fmCalcRipartizioneCompenso({ b, contanti: v.contanti, tracciato: v.tracciato });
      const sug = fmSuggerisciRipartizione(b);
      const st = ripStato[k];
      const modificato = !!ripDraft[k];
      const salvato = ripDB[k];
      const inputSt = {width:120,padding:'6px 10px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,textAlign:'right',fontFamily:"'Open Sans',sans-serif",outline:'none'};
      const tag = (t) => React.createElement('span', {style:{fontSize:10,color:C.textDim,marginLeft:6}}, t);
      const sezione = (t) => React.createElement('tr', null
        , React.createElement('td', {colSpan:2, style:{fontSize:10,fontWeight:700,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.07em',padding:'10px 10px 4px',borderBottom:`1px solid ${C.border}`}}, t));
      const campo = (campoK, label) => React.createElement('tr', {key:campoK}
        , td(React.createElement('span', null, label, tag('da compilare')), {fontSize:13})
        , td(React.createElement('div', {style:{display:'flex',justifyContent:'flex-end',alignItems:'center',gap:6}}
            , React.createElement('span', {style:{fontSize:12,color:C.textMuted}}, '€')
            , React.createElement('input', {type:'text', inputMode:'decimal', value: v[campoK], placeholder:'0',
                onChange: e => ripSet(d.id, m, y, campoK, e.target.value), style: inputSt})), {textAlign:'right',whiteSpace:'nowrap'}));
      const esito = r.vuota
        ? { c: C.textMuted, bg: C.bg, bd: C.border, t: `Ripartisci il Da versare (${eur(r.daVersare)}) tra contanti e tracciato.` }
        : r.quadra
          ? { c: C.green, bg: C.greenBg, bd: C.greenBorder, t: `✓ Contanti + tracciato (${eur(r.ripartito)}) coincidono con il Da versare (${eur(r.daVersare)}).` }
          : { c: C.red, bg: C.redBg, bd: C.redBorder, t: `⚠ Contanti + tracciato (${eur(r.ripartito)}) NON coincidono con il Da versare (${eur(r.daVersare)}): ${r.differenza>0?'stai versando in più':'mancano'} ${eur(Math.abs(r.differenza))}.` };
      return React.createElement('div', {style:{marginTop:12,background:C.surface,border:`1px solid ${r.vuota?C.border:r.quadra?C.greenBorder:C.redBorder}`,borderRadius:10,overflow:'hidden'}}
        , React.createElement('div', {style:{padding:'8px 12px',display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap',borderBottom:`1px solid ${C.border}`}}
          , React.createElement('span', {style:{fontSize:11,fontWeight:700,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.07em'}}, `Ripartizione compenso ${MESI_L[m-1]} ${y}`)
          , React.createElement('button', {onClick: () => {
                setRipDraft(p => ({ ...p, [k]: { ...ripValori(d.id, m, y), contanti: String(sug.contanti).replace('.', ','), tracciato: String(sug.tracciato).replace('.', ',') } }));
                setRipStato(p => { const n = { ...p }; delete n[k]; return n; }); },
              title: 'Netto per metodo: lezioni in contanti / tracciate, meno gli importi già versati (ciascuno dal metodo con cui è stato pagato); la compensazione si toglie dal tracciato',
              style:{fontSize:11,padding:'4px 10px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,cursor:'pointer',fontFamily:"'Open Sans',sans-serif"}}
            , `Proponi dal resoconto (${eur(sug.contanti)} + ${eur(sug.tracciato)})`)
        )
        , React.createElement('table', {style:{width:'100%',borderCollapse:'collapse'}}
          , React.createElement('tbody', null
            , sezione('Calcolo del da versare')
            , r.calcolo.filter(voce => voce.sempre || voce.importo).map(voce => React.createElement('tr', {key:voce.k}
                , td(React.createElement('span', null, voce.segno<0 ? '− ' : '', voce.label, tag('automatico')), {fontSize:13})
                , td(React.createElement('span', {style:{fontWeight:600,color:voce.segno<0?C.red:C.text}}, (voce.segno<0?'−':'') + eur(voce.importo)), {textAlign:'right',whiteSpace:'nowrap'})))
            , React.createElement('tr', {style:{background:C.bg}}
              , td(React.createElement('b', null, '= DA VERSARE'))
              , td(React.createElement('b', {style:{fontSize:15,color:C.orange}}, eur(r.daVersare)), {textAlign:'right'}))
            , sezione('Come lo verso')
            , campo('contanti', 'Compenso in contanti')
            , campo('tracciato', 'Compenso fatturato / tracciato')
            , React.createElement('tr', {style:{background:C.bg}}
              , td(React.createElement('b', null, 'TOTALE RIPARTITO'), {borderBottom:'none'})
              , td(React.createElement('b', {style:{fontSize:15,color:r.vuota?C.textMuted:r.quadra?C.green:C.red}}, eur(r.ripartito)), {textAlign:'right',borderBottom:'none'}))
          )
        )
        , React.createElement('div', {style:{margin:'0 12px 10px',fontSize:12,fontWeight:600,lineHeight:1.5,color:esito.c,background:esito.bg,border:`1px solid ${esito.bd}`,borderRadius:8,padding:'8px 10px'}}, esito.t)
        , React.createElement('div', {style:{display:'flex',gap:8,alignItems:'center',padding:'0 12px 12px',flexWrap:'wrap'}}
          , React.createElement('input', {type:'text', value: v.note, placeholder:'Note (facoltative)', onChange: e => ripSet(d.id, m, y, 'note', e.target.value),
              style:{...inputSt, width:'auto', flex:'1 1 200px', textAlign:'left'}})
          , React.createElement('button', {onClick: () => ripSalva(d.id, m, y), disabled: st==='saving' || (!modificato && !!salvato),
              style:{padding:'7px 16px',borderRadius:8,border:'none',background:(st==='saving'||(!modificato&&!!salvato))?C.border:C.gold,color:'#fff',fontSize:12,fontWeight:600,cursor:st==='saving'?'wait':'pointer',fontFamily:"'Open Sans',sans-serif"}}
            , st==='saving' ? 'Salvataggio…' : 'Salva ripartizione')
          , React.createElement('span', {style:{fontSize:11,color: st && st!=='saving' && st!=='saved' ? C.red : C.textDim}}
            , st==='saved' ? '✓ Salvata'
              : (st && st!=='saving') ? st
              : modificato ? 'Modifiche non salvate'
              : salvato ? `Salvata${salvato.updated_at ? ' il ' + new Date(salvato.updated_at).toLocaleDateString('it-IT') : ''}` : '')
        )
      );
    };

    return React.createElement('div', null
      /* selettore mese */
      , React.createElement('div', {style:{display:'flex',gap:6,overflowX:'auto',flexWrap:'nowrap',paddingBottom:6,marginBottom:14}}
        , mesiAnno.map(x => {
            const sel = x.m===m && x.y===y;
            return React.createElement('button', {key:`${x.y}-${x.m}`, onClick:()=>setBilMese(x),
              style:{flex:'0 0 auto',padding:'5px 12px',borderRadius:20,border:`1px solid ${sel?C.gold:C.border}`,background:sel?C.gold:C.surface,color:sel?'#fff':C.textMuted,cursor:'pointer',fontSize:12,fontWeight:sel?700:400,fontFamily:"'Open Sans',sans-serif"}}
              , MESI_N[x.m-1], ' ', String(x.y).slice(2));
          })
      )
      /* riepilogo scuola */
      , React.createElement('div', {style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:10,marginBottom:10}}
        , kpi(`Incassato ${MESI_L[m-1]}`, eur(tot.incassato), C.green, tot.daIncassare>0 ? `${eur(tot.daIncassare)} ancora da incassare` : 'Tutte le quote incassate')
        , kpi('Compensi dovuti', eur(tot.compenso), C.orange, 'lezioni × tariffa + extra')
        , kpi('Già versati', eur(tot.versato), C.blue, 'compensi, acconti ed extra pagati')
        , kpi('Da versare', eur(Math.max(0, tot.daVersare)), tot.daVersare>0?C.orange:C.green, tot.daVersare<0 ? `versato in più: ${eur(-tot.daVersare)}` : 'dovuto − compensi e acconti versati − compensazioni (gli extra si sommano)')
        , kpi('Saldo di cassa', sgn(tot.saldoCassa), tot.saldoCassa>=0?C.green:C.red, 'incassato − già versato')
        , kpi('Saldo finale', sgn(tot.saldo), tot.saldo>=0?C.green:C.red, 'incassato − (versato + da versare)')
      )
      , Object.keys(metodiTot).length > 0 && chipRow('Incassato per metodo:', fmOrdinaMetodi(metodiTot).map(([k,v]) => chip(k, k, v, C.bg)))
      , Object.keys(versatoMetodiTot).length > 0 && chipRow('Versato per metodo:', fmOrdinaMetodi(versatoMetodiTot).map(([k,v]) => chip(k, k, v, C.blueBg, C.blueBorder)))
      , React.createElement('div', {style:{height:10}})
      , dati.length === 0 && React.createElement('div', {style:{padding:40,textAlign:'center',color:C.textMuted,fontSize:13,background:C.surface,border:`1px solid ${C.border}`,borderRadius:12}}, `Nessun dato per ${MESI_L[m-1]} ${y}.`)
      /* card per docente */
      , dati.map(({ d, nLez, formula, b }) => {
          const aperto = bilEspanso === d.id;
          return React.createElement('div', {key:d.id, style:{background:C.surface,border:`1px solid ${C.border}`,borderLeft:`4px solid ${d.colore||C.gold}`,borderRadius:12,marginBottom:12,overflow:'hidden'}}
            , React.createElement('div', {onClick:()=>setBilEspanso(aperto?null:d.id), style:{padding:'14px 16px',cursor:'pointer',display:'flex',flexWrap:'wrap',gap:12,alignItems:'center'}}
              , React.createElement('div', {style:{flex:'1 1 200px',minWidth:0}}
                , React.createElement('div', {style:{fontSize:15,fontWeight:600}}, d.nome)
                , React.createElement('div', {style:{fontSize:12,color:C.textMuted}}, `${b.righe.length} allievi · ${nLez} lezioni · ${formula}`)
              )
              , [
                  {l:'Incassato', v:eur(b.incassato), c:C.green},
                  {l:'Dovuto', v:eur(b.compenso), c:C.orange},
                  {l:'Versato', v:eur(b.versato), c:C.blue},
                  {l:'Da versare', v:eur(Math.max(0,b.daVersare)), c:b.daVersare>0?C.orange:C.green},
                  {l:'Saldo cassa', v:sgn(b.saldoCassa), c:b.saldoCassa>=0?C.green:C.red},
                  {l:'Saldo finale', v:sgn(b.saldo), c:b.saldo>=0?C.green:C.red},
                ].map(k => React.createElement('div', {key:k.l, style:{textAlign:'right',minWidth:80}}
                  , React.createElement('div', {style:{fontFamily:"'Oswald',sans-serif",fontSize:18,fontWeight:600,color:k.c,lineHeight:1}}, k.v)
                  , React.createElement('div', {style:{fontSize:10,color:C.textDim,textTransform:'uppercase',letterSpacing:'.07em',marginTop:3}}, k.l)
                ))
              , React.createElement('div', {style:{transform:aperto?'rotate(180deg)':'none',transition:'transform .2s',display:'flex'}}, React.createElement(Ic, {n:'chevD', size:16, stroke:C.textMuted}))
            )
            , aperto && React.createElement('div', {style:{borderTop:`1px solid ${C.border}`,padding:'12px 16px',background:C.bg}}
              /* composizione compenso */
              , React.createElement('div', {style:{display:'flex',gap:16,flexWrap:'wrap',fontSize:12,color:C.textMuted,marginBottom:10}}
                , React.createElement('span', null, 'Lezioni: ', React.createElement('b', {style:{color:C.text}}, `${formula} = ${eur(b.compensoLezioni)}`))
                , React.createElement('span', null, 'Extra: ', React.createElement('b', {style:{color:C.text}}, eur(b.extra)))
                , React.createElement('span', null, 'Dovuto: ', React.createElement('b', {style:{color:C.orange}}, eur(b.compenso)))
                , React.createElement('span', null, 'Già versato: ', React.createElement('b', {style:{color:C.blue}}, eur(b.versato)))
                , b.compensazione > 0 && React.createElement('span', {title:'Quote da allievo (sé stesso / figli) trattenute dal compenso'}, 'Compensazione quote: ', React.createElement('b', {style:{color:C.purple||C.gold}}, '−'+eur(b.compensazione)))
                , React.createElement('span', null, b.daVersare>=0?'Da versare: ':'Versato in più: ', React.createElement('b', {style:{color:b.daVersare>0?C.orange:C.green}}, eur(Math.abs(b.daVersare))))
                , b.daIncassare > 0 && React.createElement('span', null, 'Saldo finale a quote incassate: ', React.createElement('b', {style:{color:b.saldoPrevisto>=0?C.green:C.red}}, sgn(b.saldoPrevisto)))
              )
              /* pagamenti già versati al docente nel mese */
              , React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,marginBottom:10,overflowX:'auto'}}
                , React.createElement('div', {style:{padding:'8px 12px',fontSize:11,fontWeight:700,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.07em',borderBottom:`1px solid ${C.border}`}}, 'Compensi ed extra già versati')
                , b.versatiList.length === 0
                  ? React.createElement('div', {style:{padding:'10px 12px',fontSize:12,color:C.textMuted}}, 'Nessun pagamento registrato per questo mese (Contabilità → Spese → categoria Compensi docenti).')
                  : React.createElement('table', {style:{width:'100%',borderCollapse:'collapse',minWidth:520}}
                    , React.createElement('thead', null, React.createElement('tr', null, th('Data'), th('Tipo'), th('Descrizione'), th('Metodo'), th('Importo', true)))
                    , React.createElement('tbody', null
                      , b.versatiList.map((v, i) => { const tp = fmTipoVoceDocente(v); return React.createElement('tr', {key:v.id||i}
                        , td(v.data ? String(v.data).split('-').reverse().join('/') : '—', {fontSize:12,color:C.textMuted,whiteSpace:'nowrap'})
                        , td(React.createElement('span', {style:{fontSize:11,fontWeight:700,color:tp==='extra'?C.purple:tp==='acconto'?C.gold:C.blue,background:tp==='extra'?C.purpleBg:tp==='acconto'?C.goldBg:C.blueBg,borderRadius:8,padding:'2px 8px'}}, TIPO_LBL[tp]))
                        , td(v.desc || '—', {fontSize:12})
                        , td(v.metodo || 'Non indicato', {fontSize:12})
                        , td(eur(v.importo), {textAlign:'right',fontWeight:600,color:C.blue,whiteSpace:'nowrap'})); })
                    )
                  )
              )
              , Object.keys(b.versatoPerMetodo).length > 0 && chipRow('Versato per metodo:', fmOrdinaMetodi(b.versatoPerMetodo).map(([k,v]) => chip(k, k, v, C.blueBg, C.blueBorder)))
              , Object.keys(b.metodiTot).length > 0 && React.createElement('div', {style:{display:'flex',gap:6,flexWrap:'wrap',marginBottom:8,alignItems:'center'}}
                , React.createElement('span', {style:{fontSize:11,color:C.textMuted,fontWeight:600,marginRight:4}}, 'Incassato da allievi:')
                , fmOrdinaMetodi(b.metodiTot).map(([k,v]) => React.createElement('span', {key:k, style:{fontSize:12,background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:'3px 10px'}}, k, ': ', React.createElement('b', null, eur(v))))
              )
              , (Object.keys(b.pagaDocentePerMetodo).length > 0 || b.compLezNonAttribuite > 0 || b.extra > 0) && React.createElement('div', {style:{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10,alignItems:'center'}}
                , React.createElement('span', {style:{fontSize:11,color:C.textMuted,fontWeight:600,marginRight:4}}, 'Metodo per pagare le lezioni:')
                , fmOrdinaMetodi(b.pagaDocentePerMetodo).map(([k,v]) => {
                    // [FM-BILANCIO-BANCA] su BANCA confluiscono anche le lezioni con metodo non ricavabile
                    const dd = k==='BANCA' ? (b.pagaDocenteDaDefinire||0) : 0;
                    return React.createElement('span', {key:k, title: dd>0 ? `di cui ${eur(dd)} da definire (quote non pagate o compensate)` : undefined,
                        style:{fontSize:12,background:C.goldBg,border:`1px solid ${dd>0?C.orangeBorder:C.border}`,borderRadius:10,padding:'3px 10px'}}
                      , k, ': ', React.createElement('b', null, eur(v))
                      , dd>0 && React.createElement('span', {style:{color:C.orange,fontWeight:700,marginLeft:4}}, `⚠ ${eur(dd)} da definire`));
                  })
                , b.compLezNonAttribuite > 0 && React.createElement('span', {style:{fontSize:12,background:C.orangeBg,border:`1px solid ${C.orangeBorder}`,borderRadius:10,padding:'3px 10px'}}, `Collettive/altre (${b.lezNonAttribuite} lez.): `, React.createElement('b', null, eur(b.compLezNonAttribuite)))
                , b.extra > 0 && React.createElement('span', {style:{fontSize:12,background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:'3px 10px'}}, 'Extra: ', React.createElement('b', null, eur(b.extra)))
              )
              /* [FM-BILANCIO-BANCA] alert importo attribuito d'ufficio a BANCA */
              , (b.pagaDocenteDaDefinire||0) > 0 && React.createElement('div', {style:{display:'flex',gap:8,alignItems:'flex-start',fontSize:12,lineHeight:1.5,color:C.orange,background:C.orangeBg,border:`1px solid ${C.orangeBorder}`,borderRadius:10,padding:'8px 12px',marginBottom:10}}
                , React.createElement('span', null, '⚠')
                , React.createElement('span', null
                  , React.createElement('b', null, `${eur(b.pagaDocenteDaDefinire)} da definire`)
                  , ' — lezioni di allievi con quota non ancora pagata (o saldata solo per compensazione): sono state sommate a BANCA. Verifica il metodo quando la quota verrà incassata.'))
              , b.righe.length === 0
                ? React.createElement('div', {style:{fontSize:13,color:C.textMuted,padding:'8px 0'}}, 'Nessun allievo individuale assegnato.')
                : React.createElement('div', {style:{overflowX:'auto',background:C.surface,border:`1px solid ${C.border}`,borderRadius:10}}
                  , React.createElement('table', {style:{width:'100%',borderCollapse:'collapse',minWidth:760}}
                    , React.createElement('thead', null, React.createElement('tr', null, th('Allievo'), th('Corso'), th('Quota', true), th('Stato'), th('Metodo'), th('Data'), th('Lezioni', true), th('Paga docente con')))
                    , React.createElement('tbody', null
                      , b.righe.map(r => React.createElement('tr', {key:r.s.id}
                        , td(r.s.name, {fontWeight:600})
                        , td(r.corsi.join(', '), {color:C.textMuted,fontSize:12})
                        , td(React.createElement('div', null
                            , React.createElement('div', {style:{fontWeight:600,color:r.stato==='pagato'?C.green:C.textMuted}}, eur(r.stato==='pagato'?r.pagatoQuota:r.previsto))
                            , r.quotaParte < 1 && React.createElement('div', {style:{fontSize:10,color:C.textDim}}, `quota ripartita ${Math.round(r.quotaParte*r.nTot)}/${r.nTot}${r.stato==='pagato'?` (su ${eur(r.pagatoTot)})`:''}`)
                          ), {textAlign:'right',whiteSpace:'nowrap'})
                        , td(statoBadge(r.stato))
                        , td(r.metodiLabel || '—', {fontSize:12})
                        , td(r.data ? r.data.split('-').reverse().join('/') : '—', {fontSize:12,color:C.textMuted,whiteSpace:'nowrap'})
                        , td(r.nLez > 0
                            ? React.createElement('div', null
                                , React.createElement('div', {style:{fontWeight:700,color:C.orange}}, eur(r.compLez))
                                , React.createElement('div', {style:{fontSize:10,color:C.textDim}}, r.formulaLez))
                            : React.createElement('span', {style:{color:C.textDim}}, '0'), {textAlign:'right',whiteSpace:'nowrap'})
                        , td(r.nLez > 0
                            ? React.createElement('div', null
                                , React.createElement('span', {style:{fontSize:12,fontWeight:600,color:C.text}}, r.metodoDocente)
                                , r.daDefinire && React.createElement('div', {style:{fontSize:10,fontWeight:700,color:C.orange}}, `⚠ da definire (${r.motivoDaDefinire})`))
                            : React.createElement('span', {style:{color:C.textDim}}, '—'), {whiteSpace:'nowrap'})
                      ))
                    )
                  )
                )
              , renderRipartizione(d, b)
            )
          );
        })
      , ripTabellaMancante && React.createElement('div', {style:{fontSize:12,color:C.orange,background:C.orangeBg,border:`1px solid ${C.orangeBorder}`,borderRadius:10,padding:'8px 12px',marginTop:8}},
          '⚠ La ripartizione del compenso non può essere salvata: esegui la migrazione fm_ripartizione_compenso.sql su Supabase.')
      , React.createElement('div', {style:{fontSize:11,color:C.textDim,marginTop:8,lineHeight:1.5}},
          'Il saldo considera solo le quote mensili effettivamente pagate degli allievi individuali del docente (iscrizioni escluse). ',
          'Se un allievo segue più corsi con docenti diversi, la sua quota è divisa in parti uguali. ',
          'Il compenso include anche le lezioni collettive, i cui allievi non sono attribuiti a un singolo docente.')
    );
  };

  // ── VISTA LISTA ──────────────────────────────────────────────────────────────
  if (!selected) {
    // Il docente non deve mai vedere la lista: mostra spinner mentre arrivano i dati
    if (ruoloDocView === "docente") return (
      React.createElement('div', {style:{display:"flex",alignItems:"center",justifyContent:"center",padding:"80px 20px",gap:12,color:C.textMuted,fontSize:14,fontFamily:"'Open Sans',sans-serif"}}
        , React.createElement('div', {style:{width:20,height:20,border:`2px solid ${C.border}`,borderTopColor:C.gold,borderRadius:"50%",animation:"spin 0.8s linear infinite"}})
        , "Caricamento profilo..."
      )
    );
    return (
    React.createElement('div', { style: {maxWidth:1100,margin:"0 auto",padding:"clamp(12px, 3vw, 32px)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9958}}
      , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:28}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9959}}
        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9960}}
          , React.createElement('h1', { style: {fontFamily:"'Oswald',sans-serif",fontSize:32,fontWeight:600,lineHeight:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9961}}, "Docenti")
          , React.createElement('p', { style: {fontSize:13,color:C.textMuted,marginTop:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9962}}
            , docenti.length, " docenti"
          )
        )
        , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:8}}
          , React.createElement(RefreshBtn)
          , ruoloDocView==="admin" && React.createElement(Btn, { onClick: openNew, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9966}}, React.createElement(Ic, { n: "plus", size: 15, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9966}}), "Nuovo docente" )
        )
      )

      /* ── Selettore anno scolastico ── */
      , ruoloDocView==="admin" && React.createElement('div', {style:{display:'flex',alignItems:'center',gap:8,marginBottom:16,flexWrap:'wrap'}}
          , React.createElement('span',{style:{fontSize:12,color:C.textMuted,fontWeight:600,letterSpacing:'.07em',textTransform:'uppercase'}},'Anno scolastico:')
          , (() => {
              const anniDisp = window.__FM_DATA__&&window.__FM_DATA__.anniScolastici
                ? window.__FM_DATA__.anniScolastici.slice().sort((a,b)=>(b.annoInizio||0)-(a.annoInizio||0))
                : [{annoInizio:annoInizio, annoFine:annoInizio+1}];
              return anniDisp.map(a => {
                const label = `${a.annoInizio}/${String(a.annoFine||a.annoInizio+1).slice(2)}`;
                const sel = String(a.annoInizio)===String(annoSelDoc);
                return React.createElement('button',{key:a.annoInizio, onClick:()=>{ setAnnoSelDoc(a.annoInizio); if (window.__FM_LOAD_LEZIONI_ANNO__) window.__FM_LOAD_LEZIONI_ANNO__(a.annoInizio); },
                  style:{padding:'4px 12px',borderRadius:20,border:`1px solid ${sel?C.teal:C.border}`,background:sel?C.teal:C.bg,color:sel?'#fff':C.textMuted,cursor:'pointer',fontSize:12,fontWeight:sel?700:400,fontFamily:"'Open Sans',sans-serif"}}
                  , label, sel&&' ●');
              });
            })()
        )

      /* ── Tab vista lista (admin): Elenco | Bilancio ── */
      , ruoloDocView==="admin" && React.createElement('div', {style:{display:'flex',gap:4,borderBottom:`1px solid ${C.border}`,marginBottom:18,overflowX:'auto'}}
        , [{id:'elenco',label:'Elenco',icon:'users'},{id:'bilancio',label:'Bilancio',icon:'euro'}].map(t =>
            React.createElement('button', {key:t.id, onClick:()=>setListTabDoc(t.id),
              style:{display:'flex',alignItems:'center',gap:6,padding:'9px 14px',background:'none',border:'none',borderBottom:`2px solid ${listTabDoc===t.id?C.gold:'transparent'}`,color:listTabDoc===t.id?C.gold:C.textMuted,cursor:'pointer',fontSize:13,fontWeight:listTabDoc===t.id?700:500,fontFamily:"'Open Sans',sans-serif",whiteSpace:'nowrap'}}
              , React.createElement(Ic, {n:t.icon, size:14, stroke:listTabDoc===t.id?C.gold:C.textMuted}), t.label))
      )
      , ruoloDocView==="admin" && listTabDoc==="bilancio" && renderBilancioDocenti()
      , !(ruoloDocView==="admin" && listTabDoc==="bilancio") && React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(310px,1fr))",gap:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9969}}
        , (ruoloDocView==="docente"
          ? (()=>{ const did=(_appUserDocView&&_appUserDocView.docenteId)||null; if(did) return (docenti||[]).filter(d=>String(d.id)===String(did)); const ln=(_appUserDocView&&_appUserDocView.nome)||""; return (docenti||[]).filter(d=>d.teacherKey===ln||(d.nome||"").toLowerCase().includes(ln.toLowerCase())); })()
          // Admin: mostra sempre tutti i docenti — l'anno scolastico selezionato filtra
          // solo il loro elenco/conteggio allievi (vedi allievi(d)), non la loro presenza in lista
          : (docenti||[])
        ).map(d=>{
          const all = allievi(d);
          // Il docente non era ancora presente nell'anno scolastico sfogliato (creato dopo)
          const nonPresenteAnno = ruoloDocView==="admin" && d.annoCreazione != null && Number(annoSelDoc) < Number(d.annoCreazione);
          return (
            React.createElement('div', { key: d.id, ...fmLink(()=>{setSelected(d);setTab("profilo");}, {view:"docenti", sub:d.id}),
              style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,
                padding:22,cursor:"pointer",transition:"all 0.18s",borderTop:`3px solid ${d.colore}30`,
                opacity: nonPresenteAnno ? 0.55 : 1},
              onMouseEnter: e=>{e.currentTarget.style.borderColor=d.colore;e.currentTarget.style.borderTopColor=d.colore;},
              onMouseLeave: e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.borderTopColor=d.colore+"30";}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9973}}
              , nonPresenteAnno && React.createElement('div', {style:{fontSize:10,fontWeight:700,letterSpacing:'.06em',color:'#c0392b',background:'#fdecea',border:'1px solid #c0392b40',borderRadius:6,padding:'3px 8px',display:'inline-block',marginBottom:10}}, 'NON PRESENTE IN QUESTO A.S.')
              , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9978}}
                , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9979}}
                  , React.createElement(Avatar, { initials: d.nome.replace("Prof.ssa ","").replace("Prof. ","").split(" ").map(p=>p[0]).join("").slice(0,2).toUpperCase(), hex: d.colore, size: 44, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9980}})
                  , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9981}}
                    , React.createElement('div', { style: {fontSize:15,fontWeight:600,marginBottom:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9982}}, d.nome)
                    , React.createElement('div', { style: {fontSize:12,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9983}}, corsiAssegnatiDocente(d))
                  )
                )
                , ruoloDocView==="admin" && React.createElement('button', { onClick: e=>{e.stopPropagation();openEdit(d);},
                  style: {background:"none",border:"none",cursor:"pointer",padding:6,borderRadius:6,color:C.textMuted},
                  onMouseEnter: ev=>ev.currentTarget.style.background=C.bg,
                  onMouseLeave: ev=>ev.currentTarget.style.background="none", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9986}}
                  , React.createElement(Ic, { n: "edit", size: 15, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9990}})
                )
              )
              , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:10,marginTop:14,paddingTop:14,borderTop:`1px solid ${C.border}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9993}}
                , [
                  {label:"Allievi",  value:all.length,                                      hex:d.colore},
                  {label:"Lez/mese", value:tutteLezioniMese(d,curMonth,curYear).length,        hex:_optionalChain([selected, 'optionalAccess', _88 => _88.id])===d.id?d.colore:C.textMuted},
                  // Compenso visibile sempre (docente vede solo sé stesso nella lista)
                  {label:"Compenso mese", value:`€${fmNumEuro(stipendioMese(d))}`, hex:C.green},
                ].map(s=>(
                  React.createElement('div', { key: s.label, style: {textAlign:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9999}}
                    , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:22,fontWeight:600,color:s.hex,lineHeight:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10000}}, s.value)
                    , React.createElement('div', { style: {fontSize:10,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginTop:3}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10001}}, s.label)
                  )
                ))
              )
              , React.createElement('div', { style: {marginTop:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10005}}
                , React.createElement('span', { style: {fontSize:11,color:C.textDim,background:C.bg,borderRadius:4,padding:"3px 8px",border:`1px solid ${C.border}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10006}}
                  , d.contratto
                )
              )
            )
          );
        })
      )
      , formModalJSX
    )
  );
  } // end if (!selected)

  // ── VISTA DETTAGLIO ──────────────────────────────────────────────────────────
  const MESI_LABEL_L = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
  const MESI_LABEL_S = ["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];

  const all   = allievi(selected);
  const lez   = lezioniD(selected);

  // Lezioni collettive frequentate da UN singolo allievo (per il pannello espandibile nella
  // tab Allievi) — stessa logica di sopra ma per un solo allievo, non filtrata sui "miei".
  const collettiveDiAllievo = (s) => (lessons||[])
    .filter(l => isColl(l) && studentInLesson(l, s.name, s.id) && studAttendance(l, s.name, s.id) !== 'recuperata')
    .sort((a,b) => (b.date||'').localeCompare(a.date||'') || (b.hour||'').localeCompare(a.hour||''));

  const TABS  = [
    {id:"profilo",  label:"Profilo",  icon:"user"},
    {id:"allievi",  label:"Allievi",  icon:"users"},
    {id:"lezioni",  label:"Lezioni",  icon:"calendar"},
    {id:"collettive", label:"Collettive", icon:"group"},
    {id:"compenso", label:"Compenso", icon:"euro"},
    // Tab Impostazioni: docente loggato (sue impostazioni) + admin (sola lettura, solo disponibilità recuperi)
    ...((ruoloDocView==="docente" || ruoloDocView==="admin") ? [{id:"impostazioni", label:"Impostazioni", icon:"settings"}] : []),
  ];
  const stip = stipendioMese(selected);


  // Dati del mese selezionato
  // lezSel/lezPrev = presente+assente+recupero+non_recuperata → usate per il compenso
  // lezSelAll       = tutte le lezioni      → usate per il tab Lezioni
  const lezSel   = lezioniMese(selected, selMese.m, selMese.y);
  const lezPrevM = selMese.m===1 ? 12 : selMese.m-1;
  const lezPrevY = selMese.m===1 ? selMese.y-1 : selMese.y;
  const lezPrev  = lezioniMese(selected, lezPrevM, lezPrevY);
  // Lezioni di PROVA del mese selezionato: NON contano per il compenso (restano
  // fuori da lezioniMese/stipendioMese), ma il docente deve comunque poterle
  // vedere nel dettaglio del mese — evidenziate, per sapere quali sono.
  const lezSelProva = lessons.filter(l => {
    if(!isProva(l)) return false;
    if(!matchTeacher(selected, l.teacher)) return false;
    const [ly,lm] = (l.date||'').split("-").map(Number);
    return ly===selMese.y && lm===selMese.m;
  });
  const altreSel   = altreCompetenzeMese(selected, selMese.m, selMese.y);
  const altrePrev  = altreCompetenzeMese(selected, lezPrevM, lezPrevY);
  const totAltreSel  = altreSel.reduce((t,s)=>t+(s.isAcconto ? -(Number(s.importo)||0) : (Number(s.importo)||0)), 0);
  const totAltrePrev = altrePrev.reduce((t,s)=>t+(s.isAcconto ? -(Number(s.importo)||0) : (Number(s.importo)||0)), 0);
  const stipLezSel  = fmCompensoLezioni(lezSel, selected).tot;
  const stipSel  = stipLezSel + totAltreSel;
  const stipPrev = fmCompensoLezioni(lezPrev, selected).tot + totAltrePrev;
  // [FM-COMPENSAZIONE-DOCENTE] quote da allievo (sé stesso / figli) trattenute dal compenso del mese
  const allieviCompSel = allieviCompDi(selected);
  const haCompSel = allieviCompSel.length > 0;
  const compSel = compensazioneMese(selected, selMese.m, selMese.y, allieviCompSel);
  const nettoSel = stipSel - compSel.totale;
  const lezSelAll = tutteLezioniMese(selected, selMese.m, selMese.y);
  // [FM-LEZ-PAGATE-ALLIEVO] Conteggio delle lezioni PAGATE al docente (stesse di lezSel: presente/assente/recupero/non recuperata,
  // prove escluse) nel mese selezionato, raggruppate per allievo.
  const lezPagatePerAllievo = (() => {
    const mp = new Map();
    lezSel.forEach(l => {
      const nome = (l.student || l.courseId || '—');
      const key = (l.studentId != null && l.studentId !== '') ? 'id:' + String(l.studentId) : 'nm:' + String(nome).trim().toLowerCase();
      if (!mp.has(key)) mp.set(key, { key, nome, tot: 0, imp: 0, presente: 0, assente: 0, recupero: 0, nonRecuperata: 0 });
      const r = mp.get(key);
      r.tot++;
      r.imp += fmImportoLezione(l, selected);
      if (l.attendance === 'presente') r.presente++;
      else if (l.attendance === 'assente') r.assente++;
      else if (l.attendance === 'recupero') r.recupero++;
      else if (l.attendance === 'non_recuperata') r.nonRecuperata++;
    });
    return [...mp.values()].sort((a, b) => b.tot - a.tot || String(a.nome).localeCompare(String(b.nome), 'it'));
  })();

  // andamento anno scolastico (tutte le lezioni per il grafico)
  const andamento = MESI_AS.map(x => {
    const n = tutteLezioniMese(selected, x.m, x.y).length;
    const comp = compensoLezMese(selected, x.m, x.y) + totaleAltreCompetenzeMese(selected, x.m, x.y);
    return { label:MESI_LABEL_S[x.m-1], n, comp, m:x.m, y:x.y,
             isSel: x.m===selMese.m && x.y===selMese.y, isFut: isFuture(x) };
  });
  const maxN = Math.max(...andamento.map(x=>x.n), 1);

  // Selettore mese UI
  const MeseSelector = () => (
    React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 16px",marginBottom:20}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10051}}
      , React.createElement('div', { style: {fontSize:10,color:C.textDim,letterSpacing:"0.1em",textTransform:"uppercase",marginBottom:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10052}}, "Anno scolastico "
          , annoInizio, "/", String(annoInizio+1).slice(-2)
      )
      , React.createElement('div', { style: {display:"flex",gap:6,flexWrap:"wrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10055}}
        , MESI_AS.map(x=>{
          const isS  = x.m===selMese.m && x.y===selMese.y;
          const isF  = isFuture(x);
          const hasD = lezioniMese(selected,x.m,x.y).length > 0;
          return (
            React.createElement('button', { key: `${x.y}-${x.m}`, onClick: ()=>!isF&&setSelMese(x),
              disabled: isF,
              style: {padding:"5px 12px",borderRadius:20,fontSize:12,fontWeight:isS?600:400,
                border:`1px solid ${isS?selected.colore:hasD?selected.colore+"50":C.border}`,
                background: isS ? selected.colore : hasD ? selected.colore+"15" : C.bg,
                color: isS ? C.bg : isF ? C.textDim : hasD ? selected.colore : C.textMuted,
                cursor: isF ? "not-allowed" : "pointer", opacity: isF ? 0.4 : 1,
                transition:"all 0.15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10061}}
              , MESI_LABEL_S[x.m-1]
              , hasD && !isF && React.createElement('span', { style: {display:"inline-block",width:4,height:4,borderRadius:"50%",
                background:isS?C.bg:selected.colore,marginLeft:5,verticalAlign:"middle"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10070}})
            )
          );
        })
      )
    )
  );

  // Grafico andamento anno scolastico (barre cliccabili)
  const GraficoAS = ({tipo="lezioni"}) => (
    React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"16px 20px",marginBottom:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10081}}
      , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10082}}
        , React.createElement('div', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10083}}, "Andamento anno scolastico"

        )
        , React.createElement('div', { style: {fontSize:11,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10086}}
          , tipo==="lezioni"
            ? `Totale: ${andamento.reduce((t,x)=>t+x.n,0)} lezioni`
            : `Totale: €${fmNumEuro(andamento.reduce((t,x)=>t+x.comp,0))}`
        )
      )
      , React.createElement('div', { style: {display:"flex",alignItems:"flex-end",gap:4,height:80}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10092}}
        , andamento.map(x=>(
          React.createElement('div', { key: `${x.y}-${x.m}`, onClick: ()=>!x.isFut&&setSelMese({m:x.m,y:x.y}),
            style: {flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4,
              cursor:x.isFut?"default":"pointer"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10094}}
            , React.createElement('div', { style: {fontSize:9,color:x.isSel?selected.colore:C.textDim,fontWeight:x.isSel?700:400,lineHeight:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10097}}
              , tipo==="lezioni"?(x.isFut?"":x.n):(x.isFut?"":x.n>0?`${(x.comp/1000).toFixed(1)}k`:"")
            )
            , React.createElement('div', { style: {width:"100%",borderRadius:"3px 3px 0 0",
              background: x.isFut ? C.border : x.isSel ? selected.colore : `${selected.colore}45`,
              height:`${x.isFut ? 4 : Math.round((x.n/maxN)*60)+4}px`,
              minHeight:4,transition:"all 0.2s",
              outline: x.isSel ? `2px solid ${selected.colore}` : "none", outlineOffset:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10100}})
            , React.createElement('div', { style: {fontSize:9,color:x.isSel?selected.colore:C.textDim,textTransform:"uppercase",
              fontWeight:x.isSel?700:400}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10105}}, x.label)
          )
        ))
      )
    )
  );

  return (
    React.createElement('div', { style: {maxWidth:1100,margin:"0 auto",padding:"clamp(12px, 3vw, 32px)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10114}}
      , ruoloDocView !== "docente" && React.createElement('button', { onClick: ()=>setSelected(null),
        style: {display:"flex",alignItems:"center",gap:6,background:"none",border:"none",
          cursor:"pointer",color:C.textMuted,fontSize:13,fontFamily:"'Open Sans',sans-serif",marginBottom:20,padding:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10115}}
        , React.createElement(Ic, { n: "left", size: 14, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10118}}), "Tutti i docenti"
      )

      /* Header card */
      , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,marginBottom:24,
        padding:"16px 20px",borderTop:`3px solid ${selected.colore}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10122}}
        , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10124}}
          , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:16,flex:"1 1 auto",minWidth:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10125}}
            , React.createElement(Avatar, { initials: selected.nome.replace("Prof.ssa ","").replace("Prof. ","").split(" ").map(p=>p[0]).join("").slice(0,2).toUpperCase(), hex: selected.colore, size: 56, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10126}})
            , React.createElement('div', {style:{minWidth:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10127}}
              , React.createElement('h1', { style: {fontFamily:"'Oswald',sans-serif",fontSize:"clamp(18px,5vw,26px)",fontWeight:600,marginBottom:4,wordBreak:"break-word"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10128}}, selected.nome)
              /* [FM-COMPENSAZIONE-DOCENTE] il docente è anche allievo (sé stesso e/o figli) */
              , haCompSel && React.createElement('div', { style: {display:"inline-flex",alignItems:"center",gap:6,fontSize:11,fontWeight:700,color:C.gold,background:C.goldBg,border:`1px solid ${C.goldDim||C.border}`,borderRadius:8,padding:"2px 8px",marginBottom:6} }
                  , "\uD83C\uDFB5 Anche allievo: ", allieviCompSel.map(a=>a.name||("#"+a.id)).join(", "))
              , React.createElement('div', { style: {fontSize:13,color:C.textMuted,marginBottom:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10129}}, corsiAssegnatiDocente(selected))
              , React.createElement('div', { style: {display:"flex",gap:8,flexWrap:"wrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10130}}
                , React.createElement('span', { style: {fontSize:11,background:C.goldBg,color:C.gold,border:`1px solid ${C.goldDim}`,borderRadius:4,padding:"2px 8px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10131}}, selected.contratto)
                , selected.dataInizio && React.createElement('span', { style: {fontSize:11,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10132}}, "Dal " , new Date(selected.dataInizio+"T00:00:00").toLocaleDateString("it-IT",{month:"long",year:"numeric"}))
              )
            )
          )
          , React.createElement('div', { style: {display:"flex",gap:8,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10136}}
            , React.createElement('button', {
                onClick: ()=>setShowAmountsDoc(p=>!p),
                title: showAmountsDoc ? "Nascondi importi" : "Mostra importi",
                style:{display:"flex",alignItems:"center",gap:5,padding:"6px 12px",
                  background:C.surface,border:`1px solid ${C.border}`,borderRadius:20,
                  cursor:"pointer",fontFamily:"'Open Sans',sans-serif",fontSize:11,
                  color:C.textMuted,transition:"all 0.15s",whiteSpace:"nowrap"},
                onMouseEnter:e=>{e.currentTarget.style.borderColor=selected.colore;e.currentTarget.style.color=selected.colore;},
                onMouseLeave:e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.textMuted;}
              }
              , React.createElement(Ic, {n: showAmountsDoc?"eye":"eye-off", size:13, stroke:showAmountsDoc?selected.colore:C.textMuted})
              , showAmountsDoc ? "Nascondi" : "Mostra importi"
            )
            , ruoloDocView==="admin" && React.createElement(Btn, { small: true, variant: "secondary", onClick: ()=>openEdit(selected), __self: this, __source: {fileName: _jsxFileName, lineNumber: 10137}}, React.createElement(Ic, { n: "edit", size: 13, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10137}}), "Modifica")
            , ruoloDocView==="admin" && React.createElement(Btn, { small: true, danger: true, onClick: ()=>setModal("del"), __self: this, __source: {fileName: _jsxFileName, lineNumber: 10138}}, React.createElement(Ic, { n: "trash", size: 13, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10138}}))
          )
        )
        /* KPI strip — dati mese selezionato */
        , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:10,marginTop:20,paddingTop:20,borderTop:`1px solid ${C.border}`}, className: "stat-strip", __self: this, __source: {fileName: _jsxFileName, lineNumber: 10142}}
          , [
            {label:"Allievi totali",  value:all.length,                          hex:selected.colore, money:false},
            {label:`Lez. ${MESI_LABEL_S[selMese.m-1]}`, value:lezSelAll.length, hex:C.textMuted, money:false},
            // Tariffa e Compenso sempre visibili (docente vede solo sé stesso)
            {label:"Tariffa/ora",     value:`€${fmNumEuro(selected.tariffaOra)}`,           hex:C.gold, money:true},
            {label:`Compenso ${MESI_LABEL_S[selMese.m-1]}`, value:`€${fmNumEuro(stipSel)}`, hex:C.green, money:true},
          ].map(k=>(
            React.createElement('div', { key: k.label, style: {background:C.bg,borderRadius:10,padding:"12px 14px",border:`1px solid ${C.border}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10149}}
              , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:"clamp(20px,5vw,26px)",fontWeight:600,color:k.hex,lineHeight:1,
                  filter: k.money && !showAmountsDoc ? "blur(7px)" : "none",
                  transition:"filter 0.2s", userSelect: k.money && !showAmountsDoc ? "none" : "auto"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10150}}
                , k.money && !showAmountsDoc ? "••••" : k.value
              )
              , React.createElement('div', { style: {fontSize:10,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginTop:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10151}}, k.label)
            )
          ))
        )
      )

      /* Tabs — scrollabili orizzontalmente su mobile */
      , React.createElement('div', { style: {display:"flex",borderBottom:`1px solid ${C.border}`,marginBottom:22,
          overflowX:"auto",WebkitOverflowScrolling:"touch",
          // Nasconde la scrollbar mantenendo la funzionalità
          scrollbarWidth:"none",msOverflowStyle:"none"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10158}}
        , TABS.map(t=>(
          React.createElement('button', { key: t.id, onClick: ()=>setTab(t.id),
            style: {display:"flex",alignItems:"center",gap:6,padding:"10px 18px",background:"none",
              border:"none",borderBottom:`2px solid ${tab===t.id?selected.colore:"transparent"}`,
              color:tab===t.id?selected.colore:C.textMuted,cursor:"pointer",
              fontFamily:"'Open Sans',sans-serif",fontSize:13,transition:"all 0.15s",marginBottom:-1,
              flexShrink:0,whiteSpace:"nowrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10160}}
            , React.createElement(Ic, { n: t.icon, size: 13, stroke: tab===t.id?selected.colore:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10165}}), t.label
          )
        ))
      )

      /* ── PROFILO ── */
      , tab==="profilo" && (
        React.createElement('div', { style: {display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}, className: "form-2col", __self: this, __source: {fileName: _jsxFileName, lineNumber: 10172}}
          , [
            {label:"Email",    value:selected.email||"—", icon:"mail"},
            {label:"Telefono", value:selected.phone||"—", icon:"phone"},
            {label:"Corsi Assegnati", value:corsiAssegnatiDocente(selected), icon:"music"},
            // Contratto e tariffa sempre visibili (docente vede solo sé stesso)
            {label:"Tipo contratto", value:selected.contratto||"—", icon:"tag"},
            {label:"Tariffa oraria", value:`€${fmNumEuro(selected.tariffaOra)}/h`, icon:"euro"},
            {label:"Data inizio", value:selected.dataInizio||"—", icon:"calendar"},
          ].map(f=>(
            React.createElement('div', { key: f.label, style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"14px 18px",display:"flex",alignItems:"center",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10181}}
              , React.createElement('div', { style: {width:34,height:34,borderRadius:8,background:C.goldBg,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10182}}
                , React.createElement(Ic, { n: f.icon, size: 15, stroke: C.gold, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10183}})
              )
              , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10185}}
                , React.createElement('div', { style: {fontSize:10,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10186}}, f.label)
                , React.createElement('div', { style: {fontSize:14,fontWeight:500,marginTop:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10187}}, f.value)
              )
            )
          ))
          , selected.bio && (
            React.createElement('div', { style: {gridColumn:"1/-1",background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"16px 18px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10192}}
              , React.createElement('div', { style: {fontSize:10,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10193}}, "Biografia")
              , React.createElement('p', { style: {fontSize:13,color:C.textMuted,lineHeight:1.7}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10194}}, selected.bio)
            )
          )
        )
      )

      /* ── ALLIEVI ── */
      , tab==="allievi" && (
        React.createElement('div', null
          , React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}
            , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between"}}
              , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:8}}
                , React.createElement(Ic,{n:"users",size:14,stroke:C.textMuted})
                , React.createElement('span', {style:{fontSize:12,letterSpacing:"0.08em",textTransform:"uppercase",color:C.textMuted}}, "Allievi assegnati")
              )
              , React.createElement('span', {style:{fontSize:12,color:C.textDim}}, all.length, " allievi")
            )
            , all.length===0
              ? React.createElement('div', {style:{textAlign:"center",padding:"48px 0",color:C.textMuted,fontSize:14}}, "Nessun allievo assegnato")
              : all.map((s,i)=>{
                  const espanso = allievoEspanso === s.id;
                  const collettiveAllievo = espanso ? collettiveDiAllievo(s) : [];
                  const repertorioAllievo = espanso ? (s.repertorio||[]) : [];
                  return React.createElement('div', {key:s.id, style:{borderBottom:i<all.length-1?`1px solid ${C.border}`:"none"}}
                    , React.createElement('div', {onClick:()=>setAllievoEspanso(espanso?null:s.id),
                        style:{display:"flex",alignItems:"center",gap:14,padding:"14px 18px",cursor:"pointer"}}
                      , React.createElement(Avatar, {initials:s.name.split(" ").map(p=>p[0]).join("").slice(0,2), hex:selected.colore, size:36})
                      , React.createElement('div', {style:{flex:1}}
                        , React.createElement('div', {style:{fontSize:14,fontWeight:500}}, s.name)
                        , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginTop:2}}, (s._corsiConDocente||[]).join(" · ")||s.instrument, s.level?" · "+s.level:"")
                      )
                      , React.createElement(Badge, {stato:s.status})
                      , React.createElement(Ic,{n:espanso?"chevron-up":"chevron-down",size:14,stroke:C.textDim})
                    )
                    , espanso && React.createElement('div', {style:{padding:"0 18px 18px 18px",display:"flex",flexDirection:"column",gap:14}}
                      /* Attività nei corsi collettivi — anche se condotti da un altro docente */
                      , React.createElement('div', {style:{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 14px"}}
                        , React.createElement('div', {style:{fontSize:11,letterSpacing:"0.06em",textTransform:"uppercase",color:C.purple,marginBottom:8,display:"flex",alignItems:"center",gap:6}}
                          , React.createElement(Ic,{n:"group",size:12,stroke:C.purple}), "Attività nei corsi collettivi"
                        )
                        , collettiveAllievo.length===0
                          ? React.createElement('div', {style:{fontSize:12,color:C.textDim}}, "Nessuna lezione collettiva registrata")
                          : collettiveAllievo.map(l =>
                              React.createElement('div', {key:l.id, style:{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"6px 0",borderBottom:`1px solid ${C.border}`,fontSize:12}}
                                , React.createElement('span', null, new Date(l.date+"T00:00:00").toLocaleDateString("it-IT",{day:"2-digit",month:"2-digit",year:"numeric"}), " · ", l.courseName||"Collettiva")
                                , React.createElement('span', {style:{color: (l.teacher||'')===(selected.nome||'') ? C.green : C.textMuted}}, l.teacher||"—", (l.teacher||'')!==(selected.nome||'') ? " (altro docente)" : "")
                              )
                            )
                      )
                      /* Repertorio dell'allievo — include i brani studiati anche nelle collettive */
                      , React.createElement('div', {style:{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 14px"}}
                        , React.createElement('div', {style:{fontSize:11,letterSpacing:"0.06em",textTransform:"uppercase",color:C.gold,marginBottom:8,display:"flex",alignItems:"center",gap:6}}
                          , React.createElement(Ic,{n:"music",size:12,stroke:C.gold}), "Repertorio"
                        )
                        , repertorioAllievo.length===0
                          ? React.createElement('div', {style:{fontSize:12,color:C.textDim}}, "Nessun brano in repertorio")
                          : repertorioAllievo.map(r =>
                              React.createElement('div', {key:r.id, style:{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"6px 0",borderBottom:`1px solid ${C.border}`,fontSize:12}}
                                , React.createElement('span', null, r.titolo, r.compositore?` — ${r.compositore}`:"")
                                , React.createElement(Badge, {label:r.stato, accentHex: r.stato==='completato'?'green':'gold'})
                              )
                            )
                      )
                    )
                  );
                })
          )
        )
      )

      /* ── COLLETTIVE ── lezioni collettive frequentate dagli allievi individuali di questo
         docente, anche se condotte da un altro docente — prima non c'era alcuna visibilità
         su questa attività. */
      , tab==="collettive" && (
        React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}
          , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between"}}
            , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:8}}
              , React.createElement(Ic,{n:"group",size:14,stroke:C.purple})
              , React.createElement('span', {style:{fontSize:12,letterSpacing:"0.08em",textTransform:"uppercase",color:C.textMuted}}, "Lezioni collettive dei tuoi allievi")
            )
            , React.createElement('span', {style:{fontSize:12,color:C.textDim}}, collettiveConMieiAllievi.length, " lezioni")
          )
          , React.createElement('div', {style:{padding:"10px 20px",fontSize:11,color:C.textDim,borderBottom:`1px solid ${C.border}`}}
            , "Include le lezioni collettive frequentate dai tuoi allievi individuali, anche se condotte da un altro docente."
          )
          , collettiveConMieiAllievi.length===0
            ? React.createElement('div', {style:{textAlign:"center",padding:"48px 0",color:C.textMuted,fontSize:14}}, "Nessuna lezione collettiva registrata per i tuoi allievi")
            : collettiveConMieiAllievi.map(({lezione:l, mieiAllievi}, i) =>
                React.createElement('div', {key:l.id, style:{display:"grid",gridTemplateColumns:"90px 1fr 1fr",gap:12,alignItems:"center",
                  padding:"12px 20px",borderBottom:i<collettiveConMieiAllievi.length-1?`1px solid ${C.border}`:"none",
                  borderLeft:`3px solid ${C.purple}`, background:`${C.purple}06`}}
                  , React.createElement('div', null
                    , React.createElement('div', {style:{fontSize:11,color:C.textDim}}, new Date(l.date+"T00:00:00").toLocaleDateString("it-IT",{day:"2-digit",month:"2-digit"}))
                    , React.createElement('div', {style:{fontSize:13,fontWeight:600,color:C.purple}}, l.hour)
                  )
                  , React.createElement('div', null
                    , React.createElement('div', {style:{fontSize:13,fontWeight:500}}, l.courseName||"Collettiva")
                    , React.createElement('div', {style:{fontSize:11,color:C.textMuted,marginTop:2}}
                      , "Docente: ", React.createElement('span',{style:{color:(l.teacher||'')===(selected.nome||'')?C.green:C.textMuted,fontWeight:600}}, l.teacher||"—")
                    )
                  )
                  , React.createElement('div', {style:{fontSize:12,color:C.textMuted}}
                    , "Tuoi allievi presenti: ", mieiAllievi.map(s=>s.name).join(", ")
                  )
                  /* [FM-COLL-INFO] argomenti, esercizi e brani della lezione (sola lettura) */
                  , React.createElement('div', {style:{gridColumn:"1 / -1", paddingTop:4}}
                    , React.createElement(CollettivaInfoLezione, {lesson:l, repertorio:(_repertorioDocView || window.__repertorio__ || []), compact:true})
                  )
                )
              )
        )
      )

, tab==="lezioni" && (
        React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10284}}
          , React.createElement(MeseSelector, {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10285}})
          , React.createElement(GraficoAS, { tipo: "lezioni", __self: this, __source: {fileName: _jsxFileName, lineNumber: 10286}})
          /* Lista lezioni mese selezionato */
          , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10288}}
            , React.createElement('div', { style: {padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10289}}
              , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10290}}
                , React.createElement(Ic, { n: "calendar", size: 14, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10291}})
                , React.createElement('span', { style: {fontSize:12,letterSpacing:"0.08em",textTransform:"uppercase",color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10292}}
                  , MESI_LABEL_L[selMese.m-1], " " , selMese.y
                )
              )
              , React.createElement('div', { style: {display:"flex",gap:12,alignItems:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10296}}
                , React.createElement('span', { style: {fontSize:12,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10297}}, lezSelAll.length, " lezioni" )
                , lezSelAll.filter(l=>l.attendance==="presente").length>0 && (
                  React.createElement('span', { style: {fontSize:11,background:C.greenBg,color:C.green,border:`1px solid ${C.greenBorder}`,borderRadius:4,padding:"2px 8px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10299}}
                    , lezSelAll.filter(l=>l.attendance==="presente").length, " pres."
                  )
                )
                , lezSelAll.filter(l=>l.attendance==="assente").length>0 && (
                  React.createElement('span', { style: {fontSize:11,background:C.redBg,color:C.red,border:`1px solid ${C.redBorder}`,borderRadius:4,padding:"2px 8px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10304}}
                    , lezSelAll.filter(l=>l.attendance==="assente").length, " ass."
                  )
                )
                , lezSelAll.filter(l=>l.attendance==="non_recuperata").length>0 && (
                  React.createElement('span', { title: "Lezioni non recuperate: pagate al docente", style: {fontSize:11,background:"rgba(100,116,139,0.10)",color:"#64748b",border:"1px solid rgba(100,116,139,0.4)",borderRadius:4,padding:"2px 8px"}}
                    , lezSelAll.filter(l=>l.attendance==="non_recuperata").length, " non rec."
                  )
                )
              )
            )
            , lezSelAll.length===0 ? (
              React.createElement('div', { style: {textAlign:"center",padding:"48px 0",color:C.textMuted,fontSize:14}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10311}}
                , isFuture(selMese) ? "Mese non ancora iniziato" : "Nessuna lezione registrata"
              )
            ) : (
              lezSelAll.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.hour.localeCompare(b.hour)).map((l,i)=>{
                const insHex2 = (typeof INS_HEX !== "undefined" && INS_HEX[l.instrument]) || C.gold;
                return (
                  React.createElement('div', { key: l.id, style: {display:"grid",gridTemplateColumns:"90px 1fr 1fr auto",gap:12,alignItems:"center",
                    padding:"12px 20px",borderBottom:i<lezSelAll.length-1?`1px solid ${C.border}`:"none",
                    borderLeft:`3px solid ${isColl(l)?C.purple:isProva(l)?C.gold:"transparent"}`,
                    background:isColl(l)?`${C.purple}06`:isProva(l)?`${C.gold}0c`:"transparent"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10318}}
                    , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10322}}
                      , React.createElement('div', { style: {fontSize:11,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10323}}, new Date(l.date+"T00:00:00").toLocaleDateString("it-IT",{day:"2-digit",month:"2-digit"}))
                      , React.createElement('div', { style: {fontSize:13,fontWeight:600,color:isColl(l)?C.purple:selected.colore}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10324}}, l.hour)
                    )
                    , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10326}}
                      , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10327}}
                        , React.createElement('span', { style: {fontSize:13,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10328}}
                          , isColl(l)?l.courseName:l.student
                        )
                        , isColl(l) && React.createElement('span', { style: {fontSize:10,background:C.purpleBg,color:C.purple,
                          border:`1px solid ${C.purpleBorder}`,borderRadius:4,padding:"1px 6px",letterSpacing:"0.05em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10331}}, "collettiva")
                        , isProva(l) && React.createElement('span', { style: {fontSize:10,background:`${C.gold}20`,color:C.gold,
                          border:`1px solid ${C.gold}50`,borderRadius:4,padding:"1px 6px",letterSpacing:"0.05em",fontWeight:700}}, "PROVA")
                      )
                      , React.createElement('div', { style: {fontSize:11,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10334}}
                        , isColl(l)
                          ? `${(l.students||[]).length} allievi`
                          : fmTestoPiano(l.topic)||"—"
                      )
                    )
                    , React.createElement('div', { style: {fontSize:12,color:isColl(l)?C.purple:insHex2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10340}}
                      , isColl(l)?`${l.room||"—"}`:`${l.instrument} · ${l.room||"—"}`
                    )
                    , l.attendance
                      ? React.createElement(Badge, { label: (typeof ATT_STYLES!=="undefined"&&ATT_STYLES[l.attendance]&&ATT_STYLES[l.attendance].label) || l.attendance, color: l.attendance==="presente"?"green":l.attendance==="assente"?"red":"gold", __self: this, __source: {fileName: _jsxFileName, lineNumber: 10344}})
                      : React.createElement('span', { style: {fontSize:11,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10345}}, "—")
                    
                  )
                );
              })
            )
          )
          /* Tabella riepilogo anno */
          , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,marginTop:16,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10353}}
            , React.createElement('div', { style: {padding:"14px 20px",borderBottom:`1px solid ${C.border}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10354}}
              , React.createElement('span', { style: {fontSize:12,letterSpacing:"0.08em",textTransform:"uppercase",color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10355}}, "Riepilogo anno scolastico"  )
            )
            , React.createElement('div', { style: {overflowX:"auto", WebkitOverflowScrolling:"touch"}}
            , React.createElement('table', { style: {width:"100%",minWidth:IS_PWA?640:"auto",borderCollapse:"collapse",whiteSpace:"nowrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10357}}
              , React.createElement('thead', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10358}}
                , React.createElement('tr', { style: {borderBottom:`1px solid ${C.border}`,background:C.bg}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10359}}
                  , React.createElement(SortTh,{label:"Mese",         sortKey:"mese",  currentKey:sortKeyDP, dir:sortDirDP, onSort:handleSortDP, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Lezioni",      sortKey:"tot",   currentKey:sortKeyDP, dir:sortDirDP, onSort:handleSortDP, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Presenti",     sortKey:"pres",  currentKey:sortKeyDP, dir:sortDirDP, onSort:handleSortDP, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Assenti",      sortKey:"ass",   currentKey:sortKeyDP, dir:sortDirDP, onSort:handleSortDP, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Recupero",     sortKey:"recu",  currentKey:sortKeyDP, dir:sortDirDP, onSort:handleSortDP, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Da recuperare",sortKey:"rec",   currentKey:sortKeyDP, dir:sortDirDP, onSort:handleSortDP, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Tasso pres.",  sortKey:"tasso", currentKey:sortKeyDP, dir:sortDirDP, onSort:handleSortDP, style:{padding:"10px 18px",fontSize:10}})
                )
              )
              , React.createElement('tbody', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10365}}
                , sortFnDP(MESI_AS.map((x,i)=>{
                  const lm = tutteLezioniMese(selected,x.m,x.y);
                  const pres  = lm.filter(l=>l.attendance==="presente").length;
                  const ass   = lm.filter(l=>l.attendance==="assente").length;
                  const recu  = lm.filter(l=>l.attendance==="recupero").length;
                  const rec   = lm.filter(l=>l.attendance==="in_recupero"||l.inRecupero).length;
                  const attended = lm.filter(l=>l.attendance && l.attendance!=='non_recuperata').length;
                  const tasso = attended>0 ? Math.round((pres/attended)*100) : null;
                  return { x, i, lm, pres, ass, recu, rec, tasso, mese: x.y*100+x.m, tot: lm.length };
                }), (r,k) => {
                  if(k==="mese")  return r.mese;
                  if(k==="tot")   return r.tot;
                  if(k==="pres")  return r.pres;
                  if(k==="ass")   return r.ass;
                  if(k==="recu")  return r.recu;
                  if(k==="rec")   return r.rec;
                  if(k==="tasso") return r.tasso ?? -1;
                  return 0;
                }).map(({x,i,lm,pres,ass,recu,rec,tasso})=>{
                  const isF = isFuture(x);
                  const isS = x.m===selMese.m && x.y===selMese.y;
                  return (
                    React.createElement('tr', { key: `${x.y}-${x.m}`, onClick: ()=>!isF&&setSelMese(x),
                      style: {borderBottom:`1px solid ${C.border}`,
                        background:isS?`${selected.colore}12`:"transparent",
                        cursor:isF?"default":"pointer",opacity:isF?0.45:1,transition:"background 0.12s"},
                      onMouseEnter: e=>{if(!isF&&!isS)e.currentTarget.style.background=C.surfaceHover;},
                      onMouseLeave: e=>{e.currentTarget.style.background=isS?`${selected.colore}12`:"transparent";}}
                      , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,fontWeight:isS?600:400,color:isS?selected.colore:C.text}}
                        , MESI_LABEL_L[x.m-1], " " , x.y
                      )
                      , React.createElement('td', { style: {padding:"11px 18px"}}
                        , React.createElement('span', { style: {fontFamily:"'Oswald',sans-serif",fontSize:20,fontWeight:600,color:isF?C.textDim:lm.length>0?selected.colore:C.textDim}}
                          , isF?"—":lm.length
                        )
                      )
                      , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,color:C.green}}, isF?"—":pres||"—")
                      , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,color:ass>0?C.red:C.textDim}}, isF?"—":ass||"—")
                      , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,color:recu>0?C.blue:C.textDim}}, isF?"—":recu||"—")
                      , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,color:rec>0?C.purple:C.textDim}}, isF?"—":rec||"—")
                      , React.createElement('td', { style: {padding:"11px 18px"}}
                        , !isF && tasso!==null && !isNaN(tasso) ? (
                          React.createElement('div', { style: {display:"flex",alignItems:"center",gap:8}}
                            , React.createElement('div', { style: {flex:1,height:4,background:C.border,borderRadius:2,maxWidth:60}}
                              , React.createElement('div', { style: {height:"100%",borderRadius:2,background:tasso>=80?C.green:tasso>=60?C.gold:C.red,width:`${tasso}%`}})
                            )
                            , React.createElement('span', { style: {fontSize:12,color:tasso>=80?C.green:tasso>=60?C.gold:C.red}}, tasso, "%")
                          )
                        ) : React.createElement('span', { style: {color:C.textDim}}, "—")
                      )
                    )
                  );
                })
              )
              , React.createElement('tfoot', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10404}}
                , React.createElement('tr', { style: {borderTop:`2px solid ${C.border}`,background:C.bg}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10405}}
                  , React.createElement('td', { style: {padding:"11px 18px",fontSize:12,color:C.textMuted,fontWeight:600}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10406}}, "TOTALE ANNO" )
                  , React.createElement('td', { style: {padding:"11px 18px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10407}}
                    , React.createElement('span', { style: {fontFamily:"'Oswald',sans-serif",fontSize:20,fontWeight:600,color:selected.colore}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10408}}
                      , andamento.reduce((t,x)=>t+x.n,0)
                    )
                  )
                  , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,color:C.green}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10412}}, andamento.reduce((t,x)=>t+tutteLezioniMese(selected,x.m,x.y).filter(l=>l.attendance==="presente").length,0))
                  , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,color:C.red}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10413}}, andamento.reduce((t,x)=>t+tutteLezioniMese(selected,x.m,x.y).filter(l=>l.attendance==="assente").length,0))
                  , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,color:C.blue}}, andamento.reduce((t,x)=>t+tutteLezioniMese(selected,x.m,x.y).filter(l=>l.attendance==="recupero").length,0)||"—")
                  , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,color:C.purple}}, andamento.reduce((t,x)=>t+tutteLezioniMese(selected,x.m,x.y).filter(l=>l.attendance==="in_recupero"||l.inRecupero).length,0)||"—")
                  , React.createElement('td', { style: {padding:"11px 18px",fontSize:12,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10414}}, "—")
                )
              )
            )
            )
          )
        )
      )

      /* ── COMPENSO ── */
      , tab==="compenso" && (
        React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10424}}
          , React.createElement(MeseSelector, {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10425}})
          , React.createElement(GraficoAS, { tipo: "compenso", __self: this, __source: {fileName: _jsxFileName, lineNumber: 10426}})
          /* KPI mese selezionato */
          , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:12,marginBottom:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10428}}
            , [
              {label:"Tariffa oraria",    value:`€${fmNumEuro(selected.tariffaOra)}`,             desc:"Base contrattuale",      hex:C.gold},
              {label:`Lezioni ${MESI_LABEL_S[selMese.m-1]} ${selMese.y}`, value:lezSel.length,
               desc: lezSel.length>lezPrev.length?`+${lezSel.length-lezPrev.length} vs mese prec.`:
                     lezSel.length<lezPrev.length?`${lezSel.length-lezPrev.length} vs mese prec.`:"= mese prec.",
               hex:selected.colore},
              {label:`Compenso ${MESI_LABEL_S[selMese.m-1]}`,
               value:`€${fmNumEuro(stipSel)}`,
               desc: totAltreSel!==0
                 ? `di cui €${fmNumEuro(totAltreSel)} altre competenze`
                 : `mese prec.: €${fmNumEuro(stipPrev)}`,
               hex:C.green},
              /* [FM-COMPENSAZIONE-DOCENTE] */
              ...(haCompSel ? [
                {label:`Compensazione ${MESI_LABEL_S[selMese.m-1]}`,
                 value:`${compSel.totale>0?"−":""}€${compSel.totale.toLocaleString("it-IT")}`,
                 desc: compSel.daRegistrare>0 ? `di cui €${compSel.daRegistrare.toLocaleString("it-IT")} da registrare` : "quote da allievo trattenute",
                 hex:C.purple||C.gold},
                {label:`Netto da ricevere`,
                 value:`${nettoSel<0?"-":""}€${fmNumEuro(Math.abs(nettoSel))}`,
                 desc: nettoSel<0 ? "le quote superano il compenso" : "compenso − compensazione",
                 hex:nettoSel<0?C.red:C.teal},
              ] : []),
            ].map(k=>(
              React.createElement('div', { key: k.label, style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"18px 20px",borderTop:`3px solid ${k.hex}30`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10440}}
                , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:28,fontWeight:600,color:k.hex,lineHeight:1,marginBottom:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10441}}, k.value)
                , React.createElement('div', { style: {fontSize:11,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.07em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10442}}, k.label)
                , React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10443}}, k.desc)
              )
            ))
          )
          /* Dettaglio lezioni mese selezionato */
          , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden",marginBottom:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10448}}
            , React.createElement('div', { style: {padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10449}}
              , React.createElement('span', { style: {fontSize:12,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10450}}, "Dettaglio "
                 , MESI_LABEL_L[selMese.m-1], " " , selMese.y
              )
              , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:10} }
                , lezSel.length>0 && React.createElement('button', {
                    onClick: () => setNascondiLezPagate(v => !v),
                    title: nascondiLezPagate ? "Mostra l'elenco delle lezioni pagate" : "Nascondi l'elenco delle lezioni pagate",
                    style: {padding:"4px 10px",borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,fontSize:11,fontWeight:600,cursor:"pointer",fontFamily:"'Open Sans',sans-serif",whiteSpace:"nowrap"}
                  }, nascondiLezPagate ? `Mostra lezioni pagate (${lezSel.length})` : "Nascondi lezioni pagate")
                , React.createElement('span', { style: {fontSize:13,color:C.green,fontWeight:600}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10453}}, "€", fmNumEuro(stipLezSel))
              )
            )
            , (lezSel.length===0 && lezSelProva.length===0) ? (
              React.createElement('div', { style: {textAlign:"center",padding:"32px 0",color:C.textDim,fontSize:13}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10456}}
                , isFuture(selMese)?"Mese non ancora iniziato":"Nessuna lezione registrata questo mese"
              )
            ) : (
              [...(nascondiLezPagate ? [] : lezSel.map(l=>({...l, __prova:false}))), ...lezSelProva.map(l=>({...l, __prova:true}))]
                .sort(fmCmpDataOra)   /* [FM-COMPENSO-ORDINE] data, poi orario */
                .map((l,i,arr)=>(
                React.createElement('div', { key: l.id, style: {display:"grid",gridTemplateColumns:"90px 1fr auto",gap:12,alignItems:"center",
                  padding:"11px 20px",borderBottom:i<arr.length-1?`1px solid ${C.border}`:"none",
                  borderLeft:l.__prova?`3px solid ${C.gold}`:"3px solid transparent",
                  background:l.__prova?`${C.gold}0c`:"transparent"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10461}}
                  , React.createElement('div', { style: {fontSize:12,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10463}}
                    , new Date(l.date+"T00:00:00").toLocaleDateString("it-IT",{day:"2-digit",month:"2-digit"}), " " , l.hour
                  )
                  , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10466}}
                    , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:6}}
                      , React.createElement('span', { style: {fontSize:13,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10467}}, l.student)
                      , l.__prova && React.createElement('span', { style: {fontSize:10,background:`${C.gold}20`,color:C.gold,
                          border:`1px solid ${C.gold}50`,borderRadius:4,padding:"1px 6px",letterSpacing:"0.05em",fontWeight:700}}, "PROVA")
                      , !l.__prova && !fmIsProvaConcerto(l) && fmConvocatiIds(l).includes(String(selected.id)) && !matchTeacher(selected, l.teacher) && React.createElement('span', { style: {fontSize:10,background:`${C.teal}18`,color:C.teal,
                          border:`1px solid ${C.teal}50`,borderRadius:4,padding:"1px 6px",letterSpacing:"0.05em",fontWeight:700}}, "CONVOCATO")   /* [FM-CONVOCATI-COMPENSO] */
                      , !l.__prova && fmIsProvaConcerto(l) && React.createElement('span', { style: {fontSize:10,background:`${C.purple}18`,color:C.purple,
                          border:`1px solid ${C.purple}50`,borderRadius:4,padding:"1px 6px",letterSpacing:"0.05em",fontWeight:700}}, "PROVE CONCERTO")   /* [FM-PROVE-COMPENSO] */
                    )
                    , React.createElement('div', { style: {fontSize:11,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10468}}, fmTestoPiano(l.topic)||"—")
                  )
                  , React.createElement('div', { style: {textAlign:"right",display:"flex",alignItems:"center",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10470}}
                    , l.__prova
                      ? React.createElement('div', { style: {fontSize:12,color:C.textDim,fontStyle:"italic"}}, "non pagata")
                      : React.createElement('div', { style: {fontSize:13,fontWeight:600,color:C.green}}, "€", fmNumEuro(fmImportoLezione(l, selected))
                          , fmPagataAOre(l, selected) && React.createElement('div', { title: `Pagata a ore effettive: €${fmNumEuro(selected.tariffaOra)}/h × ${fmMinutiLezione(l)} min`, style: {fontSize:10,fontWeight:400,color:C.textDim,whiteSpace:"nowrap"} }, fmMinutiLezione(l), " min"))
                    , l.attendance && React.createElement(Badge, { label: (typeof ATT_STYLES!=="undefined"&&ATT_STYLES[l.attendance]&&ATT_STYLES[l.attendance].label) || l.attendance, color: l.attendance==="presente"?"green":l.attendance==="assente"?"red":"gold", __self: this, __source: {fileName: _jsxFileName, lineNumber: 10472}})
                  )
                )
              ))
            )
          )
          /* [FM-LEZ-PAGATE-ALLIEVO] Lezioni pagate nel mese, raggruppate per allievo */
          , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden",marginBottom:16} }
            , React.createElement('div', { style: {padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap"} }
              , React.createElement('span', { style: {fontSize:12,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase"} }, "Lezioni pagate per allievo — ", MESI_LABEL_L[selMese.m-1], " ", selMese.y)
              , React.createElement('span', { style: {fontSize:12,color:C.textMuted} }, lezPagatePerAllievo.length, lezPagatePerAllievo.length===1?" allievo · ":" allievi · ", lezSel.length, lezSel.length===1?" lezione":" lezioni")
            )
            , lezPagatePerAllievo.length===0 ? (
              React.createElement('div', { style: {textAlign:"center",padding:"24px 0",color:C.textDim,fontSize:13} }, "Nessuna lezione pagata questo mese")
            ) : React.createElement('div', null
              , lezPagatePerAllievo.map((r,i) => (
                React.createElement('div', { key: r.key, style: {display:"grid",gridTemplateColumns:"1fr auto auto",gap:14,alignItems:"center",padding:"10px 20px",borderBottom:`1px solid ${C.border}`} }
                  , React.createElement('div', null
                    , React.createElement('div', { style: {fontSize:13,fontWeight:500} }, r.nome)
                    , React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:2} }
                      , [r.presente?`${r.presente} presenti`:null, r.assente?`${r.assente} assenti`:null, r.recupero?`${r.recupero} recuperi`:null, r.nonRecuperata?`${r.nonRecuperata} non recuperate`:null].filter(Boolean).join(" · ")
                    )
                  )
                  , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:18,fontWeight:600,color:selected.colore||C.gold,minWidth:28,textAlign:"right"}, title: "Lezioni pagate" }, r.tot)
                  , React.createElement('div', { style: {fontSize:13,fontWeight:600,color:C.green,minWidth:60,textAlign:"right"} }, "€", fmNumEuro(r.imp))
                )
              ))
              , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"1fr auto auto",gap:14,alignItems:"center",padding:"10px 20px",background:C.bg} }
                , React.createElement('div', { style: {fontSize:12,fontWeight:700,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.07em"} }, "Totale")
                , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:18,fontWeight:600,minWidth:28,textAlign:"right"} }, lezSel.length)
                , React.createElement('div', { style: {fontSize:13,fontWeight:700,color:C.green,minWidth:60,textAlign:"right"} }, "€", fmNumEuro(stipLezSel))
              )
            )
          )
          /* Altre competenze registrate nel mese selezionato (spese collegate al docente, es. rimborsi/bonus) */
          , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden",marginBottom:16}, __self: this }
            , React.createElement('div', { style: {padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between"}, __self: this }
              , React.createElement('span', { style: {fontSize:12,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase"}, __self: this }, "Altre competenze " , MESI_LABEL_L[selMese.m-1], " " , selMese.y)
              , React.createElement('span', { style: {fontSize:13,color:totAltreSel<0?C.red:C.green,fontWeight:600}, __self: this }, totAltreSel<0?"-":"", "€", Math.abs(totAltreSel).toLocaleString("it-IT"))
            )
            , altreSel.length===0 ? (
              React.createElement('div', { style: {textAlign:"center",padding:"24px 0",color:C.textDim,fontSize:13}, __self: this }
                , "Nessuna altra competenza registrata questo mese"
              )
            ) : (
              altreSel.slice().sort((a,b)=>(a.data||"").localeCompare(b.data||"")).map((s,i)=>(
                React.createElement('div', { key: s.id, style: {display:"grid",gridTemplateColumns:"90px 1fr auto",gap:12,alignItems:"center",
                  padding:"11px 20px",borderBottom:i<altreSel.length-1?`1px solid ${C.border}`:"none"}, __self: this }
                  , React.createElement('div', { style: {fontSize:12,color:C.textMuted}, __self: this }
                    , s.data ? new Date(s.data+"T00:00:00").toLocaleDateString("it-IT",{day:"2-digit",month:"2-digit"}) : "—"
                  )
                  , React.createElement('div', {__self: this }
                    , React.createElement('div', { style: {fontSize:13,fontWeight:500,display:"flex",alignItems:"center",gap:6}, __self: this }
                      , s.desc || "Competenza"
                      , s.isAcconto && React.createElement('span', { style:{fontSize:10, fontWeight:700, color:C.gold, background:C.goldBg, border:`1px solid ${C.goldDim}`, borderRadius:6, padding:"1px 6px"} }, "ACCONTO")
                    )
                    , React.createElement('div', { style: {fontSize:11,color:C.textMuted}, __self: this }, s.categoria||"—")
                  )
                  , React.createElement('div', { style: {textAlign:"right",fontSize:13,fontWeight:600,color:s.isAcconto?C.red:C.green}, __self: this }, s.isAcconto?"-":"", "€", (Number(s.importo)||0).toLocaleString("it-IT"))
                )
              ))
            )
          )
          /* [FM-COMPENSAZIONE-DOCENTE] Compensazione quote da allievo (sé stesso / figli) */
          , haCompSel && React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden",marginBottom:16} }
            , React.createElement('div', { style: {padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap"} }
              , React.createElement('span', { style: {fontSize:12,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase"} }, "Compensazione quote allievo " , MESI_LABEL_L[selMese.m-1], " " , selMese.y)
              , React.createElement('span', { style: {fontSize:13,color:compSel.totale>0?(C.purple||C.gold):C.textDim,fontWeight:600} }, compSel.totale>0?"−":"", "€", compSel.totale.toLocaleString("it-IT"))
            )
            , compSel.righe.map((r,i)=>{
                const ST = {
                  registrata:    {l:"Compensata",          c:C.green,    bg:C.greenBg},
                  da_registrare: {l:"Da registrare",       c:C.orange,   bg:C.orangeBg},
                  pagata:        {l:"Già pagata",          c:C.textMuted,bg:C.bg},
                  esonero:       {l:"Esonero",             c:C.textMuted,bg:C.bg},
                  non_dovuta:    {l:"Non dovuta",          c:C.textDim,  bg:C.bg},
                }[r.stato] || {l:r.stato,c:C.textMuted,bg:C.bg};
                return React.createElement('div', { key: r.a.id, style: {display:"grid",gridTemplateColumns:"1fr auto auto",gap:12,alignItems:"center",
                    padding:"11px 20px",borderBottom:i<compSel.righe.length-1?`1px solid ${C.border}`:"none"} }
                  , React.createElement('div', null
                    , React.createElement('div', { style: {fontSize:13,fontWeight:500} }, r.a.name || ("Allievo " + r.a.id))
                    , React.createElement('div', { style: {fontSize:11,color:C.textMuted} },
                        r.a.relazione === 'se_stesso' ? "Sé stesso" : "Allievo collegato (figlio/a)",
                        " · quota mensile €", (Number(r.a.monthlyFee)||0).toLocaleString("it-IT"))
                  )
                  , React.createElement('span', { style: {fontSize:11,fontWeight:700,color:ST.c,background:ST.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"2px 8px",whiteSpace:"nowrap"} }, ST.l)
                  , React.createElement('div', { style: {textAlign:"right",fontSize:13,fontWeight:600,minWidth:70,color:r.importo>0?(C.purple||C.gold):C.textDim} }, r.importo>0?`−€${r.importo.toLocaleString("it-IT")}`:"—")
                );
              })
            , React.createElement('div', { style: {padding:"10px 20px",borderTop:`1px solid ${C.border}`,background:C.bg,display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap"} }
              , React.createElement('span', { style: {fontSize:11,color:C.textDim,lineHeight:1.5,flex:"1 1 220px"} },
                  compSel.daRegistrare>0
                    ? (ruoloDocView==='admin'
                        ? "Le quote “da registrare” sono già scalate dal netto. Registrale in Contabilità per segnarle come pagate (metodo “Compensazione compenso docente”)."
                        : "Le quote “da registrare” sono già scalate dal netto: la segreteria le registrerà come pagate tramite compensazione.")
                    : "Le quote compensate risultano pagate in Contabilità con metodo “Compensazione compenso docente”.")
              , ruoloDocView==='admin' && typeof _setEntrateDocView==='function' && compSel.daRegistrare>0 && React.createElement('button', {
                  onClick: ()=>registraCompensazione(selected, selMese.m, selMese.y), disabled: compSalvando,
                  style: {padding:"7px 14px",borderRadius:8,border:"none",background:C.gold,color:"#fff",fontSize:12,fontWeight:600,cursor:compSalvando?"wait":"pointer",opacity:compSalvando?0.6:1,fontFamily:"'Open Sans',sans-serif",whiteSpace:"nowrap"} },
                  compSalvando ? "Registrazione…" : `Registra in Contabilità (€${compSel.daRegistrare.toLocaleString("it-IT")})`)
            )
          )
          /* Tabella compensi anno scolastico */
          , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10479}}
            , React.createElement('div', { style: {padding:"14px 20px",borderBottom:`1px solid ${C.border}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10480}}
              , React.createElement('span', { style: {fontSize:12,letterSpacing:"0.08em",textTransform:"uppercase",color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10481}}, "Compensi anno scolastico"  )
            )
            , React.createElement('div', { style: {overflowX:"auto", WebkitOverflowScrolling:"touch"}}
            , React.createElement('table', { style: {width:"100%",minWidth:IS_PWA?600:"auto",borderCollapse:"collapse",whiteSpace:"nowrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10483}}
              , React.createElement('thead', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10484}}
                , React.createElement('tr', { style: {borderBottom:`1px solid ${C.border}`,background:C.bg}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10485}}
                  , React.createElement(SortTh,{label:"Mese",    sortKey:"mese",    currentKey:sortKeyDC, dir:sortDirDC, onSort:handleSortDC, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Lezioni", sortKey:"n",       currentKey:sortKeyDC, dir:sortDirDC, onSort:handleSortDC, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Compenso",sortKey:"c",       currentKey:sortKeyDC, dir:sortDirDC, onSort:handleSortDC, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Extra",   sortKey:"extra",   currentKey:sortKeyDC, dir:sortDirDC, onSort:handleSortDC, style:{padding:"10px 18px",fontSize:10}})
                  , haCompSel && React.createElement(SortTh,{label:"Compensaz.", sortKey:"comp", currentKey:sortKeyDC, dir:sortDirDC, onSort:handleSortDC, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement(SortTh,{label:"Totale",  sortKey:"tot",     currentKey:sortKeyDC, dir:sortDirDC, onSort:handleSortDC, style:{padding:"10px 18px",fontSize:10}})
                  , React.createElement('th',{style:{padding:"10px 18px",textAlign:"left",fontSize:10,letterSpacing:"0.08em",textTransform:"uppercase",color:C.textMuted,fontWeight:500}}, "vs mese prec.")
                )
              )
              , React.createElement('tbody', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10491}}
                , sortFnDC(MESI_AS.map((x,i)=>{
                  const pm = x.m===1?12:x.m-1, py = x.m===1?x.y-1:x.y;
                  const n  = lezioniMese(selected,x.m,x.y).length;
                  const np = lezioniMese(selected,pm,py).length;
                  const extra = totaleAltreCompetenzeMese(selected, x.m, x.y);
                  const c  = compensoLezMese(selected, x.m, x.y);
                  const delta = n - np;
                  // TOTALE da versare = compenso lezioni + extra (competenze aggiuntive) − acconti.
                  // totaleAltreCompetenzeMese è già una somma algebrica: gli acconti vi entrano col segno meno.
                  // [FM-COMPENSAZIONE-DOCENTE] − quote da allievo (sé stesso / figli) trattenute dal compenso
                  const comp = haCompSel ? compensazioneMese(selected, x.m, x.y, allieviCompSel).totale : 0;
                  const tot = c + extra - comp;
                  return { x, i, n, np, c, extra, comp, tot, delta, mese: x.y*100+x.m };
                }), (r,k) => {
                  if(k==="mese") return r.mese;
                  if(k==="n")    return r.n;
                  if(k==="c")    return r.c;
                  if(k==="extra")return r.extra;
                  if(k==="comp") return r.comp;
                  if(k==="tot")  return r.tot;
                  return 0;
                }).map(({x,i,n,np,c,extra,comp,tot,delta})=>{
                  const isS = x.m===selMese.m&&x.y===selMese.y;
                  const isF = isFuture(x);
                  return (
                    React.createElement('tr', { key: `${x.y}-${x.m}`, onClick: ()=>!isF&&setSelMese(x),
                      style: {borderBottom:`1px solid ${C.border}`,
                        background:isS?`${selected.colore}12`:"transparent",
                        cursor:isF?"default":"pointer",opacity:isF?0.45:1,transition:"background 0.12s"},
                      onMouseEnter: e=>{if(!isF&&!isS)e.currentTarget.style.background=C.surfaceHover;},
                      onMouseLeave: e=>{e.currentTarget.style.background=isS?`${selected.colore}12`:"transparent";}}
                      , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,fontWeight:isS?600:400,color:isS?selected.colore:C.text}}
                        , MESI_LABEL_L[x.m-1], " " , x.y
                      )
                      , React.createElement('td', { style: {padding:"11px 18px",fontFamily:"'Oswald',sans-serif",fontSize:20,fontWeight:600,color:isF?C.textDim:n>0?selected.colore:C.textDim}}
                        , isF?"—":n
                      )
                      , React.createElement('td', { style: {padding:"11px 18px",fontSize:14,fontWeight:600,color:isF?C.textDim:n>0?C.green:C.textDim}}
                        , isF?"—":n>0?`€${fmNumEuro(c)}`:"—"
                      )
                      , React.createElement('td', { style: {padding:"11px 18px",fontSize:13,fontWeight:extra!==0?600:400,color:isF?C.textDim:extra>0?C.gold:extra<0?C.red:C.textDim}}
                        , isF?"—":extra!==0?`${extra<0?"-":""}€${Math.abs(extra).toLocaleString("it-IT")}`:"—"
                      )
                      , haCompSel && React.createElement('td', { style: {padding:"11px 18px",fontSize:13,fontWeight:comp>0?600:400,color:isF?C.textDim:comp>0?(C.purple||C.gold):C.textDim}}
                        , isF?"—":comp>0?`−€${comp.toLocaleString("it-IT")}`:"—"
                      )
                      , React.createElement('td', { title: haCompSel ? "Compenso + extra − acconti − compensazione quote" : "Compenso + extra − acconti", style: {padding:"11px 18px",fontSize:14,fontWeight:700,color:isF?C.textDim:tot<0?C.red:tot>0?C.teal:C.textDim}}
                        , isF?"—":(n>0||extra!==0||comp!==0)?`${tot<0?"-":""}€${fmNumEuro(Math.abs(tot))}`:"—"
                      )
                      , React.createElement('td', { style: {padding:"11px 18px"}}
                        , !isF && np>0 && (
                          React.createElement('span', { style: {fontSize:12,color:delta>0?C.green:delta<0?C.red:C.textDim,fontWeight:500}}
                            , delta>0?`+${delta}`:delta<0?delta:"="
                          )
                        )
                        , !isF && np===0 && n>0 && React.createElement('span', { style: {fontSize:11,color:C.textDim}}, "primo mese")
                        , isF && React.createElement('span', { style: {color:C.textDim}}, "—")
                      )
                    )
                  );
                })
              )
              , React.createElement('tfoot', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10529}}
                , React.createElement('tr', { style: {borderTop:`2px solid ${C.border}`,background:C.bg}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10530}}
                  , React.createElement('td', { style: {padding:"11px 18px",fontSize:12,color:C.textMuted,fontWeight:600}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10531}}, "TOTALE ANNO" )
                  , React.createElement('td', { style: {padding:"11px 18px",fontFamily:"'Oswald',sans-serif",fontSize:20,fontWeight:600,color:selected.colore}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10532}}
                    , andamento.reduce((t,x)=>t+x.n,0)
                  )
                  , React.createElement('td', { style: {padding:"11px 18px",fontSize:14,fontWeight:600,color:C.green}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10535}}, "€"
                    , fmNumEuro(MESI_AS.reduce((t,x)=>t+compensoLezMese(selected,x.m,x.y),0))
                  )
                  , (() => { const totExtraAnno = MESI_AS.reduce((t,x)=>t+totaleAltreCompetenzeMese(selected,x.m,x.y),0);
                    return React.createElement('td', { style: {padding:"11px 18px",fontSize:13,fontWeight:600,color:totExtraAnno<0?C.red:C.gold}, __self: this }
                      , totExtraAnno<0?"-":"", "€", Math.abs(totExtraAnno).toLocaleString("it-IT")
                    );
                  })()
                  , haCompSel && (() => { const totCompAnno = MESI_AS.filter(x=>!isFuture(x)).reduce((t,x)=>t+compensazioneMese(selected,x.m,x.y,allieviCompSel).totale,0);
                    return React.createElement('td', { style: {padding:"11px 18px",fontSize:13,fontWeight:600,color:totCompAnno>0?(C.purple||C.gold):C.textDim} }
                      , totCompAnno>0?`−€${totCompAnno.toLocaleString("it-IT")}`:"—");
                  })()
                  , (() => { const totNettoAnno = MESI_AS.reduce((t,x)=>t+compensoLezMese(selected,x.m,x.y)+totaleAltreCompetenzeMese(selected,x.m,x.y)
                      - (haCompSel && !isFuture(x) ? compensazioneMese(selected,x.m,x.y,allieviCompSel).totale : 0),0);
                    return React.createElement('td', { title: haCompSel ? "Compenso + extra − acconti − compensazione quote" : "Compenso + extra − acconti", style: {padding:"11px 18px",fontSize:14,fontWeight:700,color:totNettoAnno<0?C.red:C.teal}, __self: this }
                      , totNettoAnno<0?"-":"", "€", fmNumEuro(Math.abs(totNettoAnno))
                    );
                  })()
                  , React.createElement('td', { style: {padding:"11px 18px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10538}})
                )
              )
            )
            )
          )
          /* Pulsante STAMPA RESOCONTO MENSILE — solo admin */
          , ruoloDocView === 'admin' && (
            React.createElement('div', {style:{display:'flex',justifyContent:'flex-end',marginTop:12}}
              , React.createElement('button', {
                  onClick: () => {
                    const mLabel = MESI_LABEL_L[selMese.m-1] + ' ' + selMese.y;
                    const lezioni = lezSel.slice().sort(fmCmpDataOra);
                    const nLez = lezioni.length;
                    const totale = stipLezSel;            // compenso lezioni
                    // Allineato alla colonna TOTALE della tabella: compenso + extra − acconti
                    const _esc = (t) => String(t==null?'':t).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
                    const _eur = (v) => `${v<0?'-':''}€${fmNumEuro(Math.abs(v))}`;
                    const voci = altreSel.slice().sort((a,b)=>(a.data||"").localeCompare(b.data||""));
                    const totExtra   = voci.filter(v=>!v.isAcconto).reduce((t,v)=>t+(Number(v.importo)||0),0);
                    const totAcconti = voci.filter(v=> v.isAcconto).reduce((t,v)=>t+(Number(v.importo)||0),0);
                    // [FM-COMPENSAZIONE-DOCENTE] quote da allievo (sé stesso / figli) trattenute dal compenso
                    const totComp    = haCompSel ? compSel.totale : 0;
                    const righeComp  = haCompSel ? compSel.righe.filter(r => r.importo > 0) : [];
                    const totNetto   = totale + totExtra - totAcconti - totComp;
                    const rowsComp = righeComp.map(r => `
                      <tr style="border-bottom:1px solid #eee;">
                        <td style="padding:8px 12px;font-size:13px;">${_esc(r.a.name||'Allievo')}</td>
                        <td style="padding:8px 12px;font-size:13px;color:#666;">${r.a.relazione==='se_stesso'?'Sé stesso':'Allievo collegato'}</td>
                        <td style="padding:8px 12px;font-size:13px;color:#666;">${r.stato==='registrata'?'Compensata':'Da registrare'}</td>
                        <td style="padding:8px 12px;font-size:13px;text-align:right;font-weight:600;color:#6b21a8;">-€${r.importo.toLocaleString('it-IT')}</td>
                      </tr>`).join('');
                    const rowsVoci = voci.map(v => `
                      <tr style="border-bottom:1px solid #eee;">
                        <td style="padding:8px 12px;font-size:13px;">${v.data ? new Date(v.data+'T00:00:00').toLocaleDateString('it-IT',{day:'2-digit',month:'long'}) : '—'}</td>
                        <td style="padding:8px 12px;font-size:13px;">${_esc(v.desc||'Competenza')}${v.isAcconto?' <span style="font-size:10px;font-weight:700;color:#92400e;background:#fef3c7;border-radius:6px;padding:1px 6px;">ACCONTO</span>':''}</td>
                        <td style="padding:8px 12px;font-size:13px;color:#666;">${_esc(v.categoria||'—')}</td>
                        <td style="padding:8px 12px;font-size:13px;text-align:right;font-weight:600;color:${v.isAcconto?'#991b1b':'#166534'};">${v.isAcconto?'-':''}€${(Number(v.importo)||0).toLocaleString('it-IT')}</td>
                      </tr>`).join('');
                    const rows = lezioni.map((l,i) => `
                      <tr style="border-bottom:1px solid #eee;">
                        <td style="padding:8px 12px;font-size:13px;">${i+1}</td>
                        <td style="padding:8px 12px;font-size:13px;">${new Date(l.date+'T00:00:00').toLocaleDateString('it-IT',{weekday:'short',day:'2-digit',month:'long'})}</td>
                        <td style="padding:8px 12px;font-size:13px;">${l.hour||'—'}</td>
                        <td style="padding:8px 12px;font-size:13px;">${isColl(l)?(l.courseName||'Collettiva'):(l.student||'—')}</td>
                        <td style="padding:8px 12px;font-size:13px;">${fmTestoPiano(l.topic)||'—'}</td>
                        <td style="padding:8px 12px;font-size:13px;text-align:right;white-space:nowrap;">€${fmNumEuro(fmImportoLezione(l, selected))}${fmPagataAOre(l, selected)?`<div style="font-size:10px;color:#999;">${fmMinutiLezione(l)} min</div>`:''}</td>
                        <td style="padding:8px 12px;font-size:12px;text-align:center;"><span style="background:${l.attendance==='presente'?'#dcfce7':l.attendance==='assente'?'#fee2e2':'#fef3c7'};color:${l.attendance==='presente'?'#166534':l.attendance==='assente'?'#991b1b':'#92400e'};padding:2px 8px;border-radius:20px;">${(typeof ATT_STYLES!=="undefined"&&ATT_STYLES[l.attendance]&&ATT_STYLES[l.attendance].label)||l.attendance||'—'}</span></td>
                      </tr>`).join('');
                    const html = `<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Resoconto ${selected.nome||selected.name} — ${mLabel}</title>
<style>body{font-family:'Open Sans',Arial,sans-serif;margin:0;padding:32px;color:#1a1a1a;background:#fff;}h1{font-size:22px;font-weight:700;margin:0 0 4px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:28px;padding-bottom:16px;border-bottom:2px solid #e5e7eb;}
.logo{font-size:18px;font-weight:700;color:#8c1818;}table{width:100%;border-collapse:collapse;}
th{background:#f9fafb;padding:10px 12px;font-size:11px;text-align:left;text-transform:uppercase;letter-spacing:.07em;color:#666;border-bottom:2px solid #e5e7eb;}
.totale{display:flex;justify-content:flex-end;gap:32px;margin-top:20px;padding:16px 20px;background:#f9fafb;border-radius:8px;}
.totale-label{font-size:11px;text-transform:uppercase;letter-spacing:.07em;color:#666;}
.footer{margin-top:40px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:11px;color:#999;text-align:center;}
@media print{body{padding:20px;}}</style></head><body>
<div class="header"><div><div class="logo">🎵 Futuro Musica</div><div style="font-size:11px;color:#999;margin-top:2px;">Generato il ${new Date().toLocaleDateString('it-IT',{day:'2-digit',month:'long',year:'numeric'})}</div></div>
<div style="text-align:right;"><div style="font-size:16px;font-weight:700;">${selected.nome||selected.name||'Docente'}</div><div style="font-size:12px;color:#666;">Tariffa: €${fmNumEuro(selected.tariffaOra)}/ora · ${selected.strumento||'—'}</div></div></div>
<h1>Resoconto mensile — ${mLabel}</h1><div style="font-size:14px;color:#666;margin-bottom:24px;">${nLez} lezioni · compenso lezioni: €${fmNumEuro(totale)}${(voci.length||totComp)?` · totale da versare: ${_eur(totNetto)}`:''}</div>
<table><thead><tr><th>#</th><th>Data</th><th>Ora</th><th>Allievo / Corso</th><th>Argomento</th><th style="text-align:right;">Compenso</th><th style="text-align:center;">Presenza</th></tr></thead>
<tbody>${rows}</tbody></table>
${voci.length ? `<h2 style="font-size:15px;font-weight:700;margin:28px 0 10px;">Competenze extra e acconti</h2>
<table><thead><tr><th>Data</th><th>Descrizione</th><th>Categoria</th><th style="text-align:right;">Importo</th></tr></thead>
<tbody>${rowsVoci}</tbody></table>` : ''}
${righeComp.length ? `<h2 style="font-size:15px;font-weight:700;margin:28px 0 10px;">Compensazione quote allievo</h2>
<table><thead><tr><th>Allievo</th><th>Relazione</th><th>Stato</th><th style="text-align:right;">Importo</th></tr></thead>
<tbody>${rowsComp}</tbody></table>` : ''}
<div class="totale"><div><div class="totale-label">Lezioni</div><div style="font-size:22px;font-weight:700;">${nLez}</div></div>
<div><div class="totale-label">Compenso lezioni</div><div style="font-size:22px;font-weight:700;color:#166534;">€${fmNumEuro(totale)}</div></div>
${totExtra ? `<div><div class="totale-label">Extra</div><div style="font-size:22px;font-weight:700;color:#166534;">+€${totExtra.toLocaleString('it-IT')}</div></div>` : ''}
${totAcconti ? `<div><div class="totale-label">Acconti</div><div style="font-size:22px;font-weight:700;color:#991b1b;">-€${totAcconti.toLocaleString('it-IT')}</div></div>` : ''}
${totComp ? `<div><div class="totale-label">Compensazione quote</div><div style="font-size:22px;font-weight:700;color:#6b21a8;">-€${totComp.toLocaleString('it-IT')}</div></div>` : ''}
<div style="border-left:2px solid #e5e7eb;padding-left:32px;"><div class="totale-label">Totale da versare</div><div style="font-size:26px;font-weight:800;color:${totNetto<0?'#991b1b':'#0f766e'};">${_eur(totNetto)}</div></div></div>
<div class="footer">Futuro Musica — Resoconto compensi ${mLabel} · ${selected.nome||selected.name}</div>
</body></html>`;
                    // Overlay interno con "Indietro" + swipe nella PWA; finestra separata su desktop
                    window.fmApriStampa(html, { titolo: `Resoconto ${selected.nome||selected.name||''} — ${mLabel}` });
                  },
                  style:{display:'flex',alignItems:'center',gap:8,padding:'10px 22px',borderRadius:9,
                    border:'none',background:C.gold,color:'#fff',cursor:'pointer',
                    fontSize:13,fontWeight:600,fontFamily:"'Open Sans',sans-serif",
                    boxShadow:'0 2px 8px rgba(0,0,0,0.15)'}
                }
                , React.createElement(Ic,{n:'download',size:14,stroke:'#fff'})
                , '🖨\uFE0F Stampa resoconto ' + MESI_LABEL_L[selMese.m-1] + ' ' + selMese.y
              )
            )
          )
        )
      )

      /* Modali — sempre renderizzati indipendentemente dal tab */
      , formModalJSX
      , modal==="del" && (
        React.createElement(ConfirmDel, {
          title: "Rimuovi docente" ,
          testo: `Rimuovere ${selected.nome} dall\'organico? Questa azione è irreversibile.`,
          onConfirm: ()=>delDoc(selected.id),
          onClose: ()=>setModal(null), __self: this, __source: {fileName: _jsxFileName, lineNumber: 10549}}
        )
      )

      /* ── IMPOSTAZIONI (docente: complete; admin: sola lettura disponibilità recuperi) ── */
      , tab==="impostazioni" && (ruoloDocView==="docente" || ruoloDocView==="admin") && (
        React.createElement('div', {style:{display:"flex",flexDirection:"column",gap:20}}

          /* ── Nota admin (sola lettura) ── */
          , ruoloDocView==="admin" && React.createElement('div', {style:{padding:"10px 14px",borderRadius:10,fontSize:12,color:C.textMuted,background:C.surface,border:`1px solid ${C.border}`}}
            , `Impostazioni di ${selected.nome||"docente"} — sola lettura. Le disponibilità per i recuperi possono essere modificate solo dal docente.`
          )

          /* ── Mostra/nascondi importi ── */
          , ruoloDocView==="docente" && React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}
            , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:8}}
              , React.createElement(Ic, {n:"eye",size:14,stroke:C.gold})
              , React.createElement('span', {style:{fontSize:12,fontWeight:600,letterSpacing:"0.07em",textTransform:"uppercase",color:C.textMuted}}, "Privacy importi")
            )
            , React.createElement('div', {style:{padding:"16px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:16}}
              , React.createElement('div', null
                , React.createElement('div', {style:{fontSize:13,fontWeight:500,marginBottom:3}}, "Mostra importi e compensi")
                , React.createElement('div', {style:{fontSize:12,color:C.textDim}}, "Quando disattivo, tariffa e compensi sono oscurati con blur")
              )
              , React.createElement('button', {
                  onClick: ()=>setShowAmountsDoc(p=>!p),
                  style:{
                    width:48, height:26, borderRadius:13,
                    background: showAmountsDoc ? selected.colore : C.border,
                    border:"none", cursor:"pointer", position:"relative",
                    transition:"background 0.2s", flexShrink:0,
                  }
                }
                , React.createElement('div', {style:{
                    position:"absolute", top:3,
                    left: showAmountsDoc ? 24 : 4,
                    width:20, height:20, borderRadius:"50%",
                    background:"#fff", transition:"left 0.2s",
                    boxShadow:"0 1px 3px rgba(0,0,0,0.2)"
                  }})
              )
            )
          )

          /* ── Prenotazioni sala prove ── */
          , ruoloDocView==="docente" && React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}
            , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:8}}
              , React.createElement(Ic, {n:"drum",size:14,stroke:C.gold})
              , React.createElement('span', {style:{fontSize:12,fontWeight:600,letterSpacing:"0.07em",textTransform:"uppercase",color:C.textMuted}}, "Sala prove")
            )
            , React.createElement('div', {style:{padding:"16px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:16}}
              , React.createElement('div', null
                , React.createElement('div', {style:{fontSize:13,fontWeight:500,marginBottom:3}}, "Mostra prenotazioni sala prove")
                , React.createElement('div', {style:{fontSize:12,color:C.textDim}}, "Visualizza nel tuo calendario le prenotazioni della sala prove (disattivata di default)")
              )
              , React.createElement('button', {
                  onClick: ()=>{
                    const nuovoValore = !selected.mostraPrenotazioniSala;
                    const updatedDoc = { ...selected, mostraPrenotazioniSala: nuovoValore };
                    setSelected(updatedDoc);
                    setDocenti(prev => prev.map(d => d.id === selected.id ? updatedDoc : d));
                    const sb = window.supabaseClient;
                    if (sb && selected) {
                      sb.from('docenti').update({mostra_prenotazioni_sala: nuovoValore})
                        .eq('id', selected.id)
                        .then(({error})=>{ if(error) console.warn('[FM] mostra_prenotazioni_sala update error:', error.message); });
                    }
                  },
                  style:{
                    width:48, height:26, borderRadius:13,
                    background: selected.mostraPrenotazioniSala ? selected.colore : C.border,
                    border:"none", cursor:"pointer", position:"relative",
                    transition:"background 0.2s", flexShrink:0,
                  }
                }
                , React.createElement('div', {style:{
                    position:"absolute", top:3,
                    left: selected.mostraPrenotazioniSala ? 24 : 4,
                    width:20, height:20, borderRadius:"50%",
                    background:"#fff", transition:"left 0.2s",
                    boxShadow:"0 1px 3px rgba(0,0,0,0.2)"
                  }})
              )
            )
          )

          /* ── Sezioni dashboard visibili ── */
          , ruoloDocView==="docente" && React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}
            , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:8}}
              , React.createElement(Ic, {n:"grid",size:14,stroke:C.gold})
              , React.createElement('span', {style:{fontSize:12,fontWeight:600,letterSpacing:"0.07em",textTransform:"uppercase",color:C.textMuted}}, "Sezioni dashboard")
            )
            , [
                {key:"lezioni",   label:"Calendario lezioni",    desc:"Vista calendario e gestione lezioni"},
                {key:"allievi",   label:"Allievi",               desc:"Schede allievi assegnati"},
                {key:"compenso",  label:"Compensi",              desc:"Storico pagamenti e tariffa"},
                {key:"repertorio",label:"Repertorio",            desc:"Brani e programma musicale"},
                {key:"allegati",  label:"Allegati",              desc:"Documenti e file caricati"},
              ].map((item,i,arr)=>(
              React.createElement('div', {key:item.key, style:{
                  padding:"14px 20px",
                  borderBottom: i<arr.length-1 ? `1px solid ${C.border}` : "none",
                  display:"flex", alignItems:"center", justifyContent:"space-between", gap:16,
                }}
                , React.createElement('div', null
                  , React.createElement('div', {style:{fontSize:13,fontWeight:500,marginBottom:2}}, item.label)
                  , React.createElement('div', {style:{fontSize:12,color:C.textDim}}, item.desc)
                )
                , React.createElement('button', {
                    onClick: ()=>setDocSettings(p=>({...p, panels:{...p.panels, [item.key]:!p.panels[item.key]}})),
                    style:{
                      width:48, height:26, borderRadius:13,
                      background: docSettings.panels[item.key] ? selected.colore : C.border,
                      border:"none", cursor:"pointer", position:"relative",
                      transition:"background 0.2s", flexShrink:0,
                    }
                  }
                  , React.createElement('div', {style:{
                      position:"absolute", top:3,
                      left: docSettings.panels[item.key] ? 24 : 4,
                      width:20, height:20, borderRadius:"50%",
                      background:"#fff", transition:"left 0.2s",
                      boxShadow:"0 1px 3px rgba(0,0,0,0.2)"
                    }})
                )
              )
            ))
          )

          /* ── Disponibilità per recuperi ── */
          , React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}
            , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between"}}
              , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:8}}
                , React.createElement(Ic, {n:"clock",size:14,stroke:C.gold})
                , React.createElement('span', {style:{fontSize:12,fontWeight:600,letterSpacing:"0.07em",textTransform:"uppercase",color:C.textMuted}}, "Disponibilità per recuperi")
              )
              , ruoloDocView==="docente" && React.createElement('button', {
                  onClick: ()=>setDocSettings(p=>({...p,showDisp:!p.showDisp})),
                  style:{display:"flex",alignItems:"center",gap:5,padding:"5px 12px",
                    background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,
                    cursor:"pointer",fontSize:12,color:C.textMuted,fontFamily:"'Open Sans',sans-serif"}
                }
                , React.createElement(Ic,{n:docSettings.showDisp?"x":"plus",size:12,stroke:C.textMuted})
                , docSettings.showDisp ? " Chiudi" : " Aggiungi slot"
              )
            )
            , docSettings.msgDisp && React.createElement('div', {style:{padding:"10px 20px",fontSize:12,
                background: docSettings.msgDisp.ok===true ? C.greenBg : docSettings.msgDisp.ok===false ? C.redBg : C.bg,
                color: docSettings.msgDisp.ok===true ? C.green : docSettings.msgDisp.ok===false ? C.red : C.textMuted,
                borderBottom:`1px solid ${C.border}`}}, docSettings.msgDisp.text)
            /* Lista slot esistenti */
            , docSettings.disponibilita.length === 0 && !docSettings.showDisp && (
              React.createElement('div', {style:{padding:"16px 20px",fontSize:13,color:C.textDim,textAlign:"center"}}
                , ruoloDocView==="admin"
                    ? `${selected.nome||"Questo docente"} non ha ancora configurato nessuna disponibilità per i recuperi: non sarà possibile fissare recuperi con lui/lei.`
                    : "Nessuna disponibilità configurata. Gli allievi non potranno prenotare recuperi."
              )
            )
            , docSettings.disponibilita.length > 0 && (
              React.createElement('div', {style:{borderBottom:docSettings.showDisp?`1px solid ${C.border}`:"none"}}
                , docSettings.disponibilita.map((slot, idx) => (
                  React.createElement('div', {key:idx, style:{
                      display:"flex",alignItems:"center",justifyContent:"space-between",
                      padding:"12px 20px",borderBottom:`1px solid ${C.border}20`
                    }}
                    , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:12}}
                      , React.createElement('span', {style:{fontSize:13,fontWeight:500,textTransform:"capitalize",color:C.text,minWidth:90}}, slot.giorno)
                      , React.createElement('span', {style:{fontSize:13,color:C.textMuted}}, `${slot.oraInizio} — ${slot.oraFine}`)
                    )
                    , ruoloDocView==="docente" && React.createElement('button', {
                        onClick: async ()=>{
                          const prevDisp = docSettings.disponibilita;
                          const prevDoc = selected;
                          const updatedDisp = prevDisp.filter((_,i)=>i!==idx);
                          setDocSettings(p=>({...p,disponibilita:updatedDisp,msgDisp:{ok:null,text:"Salvataggio..."}}));
                          const updatedDoc = { ...selected, disponibilitaRecuperi: updatedDisp };
                          setSelected(updatedDoc);
                          setDocenti(prev => prev.map(d => d.id === selected.id ? updatedDoc : d));
                          const res = await fmSalvaDisponibilitaRecuperi(prevDoc.id, updatedDisp);
                          if (res.ok) {
                            setDocSettings(p=>({...p,msgDisp:{ok:true,text:res.msg}}));
                            setTimeout(()=>setDocSettings(p=>({...p,msgDisp:null})),3000);
                          } else {
                            // ripristina lo stato precedente: lo slot NON è stato rimosso dal DB
                            setDocSettings(p=>({...p,disponibilita:prevDisp,msgDisp:{ok:false,text:res.msg}}));
                            setSelected(prevDoc);
                            setDocenti(prev => prev.map(d => d.id === prevDoc.id ? prevDoc : d));
                          }
                        },
                        style:{background:"none",border:"none",cursor:"pointer",color:C.red,padding:4,borderRadius:4,display:"flex"}
                      }
                      , React.createElement(Ic,{n:"trash",size:14,stroke:C.red})
                    )
                  )
                ))
              )
            )
            /* Form aggiunta slot */
            , ruoloDocView==="docente" && docSettings.showDisp && (
              React.createElement('div', {style:{padding:"16px 20px"}}
                , React.createElement('div', {style:{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:12}}
                  , React.createElement('div', null
                    , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",display:"block",marginBottom:4}}, "Giorno")
                    , React.createElement('select', {
                        value:docSettings.newSlot.giorno,
                        onChange:e=>setDocSettings(p=>({...p,newSlot:{...p.newSlot,giorno:e.target.value}})),
                        style:{width:"100%",padding:"8px 10px",border:`1px solid ${C.border}`,borderRadius:8,
                          fontSize:13,fontFamily:"'Open Sans',sans-serif",background:C.bg,color:C.text}
                      }
                      , ["lunedì","martedì","mercoledì","giovedì","venerdì","sabato"].map(g=>
                          React.createElement('option',{key:g,value:g},g)
                        )
                    )
                  )
                  , React.createElement('div', null
                    , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",display:"block",marginBottom:4}}, "Dalle")
                    , React.createElement('input', {
                        type:"time", value:docSettings.newSlot.oraInizio,
                        onChange:e=>setDocSettings(p=>({...p,newSlot:{...p.newSlot,oraInizio:e.target.value}})),
                        style:{width:"100%",padding:"8px 10px",border:`1px solid ${C.border}`,borderRadius:8,
                          fontSize:13,fontFamily:"'Open Sans',sans-serif",background:C.bg,color:C.text}
                      })
                  )
                  , React.createElement('div', null
                    , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",display:"block",marginBottom:4}}, "Alle")
                    , React.createElement('input', {
                        type:"time", value:docSettings.newSlot.oraFine,
                        onChange:e=>setDocSettings(p=>({...p,newSlot:{...p.newSlot,oraFine:e.target.value}})),
                        style:{width:"100%",padding:"8px 10px",border:`1px solid ${C.border}`,borderRadius:8,
                          fontSize:13,fontFamily:"'Open Sans',sans-serif",background:C.bg,color:C.text}
                      })
                  )
                )
                , React.createElement('div', {style:{display:"flex",justifyContent:"flex-end"}}
                  , React.createElement(Btn, {
                      onClick: async () => {
                        const slot = docSettings.newSlot;
                        if (!slot.giorno || !slot.oraInizio || !slot.oraFine) return;
                        if (slot.oraFine <= slot.oraInizio) {
                          setDocSettings(p=>({...p,msgDisp:{ok:false,text:"L'orario di fine deve essere successivo a quello di inizio."}}));
                          return;
                        }
                        const prevDisp = docSettings.disponibilita;
                        const prevDoc = selected;
                        const updated = [...prevDisp, {...slot}];
                        setDocSettings(p=>({...p,disponibilita:updated,showDisp:false,newSlot:{giorno:"lunedì",oraInizio:"15:00",oraFine:"18:00"},msgDisp:{ok:null,text:"Salvataggio..."}}));
                        // Aggiorna il record in memoria (React state)
                        const updatedDoc = { ...selected, disponibilitaRecuperi: updated };
                        setSelected(updatedDoc);
                        setDocenti(prev => prev.map(d => d.id === selected.id ? updatedDoc : d));
                        // Persisti su Supabase verificando l'esito reale
                        const res = await fmSalvaDisponibilitaRecuperi(prevDoc.id, updated);
                        if (res.ok) {
                          setDocSettings(p=>({...p,msgDisp:{ok:true,text:res.msg}}));
                          setTimeout(()=>setDocSettings(p=>({...p,msgDisp:null})),3000);
                        } else {
                          // ripristina: lo slot NON è stato salvato sul DB
                          setDocSettings(p=>({...p,disponibilita:prevDisp,msgDisp:{ok:false,text:res.msg}}));
                          setSelected(prevDoc);
                          setDocenti(prev => prev.map(d => d.id === prevDoc.id ? prevDoc : d));
                        }
                      }
                    }
                    , React.createElement(Ic,{n:"plus",size:13,stroke:"#fff"}), " Aggiungi"
                  )
                )
              )
            )
          )

          /* ── Informazioni personali ── */
          , ruoloDocView==="docente" && React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}
            , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between"}}
              , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:8}}
                , React.createElement(Ic, {n:"user",size:14,stroke:C.gold})
                , React.createElement('span', {style:{fontSize:12,fontWeight:600,letterSpacing:"0.07em",textTransform:"uppercase",color:C.textMuted}}, "Informazioni personali")
              )
              , !docSettings.profiloForm && React.createElement('button', {
                  onClick: ()=>setDocSettings(p=>({...p, profiloForm:{nome:selected.nome||"", email:selected.email||"", phone:selected.phone||"", bio:selected.bio||""}, msgProfilo:null})),
                  style:{display:"flex",alignItems:"center",gap:5,padding:"5px 12px",
                    background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,
                    cursor:"pointer",fontSize:12,color:C.textMuted,fontFamily:"'Open Sans',sans-serif"}
                }
                , React.createElement(Ic,{n:"edit",size:12,stroke:C.textMuted}), " Modifica"
              )
            )
            , docSettings.profiloForm ? (
              React.createElement('div', {style:{padding:"20px"}}
                , React.createElement('div', {style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:14}}, [
                    {key:"nome",  label:"Nome completo *", type:"text",  placeholder:"Prof. Mario Rossi"},
                    {key:"email", label:"Email",           type:"email", placeholder:"email@esempio.it"},
                    {key:"phone", label:"Telefono",        type:"tel",   placeholder:"+39 333 1234567"},
                  ].map(f=>(
                    React.createElement('div', {key:f.key}
                      , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",display:"block",marginBottom:5}}, f.label)
                      , React.createElement('input', {
                          type:f.type, value:docSettings.profiloForm[f.key],
                          onChange:e=>setDocSettings(p=>({...p,profiloForm:{...p.profiloForm,[f.key]:e.target.value}})),
                          placeholder:f.placeholder,
                          style:{width:"100%",padding:"9px 12px",border:`1px solid ${C.border}`,borderRadius:8,
                            fontSize:13,fontFamily:"'Open Sans',sans-serif",background:C.bg,color:C.text,outline:"none"}
                        })
                    )
                  )))
                , React.createElement('div', {style:{marginBottom:14}}
                  , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",display:"block",marginBottom:5}}, "Biografia")
                  , React.createElement('textarea', {
                      value: docSettings.profiloForm.bio,
                      onChange:e=>setDocSettings(p=>({...p,profiloForm:{...p.profiloForm,bio:e.target.value}})),
                      placeholder:"Formazione, esperienze, specializzazioni...",
                      rows:4,
                      style:{width:"100%",padding:"9px 12px",border:`1px solid ${C.border}`,borderRadius:8,
                        fontSize:13,fontFamily:"'Open Sans',sans-serif",background:C.bg,color:C.text,
                        outline:"none",resize:"vertical"}
                    })
                )
                , docSettings.msgProfilo && React.createElement('div', {style:{padding:"10px 14px",marginBottom:12,
                    borderRadius:8,fontSize:12,
                    background: docSettings.msgProfilo.ok ? C.greenBg : C.redBg,
                    color:       docSettings.msgProfilo.ok ? C.green   : C.red,
                    border:`1px solid ${docSettings.msgProfilo.ok?C.greenBorder:C.redBorder}`}}
                  , docSettings.msgProfilo.text
                )
                , React.createElement('div', {style:{display:"flex",gap:8,justifyContent:"flex-end"}}
                  , React.createElement(Btn, {variant:"secondary", onClick:()=>setDocSettings(p=>({...p,profiloForm:null,msgProfilo:null}))}, "Annulla")
                  , React.createElement(Btn, {
                      disabled: docSettings.savingProfilo || !(docSettings.profiloForm.nome||"").trim(),
                      onClick: async ()=>{
                        setDocSettings(p=>({...p,savingProfilo:true,msgProfilo:null}));
                        try {
                          const f = docSettings.profiloForm;
                          const updated = {...selected, nome:f.nome, email:f.email, phone:f.phone, bio:f.bio};
                          setDocenti(prev=>prev.map(d=>d.id===selected.id?updated:d));
                          setSelected(updated);
                          const sb=window.supabaseClient;
                          if(sb){
                            await sb.from('docenti').update({nome:f.nome,email:f.email||null,phone:f.phone||null,bio:f.bio||null}).eq('id',selected.id);
                            // Aggiorna anche il profilo auth
                            await sb.from('profili').update({nome:f.nome,updated_at:new Date().toISOString()}).eq('id',auth.uid?.()??_appUserDocView?.userId??'');
                          }
                          // Aggiorna _prev in fm_sync per evitare che il realtime sovrascriva
                          if (window.__FM_UPDATE_PREV__ && window.__FM_DATA__) {
                            const newDocenti = (window.__FM_DATA__.docenti||[]).map(d => d.id===selected.id ? updated : d);
                            window.__FM_DATA__.docenti = newDocenti;
                          }
                          setDocSettings(p=>({...p,savingProfilo:false,profiloForm:null,msgProfilo:{ok:true,text:"✓ Profilo aggiornato con successo"}}));
                          setTimeout(()=>setDocSettings(p=>({...p,msgProfilo:null})),3000);
                        } catch(e){
                          setDocSettings(p=>({...p,savingProfilo:false,msgProfilo:{ok:false,text:"Errore: "+e.message}}));
                        }
                      }
                    }
                    , React.createElement(Ic,{n:"check",size:13,stroke:"#fff"}), docSettings.savingProfilo?" Salvataggio...":" Salva modifiche"
                  )
                )
              )
            ) : (
              React.createElement('div', {style:{padding:"16px 20px",display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}
                , [{label:"Nome",      value:selected.nome||"—", icon:"user"},
                   {label:"Email",     value:selected.email||"—", icon:"mail"},
                   {label:"Telefono",  value:selected.phone||"—", icon:"phone"},
                  ].map(f=>(
                  React.createElement('div', {key:f.label, style:{display:"flex",alignItems:"flex-start",gap:10}}
                    , React.createElement(Ic,{n:f.icon,size:14,stroke:C.textDim})
                    , React.createElement('div', null
                      , React.createElement('div', {style:{fontSize:10,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:2}}, f.label)
                      , React.createElement('div', {style:{fontSize:13,color:C.text}}, f.value)
                    )
                  )
                ))
                , selected.bio && React.createElement('div', {style:{gridColumn:"1/-1",marginTop:8,paddingTop:12,borderTop:`1px solid ${C.border}`}}
                  , React.createElement('div', {style:{fontSize:10,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:6}}, "Biografia")
                  , React.createElement('p', {style:{fontSize:13,color:C.textMuted,lineHeight:1.6,margin:0}}, selected.bio)
                )
              )
            )
          )

          /* ── Cambio password ── */
          , ruoloDocView==="docente" && React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}
            , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between"}}
              , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:8}}
                , React.createElement(Ic, {n:"lock",size:14,stroke:C.gold})
                , React.createElement('span', {style:{fontSize:12,fontWeight:600,letterSpacing:"0.07em",textTransform:"uppercase",color:C.textMuted}}, "Sicurezza account")
              )
              , !docSettings.pwForm && React.createElement('button', {
                  onClick: ()=>setDocSettings(p=>({...p,pwForm:{old:"",new1:"",new2:""},msgPw:null})),
                  style:{display:"flex",alignItems:"center",gap:5,padding:"5px 12px",
                    background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,
                    cursor:"pointer",fontSize:12,color:C.textMuted,fontFamily:"'Open Sans',sans-serif"}
                }
                , React.createElement(Ic,{n:"edit",size:12,stroke:C.textMuted}), " Cambia password"
              )
            )
            , docSettings.pwForm ? (
              React.createElement('div', {style:{padding:"20px"}}
                , React.createElement('div', {style:{display:"flex",flexDirection:"column",gap:12,marginBottom:16}}
                  , [{key:"old",  label:"Password attuale *"},
                     {key:"new1", label:"Nuova password *"},
                     {key:"new2", label:"Conferma nuova password *"},
                    ].map(f=>(
                    React.createElement('div', {key:f.key}
                      , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",display:"block",marginBottom:5}}, f.label)
                      , React.createElement('input', {
                          type:"password", value:docSettings.pwForm[f.key],
                          onChange:e=>setDocSettings(p=>({...p,pwForm:{...p.pwForm,[f.key]:e.target.value}})),
                          style:{width:"100%",padding:"9px 12px",border:`1px solid ${C.border}`,borderRadius:8,
                            fontSize:13,fontFamily:"'Open Sans',sans-serif",background:C.bg,color:C.text,outline:"none"}
                        })
                    )
                  ))
                )
                , docSettings.msgPw && React.createElement('div', {style:{padding:"10px 14px",marginBottom:12,borderRadius:8,fontSize:12,
                    background: docSettings.msgPw.ok ? C.greenBg : C.redBg,
                    color:       docSettings.msgPw.ok ? C.green   : C.red,
                    border:`1px solid ${docSettings.msgPw.ok?C.greenBorder:C.redBorder}`}}
                  , docSettings.msgPw.text
                )
                , React.createElement('div', {style:{display:"flex",gap:8,justifyContent:"flex-end"}}
                  , React.createElement(Btn, {variant:"secondary", onClick:()=>setDocSettings(p=>({...p,pwForm:null,msgPw:null}))}, "Annulla")
                  , React.createElement(Btn, {
                      disabled: docSettings.savingPw,
                      onClick: async ()=>{
                        const {old,new1,new2} = docSettings.pwForm;
                        if(!old||!new1||!new2){setDocSettings(p=>({...p,msgPw:{ok:false,text:"Compila tutti i campi"}}));return;}
                        if(new1.length<8){setDocSettings(p=>({...p,msgPw:{ok:false,text:"La nuova password deve essere di almeno 8 caratteri"}}));return;}
                        if(new1!==new2){setDocSettings(p=>({...p,msgPw:{ok:false,text:"Le password non coincidono"}}));return;}
                        setDocSettings(p=>({...p,savingPw:true,msgPw:null}));
                        try {
                          const sb=window.supabaseClient;
                          if(sb){
                            // Verifica password attuale con re-auth
                            const email = selected.email || _appUserDocView?.email || "";
                            const {error:signErr} = await sb.auth.signInWithPassword({email, password:old});
                            if(signErr) throw new Error("Password attuale errata");
                            const {error:updErr} = await sb.auth.updateUser({password:new1});
                            if(updErr) throw new Error(updErr.message);
                          }
                          setDocSettings(p=>({...p,savingPw:false,pwForm:null,msgPw:{ok:true,text:"✓ Password aggiornata con successo"}}));
                          setTimeout(()=>setDocSettings(p=>({...p,msgPw:null})),3000);
                        } catch(e){
                          setDocSettings(p=>({...p,savingPw:false,msgPw:{ok:false,text:"Errore: "+e.message}}));
                        }
                      }
                    }
                    , React.createElement(Ic,{n:"check",size:13,stroke:"#fff"}), docSettings.savingPw?" Aggiornamento...":" Aggiorna password"
                  )
                )
              )
            ) : (
              React.createElement('div', {style:{padding:"16px 20px",display:"flex",alignItems:"center",gap:12}}
                , React.createElement(Ic,{n:"lock",size:16,stroke:C.textDim})
                , React.createElement('span', {style:{fontSize:13,color:C.textMuted}}, "Password protetta — clicca \"Cambia password\" per modificarla")
              )
            )
          )

          /* ── Google Calendar ── */
          , ruoloDocView==="docente" && React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}
            , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:8}}
              , React.createElement('span',{style:{fontSize:16}},'📅')
              , React.createElement('span', {style:{fontSize:12,fontWeight:600,letterSpacing:"0.07em",textTransform:"uppercase",color:C.textMuted}}, "Google Calendar")
            )
            , React.createElement('div', {style:{padding:"16px 20px"}}
              , typeof GoogleCalendarSectionSimple !== 'undefined'
                ? React.createElement(GoogleCalendarSectionSimple, {appUser: _appUserDocView, userRuolo: 'docente'})
                : React.createElement('div',{style:{fontSize:13,color:C.textMuted}},'⏳ Caricamento...')
            )
          )

          /* ── Aggiornamento app ── */
          // L'app controlla da sola nuove versioni ogni pochi minuti, ma in modalità PWA
          // (soprattutto su iOS, quando l'app resta sospesa in background a lungo) può
          // capitare che l'aggiornamento automatico non scatti subito. Questo pulsante
          // forza la pulizia di service worker e cache locali e ricarica da zero,
          // garantendo di ripartire sempre con l'ultima versione pubblicata.
          , ruoloDocView==="docente" && React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}
            , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:8}}
              , React.createElement(Ic, {n:"refresh",size:14,stroke:C.gold})
              , React.createElement('span', {style:{fontSize:12,fontWeight:600,letterSpacing:"0.07em",textTransform:"uppercase",color:C.textMuted}}, "Aggiornamento app")
            )
            , React.createElement('div', {style:{padding:"16px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:16}}
              , React.createElement('div', null
                , React.createElement('div', {style:{fontSize:13,fontWeight:500,marginBottom:3}}, "Forza aggiornamento")
                , React.createElement('div', {style:{fontSize:12,color:C.textDim}}, "Se qualcosa sembra non aggiornato (es. dati mancanti in modalità app), usa questo pulsante")
              )
              , React.createElement('button', {
                  onClick: async ()=>{
                    try {
                      if ('serviceWorker' in navigator) {
                        const regs = await navigator.serviceWorker.getRegistrations();
                        await Promise.all(regs.map(r=>r.unregister()));
                      }
                      if (window.caches && caches.keys) {
                        const keys = await caches.keys();
                        await Promise.all(keys.map(k=>caches.delete(k)));
                      }
                    } catch(e) { console.warn('[FM] forza aggiornamento:', e); }
                    window.__FM_ALLOW_EXIT__ = true;
                    const url = new URL(window.location.href);
                    url.searchParams.set('_r', Date.now());
                    window.location.replace(url.toString());
                  },
                  style:{display:'flex',alignItems:'center',gap:6,padding:'8px 16px',borderRadius:9,
                    border:`1px solid ${C.border}`,background:C.bg,color:C.text,cursor:'pointer',
                    fontSize:12,fontWeight:600,fontFamily:"'Open Sans',sans-serif",flexShrink:0}
                }
                , React.createElement(Ic,{n:"refresh",size:13,stroke:C.text}), " Aggiorna ora"
              )
            )
          )

        )
      )
    )
  );
};
// ═══════════════════════════════════════════════════════════════════════════════
// SIDEBAR NAVIGATION
// ═══════════════════════════════════════════════════════════════════════════════
// Permessi navigazione per ruolo (sidebar): false = voce nascosta
const ROLE_PERMS = {
  admin:   {dashboard:true, allievi:true, docenti:true, corsi:true, calendario:true, concerti:true,  contabilita:true, repertorio:true, allegati:true, biblioteca:true, utenti:true,  impostazioni:true,  schedaScuola:true,  modulistica:true,  notifiche:true, reminders:true,  notifiche_settings:true,  sala_prove:true,  messaggi:true, googleCalendar:false, cestino:true  },
  docente: {dashboard:true, allievi:true, docenti:true, corsi:false, calendario:true, concerti:true,  contabilita:true, repertorio:true, allegati:true, biblioteca:true, utenti:false, impostazioni:false, schedaScuola:false, modulistica:false, notifiche:true, reminders:false, notifiche_settings:false, sala_prove:false, messaggi:true, googleCalendar:true,  cestino:false },
  allievo: {dashboard:true, allievi:true, docenti:false,corsi:false, calendario:true, concerti:false, contabilita:true, repertorio:true, allegati:false,biblioteca:true, utenti:false, impostazioni:false, schedaScuola:false, modulistica:false, notifiche:true, reminders:false, notifiche_settings:false, sala_prove:false, messaggi:true, googleCalendar:true,  cestino:false },
  // Ruolo band: accede solo alla sala prove
  band:    {dashboard:false,allievi:false,docenti:false,corsi:false, calendario:false,concerti:false, contabilita:false,repertorio:false,allegati:false,biblioteca:false,utenti:false, impostazioni:false, schedaScuola:false, modulistica:false, notifiche:true,  reminders:false, notifiche_settings:false, sala_prove:true,  messaggi:false, googleCalendar:false, cestino:false },
};

// Rileva se l'app è aperta come PWA (standalone) — usato per menu più snello
// Rileva modalità PWA con più metodi:
// 1. display-mode standalone (Chrome/Android installato)
// 2. navigator.standalone (iOS Safari installato)
// 3. Parametro URL ?pwa=1 (test manuale)
// 4. SessionStorage (persiste durante la sessione PWA)
const _isPwaMedia    = window.matchMedia('(display-mode: standalone)').matches;
const _isPwaIOS      = window.navigator.standalone === true;
const _isPwaParam    = new URLSearchParams(window.location.search).get('pwa') === '1';
const _isPwaSession  = sessionStorage.getItem('fm_pwa') === '1';
const IS_PWA = _isPwaMedia || _isPwaIOS || _isPwaParam || _isPwaSession;
// Salva in sessione così rimane attivo anche navigando senza il parametro
if (IS_PWA) sessionStorage.setItem('fm_pwa', '1');

// ── Aggiornamento SW: mostra banner quando il Service Worker si aggiorna ──────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', event => {
    // [FM-PUSH-MSG-WA] push WhatsApp arrivato: suono personalizzato (evita il doppio suono se il realtime è già scattato)
    if (event.data?.type === 'FM_MSG_PUSH') {
      try { if (window.FM_SUONO_MSG && Date.now() - (window.__fmSuonoMsgTs || 0) > 5000) window.FM_SUONO_MSG.play(); } catch (e) {}
      return;
    }
    // [FM-FIX-BANNER-AGGIORNA] SW_UPDATED è gestito SOLO da webapp.html (aggiornaQuandoLibero): un unico avviso, che salva prima i dati
    // e non interrompe chi sta lavorando. Il vecchio banner blu qui duplicava l'avviso e usava un reload() secco.
  });
}

// ── Menu PWA (sottoinsieme snello per mobile) ────────────────────────────────
// Modifica qui per personalizzare cosa appare nella versione PWA per ogni ruolo.
// Desktop usa sempre ROLE_PERMS completo — questa lista vale SOLO per PWA.
// [FM-PWA-CONCERTI-ADMIN] in PWA il menu Concerti è visibile SOLO all'ADMIN (finisce nel menu "Altro"); nascosto a docenti e allievi.
const PWA_PERMS = {
  admin:   {dashboard:true, allievi:true, docenti:true, corsi:true, calendario:true, concerti:true, contabilita:true, repertorio:true, allegati:false, biblioteca:false, utenti:false, impostazioni:false, schedaScuola:false, modulistica:false, notifiche:true, reminders:false, notifiche_settings:false, sala_prove:true, googleCalendar:false, cestino:false },
  docente: {dashboard:true, allievi:true, docenti:true, corsi:false, calendario:true, concerti:false,contabilita:true, repertorio:true, allegati:true,  biblioteca:true,  utenti:false, impostazioni:false, schedaScuola:false, modulistica:false, notifiche:true, reminders:false, notifiche_settings:false, sala_prove:false, googleCalendar:true,  cestino:false },
  allievo: {dashboard:true, allievi:true, docenti:false,corsi:false, calendario:true, concerti:false, contabilita:true, repertorio:true, allegati:false, biblioteca:true,  utenti:false, impostazioni:false, schedaScuola:false, modulistica:false, notifiche:true, reminders:false, notifiche_settings:false, sala_prove:false, googleCalendar:true,  cestino:false },
  band:    {dashboard:false,allievi:false,docenti:false,corsi:false, calendario:false,concerti:false, contabilita:false,repertorio:false,allegati:false, biblioteca:false, utenti:false, impostazioni:false, schedaScuola:false, modulistica:false, notifiche:true,  reminders:false, notifiche_settings:false, sala_prove:true, googleCalendar:false, cestino:false },
};

// Etichette abbreviate SOLO per la modalità PWA/mobile (bottom-nav e menu "Altro").
// Il desktop continua a usare le etichette complete di NAV_ITEMS / _labelOverridesSB.
// Valgono per qualunque ruolo:
const PWA_LABEL_OVERRIDES = {
  dashboard:  "Home",
  calendario: "Lezioni",
};
// Valgono solo per chi ha fatto login con quel ruolo specifico (chiave = _userRoleSB):
const PWA_ROLE_LABEL_OVERRIDES = {
  docenti:     { docente: "Dati" },                                // "Docenti" / "Dati docente" -> "Dati" (solo DOCENTE)
  allievi:     { admin: "Allievi", docente: "Allievi", allievo: "Dati" }, // ADMIN/DOCENTE: "Allievi" — ALLIEVO: "Dati"
  contabilita: { docente: "Mensili", allievo: "QUOTE" },            // "Compensi & Rimborsi" -> "Mensili" (DOCENTE) — "Quote sociali" -> "QUOTE" (ALLIEVO)
  repertorio:  { allievo: "BRANI" },                                // "Repertorio" -> "BRANI" (solo ALLIEVO)
};
// Ordine custom della bottom-nav SOLO per la modalità PWA/mobile, per ruolo di login.
// Gli id non elencati qui mantengono l'ordine di NAV_ITEMS e finiscono, se non tra i primi 5, nel menu "Altro".
const PWA_NAV_ORDER = {
  docente: ["dashboard","docenti","allievi","calendario","contabilita"],
};

const NAV_ITEMS = [
  { id:"dashboard",   label:"Dashboard",    icon:"grid"     },
  { id:"allievi",     label:"Allievi",      icon:"users"    },
  { id:"docenti",     label:"Docenti",      icon:"user"     },
  { id:"corsi",       label:"Corsi",        icon:"courses"  },
  { id:"calendario",  label:"Calendario",   icon:"calendar",
    subItems: [
      { qaKey:"showCalendario", label:"Calendario",    icon:"cal"      },
      { qaKey:"showRecuperi",   label:"Recuperi",      icon:"clock"    },
      { qaKey:"showElenco",     label:"Elenco lezioni", icon:"list", adminOnly:true },
      { qaKey:"showSalaProve",  label:"Sala Prove",     icon:"drum", adminOnly:false },
    ]
  },
  { id:"concerti",    label:"Concerti",     icon:"mic"      },
  { id:"contabilita", label:"Contabilità",  icon:"euro"     },
  { id:"repertorio",  label:"Repertorio",   icon:"music"    },
  { id:"allegati",    label:"Allegati",     icon:"paperclip"},
  { id:"biblioteca",  label:"Manuali & Libri", icon:"courses"},
  { id:"messaggi",    label:"Messaggi",     icon:"mail"     },
  { id:"utenti",      label:"Utenti",       icon:"shield"   },
  { id:"notifiche",   label:"Notifiche",    icon:"bell"     },
  { id:"reminders",          label:"Reminders WA",       icon:"phone"   },
  { id:"notifiche_settings", label:"Config. Notifiche",  icon:"bell"    },
  { id:"sala_prove",  label:"Sala Prove",   icon:"drum"     },
  { id:"googleCalendar", label:"Google Calendar", icon:"calendar" },
  { id:"cestino",     label:"Cestino",      icon:"trash"    },
];

// ─── CESTINO GLOBALE — solo admin ──────────────────────────────────────────
// Mostra i record eliminati da QUALUNQUE tabella (studenti, docenti, corsi,
// lezioni, ecc.), con possibilità di ripristino entro 30gg. Passati i 30gg,
// window.__FM_CESTINO_PURGA_SCADUTI__() (chiamato al mount) li elimina da solo.
const CESTINO_LABEL_TABELLA = {
  studenti: 'Allievo', docenti: 'Docente', corsi: 'Corso', lezioni: 'Lezione',
  quote: 'Quota/Pagamento', spese: 'Spesa/Rimborso', concerti: 'Concerto/Evento',
  allegati: 'Allegato', prenotazioni_sala: 'Prenotazione sala',
};
function cestinoEtichettaRecord(tabella, dati) {
  if (!dati) return '(dati non disponibili)';
  const dataFmt = (iso) => { try { return new Date(iso+'T00:00:00').toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit',year:'numeric'}); } catch(e) { return iso||''; } };
  switch (tabella) {
    case 'studenti':
      return dati.nome || '(allievo senza nome)';
    case 'docenti':
      return dati.nome || '(docente senza nome)';
    case 'corsi':
      return dati.nome || '(corso senza nome)';
    case 'lezioni': {
      const chi = dati.student || dati.contact_name || (dati.nuovo_iscritto ? 'Nuovo iscritto' : 'Lezione');
      const quando = [dati.data ? dataFmt(dati.data) : null, dati.ora ? dati.ora.slice(0,5) : null].filter(Boolean).join(' ');
      return chi + (quando ? ' — ' + quando : '');
    }
    case 'quote':
      return (dati.studente_nome || 'Quota') + (dati.mese && dati.anno ? ` — ${dati.mese}/${dati.anno}` : '') + (dati.importo ? ` (€${dati.importo})` : '');
    case 'spese':
      return (dati.descrizione || dati.categoria || 'Spesa') + (dati.importo ? ` — €${dati.importo}` : '');
    case 'concerti':
      return (dati.titolo || 'Evento') + (dati.data ? ' — ' + dataFmt(dati.data) : '');
    case 'allegati':
      return dati.file_name || dati.descrizione || (dati.allievo_nome ? 'Allegato di ' + dati.allievo_nome : 'Allegato');
    case 'prenotazioni_sala':
      return (dati.richiedente || 'Prenotazione') + (dati.data ? ' — ' + dataFmt(dati.data) + (dati.ora_inizio ? ' ' + dati.ora_inizio.slice(0,5) : '') : '');
    default:
      return dati.nome || dati.titolo || dati.file_name || dati.descrizione || dati.id || '(senza nome)';
  }
}
const CestinoView = ({ userRuolo:_ruoloCestino }) => {
  const [voci, setVoci] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState('tutti');
  const [busy, setBusy] = useState(null);

  const carica = () => {
    const sb = window.supabaseClient;
    if (!sb) { setLoading(false); return; }
    setLoading(true);
    sb.from('cestino').select('*').order('eliminato_il', {ascending:false}).then(({data, error}) => {
      setVoci(error ? [] : (data||[]));
      setLoading(false);
    });
  };

  React.useEffect(() => {
    if (window.__FM_CESTINO_PURGA_SCADUTI__) window.__FM_CESTINO_PURGA_SCADUTI__().then(carica);
    else carica();
  }, []);

  if (_ruoloCestino !== 'admin') {
    return React.createElement('div', {style:{padding:40,textAlign:'center',color:C.textMuted}}, 'Sezione riservata all\'amministratore.');
  }

  const tabelle = ['tutti', ...Object.keys(CESTINO_LABEL_TABELLA)];
  const vociFiltrate = filtro === 'tutti' ? voci : voci.filter(v => v.tabella === filtro);

  const giorniRimasti = (eliminatoIl) => {
    const scadenza = new Date(eliminatoIl).getTime() + 30*24*60*60*1000;
    return Math.max(0, Math.ceil((scadenza - Date.now()) / (24*60*60*1000)));
  };

  const ripristina = async (id) => {
    setBusy(id);
    const r = await window.__FM_CESTINO_RIPRISTINA__(id);
    setBusy(null);
    if (r.error) alert('Errore ripristino: ' + r.error);
    else carica();
  };
  const eliminaDef = async (id) => {
    if (!confirm('Eliminare definitivamente questa voce dal cestino? Non sarà più recuperabile.')) return;
    setBusy(id);
    const r = await window.__FM_CESTINO_ELIMINA_DEF__(id);
    setBusy(null);
    if (r.error) alert('Errore: ' + r.error);
    else carica();
  };
  const svuota = async () => {
    if (!confirm(`Svuotare TUTTO il cestino? Verranno eliminate definitivamente ${voci.length} voci, in modo irreversibile.`)) return;
    setBusy('__all__');
    const r = await window.__FM_CESTINO_SVUOTA__();
    setBusy(null);
    if (r.error) alert('Errore: ' + r.error);
    else carica();
  };

  return (
    React.createElement('div', {style:{padding:'24px 28px', maxWidth:900}}
      , React.createElement('div', {style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}
        , React.createElement('h2', {style:{fontSize:20,fontWeight:700,margin:0}}, '🗑️ Cestino')
        , voci.length > 0 && React.createElement(Btn, {danger:true, small:true, onClick:svuota, disabled:busy==='__all__'}
            , React.createElement(Ic,{n:'trash',size:13,stroke:'#fff'}), 'Svuota cestino (' + voci.length + ')')
      )
      , React.createElement('div', {style:{fontSize:13,color:C.textMuted,marginBottom:18}}
        , 'I record eliminati restano qui 30 giorni prima di essere rimossi automaticamente. Solo l\'amministratore può vederli e ripristinarli.')
      , React.createElement('div', {style:{display:'flex',gap:8,flexWrap:'wrap',marginBottom:18}}
        , tabelle.map(t => React.createElement('button', {key:t, onClick:()=>setFiltro(t),
            style:{padding:'6px 14px',borderRadius:8,border:`1px solid ${filtro===t?C.gold:C.border}`,
              background:filtro===t?C.goldBg:'none',color:filtro===t?C.gold:C.textMuted,cursor:'pointer',
              fontSize:12,fontFamily:"'Open Sans',sans-serif",fontWeight:filtro===t?600:400}}
          , t==='tutti' ? `Tutti (${voci.length})` : `${CESTINO_LABEL_TABELLA[t]} (${voci.filter(v=>v.tabella===t).length})`))
      )
      , loading ? React.createElement('div',{style:{textAlign:'center',padding:40,color:C.textDim}}, '⏳ Caricamento…')
      : vociFiltrate.length === 0 ? React.createElement('div',{style:{textAlign:'center',padding:40,color:C.textDim}}, 'Il cestino è vuoto.')
      : React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:8}}
          , vociFiltrate.map(v => React.createElement('div', {key:v.id,
              style:{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',background:C.surface,border:`1px solid ${C.border}`,borderRadius:10}}
            , React.createElement('div', {style:{flex:1,minWidth:0}}
              , React.createElement('div', {style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.04em'}}, CESTINO_LABEL_TABELLA[v.tabella] || v.tabella)
              , React.createElement('div', {style:{fontSize:14,fontWeight:500,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}, cestinoEtichettaRecord(v.tabella, v.dati))
              , React.createElement('div', {style:{fontSize:11,color:C.textDim,marginTop:2}}
                , 'Eliminato il ' + new Date(v.eliminato_il).toLocaleDateString('it-IT') + ' — scade tra ' + giorniRimasti(v.eliminato_il) + ' giorni')
            )
            , React.createElement(Btn, {small:true, variant:'secondary', onClick:()=>ripristina(v.id), disabled:busy===v.id}
              , React.createElement(Ic,{n:'refresh',size:13,stroke:C.textMuted}), 'Ripristina')
            , React.createElement(Btn, {small:true, danger:true, onClick:()=>eliminaDef(v.id), disabled:busy===v.id}
              , React.createElement(Ic,{n:'trash',size:13,stroke:'#fff'}))
          ))
        )
    )
  );
};

// Emoji al posto delle icone quando il tema bambino è attivo (vedi NavBtn)
const NAV_EMOJI = {
  dashboard:"🏠", allievi:"🧑‍🎓", docenti:"🧑‍🏫", corsi:"🎵", calendario:"📅",
  concerti:"🎤", contabilita:"💶", repertorio:"🎼", allegati:"📎",
  biblioteca:"📚", messaggi:"💬", utenti:"👥", notifiche:"🔔", reminders:"📱",
  impostazioni:"⚙️", schedaScuola:"🏫", modulistica:"📄", sala_prove:"🥁",
  googleCalendar:"🗓️", cestino:"🗑️",
  showCalendario:"📅", showRecuperi:"⏰", showElenco:"📋", showSalaProve:"🥁",
};

// ─── RICERCA GLOBALE ────────────────────────────────────────────────────────
// Ricerca client-side (tutti i dati sono già in memoria) su lezioni, allievi,
// contabilità, utenti, manuali, allegati, concerti, repertorio. I risultati
// rispettano i permessi del ruolo loggato (stessa logica di ROLE_PERMS già
// usata per il menu) — un docente non vede risultati di Contabilità/Utenti, ecc.
const _normalizzaTesto = (s) => String(s||'')
  .toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // rimuove accenti

const GlobalSearchModal = ({ ruolo, onClose, onNavigate, students, docenti, lessons, entrate, spese, utenti, manuali, allegati, concerti, brani }) => {
  useFMBackClose(onClose); // gesto/tasto indietro chiude
  const [query, setQuery] = useState('');
  const inputRef = React.useRef(null);
  React.useEffect(() => { if (inputRef.current) inputRef.current.focus(); }, []);

  const _perms = ROLE_PERMS[ruolo] || ROLE_PERMS.admin;
  const _isAdmin = ruolo === 'admin';

  // Ogni categoria: id, etichetta, permesso richiesto, vista di destinazione,
  // lista dati, funzione che estrae i campi testuali da controllare, funzione
  // che genera l'etichetta del risultato (titolo + sottotitolo).
  const CATEGORIE = [
    { id:'lezioni', label:'Lezioni', emoji:'📅', view:'calendario', abilitato: _perms.calendario !== false,
      dati: lessons||[], campi: l => [l.student, l.contactName, l.teacher, l.instrument, l.topic, l.room],
      etichetta: l => ({ titolo: l.student || l.contactName || 'Lezione', sotto: [l.instrument, l.teacher, l.date].filter(Boolean).join(' · ') }),
      quickAction: l => 'openLesson:'+l.id },
    { id:'allievi', label:'Allievi', emoji:'🧑‍🎓', view:'allievi', abilitato: _perms.allievi !== false,
      dati: students||[], campi: s => [s.name||s.nome, s.phone||s.telefono, s.email, s.instrument],
      etichetta: s => ({ titolo: s.name||s.nome||'Allievo', sotto: [s.instrument, s.phone||s.telefono].filter(Boolean).join(' · ') }),
      quickAction: s => 'openStudent:'+s.id },
    { id:'contabilita', label:'Contabilità', emoji:'💶', view:'contabilita', abilitato: _perms.contabilita !== false,
      dati: [...(entrate||[]).map(e=>({...e,_tipo:'entrata'})), ...(spese||[]).map(s=>({...s,_tipo:'spesa'}))],
      campi: r => [r.studentName, r.desc, r.categoria, r.note],
      etichetta: r => ({ titolo: r._tipo==='entrata' ? (r.studentName||'Quota') : (r.desc||r.categoria||'Spesa'), sotto: `€${(r.importo||0).toFixed(2)}${r.mese?' · '+r.mese+'/'+r.anno:''}` }),
      quickAction: r => ({ type:'apriRecordContabile', tipoRecord:r._tipo==='entrata'?'entrata':'spesa', id:r.id }) },
    { id:'utenti', label:'Utenti', emoji:'👥', view:'utenti', abilitato: _isAdmin,
      dati: utenti||[], campi: u => [u.nome, u.email, u.ruolo],
      etichetta: u => ({ titolo: u.nome||'Utente', sotto: [u.email, u.ruolo].filter(Boolean).join(' · ') }),
      quickAction: u => 'openUtente:'+u.id },
    { id:'manuali', label:'Manuali & Libri', emoji:'📚', view:'biblioteca', abilitato: _perms.biblioteca !== false,
      dati: manuali||[], campi: m => [m.titolo, m.corso, m.categoria],
      etichetta: m => ({ titolo: m.titolo||'Manuale', sotto: [m.corso, m.categoria].filter(Boolean).join(' · ') }),
      quickAction: m => 'openManuale:'+m.id },
    { id:'allegati', label:'Allegati', emoji:'📎', view:'allegati', abilitato: _perms.allegati !== false,
      dati: allegati||[], campi: a => [a.fileName, a.descrizione, a.allievoNome, a.corso],
      etichetta: a => ({ titolo: a.fileName||a.descrizione||'Allegato', sotto: [a.allievoNome, a.corso].filter(Boolean).join(' · ') }),
      quickAction: a => 'openAllegato:'+a.id },
    { id:'concerti', label:'Concerti', emoji:'🎤', view:'concerti', abilitato: _perms.concerti !== false,
      dati: concerti||[], campi: c => [c.titolo, c.luogo, c.descrizione],
      etichetta: c => ({ titolo: c.titolo||'Evento', sotto: [c.luogo, c.data].filter(Boolean).join(' · ') }),
      quickAction: c => 'openConcerto:'+c.id },
    { id:'repertorio', label:'Repertorio', emoji:'🎼', view:'repertorio', abilitato: _perms.repertorio !== false,
      dati: brani||[], campi: b => [b.title||b.titolo, b.artista, b.autore],
      etichetta: b => ({ titolo: b.title||b.titolo||'Brano', sotto: b.artista||b.autore||'' }),
      quickAction: b => 'openBrano:'+b.id },
  ];

  const qNorm = _normalizzaTesto(query.trim());
  const risultatiPerCategoria = qNorm.length < 2 ? [] : CATEGORIE
    .filter(cat => cat.abilitato)
    .map(cat => ({
      ...cat,
      match: cat.dati.filter(item => cat.campi(item).some(campo => _normalizzaTesto(campo).includes(qNorm))).slice(0, 6),
    }))
    .filter(cat => cat.match.length > 0);

  const totaleRisultati = risultatiPerCategoria.reduce((n,c)=>n+c.match.length, 0);

  return (
    React.createElement('div', { style:{position:'fixed',inset:0,zIndex:9999,background:'rgba(0,0,0,0.5)',
        display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'10vh 16px'}, onClick:onClose }
      , React.createElement('div', { style:{background:C.surface,borderRadius:14,maxWidth:560,width:'100%',
          maxHeight:'70vh',display:'flex',flexDirection:'column',overflow:'hidden'}, onClick:e=>e.stopPropagation() }
        , React.createElement('div', {style:{display:'flex',alignItems:'center',gap:10,padding:'14px 16px',borderBottom:`1px solid ${C.border}`}}
          , React.createElement('span', {style:{fontSize:16}}, '🔍')
          , React.createElement('input', {
              ref: inputRef, value: query, onChange: e=>setQuery(e.target.value),
              placeholder: 'Cerca lezioni, allievi, contabilità, utenti, manuali, allegati, concerti, repertorio…',
              style:{flex:1,border:'none',outline:'none',fontSize:14,background:'transparent',color:C.text,fontFamily:"'Open Sans',sans-serif"}
            })
          , React.createElement('button', {onClick:onClose, style:{border:'none',background:'none',cursor:'pointer',color:C.textMuted,fontSize:18,lineHeight:1}}, '×')
        )
        , React.createElement('div', {style:{overflowY:'auto',padding:qNorm.length<2?24:8}}
          , qNorm.length < 2
            ? React.createElement('div', {style:{textAlign:'center',color:C.textDim,fontSize:13,padding:'20px 0'}}, 'Scrivi almeno 2 caratteri per cercare')
            : totaleRisultati === 0
            ? React.createElement('div', {style:{textAlign:'center',color:C.textDim,fontSize:13,padding:'20px 0'}}, 'Nessun risultato per "'+query+'"')
            : risultatiPerCategoria.map(cat => React.createElement('div', {key:cat.id, style:{marginBottom:6}}
                , React.createElement('div', {style:{fontSize:10,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',color:C.textDim,padding:'8px 10px 4px'}}
                  , cat.emoji + ' ' + cat.label)
                , cat.match.map((item,i) => {
                    const et = cat.etichetta(item);
                    return React.createElement('div', {key:cat.id+'-'+i,
                        onClick:()=>onNavigate(cat.view, cat.quickAction(item)),
                        style:{padding:'8px 10px',borderRadius:8,cursor:'pointer',display:'flex',flexDirection:'column'},
                        onMouseEnter:e=>{e.currentTarget.style.background=C.bg;},
                        onMouseLeave:e=>{e.currentTarget.style.background='transparent';}
                      }
                      , React.createElement('span', {style:{fontSize:13.5,fontWeight:500,color:C.text}}, et.titolo)
                      , et.sotto && React.createElement('span', {style:{fontSize:11.5,color:C.textMuted}}, et.sotto)
                    );
                  })
              ))
        )
      )
    )
  );
};

const Sidebar = ({ current, setView, user, onLogout, onEsciSenzaLogout, settingsDrawerOpen, onSettingsOpen, currentRuolo, onQuickAction, config, temaAttivo, onApriRicerca }) => {
  const [sidebarLogoOk, setSidebarLogoOk] = useState(true);
  const sidebarNomeScuola = (config && config.nomeScuola) || "Futuro Musica";
  const ruoloHex = {admin:C.gold, docente:C.teal, allievo:C.blue}[_optionalChain([user, 'optionalAccess', _89 => _89.ruolo])] || C.gold;
  const ini = _optionalChain([user, 'optionalAccess', _90 => _90.nome]) ? user.nome.split(" ").map(p=>p[0]).join("").slice(0,2).toUpperCase() : "??";
  const _userRoleSB  = (user && user.ruolo) || "admin";
  const _effRoleSB   = (_userRoleSB === "admin" && currentRuolo) ? currentRuolo : _userRoleSB;
  const _permsSB     = IS_PWA
    ? (PWA_PERMS[_effRoleSB] || PWA_PERMS["admin"])
    : (ROLE_PERMS[_effRoleSB] || ROLE_PERMS["admin"]);
  // Etichette rinominate per ruolo (solo visualizzazione, l'id resta invariato)
  const _labelOverridesSB = {
    docente: { contabilita: "Compensi & Rimborsi", docenti: "Dati docente" },
    allievo: { contabilita: "Quote sociali", allievi: "Dati allievo" },
  }[_effRoleSB] || {};
  const FILTERED_ITEMS = (() => {
    let items = NAV_ITEMS
      .filter(item => _permsSB[item.id] !== false)
      .map(item => _labelOverridesSB[item.id] ? {...item, label:_labelOverridesSB[item.id]} : item)
      // Etichette abbreviate SOLO in modalità PWA/mobile (dopo gli override di ruolo, così prevalgono)
      .map(item => (IS_PWA && PWA_LABEL_OVERRIDES[item.id]) ? {...item, label:PWA_LABEL_OVERRIDES[item.id]} : item)
      // Etichette PWA/mobile che dipendono da chi ha fatto login (_userRoleSB), non dal ruolo visualizzato
      .map(item => {
        const roleMap = IS_PWA && PWA_ROLE_LABEL_OVERRIDES[item.id];
        return (roleMap && roleMap[_userRoleSB]) ? {...item, label: roleMap[_userRoleSB]} : item;
      });
    // Ordine custom bottom-nav per ruolo (solo PWA/mobile) — il resto ("Altro") resta invariato
    const order = IS_PWA && PWA_NAV_ORDER[_userRoleSB];
    if (order) {
      const head = order.map(id => items.find(it => it.id === id)).filter(Boolean);
      const tail = items.filter(it => !order.includes(it.id));
      items = [...head, ...tail];
    }
    return items;
  })();
  const BOTTOM_ITEMS   = FILTERED_ITEMS.slice(0, 5);

  // Gruppi collassabili (solo admin desktop)
  const SIDEBAR_GROUPS = [
    { id:"scuola",   label:"Scuola",                icon:"graduation", items:["allievi","docenti","corsi","calendario"] },
    { id:"risorse",  label:"Risorse & Libri",        icon:"book",       items:["allegati","repertorio","biblioteca"] },
    { id:"notif",    label:"Notifiche & Reminders",  icon:"bell",       items:["notifiche","notifiche_settings","reminders"] },
    // Gruppi specifici per il menu del ruolo DOCENTE
    { id:"scuolaDoc",   label:"Scuola",          icon:"graduation", items:["allievi","calendario","concerti","contabilita"] },
    { id:"risorseDoc",  label:"Risorse e libri", icon:"book",       items:["repertorio","allegati","biblioteca"] },
  ];
  // Auto-apri il gruppo che contiene la voce attiva
  const initOpen = () => {
    const o = {};
    SIDEBAR_GROUPS.forEach(g => { if(g.items.includes(current)) o[g.id] = true; });
    return o;
  };
  const [openGroups, setOpenGroups] = useState(initOpen);
  const toggleGroup = (id) => setOpenGroups(p => ({...p, [id]: !p[id]}));
  // Distingue quale voce del footer "Il mio profilo" (docente) è attiva: 'dati' o 'impostazioni'.
  // Necessario perché entrambe le voci puntano alla stessa view ("docenti") ma a tab diverse.
  const [docenteProfiloTab, setDocenteProfiloTab] = useState('dati');
  // Quando cambia current, apri il gruppo corrispondente
  React.useEffect(() => {
    SIDEBAR_GROUPS.forEach(g => {
      if(g.items.includes(current)) setOpenGroups(p => ({...p, [g.id]: true}));
    });
  }, [current]);

  return (
    React.createElement(React.Fragment, null
      /* ── Desktop sidebar ── */
      , React.createElement('div', { className: "sidebar-desktop", style: {width:220,background:C.sidebar,borderRight:"none",
        display:"flex",flexDirection:"column",height:"100vh",flexShrink:0,overflowY:"auto"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10582}}
        /* Logo */
        , React.createElement('div', { style: {padding:"18px 16px",borderBottom:"1px solid rgba(255,255,255,0.15)",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10585}}
          , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10586}}
            , sidebarLogoOk
              ? React.createElement('img', {src:SCHOOL_LOGO_URL(192), onError:()=>setSidebarLogoOk(false),
                  style:{width:32,height:32,borderRadius:6,objectFit:'contain',background:'#fff',flexShrink:0}})
              : React.createElement('div', { style: {width:32,height:32,borderRadius:0,background:"#8c1818",
                  display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10587}}
                  , React.createElement(Ic, { n: "music", size: 15, stroke: "#fff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 10589}})
                )
            , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10591}}
              , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:15,fontWeight:600,lineHeight:1.2,color:"#fff",letterSpacing:"0.05em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10592}}, sidebarNomeScuola

              )
              , React.createElement('div', { style: {fontSize:9,color:"rgba(255,255,255,0.55)",letterSpacing:"0.15em",textTransform:"uppercase",marginTop:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10595}}, "gestionale"

              )
            )
          )
        )
        /* Ricerca globale */
        , React.createElement('div', { style: {padding:"10px 12px 4px", flexShrink:0} }
          , React.createElement('button', {
              onClick: onApriRicerca,
              style: {width:"100%",display:"flex",alignItems:"center",gap:8,padding:"8px 10px",
                borderRadius:8,border:"1px solid rgba(255,255,255,0.15)",background:"rgba(255,255,255,0.06)",
                color:"rgba(255,255,255,0.7)",cursor:"pointer",fontFamily:"'Open Sans',sans-serif",fontSize:12.5},
              onMouseEnter:e=>{e.currentTarget.style.background="rgba(255,255,255,0.12)";},
              onMouseLeave:e=>{e.currentTarget.style.background="rgba(255,255,255,0.06)";}
            }
            , React.createElement('span', {style:{fontSize:13}}, "🔍")
            , React.createElement('span', {style:{flex:1,textAlign:"left"}}, "Cerca ovunque")
            , React.createElement('span', {style:{fontSize:10,opacity:0.6,border:"1px solid rgba(255,255,255,0.25)",borderRadius:4,padding:"1px 5px"}}, "⌘K")
          )
        )
        /* Navigation */
        , React.createElement('nav', { style: {flex:1,padding:"10px 8px",overflowY:"auto"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10602}}
          , (() => {
              const sideRuolo = (user && user.ruolo) || "admin";
              const effRole   = (sideRuolo === "admin" && currentRuolo) ? currentRuolo : sideRuolo;
              const perms     = IS_PWA ? (PWA_PERMS[effRole]||PWA_PERMS["admin"]) : (ROLE_PERMS[effRole]||ROLE_PERMS["admin"]);
              const isAdmin   = sideRuolo === "admin" && !IS_PWA;

              const isBambino = temaAttivo === 'bambino';
              // Helper: render a single nav button
              const NavBtn = ({id, label, icon, indent=false}) => {
                if(perms[id] === false) return null;
                const active = current === id;
                return React.createElement('button', {
                  key: id,
                  ...fmLink(() => setView(id), {view:id}),
                  style: {width:"100%",display:"flex",alignItems:"center",gap:10,
                    padding: indent ? "7px 10px 7px 26px" : (isBambino ? "12px 12px" : "9px 12px"),
                    borderRadius:0,border:"none",cursor:"pointer",
                    background: active ? "rgba(255,255,255,0.15)" : "transparent",
                    color: active ? "#ffffff" : indent ? "rgba(255,255,255,0.65)" : C.sidebarText,
                    fontFamily:"'Open Sans',sans-serif",
                    fontSize: indent ? 12 : (isBambino ? 15 : 13),
                    fontWeight: active ? 600 : (isBambino ? 600 : 400),
                    textAlign:"left",transition:"all 0.15s",marginBottom:1,
                    borderLeft: active ? "3px solid #8c1818" : indent ? "3px solid rgba(255,255,255,0.1)" : "3px solid transparent"}},
                  isBambino
                    ? React.createElement('span', {style:{fontSize: indent?16:20}}, NAV_EMOJI[id] || '⭐')
                    : React.createElement(Ic, {n:icon, size: indent?12:15, stroke: active?"#ffffff": indent?"rgba(255,255,255,0.5)":C.sidebarText}),
                  label
                );
              };

              // Helper: render a collapsible group header
              const GroupHdr = ({id, label, icon}) => {
                const isOpen = !!openGroups[id];
                const groupItems = (SIDEBAR_GROUPS.find(g=>g.id===id)||{}).items || [];
                const hasActive  = groupItems.includes(current);
                return React.createElement('button', {
                  onClick: () => toggleGroup(id),
                  style: {width:"100%",display:"flex",alignItems:"center",gap:10,
                    padding:"9px 12px",borderRadius:0,border:"none",cursor:"pointer",
                    background: hasActive ? "rgba(255,255,255,0.08)" : "transparent",
                    color: hasActive ? "#ffffff" : C.sidebarText,
                    fontFamily:"'Open Sans',sans-serif",fontSize:13,fontWeight: hasActive?600:400,
                    textAlign:"left",transition:"all 0.15s",marginBottom:1,
                    borderLeft: hasActive ? "3px solid rgba(255,255,255,0.3)" : "3px solid transparent"}},
                  isBambino
                    ? React.createElement('span', {style:{fontSize:18}}, NAV_EMOJI[id] || '⭐')
                    : React.createElement(Ic,{n:icon, size:15, stroke: hasActive?"#ffffff":C.sidebarText}),
                  React.createElement('span',{style:{flex:1}}, label),
                  React.createElement('span',{style:{fontSize:10,opacity:0.5,transition:"transform 0.2s",
                    display:"inline-block",transform: isOpen?"rotate(90deg)":"rotate(0deg)"}}, "▶")
                );
              };

              if(isAdmin) {
                // ADMIN: gruppi collassabili
                return React.createElement(React.Fragment, null

                  /* ── Dashboard (diretto) ── */
                  , NavBtn({id:"dashboard", label:"Dashboard", icon:"grid"})

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* ── Gruppo SCUOLA ── */
                  , GroupHdr({id:"scuola", label:"Scuola", icon:"graduation"})
                  , openGroups.scuola && ["allievi","docenti","corsi","calendario"].map(id => {
                      const it = NAV_ITEMS.find(x=>x.id===id);
                      if(!it || perms[id]===false) return null;
                      return NavBtn({id:it.id, label:it.label, icon:it.icon, indent:true});
                    })

                  /* ── Gruppo RISORSE & LIBRI ── */
                  , GroupHdr({id:"risorse", label:"Risorse & Libri", icon:"book"})
                  , openGroups.risorse && ["allegati","repertorio","biblioteca"].map(id => {
                      const it = NAV_ITEMS.find(x=>x.id===id);
                      if(!it || perms[id]===false) return null;
                      return NavBtn({id:it.id, label:it.label, icon:it.icon, indent:true});
                    })

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* ── Contabilità (diretto) ── */
                  , NavBtn({id:"contabilita", label:"Contabilità", icon:"euro"})

                  /* ── Concerti (diretto) ── */
                  , NavBtn({id:"concerti", label:"Concerti", icon:"mic"})

                  /* ── Sala Prove (diretto, sotto Concerti) ── */
                  , NavBtn({id:"sala_prove", label:"Sala Prove", icon:"drum"})

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* ── Gruppo NOTIFICHE & REMINDERS ── */
                  , GroupHdr({id:"notif", label:"Notifiche & Reminders", icon:"bell"})
                  , openGroups.notif && React.createElement(React.Fragment, null
                      , NavBtn({id:"messaggi",          label:"Messaggi",           icon:"mail",  indent:true})
                      , NavBtn({id:"notifiche",         label:"Notifiche",         icon:"bell",  indent:true})
                      , NavBtn({id:"notifiche_settings",label:"Config. Notifiche", icon:"settings", indent:true})
                      , NavBtn({id:"reminders",          label:"Reminders WA",     icon:"phone", indent:true})
                    )

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* ── Cestino (diretto, solo admin) ── */
                  , NavBtn({id:"cestino", label:"Cestino", icon:"trash"})

                  /* ── Impostazioni (ora vista unica con tab interne per Scuola, Anno, Utenti) ── */
                  , NavBtn({id:"impostazioni", label:"Impostazioni", icon:"settings"})

                  /* Sito Web */
                  , React.createElement('a', {
                      key:"sito-web",
                      href:"index.html", target:"_blank",
                      style:{width:"100%",display:"flex",alignItems:"center",gap:10,
                        padding:"9px 12px",borderRadius:0,border:"none",cursor:"pointer",
                        background:"transparent",color:C.sidebarText,
                        fontFamily:"'Open Sans',sans-serif",fontSize:13,fontWeight:400,
                        textAlign:"left",textDecoration:"none",transition:"all .15s",
                        borderLeft:"3px solid transparent"},
                      onMouseEnter:e=>{e.currentTarget.style.color="#fff";},
                      onMouseLeave:e=>{e.currentTarget.style.color=C.sidebarText;}}
                    , React.createElement(Ic,{n:"globe",size:15,stroke:C.sidebarText})
                    , "Sito Web"
                    , React.createElement('span',{style:{marginLeft:"auto",fontSize:9,opacity:0.5}},"↗")
                  )
                );
              }

              if(effRole === "docente") {
                // DOCENTE: menu personalizzato — Dashboard | Scuola (allievi/calendario/concerti/Compensi & Rimborsi)
                // | Risorse e libri (Repertorio/Allegati/Manuali & Libri) | Messaggi | Notifiche | Dati docente
                return React.createElement(React.Fragment, null

                  /* ── Dashboard (diretto) ── */
                  , NavBtn({id:"dashboard", label:"Dashboard", icon:"grid"})

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* ── Gruppo SCUOLA ── */
                  , GroupHdr({id:"scuolaDoc", label:"Scuola", icon:"graduation"})
                  , openGroups.scuolaDoc && ["allievi","calendario","concerti","contabilita"].map(id => {
                      const it = NAV_ITEMS.find(x=>x.id===id);
                      if(!it || perms[id]===false) return null;
                      const lbl = id==="contabilita" ? "Compensi & Rimborsi" : it.label;
                      return NavBtn({id:it.id, label:lbl, icon:it.icon, indent:true});
                    })

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* ── Gruppo RISORSE E LIBRI ── */
                  , GroupHdr({id:"risorseDoc", label:"Risorse e libri", icon:"book"})
                  , openGroups.risorseDoc && ["repertorio","allegati","biblioteca"].map(id => {
                      const it = NAV_ITEMS.find(x=>x.id===id);
                      if(!it || perms[id]===false) return null;
                      return NavBtn({id:it.id, label:it.label, icon:it.icon, indent:true});
                    })

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* ── Messaggi / Notifiche (dirette) ── */
                  , NavBtn({id:"messaggi",  label:"Messaggi",  icon:"mail"})
                  , NavBtn({id:"notifiche", label:"Notifiche", icon:"bell"})

                  /* ── Google Calendar (diretto) ── */
                  , NavBtn({id:"googleCalendar", label:"Google Calendar", icon:"calendar"})
                );
              }

              if(effRole === "allievo") {
                // ALLIEVO: menu personalizzato — Dashboard | Dati allievo | Calendario, Quote sociali,
                // Repertorio, Manuali & Libri, Messaggi, Notifiche (lista piatta)
                return React.createElement(React.Fragment, null

                  /* ── Dashboard (diretto) ── */
                  , NavBtn({id:"dashboard", label:"Dashboard", icon:"grid"})

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* ── Allievi → "Dati allievo" (diretto) ── */
                  , NavBtn({id:"allievi", label:"Dati allievo", icon:"users"})

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  /* ── Resto del menu (diretto, lista piatta) ── */
                  , NavBtn({id:"calendario",  label:"Calendario",     icon:"calendar"})
                  , NavBtn({id:"contabilita", label:"Quote sociali",  icon:"euro"})
                  , NavBtn({id:"repertorio",  label:"Repertorio",     icon:"music"})
                  , NavBtn({id:"biblioteca",  label:"Manuali & Libri",icon:"courses"})

                  /* Separatore */
                  , React.createElement('div',{style:{height:1,background:"rgba(255,255,255,0.1)",margin:"6px 4px"}})

                  , NavBtn({id:"messaggi",    label:"Messaggi",       icon:"mail"})
                  , NavBtn({id:"notifiche",   label:"Notifiche",      icon:"bell"})

                  /* ── Google Calendar (diretto) ── */
                  , NavBtn({id:"googleCalendar", label:"Google Calendar", icon:"calendar"})
                );
              }

              // NON-ADMIN (altri ruoli, es. band): lista piatta originale
              return NAV_ITEMS.filter(item => perms[item.id] !== false).map(item => {
                const active = current === item.id;
                const userRole2 = (user&&user.ruolo)||'admin';
                return React.createElement(React.Fragment, {key:item.id}
                  , React.createElement('button', { ...fmLink(()=>{ setView(item.id); if(item.subItems&&onQuickAction) setTimeout(()=>onQuickAction('showCalendario'),80); }, {view:item.id, qa:item.subItems?'showCalendario':null}),
                    style: {width:"100%",display:"flex",alignItems:"center",gap:10,
                      padding:"9px 12px",borderRadius:0,border:"none",cursor:"pointer",
                      background:active?"rgba(255,255,255,0.15)":"transparent",
                      color:active?"#ffffff":C.sidebarText,
                      fontFamily:"'Open Sans',sans-serif",fontSize:13,fontWeight:active?600:400,
                      textAlign:"left",transition:"all 0.15s",marginBottom:1,
                      borderLeft:active?"3px solid #8c1818":"3px solid transparent"}}
                    , React.createElement(Ic, { n: item.icon, size: 15, stroke: active?"#ffffff":C.sidebarText})
                    , item.label
                  )
                  , active && item.subItems && React.createElement('div', {style:{paddingLeft:18,paddingBottom:4}}
                    , item.subItems
                      .filter(s=>!s.adminOnly || userRole2==='admin')
                      .map(s => React.createElement('button', {key:s.qaKey,
                        ...fmLink(()=>{ setView(item.id); if(onQuickAction) setTimeout(()=>onQuickAction(s.qaKey),120); }, {view:item.id, qa:s.qaKey}),
                        style:{width:'100%',display:'flex',alignItems:'center',gap:8,
                          padding:'6px 10px',border:'none',borderRadius:0,cursor:'pointer',
                          background:'transparent',color:'rgba(255,255,255,0.6)',
                          fontFamily:"'Open Sans',sans-serif",fontSize:12,fontWeight:400,
                          textAlign:'left',transition:'all .12s',
                          borderLeft:'2px solid rgba(255,255,255,0.15)'}}
                        , React.createElement(Ic,{n:s.icon,size:12,stroke:'rgba(255,255,255,0.5)'})
                        , s.label
                      ))
                  )
                );
              });
            })()
        )

        /* ── Sezione strumenti — docente ── */
        , (function(){
            const sideRuolo = _optionalChain([user, 'optionalAccess', _sdoc => _sdoc.ruolo]) || "admin";
            if(sideRuolo !== "docente") return null;
            const isDatiActive = current === "docenti" && docenteProfiloTab === "dati";
            const isImpostActive = current === "docenti" && docenteProfiloTab === "impostazioni";
            return React.createElement('div', { style: {padding:"6px 8px",borderTop:"1px solid rgba(255,255,255,0.12)",flexShrink:0} }
              , React.createElement('div', {style:{fontSize:9,color:"rgba(255,255,255,0.45)",letterSpacing:".15em",textTransform:"uppercase",padding:"6px 4px 4px"}}, "Il mio profilo")
              , React.createElement('button', {
                  onClick: function(){
                    setDocenteProfiloTab("dati");
                    setView("docenti");
                    if(onQuickAction) setTimeout(()=>onQuickAction("showProfiloDocente"), 120);
                  },
                  style:{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"7px 10px",
                    borderRadius:0,border:"none",cursor:"pointer",
                    background:isDatiActive?"rgba(255,255,255,0.15)":"transparent",
                    color:isDatiActive?"#ffffff":C.sidebarText,
                    fontFamily:"'Open Sans',sans-serif",fontSize:12,fontWeight:isDatiActive?600:400,
                    textAlign:"left",transition:"all .15s",marginBottom:1,
                    borderLeft:isDatiActive?"3px solid #8c1818":"3px solid transparent"},
                  onMouseEnter:e=>{e.currentTarget.style.background="rgba(255,255,255,0.1)";e.currentTarget.style.color="#fff";},
                  onMouseLeave:e=>{e.currentTarget.style.background=isDatiActive?"rgba(255,255,255,0.15)":"transparent";e.currentTarget.style.color=isDatiActive?"#fff":C.sidebarText;}
                }
                , React.createElement(Ic,{n:"user",size:14,stroke:isDatiActive?"#ffffff":C.sidebarText})
                , "Dati docente"
              )
              , React.createElement('button', {
                  onClick: function(){
                    setDocenteProfiloTab("impostazioni");
                    setView("docenti");
                    if(onQuickAction) setTimeout(()=>onQuickAction("showImpostazioni"), 120);
                  },
                  style:{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"7px 10px",
                    borderRadius:0,border:"none",cursor:"pointer",
                    background:isImpostActive?"rgba(255,255,255,0.15)":"transparent",
                    color:isImpostActive?"#ffffff":C.sidebarText,
                    fontFamily:"'Open Sans',sans-serif",fontSize:12,fontWeight:isImpostActive?600:400,
                    textAlign:"left",transition:"all .15s",marginBottom:1,
                    borderLeft:isImpostActive?"3px solid #8c1818":"3px solid transparent"},
                  onMouseEnter:e=>{e.currentTarget.style.background="rgba(255,255,255,0.1)";e.currentTarget.style.color="#fff";},
                  onMouseLeave:e=>{e.currentTarget.style.background=isImpostActive?"rgba(255,255,255,0.15)":"transparent";e.currentTarget.style.color=isImpostActive?"#fff":C.sidebarText;}
                }
                , React.createElement(Ic,{n:"settings",size:14,stroke:isImpostActive?"#ffffff":C.sidebarText})
                , "Impostazioni"
              )
            );
          })()

        /* User profile */
        , React.createElement('div', { style: {padding:"12px 14px",borderTop:"1px solid rgba(255,255,255,0.15)",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10621}}
          , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:10,marginBottom:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10622}}
            , React.createElement(Avatar, { initials: ini, hex: "#8c1818", size: 32, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10623}})
            , React.createElement('div', { style: {flex:1,minWidth:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10624}}
              , React.createElement('div', { style: {fontSize:12,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",color:"#ffffff"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10625}}
                , _optionalChain([user, 'optionalAccess', _91 => _91.nome]) || "Utente"
              )
              , React.createElement('div', { style: {fontSize:10,color:"rgba(255,255,255,0.6)",textTransform:"capitalize",marginTop:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10628}}
                , {admin:"Amministratore",docente:"Docente",allievo:"Allievo"}[_optionalChain([user,'optionalAccess',_92=>_92.ruolo])] || "—"
              )
            )
          )
          /* ── Due pulsanti uscita ── */
          , React.createElement('div', { style: {display:"flex", flexDirection:"column", gap:4} }
            /* Esci senza logout — azione principale */
            , React.createElement('button', {
                onClick: onEsciSenzaLogout,
                title: "Chiude l'app ma mantiene la sessione attiva — al prossimo accesso entri direttamente",
                style: {width:"100%",padding:"9px 0",borderRadius:0,border:"1px solid rgba(255,255,255,0.4)",
                  background:"rgba(255,255,255,0.08)",color:"rgba(255,255,255,0.9)",fontSize:13,cursor:"pointer",
                  display:"flex",alignItems:"center",justifyContent:"center",gap:6,
                  fontFamily:"'Open Sans',sans-serif",fontWeight:600,transition:"all 0.15s"},
                onMouseEnter: e=>{e.currentTarget.style.background="rgba(255,255,255,0.18)";e.currentTarget.style.borderColor="rgba(255,255,255,0.7)";e.currentTarget.style.color="#fff";},
                onMouseLeave: e=>{e.currentTarget.style.background="rgba(255,255,255,0.08)";e.currentTarget.style.borderColor="rgba(255,255,255,0.4)";e.currentTarget.style.color="rgba(255,255,255,0.9)";},
              }, "✕ Esci"
            )
            /* Logout — azione secondaria */
            , React.createElement('button', {
                onClick: onLogout,
                title: "Esci e disconnetti l'account",
                style: {width:"100%",padding:"5px 0",borderRadius:0,border:"none",
                  background:"transparent",color:"rgba(255,255,255,0.35)",fontSize:10,cursor:"pointer",
                  display:"flex",alignItems:"center",justifyContent:"center",gap:4,
                  fontFamily:"'Open Sans',sans-serif",transition:"all 0.15s", letterSpacing:"0.03em"},
                onMouseEnter: e=>{e.currentTarget.style.color="#ff8080";},
                onMouseLeave: e=>{e.currentTarget.style.color="rgba(255,255,255,0.35)";},
              }, "↩ Logout"
            )
          )
        )
      )

      /* ── Mobile bottom navigation bar ── */
      , React.createElement('div', { className: "bottom-nav", style: {
        position:"fixed",bottom:0,left:0,right:0,zIndex:300,
        background:C.sidebar,borderTop:"2px solid #8c1818",
        display:"none", // hidden by default, shown by CSS on mobile
        justifyContent:"space-around",alignItems:"center",
        height:"calc(60px + env(safe-area-inset-bottom, 0px))",
        paddingBottom:"env(safe-area-inset-bottom, 0px)",
        padding:"0 4px",paddingBottom:"env(safe-area-inset-bottom, 0px)",gap:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10646}}
        , BOTTOM_ITEMS.map(item => {
          const active = current === item.id;
          return (
            React.createElement('button', { key: item.id, ...fmLink(()=>setView(item.id), {view:item.id}),
              style: {flex:1,display:"flex",flexDirection:"column",alignItems:"center",
                justifyContent:"center",gap:3,border:"none",background:"transparent",
                cursor:"pointer",padding:"6px 2px",
                color:active?"#ffffff":C.sidebarText,transition:"all 0.15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10655}}
              , React.createElement(Ic, { n: item.icon, size: 20, stroke: active?"#ffffff":C.sidebarText, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10660}})
              , React.createElement('span', { style: {fontSize:9,letterSpacing:"0.04em",fontFamily:"'Open Sans',sans-serif",
                fontWeight:active?600:400,textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10661}}
                , item.label.slice(0,7)
              )
            )
          );
        })
        /* "Altro" button for remaining items */
        , React.createElement(MobileMoreMenu, { current: current, setView: setView, extraItems: FILTERED_ITEMS.slice(5), onLogout: onLogout, onEsciSenzaLogout: onEsciSenzaLogout, onApriRicerca: onApriRicerca, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10669}})
      )
    )
  );
};

const MobileMoreMenu = ({ current, setView, extraItems, onLogout, onEsciSenzaLogout, onApriRicerca }) => {
  const [open, setOpen] = useState(false);
  const activeExtra = (extraItems||[]).some(i => i.id === current);
  const btnColor  = activeExtra ? '#ffffff' : C.sidebarText;
  const iconColor = activeExtra ? '#ffffff' : C.sidebarText;
  return (
    React.createElement(React.Fragment, null
      , React.createElement('button', { onClick: ()=>setOpen(v=>!v),
        style: {flex:1,display:"flex",flexDirection:"column",alignItems:"center",
          justifyContent:"center",gap:3,border:"none",
          background: activeExtra ? 'rgba(255,255,255,0.15)' : 'transparent',
          borderRadius: activeExtra ? 8 : 0,
          cursor:"pointer",padding:"6px 2px",
          color: btnColor, transition:"all 0.15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10680}}
        , React.createElement(Ic, { n: "grid", size: 20, stroke: iconColor, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10685}})
        , React.createElement('span', { style: {fontSize:9,letterSpacing:"0.04em",fontFamily:"'Open Sans',sans-serif",
          fontWeight: activeExtra ? 600 : 400, textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10686}}, "Altro")
      )
      , open && React.createElement('div', { onClick:()=>setOpen(false), style:{position:"fixed",inset:0,zIndex:399,background:"rgba(0,0,0,0.3)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10689}})
      , open && (
        React.createElement('div', { style: {position:"fixed",
          bottom:"calc(60px + env(safe-area-inset-bottom, 0px))",
          left:0,right:0,zIndex:400,
          background:C.surface,borderTop:`1px solid ${C.border}`,borderRadius:"16px 16px 0 0",
          padding:"8px 0",boxShadow:"0 -4px 20px rgba(0,0,0,0.5)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10690}}
          /* Ricerca globale — sempre presente, indipendentemente dalle voci extra */
          , React.createElement('button', { onClick: ()=>{ setOpen(false); onApriRicerca && onApriRicerca(); },
              style: {width:"100%",display:"flex",alignItems:"center",gap:14,
                padding:"14px 20px",border:"none",background:"transparent",
                cursor:"pointer",color:C.text,
                fontFamily:"'Open Sans',sans-serif",fontSize:14,fontWeight:600,textAlign:"left"} }
            , React.createElement('span',{style:{fontSize:16,width:18,textAlign:"center"}}, "🔍"), "Cerca ovunque"
          )
          , (extraItems||[]).length > 0 && React.createElement('div', { style: {height:1,background:C.border,margin:"4px 0"} })
          , (extraItems||[]).map(item => {
            const active = current === item.id;
            return (
              React.createElement('button', { key: item.id, ...fmLink(()=>{setView(item.id);setOpen(false);}, {view:item.id}),
                style: {width:"100%",display:"flex",alignItems:"center",gap:14,
                  padding:"14px 20px",border:"none",background:active?C.goldBg:"transparent",
                  cursor:"pointer",color:active?C.gold:C.text,
                  fontFamily:"'Open Sans',sans-serif",fontSize:14,textAlign:"left"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10696}}
                , React.createElement(Ic, { n: item.icon, size: 18, stroke: active?C.gold:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10701}})
                , item.label
              )
            );
          })
          , React.createElement('div', { style: {height:1,background:C.border,margin:"8px 0"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10706}})
          /* Esci (azione principale — senza logout) */
          , React.createElement('button', { onClick: ()=>{ setOpen(false); onEsciSenzaLogout && onEsciSenzaLogout(); },
            style: {width:"100%",display:"flex",alignItems:"center",gap:14,
              padding:"14px 20px",border:"none",background:"transparent",
              cursor:"pointer",color:C.text,
              fontFamily:"'Open Sans',sans-serif",fontSize:14,fontWeight:600,textAlign:"left"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10707}}
            , React.createElement(Ic, { n: "x", size: 18, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10712}}), "✕ Esci"
          )
          /* Logout — azione secondaria */
          , React.createElement('button', { onClick: ()=>{ setOpen(false); onLogout && onLogout(); },
            style: {width:"100%",display:"flex",alignItems:"center",gap:14,
              padding:"10px 20px",border:"none",background:"transparent",
              cursor:"pointer",color:C.textMuted,
              fontFamily:"'Open Sans',sans-serif",fontSize:12,textAlign:"left"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10713}}
            , React.createElement(Ic, { n: "log-out", size: 16, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10714}}), "↩ Logout"
          )
        )
      )
    )
  );
};



// ═══════════════════════════════════════════════════════════════════════════════
// APP ROOT
// ═══════════════════════════════════════════════════════════════════════════════

// ─── BAND WEEK CALENDAR — stessa time-grid dell'admin ─────────────────────────
const BandWeekCalendar = ({ lessons, prenotazioni, gcalBusy, students, docenti }) => {
  const [weekOffset, setWeekOffset] = useState(0);

  const getMonday = (offset) => {
    const d = new Date(), day = d.getDay()||7;
    d.setDate(d.getDate()-day+1+offset*7); d.setHours(0,0,0,0); return d;
  };
  const monday = getMonday(weekOffset);
  const days   = Array.from({length:7},(_,i)=>{ const d=new Date(monday); d.setDate(d.getDate()+i); return d; });
  const toLocalDateStr = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const toMin = t => { if(!t) return 0; const [h,m]=(t).split(':').map(Number); return h*60+(m||0); };

  const GIORNI_S  = ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
  const MESI_S    = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
  const HOUR_H    = 44;
  const MORNING   = [9,10,11,12];
  const EVENING   = [16,17,18,19,20,21,22];
  const oggi      = toLocalDateStr(new Date());

  const s=days[0], e=days[6];
  const weekLabel = s.getMonth()===e.getMonth()
    ? `${s.getDate()}–${e.getDate()} ${MESI_S[s.getMonth()]} ${s.getFullYear()}`
    : `${s.getDate()} ${MESI_S[s.getMonth()]} – ${e.getDate()} ${MESI_S[e.getMonth()]} ${e.getFullYear()}`;

  // [FM-SALA-OCCUPAZIONE] occupazioni da lezioni (batteria/collettive) per la settimana mostrata
  const _wkFrom = toLocalDateStr(days[0]), _wkTo = toLocalDateStr(days[6]);
  // [FM-SALA-RLS] dati anonimi aggiuntivi via RPC (lezioni/prenotazioni che la RLS non fa leggere a questo ruolo)
  const [rpcOcc, setRpcOcc] = useState({ lezioni: [], prenotazioni: [] });
  React.useEffect(() => {
    let vivo = true;
    fmSalaCaricaOccupazioniRpc(false).then(d => { if (vivo && d) setRpcOcc(d); });
    return () => { vivo = false; };
  }, []);
  const unite = React.useMemo(() => fmSalaUnisciOccupazioni(lessons, prenotazioni, rpcOcc), [lessons, prenotazioni, rpcOcc]);
  const occLezioni = React.useMemo(() => fmSalaOccupazioniLezioni(unite.lessons, _wkFrom, _wkTo), [unite, _wkFrom, _wkTo]);

  // [FM-SALA-NOME] Chi ha prenotato: richiedente (se allievo = nome allievo); in mancanza,
  // allievi/docenti convocati. Vuoto per le prenotazioni anonime (privacy allievi/docenti).
  const nomePrenotazione = (p) => {
    if (!p || p._anonima) return '';
    const r = String(p.richiedente || '').trim();
    if (r) return r;
    return [
      ...(p.allieviIds||[]).map(id => (students||[]).find(x => String(x.id)===String(id))).filter(Boolean).map(x => x.name || x.nome),
      ...(p.docentiIds||[]).map(id => (docenti||[]).find(x => String(x.id)===String(id))).filter(Boolean).map(x => x.nome || x.name || x.teacherKey),
    ].filter(Boolean).join(', ');
  };

  const getEvents = (ds, h) => {
    const evts = [];
    // Prenotazioni (tutte tranne rifiutate)
    (unite.prenotazioni||[]).filter(p => {
      if (p.data!==ds||p.stato==='rifiutata') return false;
      return parseInt((p.oraInizio||'00').split(':')[0])===h;
    }).forEach(p => {
      const dur = (toMin(p.oraFine)-toMin(p.oraInizio))/60;
      evts.push({ id:'p'+p.id, top:(toMin(p.oraInizio)%60/60)*HOUR_H, height:Math.max(dur*HOUR_H-2,18),
        bg:p.stato==='approvata'?C.orange2Bg:'rgba(245,158,11,0.08)',
        bd:p.stato==='approvata'?C.orange2Border:'rgba(245,158,11,0.3)',
        accent:p.stato==='approvata'?C.orange2:'#f59e0b',
        label:(p.oraInizio||'').slice(0,5)+'–'+(p.oraFine||'').slice(0,5),
        tag:p.stato==='approvata'?'✅':'⏳',
        nome: nomePrenotazione(p) });
    });
    // [FM-SALA-OCCUPAZIONE] Lezioni di batteria e collettive (reali + ricorrenze proiettate)
    // → sala occupata, senza nome allievo
    occLezioni.filter(o => o.date===ds && parseInt(o.start.split(':')[0])===h).forEach(o => {
      evts.push({ id:'b'+o.id, top:(toMin(o.start)%60/60)*HOUR_H, height:Math.max((o.durata/60)*HOUR_H-2,18),
        bg:'#fef3c7', bd:'#fcd34d', accent:'#d97706',
        label:o.start+'–'+o.end,
        tag:o.kind==='collettiva'?'👥':'🔒' });
    });
    // Slot occupati direttamente su Google Calendar (prenotazioni fuori dall'app)
    (gcalBusy||[]).filter(ev => {
      if (ev.allDay || ev.date!==ds || !ev.start) return false;
      return parseInt((ev.start||'00').split(':')[0])===h;
    }).forEach(ev => {
      evts.push({ id:'g'+ev.id, top:(toMin(ev.start)%60/60)*HOUR_H, height:Math.max(((toMin(ev.end)-toMin(ev.start))/60)*HOUR_H-2,18),
        bg:'#e2e8f0', bd:'#94a3b8', accent:'#475569',
        label:(ev.start||'').slice(0,5)+'–'+(ev.end||'').slice(0,5),
        tag:'🔒' });
    });
    return evts;
  };

  const btnStyle = {width:30,height:30,borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,cursor:'pointer',fontSize:16,display:'flex',alignItems:'center',justifyContent:'center'};

  const TimeCell = ({ds,h}) => {
    const isToday = ds===oggi;
    const evts = getEvents(ds,h);
    const chiuso = isGiornoChiuso(ds, window.__FM_CONFIG__||null);
    return React.createElement('div',{style:{borderTop:`1px solid ${C.border}`,borderLeft:`1px solid ${C.border}`,height:HOUR_H,background:isToday?'#fffbf0':C.surface,position:'relative'}}
      , chiuso && React.createElement('div',{style:{
          position:'absolute',inset:0,
          background: chiuso.tipo==='festività'
            ? 'repeating-linear-gradient(135deg,transparent,transparent 5px,rgba(220,38,38,0.07) 5px,rgba(220,38,38,0.07) 10px)'
            : 'repeating-linear-gradient(135deg,transparent,transparent 5px,rgba(55,65,81,0.07) 5px,rgba(55,65,81,0.07) 10px)',
          backgroundColor: chiuso.tipo==='festività' ? 'rgba(254,242,242,0.55)' : 'rgba(243,244,246,0.55)',
          zIndex:0, pointerEvents:'none'
        }})
      ,evts.map(ev=>React.createElement('div',{key:ev.id,style:{position:'absolute',top:ev.top+1,left:2,right:2,height:ev.height,background:ev.bg,border:`1px solid ${ev.bd}`,borderLeft:`3px solid ${ev.accent}`,borderRadius:4,padding:'2px 4px',fontSize:9,color:ev.accent,fontWeight:600,overflow:'hidden',zIndex:2,display:'flex',flexDirection:'column',gap:1},title:ev.nome?(ev.nome+' · '+ev.label):undefined}
        ,React.createElement('div',{style:{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',fontWeight:700}},ev.tag,' ',ev.label)
        ,ev.nome&&ev.height>=26&&React.createElement('div',{style:{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',fontWeight:600}},ev.nome)
      ))
    );
  };

  const ClosedRow = () => React.createElement(React.Fragment,null
    ,React.createElement('div',{style:{padding:'2px 4px',fontSize:9,color:'#b8a898',textAlign:'right',background:'#f8f4f0',borderTop:`1px solid ${C.border}`,height:22,display:'flex',alignItems:'center',justifyContent:'flex-end',fontStyle:'italic'}},'13–16')
    ,days.map((_,i)=>React.createElement('div',{key:i,style:{borderTop:`1px solid ${C.border}`,borderLeft:`1px solid ${C.border}`,height:22,background:'repeating-linear-gradient(135deg,#f8f4f0 0px,#f8f4f0 4px,#f1ece8 4px,#f1ece8 8px)',position:'relative'}}
      ,React.createElement('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:8,color:'#b8a898',fontWeight:600,letterSpacing:'.05em'}},'CHIUSO')
    ))
  );

  return React.createElement('div',{style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:'hidden',marginBottom:8}}
    /* Header nav */
    ,React.createElement('div',{style:{padding:'10px 14px',borderBottom:`1px solid ${C.border}`,display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}
      ,React.createElement('div',{style:{fontSize:13,fontWeight:700,color:C.text}},'📅 Disponibilità sala — settimana')
      ,React.createElement('div',{style:{display:'flex',alignItems:'center',gap:6}}
        ,React.createElement('button',{onClick:()=>setWeekOffset(p=>p-1),style:btnStyle},'‹')
        ,React.createElement('span',{style:{fontSize:11,color:C.textMuted,minWidth:150,textAlign:'center'}},weekLabel)
        ,React.createElement('button',{onClick:()=>setWeekOffset(p=>p+1),style:btnStyle},'›')
        ,weekOffset!==0&&React.createElement('button',{onClick:()=>setWeekOffset(0),style:{padding:'3px 8px',borderRadius:6,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:'pointer',fontSize:10,fontFamily:"'Open Sans',sans-serif"}},'Oggi')
      )
    )
    /* Griglia time */
    ,React.createElement('div',{style:{overflowX:'auto',overflowY:'auto',maxHeight:'55vh'}}
      ,React.createElement('div',{style:{display:'grid',gridTemplateColumns:`36px repeat(7,1fr)`,minWidth:480}}
        /* Header giorni */
        ,React.createElement('div',{style:{background:C.surface,borderBottom:`1px solid ${C.border}`}})
        ,days.map((d,i)=>{
          const isToday=toLocalDateStr(d)===oggi;
          const holiday=getHoliday(toLocalDateStr(d));
          return React.createElement('div',{key:i,style:{padding:'5px 3px',textAlign:'center',
            background:holiday?'rgba(220,38,38,0.06)':isToday?C.tealBg:C.surface,
            borderBottom:`1px solid ${C.border}`,borderLeft:`1px solid ${C.border}`,
            fontSize:10,fontWeight:isToday?700:500,color:holiday?'#b91c1c':isToday?C.teal:C.text}}
            ,React.createElement('div',null,GIORNI_S[i])
            ,React.createElement('div',{style:{fontSize:13,fontWeight:700}},d.getDate())
            ,holiday&&React.createElement('div',{style:{fontSize:8,color:'#b91c1c',fontWeight:600,lineHeight:1.2,marginTop:1}},holiday.emoji,' ',holiday.label)
          );
        })
        /* Mattina 9-13 */
        ,MORNING.map(h=>React.createElement(React.Fragment,{key:'m'+h}
          ,React.createElement('div',{style:{padding:'2px 4px',fontSize:9,color:C.textDim,textAlign:'right',borderTop:`1px solid ${C.border}`,height:HOUR_H,background:C.bg,display:'flex',alignItems:'flex-start',paddingTop:3}},String(h).padStart(2,'0')+':00')
          ,days.map((d,i)=>React.createElement(TimeCell,{key:i,ds:toLocalDateStr(d),h}))
        ))
        /* Chiuso 13-16 */
        ,React.createElement(ClosedRow,null)
        /* Sera 16-23 */
        ,EVENING.map(h=>React.createElement(React.Fragment,{key:'e'+h}
          ,React.createElement('div',{style:{padding:'2px 4px',fontSize:9,color:C.textDim,textAlign:'right',borderTop:`1px solid ${C.border}`,height:HOUR_H,background:C.bg,display:'flex',alignItems:'flex-start',paddingTop:3}},String(h).padStart(2,'0')+':00')
          ,days.map((d,i)=>React.createElement(TimeCell,{key:i,ds:toLocalDateStr(d),h}))
        ))
      )
    )
    /* Legenda */
    ,React.createElement('div',{style:{padding:'6px 12px',borderTop:`1px solid ${C.border}`,display:'flex',gap:12,flexWrap:'wrap'}}
      ,[{bg:'#fef3c7',bd:'#fcd34d',t:'🔒 Sala occupata (batteria)'},{bg:C.orange2Bg,bd:C.orange2Border,t:'✅ Prenotata'},{bg:'rgba(245,158,11,0.08)',bd:'rgba(245,158,11,0.3)',t:'⏳ In attesa'}]
       .map((l,i)=>React.createElement('div',{key:i,style:{display:'flex',alignItems:'center',gap:4,fontSize:10,color:C.textMuted}}
         ,React.createElement('div',{style:{width:10,height:10,borderRadius:2,background:l.bg,border:`1px solid ${l.bd}`,flexShrink:0}})
         ,l.t
       ))
    )
  );
};

// SALA PROVE — VISTA STANDALONE (ruolo band + admin dedicato)
// ═══════════════════════════════════════════════════════════════════════════════
const SalaProveStandaloneView = ({ appUser, userRuolo, lessons, students, docenti }) => {
  const [prenotazioni,   setPrenotazioni]   = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [showForm,       setShowForm]       = useState(false);
  const [showContatto,   setShowContatto]   = useState(false);
  const [editTarget,     setEditTarget]     = useState(null);
  const [toast,          setToast]          = useState(null);
  const [msgContatto,    setMsgContatto]    = useState('');
  const [sendingMsg,     setSendingMsg]     = useState(false);
  const isMobile = useIsMobile();

  const showToast = (ok, msg) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const loadPrenotazioni = React.useCallback(async () => {
    const sb = window.supabaseClient; if (!sb) { setLoading(false); return; }
    try {
      const { data, error } = await sb.from('prenotazioni_sala').select('*').order('data').order('ora_inizio');
      if (error) throw error;
      setPrenotazioni((data||[]).map(adaptPrenotazioneSala));
    } catch(e) { console.warn('[FM] SalaProveStandalone load:', e?.message); }
    setLoading(false);
  }, []);

  React.useEffect(() => { loadPrenotazioni(); }, []);

  // Slot occupati direttamente su Google Calendar (bypass app) — stessa cache
  // condivisa di 3 minuti usata dal calendario principale (window.__gcalSalaBusyCache__)
  const [gcalBusy, setGcalBusy] = React.useState((window.__gcalSalaBusyCache__ && window.__gcalSalaBusyCache__.data) || []);
  React.useEffect(() => {
    const cache = window.__gcalSalaBusyCache__;
    if (cache && (Date.now() - cache.ts) < 3 * 60_000) { setGcalBusy(cache.data); return; }
    (async () => {
      try {
        const rangeStart = new Date(Date.now() - 7*86400_000).toISOString().slice(0,10);
        const rangeEnd   = new Date(Date.now() + 90*86400_000).toISOString().slice(0,10);
        const res = await fetch(GCAL_EDGE, {
          method: 'POST',
          headers: { 'apikey': GCAL_APIKEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'list_sala_busy', range_start: rangeStart, range_end: rangeEnd }),
        });
        const json = await res.json();
        const data = (json && json.ok && json.events) || [];
        window.__gcalSalaBusyCache__ = { ts: Date.now(), data };
        setGcalBusy(data);
      } catch(e) { console.warn('[FM][gcal] lettura occupazione sala fallita:', e?.message); }
    })();
  }, []);

  const handleSendContatto = async () => {
    if (!msgContatto.trim()) return;
    setSendingMsg(true);
    try {
      const sb = window.supabaseClient;
      if (sb) {
        await sb.from('notifiche').insert({
          destinatario_ruolo: 'admin',
          tipo:               'messaggio_band',
          titolo:             `💬 Messaggio da ${appUser?.nome || 'Band'}`,
          messaggio:          msgContatto.trim(),
          letto:              false,
          created_at:         new Date().toISOString(),
          meta:               JSON.stringify({ mittente: appUser?.nome, email: appUser?.email }),
        });
      }
      setMsgContatto('');
      setShowContatto(false);
      showToast(true, '✅ Messaggio inviato all\'amministrazione');
    } catch(e) {
      showToast(false, 'Errore invio: ' + (e.message||'riprova'));
    }
    setSendingMsg(false);
  };

  const oggi = yyyymmdd(new Date());
  const isBand  = userRuolo === 'band';
  const isAdmin = userRuolo === 'admin';

  // Chi vede cosa nell'elenco prenotazioni sala prove:
  // - admin: tutte (deve poterle gestire/approvare)
  // - docente: tutte le approvate (per sapere quando la sala è occupata) + le proprie in attesa
  // - allievo/band: SOLO le proprie, o quelle in cui l'admin li ha esplicitamente convocati
  //   (prova collettiva/spettacolo) — mai le prenotazioni altrui
  const miePrenotazioni = isAdmin
    ? prenotazioni
    : userRuolo === 'docente'
    ? prenotazioni.filter(p => p.stato === 'approvata' || p.userId === (appUser?.userId || appUser?.id) || (appUser?.docenteId && (p.docentiIds||[]).map(String).includes(String(appUser.docenteId))))
    : prenotazioni.filter(p => p.userId === (appUser?.userId || appUser?.id) || (appUser?.allievoId && (p.allieviIds||[]).map(String).includes(String(appUser.allievoId))));

  const MESI = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
  const GIORNI = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];
  const fmtData = d => { if(!d) return '—'; const [y,m,dd]=d.split('-'); return `${dd} ${MESI[+m-1]} ${y}`; };

  const statoStyle = s => ({
    in_attesa:  { bg:'rgba(245,158,11,0.1)', fg:'#b45309', bd:'rgba(245,158,11,0.3)', label:'⏳ In attesa' },
    approvata:  { bg:C.greenBg,   fg:C.green,   bd:C.greenBorder,   label:'✅ Approvata' },
    rifiutata:  { bg:C.redBg,     fg:C.red,     bd:C.redBorder,     label:'❌ Rifiutata' },
  }[s] || { bg:C.bg, fg:C.textMuted, bd:C.border, label:s });

  const handleDelete = async (p) => {
    if (!window.confirm(`Eliminare la prenotazione del ${fmtData(p.data)}?`)) return;
    // Eliminazione verificata (vedi window.fmEliminaPrenotazioneSala in app-calendario.js): se il database
    // la rifiuta non togliamo la richiesta dalla lista e non tocchiamo Google Calendar.
    const esito = window.fmEliminaPrenotazioneSala
      ? await window.fmEliminaPrenotazioneSala(p.id)
      : { ok: false, error: 'Funzione di eliminazione non disponibile — ricarica la pagina' };
    if (!esito.ok) { showToast(false, 'Eliminazione non riuscita: ' + esito.error); return; }
    setPrenotazioni(prev => prev.filter(x => x.id !== p.id));
    if (window.gcalSyncSalaProveWith) window.gcalSyncSalaProveWith('delete', p);
    showToast(true, 'Prenotazione eliminata');
  };

  const handleApprova = async (p, nuovoStato) => {
    const sb = window.supabaseClient; if (!sb) return;
    await sb.from('prenotazioni_sala').update({ stato: nuovoStato, updated_at: new Date().toISOString() }).eq('id', p.id);
    setPrenotazioni(prev => prev.map(x => x.id === p.id ? { ...x, stato: nuovoStato } : x));
    if (window.gcalSyncSalaProveWith) window.gcalSyncSalaProveWith('update', { ...p, stato: nuovoStato });
    if (p.userId) {
      try {
        await sb.from('notifiche').insert({
          destinatario_ruolo: 'band',
          tipo:               nuovoStato === 'approvata' ? 'sala_prove_approvata' : 'sala_prove_rifiutata',
          titolo:             nuovoStato === 'approvata' ? '✅ Sala prove confermata' : '❌ Sala prove non disponibile',
          messaggio:          `La tua prenotazione del ${fmtData(p.data)} (${p.oraInizio}–${p.oraFine}) è stata ${nuovoStato === 'approvata' ? 'approvata' : 'rifiutata'}.`,
          letto:              false,
          created_at:         new Date().toISOString(),
        });
      } catch(e) { console.warn('[FM] notifica approvazione sala:', e?.message); }
    }
    showToast(true, nuovoStato === 'approvata' ? 'Prenotazione approvata ✅' : 'Prenotazione rifiutata');
  };

  const pad = isMobile ? '16px' : '32px';

  return React.createElement('div', { style: { minHeight: '100%', background: C.bg } }

    /* Header */
    , React.createElement('div', { style: { padding: `16px ${pad} 0`, background: C.surface, borderBottom: `1px solid ${C.border}`, paddingBottom: 16 } }
      , React.createElement('div', { style: { display:'flex', alignItems:'center', justifyContent:'space-between', gap:12, flexWrap:'wrap' } }
        , React.createElement('div', { style: { display:'flex', alignItems:'center', gap:12 } }
          , React.createElement('div', { style: { width:44,height:44,borderRadius:12,background:C.orange2Bg,border:`1px solid ${C.orange2Border}`,display:'flex',alignItems:'center',justifyContent:'center' } }
            , React.createElement(Ic, { n:'drum', size:22, stroke:C.orange2 })
          )
          , React.createElement('div', null
            , React.createElement('h1', { style: { fontFamily:"'Oswald',sans-serif", fontSize:'clamp(18px,4vw,24px)', fontWeight:600, color:C.text, marginBottom:2 } }, '🥁 Sala Prove')
            , React.createElement('p', { style: { fontSize:12, color:C.textMuted } }, isBand ? 'Prenota la sala e gestisci le tue prenotazioni' : 'Gestione prenotazioni sala prove')
          )
        )
        , React.createElement('div', { style: { display:'flex', gap:8 } }
          , isBand && React.createElement('button', {
              onClick: () => setShowContatto(true),
              style: { padding:'9px 16px', borderRadius:8, border:`1px solid ${C.border}`, background:C.bg, color:C.textMuted, cursor:'pointer', fontSize:13, fontFamily:"'Open Sans',sans-serif", display:'flex', alignItems:'center', gap:6 }
            }
            , React.createElement(Ic, { n:'mail', size:14, stroke:C.textMuted })
            , 'Contatta admin'
          )
          , React.createElement('button', {
              onClick: () => { setEditTarget(null); setShowForm(true); },
              style: { padding:'9px 18px', borderRadius:8, border:'none', background:C.orange2, color:'#fff', cursor:'pointer', fontSize:13, fontWeight:600, fontFamily:"'Open Sans',sans-serif", display:'flex', alignItems:'center', gap:6 }
            }
            , React.createElement(Ic, { n:'plus', size:14, stroke:'#fff' }), '+ Prenota'
          )
        )
      )
    )

    /* Toast */
    , toast && React.createElement('div', { style: { position:'fixed', top:20, right:20, zIndex:9999, padding:'12px 20px', borderRadius:10, background:toast.ok?'#16a34a':C.red, color:'#fff', fontFamily:"'Open Sans',sans-serif", fontSize:13, fontWeight:600, boxShadow:'0 4px 20px rgba(0,0,0,.2)' } }, toast.msg)

    /* Contenuto */
    , React.createElement('div', { style: { padding: `20px ${pad}` } }

      /* ── DASHBOARD band ────────────────────────────────────────── */
      , isBand && (() => {
          const mie   = prenotazioni.filter(p => p.userId===(appUser?.userId||appUser?.id));
          const attesa   = mie.filter(p=>p.stato==='in_attesa'   && p.data >= oggi);
          const approvate= mie.filter(p=>p.stato==='approvata'   && p.data >= oggi);
          const passate  = mie.filter(p=>p.data < oggi);
          const prossima = approvate.sort((a,b)=>a.data.localeCompare(b.data))[0];
          return React.createElement('div', { style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))',gap:10,marginBottom:16} }
            /* card prossima prenotazione */
            , React.createElement('div', { style:{background:C.surface,border:`1px solid ${C.orange2Border}`,borderRadius:12,padding:'14px 16px',gridColumn:'span 2'} }
              , React.createElement('div',{style:{fontSize:10,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.08em',marginBottom:6}},'📅 Prossima prenotazione confermata')
              , prossima
                ? React.createElement('div',null
                    ,React.createElement('div',{style:{fontSize:18,fontWeight:700,color:C.orange2,fontFamily:"'Oswald',sans-serif"}}
                      , fmtData(prossima.data))
                    ,React.createElement('div',{style:{fontSize:13,color:C.textMuted,marginTop:2}},'🕐 ',prossima.oraInizio,'–',prossima.oraFine)
                  )
                : React.createElement('div',{style:{fontSize:13,color:C.textDim,fontStyle:'italic'}},'Nessuna prenotazione confermata')
            )
            , [{label:'In attesa',val:attesa.length,hex:'#92400e',bg:'rgba(245,158,11,0.08)',icon:'⏳'},
               {label:'Approvate',val:approvate.length,hex:C.green,bg:C.greenBg,icon:'✅'},
               {label:'Passate',val:passate.length,hex:C.textDim,bg:C.bg,icon:'📋'}]
              .map(k=>React.createElement('div',{key:k.label,style:{background:k.bg,border:`1px solid ${C.border}`,borderRadius:12,padding:'12px 14px'}}
                ,React.createElement('div',{style:{fontSize:10,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.08em',marginBottom:4}}
                  ,k.icon,' ',k.label)
                ,React.createElement('div',{style:{fontSize:22,fontWeight:700,color:k.hex,fontFamily:"'Oswald',sans-serif"}},k.val)
              ))
          );
        })()

      /* Info band */
      , isBand && React.createElement('div', { style: { background:C.orange2Bg, border:`1px solid ${C.orange2Border}`, borderRadius:10, padding:'12px 16px', fontSize:12, color:'#92400e', lineHeight:1.7, marginBottom:16 } }
        , '🎸 Compila la richiesta e attendi la conferma dell\'admin. Per domande usa il pulsante "Contatta admin".'
      )

      , isBand && React.createElement(BandWeekCalendar, { lessons, prenotazioni: miePrenotazioni, gcalBusy, students, docenti })

      /* Lista mie prenotazioni (band) */
      , isBand && React.createElement('div', { style: { marginTop: 20 } }
        , React.createElement('div', { style: { fontSize:12, color:C.textMuted, textTransform:'uppercase', letterSpacing:'.08em', marginBottom:10, fontWeight:600 } }, 'Le tue prenotazioni')
        , loading
          ? React.createElement('div', { style: { padding:32, textAlign:'center', color:C.textDim } }, '⏳ Caricamento...')
          : miePrenotazioni.length === 0
            ? React.createElement('div', { style: { padding:'24px 0', color:C.textMuted, fontSize:13, textAlign:'center' } }, 'Nessuna prenotazione — usa + Prenota per aggiungerne una')
            : miePrenotazioni.sort((a,b) => b.data.localeCompare(a.data)).map(p => {
                const st = statoStyle(p.stato);
                const isPast = p.data < oggi;
                return React.createElement('div', { key:p.id, style: { background:C.surface, border:`1px solid ${C.border}`, borderRadius:12, padding:'14px 18px', opacity:isPast?.65:1, display:'flex', alignItems:'flex-start', gap:14, flexWrap:'wrap', marginBottom:10 } }
                  , React.createElement('div', { style: { width:44,height:44,borderRadius:8,background:C.orange2Bg,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',flexShrink:0 } }
                    , React.createElement('div', { style: { fontSize:14,fontWeight:700,color:C.orange2,lineHeight:1 } }, p.data.split('-')[2])
                    , React.createElement('div', { style: { fontSize:9,color:C.orange2,textTransform:'uppercase' } }, MESI[+p.data.split('-')[1]-1])
                  )
                  , React.createElement('div', { style: { flex:1, minWidth:0 } }
                    , React.createElement('div', { style: { fontWeight:600, fontSize:14, color:C.text, marginBottom:3 } }, fmtData(p.data), ' · ', GIORNI[new Date(p.data+'T00:00:00').getDay()])
                    , React.createElement('div', { style: { fontSize:12, color:C.textMuted, marginBottom:6 } }, '🕐 ', p.oraInizio, ' → ', p.oraFine, p.motivo ? ' · '+p.motivo : '')
                    , React.createElement('span', { style: { background:st.bg, color:st.fg, border:`1px solid ${st.bd}`, borderRadius:20, padding:'2px 10px', fontSize:11, fontWeight:600 } }, st.label)
                  )
                  , !isPast && p.stato === 'in_attesa' && React.createElement('button', {
                      onClick: () => handleDelete(p),
                      style: { padding:'5px 10px', borderRadius:6, border:`1px solid ${C.redBorder}`, background:C.redBg, color:C.red, cursor:'pointer', fontSize:11, fontFamily:"'Open Sans',sans-serif" }
                    }, '✕ Annulla')
                );
              })
      )

      /* Lista admin: tutte le prenotazioni future */
      , isAdmin && React.createElement('div', null
        , React.createElement(BandWeekCalendar, { lessons, prenotazioni, gcalBusy, students, docenti })
        , React.createElement('div', { style: { fontSize:12, color:C.textMuted, textTransform:'uppercase', letterSpacing:'.08em', marginBottom:10, fontWeight:600 } }
          , 'Prenotazioni future · ', prenotazioni.filter(p => p.data >= oggi).length, ' totali'
        )
        , loading
          ? React.createElement('div', { style: { padding:32, textAlign:'center', color:C.textDim } }, '⏳ Caricamento...')
          : prenotazioni.filter(p => p.data >= oggi).sort((a,b) => a.data.localeCompare(b.data)||a.oraInizio.localeCompare(b.oraInizio)).map(p => {
              const st = statoStyle(p.stato);
              return React.createElement('div', { key:p.id, style: { background:C.surface, border:`1px solid ${p.stato==='in_attesa'?'rgba(245,158,11,.4)':C.border}`, borderLeft:`4px solid ${p.stato==='in_attesa'?'#f59e0b':p.stato==='approvata'?C.green:C.red}`, borderRadius:12, padding:'14px 18px', marginBottom:10, display:'flex', alignItems:'flex-start', gap:14, flexWrap:'wrap' } }
                , React.createElement('div', { style: { width:44,height:44,borderRadius:8,background:C.orange2Bg,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',flexShrink:0 } }
                  , React.createElement('div', { style: { fontSize:14,fontWeight:700,color:C.orange2,lineHeight:1 } }, p.data.split('-')[2])
                  , React.createElement('div', { style: { fontSize:9,color:C.orange2,textTransform:'uppercase' } }, MESI[+p.data.split('-')[1]-1])
                )
                , React.createElement('div', { style: { flex:1, minWidth:0 } }
                  , React.createElement('div', { style: { display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', marginBottom:3 } }
                    , React.createElement('span', { style: { fontWeight:700, fontSize:14, color:C.text } }, p.richiedente)
                    , React.createElement('span', { style: { background:st.bg, color:st.fg, border:`1px solid ${st.bd}`, borderRadius:20, padding:'1px 8px', fontSize:11, fontWeight:600 } }, st.label)
                  )
                  , React.createElement('div', { style: { fontSize:12, color:C.textMuted } }, fmtData(p.data), ' · 🕐 ', p.oraInizio, ' → ', p.oraFine)
                  , p.motivo && React.createElement('div', { style: { fontSize:12, color:C.textDim, marginTop:2, fontStyle:'italic' } }, '"', p.motivo, '"')
                  , p.telefono && React.createElement('div', { style: { fontSize:12, color:C.textMuted, marginTop:2 } }, '📞 ', p.telefono)
                )
                , p.stato === 'in_attesa' && React.createElement('div', { style: { display:'flex', gap:6, flexShrink:0 } }
                  , React.createElement('button', { onClick:()=>handleApprova(p,'approvata'), style:{ padding:'6px 14px',borderRadius:8,border:'none',background:C.green,color:'#fff',cursor:'pointer',fontSize:12,fontWeight:600,fontFamily:"'Open Sans',sans-serif" } }, '✓ Approva')
                  , React.createElement('button', { onClick:()=>handleApprova(p,'rifiutata'), style:{ padding:'6px 14px',borderRadius:8,border:`1px solid ${C.redBorder}`,background:C.redBg,color:C.red,cursor:'pointer',fontSize:12,fontFamily:"'Open Sans',sans-serif" } }, '✕ Rifiuta')
                )
              );
            })
      )
    )

    /* Modal form prenotazione */
    , showForm && React.createElement(Modal, { title: editTarget ? 'Modifica prenotazione' : 'Nuova prenotazione', onClose:()=>{ setShowForm(false); setEditTarget(null); } }
      , React.createElement(SalaProveForm, {
          initial: editTarget, role: userRuolo, appUser: appUser,
          onClose: ()=>{ setShowForm(false); setEditTarget(null); },
          students: students, docenti: docenti,
          onSave: (nuova) => {
            setPrenotazioni(prev => editTarget ? prev.map(x=>x.id===nuova.id?nuova:x) : [...prev,nuova]);
            setShowForm(false); setEditTarget(null);
            showToast(true, editTarget ? 'Prenotazione aggiornata ✅' : (userRuolo==='admin' ? '✅ Sala prenotata' : '✅ Richiesta inviata — in attesa di approvazione'));
          },
        })
    )

    /* Modal contatta admin */
    , showContatto && _fmBody(React.createElement('div', { onClick:()=>setShowContatto(false), style:{position:'fixed',inset:0,zIndex:9998,background:'rgba(0,0,0,.6)',backdropFilter:'blur(3px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16} }
      , React.createElement('div', { onClick:e=>e.stopPropagation(), style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,width:'100%',maxWidth:420,padding:24,boxShadow:'0 20px 60px rgba(0,0,0,.4)',fontFamily:"'Open Sans',sans-serif"} }
        , React.createElement('div', { style:{display:'flex',alignItems:'center',gap:10,marginBottom:16} }
          , React.createElement('div', { style:{width:36,height:36,borderRadius:10,background:C.tealBg,border:`1px solid ${C.tealBorder}`,display:'flex',alignItems:'center',justifyContent:'center'} }
            , React.createElement(Ic,{n:'mail',size:18,stroke:C.teal})
          )
          , React.createElement('div', null
            , React.createElement('div', { style:{fontSize:15,fontWeight:700,color:C.text} }, '💬 Contatta l\'amministrazione')
            , React.createElement('div', { style:{fontSize:12,color:C.textMuted} }, 'Il messaggio arriverà come notifica all\'admin')
          )
          , React.createElement('button', { onClick:()=>setShowContatto(false), style:{marginLeft:'auto',background:'none',border:'none',cursor:'pointer',color:C.textMuted,fontSize:20} }, '×')
        )
        , React.createElement('textarea', {
            value: msgContatto,
            onChange: e=>setMsgContatto(e.target.value),
            rows: 5,
            placeholder: 'Es. Vorremmo prenotare la sala ogni settimana, è possibile? Abbiamo bisogno di un amplificatore...',
            style: { width:'100%', boxSizing:'border-box', background:C.bg, border:`1px solid ${C.border}`, borderRadius:8, color:C.text, fontSize:13, padding:'10px 12px', fontFamily:"'Open Sans',sans-serif", resize:'vertical' }
          })
        , React.createElement('div', { style:{display:'flex',gap:10,justifyContent:'flex-end',marginTop:14} }
          , React.createElement('button', { onClick:()=>setShowContatto(false), style:{padding:'9px 18px',borderRadius:8,border:`1px solid ${C.border}`,background:'none',color:C.textMuted,cursor:'pointer',fontSize:13} }, 'Annulla')
          , React.createElement('button', { onClick:handleSendContatto, disabled:!msgContatto.trim()||sendingMsg, style:{padding:'9px 18px',borderRadius:8,border:'none',background:msgContatto.trim()?C.teal:C.surface,color:msgContatto.trim()?'#fff':C.textMuted,cursor:msgContatto.trim()?'pointer':'not-allowed',fontSize:13,fontWeight:600} }, sendingMsg?'Invio…':'Invia messaggio')
        )
      )
    ))
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// MESSAGGI VIEW
// ═══════════════════════════════════════════════════════════════════════════════
// Monta su document.body: i position:fixed dentro .main-scroll (overflow:auto + animation)
// restano intrappolati sotto la bottom-nav (zIndex 300) in mobile/PWA, coprendo il campo
// di testo e il pulsante Invia.
const _fmBody = (el) => (typeof document !== 'undefined' && window.ReactDOM && window.ReactDOM.createPortal)
  ? window.ReactDOM.createPortal(el, document.body) : el;
// ── Allegati WhatsApp (vocali, foto, video, documenti) nella conversazione ───────
// Il file è nel bucket privato "whatsapp-media" (leggibile solo dagli admin); si apre con un
// link firmato temporaneo, tenuto in cache per non richiederlo a ogni ridisegno.
const _FM_WA_MEDIA_URL = {};
const MediaWhatsApp = ({ path, tipo, nome, mio }) => {
  const [url, setUrl] = useState(_FM_WA_MEDIA_URL[path] && _FM_WA_MEDIA_URL[path].scade > Date.now() ? _FM_WA_MEDIA_URL[path].url : null);
  const [errore, setErrore] = useState(false);
  const [anteprima, setAnteprima] = useState(false);
  React.useEffect(() => {
    if (url || !path) return;
    let vivo = true;
    (async () => {
      try {
        const sb = window.supabaseClient;
        const { data, error } = await sb.storage.from('whatsapp-media').createSignedUrl(path, 3600);
        if (error || !data?.signedUrl) throw error || new Error('nessun link');
        _FM_WA_MEDIA_URL[path] = { url: data.signedUrl, scade: Date.now() + 50*60*1000 };
        if (vivo) setUrl(data.signedUrl);
      } catch(e) { console.warn('[FM] media WhatsApp:', e?.message); if (vivo) setErrore(true); }
    })();
    return () => { vivo = false; };
  }, [path]);
  const t = String(tipo||'').toLowerCase();
  const nomeFile = nome || String(path||'').split('/').pop();
  const colLink = mio ? '#fff' : C.teal;
  if (errore) return React.createElement('div',{style:{fontSize:11,opacity:.8,marginTop:4}},'⚠️ File non disponibile');
  if (!url) return React.createElement('div',{style:{fontSize:11,opacity:.7,marginTop:4}},'⏳ Caricamento…');
  const scarica = React.createElement('a',{href:url,download:nomeFile,target:'_blank',rel:'noopener',
      style:{fontSize:11,color:colLink,textDecoration:'underline',display:'inline-block',marginTop:4}},'⬇️ Scarica');
  let corpo;
  if (t.startsWith('audio/')) {
    corpo = React.createElement('audio',{controls:true,preload:'metadata',src:url,style:{width:260,maxWidth:'100%',display:'block',marginTop:4}});
  } else if (t.startsWith('image/')) {
    corpo = React.createElement('img',{src:url,alt:nomeFile,onClick:()=>setAnteprima(true),
      style:{maxWidth:240,maxHeight:240,width:'100%',objectFit:'cover',borderRadius:8,display:'block',marginTop:4,cursor:'zoom-in'}});
  } else if (t.startsWith('video/')) {
    corpo = React.createElement('video',{controls:true,preload:'metadata',src:url,style:{maxWidth:260,width:'100%',borderRadius:8,display:'block',marginTop:4}});
  } else {
    corpo = React.createElement('button',{onClick:()=>setAnteprima(true),
      style:{marginTop:4,display:'flex',alignItems:'center',gap:6,background:mio?'rgba(255,255,255,.18)':C.bg,border:`1px solid ${mio?'rgba(255,255,255,.4)':C.border}`,borderRadius:8,padding:'6px 10px',cursor:'pointer',color:mio?'#fff':C.text,fontSize:12,maxWidth:240}}
      , '📄', React.createElement('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}, nomeFile));
  }
  return React.createElement('div',null, corpo, scarica
    , anteprima && typeof FilePreviewModal !== 'undefined' && React.createElement('div',{style:{position:'fixed',inset:0,zIndex:10000}},
        React.createElement(FilePreviewModal,{file:{url, name:nomeFile, type:t}, onClose:()=>setAnteprima(false)})));
};

// [FM-MSG-REMINDER-WA] I reminder WhatsApp automatici (tabella whatsapp_log, vedi vista "Reminder WA")
// compaiono anche in Messaggi come messaggi inviati, nella conversazione del destinatario.
const FM_REMINDER_WA_LABEL = {
  individuale:'Lezione individuale', collettivo:'Lezione collettiva', docente:'Calendario docente',
  pagamento:'Pagamento mensile', recupero:'Recupero in scadenza', compleanno:'Compleanno', concerto:'Concerto', lezione:'Lezione',
};
// Ricava il tipo di reminder di una riga di whatsapp_log; null se la riga NON è un reminder
// (la colonna "tipo" può contenere anche altro, es. un wamid: va ignorata, come in RemindersView).
function fmReminderWATipo(r) {
  if (!r) return null;
  if (r.tipo && Object.prototype.hasOwnProperty.call(FM_REMINDER_WA_LABEL, r.tipo) && r.tipo !== 'lezione') return r.tipo;
  const lid = String(r.lezione_id || '');
  const m = lid.match(/^(docente|pagamento|compleanno|recupero|collettivo|individuale|concerto)_/);
  if (m) return m[1];
  if (/^[0-9a-f-]{36}$/i.test(lid)) return 'lezione';
  return null;
}

// [FM-MSG-CITA] Citazione stile WhatsApp: nel testo del messaggio le prime righe che iniziano
// con "▎" sono la citazione (1ª riga = autore, le successive = testo citato). Nessuna colonna
// nuova: il formato resta leggibile anche su push e WhatsApp.
const FM_CIT_MARK = '▎';
function fmCitaCostruisci(nome, testo) {
  const t = String(testo || '').replace(/\s+/g, ' ').trim();
  const corto = t.length > 160 ? t.slice(0, 157) + '…' : t;
  return FM_CIT_MARK + String(nome || 'Messaggio').replace(/\s+/g, ' ').trim() + '\n' + FM_CIT_MARK + corto + '\n\n';
}
function fmCitaSepara(testo) {
  const raw = String(testo == null ? '' : testo);
  if (!raw.startsWith(FM_CIT_MARK)) return { cit: null, corpo: raw };
  const righe = raw.split('\n');
  const citRighe = [];
  let i = 0;
  while (i < righe.length && righe[i].startsWith(FM_CIT_MARK)) { citRighe.push(righe[i].slice(FM_CIT_MARK.length)); i++; }
  while (i < righe.length && righe[i].trim() === '') i++;
  if (citRighe.length < 2) return { cit: null, corpo: raw };
  return { cit: { nome: citRighe[0], testo: citRighe.slice(1).join('\n') }, corpo: righe.slice(i).join('\n') };
}

const MessaggiView = ({ appUser, ruolo, students, docenti, gruppi, courses, annoInizioAttivo }) => {
  // STILE CONVERSAZIONE: i messaggi sono raggruppati per interlocutore (thread).
  // Cliccando su una conversazione si apre lo storico completo (ricevuti + inviati)
  // con una casella di risposta in fondo che invia al mittente via send-message.
  const [messaggi,    setMessaggi]    = useState([]);
  const [myAuthId,    setMyAuthId]    = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [tab,         setTab]         = useState('conversazioni'); // 'conversazioni' | 'inviati'
  const [canaleFiltro, setCanaleFiltro] = useState('tutti'); // 'tutti' | 'interno' | 'whatsapp'
  const [showCompose, setShowCompose] = useState(false);
  const [toast,       setToast]       = useState(null);
  const [apertaKey,   setApertaKey]   = useState(null);   // chiave della conversazione aperta
  const [risposta,    setRisposta]    = useState('');
  const [invioRisp,   setInvioRisp]   = useState(false);
  const [rispWA,      setRispWA]      = useState(false);  // solo admin
  const [vediMembri,  setVediMembri]  = useState(false);  // elenco partecipanti (conversazioni di gruppo)
  const [reminderWA,  setReminderWA]  = useState([]);     // righe di whatsapp_log (reminder inviati) — solo admin
  const [ricerca,     setRicerca]     = useState('');     // [FM-MSG-SEARCH] filtro per nome / nome gruppo / telefono
  const [citando,     setCitando]     = useState(null);   // [FM-MSG-CITA] messaggio a cui si sta rispondendo {nome, testo}
  const [allegato,    setAllegato]    = useState(null);   // [FM-MSG-ALLEGATI-WA] allegato (PDF/audio) da inviare su WhatsApp: {file, tipo, nome, kind, size}
  const fileAllegatoRef = React.useRef(null);
  const isMobile = useIsMobile();
  const isAdmin  = ruolo === 'admin';
  const fondoRef = React.useRef(null);
  // Viewport visuale (si restringe quando si apre la tastiera su iOS/Android/PWA)
  const [vv, setVv] = useState(null);
  useEffect(() => {
    if (!isMobile || !apertaKey || !window.visualViewport) { setVv(null); return; }
    const vp = window.visualViewport;
    const upd = () => setVv({ h: vp.height, top: vp.offsetTop });
    upd();
    vp.addEventListener('resize', upd); vp.addEventListener('scroll', upd);
    return () => { vp.removeEventListener('resize', upd); vp.removeEventListener('scroll', upd); };
  }, [isMobile, apertaKey]);
  const tastieraAperta = !!(vv && vv.h < (window.innerHeight || 0) - 120);

  const showToast = (ok, msg) => { setToast({ok,msg}); setTimeout(()=>setToast(null),4000); };

  // Id con cui un messaggio può essere indirizzato a me: utente app + schede anagrafiche collegate
  const idsMiei = (authId) => [...new Set([authId, appUser?.allievoId, ...((appUser && appUser.allieviIds) || []), appUser?.docenteId]
    .filter(v => v != null && v !== '').map(String))];

  // Carica messaggi
  const loadMessaggi = React.useCallback(async () => {
    const sb = window.supabaseClient; if (!sb) { setLoading(false); return; }
    try {
      const { data:{ session } } = await sb.auth.getSession();
      const myId = session?.user?.id;
      if (!myId) { setLoading(false); return; }
      setMyAuthId(myId);

      // Ricevuti: per id utente (destinatario_id, uuid) e per id della SCHEDA collegata
      // (destinatario_scheda_id, testo: le schede più vecchie hanno id numerici, che la colonna
      // uuid non può contenere). Gli id non-uuid NON vanno mai nel filtro su destinatario_id:
      // PostgREST risponderebbe 400 e l'utente non vedrebbe nessun messaggio.
      const ids = idsMiei(myId);
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const uuidIds = ids.filter(v => UUID_RE.test(v));
      const quota = v => '"' + String(v).replace(/[",()\\]/g, '') + '"';
      const caricaRicevuti = async () => {
        const filtri = [];
        if (uuidIds.length) filtri.push(`destinatario_id.in.(${uuidIds.join(',')})`);
        filtri.push(`destinatario_scheda_id.in.(${ids.map(quota).join(',')})`);
        let r = await sb.from('messaggi').select('*').or(filtri.join(',')).order('created_at', {ascending:false}).limit(300);
        if (r.error) {
          // colonna destinatario_scheda_id non ancora creata (migrazione v3.5 da eseguire)
          console.warn('[FM] messaggi ricevuti, ripiego senza destinatario_scheda_id:', r.error.message);
          r = await sb.from('messaggi').select('*').in('destinatario_id', uuidIds.length ? uuidIds : [myId]).order('created_at', {ascending:false}).limit(300);
        }
        return r;
      };
      // Messaggi "a tutto il ruolo": solo quelli SENZA un destinatario nominato.
      // Una riga con id vuoto ma con un nome (es. "Flavio Surano") è per una persona precisa:
      // prima veniva mostrata a tutti gli allievi. Per l'admin restano tutte (casella condivisa).
      let qBroadcast = sb.from('messaggi').select('*').is('destinatario_id', null).eq('destinatario_ruolo', ruolo);
      if (ruolo !== 'admin') qBroadcast = qBroadcast.or('destinatario_nome.is.null,destinatario_nome.eq.');
      const [{ data: ricevuti }, { data: broadcast }, { data: inviati }] = await Promise.all([
        caricaRicevuti(),
        qBroadcast.order('created_at', {ascending:false}).limit(100),
        sb.from('messaggi').select('*').eq('mittente_id', myId).order('created_at', {ascending:false}).limit(1500),
      ]);
      const tutti = [...(ricevuti||[]), ...(broadcast||[]), ...(inviati||[])];
      const dedup = Object.values(tutti.reduce((a, m) => { a[m.id]=m; return a; }, {}));
      setMessaggi(dedup);
    } catch(e) { console.warn('[FM] loadMessaggi:', e?.message); }
    setLoading(false);
  }, [appUser, ruolo]);

  React.useEffect(() => { loadMessaggi(); }, []);

  // [FM-MSG-REMINDER-WA] Reminder WhatsApp inviati (solo admin: la RLS di whatsapp_log è admin-only)
  const loadReminderWA = React.useCallback(async () => {
    if (!isAdmin) return;
    const sb = window.supabaseClient; if (!sb) return;
    try {
      const { data, error } = await sb.from('whatsapp_log').select('*').order('created_at', { ascending:false }).limit(1000);
      if (error) { console.warn('[FM] reminder WA in Messaggi:', error.message); return; }
      setReminderWA(data || []);
    } catch(e) { console.warn('[FM] loadReminderWA:', e?.message); }
  }, [isAdmin]);
  React.useEffect(() => { loadReminderWA(); }, [loadReminderWA]);
  React.useEffect(() => {
    const sb = window.supabaseClient; if (!isAdmin || !sb || !sb.channel) return;
    let ch = null, t = null;
    try {
      ch = sb.channel('fm-messaggi-reminder-wa')
        .on('postgres_changes', { event:'INSERT', schema:'public', table:'whatsapp_log' }, () => {
          clearTimeout(t); t = setTimeout(() => loadReminderWA(), 600);
        })
        .subscribe();
    } catch(e) { console.warn('[FM] realtime reminder WA:', e?.message); }
    return () => { clearTimeout(t); try { if (ch) sb.removeChannel(ch); } catch(e) {} };
  }, [isAdmin, loadReminderWA]);

  // Realtime: nuovi messaggi → ricarica (le policy RLS filtrano già ciò che l'utente può vedere)
  React.useEffect(() => {
    const sb = window.supabaseClient; if (!sb || !sb.channel) return;
    let ch = null, t = null;
    try {
      ch = sb.channel('fm-messaggi-conv')
        .on('postgres_changes', { event:'INSERT', schema:'public', table:'messaggi' }, () => {
          clearTimeout(t); t = setTimeout(() => loadMessaggi(), 400);
        })
        .subscribe();
    } catch(e) { console.warn('[FM] realtime messaggi:', e?.message); }
    return () => { clearTimeout(t); try { if (ch) sb.removeChannel(ch); } catch(e) {} };
  }, [loadMessaggi]);

  const myId = myAuthId || appUser?.userId || appUser?.id;
  const mieiIds = idsMiei(myId);
  const isIn  = m => m.mittente_id!==myId && (
       (m.destinatario_id && mieiIds.includes(String(m.destinatario_id)))
    || (m.destinatario_scheda_id && mieiIds.includes(String(m.destinatario_scheda_id)))
    || (!m.destinatario_id && m.destinatario_ruolo===ruolo
        && (ruolo==='admin' || (!m.destinatario_nome && !m.destinatario_scheda_id))));
  const isOut = m => m.mittente_id===myId;
  const ricevuti = messaggi.filter(isIn);
  const inviati  = messaggi.filter(isOut);
  const nonLetti = ricevuti.filter(m => !m.letto).length;

  // ── Raggruppamento in conversazioni ────────────────────────────────────────
  const _norm = s => String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
  const _tel  = t => { let n = String(t||'').replace(/\D/g,''); if (n.startsWith('00')) n = n.slice(2); return n; };
  const _telUguali = (a, b) => {
    const na = _tel(a), nb = _tel(b);
    if (!na || !nb) return false;
    if (na === nb) return true;
    const corto = na.length <= nb.length ? na : nb, lungo = na.length <= nb.length ? nb : na;
    return corto.length >= 8 && lungo.endsWith(corto);
  };
  // Collega l'interlocutore all'anagrafica (allievi/docenti): gli id dei messaggi possono essere
  // UUID auth (messaggi ricevuti) o id anagrafica (messaggi composti dall'admin) → si unificano qui.
  const trovaAnagrafica = (o) => {
    if (!o || o.ruolo === 'admin') return null;
    const liste = [];
    if (o.ruolo !== 'docente') liste.push(['allievo', students||[]]);
    if (o.ruolo !== 'allievo') liste.push(['docente', docenti||[]]);
    for (const [r, lst] of liste) {
      const x = (o.id && lst.find(s => String(s.id) === String(o.id)))
             || (o.telefono && lst.find(s => _telUguali(o.telefono, s.phone||s.telefono)))
             || (o.nome && lst.find(s => _norm(s.nome||s.name) === _norm(o.nome)));
      if (x) return { ruolo:r, id:String(x.id), nome:x.nome||x.name||o.nome, telefono:x.phone||x.telefono||'' };
    }
    return null;
  };
  const interlocutore = (m) => isIn(m)
    ? { id:m.mittente_id||null, nome:m.mittente_nome||'', ruolo:m.mittente_ruolo||'', telefono:m.telefono||'' }
    : { id:m.destinatario_id||m.destinatario_scheda_id||null, nome:m.destinatario_nome||'', ruolo:m.destinatario_ruolo||'', telefono:'', broadcast:!m.destinatario_id && !m.destinatario_scheda_id && !m.destinatario_nome };
  const chiaveDi = (m) => {
    const o = interlocutore(m);
    // CONVERSAZIONE DI GRUPPO (stile WhatsApp): tutte le righe con lo stesso conversazione_id
    if (m.conversazione_id) return { key:'c:'+m.conversazione_id, o, anag:null };
    if (!isAdmin && o.ruolo === 'admin') return { key:'admin', o, anag:null };
    if (o.broadcast) return { key:'b:'+(o.ruolo||''), o, anag:null };
    const anag = trovaAnagrafica(o);
    if (anag) return { key:'a:'+anag.ruolo+':'+anag.id, o, anag };
    if (o.nome) return { key:'n:'+(o.ruolo||'')+':'+_norm(o.nome), o, anag:null };
    if (o.id) return { key:'i:'+o.id, o, anag:null };
    if (o.telefono) return { key:'t:'+_tel(o.telefono), o, anag:null };
    return { key:'x:'+m.id, o, anag:null };
  };

  // [FM-MSG-REMINDER-WA] Ogni riga di whatsapp_log diventa un messaggio "inviato" (canale whatsapp)
  // agganciato all'anagrafica tramite il telefono — stessa regola dei messaggi WhatsApp in arrivo,
  // così reminder e risposte dell'allievo finiscono nella STESSA conversazione.
  // Testo: colonna "testo" di whatsapp_log se valorizzata (vedi migrazione SQL), altrimenti
  // un'etichetta descrittiva con l'eventuale "dettaglio".
  const reminderMsgs = React.useMemo(() => {
    if (!isAdmin || !reminderWA.length) return [];
    const cache = {};
    const out = [];
    reminderWA.forEach(r => {
      const tipo = fmReminderWATipo(r);
      if (!tipo) return;
      // [FM-CONCERTO-DOCENTI] il concerto va ad allievi e docenti: la riga del docente ha lezione_id "..._doc<id>"
      const perDocente = tipo === 'docente' || (tipo === 'concerto' && /_doc[^_]+$/.test(String(r.lezione_id || '')));
      const ruoloHint = perDocente ? 'docente' : (tipo === 'lezione' ? '' : 'allievo');
      const ck = ruoloHint + ':' + _tel(r.telefono);
      if (!(ck in cache)) cache[ck] = r.telefono ? trovaAnagrafica({ ruolo: ruoloHint, telefono: r.telefono }) : null;
      const anag = cache[ck];
      const ok = r.stato === 'inviato';
      const label = FM_REMINDER_WA_LABEL[tipo];
      const reale = ['testo', 'messaggio', 'body'].map(k => r[k]).find(v => typeof v === 'string' && v.trim());
      const det = typeof r.dettaglio === 'string' ? r.dettaglio.trim().slice(0, 300) : '';
      const detUtile = det && (!ok || !/^(wamid\.|[{\[])/.test(det));
      let testo;
      if (reale) testo = ok ? reale : '❌ Non inviato' + (det ? ' — ' + det : '') + '\n\n' + reale;
      else testo = (ok ? '⏰ Reminder «' + label + '» inviato' : '❌ Reminder «' + label + '» NON inviato') + (detUtile ? '\n' + det : '');
      out.push({
        id: 'wa-rem-' + (r.id != null ? r.id : r.created_at + '-' + out.length),
        _reminder: true, _reminderErr: !ok,
        mittente_id: myId, mittente_nome: 'Reminder WhatsApp', mittente_ruolo: 'admin',
        destinatario_id: null, destinatario_scheda_id: anag ? anag.id : null,
        destinatario_nome: anag ? anag.nome : (r.telefono || ''), destinatario_ruolo: anag ? anag.ruolo : '',
        telefono: r.telefono || '',
        oggetto: 'Reminder ' + label.toLowerCase(), testo,
        letto: true, created_at: r.created_at, canale: 'whatsapp', inviato_wa: ok, inviato_push: false,
      });
    });
    return out;
  }, [reminderWA, myId, isAdmin, students, docenti]);
  const tuttiMsg = React.useMemo(() => reminderMsgs.length ? [...messaggi, ...reminderMsgs] : messaggi, [messaggi, reminderMsgs]);
  const inviatiTutti = reminderMsgs.length ? [...inviati, ...reminderMsgs] : inviati;

  const conversazioni = React.useMemo(() => {
    const map = {};
    tuttiMsg.forEach(m => {
      if (!isIn(m) && !isOut(m)) return;
      const { key, o, anag } = chiaveDi(m);
      if (!map[key]) map[key] = { key, msgs:[], anag, nome:'', ruolo:'', broadcast:!!o.broadcast && !key.startsWith('c:'), gruppo:key.startsWith('c:') };
      const t = map[key];
      t.msgs.push(m);
      if (anag && !t.anag) t.anag = anag;
    });
    return Object.values(map).map(t => {
      t.msgs.sort((a,b) => String(a.created_at||'').localeCompare(String(b.created_at||'')));
      const inMsgs  = t.msgs.filter(isIn);
      const outMsgs = t.msgs.filter(isOut);
      const lastIn  = inMsgs[inMsgs.length-1] || null;
      const lastOutId = [...outMsgs].reverse().find(m => m.destinatario_id) || null;
      const ultimo  = t.msgs[t.msgs.length-1];
      t.vista = t.msgs;
      if (t.gruppo) {
        const conNome = [...t.msgs].reverse().find(m => m.conversazione_nome);
        t.nome  = (conNome && conNome.conversazione_nome) || 'Gruppo';
        t.ruolo = '';
        t.conversazione = { id: t.key.slice(2), nome: t.nome };
        // Un invio al gruppo = una riga per destinatario → una sola bolla per invio
        const perInvio = {}; const vista = [];
        t.msgs.forEach(m => {
          if (!isOut(m)) { vista.push(m); return; }
          const k = m.invio_id || (String(m.created_at||'').slice(0,19)+'|'+m.testo);
          if (perInvio[k]) { perInvio[k]._dest.push(m); return; }
          const r = { ...m, _dest:[m] }; perInvio[k] = r; vista.push(r);
        });
        t.vista = vista;
        // Partecipanti = destinatari degli invii fatti da me in questa conversazione
        // La stessa persona può comparire con id diversi nei vari invii (id utente, id scheda,
        // vuoto): si unifica sull'anagrafica. Id di invio preferito: l'ultimo id UTENTE visto,
        // poi l'id della scheda. Chi resta senza alcun id viene escluso: un destinatario vuoto
        // verrebbe trattato dal server come "tutti gli allievi".
        const mem = {};
        outMsgs.forEach(m => {
          const base = { id:m.destinatario_id||m.destinatario_scheda_id||null, nome:m.destinatario_nome||'', ruolo:m.destinatario_ruolo||'' };
          const an = trovaAnagrafica(base);
          const k = an ? 'a:'+an.ruolo+':'+an.id : (base.id ? 'i:'+base.id : 'n:'+base.ruolo+':'+_norm(base.nome));
          const prec = mem[k];
          const idUtente = m.destinatario_id || (prec && prec.idUtente) || null;
          mem[k] = { nome: (an && an.nome) || base.nome || (prec && prec.nome) || '', ruolo: (an && an.ruolo) || base.ruolo,
                     idUtente, idScheda: (an && an.id) || m.destinatario_scheda_id || (prec && prec.idScheda) || null,
                     telefono: an ? an.telefono : '' };
        });
        const tuttiMembri = Object.values(mem).map(d => ({ id: d.idUtente || d.idScheda || null, nome:d.nome, ruolo:d.ruolo, email:'', telefono:d.telefono }));
        t.membri = tuttiMembri.filter(d => d.id).sort((a,b) => String(a.nome).localeCompare(String(b.nome), 'it'));
        t.membriSenzaId = tuttiMembri.filter(d => !d.id).map(d => d.nome);
        t.ultimo = t.msgs[t.msgs.length-1];
        t.lastIn = lastIn;
        if (isAdmin) {
          const tel = (t.membri.find(d => telValido(d.telefono)) || {}).telefono || '';
          t.reply = t.membri.length ? { gruppo:true, id:'gruppo', nome:t.nome, ruolo:'', telefono:tel } : null;
        } else {
          // Chi riceve il messaggio di gruppo risponde all'amministrazione, dentro la stessa conversazione
          const daAdmin = [...inMsgs].reverse().find(m => m.mittente_ruolo === 'admin' && m.mittente_id);
          t.reply = { id: daAdmin ? daAdmin.mittente_id : '__admin__', nome: daAdmin ? (daAdmin.mittente_nome||'Amministrazione') : 'Amministrazione', ruolo:'admin', email:'', telefono:'' };
        }
        t.nonLetti = inMsgs.filter(m => !m.letto).length;
        t.haWA = t.msgs.some(m => m.canale === 'whatsapp');
        t.haInterni = true;
        return t;
      }
      if (t.key === 'admin') { t.nome = 'Amministrazione'; t.ruolo = 'admin'; }
      else if (t.broadcast) { t.nome = 'Tutti i '+(t.msgs[0].destinatario_ruolo||'')+(String(t.msgs[0].destinatario_ruolo||'').endsWith('e')?'':'i'); t.ruolo = t.msgs[0].destinatario_ruolo||''; }
      else {
        t.nome  = (t.anag && t.anag.nome) || (lastIn && lastIn.mittente_nome) || (ultimo.destinatario_nome) || 'Sconosciuto';
        t.ruolo = (t.anag && t.anag.ruolo) || (lastIn && lastIn.mittente_ruolo) || ultimo.destinatario_ruolo || '';
      }
      // Destinatario della risposta: preferisce l'UUID auth del mittente (così il messaggio
      // arriva nella sua casella), poi l'ultimo id usato in invio, poi l'anagrafica.
      const telefono = (t.anag && t.anag.telefono) || (lastIn && lastIn.telefono) || '';
      let destId = null;
      if (lastIn && lastIn.mittente_id) destId = lastIn.mittente_id;
      else if (lastOutId) destId = lastOutId.destinatario_id;
      else if (t.anag) destId = t.anag.id;
      else if (t.key === 'admin') destId = '__admin__';
      t.reply = t.broadcast ? null : { id:destId, nome:t.nome, ruolo:t.ruolo, email:'', telefono };
      t.lastIn = lastIn;
      t.ultimo = ultimo;
      t.nonLetti = inMsgs.filter(m => !m.letto).length;
      t.haWA = t.msgs.some(m => m.canale === 'whatsapp');
      t.haInterni = t.msgs.some(m => (m.canale||'interno') !== 'whatsapp');
      return t;
    }).sort((a,b) => String(b.ultimo.created_at||'').localeCompare(String(a.ultimo.created_at||'')));
  }, [tuttiMsg, myId, ruolo, students, docenti]);

  // [FM-MSG-SEARCH] Ricerca per nome (persona o gruppo) e per numero di telefono.
  // Il telefono si confronta solo sulle cifre (ignora spazi, +, 0039…); sotto le 3 cifre non filtra sul numero.
  const _qTesto = _norm(ricerca);
  const _qCifre = ricerca.replace(/\D/g, '').replace(/^00/, '');
  const _telMatch = (tel) => {
    if (_qCifre.length < 3) return false;
    const n = _tel(tel);
    return !!n && (n.includes(_qCifre) || (_qCifre.startsWith('39') && n.includes(_qCifre.slice(2))));
  };
  const _nomeMatch = (nome) => !!_qTesto && _norm(nome).includes(_qTesto);
  const convMatchRicerca = (t) => {
    if (!_qTesto && !_qCifre) return true;
    if (_nomeMatch(t.nome)) return true;
    if (t.anag && (_nomeMatch(t.anag.nome) || _telMatch(t.anag.telefono))) return true;
    if (t.reply && _telMatch(t.reply.telefono)) return true;
    if (t.gruppo && (t.membri || []).some(d => _nomeMatch(d.nome) || _telMatch(d.telefono))) return true;
    return t.msgs.some(m => _telMatch(m.telefono) || _nomeMatch(m.mittente_nome) || _nomeMatch(m.destinatario_nome) || _nomeMatch(m.conversazione_nome));
  };
  const convFiltrate = (canaleFiltro==='tutti' ? conversazioni
    : conversazioni.filter(t => canaleFiltro==='whatsapp' ? t.haWA : t.haInterni)).filter(convMatchRicerca);
  const aperta = apertaKey ? conversazioni.find(t => t.key === apertaKey) : null;
  const keyDelMsg = (m) => chiaveDi(m).key;

  const fmtDate = d => {
    if (!d) return '';
    const dt = new Date(d);
    const oggi = new Date(); oggi.setHours(0,0,0,0);
    const ieri = new Date(oggi); ieri.setDate(ieri.getDate()-1);
    if (dt >= oggi) return dt.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
    if (dt >= ieri) return 'Ieri '+dt.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
    return dt.toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit',year:'2-digit'});
  };
  const fmtFull = d => d ? new Date(d).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}) : '';

  const segnaLetti = async (ids) => {
    if (!ids.length) return;
    const sb = window.supabaseClient; if (!sb) return;
    const { error } = await sb.from('messaggi').update({letto:true, letto_at:new Date().toISOString()}).in('id', ids);
    if (error) console.warn('[FM] segnaLetti error:', error.message);
    else setMessaggi(p => p.map(m => ids.includes(m.id) ? {...m,letto:true} : m));
  };

  const apriConversazione = (key) => {
    setApertaKey(key);
    setRisposta('');
    setCitando(null);
    setAllegato(null);
    const t = conversazioni.find(x => x.key === key);
    if (!t) return;
    setVediMembri(false);
    setRispWA(isAdmin && !t.gruppo && !!(t.lastIn && t.lastIn.canale === 'whatsapp') && telValido(t.reply && t.reply.telefono));
    segnaLetti(t.msgs.filter(m => isIn(m) && !m.letto).map(m => m.id));
  };

  // Messaggi arrivati mentre la conversazione è aperta → segnati come letti
  React.useEffect(() => {
    if (!aperta) return;
    const ids = aperta.msgs.filter(m => isIn(m) && !m.letto).map(m => m.id);
    if (ids.length) segnaLetti(ids);
  }, [aperta && aperta.msgs.length]);

  // Scroll in fondo alla conversazione
  React.useEffect(() => {
    if (fondoRef.current) fondoRef.current.scrollIntoView({ block:'end' });
  }, [apertaKey, aperta && aperta.msgs.length]);

  // Su mobile la conversazione è a tutto schermo: il gesto/tasto indietro la chiude
  useFMBackClose(() => setApertaKey(null), !!apertaKey && isMobile);

  // Stessa logica di normalizzaTel() della Edge Function
  function telValido(tel) {
    if (!tel) return false;
    const raw = String(tel).trim();
    let n = raw.replace(/[^\d]/g,'');
    if (n.startsWith('00')) n = n.slice(2);
    if (/^3\d{9}$/.test(n) || /^393\d{9}$/.test(n)) return true;
    return (raw.startsWith('+')||raw.startsWith('00')) && /^\d{8,15}$/.test(n);
  }

  // [FM-MSG-ALLEGATI-WA] Allegati inviabili su WhatsApp: PDF (documento) e audio nei formati accettati
  // da WhatsApp Cloud API (aac, amr, mp3, m4a/mp4, ogg-opus). Altri formati (wav, webm...) vengono rifiutati.
  const FM_WA_AUDIO_EXT = { mp3:'audio/mpeg', m4a:'audio/mp4', mp4:'audio/mp4', aac:'audio/aac', amr:'audio/amr', ogg:'audio/ogg', opus:'audio/ogg' };
  const FM_WA_MAX_PDF = 20 * 1024 * 1024, FM_WA_MAX_AUDIO = 16 * 1024 * 1024;
  const classificaAllegato = (file) => {
    const nome = String(file && file.name || '').trim();
    const ext = (nome.split('.').pop() || '').toLowerCase();
    const mime = String(file && file.type || '').toLowerCase();
    if (ext === 'pdf' || mime === 'application/pdf') {
      if (file.size > FM_WA_MAX_PDF) return { errore: 'Il PDF supera i 20 MB.' };
      return { kind:'document', tipo:'application/pdf', nome, size:file.size, file };
    }
    const tipoAudio = FM_WA_AUDIO_EXT[ext] || (['audio/mpeg','audio/mp4','audio/aac','audio/amr','audio/ogg'].includes(mime) ? mime : null);
    if (tipoAudio) {
      if (file.size > FM_WA_MAX_AUDIO) return { errore: "L'audio supera i 16 MB (limite di WhatsApp)." };
      return { kind:'audio', tipo:tipoAudio, nome, size:file.size, file };
    }
    return { errore: 'Formato non supportato. Su WhatsApp si possono inviare PDF e audio in formato MP3, M4A, AAC, AMR oppure OGG (Opus).' };
  };
  const scegliAllegato = (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';           // permette di riselezionare lo stesso file
    if (!f) return;
    const r = classificaAllegato(f);
    if (r.errore) { alert('⚠️ ' + r.errore); return; }
    setAllegato(r);
    setRispWA(true);               // un allegato parte solo su WhatsApp
  };
  const fmtDimensione = (b) => b >= 1048576 ? (b/1048576).toFixed(1).replace('.',',')+' MB' : Math.max(1, Math.round(b/1024))+' KB';

  const oggettoRisposta = (t) => {
    if (t.gruppo) return t.nome;
    const base = (t.lastIn && t.lastIn.oggetto) || (t.ultimo && t.ultimo.oggetto) || 'Messaggio';
    return 'Re: ' + String(base).replace(/^\s*(re:\s*)+/i, '').trim();
  };

  const inviaRisposta = async () => {
    const t = aperta;
    const testo = risposta.trim();
    if (!t || !t.reply || (!testo && !allegato) || invioRisp) return;
    const usaWA = isAdmin && rispWA && telValido(t.reply.telefono);
    if (allegato && !usaWA) { alert('Gli allegati partono solo su WhatsApp: attiva "Anche su WhatsApp" (serve almeno un numero valido).'); return; }
    if (!t.reply.id && !usaWA) { alert('Impossibile rispondere: destinatario non collegato a un utente dell\'app.'); return; }
    setInvioRisp(true);
    try {
      const sb = window.supabaseClient;
      const { data:{ session } } = await sb.auth.getSession();
      const token = session?.access_token;
      if (!token) { alert('Sessione scaduta — riloggati'); setInvioRisp(false); return; }
      const mittente_id    = session.user.id;
      const mittente_nome  = appUser?.nome||session.user.email||'';
      const mittente_ruolo = ruolo;

      let destList;
      if (t.gruppo && isAdmin) destList = t.membri.map(d => ({ ...d }));
      else {
        let dest = { ...t.reply };
        if (dest.id === '__admin__') {
          const { data: adminP } = await sb.from('profili').select('id, nome').eq('ruolo','admin').limit(1);
          dest = adminP?.length ? { ...dest, id: adminP[0].id } : { ...dest, id: null };
        }
        destList = [dest];
      }
      const conAccount = destList.some(d => d.id);
      const canali = { app: conAccount || !!t.gruppo, push: conAccount || !!t.gruppo, email:false, whatsapp: usaWA };
      const oggetto = oggettoRisposta(t);
      const invio_id = crypto.randomUUID();
      const conversazione = t.gruppo ? t.conversazione : undefined;
      // [FM-MSG-CITA] se si sta rispondendo a un messaggio, la citazione precede il testo
      const testoInvio = citando ? fmCitaCostruisci(citando.nome, citando.testo) + testo : testo;

      // [FM-MSG-ALLEGATI-WA] Allegato (PDF/audio): 1) il file va nel bucket privato "whatsapp-media" (cartella out/),
      // 2) la Edge Function send-whatsapp-media lo invia su WhatsApp e salva il messaggio in chat
      // (stessi campi media_* usati per gli allegati ricevuti, così compare nella conversazione).
      if (allegato) {
        const nomePulito = String(allegato.nome).replace(/[^\w.\-]+/g, '_').slice(-80) || 'allegato';
        const path = `out/${mittente_id}/${Date.now()}_${nomePulito}`;
        let caricato = false;
        try {
          const up = await sb.storage.from('whatsapp-media').upload(path, allegato.file, { contentType: allegato.tipo, upsert: false });
          if (up.error) throw new Error('Caricamento del file non riuscito: ' + up.error.message);
          caricato = true;
          // [FM-MSG-ALLEGATI-WA-GRUPPO] stesso file per tutti i destinatari: contatto singolo = 1, chat di gruppo = tutti i partecipanti
          const destAll = destList.map(d => ({ id: d.id, nome: d.nome, ruolo: d.ruolo, telefono: d.telefono }));
          const resM = await fetch('https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/send-whatsapp-media', {
            method:'POST',
            headers:{'Authorization':`Bearer ${token}`,'Content-Type':'application/json'},
            body: JSON.stringify({
              mittente_id, mittente_nome, mittente_ruolo, oggetto, testo: testoInvio, invio_id,
              destinatari: destAll,
              conversazione: conversazione ? { id: conversazione.id, nome: conversazione.nome } : undefined,
              allegato: { path, tipo: allegato.tipo, nome: allegato.nome, size: allegato.size },
            }),
          });
          const jm = await resM.json().catch(()=>({ok:false,error:'Risposta non valida'}));
          const esitiM = Array.isArray(jm.results) ? jm.results : [];
          if (!resM.ok || !jm.ok) {
            const dettaglio = (t.gruppo && esitiM.length) ? '\n\n' + esitiM.slice(0, 10).map(r => '• ' + (r.destinatario || '—') + ': ' + (r.wa_errore || 'errore')).join('\n') + (esitiM.length > 10 ? '\n• …' : '') : '';
            throw new Error((jm.error || `HTTP ${resM.status}`) + dettaglio);
          }
          let righe = Array.isArray(jm.messaggi) ? jm.messaggi : (jm.messaggio ? [jm.messaggio] : []);
          if (!righe.length) {
            // la funzione non ha restituito le righe salvate: riga locale per chi ha ricevuto l'allegato
            righe = destList.filter((d, i) => !esitiM.length || (esitiM[i] && esitiM[i].wa)).map(dest => ({
              id: crypto.randomUUID(), mittente_id, mittente_nome, mittente_ruolo,
              destinatario_id: dest.id, destinatario_nome: dest.nome, destinatario_ruolo: dest.ruolo,
              oggetto, testo: testoInvio || (allegato.kind==='audio' ? '🎵 Audio' : '📄 Documento'), letto:false, created_at:new Date().toISOString(), canale:'interno',
              conversazione_id: conversazione ? conversazione.id : null, conversazione_nome: conversazione ? conversazione.nome : null,
              invio_id, inviato_push:false, inviato_wa:true, inviato_email:false,
              media_path: path, media_tipo: allegato.tipo, media_nome: allegato.nome,
            }));
          }
          setMessaggi(p => { const ids = new Set(p.map(x => x.id)); return [...p, ...righe.filter(r => !ids.has(r.id))]; });
          const note = [];
          const falliti = esitiM.filter(r => r && !r.wa);
          if (falliti.length) note.push('Allegato NON consegnato a ' + falliti.length + ' su ' + esitiM.length + ':\n' + falliti.slice(0, 15).map(r => '• ' + (r.destinatario || '—') + ': ' + (r.wa_errore || 'errore')).join('\n') + (falliti.length > 15 ? '\n• …' : ''));
          if (jm.avviso) note.push(jm.avviso);
          if (note.length) alert('⚠️ ' + note.join('\n\n'));
          setRisposta(''); setCitando(null); setAllegato(null);
        } catch(e) {
          if (caricato) { try { await sb.storage.from('whatsapp-media').remove([path]); } catch(_) {} }
          alert('⚠️ Allegato non inviato:\n\n' + (e && e.message || e));
        }
        setInvioRisp(false);
        return;
      }

      const res = await fetch('https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/send-message', {
        method:'POST',
        headers:{'Authorization':`Bearer ${token}`,'Content-Type':'application/json'},
        body: JSON.stringify({ mittente_id, mittente_nome, mittente_ruolo, oggetto, testo: testoInvio, destinatari:destList, canali, conversazione, invio_id }),
      });
      const json = await res.json().catch(()=>({ok:false,error:'Risposta non valida'}));
      if (!res.ok || !json.ok) { alert('Errore: '+(json.error||`HTTP ${res.status}`)); setInvioRisp(false); return; }
      const esiti = Array.isArray(json.results) ? json.results : [];
      const convRisp = (conversazione && json.conversazione) ? json.conversazione : null;
      if (usaWA) {
        const falliti = esiti.filter(r => r && !r.wa);
        if (falliti.length) alert('⚠️ WhatsApp non inviato a '+falliti.length+':\n\n'+falliti.map(r=>'• '+(r.destinatario||'—')+': '+(r.wa_errore||'nessun esito')).join('\n')+(canali.app?'\n\nIl messaggio in app è stato inviato normalmente.':''));
      }
      const ora = new Date().toISOString();
      setMessaggi(p => [...p, ...destList.map((dest, i) => {
        const r = esiti[i] || {};
        return {
          id: crypto.randomUUID(), mittente_id, mittente_nome, mittente_ruolo,
          destinatario_id: r.destinatario_id !== undefined ? r.destinatario_id : dest.id, destinatario_nome: dest.nome, destinatario_ruolo: dest.ruolo,
          oggetto, testo: testoInvio, letto:false, created_at:ora, canale:'interno',
          conversazione_id: convRisp ? convRisp.id : null, conversazione_nome: convRisp ? convRisp.nome : null, invio_id,
          inviato_push: esiti[i] ? !!r.push : canali.push, inviato_wa: usaWA ? !!r.wa : false, inviato_email:false
        };
      })]);
      setRisposta('');
      setCitando(null);
    } catch(e) { alert('Errore invio: '+e.message); }
    setInvioRisp(false);
  };

  const rinominaConversazione = async (t) => {
    const nuovo = window.prompt('Nome della conversazione', t.nome);
    if (nuovo == null) return;
    const nome = nuovo.trim();
    if (!nome || nome === t.nome) return;
    try {
      const sb = window.supabaseClient;
      const { data:{ session } } = await sb.auth.getSession();
      const res = await fetch('https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/send-message', {
        method:'POST',
        headers:{'Authorization':`Bearer ${session?.access_token||''}`,'Content-Type':'application/json'},
        body: JSON.stringify({ action:'rinomina_conversazione', conversazione_id: t.conversazione.id, nome }),
      });
      const j = await res.json().catch(()=>({}));
      if (!res.ok || !j.ok) { alert('Rinomina non riuscita: '+(j.error||`HTTP ${res.status}`)); return; }
      setMessaggi(p => p.map(m => m.conversazione_id === t.conversazione.id ? { ...m, conversazione_nome: nome } : m));
      showToast(true, '✅ Conversazione rinominata in "'+nome+'"');
    } catch(e) { alert('Rinomina non riuscita: '+e.message); }
  };

  const RUOLO_COL = {admin:{c:C.gold,bg:C.goldBg},docente:{c:C.teal,bg:C.tealBg},allievo:{c:C.blue,bg:C.blueBg}};
  const iniziali = n => String(n||'?').trim().split(/\s+/).slice(0,2).map(p=>p[0]||'').join('').toUpperCase() || '?';
  const Avatar = (t, size) => {
    const rc = RUOLO_COL[t.ruolo] || {c:C.textMuted,bg:C.bg};
    return React.createElement('div',{style:{width:size,height:size,borderRadius:'50%',background:rc.bg,color:rc.c,border:`1px solid ${rc.c}40`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:Math.round(size*0.36),fontWeight:700,fontFamily:"'Open Sans',sans-serif"}}, (t.broadcast || t.gruppo) ? '👥' : iniziali(t.nome));
  };
  const badgeCanale = (m) => [
    m._reminder && React.createElement('span',{key:'rem',style:{fontSize:10,background:'rgba(255,255,255,.2)',borderRadius:4,padding:'1px 6px'}}, m._reminderErr ? '❌ Reminder non inviato' : '⏰ Reminder automatico'),
    m.canale==='whatsapp' && !m._reminder && React.createElement('span',{key:'wa',style:{fontSize:10,background:'#dcfce7',color:'#16a34a',border:'1px solid #bbf7d0',borderRadius:4,padding:'1px 6px'}},'📲 Da WhatsApp'),
    m.inviato_push && React.createElement('span',{key:'p',style:{fontSize:10,opacity:.8}},'📱 Push'),
    m.inviato_wa && React.createElement('span',{key:'w',style:{fontSize:10,opacity:.8}},'💬 WA'),
  ].filter(Boolean);

  // ── Riga conversazione (lista) ──────────────────────────────────────────────
  const RigaConv = (t) => {
    const attiva = t.key === apertaKey;
    const u = t.ultimo;
    const mio = isOut(u);
    return React.createElement('div', {key:t.key, onClick:()=>apriConversazione(t.key),
        style:{display:'flex',gap:12,alignItems:'center',padding:'12px 14px',cursor:'pointer',borderRadius:10,
          background: attiva ? C.tealBg : (t.nonLetti ? `${C.teal}08` : C.surface),
          border:`1px solid ${attiva||t.nonLetti ? C.tealBorder : C.border}`}}
      , Avatar(t, 40)
      , React.createElement('div',{style:{flex:1,minWidth:0}}
        , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:8,justifyContent:'space-between'}}
          , React.createElement('span',{style:{fontSize:13,fontWeight:t.nonLetti?700:600,color:C.text,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}, t.nome)
          , React.createElement('span',{style:{fontSize:11,color:t.nonLetti?C.teal:C.textDim,whiteSpace:'nowrap',fontWeight:t.nonLetti?700:400}}, fmtDate(u.created_at))
        )
        , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:8,justifyContent:'space-between',marginTop:2}}
          , React.createElement('span',{style:{fontSize:12,color:t.nonLetti?C.text:C.textMuted,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontWeight:t.nonLetti?600:400}},
              (mio ? 'Tu: ' : (t.gruppo && u.mittente_nome ? u.mittente_nome.split(' ')[0]+': ' : '')) + (fmCitaSepara(u.testo).corpo || u.oggetto || ''))
          , t.nonLetti>0 && React.createElement('span',{style:{minWidth:18,height:18,borderRadius:9,background:C.teal,color:'#fff',fontSize:10,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',padding:'0 5px',flexShrink:0}}, t.nonLetti)
        )
      )
    );
  };

  // ── Pannello conversazione ─────────────────────────────────────────────────
  const Thread = (t) => {
    const telOk = isAdmin && t.reply && telValido(t.reply.telefono);
    const puoRisp = !!(t.reply && (t.reply.id || telOk));
    // [FM-MSG-ALLEGATI-WA] WhatsApp accetta allegati "liberi" solo entro 24 ore dall'ultimo messaggio ricevuto dal contatto
    const _ultimoInWA = (t.vista || []).filter(m => isIn(m) && m.canale === 'whatsapp').reduce((mx, m) => Math.max(mx, new Date(m.created_at).getTime() || 0), 0);
    const finestraWA = _ultimoInWA > 0 && (Date.now() - _ultimoInWA) < 24*3600*1000;
    // [FM-MSG-ALLEGATI-WA-GRUPPO] chat di gruppo: partecipanti con numero valido e, tra loro, chi ha scritto su WhatsApp nelle ultime 24 ore
    const _membriWA = t.gruppo ? (t.membri || []).filter(d => telValido(d.telefono)) : [];
    const _membriSenzaNum = t.gruppo ? (t.membri || []).filter(d => !telValido(d.telefono)) : [];
    const _membriAperti = _membriWA.filter(d => messaggi.some(m => isIn(m) && m.canale === 'whatsapp' && (Date.now() - new Date(m.created_at).getTime()) < 24*3600*1000
      && ((m.mittente_id && String(m.mittente_id) === String(d.id)) || _telUguali(m.telefono, d.telefono))));
    let oggPrec = null;
    return React.createElement('div',{style:{display:'flex',flexDirection:'column',height:'100%',minHeight:0,background:C.bg}}
      /* Intestazione */
      , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,padding:isMobile?'calc(env(safe-area-inset-top, 0px) + 10px) 12px 10px':'12px 16px',background:C.surface,borderBottom:`1px solid ${C.border}`,flexShrink:0}}
        , React.createElement('button',{onClick:()=>setApertaKey(null),title:'Chiudi conversazione',
            style:{background:'none',border:'none',cursor:'pointer',color:C.textMuted,fontSize:26,lineHeight:1,padding:'0 6px 2px 0'}}, isMobile ? '‹' : '×')
        , Avatar(t, 36)
        , React.createElement('div',{style:{flex:1,minWidth:0}}
          , React.createElement('div',{style:{fontSize:14,fontWeight:700,color:C.text,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}, t.nome)
          , t.gruppo
            ? React.createElement('button',{onClick:()=>isAdmin && setVediMembri(v=>!v),
                style:{background:'none',border:'none',padding:0,cursor:isAdmin?'pointer':'default',fontSize:11,color:C.textMuted,textAlign:'left',fontFamily:"'Open Sans',sans-serif"}},
                isAdmin ? ('👥 '+t.membri.length+' partecipant'+(t.membri.length===1?'e':'i')+(vediMembri?' ▴':' ▾')) : 'Conversazione di gruppo · rispondi all\'amministrazione')
            : React.createElement('div',{style:{fontSize:11,color:C.textMuted}}, (t.ruolo ? t.ruolo.charAt(0).toUpperCase()+t.ruolo.slice(1) : '') + ' · ' + t.msgs.length + ' messagg' + (t.msgs.length===1?'io':'i'))
        )
        , t.gruppo && isAdmin && React.createElement('button',{onClick:()=>rinominaConversazione(t),title:'Rinomina conversazione',
            style:{background:'none',border:`1px solid ${C.border}`,borderRadius:8,cursor:'pointer',color:C.textMuted,fontSize:12,padding:'5px 9px',flexShrink:0}}, '✏️ Rinomina')
      )
      /* Partecipanti */
      , t.gruppo && isAdmin && vediMembri && React.createElement('div',{style:{flexShrink:0,maxHeight:160,overflowY:'auto',padding:'8px 16px',background:C.surface,borderBottom:`1px solid ${C.border}`,display:'flex',gap:6,flexWrap:'wrap'}}
        , (t.membriSenzaId||[]).length>0 && React.createElement('div',{style:{width:'100%',fontSize:11,color:C.red,marginBottom:4}},
            '⚠️ Non raggiungibili (nessuna scheda o account collegato): '+t.membriSenzaId.join(', '))
        , t.membri.map(d => {
            const rc = RUOLO_COL[d.ruolo] || {c:C.textMuted,bg:C.bg};
            return React.createElement('span',{key:(d.id||d.nome),style:{fontSize:11,background:rc.bg,color:rc.c,borderRadius:20,padding:'2px 10px'}}, d.nome || '—');
          })
      )
      /* Messaggi */
      , React.createElement('div',{style:{flex:1,overflowY:'auto',padding:'16px 14px',display:'flex',flexDirection:'column',gap:8,minHeight:0}}
        , t.vista.map(m => {
            const mio = isOut(m);
            const dest = m._dest || null;
            const letti = dest ? dest.filter(x => x.letto).length : 0;
            const ogg = String(m.oggetto||'').replace(/^\s*(re:\s*)+/i,'').trim();
            const mostraOgg = ogg && ogg !== oggPrec;
            oggPrec = ogg || oggPrec;
            return React.createElement('div',{key:m.id,style:{display:'flex',justifyContent:mio?'flex-end':'flex-start'}}
              , React.createElement('div',{style:{maxWidth:'82%',padding:'8px 12px 6px',borderRadius:14,
                  borderBottomRightRadius: mio?4:14, borderBottomLeftRadius: mio?14:4,
                  background: m._reminder ? (m._reminderErr ? C.red : '#128c4a') : (mio ? C.teal : C.surface), color: mio ? '#fff' : C.text,
                  border: mio ? 'none' : `1px solid ${C.border}`, boxShadow:'0 1px 2px rgba(0,0,0,.06)'}}
                , t.gruppo && !mio && React.createElement('div',{style:{fontSize:11,fontWeight:700,marginBottom:2,color:(RUOLO_COL[m.mittente_ruolo]||{c:C.teal}).c}}, m.mittente_nome || '—')
                , !t.gruppo && mostraOgg && React.createElement('div',{style:{fontSize:11,fontWeight:700,marginBottom:3,opacity:mio?.9:1,color:mio?'#fff':C.teal}}, m.oggetto)
                , (() => {
                    const { cit, corpo } = fmCitaSepara(m.testo);
                    return [
                      cit && React.createElement('div',{key:'cit',style:{borderLeft:`3px solid ${mio?'rgba(255,255,255,.75)':C.teal}`,background:mio?'rgba(255,255,255,.16)':C.tealBg,borderRadius:6,padding:'4px 8px',margin:'0 0 6px',fontSize:12,lineHeight:1.35}}
                        , React.createElement('div',{style:{fontWeight:700,fontSize:11,color:mio?'#fff':C.teal}}, cit.nome)
                        , React.createElement('div',{style:{opacity:.9,whiteSpace:'pre-wrap',wordBreak:'break-word',display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}}, cit.testo)),
                      !(m.media_path && /^(🎤 Messaggio vocale|🎵 Audio|📷 Foto|🎬 Video|📄 Documento)$/.test(String(corpo||''))) && React.createElement('div',{key:'txt',style:{fontSize:13,lineHeight:1.45,whiteSpace:'pre-wrap',wordBreak:'break-word'}}, corpo),
                    ];
                  })()
                , m.media_path && React.createElement(MediaWhatsApp,{path:m.media_path,tipo:m.media_tipo,nome:m.media_nome,mio})
                , React.createElement('div',{style:{display:'flex',gap:6,alignItems:'center',justifyContent:'flex-end',marginTop:4,fontSize:10,color:mio?'rgba(255,255,255,.8)':C.textDim,flexWrap:'wrap'}}
                  , badgeCanale(m)
                  , puoRisp && !m._reminder && React.createElement('button',{title:'Rispondi a questo messaggio',onClick:()=>setCitando({ nome: mio ? (m.mittente_nome || appUser?.nome || 'Tu') : (m.mittente_nome || t.nome), testo: fmCitaSepara(m.testo).corpo || m.oggetto || '' }),
                      style:{background:'none',border:'none',cursor:'pointer',padding:'0 2px',fontSize:12,lineHeight:1,color:'inherit',opacity:.85}}, '↩ Rispondi')
                  , React.createElement('span',{title:fmtFull(m.created_at)}, fmtDate(m.created_at))
                  , mio && dest && t.gruppo && React.createElement('span',{title:'Letto da '+letti+' su '+dest.length+(letti?': '+dest.filter(x=>x.letto).map(x=>x.destinatario_nome).join(', '):'')}, (letti===dest.length?'✓✓':'✓')+' '+letti+'/'+dest.length)
                  , mio && !t.gruppo && m.destinatario_id && React.createElement('span',{title:m.letto?'Letto':'Non ancora letto'}, m.letto ? '✓✓' : '✓')
                )
              )
            );
          })
        , React.createElement('div',{ref:fondoRef})
      )
      /* Risposta */
      , puoRisp
        ? React.createElement('div',{style:{flexShrink:0,borderTop:`1px solid ${C.border}`,background:C.surface,padding:isMobile?(tastieraAperta?'10px 12px':'10px 12px calc(env(safe-area-inset-bottom, 0px) + 10px)'):'10px 14px'}}
            , telOk && React.createElement('div',{style:{display:'flex',alignItems:'center',gap:8,marginBottom:8,flexWrap:'wrap'}}
                , React.createElement('button',{onClick:()=>setRispWA(v=>!v),
                    style:{padding:'4px 12px',borderRadius:20,border:`1.5px solid ${rispWA?'#25d366':C.border}`,background:rispWA?'#e9fbf0':C.bg,color:rispWA?'#128c4a':C.textMuted,cursor:'pointer',fontSize:11,fontWeight:rispWA?600:400}},
                    t.gruppo ? '💬 Anche su WhatsApp (a chi ha il numero)' : '💬 Anche su WhatsApp')
                , !t.reply.id && React.createElement('span',{style:{fontSize:11,color:C.textMuted}},'Non è un utente dell\'app: la risposta parte solo su WhatsApp')
              )
            , allegato && React.createElement('div',{style:{marginBottom:8}}
                , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:8,background:'#e9fbf0',border:'1px solid #bbf7d0',borderRadius:10,padding:'6px 10px'}}
                    , React.createElement('span',{style:{fontSize:18}}, allegato.kind==='audio'?'🎵':'📄')
                    , React.createElement('div',{style:{flex:1,minWidth:0}}
                        , React.createElement('div',{style:{fontSize:12,fontWeight:600,color:'#128c4a',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}, allegato.nome)
                        , React.createElement('div',{style:{fontSize:11,color:C.textMuted}}, (allegato.kind==='audio'?'Audio':'PDF')+' · '+fmtDimensione(allegato.size)+' · '+(t.gruppo ? 'parte solo su WhatsApp, a '+_membriWA.length+' partecipant'+(_membriWA.length===1?'e':'i')+' con numero' : 'parte solo su WhatsApp')))
                    , React.createElement('button',{onClick:()=>setAllegato(null),title:'Rimuovi allegato',style:{background:'none',border:'none',cursor:'pointer',color:C.textMuted,fontSize:18,lineHeight:1,padding:'0 4px'}}, '×'))
                , !t.gruppo && !finestraWA && React.createElement('div',{style:{fontSize:11,color:C.red,marginTop:4,lineHeight:1.4}}, '⚠️ Questo contatto non ti ha scritto su WhatsApp nelle ultime 24 ore: WhatsApp potrebbe rifiutare l\'allegato (è consentito solo entro 24 ore da un suo messaggio).')
                , t.gruppo && _membriAperti.length < _membriWA.length && React.createElement('div',{style:{fontSize:11,color:C.red,marginTop:4,lineHeight:1.4}}, '⚠️ Su WhatsApp la finestra di 24 ore è aperta per '+_membriAperti.length+' di '+_membriWA.length+' partecipanti con numero: gli altri potrebbero non ricevere l\'allegato (è consentito solo entro 24 ore da un loro messaggio).')
                , t.gruppo && _membriSenzaNum.length > 0 && React.createElement('div',{style:{fontSize:11,color:C.textMuted,marginTop:4,lineHeight:1.4}}, 'Senza numero valido, non riceveranno l\'allegato: '+_membriSenzaNum.map(d=>d.nome).join(', ')+'.'))
            , citando && React.createElement('div',{style:{display:'flex',alignItems:'stretch',gap:8,marginBottom:8,background:C.tealBg,border:`1px solid ${C.tealBorder}`,borderRadius:10,padding:'6px 8px'}}
                , React.createElement('div',{style:{width:3,borderRadius:2,background:C.teal,flexShrink:0}})
                , React.createElement('div',{style:{flex:1,minWidth:0}}
                    , React.createElement('div',{style:{fontSize:11,fontWeight:700,color:C.teal}}, 'Risposta a '+citando.nome)
                    , React.createElement('div',{style:{fontSize:12,color:C.textMuted,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}, String(citando.testo||'').replace(/\s+/g,' ')))
                , React.createElement('button',{onClick:()=>setCitando(null),title:'Annulla risposta',style:{background:'none',border:'none',cursor:'pointer',color:C.textMuted,fontSize:18,lineHeight:1,padding:'0 4px'}}, '×'))
            , React.createElement('div',{style:{display:'flex',gap:8,alignItems:'flex-end'}}
              , telOk && React.createElement('input',{ref:fileAllegatoRef,type:'file',onChange:scegliAllegato,style:{display:'none'},
                  accept:'.pdf,application/pdf,.mp3,.m4a,.aac,.amr,.ogg,.opus,audio/mpeg,audio/mp4,audio/aac,audio/amr,audio/ogg'})
              , telOk && React.createElement('button',{onClick:()=>fileAllegatoRef.current && fileAllegatoRef.current.click(),disabled:invioRisp,title:'Allega PDF o audio (WhatsApp)',
                  style:{width:40,height:40,borderRadius:'50%',border:`1px solid ${allegato?'#25d366':C.border}`,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:allegato?'#e9fbf0':C.bg,cursor:invioRisp?'not-allowed':'pointer'}}
                , React.createElement(Ic,{n:'paperclip',size:16,stroke:allegato?'#128c4a':C.textMuted}))
              , React.createElement('textarea',{value:risposta,onChange:e=>setRisposta(e.target.value),rows:1,
                  placeholder: allegato ? 'Didascalia / messaggio (facoltativo)…' : 'Rispondi a '+t.nome+'…',
                  onKeyDown:e=>{ if (e.key==='Enter' && (e.ctrlKey||e.metaKey)) { e.preventDefault(); inviaRisposta(); } },
                  onInput:e=>{ e.target.style.height='auto'; e.target.style.height=Math.min(e.target.scrollHeight,140)+'px'; },
                  style:{flex:1,boxSizing:'border-box',padding:'9px 12px',borderRadius:18,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,resize:'none',fontFamily:"'Open Sans',sans-serif",maxHeight:140,lineHeight:1.4}})
              , React.createElement('button',{onClick:inviaRisposta,disabled:(!risposta.trim()&&!allegato)||invioRisp||(!t.reply.id&&!rispWA),title:'Invia (Ctrl+Invio)',
                  style:{width:40,height:40,borderRadius:'50%',border:'none',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',
                    background:((!risposta.trim()&&!allegato)||invioRisp)?C.border:C.teal,cursor:((!risposta.trim()&&!allegato)||invioRisp)?'not-allowed':'pointer'}}
                , invioRisp ? React.createElement('span',{style:{color:'#fff',fontSize:13}},'⏳') : React.createElement(Ic,{n:'send',size:16,stroke:'#fff'}))
            )
            , React.createElement('div',{style:{fontSize:10,color:C.textDim,marginTop:5}}, t.gruppo ? (isAdmin ? 'A tutti i '+t.membri.length+' partecipanti · App + Push' : 'La risposta arriva all\'amministrazione · App + Push') : 'Oggetto: '+oggettoRisposta(t)+(t.reply.id?' · App + Push':''))
          )
        : React.createElement('div',{style:{flexShrink:0,borderTop:`1px solid ${C.border}`,background:C.surface,padding:'12px 16px',fontSize:12,color:C.textMuted,textAlign:'center'}},
            t.broadcast ? 'Messaggio inviato a un intero gruppo: per rispondere scrivi un nuovo messaggio.' : 'Questo mittente non può ricevere risposte dall\'app.')
    );
  };

  // ── Lista inviati (storico) ────────────────────────────────────────────────
  const listaInviati = (canaleFiltro==='tutti' ? inviatiTutti : inviatiTutti.filter(m => (m.canale||'interno')===canaleFiltro))
    .filter(m => (!_qTesto && !_qCifre) || _nomeMatch(m.destinatario_nome) || _nomeMatch(m.conversazione_nome) || _telMatch(m.telefono)
      || (m.destinatario_scheda_id && (() => { const a = trovaAnagrafica({ id:m.destinatario_scheda_id, nome:m.destinatario_nome, ruolo:m.destinatario_ruolo }); return !!a && _telMatch(a.telefono); })()));
  const _visti = {};
  const inviatiOrd = [...listaInviati].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')))
    .filter(m => {
      if (!m.conversazione_id) return true;
      const k = m.invio_id || (m.conversazione_id+'|'+String(m.created_at||'').slice(0,19)+'|'+m.testo);
      if (_visti[k]) { _visti[k]._n++; return false; }
      _visti[k] = m; m._n = 1; return true;
    });

  const vuoto = (txt) => React.createElement('div',{style:{textAlign:'center',padding:'48px 0',color:C.textDim}}
    , React.createElement(Ic,{n:'mail',size:32,stroke:C.textDim})
    , React.createElement('p',{style:{marginTop:12,fontSize:14}}, txt));

  const listaEl = loading
    ? React.createElement('div',{style:{textAlign:'center',padding:40,color:C.textDim}},'⏳ Caricamento...')
    : tab==='conversazioni'
      ? (convFiltrate.length===0 ? vuoto(ricerca.trim() ? 'Nessuna conversazione trovata per «'+ricerca.trim()+'»' : 'Nessuna conversazione')
          : React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:6}}, convFiltrate.map(RigaConv)))
      : (inviatiOrd.length===0 ? vuoto(ricerca.trim() ? 'Nessun messaggio trovato per «'+ricerca.trim()+'»' : 'Nessun messaggio inviato')
          : React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:6}}
              , inviatiOrd.map(m => React.createElement('div',{key:m.id,onClick:()=>{ setTab('conversazioni'); apriConversazione(keyDelMsg(m)); },
                  style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:'10px 14px',cursor:'pointer'}}
                  , React.createElement('div',{style:{display:'flex',justifyContent:'space-between',gap:8}}
                    , React.createElement('span',{style:{fontSize:13,fontWeight:600,color:C.text,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}, m.conversazione_id ? ('👥 '+(m.conversazione_nome||'Gruppo')+' ('+m._n+')') : ('→ '+(m.destinatario_nome||m.destinatario_ruolo||'')))
                    , React.createElement('span',{style:{fontSize:11,color:C.textDim,whiteSpace:'nowrap'}}, fmtDate(m.created_at)))
                  , React.createElement('div',{style:{fontSize:12,fontWeight:500,color:C.text,marginTop:2}}, m.oggetto||'(senza oggetto)')
                  , React.createElement('div',{style:{fontSize:12,color:C.textMuted,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}, fmCitaSepara(m.testo).corpo)
                ))));

  const splitDesktop = !isMobile && tab==='conversazioni';

  return React.createElement('div', {style:{minHeight:'100%',background:C.bg}}
    /* Header */
    , React.createElement('div', {style:{padding:isMobile?'16px 16px 0':'24px 32px 0',background:C.surface,borderBottom:`1px solid ${C.border}`,paddingBottom:0}}
      , React.createElement('div', {style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:12,flexWrap:'wrap',gap:8}}
        , React.createElement('div', {style:{display:'flex',alignItems:'center',gap:12}}
          , React.createElement('div', {style:{width:40,height:40,borderRadius:10,background:C.tealBg,border:`1px solid ${C.tealBorder}`,display:'flex',alignItems:'center',justifyContent:'center'}}
            , React.createElement(Ic,{n:'mail',size:20,stroke:C.teal})
          )
          , React.createElement('div', null
            , React.createElement('h1',{style:{fontFamily:"'Oswald',sans-serif",fontSize:'clamp(18px,4vw,22px)',fontWeight:600,color:C.text,marginBottom:2}},'💬 Messaggi')
            , React.createElement('p',{style:{fontSize:12,color:C.textMuted}}, nonLetti>0 ? `${nonLetti} non lett${nonLetti===1?'o':'i'}` : 'Nessun messaggio da leggere')
          )
        )
        , React.createElement('button', {
            onClick: ()=>setShowCompose(true),
            style:{padding:'9px 18px',borderRadius:8,border:'none',background:C.teal,color:'#fff',cursor:'pointer',fontSize:13,fontWeight:600,fontFamily:"'Open Sans',sans-serif",display:'flex',alignItems:'center',gap:6}
          }
          , React.createElement(Ic,{n:'plus',size:14,stroke:'#fff'}), '✉️ Nuovo messaggio'
        )
      )
      /* Tabs */
      , React.createElement('div', {style:{display:'flex',gap:0}}
        , [['conversazioni','💬 Conversazioni', conversazioni.length],['inviati','📤 Inviati', inviatiTutti.length]].map(([id,lbl,cnt]) =>
            React.createElement('button', {key:id, onClick:()=>setTab(id),
              style:{padding:'10px 20px',border:'none',background:'transparent',cursor:'pointer',
                fontFamily:"'Open Sans',sans-serif",fontSize:13,fontWeight:tab===id?700:400,
                color:tab===id?C.teal:C.textMuted,borderBottom:`2px solid ${tab===id?C.teal:'transparent'}`,
                marginBottom:-1,display:'flex',alignItems:'center',gap:6}}
              , lbl
              , React.createElement('span',{style:{fontSize:11,background:tab===id?C.tealBg:C.bg,color:tab===id?C.teal:C.textDim,borderRadius:10,padding:'1px 7px',border:`1px solid ${tab===id?C.tealBorder:C.border}`}},cnt)
            )
          )
      )
      /* [FM-MSG-SEARCH] Ricerca per nome / gruppo / telefono */
      , React.createElement('div', {style:{padding:'10px 20px 0',position:'relative'}}
        , React.createElement('input', {type:'search', value:ricerca, onChange:e=>setRicerca(e.target.value),
            placeholder:'🔍 Cerca per nome, gruppo o numero di telefono…',
            style:{width:'100%',boxSizing:'border-box',padding:'9px 34px 9px 14px',borderRadius:20,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif",outline:'none'}})
        , ricerca && React.createElement('button', {onClick:()=>setRicerca(''), title:'Cancella ricerca',
            style:{position:'absolute',right:28,top:'50%',transform:'translateY(-50%)',marginTop:5,background:'none',border:'none',cursor:'pointer',color:C.textMuted,fontSize:18,lineHeight:1}}, '×')
      )
      /* Filtro canale */
      , React.createElement('div', {style:{display:'flex',gap:6,padding:'8px 20px 12px',overflowX:'auto',whiteSpace:'nowrap'}}
        , [['tutti','Tutti'],['interno','💬 Interni'],['whatsapp','📲 WhatsApp']].map(([id,lbl]) =>
            React.createElement('button', {key:id, onClick:()=>setCanaleFiltro(id),
              style:{padding:'5px 12px',borderRadius:20,border:`1px solid ${canaleFiltro===id?C.teal:C.border}`,
                background:canaleFiltro===id?C.tealBg:'transparent',cursor:'pointer',flexShrink:0,
                fontFamily:"'Open Sans',sans-serif",fontSize:11,fontWeight:canaleFiltro===id?700:400,
                color:canaleFiltro===id?C.teal:C.textMuted}}
              , lbl
            )
          )
      )
    )

    /* Toast */
    , toast && React.createElement('div',{style:{position:'fixed',top:20,right:20,zIndex:9999,padding:'12px 20px',borderRadius:10,background:toast.ok?'#16a34a':C.red,color:'#fff',fontFamily:"'Open Sans',sans-serif",fontSize:13,fontWeight:600,boxShadow:'0 4px 20px rgba(0,0,0,.2)'}}, toast.msg)

    /* Corpo */
    , splitDesktop
      ? React.createElement('div',{style:{display:'flex',gap:16,padding:'20px 32px',height:'calc(100vh - 230px)',minHeight:420,boxSizing:'border-box'}}
          , React.createElement('div',{style:{width:aperta?340:'100%',maxWidth:aperta?340:760,flexShrink:0,overflowY:'auto'}}, listaEl)
          , aperta && React.createElement('div',{style:{flex:1,minWidth:0,border:`1px solid ${C.border}`,borderRadius:12,overflow:'hidden',display:'flex',flexDirection:'column'}}, Thread(aperta))
        )
      : React.createElement('div', {style:{padding:isMobile?'12px 16px':'20px 32px'}}, listaEl)

    /* Conversazione a tutto schermo su mobile */
    , isMobile && aperta && _fmBody(React.createElement('div',{style:{position:'fixed',left:0,right:0,top:vv?vv.top:0,...(vv?{height:vv.h}:{bottom:0}),zIndex:9990,display:'flex',flexDirection:'column',background:C.bg,overflow:'hidden'}}, Thread(aperta)))

    /* Modal Compose */
    , showCompose && _fmBody(React.createElement(ComposeModal, {
        appUser, ruolo, students, docenti, gruppi, courses, annoInizioAttivo,
        onClose: ()=>setShowCompose(false),
        onSent: (nuovi, extra, conv) => {
          setMessaggi(p=>[...nuovi,...p]);
          setShowCompose(false);
          if (conv) { setTab('conversazioni'); setVediMembri(false); setRisposta(''); setRispWA(false); setApertaKey('c:'+conv.id); }
          else setTab('inviati');
          showToast(true, `✅ Messaggio inviato a ${nuovi.length} destinatar${nuovi.length===1?'io':'i'}${extra||''}`);
        }
      }))
  );
};

// ── Destinatari "propri" per chi NON è admin ──────────────────────────────────
// docente → i SUOI allievi; allievo (o genitore) → i SUOI docenti.
// Per un docente la lista `students` è già limitata ai suoi allievi (RLS); per un allievo
// `students` contiene solo la sua scheda (o quelle dei figli collegati) mentre `docenti` è
// leggibile da tutti: i suoi docenti si ricavano da students.teacher, extraTeachers e dai
// gruppi collettivi a cui partecipa. Ritorna [{id,nome,ruolo,email,telefono}] ordinata per nome.
function fmDestinatariPropri({ ruolo, appUser, students, docenti, gruppi }) {
  const nz = s => String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
  const toDest = (x, r) => ({ id:String(x.id||x.userId||''), nome:x.nome||x.name||'', ruolo:r,
                              email:x.email||'', telefono:x.telefono||x.phone||'' });
  let lista = [];
  if (ruolo === 'docente') {
    const attivo = st => !/archiv|cestin|inatt|cessat/i.test(String(st.status||''));
    lista = (students||[]).filter(attivo).map(st => toDest(st,'allievo'));
  } else if (ruolo === 'allievo') {
    const miei = new Set([appUser && appUser.allievoId, ...((appUser && appUser.allieviIds) || [])]
      .filter(v => v != null && v !== '').map(String));
    const mieiStud = (students||[]).filter(st => miei.has(String(st.id)));
    const base = mieiStud.length ? mieiStud : (students||[]);
    const campi = [];
    base.forEach(st => {
      campi.push(st.teacher);
      Object.values(st.extraTeachers || {}).forEach(v => campi.push(v));
    });
    const ids = new Set();
    campi.filter(v => typeof v === 'string' && v.trim()).forEach(tf => {
      const t = nz(tf);
      const esatti = (docenti||[]).filter(d => nz(d.teacherKey) === t || nz(d.nome||d.name) === t);
      if (esatti.length) { esatti.forEach(d => ids.add(String(d.id))); return; }
      // ripiego: un solo docente che contiene (o è contenuto in) il testo
      const larghi = (docenti||[]).filter(d => {
        const k = nz(d.teacherKey), n = nz(d.nome||d.name);
        return (k && (t.includes(k) || k.includes(t))) || (n && (t.includes(n) || n.includes(t)));
      });
      if (larghi.length === 1) ids.add(String(larghi[0].id));
    });
    (gruppi||[]).forEach(g => {
      if (g.docenteId && (g.allievi||[]).some(a => base.some(st => String(st.id) === String(a)))) ids.add(String(g.docenteId));
    });
    lista = (docenti||[]).filter(d => ids.has(String(d.id))).map(d => toDest(d,'docente'));
  }
  const visti = new Set();
  return lista.filter(d => d.id && !visti.has(d.id) && visti.add(d.id))
              .sort((a,b) => a.nome.localeCompare(b.nome,'it'));
}

// ── Modal Compose Message ─────────────────────────────────────────────────────
const ComposeModal = ({ appUser, ruolo, students, docenti, gruppi, courses, annoInizioAttivo, onClose, onSent }) => {
  useFMBackClose(onClose); // gesto/tasto indietro chiude
  const [oggetto,   setOggetto]   = useState('');
  const [testo,     setTesto]     = useState('');
  const [destSel,   setDestSel]   = useState([]);   // [{id, nome, ruolo, email, telefono}]
  // Canali: App e Push per tutti. WhatsApp solo per l'admin (pulsante a scelta).
  // Docenti e allievi: nessun WhatsApp. Email rimossa.
  const [canali,    setCanali]    = useState({app:true, push:true, email:false, whatsapp:false});
  const [sending,   setSending]   = useState(false);
  const [search,    setSearch]    = useState('');
  const isAdmin = ruolo === 'admin';

  // ── WhatsApp (invio dal numero WhatsApp Business della scuola, via send-message) ──
  // Solo admin: gli altri ruoli scrivono all'Amministrazione, che non ha un numero
  // destinatario in anagrafica. Lo stato viene chiesto alla Edge Function (action wa_status).
  const [waStatus, setWaStatus] = useState(null); // null=verifica | {configured, template} | {errore}
  React.useEffect(() => {
    if (!isAdmin) return;
    let vivo = true;
    (async () => {
      try {
        const sb = window.supabaseClient;
        const { data:{ session } } = await sb.auth.getSession();
        const res = await fetch('https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/send-message', {
          method:'POST',
          headers:{'Authorization':`Bearer ${session?.access_token||''}`,'Content-Type':'application/json'},
          body: JSON.stringify({ action:'wa_status' }),
        });
        const j = await res.json().catch(()=>({}));
        if (!vivo) return;
        // Edge Function vecchia (v2) non conosce wa_status → risponde "Parametri mancanti"
        if (j && j.ok && 'wa_configured' in j) setWaStatus({ configured: !!j.wa_configured, template: j.template });
        else setWaStatus({ errore: 'Aggiorna la Edge Function send-message (v3) per verificare WhatsApp' });
      } catch(e) { if (vivo) setWaStatus({ errore: 'Stato WhatsApp non verificabile' }); }
    })();
    return () => { vivo = false; };
  }, [isAdmin]);
  // Stessa logica di normalizzaTel() della Edge Function — serve solo per avvisare PRIMA dell'invio
  const telValidoWA = (tel) => {
    if (!tel) return false;
    const raw = String(tel).trim();
    let n = raw.replace(/[^\d]/g,'');
    if (n.startsWith('00')) n = n.slice(2);
    if (/^3\d{9}$/.test(n) || /^393\d{9}$/.test(n)) return true;
    return (raw.startsWith('+')||raw.startsWith('00')) && /^\d{8,15}$/.test(n);
  };
  const senzaTelWA = (isAdmin && canali.whatsapp) ? destSel.filter(d => !telValidoWA(d.telefono)) : [];

  // Destinatari disponibili: l'admin scrive a tutti; docente e allievo all'Amministrazione
  // E ai propri allievi / docenti.
  const DEST_PROPRI = React.useMemo(
    () => isAdmin ? [] : fmDestinatariPropri({ ruolo, appUser, students, docenti, gruppi }),
    [isAdmin, ruolo, appUser, students, docenti, gruppi]);
  const DEST_FISSI = !isAdmin ? [
    {id:'__admin__', nome:'Amministrazione', ruolo:'admin', email:'', telefono:''}
  ] : [];

  const DEST_LISTA = isAdmin ? [
    ...( (students||[]).map(s=>({id:String(s.id||s.userId||''), nome:s.nome||s.name||'', ruolo:'allievo', email:s.email||'', telefono:s.telefono||s.phone||''})) ),
    ...( (docenti||[]).map(d=>({id:String(d.id||d.userId||''), nome:d.nome||'', ruolo:'docente', email:d.email||'', telefono:d.phone||d.telefono||''})) ),
  ] : [...DEST_FISSI, ...DEST_PROPRI];

  const filtered = search
    ? DEST_LISTA.filter(d => d.nome.toLowerCase().includes(search.toLowerCase()) || d.ruolo.toLowerCase().includes(search.toLowerCase()))
    : DEST_LISTA;

  const toggleDest = (d) => {
    setDestSel(p => p.some(x=>x.id===d.id) ? p.filter(x=>x.id!==d.id) : [...p,d]);
  };

  // ── Gruppi delle lezioni collettive (solo admin) ──────────────────────────
  // Un clic sul gruppo aggiunge in blocco tutti i suoi allievi (e, se attivo, il docente);
  // un secondo clic li toglie. Si mostrano i gruppi dell'anno scolastico attivo
  // (più quelli senza anno, creati prima dell'introduzione del campo).
  const [inclDocGruppo, setInclDocGruppo] = useState(false);
  const GRUPPI_LISTA = React.useMemo(() => {
    if (!isAdmin) return [];
    const byId = {}; DEST_LISTA.forEach(d => { byId[d.ruolo+':'+d.id] = d; });
    return (gruppi||[])
      .filter(g => annoInizioAttivo == null || g.annoInizio == null || String(g.annoInizio) === String(annoInizioAttivo))
      .map(g => {
        const corso = (courses||[]).find(c => String(c.id) === String(g.corsoId));
        const membri = (g.allievi||[]).map(id => byId['allievo:'+String(id)]).filter(Boolean);
        const docente = g.docenteId ? byId['docente:'+String(g.docenteId)] : null;
        const corsoNome = corso ? (corso.name||corso.nome||'') : '';
        return { id:String(g.id), nome:g.nome||'Gruppo', corsoNome, membri, docente,
                 etichetta: (corsoNome ? corsoNome+' · ' : '') + (g.nome||'Gruppo') };
      })
      .filter(g => g.membri.length > 0)
      .sort((a,b) => a.etichetta.localeCompare(b.etichetta, 'it'));
  }, [gruppi, courses, annoInizioAttivo, students, docenti, isAdmin]);
  const membriGruppo = (g) => [...g.membri, ...(inclDocGruppo && g.docente ? [g.docente] : [])];
  const gruppoSelezionato = (g) => membriGruppo(g).every(d => destSel.some(x => x.id===d.id && x.ruolo===d.ruolo));
  const toggleGruppo = (g) => {
    const lista = membriGruppo(g);
    if (gruppoSelezionato(g)) {
      // Toglie i membri, ma NON chi appartiene anche a un altro gruppo ancora selezionato
      const altri = GRUPPI_LISTA.filter(x => x.id !== g.id && gruppoSelezionato(x)).flatMap(membriGruppo);
      const tieni = new Set(altri.map(d => d.ruolo+':'+d.id));
      const via = new Set(lista.map(d => d.ruolo+':'+d.id).filter(k => !tieni.has(k)));
      setDestSel(p => p.filter(d => !via.has(d.ruolo+':'+d.id)));
    } else {
      setDestSel(p => [...p, ...lista.filter(d => !p.some(x => x.id===d.id && x.ruolo===d.ruolo))]);
    }
  };
  // Invio a più destinatari (admin) = CONVERSAZIONE DI GRUPPO, con nome modificabile.
  // Nome automatico: il gruppo (o i gruppi) selezionati, es. "GRUPPO TEEN".
  const [nomeConv, setNomeConv] = useState(null); // null = automatico
  const gruppiScelti = GRUPPI_LISTA.filter(g => gruppoSelezionato(g));
  const nomeConvAuto = gruppiScelti.length ? gruppiScelti.map(g => g.nome).join(' + ') : ('Gruppo ('+destSel.length+')');
  const isCollettivo = isAdmin && destSel.length > 1;
  const nomeConvFinale = ((nomeConv != null ? nomeConv : nomeConvAuto) || '').trim() || nomeConvAuto;

  const gruppiFiltrati = search
    ? GRUPPI_LISTA.filter(g => g.etichetta.toLowerCase().includes(search.toLowerCase()))
    : GRUPPI_LISTA;

  const selectAll = (ruolo) => {
    const tutti = DEST_LISTA.filter(d=>d.ruolo===ruolo);
    const yaPresenti = tutti.filter(d=>destSel.some(x=>x.id===d.id));
    if (yaPresenti.length===tutti.length) { setDestSel(p=>p.filter(d=>d.ruolo!==ruolo)); }
    else { setDestSel(p=>[...p.filter(d=>d.ruolo!==ruolo),...tutti]); }
  };

  const handleSend = async () => {
    if (!oggetto.trim()||!testo.trim()||!destSel.length) return;
    setSending(true);
    try {
      const sb = window.supabaseClient;
      const { data:{ session } } = await sb.auth.getSession();
      const token = session?.access_token;
      if (!token) { alert('Sessione scaduta — riloggati'); setSending(false); return; }

      const mittente_id    = session.user.id;  // UUID reale auth
      const mittente_nome  = appUser?.nome||session.user.email||'';
      const mittente_ruolo = ruolo;

      // Risolvi __admin__: cerca UUID reale dell'admin in auth.users via profili
      let destinatariReali = await Promise.all(destSel.map(async d => {
        if (d.id !== '__admin__') return d;
        // Cerca il profilo admin: profili.id = auth.users.id
        const { data: adminP } = await sb.from('profili')
          .select('id, nome').eq('ruolo','admin').limit(1);
        if (adminP?.length) {
          return { ...d, id: adminP[0].id, nome: adminP[0].nome||'Amministrazione' };
        }
        return { ...d, id: null }; // broadcast admin senza ID specifico
      }));

      const conversazione = isCollettivo ? { id: crypto.randomUUID(), nome: nomeConvFinale } : undefined;
      const invio_id = crypto.randomUUID();
      const res = await fetch('https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/send-message', {
        method:'POST',
        headers:{'Authorization':`Bearer ${token}`,'Content-Type':'application/json'},
        body: JSON.stringify({
          mittente_id, mittente_nome, mittente_ruolo,
          oggetto: oggetto.trim(), testo: testo.trim(),
          destinatari: destinatariReali, canali, conversazione, invio_id
        }),
      });
      const json = await res.json().catch(()=>({ok:false,error:'Risposta non valida'}));
      if (!res.ok || !json.ok) {
        alert('Errore: '+(json.error||`HTTP ${res.status}`));
        setSending(false); return;
      }
      const now = new Date().toISOString();
      const convOk = (conversazione && json.conversazione) ? json.conversazione : undefined;
      const esiti = Array.isArray(json.results) ? json.results : [];
      const nuovi = destinatariReali.map((d,i)=>{
        const r = esiti[i] || {};
        return {
          id: crypto.randomUUID(), mittente_id, mittente_nome, mittente_ruolo,
          destinatario_id: r.destinatario_id !== undefined ? r.destinatario_id : d.id, destinatario_nome:d.nome, destinatario_ruolo:d.ruolo,
          conversazione_id: convOk ? convOk.id : null, conversazione_nome: convOk ? convOk.nome : null, invio_id,
          oggetto:oggetto.trim(), testo:testo.trim(), letto:false, created_at:now,
          inviato_push: esiti[i] ? !!r.push : canali.push,
          inviato_wa:   esiti[i] ? !!r.wa   : false,
          inviato_email:canali.email
        };
      });
      // Riepilogo WhatsApp: l'esito reale arriva per destinatario dalla Edge Function
      let riepilogoWA = '';
      if (isAdmin && canali.whatsapp) {
        const okWA  = esiti.filter(r=>r && r.wa).length;
        const falliti = esiti.filter(r=>r && !r.wa);
        riepilogoWA = ` · WhatsApp ${okWA}/${destinatariReali.length}`;
        if (falliti.length) {
          alert('⚠️ WhatsApp non inviato a '+falliti.length+' destinatar'+(falliti.length===1?'io':'i')+':\n\n'
            + falliti.map(r=>'• '+(r.destinatario||'—')+': '+(r.wa_errore||'nessun esito (Edge Function da aggiornare?)')).join('\n')
            + '\n\nGli altri canali selezionati sono stati inviati normalmente.');
        }
      }
      if (conversazione && !convOk) alert('⚠️ Messaggi inviati, ma la conversazione di gruppo non è stata creata: '+(json.avviso||'aggiorna la Edge Function send-message (v3.4)'));
      onSent(nuovi, riepilogoWA, convOk);
    } catch(e) { alert('Errore invio: '+e.message); }
    setSending(false);
  };

  const RUOLO_COLORS = {admin:{c:C.gold,bg:C.goldBg},docente:{c:C.teal,bg:C.tealBg},allievo:{c:C.blue,bg:C.blueBg}};

  return React.createElement('div', {onClick:onClose, style:{position:'fixed',inset:0,zIndex:9998,background:'rgba(0,0,0,.6)',backdropFilter:'blur(3px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}
    , React.createElement('div', {onClick:e=>e.stopPropagation(), style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,width:'100%',maxWidth:580,maxHeight:'90vh',display:'flex',flexDirection:'column',boxShadow:'0 20px 60px rgba(0,0,0,.4)',fontFamily:"'Open Sans',sans-serif"}}
      /* Header */
      , React.createElement('div',{style:{padding:'16px 20px',borderBottom:`1px solid ${C.border}`,display:'flex',alignItems:'center',gap:10}}
        , React.createElement(Ic,{n:'mail',size:18,stroke:C.teal})
        , React.createElement('div',{style:{fontSize:15,fontWeight:700,color:C.text,flex:1}},'✉️ Nuovo messaggio')
        , React.createElement('button',{onClick:onClose,style:{background:'none',border:'none',cursor:'pointer',color:C.textMuted,fontSize:20,lineHeight:1}},'×')
      )
      /* Body scrollable */
      , React.createElement('div',{style:{flex:1,overflowY:'auto',padding:'16px 20px',display:'flex',flexDirection:'column',gap:14}}
        /* Destinatari */
        , React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.07em',display:'block',marginBottom:6}},'A:')
          , (isAdmin || DEST_PROPRI.length>1) && React.createElement('div',{style:{display:'flex',gap:6,marginBottom:8}}
              , (isAdmin ? ['allievo','docente'] : [ruolo==='docente'?'allievo':'docente']).map(r=>React.createElement('button',{key:r,onClick:()=>selectAll(r),style:{padding:'4px 12px',borderRadius:6,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:'pointer',fontSize:11}},isAdmin ? 'Tutti i '+r+'i' : (r==='allievo' ? 'Tutti i miei allievi' : 'Tutti i miei docenti')))
            )
          /* Gruppi delle lezioni collettive */
          , isAdmin && GRUPPI_LISTA.length>0 && React.createElement('div',{style:{marginBottom:8}}
              , React.createElement('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,marginBottom:5,flexWrap:'wrap'}}
                , React.createElement('span',{style:{fontSize:11,color:C.textMuted}},'Gruppi collettivi')
                , React.createElement('label',{style:{fontSize:11,color:C.textMuted,display:'flex',alignItems:'center',gap:5,cursor:'pointer'}}
                  , React.createElement('input',{type:'checkbox',checked:inclDocGruppo,onChange:e=>setInclDocGruppo(e.target.checked)})
                  , 'Includi il docente del gruppo')
              )
              , React.createElement('div',{style:{display:'flex',gap:6,flexWrap:'wrap',maxHeight:96,overflowY:'auto'}}
                , gruppiFiltrati.length===0
                  ? React.createElement('span',{style:{fontSize:11,color:C.textDim}},'Nessun gruppo corrisponde alla ricerca')
                  : gruppiFiltrati.map(g => {
                      const on = gruppoSelezionato(g);
                      return React.createElement('button',{key:g.id,onClick:()=>toggleGruppo(g),
                          title: g.membri.map(m=>m.nome).join(', ') + (g.docente ? ' — docente: '+g.docente.nome : ''),
                          style:{padding:'4px 10px',borderRadius:20,border:`1.5px solid ${on?C.teal:C.border}`,background:on?C.tealBg:C.bg,color:on?C.teal:C.text,cursor:'pointer',fontSize:11,fontWeight:on?700:400,display:'flex',alignItems:'center',gap:5}}
                        , on ? '✓' : '👥'
                        , g.etichetta
                        , React.createElement('span',{style:{fontSize:10,color:on?C.teal:C.textDim}}, '('+membriGruppo(g).length+')')
                      );
                    })
              )
            )
          , (isAdmin || DEST_LISTA.length>6) && React.createElement('input',{type:'text',placeholder:isAdmin?'Cerca destinatario o gruppo...':'Cerca destinatario...',value:search,onChange:e=>setSearch(e.target.value),style:{width:'100%',boxSizing:'border-box',padding:'7px 10px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,marginBottom:6}})
          /* Lista destinatari selezionabili */
          , React.createElement('div',{style:{maxHeight:150,overflowY:'auto',border:`1px solid ${C.border}`,borderRadius:8,background:C.bg}}
              , filtered.map(d=>{
                  const sel = destSel.some(x=>x.id===d.id);
                  const rc = RUOLO_COLORS[d.ruolo]||RUOLO_COLORS.allievo;
                  return React.createElement('div',{key:d.id,onClick:()=>toggleDest(d),style:{display:'flex',alignItems:'center',gap:10,padding:'8px 12px',cursor:'pointer',background:sel?`${rc.c}08`:'transparent',borderBottom:`1px solid ${C.border}10`}}
                    , React.createElement('div',{style:{width:16,height:16,borderRadius:4,border:`1.5px solid ${sel?rc.c:C.border}`,background:sel?rc.c:'transparent',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}
                      , sel&&React.createElement('div',{style:{color:'#fff',fontSize:10,fontWeight:700}},'✓')
                    )
                    , React.createElement('span',{style:{fontSize:13,color:C.text,flex:1}},d.nome)
                    , React.createElement('span',{style:{fontSize:10,background:rc.bg,color:rc.c,borderRadius:4,padding:'1px 6px'}},d.ruolo)
                  );
                })
            )
          /* Badge destinatari selezionati */
          , destSel.length>0 && React.createElement('div',{style:{display:'flex',gap:5,flexWrap:'wrap',marginTop:6}}
              , destSel.map(d=>React.createElement('span',{key:d.id,style:{fontSize:11,background:C.tealBg,color:C.teal,border:`1px solid ${C.tealBorder}`,borderRadius:20,padding:'2px 10px',display:'flex',alignItems:'center',gap:4}}
                  ,d.nome
                  ,React.createElement('button',{onClick:()=>toggleDest(d),style:{background:'none',border:'none',cursor:'pointer',color:C.teal,fontSize:13,lineHeight:1,padding:0}},'×')
                ))
            )
        )
        /* Nome della conversazione di gruppo */
        , isCollettivo && React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.07em',display:'block',marginBottom:4}},'Nome conversazione di gruppo')
          , React.createElement('input',{type:'text',value:nomeConv != null ? nomeConv : nomeConvAuto,maxLength:80,
              onChange:e=>setNomeConv(e.target.value),placeholder:nomeConvAuto,
              style:{width:'100%',boxSizing:'border-box',padding:'8px 12px',borderRadius:8,border:`1px solid ${C.tealBorder}`,background:C.bg,color:C.text,fontSize:13,fontWeight:600}})
          , React.createElement('div',{style:{fontSize:11,color:C.textMuted,marginTop:4}},
              'Tutti i destinatari finiscono in un\'unica conversazione, da cui potrai continuare a scrivere al gruppo.'
              + (nomeConv != null ? '' : ' Il nome segue i gruppi selezionati.'))
          , nomeConv != null && React.createElement('button',{onClick:()=>setNomeConv(null),style:{marginTop:4,background:'none',border:'none',padding:0,cursor:'pointer',color:C.teal,fontSize:11}},'↺ Usa il nome automatico ('+nomeConvAuto+')')
        )
        /* Oggetto */
        , React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.07em',display:'block',marginBottom:4}},'Oggetto')
          , React.createElement('input',{type:'text',value:oggetto,onChange:e=>setOggetto(e.target.value),placeholder:'Oggetto del messaggio',style:{width:'100%',boxSizing:'border-box',padding:'8px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13}})
        )
        /* Testo */
        , React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.07em',display:'block',marginBottom:4}},'Messaggio')
          , React.createElement('textarea',{value:testo,onChange:e=>setTesto(e.target.value),rows:5,placeholder:'Scrivi il tuo messaggio...',style:{width:'100%',boxSizing:'border-box',padding:'8px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,resize:'vertical',fontFamily:"'Open Sans',sans-serif"}})
        )
        /* Canali */
        , React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.07em',display:'block',marginBottom:8}},'Invia tramite')
          , React.createElement('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}}
              , [['app','📱 App'],['push','🔔 Push'],['whatsapp','💬 WhatsApp']]
                  .filter(([k])=>k!=='whatsapp'||isAdmin)
                  .map(([k,lbl])=>{
                  const on = canali[k];
                  const waOff = k==='whatsapp' && waStatus && waStatus.configured===false;
                  return React.createElement('button',{key:k,disabled:waOff,title:waOff?'WhatsApp non configurato sul server':undefined,onClick:()=>setCanali(p=>({...p,[k]:!p[k]})),style:{padding:'6px 14px',borderRadius:20,border:`1.5px solid ${on?(k==='whatsapp'?'#25d366':C.teal):C.border}`,background:on?(k==='whatsapp'?'#e9fbf0':C.tealBg):C.bg,color:on?(k==='whatsapp'?'#128c4a':C.teal):C.textMuted,cursor:waOff?'not-allowed':'pointer',opacity:waOff?0.5:1,fontSize:12,fontWeight:on?600:400}},lbl);
                })
            )
          , isAdmin && React.createElement('div',{style:{fontSize:11,marginTop:6,color:waStatus&&waStatus.configured?'#128c4a':C.textMuted}},
              !waStatus ? '⏳ Verifica configurazione WhatsApp...'
              : waStatus.errore ? '⚠️ '+waStatus.errore
              : waStatus.configured ? '✅ WhatsApp pronto — invio dal numero WhatsApp Business della scuola (modello "'+waStatus.template+'")'
              : '⚠️ WhatsApp non configurato sul server (mancano WHATSAPP_PHONE_ID / WHATSAPP_TOKEN)')
          , canali.whatsapp && React.createElement('div',{style:{fontSize:11,color:C.textMuted,marginTop:4}},
              'Su WhatsApp gli a capo diventano " · " e il testo oltre ~700 caratteri viene troncato.')
          , senzaTelWA.length>0 && React.createElement('div',{style:{fontSize:11,color:C.red,marginTop:4}},
              '⚠️ Senza numero valido, WhatsApp non partirà per: '+senzaTelWA.map(d=>d.nome).join(', '))
        )
      )
      /* Footer */
      , React.createElement('div',{style:{padding:'14px 20px',borderTop:`1px solid ${C.border}`,display:'flex',justifyContent:'flex-end',gap:10}}
        , React.createElement('button',{onClick:onClose,style:{padding:'9px 18px',borderRadius:8,border:`1px solid ${C.border}`,background:'none',color:C.textMuted,cursor:'pointer',fontSize:13}},'Annulla')
        , React.createElement('button',{onClick:handleSend,disabled:!oggetto.trim()||!testo.trim()||!destSel.length||sending,style:{padding:'9px 20px',borderRadius:8,border:'none',background:(!oggetto.trim()||!testo.trim()||!destSel.length)?C.surface:C.teal,color:(!oggetto.trim()||!testo.trim()||!destSel.length)?C.textMuted:'#fff',cursor:(!oggetto.trim()||!testo.trim()||!destSel.length)?'not-allowed':'pointer',fontSize:13,fontWeight:600}},sending?'⏳ Invio...':destSel.length?`📨 Invia a ${destSel.length}`:'📨 Invia')
      )
    )
  );
};

