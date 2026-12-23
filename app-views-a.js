var _jsxFileName = ""; function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }// React hooks are available globally via window.React when loaded via CDN
// ═══════════════════════════════════════════════════════════════════════════════
// APP
// ═══════════════════════════════════════════════════════════════════════════════

// ─── Configurazione stati brano ─────────────────────────────────────────────
const STATO_BRANO_CONFIG = {
  iniziato:        { label:'Iniziato',        color:'#b45309', bg:'#fef3c7', icon:'🟡' },
  in_studio:       { label:'In studio',       color:'#0891b2', bg:'#e0f2fe', icon:'🔵' },
  completato:      { label:'Completato',      color:'#15803d', bg:'#dcfce7', icon:'🟢' },
  non_completato:  { label:'Non completato',  color:'#dc2626', bg:'#fee2e2', icon:'🔴' },
};
const StatoBranoBadge = ({ stato }) => {
  const cfg = STATO_BRANO_CONFIG[stato];
  if (!cfg) return null;
  return React.createElement('span', {style:{
    fontSize:10, padding:'2px 8px', borderRadius:20, fontWeight:600,
    background:cfg.bg, color:cfg.color, border:`1px solid ${cfg.color}40`,
    whiteSpace:'nowrap',
  }}, cfg.icon+' '+cfg.label);
};

// ── [FM-BRANO-MANUALI] Riferimenti dal brano ai manuali/libri della Biblioteca ──
// Ogni riferimento: { id, manualeId, titolo, fileUrl, pagina, nota }
//  - manualeId = id della riga in tabella 'biblioteca' (titolo/fileUrl sono solo uno snapshot di riserva:
//    la vista legge sempre i dati aggiornati dalla Biblioteca, così un manuale rinominato resta coerente)
//  - pagina    = numero pagina (se il file è un PDF il link apre direttamente quella pagina: #page=N)
// Colonna DB: brani.riferimenti_manuali (jsonb) — vedi migrazione_brani_manuali.sql
const FM_BIBLIOTECA_CACHE = { rows:null, promise:null };
const fmCaricaBiblioteca = (force) => {
  if (!force && FM_BIBLIOTECA_CACHE.rows) return Promise.resolve(FM_BIBLIOTECA_CACHE.rows);
  if (!force && FM_BIBLIOTECA_CACHE.promise) return FM_BIBLIOTECA_CACHE.promise;
  const sb = window.supabaseClient;
  if (!sb) return Promise.resolve([]);
  FM_BIBLIOTECA_CACHE.promise = sb.from('biblioteca').select('*').order('titolo', { ascending:true })
    .then(({ data, error }) => {
      if (error) { console.warn('[FM] biblioteca (riferimenti brano):', error.message); FM_BIBLIOTECA_CACHE.promise = null; return []; }
      FM_BIBLIOTECA_CACHE.rows = data || [];
      FM_BIBLIOTECA_CACHE.promise = null;
      return FM_BIBLIOTECA_CACHE.rows;
    })
    .catch(e => { console.warn('[FM] biblioteca (riferimenti brano) eccezione:', e && e.message); FM_BIBLIOTECA_CACHE.promise = null; return []; });
  return FM_BIBLIOTECA_CACHE.promise;
};
const useBibliotecaFM = () => {
  const [rows, setRows] = useState(FM_BIBLIOTECA_CACHE.rows || []);
  React.useEffect(() => {
    let vivo = true;
    // force=true: la Biblioteca può essere cambiata (nuovi manuali) dall'ultima volta
    fmCaricaBiblioteca(true).then(r => { if (vivo) setRows(r); });
    return () => { vivo = false; };
  }, []);
  return rows;
};
// URL finale del riferimento: se il file è un PDF e c'è un numero di pagina → #page=N
const fmUrlRiferimento = (url, pagina, tipoFile, nomeFile) => {
  if (!url) return null;
  const base = String(url).split('#')[0];
  const p = String(pagina == null ? '' : pagina).trim();
  const isPdf = /pdf/i.test(tipoFile || '') || /\.pdf(\?|$)/i.test(nomeFile || '') || /\.pdf(\?|$)/i.test(base);
  return (isPdf && /^\d+$/.test(p)) ? base + '#page=' + p : base;
};
// Etichetta leggibile: "p. 12 — nota"
const fmEtichettaRiferimento = (r) => {
  const p = String(r && r.pagina != null ? r.pagina : '').trim();
  return [p ? 'p. ' + p : '', (r && r.nota) || ''].filter(Boolean).join(' — ');
};

// Editor (form brano): cerca un manuale della Biblioteca e aggiungilo con pagina e nota
const BranoManualiEditor = ({ value, onChange }) => {
  const lista = Array.isArray(value) ? value : [];
  const biblioteca = useBibliotecaFM();
  const giaUsati = lista.map(r => String(r.manualeId));
  const disponibili = biblioteca.filter(b => !giaUsati.includes(String(b.id)));
  const setRiga = (idx, patch) => onChange(lista.map((r, i) => i === idx ? { ...r, ...patch } : r));
  const inpS = { fontSize:12, padding:'6px 9px', borderRadius:6, border:`1px solid ${C.border}`, background:C.bg, color:C.text, boxSizing:'border-box', fontFamily:"'Open Sans',sans-serif" };
  return React.createElement('div', null
    , React.createElement('label', { style:{ fontSize:11, color:C.textMuted, letterSpacing:'0.07em', textTransform:'uppercase', display:'block', marginBottom:6 } }, '📖 Manuali e libri (dalla Biblioteca)')
    , React.createElement(RicercaESeleziona, {
        items: disponibili,
        getSearchText: b => [b.titolo, b.autore, b.categoria].filter(Boolean).join(' '),
        renderOption: b => `${b.titolo}${b.autore ? ` — ${b.autore}` : ''}${b.categoria ? ` (${b.categoria})` : ''}`,
        placeholder: 'Cerca un manuale per titolo, autore o categoria...',
        emptyLabel: biblioteca.length === 0 ? 'Nessun manuale in Biblioteca (o non ancora caricati)' : 'Nessun manuale trovato',
        onSelect: b => onChange([...lista, { id:'mr_' + Date.now() + '_' + Math.random().toString(36).slice(2,5), manualeId:b.id, titolo:b.titolo || '', fileUrl:b.file_url || null, pagina:'', nota:'' }]),
      })
    , lista.length === 0 && React.createElement('div', { style:{ fontSize:12, color:C.textDim, fontStyle:'italic', marginTop:6 } }, 'Nessun manuale collegato. Cerca sopra il libro da cui è tratto il brano e indica la pagina.')
    , lista.map((r, i) => {
        const live = biblioteca.find(b => String(b.id) === String(r.manualeId));
        const titolo = (live && live.titolo) || r.titolo || 'Manuale';
        const url = fmUrlRiferimento(live ? live.file_url : r.fileUrl, r.pagina, live && live.file_type, live && live.file_name);
        return React.createElement('div', { key:r.id || i, style:{ marginTop:6, padding:'8px 10px', borderRadius:8, border:`1px solid ${C.tealBorder}`, background:C.tealBg, display:'flex', flexDirection:'column', gap:6 } }
          , React.createElement('div', { style:{ display:'flex', alignItems:'center', gap:8 } }
            , React.createElement(Ic, { n:'courses', size:13, stroke:C.teal })
            , url
                ? React.createElement('a', { href:url, target:'_blank', rel:'noopener noreferrer', style:{ flex:1, minWidth:0, fontSize:12, fontWeight:600, color:C.teal, textDecoration:'none', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' } }, titolo)
                : React.createElement('span', { style:{ flex:1, minWidth:0, fontSize:12, fontWeight:600, color:C.textMuted, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' } }, titolo)
            , React.createElement('button', { type:'button', onClick:() => onChange(lista.filter((_, j) => j !== i)), title:'Rimuovi riferimento', style:{ background:'none', border:'none', cursor:'pointer', color:C.textMuted, fontSize:16, padding:'0 4px' } }, '✕')
          )
          , React.createElement('div', { style:{ display:'flex', gap:6 } }
            , React.createElement('input', { value:r.pagina == null ? '' : r.pagina, onChange:e => setRiga(i, { pagina:e.target.value }), placeholder:'Pagina', inputMode:'numeric', style:{ ...inpS, width:80, flexShrink:0 } })
            , React.createElement('input', { value:r.nota || '', onChange:e => setRiga(i, { nota:e.target.value }), placeholder:'Nota (es. n. 12 "Children\'s Song")', style:{ ...inpS, flex:1, minWidth:0 } })
          )
        );
      })
  );
};

// [FM-BRANO-MANUALI-CHIP] Biblioteca "fresca" condivisa: più chip montati insieme (un brano per riga) fanno UNA sola richiesta
const fmCaricaBibliotecaFresca = () => {
  if (FM_BIBLIOTECA_CACHE.fresh) return FM_BIBLIOTECA_CACHE.fresh;
  FM_BIBLIOTECA_CACHE.fresh = fmCaricaBiblioteca(true).then(r => { setTimeout(() => { FM_BIBLIOTECA_CACHE.fresh = null; }, 4000); return r; });
  return FM_BIBLIOTECA_CACHE.fresh;
};
// Manuali del brano come "chip" cliccabili, con lo stesso aspetto degli spartiti/allegati: sono pensati per stare
// nella stessa riga di file del brano (scheda lezione, form lezione, elenco brani dell'allievo). Il click apre
// direttamente il file del manuale (se è un PDF e c'è la pagina indicata, alla pagina giusta).
// Da usare solo se il brano ha manuali (altrimenti non montare il componente: carica la Biblioteca).
const BranoManualiChips = ({ value }) => {
  const lista = Array.isArray(value) ? value : [];
  const [biblioteca, setBiblioteca] = useState(FM_BIBLIOTECA_CACHE.rows || []);
  React.useEffect(() => {
    let vivo = true;
    fmCaricaBibliotecaFresca().then(r => { if (vivo) setBiblioteca(r); });
    return () => { vivo = false; };
  }, []);
  if (lista.length === 0) return null;
  return React.createElement(React.Fragment, null
    , lista.map((r, i) => {
        const live = biblioteca.find(b => String(b.id) === String(r.manualeId));
        // Biblioteca letta ma manuale assente → eliminato; Biblioteca vuota/illeggibile → uso lo snapshot salvato nel brano
        const eliminato = !live && biblioteca.length > 0;
        const nome = (live && live.titolo) || r.titolo || 'Manuale';
        const url = eliminato ? null : fmUrlRiferimento(live ? live.file_url : r.fileUrl, r.pagina, live && live.file_type, live && live.file_name);
        const dettaglio = fmEtichettaRiferimento(r);
        const stile = { fontSize:12, color:url ? C.text : C.textMuted, display:'flex', alignItems:'center', gap:6, padding:'5px 8px', background:C.bg, borderRadius:6, border:`1px solid ${C.border}`, textDecoration:'none' };
        const contenuto = [
          React.createElement(Ic, { key:'i', n:'courses', size:11, stroke:url ? C.teal : C.textMuted }),
          React.createElement('span', { key:'t' }
            , '📖 ' + nome
            , dettaglio && React.createElement('span', { style:{ color:C.textMuted } }, '  ·  ' + dettaglio)
            , eliminato && React.createElement('span', { style:{ color:C.red, fontSize:11 } }, '  (non più in Biblioteca)')),
        ];
        return url
          ? React.createElement('a', { key:r.id || i, href:url, target:'_blank', rel:'noopener noreferrer', title:'Apri il manuale', style:stile }, contenuto)
          : React.createElement('span', { key:r.id || i, style:stile }, contenuto);
      })
  );
};

// Elenco in sola lettura (schede di dettaglio): link diretti ai manuali, alla pagina indicata
const BranoManualiLinks = ({ value, titolo }) => {
  const lista = Array.isArray(value) ? value : [];
  const biblioteca = useBibliotecaFM();
  if (lista.length === 0) return null;
  return React.createElement('div', null
    , React.createElement('div', { style:{ fontSize:10, color:C.textMuted, letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:8 } }, titolo || '📖 Manuali e libri')
    , React.createElement('div', { style:{ display:'flex', flexDirection:'column', gap:5 } }
      , lista.map((r, i) => {
          const live = biblioteca.find(b => String(b.id) === String(r.manualeId));
          // Biblioteca letta ma manuale non presente → è stato eliminato; Biblioteca vuota/illeggibile → uso lo snapshot
          const eliminato = !live && biblioteca.length > 0;
          const nome = (live && live.titolo) || r.titolo || 'Manuale';
          const url = eliminato ? null : fmUrlRiferimento(live ? live.file_url : r.fileUrl, r.pagina, live && live.file_type, live && live.file_name);
          const dettaglio = fmEtichettaRiferimento(r);
          const stile = { fontSize:12, color:url ? C.teal : C.textMuted, textDecoration:'none', display:'flex', alignItems:'center', gap:8, padding:'7px 10px', background:url ? C.tealBg : C.bg, borderRadius:7, border:`1px solid ${url ? C.tealBorder : C.border}` };
          const contenuto = [
            React.createElement(Ic, { key:'i', n:'courses', size:12, stroke:url ? C.teal : C.textMuted }),
            React.createElement('span', { key:'t', style:{ flex:1, minWidth:0 } }
              , React.createElement('span', { style:{ fontWeight:600 } }, nome)
              , dettaglio && React.createElement('span', { style:{ color:C.textMuted } }, '  ·  ' + dettaglio)
              , eliminato && React.createElement('span', { style:{ color:C.red, fontSize:11 } }, '  (non più in Biblioteca)')
            ),
            url && React.createElement('span', { key:'a', style:{ fontSize:11, flexShrink:0 } }, 'Apri ↗'),
          ];
          return url
            ? React.createElement('a', { key:r.id || i, href:url, target:'_blank', rel:'noopener noreferrer', style:stile }, contenuto)
            : React.createElement('div', { key:r.id || i, style:stile }, contenuto);
        })
    )
  );
};


const RepertorioView = ({ brani:propBrani, setBrani:propSetBrani, students:_propStudentsRep, lessons:_propLessonsRep, docenti:_propDocentiRep, concerti:_propConcertiRep, quickAction, clearQuickAction, userRuolo:_ruoloRep, appUser:_appUserRep, onNavigate:_onNavRep, onQuickAction:_onQaRep }) => {
  const ruoloRep = _ruoloRep || "admin";
  const _nomeAllievoRep = ruoloRep==="allievo" ? ((_appUserRep&&_appUserRep.nome)||"") : "";
  const _nomeDocenteRep = ruoloRep==="docente" ? ((_appUserRep&&_appUserRep.nome)||"") : "";

  // Corsi assegnati al docente loggato (per filtrare brani e allievi)
  const _myDocenteObj = ruoloRep==="docente"
    ? (_propDocentiRep||[]).find(d =>
        d.nome?.toLowerCase()===_nomeDocenteRep.toLowerCase() ||
        d.teacherKey===_nomeDocenteRep ||
        String(d.id)===String(_appUserRep?.docenteId)
      )
    : null;

  // [FM-DOCENTE-COLLETTIVO] id dei corsi del docente: s.complementaryCourse contiene un ID, non un nome
  const _myCorsiDocenteIds = ruoloRep==="docente" && _myDocenteObj
    ? (window.__FM_DATA__?.courses||[])
        .filter(c => c.type==='collettivo' && c.categoria==='obbligatorio' && (c.docenti||[]).map(String).includes(String(_myDocenteObj.id)))
        .map(c => String(c.id))
    : [];
  const _myCorsiDocente = ruoloRep==="docente" && _myDocenteObj
    ? (window.__FM_DATA__?.courses||[])
        .filter(c => (c.docenti||[]).map(String).includes(String(_myDocenteObj.id)))
        .map(c => c.name||c.nome)
        .filter(Boolean)
    : [];
  const isMobile = useIsMobile();
  const [_braniLocal, _setBraniLocal] = useState(INIT_BRANI);
  React.useEffect(()=>{
    if(quickAction==="addBrano"){ setModal("add"); if(clearQuickAction)clearQuickAction(); }
    else if(typeof quickAction==="string" && quickAction.startsWith("openBrano:")) {
      // [FM-PREV-BRANO-LINK] formato: openBrano:<id> oppure openBrano:<id>:<indiceVersione>
      const parts = quickAction.slice("openBrano:".length).split(":");
      const bid = parts[0];
      const vIdx = parts.length>1 && parts[1]!=="" && !isNaN(Number(parts[1])) ? Number(parts[1]) : null;
      const found = (propBrani||[]).find(b=>String(b.id)===bid);
      if (found) { setSelBrano(found); setFocusVers(vIdx); setModal('view'); }
      if(clearQuickAction)clearQuickAction();
    }
    else if(typeof quickAction==="string" && quickAction.startsWith("editBrano:")) {
      // [FM-LINK-BRANO-EDIT] formato: editBrano:<id> — apre direttamente il form "Modifica brano"
      // (usato dal titolo del brano nel modale Lezione). Solo ruoli che possono modificare.
      const bidE = quickAction.slice("editBrano:".length).split(":")[0];
      const foundE = (propBrani||[]).find(b=>String(b.id)===bidE);
      if (foundE) {
        setSelBrano(foundE); setFocusVers(null);
        setModal(ruoloRep==="allievo" ? 'view' : 'edit');
      }
      if(clearQuickAction)clearQuickAction();
    }
  },[quickAction]);
  const brani    = propBrani    || _braniLocal;
  const setBrani = propSetBrani || _setBraniLocal;
  const _studBranoRepAll = (_propStudentsRep||[]).filter(s=>s.status==="attivo"||!s.status);
  // Docente: vede solo allievi dei suoi corsi; altri ruoli: tutti
  const _studBranoRep = ruoloRep==="docente" && _myCorsiDocente.length>0
    ? _studBranoRepAll.filter(s =>
        _myCorsiDocente.includes(s.instrument||'') ||
        _myCorsiDocente.includes(s.complementaryCourse||'') ||
        (s.complementaryCourse && _myCorsiDocenteIds.includes(String(s.complementaryCourse))) ||
        (s.extraInstruments||[]).some(e=>_myCorsiDocente.includes(e))
      )
    : _studBranoRepAll;
  const _lessonsRep   = _propLessonsRep || [];
  const _concertiRep  = _propConcertiRep || [];
  const usageCount    = id => _lessonsRep.filter(l => (l.repertorioIds||[]).includes(id)).length;
  // Conta allievi collegati al brano: sia quelli assegnati esplicitamente dal modal del
  // brano (v.allievi), sia quelli collegati indirettamente tramite una lezione che ha
  // questo brano nel proprio repertorioIds (prima venivano contati solo i primi).
  const allieviOfBrano= id => {
    const b = brani.find(x=>x.id===id); if (!b) return [];
    const idKeys = new Set();
    const nameKeys = new Set();
    const out = [];
    const addOne = (studentId, studentName) => {
      const idKey = studentId!=null ? String(studentId) : null;
      const nameKey = (studentName||'').toLowerCase().trim();
      if (idKey && idKeys.has(idKey)) return;
      if (!idKey && nameKey && nameKeys.has(nameKey)) return;
      if (idKey) idKeys.add(idKey);
      if (nameKey) nameKeys.add(nameKey);
      out.push({ studentId: studentId!=null?studentId:null, studentName: studentName||'' });
    };
    (b.versioni||[]).forEach(v => (v.allievi||[]).forEach(a => addOne(a.studentId, a.studentName)));
    _lessonsRep.forEach(l => {
      if ((l.repertorioIds||[]).includes(id)) addOne(l.studentId, l.student);
    });
    return out;
  };
  const allieviCount  = id => allieviOfBrano(id).length;

  // Il proprio strumento (per allievi) — usato per filtrare la visibilità
  const _myStudentRep = ruoloRep==="allievo" ? _studBranoRep.find(s=>(s.name||s.nome||"").toLowerCase()===_nomeAllievoRep.toLowerCase()) : null;
  const _myStrumento = _myStudentRep ? (_myStudentRep.instrument||"") : "";

    const [tab,       setTab]      = useState("catalogo"); // catalogo | allievi
    const [layout,    setLayout]   = useState("grid");     // grid | list
    const [search,    setSearch]   = useState("");
    const [fStrumento,setFStrumento]= useState("");
    const [fTipo,     setFTipo]    = useState("");
    const [fTonalita, setFTonalita]= useState("");
    const [fBambini, setFBambini]= useState(""); // [FM-BRANO-BAMBINI] "" | "si" (etichetta visibile: Ragazzi)
    const [fGenere,  setFGenere] = useState(""); // [FM-GENERI] chiave genere in minuscolo
  const [fStato,    setFStato]   = useState("");
    const [drawer,    setDrawer]   = useState(null);
    const [modal,     setModal]    = useState(null); // "add"|"edit"|"confirm_delete"
    const [selBrano,  setSelBrano] = useState(null);
    const [focusVers, setFocusVers]= useState(null); // [FM-PREV-BRANO-LINK] versione da evidenziare nel modal
    const [allievoPOV,setAllievoPOV]=useState(null);
    const [toast,     setToast]    = useState(null);
    // [FM-FILE-UNIVERSALI] stato caricamento/errore dei file universali nella scheda di visualizzazione
    const [fuBusy, setFuBusy] = useState(false);
    const [fuErr,  setFuErr]  = useState('');
  
    const showToast=(msg,hex=C.green)=>{setToast({msg,hex});setTimeout(()=>setToast(null),3000);};
    const closeModal=()=>{setModal(null);setSelBrano(null);setFocusVers(null);setFuErr('');};
    // [FM-RITORNO-LEZIONE] se "Modifica brano" è stato aperto dal titolo brano nel modale Lezione,
    // alla chiusura (X / Annulla / Salva) si torna al calendario e si riapre quel modale Lezione.
    const _ritornaLezione = () => {
      const lid = window.__FM_RETURN_LESSON__;
      window.__FM_RETURN_LESSON__ = null;
      if (!lid || !_onNavRep || !_onQaRep) return;
      _onQaRep('openLesson:' + lid);
      _onNavRep('calendario');
    };
    // se si esce dal Repertorio in altro modo, il ritorno pendente non deve restare armato
    React.useEffect(() => () => { window.__FM_RETURN_LESSON__ = null; }, []);

    // ── Mappa brano JS → riga DB ──
    const toDbRow = (f, includeId=false, prev=null) => {
      const row = {
        ...(includeId ? {id: f.id||uid()} : {}),
        titolo: f.title||'', compositore: f.composer||'',
        genere: f.genere||'',
        strumento: f.strumento||null,
        eventi_ids: f.eventiIds||[], versioni: f.versioni||[],
        note: f.note||'',
      };
      // [FM-FILE-UNIVERSALI] La colonna file_universali viene inviata solo quando serve (il brano ha file,
      // oppure li aveva prima e ora sono stati tolti): così se la migrazione SQL non è ancora stata
      // eseguita, il salvataggio di tutti gli altri brani continua a funzionare.
      if ((f.fileUniversali||[]).length>0 || (prev && (prev.fileUniversali||[]).length>0)) row.file_universali = f.fileUniversali||[];
      // [FM-BRANO-BAMBINI] colonna inviata solo quando serve (flag attivo, oppure era attivo e viene tolto):
      // se la migrazione SQL non è stata eseguita, il salvataggio degli altri brani non si rompe.
      if (f.bambini===true || (prev && prev.bambini===true)) row.bambini = f.bambini===true;
      // [FM-BRANO-MANUALI] riferimenti ai manuali della Biblioteca: stessa logica (colonna inviata solo quando serve)
      if ((f.manuali||[]).length>0 || (prev && (prev.manuali||[]).length>0)) row.riferimenti_manuali = f.manuali||[];
      return row;
    };
    // Messaggio più chiaro se manca la colonna file_universali (migrazione SQL non ancora eseguita)
    const _fuHint = (m) => /file_universali/i.test(m||'') ? ' — esegui la migrazione SQL "migrazione_file_universali_brani.sql" su Supabase'
      : /bambini/i.test(m||'') ? ' — esegui la migrazione SQL "migrazione_brani_bambini.sql" su Supabase'
      : /riferimenti_manuali/i.test(m||'') ? ' — esegui la migrazione SQL "migrazione_brani_manuali.sql" su Supabase' : '';

    // ── [FM-FILE-UNIVERSALI] Aggiunta/rimozione file universali direttamente dalla scheda di visualizzazione ──
    // (senza passare da "Modifica"). Legge il valore attuale dal DB, applica la modifica e salva:
    // così non si sovrascrivono file aggiunti nel frattempo da un altro utente/dispositivo.
    const modificaFileUniversali = async (branoId, { aggiungi=[], rimuoviId=null }) => {
      const sb = window.supabaseClient;
      if (!sb) { showToast('Connessione a Supabase non disponibile', C.red); return false; }
      const { data: riga, error: eLeggi } = await sb.from('brani').select('file_universali').eq('id', branoId).single();
      if (eLeggi) { showToast('Errore salvataggio: '+eLeggi.message+_fuHint(eLeggi.message), C.red); return false; }
      let base = riga && riga.file_universali;
      if (typeof base === 'string') { try { base = JSON.parse(base); } catch(e) { base = []; } }
      if (!Array.isArray(base)) base = [];
      const nuovi = [...base.filter(x => !(rimuoviId && x.id === rimuoviId)), ...aggiungi];
      const { data: righe, error: eSalva } = await sb.from('brani').update({ file_universali: nuovi }).eq('id', branoId).select('id');
      if (eSalva) { showToast('Errore salvataggio: '+eSalva.message+_fuHint(eSalva.message), C.red); return false; }
      if (!righe || righe.length === 0) { showToast('Salvataggio non riuscito: nessun brano aggiornato (permessi?)', C.red); return false; }
      setBrani(p => p.map(b => String(b.id)===String(branoId) ? {...b, fileUniversali:nuovi} : b));
      setSelBrano(p => (p && String(p.id)===String(branoId)) ? {...p, fileUniversali:nuovi} : p);
      return true;
    };
    const caricaFileUniversali = async (fileList) => {
      const files = Array.from(fileList||[]);
      if (!files.length || !selBrano) return;
      const id = selBrano.id;
      setFuBusy(true); setFuErr('');
      const r = await fmUploadFileUniversali(files);
      if (r.ok.length) {
        const salvato = await modificaFileUniversali(id, { aggiungi: r.ok });
        if (salvato) showToast(r.ok.length === 1 ? 'File aggiunto' : r.ok.length+' file aggiunti');
        else { try { await window.supabaseClient.storage.from('allegati').remove(r.ok.map(x => x.storagePath)); } catch(e) {} } // niente file orfani se il salvataggio fallisce
      }
      if (r.fatal) setFuErr(r.fatal);
      else if (r.ko.length) setFuErr('Non caricati: '+r.ko.join(', '));
      setFuBusy(false);
    };
    const rimuoviFileUniversale = async (fi) => {
      if (!selBrano) return;
      if (!window.confirm('Rimuovere "'+fi.fileName+'" dai file universali del brano?')) return;
      setFuBusy(true); setFuErr('');
      const ok = await modificaFileUniversali(selBrano.id, { rimuoviId: fi.id });
      if (ok) showToast('File rimosso');
      setFuBusy(false);
    };

    // ── CRUD con persistenza Supabase ──
    // Sincronizza brano nella scaletta degli eventi collegati
    // Sincronizzazione bilaterale brano ↔ programma eventi
    // eventiVersioni: {[eventoId]: versioneIdx}
    // vecchiEventiIds: array degli eventiIds prima della modifica (per rilevare rimozioni)
    const syncBranoInEventi = async (branoId, branoTitle, branoComposer, nuoviEventiIds, versioni, eventiVersioni, vecchiEventiIds) => {
      const sb = window.supabaseClient; if (!sb) return;
      // [FM-FIX-BRANO-CONCERTO] id sempre confrontati come stringhe (uuid/numeri/stringhe miste tra brani.eventi_ids e concerti.id)
      const sid = x => String(x);
      const nuoviSet  = new Set((nuoviEventiIds||[]).map(sid));
      const vecchiSet = new Set((vecchiEventiIds||[]).map(sid));
      const pjArr = v => { if(!v) return []; if(Array.isArray(v)) return v; try { const r=JSON.parse(v); return Array.isArray(r)?r:[]; } catch(e) { return []; } };
      const errori = [];
      let toccati = 0;

      for (const evId of new Set([...vecchiSet, ...nuoviSet])) {
        const inNuovi = nuoviSet.has(evId);
        const evLocale = _concertiRep.find(e=>sid(e.id)===evId);
        const idQuery = evLocale ? evLocale.id : evId;
        // [FM-FIX-BRANO-CONCERTO] legge SEMPRE il concerto fresco dal DB: lo stato React può essere vecchio
        let rowDb = null;
        try {
          const { data, error } = await sb.from('concerti').select('id,programma,scaletta,partecipanti').eq('id', idQuery).maybeSingle();
          if (error) throw error;
          rowDb = data;
        } catch(e) { console.warn('[FM] lettura concerto', evId, e?.message); }
        if (!rowDb && !evLocale) continue;
        const programma = rowDb ? pjArr(rowDb.programma) : (evLocale.programma||[]);
        const esistente = programma.find(p=>sid(p.branoId)===sid(branoId));

        let nuovoProgramma;
        if (!inNuovi) {
          // 1. Rimozione: evento presente prima ma non ora → toglie il brano dal programma
          if (!esistente) continue;
          nuovoProgramma = programma.filter(p=>sid(p.branoId)!==sid(branoId));
        } else {
          // 2. Aggiunta/aggiornamento con la versione scelta per QUESTO evento e i relativi allievi
          const vIdxRaw = parseInt(eventiVersioni?.[evId]);
          const vIdx = (!isNaN(vIdxRaw) && (versioni||[])[vIdxRaw]) ? vIdxRaw : 0;
          const versione = (versioni||[])[vIdx] || {};
          // [FM-FIX-VERSIONE-CONCERTO] nel programma entrano SOLO gli allievi assegnati alla versione scelta
          // (niente fallback su altre versioni, lezioni o repertori degli allievi), senza duplicati
          const allieviVers = fmAllieviVersioneBrano(
            { id: branoId, title: branoTitle, versioni: versioni||[] }, vIdx,
            (window.__FM_DATA__&&window.__FM_DATA__.lessons)||_lessonsRep||[], _studBranoRepAll||[]);
          if (programma.filter(p=>sid(p.branoId)===sid(branoId)).length > 1) {
            // [FM-BRANI-RIPETUTI] più esecuzioni: esecutori e versione si gestiscono dal modale del concerto
            nuovoProgramma = programma.map(p=>sid(p.branoId)===sid(branoId) ? {...p, branoTitle, composer:branoComposer||''} : p);
          } else if (esistente) {
            // stessa versione già nel programma e versione senza allievi: non cancella quanto già presente
            const stessaVersione = esistente.versioneIdx != null && Number(esistente.versioneIdx)===vIdx;
            const allievi = (allieviVers.length===0 && stessaVersione) ? (esistente.allievi||[]) : allieviVers;
            nuovoProgramma = programma.map(p=>sid(p.branoId)===sid(branoId)
              ? {...p, versioneIdx:vIdx, allievi, branoTitle, composer:branoComposer||''}
              : p);
          } else {
            nuovoProgramma = [...programma, {
              id: 'pb'+Date.now()+'_'+Math.random().toString(36).slice(2,5),
              branoId, branoTitle, composer:branoComposer||'', versioneIdx:vIdx, allievi:allieviVers, docenti:[],
            }];
          }
        }

        const { error: errUp } = await sb.from('concerti').update({programma:nuovoProgramma}).eq('id', idQuery);
        if (errUp) { console.warn('[FM] sync programma concerto', evId, errUp.message); errori.push(errUp.message); continue; }
        toccati++;

        // [FM-FIX-BRANO-CONCERTO] collega gli allievi al concerto: aggiorna la tabella relazionale
        // concerti_partecipanti (fonte di verità dei partecipanti), come fa il salvataggio dell'evento
        try {
          const evAgg = {
            ...(evLocale||{}),
            programma: nuovoProgramma,
            scaletta: rowDb ? pjArr(rowDb.scaletta) : (evLocale?.scaletta||[]),
            partecipanti: rowDb ? pjArr(rowDb.partecipanti) : [],
          };
          await fmSyncPartecipantiConcerto(idQuery, derivePartecipanti(evAgg, _propStudentsRep||[]));
        } catch(e) { console.warn('[FM] sync partecipanti concerto', evId, e?.message); errori.push(e?.message||'partecipanti'); }
      }
      if (errori.length) showToast('Brano salvato, ma errore nel collegare il concerto: '+errori[0], C.red);
      if (toccati>0 && window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__();
    };

    const aggiungiBrano = async (f) => {
      const tempId = uid();
      setBrani(p=>[...p,{...f,id:tempId}]);
      closeModal();
      try {
        const sb = window.supabaseClient;
        if (sb) {
          const { data, error } = await sb.from('brani').insert(toDbRow(f, true)).select().single();
          if (error) { console.warn('[FM] insert brano error:', error.message); showToast('Errore salvataggio: '+error.message+_fuHint(error.message), C.red); }
          else if (data) {
            const realId = data.id;
            setBrani(p=>p.map(b=>b.id===tempId?{...f,id:realId}:b));
            await syncBranoInEventi(realId, f.title, f.composer, f.eventiIds||[], f.versioni, f.eventiVersioni||{}, []);
          }
        }
      } catch(e) { console.warn('[FM] aggiungiBrano exception:', e?.message); }
      showToast("Brano aggiunto");
      // Notifica campanella/push: nuovo brano nel catalogo repertorio (admin + tutti i docenti)
      if (window.FM_NOTIFY) {
        window.FM_NOTIFY({
          tipo:      'repertorio_aggiunto',
          titolo:    '🎵 Nuovo brano in repertorio',
          messaggio: (f.title || 'Brano') + (f.composer ? ' — ' + f.composer : '') + ' aggiunto al catalogo repertorio',
          broadcastRoles: ['docente'],
          push: false, // solo campanella, nessuna notifica push
          meta: { titolo: f.title, compositore: f.composer },
        });
      }
      // Aggiorna scaletta concerti se necessario
      if ((f.eventiIds||[]).length>0 && window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__();
    };
    const modificaBrano = async (f) => {
      try { await _modificaBranoCore(f); } finally { _ritornaLezione(); }
    };
    const _modificaBranoCore = async (f) => {
      setBrani(p=>p.map(b=>b.id===selBrano.id?{...b,...f}:b));
      closeModal(); setDrawer(null);
      try {
        const sb = window.supabaseClient;
        if (sb) {
          const { error } = await sb.from('brani').update(toDbRow(f, false, selBrano)).eq('id', selBrano.id);
          if (error) { console.warn('[FM] update brano error:', error.message); showToast('Errore salvataggio: '+error.message+_fuHint(error.message), C.red); return; }
          // Sincronizza eventi collegati nuovi (quelli già presenti vengono saltati)
          await syncBranoInEventi(selBrano.id, f.title, f.composer, f.eventiIds||[], f.versioni, f.eventiVersioni||{}, selBrano.eventiIds||[]);
        }
      } catch(e) { console.warn('[FM] modificaBrano exception:', e?.message); }
      showToast("Brano aggiornato");
      // Notifica campanella/push: brano di repertorio aggiornato (admin + tutti i docenti)
      if (window.FM_NOTIFY) {
        window.FM_NOTIFY({
          tipo:      'repertorio_aggiunto',
          titolo:    '🎵 Brano in repertorio aggiornato',
          messaggio: (f.title || 'Brano') + (f.composer ? ' — ' + f.composer : '') + ' è stato modificato',
          broadcastRoles: ['docente'],
          push: false, // solo campanella, nessuna notifica push
          meta: { titolo: f.title, compositore: f.composer, branoId: selBrano.id },
        });
      }
    };
    const eliminaBrano = async () => {
      const id = selBrano.id;
      setBrani(p=>p.filter(b=>b.id!==id));
      setDrawer(null); closeModal();
      try {
        const sb = window.supabaseClient;
        if (sb) {
          const { error } = await sb.from('brani').delete().eq('id', id);
          if (error) console.warn('[FM] delete brano error:', error.message);
        }
      } catch(e) { console.warn('[FM] eliminaBrano exception:', e?.message); }
      showToast("Brano eliminato",C.red);
    };

    // Salva direttamente le versioni di un brano (usato dal drawer per assegnare allievi/file inline)
    const aggiornaVersioni = async (branoId, nuoveVersioni) => {
      setBrani(p=>p.map(b=>b.id===branoId?{...b,versioni:nuoveVersioni}:b));
      try {
        const sb = window.supabaseClient;
        if (sb) {
          const { error } = await sb.from('brani').update({versioni:nuoveVersioni}).eq('id', branoId);
          if (error) console.warn('[FM] aggiornaVersioni error:', error.message);
        }
      } catch(e) { console.warn('[FM] aggiornaVersioni exception:', e?.message); }
    };
  
    // Strumento "effettivo" di una versione: se la versione ha un proprio corso/strumento
    // impostato esplicitamente (anche vuoto = ensemble) lo usa, altrimenti eredita quello
    // del brano (dati vecchi, creati prima che le versioni avessero un corso proprio).
    const versionStrumento = (b, v) => (v && v.strumento !== undefined) ? v.strumento : (b.strumento||'');
    // Elenco di tutti gli strumenti "coperti" da un brano, considerando OGNI versione
    // (un brano può avere una versione per pianoforte e una ensemble contemporaneamente)
    const strumentiDelBrano = (b) => {
      const vs = (b.versioni&&b.versioni.length>0) ? b.versioni : [{}];
      return vs.map(v => versionStrumento(b, v));
    };

    // ── VISIBILITÀ per ruolo ──
    // Admin → tutto
    // Docente → solo brani con ALMENO UNA versione nel proprio strumento/corso (+ ensemble)
    // Allievo → solo brani con ALMENO UNA versione del suo strumento + ensemble
    const braniVisibili = useMemo(() => {
      if (ruoloRep === "admin") return brani;
      if (ruoloRep === "docente") {
        if (_myCorsiDocente.length === 0) return brani; // nessun corso assegnato → vede tutto (docente senza profilo)
        return brani.filter(b => strumentiDelBrano(b).some(s => !s || _myCorsiDocente.includes(s)));
      }
      if (ruoloRep === "allievo" && _myStrumento) {
        return brani.filter(b => strumentiDelBrano(b).some(s => !s || s === _myStrumento));
      }
      return brani;
    }, [brani, ruoloRep, _myCorsiDocente, _myStrumento]);

    // ── FILTRI ──
    // Include lo strumento di TUTTE le versioni del brano, non solo quello (legacy) a
    // livello di brano — altrimenti un brano con una versione Pianoforte + una Ensemble
    // comparirebbe solo sotto "Pianoforte" e il filtro Ensemble darebbe 0 risultati.
    const tuttiStrumenti = useMemo(() => [...new Set(
      braniVisibili.flatMap(b => strumentiDelBrano(b)).filter(Boolean)
    )].sort(), [braniVisibili]);
    const tutteTonalita  = useMemo(() => {
      const set = new Set();
      braniVisibili.forEach(b => (b.versioni||[]).forEach(v => { if (v.tonalita) set.add(v.tonalita); }));
      return [...set].sort();
    }, [braniVisibili]);

    // [FM-GENERI] generi presenti nel repertorio visibile (suggeriti per primi), con numero di brani
    const generiInUso = useMemo(()=>fmGeneriInUso(braniVisibili),[braniVisibili]);
    const filtrati = useMemo(()=>braniVisibili.filter(b=>{
      const q=search.toLowerCase();
      const matchTonalita = (b.versioni||[]).some(v=>(v.tonalita||'').toLowerCase().includes(q));
      const strumentiBrano = strumentiDelBrano(b);
      return(!q||b.title.toLowerCase().includes(q)||b.composer.toLowerCase().includes(q)||(b.genere||'').toLowerCase().includes(q)||matchTonalita)
        &&(!fStrumento||strumentiBrano.includes(fStrumento))
        &&(!fTipo||b.tipo===fTipo)
        &&(!fBambini||b.bambini===true)
        &&(!fGenere||(b.genere||'').trim().toLowerCase()===fGenere)
        &&(!fTonalita||(b.versioni||[]).some(v=>v.tonalita===fTonalita));
      // [FM-STATO-BRANO-LEZIONE] nessun filtro Stato nel catalogo: lo stato è per allievo/lezione
    }),[braniVisibili,search,fStrumento,fTonalita,fBambini,fGenere]);

    // Stessi filtri della tab Catalogo, applicati alla lista allievi (tab "Per allievo"):
    // ricerca su nome allievo + titolo/compositore/tonalità dei suoi brani, Strumento/Corso
    // sul proprio strumento, Tonalità/Stato su almeno un brano del proprio repertorio che
    // corrisponda.
    const allieviFiltrati = useMemo(()=>_studBranoRep.filter(a=>{
      const stuName=(a.name||a.nome||"");
      const suoiBrani=brani.filter(b=>(a.repertorio||[]).some(r=>r.id===b.id));
      const q=search.toLowerCase();
      const matchQ = !q || stuName.toLowerCase().includes(q)
        || suoiBrani.some(b=>b.title.toLowerCase().includes(q)||b.composer.toLowerCase().includes(q)
            ||(b.versioni||[]).some(v=>(v.tonalita||'').toLowerCase().includes(q)));
      const matchStrumento = !fStrumento
        || (a.instrument||'')===fStrumento
        || suoiBrani.some(b=>strumentiDelBrano(b).includes(fStrumento));
      const matchTonalita = !fTonalita || suoiBrani.some(b=>(b.versioni||[]).some(v=>v.tonalita===fTonalita));
      // [FM-STATO-BRANO-LEZIONE] nella tab "Per allievo" lo stato è quello DELL'ALLIEVO (sua lezione
      // più recente / registro), non quello unico del catalogo
      const matchStato = !fStato || suoiBrani.some(b=>{
        const st = (typeof statoBranoAllievo==='function') ? statoBranoAllievo(a, b.id, _lessonsRep)
          : ''; // mai lo stato del catalogo
        return st===fStato;
      });
      return matchQ && matchStrumento && matchTonalita && matchStato;
    }),[_studBranoRep,brani,search,fStrumento,fTonalita,fStato,_lessonsRep]);
  

    // ── STATS ──
    const totLezioni=_lessonsRep.length;
    const braniAvanzati=brani.filter(b=>b.difficulty==="Avanzato"||b.difficulty==="Professionale").length;
  
    return(
      React.createElement(React.Fragment, null
        , React.createElement('style', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 7726}}, G)
        , React.createElement('div', { style: {minHeight:"100vh",background:C.bg,display:"flex",flexDirection:"column"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7727}}

          /* ── BARRA MODULO ── */
          , React.createElement('div', { style: {background:C.surface,borderBottom:`1px solid ${C.border}`,
            padding:"0 clamp(12px,3vw,24px)",display:"flex",alignItems:"center",
            height:52,flexShrink:0,gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7730}}
            , React.createElement(Ic, { n: "book", size: 16, stroke: C.gold, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7733}})
            , React.createElement('span', { style: {fontFamily:"'Oswald',sans-serif",fontSize:15,fontWeight:600,color:C.gold,letterSpacing:"0.04em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7734}}, "Repertorio")
            , ruoloRep!=="allievo" && React.createElement('div', { style: {marginLeft:"auto"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7735}}
              , React.createElement(Btn, { onClick: ()=>setModal("add"), __self: this, __source: {fileName: _jsxFileName, lineNumber: 7736}}
                , React.createElement(Ic, { n: "plus", size: 14, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 7737}}), "Nuovo brano"
              )
            )
          )

          /* ── Per allievo loggato: vista diretta propri brani ── */
          , ruoloRep==="allievo" && _nomeAllievoRep ? (
            React.createElement(AllievoBraniView, {
              allievo: _nomeAllievoRep,
              allievoId: (_appUserRep&&_appUserRep.allievoId)||null,
              brani: brani,
              allStudents: _studBranoRep,
              lessons: _lessonsRep,
              onBack: undefined,
            }
            )
          ) : allievoPOV ? (
            React.createElement(AllievoBraniView, {
              allievo: allievoPOV,
              brani: brani,
              allStudents: _studBranoRep,
              lessons: _lessonsRep,
              onBack: ()=>setAllievoPOV(null), __self: this, __source: {fileName: _jsxFileName, lineNumber: 7744}}
            )
          ) : (
            React.createElement(React.Fragment, null
              /* ── PAGE HEADER ── */
              , React.createElement('div', { style: {background:`linear-gradient(135deg,${C.surface} 0%,${C.bg} 100%)`,
                borderBottom:`1px solid ${C.border}`,padding:"16px clamp(12px,3vw,20px)",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7752}}
                , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7754}}
                  , React.createElement('div', { style: {animation:"fadeUp .4s ease both",flex:"1 1 auto",minWidth:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7755}}
                    , React.createElement('h1', { style: {fontFamily:"'Oswald',sans-serif",fontSize:"clamp(20px,5vw,28px)",fontWeight:300,letterSpacing:"0.02em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7756}}
                      , React.createElement('span', { style: {fontWeight:600,color:C.gold}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7757}}, "Repertorio"), " musicale"
                    )
                    , React.createElement('p', { style: {fontSize:13,color:C.textMuted,marginTop:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7759}}, "Catalogo brani, assegnazioni allievi e storico lezioni"
                    )
                  )
                  , React.createElement('div', { style: {display:"flex",gap:8,animation:"fadeUp .4s ease .1s both",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7763}}
                    , [
                      {label:"Brani totali",  val:brani.length,                                    hex:C.gold},
                      {label:"Avanzati",      val:brani.filter(b=>b.difficulty==="Avanzato"||b.difficulty==="Professionale").length, hex:C.gold},
                      {label:"Lezioni totali",val:totLezioni,                                       hex:C.blue},
                    ].map(k=>(
                      React.createElement('div', { key: k.label, style: {padding:"8px 12px",background:C.surface,
                        border:`1px solid ${C.border}`,borderRadius:10,textAlign:"center",minWidth:60}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7770}}
                        , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:"clamp(18px,4vw,24px)",fontWeight:600,color:k.hex}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7772}}, k.val)
                        , React.createElement('div', { style: {fontSize:9,color:C.textDim,letterSpacing:"0.07em",textTransform:"uppercase",marginTop:2,whiteSpace:"nowrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7773}}, k.label)
                      )
                    ))
                  )
                )
              )

              /* ── BODY ── */
              , React.createElement('div', { style: {flex:1,padding:isMobile?"12px":"20px 24px",overflow:"auto",display:"flex",flexDirection:"column",gap:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7781}}

                /* Tabs + layout */
                , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7784}}
                  , React.createElement('div', { style: {display:"flex",gap:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7785}}
                    , [["catalogo","book","Catalogo brani"],["allievi","users","Per allievo"]].map(([v,ic,lb])=>(
                      React.createElement('button', { key: v, onClick: ()=>setTab(v),
                        style: {display:"flex",alignItems:"center",gap:7,padding:"8px 16px",borderRadius:8,
                          background:tab===v?C.goldBg:"none",border:`1px solid ${tab===v?C.goldDim:C.border}`,
                          cursor:"pointer",fontSize:13,color:tab===v?C.gold:C.textMuted,
                          fontFamily:"'Open Sans',sans-serif",transition:"all .15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7787}}
                        , React.createElement(Ic, { n: ic, size: 14, stroke: tab===v?C.gold:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7792}}), lb
                      )
                    ))
                  )
                  , tab==="catalogo"&&(
                    React.createElement('div', { style: {display:"flex",background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7797}}
                      , [["grid","grid2"],["list","list"]].map(([v,ic])=>(
                        React.createElement('button', { key: v, onClick: ()=>setLayout(v),
                          style: {padding:"7px 12px",display:"flex",alignItems:"center",gap:5,
                            background:layout===v?C.goldBg:"transparent",border:"none",cursor:"pointer",
                            color:layout===v?C.gold:C.textMuted,borderRight:`1px solid ${C.border}`,transition:"all .15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7799}}
                          , React.createElement(Ic, { n: ic, size: 14, stroke: layout===v?C.gold:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7803}})
                        )
                      ))
                    )
                  )
                )

                /* ── TAB CATALOGO ── */
                , tab==="catalogo"&&(
                  React.createElement(React.Fragment, null
                    /* Filtri */
                    , React.createElement('div', { style: {display:"flex",gap:10,flexWrap:"nowrap",alignItems:"center",overflowX:"auto",WebkitOverflowScrolling:"touch"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7814}}
                      , React.createElement('div', { style: {position:"relative",flex:"1 1 220px",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7815}}
                        , React.createElement('span', { style: {position:"absolute",left:11,top:"50%",transform:"translateY(-50%)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7816}}
                          , React.createElement(Ic, { n: "search", size: 14, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7817}})
                        )
                        , React.createElement('input', { value: search, onChange: e=>setSearch(e.target.value),
                          placeholder: "Cerca titolo, compositore, genere, tonalità..."   ,
                          style: {width:"100%",background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,
                            color:C.text,fontSize:13,padding:"9px 12px 9px 34px",fontFamily:"'Open Sans',sans-serif"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7819}})
                      )
                      , [
                        {val:fStrumento,set:setFStrumento,opts:tuttiStrumenti.map(s=>({id:s,label:s})),ph:"Strumento/Corso"},
                        {val:fTonalita,set:setFTonalita,opts:tutteTonalita.map(t=>({id:t,label:t})),ph:"Tonalità"},
                        {val:fGenere,set:setFGenere,opts:generiInUso.map(g=>({id:g.key,label:g.label+" ("+g.n+")"})),ph:"Genere"},
                        {val:fBambini,set:setFBambini,opts:[{id:"si",label:"🧒 Solo ragazzi"}],ph:"Ragazzi"},
                      ].map((f,i)=>(
                        React.createElement('select', { key: i, value: f.val, onChange: e=>f.set(e.target.value),
                          style: {background:C.surface,border:`1px solid ${f.val?C.goldDim:C.border}`,
                            borderRadius:8,color:f.val?C.gold:C.textMuted,fontSize:13,flexShrink:0,
                            padding:"9px 12px",fontFamily:"'Open Sans',sans-serif",appearance:"none",cursor:"pointer"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7829}}
                          , React.createElement('option', { value: "", __self: this, __source: {fileName: _jsxFileName, lineNumber: 7833}}, f.ph)
                          , f.opts.map(o=>React.createElement('option', { key: o.id, value: o.id, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7834}}, o.label))
                        )
                      ))
                      , (search||fStrumento||fTonalita||fBambini||fGenere)&&(
                        React.createElement(Btn, { small: true, variant: "ghost", onClick: ()=>{setSearch("");setFStrumento("");setFTonalita("");setFBambini("");setFGenere("");setFStato("");}, style:{flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7838}}
                          , React.createElement(Ic, { n: "x", size: 12, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7839}}), "Azzera"
                        )
                      )
                      , React.createElement('span', { style: {fontSize:12,color:C.textDim,marginLeft:"auto",flexShrink:0,whiteSpace:"nowrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7842}}, filtrati.length, " brani" )
                    )

                    /* ── GRID ── */
                    , layout==="grid"&&(
                      React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:24}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7847}}
                        /* Sezione individuale */
                        , filtrati.length>0&&(
                          React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 7850}}
                            , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7856}}
                              , filtrati.map((b,i)=>{
                                const primaTonalita = (b.versioni||[])[0]?.tonalita || '';
                                const nVersioni = (b.versioni||[]).length;
                                return(
                                  React.createElement('div', { key: b.id, className: "card-anim", onClick: ()=>{setSelBrano(b);setModal('view');},
                                    style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,
                                      padding:"15px 17px",cursor:"pointer",transition:"all .15s"},
                                    onMouseEnter: e=>{e.currentTarget.style.borderColor=C.gold+"50";e.currentTarget.style.background=C.surfaceHover;},
                                    onMouseLeave: e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.background=C.surface;}}
                                    , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8,marginBottom:8}}
                                      , React.createElement('div', { style: {flex:1,minWidth:0}}
                                        , React.createElement('div', { style: {fontSize:14,fontWeight:600,lineHeight:1.3,marginBottom:3,
                                          overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}, b.title)
                                        , React.createElement('div', { style: {fontSize:12,color:C.textMuted}}, b.composer)
                                      )
                                      , React.createElement(Ic, { n: "right", size: 14, stroke: C.textDim})
                                    )
                                    , React.createElement('div', { style: {display:"flex",gap:5,flexWrap:"wrap",alignItems:"center",marginBottom:8}}
                                      , React.createElement('span', { style: {fontSize:10,padding:"2px 7px",borderRadius:4,
                                          background:b.strumento?`${C.teal}18`:`${C.purple}18`,
                                          color:b.strumento?C.teal:C.purple,
                                          border:`1px solid ${b.strumento?C.tealBorder:C.purple+'40'}`}}
                                        , b.strumento ? b.strumento : '🎭 Ensemble')
                                      , b.bambini===true&&React.createElement('span', { title: "Brano per ragazzi", style: {fontSize:10,padding:"2px 7px",borderRadius:4,background:`${C.gold}18`,color:C.gold,border:`1px solid ${C.goldDim}`}}, '🧒 Ragazzi')
                                      , b.genere&&React.createElement('span', { style: {fontSize:10,padding:"2px 7px",borderRadius:4,background:C.bg,border:`1px solid ${C.border}`,color:C.textMuted}}, b.genere)
                                      , primaTonalita&&React.createElement('span', { style: {fontSize:10,padding:"2px 6px",borderRadius:4,border:`1px solid ${C.border}`,color:C.textMuted}}, primaTonalita)
                                      , nVersioni>1&&React.createElement('span', { style: {fontSize:10,padding:"2px 6px",borderRadius:4,background:C.bg,color:C.textDim,border:`1px solid ${C.border}`}}, nVersioni+' versioni')
                                    )
                                    , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"center",
                                      paddingTop:8,borderTop:`1px solid ${C.border}20`}}
                                      , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:5}}
                                        , React.createElement(Ic, { n: "users", size: 12, stroke: C.textDim})
                                        , React.createElement('span', { style: {fontSize:11,color:C.textDim}}, allieviCount(b.id), " alliev" , allieviCount(b.id)===1?"o":"i")
                                      )
                                      , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:5}}
                                        , React.createElement(Ic, { n: "calendar", size: 12, stroke: C.textDim})
                                        , React.createElement('span', { style: {fontSize:11,color:C.textDim}}, usageCount(b.id), " lezioni" )
                                      )
                                    )
                                  )
                                );
                              })
                            )
                          )
                        )


                        , filtrati.length===0&&(
                          React.createElement('div', { style: {textAlign:"center",padding:"48px 0",color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7946}}
                            , React.createElement(Ic, { n: "music", size: 32, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7947}})
                            , React.createElement('p', { style: {marginTop:12,fontSize:14}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7948}}, "Nessun brano trovato"  )
                          )
                        )
                      )
                    )

                    /* ── LIST ── */
                    , layout==="list"&&(
                      React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflowX:"auto",overflowY:"hidden",WebkitOverflowScrolling:"touch"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7956}}
                        , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"2.5fr 1fr 1.2fr 1fr 0.8fr 0.8fr auto",minWidth:520,
                          padding:"8px 20px",borderBottom:`1px solid ${C.border}`,background:C.bg}}
                          , ["Brano","Tipo","Strumento","Tonalità","Allievi","Lezioni",""].map(h=>(
                            React.createElement('div', { key: h, style: {fontSize:10,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase"}}, h)
                          ))
                        )
                        , filtrati.map((b,i)=>{
                          const primaTonalita = (b.versioni||[])[0]?.tonalita || '';
                          return(
                            React.createElement('div', { key: b.id, onClick: ()=>{setSelBrano(b);setModal('view');},
                              style: {display:"grid",gridTemplateColumns:"2.5fr 1fr 1.2fr 1fr 0.8fr 0.8fr auto",minWidth:520,
                                padding:"12px 20px",borderBottom:i<filtrati.length-1?`1px solid ${C.border}20`:"none",
                                alignItems:"center",cursor:"pointer",transition:"background .1s"},
                              onMouseEnter: e=>e.currentTarget.style.background=C.surfaceHover,
                              onMouseLeave: e=>e.currentTarget.style.background="transparent"}
                              , React.createElement('div', null
                                , React.createElement('div', { style: {fontSize:13,fontWeight:500}}, b.title, b.bambini===true&&React.createElement('span',{title:"Brano per ragazzi",style:{marginLeft:6}},'🧒'))
                                , React.createElement('div', { style: {fontSize:11,color:C.textMuted,marginTop:1}}, b.composer)
                              )
                              , React.createElement(TipoBadge, { tipo: b.tipo})
                              , React.createElement('span', { style: {fontSize:12,color:b.strumento?C.teal:C.purple}}, b.strumento||'🎭 Ensemble')
                              , React.createElement('span', { style: {fontSize:12,color:C.textMuted}}, primaTonalita||'—')
                              , React.createElement('span', { style: {fontSize:12,color:C.textMuted}}, allieviCount(b.id))
                              , React.createElement('span', { style: {fontSize:12,color:C.textMuted}}, usageCount(b.id))
                              , React.createElement(Ic, { n: "right", size: 14, stroke: C.textDim})
                            )
                          );
                        })
                      )
                    )
                  )
                )

                /* ── TAB ALLIEVI ── */
                , tab==="allievi"&&(
                  React.createElement(React.Fragment, null
                    /* Filtri — stessi della tab Catalogo, applicati agli allievi e al loro repertorio */
                    , React.createElement('div', { style: {display:"flex",gap:10,flexWrap:"nowrap",alignItems:"center",overflowX:"auto",WebkitOverflowScrolling:"touch",marginBottom:16}}
                      , React.createElement('div', { style: {position:"relative",flex:"1 1 220px",flexShrink:0}}
                        , React.createElement('span', { style: {position:"absolute",left:11,top:"50%",transform:"translateY(-50%)"}}
                          , React.createElement(Ic, { n: "search", size: 14, stroke: C.textDim})
                        )
                        , React.createElement('input', { value: search, onChange: e=>setSearch(e.target.value),
                          placeholder: "Cerca allievo, titolo, compositore, tonalità..."   ,
                          style: {width:"100%",background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,
                            color:C.text,fontSize:13,padding:"9px 12px 9px 34px",fontFamily:"'Open Sans',sans-serif"}})
                      )
                      , [
                        {val:fStrumento,set:setFStrumento,opts:tuttiStrumenti.map(s=>({id:s,label:s})),ph:"Strumento/Corso"},
                        {val:fTonalita,set:setFTonalita,opts:tutteTonalita.map(t=>({id:t,label:t})),ph:"Tonalità"},
                        {val:fStato,set:setFStato,opts:Object.entries(STATO_BRANO_CONFIG).map(([id,cfg])=>({id,label:cfg.icon+' '+cfg.label})),ph:"Stato"},
                      ].map((f,i)=>(
                        React.createElement('select', { key: i, value: f.val, onChange: e=>f.set(e.target.value),
                          style: {background:C.surface,border:`1px solid ${f.val?C.goldDim:C.border}`,
                            borderRadius:8,color:f.val?C.gold:C.textMuted,fontSize:13,flexShrink:0,
                            padding:"9px 12px",fontFamily:"'Open Sans',sans-serif",appearance:"none",cursor:"pointer"}}
                          , React.createElement('option', { value: "" }, f.ph)
                          , f.opts.map(o=>React.createElement('option', { key: o.id, value: o.id }, o.label))
                        )
                      ))
                      , (search||fStrumento||fTonalita||fStato)&&(
                        React.createElement(Btn, { small: true, variant: "ghost", onClick: ()=>{setSearch("");setFStrumento("");setFTonalita("");setFStato("");}, style:{flexShrink:0}}
                          , React.createElement(Ic, { n: "x", size: 12, stroke: C.textMuted}), "Azzera"
                        )
                      )
                      , React.createElement('span', { style: {fontSize:12,color:C.textDim,marginLeft:"auto",flexShrink:0,whiteSpace:"nowrap"}}, allieviFiltrati.length, " alliev", allieviFiltrati.length===1?'o':'i' )
                    )
                  , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 7994}}
                    , allieviFiltrati.map((a,i)=>{
                      const stuName=a.name||a.nome||"";
                      const suoiBrani=brani.filter(b=>(a.repertorio||[]).some(r=>r.id===b.id));
                      const totLez=suoiBrani.reduce((acc,b)=>acc+_lessonsRep.filter(l=>(l.repertorioIds||[]).includes(b.id)).length,0);
                      const ind=suoiBrani.length;
                      return(
                        React.createElement('div', { key: stuName, className: "card-anim", onClick: ()=>setAllievoPOV(stuName),
                          style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,
                            padding:"18px 18px",cursor:"pointer",transition:"all .15s"},
                          onMouseEnter: e=>{e.currentTarget.style.borderColor=C.gold+"50";e.currentTarget.style.background=C.surfaceHover;},
                          onMouseLeave: e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.background=C.surface;}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8001}}
                          , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:12,marginBottom:14}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8006}}
                            , React.createElement('div', { style: {width:44,height:44,borderRadius:"50%",background:`${C.gold}18`,
                              border:`2px solid ${C.goldDim}`,display:"flex",alignItems:"center",justifyContent:"center",
                              fontFamily:"'Oswald',sans-serif",fontSize:17,fontWeight:600,color:C.gold}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8007}}
                              , stuName.split(" ").map(p=>p[0]).join("").slice(0,2)
                            )
                            , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8012}}
                              , React.createElement('div', { style: {fontSize:13,fontWeight:600}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8013}}, stuName)
                              , React.createElement('div', { style: {fontSize:11,color:C.textMuted,marginTop:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8014}}, suoiBrani.length, " brani" )
                            )
                          )
                          , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,
                            borderTop:`1px solid ${C.border}`,paddingTop:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8017}}
                            , [{val:suoiBrani.length,label:"Brani",hex:C.gold},{val:totLez,label:"Lez.",hex:C.blue}].map(s=>(
                              React.createElement('div', { key: s.label, style: {textAlign:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8020}}
                                , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:20,fontWeight:600,color:s.hex}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8021}}, s.val)
                                , React.createElement('div', { style: {fontSize:9,color:C.textDim,letterSpacing:"0.07em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8022}}, s.label)
                              )
                            ))
                          )
                        )
                      );
                    })
                  )
                  )
                )
              )
            )
          )
        )

        /* drawer rimosso — brano aperto come modal */


        /* ── MODALI ── */
        , modal==="view"&&selBrano&&(
          React.createElement(Modal, { title: selBrano.title, onClose: closeModal, wide: true}
            , React.createElement('div',{style:{display:'flex',flexDirection:'column'}}
              /* Badges header */
              , React.createElement('div',{style:{padding:'4px 22px 14px',borderBottom:`1px solid ${C.border}`,display:'flex',gap:6,flexWrap:'wrap'}}
                , selBrano.bambini===true && React.createElement('span',{style:{fontSize:11,padding:'3px 10px',borderRadius:20,background:C.goldBg,color:C.gold,border:`1px solid ${C.goldDim}`}}, '🧒 Ragazzi')
                , selBrano.strumento && React.createElement('span',{style:{fontSize:11,padding:'3px 10px',borderRadius:20,background:`${C.teal}18`,color:C.teal,border:`1px solid ${C.tealBorder}`}}, '🎵 '+selBrano.strumento)
                , (selBrano.eventiIds||[]).length>0 && React.createElement('span',{style:{fontSize:11,padding:'3px 10px',borderRadius:20,background:C.goldBg,color:C.gold,border:`1px solid ${C.goldDim}`}}, '🎤 '+( selBrano.eventiIds||[]).length+' event'+(( selBrano.eventiIds||[]).length===1?'o':'i'))
                , (selBrano.versioni||[]).length>1 && React.createElement('span',{style:{fontSize:11,padding:'3px 10px',borderRadius:20,background:C.bg,color:C.textMuted,border:`1px solid ${C.border}`}}, (selBrano.versioni||[]).length+' versioni')
              )
              /* Versioni con toggle */
              , React.createElement('div',{style:{padding:'16px 22px',maxHeight:'65vh',overflowY:'auto',display:'flex',flexDirection:'column',gap:10}}
                , selBrano.note && React.createElement('div',{style:{fontSize:13,color:C.textMuted,fontStyle:'italic',marginBottom:4}},selBrano.note)
                /* [FM-FILE-UNIVERSALI] File validi per tutte le versioni — aggiungibili/rimovibili anche da qui */
                , ((selBrano.fileUniversali||[]).length>0 || ruoloRep!=="allievo") && React.createElement('div',{style:{border:`1px solid ${C.border}`,borderRadius:10,overflow:'hidden'}}
                    , React.createElement('div',{style:{padding:'10px 16px',background:C.bg,display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}
                        , React.createElement('span',{style:{fontWeight:600,fontSize:13}},'📎 File universali')
                        , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:12}}
                            , React.createElement('span',{style:{fontSize:11,color:C.textDim}},`${(selBrano.fileUniversali||[]).length} file · per tutte le versioni`)
                            , ruoloRep!=="allievo" && React.createElement('label',{style:{fontSize:12,fontWeight:600,color:fuBusy?C.textDim:C.blue,cursor:fuBusy?'not-allowed':'pointer'}}
                                , fuBusy ? '⏳ Attendi...' : '📎 Carica'
                                , React.createElement('input',{type:'file',multiple:true,disabled:fuBusy,style:{display:'none'},
                                    onChange:async e=>{ const fl=e.target.files; await caricaFileUniversali(fl); e.target.value=''; }})
                              )
                          )
                      )
                    , React.createElement('div',{style:{padding:'12px 16px',display:'flex',flexDirection:'column',gap:8}}
                        , (selBrano.fileUniversali||[]).length===0 && React.createElement('div',{style:{fontSize:12,color:C.textDim,fontStyle:'italic'}},'Nessun file universale. Usa "Carica" per aggiungere materiali comuni a tutte le versioni (qualsiasi formato).')
                        , (selBrano.fileUniversali||[]).map((fi,fii)=>React.createElement('div',{key:fi.id||fii,style:{display:'flex',alignItems:'center',gap:8}}
                            , React.createElement('a',{href:fi.fileUrl,target:'_blank',rel:'noopener noreferrer',style:{flex:1,minWidth:0,fontSize:12,color:C.text,display:'flex',alignItems:'center',gap:6,padding:'5px 8px',background:C.surface,borderRadius:6,border:`1px solid ${C.border}`}}
                                , React.createElement(Ic,{n:'paperclip',size:11,stroke:C.textMuted})
                                , React.createElement('span',{style:{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},fi.fileName)
                                , fi.size!=null && React.createElement('span',{style:{fontSize:10,color:C.textDim,flexShrink:0}},fmFmtFileSize(fi.size))
                              )
                            , ruoloRep!=="allievo" && React.createElement('button',{onClick:()=>rimuoviFileUniversale(fi),disabled:fuBusy,title:'Rimuovi file',style:{background:'none',border:'none',cursor:fuBusy?'not-allowed':'pointer',color:C.textMuted,padding:4}},'✕')
                          ))
                        , fuErr && React.createElement('div',{style:{padding:'7px 10px',borderRadius:6,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:11,color:C.red}},fuErr)
                      )
                  )
                /* [FM-BRANO-MANUALI] Manuali e libri collegati al brano (link alla pagina) */
                , (selBrano.manuali||[]).length>0 && React.createElement(BranoManualiLinks,{value:selBrano.manuali,titolo:'📖 Manuali e libri'})
                /* Lezioni & Allievi collegati — include sia gli allievi assegnati dal
                   modal del brano sia quelli collegati indirettamente tramite lezione */
                , (()=>{ const _allieviColl = allieviOfBrano(selBrano.id); const _nLez = usageCount(selBrano.id);
                    return (_allieviColl.length>0 || _nLez>0) && React.createElement('div',{style:{background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:'10px 14px',display:'flex',flexDirection:'column',gap:6}}
                      , React.createElement('div',{style:{fontSize:11,color:C.textMuted,letterSpacing:'0.05em',textTransform:'uppercase',fontWeight:600}}, 'Lezioni & allievi collegati')
                      , React.createElement('div',{style:{fontSize:12,color:C.textDim}}, _nLez, ' lezion', _nLez===1?'e':'i')
                      , _allieviColl.length>0 && React.createElement('div',{style:{display:'flex',flexWrap:'wrap',gap:5}},
                          _allieviColl.map((a,ai)=>React.createElement('span',{key:a.studentId||ai,style:{fontSize:11,padding:'3px 9px',borderRadius:20,background:`${C.teal}18`,color:C.teal,border:`1px solid ${C.tealBorder}`}},a.studentName))
                        )
                    );
                  })()
                , (selBrano.versioni||[]).map((v,idx)=>{
                    const fileCount=(v.spartiti||[]).length+(v.allegati||[]).length+(v.link||[]).length;
                    const label=[selBrano.title,v.strumento||selBrano.strumento,v.tonalita].filter(Boolean).join(' - ')||`Versione ${idx+1}`;
                    const _focus = focusVers!=null && focusVers===idx; // [FM-PREV-BRANO-LINK]
                    const _allV = fmAllieviVersioneBrano(selBrano, idx, _lessonsRep, _studBranoRepAll); // [FM-FIX-VERSIONE-CONCERTO] esplicit i + da lezione
                    return React.createElement('div',{key:idx,
                        ref: _focus ? (el=>{ if(el && !el.__fmScrolled){ el.__fmScrolled=true; setTimeout(()=>{ try{ el.scrollIntoView({behavior:'smooth',block:'center'}); }catch(e){} },80); } }) : undefined,
                        style:{border:_focus?`2px solid ${C.gold}`:`1px solid ${C.border}`,borderRadius:10,overflow:'hidden',boxShadow:_focus?`0 0 0 3px ${C.gold}22`:'none'}}
                      , React.createElement('div',{style:{padding:'12px 16px',background:C.bg,display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}
                        , React.createElement('span',{style:{fontWeight:600,fontSize:13,display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}},label
                            , _focus && React.createElement('span',{style:{fontSize:10,fontWeight:600,padding:'2px 8px',borderRadius:20,background:C.goldBg,color:C.gold,border:`1px solid ${C.goldDim}`,letterSpacing:'0.03em'}},'📍 Versione studiata a lezione'))
                        , React.createElement('div',{style:{display:'flex',gap:6,alignItems:'center'}}
                          , React.createElement('span',{style:{fontSize:11,color:C.textDim}},`${_allV.length} 👤 · ${fileCount} 📎`)
                        )
                      )
                      , React.createElement('div',{style:{padding:'12px 16px',display:'flex',flexDirection:'column',gap:8}}
                        , (v.link||[]).map((l,li)=>React.createElement('a',{key:li,href:l.url,target:'_blank',rel:'noopener noreferrer',style:{fontSize:12,color:C.blue,display:'flex',alignItems:'center',gap:6}},React.createElement(Ic,{n:'link',size:11,stroke:C.blue}),l.label||l.url))
                        , [...(v.spartiti||[]),...(v.allegati||[])].map((fi,fii)=>React.createElement('a',{key:fi.id||fii,href:fi.fileUrl,target:'_blank',rel:'noopener noreferrer',style:{fontSize:12,color:C.text,display:'flex',alignItems:'center',gap:6,padding:'5px 8px',background:C.surface,borderRadius:6,border:`1px solid ${C.border}`}},React.createElement(Ic,{n:'paperclip',size:11,stroke:C.textMuted}),fi.fileName))
                        , _allV.length>0 && React.createElement('div',{style:{display:'flex',flexWrap:'wrap',gap:5,marginTop:4}},
                            _allV.map(a=>React.createElement('span',{key:a.studentId,style:{fontSize:11,padding:'3px 9px',borderRadius:20,background:`${C.teal}18`,color:C.teal,border:`1px solid ${C.tealBorder}`}},a.studentName))
                          )
                      )
                    );
                  })
              )
              /* Footer */
              , ruoloRep!=="allievo" && React.createElement('div',{style:{padding:'14px 22px',borderTop:`1px solid ${C.border}`,display:'flex',justifyContent:'space-between'}}
                , React.createElement(Btn,{danger:true,onClick:()=>{setModal('confirm_delete');}},React.createElement(Ic,{n:'trash',size:13,stroke:C.red}),'Elimina')
                , React.createElement(Btn,{variant:'secondary',onClick:()=>setModal('edit')},React.createElement(Ic,{n:'edit',size:13,stroke:C.textMuted}),'Modifica')
              )
            )
          )
        )
        , modal==="add"&&(
          React.createElement(Modal, { title: "Nuovo brano" , onClose: closeModal, wide: true}
            , React.createElement(BranoForm, { onSave: aggiungiBrano, onClose: closeModal, students: _studBranoRep, concerti: _concertiRep, courses: _propStudentsRep?window.__FM_DATA__&&window.__FM_DATA__.courses||[]:[]})
          )
        )
        , modal==="edit"&&selBrano&&(
          React.createElement(Modal, { title: "Modifica brano" , onClose: ()=>{closeModal();_ritornaLezione();}, wide: true}
            , React.createElement(BranoForm, { initial: selBrano, onSave: modificaBrano, onClose: ()=>{closeModal();_ritornaLezione();}, students: _studBranoRep, concerti: _concertiRep, courses: window.__FM_DATA__&&window.__FM_DATA__.courses||[]})
          )
        )
        , modal==="confirm_delete"&&selBrano&&(
          React.createElement(ConfirmDel, {
            title: "Elimina brano" ,
            testo: `Eliminare "${selBrano.title}" dal catalogo? L'operazione è irreversibile.`,
            onConfirm: eliminaBrano,
            onClose: closeModal, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8058}}
          )
        )

        /* ── TOAST ── */
        , toast&&(
          React.createElement('div', { style: {position:"fixed",bottom:24,left:"50%",transform:"translateX(-50%)",zIndex:400,
            background:C.surface,border:`1px solid ${toast.hex}40`,borderLeft:`3px solid ${toast.hex}`,
            borderRadius:10,padding:"11px 18px",display:"flex",alignItems:"center",gap:10,
            animation:"fadeUp .25s ease",boxShadow:"0 8px 32px rgba(0,0,0,.5)",
            fontFamily:"'Open Sans',sans-serif",fontSize:13}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8068}}
            , React.createElement(Ic, { n: "check", size: 14, stroke: toast.hex, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8073}})
            , React.createElement('span', { style: {color:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8074}}, toast.msg)
          )
        )
      )
    );
};

// ════════════════════════════════════════════════════════════════════════════════
// CONCERTI & EVENTI
// ════════════════════════════════════════════════════════════════════════════════

const TIPI_EVENTO = [
  { id:"saggio",      label:"Saggio",         icon:"star2",   hex:C.gold,
    desc:"Esibizione degli allievi con brani del repertorio studiato. Partecipazione obbligatoria." },
  { id:"concerto",    label:"Concerto",        icon:"mic",     hex:C.purple,
    desc:"Concerto pubblico con allievi avanzati e docenti. Biglietteria opzionale." },
  { id:"workshop",    label:"Workshop",        icon:"group",   hex:C.teal,
    desc:"Workshop intensivo. Partecipazione facoltativa per gli allievi della scuola." },
  { id:"masterclass", label:"Masterclass",     icon:"user",    hex:C.blue,
    desc:"Con artista ospite. Aperta anche a studenti esterni. Biglietteria opzionale." },
  { id:"pubblico",    label:"Evento pubblico", icon:"bell",    hex:C.green,
    desc:"Rassegna, festival o evento aperto. Partecipazione facoltativa." },
];

const STATI_EVENTO = ["programmato","in corso","completato","annullato"];

const statoEvColor = st => ({
  programmato:{ fg:C.blue,   bg:C.blueBg,   bd:C.blueBorder  },
  completato: { fg:C.green,  bg:C.greenBg,  bd:C.greenBorder },
  annullato:  { fg:C.red,    bg:C.redBg,    bd:C.redBorder   },
  "in corso": { fg:C.gold,   bg:C.goldBg,   bd:C.goldDim     },
}[st] || { fg:C.textMuted, bg:C.surface, bd:C.border });

const tipoEv = id => TIPI_EVENTO.find(t=>t.id===id)||TIPI_EVENTO[0];

const INIT_CONCERTI = [
  {
    id:"ev1", tipo:"saggio", titolo:"Saggio di Fine Anno 2025/2026",
    data:"2026-06-15", ora:"17:00", luogo:"Aula Magna", capienza:150,
    biglietto:true, prezzoBiglietto:10, stato:"programmato",
    descrizione:"Esibizione annuale di tutti gli allievi con i brani studiati durante l'anno.",
    note:"Rinfresco post-saggio nel cortile.",
    partecipanti:[
      {studentId:1, studentName:"Sofia Marchetti", brani:["Notturno Op.9 n.2 – Chopin","Invenzione n.1 – Bach"]},
      {studentId:2, studentName:"Luca Ferrara",    brani:["Romanza senza parole – Mendelssohn"]},
      {studentId:3, studentName:"Emma Conti",      brani:["Gavotte – Gossec","Minuetto – Boccherini"]},
      {studentId:4, studentName:"Marco Ricci",     brani:["Solo batteria – Red Hot Chili Peppers"]},
      {studentId:5, studentName:"Giulia Romano",   brani:["Syrinx – Debussy"]},
    ],
    prenotazioni:[
      {id:"pr1",nome:"Anna Bianchi",  email:"anna.b@email.it", telefono:"333 1111111",posti:2,stato:"confermata",dataPren:"2026-05-10",pagato:true},
      {id:"pr2",nome:"Carlo Verdi",   email:"carlo.v@email.it",telefono:"333 2222222",posti:3,stato:"confermata",dataPren:"2026-05-12",pagato:true},
      {id:"pr3",nome:"Maria Russo",   email:"maria.r@email.it",telefono:"333 3333333",posti:2,stato:"confermata",dataPren:"2026-05-15",pagato:false},
      {id:"pr4",nome:"Giuseppe Conti",email:"g.conti@email.it",telefono:"333 4444444",posti:4,stato:"confermata",dataPren:"2026-05-20",pagato:true},
      {id:"pr5",nome:"Laura Esposito",email:"l.esp@email.it",  telefono:"333 5555555",posti:1,stato:"annullata", dataPren:"2026-05-21",pagato:false},
    ],
  },
  {
    id:"ev2", tipo:"masterclass", titolo:"Masterclass Pianoforte – Marco Bargagna",
    data:"2026-04-12", ora:"10:00", luogo:"Sala B", capienza:30,
    biglietto:true, prezzoBiglietto:25, stato:"completato",
    descrizione:"Masterclass aperta anche a studenti esterni.",
    note:"Presenti 18 partecipanti. Grande successo.",
    partecipanti:[{studentId:1,studentName:"Sofia Marchetti",brani:["Notturno Op.9 n.2 – Chopin"]}],
    prenotazioni:[
      {id:"pr6",nome:"Elena Ferretti",email:"e.ferretti@email.it",telefono:"333 6666666",posti:1,stato:"confermata",dataPren:"2026-03-20",pagato:true},
      {id:"pr7",nome:"Paolo Martini", email:"p.martini@email.it", telefono:"333 7777777",posti:1,stato:"confermata",dataPren:"2026-03-22",pagato:true},
      {id:"pr8",nome:"Sara Colombo",  email:"s.colombo@email.it", telefono:"333 8888888",posti:1,stato:"confermata",dataPren:"2026-03-25",pagato:true},
    ],
  },
  {
    id:"ev3", tipo:"workshop", titolo:"Workshop: Improvvisazione Jazz",
    data:"2026-05-08", ora:"14:30", luogo:"Sala Prove", capienza:20,
    biglietto:false, prezzoBiglietto:0, stato:"programmato",
    descrizione:"Workshop gratuito di introduzione all'improvvisazione jazz.",
    note:"", partecipanti:[
      {studentId:2,studentName:"Luca Ferrara",brani:[]},
      {studentId:4,studentName:"Marco Ricci",  brani:[]},
    ], prenotazioni:[],
  },
  {
    id:"ev4", tipo:"concerto", titolo:"Concerto di Natale 2025",
    data:"2025-12-21", ora:"18:00", luogo:"Piazza del Comune", capienza:500,
    biglietto:false, prezzoBiglietto:0, stato:"completato",
    descrizione:"Concerto natalizio all'aperto con docenti e allievi avanzati.",
    note:"Stima pubblico: ~200 persone.",
    partecipanti:[
      {studentId:1,studentName:"Sofia Marchetti",brani:["White Christmas","O Holy Night"]},
      {studentId:3,studentName:"Emma Conti",      brani:["Noel"]},
      {studentId:5,studentName:"Giulia Romano",   brani:["Adeste Fideles"]},
    ],
    prenotazioni:[],
  },
];

// ─── TOGGLE COMPONENT ─────────────────────────────────────────────────────────


// ─── FORM PRENOTAZIONE ────────────────────────────────────────────────────────
const PrenotazioneForm = ({ evento, students:psStudents, docenti:psDocenti, initial, onSave, onClose }) => {
  const stuList = psStudents || [];
  const docList = psDocenti || [];
  const def = initial || {id:"",nome:"",email:"",telefono:"",posti:1,stato:"confermata",dataPren:new Date().toISOString().split("T")[0],pagato:false,categoria:"pubblico",studentId:"",docenteId:"",sconto:0};
  const [f,setF] = useState(def);
  const set = (k,v) => setF(p=>({...p,[k]:v}));
  const postiGia = evento.prenotazioni
    .filter(p=>p.stato==="confermata"&&p.id!==(_optionalChain([initial, 'optionalAccess', _75 => _75.id])||""))
    .reduce((t,p)=>t+p.posti,0);
  const postiLib = Math.max(0, evento.capienza - postiGia);
  const importoLordo = f.posti*(evento.prezzoBiglietto||0);
  const importo  = Math.max(0, importoLordo - (parseFloat(f.sconto)||0));

  // Quando si seleziona un allievo/docente dal menu, precompila automaticamente il nome
  const handleSelectPersona = (id, tipo) => {
    if (tipo === 'allievo') {
      const stu = stuList.find(s=>String(s.id)===String(id));
      setF(p=>({...p, studentId:id, docenteId:'', nome: stu?(stu.name||stu.nome):p.nome}));
    } else if (tipo === 'docente') {
      const doc = docList.find(d=>String(d.id)===String(id));
      setF(p=>({...p, docenteId:id, studentId:'', nome: doc?doc.nome:p.nome}));
    }
  };

  return (
    React.createElement(React.Fragment, null
      , React.createElement('div', { style: {padding:"20px 24px",display:"flex",flexDirection:"column",gap:14,overflow:"auto"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8184}}

        /* Categoria prenotazione */
        , React.createElement('div', null
          , React.createElement('label', {style:{fontSize:11,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.07em",display:"block",marginBottom:6}}, "Categoria biglietto")
          , React.createElement('div', {style:{display:"flex",gap:6,flexWrap:"wrap"}}
            , [{id:"pubblico",label:"🎫 Pubblico esterno"},{id:"allievo",label:"🎓 Allievo"},{id:"docente",label:"👤 Docente"}].map(c => {
                const sel = f.categoria === c.id;
                return React.createElement('button', {key:c.id, onClick:()=>set("categoria",c.id),
                  style:{padding:"6px 14px",borderRadius:20,border:`1px solid ${sel?C.gold:C.border}`,
                    background:sel?C.goldBg:C.bg,color:sel?C.gold:C.textMuted,cursor:"pointer",
                    fontSize:12,fontWeight:sel?700:400,fontFamily:"'Open Sans',sans-serif"}}, c.label);
              })
          )
        )

        /* Selettore allievo o docente, se categoria lo richiede */
        , f.categoria === "allievo" && React.createElement('div', null
            , React.createElement('label', {style:{fontSize:11,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.07em",display:"block",marginBottom:4}}, "Seleziona allievo")
            , React.createElement('select', {value:f.studentId, onChange:e=>handleSelectPersona(e.target.value,'allievo'),
                style:{width:"100%",padding:"9px 12px",borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif"}}
              , React.createElement('option',{value:""},"-- Seleziona --")
              , stuList.slice().sort((a,b)=>(a.name||a.nome||"").localeCompare(b.name||b.nome||"")).map(s=>
                  React.createElement('option',{key:s.id,value:s.id}, s.name||s.nome)
                )
            )
          )
        , f.categoria === "docente" && React.createElement('div', null
            , React.createElement('label', {style:{fontSize:11,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.07em",display:"block",marginBottom:4}}, "Seleziona docente")
            , React.createElement('select', {value:f.docenteId, onChange:e=>handleSelectPersona(e.target.value,'docente'),
                style:{width:"100%",padding:"9px 12px",borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif"}}
              , React.createElement('option',{value:""},"-- Seleziona --")
              , docList.slice().sort((a,b)=>(a.nome||"").localeCompare(b.nome||"")).map(d=>
                  React.createElement('option',{key:d.id,value:d.id}, d.nome)
                )
            )
          )

        , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8185}}
          , React.createElement(Input, { label: "Nome *" , value: f.nome, onChange: e=>set("nome",e.target.value), placeholder: "Nome e cognome"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 8186}})
          , React.createElement(Input, { label: "Email", type: "email", value: f.email, onChange: e=>set("email",e.target.value), placeholder: "email@esempio.it", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8187}})
          , React.createElement(Input, { label: "Telefono", value: f.telefono, onChange: e=>set("telefono",e.target.value), placeholder: "333 0000000" , __self: this, __source: {fileName: _jsxFileName, lineNumber: 8188}})
          , React.createElement(Input, { label: `Posti (max ${postiLib})`, type: "number", value: f.posti,
            onChange: e=>set("posti",Math.min(postiLib,Math.max(1,+e.target.value))), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8189}})
          , React.createElement(Sel, { label: "Stato", value: f.stato, onChange: e=>set("stato",e.target.value), options: ["confermata","in attesa","annullata"], __self: this, __source: {fileName: _jsxFileName, lineNumber: 8191}})
          , React.createElement(Sel, { label: "Pagamento", value: f.pagato?"pagato":"da pagare", onChange: e=>set("pagato",e.target.value==="pagato"), options: ["pagato","da pagare"], __self: this, __source: {fileName: _jsxFileName, lineNumber: 8192}})
          , evento.biglietto && React.createElement(Input, { label: "Sconto (€)", type: "number", value: f.sconto||0,
              onChange: e=>set("sconto", Math.max(0, parseFloat(e.target.value)||0)), placeholder: "0.00" })
        )
        , evento.biglietto && (
          React.createElement('div', { style: {background:C.goldBg,border:`1px solid ${C.goldDim}`,borderRadius:8,padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8195}}
            , React.createElement('span', { style: {fontSize:12,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8196}}
              , "Importo da riscuotere", (parseFloat(f.sconto)||0)>0 && React.createElement('span',{style:{display:"block",fontSize:10,color:C.textDim}}, `€${importoLordo.toFixed(2)} − €${(parseFloat(f.sconto)||0).toFixed(2)} sconto`)
            )
            , React.createElement('span', { style: {fontFamily:"'Oswald',sans-serif",fontSize:22,fontWeight:600,color:C.gold}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8197}}, "€ " , importo.toFixed(2))
          )
        )
      )
      , React.createElement('div', { style: {padding:"14px 24px",borderTop:`1px solid ${C.border}`,position:"sticky",bottom:0,background:C.surface,zIndex:2,paddingBottom:(window.__IS_PWA__||window.matchMedia('(display-mode:standalone)').matches||window.innerWidth<=768)?"calc(env(safe-area-inset-bottom,0px) + 64px)":"env(safe-area-inset-bottom,12px)",display:"flex",justifyContent:"flex-end",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8201}}
        , React.createElement(Btn, { variant: "secondary", onClick: onClose, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8202}}, "Annulla")
        , React.createElement(Btn, { onClick: ()=>{if(!f.nome.trim())return alert("Nome obbligatorio");onSave({...f,id:f.id||uid()});}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8203}}
          , React.createElement(Ic, { n: "check", size: 14, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8204}}), _optionalChain([initial, 'optionalAccess', _76 => _76.id])?"Salva":"Aggiungi"
        )
      )
    )
  );
};

// ─── FORM EVENTO ──────────────────────────────────────────────────────────────
// [FM-PROGRAMMA-AUTO] Allievi collegati a un brano (per l'inserimento automatico nel programma di un concerto):
// assegnati nelle versioni del brano, con il brano nel repertorio della lezione, o con il brano nel proprio repertorio.
// Vengono tenuti solo gli allievi presenti nell'elenco `students` (attivi), senza duplicati.
function fmAllieviCollegatiBrano(brano, students, lessons) {
  const out = [], visti = new Set();
  const lista = students || [];
  const nome = s => (s.name || s.nome || '');
  const push = (sid, sname) => {
    let st = sid != null ? lista.find(s => String(s.id) === String(sid)) : null;
    if (!st && sname) { const n = String(sname).toLowerCase().trim(); st = lista.find(s => nome(s).toLowerCase().trim() === n); }
    if (!st || visti.has(String(st.id))) return;
    visti.add(String(st.id));
    out.push({ studentId: st.id, studentName: nome(st) });
  };
  (brano.versioni || []).forEach(v => (v.allievi || []).forEach(a => push(a.studentId, a.studentName)));
  (lessons || []).forEach(l => { if ((l.repertorioIds || []).includes(brano.id)) push(l.studentId, l.student); });
  lista.forEach(s => { if ((s.repertorio || []).some(r => r.id === brano.id || (brano.title && r.titolo === brano.title))) push(s.id, nome(s)); });
  return out;
}

// [FM-FIX-VERSIONE-CONCERTO] Allievi della SOLA versione scelta di un brano (mai quelli di altre versioni).
// Un allievo appartiene a una versione in due modi, entrambi validi:
//  1) assegnato esplicitamente nel modal del brano (versione.allievi);
//  2) il brano gli è stato assegnato in una LEZIONE (modal lezione) scegliendo proprio quella versione
//     (lezione.repertorioIds + lezione.repertorioVersioni[branoId]). Così il numero di allievi della versione
//     e i partecipanti passati al concerto coincidono con quelli che vedi nel brano.
function fmAllieviVersioneBrano(brano, vIdx, lessons, students) {
  const out = [], visti = new Set();
  if (!brano) return out;
  const vs = brano.versioni || [];
  const push = (sid, sname) => { const k = String(sid); if (visti.has(k)) return; visti.add(k); out.push({ studentId: sid, studentName: sname || '' }); };
  // 1) assegnazione esplicita alla versione
  const v = vs[vIdx];
  ((v && v.allievi) || []).forEach(a => { if (a && a.studentId != null) push(a.studentId, a.studentName); });
  // 2) assegnazione da lezione con QUESTA versione
  const lista = students || [];
  const nome = s => (s.name || s.nome || '');
  const norm = x => String(x || '').toLowerCase().trim();
  (lessons || []).forEach(l => {
    if (!l || !(l.repertorioIds || []).some(x => String(x) === String(brano.id))) return;
    const lv = (l.repertorioVersioni || {})[brano.id];
    const lvIdx = (lv != null && lv !== '') ? Number(lv) : (vs.length <= 1 ? 0 : null); // versione non indicata e brano con più versioni: ambiguo → escluso
    if (lvIdx == null || lvIdx !== Number(vIdx)) return;
    let studs = [];
    if (Array.isArray(l.students) && l.students.length > 0) {
      studs = l.students.filter(x => x && x.id != null).map(x => ({ id: x.id, name: x.name || x.nome || '' }));
    } else {
      let st = (l.studentId != null && l.studentId !== '') ? lista.find(x => String(x.id) === String(l.studentId)) : null;
      if (!st && l.student) st = lista.find(x => norm(nome(x)) === norm(l.student));
      if (st) studs = [{ id: st.id, name: nome(st) }];
      else if (lista.length === 0 && l.studentId != null && l.studentId !== '') studs = [{ id: l.studentId, name: l.student || '' }];
    }
    studs.forEach(x => push(x.id, x.name));
  });
  return out;
}
// versione di default per un brano: la prima che ha almeno un allievo (esplicito o da lezione), altrimenti la prima
function fmVersioneDefaultBrano(brano, lessons, students) {
  const vs = (brano && brano.versioni) || [];
  const i = vs.findIndex((v, idx) => fmAllieviVersioneBrano(brano, idx, lessons, students).length > 0);
  return i >= 0 ? i : 0;
}

const EventoForm = ({ initial, students, brani:_braniEv, docenti:_docentiEv, courses:_coursesEv, onSave, onClose }) => {
  const braniEv = _braniEv || [];
  // [FM-ESECUTORE-STRUMENTO] strumenti (corsi individuali) tra cui scegliere per chi suona uno strumento diverso da quello che studia
  const coursesEv = (_coursesEv && _coursesEv.length) ? _coursesEv : ((window.__FM_DATA__ && window.__FM_DATA__.courses) || []);
  const strumentiTutti = [...new Set(coursesEv.filter(c => (c.type||c.tipo) !== 'collettivo').map(c => c.name||c.nome).filter(Boolean))];
  const strumentiAllievo = sid => { const st = (students||[]).find(x => String(x.id) === String(sid)); return st ? [st.instrument||st.corso, ...(st.extraInstruments||[])].filter(Boolean) : []; };
  const docentiEv = (_docentiEv && _docentiEv.length) ? _docentiEv : (window.__docenti__ || []); // [FM-PROGRAMMA-AUTO] docenti aggiungibili come esecutori
  const def = initial || {id:"",tipo:"saggio",titolo:"",data:"",ora:"",luogo:"",capienza:100,
    biglietto:false,prezzoBiglietto:0,stato:"programmato",descrizione:"",note:"",programma:[],partecipanti:[],prenotazioni:[]};
  const [f,setF] = useState(()=>({...def, titolo: def.titolo||'', programma:(def.programma||[]).map((p,i)=>p.id?p:{...p,id:'pb'+Date.now()+'_'+i}), partecipanti:def.partecipanti||[]}));
  const set = (k,v) => setF(p=>({...p,[k]:v}));
  const tp  = tipoEv(f.tipo);
  const hasProgramma  = ["saggio","concerto","pubblico"].includes(f.tipo);
  const hasPartFacolt = ["workshop","masterclass"].includes(f.tipo);

  const _lezEv = (window.__FM_DATA__&&window.__FM_DATA__.lessons)||[]; // [FM-FIX-VERSIONE-CONCERTO] lezioni: servono per sapere gli allievi di ogni versione
  const addBranoProg = (bid) => {
    if(!bid) return;
    const b = braniEv.find(x=>x.id===bid);
    if(!b) return;
    // [FM-FIX-VERSIONE-CONCERTO] entrano SOLO gli allievi della versione scelta (default: prima versione con allievi); rimovibili, altri aggiungibili a mano
    const vIdx = fmVersioneDefaultBrano(b, _lezEv, students);
    // [FM-BRANI-RIPETUTI] il brano può ripetersi: nella nuova esecuzione non si ripropongono gli allievi già nelle altre
    const giaDentro = new Set((f.programma||[]).filter(p=>p.branoId===bid).flatMap(p=>(p.allievi||[]).map(a=>String(a.studentId))));
    const auto = fmAllieviVersioneBrano(b, vIdx, _lezEv, students).filter(a=>!giaDentro.has(String(a.studentId)));
    set("programma", [...(f.programma||[]), {id:"pb"+Date.now()+"_"+Math.random().toString(36).slice(2,6),branoId:bid,branoTitle:b.title||"",composer:b.composer||"",versioneIdx:vIdx,allievi:auto,docenti:[]}]);
  };
  // [FM-FIX-VERSIONE-CONCERTO] cambio versione di un brano già nel programma: gli allievi diventano quelli della nuova versione (i docenti restano)
  const cambiaVersioneProg = (pid, vIdx) => {
    const voce = (f.programma||[]).find(p=>p.id===pid); if(!voce) return;
    const b = braniEv.find(x=>x.id===voce.branoId); if(!b) return;
    set("programma",(f.programma||[]).map(p=>p.id!==pid ? p : {...p, versioneIdx:vIdx, allievi:fmAllieviVersioneBrano(b,vIdx,_lezEv,students)}));
  };
  const remBranoProg = (pid) => set("programma",(f.programma||[]).filter(p=>p.id!==pid));
  const toggleAllievoBrano = (pid,sid,sname) => {
    set("programma",(f.programma||[]).map(p=>{
      if(p.id!==pid) return p;
      const has=(p.allievi||[]).find(a=>a.studentId===sid);
      if (has) return {...p, allievi:p.allievi.filter(a=>a.studentId!==sid)};
      // [FM-ESECUTORE-RUOLO] una persona è docente O partecipante in un brano: se era già inserita come docente (stesso nome) passa ad allievo
      const kn = fmPNorm(sname);
      return {...p, allievi:[...(p.allievi||[]),{studentId:sid,studentName:sname}], docenti:(p.docenti||[]).filter(d=>fmPNorm(d.docenteName)!==kn)};
    }));
  };
  // [FM-ESECUTORE-STRUMENTO] strumento con cui l'allievo suona QUESTO brano ('' = quello che studia)
  const setStrumentoAllievoBrano = (pid,sid,strumento) => {
    set("programma",(f.programma||[]).map(p=>p.id!==pid ? p : {...p, allievi:(p.allievi||[]).map(a=>{
      if(String(a.studentId)!==String(sid)) return a;
      if(strumento) return {...a, strumento};
      const {strumento:_x, ...resto} = a; return resto;
    })}));
  };
  const toggleDocenteBrano = (pid,did,dname) => {
    set("programma",(f.programma||[]).map(p=>{
      if(p.id!==pid) return p;
      const cur=p.docenti||[]; const has=cur.some(d=>String(d.docenteId)===String(did));
      if (has) return {...p, docenti:cur.filter(d=>String(d.docenteId)!==String(did))};
      // [FM-ESECUTORE-RUOLO] se era già inserito come partecipante (stesso nome) passa a docente convocato
      const kn = fmPNorm(dname);
      return {...p, docenti:[...cur,{docenteId:did,docenteName:dname}], allievi:(p.allievi||[]).filter(a=>fmPNorm(a.studentName)!==kn)};
    }));
  };
  const moveBrano = (idx,dir) => {
    const prog=[...(f.programma||[])]; const ni=idx+dir;
    if(ni<0||ni>=prog.length) return;
    [prog[idx],prog[ni]]=[prog[ni],prog[idx]]; set("programma",prog);
  };
  const addPart = sid => {
    if((f.partecipanti||[]).find(p=>p.studentId===sid)) return;
    const st=students.find(s=>s.id===sid); if(!st) return;
    set("partecipanti",[...(f.partecipanti||[]),{studentId:sid,studentName:st.name}]);
  };
  const remPart = sid => set("partecipanti",(f.partecipanti||[]).filter(p=>p.studentId!==sid));

  return (
    React.createElement(React.Fragment, null
      , React.createElement('div', { style: {flex:1,overflow:"auto",padding:"20px 24px",display:"flex",flexDirection:"column",gap:18}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8246}}

        /* Tipo */
        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8249}}
          , React.createElement('label', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase",display:"block",marginBottom:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8250}}, "Tipo evento" )
          , React.createElement('div', { style: {display:"flex",flexWrap:"wrap",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8251}}
            , TIPI_EVENTO.map(t=>(
              React.createElement('button', { key: t.id, onClick: ()=>set("tipo",t.id),
                style: {padding:"7px 14px",borderRadius:20,border:"2px solid "+(f.tipo===t.id?t.hex:C.border),
                  background:f.tipo===t.id?(t.hex+"15"):"transparent",color:f.tipo===t.id?t.hex:C.textMuted,
                  cursor:"pointer",fontSize:12,fontFamily:"'Open Sans',sans-serif",
                  display:"flex",alignItems:"center",gap:6,transition:"all 0.15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8253}}
                , React.createElement(Ic, { n: t.icon, size: 12, stroke: f.tipo===t.id?t.hex:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8258}}), t.label
              )
            ))
          )
          , React.createElement('p', { style: {fontSize:11,color:C.textDim,marginTop:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8262}}, tp.desc)
        )

        /* Campi base */
        , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8266}}
          , React.createElement(Input, { label: "Titolo *" , value: f.titolo, onChange: e=>set("titolo",e.target.value), placeholder: "Es. Saggio di Fine Anno"    , __self: this, __source: {fileName: _jsxFileName, lineNumber: 8267}})
          , React.createElement(Sel, { label: "Stato", value: f.stato, onChange: e=>set("stato",e.target.value), options: STATI_EVENTO, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8268}})
          , React.createElement(Input, { label: "Data *" , type: "date", value: f.data, onChange: e=>set("data",e.target.value), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8269}})
          , React.createElement(Input, { label: "Ora", type: "time", value: f.ora, onChange: e=>set("ora",e.target.value), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8270}})
          , React.createElement(Input, { label: "Luogo", value: f.luogo, onChange: e=>set("luogo",e.target.value), placeholder: "Es. Aula Magna"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 8271}})
          , React.createElement(Input, { label: "Capienza max" , type: "number", value: f.capienza, onChange: e=>set("capienza",+e.target.value), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8272}})
        )
        , React.createElement(Textarea, { label: "Descrizione", value: f.descrizione, onChange: e=>set("descrizione",e.target.value), placeholder: "Descrizione pubblica dell'evento..."  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 8274}})

        /* Biglietto */
        , React.createElement('div', { style: {background:C.surface,border:"1px solid "+C.border,borderRadius:10,padding:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8277}}
          , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:12,marginBottom:f.biglietto?12:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8278}}
            , React.createElement(Toggle, { checked: f.biglietto, onChange: v=>set("biglietto",v), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8279}})
            , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8280}}
              , React.createElement('div', { style: {fontSize:13,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8281}}, "Evento a biglietto"  )
              , React.createElement('div', { style: {fontSize:11,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8282}}, "Abilita la gestione prenotazioni e biglietteria"     )
            )
          )
          , f.biglietto && (
            React.createElement('div', { style: {paddingLeft:50}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8286}}
              , React.createElement(Input, { label: "Prezzo biglietto (euro)"  , type: "number", value: f.prezzoBiglietto, onChange: e=>set("prezzoBiglietto",+e.target.value), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8287}})
            )
          )
        )

        /* ── PROGRAMMA (saggio/concerto/pubblico) ── */
        , hasProgramma && React.createElement('div', null
          , React.createElement('label', { style:{fontSize:11,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase",display:"block",marginBottom:10} }, "Programma — brani da eseguire")
          , React.createElement('select', { value:"", onChange:e=>addBranoProg(e.target.value),
              style:{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,
                color:C.textMuted,fontSize:13,padding:"10px 14px",fontFamily:"'Open Sans',sans-serif",appearance:"none",cursor:"pointer",marginBottom:12} }
            , React.createElement('option', {value:""}, braniEv.length===0?"Nessun brano nel catalogo":"+ Seleziona brano da aggiungere...")
            , braniEv.map(b=>{
                const n = (f.programma||[]).filter(p=>p.branoId===b.id).length;
                return React.createElement('option', {key:b.id,value:b.id}, b.title, b.composer?` — ${b.composer}`:"", n?`  (già in programma ×${n})`:"");
              }
              )
          )
          , (f.programma||[]).length===0 && React.createElement('div', {style:{textAlign:"center",padding:"16px 0",color:C.textDim,fontSize:12,border:"1px dashed "+C.border,borderRadius:8}}, "Nessun brano selezionato")
          , (f.programma||[]).map((prog,pidx)=>
            React.createElement('div', {key:prog.id, style:{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 14px",marginBottom:8}}
              , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:8,marginBottom:8}}
                , React.createElement('div', {style:{width:24,height:24,borderRadius:4,background:C.goldBg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:C.gold,flexShrink:0}}, pidx+1)
                , React.createElement('div', {style:{flex:1,minWidth:0}}
                  , React.createElement('div', {style:{fontSize:13,fontWeight:600}}, prog.branoTitle)
                  , prog.composer && React.createElement('div', {style:{fontSize:11,color:C.textMuted}}, prog.composer)
                  /* [FM-FIX-VERSIONE-CONCERTO] scelta della versione del brano (solo se il brano ne ha più di una) */
                  , (() => {
                      const bC = braniEv.find(b=>b.id===prog.branoId); const vsC = (bC&&bC.versioni)||[];
                      if (vsC.length<2) return null;
                      const vCur = (prog.versioneIdx!=null && vsC[prog.versioneIdx]) ? prog.versioneIdx : fmVersioneDefaultBrano(bC,_lezEv,students);
                      return React.createElement('select', {value:vCur, onChange:e=>cambiaVersioneProg(prog.id, parseInt(e.target.value)||0),
                          style:{marginTop:4,fontSize:11,padding:'3px 6px',borderRadius:6,border:`1px solid ${C.border}`,background:C.surface,color:C.text,maxWidth:'100%'}}
                        , vsC.map((v,vi)=>React.createElement('option',{key:vi,value:vi},
                            ([v.strumento||bC.strumento, v.tonalita].filter(Boolean).join(' - ')||('Versione '+(vi+1))) + ' (' + fmAllieviVersioneBrano(bC,vi,_lezEv,students).length + ' allievi)'))
                      );
                    })()
                )

                , React.createElement('button', {onClick:()=>remBranoProg(prog.id),style:{background:"none",border:"none",cursor:"pointer",color:C.textDim,padding:4,display:"flex"},onMouseEnter:e=>e.currentTarget.style.color=C.red,onMouseLeave:e=>e.currentTarget.style.color=C.textDim}
                  , React.createElement(Ic,{n:"x",size:12,stroke:"currentColor"})
                )
              )
              , React.createElement('div', {style:{paddingLeft:32}}
                , (() => {
                  // [FM-PROGRAMMA-AUTO] esecutori = allievi (inseriti in automatico dal brano) + docenti, tutti rimovibili
                  const selAl = prog.allievi||[]; const selDoc = prog.docenti||[];
                  const branoCat = braniEv.find(b=>b.id===prog.branoId) || {id:prog.branoId,title:prog.branoTitle,versioni:[]};
                  // [FM-FIX-VERSIONE-CONCERTO] i "collegati" suggeriti sono solo gli allievi della versione scelta
                  const _vSelProg = (prog.versioneIdx!=null && (branoCat.versioni||[])[prog.versioneIdx]) ? prog.versioneIdx : fmVersioneDefaultBrano(branoCat,_lezEv,students);
                  const collegati = fmAllieviVersioneBrano(branoCat, _vSelProg, _lezEv, students);
                  const nonInclusi = collegati.filter(c=>!selAl.some(a=>String(a.studentId)===String(c.studentId)));
                  const chip = (key,label,hex,onRem) => React.createElement('span', {key, style:{display:"inline-flex",alignItems:"center",gap:6,padding:"3px 6px 3px 10px",borderRadius:14,fontSize:11,background:hex+"18",border:`1px solid ${hex}`,color:C.text}}
                    , label
                    , React.createElement('button', {type:"button",onClick:onRem,title:"Rimuovi",style:{background:"none",border:"none",cursor:"pointer",color:C.textMuted,fontSize:13,lineHeight:1,padding:0}}, "✕")
                  );
                  // [FM-ESECUTORE-STRUMENTO] chip allievo con scelta dello strumento suonato in questo brano
                  const chipAllievo = a => {
                    const propri = strumentiAllievo(a.studentId);
                    let altri = strumentiTutti.filter(x=>!propri.includes(x));
                    if (a.strumento && !propri.includes(a.strumento) && !altri.includes(a.strumento)) altri = [...altri, a.strumento];
                    return React.createElement('span', {key:"a"+a.studentId, style:{display:"inline-flex",alignItems:"center",flexWrap:"wrap",gap:6,padding:"3px 6px 3px 10px",borderRadius:14,fontSize:11,background:tp.hex+"18",border:`1px solid ${tp.hex}`,color:C.text}}
                      , a.studentName
                      , React.createElement('select', {value:a.strumento||"", title:"Strumento con cui suona in questo brano (se diverso da quello che studia)",
                          onChange:e=>setStrumentoAllievoBrano(prog.id,a.studentId,e.target.value),
                          style:{fontSize:10,padding:"1px 3px",borderRadius:6,border:`1px solid ${a.strumento?C.goldDim:C.border}`,background:a.strumento?C.goldBg:C.surface,color:a.strumento?C.gold:C.textMuted,maxWidth:140,fontFamily:"'Open Sans',sans-serif"}}
                        , React.createElement('option', {value:""}, "🎯 "+(propri.length?propri.join(" / "):"strumento"))
                        , propri.length>1 && propri.map(o=>React.createElement('option',{key:"p"+o,value:o},o))
                        , altri.length>0 && React.createElement('optgroup', {label:"Altro strumento"}, altri.map(o=>React.createElement('option',{key:"x"+o,value:o},o)))
                      )
                      , React.createElement('button', {type:"button",onClick:()=>toggleAllievoBrano(prog.id,a.studentId,a.studentName),title:"Rimuovi",style:{background:"none",border:"none",cursor:"pointer",color:C.textMuted,fontSize:13,lineHeight:1,padding:0}}, "✕")
                    );
                  };
                  const _nomiDoc = new Set(docentiEv.map(d=>fmPNorm(d.nome||d.name))), _nomiStu = new Set((students||[]).map(x=>fmPNorm(x.name||x.nome)));
                  const itemsAggiunta = [
                    ...students.filter(s=>!selAl.some(a=>String(a.studentId)===String(s.id))).map(s=>({id:"a:"+s.id,tipo:"allievo",rid:s.id,nome:s.name||s.nome||"",amb:_nomiDoc.has(fmPNorm(s.name||s.nome))})),
                    ...docentiEv.filter(d=>!selDoc.some(x=>String(x.docenteId)===String(d.id))).map(d=>({id:"d:"+d.id,tipo:"docente",rid:d.id,nome:d.nome||d.name||"",amb:_nomiStu.has(fmPNorm(d.nome||d.name))})),
                  ].filter(it=>it.nome);
                  return React.createElement(React.Fragment, null
                    , React.createElement('div', {style:{fontSize:10,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:6}}, "Esecutori:")
                    , (selAl.length+selDoc.length)===0 && React.createElement('div', {style:{fontSize:11,color:C.textDim,fontStyle:"italic",marginBottom:6}}, collegati.length===0 ? "Nessun allievo collegato al brano — aggiungi gli esecutori qui sotto" : "Nessun esecutore selezionato")
                    , (selAl.length+selDoc.length)>0 && React.createElement('div', {style:{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8}}
                      , selAl.map(a=>chipAllievo(a))
                      , selDoc.map(d=>chip("d"+d.docenteId, "🎓 "+d.docenteName, C.teal, ()=>toggleDocenteBrano(prog.id,d.docenteId,d.docenteName)))
                    )
                    , nonInclusi.length>0 && React.createElement('div', {style:{display:"flex",flexWrap:"wrap",alignItems:"center",gap:6,marginBottom:8}}
                      , React.createElement('span', {style:{fontSize:11,color:C.textDim}}, "Collegati al brano, non inclusi:")
                      , nonInclusi.map(c=>React.createElement('button', {key:"n"+c.studentId,type:"button",onClick:()=>toggleAllievoBrano(prog.id,c.studentId,c.studentName),
                          style:{padding:"2px 9px",borderRadius:14,border:`1px dashed ${C.border}`,background:"transparent",color:C.textMuted,fontSize:11,cursor:"pointer",fontFamily:"'Open Sans',sans-serif"}}, "+ "+c.studentName))
                    )
                    , React.createElement(RicercaESeleziona, {
                        items: itemsAggiunta,
                        getSearchText: it => it.nome + (it.tipo==="docente"?" docente convocato":" allievo partecipante"),
                        renderOption: it => it.tipo==="docente" ? ("🎓 "+it.nome+" (docente convocato)") : (it.nome+(it.amb?" (partecipante)":"")),   // [FM-ESECUTORE-RUOLO] chi è sia allievo sia docente compare due volte, con il ruolo esplicito
                        placeholder: "Aggiungi altro allievo (partecipante) o docente convocato...",
                        emptyLabel: "Nessun risultato",
                        onSelect: it => it.tipo==="docente" ? toggleDocenteBrano(prog.id,it.rid,it.nome) : toggleAllievoBrano(prog.id,it.rid,it.nome),
                      })
                  );
                })()
              )
            )
          )
        )

        /* ── PARTECIPANTI FACOLTATIVI (workshop/masterclass) ── */
        , hasPartFacolt && React.createElement('div', null
          , React.createElement('div', {style:{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}
            , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase"}}, "Partecipanti (facoltativi)")
            , React.createElement('span', {style:{fontSize:11,color:C.textDim}}, (f.partecipanti||[]).length, "/", students.length)
          )
          , React.createElement('div', {style:{display:"flex",flexWrap:"wrap",gap:6,padding:"10px 12px",background:C.bg,borderRadius:8,border:"1px dashed "+C.border}}
            , students.map(s=>{
              const sel=!!(f.partecipanti||[]).find(p=>p.studentId===s.id);
              return React.createElement('button', {key:s.id,onClick:()=>sel?remPart(s.id):addPart(s.id),
                style:{padding:"4px 10px",borderRadius:14,border:`1px solid ${sel?tp.hex:C.border}`,
                  background:sel?(tp.hex+"18"):"transparent",color:sel?tp.hex:C.textMuted,
                  cursor:"pointer",fontSize:11,fontFamily:"'Open Sans',sans-serif",transition:"all 0.15s"}
                }, s.name||s.nome||"");
            })
          )
        )

                , React.createElement(Textarea, { label: "Note interne" , value: f.note, onChange: e=>set("note",e.target.value), placeholder: "Note riservate alla segreteria..."   , __self: this, __source: {fileName: _jsxFileName, lineNumber: 8458}})
      )

      , /* [FM-FIX-EVENTO-FOOTER] pulsanti sempre visibili, sopra il menu in basso su mobile/PWA */
      React.createElement('div', { style: {padding:"14px 24px",borderTop:"1px solid "+C.border,position:"sticky",bottom:0,background:C.surface,zIndex:2,paddingBottom:window.innerWidth<=767?"calc(env(safe-area-inset-bottom,0px) + 74px)":"14px",display:"flex",justifyContent:"flex-end",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8461}}
        , React.createElement(Btn, { variant: "secondary", onClick: onClose, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8462}}, "Annulla")
        , React.createElement(Btn, { onClick: ()=>{if(!(f.titolo||'').trim()||!f.data)return alert("Titolo e data obbligatori");onSave({...f,id:f.id||uid()});}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8463}}
          , React.createElement(Ic, { n: "check", size: 14, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8464}}), initial && initial.id?"Salva modifiche":"Crea evento"
        )
      )
    )
  );
};

// ─── DETTAGLIO EVENTO ─────────────────────────────────────────────────────────
// [FM-DOCENTE-CONCERTI-RO] readOnly=true (docente): scaletta visibile ma non modificabile
const ScalettaTab = ({ evento, onUpdate, brani: braniCatalog, students: studentsTab, docenti: docentiTab, courses: coursesTab, readOnly }) => {
  // Restituisce il testo performer con corso accoppiato a ciascun nome:
  // "Mario Rossi - Pianoforte, Luigi Bianchi - Chitarra"
  const getPerformerConCorso = React.useCallback((nomePerformer, corsiSel, ruoliSel) => {
    if (!nomePerformer || !studentsTab || studentsTab.length===0) return nomePerformer||'';
    const norm = (s) => (s||'').toLowerCase().trim().replace(/\s+/g,' ');
    const nomi = nomePerformer.split(',').map(n=>n.trim()).filter(Boolean);
    return nomi.map(nome => {
      const target = norm(nome);
      const _kk = fmPNorm(nome);
      const stu = (ruoliSel && ruoliSel[_kk] === 'docente') ? null : studentsTab.find(s => norm(s.name||s.nome) === target);   // [FM-ESECUTORE-RUOLO]
      const corso = (corsiSel && corsiSel[_kk]) || (stu ? (stu.instrument||stu.corso||'') : '');   // [FM-ESECUTORE-STRUMENTO]
      return corso ? (nome+' - '+corso) : nome;
    }).join(', ');
  }, [studentsTab]);

  // [FM-BAND-STAMPA] Tabella band per la stampa: colonne per strumento, con allievi e docenti
  // che partecipano ai brani della scaletta. Il colore di ogni colonna è quello del corso.
  const BAND_COLS = [
    { key:'CANTO',     re:/canto|voce|vocal/i },
    { key:'BATTERIA',  re:/batteria|percuss/i },
    { key:'CHITARRE',  re:/chitarr/i },
    { key:'PIANOFORTE',re:/pianof|piano|tastier/i },
    { key:'SAX',       re:/sax|sassof/i },
  ];
  const bandNorm = (s) => (s||'').toLowerCase().replace(/(^|\s)(prof\.?ssa|prof\.?|m°|maestro|maestra)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
  const bandEsc = (t) => String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  // Strumenti di una persona (allievo: strumento + extra; docente: corsi assegnati)
  const bandStrumenti = (nome, ruoliSel) => {
    const stuList = studentsTab || [], docList = docentiTab || [], corsi = coursesTab || [];
    const k = bandNorm(nome);
    let strumenti = [];
    const stu = (ruoliSel && ruoliSel[k] === 'docente') ? null : stuList.find(s => bandNorm(s.name||s.nome) === k);   // [FM-ESECUTORE-RUOLO]
    if (stu) strumenti = [stu.instrument||stu.corso, ...(stu.extraInstruments||[])].filter(Boolean);
    if (strumenti.length === 0) {
      const doc = docList.find(d => bandNorm(d.nome||d.name) === k);
      if (doc) {
        const ids = (doc.corsi||[]).map(String);
        strumenti = corsi.filter(c => (c.tipo||c.type)!=='collettivo' && (ids.includes(String(c.id)) || (c.docenti||[]).map(String).includes(String(doc.id)))).map(c => c.name||c.nome);
        if (strumenti.length === 0) {
          strumenti = Array.isArray(doc.strumenti) ? doc.strumenti : String(doc.strumenti||'').split('·').map(x=>x.trim()).filter(Boolean);
        }
      }
    }
    return strumenti;
  };
  // true se il nome è di un docente (e non di un allievo)
  const bandIsDocente = (nome, ruoliSel) => {
    const k = bandNorm(nome);
    const isStu = (studentsTab||[]).some(s => bandNorm(s.name||s.nome) === k);
    const isDoc = (docentiTab||[]).some(d => bandNorm(d.nome||d.name) === k);
    if (isDoc && ruoliSel && ruoliSel[k] === 'docente') return true;   // [FM-ESECUTORE-RUOLO]
    return !isStu && isDoc;
  };
  // [FM-ESECUTORE-RUOLO] nome che è sia allievo sia docente: il ruolo va scelto
  const bandAmbiguo = (nome) => { const k = bandNorm(nome); return (studentsTab||[]).some(s => bandNorm(s.name||s.nome) === k) && (docentiTab||[]).some(d => bandNorm(d.nome||d.name) === k); };
  // [FM-ESECUTORE-STRUMENTO] tutti gli strumenti (corsi individuali) tra cui scegliere
  const bandTuttiStrumenti = () => [...new Set((coursesTab||[]).filter(c => (c.tipo||c.type)!=='collettivo').map(c => c.name||c.nome).filter(Boolean))];
  const bandColor = (re, label) => {
    const corsi = coursesTab || [];
    const corso = corsi.find(c => (c.tipo||c.type)!=='collettivo' && re.test(c.name||c.nome||'') && c.colore);
    if (corso) return corso.colore;
    const corso2 = corsi.find(c => re.test(c.name||c.nome||''));
    if (corso2 && corso2.colore) return corso2.colore;
    if (typeof insHex === 'function') {
      return insHex((corso2 && (corso2.name||corso2.nome)) || (label.charAt(0)+label.slice(1).toLowerCase()));
    }
    return '#1a4fa0';
  };
  // Colonne di UN brano: solo gli strumenti con almeno una persona che suona in quel brano
  const getColonneBrano = (performerText, corsiSel, ruoliSel) => {   // [FM-PROVE] corsiSel: corso scelto per brano da chi ne frequenta più d'uno
    const nomi = []; const visti = new Set();
    (performerText||'').split(',').map(n=>n.trim()).filter(Boolean).forEach(n => {
      const k = bandNorm(n); if (k && !visti.has(k)) { visti.add(k); nomi.push(n); }
    });
    const cols = BAND_COLS.map(c => ({ key:c.key, re:c.re, nomi:[] }));
    const altri = {};
    nomi.forEach(nome => {
      let strumenti = bandStrumenti(nome, ruoliSel);
      const _scelto = corsiSel && corsiSel[bandNorm(nome)];
      if (_scelto) strumenti = [_scelto];   // [FM-PROVE] solo il corso scelto per questo brano (anche diverso da quelli che studia)
      const persona = { nome: nome, doc: bandIsDocente(nome, ruoliSel) };
      let piazzato = false;
      cols.forEach(c => { if (strumenti.some(st => c.re.test(st))) { c.nomi.push(persona); piazzato = true; } });
      if (!piazzato) {
        const et = (strumenti[0] || 'ALTRI').toUpperCase();
        (altri[et] = altri[et] || []).push(persona);
      }
    });
    const out = cols.filter(c => c.nomi.length > 0).map(c => ({ key:c.key, nomi:c.nomi, colore:bandColor(c.re, c.key) }));
    Object.keys(altri).forEach(et => {
      const re = new RegExp(et.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'), 'i');
      out.push({ key:et, nomi:altri[et], colore:bandColor(re, et) });
    });
    return out;
  };
  const buildBranoTableHtml = (performerText, corsiSel, ruoliSel) => {
    const colonne = getColonneBrano(performerText, corsiSel, ruoliSel);
    if (colonne.length === 0) return '';
    const hexOk = (h) => /^#[0-9a-f]{6}$/i.test(h||'');
    const th = colonne.map(c => '<th style="background:'+(hexOk(c.colore)?c.colore+'38':'#1a4fa00d')+';border-bottom:2px solid '+(hexOk(c.colore)?c.colore:'#1a4fa0')+'">'+bandEsc(c.key)+'</th>').join('');
    const td = colonne.map(c => '<td style="background:'+(hexOk(c.colore)?c.colore+'14':'#f4f6fb')+'">'
      + c.nomi.map(n => '<span class="'+(n.doc?'bn bd':'bn')+'">'+bandEsc(n.nome)+'</span>').join('<span class="bs">, </span>')+'</td>').join('');
    return '<table class="bt"><thead><tr>'+th+'</tr></thead><tbody><tr>'+td+'</tr></tbody></table>';
  };
  const cat = braniCatalog || [];

  // Costruisce lista brani dalla struttura programma (eventi creati dal form)
  const fromProgramma = React.useMemo(() => {
    const prog = evento.programma || [];
    return prog.map(p => ({
      brano: p.branoTitle || p.title || '',
      performer: [...(p.allievi||[]).map(a => a.studentName), ...(p.docenti||[]).map(d => d.docenteName)].filter(Boolean).join(', '), // [FM-PROGRAMMA-AUTO]
      ...(p.id ? { vid: p.id } : {})
    })).filter(x => x.brano);
  }, [evento.programma]);

  // Oppure dalla struttura partecipanti.brani (formato INIT_CONCERTI)
  const fromPartecipanti = React.useMemo(() => {
    return (evento.partecipanti||[]).flatMap(p =>
      (p.brani||[]).map(b => ({ brano: b, performer: p.studentName }))
    );
  }, [evento.partecipanti]);

  // Fallback chain: scaletta salvata → programma → partecipanti
  const autoItems = fromProgramma.length > 0 ? fromProgramma : fromPartecipanti;

  const [items, setItems] = React.useState(() => {
    if (evento.scaletta && evento.scaletta.length > 0) return fmScalConVid(evento.scaletta);
    return fmScalConVid(autoItems);
  });

  // [FM-ESECUTORE-RUOLO] voci con ruoli/strumenti ricavati dal programma: servono solo per mostrare e calcolare, non si salvano
  const itemsR = React.useMemo(() => fmScalArricchita(items, evento.programma), [items, evento.programma]);

  // [FM-TONALITA-SCALETTA] Tonalità della versione di ogni brano. Di base è quella della versione scelta per questo
  // evento (programma[].versioneIdx → brano.versioni[].tonalita); si può correggere a mano e allora si salva nella
  // voce di scaletta (item.tonalita). Se il valore a mano coincide con quello automatico non si salva nulla.
  const abbProg = React.useMemo(() => fmAbbinaScaletta(items, evento.programma), [items, evento.programma]);
  const branoDiVoce = (it, p) => {
    if (!it || it.tipo === 'intervento') return null;
    const perId = p && p.branoId != null ? cat.find(b => String(b.id) === String(p.branoId)) : null;
    if (perId) return perId;
    const t = fmScalNorm(it.brano);
    if (!t) return null;
    return cat.find(b => fmScalNorm(b.title) === t)
      || cat.find(b => fmScalNorm((b.title||'')+(b.composer ? ' – '+b.composer : '')) === t) || null;
  };
  const tonalitaAuto = (it, idx) => {
    const p = abbProg[idx] || null;
    const b = branoDiVoce(it, p);
    const vs = (b && b.versioni) || [];
    if (vs.length === 0) return '';
    if (p) { const n = parseInt(p.versioneIdx, 10); return String((vs[(!isNaN(n) && vs[n]) ? n : 0] || {}).tonalita || '').trim(); }
    return vs.length === 1 ? String(vs[0].tonalita || '').trim() : '';   // senza voce di programma: solo se non c'è ambiguità
  };
  const tonalitaVoce = (it, idx) => (!it || it.tipo === 'intervento') ? ''
    : (typeof it.tonalita === 'string' ? it.tonalita.trim() : tonalitaAuto(it, idx));
  // Suggerimenti per la modifica: le tonalità di tutte le versioni del brano
  const tonalitaOpzioni = (it, idx) => {
    const b = branoDiVoce(it, abbProg[idx] || null);
    const out = [], visti = new Set();
    ((b && b.versioni) || []).forEach(v => {
      const t = String((v && v.tonalita) || '').trim();
      if (t && !visti.has(t)) { visti.add(t); out.push({ t, label: (v.strumento || b.strumento || '') }); }
    });
    return out;
  };
  const [editingTonIdx, setEditingTonIdx] = React.useState(null);
  const [tonTemp, setTonTemp] = React.useState('');
  const setTonalitaVoce = (idx, valore) => {
    const v = String(valore == null ? '' : valore).trim();
    const auto = tonalitaAuto(items[idx], idx);
    let cambiato = false;
    const newItems = items.map((it, i) => {
      if (i !== idx || !it) return it;
      const out = { ...it };
      if (v === auto || (v === '' && !auto)) delete out.tonalita; else out.tonalita = v;
      if (out.tonalita !== it.tonalita) cambiato = true;
      return out;
    });
    if (cambiato) save(newItems);
  };

  const [showAdd, setShowAdd] = React.useState(false);
  const [addTipo, setAddTipo] = React.useState('brano');   // [FM-INTERVENTO] 'brano' | 'intervento'
  const [addText, setAddText] = React.useState('');
  const [addPerf, setAddPerf] = React.useState('');
  const [addNote, setAddNote] = React.useState('');
  const [editingNoteIdx, setEditingNoteIdx] = React.useState(null);
  const [noteTemp, setNoteTemp] = React.useState('');
  // [FM-SCALETTA-DND] trascinamento dei brani per riordinare la scaletta
  const [dragIdx, setDragIdx] = React.useState(null);
  const [overIdx, setOverIdx] = React.useState(null);
  const resetDrag = () => { setDragIdx(null); setOverIdx(null); };
  const dropOn = (to) => {
    if (readOnly || dragIdx === null || to === dragIdx) { resetDrag(); return; }
    const s = [...items];
    const mosso = s.splice(dragIdx, 1)[0];
    s.splice(to, 0, mosso);
    resetDrag();
    save(s);
  };

  // Ricarica se cambia evento
  React.useEffect(() => {
    if (evento.scaletta && evento.scaletta.length > 0) {
      setItems(fmScalConVid(evento.scaletta));
    } else {
      setItems(fmScalConVid(autoItems));
    }
  }, [evento.id, JSON.stringify(evento.scaletta||[])]); // [FM-SCALETTA-SYNC] si riallinea se la scaletta cambia dall'esterno

  const save = (newItems) => {
    if (readOnly) return;
    setItems(newItems);
    if (onUpdate) onUpdate({...evento, scaletta: newItems});
  };

  const moveUp = (idx) => {
    if (idx === 0) return;
    const s = [...items];
    const tmp = s[idx-1]; s[idx-1] = s[idx]; s[idx] = tmp;
    save(s);
  };

  const moveDown = (idx) => {
    if (idx === items.length-1) return;
    const s = [...items];
    const tmp = s[idx]; s[idx] = s[idx+1]; s[idx+1] = tmp;
    save(s);
  };

  const removeItem = (idx) => save(items.filter((_,i) => i !== idx));

  const addItem = () => {
    if (!addText.trim()) return;
    const newItems = [...items, { brano: addText.trim(), performer: addPerf.trim(), note: addNote.trim(), vid: uid(), ...(addTipo === 'intervento' ? { tipo: 'intervento' } : {}) }];
    save(newItems);
    setAddText(''); setAddPerf(''); setAddNote(''); setShowAdd(false);
  };

  // Aggiorna la nota di un singolo brano in scaletta
  const updateNote = (idx, nuovaNota) => {
    const newItems = items.map((it,i) => i===idx ? {...it, note: nuovaNota} : it);
    save(newItems);
  };

  // [FM-PROVE] Corso/strumento con cui un esecutore (che ne frequenta più d'uno) suona in questo brano.
  // Salvato nella voce di scaletta: corsi = { "<nome normalizzato>": "Strumento" }. Vuoto = nessuna scelta.
  const setCorsoBrano = (idx, nome, valore) => {
    const newItems = items.map((it,i) => {
      if (i !== idx) return it;
      const corsi = { ...(it.corsi || {}) };
      const k = bandNorm(nome);
      if (valore) corsi[k] = valore; else delete corsi[k];
      const out = { ...it, corsi };
      if (Object.keys(corsi).length === 0) delete out.corsi;
      return out;
    });
    save(newItems);
  };
  // [FM-ESECUTORE-RUOLO] Ruolo con cui un nome (sia allievo sia docente) compare in questo brano: ruoli = { "<nome norm.>": "allievo"|"docente" }
  const setRuoloBrano = (idx, nome, valore) => {
    const newItems = items.map((it,i) => {
      if (i !== idx) return it;
      const ruoli = { ...(it.ruoli || {}) };
      const k = bandNorm(nome);
      if (valore) ruoli[k] = valore; else delete ruoli[k];
      const out = { ...it, ruoli };
      if (Object.keys(ruoli).length === 0) delete out.ruoli;
      return out;
    });
    save(newItems);
  };

  // Importa da programma SENZA azzerare la scaletta esistente: aggiunge solo
  // i brani non già presenti (confronto per nome brano, case-insensitive)
  const importaDaProgramma = () => {
    if (autoItems.length === 0) {
      alert('Nessun brano trovato nel Programma o nei Partecipanti.\nAssegna prima gli allievi ai brani nella tab "Programma" dell\'evento.');
      return;
    }
    // [FM-BRANI-RIPETUTI] confronto per singola esecuzione, non solo per titolo
    const autos = fmScalConVid(autoItems);
    const abbinate = new Set(fmAbbinaScaletta(items, autos.map(a => ({ id:a.vid, branoTitle:a.brano,
      allievi: fmSplitPerformer(a.performer).map(n => ({ studentName:n })) }))).filter(Boolean).map(p => p.id));
    const nuoviDaAggiungere = autos.filter(a => !abbinate.has(a.vid));
    if (nuoviDaAggiungere.length === 0) {
      alert('Tutti i brani del programma sono già presenti in scaletta.');
      return;
    }
    save(fmScalConVid([...items, ...nuoviDaAggiungere]));
  };

  const handlePrint = () => {
    const w = window.fmFinestraStampa({ titolo: 'Programma — '+(evento.titolo||'') });
    if (!w) { alert('Abilita i popup per stampare'); return; }
    const rows = itemsR.map((s,i) => {
      const perf = s.performer ? (s.tipo === 'intervento' ? '<div style="font-size:11px;margin-top:2px">Interviene: '+bandEsc(s.performer)+'</div>' : buildBranoTableHtml(s.performer, s.corsi, s.ruoli)) : '';
      const nota = s.note ? '<div style="font-size:10px;color:#b8860b;margin-top:2px;font-style:italic">📝 '+bandEsc(s.note).replace(/\n/g,' · ')+'</div>' : '';
      const ton = tonalitaVoce(s, i);   // [FM-TONALITA-SCALETTA] TITOLO | TONALITÀ VERSIONE
      return '<tr><td style="width:26px;text-align:center;font-weight:700;color:#1a4fa0;font-size:14px;padding:5px 3px">'+(i+1)+'</td>'
        +'<td style="padding:5px 4px"><div style="font-size:13.5px;font-weight:600;line-height:1.25">'+(s.tipo==='intervento'?'🎤 ':'')+bandEsc(s.brano)
        +(ton ? ' <span style="font-weight:600;color:#1a4fa0">| '+bandEsc(ton)+'</span>' : '')+'</div>'+perf+nota+'</td></tr>';
    }).join('');
    const dataStr = evento.data ? new Date(evento.data+'T00:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}) : '';
    w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Programma – '+evento.titolo+'</title>'
      +'<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500&display=swap" rel="stylesheet">'
      +'<style>@page{margin:6mm 7mm;size:A4}*{margin:0;padding:0;box-sizing:border-box}'
      +'body{font-family:\'DM Sans\',sans-serif;color:#1a1a2e;background:#fff;padding:0}'
      +'.hdr{border-bottom:1.5px solid #1a4fa0;padding-bottom:2px;margin-bottom:3px;display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}'
      +'.ttl{font-family:\'Cormorant Garamond\',serif;font-size:17px;font-weight:700}'
      +'.sub{font-size:9.5px;color:#666}'
      +'table{width:100%;border-collapse:collapse}'
      +'*{-webkit-print-color-adjust:exact;print-color-adjust:exact}'
      +'table.lista tr{border-bottom:1px solid #ddd;page-break-inside:avoid}table.lista tr:last-child{border:none}'
      +'table.bt{width:auto;border-collapse:collapse;margin-top:3px}'
      +'table.bt th{color:#333;font-size:8px;letter-spacing:.06em;padding:1px 6px;text-align:left;border:1px solid #fff;font-weight:700;line-height:1.3}'
      +'table.bt td{vertical-align:top;padding:2px 6px;border:1px solid #fff;text-align:left;line-height:1.25}'
      +'.bn{font-size:11px;font-weight:400;color:#1a1a2e;white-space:nowrap}.bd{font-weight:700}.bs{font-size:11px;color:#888}</style>'
      +'</head><body>'
      +'<div class="hdr"><div class="ttl">'+bandEsc(evento.titolo)+'</div>'
      +'<div class="sub">'+dataStr+' '+(evento.ora||'')+' · '+(evento.luogo||'')+'</div></div>'
      +'<table class="lista">'+rows+'</table>'
      +'<script>window.onload=function(){window.print()}<\/script>'
      +'</body></html>');
    w.document.close();
  };

  // [FM-PRESENTATORE] Stampa semplice, solo bianco/nero, il più compatta possibile: titolo · partecipante-strumento · docente-strumento · note
  const handlePrintPresentatore = () => {
    const w = window.fmFinestraStampa({ titolo: 'Scaletta presentatore — '+(evento.titolo||'') });
    if (!w) { alert('Abilita i popup per stampare'); return; }
    const esc = bandEsc;
    const righe = itemsR.map((s,i) => {
      const nota = esc(s.note||'').replace(/\n/g,'<br>');
      if (s.tipo === 'intervento') {
        return '<tr class="iv"><td class="n">'+(i+1)+'</td><td class="t"><span class="tag">INTERVENTO</span> '+esc(s.brano)+'</td>'
          +'<td colspan="2">'+(s.performer ? esc(s.performer) : '')+'</td><td>'+nota+'</td></tr>';
      }
      const part = [], doc = [];
      fmSplitPerformer(s.performer).forEach(n => {
        const k = bandNorm(n), isDoc = bandIsDocente(n, s.ruoli);
        const scelto = s.corsi && s.corsi[k];
        const str = scelto ? [scelto] : (isDoc ? bandStrumenti(n, s.ruoli) : bandStrumenti(n, s.ruoli).slice(0,1));
        (isDoc ? doc : part).push(esc(n) + (str.length ? ' – ' + esc(str.join(' / ')) : ''));
      });
      return '<tr><td class="n">'+(i+1)+'</td><td class="t">'+esc(s.brano)+'</td><td>'+part.join('<br>')+'</td><td>'+doc.join('<br>')+'</td><td>'+nota+'</td></tr>';
    }).join('');
    const dataStr = evento.data ? new Date(evento.data+'T00:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}) : '';
    w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Scaletta presentatore – '+esc(evento.titolo)+'</title>'
      +'<style>@page{size:A4 portrait;margin:8mm 9mm}*{margin:0;padding:0;box-sizing:border-box}'
      +'body{font-family:Arial,Helvetica,sans-serif;color:#000;background:#fff;font-size:9pt;line-height:1.2}'
      +'h1{font-size:13pt;margin-bottom:1px}.sub{font-size:8.5pt;margin-bottom:5px;border-bottom:1.5px solid #000;padding-bottom:3px}'
      +'table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}'
      +'th{font-size:8pt;text-transform:uppercase;text-align:left;border-bottom:1.5px solid #000;padding:2px 4px}'
      +'td{border-bottom:.5pt solid #555;padding:2px 4px;vertical-align:top;word-wrap:break-word}'
      +'tr{page-break-inside:avoid}td.n{text-align:center;font-weight:700;width:6mm}td.t{font-weight:700}'
      +'tr.iv td{font-style:italic;border-top:1px solid #000;border-bottom:1px solid #000}'
      +'.tag{background:#000;color:#fff;font-size:7pt;font-style:normal;padding:0 3px;margin-right:3px}'
      +'</style></head><body>'
      +'<h1>'+esc(evento.titolo)+'</h1><div class="sub">'+esc(dataStr)+' '+esc(evento.ora||'')+(evento.luogo?' · '+esc(evento.luogo):'')+'</div>'
      +'<table><colgroup><col style="width:6mm"><col style="width:31%"><col style="width:25%"><col style="width:20%"><col></colgroup>'
      +'<thead><tr><th>#</th><th>Brano / Intervento</th><th>Partecipante – strumento</th><th>Docente – strumento</th><th>Note</th></tr></thead>'
      +'<tbody>'+righe+'</tbody></table>'
      +'<script>window.onload=function(){window.print()}<\/script>'
      +'</body></html>');
    w.document.close();
  };

  // [FM-SCALETTA-CSV] Esporta la scaletta: DATA | TITOLO CONCERTO | PARTECIPANTI | BRANO | NOTE (una riga per voce, nell'ordine di scaletta)
  // Separatore ";" + BOM per Excel. L'escape è locale: csvEscape di app-root.js è chiusa nella sua IIFE, non è globale.
  const handleExportCsv = () => {
    const cella = v => { const t = String(v == null ? '' : v); return /[",;\r\n]/.test(t) ? '"' + t.replace(/"/g,'""') + '"' : t; };
    const d = String(evento.data||'').slice(0,10).split('-');
    const dataStr = d.length === 3 ? d[2]+'/'+d[1]+'/'+d[0] : '';
    const header = ['DATA','TITOLO CONCERTO','PARTECIPANTI','BRANO','NOTE'];
    const righe = items.map(s => [
      dataStr,
      evento.titolo || evento.nome || '',
      fmSplitPerformer(s.performer).join(', '),
      (s.tipo === 'intervento' ? 'INTERVENTO: ' : '') + (s.brano||''),
      s.note || ''
    ].map(cella).join(';'));
    const csv = '\uFEFF' + [header.join(';'), ...righe].join('\r\n');
    const slug = String(evento.titolo || evento.nome || 'concerto').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') || 'concerto';
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url; a.download = 'scaletta-' + slug + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const btnStyle = (extra) => Object.assign({
    display:'flex',alignItems:'center',justifyContent:'center',
    borderRadius:6,border:'1px solid '+C.border,
    background:C.bg,cursor:'pointer',fontSize:13
  }, extra||{});

  return React.createElement('div', {style:{maxWidth:980}},

    /* ── toolbar ── */
    React.createElement('div', {style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16,flexWrap:'wrap',gap:8}},
      React.createElement('div', {style:{fontSize:13,color:C.textMuted}},
        items.length > 0 ? (items.filter(x=>x.tipo!=='intervento').length+' brani'+(items.some(x=>x.tipo==='intervento')?' · '+items.filter(x=>x.tipo==='intervento').length+' interventi':'')+' in scaletta') : 'Scaletta vuota'
      ),
      React.createElement('div', {style:{display:'flex',gap:8,flexWrap:'wrap'}},
        !readOnly && React.createElement('button', {onClick:importaDaProgramma,
          style:{fontSize:12,padding:'6px 12px',borderRadius:7,border:'1px solid '+C.border,
            background:C.bg,color:C.textMuted,cursor:'pointer'}},
          autoItems.length > 0 ? '➕ Aggiungi da programma ('+autoItems.length+')' : '➕ Aggiungi da programma'
        ),
        !readOnly && React.createElement('button', {onClick:()=>{ if (showAdd && addTipo==='brano') setShowAdd(false); else { setAddTipo('brano'); setShowAdd(true); } },
          style:{fontSize:12,padding:'6px 12px',borderRadius:7,
            border:'1px solid '+C.goldDim,background:C.goldBg,color:C.gold,cursor:'pointer'}},
          (showAdd && addTipo==='brano') ? '✕ Annulla' : '+ Aggiungi brano'
        ),
        !readOnly && React.createElement('button', {onClick:()=>{ if (showAdd && addTipo==='intervento') setShowAdd(false); else { setAddTipo('intervento'); setShowAdd(true); } },   /* [FM-INTERVENTO] */
          style:{fontSize:12,padding:'6px 12px',borderRadius:7,
            border:'1px solid '+C.goldDim,background:C.goldBg,color:C.gold,cursor:'pointer'}},
          (showAdd && addTipo==='intervento') ? '✕ Annulla' : '+ Aggiungi intervento'
        ),
        items.length > 0 && React.createElement('button', {onClick:handleExportCsv,   /* [FM-SCALETTA-CSV] */
          style:{display:'flex',alignItems:'center',gap:5,fontSize:12,padding:'6px 12px',
            borderRadius:7,border:'1px solid '+C.border,background:C.bg,color:C.text,cursor:'pointer'}},
          '⬇ Esporta CSV'
        ),
        items.length > 0 && React.createElement('button', {onClick:handlePrintPresentatore,   /* [FM-PRESENTATORE] */
          style:{display:'flex',alignItems:'center',gap:5,fontSize:12,padding:'6px 12px',
            borderRadius:7,border:'1px solid '+C.border,background:C.bg,color:C.text,cursor:'pointer'}},
          React.createElement(Ic,{n:'print',size:12,stroke:C.text}), ' Stampa presentatore'
        ),
        items.length > 0 && React.createElement('button', {onClick:handlePrint,
          style:{display:'flex',alignItems:'center',gap:5,fontSize:12,padding:'6px 12px',
            borderRadius:7,border:'1px solid '+C.border,background:C.bg,color:C.text,cursor:'pointer'}},
          React.createElement(Ic,{n:'receipt',size:12,stroke:C.text}), ' Stampa'
        )
      )
    ),

    /* ── form aggiungi brano ── */
    showAdd && !readOnly && React.createElement('div', {style:{background:C.surface,border:'1px solid '+C.goldDim,borderRadius:10,padding:16,marginBottom:14,display:'flex',flexDirection:'column',gap:10}},
      React.createElement('div', {style:{fontSize:11,color:C.gold,fontWeight:600,letterSpacing:'.06em',textTransform:'uppercase',marginBottom:2}}, addTipo==='intervento' ? 'Aggiungi intervento alla scaletta' : 'Aggiungi brano alla scaletta'),
      React.createElement('div', {style:{display:'flex',gap:8,flexWrap:'wrap'}},
        React.createElement('div', {style:{flex:'2 1 200px'}},
          React.createElement('label', {style:{fontSize:10,color:C.textMuted,display:'block',marginBottom:4}}, addTipo==='intervento' ? 'TITOLO INTERVENTO *' : 'TITOLO BRANO *'),
          React.createElement('input', {
            value: addText,
            onChange: e=>setAddText(e.target.value),
            onKeyDown: e=>{if(e.key==='Enter')addItem();},
            placeholder: addTipo==='intervento' ? 'Es. Saluto del Sindaco' : 'Es. Notturno Op.9 – Chopin',
            list: addTipo==='intervento' ? undefined : 'scaletta-brani-list',
            style:{width:'100%',background:C.bg,border:'1px solid '+C.border,borderRadius:7,
              color:C.text,fontSize:13,padding:'8px 12px',fontFamily:"'Open Sans',sans-serif"}
          }),
          React.createElement('datalist', {id:'scaletta-brani-list'},
            cat.map(b => React.createElement('option', {key:b.id, value:(b.title||'')+(b.composer?' – '+b.composer:'')}))
          )
        ),
        React.createElement('div', {style:{flex:'1 1 140px'}},
          React.createElement('label', {style:{fontSize:10,color:C.textMuted,display:'block',marginBottom:4}}, addTipo==='intervento' ? 'CHI INTERVIENE' : 'ESECUTORE'),
          React.createElement('input', {
            value: addPerf,
            onChange: e=>setAddPerf(e.target.value),
            onKeyDown: e=>{if(e.key==='Enter')addItem();},
            placeholder: addTipo==='intervento' ? 'Es. Sindaco, ospite, presentatore' : 'Nome allievo',
            style:{width:'100%',background:C.bg,border:'1px solid '+C.border,borderRadius:7,
              color:C.text,fontSize:13,padding:'8px 12px',fontFamily:"'Open Sans',sans-serif"}
          })
        )
      ),
      React.createElement('div', null,
        React.createElement('label', {style:{fontSize:10,color:C.textMuted,display:'block',marginBottom:4}}, addTipo==='intervento' ? 'COSA DIRE / NOTE PER IL PRESENTATORE' : 'NOTE (facoltative)'),
        React.createElement(addTipo==='intervento' ? 'textarea' : 'input', {
          value: addNote,
          rows: addTipo==='intervento' ? 3 : undefined,
          onChange: e=>setAddNote(e.target.value),
          onKeyDown: e=>{if(e.key==='Enter' && addTipo!=='intervento')addItem();},
          placeholder: addTipo==='intervento' ? 'Es. Ringraziare gli sponsor, annunciare la pausa di 10 minuti...' : 'Es. Cambio microfono, durata 4min...',
          style:{width:'100%',background:C.bg,border:'1px solid '+C.border,borderRadius:7,
            color:C.text,fontSize:13,padding:'8px 12px',fontFamily:"'Open Sans',sans-serif"}
        })
      ),
      React.createElement('button', {onClick:addItem,
        style:{alignSelf:'flex-start',padding:'7px 18px',borderRadius:7,border:'none',
          background:C.gold,color:"#ffffff",cursor:'pointer',fontSize:13,fontWeight:600,
          fontFamily:"'Open Sans',sans-serif"}},
        addTipo==='intervento' ? 'Aggiungi intervento' : 'Aggiungi'
      )
    ),

    /* ── lista vuota ── */
    items.length === 0 && React.createElement('div', {style:{textAlign:'center',padding:'48px 0',
      color:C.textDim,border:'1px dashed '+C.border,borderRadius:12}},
      React.createElement(Ic,{n:'music',size:32,stroke:C.textDim}),
      React.createElement('p', {style:{marginTop:12,fontSize:14,fontWeight:500}}, 'Nessun brano in scaletta'),
      React.createElement('p', {style:{fontSize:12,marginTop:6,color:C.textDim}},
        readOnly ? 'La scaletta non è ancora stata definita'
        : autoItems.length > 0
          ? 'Clicca "Importa da programma" per caricare i brani del programma'
          : 'Usa "+ Aggiungi brano" per inserire i brani manualmente'
      )
    ),

    /* ── lista brani ── */
    items.length > 0 && React.createElement('div', {style:{display:'grid',gridTemplateColumns:'1fr',gap:8,alignItems:'start'   /* una voce sotto l'altra: l'ordine si legge subito */}},
      items.map(function(item, idx) {
        var _isOver = dragIdx !== null && overIdx === idx && dragIdx !== idx;
        return React.createElement('div', {key:item.vid || (String(idx)+item.brano),
          draggable: !readOnly && editingNoteIdx !== idx && editingTonIdx !== idx,
          onDragStart: function(e){
            setDragIdx(idx);
            e.dataTransfer.effectAllowed = 'move';
            try { e.dataTransfer.setData('text/plain', String(idx)); } catch(_) {}
          },
          onDragOver: function(e){
            if (dragIdx === null) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (overIdx !== idx) setOverIdx(idx);
          },
          onDrop: function(e){ e.preventDefault(); dropOn(idx); },
          onDragEnd: resetDrag,
          style:{display:'flex',alignItems:'center',gap:10,
            background:_isOver ? C.goldBg : C.surface,
            border:'1px solid '+(_isOver ? C.gold : C.border),
            boxShadow:_isOver ? ('0 0 0 2px '+C.gold) : 'none',
            opacity: dragIdx === idx ? 0.4 : 1,
            cursor: (readOnly || editingNoteIdx === idx) ? 'default' : 'grab',
            borderRadius:10,padding:'11px 13px',
            transition:'background .1s'}},

          /* maniglia di trascinamento */
          !readOnly && React.createElement('span', {title:'Trascina per spostare',
            style:{color:C.textDim,fontSize:15,lineHeight:1,flexShrink:0,userSelect:'none',marginRight:-2}}, '⠿'),

          /* numero */
          React.createElement('div', {style:{width:28,height:28,borderRadius:7,background:C.goldBg,
            border:'1px solid '+C.goldDim,display:'flex',alignItems:'center',
            justifyContent:'center',fontSize:12,fontWeight:700,color:C.gold,flexShrink:0}}, idx+1),

          /* testo */
          React.createElement('div', {style:{flex:1,minWidth:0}},
            React.createElement('div', {style:{fontSize:13,fontWeight:600,
              overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},
              item.tipo==='intervento' && React.createElement('span', {style:{fontSize:9,fontWeight:700,letterSpacing:'.06em',padding:'1px 6px',borderRadius:4,marginRight:7,background:C.goldBg,border:'1px solid '+C.goldDim,color:C.gold,verticalAlign:'middle'}}, '🎤 INTERVENTO'),
              item.brano),
            item.performer && item.tipo==='intervento' && React.createElement('div', {style:{fontSize:11,color:C.textMuted,marginTop:1}}, 'Interviene: '+item.performer),
            item.performer && item.tipo!=='intervento' && React.createElement('div', {style:{fontSize:11,color:C.textMuted,marginTop:1}},
              getPerformerConCorso(item.performer, (itemsR[idx]||item).corsi, (itemsR[idx]||item).ruoli)
            ),
            /* [FM-PROVE] [FM-ESECUTORE-RUOLO] [FM-ESECUTORE-STRUMENTO] ruolo (partecipante / docente convocato) e strumento con cui si suona in questo brano */
            item.performer && item.tipo!=='intervento' && (function(){
              var itR = itemsR[idx] || item;
              var daProg = itR._ruoliProg || {};
              var nomi = fmSplitPerformer(item.performer).filter(function(n){
                var k = bandNorm(n);
                return (bandAmbiguo(n) && !daProg[k]) || bandStrumenti(n, itR.ruoli).length > 1 || (itR.corsi && itR.corsi[k]);
              });
              if (nomi.length === 0) return null;
              var selStyle = function(on){ return {fontSize:11,padding:'2px 6px',borderRadius:5,border:'1px solid '+(on?C.goldDim:C.border),
                background:on?C.goldBg:C.bg,color:on?C.gold:C.text,fontFamily:"'Open Sans',sans-serif"}; };
              return React.createElement('div', {style:{marginTop:5,display:'flex',flexDirection:'column',gap:3}},
                nomi.map(function(n){
                  var k = bandNorm(n);
                  var ruolo = (itR.ruoli && itR.ruoli[k]) || '';
                  var ambiguo = bandAmbiguo(n);
                  var propri = bandStrumenti(n, itR.ruoli);
                  var altri = bandTuttiStrumenti().filter(function(x){ return propri.indexOf(x) < 0; });
                  var sel = (itR.corsi && itR.corsi[k]) || '';
                  if (sel && propri.indexOf(sel) < 0 && altri.indexOf(sel) < 0) altri = altri.concat([sel]);
                  if (readOnly) {
                    var parti = [];
                    if (ambiguo && ruolo === 'docente') parti.push('docente convocato');
                    if (sel) parti.push(sel);
                    return parti.length ? React.createElement('div', {key:n, style:{fontSize:11,color:C.gold}}, '🎯 '+n+': '+parti.join(' · ')) : null;
                  }
                  return React.createElement('div', {key:n, style:{fontSize:11,color:C.textMuted,display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}},
                    '🎯 '+n,
                    (ambiguo && !daProg[k]) && React.createElement('select', {value:ruolo||'allievo', title:'Questa persona è sia allievo sia docente: come partecipa a questo brano?',
                      onChange:function(e){ setRuoloBrano(idx, n, e.target.value); }, style:selStyle(ruolo==='docente')},
                      React.createElement('option', {value:'allievo'}, 'Partecipante'),
                      React.createElement('option', {value:'docente'}, 'Docente convocato')),
                    ' suona con:',
                    React.createElement('select', {value:sel, onChange:function(e){ setCorsoBrano(idx, n, e.target.value); }, style:selStyle(!!sel)},
                      React.createElement('option', {value:''}, propri.length > 1 ? '— da scegliere —' : ('— '+(propri[0]||'predefinito')+' —')),
                      propri.map(function(o){ return React.createElement('option', {key:'p'+o, value:o}, o); }),
                      altri.length > 0 && React.createElement('optgroup', {label:'Altro strumento'},
                        altri.map(function(o){ return React.createElement('option', {key:'x'+o, value:o}, o); }))));
                }));
            })(),
            /* [FM-TONALITA-SCALETTA] tonalità della versione: compare in stampa accanto al titolo (TITOLO | TONALITÀ) */
            item.tipo!=='intervento' && (function(){
              var ton = tonalitaVoce(item, idx);
              var auto = tonalitaAuto(item, idx);
              var manuale = typeof item.tonalita === 'string';
              if (readOnly) return ton ? React.createElement('div', {style:{fontSize:11,color:C.gold,marginTop:3}}, '🎼 Tonalità: '+ton) : null;
              if (editingTonIdx === idx) {
                var opz = tonalitaOpzioni(item, idx);
                var listId = 'scaletta-ton-list-'+idx;
                var chiudi = function(){ setEditingTonIdx(null); };
                return React.createElement('div', {style:{marginTop:4,display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}},
                  React.createElement('span', {style:{fontSize:11,color:C.textMuted}}, '🎼 Tonalità:'),
                  React.createElement('input', {
                    autoFocus: true, value: tonTemp, list: listId,
                    onChange: function(e){ setTonTemp(e.target.value); },
                    onBlur: function(){ setTonalitaVoce(idx, tonTemp); chiudi(); },
                    onKeyDown: function(e){ if(e.key==='Enter'){ setTonalitaVoce(idx, tonTemp); chiudi(); } if(e.key==='Escape'){ chiudi(); } },
                    placeholder: auto || 'Es. Do maggiore',
                    style:{width:150,fontSize:11,padding:'3px 7px',borderRadius:5,border:'1px solid '+C.goldDim,background:C.bg,color:C.text,fontFamily:"'Open Sans',sans-serif"}
                  }),
                  React.createElement('datalist', {id:listId},
                    opz.map(function(o){ return React.createElement('option', {key:o.t, value:o.t}, o.label); })));
              }
              return React.createElement('div', {style:{marginTop:3,display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}},
                React.createElement('span', {
                  onClick: function(){ setEditingTonIdx(idx); setTonTemp(ton); },
                  title: 'Tonalità stampata accanto al titolo — clicca per modificarla',
                  style:{fontSize:11,cursor:'pointer',color:ton?C.gold:C.textDim,fontStyle:ton?'normal':'italic'}
                }, ton ? ('🎼 Tonalità: '+ton) : '🎼 Aggiungi tonalità...'),
                ton && !manuale && React.createElement('span', {style:{fontSize:10,color:C.textDim}}, '(dalla versione del brano)'),
                manuale && React.createElement('button', {
                  onClick: function(e){ e.preventDefault(); e.stopPropagation(); save(items.map(function(it,i){ if(i!==idx) return it; var o = Object.assign({}, it); delete o.tonalita; return o; })); },
                  title: auto ? ('Torna alla tonalità della versione ('+auto+')') : 'Rimuovi la tonalità impostata a mano',
                  style:{fontSize:10,padding:'0 5px',borderRadius:4,border:'1px solid '+C.border,background:C.bg,color:C.textMuted,cursor:'pointer'}
                }, '↺ automatica'));
            })(),
            /* Nota: editabile inline al click, altrimenti mostrata come testo */
            readOnly ? (item.note ? React.createElement('div', {style:{fontSize:11,color:C.gold,marginTop:3,whiteSpace:'pre-wrap'}}, item.note) : null)
            : editingNoteIdx === idx
              ? React.createElement(item.tipo==='intervento' ? 'textarea' : 'input', {
                  autoFocus: true,
                  rows: item.tipo==='intervento' ? 3 : undefined,
                  value: noteTemp,
                  onChange: e=>setNoteTemp(e.target.value),
                  onBlur: () => { updateNote(idx, noteTemp); setEditingNoteIdx(null); },
                  onKeyDown: e=>{ if(e.key==='Enter' && item.tipo!=='intervento'){ updateNote(idx, noteTemp); setEditingNoteIdx(null); } if(e.key==='Escape'){ setEditingNoteIdx(null); } },
                  placeholder: 'Note (facoltative)...',
                  style:{width:'100%',marginTop:4,fontSize:11,padding:'4px 7px',borderRadius:5,
                    border:'1px solid '+C.goldDim,background:C.bg,color:C.text,fontFamily:"'Open Sans',sans-serif"}
                })
              : React.createElement('div', {
                  onClick: ()=>{ setEditingNoteIdx(idx); setNoteTemp(item.note||''); },
                  style:{fontSize:11,color:item.note?C.gold:C.textDim,marginTop:3,cursor:'pointer',whiteSpace:'pre-wrap',
                    fontStyle:item.note?'normal':'italic'}
                }, item.note || (item.tipo==='intervento' ? '📝 Aggiungi cosa dire...' : '📝 Aggiungi nota...'))
          ),

          /* bottoni */
          !readOnly && React.createElement('div', {style:{display:'flex',gap:3,flexShrink:0}},
            React.createElement('button', {
              onClick: function(e){ e.preventDefault(); moveUp(idx); },
              disabled: idx===0, title:'Sposta su',
              style:btnStyle({width:28,height:28,color:idx===0?C.textDim:C.gold,
                borderColor:idx===0?C.border:C.goldDim,fontSize:12,
                cursor:idx===0?'not-allowed':'pointer'})},
              '▲'
            ),
            React.createElement('button', {
              onClick: function(e){ e.preventDefault(); moveDown(idx); },
              disabled: idx===items.length-1, title:'Sposta giù',
              style:btnStyle({width:28,height:28,color:idx===items.length-1?C.textDim:C.gold,
                borderColor:idx===items.length-1?C.border:C.goldDim,fontSize:12,
                cursor:idx===items.length-1?'not-allowed':'pointer'})},
              '▼'
            ),
            React.createElement('button', {
              onClick: function(e){ e.preventDefault(); removeItem(idx); },
              title:'Rimuovi',
              style:btnStyle({width:28,height:28,color:C.red||'#f87171',
                borderColor:C.redBorder||C.border,cursor:'pointer',fontSize:12})},
              '✕'
            )
          )
        );
      })
    )
  );
};


// ─── Deriva la lista unificata di partecipanti da TUTTE le fonti ────────────
// Fonti: programma (allievi strutturati per brano), scaletta (performer testo
// libero, può contenere più nomi separati da virgola), partecipanti (picker)
// Tenta di collegare i nomi liberi (scaletta) a uno studentId reale per nome.
const derivePartecipanti = (evento, studentsList) => {
  const stuList = studentsList || [];
  const map = {};
  const keyFor = (id, name) => id ? ('id:'+id) : ('name:'+(name||'').toLowerCase().trim());

  // 1. Da programma (struttura ricca, già con studentId)
  (evento.programma||[]).forEach(p => {
    (p.allievi||[]).forEach(a => {
      const k = keyFor(a.studentId, a.studentName);
      if (!map[k]) map[k] = {studentId:a.studentId||null, studentName:a.studentName||'', brani:new Set()};
      if (p.branoTitle) map[k].brani.add(p.branoTitle);
      if (a.strumento) (map[k].strumenti = map[k].strumenti || new Set()).add(a.strumento);   // [FM-ESECUTORE-STRUMENTO]
    });
  });

  // 2. Da scaletta (performer testo libero — split su virgola, match per nome)
  fmScalArricchita(evento.scaletta||[], evento.programma||[]).forEach(s => {
    if (s && s.tipo === 'intervento') return;   // [FM-INTERVENTO] chi interviene non è un partecipante
    const nomi = (s.performer||'').split(',').map(n=>n.trim()).filter(Boolean);
    nomi.forEach(nome => {
      const stu = stuList.find(st => (st.name||st.nome||'').toLowerCase() === nome.toLowerCase());
      // [FM-ESECUTORE-RUOLO] stesso nome di un allievo ma inserito come DOCENTE convocato → non è un partecipante
      if (stu && s.ruoli && s.ruoli[fmPNorm(nome)] === 'docente') return;
      const k = keyFor(stu?stu.id:null, nome);
      if (!map[k]) map[k] = {studentId: stu?stu.id:null, studentName:nome, brani:new Set()};
      if (s.brano) map[k].brani.add(s.brano);
    });
  });

  // 3. Da partecipanti espliciti (picker "Partecipanti facoltativi").
  // [FM-PARTECIPANTI-FIX] Per saggi/concerti/eventi pubblici i partecipanti sono SOLO quelli che
  // compaiono nel programma o nella scaletta: l'elenco salvato (tabella concerti_partecipanti) è
  // una copia derivata e, riletto come fonte, manteneva per sempre gli allievi rimossi dai brani.
  // Resta come fonte solo per i tipi con elenco manuale, o se non c'è ancora nessun brano.
  const _tipiConBrani = ['saggio','concerto','pubblico'];
  const _usaElenco = !_tipiConBrani.includes(evento.tipo)
    || ((evento.programma||[]).length === 0 && (evento.scaletta||[]).length === 0);
  if (_usaElenco) (evento.partecipanti||[]).forEach(p => {
    const k = keyFor(p.studentId, p.studentName);
    if (!map[k]) map[k] = {studentId:p.studentId||null, studentName:p.studentName||'', brani: new Set(p.brani||[])};
  });

  return Object.values(map).map(({strumenti, ...p}) => ({...p, brani: Array.from(p.brani), ...(strumenti && strumenti.size ? {strumenti: Array.from(strumenti)} : {})}));
};

// ─── [FM-CONCERTO-GIORNO] Appuntamento "tutto il giorno" del concerto nel calendario ──────────────────────────
// Non è una riga della tabella lezioni: si ricostruisce dai dati del concerto a ogni disegno del calendario.
// Per questo esiste subito per ogni concerto (anche quelli già creati), resta sempre allineato alla scheda
// (partecipanti, repertorio, orario, luogo) e non può toccare compensi, presenze, pacchetti o conflitti d'orario.
// Docenti: TUTTI. Allievi: SOLO i partecipanti al concerto (derivePartecipanti) ± le correzioni dell'admin,
// salvate in evento.giornoPartecipanti = { aggiunti:[{id,name}], esclusi:[chiave] } (colonna concerti.giorno_partecipanti).
const fmGiornoKey = (id, nome) => (id != null && id !== '') ? 'id:' + id : 'n:' + fmScalNorm(nome);
const fmConcertoGiornoNota = evento => 'inizio ore ' + (String((evento && evento.ora) || '').slice(0, 5) || 'da definire') + '; sound-check 1h prima dell’inizio';
// [FM-CONCERTO-GIORNO-UNIVOCI] Ogni allievo compare UNA sola volta anche se suona in più brani o se le fonti
// (programma, scaletta, elenco, aggiunte manuali) lo indicano una volta con l'id e una con il solo nome (o con
// maiuscole/spazi diversi): ogni voce viene prima ricondotta al record allievo (per id, altrimenti per nome normalizzato).
const fmGiornoChiavi = (id, nome, stuList) => {
  const nm = fmScalNorm(nome);
  const stu = (id != null && id !== '') ? (stuList || []).find(s => String(s.id) === String(id))
    : (nm ? (stuList || []).find(s => fmScalNorm(s.name || s.nome) === nm) : null);
  const rid = (id != null && id !== '') ? id : (stu ? stu.id : null);
  const nomeN = nm || (stu ? fmScalNorm(stu.name || stu.nome) : '');
  const keys = [];
  if (rid != null && rid !== '') keys.push('id:' + rid);
  if (nomeN) keys.push('n:' + nomeN);
  if (stu) { const sn = fmScalNorm(stu.name || stu.nome); if (sn && !keys.includes('n:' + sn)) keys.push('n:' + sn); }
  return { stu, id: rid, keys, key: keys[0] || '' };
};
const fmConcertoGiornoPartecipanti = (evento, students) => {
  const ov = (evento && evento.giornoPartecipanti) || {};
  const esclusi = new Set((ov.esclusi || []).map(String));
  const stuList = students || [];
  const out = [], visti = new Set();
  const push = (id, nome, daConcerto) => {
    const nm = String(nome || '').trim();
    if (!nm && (id == null || id === '')) return;
    const r = fmGiornoChiavi(id, nm, stuList);
    if (!r.keys.length) return;
    if (r.keys.some(k => visti.has(k))) return;
    r.keys.forEach(k => visti.add(k));
    out.push({ key: r.key, keys: r.keys, id: r.id != null ? r.id : null, name: nm || (r.stu && (r.stu.name || r.stu.nome)) || '',
      instrument: (r.stu && (r.stu.instrument || r.stu.corso)) || '', level: (r.stu && r.stu.level) || '', daConcerto });
  };
  derivePartecipanti(evento || {}, stuList).forEach(p => {
    const r = fmGiornoChiavi(p.studentId, p.studentName, stuList);
    if (!r.keys.some(k => esclusi.has(k))) push(p.studentId, p.studentName, true);
  });
  (ov.aggiunti || []).forEach(a => { if (a) push(a.id, a.name, false); });
  return out.sort((a, b) => a.name.localeCompare(b.name, 'it'));
};
// Lezioni "virtuali" (forma di una collettiva, così tutte le viste del calendario le disegnano già bene).
// Il calendario le aggiunge SOLO alla lista di visualizzazione, mai a state.lessons.
const fmConcertoGiornoLezioni = (concerti, students, docenti) => {
  const docList = docenti || [];
  return (concerti || []).filter(ev => ev && ev.id != null && ev.data && !/annull|cancell/i.test(String(ev.stato || ''))).map(ev => {
    const part = fmConcertoGiornoPartecipanti(ev, students);
    const nota = fmConcertoGiornoNota(ev);
    const titolo = ev.titolo || ev.nome || 'Concerto';
    return {
      id: 'concerto_' + ev.id, _isConcertoGiorno: true, _concertoId: ev.id, _concertoPart: part,
      tipo: 'collettivo', type: 'collettivo', date: String(ev.data).slice(0, 10), hour: '08:00', durata: 840,   // 08:00–22:00 = tutta la griglia
      etichetta: '🎭 ' + titolo, courseName: '🎭 ' + titolo, courseId: null, student: titolo, instrument: 'Vari',
      teacher: 'Tutti i docenti', teacherId: null, docentiConvocati: docList.map(d => String(d.id)),
      students: part.map(p => ({ id: p.id != null ? p.id : p.key, name: p.name, instrument: p.instrument, level: p.level, attendance: '' })),
      room: ev.luogo || '', topic: nota, notes: nota, exercises: '', recurrence: 'Nessuna', attendance: '', repertorioIds: [],
    };
  });
};

// [FM-DOCENTI-VISTA] Elenco per le schede Partecipanti e Report: allievi (come derivePartecipanti) + docenti convocati
// (esecutori nel programma/scaletta come docente, oppure convocati alle prove). Un docente che è anche allievo compare
// UNA volta sola, con il badge docente. Solo per la visualizzazione: la sincronizzazione su DB resta quella degli allievi.
const fmPartecipantiConDocenti = (evento, students, docenti, courses) => {
  const base = derivePartecipanti(evento, students).map(p => ({ ...p }));
  const stuList = students || [], docList = docenti || [];
  const docMap = new Map();
  const add = (doc, brano) => {
    if (!doc) return;
    const k = fmPNorm(doc.nome || doc.name);
    if (!k) return;
    if (!docMap.has(k)) docMap.set(k, { doc, brani: new Set() });
    if (brano) docMap.get(k).brani.add(brano);
  };
  const perId = id => docList.find(d => String(d.id) === String(id));
  const perNome = n => docList.find(d => fmPNorm(d.nome || d.name) === fmPNorm(n));
  (evento.programma || []).forEach(p => (p.docenti || []).forEach(d => {
    if (d) add(perId(d.docenteId) || perNome(d.docenteName), p.branoTitle || p.title);
  }));
  fmScalArricchita(evento.scaletta || [], evento.programma || []).forEach(it => {
    if (!it || it.tipo === 'intervento') return;
    fmSplitPerformer(it.performer).forEach(n => {
      const k = fmPNorm(n), doc = perNome(n);
      if (!doc) return;
      const isStu = stuList.some(x => fmPNorm(x.name || x.nome) === k);
      if (!isStu || (it.ruoli && it.ruoli[k] === 'docente')) add(doc, it.brano);
    });
  });
  (evento.prove || []).forEach(pr => [pr && pr.docenteId, ...((pr && pr.docentiExtra) || [])].forEach(id => {
    if (id != null && id !== '') add(perId(id));
  }));
  docMap.forEach(({ doc, brani }, k) => {
    const nome = doc.nome || doc.name;
    const strumenti = fmPStrumenti(nome, stuList, docList, courses, 'docente');
    const es = base.find(p => fmPNorm(p.studentName) === k);
    if (es) {
      es.docente = true; es.docenteStrumenti = strumenti;
      es.brani = [...new Set([...(es.brani || []), ...brani])];
    } else {
      base.push({ studentId: null, studentName: nome, brani: [...brani], docente: true, docenteStrumenti: strumenti });
    }
  });
  return base;
};

// [FM-SCALETTA-SYNC] ─── Esecutori della scaletta allineati a programma e lezioni ───────────────────
// La scaletta salvata (concerti.scaletta) tiene gli esecutori come testo libero ("Mario Rossi, Anna Verdi"),
// separato dal programma strutturato (concerti.programma, con studentId). Quando gli allievi cambiano nel
// programma o in una lezione, la scaletta salvata restava vecchia: derivePartecipanti() la rilegge come fonte e
// le modifiche andavano perse. Queste funzioni applicano alla scaletta SOLO la differenza (allievi tolti,
// rinominati, aggiunti): i nomi scritti a mano che non appartengono al programma restano intatti.
const fmScalNorm = s => String(s==null?'':s).toLowerCase().replace(/\s+/g,' ').trim();
const fmSplitPerformer = t => String(t||'').split(',').map(x=>x.trim()).filter(Boolean);
const fmNomiVoceProgramma = p => [
  ...((p&&p.allievi)||[]).map(a=>a&&a.studentName),
  ...((p&&p.docenti)||[]).map(d=>d&&d.docenteName),
].filter(Boolean);
// [FM-BRANI-RIPETUTI] Lo stesso brano può comparire più volte (esecutori diversi): ogni voce di scaletta ha un
// id stabile "vid" (per le voci nate dal programma coincide con l'id della voce di programma).
const fmScalConVid = items => {
  const lista = Array.isArray(items) ? items : [];
  const usati = new Set(lista.map(it => it && it.vid).filter(Boolean));
  const visti = new Set();
  return lista.map(it => {
    if (!it) return it;
    if (it.vid && !visti.has(it.vid)) { visti.add(it.vid); return it; }
    const base = fmScalNorm(it.brano);
    let n = 1; while (usati.has(base+'#'+n)) n++;
    usati.add(base+'#'+n); visti.add(base+'#'+n);
    return { ...it, vid: base+'#'+n };
  });
};
// Abbina ogni voce di scaletta alla "sua" voce di programma: 1) stesso id, 2) stesso titolo con più esecutori
// in comune. Ritorna un array allineato alla scaletta (null = voce senza corrispondente).
const fmAbbinaScaletta = (scaletta, prog) => {
  const sc = scaletta || [], pr = prog || [];
  const out = sc.map(() => null), usate = new Set();
  const titolo = p => fmScalNorm(p && (p.branoTitle||p.title));
  sc.forEach((it, i) => {
    const j = pr.findIndex((p, x) => !usate.has(x) && it && it.vid && p && p.id === it.vid);
    if (j >= 0) { out[i] = pr[j]; usate.add(j); }
  });
  const coppie = [];
  sc.forEach((it, i) => {
    if (!it || out[i] || it.tipo === 'intervento') return;   // [FM-INTERVENTO] mai abbinato a un brano del programma
    const nomi = new Set(fmSplitPerformer(it.performer).map(fmScalNorm));
    pr.forEach((p, j) => {
      if (usate.has(j) || titolo(p) !== fmScalNorm(it.brano)) return;
      coppie.push({ i, j, comuni: fmNomiVoceProgramma(p).filter(n => nomi.has(fmScalNorm(n))).length });
    });
  });
  coppie.sort((x, y) => y.comuni - x.comuni || x.i - y.i || x.j - y.j);
  coppie.forEach(c => { if (!out[c.i] && !usate.has(c.j)) { out[c.i] = pr[c.j]; usate.add(c.j); } });
  return out;
};
// [FM-ESECUTORE-RUOLO] Ruolo (allievo/docente) e strumento di ogni esecutore, ricavati dal programma strutturato.
// La scaletta tiene gli esecutori come testo libero: un docente che è anche allievo (stesso nome) non si distingueva
// e finiva sempre tra i partecipanti. Qui ogni voce di scaletta riceve ruoli = { "<nome norm.>": "allievo"|"docente" }
// e corsi = { "<nome norm.>": "Strumento" } (strumento scelto nel programma, anche diverso da quello che l'allievo studia).
// Ciò che è stato scelto A MANO nella voce di scaletta (item.ruoli / item.corsi) ha la precedenza. Non si salva mai.
const fmScalArricchita = (scaletta, programma) => {
  const sc = Array.isArray(scaletta) ? scaletta : [];
  const pr = Array.isArray(programma) ? programma : [];
  if (!sc.length || !pr.length) return sc;
  const abb = fmAbbinaScaletta(sc, pr);
  return sc.map((it, i) => {
    const p = abb[i];
    if (!it || !p) return it;
    const ruoli = {}, corsi = {};
    (p.allievi||[]).forEach(a => { if (!a || !a.studentName) return; const k = fmPNorm(a.studentName); ruoli[k] = 'allievo'; if (a.strumento) corsi[k] = a.strumento; });
    (p.docenti||[]).forEach(d => { if (!d || !d.docenteName) return; const k = fmPNorm(d.docenteName); if (!ruoli[k]) ruoli[k] = 'docente'; });
    return { ...it, ruoli: { ...ruoli, ...(it.ruoli||{}) }, corsi: { ...corsi, ...(it.corsi||{}) }, _ruoliProg: ruoli };
  });
};
const fmRiallineaScaletta = (scaletta, vecchioProg, nuovoProg) => {
  const sc = Array.isArray(scaletta) ? scaletta : [];
  if (sc.length === 0) return sc;
  const vecchi = fmAbbinaScaletta(sc, vecchioProg);
  const idVecchi = new Set((vecchioProg||[]).map(p => p && p.id).filter(Boolean));
  const nuoviById = new Map((nuovoProg||[]).filter(p => p && p.id).map(p => [p.id, p]));
  // voci di programma appena aggiunte: abbinabili solo alle voci di scaletta che non avevano un corrispondente
  const aggiunte = (nuovoProg||[]).filter(p => p && !idVecchi.has(p.id));
  const liberi = sc.map((it, i) => vecchi[i] ? null : it);
  const perAggiunte = fmAbbinaScaletta(liberi, aggiunte);
  return sc.map((it, i) => {
    if (!it) return it;
    const oP = vecchi[i];
    const nP = oP ? nuoviById.get(oP.id) : perAggiunte[i];
    if (!nP) return it;                       // voce manuale o brano non in programma: invariata
    const vecchiNomi = new Set(fmNomiVoceProgramma(oP).map(fmScalNorm));
    const nuoviNomi  = fmNomiVoceProgramma(nP);
    const nuoviSet   = new Set(nuoviNomi.map(fmScalNorm));
    // stesso allievo/docente (stesso id) con nome modificato → il nome in scaletta segue il nuovo
    const rinomina = new Map();
    if (oP) {
      [['allievi','studentId','studentName'],['docenti','docenteId','docenteName']].forEach(([lista,idK,nomeK]) => {
        (oP[lista]||[]).forEach(o => {
          const n = (nP[lista]||[]).find(x => x && o && x[idK]!=null && String(x[idK])===String(o[idK]));
          if (n && n[nomeK] && o[nomeK] && fmScalNorm(n[nomeK])!==fmScalNorm(o[nomeK])) rinomina.set(fmScalNorm(o[nomeK]), n[nomeK]);
        });
      });
    }
    const out = [];
    fmSplitPerformer(it.performer).forEach(n => {
      const kn = fmScalNorm(n);
      if (rinomina.has(kn)) { out.push(rinomina.get(kn)); return; }
      if (vecchiNomi.has(kn) && !nuoviSet.has(kn)) return;   // tolto dal programma → tolto anche dalla scaletta
      out.push(n);
    });
    nuoviNomi.forEach(n => {                                  // aggiunto al programma → aggiunto alla scaletta
      const kn = fmScalNorm(n);
      if (!vecchiNomi.has(kn) && !out.some(x => fmScalNorm(x)===kn)) out.push(n);
    });
    const performer = out.join(', ');
    return performer === (it.performer||'') ? it : { ...it, performer };
  });
};

// Un brano assegnato a un allievo in una lezione (individuale o collettiva) compare come esecutore anche
// nel programma e nella scaletta dei concerti (non conclusi) che contengono quel brano.
const fmSyncLezioneBraniConcerti = async (lesson) => {
  try {
    const sb = window.supabaseClient;
    if (!sb || !lesson) return;
    const ids = (lesson.repertorioIds||[]).map(String).filter(Boolean);
    if (ids.length === 0) return;
    const allStu = (window.__FM_DATA__ && window.__FM_DATA__.students) || [];
    let studs = [];
    if (Array.isArray(lesson.students) && lesson.students.length > 0) {
      studs = lesson.students.filter(s => s && s.id!=null && (s.name||s.nome)).map(s => ({ id:s.id, name:s.name||s.nome }));
    } else {
      const perId = (lesson.studentId!=null && lesson.studentId!=='') ? allStu.find(s => String(s.id)===String(lesson.studentId)) : null;
      const st = perId || (lesson.student ? allStu.find(s => fmScalNorm(s.name||s.nome)===fmScalNorm(lesson.student)) : null);
      if (st) studs = [{ id: st.id, name: st.name||st.nome }];
    }
    if (studs.length === 0) return;
    const rep = window.__repertorio__ || [];
    const titoliNorm = new Set(ids.map(id => { const b = rep.find(r => String(r.id)===id); return b ? fmScalNorm(b.title||b.titolo) : ''; }).filter(Boolean));
    const { data: righe, error } = await sb.from('concerti').select('id,tipo,stato,programma,scaletta,partecipanti');
    if (error) { console.warn('[FM] sync lezione→concerti (lettura):', error.message); return; }
    const pjArr = v => { if(!v) return []; if(Array.isArray(v)) return v; try { const r=JSON.parse(v); return Array.isArray(r)?r:[]; } catch(e) { return []; } };
    let toccati = 0;
    for (const row of (righe||[])) {
      if (row.stato === 'completato' || row.stato === 'annullato') continue;
      const prog = pjArr(row.programma), scal = pjArr(row.scaletta);
      let cambiato = false;
      // [FM-FIX-VERSIONE-CONCERTO] l'allievo entra nel concerto SOLO se la versione del brano nel programma è quella
      // scelta nella lezione (versione non indicata = prima versione); le altre versioni dello stesso brano restano intatte
      const _vOk = p => {
        const lv = (lesson.repertorioVersioni||{})[p.branoId];
        const lvN = (lv != null && lv !== '') ? Number(lv) : 0;
        const pvN = p.versioneIdx != null ? Number(p.versioneIdx) : 0;
        return lvN === pvN;
      };
      const _titoliRow = new Set(titoliNorm);
      prog.forEach(p => { if (p && ids.includes(String(p.branoId)) && !_vOk(p)) { const t = fmScalNorm(p.branoTitle||p.title); if (t && !prog.some(q => q && q!==p && fmScalNorm(q.branoTitle||q.title)===t && ids.includes(String(q.branoId)) && _vOk(q))) _titoliRow.delete(t); } });
      // [FM-BRANI-RIPETUTI] stesso brano più volte nel programma: l'allievo resta nella sua esecuzione; se non è in
      // nessuna entra in una senza allievi (o nell'unica presente), altrimenti il programma non viene toccato
      const nuovoProg = prog.slice();
      new Set(prog.filter(p => p && ids.includes(String(p.branoId)) && _vOk(p)).map(p => String(p.branoId))).forEach(bid => {
        const idx = prog.map((p, i) => (p && String(p.branoId)===bid && _vOk(p)) ? i : -1).filter(i => i >= 0);
        studs.forEach(s => {
          if (idx.some(i => (nuovoProg[i].allievi||[]).some(a => a && String(a.studentId)===String(s.id)))) return;
          const dove = idx.length === 1 ? idx[0] : idx.find(i => !(prog[i].allievi||[]).length);
          if (dove == null) return;
          nuovoProg[dove] = { ...nuovoProg[dove], allievi: [...(nuovoProg[dove].allievi||[]), { studentId: s.id, studentName: s.name }] };
          cambiato = true;
        });
      });
      let nuovaScal = fmRiallineaScaletta(scal, prog, nuovoProg);
      // voci di scaletta senza corrispondente nel programma (testo libero) con lo stesso titolo del brano
      const _quante = {}; nuovaScal.forEach(it => { if (it) { const t = fmScalNorm(it.brano); _quante[t] = (_quante[t]||0) + 1; } });
      nuovaScal = nuovaScal.map(it => {
        if (!it || it.tipo === 'intervento' || !_titoliRow.has(fmScalNorm(it.brano))) return it;
        if (_quante[fmScalNorm(it.brano)] > 1) return it;   // [FM-BRANI-RIPETUTI] allineate solo tramite programma
        const nomi = fmSplitPerformer(it.performer);
        const mancanti = studs.map(s => s.name).filter(n => !nomi.some(x => fmScalNorm(x)===fmScalNorm(n)));
        if (mancanti.length === 0) return it;
        cambiato = true;
        return { ...it, performer: [...nomi, ...mancanti].join(', ') };
      });
      if (!cambiato) continue;
      const { error: errUp } = await sb.from('concerti').update({ programma: nuovoProg, scaletta: nuovaScal }).eq('id', row.id);
      if (errUp) { console.warn('[FM] sync lezione→concerto', row.id, errUp.message); continue; }
      toccati++;
      try { await fmSyncPartecipantiConcerto(row.id, derivePartecipanti({ ...row, programma: nuovoProg, scaletta: nuovaScal, partecipanti: pjArr(row.partecipanti) }, allStu)); }
      catch(e) { console.warn('[FM] sync partecipanti (da lezione)', row.id, e && e.message); }
    }
    if (toccati > 0 && window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__();
  } catch(e) { console.warn('[FM] fmSyncLezioneBraniConcerti:', e && e.message); }
};

// [FM-FIX-BRANO-CONCERTO] Sincronizza la tabella relazionale concerti_partecipanti (fonte di verità).
// Globale: usata sia dalla vista Eventi sia dal salvataggio di un brano collegato a un concerto (Repertorio).
const fmSyncPartecipantiConcerto = async (concertoId, partecipanti) => {
  const sb = window.supabaseClient; if (!sb) return;
  const { error: errDel } = await sb.from('concerti_partecipanti').delete().eq('concerto_id', concertoId);
  if (errDel) { console.warn('[FM] concerti_partecipanti delete:', errDel.message); throw new Error(errDel.message); }
  const lista = (partecipanti||[]).filter(p=>p.studentId);
  if (lista.length === 0) return;
  const righe = lista.map(p => ({
    concerto_id: concertoId,
    studente_id: parseInt(p.studentId)||p.studentId,
    studente_nome: p.studentName||'',
    brani: p.brani||[],
  }));
  const { error } = await sb.from('concerti_partecipanti').insert(righe);
  if (error) { console.warn('[FM] concerti_partecipanti insert:', error.message); throw new Error(error.message); }
};

// [FM-LISTA-BRANI] Tab "Lista brani" del concerto: admin e docente compilano la lista dei brani
// proposti; l'allievo la consulta (sola lettura) per scegliere cosa cantare/suonare.
// Dati: evento.listaBrani = [{id, titolo, autore, per:'canto'|'strumento'|'entrambi', note}]
// (colonna concerti.lista_brani — vedi migrazione_lista_brani_concerti.sql)
const LISTA_BRANI_PER = {
  canto:     { label:'🎤 Canto',               hex:'#7c4dff' },
  strumento: { label:'🎹 Strumento',           hex:'#1e88e5' },
  entrambi:  { label:'🎤🎹 Canto e strumento', hex:'#43a047' },
};
const ListaBraniTab = ({ evento, canEdit, onSaveLista, brani: braniCatalog }) => {
  const lista = Array.isArray(evento.listaBrani) ? evento.listaBrani : [];
  const cat = braniCatalog || [];
  const vuoto = { titolo:'', autore:'', per:'entrambi', note:'' };
  const [showForm, setShowForm] = React.useState(false);
  const [editId, setEditId] = React.useState(null);
  const [f, setF] = React.useState(vuoto);
  const [q, setQ] = React.useState('');
  const [fPer, setFPer] = React.useState('');
  const inp = { width:'100%', boxSizing:'border-box', background:C.bg, border:'1px solid '+C.border, borderRadius:7,
    color:C.text, fontSize:13, padding:'8px 12px', fontFamily:"'Open Sans',sans-serif" };
  const lbl = { fontSize:10, color:C.textMuted, display:'block', marginBottom:4, letterSpacing:'.06em', textTransform:'uppercase' };

  const salva = nuova => onSaveLista({ ...evento, listaBrani: nuova });
  const chiudi = () => { setShowForm(false); setEditId(null); setF(vuoto); };
  const onTitolo = v => {
    const m = cat.find(b => ((b.title||'')+(b.composer?' – '+b.composer:'')) === v);
    setF(prev => m ? { ...prev, titolo: m.title||v, autore: prev.autore || m.composer || '' } : { ...prev, titolo: v });
  };
  const conferma = () => {
    const titolo = (f.titolo||'').trim();
    if (!titolo) return alert('Il titolo del brano è obbligatorio');
    const autore = (f.autore||'').trim();
    const dup = lista.some(b => b.id !== editId && (b.titolo||'').trim().toLowerCase() === titolo.toLowerCase()
      && (b.autore||'').trim().toLowerCase() === autore.toLowerCase());
    if (dup && !confirm('Questo brano è già nella lista. Aggiungerlo comunque?')) return;
    const voce = { id: editId || uid(), titolo, autore, per: f.per || 'entrambi', note: (f.note||'').trim() };
    salva(editId ? lista.map(b => b.id === editId ? voce : b) : [...lista, voce]);
    chiudi();
  };
  const modifica = b => { setEditId(b.id); setF({ titolo:b.titolo||'', autore:b.autore||'', per:b.per||'entrambi', note:b.note||'' }); setShowForm(true); };
  const elimina = b => { if (confirm('Rimuovere "'+(b.titolo||'brano')+'" dalla lista?')) salva(lista.filter(x => x.id !== b.id)); };

  const qq = q.trim().toLowerCase();
  const visibili = lista.filter(b =>
    (!fPer || b.per === fPer || b.per === 'entrambi')
    && (!qq || (b.titolo||'').toLowerCase().includes(qq) || (b.autore||'').toLowerCase().includes(qq)));

  const chip = (val, label) => React.createElement('button', { key: val||'tutti', onClick: ()=>setFPer(val),
    style:{ fontSize:12, padding:'5px 12px', borderRadius:16, cursor:'pointer', fontFamily:"'Open Sans',sans-serif",
      border:'1px solid '+(fPer===val?C.gold:C.border), background:fPer===val?C.goldBg:C.bg, color:fPer===val?C.gold:C.textMuted } }, label);

  return React.createElement('div', { style:{ maxWidth:760, display:'flex', flexDirection:'column', gap:14 } },
    React.createElement('div', { style:{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' } },
      React.createElement('div', { style:{ flex:1, minWidth:200 } },
        React.createElement('div', { style:{ fontSize:15, fontWeight:600 } }, 'Lista brani'),
        React.createElement('div', { style:{ fontSize:12, color:C.textMuted, marginTop:2 } },
          canEdit ? 'Brani proposti tra cui gli allievi potranno scegliere cosa cantare/suonare al concerto.'
                  : 'Brani tra cui scegliere cosa cantare/suonare al concerto. Per la tua scelta parlane con il tuo insegnante.')),
      canEdit && React.createElement('button', { onClick: ()=>{ if (showForm) chiudi(); else setShowForm(true); },
        style:{ fontSize:12, padding:'6px 12px', borderRadius:7, border:'1px solid '+C.goldDim, background:C.goldBg, color:C.gold, cursor:'pointer' } },
        showForm ? '✕ Annulla' : '+ Aggiungi brano')),

    canEdit && showForm && React.createElement('div', { style:{ background:C.surface, border:'1px solid '+C.goldDim, borderRadius:10, padding:16, display:'flex', flexDirection:'column', gap:10 } },
      React.createElement('div', { style:{ fontSize:11, color:C.gold, fontWeight:600, letterSpacing:'.06em', textTransform:'uppercase' } }, editId ? 'Modifica brano' : 'Nuovo brano in lista'),
      React.createElement('div', { style:{ display:'flex', gap:8, flexWrap:'wrap' } },
        React.createElement('div', { style:{ flex:'2 1 200px' } },
          React.createElement('label', { style:lbl }, 'Titolo brano *'),
          React.createElement('input', { value:f.titolo, onChange:e=>onTitolo(e.target.value), list:'lista-brani-catalogo', placeholder:'Es. Hallelujah', style:inp }),
          React.createElement('datalist', { id:'lista-brani-catalogo' },
            cat.map(b => React.createElement('option', { key:b.id, value:(b.title||'')+(b.composer?' – '+b.composer:'') })))),
        React.createElement('div', { style:{ flex:'1 1 150px' } },
          React.createElement('label', { style:lbl }, 'Autore / artista'),
          React.createElement('input', { value:f.autore, onChange:e=>setF(prev=>({...prev, autore:e.target.value})), placeholder:'Es. Leonard Cohen', style:inp }))),
      React.createElement('div', null,
        React.createElement('label', { style:lbl }, 'Adatto per'),
        React.createElement('div', { style:{ display:'flex', gap:6, flexWrap:'wrap' } },
          Object.keys(LISTA_BRANI_PER).map(k => React.createElement('button', { key:k, onClick:()=>setF(prev=>({...prev, per:k})),
            style:{ fontSize:12, padding:'6px 12px', borderRadius:16, cursor:'pointer', fontFamily:"'Open Sans',sans-serif",
              border:'1px solid '+(f.per===k?LISTA_BRANI_PER[k].hex:C.border), background:f.per===k?LISTA_BRANI_PER[k].hex+'20':C.bg,
              color:f.per===k?LISTA_BRANI_PER[k].hex:C.textMuted } }, LISTA_BRANI_PER[k].label)))),
      React.createElement('div', null,
        React.createElement('label', { style:lbl }, 'Note (facoltative)'),
        React.createElement('input', { value:f.note, onChange:e=>setF(prev=>({...prev, note:e.target.value})), onKeyDown:e=>{ if (e.key==='Enter') conferma(); },
          placeholder:'Es. tonalità, durata, base disponibile…', style:inp })),
      React.createElement('button', { onClick:conferma, style:{ alignSelf:'flex-start', padding:'7px 18px', borderRadius:7, border:'none', background:C.gold, color:'#ffffff', cursor:'pointer', fontSize:13, fontWeight:600, fontFamily:"'Open Sans',sans-serif" } },
        editId ? 'Salva modifiche' : 'Aggiungi')),

    lista.length > 0 && React.createElement('div', { style:{ display:'flex', gap:8, flexWrap:'wrap', alignItems:'center' } },
      React.createElement('input', { value:q, onChange:e=>setQ(e.target.value), placeholder:'Cerca per titolo o autore…', style:{ ...inp, flex:'1 1 200px', width:'auto' } }),
      chip('', 'Tutti'), chip('canto', '🎤 Canto'), chip('strumento', '🎹 Strumento')),

    lista.length === 0 && React.createElement('div', { style:{ textAlign:'center', padding:'48px 0', color:C.textDim, border:'1px dashed '+C.border, borderRadius:12 } },
      React.createElement(Ic, { n:'music', size:32, stroke:C.textDim }),
      React.createElement('p', { style:{ marginTop:12, fontSize:14, fontWeight:500 } }, 'Nessun brano in lista'),
      React.createElement('p', { style:{ fontSize:12, marginTop:6 } }, canEdit ? 'Aggiungi i brani tra cui gli allievi potranno scegliere.' : 'La lista non è ancora stata pubblicata: riprova più avanti.')),

    lista.length > 0 && visibili.length === 0 && React.createElement('div', { style:{ textAlign:'center', padding:'24px 0', color:C.textDim, fontSize:13 } }, 'Nessun brano corrisponde alla ricerca.'),

    visibili.length > 0 && React.createElement('div', { style:{ display:'flex', flexDirection:'column', gap:8 } },
      visibili.map((b, i) => {
        const per = LISTA_BRANI_PER[b.per] || LISTA_BRANI_PER.entrambi;
        return React.createElement('div', { key: b.id || i, style:{ display:'flex', alignItems:'center', gap:12, background:C.surface, border:'1px solid '+C.border, borderRadius:10, padding:'10px 14px' } },
          React.createElement('div', { style:{ width:26, height:26, borderRadius:13, background:C.goldBg, color:C.gold, display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, flexShrink:0 } }, i+1),
          React.createElement('div', { style:{ flex:1, minWidth:0 } },
            React.createElement('div', { style:{ fontSize:14, fontWeight:600, wordBreak:'break-word' } }, b.titolo),
            (b.autore || b.note) && React.createElement('div', { style:{ fontSize:12, color:C.textMuted, marginTop:2, wordBreak:'break-word' } }, [b.autore, b.note].filter(Boolean).join(' · '))),
          React.createElement('span', { style:{ fontSize:11, fontWeight:600, padding:'3px 10px', borderRadius:12, background:per.hex+'18', color:per.hex, border:'1px solid '+per.hex+'40', whiteSpace:'nowrap', flexShrink:0 } }, per.label),
          canEdit && React.createElement('button', { onClick:()=>modifica(b), title:'Modifica', style:{ background:'none', border:'1px solid '+C.border, borderRadius:7, padding:'5px 7px', cursor:'pointer', display:'flex' } }, React.createElement(Ic, { n:'edit', size:12, stroke:C.textMuted })),
          canEdit && React.createElement('button', { onClick:()=>elimina(b), title:'Rimuovi', style:{ background:C.redBg, border:'1px solid '+C.redBorder, borderRadius:7, padding:'5px 7px', cursor:'pointer', display:'flex' } }, React.createElement(Ic, { n:'trash', size:12, stroke:C.red })));
      })));
};

// ── [FM-PROVE] Tab PROVE del concerto ────────────────────────────────────────────────────────────
// evento.prove = [{ id, data, ora, durata, brani:[titoli dalla scaletta], docentiExtra:[idDocente],
//                   docenteId (principale), corsoId (corso collettivo), sala, lessonId }]
// Colonna DB: concerti.prove (jsonb) — vedi migrazione_prove_concerti.sql
// Partecipanti e docenti convocati si ricavano dai brani scelti (esecutori della scaletta).
// Se un esecutore frequenta più corsi, il corso/strumento scelto per quel brano è in scaletta[i].corsi
// = { "<nome normalizzato>": "Strumento" } (select nella tab Scaletta).
const fmPNorm = s => String(s==null?'':s).toLowerCase().replace(/(^|\s)(prof\.?ssa|prof\.?|m°|maestro|maestra)(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
const fmPEsc  = t => String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
// Strumenti/corsi di una persona (allievo: strumento + extra; docente: corsi assegnati)
const fmPStrumenti = (nome, students, docenti, courses, ruolo) => {
  const k = fmPNorm(nome);
  const stu = ruolo === 'docente' ? null : (students||[]).find(s => fmPNorm(s.name||s.nome) === k);   // [FM-ESECUTORE-RUOLO]
  if (stu) return [stu.instrument||stu.corso, ...(stu.extraInstruments||[])].filter(Boolean);
  const doc = (docenti||[]).find(d => fmPNorm(d.nome||d.name) === k);
  if (!doc) return [];
  const ids = (doc.corsi||[]).map(String);
  let st = (courses||[]).filter(c => (c.tipo||c.type)!=='collettivo' && (ids.includes(String(c.id)) || (c.docenti||[]).map(String).includes(String(doc.id)))).map(c => c.name||c.nome);
  if (st.length === 0) st = Array.isArray(doc.strumenti) ? doc.strumenti : String(doc.strumenti||'').split('·').map(x=>x.trim()).filter(Boolean);
  return st;
};
// { tipo:'allievo'|'docente'|'altro', id, nome, strumenti }
const fmPPersona = (nome, students, docenti, courses, ruolo) => {
  const k = fmPNorm(nome);
  const stu = (students||[]).find(s => fmPNorm(s.name||s.nome) === k);
  const doc = (docenti||[]).find(d => fmPNorm(d.nome||d.name) === k);
  // [FM-ESECUTORE-RUOLO] nome sia di allievo che di docente: decide il ruolo scelto (default: allievo, come prima)
  if (doc && (ruolo === 'docente' || !stu)) return { tipo:'docente', id:doc.id, nome:doc.nome||doc.name, strumenti:fmPStrumenti(nome, students, docenti, courses, 'docente') };
  if (stu) return { tipo:'allievo', id:stu.id, nome:stu.name||stu.nome, strumenti:fmPStrumenti(nome, students, docenti, courses, 'allievo') };
  return { tipo:'altro', id:null, nome:String(nome||'').trim(), strumenti:[] };
};
// [FM-BRANI-RIPETUTI] prova.brani = titoli scelti; prova.voci (allineato) = id della singola esecuzione in scaletta.
// Le prove salvate prima non hanno "voci": il titolo vale per tutte le esecuzioni di quel brano.
const fmProvaScelte = prova => ((prova&&prova.brani)||[]).map((t, i) => ({ t, v: ((prova&&prova.voci)||[])[i] || null }));
const fmProvaStesseVoci = (scaletta, titolo) => (scaletta||[]).filter(x => x && fmScalNorm(x.brano) === fmScalNorm(titolo));
const fmProvaCorrisponde = (s, it, scaletta) => fmScalNorm(s.t) === fmScalNorm(it.brano)
  && (!s.v || s.v === it.vid || fmProvaStesseVoci(scaletta, it.brano).length === 1);
const fmProvaInclude = (prova, it, scaletta) => fmProvaScelte(prova).some(s => fmProvaCorrisponde(s, it, scaletta));
const fmProvaDaScelte = scelte => ({ brani: scelte.map(s => s.t), voci: scelte.map(s => s.v) });
const fmProvaAggiungiTogli = (prova, it, scaletta) => {
  const scelte = fmProvaScelte(prova);
  if (!fmProvaInclude(prova, it, scaletta)) return fmProvaDaScelte([...scelte, { t: it.brano, v: it.vid || null }]);
  return fmProvaDaScelte(scelte.flatMap(s => {
    if (!fmProvaCorrisponde(s, it, scaletta)) return [s];
    // scelta "per titolo" (vecchia): togliendo un'esecuzione restano le altre
    return s.v ? [] : fmProvaStesseVoci(scaletta, s.t).filter(x => x.vid !== it.vid).map(x => ({ t: x.brano, v: x.vid || null }));
  }));
};
// Un brano non si ripete tra prove dello STESSO giorno; in giorni diversi si può riscegliere
const fmProvaAltraStessoGiorno = (prove, prova, it, scaletta) => !prova.data ? null
  : (prove||[]).find(o => o.id !== prova.id && o.data === prova.data && fmProvaInclude(o, it, scaletta)) || null;
// Con brani ripetuti in scaletta il titolo è seguito dagli esecutori, per distinguerli
const fmProvaEtichettaVoce = (it, scaletta) => fmProvaStesseVoci(scaletta, it.brano).length > 1
  ? it.brano + ' — ' + (it.performer || 'esecuzione ' + (fmProvaStesseVoci(scaletta, it.brano).findIndex(x => x.vid === it.vid) + 1))
  : it.brano;
const fmProvaEtichetteBrani = (prova, scaletta) => {
  const out = [];
  fmProvaScelte(prova).forEach(s => {
    const voci = (scaletta||[]).filter(it => it && fmProvaCorrisponde(s, it, scaletta));
    (voci.length ? voci.map(it => fmProvaEtichettaVoce(it, scaletta)) : [s.t]).forEach(e => { if (!out.includes(e)) out.push(e); });
  });
  return out;
};
const fmProvaTitoli = prova => [...new Map(((prova&&prova.brani)||[]).map(b => [fmScalNorm(b), String(b).trim()])).values()].filter(Boolean);
// Partecipanti e docenti (da esecutori) per i brani scelti di una prova
const fmProvaCalcola = (prova, scaletta, students, docenti, courses) => {
  const items = (scaletta||[]).filter(it => it && fmProvaInclude(prova, it, scaletta));
  const part = new Map(), docAuto = new Map();
  items.forEach(it => fmSplitPerformer(it.performer).forEach(n => {
    const k = fmPNorm(n); if (!k) return;
    const p = fmPPersona(n, students, docenti, courses, it.ruoli && it.ruoli[k]);   // [FM-ESECUTORE-RUOLO]
    if (p.tipo === 'docente') { if (!docAuto.has(String(p.id))) docAuto.set(String(p.id), { id:String(p.id), nome:p.nome }); return; }
    const key = p.tipo === 'allievo' ? 'a'+String(p.id) : 'n'+k;
    if (!part.has(key)) part.set(key, { tipo:p.tipo, id:p.id, nome:p.nome, strumenti:p.strumenti, scelti:[] });
    const e = part.get(key);
    const sel = it.corsi && it.corsi[k];
    if (sel && !e.scelti.includes(sel)) e.scelti.push(sel);   // [FM-ESECUTORE-STRUMENTO] anche uno strumento diverso da quelli che studia
  }));
  const extra = ((prova&&prova.docentiExtra)||[]).map(String);
  const docIds = [...new Set([...docAuto.keys(), ...extra])].filter(id => (docenti||[]).some(d => String(d.id) === id));
  const docentiConv = docIds.map(id => { const d = (docenti||[]).find(x => String(x.id) === id); return { id, nome:(d&&(d.nome||d.name))||'', auto:docAuto.has(id) }; });
  return { partecipanti:[...part.values()], docentiConv };
};
// "Mario Rossi (Chitarra)": il corso si mostra solo se l'esecutore ne ha più d'uno e ne è stato scelto uno
const fmProvaEtichettaPart = p => (p.scelti.length && (p.strumenti.length > 1 || p.scelti.some(x => !p.strumenti.includes(x)))) ? (p.nome+' ('+p.scelti.join(', ')+')') : p.nome;
// Docente principale effettivo (quello scelto, se è tra i convocati, altrimenti il primo)
const fmProvaPrincipale = (prova, docentiConv) => {
  const ids = (docentiConv||[]).map(d => d.id);
  return (prova && prova.docenteId != null && ids.includes(String(prova.docenteId))) ? String(prova.docenteId) : (ids[0] || '');
};
// Corso collettivo di default per le prove: uno che sembri "prove/insieme/band", altrimenti il primo
const fmProvaCorsoDefault = courses => {
  const coll = (courses||[]).filter(c => (c.type||c.tipo) === 'collettivo');
  return coll.find(c => /prov|insieme|band|concert|saggio/i.test(c.name||c.nome||'')) || coll[0] || null;
};
// Prova → lezione collettiva (stessa forma di CollectiveLessonForm). Ritorna { lezione } oppure { errore }
const fmProvaALezione = (prova, evento, ctx) => {
  const { scaletta, students, docenti, courses, existing } = ctx;
  if (!prova.data) return { errore: 'manca la data' };
  if (!prova.ora)  return { errore: 'manca l\'orario' };
  if (!(prova.brani||[]).length) return { errore: 'nessun brano selezionato' };
  const corso = (courses||[]).find(c => String(c.id) === String(prova.corsoId)) || fmProvaCorsoDefault(courses);
  if (!corso) return { errore: 'nessun corso collettivo disponibile (creane uno in Corsi)' };
  const calc = fmProvaCalcola(prova, scaletta, students, docenti, courses);
  const principale = fmProvaPrincipale(prova, calc.docentiConv);
  if (!principale) return { errore: 'nessun docente: aggiungi almeno un docente convocato' };
  const teacherObj = (docenti||[]).find(d => String(d.id) === principale);
  const studObjs = calc.partecipanti.filter(p => p.tipo === 'allievo').map(p => {
    const s = (students||[]).find(x => String(x.id) === String(p.id)) || {};
    return { id:p.id, name:p.nome, instrument:(p.scelti.length ? p.scelti.join(' / ') : (p.strumenti[0]||s.instrument||'')), level:s.level||'',
             attendance:(existing && (existing.students||[]).find(x => String(x.id) === String(p.id)) || {}).attendance || '' };
  });
  if (!studObjs.length) return { errore: 'nessun allievo tra gli esecutori dei brani scelti' };
  const rooms = (typeof ROOMS === 'function') ? ROOMS() : [];
  const lezione = {
    ...(existing || {}),
    id: (existing && existing.id) || uid(),
    tipo: 'collettivo',
    courseId: corso.id, courseName: corso.name||corso.nome,
    date: prova.data, hour: prova.ora,
    teacher: (teacherObj && (teacherObj.nome||teacherObj.name)) || '', teacherId: principale,
    room: prova.sala || (existing && existing.room) || rooms[0] || '',
    topic: 'Prova — ' + (evento.titolo||'concerto'),
    notes: 'Brani: ' + fmProvaEtichetteBrani(prova, scaletta).join(', '),
    exercises: (existing && existing.exercises) || '',
    recurrence: 'Nessuna',
    attendance: (existing && existing.attendance) || '',
    inRecupero: (existing && existing.inRecupero) || false,
    recuperoScadenza: (existing && existing.recuperoScadenza) || null,
    student: corso.name||corso.nome, instrument: 'Vari',
    students: studObjs,
    repertorioIds: (existing && existing.repertorioIds) || [],
    durata: Number(prova.durata) || 60,
    gruppoId: (existing && existing.gruppoId) || null, gruppoNome: (existing && existing.gruppoNome) || null,
    etichetta: fmProvaTitoli(prova).join(' | '),   // brani da provare, es. "Brano A | Brano B"
    docentiConvocati: calc.docentiConv.map(d => d.id).filter(id => id !== principale),
    provaConcertoId: evento.id,   // [FM-PROVE-COMPENSO] pagata a tutti i docenti coinvolti come "PROVE CONCERTO"
  };
  return { lezione };
};

// [FM-PROVE-ORDINE] Ordina le prove per data e orario (senza data sempre in fondo). dir: 'asc' | 'desc'
const fmProveOrdina = (prove, dir) => {
  const segno = dir === 'desc' ? -1 : 1;
  return (prove||[]).map((p, i) => ({ p, i })).sort((a, b) => {
    const da = a.p.data || '', db = b.p.data || '';
    if (!da && !db) return a.i - b.i;
    if (!da) return 1;
    if (!db) return -1;
    return segno * (da.localeCompare(db) || String(a.p.ora||'').localeCompare(String(b.p.ora||''))) || a.i - b.i;
  }).map(x => x.p);
};
// [FM-PROVE-ORDINE] Raggruppa per giorno mantenendo l'ordine di prima comparsa: [{ key, data, prove:[...] }]
const fmProveRaggruppa = (prove) => {
  const out = [], idx = new Map();
  (prove||[]).forEach(p => {
    const k = p.data || '__senza';
    if (!idx.has(k)) { idx.set(k, out.length); out.push({ key:k, data:p.data || '', prove:[] }); }
    out[idx.get(k)].prove.push(p);
  });
  return out;
};

const ProveTab = ({ evento, students, docenti, courses, lessons, setLessons, onUpdateProve }) => {
  const h = React.createElement;
  const prove = Array.isArray(evento.prove) ? evento.prove : [];
  const [aperte, setAperte] = React.useState({});   // dettagli aperti per prova (id → true)
  const [chiusi,  setChiusi]  = React.useState({});   // giorni compressi (data → true)
  const [dir,     setDir]     = React.useState(null); // ordinamento scelto con il pulsante: null | 'asc' | 'desc'
  const scaletta = fmScalArricchita(fmScalConVid((evento.scaletta && evento.scaletta.length > 0) ? evento.scaletta
    : (evento.programma||[]).map(p => ({ brano: p.branoTitle||p.title||'', performer: fmNomiVoceProgramma(p).join(', '), ...(p.id ? { vid:p.id } : {}) })).filter(x => x.brano)), evento.programma);   // [FM-ESECUTORE-RUOLO]
  const braniScaletta = scaletta.filter(s => s && s.brano && s.tipo !== 'intervento');   // [FM-INTERVENTO] le prove sono solo per i brani
  const collettivi = (courses||[]).filter(c => (c.type||c.tipo) === 'collettivo');
  const sale = (typeof ROOMS === 'function') ? ROOMS() : [];
  const calc = p => fmProvaCalcola(p, scaletta, students, docenti, courses);
  const salva = nuove => onUpdateProve({ ...evento, prove: nuove });
  const upd = (id, patch) => salva(prove.map(p => p.id === id ? { ...p, ...patch } : p));
  const addProva = () => {
    const ultima = prove[prove.length-1];
    const nuovaId = uid();
    setAperte(o => ({ ...o, [nuovaId]: true }));   // la nuova prova si apre per scegliere subito data e brani
    salva([...prove, { id: nuovaId, data: '', ora: (ultima && ultima.ora) || '18:00', durata: (ultima && ultima.durata) || 60,
      brani: [], docentiExtra: [], docenteId: '', corsoId: (ultima && ultima.corsoId) || ((fmProvaCorsoDefault(courses)||{}).id || ''),
      sala: (ultima && ultima.sala) || sale[0] || '', lessonId: null }]);
  };
  const delProva = id => {
    const p = prove.find(x => x.id === id);
    if (p && p.lessonId && !confirm('Questa prova ha una lezione collegata in calendario.\nElimino solo la prova (la lezione resta nel calendario)?')) return;
    salva(prove.filter(x => x.id !== id));
  };
  const toggleBrano = (p, it) => upd(p.id, fmProvaAggiungiTogli(p, it, scaletta));
  // Cambiando giorno, i brani già in un'altra prova di quel giorno vengono tolti da questa
  const cambiaGiorno = (p, data) => {
    const doppi = braniScaletta.filter(it => fmProvaInclude(p, it, scaletta) && fmProvaAltraStessoGiorno(prove, { ...p, data }, it, scaletta));
    const nuova = doppi.reduce((acc, it) => ({ ...acc, ...fmProvaAggiungiTogli(acc, it, scaletta) }), { ...p, data });
    if (doppi.length) alert('Tolti da questa prova perché già presenti in un\'altra prova dello stesso giorno:\n\n' + doppi.map(it => fmProvaEtichettaVoce(it, scaletta)).join('\n'));
    upd(p.id, nuova);
  };
  const fmtGiorno = d => d ? new Date(d+'T00:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}) : '—';

  // ── Aggiungi / aggiorna le lezioni collettive nel calendario ──
  const aggiungiInCalendario = () => {
    if (typeof setLessons !== 'function') { alert('Calendario non disponibile da questa schermata.'); return; }
    if (!prove.length) { alert('Aggiungi prima almeno una prova.'); return; }
    const errori = [], nuoveProve = [], daAggiungere = [], daAggiornare = [];
    const tutte = lessons || [];
    prove.forEach(p => {
      const existing = p.lessonId ? tutte.find(l => String(l.id) === String(p.lessonId)) : null;
      const r = fmProvaALezione(p, evento, { scaletta, students, docenti, courses, existing });
      if (r.errore) { errori.push((p.data ? fmtGiorno(p.data) : 'Prova senza data') + ': ' + r.errore); nuoveProve.push(p); return; }
      const conflitti = (typeof trovaConflittiOrario === 'function') ? trovaConflittiOrario(r.lezione, tutte) : [];
      if (conflitti.length) errori.push(fmtGiorno(p.data) + ' ' + p.ora + ': attenzione, sovrapposta a ' + conflitti.map(c => (c.student||c.teacher||'una lezione') + ' (' + c.hour + ')').join(', ') + ' — inserita comunque');
      (existing ? daAggiornare : daAggiungere).push(r.lezione);
      nuoveProve.push({ ...p, lessonId: r.lezione.id });
    });
    if (!daAggiungere.length && !daAggiornare.length) { alert('Nessuna lezione creata:\n\n' + errori.join('\n')); return; }
    const msg = 'Aggiungo ' + daAggiungere.length + ' lezioni collettive e aggiorno ' + daAggiornare.length + ' già presenti in calendario.' + (errori.length ? '\n\nNote:\n' + errori.join('\n') : '') + '\n\nProcedo?';
    if (!confirm(msg)) return;
    const ids = new Map(daAggiornare.map(l => [String(l.id), l]));
    setLessons(prev => [...prev.map(l => ids.has(String(l.id)) ? ids.get(String(l.id)) : l), ...daAggiungere]);
    salva(nuoveProve);
  };

  // ── Stampa ──
  const stampa = () => {
    const w = window.fmFinestraStampa({ titolo: 'Prove — ' + (evento.titolo||'') });
    if (!w) { alert('Abilita i popup per stampare'); return; }
    const ordinate = fmProveOrdina(prove, 'asc');
    const perGiorno = {}; ordinate.forEach(p => { perGiorno[p.data||''] = (perGiorno[p.data||''] || 0) + 1; });
    const giaStampati = new Set();
    const righe = ordinate.map(p => {
      const c = calc(p);
      // prove dello stesso giorno: la cella GIORNO è unita (rowspan) e compare una sola volta
      const k = p.data || '';
      const cellaGiorno = giaStampati.has(k) ? '' : '<td class="g" rowspan="' + perGiorno[k] + '">' + fmPEsc(fmtGiorno(p.data)) + '</td>';
      giaStampati.add(k);
      return '<tr>' + cellaGiorno + '<td>' + fmPEsc(p.ora||'') + '</td><td class="c">' + fmPEsc(p.durata||'') + '</td>'
        + '<td>' + fmProvaEtichetteBrani(p, scaletta).map(b => fmPEsc(b)).join('<br>') + '</td>'
        + '<td>' + c.partecipanti.map(x => fmPEsc(fmProvaEtichettaPart(x))).join('<br>') + '</td>'
        + '<td>' + c.docentiConv.map(d => fmPEsc(d.nome)).join('<br>') + '</td></tr>';
    }).join('');
    const dataStr = evento.data ? new Date(evento.data+'T00:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}) : '';
    w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Prove – ' + fmPEsc(evento.titolo) + '</title>'
      + '<style>@page{margin:15mm;size:A4 landscape}*{margin:0;padding:0;box-sizing:border-box}'
      + 'body{font-family:Arial,Helvetica,sans-serif;color:#1a1a2e;padding:24px;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
      + '.hdr{border-bottom:2px solid #1a4fa0;padding-bottom:10px;margin-bottom:16px}.ttl{font-size:22px;font-weight:700}.sub{font-size:12px;color:#666;margin-top:4px}'
      + 'table{width:100%;border-collapse:collapse;font-size:12px}th{background:#1a4fa0;color:#fff;text-align:left;padding:7px 9px;font-size:11px;letter-spacing:.04em}'
      + 'td{border:1px solid #cfd6e4;padding:7px 9px;vertical-align:top}td.c{text-align:center}td.g{font-weight:700;background:#eef2fa}tr{page-break-inside:avoid}</style></head><body>'
      + '<div class="hdr"><div class="ttl">Prove — ' + fmPEsc(evento.titolo) + '</div><div class="sub">' + fmPEsc(dataStr) + (evento.luogo ? ' · ' + fmPEsc(evento.luogo) : '') + '</div></div>'
      + '<table><thead><tr><th>GIORNO</th><th>ORARIO</th><th>DURATA (min)</th><th>BRANO</th><th>PARTECIPANTI</th><th>DOCENTI CONVOCATI</th></tr></thead><tbody>' + righe + '</tbody></table>'
      + '<script>window.onload=function(){window.print()}<\/script></body></html>');
    w.document.close();
  };

  const inp = { background:C.bg, border:'1px solid '+C.border, borderRadius:6, color:C.text, fontSize:12, padding:'5px 8px', fontFamily:"'Open Sans',sans-serif" };
  const btn = (extra) => Object.assign({ fontSize:12, padding:'6px 12px', borderRadius:7, border:'1px solid '+C.border, background:C.bg, color:C.text, cursor:'pointer' }, extra||{});
  const th = { textAlign:'left', fontSize:10, letterSpacing:'.06em', textTransform:'uppercase', color:C.textMuted, padding:'8px 10px', borderBottom:'2px solid '+C.border, whiteSpace:'nowrap' };
  const td = { padding:'8px 10px', verticalAlign:'top', borderBottom:'1px solid '+C.border };
  const lblS = { fontSize:10, color:C.textMuted, letterSpacing:'.06em', textTransform:'uppercase', display:'block', marginBottom:4 };
  const maiusc = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  // elenco abbreviato: primi `max` nomi + "+N" (l'elenco completo è nel tooltip e nei dettagli)
  const riassunto = (nomi, max) => nomi.length === 0 ? h('span', { style:{ fontSize:11, color:C.textDim } }, '—')
    : h('span', { title:nomi.join(', '), style:{ fontSize:12 } }, nomi.slice(0, max).join(', '), nomi.length > max ? h('span', { style:{ color:C.textMuted } }, ' +' + (nomi.length - max)) : null);

  // ── Ordinamento (pulsante) e raggruppamento per giorno ──
  const ordina = () => {
    const next = dir === 'asc' ? 'desc' : 'asc';
    setDir(next);
    salva(fmProveOrdina(prove, next));
  };
  const gruppi = fmProveRaggruppa(prove);
  const tuttiChiusi = gruppi.length > 0 && gruppi.every(g => chiusi[g.key]);
  const toggleTuttiGiorni = () => { const o = {}; if (!tuttiChiusi) gruppi.forEach(g => { o[g.key] = true; }); setChiusi(o); };

  const righeProva = (p) => {
    const c = calc(p);
    const principale = fmProvaPrincipale(p, c.docentiConv);
    const lez = p.lessonId ? (lessons||[]).find(l => String(l.id) === String(p.lessonId)) : null;
    const altriDoc = (docenti||[]).filter(d => !c.docentiConv.some(x => x.id === String(d.id)));
    const aperta = !!aperte[p.id];
    const nomiPart = c.partecipanti.map(x => fmProvaEtichettaPart(x));
    const nomiDoc = c.docentiConv.map(d => d.nome);
    const out = [];
    // riga compatta: orario, durata e riepilogo
    out.push(h('tr', { key:p.id, style:{ background:aperta ? C.bg : 'transparent' } },
      h('td', { style:td }, h('input', { type:'time', value:p.ora||'', onChange:e => upd(p.id, { ora:e.target.value }), style:inp })),
      h('td', { style:td }, h('input', { type:'number', min:5, step:5, value:p.durata||'', onChange:e => upd(p.id, { durata:e.target.value === '' ? '' : Number(e.target.value) }), style:Object.assign({}, inp, { width:64 }) })),
      h('td', { style:Object.assign({}, td, { minWidth:160 }) },
        (p.brani||[]).length === 0 ? h('span', { style:{ fontSize:11, color:C.textDim } }, 'nessun brano')
        : h('div', { style:{ display:'flex', flexWrap:'wrap', gap:4 } }, fmProvaEtichetteBrani(p, scaletta).map((b,i) => h('span', { key:i, style:{ padding:'2px 8px', borderRadius:12, fontSize:11, border:'1px solid '+C.goldDim, background:C.goldBg, color:C.gold } }, b)))),
      h('td', { style:td }, riassunto(nomiPart, 2)),
      h('td', { style:td }, riassunto(nomiDoc, 2)),
      h('td', { style:Object.assign({}, td, { whiteSpace:'nowrap', textAlign:'right' }) },
        lez ? h('span', { title:'Lezione in calendario', style:{ marginRight:8 } }, '📅') : null,
        h('button', { onClick:() => setAperte(o => ({ ...o, [p.id]: !o[p.id] })), title:aperta ? 'Nascondi dettagli' : 'Mostra dettagli', style:btn({ padding:'4px 9px', marginRight:4, color:aperta ? C.gold : C.text }) }, aperta ? '▾ Dettagli' : '▸ Dettagli'),
        h('button', { onClick:() => delProva(p.id), title:'Elimina prova', style:btn({ color:C.red||'#f87171', padding:'4px 9px' }) }, '✕'))));
    // dettagli (a scomparsa): giorno, scelta brani, elenchi completi, corso/docente/sala
    if (aperta) out.push(h('tr', { key:p.id + '-d' }, h('td', { colSpan:6, style:Object.assign({}, td, { background:C.bg, padding:'12px 14px' }) },
      h('div', { style:{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(230px, 1fr))', gap:'14px 20px' } },
        h('div', null, h('span', { style:lblS }, 'Giorno'),
          h('input', { type:'date', value:p.data||'', onChange:e => cambiaGiorno(p, e.target.value), style:inp }),
          p.data && h('div', { style:{ fontSize:10, color:C.textMuted, marginTop:3 } }, maiusc(fmtGiorno(p.data)))),
        h('div', { style:{ gridColumn:'1 / -1' } }, h('span', { style:lblS }, 'Brani da provare (dalla scaletta)'),
          h('div', { style:{ display:'flex', flexWrap:'wrap', gap:4 } }, braniScaletta.map((it,i) => {
            const b = fmProvaEtichettaVoce(it, scaletta);
            const on = fmProvaInclude(p, it, scaletta);
            // [FM-BRANI-RIPETUTI] non selezionabile solo se già in un'altra prova dello STESSO giorno
            const altra = !on ? fmProvaAltraStessoGiorno(prove, p, it, scaletta) : null;
            if (altra) return h('span', { key:i, title:'Già in prova lo stesso giorno' + (altra.ora ? ' alle ' + altra.ora : ''),
              style:{ padding:'3px 9px', borderRadius:14, fontSize:11, border:'1px dashed '+C.border, background:C.bg, color:C.textDim, textDecoration:'line-through', cursor:'not-allowed', opacity:.6 } }, b);
            return h('button', { key:i, type:'button', onClick:() => toggleBrano(p, it),
              style:{ padding:'3px 9px', borderRadius:14, fontSize:11, cursor:'pointer', border:'1px solid '+(on?C.gold:C.border), background:on?C.goldBg:C.surface, color:on?C.gold:C.textMuted, fontWeight:on?600:400 } }, (on?'✓ ':'') + b);
          }))),
        h('div', null, h('span', { style:lblS }, 'Partecipanti (' + nomiPart.length + ')'),
          nomiPart.length === 0 ? h('span', { style:{ fontSize:11, color:C.textDim } }, '—') : nomiPart.map((n,i) => h('div', { key:i, style:{ fontSize:12 } }, n))),
        h('div', null, h('span', { style:lblS }, 'Docenti convocati (' + nomiDoc.length + ')'),
          c.docentiConv.map(d => h('div', { key:d.id, style:{ fontSize:12, display:'flex', alignItems:'center', gap:6 } }, d.nome,
            !d.auto && h('button', { onClick:() => upd(p.id, { docentiExtra:(p.docentiExtra||[]).filter(x => String(x) !== d.id) }), title:'Rimuovi', style:{ border:'none', background:'none', color:C.red||'#f87171', cursor:'pointer', fontSize:11 } }, '✕'))),
          altriDoc.length > 0 && h('select', { value:'', onChange:e => { if (e.target.value) upd(p.id, { docentiExtra:[...(p.docentiExtra||[]), e.target.value] }); }, style:Object.assign({}, inp, { marginTop:4, fontSize:11 }) },
            h('option', { value:'' }, '＋ docente'), altriDoc.map(d => h('option', { key:d.id, value:String(d.id) }, d.nome||d.name)))),
        h('div', null, h('span', { style:lblS }, 'Corso collettivo'),
          h('select', { value:p.corsoId||'', onChange:e => upd(p.id, { corsoId:e.target.value }), style:inp },
            collettivi.length === 0 ? h('option', { value:'' }, '— nessun corso collettivo —') : collettivi.map(cc => h('option', { key:cc.id, value:cc.id }, cc.name||cc.nome)))),
        h('div', null, h('span', { style:lblS }, 'Docente principale'),
          h('select', { value:principale, onChange:e => upd(p.id, { docenteId:e.target.value }), style:inp },
            c.docentiConv.length === 0 ? h('option', { value:'' }, '—') : c.docentiConv.map(d => h('option', { key:d.id, value:d.id }, d.nome)))),
        h('div', null, h('span', { style:lblS }, 'Sala'),
          h('select', { value:p.sala||'', onChange:e => upd(p.id, { sala:e.target.value }), style:inp }, sale.map(sl => h('option', { key:sl, value:sl }, sl)))),
        h('div', { style:{ fontSize:11, alignSelf:'end' } },
          lez ? h('span', { style:{ color:C.gold, fontWeight:600 } }, '📅 in calendario')
              : (p.lessonId ? h('span', { style:{ color:C.textDim } }, '📅 lezione non più presente (verrà ricreata)') : h('span', { style:{ color:C.textDim } }, 'non ancora in calendario')))))));
    return out;
  };

  return h('div', { style:{ maxWidth:1500 } },
    h('div', { style:{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, flexWrap:'wrap', gap:8 } },
      h('div', { style:{ fontSize:13, color:C.textMuted } }, prove.length ? prove.length + (prove.length === 1 ? ' prova' : ' prove') + ' · ' + gruppi.length + (gruppi.length === 1 ? ' giorno' : ' giorni') : 'Nessuna prova'),
      h('div', { style:{ display:'flex', gap:8, flexWrap:'wrap' } },
        h('button', { onClick:addProva, style:btn({ border:'1px solid '+C.goldDim, background:C.goldBg, color:C.gold }) }, '+ Aggiungi prova'),
        h('button', { onClick:ordina, disabled:prove.length < 2, title:'Ordina le prove per data e orario (clic di nuovo per invertire)', style:btn({ opacity:prove.length < 2 ? .5 : 1 }) },
          dir === 'asc' ? '↑ Data crescente' : dir === 'desc' ? '↓ Data decrescente' : '↕ Ordina per data'),
        h('button', { onClick:toggleTuttiGiorni, disabled:!prove.length, title:'Comprimi o espandi tutti i giorni', style:btn({ opacity:prove.length ? 1 : .5 }) }, tuttiChiusi ? '▸ Espandi giorni' : '▾ Comprimi giorni'),
        h('button', { onClick:aggiungiInCalendario, disabled:!prove.length, style:btn({ opacity:prove.length?1:.5 }) }, '📅 Aggiungi lezioni in calendario'),
        h('button', { onClick:stampa, disabled:!prove.length, style:btn({ opacity:prove.length?1:.5 }) }, '🖨 Stampa'))),
    braniScaletta.length === 0 && h('div', { style:{ padding:'12px 14px', borderRadius:8, background:C.goldBg, border:'1px solid '+C.goldDim, color:C.text, fontSize:12, marginBottom:12 } },
      'La scaletta è vuota: compila prima la tab "Scaletta" (o il Programma) per poter scegliere i brani da provare.'),
    prove.length === 0 ? h('div', { style:{ textAlign:'center', padding:'40px 0', color:C.textDim, fontSize:13 } }, 'Aggiungi le date delle prove e scegli i brani: partecipanti e docenti convocati si ricavano dalla scaletta.')
    : h('div', { style:{ overflowX:'auto', background:C.surface, border:'1px solid '+C.border, borderRadius:10 } },
      h('table', { style:{ width:'100%', borderCollapse:'collapse', minWidth:720 } },
        h('thead', null, h('tr', null, ['Orario','Durata (min)','Brano','Partecipanti','Docenti convocati',''].map((t,i) => h('th', { key:i, style:th }, t)))),
        h('tbody', null, gruppi.map(g => {
          const chiuso = !!chiusi[g.key];
          const ore = g.prove.map(p => p.ora).filter(Boolean).sort().join(' · ');
          const nBrani = new Set(g.prove.flatMap(p => (p.brani||[]).map(fmScalNorm))).size;
          return h(React.Fragment, { key:g.key },
            h('tr', { onClick:() => setChiusi(o => ({ ...o, [g.key]: !o[g.key] })), style:{ cursor:'pointer' } },
              h('td', { colSpan:6, style:{ background:C.goldBg, borderBottom:'1px solid '+C.goldDim, borderTop:'1px solid '+C.goldDim, padding:'8px 12px', fontSize:13, fontWeight:700, color:C.gold } },
                (chiuso ? '▸ ' : '▾ ') + (g.data ? maiusc(fmtGiorno(g.data)) : 'Senza data'),
                h('span', { style:{ fontWeight:400, fontSize:11, color:C.textMuted, marginLeft:10 } },
                  g.prove.length + (g.prove.length === 1 ? ' prova' : ' prove') + (ore ? ' · ' + ore : '') + (nBrani ? ' · ' + nBrani + (nBrani === 1 ? ' brano' : ' brani') : '')))),
            chiuso ? null : g.prove.map(righeProva));
        })))));
};

const EventoDetail = ({ evento: eventoRaw, students, docenti:docentiED, courses:coursesED, brani:_braniED, onEdit, onDelete, onBack, onUpdate, ruolo:_ruoloED, onUpdateLista, lessons:_lessonsED, setLessons:_setLessonsED, onUpdateProve }) => {
  // [FM-PARTECIPANTI-FIX] partecipanti sempre ricalcolati da programma/scaletta (niente allievi rimossi)
  const evento = React.useMemo(() => ({ ...eventoRaw, partecipanti: derivePartecipanti(eventoRaw, students) }), [eventoRaw, students]);
  // [FM-DOCENTI-VISTA] allievi + docenti convocati, per le schede Partecipanti e Report
  const partecipantiVista = React.useMemo(() => fmPartecipantiConDocenti(eventoRaw, students, docentiED, coursesED), [eventoRaw, students, docentiED, coursesED]);
  const braniCatalog = _braniED || [];
  // [FM-LISTA-BRANI] Admin: tutte le tab. Docente: solo "Lista brani" (modificabile). Allievo: solo "Lista brani" (sola lettura).
  const ruoloED = _ruoloED || "admin";
  const isAdminED = ruoloED === "admin";
  const canEditLista = isAdminED || ruoloED === "docente";
  const [tab,    setTab]    = useState(isAdminED ? "info" : "lista");
  const [modalP, setModalP] = useState(null); // null | "add" | prenotazione-obj

  const tp  = tipoEv(evento.tipo);
  const sc  = statoEvColor(evento.stato);
  const prenConf     = evento.prenotazioni.filter(p=>p.stato==="confermata");
  const postiOcc     = prenConf.reduce((t,p)=>t+p.posti,0);
  const incassoRisc  = prenConf.filter(p=>p.pagato).reduce((t,p)=>t+Math.max(0,p.posti*(evento.prezzoBiglietto||0)-(parseFloat(p.sconto)||0)),0);
  const incassoAtteso= prenConf.reduce((t,p)=>t+Math.max(0,p.posti*(evento.prezzoBiglietto||0)-(parseFloat(p.sconto)||0)),0);

  const savePren = pren => {
    const newP = evento.prenotazioni.find(p=>p.id===pren.id)
      ? evento.prenotazioni.map(p=>p.id===pren.id?pren:p)
      : [...evento.prenotazioni,pren];
    onUpdate({...evento,prenotazioni:newP});
    setModalP(null);
  };
  const delPren = id => onUpdate({...evento,prenotazioni:evento.prenotazioni.filter(p=>p.id!==id)});
  const togglePagato = id => onUpdate({...evento,prenotazioni:evento.prenotazioni.map(p=>p.id===id?{...p,pagato:!p.pagato}:p)});

  const TABS = isAdminED ? [
    {id:"info",    label:"Informazioni", icon:"flag"},
    {id:"partec",  label:"Partecipanti", icon:"users"},
    ...(evento.biglietto?[{id:"biglietti",label:"Biglietteria",icon:"receipt"}]:[]),
    {id:"brani",   label:"Scaletta",     icon:"music"},
    {id:"lista",   label:"Lista brani",  icon:"music"},
    {id:"prove",   label:"Prove",        icon:"calendar"}, // [FM-PROVE]
    {id:"report",  label:"Report",       icon:"chart"},
  ] : ruoloED === "docente" ? [
    // [FM-DOCENTE-CONCERTI-RO] docente: Lista brani (modificabile) + Scaletta e Partecipanti in SOLA LETTURA
    {id:"lista",   label:"Lista brani",  icon:"music"},
    {id:"brani",   label:"Scaletta",     icon:"music"},
    {id:"partec",  label:"Partecipanti", icon:"users"},
  ] : [
    {id:"lista",   label:"Lista brani",  icon:"music"},
  ];

  const formatData = d => d ? new Date(d+"T00:00:00").toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long",year:"numeric"}) : "—";
  const formatDataS = d => d ? new Date(d+"T00:00:00").toLocaleDateString("it-IT") : "—";

  return (
    React.createElement('div', { style: {display:"flex",flexDirection:"column",height:"100%",overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8503}}

      /* ── HEADER ── */
      , React.createElement('div', { style: {background:C.surface,borderBottom:`1px solid ${C.border}`,padding:"16px 24px 0",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8506}}
        , React.createElement('div', { style: {display:"flex",alignItems:"flex-start",gap:12,marginBottom:12,flexWrap:"wrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8507}}
          , React.createElement('button', { onClick: onBack, style: {background:"none",border:`1px solid ${C.border}`,borderRadius:8,
            padding:"6px 10px",cursor:"pointer",display:"flex",color:C.textMuted,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8508}}
            , React.createElement(Ic, { n: "left", size: 14, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8510}})
          )
          , React.createElement('div', { style: {flex:1,minWidth:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8512}}
            , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",marginBottom:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8513}}
              , React.createElement('span', { style: {padding:"3px 10px",borderRadius:12,background:`${tp.hex}15`,color:tp.hex,
                fontSize:10,fontWeight:700,border:`1px solid ${tp.hex}30`,display:"flex",alignItems:"center",gap:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8514}}
                , React.createElement(Ic, { n: tp.icon, size: 9, stroke: tp.hex, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8516}}), tp.label
              )
              , React.createElement('span', { style: {padding:"3px 10px",borderRadius:12,background:sc.bg,color:sc.fg,
                fontSize:10,fontWeight:700,border:`1px solid ${sc.bd}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8518}}, evento.stato)
              , evento.biglietto && (
                React.createElement('span', { style: {padding:"3px 10px",borderRadius:12,background:C.goldBg,color:C.gold,
                  fontSize:10,fontWeight:700,border:`1px solid ${C.goldDim}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8521}}, "€ " , evento.prezzoBiglietto, " / biglietto"  )
              )
            )
            , React.createElement('h2', { style: {fontFamily:"'Oswald',sans-serif",fontSize:"clamp(18px,3vw,26px)",fontWeight:600,lineHeight:1.2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8525}}
              , evento.titolo
            )
            , React.createElement('div', { style: {fontSize:12,color:C.textMuted,marginTop:4,display:"flex",gap:12,flexWrap:"wrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8528}}
              , evento.data  && React.createElement('span', { style: {display:"flex",alignItems:"center",gap:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8529}}, React.createElement(Ic, { n: "calendar", size: 11, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8529}}), formatData(evento.data), evento.ora&&` · ${evento.ora}`)
              , evento.luogo && React.createElement('span', { style: {display:"flex",alignItems:"center",gap:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8530}}, React.createElement(Ic, { n: "map", size: 11, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8530}}), evento.luogo)
            )
          )
          , React.createElement('div', { style: {display:"flex",gap:8,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8533}}
            , isAdminED && React.createElement(Btn, { variant: "secondary", onClick: onEdit, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8534}}, React.createElement(Ic, { n: "edit", size: 13, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8534}}), "Modifica")
            , isAdminED && React.createElement('button', { onClick: onDelete, style: {background:C.redBg,border:`1px solid ${C.redBorder}`,borderRadius:8,
              padding:"7px 10px",cursor:"pointer",display:"flex",alignItems:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8535}}
              , React.createElement(Ic, { n: "trash", size: 13, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8537}})
            )
          )
        )
        /* Tab bar */
        , React.createElement('div', { style: {display:"flex",gap:0,overflowX:"auto"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8542}}
          , TABS.map(t=>(
            React.createElement('button', { key: t.id, onClick: ()=>setTab(t.id),
              style: {padding:"10px 16px",border:"none",background:"none",whiteSpace:"nowrap",
                borderBottom:`2px solid ${tab===t.id?C.gold:"transparent"}`,
                color:tab===t.id?C.gold:C.textMuted,cursor:"pointer",
                fontSize:13,fontFamily:"'Open Sans',sans-serif",
                display:"flex",alignItems:"center",gap:6,transition:"all 0.15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8544}}
              , React.createElement(Ic, { n: t.icon, size: 12, stroke: tab===t.id?C.gold:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8550}}), t.label
            )
          ))
        )
      )

      /* ── CONTENT ── */
      , React.createElement('div', { style: {flex:1,overflow:"auto",padding:"24px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8557}}

        /* INFO */
        , tab==="info" && (
          React.createElement('div', { style: {maxWidth:760,display:"flex",flexDirection:"column",gap:18}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8561}}
            /* KPI row */
            , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8563}}
              , [
                {l:"Partecipanti",val:partecipantiVista.length, hex:C.gold},
                {l:"Capienza",    val:evento.capienza,            hex:C.blue},
                {l:"Prenotazioni",val:prenConf.length,            hex:C.teal},
                {l:"Posti liberi",val:Math.max(0,evento.capienza-postiOcc),hex:postiOcc>=evento.capienza?C.red:C.green},
              ].map(k=>(
                React.createElement('div', { key: k.l, style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 14px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8570}}
                  , React.createElement('div', { style: {fontSize:10,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.06em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8571}}, k.l)
                  , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:26,fontWeight:600,color:k.hex,marginTop:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8572}}, k.val)
                )
              ))
            )

            /* Biglietteria summary */
            , evento.biglietto && (
              React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8579}}
                , [
                  {l:"Prezzo",           val:`€ ${evento.prezzoBiglietto}`,  hex:C.gold},
                  {l:"Incasso previsto", val:fmt(incassoAtteso),             hex:C.blue},
                  {l:"Riscosso",         val:fmt(incassoRisc),               hex:C.green},
                  {l:"Da riscuotere",    val:fmt(incassoAtteso-incassoRisc), hex:C.red},
                ].map(k=>(
                  React.createElement('div', { key: k.l, style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 14px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8586}}
                    , React.createElement('div', { style: {fontSize:10,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.06em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8587}}, k.l)
                    , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:22,fontWeight:600,color:k.hex,marginTop:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8588}}, k.val)
                  )
                ))
              )
            )

            /* Occupazione */
            , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"16px 18px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8595}}
              , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",marginBottom:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8596}}
                , React.createElement('span', { style: {fontSize:12,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.06em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8597}}, "Occupazione posti" )
                , React.createElement('span', { style: {fontSize:13,fontWeight:600,color:postiOcc>=evento.capienza?C.red:C.green}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8598}}
                  , postiOcc, " / "  , evento.capienza, " (" , Math.round(postiOcc/evento.capienza*100)||0, "%)"
                )
              )
              , React.createElement('div', { style: {height:8,background:C.border,borderRadius:4,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8602}}
                , React.createElement('div', { style: {height:"100%",borderRadius:4,transition:"width 0.5s",
                  background:postiOcc>=evento.capienza?C.red:postiOcc/evento.capienza>0.8?C.gold:C.green,
                  width:`${Math.min(100,(postiOcc/Math.max(1,evento.capienza)*100))}%`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8603}})
              )
              , React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8607}}
                , Math.max(0,evento.capienza-postiOcc), " posti ancora disponibili"
              )
            )

            , evento.descrizione && (
              React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"16px 18px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8613}}
                , React.createElement('div', { style: {fontSize:10,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8614}}, "Descrizione")
                , React.createElement('p', { style: {fontSize:13,color:C.text,lineHeight:1.65}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8615}}, evento.descrizione)
              )
            )
            , evento.note && (
              React.createElement('div', { style: {background:`${C.gold}08`,border:`1px solid ${C.goldDim}`,borderRadius:10,padding:"14px 16px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8619}}
                , React.createElement('div', { style: {fontSize:10,color:C.gold,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8620}}, "Note")
                , React.createElement('p', { style: {fontSize:13,color:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8621}}, evento.note)
              )
            )
          )
        )

        /* PARTECIPANTI */
        , tab==="partec" && (() => {
          const lista = partecipantiVista;   // [FM-DOCENTI-VISTA]
          const hasProg3 = lista.some(p=>(p.brani||[]).length>0);
          return React.createElement('div', {style:{maxWidth:680}}
            , lista.length===0
              ? React.createElement('div', {style:{textAlign:"center",padding:"56px 0",color:C.textDim}}
                  , React.createElement(Ic,{n:"users",size:36,stroke:C.textDim})
                  , React.createElement('p',{style:{marginTop:12,fontSize:13}}, "Nessun partecipante")
                  , isAdminED && React.createElement('p',{style:{fontSize:11,marginTop:4}}, "Modifica l'evento per aggiungere allievi")
                )
              : React.createElement('div', {style:{display:"flex",flexDirection:"column",gap:8}}
                  , lista.map((p,i)=>
                    React.createElement('div', {key:p.studentId!=null?p.studentId:('d'+i+p.studentName), style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}
                      , React.createElement('div', {style:{padding:"12px 16px",display:"flex",alignItems:"center",gap:12}}
                        , React.createElement('div', {style:{width:36,height:36,borderRadius:"50%",background:`${C.gold}20`,
                            border:`1px solid ${C.goldDim}`,display:"flex",alignItems:"center",
                            justifyContent:"center",fontSize:12,fontWeight:600,color:C.gold,flexShrink:0}}
                          , initials(p.studentName)
                        )
                        , React.createElement('div', {style:{flex:1}}
                          , React.createElement('div', {style:{fontSize:14,fontWeight:500}}, p.studentName, (p.strumenti&&p.strumenti.length) ? React.createElement('span', {style:{fontSize:11,color:C.gold,fontWeight:400,marginLeft:8}}, '🎯 '+p.strumenti.join(' / ')) : null, p.docente ? React.createElement('span', {style:{fontSize:11,color:C.teal,fontWeight:500,marginLeft:8}}, '🎓 Docente'+((p.docenteStrumenti&&p.docenteStrumenti.length)?' · '+p.docenteStrumenti.join(' / '):'')) : null)
                          , hasProg3 && (p.brani||[]).length>0 && React.createElement('div', {style:{fontSize:11,color:C.textDim,marginTop:2}}, (p.brani||[]).join(" · "))
                        )
                      )
                      , hasProg3 && (p.brani||[]).length>0 && React.createElement('div', {style:{padding:"6px 16px 10px 64px",borderTop:`1px solid ${C.border}20`}}
                        , (p.brani||[]).map((b,j)=>React.createElement('div', {key:j, style:{display:"flex",alignItems:"center",gap:7,marginBottom:3}}
                            , React.createElement(Ic,{n:"music",size:10,stroke:C.gold})
                            , React.createElement('span',{style:{fontSize:12}}, b)
                          ))
                      )
                    )
                  )
                )
          );
        })()
, tab==="biglietti" && (
          React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8674}}
            /* Stats */
            , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8676}}
              , [
                {l:"Prenotazioni", val:prenConf.length,                    hex:C.blue},
                {l:"Posti venduti",val:postiOcc,                           hex:C.teal},
                {l:"Riscosso",     val:fmt(incassoRisc),                   hex:C.green},
                {l:"Da riscuotere",val:fmt(incassoAtteso-incassoRisc),    hex:incassoAtteso-incassoRisc>0?C.red:C.textDim},
              ].map(k=>(
                React.createElement('div', { key: k.l, style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 14px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8683}}
                  , React.createElement('div', { style: {fontSize:10,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.06em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8684}}, k.l)
                  , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:22,fontWeight:600,color:k.hex,marginTop:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8685}}, k.val)
                )
              ))
            )

            /* Tabella prenotazioni */
            , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8691}}
              , React.createElement('div', { style: {padding:"13px 18px",borderBottom:`1px solid ${C.border}`,
                display:"flex",justifyContent:"space-between",alignItems:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8692}}
                , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8694}}
                  , React.createElement(Ic, { n: "receipt", size: 13, stroke: C.gold, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8695}})
                  , React.createElement('span', { style: {fontSize:12,fontWeight:500,textTransform:"uppercase",letterSpacing:"0.06em",color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8696}}, "Prenotazioni ("
                     , evento.prenotazioni.length, ")"
                  )
                )
                , React.createElement('div', {style:{display:"flex",gap:8}}
                  , evento.prenotazioni.length > 0 && React.createElement('button', {
                      onClick: () => {
                        const w = window.fmFinestraStampa({ titolo: 'Controllo accessi — '+(evento.titolo||'') });
                        if(!w){alert('Abilita i popup per stampare');return;}
                        const dataEvento = evento.data ? new Date(evento.data+'T00:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}) : '';
                        const CAT_LABEL = {allievo:'🎓 Allievo', docente:'👤 Docente', pubblico:'🎫 Pubblico'};
                        const righe = evento.prenotazioni.map((p,i) => {
                          const lordo = p.posti*(evento.prezzoBiglietto||0);
                          const sconto = parseFloat(p.sconto)||0;
                          const imp = Math.max(0, lordo - sconto);
                          const statoColor = p.stato==='confermata'?'#15803d':p.stato==='annullata'?'#8c1818':'#b45309';
                          // Il check riflette il PAGAMENTO effettivo, non lo stato prenotazione
                          const check = p.pagato?'☑':'☐';
                          const scontoTxt = sconto>0 ? `<br><small style="color:#b45309">−€${sconto.toFixed(2)} sconto</small>` : '';
                          return `<tr style="border-bottom:1px solid #eee">
                            <td style="padding:10px 12px;text-align:center;font-size:16px;color:#1a4fa0;font-weight:700">${check}</td>
                            <td style="padding:10px 12px;font-weight:600">${p.nome||'—'}</td>
                            <td style="padding:10px 12px;font-size:11px;color:#666">${CAT_LABEL[p.categoria]||CAT_LABEL.pubblico}</td>
                            <td style="padding:10px 12px;font-size:12px;color:#666">${p.email||''}<br>${p.telefono||''}</td>
                            <td style="padding:10px 12px;text-align:center;font-weight:600">${p.posti||0}</td>
                            <td style="padding:10px 12px;font-weight:600;color:${p.pagato?'#15803d':'#8c1818'}">${p.pagato?'✓ Pagato':'Da pagare'}<br><small style="font-weight:400">€${imp.toFixed(2)}</small>${scontoTxt}</td>
                            <td style="padding:10px 12px"><span style="padding:3px 10px;border-radius:6px;font-size:11px;font-weight:700;background:${statoColor}20;color:${statoColor}">${p.stato||'—'}</span></td>
                            <td style="padding:10px 12px;text-align:center;width:80px"><div style="width:70px;height:24px;border:1px solid #999;border-radius:4px;"></div></td>
                          </tr>`;
                        }).join('');
                        const totPosti = evento.prenotazioni.reduce((t,p)=>t+p.posti,0);
                        const totIncassoSistema = evento.prenotazioni.filter(p=>p.pagato).reduce((t,p)=>t+Math.max(0,p.posti*(evento.prezzoBiglietto||0)-(parseFloat(p.sconto)||0)),0);
                        const totTeorico = totPosti*(evento.prezzoBiglietto||0);
                        w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8">
                          <title>Biglietteria – ${evento.titolo}</title>
                          <link href="https://fonts.googleapis.com/css2?family=Oswald:wght@600;700&family=Open+Sans:wght@400;600&display=swap" rel="stylesheet">
                          <style>
                            @page{margin:15mm 18mm;size:A4 landscape}
                            *{margin:0;padding:0;box-sizing:border-box}
                            body{font-family:'Open Sans',sans-serif;color:#1a1a2e;background:#fff;padding:24px}
                            .hdr{border-bottom:3px solid #1a4fa0;padding-bottom:12px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-end}
                            .ttl{font-family:'Oswald',sans-serif;font-size:26px;font-weight:700;color:#1a4fa0}
                            .sub{font-size:12px;color:#666;margin-top:4px}
                            table{width:100%;border-collapse:collapse;font-size:13px}
                            thead tr{background:#1a4fa0;color:#fff}
                            thead th{padding:10px 12px;text-align:left;font-size:11px;letter-spacing:0.06em;text-transform:uppercase}
                            tbody tr:nth-child(even){background:#f8f9fb}
                            .footer{margin-top:20px;display:flex;justify-content:space-between;font-size:11px;color:#888;border-top:1px solid #eee;padding-top:10px}
                            .saldo{margin-top:24px;border:2px solid #1a4fa0;border-radius:8px;overflow:hidden;page-break-inside:avoid}
                            .saldo-hdr{background:#1a4fa0;color:#fff;padding:8px 16px;font-family:'Oswald',sans-serif;font-size:14px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase}
                            .saldo-body{padding:16px 20px;display:grid;grid-template-columns:1fr 1fr;gap:14px}
                            .saldo-row{display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #eee}
                            .saldo-label{font-size:12px;color:#555}
                            .saldo-val{font-family:'Oswald',sans-serif;font-size:16px;font-weight:600}
                            .saldo-blank{display:inline-block;min-width:110px;border-bottom:2px solid #333;height:20px;}
                            .saldo-ref{font-size:10px;color:#999;margin-top:14px;text-align:center;font-style:italic}
                            @media print{button{display:none}}
                          </style>
                        </head><body>
                          <div class="hdr">
                            <div>
                              <div class="ttl">${evento.titolo}</div>
                              <div class="sub">${dataEvento}${evento.ora?' · '+evento.ora:''}${evento.luogo?' · '+evento.luogo:''}</div>
                            </div>
                            <div style="text-align:right;font-size:12px;color:#666">
                              <div><strong>${evento.prenotazioni.length}</strong> prenotazioni · <strong>${totPosti}</strong> posti</div>
                              <div>Incassato (sistema): <strong style="color:#15803d">€${totIncassoSistema.toFixed(2)}</strong></div>
                            </div>
                          </div>
                          <table>
                            <thead><tr>
                              <th style="width:36px">✓</th>
                              <th>Nome</th>
                              <th style="width:90px">Categoria</th>
                              <th>Contatto</th>
                              <th style="width:55px;text-align:center">Posti</th>
                              <th style="width:130px">Pagamento</th>
                              <th style="width:100px">Stato</th>
                              <th style="width:90px;text-align:center">Timbro</th>
                            </tr></thead>
                            <tbody>${righe}</tbody>
                          </table>

                          <div class="saldo">
                            <div class="saldo-hdr">💰 Riepilogo cassa — da completare alla biglietteria</div>
                            <div class="saldo-body">
                              <div class="saldo-row">
                                <span class="saldo-label">Biglietti già pagati (calcolo da sistema)</span>
                                <span class="saldo-val" style="color:#15803d">€${totIncassoSistema.toFixed(2)}</span>
                              </div>
                              <div class="saldo-row">
                                <span class="saldo-label">Biglietti pagati in loco (manuale)</span>
                                <span class="saldo-blank"></span>
                              </div>
                              <div class="saldo-row">
                                <span class="saldo-label"><strong>SALDO TOTALE</strong></span>
                                <span class="saldo-blank"></span>
                              </div>
                              <div class="saldo-row" style="border-bottom:none">
                                <span class="saldo-label">Firma responsabile cassa</span>
                                <span class="saldo-blank" style="min-width:160px"></span>
                              </div>
                            </div>
                            <div class="saldo-ref" style="padding-bottom:12px">
                              Il Saldo Totale deve coincidere con: ${totPosti} biglietti venduti × €${(evento.prezzoBiglietto||0).toFixed(2)} = <strong>€${totTeorico.toFixed(2)}</strong> (al netto di eventuali sconti applicati)
                            </div>
                          </div>

                          <div class="footer">
                            <span>Controllo accessi — ${evento.titolo}</span>
                            <span>Data stampa: ${new Date().toLocaleDateString('it-IT')}</span>
                          </div>
                          <script>window.onload=function(){window.print()}<\/script>
                        </body></html>`);
                        w.document.close();
                      },
                      style:{display:'flex',alignItems:'center',gap:6,padding:'7px 12px',borderRadius:8,
                        border:`1px solid ${C.border}`,background:C.bg,cursor:'pointer',fontSize:12,
                        fontFamily:"'Open Sans',sans-serif",color:C.text},
                      onMouseEnter:e=>{e.currentTarget.style.borderColor=C.gold;e.currentTarget.style.color=C.gold;},
                      onMouseLeave:e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.text;}}
                    , React.createElement(Ic, {n:"report", size:13, stroke:"currentColor"})
                    , " Esporta biglietteria"
                  )
                  , React.createElement(Btn, { small: true, onClick: ()=>setModalP("add"), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8700}}, React.createElement(Ic, { n: "plus", size: 12, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8700}}), "Nuova")
                )
              )
              , evento.prenotazioni.length===0 ? (
                React.createElement('div', { style: {padding:"40px 0",textAlign:"center",color:C.textDim,fontSize:13}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8703}}, "Nessuna prenotazione ancora"

                )
              ) : (
                React.createElement('div', { style: {overflowX:"auto",WebkitOverflowScrolling:"touch"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8707}}
                  /* Header */
                  , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"1.6fr 1fr 55px 90px 85px 70px",minWidth:520,
                    padding:"8px 16px",borderBottom:`1px solid ${C.border}`,background:C.bg}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8709}}
                    , ["Nome","Contatto","Posti","Importo","Stato",""].map(h=>(
                      React.createElement('div', { key: h, style: {fontSize:10,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8712}}, h)
                    ))
                  )
                  , evento.prenotazioni.map((pren,i)=>{
                    const imp = Math.max(0, pren.posti*(evento.prezzoBiglietto||0) - (parseFloat(pren.sconto)||0));
                    const pc  = {confermata:{fg:C.green,bg:C.greenBg},annullata:{fg:C.red,bg:C.redBg},"in attesa":{fg:C.gold,bg:C.goldBg}}[pren.stato]||{fg:C.textMuted,bg:C.surface};
                    return (
                      React.createElement('div', { key: pren.id, style: {display:"grid",gridTemplateColumns:"1.6fr 1fr 55px 90px 85px 70px",minWidth:520,
                        padding:"11px 16px",borderBottom:i<evento.prenotazioni.length-1?`1px solid ${C.border}20`:"none",alignItems:"center"},
                        onMouseEnter: e=>e.currentTarget.style.background=C.surfaceHover,
                        onMouseLeave: e=>e.currentTarget.style.background="transparent", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8719}}
                        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8723}}
                          , React.createElement('div', { style: {fontSize:13,fontWeight:500,display:"flex",alignItems:"center",gap:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8724}}
                            , pren.nome
                            , pren.categoria==="allievo" && React.createElement('span',{style:{fontSize:9,padding:"1px 6px",borderRadius:8,background:C.tealBg,color:C.teal}},"🎓")
                            , pren.categoria==="docente" && React.createElement('span',{style:{fontSize:9,padding:"1px 6px",borderRadius:8,background:C.goldBg,color:C.gold}},"👤")
                          )
                          , React.createElement('div', { style: {fontSize:10,color:C.textDim,marginTop:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8725}}, formatDataS(pren.dataPren))
                        )
                        , React.createElement('div', { style: {fontSize:11,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8727}}
                          , React.createElement('div', { style: {overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8728}}, pren.email)
                          , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8729}}, pren.telefono)
                        )
                        , React.createElement('div', { style: {fontSize:13,fontWeight:600}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8731}}, pren.posti)
                        , React.createElement('div', {
                            onClick: ()=>togglePagato(pren.id),
                            title: "Clicca per cambiare stato pagamento",
                            style:{cursor:"pointer"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8732}}
                          , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:15,fontWeight:600,
                            color:pren.pagato?C.green:C.red}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8733}}, fmt(imp))
                          , React.createElement('div', { style: {fontSize:10,color:pren.pagato?C.green:C.red,display:"flex",alignItems:"center",gap:3}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8735}}
                            , React.createElement('span',{style:{fontSize:12}}, pren.pagato?"☑":"☐")
                            , pren.pagato?"pagato":"da pagare"
                          )
                        )
                        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8739}}
                          , React.createElement('span', { style: {padding:"3px 8px",borderRadius:8,fontSize:10,fontWeight:600,
                            background:pc.bg,color:pc.fg}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8740}}, pren.stato)
                        )
                        , React.createElement('div', { style: {display:"flex",gap:4,justifyContent:"flex-end"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8743}}
                          , React.createElement('button', { onClick: ()=>setModalP(pren), style: {background:"none",border:"none",cursor:"pointer",display:"flex",padding:4,color:C.textDim,borderRadius:5},
                            onMouseEnter: e=>e.currentTarget.style.color=C.gold, onMouseLeave: e=>e.currentTarget.style.color=C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8744}}
                            , React.createElement(Ic, { n: "edit", size: 13, stroke: "currentColor", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8746}})
                          )
                          , React.createElement('button', { onClick: ()=>{if(window.confirm(`Eliminare la prenotazione di ${pren.nome}?`))delPren(pren.id);},
                            style: {background:"none",border:"none",cursor:"pointer",display:"flex",padding:4,color:C.textDim,borderRadius:5},
                            onMouseEnter: e=>e.currentTarget.style.color=C.red, onMouseLeave: e=>e.currentTarget.style.color=C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8748}}
                            , React.createElement(Ic, { n: "trash", size: 13, stroke: "currentColor", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8751}})
                          )
                        )
                      )
                    );
                  })
                )
              )
            )
          )
        )

        /* SCALETTA */
        , tab==="brani" && React.createElement(ScalettaTab, { evento: evento, onUpdate: onUpdate, brani: braniCatalog, students: students, docenti: docentiED, courses: coursesED, readOnly: !isAdminED })
        /* LISTA BRANI */
        , tab==="prove" && isAdminED && React.createElement(ProveTab, { evento: evento, students: students, docenti: docentiED, courses: coursesED, lessons: _lessonsED, setLessons: _setLessonsED, onUpdateProve: onUpdateProve || onUpdate })
        , tab==="lista" && React.createElement(ListaBraniTab, { evento: evento, canEdit: canEditLista, onSaveLista: onUpdateLista || onUpdate, brani: braniCatalog })

        /* REPORT */
        , tab==="report" && (
          React.createElement('div', { style: {maxWidth:700}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8765}}
            , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8766}}
              /* Report header con colore tipo */
              , React.createElement('div', { style: {background:`linear-gradient(135deg,${tp.hex}18,${tp.hex}05)`,
                borderBottom:`1px solid ${tp.hex}30`,padding:"20px 24px",
                display:"flex",alignItems:"center",gap:14}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8768}}
                , React.createElement('div', { style: {width:48,height:48,borderRadius:12,background:`${tp.hex}20`,border:`1px solid ${tp.hex}40`,
                  display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8771}}
                  , React.createElement(Ic, { n: tp.icon, size: 22, stroke: tp.hex, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8773}})
                )
                , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8775}}
                  , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:22,fontWeight:600}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8776}}, evento.titolo)
                  , React.createElement('div', { style: {fontSize:12,color:C.textMuted,marginTop:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8777}}
                    , tp.label, " · "  , formatData(evento.data), evento.ora&&` · ${evento.ora}`
                  )
                )
              )

              , React.createElement('div', { style: {padding:"20px 24px",display:"flex",flexDirection:"column",gap:20}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8783}}
                /* Dettagli */
                , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8785}}
                  , [
                    {l:"Luogo",  v:evento.luogo||"—"},
                    {l:"Stato",  v:evento.stato},
                    {l:"Tipo",   v:tp.label},
                    {l:"Capienza",v:`${evento.capienza} posti`},
                  ].map(x=>(
                    React.createElement('div', { key: x.l, style: {padding:"10px 0",borderBottom:`1px solid ${C.border}20`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8792}}
                      , React.createElement('div', { style: {fontSize:10,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8793}}, x.l)
                      , React.createElement('div', { style: {fontSize:13,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8794}}, x.v)
                    )
                  ))
                )

                /* Programma */
                , partecipantiVista.length>0 && (   /* [FM-DOCENTI-VISTA] */
                  React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8801}}
                    , React.createElement('div', { style: {fontSize:11,fontWeight:600,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8802}}, "Programma partecipanti"

                    )
                    , partecipantiVista.map((p,i)=>(
                      React.createElement('div', { key: p.studentId!=null?p.studentId:('d'+i+p.studentName), style: {display:"flex",gap:10,marginBottom:10,paddingBottom:10,
                        borderBottom:i<partecipantiVista.length-1?`1px solid ${C.border}20`:"none"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8806}}
                        , React.createElement('span', { style: {fontFamily:"'Oswald',sans-serif",fontSize:16,color:C.textDim,
                          width:24,flexShrink:0,textAlign:"right"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8808}}, i+1, ".")
                        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8810}}
                          , React.createElement('div', { style: {fontSize:13,fontWeight:500,marginBottom:3}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8811}}, p.studentName, p.docente ? React.createElement('span', {style:{fontSize:11,color:C.teal,fontWeight:500,marginLeft:8}}, '🎓 Docente'+((p.docenteStrumenti&&p.docenteStrumenti.length)?' · '+p.docenteStrumenti.join(' / '):'')) : null)
                          , p.brani.length>0 && p.brani.map((b,j)=>(
                            React.createElement('div', { key: j, style: {display:"flex",alignItems:"center",gap:5,marginBottom:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8813}}
                              , React.createElement(Ic, { n: "music", size: 10, stroke: C.gold, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8814}})
                              , React.createElement('span', { style: {fontSize:12,color:C.textMuted,fontStyle:"italic"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8815}}, b)
                            )
                          ))
                        )
                      )
                    ))
                  )
                )

                /* Riepilogo biglietteria */
                , evento.biglietto && (
                  React.createElement('div', { style: {background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"16px 18px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8826}}
                    , React.createElement('div', { style: {fontSize:11,fontWeight:600,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8827}}, "Riepilogo biglietteria"

                    )
                    , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8830}}
                      , [
                        {l:"Prezzo biglietto",  v:`€ ${evento.prezzoBiglietto}`},
                        {l:"Posti occupati",    v:`${postiOcc} / ${evento.capienza}`},
                        {l:"Prenotazioni conf.",v:prenConf.length},
                        {l:"Annullate",         v:evento.prenotazioni.filter(p=>p.stato==="annullata").length},
                        {l:"Incasso previsto",  v:fmt(incassoAtteso)},
                        {l:"Incasso riscosso",  v:fmt(incassoRisc)},
                        {l:"Da riscuotere",     v:fmt(incassoAtteso-incassoRisc)},
                      ].map(x=>(
                        React.createElement('div', { key: x.l, style: {display:"flex",justifyContent:"space-between",padding:"5px 0",
                          borderBottom:`1px solid ${C.border}20`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8840}}
                          , React.createElement('span', { style: {fontSize:12,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8842}}, x.l)
                          , React.createElement('span', { style: {fontSize:12,fontWeight:600}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8843}}, x.v)
                        )
                      ))
                    )
                  )
                )

                /* Note */
                , evento.note && (
                  React.createElement('div', { style: {background:`${C.gold}08`,border:`1px solid ${C.goldDim}`,borderRadius:10,padding:"14px 16px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8852}}
                    , React.createElement('div', { style: {fontSize:10,color:C.gold,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8853}}, "Note post-evento" )
                    , React.createElement('p', { style: {fontSize:13,color:C.text,lineHeight:1.65}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8854}}, evento.note)
                  )
                )
              )
            )
          )
        )
      )

      /* Modal prenotazione */
      , modalP && (
        React.createElement(Modal, { title: modalP==="add"?"Nuova prenotazione":"Modifica prenotazione", onClose: ()=>setModalP(null), wide: true, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8865}}
          , React.createElement(PrenotazioneForm, { evento: evento, students: students, docenti: docentiED, initial: modalP!=="add"?modalP:null, onSave: savePren, onClose: ()=>setModalP(null), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8866}})
        )
      )
    )
  );
};

// ─── CONCERTI VIEW ────────────────────────────────────────────────────────────
const ConcertiView = ({ students:propStudents, brani:propBraniCV, quickAction, clearQuickAction, userRuolo:_ruoloConc, concerti:propConcerti, setConcerti:propSetConcerti, docenti:propDocentiCV, courses:propCoursesCV, lessons:propLessonsCV, setLessons:propSetLessonsCV }) => {
  const ruoloConc = _ruoloConc || "admin";
  const isMobile = useIsMobile();
  const students  = propStudents || INIT_STUDENTS;
  const docenti   = propDocentiCV || [];
  const [_localConcerti, _setLocalConcerti] = useState(INIT_CONCERTI);
  const concerti    = propConcerti    || _localConcerti;
  const setConcerti = propSetConcerti || _setLocalConcerti;

  // ── Sync concerti → sito pubblico ──────────────────────────────
  useEffect(() => {
    try {
      const existing = JSON.parse(localStorage.getItem('fm_admin_data') || '{}');
      existing.concerti = concerti.map(c => ({
        titolo:   c.titolo,
        data:     c.data,
        ora:      c.ora || '21:00',
        luogo:    c.luogo || '',
        ingresso: c.biglietto ? ('\u20AC' + (c.prezzoBiglietto || 0)) : 'Ingresso libero',
        badge:    c.tipo === 'saggio' ? 'Saggio' : c.tipo === 'concerto' ? 'Concerto' : 'Evento'
      }));
      localStorage.setItem('fm_admin_data', JSON.stringify(existing));
    } catch(e) {}
  }, [concerti]);
  // ───────────────────────────────────────────────────────────────
  const [selected, setSelected] = useState(null);
  const [modal,    setModal]    = useState(null);
  React.useEffect(()=>{
    if(quickAction==="addEvento"){ setModal("new"); if(clearQuickAction)clearQuickAction(); }
    else if(typeof quickAction==="string" && quickAction.startsWith("openConcerto:")) {
      const cid = quickAction.slice("openConcerto:".length);
      const found = (concerti||[]).find(c=>String(c.id)===cid);
      if (found) setSelected(found);
      if(clearQuickAction)clearQuickAction();
    }
  },[quickAction]);
  const [fTipo,    setFTipo]    = useState("");
  const [fStato,   setFStato]   = useState("");
  const [search,   setSearch]   = useState("");

  const _myNomeConc = typeof window!=="undefined" ? (window.__currentUserName__||"") : "";
  // [FM-LISTA-BRANI] admin, docente e allievo possono aprire il concerto (docente/allievo vedono solo la tab "Lista brani")
  const puoAprireEv = ruoloConc==="admin" || ruoloConc==="docente" || ruoloConc==="allievo";
  const filtered = concerti.filter(e=>{
    const q = search.toLowerCase();
    const base = (!q || e.titolo.toLowerCase().includes(q)||e.luogo.toLowerCase().includes(q))
      && (!fTipo  || e.tipo===fTipo)
      && (!fStato || e.stato===fStato);
    if(ruoloConc==="allievo" && _myNomeConc)
      return base && derivePartecipanti(e, students).some(p=>(p.studentName||"").toLowerCase().includes(_myNomeConc.toLowerCase()));
    if(ruoloConc==="docente") return base;
    return base;
  }).sort((a,b)=>(b.data||'').localeCompare(a.data||''));

  // Sincronizza i partecipanti su tabella relazionale concerti_partecipanti
  // (fonte di verità) — sostituisce tutte le righe per questo concerto
  const syncPartecipanti = async (concertoId, partecipanti) => {
    try { await fmSyncPartecipantiConcerto(concertoId, partecipanti); }
    catch(e) { console.warn('[FM] syncPartecipanti exception:', e?.message); }
  };

  // Sincronizzazione inversa: quando un brano viene rimosso dal programma di un evento,
  // rimuove quell'evento dall'eventiIds del brano nel repertorio
  const syncRimozioniDaProgramma = async (eventoId, vecchioProgramma, nuovoProgramma) => {
    const sb = window.supabaseClient; if (!sb) return;
    const vecchiBraniIds = new Set((vecchioProgramma||[]).map(p=>p.branoId).filter(Boolean));
    const nuoviBraniIds  = new Set((nuovoProgramma||[]).map(p=>p.branoId).filter(Boolean));
    const rimossi = [...vecchiBraniIds].filter(id => !nuoviBraniIds.has(id));
    for (const branoId of rimossi) {
      // Rimuovi l'eventoId dall'eventiIds del brano
      const { data: branoRow } = await sb.from('brani').select('eventi_ids').eq('id', branoId).single();
      if (!branoRow) continue;
      const pj = v => { if(!v) return []; if(Array.isArray(v)) return v; try{return JSON.parse(v);}catch{return [];} };
      const nuoviEventiIds = pj(branoRow.eventi_ids).filter(id => id !== eventoId);
      await sb.from('brani').update({eventi_ids: nuoviEventiIds}).eq('id', branoId);
      // Aggiorna lo stato globale dei brani (via __FM_FORCE_REFRESH__ alla fine del loop)
      console.log('[FM] brano', branoId, 'rimosso da evento', eventoId, '→ nuovi eventiIds:', nuoviEventiIds);
    }
    // Ricarica per aggiornare repertorio e concerti
    if (rimossi.length > 0 && window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__();
  };

  const handleSave   = async ev0 => {
    const isNew = !concerti.some(x=>x.id===ev0.id);
    const vecchio = concerti.find(x=>x.id===ev0.id);
    // [FM-SCALETTA-SYNC] se nel modale cambiano gli allievi del programma (tolti/sostituiti/rinominati) la scaletta
    // salvata va allineata, altrimenti derivePartecipanti() li rilegge da lì e la modifica viene persa
    const ev = (vecchio && JSON.stringify(vecchio.programma||[]) !== JSON.stringify(ev0.programma||[]))
      ? { ...ev0, scaletta: fmRiallineaScaletta(ev0.scaletta, vecchio.programma, ev0.programma) }
      : ev0;
    setConcerti(p=>[...p.filter(x=>x.id!==ev.id),ev]);
    setModal(null);
    if(_optionalChain([selected, 'optionalAccess', _77 => _77.id])===ev.id) setSelected(ev);
    try {
      const sb = window.supabaseClient;
      if (sb) {
        const row = {
          id: ev.id, titolo: ev.titolo||ev.nome||'', data: ev.data||'', luogo: ev.luogo||'',
          tipo: ev.tipo||'evento', stato: ev.stato||'programmato',
          descrizione: ev.descrizione||'', note: ev.note||'',
          biglietto: !!ev.biglietto, prezzo_biglietto: parseFloat(ev.prezzoBiglietto)||0,
          programma: ev.programma||[],
          scaletta: ev.scaletta||[],
          prenotazioni: ev.prenotazioni||[],
          ...((ev._hasListaBrani || (ev.listaBrani||[]).length) ? { lista_brani: ev.listaBrani||[] } : {}), // [FM-LISTA-BRANI]
          ...((ev._hasProve || (ev.prove||[]).length) ? { prove: ev.prove||[] } : {}), // [FM-PROVE]
          ora: ev.ora||null, capienza: ev.capienza||null,
        };
        if (isNew) {
          const { error } = await sb.from('concerti').upsert(row);
          if (error) { console.warn('[FM] insert concerto error:', error.message); alert('⚠️ Errore salvataggio concerto:\n'+error.message); }
        } else {
          const { error } = await sb.from('concerti').update(row).eq('id', ev.id);
          if (error) { console.warn('[FM] update concerto error:', error.message); alert('⚠️ Errore salvataggio concerto:\n'+error.message); }
          // Sincronizzazione inversa: brani rimossi dal programma → rimuovi evento da brano
          if (vecchio) await syncRimozioniDaProgramma(ev.id, vecchio.programma||[], ev.programma||[]);
        }
        await syncPartecipanti(ev.id, derivePartecipanti(ev, students));
      }
    } catch(e) { console.warn('[FM] handleSave concerto exception:', e?.message); }
  };
  const handleDelete = async () => {
    const id = _optionalChain([selected, 'optionalAccess', _78 => _78.id]);
    setConcerti(p=>p.filter(x=>x.id!==id)); setSelected(null); setModal(null);
    try {
      const sb = window.supabaseClient;
      if (sb && id) {
        const { error } = await sb.from('concerti').delete().eq('id', id);
        if (error) console.warn('[FM] delete concerto error:', error.message);
        // concerti_partecipanti viene eliminato automaticamente (ON DELETE CASCADE)
      }
    } catch(e) { console.warn('[FM] handleDelete concerto exception:', e?.message); }
  };
  // [FM-LISTA-BRANI] Salva SOLO la lista brani (colonna concerti.lista_brani): usato da admin e docente
  // dalla tab "Lista brani"; non tocca prenotazioni, programma né partecipanti.
  const handleUpdateLista = async ev => {
    setConcerti(p=>p.map(x=>x.id===ev.id?ev:x)); setSelected(ev);
    try {
      const sb = window.supabaseClient;
      if (sb) {
        const { error } = await sb.from('concerti').update({ lista_brani: ev.listaBrani||[] }).eq('id', ev.id);
        if (error) {
          console.warn('[FM] lista brani concerto error:', error.message);
          alert('⚠️ Lista brani non salvata:\n'+error.message+(/lista_brani/i.test(error.message)?'\n\nEsegui prima su Supabase la migrazione migrazione_lista_brani_concerti.sql':''));
        } else {
          // colonna presente: da ora la lista viene inclusa anche nei salvataggi completi del concerto
          setConcerti(p=>p.map(x=>x.id===ev.id?{...x,_hasListaBrani:true}:x));
        }
      }
    } catch(e) { console.warn('[FM] handleUpdateLista exception:', e?.message); }
  };
  // [FM-PROVE] Salva SOLO le prove (colonna concerti.prove); non tocca programma, scaletta né partecipanti.
  const handleUpdateProve = async ev => {
    setConcerti(p=>p.map(x=>x.id===ev.id?ev:x)); setSelected(ev);
    try {
      const sb = window.supabaseClient;
      if (sb) {
        const { error } = await sb.from('concerti').update({ prove: ev.prove||[] }).eq('id', ev.id);
        if (error) {
          console.warn('[FM] prove concerto error:', error.message);
          alert('⚠️ Prove non salvate:\n'+error.message+(/prove/i.test(error.message)?'\n\nEsegui prima su Supabase la migrazione migrazione_prove_concerti.sql':''));
        } else {
          setConcerti(p=>p.map(x=>x.id===ev.id?{...x,_hasProve:true}:x));
        }
      }
    } catch(e) { console.warn('[FM] handleUpdateProve exception:', e?.message); }
  };
  const handleUpdate = async ev0 => {
    const vecchio = concerti.find(x=>x.id===ev0.id);
    // [FM-SCALETTA-SYNC] stesso allineamento di handleSave, solo se il programma è cambiato
    const ev = (vecchio && JSON.stringify(vecchio.programma||[]) !== JSON.stringify(ev0.programma||[]))
      ? { ...ev0, scaletta: fmRiallineaScaletta(ev0.scaletta, vecchio.programma, ev0.programma) }
      : ev0;
    setConcerti(p=>p.map(x=>x.id===ev.id?ev:x)); setSelected(ev);
    try {
      const sb = window.supabaseClient;
      if (sb) {
        const row = {
          titolo: ev.titolo||ev.nome||'', data: ev.data||'', luogo: ev.luogo||'',
          tipo: ev.tipo||'evento', stato: ev.stato||'programmato',
          descrizione: ev.descrizione||'', note: ev.note||'',
          biglietto: !!ev.biglietto, prezzo_biglietto: parseFloat(ev.prezzoBiglietto)||0,
          programma: ev.programma||[],
          scaletta: ev.scaletta||[],
          prenotazioni: ev.prenotazioni||[],
          ...((ev._hasListaBrani || (ev.listaBrani||[]).length) ? { lista_brani: ev.listaBrani||[] } : {}), // [FM-LISTA-BRANI]
          ...((ev._hasProve || (ev.prove||[]).length) ? { prove: ev.prove||[] } : {}), // [FM-PROVE]
        };
        const { error } = await sb.from('concerti').update(row).eq('id', ev.id);
        if (error) console.warn('[FM] handleUpdate concerto error:', error.message);
        if (vecchio) await syncRimozioniDaProgramma(ev.id, vecchio.programma||[], ev.programma||[]);
        await syncPartecipanti(ev.id, derivePartecipanti(ev, students));
      }
    } catch(e) { console.warn('[FM] handleUpdate concerto exception:', e?.message); }
  };


  if(selected) return (
    React.createElement(React.Fragment, null
      , React.createElement(EventoDetail, { evento: selected, students: students, docenti: docenti, courses: propCoursesCV||[], brani: propBraniCV||[],
        ruolo: ruoloConc, onUpdateLista: handleUpdateLista, onUpdateProve: handleUpdateProve, lessons: propLessonsCV, setLessons: propSetLessonsCV,
        onEdit: ()=>setModal("edit"),
        onDelete: ()=>setModal("del"),
        onBack: ()=>setSelected(null),
        onUpdate: handleUpdate, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8897}})
      , modal==="edit" && (
        React.createElement(Modal, { title: "Modifica evento" , onClose: ()=>setModal(null), wide: true, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8903}}
          , React.createElement(EventoForm, { initial: selected, students: students, brani: propBraniCV||[], docenti: propDocentiCV, courses: propCoursesCV, onSave: handleSave, onClose: ()=>setModal(null), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8904}})
        )
      )
      , modal==="del" && selected && (
        React.createElement(ConfirmDelete, { label: selected.titolo, description: "Tutte le prenotazioni associate verranno eliminate."     ,
          onConfirm: handleDelete, onClose: ()=>setModal(null), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8908}})
      )
    )
  );

  const prossimi   = concerti.filter(e=>e.stato==="programmato").length;
  const completati = concerti.filter(e=>e.stato==="completato").length;

  return (
    React.createElement('div', { style: {padding:isMobile?"12px":"clamp(16px,3vw,28px)",display:"flex",flexDirection:"column",gap:20}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8918}}

      /* Header */
      , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8921}}
        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8922}}
          , React.createElement('h1', { style: {fontFamily:"'Oswald',sans-serif",fontSize:"clamp(22px,4vw,32px)",fontWeight:600}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8923}}, "Concerti & Eventi"  )
          , React.createElement('p', { style: {color:C.textMuted,fontSize:14,marginTop:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8924}}
            , prossimi, " programmati · "   , completati, " completati · "   , concerti.length, " totali"
          )
        )
        , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:8}}
          , React.createElement(RefreshBtn)
          , ruoloConc==="admin" && React.createElement(Btn, { onClick: ()=>setModal("new"), __self: this, __source: {fileName: _jsxFileName, lineNumber: 8928}}, React.createElement(Ic, { n: "plus", size: 14, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8928}}), "Nuovo evento" )
        )
      )

      /* KPI strip */
      , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8932}}
        , [
          {l:"Prossimi",    v:prossimi,    hex:C.blue,   icon:"calendar"},
          {l:"Completati",  v:completati,  hex:C.green,  icon:"check"},
          {l:"Con biglietto",v:concerti.filter(e=>e.biglietto).length, hex:C.gold, icon:"ticket"},
          {l:"Gratuiti",    v:concerti.filter(e=>!e.biglietto).length, hex:C.teal, icon:"users"},
          {l:"Annullati",   v:concerti.filter(e=>e.stato==="annullato").length, hex:C.red, icon:"x"},
        ].map(k=>(
          React.createElement('div', { key: k.l, style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"13px 16px",
            display:"flex",alignItems:"center",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8940}}
            , React.createElement('div', { style: {width:36,height:36,borderRadius:9,background:`${k.hex}15`,
              display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8942}}
              , React.createElement(Ic, { n: k.icon, size: 16, stroke: k.hex, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8944}})
            )
            , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 8946}}
              , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:24,fontWeight:600,color:k.hex,lineHeight:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8947}}, k.v)
              , React.createElement('div', { style: {fontSize:10,color:C.textMuted,textTransform:"uppercase",letterSpacing:"0.06em",marginTop:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8948}}, k.l)
            )
          )
        ))
      )

      /* Filtri */
      , React.createElement('div', { style: {display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8955}}
        , React.createElement('div', { style: {position:"relative",flex:"1 1 180px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8956}}
          , React.createElement('span', { style: {position:"absolute",left:10,top:"50%",transform:"translateY(-50%)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8957}}, React.createElement(Ic, { n: "search", size: 13, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8957}}))
          , React.createElement('input', { value: search, onChange: e=>setSearch(e.target.value), placeholder: "Cerca eventi…" ,
            style: {width:"100%",background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,
              color:C.text,fontSize:13,padding:"8px 12px 8px 32px",fontFamily:"'Open Sans',sans-serif",boxSizing:"border-box"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8958}})
        )
        , React.createElement('select', { value: fTipo, onChange: e=>setFTipo(e.target.value),
          style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,
            fontSize:12,padding:"8px 12px",fontFamily:"'Open Sans',sans-serif",cursor:"pointer"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8962}}
          , React.createElement('option', { value: "", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8965}}, "Tutti i tipi"  )
          , TIPI_EVENTO.map(t=>React.createElement('option', { key: t.id, value: t.id, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8966}}, t.label))
        )
        , React.createElement('select', { value: fStato, onChange: e=>setFStato(e.target.value),
          style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,
            fontSize:12,padding:"8px 12px",fontFamily:"'Open Sans',sans-serif",cursor:"pointer"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8968}}
          , React.createElement('option', { value: "", __self: this, __source: {fileName: _jsxFileName, lineNumber: 8971}}, "Tutti gli stati"  )
          , STATI_EVENTO.map(s=>React.createElement('option', { key: s, value: s, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8972}}, s))
        )
        , (fTipo||fStato||search) && (
          React.createElement('button', { onClick: ()=>{setFTipo("");setFStato("");setSearch("");},
            style: {background:"none",border:"none",cursor:"pointer",color:C.textDim,fontSize:12,fontFamily:"'Open Sans',sans-serif"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8975}}, "Reset"

          )
        )
      )

      /* Card grid */
      , filtered.length===0 ? (
        React.createElement('div', { style: {textAlign:"center",padding:"64px 0",color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8984}}
          , React.createElement(Ic, { n: "flag", size: 40, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8985}})
          , React.createElement('p', { style: {marginTop:14,fontSize:14}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8986}}, "Nessun evento trovato"  )
          , React.createElement('p', { style: {fontSize:12,marginTop:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8987}}, "Crea il primo con il pulsante in alto"       )
        )
      ) : (
        React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8990}}
          , filtered.map(ev=>{
            const tp  = tipoEv(ev.tipo);
            const sc  = statoEvColor(ev.stato);
            const pConf = ev.prenotazioni.filter(p=>p.stato==="confermata");
            const pOcc  = pConf.reduce((t,p)=>t+p.posti,0);
            const pct   = ev.capienza>0?Math.min(100,pOcc/ev.capienza*100):0;
            return (
              React.createElement('div', { key: ev.id,
                onClick: puoAprireEv ? ()=>setSelected(ev) : undefined,
                style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden",
                  cursor:puoAprireEv?"pointer":"default",transition:"all 0.18s",display:"flex",flexDirection:"column"},
                onMouseEnter: puoAprireEv ? e=>{e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.boxShadow="0 8px 28px rgba(0,0,0,0.28)";} : undefined,
                onMouseLeave: puoAprireEv ? e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow="";} : undefined, __self: this, __source: {fileName: _jsxFileName, lineNumber: 8998}}
                /* Accent bar */
                , React.createElement('div', { style: {height:4,background:`linear-gradient(90deg,${tp.hex},${tp.hex}50)`,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9004}})
                , React.createElement('div', { style: {padding:"15px 18px",flex:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9005}}
                  , React.createElement('div', { style: {display:"flex",gap:6,marginBottom:10,flexWrap:"wrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9006}}
                    , React.createElement('span', { style: {padding:"3px 10px",borderRadius:10,background:`${tp.hex}15`,color:tp.hex,
                      fontSize:10,fontWeight:700,display:"flex",alignItems:"center",gap:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9007}}
                      , React.createElement(Ic, { n: tp.icon, size: 9, stroke: tp.hex, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9009}}), tp.label
                    )
                    , React.createElement('span', { style: {padding:"3px 10px",borderRadius:10,background:sc.bg,color:sc.fg,fontSize:10,fontWeight:700}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9011}}
                      , ev.stato
                    )
                    , ev.biglietto && (
                      React.createElement('span', { style: {padding:"3px 10px",borderRadius:10,background:C.goldBg,color:C.gold,fontSize:10,fontWeight:700}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9015}}, "€ "
                         , ev.prezzoBiglietto
                      )
                    )
                  )
                  , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:18,fontWeight:600,lineHeight:1.3,marginBottom:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9020}}
                    , ev.titolo
                  )
                  , React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:3,fontSize:12,color:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9023}}
                    , ev.data && (
                      React.createElement('span', { style: {display:"flex",alignItems:"center",gap:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9025}}
                        , React.createElement(Ic, { n: "calendar", size: 11, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9026}})
                        , new Date(ev.data+"T00:00:00").toLocaleDateString("it-IT",{day:"numeric",month:"long",year:"numeric"})
                        , ev.ora&&` · ${ev.ora}`
                      )
                    )
                    , ev.luogo && (
                      React.createElement('span', { style: {display:"flex",alignItems:"center",gap:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9032}}
                        , React.createElement(Ic, { n: "map", size: 11, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9033}}), ev.luogo
                      )
                    )
                  )
                )
                /* Card footer */
                , React.createElement('div', { style: {padding:"10px 18px",borderTop:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9039}}
                  , React.createElement('div', { style: {display:"flex",gap:10,fontSize:11,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9040}}
                    , React.createElement('span', { style: {display:"flex",alignItems:"center",gap:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9041}}
                      , React.createElement(Ic, { n: "users", size: 10, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9042}}), derivePartecipanti(ev, students).length, " allievi"
                    )
                    , (ev.listaBrani||[]).length>0 && (
                      React.createElement('span', { style: {display:"flex",alignItems:"center",gap:4} }
                        , React.createElement(Ic, { n: "music", size: 10, stroke: C.textDim }), ev.listaBrani.length, " brani in lista"
                      )
                    )
                    , ev.biglietto && (
                      React.createElement('span', { style: {display:"flex",alignItems:"center",gap:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9045}}
                        , React.createElement(Ic, { n: "receipt", size: 10, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9046}}), pConf.length, " prenotazioni"
                      )
                    )
                  )
                  , ev.biglietto && ev.capienza>0 && (
                    React.createElement('div', { style: {display:"flex",alignItems:"center",gap:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9051}}
                      , React.createElement('div', { style: {width:56,height:4,background:C.border,borderRadius:2,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9052}}
                        , React.createElement('div', { style: {height:"100%",borderRadius:2,
                          background:pct>=90?C.red:pct>=70?C.gold:C.green,
                          width:`${pct}%`,transition:"width 0.4s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9053}})
                      )
                      , React.createElement('span', { style: {fontSize:10,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9057}}, pOcc, "/", ev.capienza)
                    )
                  )
                )
              )
            );
          })
        )
      )

      /* Modal nuovo evento */
      , modal==="new" && (
        React.createElement(Modal, { title: "Nuovo evento" , onClose: ()=>setModal(null), wide: true, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9069}}
          , React.createElement(EventoForm, { students: students, brani: propBraniCV||[], docenti: propDocentiCV, courses: propCoursesCV, onSave: handleSave, onClose: ()=>setModal(null), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9070}})
        )
      )
    )
  );
};


// ════════════════════════════════════════════════════════════════════════════════

// GESTIONE UTENTI

// ════════════════════════════════════════════════════════════════════════════════

// ─── COSTANTI ─────────────────────────────────────────────────────────────────
const OGGI = new Date();
const fmt_data = d => new Date(d+"T00:00:00").toLocaleDateString("it-IT",{day:"2-digit",month:"short",year:"numeric"});
const fmt_ts   = d => new Date(d).toLocaleDateString("it-IT",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});

const RUOLI = [
  {id:"admin",   label:"Amministratore", hex:C.gold,    bg:C.goldBg,    bd:C.goldDim,      desc:"Accesso completo al sistema e alle impostazioni"},
  {id:"docente", label:"Docente",        hex:C.teal,    bg:C.tealBg,    bd:C.tealBorder,   desc:"Proprie lezioni, allievi assegnati, repertorio"},
  {id:"allievo", label:"Allievo",        hex:C.blue,    bg:C.blueBg,    bd:C.blueBorder,   desc:"Dashboard personale, calendario e concerti propri"},
  {id:"band",    label:"Sala Prove",     hex:C.orange2, bg:C.orange2Bg, bd:C.orange2Border,desc:"Solo prenotazione sala prove"},
];
const ruoloById = id => RUOLI.find(r=>r.id===id) || {id, label:id, hex:C.textMuted, bg:C.bg, bd:C.border, desc:''};

const MODULI = [
  {id:"dashboard",   label:"Dashboard",      icon:"grid"},
  {id:"allievi",     label:"Allievi",         icon:"users"},
  {id:"docenti",     label:"Docenti",         icon:"user"},
  {id:"corsi",       label:"Corsi",           icon:"music"},
  {id:"calendario",  label:"Calendario",      icon:"calendar"},
  {id:"concerti",    label:"Concerti",        icon:"star"},
  {id:"contabilita", label:"Contabilità",     icon:"euro"},
  {id:"repertorio",  label:"Repertorio",      icon:"music"},
  {id:"allegati",    label:"Allegati",        icon:"paperclip"},
  {id:"utenti",      label:"Gestione utenti", icon:"shield"},
];

// Permessi default per ruolo (usati da UtentiView per granularità moduli)
const PERM_DEFAULT = {
  admin:   {dashboard:true, allievi:true,  calendario:true, contabilita:true,  repertorio:true,  report:true,  impostazioni:true,  utenti:true},
  docente: {dashboard:true, allievi:true,  calendario:true, contabilita:true,  repertorio:true,  report:false, impostazioni:false, utenti:false},
  allievo: {dashboard:true, allievi:false, calendario:true, contabilita:true,  repertorio:false, report:false, impostazioni:false, utenti:false},
};

const STATI = [
  {id:"attivo",   label:"Attivo",           hex:C.green,  bg:C.greenBg,  bd:C.greenBorder},
  {id:"attesa",   label:"In attesa",         hex:C.orange, bg:C.orangeBg, bd:C.orangeBorder},
  {id:"sospeso",  label:"Sospeso",           hex:C.red,    bg:C.redBg,    bd:C.redBorder},
  {id:"invitato", label:"Invito inviato",    hex:C.blue,   bg:C.blueBg,   bd:C.blueBorder},
];
const statoById = id => STATI.find(s=>s.id===id)||STATI[0];

// ─── DATI DEMO ────────────────────────────────────────────────────────────────
const INIT_UTENTI = [
  {id:"u1", nome:"Marco Bianchi",    email:"admin@accademia.it",      ruolo:"admin",   stato:"attivo",  avatar:"MB", iscritto:"2023-09-01", ultimoAccesso:"2025-05-23T09:14:00", permessi:{...PERM_DEFAULT.admin},   note:"Amministratore di sistema"},
  {id:"u3", nome:"Prof. Rossi",      email:"rossi@accademia.it",      ruolo:"docente",  stato:"attivo",  avatar:"PR", iscritto:"2023-10-01", ultimoAccesso:"2025-05-22T18:05:00", permessi:{...PERM_DEFAULT.docente}, note:"Docente di pianoforte"},
  {id:"u4", nome:"Prof. Bianchi",    email:"fbianchi@accademia.it",   ruolo:"docente",  stato:"attivo",  avatar:"PB", iscritto:"2023-10-01", ultimoAccesso:"2025-05-20T16:30:00", permessi:{...PERM_DEFAULT.docente}, note:""},
  {id:"u5", nome:"Prof. Verde",      email:"verde@accademia.it",      ruolo:"docente",  stato:"attivo",  avatar:"PV", iscritto:"2024-01-10", ultimoAccesso:"2025-05-21T14:00:00", permessi:{...PERM_DEFAULT.docente}, note:""},
  {id:"u8", nome:"Sofia Marchetti",  email:"sofia@accademia.it",      ruolo:"allievo",  stato:"attivo",  avatar:"SM", iscritto:"2024-09-01", ultimoAccesso:"2025-05-22T10:00:00", permessi:{...PERM_DEFAULT.allievo}, note:"Allievo di pianoforte"},
  {id:"u9", nome:"Luca Ferrari",     email:"luca.f@gmail.com",        ruolo:"allievo",  stato:"attivo",  avatar:"LF", iscritto:"2024-09-10", ultimoAccesso:"2025-05-20T15:30:00", permessi:{...PERM_DEFAULT.allievo}, note:"Allievo di chitarra"},
  {id:"u7", nome:"Antonio Ferrara",  email:"a.ferrara@gmail.com",     ruolo:"docente",  stato:"sospeso", avatar:"AF", iscritto:"2024-06-01", ultimoAccesso:"2025-03-10T09:00:00", permessi:{...PERM_DEFAULT.docente}, note:"Sospeso — contratto scaduto"},
];

const INIT_RICHIESTE = [
  {id:"r1", nome:"Chiara Lombardi",  email:"c.lombardi@gmail.com",  ruolo:"docente", data:"2025-05-22", messaggio:"Docente di violoncello, vorrei accedere al calendario e al repertorio."},
  {id:"r2", nome:"Matteo Conti",     email:"m.conti@gmail.com",       ruolo:"allievo", data:"2025-05-20", messaggio:"Sono un nuovo allievo di chitarra, vorrei accedere al portale."},
  {id:"r3", nome:"Sofia Belli",      email:"s.belli@accademia.it",    ruolo:"docente", data:"2025-05-18", messaggio:"Nuova insegnante di canto assunta dal 1° giugno."},
];

// ─── COLLEGAMENTO MULTI-ALLIEVO (genitore con più figli iscritti) ─────────────
// value: array di ID (stringhe). Il primo è l'allievo "principale" (attivo di default).
const FMCollegaAllievi = ({students, value, onChange, suggeriti}) => {
  const ids = (value||[]).map(String);
  const nomeDi = id => { const s=(students||[]).find(x=>String(x.id)===String(id)); return s ? (s.name||s.nome||'') : ('Allievo #'+id); };
  const add = id => { if (id && !ids.includes(String(id))) onChange([...ids, String(id)]); };
  const rem = id => onChange(ids.filter(x=>x!==String(id)));
  const principale = id => onChange([String(id), ...ids.filter(x=>x!==String(id))]);
  const sugg = (suggeriti||[]).filter(x=>!ids.includes(String(x.id)));
  const chip = {display:'inline-flex',alignItems:'center',gap:6,fontSize:12,padding:'5px 10px',borderRadius:14,border:`1px solid ${C.border}`,background:C.surface,color:C.text};
  const mini = {border:'none',background:'transparent',cursor:'pointer',padding:0,fontSize:12,lineHeight:1};
  return React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:8}}
    , ids.length>0 && React.createElement('div', {style:{display:'flex',flexWrap:'wrap',gap:6}}
      , ids.map((id,i)=>React.createElement('span',{key:id,style:{...chip,borderColor:i===0?C.green:C.border}}
          , i===0 ? React.createElement('span',{title:'Principale: mostrato per primo al login',style:{color:C.green}},'★')
                  : React.createElement('button',{title:'Rendi principale',onClick:()=>principale(id),style:{...mini,color:C.textDim}},'☆')
          , nomeDi(id)
          , React.createElement('button',{title:'Scollega',onClick:()=>rem(id),style:{...mini,color:C.red,fontWeight:700}},'×')
        ))
    )
    , React.createElement('select', {
        value:'', onChange:e=>add(e.target.value),
        style:{width:'100%',padding:'10px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.surface,color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif",outline:'none'}
      }
      , React.createElement('option',{value:''}, ids.length ? '+ Aggiungi un altro allievo (es. fratello/sorella)…' : '— Scegli l\'allievo da collegare —')
      , [...(students||[])].filter(x=>!ids.includes(String(x.id)))
          .sort((a,b)=>(a.name||a.nome||'').localeCompare(b.name||b.nome||''))
          .map(x=>React.createElement('option',{key:x.id,value:String(x.id)},(x.name||x.nome||'')+(x.email?' · '+x.email:'')))
    )
    , sugg.length>0 && React.createElement('div',{style:{display:'flex',flexWrap:'wrap',gap:6,alignItems:'center',fontSize:11}}
      , React.createElement('span',{style:{color:C.textDim}},'Possibili:')
      , sugg.slice(0,6).map(x=>React.createElement('button',{key:x.id,onClick:()=>add(x.id),
          style:{fontSize:11,padding:'3px 9px',borderRadius:12,cursor:'pointer',border:`1px dashed ${C.border}`,background:C.bg,color:C.text}},'+ '+(x.name||x.nome||'')))
    )
    , ids.length>1 && React.createElement('div',{style:{fontSize:11,color:C.textDim,lineHeight:1.5}},
        'L\'utente vedrà un selettore in cima all\'app per passare da un allievo all\'altro. ★ = mostrato per primo.')
  );
};

// ─── DRAWER DETTAGLIO UTENTE ──────────────────────────────────────────────────
const UtenteDrawer = ({utente,onClose,onSave,onSospendi,onElimina,isCurrentAdmin,students,docenti})=>{
  const [draft,setDraft]=useState({...utente, nomeSocio:utente.nomeSocio||'', docenteId:utente.docenteId||null, allievoId:utente.allievoId||null,
    allieviIds: (utente.allieviIds&&utente.allieviIds.length) ? utente.allieviIds.map(String) : (utente.allievoId!=null ? [String(utente.allievoId)] : [])});
  // allievoId (attivo) resta sempre coerente con la lista: se viene scollegato si passa al primo rimasto
  const setAllieviIds = arr => setDraft(p=>({...p, allieviIds:arr, allievoId: arr.includes(String(p.allievoId)) ? p.allievoId : (arr[0]||null)}));
  const [tab,setTab]=useState("profilo");
  const r=ruoloById(draft.ruolo);
  const isSelf=isCurrentAdmin&&utente.id==="u1";// non può modificare se stesso

  const setD=(k,v)=>setDraft(p=>({...p,[k]:v}));
  const setPerm=(k,v)=>setDraft(p=>({...p,permessi:{...p.permessi,[k]:v}}));

  // ── Test notifica singola (push / WhatsApp) ──────────────────────────────
  // Riusa la Edge Function `send-message` (già usata da "Nuovo messaggio" in
  // Messaggi): accetta destinatari specifici + canali, quindi NON serve
  // toccare send-push/whatsapp-reminder che invece trasmettono a tutti.
  const recordCollegato = draft.ruolo==='allievo'
    ? (students||[]).find(s=>String(s.id)===String(draft.allievoId))
    : draft.ruolo==='docente'
      ? (docenti||[]).find(d=>String(d.id)===String(draft.docenteId))
      : null;
  const telefonoTest = recordCollegato ? (recordCollegato.telefono||recordCollegato.phone||'') : '';

  const [testMsg,setTestMsg]=useState(`🧪 Messaggio di prova per ${utente.nome}. Se lo ricevi, le notifiche funzionano correttamente.`);
  const [testState,setTestState]=useState({}); // {push:{loading,ok,msg}, whatsapp:{...}}

  // ── Rinvia invito (utente non ha ancora impostato la password) ───────────
  const [inviteState,setInviteState]=useState(null); // {loading,ok,msg}
  const rinviaInvito = async () => {
    setInviteState({loading:true});
    try {
      if(!window.FM_AUTH || !window.FM_AUTH.reinviaInvito) throw new Error('Funzione non disponibile');
      const _ri = await window.FM_AUTH.reinviaInvito({email:utente.email});
      setInviteState({loading:false, ok:true, msg:(_ri&&_ri.tipo==='recupero')?'Account già attivo: inviata email per reimpostare la password ✓':'Invito reinviato ✓'});
    } catch(e) {
      setInviteState({loading:false, ok:false, msg:e.message});
    }
  };

  const inviaTest = async (canale) => {
    setTestState(p=>({...p,[canale]:{loading:true}}));
    try {
      const sb = window.supabaseClient;
      if(!sb) throw new Error('Supabase non inizializzato');
      const { data:{ session } } = await sb.auth.getSession();
      const token = session?.access_token;
      if(!token) throw new Error('Sessione scaduta — riloggati');
      const mittente_id = session.user.id;
      let mittente_nome = 'Amministrazione';
      try {
        const { data: mp } = await sb.from('profili').select('nome').eq('id',mittente_id).maybeSingle();
        if(mp&&mp.nome) mittente_nome = mp.nome;
      } catch(e){}
      const destinatario = { id: utente.id, nome: utente.nome, ruolo: draft.ruolo, email: utente.email, telefono: telefonoTest };
      const canali = { app:false, push: canale==='push', whatsapp: canale==='whatsapp', email:false };
      const res = await fetch('https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/send-message', {
        method:'POST',
        headers:{'Authorization':`Bearer ${token}`,'Content-Type':'application/json'},
        body: JSON.stringify({
          mittente_id, mittente_nome, mittente_ruolo:'admin',
          oggetto: '🧪 Test notifica', testo: testMsg,
          destinatari: [destinatario], canali,
        }),
      });
      const json = await res.json().catch(()=>({}));
      if(!res.ok || json.ok===false) throw new Error(json.error||`Errore HTTP ${res.status}`);
      // send-message risponde ok:true anche se il singolo canale fallisce: controlla l'esito reale
      const esito = Array.isArray(json.results) ? json.results[0] : null;
      if (esito && canale==='whatsapp' && !esito.wa) throw new Error('WhatsApp non inviato: '+(esito.wa_errore||'esito negativo'));
      if (esito && canale==='push' && !esito.push) throw new Error('Push non inviato: nessun dispositivo registrato raggiungibile');
      setTestState(p=>({...p,[canale]:{loading:false, ok:true, msg: canale==='push'?'Push inviato ✓':'WhatsApp inviato ✓'}}));
    } catch(e) {
      setTestState(p=>({...p,[canale]:{loading:false, ok:false, msg: e.message}}));
    }
  };

  const handleRuolo=(rid)=>{
    setDraft(p=>({...p,ruolo:rid,permessi:{...PERM_DEFAULT[rid]}}));
  };

  return(
    React.createElement(Modal, { title: utente.nome, onClose: onClose, wide: true }
      , React.createElement(React.Fragment, null

        /* Sub-header: avatar + email + stato */
        , React.createElement('div', { style: {padding:"14px 22px",borderBottom:`1px solid ${C.border}`,
          display:"flex",alignItems:"center",gap:14,flexShrink:0} }
          , React.createElement(Avatar, { initials: utente.avatar, hex: r.hex, size: 40 })
          , React.createElement('div', { style: {flex:1,minWidth:0,fontSize:12,color:C.textMuted,
              overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"} }, utente.email)
          , React.createElement(Badge, { stato: utente.stato })
        )

        /* Tabs */
        , React.createElement('div', { style: {display:"flex",borderBottom:`1px solid ${C.border}`,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9182}}
          , [["profilo","user","Profilo"],["permessi","shield","Permessi"],["test","bell","Test"],["attivita","clock","Attività"]].map(([v,ic,lb])=>(
            React.createElement('button', { key: v, onClick: ()=>setTab(v),
              style: {flex:1,padding:"11px 0",display:"flex",alignItems:"center",justifyContent:"center",
                gap:6,background:"none",border:"none",cursor:"pointer",fontSize:12,
                color:tab===v?C.gold:C.textMuted,fontFamily:"'Open Sans',sans-serif",
                borderBottom:`2px solid ${tab===v?C.gold:"transparent"}`,transition:"all .15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9184}}
              , React.createElement(Ic, { n: ic, size: 13, stroke: tab===v?C.gold:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9189}}), lb
            )
          ))
        )

        /* Body */
        , React.createElement('div', { style: {padding:"18px 22px",display:"flex",flexDirection:"column",gap:18}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9195}}

          /* ── PROFILO ── */
          , tab==="profilo"&&(
            React.createElement(React.Fragment, null
              , React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9200}}
                , React.createElement(Field, { label: "Nome completo *"  , value: draft.nome, onChange: e=>setD("nome",e.target.value), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9201}})
                , React.createElement(Field, { label: "Email" , type: "email", value: draft.email, disabled: true,
                    hint: "L'email è l'account di accesso e non è modificabile da qui.", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9202}})
                , React.createElement(Field, { label: "Nome socio (chi si iscrive)", value: draft.nomeSocio,
                    onChange: e=>setD("nomeSocio",e.target.value), placeholder: "Es. Anna Rossi" })
              )

              /* Rinvia invito — solo se l'utente non ha ancora impostato la password */
              , utente.stato==="invitato" && React.createElement('div', { style: {background:C.blueBg,border:`1px solid ${C.blueBorder}`,
                  borderRadius:10,padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"} }
                , React.createElement('div', { style: {fontSize:12,color:C.text,lineHeight:1.5} }
                  , '✉️ ', React.createElement('strong',null,'Invito in sospeso'), ' — l\'utente non ha ancora impostato la password. '
                  , 'Se non ha ricevuto la mail, puoi rinviarla.'
                )
                , React.createElement('button', {
                    onClick: rinviaInvito,
                    disabled: inviteState&&inviteState.loading,
                    style: {padding:"8px 16px",borderRadius:8,border:"none",background:C.blue,color:"#fff",
                      cursor:(inviteState&&inviteState.loading)?"wait":"pointer",fontSize:12,fontWeight:600,
                      fontFamily:"'Open Sans',sans-serif",flexShrink:0,whiteSpace:"nowrap",
                      opacity:(inviteState&&inviteState.loading)?0.6:1}
                  }, (inviteState&&inviteState.loading)?"⏳ Invio...":"📧 Rinvia invito")
              )
              , inviteState && !inviteState.loading && React.createElement('div', {
                  style: {fontSize:12,padding:"8px 12px",borderRadius:8,background:inviteState.ok?C.tealBg:C.redBg,
                    color:inviteState.ok?C.teal:C.red,border:`1px solid ${inviteState.ok?C.tealBorder:C.redBorder}`}
                }, (inviteState.ok?"✅ ":"❌ ")+inviteState.msg)

              /* Ruolo */
              , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9206}}
                , React.createElement('div', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",marginBottom:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9207}}, "Ruolo")
                , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}, className: "form-2col", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9208}}
                  , RUOLI.map(r=>(
                    React.createElement('button', { key: r.id, onClick: ()=>!isSelf&&handleRuolo(r.id),
                      style: {padding:"10px 13px",borderRadius:10,textAlign:"left",cursor:isSelf?"default":"pointer",
                        fontFamily:"'Open Sans',sans-serif",transition:"all .15s",
                        background:draft.ruolo===r.id?r.bg:C.bg,
                        border:`1.5px solid ${draft.ruolo===r.id?r.hex:C.border}`,
                        opacity:isSelf&&draft.ruolo!==r.id?.4:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9210}}
                      , React.createElement('div', { style: {fontSize:12,fontWeight:500,color:draft.ruolo===r.id?r.hex:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9216}}, r.label)
                      , React.createElement('div', { style: {fontSize:10,color:C.textDim,marginTop:3,lineHeight:1.4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9217}}, r.desc)
                    )
                  ))
                )
                , isSelf&&React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9221}}, "Non puoi modificare il tuo ruolo."     )
              )

              /* Note */
              , React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9225}}
                , React.createElement('label', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9226}}, "Note interne" )
                , React.createElement('textarea', { value: draft.note, onChange: e=>setD("note",e.target.value), rows: 2,
                  placeholder: "Note visibili solo agli amministratori..."    ,
                  style: {background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,
                    color:C.text,fontSize:13,padding:"9px 13px",width:"100%",
                    fontFamily:"'Open Sans',sans-serif",resize:"vertical"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9227}})
              )

              /* ── Collega record allievo/docente ── */
              , (draft.ruolo==='allievo'||draft.ruolo==='docente') && (
                React.createElement('div', {style:{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:'14px 16px'}}
                  , React.createElement('div', {style:{fontSize:10,color:C.textMuted,letterSpacing:'.08em',textTransform:'uppercase',marginBottom:10}}
                    , React.createElement(Ic,{n:'link',size:11,stroke:C.textMuted}), ' Collega record '
                    , React.createElement('span',{style:{color:C.gold}}, draft.ruolo==='allievo'?'Allievo':'Docente')
                  )
                  , React.createElement('p',{style:{fontSize:12,color:C.textDim,marginBottom:12,lineHeight:1.5}},
                    'Collega questo utente al suo record nel gestionale. I dati (lezioni, pagamenti, ecc.) verranno filtrati in base a questa associazione.')
                  , draft.ruolo==='allievo' && React.createElement(FMCollegaAllievi, {
                      students, value: draft.allieviIds||[], onChange: setAllieviIds,
                      suggeriti: (typeof fmSuggerisciCollegamento==='function')
                        ? (fmSuggerisciCollegamento({nome:draft.nome,nomeSocio:draft.nomeSocio,email:draft.email,ruolo:'allievo'}, students, docenti).candidati||[]) : []
                    })
                  , draft.ruolo==='docente' && React.createElement('select', {
                      value: draft.ruolo==='allievo' ? (draft.allievoId||'') : (draft.docenteId||''),
                      onChange: e => {
                        const val = e.target.value||null;
                        if (draft.ruolo==='allievo') setD('allievoId', val);
                        else setD('docenteId', val);
                      },
                      style:{width:'100%',padding:'10px 12px',borderRadius:8,
                        border:`1px solid ${C.border}`,background:C.surface,
                        color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif",outline:'none'}
                    }
                    , React.createElement('option',{value:''},'— Nessun collegamento —')
                    , draft.ruolo==='allievo'
                      ? (students||[]).map(s=>React.createElement('option',{key:s.id,value:String(s.id)},s.name||s.nome||''))
                      : (docenti||[]).map(d=>React.createElement('option',{key:d.id,value:String(d.id)},d.nome||d.name||''))
                  )
                  /* [FM-DOPPIO-RUOLO] il docente può essere anche allievo (studia uno strumento o porta i figli) */
                  , draft.ruolo==='docente' && React.createElement('div', {style:{marginTop:14,paddingTop:12,borderTop:`1px dashed ${C.border}`}}
                    , React.createElement('div', {style:{fontSize:10,color:C.textMuted,letterSpacing:'.08em',textTransform:'uppercase',marginBottom:6}}
                      , '🎵 Anche allievo')
                    , React.createElement('p',{style:{fontSize:12,color:C.textDim,marginBottom:10,lineHeight:1.5}},
                      'Se questo docente studia uno strumento o porta i figli a lezione, collega qui i record allievo (sé stesso e/o figli). Nell\'app potrà passare da \u201cDocente\u201d ad \u201cAllievo\u201d dalla barra in alto.')
                    , React.createElement(FMCollegaAllievi, {
                        students, value: draft.allieviIds||[], onChange: setAllieviIds,
                        suggeriti: (typeof fmSuggerisciCollegamento==='function')
                          ? (fmSuggerisciCollegamento({nome:draft.nome,nomeSocio:draft.nomeSocio,email:draft.email,ruolo:'allievo'}, students, docenti).candidati||[]) : []
                      })
                  )
                  , draft.ruolo==='allievo' && !draft.allievoId && React.createElement('div',{style:{marginTop:8,fontSize:11,color:C.orange,lineHeight:1.5}},
                      '⚠ Non collegato: l\'utente non vede le sue lezioni/pagamenti.')
                  , draft.ruolo==='docente' && !draft.docenteId && (()=>{
                      const sg = (typeof fmSuggerisciCollegamento==='function')
                        ? fmSuggerisciCollegamento({nome:draft.nome,nomeSocio:draft.nomeSocio,email:draft.email,ruolo:draft.ruolo}, students, docenti)
                        : {id:null,candidati:[]};
                      const cand = sg.candidati||[];
                      return React.createElement('div',{style:{marginTop:8,fontSize:11,color:C.orange,lineHeight:1.5}}
                        , '⚠ Non collegato: l\'utente non vede le sue lezioni/pagamenti.'
                        , cand.length>0 && React.createElement('div',{style:{display:'flex',flexWrap:'wrap',gap:6,marginTop:6}}
                          , React.createElement('span',{style:{color:C.textDim}}, sg.id ? `Corrispondenza per ${sg.motivo}:` : 'Possibili:')
                          , cand.slice(0,5).map(x=>React.createElement('button',{key:x.id,
                              onClick:()=>setD(draft.ruolo==='allievo'?'allievoId':'docenteId', String(x.id)),
                              style:{fontSize:11,padding:'3px 9px',borderRadius:12,cursor:'pointer',border:`1px solid ${C.border}`,background:C.surface,color:C.text}
                            }, x.name||x.nome||''))
                        )
                      );
                    })()
                  , (draft.ruolo==='allievo'?draft.allievoId:draft.docenteId) && (
                    React.createElement('div',{style:{marginTop:8,fontSize:11,color:C.green,display:'flex',alignItems:'center',gap:5}}
                      , React.createElement(Ic,{n:'check',size:11,stroke:C.green})
                      , 'Collegato — i dati vengono filtrati automaticamente al login'
                    )
                  )
                )
              )

              /* Info di sistema */
              , React.createElement('div', { style: {background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 16px"}}
                , React.createElement('div', { style: {fontSize:10,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9236}}, "Informazioni account" )
                , React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:7}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9237}}
                  , [
                    {label:"Iscritto il",    val:fmt_data(utente.iscritto)},
                    {label:"Ultimo accesso", val:utente.ultimoAccesso?fmt_ts(utente.ultimoAccesso):"Mai"},
                    {label:"Stato account",  val:React.createElement(Badge, { stato: utente.stato, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9241}})},
                  ].map(row=>(
                    React.createElement('div', { key: row.label, style: {display:"flex",justifyContent:"space-between",alignItems:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9243}}
                      , React.createElement('span', { style: {fontSize:12,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9244}}, row.label)
                      , React.createElement('span', { style: {fontSize:12,color:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9245}}, row.val)
                    )
                  ))
                )
              )

              /* Azioni pericolose */
              , !isSelf&&(
                React.createElement('div', { style: {background:C.redBg,border:`1px solid ${C.redBorder}`,borderRadius:10,padding:"14px 16px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9253}}
                  , React.createElement('div', { style: {fontSize:11,color:C.red,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9254}}, "Zona pericolosa" )
                  , React.createElement('div', { style: {display:"flex",gap:8,flexWrap:"wrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9255}}
                    , React.createElement(Btn, { small: true, danger: true, onClick: ()=>onSospendi(utente), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9256}}
                      , React.createElement(Ic, { n: utente.stato==="sospeso"?"unlock":"ban", size: 13, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9257}})
                      , utente.stato==="sospeso"?"Riattiva account":"Sospendi account"
                    )
                    , React.createElement(Btn, { small: true, danger: true, onClick: ()=>onElimina(utente), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9260}}
                      , React.createElement(Ic, { n: "trash", size: 13, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9261}}), "Elimina utente"
                    )
                  )
                )
              )
            )
          )

          /* ── PERMESSI ── */
          , tab==="permessi"&&(
            React.createElement(React.Fragment, null
              , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9272}}
                , React.createElement('div', { style: {fontSize:13,fontWeight:500,marginBottom:4}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9273}}, "Permessi moduli" )
                , React.createElement('div', { style: {fontSize:12,color:C.textDim,marginBottom:14}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9274}}, "Personalizza l'accesso ai moduli rispetto al ruolo base. Il ruolo "

                    , React.createElement('span', { style: {color:r.hex}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9276}}, r.label), " ha permessi predefiniti."
                )
                , React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9278}}
                  , MODULI.map(m=>{
                    const def=_optionalChain([PERM_DEFAULT, 'access', _79 => _79[draft.ruolo], 'optionalAccess', _80 => _80[m.id]])||false;
                    const val=_nullishCoalesce(_optionalChain([draft, 'access', _81 => _81.permessi, 'optionalAccess', _82 => _82[m.id]]), () => (def));
                    const personalizzato=val!==def;
                    return(
                      React.createElement('div', { key: m.id, style: {display:"flex",alignItems:"center",gap:12,padding:"11px 14px",
                        borderRadius:10,border:`1px solid ${val?C.border+"80":C.border+"30"}`,
                        background:val?C.bg:C.surface2,transition:"all .15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9284}}
                        , React.createElement('div', { style: {width:30,height:30,borderRadius:8,flexShrink:0,
                          background:val?`${r.hex}18`:C.surface,
                          display:"flex",alignItems:"center",justifyContent:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9287}}
                          , React.createElement(Ic, { n: m.icon, size: 14, stroke: val?r.hex:C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9290}})
                        )
                        , React.createElement('div', { style: {flex:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9292}}
                          , React.createElement('div', { style: {fontSize:13,fontWeight:500,color:val?C.text:C.textMuted}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9293}}, m.label)
                          , personalizzato&&(
                            React.createElement('div', { style: {fontSize:10,color:val?C.green:C.orange,marginTop:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9295}}
                              , val?"Aggiunto rispetto al ruolo base":"Rimosso rispetto al ruolo base"
                            )
                          )
                        )
                        , React.createElement(Toggle, { value: val, onChange: v=>setPerm(m.id,v), disabled: isSelf&&m.id==="utenti", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9300}})
                      )
                    );
                  })
                )
              )
              , React.createElement('button', { onClick: ()=>setDraft(p=>({...p,permessi:{...PERM_DEFAULT[p.ruolo]}})),
                style: {background:"none",border:`1px solid ${C.border}`,borderRadius:8,color:C.textMuted,
                  fontSize:12,padding:"8px 14px",cursor:"pointer",fontFamily:"'Open Sans',sans-serif",
                  display:"flex",alignItems:"center",gap:6,alignSelf:"flex-start"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9306}}
                , React.createElement(Ic, { n: "check", size: 13, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9310}}), "Ripristina default ruolo"
              )
            )
          )

          /* ── TEST NOTIFICHE (push / WhatsApp) ── */
          , tab==="test"&&(
            React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:16} }
              , React.createElement('div', null
                , React.createElement('div', { style: {fontSize:13,fontWeight:500,marginBottom:4} }, "Test notifica singola")
                , React.createElement('div', { style: {fontSize:12,color:C.textDim,lineHeight:1.5} },
                    "Invia una notifica di prova solo a questo utente, senza coinvolgere gli altri iscritti.")
              )

              /* Contatti risolti */
              , React.createElement('div', { style: {background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 16px",display:"flex",flexDirection:"column",gap:6} }
                , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",fontSize:12} }
                  , React.createElement('span', { style: {color:C.textDim} }, "📧 Email")
                  , React.createElement('span', { style: {color:C.text} }, utente.email||'—')
                )
                , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",fontSize:12} }
                  , React.createElement('span', { style: {color:C.textDim} }, "📞 Telefono (da record collegato)")
                  , React.createElement('span', { style: {color:telefonoTest?C.text:C.orange} }, telefonoTest||'Nessun record collegato con telefono')
                )
                , !telefonoTest&&React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:2} },
                    "Per testare WhatsApp, collega prima l'utente a un allievo/docente con telefono nel tab Profilo.")
              )

              /* Messaggio di test */
              , React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:5} }
                , React.createElement('label', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase"} }, "Testo del messaggio")
                , React.createElement('textarea', { value: testMsg, onChange: e=>setTestMsg(e.target.value), rows: 3,
                    style: {background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,
                      padding:"9px 13px",width:"100%",fontFamily:"'Open Sans',sans-serif",resize:"vertical"} })
              )

              /* Pulsanti invio */
              , React.createElement('div', { style: {display:"flex",gap:10,flexWrap:"wrap"} }
                , React.createElement('button', {
                    onClick: ()=>inviaTest('push'),
                    disabled: testState.push&&testState.push.loading,
                    style: {padding:"9px 16px",borderRadius:9,border:`1px solid #7c3aed`,background:"#f5f3ff",
                      color:"#7c3aed",cursor:(testState.push&&testState.push.loading)?"wait":"pointer",fontSize:12,fontWeight:600,
                      fontFamily:"'Open Sans',sans-serif",opacity:(testState.push&&testState.push.loading)?0.6:1}
                  }, (testState.push&&testState.push.loading)?"⏳ Invio...":"📱 Test push a questo utente")
                , React.createElement('button', {
                    onClick: ()=>inviaTest('whatsapp'),
                    disabled: !telefonoTest||(testState.whatsapp&&testState.whatsapp.loading),
                    style: {padding:"9px 16px",borderRadius:9,border:`1px solid #25d366`,background:"#e9fbf0",
                      color:"#128c4a",cursor:(!telefonoTest||(testState.whatsapp&&testState.whatsapp.loading))?"not-allowed":"pointer",fontSize:12,fontWeight:600,
                      fontFamily:"'Open Sans',sans-serif",opacity:(!telefonoTest||(testState.whatsapp&&testState.whatsapp.loading))?0.5:1}
                  }, (testState.whatsapp&&testState.whatsapp.loading)?"⏳ Invio...":"💬 Test WhatsApp a questo utente")
              )

              /* Esiti */
              , (testState.push||testState.whatsapp) && React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:6} }
                , testState.push&&!testState.push.loading&&React.createElement('div', {
                    style: {fontSize:12,padding:"8px 12px",borderRadius:8,background:testState.push.ok?C.tealBg:C.redBg,
                      color:testState.push.ok?C.teal:C.red,border:`1px solid ${testState.push.ok?C.tealBorder:C.redBorder}`}
                  }, (testState.push.ok?"✅ ":"❌ ")+testState.push.msg)
                , testState.whatsapp&&!testState.whatsapp.loading&&React.createElement('div', {
                    style: {fontSize:12,padding:"8px 12px",borderRadius:8,background:testState.whatsapp.ok?C.tealBg:C.redBg,
                      color:testState.whatsapp.ok?C.teal:C.red,border:`1px solid ${testState.whatsapp.ok?C.tealBorder:C.redBorder}`}
                  }, (testState.whatsapp.ok?"✅ ":"❌ ")+testState.whatsapp.msg)
              )
            )
          )

          /* ── ATTIVITÀ ── */
          , tab==="attivita"&&(
            React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9317}}
              , React.createElement('div', { style: {fontSize:13,fontWeight:500,marginBottom:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9318}}, "Storico accessi" )
              , [
                {data:"23/05/2025 09:14",evento:"Accesso effettuato",ip:"192.168.1.10",dispositivo:"Chrome / macOS"},
                {data:"22/05/2025 18:05",evento:"Accesso effettuato",ip:"192.168.1.10",dispositivo:"Chrome / macOS"},
                {data:"22/05/2025 14:30",evento:"Modifica permessi utente",ip:"192.168.1.10",dispositivo:"Chrome / macOS"},
                {data:"20/05/2025 09:00",evento:"Accesso effettuato",ip:"10.0.0.5",dispositivo:"Safari / iPhone"},
                {data:"18/05/2025 16:45",evento:"Password modificata",ip:"192.168.1.10",dispositivo:"Chrome / macOS"},
                {data:"15/05/2025 11:22",evento:"Accesso effettuato",ip:"192.168.1.10",dispositivo:"Firefox / Windows"},
              ].map((a,i)=>(
                React.createElement('div', { key: i, style: {padding:"11px 14px",background:C.bg,border:`1px solid ${C.border}`,
                  borderRadius:9,display:"flex",gap:12,alignItems:"flex-start"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9327}}
                  , React.createElement('div', { style: {width:7,height:7,borderRadius:"50%",background:C.goldDim,marginTop:5,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9329}})
                  , React.createElement('div', { style: {flex:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9330}}
                    , React.createElement('div', { style: {fontSize:12,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9331}}, a.evento)
                    , React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:2,display:"flex",gap:10,flexWrap:"wrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9332}}
                      , React.createElement('span', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9333}}, a.data)
                      , React.createElement('span', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9334}}, "·"), React.createElement('span', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9334}}, a.dispositivo)
                      , React.createElement('span', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9335}}, "·"), React.createElement('span', { style: {fontFamily:"monospace",fontSize:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9335}}, a.ip)
                    )
                  )
                )
              ))
            )
          )
        )
      )

      /* Footer */
      , React.createElement('div', { style: {padding:"14px 22px",borderTop:`1px solid ${C.border}`,
          position:"sticky",bottom:0,background:C.surface,zIndex:2,paddingBottom:(window.__IS_PWA__||window.matchMedia('(display-mode:standalone)').matches||window.innerWidth<=768)?"calc(env(safe-area-inset-bottom,0px) + 64px)":"env(safe-area-inset-bottom,12px)",display:"flex",justifyContent:"flex-end",gap:8,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9345}}
        , React.createElement(Btn, { variant: "secondary", onClick: onClose, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9347}}, "Annulla")
        , React.createElement(Btn, { onClick: ()=>onSave(draft), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9348}}
          , React.createElement(Ic, { n: "check", size: 13, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9349}}), "Salva modifiche"
        )
      )
    )
  );
};

// ─── MODAL INVITA UTENTE ──────────────────────────────────────────────────────
const InvitaModal=({onInvita,onClose})=>{
  const [f,setF]=useState({nome:"",email:"",ruolo:"docente",messaggio:""});
  const [err,setErr]=useState({});
  const set=(k,v)=>setF(p=>({...p,[k]:v}));

  const validate=()=>{
    const e={};
    if(!f.nome.trim()) e.nome="Nome obbligatorio";
    if(!f.email.trim()||!/\S+@\S+\.\S+/.test(f.email)) e.email="Email non valida";
    return e;
  };
  const handleSend=()=>{
    const e=validate(); if(Object.keys(e).length){setErr(e);return;}
    onInvita(f);
  };

  return(
    React.createElement(Modal, { title: "Invita nuovo utente"  , onClose: onClose, wide: true, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9375}}
      , React.createElement('div', { style: {padding:"20px 22px",display:"flex",flexDirection:"column",gap:14}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9376}}
        , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12}, className: "form-2col", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9377}}
          , React.createElement(Field, { label: "Nome completo *"  , value: f.nome, onChange: e=>set("nome",e.target.value), error: err.nome, placeholder: "Es. Mario Rossi"  , __self: this, __source: {fileName: _jsxFileName, lineNumber: 9378}})
          , React.createElement(Field, { label: "Email *" , type: "email", value: f.email, onChange: e=>set("email",e.target.value), error: err.email, placeholder: "mario@esempio.it", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9379}})
        )
        /* Selezione ruolo */
        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9382}}
          , React.createElement('div', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",marginBottom:9}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9383}}, "Ruolo assegnato" )
          , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"1fr 1fr",gap:7}, className: "form-2col", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9384}}
            , RUOLI.map(r=>(
              React.createElement('button', { key: r.id, onClick: ()=>set("ruolo",r.id),
                style: {padding:"10px 12px",borderRadius:9,textAlign:"left",cursor:"pointer",
                  fontFamily:"'Open Sans',sans-serif",transition:"all .15s",
                  background:f.ruolo===r.id?r.bg:C.bg,
                  border:`1.5px solid ${f.ruolo===r.id?r.hex:C.border}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9386}}
                , React.createElement('div', { style: {fontSize:12,fontWeight:500,color:f.ruolo===r.id?r.hex:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9391}}, r.label)
                , React.createElement('div', { style: {fontSize:10,color:C.textDim,marginTop:3,lineHeight:1.35}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9392}}, r.desc)
              )
            ))
          )
        )
        /* Link invito simulato */
        , React.createElement('div', { style: {background:C.blueBg,border:`1px solid ${C.blueBorder}`,borderRadius:9,padding:"11px 14px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9398}}
          , React.createElement('div', { style: {fontSize:11,color:C.blue,marginBottom:5,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9399}}, "Link di invito (verrà inviato via email)"      )
          , React.createElement('div', { style: {fontSize:11,color:C.textDim,fontFamily:"monospace",
            background:C.bg,padding:"6px 10px",borderRadius:6,wordBreak:"break-all"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9400}}, "https://accademia.it/accesso?token=inv_"
            , Math.random().toString(36).slice(2,10)
          )
        )
        , React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9405}}
          , React.createElement('label', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9406}}, "Messaggio personalizzato (opzionale)"  )
          , React.createElement('textarea', { value: f.messaggio, onChange: e=>set("messaggio",e.target.value), rows: 2,
            placeholder: "Es. Benvenuto! Clicca il link per completare la registrazione."        ,
            style: {background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,
              color:C.text,fontSize:13,padding:"9px 13px",width:"100%",
              fontFamily:"'Open Sans',sans-serif",resize:"vertical"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9407}})
        )
      )
      , React.createElement('div', { style: {padding:"13px 22px",borderTop:`1px solid ${C.border}`,position:"sticky",bottom:0,background:C.surface,zIndex:2,paddingBottom:(window.__IS_PWA__||window.matchMedia('(display-mode:standalone)').matches||window.innerWidth<=768)?"calc(env(safe-area-inset-bottom,0px) + 64px)":"env(safe-area-inset-bottom,12px)",display:"flex",justifyContent:"flex-end",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9414}}
        , React.createElement(Btn, { variant: "secondary", onClick: onClose, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9415}}, "Annulla")
        , React.createElement(Btn, { onClick: handleSend, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9416}}, React.createElement(Ic, { n: "mail", size: 13, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9416}}), "Invia invito" )
      )
    )
  );
};

// ─── MODAL RICHIESTA DETTAGLIO ────────────────────────────────────────────────
const RichiestaModal=({richiesta,onApprova,onRifiuta,onClose,students,docenti})=>{
  const [ruolo,setRuolo]=useState(richiesta.ruolo);
  const r=ruoloById(ruolo);
  // Collegamento al record allievo/docente: proposto automaticamente (email → nome socio → nome,
  // ignorando ordine delle parole e accenti) ma SEMPRE modificabile dall'admin prima di approvare.
  const richiedeLink = ruolo==='allievo' || ruolo==='docente';
  const sugg = useMemo(()=> (typeof fmSuggerisciCollegamento==='function')
    ? fmSuggerisciCollegamento({...richiesta, ruolo}, students, docenti)
    : {id:null,motivo:null,candidati:[]}, [richiesta, ruolo, students, docenti]);
  const [linkId,setLinkId]=useState(sugg.id||'');
  // Allievo: si possono collegare PIÙ record (genitore con più figli). Con email di famiglia
  // condivisa vengono proposti già tutti.
  const suggIdsKey = (sugg.ids||[]).join(',');
  const [linkIds,setLinkIds]=useState(sugg.ids||(sugg.id?[sugg.id]:[]));
  // Solo quando cambia ruolo o proposta: un refresh realtime della lista non deve annullare la scelta manuale
  useEffect(()=>{ setLinkId(sugg.id||''); setLinkIds(sugg.ids||(sugg.id?[sugg.id]:[])); },[ruolo, sugg.id, suggIdsKey]);
  const haLink = ruolo==='allievo' ? linkIds.length>0 : !!linkId;
  const propostoAuto = ruolo==='allievo'
    ? (sugg.ids && sugg.ids.length && sugg.ids.join(',')===linkIds.join(','))
    : (sugg.id && String(sugg.id)===String(linkId));
  const listaLink = ruolo==='allievo' ? (students||[]) : ruolo==='docente' ? (docenti||[]) : [];
  const idCandidati = new Set((sugg.candidati||[]).map(x=>String(x.id)));
  const nomeRec = x => x.name||x.nome||'';
  const listaOrdinata = [...listaLink].sort((a,b)=>(idCandidati.has(String(b.id))-idCandidati.has(String(a.id))) || nomeRec(a).localeCompare(nomeRec(b)));
  return(
    React.createElement(Modal, { title: "Richiesta di accesso"  , onClose: onClose, wide: true, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9427}}
      , React.createElement('div', { style: {padding:"20px 22px",display:"flex",flexDirection:"column",gap:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9428}}
        , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:13}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9429}}
          , React.createElement(Avatar, { initials: richiesta.nome.split(" ").map(p=>p[0]).join("").slice(0,2), hex: r.hex, size: 48, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9430}})
          , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9431}}
            , React.createElement('div', { style: {fontSize:16,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9432}}, richiesta.nome)
            , React.createElement('div', { style: {fontSize:12,color:C.textMuted,marginTop:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9433}}, richiesta.email)
            , React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:1}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9434}}, "Richiesta del "  , fmt_data(richiesta.data))
          )
        )
        , richiesta.nomeSocio&&(
          React.createElement('div', { style: {background:C.goldBg,border:`1px solid rgba(26,79,160,0.25)`,borderRadius:9,padding:"11px 14px"} }
            , React.createElement('div', { style: {fontSize:11,color:C.textMuted,marginBottom:4,letterSpacing:"0.07em",textTransform:"uppercase"} }, "Nome socio (chi si iscrive)")
            , React.createElement('div', { style: {fontSize:14,color:C.gold,fontWeight:500} }, richiesta.nomeSocio)
          )
        )
        , React.createElement('div', { style: {background:C.bg,border:`1px solid ${C.border}`,borderRadius:9,padding:"12px 14px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9437}}
          , React.createElement('div', { style: {fontSize:11,color:C.textMuted,marginBottom:6,letterSpacing:"0.07em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9438}}, "Messaggio")
          , React.createElement('div', { style: {fontSize:13,color:C.text,lineHeight:1.55}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9439}}, richiesta.messaggio)
        )
        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9441}}
          , React.createElement('div', { style: {fontSize:11,color:C.textMuted,letterSpacing:"0.07em",textTransform:"uppercase",marginBottom:9}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9442}}, "Assegna ruolo" )
          , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"1fr 1fr",gap:7}, className: "form-2col", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9443}}
            , RUOLI.map(r=>(
              React.createElement('button', { key: r.id, onClick: ()=>setRuolo(r.id),
                style: {padding:"9px 12px",borderRadius:9,textAlign:"left",cursor:"pointer",
                  fontFamily:"'Open Sans',sans-serif",transition:"all .15s",
                  background:ruolo===r.id?r.bg:C.bg,
                  border:`1.5px solid ${ruolo===r.id?r.hex:C.border}`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9445}}
                , React.createElement('div', { style: {fontSize:12,fontWeight:500,color:ruolo===r.id?r.hex:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9450}}, r.label)
              )
            ))
          )
        )
        /* ── Collegamento al record allievo/docente (per ID, non per nome) ── */
        , richiedeLink && (
          React.createElement('div', {style:{background:C.bg,border:`1px solid ${haLink?C.green:C.orange}`,borderRadius:9,padding:'12px 14px'}}
            , React.createElement('div', {style:{fontSize:11,color:C.textMuted,letterSpacing:'0.07em',textTransform:'uppercase',marginBottom:8}}
              , 'Collega a ', ruolo==='allievo'?'allievo':'docente', ' in anagrafica')
            , ruolo==='allievo' && React.createElement(FMCollegaAllievi, {
                students, value: linkIds, onChange: setLinkIds, suggeriti: sugg.candidati||[]
              })
            , ruolo==='docente' && React.createElement('select', {
                value: linkId,
                onChange: e=>setLinkId(e.target.value),
                style:{width:'100%',padding:'10px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.surface,color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif",outline:'none'}
              }
              , React.createElement('option',{value:''},'— Nessun collegamento —')
              , listaOrdinata.map(x=>React.createElement('option',{key:x.id,value:String(x.id)},
                  (idCandidati.has(String(x.id))?'★ ':'')+nomeRec(x)+(x.email?' · '+x.email:'')))
            )
            , React.createElement('div',{style:{marginTop:8,fontSize:11,lineHeight:1.5,color:haLink?C.green:C.orange}},
                haLink
                  ? (propostoAuto
                      ? `✓ Proposto automaticamente (corrispondenza per ${sugg.motivo}) — verifica che sia la persona giusta.`
                      : '✓ Collegamento scelto manualmente.')
                  : ((sugg.candidati||[]).length
                      ? `⚠ Nessuna corrispondenza certa${sugg.motivo?' ('+sugg.motivo+')':''}: scegli tu il record (★ = possibili corrispondenze).`
                      : `⚠ Nessun record trovato con questo nome/email. Senza collegamento l'utente non vedrà lezioni, pagamenti e repertorio.`))
          )
        )
      )
      , React.createElement('div', { style: {padding:"13px 22px",borderTop:`1px solid ${C.border}`,position:"sticky",bottom:0,background:C.surface,zIndex:2,paddingBottom:(window.__IS_PWA__||window.matchMedia('(display-mode:standalone)').matches||window.innerWidth<=768)?"calc(env(safe-area-inset-bottom,0px) + 64px)":"env(safe-area-inset-bottom,12px)",display:"flex",justifyContent:"space-between",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9456}}
        , React.createElement(Btn, { danger: true, onClick: ()=>onRifiuta(richiesta), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9457}}
          , React.createElement(Ic, { n: "x", size: 13, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9458}}), "Rifiuta"
        )
        , React.createElement('div', { style: {display:"flex",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9460}}
          , React.createElement(Btn, { variant: "secondary", onClick: onClose, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9461}}, "Annulla")
          , React.createElement(Btn, { onClick: ()=>onApprova(richiesta,ruolo,!richiedeLink?null:(ruolo==='allievo'?linkIds:(linkId||null))), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9462}}
            , React.createElement(Ic, { n: "check", size: 13, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9463}}), "Approva e attiva"
          )
        )
      )
    )
  );
};

// ─── CONFIRM DELETE ───────────────────────────────────────────────────────────
const ConfirmModal=({titolo,testo,onConfirm,onClose,danger=true})=>(
  React.createElement(Modal, { title: titolo, onClose: onClose, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9473}}
    , React.createElement('div', { style: {padding:"22px 22px 14px",display:"flex",flexDirection:"column",gap:14,alignItems:"center",textAlign:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9474}}
      , React.createElement('div', { style: {width:50,height:50,borderRadius:"50%",background:danger?C.redBg:C.orangeBg,
        border:`1px solid ${danger?C.redBorder:C.orangeBorder}`,
        display:"flex",alignItems:"center",justifyContent:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9475}}
        , React.createElement(Ic, { n: "warn", size: 22, stroke: danger?C.red:C.orange, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9478}})
      )
      , React.createElement('p', { style: {fontSize:14,color:C.textMuted,lineHeight:1.6}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9480}}, testo)
    )
    , React.createElement('div', { style: {padding:"14px 22px",borderTop:`1px solid ${C.border}`,position:"sticky",bottom:0,background:C.surface,zIndex:2,paddingBottom:(window.__IS_PWA__||window.matchMedia('(display-mode:standalone)').matches||window.innerWidth<=768)?"calc(env(safe-area-inset-bottom,0px) + 64px)":"env(safe-area-inset-bottom,12px)",display:"flex",justifyContent:"center",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9482}}
      , React.createElement(Btn, { variant: "secondary", onClick: onClose, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9483}}, "Annulla")
      , React.createElement(Btn, { danger: true, onClick: onConfirm, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9484}}, "Conferma")
    )
  )
);

// ═══════════════════════════════════════════════════════════════════════════════
// APP
// ═══════════════════════════════════════════════════════════════════════════════

const RuoloBadge = ({ ruolo }) => {
  const r = ruoloById(ruolo);
  return (
    React.createElement('span', { style: {display:"inline-flex",alignItems:"center",gap:5,padding:"3px 10px",
      borderRadius:20,background:r.bg,border:`1px solid ${r.bd}`,
      fontSize:11,fontWeight:500,color:r.hex,fontFamily:"'Open Sans',sans-serif",
      letterSpacing:"0.04em",whiteSpace:"nowrap"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9496}}
      , r.label
    )
  );
};


// ─── PORTAL HELPER ──────────────────────────────────────────────────────────
// Monta elementi su document.body, evitando che overflow:auto+animation
// sul contenitore padre intrappoli i position:fixed
const _Portal = ({ children }) => {
  if (typeof document === 'undefined' || !window.ReactDOM || !window.ReactDOM.createPortal) return null;
  return window.ReactDOM.createPortal(children, document.body);
};

// ─── ALLEGATI VIEW ────────────────────────────────────────────────────────────
const AllegatiView = ({ allegati:propAllegati, setAllegati:propSetAllegati, lessons:propLessons, students:propStudents, courses:propCourses, brani:propBrani, setBrani:propSetBrani, userRuolo:_avRuolo, appUser:_avUser, quickAction, clearQuickAction }) => {
  const lessons   = propLessons   || [];
  const students  = propStudents  || [];
  const courses   = propCourses   || [];
  const brani     = propBrani     || [];
  // Merge: allegati da propAllegati (DB) + allegati embedded nelle lezioni (lesson.allegati)
  // Visibilità per ruolo: admin vede tutto; i corsi/lezioni collettivi sono SEMPRE visibili
  // a prescindere dal ruolo; docente vede solo le proprie lezioni individuali (match sul nome
  // docente); allievo vede solo le proprie lezioni individuali (match su ID o nome allievo).
  const _avNome = (_avUser && _avUser.nome) || '';
  const _avDocenteId = (_avUser && _avUser.docenteId) || null;
  const _avAllievoId = (_avUser && _avUser.allievoId) || null;

  const _isCollLezione = (l) => {
    try { if (typeof isColl === 'function') return isColl(l); } catch(e) {}
    return l && l.tipo === 'collettivo';
  };
  const _isMyLessonDocente = (l) => {
    const t = (l.teacher||'').toLowerCase().trim();
    const k = _avNome.toLowerCase().trim();
    return !!t && !!k && (t === k || t.includes(k) || k.includes(t));
  };
  const _isMyLessonAllievo = (l) => {
    try { if (typeof studentInLesson === 'function') return studentInLesson(l, _avNome, _avAllievoId); } catch(e) {}
    if (_avAllievoId != null && l.studentId != null) return String(l.studentId) === String(_avAllievoId);
    const ln = (l.student||'').toLowerCase().trim(), nn = _avNome.toLowerCase().trim();
    return !!ln && !!nn && (ln === nn || (typeof window.__fmNomiCompatibili === 'function' && window.__fmNomiCompatibili(ln, nn, _avAllievoId)));
  };
  const _avLessons = lessons.filter(l => {
    if (_avRuolo === 'admin' || !_avRuolo) return true;
    if (_isCollLezione(l)) return true; // corsi collettivi sempre visibili
    if (_avRuolo === 'docente') return _isMyLessonDocente(l);
    if (_avRuolo === 'allievo') return _isMyLessonAllievo(l);
    return true;
  });
  const _avLessonIds = new Set(_avLessons.map(l=>l.id));
  const _avScoped = _avRuolo === 'docente' || _avRuolo === 'allievo';
  // Corso reale della lezione: corsi collettivi hanno courseName, corsi individuali hanno instrument
  // (il campo "corso" salvato in passato sugli allegati conteneva solo lo strumento, per questo
  // il filtro non intercettava i corsi collettivi — qui si ricalcola dalla lezione corrente)
  const _getLezioneCorso = (lezioneId) => {
    if (!lezioneId) return null;
    const l = lessons.find(x => x.id === lezioneId);
    if (!l) return null;
    return l.courseName || l.instrument || null;
  };
  // Filtra allegati DB in base alle lezioni visibili per il ruolo loggato
  const fromDB = (_avScoped
    ? (propAllegati||[]).filter(a => !a.lezioneId || _avLessonIds.has(a.lezioneId))
    : (propAllegati || [])
  ).map(a => ({...a, corso: _getLezioneCorso(a.lezioneId) || a.corso, _source:'db'}));
  const fromLessons = [];
  _avLessons.forEach(l => {
    (l.allegati||[]).forEach(a => {
      if (!fromDB.find(x=>x.id===a.id)) {
        fromLessons.push({
          id: a.id, lezioneId: l.id, allievoId: l.studentId||null,
          allievoNome: l.student||null, corso: l.courseName || l.instrument || null,
          descrizione: a.descrizione||null, fileUrl: a.fileUrl||null,
          fileName: a.fileName||null, fileType: a.fileType||null, createdAt: a.createdAt||null,
          _source:'embed',
        });
      }
    });
  });
  const allegatiLezioni = [...fromDB, ...fromLessons];
  // [FM-ALL-FIX] Verifica diretta sulla tabella 'allegati' all'apertura della scheda.
  // Prima la vista mostrava SOLO lo stato caricato al boot: se quella lettura falliva
  // (errore di rete/RLS, tentativi esauriti) o lo stato veniva svuotato da un refresh
  // parziale, la scheda restava vuota senza nessun avviso. Ora: 1) completa eventuali
  // scritture in sospeso, 2) rilegge la tabella, 3) mostra l'errore se la lettura fallisce,
  // 4) riallinea stato React + baseline del sync se i dati differiscono.
  const [_avDbErr, _setAvDbErr] = useState("");
  const [_avStorageErr, _setAvStorageErr] = useState("");
  const [_avCheckTick, _setAvCheckTick] = useState(0);
  React.useEffect(() => {
    const sb = window.supabaseClient;
    if (!sb) { _setAvDbErr("Connessione a Supabase non disponibile"); return; }
    let vivo = true;
    (async () => {
      try { if (window.__FM_FLUSH__) await window.__FM_FLUSH__(); } catch(e) {}
      const { data, error } = await sb.from('allegati').select('*').order('created_at', { ascending: false });
      if (!vivo) return;
      if (error) {
        console.error('[FM] Allegati: lettura tabella allegati fallita:', error);
        _setAvDbErr('Impossibile leggere la tabella "allegati": ' + error.message);
        return;
      }
      _setAvDbErr("");
      const fresh = (data || []).map(r => ({
        id: r.id, lezioneId: r.lezione_id || null, allievoId: r.allievo_id || null,
        allievoNome: r.allievo_nome || null, corso: r.corso || null, descrizione: r.descrizione || null,
        fileUrl: r.file_url || null, fileName: r.file_name || null, fileType: r.file_type || null,
        createdAt: r.created_at || null,
      }));
      const cur = propAllegati || [];
      const curIds = new Set(cur.map(a => String(a.id)));
      const diversi = fresh.length !== cur.length || fresh.some(a => !curIds.has(String(a.id)));
      console.log(`[FM] Allegati: DB=${fresh.length} · stato app=${cur.length}${diversi ? ' → riallineo' : ''}`);
      if (diversi && propSetAllegati) {
        // Baseline del diff-sync PRIMA dello stato: evita che il sync veda i record
        // riletti come "nuovi" (INSERT duplicati) o quelli mancanti come "eliminati".
        if (window.__FM_UPDATE_PREV__) window.__FM_UPDATE_PREV__({ allegati: fresh });
        propSetAllegati(fresh);
      }
    })().catch(e => { if (vivo) _setAvDbErr('Errore lettura allegati: ' + (e && e.message || e)); });
    return () => { vivo = false; };
  }, [_avCheckTick]);
  const [search,  setSearch]  = useState("");
  const [fCorso,  setFCorso]  = useState("");
  const [fAllievo,setFAllievo]= useState("");
  const [fTipo,   setFTipo]   = useState(""); // 'lezione'|'spartito'|'file_brano'
  const [editAllegato, setEditAllegato] = useState(null);
  const [editAllegatoDesc, setEditAllegatoDesc] = useState('');
  const [editAllegatoName, setEditAllegatoName] = useState('');
  const [previewFile, setPreviewFile] = useState(null);
  React.useEffect(()=>{
    if(typeof quickAction==="string" && quickAction.startsWith("openAllegato:")) {
      const aid = quickAction.slice("openAllegato:".length);
      const found = (propAllegati||[]).find(a=>String(a.id)===aid);
      if (found) setSearch(found.fileName || found.descrizione || '');
      if(clearQuickAction) clearQuickAction();
    }
  },[quickAction]);
  const [confirmDelAll, setConfirmDelAll] = useState(null);

  // Sync modali verso lo slot globale di App (fuori da main-scroll animato)
  const _closeConfirmDel = () => {
    setConfirmDelAll(null);
    if (window.__FM_HIDE_MODAL__) window.__FM_HIDE_MODAL__();
  };
  const _closeEditAll = () => {
    setEditAllegato(null);
    if (window.__FM_HIDE_MODAL__) window.__FM_HIDE_MODAL__();
  };

  // Rinomina fisicamente il file nello storage bucket "allegati" (mantiene la cartella,
  // cambia solo il nome) e aggiorna il record collegato (DB, lezione embedded, o brano).
  const handleRenameAllegato = async (a, nuovoNome) => {
    const nome = (nuovoNome||'').trim();
    if (!nome || nome === a.fileName) return true;
    const sb = window.supabaseClient;
    if (!sb) { alert('Connessione a Supabase non disponibile'); return false; }
    const bucket = 'allegati';
    const currentPath = a.storagePath || (a.fileUrl ? a.fileUrl.split(`/object/public/${bucket}/`)[1] : null);
    let newUrl = a.fileUrl, newPath = currentPath;
    if (currentPath) {
      const dir = currentPath.includes('/') ? currentPath.slice(0, currentPath.lastIndexOf('/')+1) : '';
      const safeName = nome.replace(/[^a-zA-Z0-9._-]/g,'_');
      newPath = dir + safeName;
      if (newPath !== currentPath) {
        const { error: mvErr } = await sb.storage.from(bucket).move(currentPath, newPath);
        if (mvErr) { alert('Errore rinomina file: '+mvErr.message); return false; }
        const { data: urlData } = sb.storage.from(bucket).getPublicUrl(newPath);
        newUrl = urlData?.publicUrl || a.fileUrl;
      }
    }
    if (a._categoria === 'lezione') {
      if (a._source === 'embed' && a.lezioneId) {
        const lesson = lessons.find(l => l.id === a.lezioneId);
        const nuoviAllegati = (lesson?.allegati||[]).map(x => x.id===a.id ? {...x, fileName:nome, fileUrl:newUrl} : x);
        const { error } = await sb.from('lezioni').update({allegati:nuoviAllegati}).eq('id', a.lezioneId);
        if (error) { alert('Errore: '+error.message); return false; }
      } else {
        const { error } = await sb.from('allegati').update({file_name:nome, file_url:newUrl}).eq('id', a.id);
        if (error) { alert('Errore: '+error.message); return false; }
        if (propSetAllegati) propSetAllegati(p => p.map(x => x.id===a.id ? {...x, fileName:nome, fileUrl:newUrl} : x));
      }
    } else if ((a._categoria === 'spartito' || a._categoria === 'file_brano') && a.branoId) {
      const brano = brani.find(b => b.id === a.branoId);
      if (brano) {
        const vIdx = a.versioneIdx != null ? a.versioneIdx : 0;
        const campo = a._categoria === 'spartito' ? 'spartiti' : 'allegati';
        const nuoveVersioni = (brano.versioni||[]).map((v,i) => i!==vIdx ? v : {...v, [campo]: (v[campo]||[]).map(f => f.id===a.id ? {...f, fileName:nome, fileUrl:newUrl, storagePath:newPath} : f)});
        const { error } = await sb.from('brani').update({versioni:nuoveVersioni}).eq('id', a.branoId);
        if (error) { alert('Errore rinomina file brano: '+error.message); return false; }
        if (propSetBrani) propSetBrani(p => p.map(b => b.id===a.branoId ? {...b, versioni:nuoveVersioni} : b));
      }
    } else if (a._categoria === 'storage_orphan') {
      _rescanStorage();
    }
    return true;
  };

  const handleDeleteAllegato = async (allegatoDaEliminare) => {
    const a = allegatoDaEliminare; // cattura prima di azzerare
    setConfirmDelAll(null);
    const sb = window.supabaseClient;

    if (a._categoria === 'storage_orphan') {
      // File orfano in Storage — elimina solo il file fisico (non ha record nel DB)
      if (sb && a.fileUrl) {
        try {
          const urlPath = a.fileUrl.split('/object/public/allegati/')[1];
          if (urlPath) {
            const { error } = await sb.storage.from('allegati').remove([decodeURIComponent(urlPath)]);
            if (error) { alert('Errore eliminazione file: '+error.message); return; }
          }
        } catch(e) { alert('Errore: '+e?.message); return; }
      }
      // Rimuovi dalla lista locale (storageOrphans è derivato dinamicamente — forza refresh)
      if (window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__();
      return;
    }

    if (a._categoria === 'lezione') {
      if (a.lezioneId) {
        // Allegato inline nella lezione — aggiorna la lezione stessa
        const lesson = _avLessons.find(l => l.id === a.lezioneId);
        if (lesson && sb) {
          const nuoviAllegati = (lesson.allegati||[]).filter(x => x.id !== a.id);
          const { error } = await sb.from('lezioni').update({allegati: nuoviAllegati}).eq('id', a.lezioneId);
          if (error) { alert('Errore: '+error.message); return; }
          // Rimuovi file fisico dallo Storage
          if (a.fileUrl) {
            try {
              const urlPath = a.fileUrl.split('/object/public/allegati/')[1];
              if (urlPath) await sb.storage.from('allegati').remove([urlPath]);
            } catch(e) { console.warn('[FM] storage delete lesson file:', e); }
          }
        }
      } else {
        // Allegato in tabella allegati separata
        if (sb) {
          const rowDb = {
            id: a.id, lezione_id: a.lezioneId||null, allievo_id: a.allievoId||null,
            allievo_nome: a.allievoNome||null, corso: a.corso||null, descrizione: a.descrizione||null,
            file_url: a.fileUrl||null, file_name: a.fileName||null, file_type: a.fileType||null,
          };
          const { error } = window.__FM_CESTINA_E_ELIMINA__
            ? await window.__FM_CESTINA_E_ELIMINA__('allegati', a.id, rowDb)
            : await sb.from('allegati').delete().eq('id', a.id);
          if (error) { alert('Errore: '+(error.message||error)); return; }
          if (a.fileUrl) {
            try {
              const urlPath = a.fileUrl.split('/object/public/allegati/')[1];
              if (urlPath) await sb.storage.from('allegati').remove([urlPath]);
            } catch(e) { console.warn('[FM] storage delete allegati:', e); }
          }
        }
      }
      // Aggiorna stato locale
      if (propSetAllegati) propSetAllegati(p => p.filter(x => x.id !== a.id));
      // Forza ricaricamento dati
      if (window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__();

    } else if ((a._categoria === 'spartito' || a._categoria === 'file_brano') && a.branoId) {
      const brano = brani.find(b => b.id === a.branoId);
      if (!brano) { console.warn('[FM] brano non trovato', a.branoId); return; }
      const vIdx = a.versioneIdx != null ? a.versioneIdx : 0;
      const campo = a._categoria === 'spartito' ? 'spartiti' : 'allegati';
      const nuoveVersioni = (brano.versioni||[]).map((v, i) => {
        if (i !== vIdx) return v;
        return {...v, [campo]: (v[campo]||[]).filter(f => f.id !== a.id)};
      });
      if (propSetBrani) propSetBrani(p => p.map(b => b.id === a.branoId ? {...b, versioni: nuoveVersioni} : b));
      if (sb) {
        const { error } = await sb.from('brani').update({versioni: nuoveVersioni}).eq('id', a.branoId);
        if (error) { alert('Errore eliminazione file brano: '+error.message); return; }
        const storePath = a.storagePath || (a.fileUrl ? a.fileUrl.split('/object/public/allegati/')[1] : null);
        if (storePath) {
          try { await sb.storage.from('allegati').remove([storePath]); } catch(e) {}
        }
      }
    }
  };

  // Modal inline: niente __FM_SHOW_MODAL__ (può non essere definito)
  // Renderizzati direttamente nel return della AllegatiView
  // Visibilità brani per ruolo: stesso criterio usato in RepertorioView — un brano senza
  // "strumento" è un brano d'insieme/collettivo e resta sempre visibile a tutti; un brano
  // legato a uno strumento specifico è visibile solo al docente di quel corso o all'allievo
  // che lo studia.
  const _myCorsiDocente = (_avRuolo === 'docente' && _avDocenteId)
    ? courses.filter(c => (c.docenti||[]).map(String).includes(String(_avDocenteId))).map(c => c.name||c.nome).filter(Boolean)
    : [];
  const _myStudentRec = _avRuolo === 'allievo'
    ? students.find(s => (_avAllievoId != null && String(s.id) === String(_avAllievoId)) || (s.name||s.nome||'').toLowerCase() === _avNome.toLowerCase())
    : null;
  const _myStrumenti = _myStudentRec
    ? [_myStudentRec.instrument, _myStudentRec.complementaryCourse, ...(_myStudentRec.extraInstruments||[])].filter(Boolean)
    : [];
  const braniVisibili = brani.filter(b => {
    if (_avRuolo === 'admin' || !_avRuolo) return true;
    if (!b.strumento) return true; // brano d'insieme/collettivo: sempre visibile
    if (_avRuolo === 'docente') return _myCorsiDocente.length === 0 || _myCorsiDocente.includes(b.strumento);
    if (_avRuolo === 'allievo') return _myStrumenti.length === 0 || _myStrumenti.includes(b.strumento);
    return true;
  });
  // Unisce allegati lezioni + spartiti/allegati di TUTTE le versioni dei brani visibili
  const allegatiBrani = [];
  braniVisibili.forEach(b => {
    (b.versioni||[]).forEach((v, vIdx) => {
      const tonLabel = v.tonalita ? ` (${v.tonalita})` : '';
      (v.spartiti||[]).forEach(s => {
        if(s.fileUrl||s.fileName) allegatiBrani.push({
          id: s.id||('sp_'+b.id+'_'+vIdx+'_'+s.fileName),
          fileName: s.fileName||'Spartito', fileUrl: s.fileUrl||null, fileType: s.fileType||'application/pdf',
          descrizione: `Spartito: ${b.title||''}${tonLabel}`,
          corso: b.title||'', allievoNome:'', lezioneId:null,
          branoId: b.id, versioneIdx: vIdx, storagePath: s.storagePath||null,
          _categoria:'spartito', createdAt: s.createdAt||null,
        });
      });
      (v.allegati||[]).forEach(fi => {
        if(fi.fileUrl||fi.fileName) allegatiBrani.push({
          id: fi.id||('fa_'+b.id+'_'+vIdx+'_'+fi.fileName),
          fileName: fi.fileName||'File', fileUrl: fi.fileUrl||null, fileType: fi.fileType||'',
          descrizione: `File brano: ${b.title||''}${tonLabel}`,
          corso: b.title||'', allievoNome:'', lezioneId:null,
          branoId: b.id, versioneIdx: vIdx, storagePath: fi.storagePath||null,
          _categoria:'file_brano', createdAt: fi.createdAt||null,
        });
      });
    });
  });
  const allegati = [
    ...allegatiLezioni.map(a=>({...a, _categoria:'lezione'})),
    ...allegatiBrani,
  ];

  // Scansione storage bucket: trova file caricati direttamente senza record in DB
  // (solo per admin: non essendo collegati a lezione/corso non sono attribuibili a un ruolo)
  const [storageOrphans, setStorageOrphans] = useState([]);
  const [scanningStorage, setScanningStorage] = useState(false);
  const [_rescanTick, _setRescanTick] = useState(0);
  const _rescanStorage = () => _setRescanTick(t => t+1);

  React.useEffect(function() {
    if (_avRuolo !== 'admin') { setStorageOrphans([]); return; }
    const sb = window.supabaseClient;
    if (!sb) return;
    setScanningStorage(true);
    const supabaseUrl = 'https://ocsxrjommtrjelnbihfr.supabase.co';
    const dbUrls = new Set(allegatiLezioni.map(a => a.fileUrl).filter(Boolean));

    // Funzione ricorsiva per listare tutti i file incluse sottocartelle
    async function listAll(prefix) {
      const { data: items, error: listErr } = await sb.storage.from('allegati').list(prefix, { limit: 500 });
      if (listErr) throw listErr;
      if (!items) return [];
      const files = [];
      for (const item of items) {
        if (item.id) {
          // è un file
          const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
          const url = `${supabaseUrl}/storage/v1/object/public/allegati/${fullPath}`;
          if (!dbUrls.has(url)) {
            files.push({
              id: item.id || fullPath,
              fileName: item.name,
              fileUrl: url,
              fileType: item.metadata?.mimetype || '',
              createdAt: item.created_at || null,
              descrizione: prefix ? `Cartella: ${prefix}` : '(storage non collegato)',
              _categoria: 'storage_orphan', _isOrphan: true,
            });
          }
        } else {
          // è una cartella — scendi ricorsivamente (esclusa "modulistica": riservata a Impostazioni→Modulistica)
          if (item.name && item.name.toLowerCase() === 'modulistica') continue;
          const subPath = prefix ? `${prefix}/${item.name}` : item.name;
          const sub = await listAll(subPath);
          files.push(...sub);
        }
      }
      return files;
    }

    listAll('').then(function(orphans) {
      _setAvStorageErr("");
      setStorageOrphans(orphans);
      setScanningStorage(false);
    }).catch(function(e) {
      console.error('[FM] Allegati: scansione storage fallita:', e);
      _setAvStorageErr('Scansione storage "allegati" non riuscita: ' + (e && e.message || e));
      setScanningStorage(false);
    });
  }, [allegatiLezioni.length, _avRuolo, _rescanTick]);

  const allegatiAll = [...allegati, ...storageOrphans];

  const [sortKeyAl, sortDirAl, handleSortAl, sortFnAl] = useSortable("createdAt", "desc");

  const corsiList   = [...new Set(allegatiAll.map(a=>a.corso).filter(Boolean))].sort();
  const allieviList = [...new Set(allegatiLezioni.map(a=>a.allievoNome||a.allievoId).filter(Boolean))].sort();

  const filtered = allegatiAll.filter(a => {
    const q = search.toLowerCase();
    const matchQ = !q || (a.fileName||"").toLowerCase().includes(q) || (a.descrizione||"").toLowerCase().includes(q);
    const matchC = !fCorso   || a.corso === fCorso;
    const matchA = !fAllievo || (a.allievoNome||a.allievoId) === fAllievo;
    const matchT = !fTipo    || a._categoria === fTipo;
    return matchQ && matchC && matchA && matchT;
  });

  const sortedAl = sortFnAl(filtered, (a, k) => {
    if (k === "fileName")    return a.fileName || "";
    if (k === "descrizione") return a.descrizione || "";
    if (k === "corso")       return a.corso || "";
    if (k === "allievoNome") return a.allievoNome || a.allievoId || "";
    if (k === "createdAt")   return a.createdAt || "";
    return a[k] || "";
  });

  const getLessonLabel = (lessonId) => {
    const l = lessons.find(x=>x.id===lessonId);
    if (!l) return lessonId || "—";
    return `${l.date} ${l.hour||""} · ${l.student||""}`;
  };

  return (
    React.createElement(React.Fragment, null
    , React.createElement('div', { style: {padding:"28px 32px", maxWidth:1100, margin:"0 auto"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 0}}
      , React.createElement('div', { style: {display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:24}}
        , React.createElement('div', null
          , React.createElement('h1', { style: {fontFamily:"'Oswald',sans-serif", fontWeight:600, fontSize:26, letterSpacing:"0.02em", color:C.text}}, "Allegati")
          , React.createElement('p', { style: {fontSize:13, color:C.textMuted, marginTop:4}}, allegatiAll.length, " allegati totali (", allegatiLezioni.length, " lezioni · ", allegatiBrani.length, " brani", storageOrphans.length > 0 ? ` · ${storageOrphans.length} storage non collegati` : "", ")")
        )
        , React.createElement(RefreshBtn)
      )
      , (_avDbErr || _avStorageErr) && React.createElement('div', { style: {color:C.red, fontSize:12, background:C.redBg,
          border:`1px solid ${C.redBorder}`, borderRadius:8, padding:"10px 14px", marginBottom:16,
          display:"flex", alignItems:"center", justifyContent:"space-between", gap:10}}
        , React.createElement('div', null
          , _avDbErr && React.createElement('div', null, "⚠️ ", _avDbErr)
          , _avStorageErr && React.createElement('div', null, "⚠️ ", _avStorageErr))
        , React.createElement(Btn, {variant:"secondary", onClick:()=>{ _setAvCheckTick(t=>t+1); _rescanStorage(); }}, "Riprova"))
      , React.createElement('div', { style: {display:"flex", gap:12, marginBottom:20, flexWrap:"nowrap", overflowX:"auto", WebkitOverflowScrolling:"touch"}}
        , React.createElement('input', { value: search, onChange: e=>setSearch(e.target.value),
          placeholder: "Cerca per nome file o descrizione...",
          style: {flex:"1 1 220px", flexShrink:0, padding:"10px 14px", borderRadius:10, border:`1px solid ${C.border}`,
            background:C.surface, color:C.text, fontSize:13, fontFamily:"'Open Sans',sans-serif",
            outline:"none"}})
        , React.createElement('select', { value: fCorso, onChange: e=>setFCorso(e.target.value),
          style: {padding:"10px 14px", borderRadius:10, border:`1px solid ${C.border}`, flexShrink:0,
            background:C.surface, color:fCorso?C.text:C.textMuted, fontSize:13, fontFamily:"'Open Sans',sans-serif", cursor:"pointer"}}
          , React.createElement('option', {value:""}, "Tutti i corsi")
          , corsiList.map(c=>React.createElement('option', {key:c,value:c}, c))
        )
        , React.createElement('select', { value: fTipo, onChange: e=>setFTipo(e.target.value),
          style: {padding:"10px 14px", borderRadius:10, border:`1px solid ${C.border}`, flexShrink:0,
            background:C.surface, color:fTipo?C.text:C.textMuted, fontSize:12,
            fontFamily:"'Open Sans',sans-serif", outline:"none"}}
          , React.createElement('option', {value:""}, "Tutti i tipi")
          , React.createElement('option', {value:"lezione"}, "📁 Allegati lezione")
          , React.createElement('option', {value:"spartito"}, "🎼 Spartiti")
          , React.createElement('option', {value:"file_brano"}, "🎵 File brani")
          , storageOrphans.length > 0 && React.createElement('option', {value:"storage_orphan"}, `⚠️ Storage non collegati (${storageOrphans.length})`)
        )
        , React.createElement('select', { value: fAllievo, onChange: e=>setFAllievo(e.target.value),
          style: {padding:"10px 14px", borderRadius:10, border:`1px solid ${C.border}`,
            background:C.surface, color:fAllievo?C.text:C.textMuted, fontSize:13, fontFamily:"'Open Sans',sans-serif", cursor:"pointer"}}
          , React.createElement('option', {value:""}, "Tutti gli allievi")
          , allieviList.map(a=>React.createElement('option', {key:a,value:a}, a))
        )
      )
      , filtered.length === 0
        ? React.createElement('div', { style: {textAlign:"center", padding:"60px 0", color:C.textMuted}}
          , React.createElement(Ic, {n:"paperclip", size:32, stroke:C.border})
          , React.createElement('p', {style:{marginTop:12, fontSize:14}}, "Nessun allegato trovato")
          , React.createElement('p', {style:{fontSize:12, color:C.textDim, marginTop:4}}, "Gli allegati vengono aggiunti nelle lezioni")
        )
        : React.createElement('div', { style: {overflowX:"auto", WebkitOverflowScrolling:"touch", borderRadius:14, border:`1px solid ${C.border}`}}
          , React.createElement('table', { style: {width:"100%", borderCollapse:"collapse", minWidth:680}}
            , React.createElement('thead', null
              , React.createElement('tr', { style: {background:C.bg, borderBottom:`1px solid ${C.border}`}}
                , React.createElement(SortTh, {label:"Allegato",    sortKey:"fileName",    currentKey:sortKeyAl, dir:sortDirAl, onSort:handleSortAl})
                , React.createElement(SortTh, {label:"Descrizione", sortKey:"descrizione", currentKey:sortKeyAl, dir:sortDirAl, onSort:handleSortAl})
                , React.createElement(SortTh, {label:"Corso individuale",   sortKey:"corso",       currentKey:sortKeyAl, dir:sortDirAl, onSort:handleSortAl})
                , React.createElement(SortTh, {label:"Lezione",     sortKey:null,          currentKey:sortKeyAl, dir:sortDirAl, onSort:handleSortAl})
                , React.createElement(SortTh, {label:"Allievo",     sortKey:"allievoNome", currentKey:sortKeyAl, dir:sortDirAl, onSort:handleSortAl})
                , React.createElement('th', {style:{padding:"10px 16px"}})
              )
            )
            , React.createElement('tbody', null
              , sortedAl.map((a,i)=>(
                React.createElement('tr', { key: a.id||i, style: {borderBottom:`1px solid ${C.border}`, transition:"background 0.1s"},
                  onMouseEnter: e=>e.currentTarget.style.background=C.bg,
                  onMouseLeave: e=>e.currentTarget.style.background="transparent"}
                  , React.createElement('td', { style: {padding:"12px 16px"}}
                    , React.createElement('div', { style: {display:"flex", alignItems:"center", gap:8}}
                      , React.createElement('div', { style: {width:32, height:32, borderRadius:8, background:C.blueBg, border:`1px solid ${C.blueBorder}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0}}
                        , React.createElement(Ic, {n:"paperclip", size:14, stroke:C.blue})
                      )
                      , React.createElement('div', null
                        , a.fileUrl
                          ? React.createElement('a', { href:a.fileUrl, target:"_blank", rel:"noopener noreferrer",
                              style:{fontSize:13, fontWeight:500, color:C.blue, textDecoration:"none",
                                overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", display:"block", maxWidth:200}}, a.fileName||"File")
                          : React.createElement('span', {style:{fontSize:13,fontWeight:500,color:C.text}}, a.fileName||"File")
                      )
                    )
                  )
                  , React.createElement('td', { style: {padding:"12px 16px", fontSize:13, color:C.textMuted}}, a.descrizione||"—")
                  , React.createElement('td', { style: {padding:"12px 16px"}}
                    , a.corso ? React.createElement('span', {style:{fontSize:12, padding:"3px 8px", borderRadius:20, background:C.blueBg, color:C.blue, border:`1px solid ${C.blueBorder}`, fontWeight:500}}, a.corso) : React.createElement('span',{style:{color:C.textDim}},"—")
                  )
                  , React.createElement('td', { style: {padding:"12px 16px", fontSize:12, color:C.textMuted}}, getLessonLabel(a.lezioneId))
                  , React.createElement('td', { style: {padding:"12px 16px", fontSize:13, color:C.text}}, a.allievoNome||a.allievoId||"—")
                  , React.createElement('td', { style: {padding:"12px 16px"}}
                    , React.createElement('div',{style:{display:'flex',gap:6,alignItems:'center'}}
                      , a.fileUrl && React.createElement('button',{onClick:()=>setPreviewFile({url:a.fileUrl,name:a.fileName,type:a.fileType}),
                          style:{display:"flex", alignItems:"center", gap:5, fontSize:12, color:C.text, cursor:"pointer",
                            padding:"5px 9px", borderRadius:7, border:`1px solid ${C.border}`, background:C.bg,
                            fontFamily:"'Open Sans',sans-serif"}}
                          , React.createElement(Ic, {n:"eye", size:12, stroke:"currentColor"}), "Visualizza"
                        )
                      , a.fileUrl && React.createElement('a', { href:a.fileUrl, target:"_blank", rel:"noopener noreferrer",
                          style:{display:"flex", alignItems:"center", gap:5, fontSize:12, color:C.blue, textDecoration:"none",
                            padding:"5px 9px", borderRadius:7, border:`1px solid ${C.blueBorder}`, background:C.blueBg}}
                          , React.createElement(Ic, {n:"download", size:12, stroke:C.blue}), "Apri"
                        )
                      , React.createElement('button',{onClick:()=>{setEditAllegato(a);setEditAllegatoDesc(a.descrizione||'');setEditAllegatoName(a.fileName||'');},
                          style:{display:'flex',alignItems:'center',gap:4,fontSize:12,padding:'5px 9px',borderRadius:7,
                            border:`1px solid ${C.border}`,background:C.bg,color:C.text,cursor:'pointer',fontFamily:"'Open Sans',sans-serif"}}
                          , React.createElement(Ic,{n:'edit',size:11,stroke:C.text}), a._categoria==='lezione' ? 'Modifica' : 'Rinomina'
                        )
                      , React.createElement('button',{onClick:()=>setConfirmDelAll(a),
                          style:{display:'flex',alignItems:'center',gap:4,fontSize:12,padding:'5px 9px',borderRadius:7,
                            border:`1px solid ${C.redBorder}`,background:C.redBg,color:C.red,cursor:'pointer',fontFamily:"'Open Sans',sans-serif"}}
                          , React.createElement(Ic,{n:'trash',size:11,stroke:C.red}), 'Elimina'
                        )
                    )
                  )
                )
              ))
            )
          )
        )

      /* ── Modal conferma eliminazione allegato (inline, non globale) ── */
      , confirmDelAll && React.createElement('div',{style:{position:'fixed',inset:0,zIndex:9000,background:'rgba(0,0,0,0.78)',backdropFilter:'blur(4px)',display:'flex',alignItems:'center',justifyContent:'center'}}
          , React.createElement('div',{style:{background:C.surface,borderRadius:14,padding:'24px 28px',maxWidth:400,width:'90%',border:`1px solid ${C.border}`,boxShadow:'0 24px 80px rgba(0,0,0,0.6)'}}
            , React.createElement('h3',{style:{fontFamily:"'Oswald',sans-serif",fontSize:20,marginBottom:8,color:C.red}},'Elimina allegato')
            , React.createElement('p',{style:{fontSize:13,color:C.textMuted,marginBottom:20}},'Eliminare "',confirmDelAll.fileName,'"? Questa azione non è reversibile.')
            , React.createElement('div',{style:{display:'flex',gap:10,justifyContent:'flex-end'}}
              , React.createElement('button',{onClick:()=>setConfirmDelAll(null),style:{padding:'9px 18px',borderRadius:9,border:`1px solid ${C.border}`,background:'none',color:C.text,fontSize:13,cursor:'pointer',fontFamily:"'Open Sans',sans-serif"}},'Annulla')
              , React.createElement('button',{onClick:()=>handleDeleteAllegato(confirmDelAll),style:{padding:'9px 18px',borderRadius:9,border:'none',background:C.red,color:'#fff',fontSize:13,cursor:'pointer',fontFamily:"'Open Sans',sans-serif",fontWeight:600}},'Elimina')
            )
          )
        )

      /* ── Modal modifica/rinomina allegato (inline) ── */
      , editAllegato && React.createElement('div',{style:{position:'fixed',inset:0,zIndex:9000,background:'rgba(0,0,0,0.78)',backdropFilter:'blur(4px)',display:'flex',alignItems:'center',justifyContent:'center'}}
          , React.createElement('div',{style:{background:C.surface,borderRadius:14,padding:'24px 28px',maxWidth:440,width:'90%',border:`1px solid ${C.border}`,boxShadow:'0 24px 80px rgba(0,0,0,0.6)'}}
            , React.createElement('h3',{style:{fontFamily:"'Oswald',sans-serif",fontSize:20,marginBottom:16}}, editAllegato._categoria==='lezione' ? 'Modifica allegato' : 'Rinomina file')
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,letterSpacing:'0.07em',textTransform:'uppercase',display:'block',marginBottom:6}},'Nome file')
            , React.createElement('input',{type:'text',autoFocus:true,value:editAllegatoName,
                onChange:e=>setEditAllegatoName(e.target.value),
                style:{width:'100%',padding:'10px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif",outline:'none',boxSizing:'border-box',marginBottom:18}})
            , editAllegato._categoria==='lezione' && React.createElement(React.Fragment, null
              , React.createElement('label',{style:{fontSize:11,color:C.textMuted,letterSpacing:'0.07em',textTransform:'uppercase',display:'block',marginBottom:6}},'Descrizione')
              , React.createElement('input',{type:'text',value:editAllegatoDesc,
                  onChange:e=>setEditAllegatoDesc(e.target.value),
                  style:{width:'100%',padding:'10px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif",outline:'none',boxSizing:'border-box',marginBottom:18}})
            )
            , React.createElement('div',{style:{display:'flex',gap:10,justifyContent:'flex-end'}}
              , React.createElement('button',{onClick:()=>setEditAllegato(null),style:{padding:'9px 18px',borderRadius:9,border:`1px solid ${C.border}`,background:'none',color:C.text,fontSize:13,cursor:'pointer',fontFamily:"'Open Sans',sans-serif"}},'Annulla')
              , React.createElement('button',{onClick:async()=>{
                    const target = editAllegato;
                    const ok = await handleRenameAllegato(target, editAllegatoName);
                    if (!ok) return;
                    if (target._categoria === 'lezione' && editAllegatoDesc !== (target.descrizione||'')) {
                      if(propSetAllegati) propSetAllegati(p=>p.map(x=>x.id===target.id?{...x,descrizione:editAllegatoDesc}:x));
                      const sb2=window.supabaseClient;
                      if(sb2){ const {error}=await sb2.from('allegati').update({descrizione:editAllegatoDesc}).eq('id',target.id); if(error) console.warn('[FM] edit allegato:',error.message); }
                    }
                    setEditAllegato(null);
                  },style:{padding:'9px 18px',borderRadius:9,border:'none',background:C.gold,color:'#0d1f4a',fontSize:13,cursor:'pointer',fontFamily:"'Open Sans',sans-serif",fontWeight:700}},'Salva')
            )
          )
        )
    )
    // [FM-ALL-FIX] Il modal anteprima DEVE stare dentro il Fragment: prima il Fragment
    // veniva chiuso una parentesi troppo presto e "return ( <Fragment>, previewFile && … )"
    // diventava un'espressione con virgola → restituiva solo "previewFile && …", cioè
    // null a riposo → pagina Allegati completamente vuota.
    , previewFile && React.createElement(FilePreviewModal, { file: previewFile, onClose: ()=>setPreviewFile(null) })
    ) // close Fragment
  );
};

const UtentiView = ({ students:propStudents, docenti:propDocenti, quickAction, clearQuickAction }) => {
  const isMobile = useIsMobile();
  const allStudents = propStudents || [];
  const allDocenti  = propDocenti  || [];
  const [utenti,    setUtenti]    = useState(INIT_UTENTI);
    const [richieste, setRichieste] = useState(INIT_RICHIESTE);
    const [tab,       setTab]       = useState("utenti");
    const [search,    setSearch]    = useState("");
    const [filterRuolo,setFR]       = useState("");
    const [filterStato,setFS]       = useState("");
    const [drawerUtente, setDrawer] = useState(null);
    const [modal,     setModal]     = useState(null);  // "invita" | "richiesta" | "confirm_sospendi" | "confirm_elimina"
    const [selReq,    setSelReq]    = useState(null);
    const [selUtente, setSelUtente] = useState(null);
    const [toast,     setToast]     = useState(null);
    const [saving,    setSaving]    = useState(false);
    // Riferimento al timeout di sicurezza per il salto "apri utente" dalla ricerca
    // globale — vedi il commento nell'useEffect sotto.
    const _qaUtenteTimer = React.useRef(null);

    React.useEffect(()=>{
      if(typeof quickAction==="string" && quickAction.startsWith("openUtente:")) {
        const uid_ = quickAction.slice("openUtente:".length);
        const found = (utenti||[]).find(u=>String(u.id)===uid_);
        if (found) {
          setTab("utenti"); setDrawer(found);
          if (_qaUtenteTimer.current) { clearTimeout(_qaUtenteTimer.current); _qaUtenteTimer.current = null; }
          if(clearQuickAction) clearQuickAction();
        } else if (!_qaUtenteTimer.current) {
          // La lista utenti (caricata da Supabase al mount di questa vista) potrebbe
          // non essere ancora arrivata: NON annulliamo subito il comando, altrimenti
          // si perde per sempre appena i dati arrivano un istante dopo. Riproviamo
          // automaticamente ad ogni aggiornamento di 'utenti' (dipendenza sotto);
          // questo timeout è solo una rete di sicurezza nel caso l'utente cercato
          // non esista più, per non restare in attesa all'infinito.
          _qaUtenteTimer.current = setTimeout(() => {
            if(clearQuickAction) clearQuickAction();
            _qaUtenteTimer.current = null;
          }, 8000);
        }
      }
    },[quickAction, utenti]);

    // Carica dati reali da Supabase al mount
    useEffect(()=>{
      if(!window.FM_AUTH) return;
      (async()=>{
        try {
          const [profili, richiesteLive] = await Promise.all([
            window.FM_AUTH.getProfili(),
            window.FM_AUTH.getRichieste(),
          ]);
          if(profili.length>0){
            setUtenti(profili.map(p=>({
              id:           p.id,
              nome:         p.nome,
              email:        p.email,
              ruolo:        p.ruolo,
              stato:        p.stato||'attivo',
              avatar:       p.nome.split(" ").map(x=>x[0]).join("").slice(0,2).toUpperCase(),
              iscritto:     p.created_at?.split("T")[0]||'',
              ultimoAccesso:p.updated_at?.split("T")[0]||null,
              permessi:     {...(PERM_DEFAULT[p.ruolo]||{})},
              note:         p.note||'',
              nomeSocio:    p.nome_socio||'',
              docenteId:    p.docente_id||null,
              allievoId:    p.allievo_id||null,
              allieviIds:   (typeof fmAllieviIdsDaProfilo==='function') ? fmAllieviIdsDaProfilo(p) : (p.allievo_id!=null?[String(p.allievo_id)]:[]),
            })));
          }
          if(richiesteLive.length>0){
            setRichieste(richiesteLive.map(r=>({
              id:       r.id,
              nome:     r.nome,
              email:    r.email,
              ruolo:    r.ruolo||'allievo',
              messaggio:r.messaggio||'',
              nomeSocio:r.nome_socio||'',
              data:     r.created_at?.split("T")[0]||'',
            })));
          } else {
            setRichieste([]);
          }
        } catch(ex){ console.warn('[UtentiView] caricamento fallito:', ex.message); }
      })();
    },[]);

    const closeModal=()=>{setModal(null);setSelReq(null);setSelUtente(null);};
  
    const showToast=(msg,hex=C.green)=>{
      setToast({msg,hex});
      setTimeout(()=>setToast(null),3000);
    };
  
    // ── Metriche ──
    const totAttivi   = utenti.filter(u=>u.stato==="attivo").length;
    const totSospesi  = utenti.filter(u=>u.stato==="sospeso").length;
    const totInvitati = utenti.filter(u=>u.stato==="invitato").length;
    const totAttesa   = richieste.length;
  
    // ── Filtri ──
    const filtrati = useMemo(()=>utenti.filter(u=>{
      const q=search.toLowerCase();
      return (!q||u.nome.toLowerCase().includes(q)||u.email.toLowerCase().includes(q))
        &&(!filterRuolo||u.ruolo===filterRuolo)
        &&(!filterStato||u.stato===filterStato);
    }),[utenti,search,filterRuolo,filterStato]);
  
    // ── CRUD ──
    const salvaUtente=(draft)=>{
      setUtenti(p=>p.map(u=>u.id===draft.id?{...draft}:u));
      setDrawer(null);
      // Salva su Supabase in modo affidabile
      (async()=>{
        const sb = window.supabaseClient;
        if (!sb) { showToast(`${draft.nome} aggiornato (offline)`); return; }
        // Normalizza gli ID: potrebbero essere stringhe da <select>
        const docenteIdVal = draft.docenteId ? (isNaN(Number(draft.docenteId)) ? draft.docenteId : Number(draft.docenteId)) : null;
        const allievoIdVal = draft.allievoId ? (isNaN(Number(draft.allievoId)) ? draft.allievoId : Number(draft.allievoId)) : null;
        const toId = v => (v==null||v==='') ? null : (isNaN(Number(v)) ? v : Number(v));
        // [FM-DOPPIO-RUOLO] anche un docente può avere allievi collegati (sé stesso o figli)
        const allieviIdsVal = (draft.ruolo==='allievo'||draft.ruolo==='docente') ? (draft.allieviIds||[]).map(toId).filter(v=>v!=null) : [];
        const rowUpd = {
          nome:       draft.nome,
          ruolo:      draft.ruolo,
          note:       draft.note||null,
          nome_socio: draft.nomeSocio||null,
          docente_id: docenteIdVal,
          allievo_id: allievoIdVal,
          allievi_ids: allieviIdsVal,
          updated_at: new Date().toISOString(),
        };
        let { error } = await sb.from('profili').update(rowUpd).eq('id', draft.id);
        if (error && /allievi_ids/.test(error.message||'')) {
          // Migrazione non ancora eseguita: salva almeno l'allievo principale
          delete rowUpd.allievi_ids;
          ({ error } = await sb.from('profili').update(rowUpd).eq('id', draft.id));
          if (!error && allieviIdsVal.length>1) { showToast('Salvato solo il primo allievo: esegui la migrazione SQL per collegarne più di uno', C.orange); return; }
        }
        if (error) {
          console.warn('[FM] salvaUtente error:', error.message);
          showToast(`Errore salvataggio: ${error.message}`, C.red);
        } else {
          showToast(`${draft.nome} aggiornato ✓`, C.green);
        }
      })();
    };
    const sospendiUtente=(u)=>{
      const nuovoStato=u.stato==="sospeso"?"attivo":"sospeso";
      setSaving(true);
      (async()=>{
        try {
          if(window.FM_AUTH) await window.FM_AUTH.sospendiUtente({userId:u.id,sospendi:nuovoStato==="sospeso"});
          setUtenti(p=>p.map(x=>x.id===u.id?{...x,stato:nuovoStato}:x));
          setDrawer(null); closeModal();
          showToast(`${u.nome} ${nuovoStato==="sospeso"?"sospeso":"riattivato"}`,nuovoStato==="sospeso"?C.orange:C.green);
        } catch(ex){ showToast(`Errore: ${ex.message}`,C.red); }
        finally { setSaving(false); }
      })();
    };
    const eliminaUtente=(u)=>{
      setSaving(true);
      (async()=>{
        try {
          if(window.FM_AUTH) await window.FM_AUTH.eliminaUtente({userId:u.id});
          setUtenti(p=>p.filter(x=>x.id!==u.id));
          setDrawer(null); closeModal();
          showToast(`${u.nome} eliminato`,C.red);
        } catch(ex){ showToast(`Errore: ${ex.message}`,C.red); }
        finally { setSaving(false); }
      })();
    };
    // linkId: undefined = approvazione rapida dalla lista (nessuna scelta fatta dall'admin),
    //         null/'' = admin ha scelto esplicitamente "nessun collegamento", altrimenti ID record.
    //         Per l'allievo linkId può essere un ARRAY (più figli collegati allo stesso account).
    const approvaRichiesta=(req,ruolo,linkId)=>{
      const richiedeLink = ruolo==='allievo' || ruolo==='docente';
      let linkIdsAll = [];
      if (richiedeLink && linkId === undefined) {
        const sg = (typeof fmSuggerisciCollegamento==='function')
          ? fmSuggerisciCollegamento({...req, ruolo}, allStudents, allDocenti) : {id:null};
        if (sg.id && ruolo==='allievo') linkIdsAll = sg.ids || [sg.id];
        if (!sg.id) {
          // Nessuna corrispondenza univoca: senza collegamento l'utente non vedrebbe i suoi dati.
          // Apriamo la scheda richiesta così l'admin sceglie il record giusto.
          setSelReq(req); setModal("richiesta");
          showToast(`Scegli a quale ${ruolo==='allievo'?'allievo':'docente'} collegare ${req.nome}`, C.orange);
          return;
        }
        linkId = sg.id;
      }
      if (Array.isArray(linkId)) { linkIdsAll = linkId.map(String); linkId = linkIdsAll[0] || null; }
      else if (ruolo==='allievo' && linkId && !linkIdsAll.length) linkIdsAll = [String(linkId)];
      setSaving(true);
      (async()=>{
        try {
          let res = null;
          if(window.FM_AUTH){
            res = await window.FM_AUTH.approvaRichiesta({richiestaId:req.id,nome:req.nome,email:req.email,ruolo,nomeSocio:req.nomeSocio,
              allievoId: ruolo==='allievo' ? (linkId||null) : null,
              allieviIds: ruolo==='allievo' ? linkIdsAll : [],
              docenteId: ruolo==='docente' ? (linkId||null) : null});
          }
          const nuovo={id:uid(),nome:req.nome,email:req.email,ruolo,stato:"invitato",
            avatar:req.nome.split(" ").map(p=>p[0]).join("").slice(0,2).toUpperCase(),
            iscritto:new Date().toISOString().split("T")[0],
            ultimoAccesso:null,permessi:{...PERM_DEFAULT[ruolo]},
            note:req.nomeSocio?`Socio/iscritto: ${req.nomeSocio}`:"",nomeSocio:req.nomeSocio||"",
            allievoId: ruolo==='allievo' ? (linkId||null) : null,
            allieviIds: ruolo==='allievo' ? linkIdsAll : [],
            docenteId: ruolo==='docente' ? (linkId||null) : null};
          setUtenti(p=>[...p,nuovo]);
          setRichieste(p=>p.filter(r=>r.id!==req.id));
          closeModal();
          const linkFallito = richiedeLink && linkId && res && res._collegato === false;
          showToast(linkFallito
            ? `${req.nome} approvato, ma il collegamento al record non è stato salvato: collegalo dalla scheda utente`
            : `${req.nome} approvato — invito inviato a ${req.email}`, linkFallito ? C.orange : C.green);
          // Ricarica i profili reali (il record locale sopra ha un id provvisorio: senza ricarica
          // una modifica immediata dalla scheda utente verrebbe salvata su un id inesistente).
          try {
            const pr = window.FM_AUTH && await window.FM_AUTH.getProfili();
            if (pr && pr.length) setUtenti(prev => {
              const byEmail = new Map(pr.map(p=>[String(p.email||'').toLowerCase(), p]));
              return prev.map(u => {
                const p = byEmail.get(String(u.email||'').toLowerCase());
                return p ? {...u, id:p.id, stato:p.stato||u.stato, allievoId:p.allievo_id||null, docenteId:p.docente_id||null, nomeSocio:p.nome_socio||u.nomeSocio||'',
                  allieviIds:(typeof fmAllieviIdsDaProfilo==='function')?fmAllieviIdsDaProfilo(p):u.allieviIds} : u;
              });
            });
          } catch(e) {}
        } catch(ex){
          showToast(`Errore: ${ex.message}`,C.red);
        } finally { setSaving(false); }
      })();
    };
    const rifiutaRichiesta=(req)=>{
      setSaving(true);
      (async()=>{
        try {
          if(window.FM_AUTH) await window.FM_AUTH.rifiutaRichiesta({richiestaId:req.id});
          setRichieste(p=>p.filter(r=>r.id!==req.id));
          closeModal();
          showToast(`Richiesta di ${req.nome} rifiutata`,C.orange);
        } catch(ex){ showToast(`Errore: ${ex.message}`,C.red); }
        finally { setSaving(false); }
      })();
    };
    const invitaUtente=(f)=>{
      setSaving(true);
      (async()=>{
        try {
          if(window.FM_AUTH){
            // Crea una richiesta fittizia e approvala subito (flusso admin diretto)
            await window.FM_AUTH.approvaRichiesta({richiestaId:null,nome:f.nome,email:f.email,ruolo:f.ruolo});
          }
          const nuovo={id:uid(),nome:f.nome,email:f.email,ruolo:f.ruolo,stato:"invitato",
            avatar:f.nome.split(" ").map(p=>p[0]).join("").slice(0,2).toUpperCase(),
            iscritto:new Date().toISOString().split("T")[0],ultimoAccesso:null,
            permessi:{...PERM_DEFAULT[f.ruolo]},note:""};
          setUtenti(p=>[...p,nuovo]);
          closeModal();
          showToast(`Invito inviato a ${f.email}`,C.blue);
        } catch(ex){ showToast(`Errore: ${ex.message}`,C.red); }
        finally { setSaving(false); }
      })();
    };
  
    return(
      React.createElement(React.Fragment, null
        , React.createElement('style', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9584}}, G)
        , React.createElement('div', { style: {minHeight:"100vh",background:C.bg,display:"flex",flexDirection:"column"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9585}}

          /* ── BARRA MODULO ── */
          , React.createElement('div', { style: {background:C.surface,borderBottom:`1px solid ${C.border}`,
            padding:"0 clamp(12px,3vw,24px)",display:"flex",alignItems:"center",
            height:52,flexShrink:0,gap:12}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9588}}
            , React.createElement(Ic, { n: "shield", size: 16, stroke: C.gold, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9591}})
            , React.createElement('span', { style: {fontFamily:"'Oswald',sans-serif",fontSize:15,fontWeight:600,color:C.gold,letterSpacing:"0.04em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9592}}, "Utenti")
            , React.createElement('div', { style: {marginLeft:"auto",display:"flex",alignItems:"center",gap:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9593}}
              , React.createElement(RefreshBtn)
              , React.createElement(Btn, { onClick: ()=>setModal("invita"), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9594}}
                , React.createElement(Ic, { n: "plus", size: 14, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9595}}), "Invita utente"
              )
            )
          )

          /* ── PAGE HEADER ── */
          , React.createElement('div', { style: {background:`linear-gradient(135deg,${C.surface} 0%,${C.bg} 100%)`,
            borderBottom:`1px solid ${C.border}`,padding:"16px 20px",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9601}}
            , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"flex-start"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9603}}
              , React.createElement('div', { style: {animation:"fadeUp .4s ease both"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9604}}
                , React.createElement('h1', { style: {fontFamily:"'Oswald',sans-serif",fontSize:28,fontWeight:300,letterSpacing:"0.02em"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9605}}, "Gestione "
                   , React.createElement('span', { style: {fontWeight:600,color:C.gold}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9606}}, "Utenti")
                )
                , React.createElement('p', { style: {fontSize:13,color:C.textMuted,marginTop:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9608}}, "Accessi, ruoli e permessi per l'area riservata"

                )
              )
              /* KPI rapide */
              , React.createElement('div', { style: {display:"flex",gap:12,animation:"fadeUp .4s ease .1s both"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9613}}
                , [
                  {label:"Attivi",    val:totAttivi,   hex:C.green},
                  {label:"In attesa", val:totAttesa,   hex:C.orange},
                  {label:"Invitati",  val:totInvitati, hex:C.blue},
                  {label:"Sospesi",   val:totSospesi,  hex:C.red},
                ].map(k=>(
                  React.createElement('div', { key: k.label, style: {padding:"10px 16px",background:C.surface,
                    border:`1px solid ${C.border}`,borderRadius:10,textAlign:"center",minWidth:72}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9620}}
                    , React.createElement('div', { style: {fontFamily:"'Oswald',sans-serif",fontSize:24,fontWeight:600,color:k.hex}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9622}}, k.val)
                    , React.createElement('div', { style: {fontSize:10,color:C.textDim,letterSpacing:"0.07em",textTransform:"uppercase",marginTop:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9623}}, k.label)
                  )
                ))
              )
            )
          )

          /* ── BODY ── */
          , React.createElement('div', { style: {flex:1,padding:isMobile?"12px":"20px 24px",overflow:"auto",display:"flex",flexDirection:"column",gap:16}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9631}}

            /* Sub-tabs */
            , React.createElement('div', { style: {display:"flex",gap:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9634}}
              , [["utenti","users","Utenti",""],
                ["richieste","mail","Richieste",richieste.length>0?richieste.length:null]
              ].map(([v,ic,lb,badge])=>(
                React.createElement('button', { key: v, onClick: ()=>setTab(v),
                  style: {display:"flex",alignItems:"center",gap:7,padding:"8px 16px",borderRadius:8,
                    background:tab===v?C.goldBg:"none",border:`1px solid ${tab===v?C.goldDim:C.border}`,
                    cursor:"pointer",fontSize:13,color:tab===v?C.gold:C.textMuted,
                    fontFamily:"'Open Sans',sans-serif",transition:"all .15s"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9638}}
                  , React.createElement(Ic, { n: ic, size: 14, stroke: tab===v?C.gold:C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9643}}), lb
                  , badge!=null&&(
                    React.createElement('span', { style: {background:C.orange,color:"#ffffff",borderRadius:"10px",
                      padding:"1px 7px",fontSize:10,fontWeight:700,marginLeft:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9645}}, badge)
                  )
                )
              ))
            )

            /* ── TAB UTENTI ── */
            , tab==="utenti"&&(
              React.createElement(React.Fragment, null
                /* Filtri */
                , React.createElement('div', { style: {display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9656}}
                  , React.createElement('div', { style: {position:"relative",flex:"1 1 220px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9657}}
                    , React.createElement('span', { style: {position:"absolute",left:11,top:"50%",transform:"translateY(-50%)"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9658}}
                      , React.createElement(Ic, { n: "search", size: 14, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9659}})
                    )
                    , React.createElement('input', { value: search, onChange: e=>setSearch(e.target.value),
                      placeholder: "Cerca per nome o email..."    ,
                      style: {width:"100%",background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,
                        color:C.text,fontSize:13,padding:"9px 12px 9px 34px",fontFamily:"'Open Sans',sans-serif"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9661}})
                  )
                  , React.createElement('select', { value: filterRuolo, onChange: e=>setFR(e.target.value),
                    style: {background:C.surface,border:`1px solid ${filterRuolo?C.goldDim:C.border}`,
                      borderRadius:8,color:filterRuolo?C.gold:C.textMuted,fontSize:13,
                      padding:"9px 12px",fontFamily:"'Open Sans',sans-serif",appearance:"none",cursor:"pointer"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9666}}
                    , React.createElement('option', { value: "", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9670}}, "Tutti i ruoli"  )
                    , RUOLI.map(r=>React.createElement('option', { key: r.id, value: r.id, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9671}}, r.label))
                  )
                  , React.createElement('select', { value: filterStato, onChange: e=>setFS(e.target.value),
                    style: {background:C.surface,border:`1px solid ${filterStato?C.goldDim:C.border}`,
                      borderRadius:8,color:filterStato?C.gold:C.textMuted,fontSize:13,
                      padding:"9px 12px",fontFamily:"'Open Sans',sans-serif",appearance:"none",cursor:"pointer"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9673}}
                    , React.createElement('option', { value: "", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9677}}, "Tutti gli stati"  )
                    , STATI.map(s=>React.createElement('option', { key: s.id, value: s.id, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9678}}, s.label))
                  )
                  , (search||filterRuolo||filterStato)&&(
                    React.createElement('button', { onClick: ()=>{setSearch("");setFR("");setFS("");},
                      style: {background:"none",border:`1px solid ${C.border}`,borderRadius:8,
                        color:C.textMuted,fontSize:12,padding:"9px 12px",cursor:"pointer",
                        fontFamily:"'Open Sans',sans-serif",display:"flex",alignItems:"center",gap:5,
                        transition:"all .12s"},
                      onMouseEnter: e=>{e.currentTarget.style.borderColor=C.red;e.currentTarget.style.color=C.red;},
                      onMouseLeave: e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.textMuted;}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9681}}
                      , React.createElement(Ic, { n: "x", size: 12, stroke: "currentColor", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9688}}), "Azzera"
                    )
                  )
                  , React.createElement('span', { style: {fontSize:12,color:C.textDim,marginLeft:"auto"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9691}}, filtrati.length, " utenti" )
                )

                /* Tabella */
                , React.createElement('div', { style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9695}}
                  , React.createElement('div', { style: {display:"grid",gridTemplateColumns:"2.5fr 1.6fr 1.2fr 1.2fr 1.6fr auto",minWidth:520,
                    padding:"9px 20px",borderBottom:`1px solid ${C.border}`,background:C.bg}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9696}}
                    , ["Utente","Email","Ruolo","Stato","Ultimo accesso",""].map(h=>(
                      React.createElement('div', { key: h, style: {fontSize:10,color:C.textMuted,letterSpacing:"0.08em",textTransform:"uppercase"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9699}}, h)
                    ))
                  )
                  , filtrati.length===0&&(
                    React.createElement('div', { style: {padding:"40px 0",textAlign:"center",color:C.textDim,fontSize:13}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9703}}, "Nessun utente trovato"

                    )
                  )
                  , filtrati.map((u,i)=>{
                    const r=ruoloById(u.ruolo);
                    const oraFa=(d)=>{
                      if(!d) return "Mai";
                      const diff=Math.floor((new Date()-new Date(d))/60000);
                      if(diff<60) return `${diff}min fa`;
                      if(diff<1440) return `${Math.floor(diff/60)}h fa`;
                      return fmt_ts(d);
                    };
                    return(
                      React.createElement('div', { key: u.id, className: "row-anim hover-row" ,
                        onClick: ()=>setDrawer(u),
                        style: {display:"grid",gridTemplateColumns:"2.5fr 1.6fr 1.2fr 1.2fr 1.6fr auto",minWidth:520,
                          padding:"13px 20px",borderBottom:i<filtrati.length-1?`1px solid ${C.border}20`:"none",
                          alignItems:"center"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9717}}
                        , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:11}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9722}}
                          , React.createElement(Avatar, { initials: u.avatar, hex: r.hex, size: 34, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9723}})
                          , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9724}}
                            , React.createElement('div', { style: {fontSize:13,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9725}}, u.nome)
                            , u.note&&React.createElement('div', { style: {fontSize:11,color:C.textDim,marginTop:1,
                              overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:160}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9726}}, u.note)
                          )
                        )
                        , React.createElement('div', { style: {fontSize:12,color:C.textMuted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",
                          paddingRight:8}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9730}}, u.email)
                        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9732}}, React.createElement(RuoloBadge, { ruolo: u.ruolo, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9732}}))
                        , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9733}}, React.createElement(Badge, { stato: u.stato, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9733}}))
                        , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:5}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9734}}
                          , u.stato==="attivo"&&(
                            React.createElement('span', { style: {width:6,height:6,borderRadius:"50%",background:C.green,
                              animation:u.ultimoAccesso&&new Date()-new Date(u.ultimoAccesso)<3600000?"pulse 2s infinite":undefined,
                              display:"inline-block",flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9736}})
                          )
                          , React.createElement('span', { style: {fontSize:12,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9740}}, oraFa(u.ultimoAccesso))
                        )
                        , React.createElement(Ic, { n: "right", size: 15, stroke: C.textDim, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9742}})
                      )
                    );
                  })
                )
              )
            )

            /* ── TAB RICHIESTE ── */
            , tab==="richieste"&&(
              React.createElement('div', { style: {display:"flex",flexDirection:"column",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9752}}
                , richieste.length===0&&(
                  React.createElement('div', { style: {background:C.greenBg,border:`1px solid ${C.greenBorder}`,borderRadius:10,
                    padding:"16px 20px",display:"flex",alignItems:"center",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9754}}
                    , React.createElement(Ic, { n: "check", size: 16, stroke: C.green, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9756}})
                    , React.createElement('span', { style: {fontSize:13,color:C.green,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9757}}, "Nessuna richiesta in sospeso"   )
                  )
                )
                , richieste.map((req,i)=>{
                  const r=ruoloById(req.ruolo);
                  return(
                    React.createElement('div', { key: req.id, className: "row-anim",
                      style: {background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,
                        overflow:"hidden",animationDelay:`${i*0.07}s`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9763}}
                      , React.createElement('div', { style: {padding:"16px 20px",display:"flex",gap:14,alignItems:"flex-start"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9766}}
                        , React.createElement(Avatar, { initials: req.nome.split(" ").map(p=>p[0]).join("").slice(0,2).toUpperCase(), hex: r.hex, size: 44, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9767}})
                        , React.createElement('div', { style: {flex:1,minWidth:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9768}}
                          , React.createElement('div', { style: {display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:10}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9769}}
                            , React.createElement('div', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 9770}}
                              , React.createElement('div', { style: {fontSize:15,fontWeight:500}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9771}}, req.nome)
                              , React.createElement('div', { style: {fontSize:12,color:C.textMuted,marginTop:2}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9772}}, req.email)
                            )
                            , React.createElement('div', { style: {display:"flex",alignItems:"center",gap:10,flexShrink:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9774}}
                              , React.createElement('span', { style: {fontSize:11,color:C.textDim}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9775}}, fmt_data(req.data))
                              , React.createElement(RuoloBadge, { ruolo: req.ruolo, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9776}})
                            )
                          )
                          , req.nomeSocio&&(
                            React.createElement('div', { style: {marginTop:8,display:"flex",alignItems:"center",gap:6,
                              fontSize:12,color:C.gold} }
                              , React.createElement(Ic, { n: "user", size: 12, stroke: C.gold }), "Nome socio: "
                              , React.createElement('strong', { style: {color:C.text,fontWeight:500} }, req.nomeSocio)
                            )
                          )
                          , React.createElement('div', { style: {marginTop:10,padding:"10px 14px",background:C.bg,
                            borderRadius:8,border:`1px solid ${C.border}30`}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9779}}
                            , React.createElement('div', { style: {fontSize:12,color:C.textMuted,lineHeight:1.55}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9781}}, req.messaggio)
                          )
                        )
                      )
                      , React.createElement('div', { style: {padding:"12px 20px",borderTop:`1px solid ${C.border}20`,
                        display:"flex",justifyContent:"flex-end",gap:8,background:C.bg}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9785}}
                        , React.createElement(Btn, { small: true, danger: true, onClick: ()=>{setSelReq(req);setModal("confirm_rifiuta");}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9787}}
                          , React.createElement(Ic, { n: "x", size: 12, stroke: C.red, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9788}}), "Rifiuta"
                        )
                        , React.createElement(Btn, { small: true, variant: "secondary", onClick: ()=>{setSelReq(req);setModal("richiesta");}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9790}}
                          , React.createElement(Ic, { n: "user", size: 12, stroke: C.textMuted, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9791}}), "Esamina"
                        )
                        , React.createElement(Btn, { small: true, onClick: ()=>approvaRichiesta(req,req.ruolo), __self: this, __source: {fileName: _jsxFileName, lineNumber: 9793}}
                          , React.createElement(Ic, { n: "check", size: 12, stroke: "#ffffff", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9794}}), "Approva come "  , ruoloById(req.ruolo).label
                        )
                      )
                    )
                  );
                })
              )
            )
          )
        )

        /* ── DRAWER UTENTE ── */
        , drawerUtente&&(
          React.createElement(UtenteDrawer, {
            utente: drawerUtente,
            onClose: ()=>setDrawer(null),
            onSave: salvaUtente,
            isCurrentAdmin: true,
            students: allStudents,
            docenti: allDocenti,
            onSospendi: u=>{setSelUtente(u);setModal("confirm_sospendi");},
            onElimina: u=>{setSelUtente(u);setModal("confirm_elimina");}
          })
        )

        /* ── MODALI ── */
        , modal==="invita"&&React.createElement(InvitaModal, { onInvita: invitaUtente, onClose: closeModal, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9818}})
        , modal==="richiesta"&&selReq&&(
          React.createElement(RichiestaModal, { richiesta: selReq, students: allStudents, docenti: allDocenti, onApprova: approvaRichiesta, onRifiuta: r=>{rifiutaRichiesta(r);closeModal();}, onClose: closeModal, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9820}})
        )
        , modal==="confirm_sospendi"&&selUtente&&(
          React.createElement(ConfirmDel, {
            title: selUtente.stato==="sospeso"?"Riattiva account":"Sospendi account",
            testo: selUtente.stato==="sospeso"
              ?`Riattivare l'account di ${selUtente.nome}? Potrà accedere di nuovo all'area riservata.`
              :`Sospendere l'account di ${selUtente.nome}? Non potrà più accedere finché non viene riattivato.`,
            onConfirm: ()=>sospendiUtente(selUtente),
            onClose: closeModal,
            danger: selUtente.stato!=="sospeso", __self: this, __source: {fileName: _jsxFileName, lineNumber: 9823}}
          )
        )
        , modal==="confirm_elimina"&&selUtente&&(
          React.createElement(ConfirmDel, {
            title: "Elimina utente" ,
            testo: `Eliminare definitivamente l'account di ${selUtente.nome}? L'operazione è irreversibile.`,
            onConfirm: ()=>eliminaUtente(selUtente),
            onClose: closeModal, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9834}}
          )
        )
        , modal==="confirm_rifiuta"&&selReq&&(
          React.createElement(ConfirmDel, {
            title: "Rifiuta richiesta" ,
            testo: `Rifiutare la richiesta di accesso di ${selReq.nome}?`,
            onConfirm: ()=>{rifiutaRichiesta(selReq);closeModal();},
            onClose: closeModal, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9842}}
          )
        )

        /* ── TOAST ── */
        , toast&&(
          React.createElement('div', { style: {position:"fixed",bottom:24,left:"50%",transform:"translateX(-50%)",zIndex:400,
            background:C.surface,border:`1px solid ${toast.hex}40`,borderLeft:`3px solid ${toast.hex}`,
            borderRadius:10,padding:"11px 18px",display:"flex",alignItems:"center",gap:10,
            animation:"fadeUp .25s ease",boxShadow:"0 8px 32px rgba(0,0,0,.5)",
            fontFamily:"'Open Sans',sans-serif",fontSize:13}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9852}}
            , React.createElement(Ic, { n: "check", size: 14, stroke: toast.hex, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9857}})
            , React.createElement('span', { style: {color:C.text}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 9858}}, toast.msg)
          )
        )
      )
    );
};





