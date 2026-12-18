(function() {
  try {
var _jsxFileName = ""; function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }// React hooks are available globally via window.React when loaded via CDN
// [FM-FETCH-ALL] lettura completa (a pagine) di una tabella Supabase: vedi fetchAllRows in fm_sync.js.
// Fallback alla query semplice se fm_sync non l'avesse esposta.
const fmFetchAll = (t, ap, sel) => (window.__FM_FETCH_ALL__ ? window.__FM_FETCH_ALL__(t, ap, sel) : ap(window.supabaseClient.from(t).select(sel || '*')));
// Deduplica un array di lezioni per id, mantenendo l'ultima occorrenza.
// Rete di sicurezza contro doppioni visivi causati da race tra sync debounced e realtime.
function dedupeLessonsById(arr) {
  if (!Array.isArray(arr)) return arr;
  const map = new Map();
  arr.forEach(item => { if (item && item.id != null) map.set(String(item.id), item); });
  return Array.from(map.values());
}
// ─── [FM-NOMI-ALLIEVI-COLLEGATI] helper (cache nomi per utente, su questo dispositivo) ───
const FM_NOMI_ALLIEVI_KEY = 'fm_nomi_allievi_';
function fmNomiAllieviCache(u) {
  try { return JSON.parse(localStorage.getItem(FM_NOMI_ALLIEVI_KEY + ((u && u.userId) || '')) || '{}') || {}; }
  catch (e) { return {}; }
}
function fmNomiAllieviSalva(u, nuovi) {
  try {
    const prev = fmNomiAllieviCache(u);
    const next = { ...prev, ...nuovi };
    if (JSON.stringify(prev) !== JSON.stringify(next))
      localStorage.setItem(FM_NOMI_ALLIEVI_KEY + ((u && u.userId) || ''), JSON.stringify(next));
  } catch (e) {}
}
// Nome da mostrare nel selettore profilo: mai l'ID tecnico.
function fmNomeAllievoCollegato(id, idx, u, mieiAllievi, students) {
  const sid = String(id);
  const a = (mieiAllievi || []).find(x => String(x.id) === sid);
  if (a && a.nome) return a.nome;
  const st = (students || []).find(x => String(x.id) === sid);
  if (st && (st.name || st.nome)) return st.name || st.nome;
  const c = fmNomiAllieviCache(u)[sid];
  if (c) return c;
  const n = (u && Array.isArray(u.allieviIds)) ? u.allieviIds.length : 1;
  return n > 1 ? `Allievo ${idx + 1}` : 'Allievo';
}
function App() {
  // ── TUTTI GLI HOOK IN CIMA — mai dopo un return condizionale ──
  const [user,           setUser]           = useState(null);
  // ── Genitore con più figli collegati: elenco e cambio dell'allievo attivo ──
  const [mieiAllievi,    setMieiAllievi]    = useState([]);
  const [cambioAllievoInCorso, setCambioAllievoInCorso] = useState(false);
  const _nAllieviCollegati = (user && user.ruolo==='allievo' && Array.isArray(user.allieviIds)) ? user.allieviIds.length : 0;
  // [FM-DOPPIO-RUOLO] docente con allievi collegati (sé stesso o figli): può passare da docente ad allievo
  const _doppioRuolo = (typeof fmPuoEssereAllievo === 'function') && fmPuoEssereAllievo(user);
  // [FM-NOMI-ALLIEVI-COLLEGATI] Nomi degli allievi collegati per il selettore profilo.
  // Prima il docente-allievo li cercava solo in sharedStudents, che per un docente contiene
  // solo i SUOI allievi (e in modalità allievo solo quello attivo) → compariva "Allievo #ID".
  // Ora: RPC fm_miei_allievi (SECURITY DEFINER) → lettura diretta studenti (RLS docente-allievo)
  // → cache locale dei nomi già visti, così il nome resta anche cambiando modalità.
  const _idsCollegatiKey = (user && Array.isArray(user.allieviIds)) ? user.allieviIds.map(String).join(',') : '';
  useEffect(() => {
    if (!user || !_idsCollegatiKey || (!_doppioRuolo && _nAllieviCollegati < 2)) { setMieiAllievi([]); return; }
    let annullato = false;
    const ids = _idsCollegatiKey.split(',');
    const cache = fmNomiAllieviCache(user);
    setMieiAllievi(ids.filter(id => cache[id]).map(id => ({ id, nome: cache[id] })));
    (async () => {
      const trovati = {};
      try {
        if (window.FM_AUTH && window.FM_AUTH.mieiAllievi) {
          const list = await window.FM_AUTH.mieiAllievi();
          (list || []).forEach(a => { if (a && a.id != null && a.nome) trovati[String(a.id)] = a.nome; });
        }
      } catch (e) {}
      const mancanti = ids.filter(id => !trovati[id]);
      if (mancanti.length && window.supabaseClient) {
        try {
          const { data } = await window.supabaseClient.from('studenti').select('id,nome').in('id', mancanti);
          (data || []).forEach(r => { if (r && r.nome) trovati[String(r.id)] = r.nome; });
        } catch (e) {}
      }
      if (annullato || !Object.keys(trovati).length) return;
      fmNomiAllieviSalva(user, trovati);
      const tutti = { ...fmNomiAllieviCache(user) };
      setMieiAllievi(ids.filter(id => tutti[id]).map(id => ({ id, nome: tutti[id] })));
    })();
    return () => { annullato = true; };
  }, [user && user.userId, _idsCollegatiKey, _doppioRuolo, _nAllieviCollegati]);
  const cambiaAllievoAttivo = async (id) => {
    if (!user || cambioAllievoInCorso) return;
    if (user.ruolo === 'allievo' && String(user.allievoId) === String(id)) return;
    setCambioAllievoInCorso(true);
    try {
      let u2;
      if (_doppioRuolo) {
        // [FM-DOPPIO-RUOLO] docente → modalità allievo (o cambio figlio): solo lato client,
        // il profilo su Supabase resta 'docente'. Le policy RLS della migrazione
        // fm_docente_anche_allievo.sql danno accesso ai dati degli allievi collegati.
        const cambioRuolo = user.ruolo !== 'allievo';
        u2 = fmApplicaModalita(user, { modalita: 'allievo', allievoId: id });
        fmSalvaModalita(user, 'allievo', id);
        setSharedRuolo(u2.ruolo);
        if (cambioRuolo) setView('dashboard');
      } else {
        // Lato server: verifica che l'ID sia tra quelli collegati e aggiorna profili.allievo_id
        if (window.FM_AUTH && window.FM_AUTH.selezionaAllievo) await window.FM_AUTH.selezionaAllievo(id);
        u2 = { ...user, allievoId: id };
      }
      try { window.__currentUser__ = u2; } catch (e) {}
      setUser(u2);
      if (window.__FM_FORCE_REFRESH__) await window.__FM_FORCE_REFRESH__(true, { fullLessons: true }); // [FM-LEZIONI-UTENTE]
    } catch (e) {
      console.warn('[FM] cambio allievo non riuscito:', e && e.message);
      alert('Impossibile passare all\'altro allievo: ' + (e && e.message ? e.message : 'errore'));
    } finally { setCambioAllievoInCorso(false); }
  };
  // [FM-DOPPIO-RUOLO] ritorno alla modalità docente
  const passaAModalitaDocente = async () => {
    if (!user || !_doppioRuolo || user.ruolo === 'docente' || cambioAllievoInCorso) return;
    setCambioAllievoInCorso(true);
    try {
      const u2 = fmApplicaModalita(user, { modalita: 'docente' });
      fmSalvaModalita(user, 'docente', user.allievoId);
      try { window.__currentUser__ = u2; } catch (e) {}
      setUser(u2);
      setSharedRuolo(u2.ruolo);
      setView('dashboard');
      if (window.__FM_FORCE_REFRESH__) await window.__FM_FORCE_REFRESH__(true, { fullLessons: true });
    } catch (e) {
      console.warn('[FM] passaggio a docente non riuscito:', e && e.message);
    } finally { setCambioAllievoInCorso(false); }
  };
  // Vista iniziale: se l'URL contiene una rotta (#/contabilita/quote, aperta ad es. con la
  // rotellina del mouse da un'altra finestra) si parte da lì.
  const _FM_VISTE_VALIDE = ['dashboard','allievi','docenti','corsi','cestino','calendario','contabilita','repertorio','allegati','biblioteca','concerti','utenti','impostazioni','schedaScuola','modulistica','messaggi','notifiche','notifiche_settings','reminders','sala_prove','googleCalendar'];
  const _rottaIniziale = (window.FMRoute && window.FMRoute.iniziale && _FM_VISTE_VALIDE.includes(window.FMRoute.iniziale.view)) ? window.FMRoute.iniziale : null;
  const [view,           setView]           = useState(_rottaIniziale ? _rottaIniziale.view : "dashboard");
  const [panKey,         setPanKey]         = useState(0);
  const [schermata,      setSchermata]      = useState("login");
  const [authAvviso,     setAuthAvviso]     = useState(""); // [FM-AUTH-LINK] messaggio per link scaduto/non valido
  const [showEsciMsg,    setShowEsciMsg]    = useState(false);
  const _d = window.__FM_DATA__ || {};
  const [sharedStudents,       setSharedStudents]       = useState(_d.students   || INIT_STUDENTS);
  // Anagrafica allievi esposta globalmente: serve a RicevutaModal per risalire al SOCIO di ogni voce
  // (es. ricevute in convenzione con quote di più allievi, aperte anche dalla scheda allievo).
  window.__fmStudents__ = sharedStudents;
  // Memorizza i nomi degli allievi collegati quando compaiono in sharedStudents
  useEffect(() => {
    if (!user || !_idsCollegatiKey) return;
    const nuovi = {};
    _idsCollegatiKey.split(',').forEach(id => {
      const st = (sharedStudents || []).find(x => String(x.id) === id);
      if (st && st.name) nuovi[id] = st.name;
    });
    if (Object.keys(nuovi).length) fmNomiAllieviSalva(user, nuovi);
  }, [user && user.userId, _idsCollegatiKey, sharedStudents]);
  const [sharedCourses,        setSharedCourses]        = useState(_d.courses    || []);
  const [sharedDocenti,        setSharedDocenti]        = useState(_d.docenti    || INIT_DOCENTI_EXT);
  const [sharedLessons,        setSharedLessons]        = useState(dedupeLessonsById(_d.lessons    || INIT_LESSONS));
  const [sharedRepertorio,     setSharedRepertorio]     = useState(_d.brani      || INIT_BRANI);
  const [sharedConcerti,       setSharedConcerti]       = useState(_d.concerti   || INIT_CONCERTI);
  const [sharedAllegati,       setSharedAllegati]       = useState(_d.allegati   || []);
  const [sharedRichieste,      setSharedRichieste]      = useState([]);
  const [sharedNotifiche,      setSharedNotifiche]      = useState([]);
  const [sharedConfig,         setSharedConfig]         = useState(_d.config ? {...CONFIG_DEFAULT, ..._d.config} : CONFIG_DEFAULT);
  // Auto-guarigione: ogni volta che si arriva al Calendario da un'altra vista,
  // ricarica le lezioni dell'anno scolastico ATTIVO — corregge il caso in cui una
  // navigazione precedente in Allievi/Corsi/Docenti abbia lasciato lo stato
  // lezioni ristretto a un anno diverso (passato), che altrimenti sarebbe restato
  // "incollato" anche dopo essere tornati al calendario normale.
  const _vistaPrecedente = React.useRef(view);
  React.useEffect(() => {
    const arrivoAlCalendario = view === 'calendario' && _vistaPrecedente.current !== 'calendario';
    _vistaPrecedente.current = view;
    if (!arrivoAlCalendario) return;
    const annoAttivo = sharedConfig.annoInizioAttivo;
    if (annoAttivo == null) return;
    if (window.__FM_LOAD_LEZIONI_ANNO__) window.__FM_LOAD_LEZIONI_ANNO__(annoAttivo);
  }, [view, sharedConfig.annoInizioAttivo]);

  // ── Cronologia viste: Indietro/Avanti (browser, mouse, gesti) tra le viste ──
  // Ogni cambio di vista fatto dall'utente aggiunge una voce di cronologia con il nome
  // della vista (FMBack.pushVista, app-core.js). Quando il browser torna indietro o
  // avanti, FMBack chiama onVista con la vista salvata in quella voce.
  const _vistaCorrente = React.useRef(view);
  const _vistaDaCronologia = React.useRef(false);
  React.useEffect(() => {
    if (!window.FMBack) return;
    window.FMBack.annota({ fmView: view }); // la voce iniziale conosce la vista di partenza
    window.FMBack.onVista = (v) => {
      if (!v || v === _vistaCorrente.current) return;
      _vistaDaCronologia.current = true;
      setView(v);
    };
    return () => { if (window.FMBack) window.FMBack.onVista = null; };
  }, []);
  React.useEffect(() => {
    const prev = _vistaCorrente.current;
    _vistaCorrente.current = view;
    if (prev === view) return;
    if (_vistaDaCronologia.current) { _vistaDaCronologia.current = false; return; }
    if (window.FMBack) window.FMBack.pushVista(view);
  }, [view]);
  // L'indirizzo nella barra segue la vista (serve per aprire/condividere il link della scheda)
  React.useEffect(() => { if (window.FMRoute) window.FMRoute.setVista(view); }, [view]);

  // Applica subito il colore accento salvato (anche al primo caricamento,
  // non solo quando l'admin lo cambia in Impostazioni). Forza un re-render
  // immediato: mutare le proprietà di C da solo non fa ripartire React.
  const [, _forceAccentRerender] = useState(0);
  useEffect(() => {
    if (sharedConfig.accentColor) {
      applyAccentColor(sharedConfig.accentColor);
      _forceAccentRerender(n => n+1);
    }
  }, [sharedConfig.accentColor]);

  // ── Tema per fascia d'età (bambino/teen/adulto) ────────────────────────
  // Default: se l'utente loggato è un allievo con data di nascita nota, la
  // fascia d'età calcolata da quella; altrimenti 'adulto'. Una scelta salvata
  // su QUESTO dispositivo (dal pulsante "Cambia vista" in Dashboard) ha
  // sempre la precedenza sul default automatico — vedi TEMA_STORAGE_KEY.
  const [temaAttivo, setTemaAttivo] = useState(() => getTemaDispositivo() || 'adulto');
  const [sfondoTeen, setSfondoTeenState] = useState(() => getSfondoTeenDispositivo());
  const [, _forceTemaRerender] = useState(0);
  useEffect(() => {
    const scelto = getTemaDispositivo();
    if (scelto) { setTemaAttivo(scelto); return; }
    if (user && user.ruolo === 'allievo') {
      const stud = (sharedStudents||[]).find(s => String(s.id) === String(user.allievoId||user.studentId));
      if (stud && stud.birthdate) setTemaAttivo(fasciaEtaDefault(stud.birthdate));
    }
  }, [user, sharedStudents]);
  useEffect(() => {
    applyTema(temaAttivo);
    // Tornare ad 'adulto' non deve cancellare il colore accento personalizzato
    // dalla scuola in Impostazioni — TEMA_ADULTO è uno snapshot dei colori di
    // DEFAULT, presi prima di qualunque personalizzazione.
    if (temaAttivo === 'adulto' && sharedConfig.accentColor) applyAccentColor(sharedConfig.accentColor);
    if (typeof document !== 'undefined') document.body.setAttribute('data-fm-tema', temaAttivo);
    _forceTemaRerender(n => n+1);
  }, [temaAttivo, sharedConfig.accentColor]);
  // Salva la scelta (tema + eventuale sfondo teen) SOLO su questo dispositivo —
  // mai su Supabase — chiamata dal pulsante "Cambia vista" in Dashboard.
  const salvaTemaDispositivo = (nomeTema, sfondo) => {
    setTemaDispositivo(nomeTema);
    setTemaAttivo(nomeTema);
    if (nomeTema === 'teen') { setSfondoTeenDispositivo(sfondo||null); setSfondoTeenState(sfondo||null); }
  };
  // Esponi config globalmente per componenti che non ricevono la prop (es. WeekCalSala)
  React.useEffect(() => { window.__FM_CONFIG__ = sharedConfig; }, [sharedConfig]);
  // [FM-REMINDER-CHIUSURE] Pubblica su sito_config.reminderBloccati i giorni in cui NON vanno inviati reminder
  // (festività chiuse + chiusure personalizzate non decise/non abilitate), per push e WhatsApp.
  // Lo leggono le Edge Function send-push / whatsapp-reminder (vedi EDGE_PATCH_reminder_chiusure.md).
  // Solo l'admin scrive. Si riesegue quando cambiano chiusure/festività e, a ogni avvio, per far scorrere la finestra.
  const _remBloccatiPubRef = React.useRef('');
  React.useEffect(() => {
    if (!user || (user.ruolo || '') !== 'admin') return;
    if (typeof fmCalcolaReminderBloccati !== 'function') return;
    const t = setTimeout(async () => {
      try {
        const sb = window.supabaseClient; if (!sb) return;
        const res = fmCalcolaReminderBloccati(sharedConfig, 400);
        const firma = JSON.stringify(res);
        if (firma === _remBloccatiPubRef.current) return;
        let prev = sharedConfig.reminderBloccati;
        if (typeof prev === 'string') { try { prev = JSON.parse(prev); } catch(e) { prev = null; } }
        if (prev && JSON.stringify({ push: prev.push, whatsapp: prev.whatsapp }) === firma) { _remBloccatiPubRef.current = firma; return; }
        const { error } = await sb.from('sito_config').upsert(
          { chiave: 'reminderBloccati', valore: JSON.stringify({ ...res, aggiornato: new Date().toISOString() }) },
          { onConflict: 'chiave' }
        );
        if (error) console.warn('[FM] reminderBloccati upsert:', error.message);
        else _remBloccatiPubRef.current = firma;
      } catch(e) { console.warn('[FM] reminderBloccati:', e && e.message); }
    }, 2000);
    return () => clearTimeout(t);
  }, [user && user.ruolo, sharedConfig.giorniChiusi, sharedConfig.festivitaConfig]);
  const [sharedQuickAction,    setSharedQuickAction]    = useState(_rottaIniziale && _rottaIniziale.qa ? _rottaIniziale.qa : null);
  // [FM-PUSH-LINK] Click su una notifica push con l'app già aperta: il service worker naviga la finestra
  // verso webapp.html#/<vista>?qa=<azione> (solo cambio di hash, nessun reload) → qui lo applichiamo.
  const _userHashRef = React.useRef(null); _userHashRef.current = user;
  React.useEffect(() => {
    const onHash = () => {
      const r = window.FMRoute && window.FMRoute.parse(window.location.hash);
      if (!r || !r.qa || !_FM_VISTE_VALIDE.includes(r.view)) return;
      if (!_userHashRef.current) return;   // non ancora loggato: la rotta iniziale è gestita al login
      setView(r.view);
      setSharedQuickAction(r.qa);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const [sharedSpese,          setSharedSpese]          = useState(_d.spese      || INIT_SPESE);
  const [sharedAnniScolastici, setSharedAnniScolastici] = useState(_d.anniScolastici || INIT_ANNI_SCOLASTICI);
  const [sharedIscrizioniAnno, setSharedIscrizioniAnno] = useState(_d.iscrizioniAnno || []);
  const [sharedGruppi,         setSharedGruppi]         = useState(_d.gruppi || []);
  // Utenti (profili) e Manuali & Libri (biblioteca): caricati al boot SOLO per
  // alimentare la ricerca globale (vedi GlobalSearchModal) — non hanno un proprio
  // ciclo di sync generico, quelle sezioni continuano a gestire i propri dati come già facevano.
  const [sharedUtenti,         setSharedUtenti]         = useState(_d.utenti || []);
  const [sharedManuali,        setSharedManuali]        = useState(_d.manuali || []);
  // ── Ricerca globale: apertura via icona in sidebar o scorciatoia Ctrl/Cmd+K ──
  const [ricercaGlobaleAperta, setRicercaGlobaleAperta] = useState(false);
  React.useEffect(() => {
    const onKeyDown = (e) => {
      const k = (e.key||'').toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'k') {
        e.preventDefault();
        setRicercaGlobaleAperta(p => !p);
      }
      if (e.key === 'Escape') setRicercaGlobaleAperta(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  React.useEffect(() => {
    window.__FM_DATA__ = {...(window.__FM_DATA__||{}), iscrizioniAnno: sharedIscrizioniAnno, anniScolastici: sharedAnniScolastici};
  }, [sharedIscrizioniAnno, sharedAnniScolastici]);
  // CRITICO: window.__FM_DATA__.lessons deve rispecchiare SEMPRE lo stato React
  // reale, non restare congelato allo snapshot del boot. __FM_FORCE_REFRESH__ lo
  // usa come base "lezioni già in memoria" per non perdere quelle fuori dalla
  // finestra oggi+24h — se questa fotocopia resta ferma (es. dopo che
  // __FM_LOAD_LEZIONI_ANNO__ l'ha sovrascritta sfogliando un anno scolastico
  // precedente da Allievi/Corsi/Docenti), ogni refresh successivo cancellava
  // dalla vista lezioni reali dell'anno corrente non toccate di recente.
  React.useEffect(() => {
    window.__FM_DATA__ = {...(window.__FM_DATA__||{}), lessons: sharedLessons};
  }, [sharedLessons]);
  const [sharedEntrate,         setSharedEntrate]         = useState(_d.entrate  || INIT_ENTRATE_QUOTE);
  // ── Stato globale per pannelli dashboard e ruolo simulazione ──
  const [sharedPanels,  setSharedPanels]  = useState(_d.dashboardPanels || {});
  const [sharedRuolo,   setSharedRuolo]   = useState("admin");
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);

  const [globalModal,        setGlobalModal]        = useState(null); // overlay top-level fuori da main-scroll animato
  const [recuperoScadutoModal, setRecuperoScadutoModal] = useState(null); // {lesson, onExtend, onDismiss}
  const [cambioOraModal,     setCambioOraModal]         = useState(null); // {lesson, onSave}
  const [adminRecuperoModal, setAdminRecuperoModal]     = useState(null); // {lesson}
  // ── Ripristina sessione Auth al refresh pagina + gestisci link invito ──────
  useEffect(()=>{
    if(!window.FM_AUTH) return;
    (async()=>{
      try {
        // Controlla se siamo arrivati da un link di invito/reset (hash nell'URL)
        // [FM-AUTH-LINK] hash catturato da supabase_integration.js prima di ogni pulizia URL
        const hash = window.__FM_AUTH_HASH__ || window.location.hash || '';
        try { window.__FM_AUTH_HASH__ = null; } catch(e){}
        // [FM-AUTH-LINK] arrivo da "Richiedi un nuovo link" (set-password.html con link scaduto)
        if (/[?&]recupera=1/.test(window.location.search)) {
          setAuthAvviso("Il link ricevuto è scaduto o è già stato usato. Inserisci la tua email per riceverne uno nuovo.");
          setSchermata("recover");
          window.history.replaceState(null, '', window.location.pathname);
          return;
        }
        if (hash && /error_code=|error_description=/.test(hash)) {
          // Link scaduto o già usato (es. aperto in anticipo dallo scanner antivirus di Outlook/Hotmail)
          const _code = (hash.match(/error_code=([^&]+)/)||[])[1] || '';
          setAuthAvviso(_code==='otp_expired'
            ? "Il link ricevuto è scaduto o è già stato utilizzato. Inserisci qui la tua email per riceverne uno nuovo (oppure usa il codice a 6 cifre contenuto nell'email)."
            : "Il link non è valido. Inserisci la tua email per riceverne uno nuovo.");
          setSchermata("recover");
          window.history.replaceState(null, '', window.location.pathname);
          return;
        }
        if (hash && hash.includes('access_token') && /type=(invite|recovery|signup|magiclink)/.test(hash)) {
          // Supabase ha già gestito il token e creato la sessione: invito o recupero → imposta password
          setSchermata("setpassword");
          // Pulisci l'URL
          window.history.replaceState(null, '', window.location.pathname);
          return;
        }

        const session = await window.FM_AUTH.getSession();
        if(session?.user){
          const profilo = await window.FM_AUTH.getProfilo(session.user.id);
          if(profilo && profilo.stato!=='sospeso'){
            const _userObj0 = fmApplicaModalita({email:session.user.email, nome:profilo.nome, ruolo:profilo.ruolo, userId:session.user.id, docenteId:profilo.docente_id||null, allievoId:profilo.allievo_id||null, allieviIds:fmAllieviIdsDaProfilo(profilo), bellPrefs:profilo.bell_prefs||{}});
            setUser(_userObj0);
            try{ window.__currentUser__ = _userObj0; }catch(e){}
            setSharedRuolo(_userObj0.ruolo||"admin");
            try{ window.__currentUserName__=profilo.nome||""; }catch(e){}
            setSchermata("app");
            // Carica richieste in attesa per le notifiche (admin)
            if ((profilo.ruolo||'admin')==='admin' && window.FM_AUTH.getRichieste) {
              try { const r = await window.FM_AUTH.getRichieste(); setSharedRichieste(r||[]); } catch(e){}
            }
            // Carica notifiche non lette — filtrate per ruolo/utente
            const sb0 = window.supabaseClient;
            if (sb0) {
              try {
                // Usa l'utente corrente se disponibile, altrimenti skip
                // (verrà caricato correttamente al login)
                const _cu = window.__currentUser__;
                if (_cu && _cu.ruolo) {
                  const _r0 = _cu.ruolo;
                  const { data: nn } = await sb0.from('notifiche').select('*')
                    .eq('letto', false).eq('destinatario_ruolo', _r0)
                    .order('created_at', {ascending:false}).limit(50);
                  // Nessun ri-filtro per nome qui: il match preciso per persona lo fa
                  // NotificationBell/NotificheView (risoluzione più robusta via docenti/studenti)
                  if (nn) setSharedNotifiche(nn);
                }
              } catch(e){}
              try {
                const { data: rr } = await sb0.from('richieste_recupero').select('*').order('created_at', {ascending:false}).limit(200);
                if (rr) window.__richiesteRecupero__ = rr;
              } catch(e){}
            }
          }
        }
      } catch(e){}
    })();
  },[]);
  // ───────────────────────────────────────────────────────────────

  // ── Sync corsi e statistiche → sito pubblico ───────────────────
  useEffect(() => {
    try {
      const existing = JSON.parse(localStorage.getItem('fm_admin_data') || '{}');
      existing.corsi = sharedCourses.map(c => ({
        nome:    c.name,
        desc:    c.description || '',
        livelli: c.type === 'individuale' ? 'Tutti i livelli' : 'Base, Avanzato',
        foto:    ((existing.corsi || []).find(x => x.nome === c.name) || {}).foto || ''
      }));
      if (!existing.testi) existing.testi = {};
      existing.testi.stat_studenti = sharedStudents.length + '+';
      existing.testi.stat_docenti  = sharedDocenti.length  + '+';
      localStorage.setItem('fm_admin_data', JSON.stringify(existing));
    } catch(e) {}
  }, [sharedCourses, sharedStudents, sharedDocenti]);
  // ───────────────────────────────────────────────────────────────

  // ── Supabase: esponi stato + reload hook ──────────────────────
  useEffect(() => {
    // Aggiorna snapshot stato corrente (usato da fm_sync.js per il write-back)
    if (window.__FM_ON_STATE__) {
      window.__FM_ON_STATE__({
        students: sharedStudents, courses: sharedCourses, docenti: sharedDocenti,
        lessons: sharedLessons, brani: sharedRepertorio, spese: sharedSpese, entrate: sharedEntrate,
        concerti: sharedConcerti, allegati: sharedAllegati,
      });
    }
    // Espone docenti globalmente per recupero modal e altri componenti profondi
    window.__docenti__ = sharedDocenti;
    window.__unreadCount__ = (sharedNotifiche||[]).filter(n=>!n.letto).length;
  }, [sharedStudents, sharedCourses, sharedDocenti, sharedLessons, sharedRepertorio, sharedSpese, sharedEntrate, sharedConcerti, sharedAllegati]);

  useEffect(() => {
    // Hook che fm_sync.js chiama per iniettare aggiornamenti real-time nel React state
    window.__FM_RELOAD__ = function(data) {
      if (data.students)       setSharedStudents(data.students);
      if (data.courses)        setSharedCourses(data.courses);
      if (data.docenti)        setSharedDocenti(data.docenti);
      if (data.lessons)        setSharedLessons(dedupeLessonsById(data.lessons));
      // [FM-BRANO-SUBITO] non perdere i brani appena creati e non ancora restituiti dal DB
      if (data.brani)          setSharedRepertorio(typeof fmMergeBraniLocali === 'function' ? fmMergeBraniLocali(data.brani) : data.brani);
      if (data.spese)          setSharedSpese(data.spese);
      if (data.entrate)        setSharedEntrate(data.entrate);
      if (data.concerti)       setSharedConcerti(data.concerti);
      if (data.allegati)       setSharedAllegati(data.allegati);
      if (data.richieste)      setSharedRichieste(data.richieste);
      if (data.config)          setSharedConfig(c => ({...CONFIG_DEFAULT, ...c, ...data.config}));
      if (data.anniScolastici !== undefined) setSharedAnniScolastici(data.anniScolastici || []);
      if (data.iscrizioniAnno !== undefined) setSharedIscrizioniAnno(data.iscrizioniAnno || []);
      if (data.gruppi !== undefined) setSharedGruppi(data.gruppi || []);
      if (data.manuali)        setSharedManuali(data.manuali); // [FM-BIB-FIX] ricerca globale aggiornata dopo upload manuale
      if (data.dashboardPanels) setSharedPanels(p => ({...p, ...data.dashboardPanels}));
    };

    // ── Refresh completo da Supabase ─────────────────────────────────────────
    // Espone window.__FM_FORCE_REFRESH__ per trigger manuale da qualsiasi punto
    let _refreshing = false;
    window.__FM_FORCE_REFRESH__ = async function(silent, opts) {
      if (_refreshing) return;
      _refreshing = true;
      // CRITICO: se c'è una scrittura debounced ancora in sospeso (es. l'utente ha
      // appena salvato una modifica e clicca "Aggiorna" prima che scatti il timer di
      // 1.2s), va completata PRIMA di rileggere da Supabase — altrimenti questo
      // refresh scarica ancora i dati vecchi e sovrascrive la modifica in corso,
      // dando l'impressione che quanto appena salvato sia stato "cancellato".
      if (window.__FM_FLUSH__) {
        try { await window.__FM_FLUSH__(); } catch(e) { console.warn('[FM] flush pre-refresh:', e); }
      }
      if (!silent) {
        const t = document.getElementById('sync-toast');
        if (t) { t.textContent = '⟳ Aggiornamento…'; t.style.opacity = '1'; }
      }
      try {
        const sb = window.supabaseClient;
        if (!sb) return;
        const FA = window.FMAdapter;
        const todayISO = new Date().toISOString().split('T')[0];
        // Soglia: ultimi 24h per lezioni modificate/create (non tutto il DB)
        const threshold24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

        // ── Tabelle piccole: carica tutto (cambiano raramente) ───────────────
        const [
          { data: sS }, { data: sD }, { data: sC },
          { data: sB }, { data: sP }, { data: sQ }, { data: sEV },
          { data: sAL }, { data: sSALA }, { data: sCFG }, { data: sANNI },
          { data: sISCR }, { data: sCP },
        ] = await Promise.all([
          fmFetchAll('studenti', q => q.order('nome')),
          sb.from('docenti').select('*').order('nome'),
          sb.from('corsi').select('*, corsi_docenti(docente_id)').order('nome'),
          fmFetchAll('brani', q => q.order('titolo')),
          fmFetchAll('spese', q => q.order('data', { ascending: false })),
          fmFetchAll('quote', q => q.order('anno').order('mese')),
          sb.from('concerti').select('*').order('data', { ascending: false }),
          fmFetchAll('allegati', q => q.order('created_at', { ascending: false })),
          sb.from('prenotazioni_sala').select('*').order('data').order('ora_inizio'),
          sb.from('sito_config').select('*'),
          sb.from('anni_scolastici').select('*').order('anno_inizio', { ascending: false }),
          sb.from('iscrizioni_anno').select('*'),
          sb.from('concerti_partecipanti').select('*'),
        ]);

        // ── Lezioni ─────────────────────────────────────────────────────────
        // [FM-LEZIONI-UTENTE] Di norma: SOLO oggi + modificate nelle ultime 24h, tenendo in
        // memoria quelle più vecchie già caricate. MA se la base in memoria è stata caricata
        // con un ALTRO utente (tipicamente: boot sulla pagina di login da anonimo → RLS →
        // zero lezioni) o se è vuota, o se richiesto esplicitamente (login, cambio allievo),
        // serve un caricamento COMPLETO della finestra: altrimenti l'allievo vedeva solo la
        // lezione di oggi e quelle toccate nelle ultime 24h (nessuna precedente/successiva,
        // nessuna collettiva).
        let _uidAttuale = 'anon';
        try {
          const { data: { session: _sessR } } = await sb.auth.getSession();
          _uidAttuale = (_sessR && _sessR.user && _sessR.user.id) || 'anon';
        } catch(e) {}
        const existingLessons = (window.__FM_DATA__ && window.__FM_DATA__.lessons) || [];
        const _lezioniComplete = !!(opts && opts.fullLessons)
          || window.__FM_LESSONS_AUTH_UID__ !== _uidAttuale
          || existingLessons.length === 0;
        let allFetchedL, untouched;
        if (_lezioniComplete) {
          const _gg = window.__FM_LESSONS_SOGLIA_GIORNI__ || 60;
          const _soglia = new Date(); _soglia.setDate(_soglia.getDate() - _gg);
          let _sogliaISO = _soglia.toISOString().split('T')[0];
          // Include comunque tutto l'anno scolastico attivo (dal 1° settembre), se più ampio
          const _annoAtt = (sANNI || []).find(r => r.attivo === true);
          if (_annoAtt && _annoAtt.anno_inizio) {
            const _inizioAnno = `${_annoAtt.anno_inizio}-09-01`;
            if (_inizioAnno < _sogliaISO) _sogliaISO = _inizioAnno;
          }
          const { data: sLAll, error: eLAll } = await fmFetchAll('lezioni', q => q
            .gte('data', _sogliaISO).order('data', { ascending: false }));
          if (eLAll) console.warn('[FM] refresh lezioni completo:', eLAll.message);
          allFetchedL = sLAll || [];
          // Base sostituita per intero: niente lezioni "di un altro utente" rimaste in memoria
          untouched = eLAll ? existingLessons : [];
          if (!eLAll) window.__FM_LESSONS_AUTH_UID__ = _uidAttuale;
          console.log(`[FM] Lezioni ricaricate per intero (utente ${_uidAttuale === 'anon' ? 'anonimo' : 'autenticato'}, dal ${_sogliaISO}): ${allFetchedL.length}`);
        } else {
          const [{ data: sLToday }, { data: sLRecent }] = await Promise.all([
            fmFetchAll('lezioni', q => q.eq('data', todayISO)),
            fmFetchAll('lezioni', q => q.gt('updated_at', threshold24h).neq('data', todayISO)),
          ]);
          allFetchedL = [...(sLToday||[]), ...(sLRecent||[])];
          const fetchedIds  = new Set(allFetchedL.map(r => r.id));
          // Lezioni già in memoria che non sono state toccate → le teniamo
          untouched = existingLessons.filter(l => !fetchedIds.has(l.id));
        }

        const adaptLFallback = (r) => {
          const allegatiAll = sAL || [];
          const allegati = allegatiAll.filter(a => a.lezione_id === r.id).map(a => ({
            id: a.id, fileName: a.file_name||'', fileUrl: a.file_url||null,
            fileType: a.file_type||'', descrizione: a.descrizione||'',
            corso: a.corso||'', lezioneId: a.lezione_id||null,
            allievoNome: a.allievo_nome||'', createdAt: a.created_at||null,
          }));
          return {
            id: r.id, date: r.data,
            hour: r.ora ? r.ora.slice(0,5) : '',
            student: r.student||'', tipo: r.tipo||'individuale',
            studentId: r.studente_id||null,
            instrument: r.strumento||r.instrument||'', teacher: r.teacher||'',
            room: r.room||'', topic: r.topic||'', attendance: r.attendance||'',
            recurrence: r.recurrence||'Nessuna', notes: r.notes||'',
            exercises: r.exercises||'', type: r.tipo||'individuale',
            linkUrl: r.link_url||'', inRecupero: r.in_recupero||false,
            recuperoScadenza: r.recupero_scadenza||null,
            contactName: r.contact_name||'', phone: r.phone||'',
            nuovoIscritto: r.nuovo_iscritto||false, motivoAssenza: r.motivo_assenza||null,
            durata: r.durata ? parseInt(r.durata) : (r.tipo==='collettivo'?60:r.tipo==='prova'?30:45),
            repertorioIds: (() => { try { return r.repertorio_ids ? JSON.parse(r.repertorio_ids) : []; } catch(e) { return []; } })(),
            allegati,
            courseId: r.corso_id||null, courseName: r.corso_nome||null, provaConcertoId: r.prova_concerto_id||null, _hasProvaConcertoId: Object.prototype.hasOwnProperty.call(r,'prova_concerto_id'), docentiConvocati: (() => { const v = r.docenti_convocati; if (Array.isArray(v)) return v.map(String); try { const p = v ? JSON.parse(v) : []; return Array.isArray(p) ? p.map(String) : []; } catch(e) { return []; } })(),
            students: (() => { const v = window.__FM_PARSE_JSON_DEEP__ ? window.__FM_PARSE_JSON_DEEP__(r.students, []) : (()=>{ try { return r.students ? JSON.parse(r.students) : []; } catch(e) { return []; } })(); return Array.isArray(v) ? v : []; })(),
            pacchettoMese: r.pacchetto_mese != null ? Number(r.pacchetto_mese) : null,
            pacchettoAnno: r.pacchetto_anno != null ? Number(r.pacchetto_anno) : null,
            pacchettoManuale: r.pacchetto_manuale === true,
          };
        };
        // Preferisce l'adapter condiviso di fm_sync.js (fonte unica di verità, sempre
        // aggiornato) — usa la copia locale sopra solo come fallback di emergenza.
        const adaptL = (r) => window.__FM_ADAPT_LEZIONE__ ? window.__FM_ADAPT_LEZIONE__(r, sAL||[]) : adaptLFallback(r);
        const sL = [...untouched, ...allFetchedL.map(adaptL)];

        const adaptA = r => ({
          id:r.id, lezioneId:r.lezione_id||null, allievoId:r.allievo_id||null,
          allievoNome:r.allievo_nome||null, corso:r.corso||null,
          descrizione:r.descrizione||null, fileUrl:r.file_url||null,
          fileName:r.file_name||null, fileType:r.file_type||null, createdAt:r.created_at||null,
        });
        const configFromDB = {};
        (sCFG || []).forEach(r => {
          try { configFromDB[r.chiave] = JSON.parse(r.valore); }
          catch(e) { configFromDB[r.chiave] = r.valore; }
        });
        // Estrai chiavi speciali da configFromDB (non sono campi config normali)
        const anniScolasticiDB = (sANNI||[]).map(r => ({
          id: r.id, label: r.label||`${r.anno_inizio}/${(r.anno_fine||(r.anno_inizio+1))}`,
          annoInizio: r.anno_inizio, annoFine: r.anno_fine||(r.anno_inizio+1),
          mesiAttivi: Array.isArray(r.mesi_attivi) ? r.mesi_attivi : [0,1,2,3,4,8,9,10,11],
          dataFineAnno: r.data_fine_anno || null,
          attivo: r.attivo||false, stato: r.stato, note: r.note||'',
        }));
        // annoInizioAttivo: usa l'anno con attivo=true come fonte di verità
        const annoAttivoFromDB = (sANNI||[]).find(r => r.attivo === true);
        if (annoAttivoFromDB) {
          configFromDB.annoInizioAttivo = annoAttivoFromDB.anno_inizio;
        } else if (configFromDB.annoInizioAttivo) {
          configFromDB.annoInizioAttivo = parseInt(configFromDB.annoInizioAttivo) || configFromDB.annoInizioAttivo;
        }
        if (configFromDB.anniScolastici) delete configFromDB.anniScolastici;
        const dashboardPanelsDB = (configFromDB.dashboardPanels && typeof configFromDB.dashboardPanels === 'object') ? configFromDB.dashboardPanels : null;
        if (dashboardPanelsDB) delete configFromDB.dashboardPanels;

        // Iscrizioni per anno scolastico
        const iscrizioniAnnoDB = (sISCR||[]).map(r => ({
          id: r.id, studentId: r.studente_id, annoInizio: r.anno_inizio,
          corsoId: r.corso_id||'', corsoNome: r.corso_nome||'',
          docenteId: r.docente_id||'', docenteNome: r.docente_nome||'',
          dataIscrizione: r.data_iscrizione||'', note: r.note||'',
        }));

        if (window.__FM_RELOAD__) {
          const reloadData = {
            students: (sS||[]).map(r => {
              const base = FA ? FA.studente(r) : r;
              const pj = (v,f=[]) => { if(!v) return f; if(Array.isArray(v)) return v; try { return JSON.parse(v); } catch(e) { return f; } };
              base.repertorio = pj(r.repertorio, []);
              base.extraInstruments = pj(r.extra_instruments, []);
              base.extraTeachers = pj(r.extra_teachers, {});
              // FA.studente() potrebbe non conoscere ancora questi due campi (aggiunti di
              // recente allo schema): senza questo recupero si perdono al reload completo
              // della pagina anche se scritti correttamente su database.
              if (base.nomeRicevuta === undefined) base.nomeRicevuta = r.nome_ricevuta || '';
              if (base.codiceFiscale === undefined) base.codiceFiscale = r.codice_fiscale || '';
              if (base.docenteId === undefined) base.docenteId = (r.docente_id != null && r.docente_id !== '') ? String(r.docente_id) : null; // [FM-COMPENSAZIONE-DOCENTE]
              return base;
            }),
            docenti:  (sD||[]).map(r => { const b = FA ? FA.docente(r) : r; b.annoCreazione = (r.anno_creazione != null) ? r.anno_creazione : null; return b; }),
            courses:  (sC||[]).map(r => { const b = FA ? FA.corso(r) : r; b.annoCreazione = (r.anno_creazione != null) ? r.anno_creazione : null; if (b.colore === undefined) b.colore = r.colore || null; b.categoria = r.categoria || null; /* [FM-CORSO-CATEGORIA] obbligatorio|complementare */ return b; }),
            lessons:  sL,
            brani:    (sB||[]).map(r => {
              const pj = (v,f=[]) => { if(!v) return f; if(Array.isArray(v)) return v; if(typeof v==='object') return v; try { return JSON.parse(v); } catch(e) { return f; } };
              let versioni = pj(r.versioni, []);
              if (versioni.length === 0) {
                const tonLeg = r.tonalita||r.tonality||'';
                const spLeg = pj(r.spartiti,[]); const fLeg = pj(r.files,[]);
                const lkLeg = r.link_backing ? [{url:r.link_backing,label:'Backing track'}] : [];
                if (tonLeg||spLeg.length||fLeg.length||lkLeg.length) versioni = [{tonalita:tonLeg,spartiti:spLeg,allegati:fLeg,link:lkLeg,allievi:[]}];
              }
              return { id:r.id, title:r.titolo||'', composer:r.compositore||'', tipo:r.tipo||'individuale', strumento:r.strumento||'', genere:r.genere||'' /* [FM-BRANO-DA-LEZIONE] prima perso al refresh */, bambini:r.bambini===true /* [FM-BRANO-BAMBINI] */, eventiIds:pj(r.eventi_ids,[]), versioni:versioni, fileUniversali:pj(r.file_universali,[]), manuali:pj(r.riferimenti_manuali,[]) /* [FM-BRANO-MANUALI] */, note:r.note||'', lezioni:r.lezioni||0, periodo:r.periodo||'', difficulty:r.difficolta||'Intermedio' };
            }),
            spese:    (sP||[]).map(r => ({ id:String(r.id), docenteId:r.docente_id||null, data:r.data||'', mese:r.mese!=null?r.mese:new Date((r.data||'')+'T00:00:00').getMonth(), anno:r.anno||new Date().getFullYear(), importo:parseFloat(r.importo)||0, desc:r.desc||r.descrizione||'', nota:r.nota||'', note:r.note||'', metodo:r.metodo||'Bonifico', categoria:r.categoria||'altro', haAcconto:r.ha_acconto||false, isAcconto:r.is_acconto===true, /* [FM-COMPENSI-MULTIPLI] tipo pagamento docente: true=extra, false=compenso, null=record vecchio (stessa logica di fm_sync.js adaptSpesa) */ isExtra:r.is_extra===true?true:(r.is_extra===false?false:null), accontoImporto:r.acconto_importo!=null?parseFloat(r.acconto_importo):null, importoLordo:r.importo_lordo!=null?parseFloat(r.importo_lordo):null })),
            entrate:  (sQ||[]).map(r => { const smQ={'da pagare':'attesa','in ritardo':'ritardo'}; return { id:String(r.id), studentId:r.studente_id||null, studentName:r.studente_nome||'', importo:parseFloat(r.importo)||0, mese:r.mese, anno:r.anno, data:r.data_pagamento||'', dataPagamento:r.data_pagamento||'', metodo:r.metodo||'Contanti', categoria:r.categoria||'quota', desc:r.descrizione||'', note:r.note||'', numRicevuta:r.num_ricevuta||'', noRicevuta:r.no_ricevuta===true, stato: smQ[r.stato]||r.stato||'attesa', convenzioneId:r.convenzione_id||null, convenzioneNome:r.convenzione_nome||'', ricevutaIntestatario:r.ricevuta_intestatario||'', ricevutaCf:r.ricevuta_cf||'', ricevutaIndirizzo:r.ricevuta_indirizzo||'', agevolazione:r.agevolazione||null, importoPieno:r.importo_pieno!=null?parseFloat(r.importo_pieno):null, motivoAgevolazione:r.motivo_agevolazione||'', createdAt:r.created_at||'' }; }),
            concerti: (sEV||[]).map(r => {
              const pj = (v,f=[]) => { if(!v) return f; if(Array.isArray(v)) return v; if(typeof v==='object') return v; try { return JSON.parse(v); } catch(e) { return f; } };
              // Partecipanti: fonte di verità = tabella concerti_partecipanti (relazionale)
              const partecipantiDaTabella = (sCP||[])
                .filter(p => String(p.concerto_id) === String(r.id))
                .map(p => ({ studentId: p.studente_id, studentName: p.studente_nome||'', brani: p.brani||[] }));
              return { id:r.id, titolo:r.titolo||'', nome:r.titolo||'', data:r.data||'', luogo:r.luogo||'', tipo:r.tipo||'evento', stato:r.stato||'programmato', descrizione:r.descrizione||'', note:r.note||'', programma:pj(r.programma,[]), scaletta:pj(r.scaletta,[]), partecipanti: partecipantiDaTabella.length>0 ? partecipantiDaTabella : pj(r.partecipanti,[]), prenotazioni:pj(r.prenotazioni,[]), biglietto:r.biglietto||false, prezzoBiglietto:parseFloat(r.prezzo_biglietto)||0, ora:r.ora||'', capienza:r.capienza||null, prove:pj(r.prove,[]) /* [FM-PROVE] */, _hasProve:Object.prototype.hasOwnProperty.call(r,'prove'), giornoPartecipanti:(()=>{ const v=pj(r.giorno_partecipanti,{}); return (v && typeof v==='object' && !Array.isArray(v)) ? v : {}; })() /* [FM-CONCERTO-GIORNO] */, _hasGiornoPart:Object.prototype.hasOwnProperty.call(r,'giorno_partecipanti') };
            }),
            allegati: (sAL||[]).map(adaptA),
            config:   Object.keys(configFromDB).length > 0 ? configFromDB : null,
            anniScolastici:  anniScolasticiDB,
            iscrizioniAnno:  iscrizioniAnnoDB,
            dashboardPanels: dashboardPanelsDB,
          };
          if (window.__FM_UPDATE_PREV__) window.__FM_UPDATE_PREV__(reloadData);
          window.__FM_RELOAD__(reloadData);
        }
        // Notifiche — per ruolo (match preciso per persona demandato a NotificationBell/NotificheView)
        try {
          const _u = window.__currentUser__;
          const _ruolo = (_u && _u.ruolo) || 'admin';
          const { data: nn } = await sb.from('notifiche').select('*').eq('letto', false).eq('destinatario_ruolo', _ruolo).order('created_at', {ascending:false}).limit(50);
          if (nn) setSharedNotifiche(nn);
        } catch(e) {}
        // Richieste recupero
        try {
          const { data: rr } = await sb.from('richieste_recupero').select('*').order('created_at', {ascending:false}).limit(200);
          if (rr) window.__richiesteRecupero__ = rr;
        } catch(e) {}
        if (!silent) {
          const t = document.getElementById('sync-toast');
          if (t) {
            const nLezioni = allFetchedL.length;
            t.textContent = `✓ Aggiornati ${nLezioni} lezioni oggi/recenti`;
            t.style.opacity = '1';
            setTimeout(() => { t.style.opacity = '0'; }, 2500);
          }
        }
      } catch(e) {
        console.warn('[FM] Refresh error:', e);
        if (!silent) {
          const t = document.getElementById('sync-toast');
          if (t) { t.textContent = '⚠ Errore aggiornamento'; t.style.opacity = '1'; setTimeout(() => { t.style.opacity = '0'; }, 3000); }
        }
      } finally {
        _refreshing = false;
      }
    };

    // ── Carica notifiche_config al boot (per il reminder checker) ────────────
    (async function() {
      try {
        const sb = window.supabaseClient;
        if (!sb) return;
        const { data } = await sb.from('notifiche_config').select('*');
        if (data && data.length > 0) {
          const map = {};
          data.forEach(r => {
            let dest = r.destinatari;
            if (typeof dest === 'string') { try { dest = JSON.parse(dest); } catch(e) { dest = null; } }
            if (!Array.isArray(dest)) {
              const tipoDef = NOTIFICHE_CONFIG_TYPES.find(t => t.id === r.id);
              dest = tipoDef ? tipoDef.defaultDest : null;
            }
            map[r.id] = { attivo: r.attivo !== false, anticipo_min: r.anticipo_min ?? 60, destinatari: dest };
          });
          window.__FM_NOTIFICHE_CONFIG__ = map;
          console.log('[FM] notifiche_config caricate:', Object.keys(map));
        }
      } catch(e) { console.warn('[FM] notifiche_config load error:', e?.message); }
    })();

    // ── Polling leggero ogni 45s: solo dati del giorno + notifiche ────────────
    // Il refresh COMPLETO (tutti i record) rimane solo sul pulsante manuale ⟳
    let _polling = false;
    let _lastPollOk = 0;      // [FM-DISKIO] timestamp ultimo poll completato
    let _lastRecCheck = 0;    // [FM-DISKIO] timestamp ultimo controllo recuperi scaduti
    window.__FM_POLL_TODAY__ = async function() {
      if (_polling) return;
      _polling = true;
      try {
        const sb = window.supabaseClient;
        if (!sb) return;
        const todayISO = new Date().toISOString().split('T')[0];
        // Soglia "recente": tutto ciò che è stato modificato negli ultimi 10 minuti
        // [FM-DISKIO] Finestra "recente": almeno 10 minuti, ma estesa fino all'ultimo poll riuscito
        // (+1 min di margine) così, se il poll viene saltato (scheda in background), non si perdono modifiche.
        const _winMs = Math.max(10 * 60 * 1000, _lastPollOk ? (Date.now() - _lastPollOk + 60000) : 0);
        const recentThreshold = new Date(Date.now() - _winMs).toISOString();

        // 1. Lezioni di OGGI + lezioni modificate di recente (nuove ricorrenti, nuove prove, modifiche stato)
        //    Due query leggere invece di scaricare tutto il DB
        const [{ data: sLToday }, { data: sLRecent }] = await Promise.all([
          fmFetchAll('lezioni', q => q.eq('data', todayISO)),
          fmFetchAll('lezioni', q => q.gt('updated_at', recentThreshold).neq('data', todayISO)),
        ]);

        const allFetched = [...(sLToday||[]), ...(sLRecent||[])];

        if (allFetched.length > 0 && window.__FM_RELOAD__) {
          const existingLessons = (window.__FM_DATA__ && window.__FM_DATA__.lessons) || [];
          const fetchedIds = new Set(allFetched.map(function(r){ return r.id; }));
          // Mantieni le lezioni non toccate da questo poll
          const untouched = existingLessons.filter(function(l){ return !fetchedIds.has(l.id); });
          const adaptLPollFallback = function(r) {
            return {
              id: r.id, date: r.data, hour: r.ora ? r.ora.slice(0,5) : '',
              student: r.student||'', tipo: r.tipo||'individuale',
              studentId: r.studente_id||null, instrument: r.strumento||r.instrument||'',
              teacher: r.teacher||'', room: r.room||'', topic: r.topic||'',
              attendance: r.attendance||'', recurrence: r.recurrence||'Nessuna',
              notes: r.notes||'', type: r.tipo||'individuale',
              linkUrl: r.link_url||'', inRecupero: r.in_recupero||false,
              recuperoScadenza: r.recupero_scadenza||null,
              contactName: r.contact_name||'', phone: r.phone||'',
              nuovoIscritto: r.nuovo_iscritto||false, motivoAssenza: r.motivo_assenza||null,
              exercises: r.exercises||'',
              durata: r.durata ? parseInt(r.durata) : (r.tipo==='collettivo'?60:45),
              repertorioIds: (function(){ try{return r.repertorio_ids?JSON.parse(r.repertorio_ids):[];}catch(e){return [];} })(),
              allegati: [],
              students: (function(){ var v = window.__FM_PARSE_JSON_DEEP__ ? window.__FM_PARSE_JSON_DEEP__(r.students, []) : (function(){ try{return r.students?JSON.parse(r.students):[];}catch(e){return [];} })(); return Array.isArray(v) ? v : []; })(),
              courseId: r.corso_id||null, courseName: r.corso_nome||null, provaConcertoId: r.prova_concerto_id||null, _hasProvaConcertoId: Object.prototype.hasOwnProperty.call(r,'prova_concerto_id'), docentiConvocati: (() => { const v = r.docenti_convocati; if (Array.isArray(v)) return v.map(String); try { const p = v ? JSON.parse(v) : []; return Array.isArray(p) ? p.map(String) : []; } catch(e) { return []; } })(),
              notesRecupero: r.notes_recupero||'',
              pacchettoMese: r.pacchetto_mese != null ? Number(r.pacchetto_mese) : null,
              pacchettoAnno: r.pacchetto_anno != null ? Number(r.pacchetto_anno) : null,
              pacchettoManuale: r.pacchetto_manuale === true,
            };
          };
          // Preferisce l'adapter condiviso di fm_sync.js (fonte unica di verità,
          // sempre allineata a tutti i campi della tabella) — la copia sopra resta
          // solo come fallback di emergenza, mai come percorso normale.
          const adaptL = function(r) {
            return window.__FM_ADAPT_LEZIONE__ ? window.__FM_ADAPT_LEZIONE__(r, []) : adaptLPollFallback(r);
          };
          const mergedLessons = [...untouched, ...allFetched.map(adaptL)];
          if (window.__FM_UPDATE_PREV__) window.__FM_UPDATE_PREV__({ lessons: mergedLessons });
          window.__FM_RELOAD__({ lessons: mergedLessons });
        }

        // 2. Notifiche non lette — per ruolo corrente (il match preciso per persona
        //    (id/nome/teacherKey) viene fatto a valle da NotificationBell/NotificheView,
        //    che hanno una risoluzione più robusta — qui NON ri-filtriamo per nome
        //    per evitare che una notifica valida venga scartata prima di arrivare al bell)
        try {
          const _pu = window.__currentUser__;
          const _pr = (_pu && _pu.ruolo) || 'admin';
          const { data: nn } = await sb.from('notifiche').select('*')
            .eq('letto', false).eq('destinatario_ruolo', _pr)
            .order('created_at', {ascending:false}).limit(50);
          if (nn) setSharedNotifiche(nn);
        } catch(e) {}

        // 3. Richieste recupero recenti
        const { data: rr } = await sb.from('richieste_recupero').select('*')
          .order('created_at', {ascending:false}).limit(100);
        if (rr) window.__richiesteRecupero__ = rr;

        // 4. Auto-marca recuperi scaduti come ASSENTE
        // Lezioni con inRecupero=true e recuperoScadenza < oggi → assente (così il docente viene pagato)
        // [FM-DISKIO] Controllo (e scrittura) al massimo ogni 30 minuti invece di ogni poll.
        try {
          if (Date.now() - _lastRecCheck < 30 * 60 * 1000) throw { skip: true };
          _lastRecCheck = Date.now();
          const todayISO2 = new Date().toISOString().split('T')[0];
          const { data: scaduti } = await sb.from('lezioni')
            .select('id,student,teacher,data')
            .eq('in_recupero', true)
            .lt('recupero_scadenza', todayISO2)
            .is('attendance', null);  // solo quelle senza presenza ancora
          if (scaduti && scaduti.length > 0) {
            console.log('[FM] Recuperi scaduti da marcare come assente:', scaduti.length);
            // Aggiorna in batch
            const ids = scaduti.map(function(l){ return l.id; });
            await sb.from('lezioni').update({
              attendance: 'assente',
              in_recupero: false,
              recupero_scadenza: null,
            }).in('id', ids);
            // Aggiorna React state
            if (window.__FM_RELOAD__) {
              const allLessons = (window.__FM_DATA__ && window.__FM_DATA__.lessons) || [];
              const updated = allLessons.map(function(l) {
                if (ids.includes(l.id)) {
                  return { ...l, attendance: 'assente', inRecupero: false, recuperoScadenza: null };
                }
                return l;
              });
              if (window.__FM_UPDATE_PREV__) window.__FM_UPDATE_PREV__({ lessons: updated });
              window.__FM_RELOAD__({ lessons: updated });
            }
          }
        } catch(eRec) {
          if (!(eRec && eRec.skip)) console.warn('[FM] Auto-mark recuperi error:', eRec?.message);
        }
        _lastPollOk = Date.now();

      } catch(e) {
        console.warn('[FM] Poll today error:', e);
      } finally {
        _polling = false;
      }
    };

    let _pollSchoolTick = 0;
    const _pollInterval = setInterval(function() {
      // [FM-DISKIO] Poll adattivo: ogni 3 minuti durante l'orario scolastico (8-20), ogni 5 di notte;
      // salta il poll se la scheda è in background (al ritorno in primo piano riparte subito).
      // Il reminder lezioni resta controllato ogni minuto (usa solo dati già in memoria).
      const h = new Date().getHours();
      const isScoolHours = h >= 8 && h < 20;
      if (!isScoolHours) {
        // Di notte, esegui solo ogni 5 minuti (ogni 5° tick)
        _pollNightCounter = (_pollNightCounter||0) + 1;
        if (_pollNightCounter < 5) return;
        _pollNightCounter = 0;
      }
      const doPoll = !isScoolHours || (++_pollSchoolTick % 3 === 0);
      if (doPoll && !document.hidden) window.__FM_POLL_TODAY__ && window.__FM_POLL_TODAY__();
      // ── Reminder lezioni 1h prima ────────────────────────────────────────
      window.__FM_CHECK_LESSON_REMINDER__ && window.__FM_CHECK_LESSON_REMINDER__();
    }, 60000);
    var _pollNightCounter = 0;
    // [FM-DISKIO] Al ritorno in primo piano: poll immediato se l'ultimo è più vecchio di 2 minuti
    const _pollOnVisible = function() {
      if (!document.hidden && (Date.now() - _lastPollOk) > 120000) {
        window.__FM_POLL_TODAY__ && window.__FM_POLL_TODAY__();
      }
    };
    document.addEventListener('visibilitychange', _pollOnVisible);

    // ── Reminder lezioni: controlla ogni minuto se c'è una lezione tra 55-65 min ──
    // Prima chiamata dopo 5 secondi (per dare tempo al DB di caricare le lezioni)
    setTimeout(function() {
      window.__FM_CHECK_LESSON_REMINDER__ && window.__FM_CHECK_LESSON_REMINDER__();
    }, 5000);
    const _reminderSent = new Set(); // evita notifiche doppie per la stessa lezione
    window.__FM_CHECK_LESSON_REMINDER__ = function() {
      const nowMs  = Date.now();
      const nowStr = new Date().toISOString().split('T')[0];
      const lessons = (window.__FM_DATA__ && window.__FM_DATA__.lessons) || [];
      const curUser = window.__currentUser__;
      if (!curUser) return;
      // [FM-REMINDER-CHIUSURE] festività chiuse e chiusure personalizzate non decise/non abilitate: nessun reminder push
      if (typeof fmReminderCanaleBloccato === 'function' && fmReminderCanaleBloccato(nowStr, 'push', window.__FM_CONFIG__ || {})) return;

      lessons.forEach(function(l) {
        if (l.date !== nowStr) return;
        if (l.tipo === 'sala_prove') return;
        // [FM-NO-REMINDER-DA-RECUPERARE] la lezione "Da recuperare" non si svolge: nessun reminder
        if (l.inRecupero === true || l.attendance === 'in_recupero') return;
        // Controlla se il tipo di notifica è abilitato
        const cfgKey   = isColl(l) ? 'lezione_collettiva' : 'lezione_individuale';
        const notifCfg = (window.__FM_NOTIFICHE_CONFIG__ || {})[cfgKey];
        if (notifCfg && notifCfg.attivo === false) return;
        const anticipoMin = (notifCfg && notifCfg.anticipo_min != null) ? notifCfg.anticipo_min : 60;
        const marginLow   = anticipoMin - 5;
        const marginHigh  = anticipoMin + 5;
        // Orario lezione
        const hhmmParts = (l.hour||'00:00').split(':').map(Number);
        const hh = hhmmParts[0] || 0;
        const mm = hhmmParts[1] || 0;
        const todayMid = new Date(); todayMid.setHours(0,0,0,0);
        const lessonMs = todayMid.getTime() + hh*3600000 + mm*60000;
        const diffMin  = (lessonMs - nowMs) / 60000;
        // Finestra configurabile attorno all'anticipo scelto (±5 min)
        if (diffMin < marginLow || diffMin > marginHigh) return;
        const key = l.id + '_' + nowStr;
        if (_reminderSent.has(key)) return;

        // Filtra per utente corrente — match ESATTO (non substring: "Anna" non deve
        // corrispondere a "Annamaria", altrimenti il reminder arriva anche a chi non
        // c'entra nulla con quella specifica lezione)
        const ruolo = curUser.ruolo || 'admin';
        if (ruolo === 'allievo') {
          const myId   = curUser.allievoId;
          const myNome = (curUser.nome||'').toLowerCase().trim();
          let match = false;
          if (isColl(l) || l.tipo === 'riunione') {   // [FM-RIUNIONE] allievi convocati
            match = (l.students||[]).some(function(s){
              if (!s) return false;
              if (myId != null && s.id != null && String(s.id) === String(myId)) return true;
              const sn = (s.name||'').toLowerCase().trim();
              return !!myNome && !!sn && sn === myNome;
            });
          } else {
            const lNome = (l.student||'').toLowerCase().trim();
            match = (myId != null && String(l.studentId) === String(myId))
                 || (!!myNome && !!lNome && lNome === myNome);
          }
          if (!match) return;
        } else if (ruolo === 'docente') {
          const myNome   = (curUser.nome||'').toLowerCase().trim();
          const lTeacher = (l.teacher||'').toLowerCase().trim();
          // [FM-COLL-CONVOCATI] anche i docenti convocati alla collettiva ricevono il promemoria
          const _convocato = (isColl(l) || l.tipo === 'riunione') && fmDocenteConvocato(l, curUser.docenteId, curUser.nome);
          if (!_convocato && !(myNome && lTeacher && lTeacher === myNome)) return;
        }
        // admin vede tutte (nessun filtro: per l'admin il reminder è un riepilogo di
        // tutte le lezioni della scuola, non legato a una singola lezione personale)

        _reminderSent.add(key);
        const titolo  = l.tipo==='riunione' ? `⏰ Riunione tra 1 ora` : `⏰ Lezione tra 1 ora`;
        const testo   = (l.tipo==='riunione'
          ? `Riunione alle ${l.hour}${l.room ? ' · ' + l.room : ''}`
          : l.tipo==='collettivo'
          ? `${l.courseName||'Lezione collettiva'} alle ${l.hour}`
          : `${l.instrument||'Lezione'} con ${l.teacher||''} alle ${l.hour}`);

        // PWA: notifica push nativa
        if (IS_PWA && 'Notification' in window) {
          if (Notification.permission === 'granted') {
            navigator.serviceWorker.ready.then(function(reg) {
              reg.showNotification(titolo, {
                body:    testo,
                icon:    '/icons/icon-192.png',
                badge:   '/icons/icon-192.png',
                tag:     key,
                vibrate: [200, 100, 200],
              });
            }).catch(function() {
              new Notification(titolo, { body: testo, icon: '/icons/icon-192.png' });
            });
          } else if (Notification.permission !== 'denied') {
            Notification.requestPermission().then(function(p) {
              if (p === 'granted') {
                new Notification(titolo, { body: testo, icon: '/icons/icon-192.png' });
              }
            });
          }
        } else {
          // Desktop: banner a video stile Google Calendar
          var banner = document.createElement('div');
          banner.style.cssText = [
            'position:fixed','top:20px','right:20px','z-index:99999',
            'background:#fff','border:1px solid #e2e8f0','border-radius:12px',
            'box-shadow:0 8px 32px rgba(0,0,0,0.18)','padding:16px 20px',
            'display:flex','align-items:flex-start','gap:12px','max-width:320px',
            'font-family:Open Sans,sans-serif','animation:slideIn 0.3s ease',
          ].join(';');
          banner.innerHTML = `
            <div style="width:36px;height:36px;border-radius:10px;background:#fff7ed;
              border:1px solid #fed7aa;display:flex;align-items:center;
              justify-content:center;font-size:18px;flex-shrink:0">⏰</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:700;color:#1e293b;margin-bottom:3px">
                ${titolo}</div>
              <div style="font-size:12px;color:#64748b;line-height:1.4">${testo}</div>
              <button onclick="this.closest('[data-fm-reminder]').remove()"
                style="margin-top:8px;font-size:11px;color:#f97316;background:none;
                  border:none;cursor:pointer;padding:0;font-family:inherit;font-weight:600">
                Chiudi
              </button>
            </div>
            <button onclick="this.closest('[data-fm-reminder]').remove()"
              style="background:none;border:none;cursor:pointer;color:#94a3b8;
                font-size:18px;line-height:1;padding:0;flex-shrink:0">×</button>
          `;
          banner.setAttribute('data-fm-reminder', key);
          document.body.appendChild(banner);
          // Auto-chiudi dopo 30 secondi
          setTimeout(function() { if (banner.parentNode) banner.remove(); }, 30000);
        }
      });
    };

    // ── beforeunload: avvisa sempre quando l'utente prova a uscire ──────────
    // ECCEZIONE: quando l'uscita è volontaria (pulsante ESCI), window.__FM_ALLOW_EXIT__
    // viene impostato a true PRIMA della navigazione, per non mostrare il popup
    // nativo del browser ("Le modifiche potrebbero non essere salvate") che
    // altrimenti scatterebbe comunque, dato che è generico e non sa distinguere
    // un'uscita voluta da una accidentale.
    const handleBeforeUnload = (e) => {
      if (window.__FM_ALLOW_EXIT__) return;
      e.preventDefault();
      e.returnValue = ''; // stringa vuota = il browser usa il suo testo standard
      return '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Overlay globale
    window.__FM_SHOW_MODAL__ = (element) => setGlobalModal(element);
    window.__FM_HIDE_MODAL__ = ()        => setGlobalModal(null);
    window.__FM_SHOW_RECUPERO_SCADUTO__ = (data) => setRecuperoScadutoModal(data);
    window.__FM_SHOW_CAMBIO_ORA__ = (data) => setCambioOraModal(data);
    window.__FM_SHOW_ADMIN_RECUPERO__ = (lesson) => setAdminRecuperoModal({ lesson });
    return () => {
      window.__FM_RELOAD__ = null;
      window.__FM_FORCE_REFRESH__ = null;
      window.__FM_POLL_TODAY__ = null;
      window.__FM_UPDATE_PREV__ = null;
      window.__FM_SHOW_MODAL__ = null;
      window.__FM_HIDE_MODAL__ = null;
      window.removeEventListener('beforeunload', handleBeforeUnload);
      clearInterval(_pollInterval);
      document.removeEventListener('visibilitychange', _pollOnVisible);
    };
  }, []);
  // ─────────────────────────────────────────────────────────────

  const cambiaSchermata = (s) => { setSchermata(s); setPanKey(p=>p+1); };

  // ── SCHERMATA AUTH ──
  if (!user) {
    return (
      React.createElement(React.Fragment, null
        , React.createElement('style', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10745}}, G)
        , React.createElement('div', { style: {minHeight:"100vh",display:"flex",background:C.bg,overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10746}}
          , React.createElement('div', { className: "login-left-panel", __self: this, __source: {fileName: _jsxFileName, lineNumber: 10747}}, React.createElement(PanelloSinistra, {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10747}}))
          , React.createElement('div', { style: {flex:1,display:"flex",alignItems:"center",justifyContent:"center",
            padding:"40px 24px",overflowY:"auto"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10748}}
            , React.createElement('div', { key: panKey, style: {width:"100%",maxWidth:400,padding:"0 4px"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10750}}
              , schermata==="login" && (
                React.createElement(FormLogin, {
                  onSuccess: u0=>{
                    const u = fmApplicaModalita(u0); // [FM-DOPPIO-RUOLO]
                    setUser(u);setSharedRuolo(u.ruolo||"admin");setView(u.ruolo==="band"?"sala_prove":(_rottaIniziale?_rottaIniziale.view:"dashboard"));
                    try{window.__currentUserName__=u.nome||""; window.__currentUser__=u;}catch(e){};
                    // Refresh silenzioso dei dati ad ogni login: evita il caso in cui, in
                    // assenza di refresh manuale, l'utente veda dati incompleti/obsoleti
                    // rispetto a quanto caricato all'apertura della pagina di login.
                    setTimeout(()=>{ if(window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__(true, { fullLessons: true }); }, 500); // [FM-LEZIONI-UTENTE]
                    if(u.ruolo==="admin"&&window.FM_AUTH&&window.FM_AUTH.getRichieste){window.FM_AUTH.getRichieste().then(r=>setSharedRichieste(r||[])).catch(()=>{});}
                    // Carica notifiche non lette al login — per ruolo (match preciso per
                    // persona demandato a NotificationBell/NotificheView)
                    const sbLogin = window.supabaseClient;
                    if(sbLogin){
                      const ruoloLogin = u.ruolo || 'admin';
                      sbLogin.from('notifiche').select('*').eq('letto',false).eq('destinatario_ruolo', ruoloLogin).order('created_at',{ascending:false}).limit(50).then(function(r){
                        if(r.data) setSharedNotifiche(r.data);
                      });
                    }
                  },
                  onRegistrazione: ()=>cambiaSchermata("register"),
                  onRecupero: ()=>cambiaSchermata("recover"),
                  onBand: ()=>cambiaSchermata("band"), __self: this, __source: {fileName: _jsxFileName, lineNumber: 10752}}
                )
              )
              , schermata==="register" && React.createElement(FormRegistrazione, { onBack: ()=>cambiaSchermata("login"), __self: this, __source: {fileName: _jsxFileName, lineNumber: 10758}})
              , schermata==="band"     && React.createElement(FormRegistrazioneBand, { onBack: ()=>cambiaSchermata("login") })
              , schermata==="recover"  && React.createElement(FormRecupero, { onBack: ()=>{setAuthAvviso("");cambiaSchermata("login");}, avviso: authAvviso, onCodiceOk: ()=>{setAuthAvviso("");cambiaSchermata("setpassword");}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10759}})
              , schermata==="setpassword" && React.createElement(FormSetPassword, {
                  onSuccess: async () => {
                    // Dopo aver impostato la password, carica il profilo e fa login
                    try {
                      const sb = window.supabaseClient;
                      const { data: { session } } = await sb.auth.getSession();
                      if (session?.user) {
                        const profilo = await window.FM_AUTH.getProfilo(session.user.id);
                        if (profilo) {
                          // Aggiorna profilo da invitato ad attivo
                          await sb.from('profili').update({ stato: 'attivo' }).eq('id', session.user.id);
                          const _userObj1 = fmApplicaModalita({email:session.user.email, nome:profilo.nome, ruolo:profilo.ruolo, userId:session.user.id, docenteId:profilo.docente_id||null, allievoId:profilo.allievo_id||null, allieviIds:fmAllieviIdsDaProfilo(profilo), bellPrefs:profilo.bell_prefs||{}});
                          setUser(_userObj1);
                          try{ window.__currentUser__ = _userObj1; }catch(e){}
                          setSharedRuolo(_userObj1.ruolo||"admin");
                          try{ window.__currentUserName__=profilo.nome||""; }catch(e){}
                          setSchermata("app");
                        }
                      }
                    } catch(e) { cambiaSchermata("login"); }
                  }
                })
            )
          )
        )
      )
    );
  }

  // ── WEBAPP PRINCIPALE ──
  // Render della vista corrente — NON usare un oggetto views{} perché ricrea i componenti
  // ad ogni render di App (ogni cambio stato), causando il reset dei setInterval interni
  const renderCurrentView = () => {
    switch(view) {
      case 'dashboard':   return React.createElement(DashboardView, { appUser: user, onNavigate: setView, config: sharedConfig, setConfig: setSharedConfig, anniScolastici: sharedAnniScolastici, setAnniScolastici: setSharedAnniScolastici, students: sharedStudents, entrate: sharedEntrate, setEntrate: setSharedEntrate, spese: sharedSpese, docenti: sharedDocenti, lessons: sharedLessons, concerti: sharedConcerti, richieste: sharedRichieste, notifiche: sharedNotifiche, setNotifiche: setSharedNotifiche, panels: sharedPanels, setPanels: setSharedPanels, iscrizioniAnno: sharedIscrizioniAnno, onQuickAction: (action)=>setSharedQuickAction(action), temaAttivo: temaAttivo, setTemaAttivoPreview: setTemaAttivo, sfondoTeen: sfondoTeen, salvaTemaDispositivo: salvaTemaDispositivo});
      case 'allievi':     return React.createElement(AllieviView, { students: sharedStudents, setStudents: setSharedStudents, courses: sharedCourses, setCourses: setSharedCourses, lessons: sharedLessons, setLessons: setSharedLessons, entrate: sharedEntrate, setEntrate: setSharedEntrate, annoInizioAttivo: sharedConfig.annoInizioAttivo, config: sharedConfig, setConfig: setSharedConfig, docenti: sharedDocenti, quickAction: sharedQuickAction, clearQuickAction: ()=>setSharedQuickAction(null), userRuolo: user?.ruolo||"admin", appUser: user, iscrizioniAnno: sharedIscrizioniAnno, setIscrizioniAnno: setSharedIscrizioniAnno, anniScolastici: sharedAnniScolastici, gruppi: sharedGruppi});
      case 'docenti':     return React.createElement(DocentiView, { students: sharedStudents, lessons: sharedLessons, docenti: sharedDocenti, setDocenti: setSharedDocenti, courses: sharedCourses, userRuolo: user?.ruolo||"admin", appUser: user, annoInizioAttivo: sharedConfig.annoInizioAttivo, quickAction: sharedQuickAction, clearQuickAction: ()=>setSharedQuickAction(null), iscrizioniAnno: sharedIscrizioniAnno, anniScolastici: sharedAnniScolastici, spese: sharedSpese, entrate: sharedEntrate, setEntrate: setSharedEntrate, repertorio: sharedRepertorio});
      case 'corsi':       return React.createElement(CorsiView, { courses: sharedCourses, setCourses: setSharedCourses, students: sharedStudents, setStudents: setSharedStudents, docenti: sharedDocenti, lessons: sharedLessons, userRuolo: user?.ruolo||"admin", appUser: user, iscrizioniAnno: sharedIscrizioniAnno, annoInizioAttivo: sharedConfig.annoInizioAttivo, anniScolastici: sharedAnniScolastici, gruppi: sharedGruppi, setGruppi: setSharedGruppi});
      case 'cestino':     return React.createElement(CestinoView, { userRuolo: user?.ruolo||"admin" });
      case 'calendario':  return React.createElement(CalendarioView, { lessons: sharedLessons, setLessons: setSharedLessons, courses: sharedCourses, students: sharedStudents, setStudents: setSharedStudents, docenti: sharedDocenti, repertorio: sharedRepertorio, setRepertorio: setSharedRepertorio, allegati: sharedAllegati, setAllegati: setSharedAllegati, quickAction: sharedQuickAction, clearQuickAction: ()=>setSharedQuickAction(null), userRuolo: user?.ruolo||"admin", appUser: user, config: sharedConfig, onNavigate: setView, onQuickAction: (action)=>setSharedQuickAction(action), gruppi: sharedGruppi, iscrizioniAnno: sharedIscrizioniAnno, concerti: sharedConcerti, setConcerti: setSharedConcerti});
      case 'contabilita': return React.createElement(ContabilitaView, { students: sharedStudents, entrate: sharedEntrate, setEntrate: setSharedEntrate, spese: sharedSpese, setSpese: setSharedSpese, config: sharedConfig, setConfig: setSharedConfig, docenti: sharedDocenti, lessons: sharedLessons, setLessons: setSharedLessons, quickAction: sharedQuickAction, clearQuickAction: ()=>setSharedQuickAction(null), userRuolo: user?.ruolo||"admin", appUser: user});
      case 'repertorio':  return React.createElement(RepertorioView, { brani: sharedRepertorio, setBrani: setSharedRepertorio, students: sharedStudents, lessons: sharedLessons, docenti: sharedDocenti, concerti: sharedConcerti, quickAction: sharedQuickAction, clearQuickAction: ()=>setSharedQuickAction(null), userRuolo: user?.ruolo||"admin", appUser: user, onNavigate: setView, onQuickAction: (a)=>setSharedQuickAction(a)});
      case 'allegati':    return React.createElement(AllegatiView, { allegati: sharedAllegati, setAllegati: setSharedAllegati, lessons: sharedLessons, students: sharedStudents, courses: sharedCourses, brani: sharedRepertorio, setBrani: setSharedRepertorio, userRuolo: user?.ruolo||'admin', appUser: user, quickAction: sharedQuickAction, clearQuickAction: ()=>setSharedQuickAction(null)});
      case 'biblioteca':  return React.createElement(BibliotecaView, { userRuolo: user?.ruolo||"admin", appUser: user, quickAction: sharedQuickAction, clearQuickAction: ()=>setSharedQuickAction(null)});
      case 'concerti':    return React.createElement(ConcertiView, { students: sharedStudents, brani: sharedRepertorio, quickAction: sharedQuickAction, clearQuickAction: ()=>setSharedQuickAction(null), userRuolo: user?.ruolo||"admin", concerti: sharedConcerti, setConcerti: setSharedConcerti, docenti: sharedDocenti, courses: sharedCourses, lessons: sharedLessons, setLessons: setSharedLessons});
      case 'utenti':      return (user?.ruolo||"admin")==="admin" ? React.createElement(ImpostazioniView, { config: sharedConfig, setConfig: setSharedConfig, panels: sharedPanels, setPanels: setSharedPanels, ruolo: sharedRuolo, setRuolo: setSharedRuolo, anniScolastici: sharedAnniScolastici, setAnniScolastici: setSharedAnniScolastici, setIscrizioniAnno: setSharedIscrizioniAnno, students: sharedStudents, docenti: sharedDocenti, initialTab:'utenti', quickAction: sharedQuickAction, clearQuickAction: ()=>setSharedQuickAction(null)}) : null;
      case 'impostazioni':return React.createElement(ImpostazioniView, { config: sharedConfig, setConfig: setSharedConfig, panels: sharedPanels, setPanels: setSharedPanels, ruolo: sharedRuolo, setRuolo: setSharedRuolo, anniScolastici: sharedAnniScolastici, setAnniScolastici: setSharedAnniScolastici, setIscrizioniAnno: setSharedIscrizioniAnno, students: sharedStudents, docenti: sharedDocenti, initialTab:'generale'});
      case 'schedaScuola':return React.createElement(ImpostazioniView, { config: sharedConfig, setConfig: setSharedConfig, panels: sharedPanels, setPanels: setSharedPanels, ruolo: sharedRuolo, setRuolo: setSharedRuolo, anniScolastici: sharedAnniScolastici, setAnniScolastici: setSharedAnniScolastici, setIscrizioniAnno: setSharedIscrizioniAnno, students: sharedStudents, docenti: sharedDocenti, initialTab:'scuola'});
      case 'modulistica': return React.createElement(ImpostazioniView, { config: sharedConfig, setConfig: setSharedConfig, panels: sharedPanels, setPanels: setSharedPanels, ruolo: sharedRuolo, setRuolo: setSharedRuolo, anniScolastici: sharedAnniScolastici, setAnniScolastici: setSharedAnniScolastici, setIscrizioniAnno: setSharedIscrizioniAnno, students: sharedStudents, docenti: sharedDocenti, initialTab:'scuola'});
      case 'messaggi':            return React.createElement(MessaggiView, { appUser: user, ruolo: user?.ruolo||'admin', students: sharedStudents, docenti: sharedDocenti, gruppi: sharedGruppi, courses: sharedCourses, annoInizioAttivo: sharedConfig.annoInizioAttivo });
      case 'notifiche':          return React.createElement(NotificheView, { notifiche: sharedNotifiche, setNotifiche: setSharedNotifiche, ruolo: user?.ruolo||"admin", appUser: user, lessons: sharedLessons, students: sharedStudents, richieste: sharedRichieste});
      case 'notifiche_settings': return React.createElement(NotificheSettingsView, { ruolo: user?.ruolo||"admin", onNavigate: setView });
      case 'reminders':   return React.createElement(RemindersView, { ruolo: user?.ruolo||"admin", onNavigate: setView });
      case 'sala_prove':  return React.createElement(SalaProveStandaloneView, { appUser: user, userRuolo: user?.ruolo||"band", lessons: sharedLessons, students: sharedStudents, docenti: sharedDocenti });
      case 'googleCalendar': return React.createElement(GoogleCalendarPageView, { userRuolo: user?.ruolo||"allievo", appUser: user });
      default: return null;
    }
  };

  // Logout con controllo notifiche non lette (include notifiche live calcolate in memoria)
  const handleLogout = async () => {
    const unreadDB   = (sharedNotifiche||[]).filter(n=>!n.letto).length;
    const unreadLive = window.__FM_NOTIF_COUNT__ || 0;
    const unread     = Math.max(unreadDB, unreadLive);
    if (unread > 0) {
      const ok = window.confirm(`Hai ${unread} notific${unread===1?'a':'he'} non lett${unread===1?'a':'e'}.\nVuoi leggerle prima di uscire?`);
      if (ok) { setView("notifiche"); return; }
    }
    try { if(window.FM_AUTH) await window.FM_AUTH.signOut(); } catch(e) {}
    setUser(null); setSharedRuolo("admin"); setView("dashboard");
    setSchermata("login"); setPanKey(p=>p+1);
    try{window.__currentUserName__=""; window.__currentUser__=null;}catch(e){}
    window.__FM_NOTIF_COUNT__ = 0;
  };

  // Esci senza fare signOut — la sessione rimane attiva per le notifiche PWA
  // La prossima apertura dell'app riprende automaticamente la sessione
  //
  // NOTA: su Android e iOS non esiste nessuna API web che permetta a una PWA
  // di chiudersi da sola (stessa restrizione delle app native — è il sistema
  // operativo a gestire la chiusura, non l'app stessa). Invece di fingere di
  // riuscirci, mostriamo le istruzioni corrette per la piattaforma e dopo
  // qualche secondo reindirizziamo comunque al sito.
  const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const handleEsciSenzaLogout = () => {
    window.__FM_ALLOW_EXIT__ = true; // sopprime il popup nativo "vuoi uscire dal sito?"
    setShowEsciMsg(true);
    setTimeout(() => {
      window.location.href = '/';
    }, IS_PWA ? 3500 : 1600);
  };

  return (
    React.createElement(React.Fragment, null
      , React.createElement('style', {__self: this, __source: {fileName: _jsxFileName, lineNumber: 10785}}, G)
      , React.createElement('style', {__self: this}, buildTemaCSS(temaAttivo))
      , temaAttivo === 'teen' && React.createElement('div', { id:"fm-sfondo-teen-layer", style: {
          position:"fixed", inset:0, zIndex:-1, display:"none",
          background: sfondoTeen && sfondoTeen.tipo==='immagine' ? `url(${sfondoTeen.valore}) center/cover no-repeat`
                    : sfondoTeen && sfondoTeen.tipo==='preset' ? (TEMA_SFONDO_PRESET.find(p=>p.id===sfondoTeen.valore)||{}).css
                    : sfondoTeen && sfondoTeen.tipo==='colore' ? sfondoTeen.valore
                    : TEMA_SFONDO_PRESET[0].css,
        }})
      , React.createElement('div', { style: {display:"flex",height:"100dvh",overflow:"hidden"}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10786}}
        , React.createElement(Sidebar, { current: view, setView: setView, user: user, onLogout: handleLogout, onEsciSenzaLogout: handleEsciSenzaLogout, settingsDrawerOpen: false, onSettingsOpen: ()=>{}, currentRuolo: sharedRuolo, onQuickAction: (action)=>setSharedQuickAction(action), config: sharedConfig, temaAttivo: temaAttivo, onApriRicerca: ()=>setRicercaGlobaleAperta(true), __self: this, __source: {fileName: _jsxFileName, lineNumber: 10787}})
        , React.createElement('div', { key: view + '|' + ((user && user.ruolo) || '') + '|' + ((user && user.allievoId) || ''), className: "main-scroll", style: {flex:1,overflow:"auto",background:temaAttivo==='teen'?'transparent':C.bg,animation:"fadeIn 0.25s ease",
          paddingBottom:"calc(env(safe-area-inset-bottom, 0px) + 4px)",minWidth:0}, __self: this, __source: {fileName: _jsxFileName, lineNumber: 10788}}
          /* ── Selettore allievo attivo (solo account collegati a più allievi) ── */
          , (_nAllieviCollegati > 1 || _doppioRuolo) && React.createElement('div', { style: {position:'sticky',top:0,zIndex:20,
              background:C.surface,borderBottom:`1px solid ${C.border}`,padding:'8px clamp(12px,3vw,24px)',
              display:'flex',alignItems:'center',gap:8,overflowX:'auto',whiteSpace:'nowrap'} }
            , React.createElement('span', {style:{fontSize:11,color:C.textMuted,letterSpacing:'.06em',textTransform:'uppercase',flexShrink:0}}, _doppioRuolo ? 'Profilo:' : 'Stai vedendo:')
            /* [FM-DOPPIO-RUOLO] pulsante modalità docente */
            , _doppioRuolo && (() => {
                const att = user.ruolo === 'docente';
                return React.createElement('button', { key: '__docente__', disabled: cambioAllievoInCorso, onClick: passaAModalitaDocente,
                  style: {flexShrink:0,padding:'6px 14px',borderRadius:16,cursor:cambioAllievoInCorso?'wait':'pointer',fontSize:13,
                    fontFamily:"'Open Sans',sans-serif",fontWeight:att?600:400,
                    border:`1.5px solid ${att?C.teal:C.border}`,background:att?C.tealBg:C.bg,color:att?C.teal:C.text} }, '🎓 Docente');
              })()
            , user.allieviIds.map((id, idx) => {
                const att = user.ruolo === 'allievo' && String(id) === String(user.allievoId);
                const nome = fmNomeAllievoCollegato(id, idx, user, mieiAllievi, sharedStudents);
                return React.createElement('button', { key: id, disabled: cambioAllievoInCorso, onClick: () => cambiaAllievoAttivo(id),
                  style: {flexShrink:0,padding:'6px 14px',borderRadius:16,cursor:cambioAllievoInCorso?'wait':'pointer',fontSize:13,
                    fontFamily:"'Open Sans',sans-serif",fontWeight:att?600:400,
                    border:`1.5px solid ${att?C.gold:C.border}`,background:att?C.goldBg:C.bg,color:att?C.gold:C.text} }, (_doppioRuolo ? '🎵 ' : '') + nome);
              })
            , cambioAllievoInCorso && React.createElement('span', {style:{fontSize:11,color:C.textDim}}, 'Caricamento…')
          )
          , renderCurrentView()
        )
      )
      /* ── Avviso nuovi messaggi: solo admin, in qualsiasi vista ── */
      , user && (user.ruolo||'admin')==='admin' && React.createElement(AvvisoMessaggiAdmin, {
          appUser: user, view: view, onApri: ()=>setView('messaggi'),
          suonoUrl: sharedConfig && sharedConfig.suonoMessaggiUrl,
        })
      , ricercaGlobaleAperta && React.createElement(GlobalSearchModal, {
          ruolo: user?.ruolo||"admin",
          onClose: ()=>setRicercaGlobaleAperta(false),
          onNavigate: (v, qa)=>{ setView(v); if (qa) setSharedQuickAction(qa); setRicercaGlobaleAperta(false); },
          students: sharedStudents, docenti: sharedDocenti, lessons: sharedLessons,
          entrate: sharedEntrate, spese: sharedSpese, utenti: sharedUtenti,
          manuali: sharedManuali, allegati: sharedAllegati, concerti: sharedConcerti,
          brani: sharedRepertorio,
        })
      /* ─── Global Modal Slot ───────────────────────────────────────────────────
         Renderizzato come fratello del div principale, FUORI da main-scroll.
         main-scroll ha animation:"fadeIn" che crea un compositing layer:
         i position:fixed dentro vengono trappola da esso. Qui siamo nel Fragment
         root, quindi position:fixed si aggancia al viewport come previsto.  */
      , globalModal

      /* Messaggio di saluto all'uscita — in PWA mostra anche le istruzioni per
         chiudere l'app (Android/iOS non lo permettono via script), in browser
         desktop/mobile è solo un saluto. Poi reindirizza comunque al sito. */
      , showEsciMsg && React.createElement('div', {style:{position:'fixed',inset:0,background:'rgba(0,0,0,.6)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:99999}}
          , React.createElement('div', {style:{background:C.surface,borderRadius:14,padding:28,maxWidth:360,width:'88%',textAlign:'center',boxShadow:'0 10px 40px rgba(0,0,0,.35)'}}
            , React.createElement('div',{style:{fontSize:32,marginBottom:12}}, '👋')
            , React.createElement('div',{style:{fontSize:15,fontWeight:700,color:C.text,fontFamily:"'Oswald',sans-serif",marginBottom:10}},
                IS_PWA ? 'Per chiudere l\'app' : 'A presto!')
            , IS_PWA && React.createElement('div',{style:{fontSize:13,color:C.textMuted,lineHeight:1.6,marginBottom:6}},
                isIOSDevice
                  ? 'Scorri verso l\'alto dal basso dello schermo (o premi due volte il tasto Home) e trascina Futuro Musica fuori dallo schermo.'
                  : 'Apri le app recenti (tasto quadrato o gesto di scorrimento) e scorri via Futuro Musica.'
              )
            , !IS_PWA && React.createElement('div',{style:{fontSize:13,color:C.textMuted,lineHeight:1.6,marginBottom:6}},
                'Grazie per aver usato Futuro Musica.'
              )
            , React.createElement('div',{style:{fontSize:11,color:C.textDim,marginTop:14}}, 'Nel frattempo ti reindirizziamo al sito...')
          )
        )
      /* Modal recupero scaduto — solo admin, position:fixed fuori da main-scroll */
      , recuperoScadutoModal && React.createElement(RecuperoScadutoModal, {
          lesson: recuperoScadutoModal.lesson,
          onExtend: recuperoScadutoModal.onExtend,
          onDismiss: () => setRecuperoScadutoModal(null),
          setLessons: setSharedLessons,
        })
      , cambioOraModal && React.createElement(CambioOraModal, {
          lesson: cambioOraModal.lesson,
          onSave: (updatedLesson) => {
            setSharedLessons(p => p.map(l => l.id === updatedLesson.id ? {...l, ...updatedLesson} : l));
            if (cambioOraModal.onSave) cambioOraModal.onSave(updatedLesson);
          },
          onDismiss: () => setCambioOraModal(null),
        })
      , adminRecuperoModal && React.createElement(AdminRecuperoModal, {
          lesson: adminRecuperoModal.lesson,
          setLessons: setSharedLessons,
          onDismiss: () => setAdminRecuperoModal(null),
        })
    )
  );
}


// ─── MODAL RECUPERO SCADUTO (solo admin) ──────────────────────────────────────
// ─── MODAL CAMBIO ORA ─────────────────────────────────────────────────────────
// Aperto quando si seleziona "Cambio ora" su una lezione ricorrente.
// Permette di modificare data e orario della lezione CORRENTE,
// mentre la prossima lezione ricorrente viene già creata dall'orario originale.
const CambioOraModal = ({ lesson, onSave, onDismiss }) => {
  useFMBackClose(onDismiss); // gesto/tasto indietro chiude
  const [nuovaData, setNuovaData] = useState(lesson.date || '');
  const [nuoraOra,  setNuovaOra]  = useState(lesson.hour || '');
  const [saving, setSaving] = useState(false);

  const dataOrig = lesson.date
    ? new Date(lesson.date+'T00:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})
    : '—';

  const handleSalva = async () => {
    if (!nuovaData || !nuoraOra) return;
    setSaving(true);
    const noteCambioOra = `CAMBIO ORA, LEZIONE DEL ${dataOrig}`;
    const nuoveNote = lesson.notes ? `${noteCambioOra}\n${lesson.notes}` : noteCambioOra;
    const sb = window.supabaseClient;
    let dbOk = true;
    if (sb) {
      const { error: coErr } = await sb.from('lezioni').update({
        data: nuovaData,
        ora:  nuoraOra + ':00',
        notes: nuoveNote,
      }).eq('id', lesson.id);
      if (coErr) { dbOk = false; console.warn('[FM] cambio ora: update lezione fallito', coErr.message); }
    }
    const updatedLesson = { ...lesson, date: nuovaData, hour: nuoraOra, notes: nuoveNote };
    onSave(updatedLesson);
    // GCAL-CAMBIO-ORA-FIX: il salvataggio presenza salta la sync GCal quando apre il
    // Cambio ora ("quello aggiorna dopo"), quindi è QUI che va aggiornato l'evento
    // con il nuovo giorno/orario. Si parte dalla versione più fresca della lezione
    // nello state condiviso (presenza/argomento appena salvati) e si applica lo spostamento.
    if (dbOk) {
      try {
        const cur = ((window.__FM_DATA__ && window.__FM_DATA__.lessons) || []).find(l => l.id === lesson.id) || lesson;
        const gcalPayload = { ...lesson, ...cur, date: nuovaData, hour: nuoraOra, notes: nuoveNote };
        const syncFn = (typeof gcalSyncLesson === 'function') ? gcalSyncLesson : window.gcalSyncLesson;
        if (typeof syncFn === 'function') syncFn('sync_one', gcalPayload);
        else console.warn('[FM][gcal] cambio ora: funzione di sync non disponibile');
      } catch (e) { console.warn('[FM][gcal] cambio ora: sync errore', e && e.message); }
    }
    setSaving(false);
    onDismiss();
  };

  return React.createElement(React.Fragment, null
    , React.createElement('div', {
        onClick: onDismiss,
        style:{position:'fixed',inset:0,zIndex:9998,background:'rgba(0,0,0,0.65)',backdropFilter:'blur(3px)'}
      })
    , React.createElement('div', {
        style:{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',
          zIndex:9999,background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,
          width:420,maxWidth:'calc(100vw - 32px)',boxShadow:'0 20px 60px rgba(0,0,0,0.4)',
          fontFamily:"'Open Sans',sans-serif"}
      }
      // Header viola
      , React.createElement('div', {style:{background:'rgba(139,92,246,0.08)',borderBottom:`1px solid rgba(139,92,246,0.25)`,borderRadius:'16px 16px 0 0',padding:'18px 24px',display:'flex',alignItems:'center',gap:12}}
        , React.createElement('div', {style:{width:36,height:36,borderRadius:10,background:'rgba(139,92,246,0.12)',border:'1px solid rgba(139,92,246,0.3)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}
          , React.createElement(Ic,{n:'clock',size:18,stroke:'#7c3aed'})
        )
        , React.createElement('div', null
          , React.createElement('div', {style:{fontSize:15,fontWeight:700,color:'#7c3aed'}}, '🔄 Cambio ora')
          , React.createElement('div', {style:{fontSize:12,color:C.textDim,marginTop:2}}, 'Modifica giorno/orario lezione corrente')
        )
      )
      // Body
      , React.createElement('div', {style:{padding:'20px 24px',display:'flex',flexDirection:'column',gap:16}}
        , React.createElement('div', {style:{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:'12px 16px'}}
          , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginBottom:2}}, 'Lezione originale')
          , React.createElement('div', {style:{fontSize:13,fontWeight:600}}, lesson.student || lesson.courseName || '—')
          , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginTop:2}},
              '📅 ', dataOrig, ' · 🕐 ', lesson.hour||'—')
        )
        , React.createElement('div', {style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}
          , React.createElement('div', null
            , React.createElement('label', {style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Nuovo giorno')
            , React.createElement('input', {
                type:'date', value:nuovaData,
                onChange:e=>setNuovaData(e.target.value),
                style:{width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${nuovaData?C.border:'rgba(139,92,246,0.5)'}`,borderRadius:8,color:C.text,fontSize:13,padding:'9px 12px',fontFamily:"'Open Sans',sans-serif"}
              })
          )
          , React.createElement('div', null
            , React.createElement('label', {style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Nuovo orario')
            , React.createElement('input', {
                type:'time', value:nuoraOra,
                onChange:e=>setNuovaOra(e.target.value),
                style:{width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${nuoraOra?C.border:'rgba(139,92,246,0.5)'}`,borderRadius:8,color:C.text,fontSize:13,padding:'9px 12px',fontFamily:"'Open Sans',sans-serif"}
              })
          )
        )
        , React.createElement('div', {style:{fontSize:12,color:C.textDim,background:'rgba(139,92,246,0.06)',border:'1px solid rgba(139,92,246,0.2)',borderRadius:8,padding:'10px 12px',lineHeight:1.5}}
          , '💡 La prossima lezione ricorrente viene già creata dall\'orario originale. Solo questa lezione verrà spostata.'
        )
        , React.createElement('div', {style:{display:'flex',gap:10,justifyContent:'flex-end'}}
          , React.createElement('button', {
              onClick: onDismiss,
              style:{padding:'9px 18px',borderRadius:8,border:`1px solid ${C.border}`,background:'none',color:C.textMuted,cursor:'pointer',fontSize:13,fontFamily:"'Open Sans',sans-serif"}
            }, 'Annulla')
          , React.createElement('button', {
              onClick: handleSalva,
              disabled: saving || !nuovaData || !nuoraOra,
              style:{padding:'9px 18px',borderRadius:8,border:'none',background:'#7c3aed',color:'#fff',
                cursor:(saving||!nuovaData||!nuoraOra)?'not-allowed':'pointer',
                fontSize:13,fontWeight:600,fontFamily:"'Open Sans',sans-serif",
                opacity:(saving||!nuovaData||!nuoraOra)?0.6:1}
            }, saving ? '⏳...' : '✓ Conferma cambio')
        )
      )
    )
  );
};

// ─── ADMIN RECUPERO MODAL ─────────────────────────────────────────────────────
// Permette all'admin di fissare una lezione di recupero direttamente,
// rispettando le disponibilità del docente senza richiedere la prenotazione dell'allievo.
const AdminRecuperoModal = ({ lesson, setLessons, onDismiss }) => {
  const [slots,     setSlots]     = useState([]);
  const [slotSel,   setSlotSel]   = useState(null);
  const [note,      setNote]      = useState('');
  const [saving,    setSaving]    = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(true);
  // [FM-SLOT-EXTRA] slot fuori dalla disponibilità del docente (data + ora a scelta)
  const [mostraExtra, setMostraExtra] = useState(false);
  const [extraData,   setExtraData]   = useState('');
  const [extraOra,    setExtraOra]    = useState('');

  // Calcola slot disponibili dalle disponibilità del docente
  React.useEffect(() => {
    const docName = (lesson.teacher || '').toLowerCase().trim();
    const allDocenti = window.__docenti__ || [];
    const docRecord = docName
      ? allDocenti.find(d => {
          const tk = (d.teacherKey||'').toLowerCase().trim();
          const nm = (d.nome||'').toLowerCase().trim();
          return tk===docName||nm===docName||tk.includes(docName)||docName.includes(tk)||nm.includes(docName)||docName.includes(nm);
        })
      : null;

    const rawDisp = docRecord?.disponibilitaRecuperi || [];
    const disp = typeof rawDisp === 'string'
      ? (() => { try { return JSON.parse(rawDisp); } catch(e){ return []; } })()
      : (Array.isArray(rawDisp) ? rawDisp : []);

    if (!disp.length) { setLoadingSlots(false); return; }

    const durataMin = lesson.durata || 45;
    const toMin = t => { const [h,m]=(t||'0:0').split(':'); return +h*60+(+m||0); };
    const toStr = m => String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');

    const oggi_s = new Date(); oggi_s.setHours(0,0,0,0);
    const domani  = new Date(oggi_s); domani.setDate(domani.getDate()+1);
    const maxData = new Date(oggi_s); maxData.setDate(maxData.getDate()+60);

    const giornoToIdx = { "domenica":0,"lunedi":1,"lunedì":1,"martedi":2,"martedì":2,"mercoledi":3,"mercoledì":3,"giovedi":4,"giovedì":4,"venerdi":5,"venerdì":5,"sabato":6 };

    const allLessons = window.__FM_DATA__?.lessons || [];
    // Le lezioni "Da recuperare" (o già recuperate altrove) liberano il loro orario
    const occupati = new Set(allLessons.filter(l => !(typeof fmLezioneLiberaSlot === 'function' && fmLezioneLiberaSlot(l))).map(l => l.date+'_'+(l.hour||'').slice(0,5)));

    // ── FIX DATA: usa date locali, NON toISOString() che usa UTC ──
    const toLocalDateStr = (d) => {
      const y = d.getFullYear();
      const m = String(d.getMonth()+1).padStart(2,'0');
      const dd = String(d.getDate()).padStart(2,'0');
      return `${y}-${m}-${dd}`;
    };

    const risultato = [];
    for (const slot of disp) {
      const dow = giornoToIdx[(slot.giorno||'').toLowerCase().trim()];
      if (dow === undefined) continue;
      const cursor = new Date(domani);
      while (cursor <= maxData) {
        if (cursor.getDay() === dow) {
          const dataStr = toLocalDateStr(cursor); // FIX: era cursor.toISOString().split('T')[0]
          let cur = toMin(slot.oraInizio);
          const end = toMin(slot.oraFine);
          while (cur + durataMin <= end) {
            const key = dataStr+'_'+toStr(cur);
            risultato.push({
              data: dataStr, giorno: slot.giorno,
              oraInizio: toStr(cur), oraFine: toStr(cur+durataMin),
              key, occupato: occupati.has(key),
            });
            cur += durataMin;
          }
        }
        cursor.setDate(cursor.getDate()+1);
      }
    }
    // Ordine cronologico (data, poi ora): il ciclo sopra genera gli slot per fascia settimanale
    // (tutti i lunedì, poi tutti i martedì…), che è l'ordine sbagliato per chi deve sceglierli.
    risultato.sort((a,b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    setSlots(risultato);
    setLoadingSlots(false);
  }, [lesson.id]);

  // ── [FM-SLOT-EXTRA] calcolo slot extra, validazione e conflitti ──
  const _durExtra = lesson.durata || 45;
  const _toStrE = x => String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0');
  const _nowE = new Date();
  const _oggiE = _nowE.getFullYear()+'-'+String(_nowE.getMonth()+1).padStart(2,'0')+'-'+String(_nowE.getDate()).padStart(2,'0');
  const _nowHM = String(_nowE.getHours()).padStart(2,'0')+':'+String(_nowE.getMinutes()).padStart(2,'0');
  const slotExtra = (extraData && /^\d{2}:\d{2}$/.test(extraOra)) ? (() => {
    const [yy,mm,dd] = extraData.split('-').map(Number);
    const ini = (+extraOra.slice(0,2))*60 + (+extraOra.slice(3,5));
    const GG = ['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
    return { data:extraData, giorno:GG[new Date(yy,mm-1,dd).getDay()], oraInizio:extraOra, oraFine:_toStrE(ini+_durExtra),
             key:'extra_'+extraData+'_'+extraOra, extra:true, _fine:ini+_durExtra };
  })() : null;
  const extraErr = !slotExtra ? ''
    : (slotExtra.data < _oggiE || (slotExtra.data === _oggiE && extraOra <= _nowHM)) ? 'La data/ora scelta è già passata.'
    : slotExtra._fine > 24*60 ? 'La lezione supera la mezzanotte: scegli un orario di inizio più presto.' : '';
  const conflittiExtra = (slotExtra && !extraErr)
    ? fmConflittiSlotExtra(window.__FM_DATA__?.lessons || [], lesson, slotExtra.data, slotExtra.oraInizio, _durExtra) : [];

  const handleConferma = async () => {
    if (!slotSel || saving) return;
    // [FM-SLOT-EXTRA] slot extra su un orario già impegnato: chiede conferma esplicita
    if (slotSel.extra && conflittiExtra.length > 0) {
      const elenco = conflittiExtra.map(c => '• ' + (c.lezione.hour||'').slice(0,5) + ' ' + (c.lezione.student || c.lezione.courseName || 'lezione') + ' (stesso ' + c.motivo + ')').join('\n');
      if (!window.confirm('Lo slot extra si sovrappone a:\n' + elenco + '\n\nConfermare comunque il recupero?')) return;
    }
    setSaving(true);
    const sb = window.supabaseClient;
    if (sb) {
      const nuovaId = uid();
      const MESI_N=['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
      const [oy,om,od] = (lesson.date||'').split('-');
      const dataOrigLabel = od && om ? `${od} ${MESI_N[+om-1]} ${oy}` : lesson.date;
      // Nota recupero nel campo NOTE, argomento libero per il docente
      const noteText = `🔄 Recupero del ${dataOrigLabel}` + (note ? ` — ${note}` : '');

      // tipo:'individuale' → la lezione entra nei conteggi normali come tutte le altre lezioni
      // topic con emoji 🔄 → badge visivo nell'elenco
      const nuovaLez = {
        ...lesson,
        id:              nuovaId,
        date:            slotSel.data,
        hour:            slotSel.oraInizio,
        attendance:      null,
        tipo:            'individuale',
        topic:           '',           // campo argomento libero per il docente
        notes:           noteText,     // nota recupero nel campo NOTE
        inRecupero:      false,
        recuperoScadenza:null,
        recurrence:      'Nessuna',
      };

      // 1. Inserisci la nuova lezione
      await sb.from('lezioni').insert({
        id: nuovaId, data: nuovaLez.date, ora: nuovaLez.hour+':00',
        student: nuovaLez.student, studente_id: nuovaLez.studentId||null,
        strumento: nuovaLez.instrument||nuovaLez.strumento||null,
        teacher: nuovaLez.teacher, room: nuovaLez.room||null,
        attendance: null,
        tipo: 'individuale',
        topic: null,       // argomento libero — il docente lo compilerà
        recurrence: 'Nessuna', notes: noteText,  // nota recupero nel campo NOTE
        in_recupero: false, recupero_scadenza: null,
        durata: nuovaLez.durata||45,
        corso_id: nuovaLez.courseId||null, corso_nome: nuovaLez.courseName||null,
        contact_name: nuovaLez.contactName||null, phone: nuovaLez.phone||null,
        nuovo_iscritto: nuovaLez.nuovoIscritto||false,
      });

      // 2. Segna la lezione ORIGINALE come "recuperata" → esce dalla lista "lezioni in recupero"
      //    FIX bug 1: era 'in_recupero'/true → restava nella lista. Ora 'recuperata'/false → sparisce
      await sb.from('lezioni').update({
        attendance:        'recuperata',
        in_recupero:       false,
        recupero_scadenza: null,
        notes_recupero:    `Recuperata il ${slotSel.data} ore ${slotSel.oraInizio}`,
      }).eq('id', lesson.id);

      // 3. Crea record in richieste_recupero con stato='completata'
      const allievoId = lesson.studentId || lesson.studente_id || null;
      await sb.from('richieste_recupero').insert({
        allievo_id:     allievoId ? String(allievoId) : null,
        allievo_nome:   lesson.student || '',
        docente:        lesson.teacher || '',
        data_preferita: slotSel.data,
        ora_recupero:   slotSel.oraInizio,
        note:           noteText,
        stato:          'completata',
        lezioni_ids:    JSON.stringify([lesson.id]),
        created_at:     new Date().toISOString(),
      });

      // 4. Notifica all'allievo
      if (allievoId) {
        const [dy,dm,dd2] = slotSel.data.split('-');
        const dataLabel = `${dd2} ${MESI_N[+dm-1]} ${dy}`;
        await sb.from('notifiche').insert({
          destinatario_ruolo: 'allievo',
          destinatario_id:    String(allievoId),
          destinatario_nome:  lesson.student||'',
          tipo:               'recupero_ufficiale',
          titolo:             '✅ Recupero confermato ufficialmente',
          messaggio:          `Il tuo recupero è stato fissato per ${dataLabel} ore ${slotSel.oraInizio}.` + (note ? ' Nota: '+note : ''),
          letto:              false,
          created_at:         new Date().toISOString(),
        });
      }

      // 5. Aggiorna lo state React:
      //    - aggiunge la nuova lezione
      //    - segna la lezione originale come "recuperata" (esce dalla lista recuperi)
      setLessons(p => [...p, nuovaLez].map(l =>
        l.id===lesson.id
          ? {...l, attendance:'recuperata', inRecupero:false, recuperoScadenza:null}
          : l
      ));
    }
    setSaving(false);
    onDismiss();
  };

  const MESI_L = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
  const fmtData = d => {
    if (!d) return '—';
    const [y,m,dd] = d.split('-');
    return `${dd} ${MESI_L[+m-1]} ${y}`;
  };

  // Raggruppa slot per settimana
  const slotLiberi = slots.filter(s => !s.occupato);
  const settimane = fmRaggruppaSlotPerSettimana(slotLiberi);
  const _oggiLun = (() => { const t=new Date(); t.setHours(0,0,0,0); t.setDate(t.getDate()-((t.getDay()+6)%7));
    return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0'); })();
  const _prossLun = (() => { const [y,m,d]=_oggiLun.split('-').map(Number); const t=new Date(y,m-1,d+7);
    return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0'); })();
  const fmtGM = iso => { const [,m,d]=iso.split('-').map(Number); return d+' '+MESI_L[m-1]; };
  const oggi = new Date().toISOString().split('T')[0];

  return React.createElement(React.Fragment, null
    , React.createElement('div', { onClick:onDismiss, style:{position:'fixed',inset:0,zIndex:9998,background:'rgba(0,0,0,.65)',backdropFilter:'blur(3px)'} })
    , React.createElement('div', { style:{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',zIndex:9999,background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,width:520,maxWidth:'calc(100vw - 32px)',maxHeight:'85vh',display:'flex',flexDirection:'column',boxShadow:'0 20px 60px rgba(0,0,0,.4)',fontFamily:"'Open Sans',sans-serif"} }
      // Header
      , React.createElement('div', {style:{padding:'18px 24px',borderBottom:`1px solid ${C.border}`,display:'flex',alignItems:'center',gap:12,flexShrink:0}}
        , React.createElement('div', {style:{width:36,height:36,borderRadius:10,background:C.tealBg,border:`1px solid ${C.tealBorder}`,display:'flex',alignItems:'center',justifyContent:'center'}}
          , React.createElement(Ic,{n:'calendar',size:18,stroke:C.teal}))
        , React.createElement('div', null
          , React.createElement('div', {style:{fontSize:15,fontWeight:700,color:C.teal}}, '📅 Fissa recupero')
          , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginTop:2}}, (lesson.student||lesson.courseName||'—')+' · lezione del '+fmtData(lesson.date))
        )
        , React.createElement('button', {onClick:onDismiss,style:{marginLeft:'auto',background:'none',border:'none',cursor:'pointer',color:C.textMuted,fontSize:20}},'×')
      )
      // Body scrollabile
      , React.createElement('div', {style:{flex:1,overflow:'auto',padding:'18px 24px',display:'flex',flexDirection:'column',gap:16}}
        , loadingSlots
          ? React.createElement('div',{style:{textAlign:'center',padding:32,color:C.textDim}},'⏳ Caricamento disponibilità...')
          : slotLiberi.length === 0
          ? React.createElement('div',{style:{padding:20,background:`${C.gold}08`,border:`1px solid ${C.goldDim}`,borderRadius:10,fontSize:13,color:C.textMuted,lineHeight:1.6}}
              , '⚠️ Nessuno slot disponibile nei prossimi 60 giorni (puoi comunque inserire uno slot extra qui sotto). '
              , React.createElement('br',null)
              , 'Verifica che il docente ', React.createElement('strong',null,lesson.teacher||'—'), ' abbia configurato le disponibilità recuperi nel suo profilo (Docenti → Impostazioni).'
            )
          : React.createElement(React.Fragment, null
              , React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:4}}, `${slotLiberi.length} slot disponibili dalla disponibilità del docente · prossimi 60 giorni`)
              , React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:6}}
                , settimane.map(w => React.createElement('div', {key:w.lunedi, style:{display:'flex',flexDirection:'column',gap:6,marginBottom:10}}
                  , React.createElement('div', {style:{fontSize:11,fontWeight:700,color:C.teal,textTransform:'uppercase',letterSpacing:'0.07em',padding:'6px 2px',borderBottom:`1px solid ${C.border}`,marginTop:4}}
                      , `Settimana dal ${fmtGM(w.lunedi)} al ${fmtGM(w.domenica)}`
                      , w.lunedi===_oggiLun ? ' · questa settimana' : w.lunedi===_prossLun ? ' · prossima settimana' : ''
                      , React.createElement('span',{style:{fontWeight:400,color:C.textDim,textTransform:'none',letterSpacing:0}}, ` · ${w.slots.length} slot`)
                    )
                  , w.slots.map(s => {
                    const isSel = slotSel?.key === s.key;
                    return React.createElement('button', {key:s.key,
                        onClick:()=>setSlotSel(s),
                        style:{padding:'10px 14px',borderRadius:10,border:`2px solid ${isSel?C.teal:C.border}`,background:isSel?C.tealBg:C.bg,
                          cursor:'pointer',display:'flex',alignItems:'center',gap:12,textAlign:'left',fontFamily:"'Open Sans',sans-serif",transition:'all .12s'}}
                      , React.createElement('div', {style:{width:36,height:36,borderRadius:8,background:isSel?C.teal:C.surface,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',flexShrink:0}}
                          , React.createElement('div',{style:{fontSize:11,fontWeight:700,color:isSel?'#fff':C.text,lineHeight:1}}, s.data.split('-')[2])
                          , React.createElement('div',{style:{fontSize:9,color:isSel?'rgba(255,255,255,.8)':C.textDim,textTransform:'uppercase'}}, MESI_L[+s.data.split('-')[1]-1])
                        )
                      , React.createElement('div',{style:{flex:1}}
                          , React.createElement('div',{style:{fontSize:13,fontWeight:600,color:isSel?C.teal:C.text}}, fmtData(s.data) + ' · ' + s.giorno)
                          , React.createElement('div',{style:{fontSize:12,color:C.textMuted}}, '🕐 ', s.oraInizio, ' → ', s.oraFine)
                        )
                      , isSel && React.createElement(Ic,{n:'check',size:16,stroke:C.teal})
                    );
                  })))
              )
            )
        /* [FM-SLOT-EXTRA] Slot extra rispetto alle disponibilità indicate dal docente */
        , React.createElement('div', {style:{border:`1px dashed ${slotSel&&slotSel.extra?C.teal:C.border}`,borderRadius:10,padding:'12px 14px',background:slotSel&&slotSel.extra?C.tealBg:'transparent'}}
          , React.createElement('button', {type:'button',onClick:()=>setMostraExtra(v=>!v),style:{background:'none',border:'none',cursor:'pointer',padding:0,color:C.teal,fontSize:13,fontWeight:600,fontFamily:"'Open Sans',sans-serif",textAlign:'left'}}
              , (mostraExtra?'▾ ':'▸ ') + '➕ Slot extra — fuori dalla disponibilità del docente')
          , mostraExtra && React.createElement('div', {style:{marginTop:10,display:'flex',flexDirection:'column',gap:10}}
            , React.createElement('div', {style:{display:'flex',gap:10,flexWrap:'wrap'}}
              , React.createElement('div', {style:{flex:1,minWidth:140}}
                , React.createElement('label', {style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:4}}, 'Data')
                , React.createElement('input', {type:'date',min:_oggiE,value:extraData,onChange:e=>{ setExtraData(e.target.value); if(slotSel&&slotSel.extra) setSlotSel(null); },
                    style:{width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'8px 10px',fontFamily:"'Open Sans',sans-serif"}}))
              , React.createElement('div', {style:{flex:1,minWidth:110}}
                , React.createElement('label', {style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:4}}, 'Ora inizio')
                , React.createElement('input', {type:'time',step:300,value:extraOra,onChange:e=>{ setExtraOra(e.target.value); if(slotSel&&slotSel.extra) setSlotSel(null); },
                    style:{width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'8px 10px',fontFamily:"'Open Sans',sans-serif"}}))
            )
            , slotExtra && !extraErr && React.createElement('div', {style:{fontSize:12,color:C.textMuted}}, fmtData(slotExtra.data)+' · '+slotExtra.giorno+' · 🕐 '+slotExtra.oraInizio+' → '+slotExtra.oraFine+' ('+_durExtra+' min)')
            , extraErr && React.createElement('div', {style:{padding:'7px 10px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red}}, extraErr)
            , conflittiExtra.length>0 && React.createElement('div', {style:{padding:'8px 10px',borderRadius:8,background:'rgba(245,158,11,0.1)',border:'1px solid rgba(245,158,11,0.4)',fontSize:12,color:C.text,lineHeight:1.5}}
              , React.createElement('strong', null, '⚠️ Sovrapposizione: ')
              , conflittiExtra.map((c,i)=>React.createElement('div',{key:i},'• '+(c.lezione.hour||'').slice(0,5)+' '+(c.lezione.student||c.lezione.courseName||'lezione')+' (stesso '+c.motivo+')'))
              , React.createElement('div',{style:{color:C.textMuted,marginTop:3}},'Puoi confermare comunque: ti verrà chiesta una conferma.')
            )
            , slotExtra && !extraErr && React.createElement('button', {type:'button',onClick:()=>setSlotSel(slotExtra),
                style:{alignSelf:'flex-start',padding:'8px 14px',borderRadius:8,border:`2px solid ${C.teal}`,background:slotSel&&slotSel.key===slotExtra.key?C.teal:'transparent',color:slotSel&&slotSel.key===slotExtra.key?'#fff':C.teal,cursor:'pointer',fontSize:12,fontWeight:600,fontFamily:"'Open Sans',sans-serif"}}
                , slotSel&&slotSel.key===slotExtra.key ? '✓ Slot extra selezionato' : 'Usa questo slot extra')
          )
        )
        // Note
        , React.createElement('div', null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}},'Note (opzionale)')
          , React.createElement('textarea',{value:note,rows:2,onChange:e=>setNote(e.target.value),placeholder:'Es. Recupero concordato telefonicamente',
              style:{width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'9px 12px',fontFamily:"'Open Sans',sans-serif",resize:'none'}})
        )
      )
      // Footer
      , React.createElement('div', {style:{padding:'14px 24px',borderTop:`1px solid ${C.border}`,display:'flex',gap:10,justifyContent:'flex-end',flexShrink:0}}
        , React.createElement('button',{onClick:onDismiss,style:{padding:'9px 18px',borderRadius:8,border:`1px solid ${C.border}`,background:'none',color:C.textMuted,cursor:'pointer',fontSize:13,fontFamily:"'Open Sans',sans-serif"}},'Annulla')
        , React.createElement('button',{onClick:handleConferma,disabled:!slotSel||saving,style:{padding:'9px 18px',borderRadius:8,border:'none',background:slotSel?C.teal:C.surface,color:slotSel?'#fff':C.textMuted,cursor:(!slotSel||saving)?'not-allowed':'pointer',fontSize:13,fontWeight:600,fontFamily:"'Open Sans',sans-serif",opacity:saving?.7:1}}
          , saving?'⏳ Salvo...':'✓ Conferma recupero')
      )
    )
  );
};

// Raggruppa gli slot (già con .data 'YYYY-MM-DD') per settimana lunedì→domenica, in ordine
// cronologico. Ritorna [{lunedi:'YYYY-MM-DD', domenica:'YYYY-MM-DD', slots:[...]}].
function fmRaggruppaSlotPerSettimana(slots) {
  const pad = n => String(n).padStart(2,'0');
  const ymd = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const ordinati = [...(slots||[])].sort((a,b) => (a.data+'_'+a.oraInizio) < (b.data+'_'+b.oraInizio) ? -1 : 1);
  const map = new Map();
  ordinati.forEach(s => {
    const [y,m,dd] = s.data.split('-').map(Number);
    const d = new Date(y, m-1, dd);
    const lun = new Date(y, m-1, dd - ((d.getDay()+6)%7));   // lunedì della settimana
    const dom = new Date(lun.getFullYear(), lun.getMonth(), lun.getDate()+6);
    const k = ymd(lun);
    if (!map.has(k)) map.set(k, { lunedi:k, domenica:ymd(dom), slots:[] });
    map.get(k).slots.push(s);
  });
  return Array.from(map.values());
}

// ── [FM-PROROGA-RECUPERO] / [FM-SLOT-EXTRA] helper puri (testabili) ──
// Fine del mese SUCCESSIVO a quello della scadenza attuale (es. scadenza 31/10 → 30/11, anche se oggi è già il 02/11).
// Senza scadenza si parte da oggi. Il risultato non è mai nel passato. Ritorna 'YYYY-MM-DD'.
function fmFineMeseSuccessivo(scadenzaISO, oggi) {
  const o = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
  let base = o;
  if (scadenzaISO) {
    const p = String(scadenzaISO).split('-').map(Number);
    base = new Date(p[0], p[1]-1, p[2]);
  }
  let f = new Date(base.getFullYear(), base.getMonth()+2, 0);
  while (f < o) f = new Date(f.getFullYear(), f.getMonth()+2, 0);
  return f.getFullYear()+'-'+String(f.getMonth()+1).padStart(2,'0')+'-'+String(f.getDate()).padStart(2,'0');
}
// Lezioni che si sovrappongono a uno slot extra (stesso docente OPPURE stesso allievo).
// Le lezioni "da recuperare" liberano il loro orario (fmLezioneLiberaSlot). Ritorna [{lezione, motivo}].
function fmConflittiSlotExtra(lessons, lesson, data, oraInizio, durataMin) {
  const tMin = t => { const p = String(t||'0:0').split(':'); return (+p[0]||0)*60 + (+p[1]||0); };
  const ini = tMin(oraInizio), fine = ini + durataMin;
  const doc = String(lesson.teacher||'').toLowerCase().trim();
  const out = [];
  (lessons||[]).forEach(l => {
    if (!l || l.id === lesson.id || l.date !== data || !l.hour) return;
    if (typeof fmLezioneLiberaSlot === 'function' && fmLezioneLiberaSlot(l)) return;
    const stessoDoc = !!doc && String(l.teacher||'').toLowerCase().trim() === doc;
    const stessoAll = lesson.studentId ? String(l.studentId) === String(lesson.studentId) : (!!lesson.student && l.student === lesson.student);
    if (!stessoDoc && !stessoAll) return;
    const li = tMin(l.hour), lf = li + (l.durata || 45);
    if (ini < lf && li < fine) out.push({ lezione:l, motivo: stessoDoc ? 'docente' : 'allievo' });
  });
  return out;
}

const RecuperoScadutoModal = ({ lesson, onExtend, onDismiss, setLessons }) => {
  // [FM-PROROGA-RECUPERO] Proroga del termine di recupero (default: fine del mese successivo) con motivo
  // facoltativo (es. causa di forza maggiore). Usabile sia a recupero scaduto sia PRIMA della scadenza.
  const [nuovaScadenza, setNuovaScadenza] = useState('');
  const [motivo, setMotivo]   = useState('');
  const [saving, setSaving]   = useState(false);
  const [errore, setErrore]   = useState('');

  const oggi = new Date();
  const oggiStr = oggi.getFullYear()+'-'+String(oggi.getMonth()+1).padStart(2,'0')+'-'+String(oggi.getDate()).padStart(2,'0');
  const fineMeseSucc = fmFineMeseSuccessivo(lesson.recuperoScadenza, oggi);
  const scadFinale = nuovaScadenza || fineMeseSucc;   // FIX: prima il default mostrato nel campo non veniva salvato
  const scaduto = !!lesson.recuperoScadenza && lesson.recuperoScadenza < oggiStr;
  const fmtIt = iso => iso ? String(iso).split('-').reverse().join('/') : '—';

  const handleEstendi = async () => {
    if (saving) return;
    if (!scadFinale || scadFinale < oggiStr) { setErrore('La nuova scadenza non può essere nel passato.'); return; }
    setSaving(true); setErrore('');
    const sb = window.supabaseClient;
    const nota = 'Recupero prorogato al ' + fmtIt(scadFinale) + (motivo.trim() ? ' — ' + motivo.trim() : '');
    if (sb) {
      const patch = { in_recupero:true, recupero_scadenza:scadFinale, attendance:null, notes_recupero:nota };
      let { error } = await sb.from('lezioni').update(patch).eq('id', lesson.id);
      if (error && /notes_recupero/i.test(error.message||'')) { delete patch.notes_recupero; ({ error } = await sb.from('lezioni').update(patch).eq('id', lesson.id)); }
      if (error) { setErrore('Errore nel salvataggio: ' + error.message); setSaving(false); return; }
      // Avvisa l'allievo (stessa struttura/tipo delle altre notifiche di recupero)
      const allievoId = lesson.studentId || lesson.studente_id || null;
      if (allievoId) {
        try {
          await sb.from('notifiche').insert({
            destinatario_ruolo:'allievo', destinatario_id:String(allievoId), destinatario_nome:lesson.student||'',
            tipo:'recupero_ufficiale', titolo:'⏰ Termine di recupero prorogato',
            messaggio:'Il termine per recuperare la lezione del ' + fmtIt(lesson.date) + ' è stato prorogato al ' + fmtIt(scadFinale) + '.',
            letto:false, created_at:new Date().toISOString(),
          });
        } catch(e) {}
      }
      const agg = l => l.id === lesson.id ? {...l, inRecupero:true, recuperoScadenza:scadFinale, attendance:'', notesRecupero:nota} : l;
      setLessons(p => p.map(agg));
      if (window.__FM_UPDATE_PREV__) {
        const all = (window.__FM_DATA__?.lessons || []);
        window.__FM_UPDATE_PREV__({ lessons: all.map(agg) });
      }
    }
    setSaving(false);
    onDismiss();
    if (onExtend) onExtend();
  };

  const dataLez = lesson.date
    ? new Date(lesson.date+'T00:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})
    : '—';
  const scadenza = lesson.recuperoScadenza
    ? new Date(lesson.recuperoScadenza+'T00:00:00').toLocaleDateString('it-IT',{day:'2-digit',month:'long',year:'numeric'})
    : '—';
  const inpS = {width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'10px 14px',fontFamily:"'Open Sans',sans-serif"};
  const lblS = {fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6};

  return React.createElement(React.Fragment, null
    , React.createElement('div', { onClick: onDismiss, style:{position:'fixed',inset:0,zIndex:9998,background:'rgba(0,0,0,0.65)',backdropFilter:'blur(3px)'} })
    , React.createElement('div', {
        style:{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',
          zIndex:9999,background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,
          width:460,maxWidth:'calc(100vw - 32px)',maxHeight:'calc(100vh - 32px)',overflow:'auto',boxShadow:'0 20px 60px rgba(0,0,0,0.4)',
          fontFamily:"'Open Sans',sans-serif"}
      }
      , React.createElement('div', {style:{background:scaduto?'rgba(220,38,38,0.08)':'rgba(245,158,11,0.08)',borderBottom:`1px solid ${scaduto?C.redBorder:'rgba(245,158,11,0.35)'}`,borderRadius:'16px 16px 0 0',padding:'18px 24px',display:'flex',alignItems:'center',gap:12}}
        , React.createElement('div', {style:{width:36,height:36,borderRadius:10,background:scaduto?C.redBg:'rgba(245,158,11,0.12)',border:`1px solid ${scaduto?C.redBorder:'rgba(245,158,11,0.35)'}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}
          , React.createElement(Ic, {n:scaduto?'alert':'clock',size:18,stroke:scaduto?C.red:'#f59e0b'})
        )
        , React.createElement('div', null
          , React.createElement('div', {style:{fontSize:15,fontWeight:700,color:scaduto?C.red:'#f59e0b'}}, scaduto ? '⏰ Recupero scaduto' : '⏰ Proroga recupero')
          , React.createElement('div', {style:{fontSize:12,color:C.textDim,marginTop:2}}, scaduto ? 'Termine di recupero superato' : 'Sposta il termine di recupero')
        )
      )
      , React.createElement('div', {style:{padding:'20px 24px',display:'flex',flexDirection:'column',gap:14}}
        , React.createElement('div', {style:{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:'14px 16px'}}
          , React.createElement('div', {style:{fontSize:13,fontWeight:600,marginBottom:4}}, lesson.student || lesson.courseName || '—')
          , React.createElement('div', {style:{fontSize:12,color:C.textMuted}}, '📅 ', dataLez, ' · 🕐 ', lesson.hour||'—')
          , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginTop:4}}, '👨‍🏫 ', lesson.teacher||'—')
          , React.createElement('div', {style:{fontSize:12,color:scaduto?C.red:'#f59e0b',marginTop:6,fontWeight:600}}, scaduto ? '⚠️ Scadenza: ' : '⏳ Scade il: ', scadenza)
        )
        , scaduto && React.createElement('div', {style:{fontSize:13,color:C.text,lineHeight:1.5}}
          , 'Se non prorogata, la lezione verrà automaticamente segnata come ', React.createElement('strong',null,'ASSENTE'),
            ' così da essere retribuita al docente.'
          )
        , React.createElement('div', null
          , React.createElement('label', {style:lblS}, 'Nuova scadenza recupero')
          , React.createElement('input', { type:'date', min:oggiStr, value:scadFinale, onChange:e=>setNuovaScadenza(e.target.value), style:inpS })
          , React.createElement('div', {style:{fontSize:11,color:C.textDim,marginTop:5}}, 'Proposta: fine del mese successivo (', fmtIt(fineMeseSucc), ')')
        )
        , React.createElement('div', null
          , React.createElement('label', {style:lblS}, 'Motivo (facoltativo)')
          , React.createElement('textarea', { rows:2, value:motivo, onChange:e=>setMotivo(e.target.value), placeholder:'Es. Causa di forza maggiore: l\'allievo non ha potuto recuperare', style:{...inpS,resize:'none'} })
        )
        , errore && React.createElement('div', {style:{padding:'8px 12px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red}}, errore)
        , React.createElement('div', {style:{display:'flex',gap:10,justifyContent:'flex-end'}}
          , React.createElement('button', {
              onClick: onDismiss,
              style:{padding:'9px 18px',borderRadius:8,border:`1px solid ${C.border}`,background:'none',color:C.textMuted,cursor:'pointer',fontSize:13,fontFamily:"'Open Sans',sans-serif"}
            }, scaduto ? 'Lascia come assente' : 'Annulla')
          , React.createElement('button', {
              onClick: handleEstendi,
              disabled: saving,
              style:{padding:'9px 18px',borderRadius:8,border:'none',background:C.gold,color:'#fff',cursor:saving?'wait':'pointer',fontSize:13,fontWeight:600,fontFamily:"'Open Sans',sans-serif"}
            }, saving ? '⏳...' : '✓ Proroga recupero')
        )
      )
    )
  );
};

// ─── NOTIFICHE VIEW ────────────────────────────────────────────────────────────
// ─── REMINDERS VIEW ───────────────────────────────────────────────────────────
const SUPABASE_URL_WA  = 'https://ocsxrjommtrjelnbihfr.supabase.co';
// NOTA SICUREZZA: la service_role/secret key NON deve mai comparire nel codice
// client-side. Lo snippet SQL sottostante usa un placeholder: l'amministratore
// deve incollare la propria secret key (Settings > API Keys, tab "API Keys")
// direttamente nell'SQL Editor di Supabase al momento dell'esecuzione.

const REMINDER_DEFAULTS = [
  { id:'individuale', label:'Lezioni individuali', icon:'user',     dest:'allievo',  oraDefault:'09:00', giornoDefault:'daily',   desc:'Reminder lezione individuale del giorno seguente' },
  { id:'collettivo',  label:'Lezioni collettive',  icon:'users',    dest:'allievo',  oraDefault:'09:00', giornoDefault:'daily',   desc:'Reminder lezione collettiva del giorno seguente' },
  { id:'docente',     label:'Calendario docenti',  icon:'calendar', dest:'docente',  oraDefault:'08:00', giornoDefault:'daily',   desc:'Riepilogo lezioni del giorno per il docente' },
  { id:'pagamento',   label:'Pagamento mensile',   icon:'euro',     dest:'allievo',  oraDefault:'09:00', giornoDefault:'monthly', desc:'Promemoria quota mensile non ancora pagata' },
  { id:'recupero',    label:'Recuperi in scadenza',icon:'clock',    dest:'allievo',  oraDefault:'09:00', giornoDefault:'daily',   desc:'Avviso recupero che scade entro 3 giorni' },
];

// Wizard per creare un nuovo reminder
const ReminderWizard = ({ onClose, onSave }) => {
  useFMBackClose(onClose); // gesto/tasto indietro chiude
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    id: '', label: '', desc: '', dest: 'allievo', orario: '09:00',
    giorno: 'daily', giornoMese: '1', attivo: true,
    template: 'Ciao {{nome}}, ti ricordiamo che domani {{data}} alle {{ora}} hai lezione di {{strumento}} con {{docente}}.',
  });
  const set = (k,v) => setForm(p=>({...p,[k]:v}));

  const steps = ['Tipo', 'Schedule', 'Template', 'Riepilogo'];

  return React.createElement(React.Fragment,null
    , React.createElement('div',{onClick:onClose,style:{position:'fixed',inset:0,zIndex:9998,background:'rgba(0,0,0,0.65)',backdropFilter:'blur(3px)'}})
    , React.createElement('div',{style:{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',
        zIndex:9999,background:C.surface,border:`1px solid ${C.border}`,borderRadius:18,
        width:560,maxWidth:'calc(100vw - 32px)',maxHeight:'85vh',overflow:'auto',
        boxShadow:'0 20px 60px rgba(0,0,0,0.4)',fontFamily:"'Open Sans',sans-serif"}}

      // Header wizard
      , React.createElement('div',{style:{padding:'20px 24px',borderBottom:`1px solid ${C.border}`,background:'rgba(37,211,102,0.06)'}}
        , React.createElement('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}
          , React.createElement('div',{style:{fontSize:16,fontWeight:700,color:'#25d366'}}, '🧙 Wizard nuovo reminder')
          , React.createElement('button',{onClick:onClose,style:{background:'none',border:'none',cursor:'pointer',fontSize:20,color:C.textMuted}}, '×')
        )
        // Progress bar
        , React.createElement('div',{style:{display:'flex',gap:6}}
          , steps.map((s,i) => React.createElement('div',{key:s,style:{flex:1}}
              , React.createElement('div',{style:{height:4,borderRadius:2,background:i+1<=step?'#25d366':C.border,transition:'all .2s'}})
              , React.createElement('div',{style:{fontSize:10,color:i+1<=step?'#25d366':C.textDim,marginTop:4,textAlign:'center'}}, s)
            ))
        )
      )

      , React.createElement('div',{style:{padding:'24px'}}

        // Step 1: Tipo
        , step===1 && React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:14}}
          , React.createElement('div',{style:{fontSize:13,fontWeight:600,marginBottom:4}}, '1. Identifica il reminder')
          , React.createElement('div',null
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'ID univoco (snake_case, es. lezione_sabato)')
            , React.createElement('input',{value:form.id,onChange:e=>set('id',e.target.value.replace(/[^a-z0-9_]/g,'')),
                placeholder:'es. lezione_sabato',
                style:{width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'10px 14px',fontFamily:"'Open Sans',sans-serif"}})
            , React.createElement('div',{style:{fontSize:11,color:C.textDim,marginTop:4}}, 'Verrà usato come ?tipo=ID nella Edge Function')
          )
          , React.createElement('div',null
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Nome visualizzato')
            , React.createElement('input',{value:form.label,onChange:e=>set('label',e.target.value),
                placeholder:'es. Lezioni del sabato',
                style:{width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'10px 14px',fontFamily:"'Open Sans',sans-serif"}})
          )
          , React.createElement('div',null
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Descrizione')
            , React.createElement('input',{value:form.desc,onChange:e=>set('desc',e.target.value),
                placeholder:'Breve descrizione dello scopo',
                style:{width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'10px 14px',fontFamily:"'Open Sans',sans-serif"}})
          )
          , React.createElement('div',null
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Destinatario')
            , React.createElement('div',{style:{display:'flex',gap:8}}
              , ['allievo','docente','entrambi'].map(d => React.createElement('button',{key:d,
                    onClick:()=>set('dest',d),
                    style:{flex:1,padding:'10px',borderRadius:8,border:`2px solid ${form.dest===d?'#25d366':C.border}`,
                      background:form.dest===d?'rgba(37,211,102,0.1)':'none',color:form.dest===d?'#16a34a':C.textMuted,
                      cursor:'pointer',fontSize:12,fontWeight:form.dest===d?700:400,fontFamily:"'Open Sans',sans-serif",textTransform:'capitalize'}}
                  , d))
            )
          )
        )

        // Step 2: Schedule
        , step===2 && React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:14}}
          , React.createElement('div',{style:{fontSize:13,fontWeight:600,marginBottom:4}}, '2. Imposta la frequenza')
          , React.createElement('div',null
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Frequenza')
            , React.createElement('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8}}
              , [{id:'daily',label:'🔄 Ogni giorno'},{id:'weekly',label:'📅 Ogni settimana'},{id:'monthly',label:'📆 1° del mese'}].map(f =>
                  React.createElement('button',{key:f.id,onClick:()=>set('giorno',f.id),
                      style:{padding:'12px 8px',borderRadius:10,border:`2px solid ${form.giorno===f.id?'#25d366':C.border}`,
                        background:form.giorno===f.id?'rgba(37,211,102,0.1)':'none',cursor:'pointer',fontSize:12,
                        fontWeight:form.giorno===f.id?700:400,color:form.giorno===f.id?'#16a34a':C.textMuted,fontFamily:"'Open Sans',sans-serif"}}
                    , f.label))
            )
          )
          , form.giorno==='weekly' && React.createElement('div',null
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Giorno della settimana')
            , React.createElement('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}}
              , ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].map((g,i) =>
                  React.createElement('button',{key:g,onClick:()=>set('giornoSett',i+1),
                      style:{padding:'8px 12px',borderRadius:8,border:`2px solid ${form.giornoSett===i+1?'#25d366':C.border}`,
                        background:form.giornoSett===i+1?'rgba(37,211,102,0.1)':'none',cursor:'pointer',fontSize:12,
                        fontWeight:form.giornoSett===i+1?700:400,color:form.giornoSett===i+1?'#16a34a':C.textMuted,fontFamily:"'Open Sans',sans-serif"}}
                    , g))
            )
          )
          , form.giorno==='monthly' && React.createElement('div',null
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Giorno del mese (1-28)')
            , React.createElement('input',{type:'number',min:1,max:28,value:form.giornoMese,onChange:e=>set('giornoMese',e.target.value),
                style:{width:80,background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'9px 12px',fontFamily:"'Open Sans',sans-serif"}})
          )
          , React.createElement('div',null
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Orario di invio')
            , React.createElement('input',{type:'time',value:form.orario,onChange:e=>set('orario',e.target.value),
                style:{width:120,background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'9px 12px',fontFamily:"'Open Sans',sans-serif"}})
          )
          // Anteprima cron
          , React.createElement('div',{style:{padding:'12px 16px',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8}}
            , React.createElement('div',{style:{fontSize:10,color:C.textDim,textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:4}}, 'Espressione pg_cron risultante')
            , React.createElement('div',{style:{fontFamily:'monospace',fontSize:13,color:C.text}},
                (() => {
                  const [hh,mm] = (form.orario||'09:00').split(':');
                  if(form.giorno==='daily')   return `${mm} ${hh} * * *`;
                  if(form.giorno==='weekly')  return `${mm} ${hh} * * ${form.giornoSett||1}`;
                  if(form.giorno==='monthly') return `${mm} ${hh} ${form.giornoMese||1} * *`;
                  return '—';
                })()
              )
          )
        )

        // Step 3: Template
        , step===3 && React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:14}}
          , React.createElement('div',{style:{fontSize:13,fontWeight:600,marginBottom:4}}, '3. Template del messaggio')
          , React.createElement('div',null
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'0.07em',display:'block',marginBottom:6}}, 'Testo messaggio WhatsApp')
            , React.createElement('textarea',{value:form.template,onChange:e=>set('template',e.target.value),rows:5,
                style:{width:'100%',boxSizing:'border-box',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:'10px 14px',fontFamily:"'Open Sans',sans-serif",resize:'vertical',lineHeight:1.6}})
          )
          , React.createElement('div',{style:{padding:'12px 16px',background:`rgba(37,211,102,0.06)`,border:'1px solid rgba(37,211,102,0.25)',borderRadius:8,fontSize:12,color:C.textMuted,lineHeight:1.8}}
            , React.createElement('div',{style:{fontWeight:600,marginBottom:4,color:'#16a34a'}}, 'Variabili disponibili')
            , ['{{nome}}','{{data}}','{{ora}}','{{strumento}}','{{docente}}','{{importo}}','{{scadenza}}'].map(v=>
                React.createElement('span',{key:v,style:{display:'inline-block',background:C.bg,border:`1px solid ${C.border}`,borderRadius:4,padding:'2px 8px',margin:'2px',fontFamily:'monospace',fontSize:11,color:C.text}}, v))
          )
          , React.createElement('div',{style:{padding:'12px 16px',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8}}
            , React.createElement('div',{style:{fontSize:10,color:C.textDim,textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:6}}, '👁 Anteprima')
            , React.createElement('div',{style:{fontSize:13,color:C.text,lineHeight:1.6,whiteSpace:'pre-wrap'}},
                form.template
                  .replace('{{nome}}','Mario Rossi')
                  .replace('{{data}}','domani 15/04')
                  .replace('{{ora}}','16:00')
                  .replace('{{strumento}}','Pianoforte')
                  .replace('{{docente}}','Andrea De Nuzzo')
                  .replace('{{importo}}','€70')
                  .replace('{{scadenza}}','31/03')
              )
          )
        )

        // Step 4: Riepilogo
        , step===4 && React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:14}}
          , React.createElement('div',{style:{fontSize:13,fontWeight:600,marginBottom:4}}, '4. Riepilogo — istruzioni di deploy')
          , React.createElement('div',{style:{padding:'16px',background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,display:'flex',flexDirection:'column',gap:8}}
            , [{label:'ID',    val:form.id||'—'},
               {label:'Nome',  val:form.label||'—'},
               {label:'Dest.', val:form.dest},
               {label:'Schedule', val:form.giorno==='daily'?`Ogni giorno ${form.orario}`:form.giorno==='monthly'?`${form.giornoMese}° del mese ${form.orario}`:`Ogni settimana ${form.orario}`},
              ].map(r=>React.createElement('div',{key:r.label,style:{display:'flex',gap:12,fontSize:13}}
                , React.createElement('div',{style:{color:C.textMuted,minWidth:80}}, r.label)
                , React.createElement('div',{style:{fontWeight:600,color:C.text}}, r.val)
              ))
          )
          , React.createElement('div',{style:{padding:'16px',background:'rgba(37,211,102,0.06)',border:'1px solid rgba(37,211,102,0.3)',borderRadius:10,fontSize:13,lineHeight:1.8}}
            , React.createElement('div',{style:{fontWeight:700,color:'#16a34a',marginBottom:8}}, '📋 Passi per attivare il nuovo reminder')
            , React.createElement('div',null
              , React.createElement('strong',null,'1.'), ' Nella Edge Function ',React.createElement('code',{style:{background:C.bg,padding:'1px 6px',borderRadius:4,fontSize:12}},`whatsapp-reminder`),
                ' aggiungi il case ',React.createElement('code',{style:{background:C.bg,padding:'1px 6px',borderRadius:4,fontSize:12}},`case '${form.id||'nuovo_tipo'}':`),
                ' con la query SQL e il template.'
            )
            , React.createElement('div',{style:{marginTop:6}},
              React.createElement('strong',null,'2.'), ' In Supabase > SQL Editor esegui il pg_cron:'
            )
            , React.createElement('pre',{style:{background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:'10px 14px',fontSize:11,fontFamily:'monospace',overflow:'auto',marginTop:6}},
              (() => {
                const [hh,mm] = (form.orario||'09:00').split(':');
                let cron = '';
                if(form.giorno==='daily')   cron = `${mm} ${hh} * * *`;
                if(form.giorno==='weekly')  cron = `${mm} ${hh} * * ${form.giornoSett||1}`;
                if(form.giorno==='monthly') cron = `${mm} ${hh} ${form.giornoMese||1} * *`;
                return `SELECT cron.schedule(\n  '${form.id||'nuovo_tipo'}-reminder',\n  '${cron}',\n  $$\n  SELECT net.http_post(\n    url := 'https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/whatsapp-reminder?tipo=${form.id||'nuovo_tipo'}',\n    headers := '{"Authorization":"Bearer REDACTED_SECRET_KEY_1","Content-Type":"application/json"}'::jsonb,\n    body := '{}'::jsonb\n  );\n  $$\n);\n-- ⚠️ Sostituisci <LA_TUA_SECRET_KEY_QUI> con la tua secret key\n-- (Supabase > Settings > API Keys). Non incollarla mai nel codice sorgente.`;
              })()
            )
          )
        )

        // Navigazione step
        , React.createElement('div',{style:{display:'flex',justifyContent:'space-between',marginTop:20,paddingTop:16,borderTop:`1px solid ${C.border}`}}
          , step > 1
            ? React.createElement('button',{onClick:()=>setStep(s=>s-1),
                style:{padding:'9px 20px',borderRadius:8,border:`1px solid ${C.border}`,background:'none',color:C.textMuted,cursor:'pointer',fontSize:13,fontFamily:"'Open Sans',sans-serif"}}, '← Indietro')
            : React.createElement('div')
          , step < 4
            ? React.createElement('button',{
                onClick:()=>setStep(s=>s+1),
                disabled:step===1&&(!form.id||!form.label),
                style:{padding:'9px 20px',borderRadius:8,border:'none',background:'#25d366',color:'#fff',cursor:'pointer',fontSize:13,fontWeight:600,fontFamily:"'Open Sans',sans-serif",opacity:step===1&&(!form.id||!form.label)?0.5:1}}
              , 'Avanti →')
            : React.createElement('button',{onClick:()=>{onSave&&onSave(form);onClose();},
                style:{padding:'9px 20px',borderRadius:8,border:'none',background:'#25d366',color:'#fff',cursor:'pointer',fontSize:13,fontWeight:600,fontFamily:"'Open Sans',sans-serif"}}
              , '✓ Completa wizard')
        )
      )
    )
  );
};

// ─── DIAGNOSTICA CRON (pannello dentro NotificheSettingsView) ────────────────
const DiagnosticaPanel = ({ showToast }) => {
  const [result, setResult] = React.useState(null);
  const [loading, setLoading] = React.useState(false);

  const runCheck = async () => {
    setLoading(true);
    setResult(null);
    try {
      const sb = window.supabaseClient;
      if (!sb) { showToast(false, 'Supabase non inizializzato'); setLoading(false); return; }
      const { data: { session } } = await sb.auth.getSession();
      const token = session?.access_token;
      if (!token) { showToast(false, 'Sessione non trovata'); setLoading(false); return; }
      const res = await fetch('https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/send-push', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ check: true }),
      });
      const json = await res.json();
      setResult(json);
    } catch(e) {
      setResult({ error: String(e) });
    }
    setLoading(false);
  };

  return React.createElement('div', { style: { background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: '20px 24px', marginBottom: 24 } }
    , React.createElement('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: result ? 16 : 0 } }
      , React.createElement('div', null
        , React.createElement('div', { style: { fontSize: 15, fontWeight: 700, color: C.text } }, '🔍 Diagnostica cron')
        , React.createElement('div', { style: { fontSize: 12, color: C.textMuted, marginTop: 3 } },
            'Mostra lo stato attuale: ora IT, lezioni di oggi, dispositivi, config anticipo. Non invia push.')
      )
      , React.createElement('button', {
          onClick: runCheck, disabled: loading,
          style: { padding: '8px 16px', borderRadius: 8, border: `1px solid ${C.border}`,
            background: C.bg, color: C.text, cursor: loading ? 'wait' : 'pointer',
            fontSize: 13, fontFamily: "'Open Sans',sans-serif", fontWeight: 600, flexShrink: 0 }
        }, loading ? '⏳ Controllo...' : '🔍 Controlla ora')
    )
    , result && React.createElement('div', { style: { marginTop: 8 } }
      , result.error
        ? React.createElement('div', { style: { color: C.red, fontSize: 13 } }, '❌ Errore: ' + result.error)
        : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } }

          /* Ora IT e timezone */
          , React.createElement('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } }
            , React.createElement('div', { style: { background: C.tealBg, border: `1px solid ${C.tealBorder}`, borderRadius: 8, padding: '8px 12px', fontSize: 13 } }
              , React.createElement('span', { style: { color: C.textMuted, fontSize: 11 } }, 'ORA ITALIANA  ')
              , React.createElement('strong', { style: { color: C.teal } }, result.oraIT + ' del ' + result.dateStr)
            )
            , React.createElement('div', { style: { background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: '8px 12px', fontSize: 13 } }
              , React.createElement('span', { style: { color: C.textMuted, fontSize: 11 } }, 'UTC+  ')
              , React.createElement('strong', { style: { color: C.text } }, result.tzOffset)
            )
            , React.createElement('div', { style: { background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: '8px 12px', fontSize: 13 } }
              , React.createElement('span', { style: { color: C.textMuted, fontSize: 11 } }, 'DISPOSITIVI  ')
              , React.createElement('strong', { style: { color: C.text } }, result.dispositiviRegistrati)
            )
          )

          /* Lezioni di oggi */
          , React.createElement('div', null
            , React.createElement('div', { style: { fontSize: 12, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 } },
                `Lezioni oggi (${result.lezioniOggi})`)
            , result.lezioniOggi === 0
              ? React.createElement('div', { style: { fontSize: 13, color: C.red, padding: '8px 12px', background: C.redBg, borderRadius: 8, border: `1px solid ${C.redBorder}` } },
                  '⚠️ Nessuna lezione trovata per oggi. Il cron non invierà nulla.')
              : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } }
                  , (result.lezioni || []).map((l, i) => {
                    const notifCfgLocal = (result.notifiche_config || []).find(c =>
                      c.id === ((l.tipo||'').toLowerCase().includes('collettiv') ? 'lezione_collettiva' : 'lezione_individuale')
                    );
                    const anticipo = notifCfgLocal?.anticipo_min ?? 60;
                    const [lhh, lmm] = (l.ora || '00:00').split(':').map(Number);
                    const lessonMin = lhh * 60 + lmm;
                    const [, oraMin] = result.oraIT.split(':').map(Number);
                    const [oraHH] = result.oraIT.split(':').map(Number);
                    const nowMin = oraHH * 60 + oraMin;
                    const diff = lessonMin - nowMin;
                    const inRange = diff >= anticipo - 4 && diff <= anticipo + 4;
                    return React.createElement('div', { key: i,
                        style: { display: 'flex', gap: 8, alignItems: 'center', fontSize: 12,
                          padding: '6px 10px', borderRadius: 6,
                          background: inRange ? C.tealBg : C.bg,
                          border: `1px solid ${inRange ? C.tealBorder : C.border}` }
                      }
                      , React.createElement('strong', null, l.ora)
                      , React.createElement('span', { style: { color: C.textMuted } }, l.student || l.teacher || '—')
                      , React.createElement('span', { style: { color: C.textMuted } }, l.tipo)
                      , React.createElement('span', { style: { color: inRange ? C.teal : C.textMuted, fontWeight: inRange ? 700 : 400 } },
                          inRange ? `✅ IN RANGE (tra ${diff}min, anticipo ${anticipo}min)` : `⏳ diff=${diff}min (anticipo ${anticipo}min)`)
                    );
                  })
              )
          )
        )
    )
  );
};

// ─── NOTIFICHE IMPOSTAZIONI (Admin) ──────────────────────────────────────────
// Configurazione notifiche in-app e push per ogni tipo di evento.
// Salvato in tabella `notifiche_config` su Supabase (chiave per tipo).
const NOTIFICHE_CONFIG_TYPES = [
  {
    id: 'lezione_individuale',
    label: 'Lezioni individuali',
    icon: 'user',
    color: C.teal,
    colorBg: C.tealBg,
    colorBorder: C.tealBorder,
    desc: 'Notifica prima di ogni lezione individuale',
    defaultAnticipoMin: 60,
    defaultDest: ['allievo', 'docente', 'admin'],
  },
  {
    id: 'lezione_collettiva',
    label: 'Lezioni collettive',
    icon: 'users',
    color: C.purple,
    colorBg: C.purpleBg,
    colorBorder: 'rgba(139,92,246,.3)',
    desc: 'Notifica prima di ogni lezione collettiva',
    defaultAnticipoMin: 60,
    defaultDest: ['allievo', 'admin'],
  },
  {
    id: 'pagamento',
    label: 'Pagamento quota',
    icon: 'euro',
    color: C.orange,
    colorBg: C.orangeBg,
    colorBorder: C.orangeBorder,
    desc: 'Notifica in-app quando la quota mensile non è ancora pagata',
    defaultAnticipoMin: 0,
    defaultDest: ['allievo', 'admin'],
  },
  {
    id: 'recupero',
    label: 'Recuperi in scadenza',
    icon: 'clock',
    color: C.red,
    colorBg: C.redBg,
    colorBorder: C.redBorder,
    desc: 'Notifica quando un recupero scade entro 3 giorni',
    defaultAnticipoMin: 0,
    defaultDest: ['allievo', 'docente', 'admin'],
  },
  {
    id: 'promemoria_esercizi',
    label: 'Promemoria esercizi (24h prima)',
    icon: 'bell',
    color: C.teal,
    colorBg: C.tealBg,
    colorBorder: C.tealBorder,
    desc: 'Push all\'allievo 24 ore prima della lezione: "Ciao [allievo], ricordati degli esercizi di musica per domani 😉"',
    defaultAnticipoMin: 1440,
    defaultDest: ['allievo'],
  },
  {
    id: 'sala_prove',
    label: 'Sala Prove',
    icon: 'drum',
    color: C.orange2,
    colorBg: C.orange2Bg,
    colorBorder: C.orange2Border,
    desc: 'Notifica push quando arriva una nuova richiesta di prenotazione sala prove',
    defaultAnticipoMin: 0,
    defaultDest: ['band', 'admin'],
  },
];

const NotificheSettingsView = ({ ruolo, onNavigate }) => {
  if (ruolo !== 'admin') return null;

  const [configs,  setConfigs]  = useState(() =>
    NOTIFICHE_CONFIG_TYPES.reduce((a, t) => ({
      ...a, [t.id]: { attivo: true, anticipo_min: t.defaultAnticipoMin, destinatari: t.defaultDest }
    }), {})
  );
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState({});
  const [toast,    setToast]    = useState(null);
  const [pushSubs, setPushSubs] = useState(null); // null = non caricato ancora

  const showToast = (ok, msg) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 4500);
  };

  // Carica configurazioni da Supabase
  React.useEffect(() => {
    const sb = window.supabaseClient; if (!sb) { setLoading(false); return; }
    sb.from('notifiche_config').select('*').then(({ data }) => {
      if (data && data.length > 0) {
        const map = {};
        data.forEach(r => {
          let dest = r.destinatari;
          // destinatari può essere array JSON o stringa JSON
          if (typeof dest === 'string') { try { dest = JSON.parse(dest); } catch(e) { dest = null; } }
          const tipo = NOTIFICHE_CONFIG_TYPES.find(t => t.id === r.id);
          map[r.id] = {
            attivo:      r.attivo !== false,
            anticipo_min: r.anticipo_min ?? 60,
            destinatari: Array.isArray(dest) ? dest : (tipo ? tipo.defaultDest : ['allievo','admin']),
            giorno_mese: r.giorno_mese ?? 1,
          };
        });
        setConfigs(p => ({ ...p, ...map }));
      }
      setLoading(false);
    });
  }, []);

  const saveConfig = async (id, cfg) => {
    setSaving(p => ({ ...p, [id]: true }));
    const sb = window.supabaseClient;
    if (sb) {
      const { error } = await sb.from('notifiche_config').upsert(
        { id, attivo: cfg.attivo, anticipo_min: cfg.anticipo_min,
          destinatari: cfg.destinatari || ['allievo','admin'],
          giorno_mese: cfg.giorno_mese ?? 1,
          updated_at: new Date().toISOString() },
        { onConflict: 'id' }
      );
      if (error) showToast(false, 'Errore: ' + error.message);
      else showToast(true, 'Salvato');
    }
    setConfigs(p => ({ ...p, [id]: cfg }));
    setSaving(p => ({ ...p, [id]: false }));
    if (window.__FM_NOTIFICHE_CONFIG__) window.__FM_NOTIFICHE_CONFIG__[id] = cfg;
    else window.__FM_NOTIFICHE_CONFIG__ = { [id]: cfg };
  };

  const toggleAttivo = (id) => {
    const cfg = { ...configs[id], attivo: !configs[id].attivo };
    saveConfig(id, cfg);
  };

  return React.createElement('div', { style: { padding: '28px 32px', maxWidth: 800, margin: '0 auto' } }

    /* Header */
    , React.createElement('div', { style: { marginBottom: 28 } }
      , React.createElement('h1', { style: { fontFamily: "'Oswald',sans-serif", fontWeight: 600, fontSize: 26, letterSpacing: '0.02em', color: C.text, marginBottom: 6 } }, 'Impostazioni Notifiche')
      , React.createElement('p', { style: { fontSize: 13, color: C.textMuted, lineHeight: 1.6 } }
        , 'Configura quali notifiche vengono mostrate in-app e inviate come push (PWA). '
        , 'Le notifiche disattivate non verranno mostrate ad alcun utente.'
      )
    )

    /* ── Link a test singolo utente ─────────────────────────────────── */
    , React.createElement('div', { style: { background: C.tealBg, border: `1px solid ${C.tealBorder}`, borderRadius: 12,
        padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' } }
      , React.createElement('div', { style: { fontSize: 13, color: C.text, lineHeight: 1.5 } }
        , '🎯 ', React.createElement('strong', null, 'Vuoi testare su un singolo utente'), ' invece di inviare a tutti i dispositivi? '
        , 'Apri la scheda dell\'utente in Impostazioni → Utenti e usa il tab "Test".'
      )
      , onNavigate && React.createElement('button', {
          onClick: () => onNavigate('utenti'),
          style: { padding: '8px 16px', borderRadius: 8, border: 'none', background: C.teal, color: '#fff',
            cursor: 'pointer', fontSize: 12, fontWeight: 600, fontFamily: "'Open Sans',sans-serif", flexShrink: 0, whiteSpace: 'nowrap' }
        }, '👥 Vai a Utenti')
    )

    /* Toast */
    , toast && React.createElement('div', {
        style: { position: 'fixed', top: 24, right: 24, zIndex: 9999, padding: '12px 20px',
          borderRadius: 10, fontFamily: "'Open Sans',sans-serif", fontSize: 13, fontWeight: 600,
          color: '#fff', background: toast.ok ? '#16a34a' : C.red,
          boxShadow: '0 4px 20px rgba(0,0,0,.2)' }
      }, toast.msg)

    /* ── Sezione TEST notifica ─────────────────────────────────────── */
    , React.createElement('div', { style: { background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: '20px 24px', marginBottom: 24 } }
      , React.createElement('div', { style: { fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 6 } }, '🔔 Test notifica push')
      , React.createElement('div', { style: { fontSize: 12, color: C.textMuted, marginBottom: 16, lineHeight: 1.6 } }
        , 'Invia subito una notifica di prova per verificare che il sistema funzioni, senza attendere l\'orario delle lezioni. '
        , 'In modalità PWA arriva come notifica push nativa. Sul desktop appare il banner arancione.'
      )
      , React.createElement('div', { style: { display: 'flex', gap: 10, flexWrap: 'wrap' } }
        /* Test banner desktop */
        , React.createElement('button', {
            onClick: () => {
              // Mostra banner desktop direttamente
              const existing = document.querySelector('[data-fm-reminder]');
              if (existing) existing.remove();
              const banner = document.createElement('div');
              banner.style.cssText = [
                'position:fixed','top:20px','right:20px','z-index:99999',
                'background:#fff','border:1px solid #e2e8f0','border-radius:12px',
                'box-shadow:0 8px 32px rgba(0,0,0,0.18)','padding:16px 20px',
                'display:flex','align-items:flex-start','gap:12px','max-width:320px',
                'font-family:Open Sans,sans-serif','animation:slideIn 0.3s ease',
              ].join(';');
              banner.innerHTML = `
                <div style="width:36px;height:36px;border-radius:10px;background:#fff7ed;border:1px solid #fed7aa;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0">⏰</div>
                <div style="flex:1;min-width:0">
                  <div style="font-size:13px;font-weight:700;color:#1e293b;margin-bottom:3px">⏰ Lezione tra 1 ora [TEST]</div>
                  <div style="font-size:12px;color:#64748b;line-height:1.4">Pianoforte con Prof. Bianchi alle 15:30</div>
                  <button onclick="this.closest('[data-fm-reminder]').remove()" style="margin-top:8px;font-size:11px;color:#f97316;background:none;border:none;cursor:pointer;padding:0;font-family:inherit;font-weight:600">Chiudi</button>
                </div>
                <button onclick="this.closest('[data-fm-reminder]').remove()" style="background:none;border:none;cursor:pointer;color:#94a3b8;font-size:18px;line-height:1;padding:0;flex-shrink:0">×</button>
              `;
              banner.setAttribute('data-fm-reminder', 'test');
              document.body.appendChild(banner);
              setTimeout(() => { if (banner.parentNode) banner.remove(); }, 30000);
              showToast(true, '✅ Banner test mostrato!');
            },
            style: { padding: '10px 18px', borderRadius: 10, border: `1px solid ${C.border}`,
              background: C.bg, color: C.text, cursor: 'pointer', fontSize: 13,
              fontFamily: "'Open Sans',sans-serif", fontWeight: 600 }
          }, '🖥️ Test banner desktop')

        /* Test push PWA */
        , React.createElement('button', {
            onClick: async () => {
              if (!('Notification' in window)) {
                showToast(false, 'Notifiche non supportate da questo browser');
                return;
              }
              if (Notification.permission === 'denied') {
                showToast(false, 'Notifiche bloccate — abilitale nelle impostazioni del browser');
                return;
              }
              const perm = Notification.permission === 'granted'
                ? 'granted'
                : await Notification.requestPermission();
              if (perm !== 'granted') {
                showToast(false, 'Permesso notifiche non concesso');
                return;
              }
              // Invia via service worker se disponibile (PWA), altrimenti Notification diretta
              const sendNotif = () => new Notification('⏰ Lezione tra 1 ora [TEST]', {
                body: 'Pianoforte con Prof. Bianchi alle 15:30',
                icon: '/icons/icon-192.png',
              });
              if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then(reg => {
                  reg.showNotification('⏰ Lezione tra 1 ora [TEST]', {
                    body: 'Pianoforte con Prof. Bianchi alle 15:30',
                    icon: '/icons/icon-192.png',
                    badge: '/icons/icon-192.png',
                    tag: 'fm-test',
                  });
                }).catch(sendNotif);
              } else {
                sendNotif();
              }
              showToast(true, '✅ Notifica push inviata!');
            },
            style: { padding: '10px 18px', borderRadius: 10,
              border: `1px solid ${C.orange}`, background: C.orangeBg,
              color: C.orange, cursor: 'pointer', fontSize: 13,
              fontFamily: "'Open Sans',sans-serif", fontWeight: 600 }
          }, '📱 Test push notifica')

        /* Test push da server (Edge Function) */
        , React.createElement('button', {
            onClick: async () => {
              showToast(true, '⏳ Invio via server...');
              try {
                const sb = window.supabaseClient;
                if (!sb) { showToast(false, 'Supabase non inizializzato'); return; }

                // Recupera il token della sessione corrente
                const { data: { session } } = await sb.auth.getSession();
                const token = session?.access_token;
                if (!token) { showToast(false, 'Sessione non trovata — riloggati'); return; }

                // Usa fetch diretto con il token della sessione
                const SUPABASE_URL = 'https://ocsxrjommtrjelnbihfr.supabase.co';
                const res = await fetch(`${SUPABASE_URL}/functions/v1/send-push`, {
                  method: 'POST',
                  headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({ test: true }),
                });

                if (res.status === 401) {
                  showToast(false, '🔒 401 — La funzione richiede JWT. Vai su Supabase Dashboard → Edge Functions → send-push → disabilita "Enforce JWT Verification"');
                  return;
                }
                if (res.status === 404) {
                  showToast(false, '❌ Funzione non trovata — esegui: supabase functions deploy send-push --no-verify-jwt');
                  return;
                }

                const json = await res.json();
                if (json.ok) {
                  if (json.total === 0 || json.message) {
                    showToast(true, '⚠️ ' + (json.message || 'Nessun dispositivo registrato — attiva le notifiche dalla PWA'));
                  } else {
                    showToast(true, `✅ Push inviato a ${json.sent}/${json.total} dispositivi`);
                  }
                } else {
                  showToast(false, 'Errore: ' + (json.error || 'risposta inattesa'));
                }
              } catch(e) {
                showToast(false, 'Errore: ' + (e.message || String(e)));
              }
            },
            style: { padding: '10px 18px', borderRadius: 10,
              border: `1px solid #7c3aed`, background: '#f5f3ff',
              color: '#7c3aed', cursor: 'pointer', fontSize: 13,
              fontFamily: "'Open Sans',sans-serif", fontWeight: 600 }
          }, '🌐 Test push da server')
      )
    )

    /* ── Diagnostica cron ─────────────────────────────────────────────── */
    , React.createElement(DiagnosticaPanel, { showToast })
    /* ── Pannello dispositivi registrati ─────────────────────────────────── */
    , React.createElement('div', { style: { background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: '20px 24px', marginBottom: 24 } }
      , React.createElement('div', { style: { display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom: 12 } }
        , React.createElement('div', { style: { fontSize: 15, fontWeight: 700, color: C.text } }, '📱 Dispositivi registrati per push')
        , React.createElement('div', { style: { display:'flex', gap: 8 } }
          /* Registra questo dispositivo */
          , React.createElement('button', {
              onClick: async () => {
                if (!('Notification' in window)) { showToast(false, 'Browser non supporta le notifiche'); return; }
                const perm = Notification.permission === 'granted'
                  ? 'granted'
                  : await Notification.requestPermission();
                if (perm !== 'granted') { showToast(false, 'Permesso notifiche negato'); return; }
                if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
                  showToast(false, 'Push non supportato su questo browser. Usa Chrome o Edge, o installa la PWA.'); return;
                }
                const sub = await subscribeAndSavePush(VAPID_PUBLIC_KEY);
                if (sub) {
                  showToast(true, '✅ Dispositivo registrato!');
                  // Ricarica la lista
                  const sb = window.supabaseClient;
                  if (sb) {
                    const { data, error } = await sb.from('push_subscriptions')
                      .select('id, nome, ruolo, created_at, updated_at, endpoint')
                      .order('updated_at', { ascending: false });
                    if (error) { console.warn('[FM] errore lettura push_subscriptions:', error.message); setPushSubs([]); }
                    else setPushSubs(data || []);
                  }
                } else {
                  showToast(false, 'Registrazione fallita — controlla che il Service Worker sia attivo');
                }
              },
              style: { padding: '6px 14px', borderRadius: 8,
                border: `1px solid ${C.teal}`, background: C.tealBg,
                color: C.teal, cursor: 'pointer', fontSize: 12, fontWeight: 600,
                fontFamily: "'Open Sans',sans-serif" }
            }, '➕ Registra questo dispositivo')
          /* Aggiorna lista */
          , React.createElement('button', {
              onClick: async () => {
                const sb = window.supabaseClient; if (!sb) return;
                const { data, error } = await sb.from('push_subscriptions')
                  .select('id, nome, ruolo, created_at, updated_at, endpoint')
                  .order('updated_at', { ascending: false });
                if (error) {
                  console.warn('[FM] errore lettura push_subscriptions:', error.message);
                  showToast(false, 'Errore permessi (RLS) su push_subscriptions: ' + error.message);
                  setPushSubs([]);
                  return;
                }
                setPushSubs(data || []);
              },
              style: { padding: '6px 14px', borderRadius: 8, border: `1px solid ${C.border}`,
                background: C.bg, color: C.textMuted, cursor: 'pointer', fontSize: 12,
                fontFamily: "'Open Sans',sans-serif" }
            }, pushSubs === null ? '🔄 Carica' : '🔄 Aggiorna')
        )
      )
      , pushSubs === null
        ? React.createElement('div', { style: { fontSize: 13, color: C.textMuted, fontStyle: 'italic' } },
            'Clicca "Carica" per vedere i dispositivi che riceveranno le notifiche push.')
        : pushSubs.length === 0
          ? React.createElement('div', { style: { fontSize: 13, color: C.textMuted } },
              '⚠️ Nessun dispositivo registrato. Apri la PWA sul telefono e premi "Attiva notifiche".')
          : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } }
              , React.createElement('div', { style: { fontSize: 12, color: C.textMuted, marginBottom: 4 } },
                  pushSubs.length + ' dispositiv' + (pushSubs.length === 1 ? 'o' : 'i') + ' registrat' + (pushSubs.length === 1 ? 'o' : 'i'))
              , pushSubs.map((s, i) => {
                  const ruoloLabel = { admin: '👑 Admin', docente: '🎓 Docente', allievo: '🎵 Allievo' }[s.ruolo] || s.ruolo;
                  const updated = s.updated_at ? new Date(s.updated_at).toLocaleDateString('it-IT', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '—';
                  const endpointShort = s.endpoint ? s.endpoint.split('/').pop()?.slice(0, 20) + '…' : '—';
                  return React.createElement('div', { key: s.id || i,
                      style: { display:'flex', alignItems:'center', justifyContent:'space-between',
                        background: C.bg, border: `1px solid ${C.border}`, borderRadius: 10,
                        padding: '10px 14px', gap: 12 }
                    }
                    , React.createElement('div', { style: { flex: 1, minWidth: 0 } }
                      , React.createElement('div', { style: { fontSize: 13, fontWeight: 600, color: C.text } },
                          s.nome || '(senza nome)')
                      , React.createElement('div', { style: { fontSize: 11, color: C.textMuted, marginTop: 2 } },
                          ruoloLabel + ' · aggiornato ' + updated)
                      , React.createElement('div', { style: { fontSize: 10, color: C.textDim, marginTop: 1, fontFamily: 'monospace' } },
                          endpointShort)
                    )
                    , React.createElement('button', {
                        onClick: async () => {
                          if (!window.confirm(`Rimuovere il dispositivo di ${s.nome || '?'}?`)) return;
                          const sb = window.supabaseClient;
                          if (!sb) return;
                          await sb.from('push_subscriptions').delete().eq('id', s.id);
                          setPushSubs(p => (p || []).filter(x => x.id !== s.id));
                          showToast(true, 'Dispositivo rimosso');
                        },
                        title: 'Rimuovi questo dispositivo',
                        style: { padding: '5px 10px', borderRadius: 6, border: `1px solid ${C.border}`,
                          background: 'none', color: C.textMuted, cursor: 'pointer', fontSize: 11, flexShrink: 0 }
                      }, '✕')
                  );
                })
          )
    )

    /* SQL setup hint */
    , React.createElement('div', { style: { background: C.bg, border: `1px solid ${C.border}`, borderRadius: 12, padding: '14px 18px', marginBottom: 24, fontSize: 12, color: C.textMuted, lineHeight: 1.6 } }
      , React.createElement('span', { style: { fontWeight: 700, color: C.text } }, '⚙️ Setup DB richiesto: ')
      , 'Esegui su Supabase → SQL Editor:'
      , React.createElement('pre', { style: { marginTop: 8, fontSize: 11, background: '#0f0f1a', color: '#a3e635', padding: '10px 14px', borderRadius: 8, overflowX: 'auto', fontFamily: 'monospace' } }
        , `CREATE TABLE IF NOT EXISTS public.notifiche_config (
  id text PRIMARY KEY,
  attivo boolean DEFAULT true,
  anticipo_min integer DEFAULT 60,
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE public.notifiche_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin_all" ON public.notifiche_config FOR ALL USING (true);`
      )
    )

    /* Cards per tipo */
    , loading
      ? React.createElement('div', { style: { textAlign: 'center', padding: 40, color: C.textDim } }, '⏳ Caricamento...')
      : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 16 } }
          , NOTIFICHE_CONFIG_TYPES.map(tipo => {
              const cfg  = configs[tipo.id] || { attivo: true, anticipo_min: tipo.defaultAnticipoMin, destinatari: tipo.defaultDest };
              const isOn = cfg.attivo !== false;
              const isSav = saving[tipo.id];
              const dest  = Array.isArray(cfg.destinatari) ? cfg.destinatari : tipo.defaultDest;

              const RUOLI = [
                { id: 'allievo',  label: '🎵 Allievo'  },
                { id: 'docente',  label: '🎓 Docente'  },
                { id: 'admin',    label: '👑 Admin'     },
                { id: 'band',     label: '🥁 Band'      },
              ];

              const toggleRuolo = (ruoloId) => {
                const newDest = dest.includes(ruoloId)
                  ? dest.filter(r => r !== ruoloId)
                  : [...dest, ruoloId];
                if (newDest.length === 0) return; // almeno uno
                saveConfig(tipo.id, { ...cfg, destinatari: newDest });
              };

              const destLabel = dest.map(r => ({ allievo:'Allievo', docente:'Docente', admin:'Admin' }[r] || r)).join(' + ');

              return React.createElement('div', { key: tipo.id,
                  style: { background: C.surface, border: `1px solid ${isOn ? tipo.colorBorder : C.border}`,
                    borderRadius: 14, overflow: 'hidden', opacity: isOn ? 1 : 0.85, transition: 'all .2s' } }

                /* Card header */
                , React.createElement('div', { style: { padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 } }
                  , React.createElement('div', { style: { width: 42, height: 42, borderRadius: 10,
                      background: isOn ? tipo.colorBg : C.bg, border: `1px solid ${isOn ? tipo.colorBorder : C.border}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 } }
                    , React.createElement(Ic, { n: tipo.icon, size: 18, stroke: isOn ? tipo.color : C.textMuted })
                  )
                  , React.createElement('div', { style: { flex: 1 } }
                    , React.createElement('div', { style: { fontSize: 15, fontWeight: 700, color: C.text, display: 'flex', alignItems: 'center', gap: 8 } }
                      , tipo.label
                      , !isOn && React.createElement('span', { style: { fontSize: 10, background: C.redBg, color: C.red, border: `1px solid ${C.redBorder}`, borderRadius: 20, padding: '2px 8px', fontWeight: 600 } }, 'DISATTIVATA')
                    )
                    , React.createElement('div', { style: { fontSize: 12, color: C.textMuted, marginTop: 2 } }, tipo.desc)
                  )
                  /* Toggle */
                  , React.createElement('button', {
                      onClick: () => toggleAttivo(tipo.id),
                      disabled: isSav,
                      style: { width: 44, height: 24, borderRadius: 12, border: 'none', cursor: isSav ? 'wait' : 'pointer',
                        background: isOn ? tipo.color : C.border, position: 'relative', transition: 'background .2s',
                        flexShrink: 0, opacity: isSav ? .6 : 1 } }
                    , React.createElement('div', { style: { position: 'absolute', top: 3, left: isOn ? 23 : 3,
                        width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left .2s',
                        boxShadow: '0 1px 3px rgba(0,0,0,.2)' } })
                  )
                )

                /* Sezione inferiore: anticipo + destinatari */
                , isOn && React.createElement('div', { style: { padding: '12px 20px 16px', borderTop: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: 14 } }

                  /* Anticipo (solo lezioni) */
                  , (tipo.id === 'lezione_individuale' || tipo.id === 'lezione_collettiva') && (
                    React.createElement('div', null
                      , React.createElement('label', { style: { fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 8 } }
                        , '⏱ Anticipo notifica'
                      )
                      , React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }
                        , [15, 30, 45, 60, 90, 120].map(min =>
                            React.createElement('button', {
                              key: min,
                              onClick: () => saveConfig(tipo.id, { ...cfg, anticipo_min: min }),
                              style: { padding: '6px 14px', borderRadius: 8,
                                border: `1px solid ${cfg.anticipo_min === min ? tipo.color : C.border}`,
                                background: cfg.anticipo_min === min ? tipo.colorBg : C.bg,
                                color: cfg.anticipo_min === min ? tipo.color : C.textMuted,
                                cursor: 'pointer', fontSize: 12, fontWeight: cfg.anticipo_min === min ? 700 : 400,
                                fontFamily: "'Open Sans',sans-serif" } }
                              , min === 60 ? '1h' : min === 90 ? '1h30' : min === 120 ? '2h' : `${min}m`
                            )
                          )
                      )
                    )
                  )

                  /* Giorno del mese (per pagamento e recupero) */
                  , (tipo.id === 'pagamento' || tipo.id === 'recupero') && (
                    React.createElement('div', null
                      , React.createElement('label', { style: { fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 8 } }
                        , tipo.id === 'pagamento' ? '📅 Giorno del mese per l\'invio' : '📅 Controlla ogni giorno da questo giorno in poi'
                      )
                      , React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } }
                        , [1, 2, 3, 4, 5, 8, 10, 15, 20, 25].map(d =>
                            React.createElement('button', {
                              key: d,
                              onClick: () => saveConfig(tipo.id, { ...cfg, giorno_mese: d }),
                              style: { padding: '6px 14px', borderRadius: 8,
                                border: `1px solid ${(cfg.giorno_mese ?? 1) === d ? tipo.color : C.border}`,
                                background: (cfg.giorno_mese ?? 1) === d ? tipo.colorBg : C.bg,
                                color: (cfg.giorno_mese ?? 1) === d ? tipo.color : C.textMuted,
                                cursor: 'pointer', fontSize: 12, fontWeight: (cfg.giorno_mese ?? 1) === d ? 700 : 400,
                                fontFamily: "'Open Sans',sans-serif" } }
                              , `${d}°`
                            )
                          )
                      )
                      , React.createElement('div', { style: { fontSize: 11, color: C.textMuted, marginTop: 6 } },
                          tipo.id === 'pagamento'
                            ? `La notifica viene inviata il giorno ${cfg.giorno_mese ?? 1}° di ogni mese agli utenti con quota non pagata.`
                            : `I recuperi in scadenza vengono controllati e notificati ogni giorno a partire dal ${cfg.giorno_mese ?? 1}° del mese.`
                      )
                      /* Test button per questa notifica */
                      , React.createElement('button', {
                          onClick: async () => {
                            showToast(true, '⏳ Invio test...');
                            try {
                              const sb = window.supabaseClient;
                              if (!sb) { showToast(false, 'Supabase non inizializzato'); return; }
                              const { data: { session } } = await sb.auth.getSession();
                              const token = session?.access_token;
                              if (!token) { showToast(false, 'Sessione non trovata'); return; }
                              const res = await fetch('https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/send-push', {
                                method: 'POST',
                                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                                body: JSON.stringify({ test: true, tipo: tipo.id }),
                              });
                              if (res.status === 401) { showToast(false, '🔒 Edge Function non autorizzata — disabilita JWT verification'); return; }
                              const json = await res.json();
                              if (json.ok) {
                                showToast(true, `✅ Test "${tipo.label}" inviato a ${json.sent}/${json.total} dispositivi`);
                              } else {
                                showToast(false, 'Errore: ' + (json.error || 'risposta inattesa'));
                              }
                            } catch(e) {
                              showToast(false, 'Errore: ' + (e.message || String(e)));
                            }
                          },
                          style: { marginTop: 8, padding: '7px 16px', borderRadius: 8,
                            border: `1px solid ${tipo.color}`, background: tipo.colorBg,
                            color: tipo.color, cursor: 'pointer', fontSize: 12, fontWeight: 600,
                            fontFamily: "'Open Sans',sans-serif", display: 'flex', alignItems: 'center', gap: 6 }
                        }
                        , '🧪 Test push "' + tipo.label + '"')
                    )
                  )

                  /* Promemoria esercizi: anteprima destinatari + test (Edge Function send-push v7) */
                  , tipo.id === 'promemoria_esercizi' && React.createElement(PromemoriaEserciziPanel, { tipo, showToast })

                  /* Selettore destinatari */
                  , tipo.id !== 'promemoria_esercizi' && React.createElement('div', null
                    , React.createElement('label', { style: { fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 8 } }
                      , '👥 Chi riceve la notifica push'
                    )
                    , React.createElement('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } }
                      , RUOLI.map(r =>
                          React.createElement('button', {
                            key: r.id,
                            onClick: () => toggleRuolo(r.id),
                            disabled: isSav || (dest.includes(r.id) && dest.length === 1),
                            style: { padding: '6px 14px', borderRadius: 20, cursor: 'pointer', fontSize: 12,
                              fontFamily: "'Open Sans',sans-serif", fontWeight: 600, transition: 'all .15s',
                              border: `1.5px solid ${dest.includes(r.id) ? tipo.color : C.border}`,
                              background: dest.includes(r.id) ? tipo.colorBg : C.bg,
                              color: dest.includes(r.id) ? tipo.color : C.textMuted,
                              opacity: (dest.includes(r.id) && dest.length === 1) ? .5 : 1 } }
                            , (dest.includes(r.id) ? '✓ ' : '') + r.label
                          )
                        )
                    )
                    , React.createElement('div', { style: { fontSize: 11, color: C.textMuted, marginTop: 6 } },
                        'Notifica inviata a: ' + (destLabel || '—'))
                  )
                )
              );
            })
        )
  );
};

// Pannello della card "Promemoria esercizi" in Config. Notifiche (logica nell'Edge Function send-push v7)
const PromemoriaEserciziPanel = ({ tipo, showToast }) => {
  const [busy, setBusy] = React.useState('');
  const [anteprima, setAnteprima] = React.useState(null);
  const chiama = async (body) => {
    const sb = window.supabaseClient; if (!sb) throw new Error('Supabase non inizializzato');
    const { data: { session } } = await sb.auth.getSession();
    const token = session && session.access_token;
    if (!token) throw new Error('Sessione scaduta: rientra nell\'app');
    const res = await fetch('https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/send-push', {
      method: 'POST', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.status === 404) throw new Error('Edge Function "send-push" non trovata su Supabase');
    const j = await res.json().catch(() => ({}));
    if (!res.ok || j.ok === false) throw new Error(j.error || ('Errore ' + res.status));
    return j;
  };
  const test = async () => {
    setBusy('test');
    try {
      const j = await chiama({ promemoria: 'test' });
      if (j.test !== true) throw new Error('send-push non è ancora aggiornata alla v7');
      if (!j.total) showToast(false, 'Nessun dispositivo collegato al tuo account: attiva le notifiche su questo dispositivo');
      else showToast(true, `✅ Test inviato a ${j.sent}/${j.total} tuoi dispositivi`);
    }
    catch (e) { showToast(false, e.message || String(e)); }
    setBusy('');
  };
  const verifica = async () => {
    setBusy('dry');
    try {
      const j = await chiama({ promemoria: 'anteprima' });
      if (j.anteprima !== true) throw new Error('send-push non è ancora aggiornata alla v7');
      setAnteprima(j);
    }
    catch (e) { showToast(false, e.message || String(e)); }
    setBusy('');
  };
  const btn = { padding: '7px 14px', borderRadius: 8, border: `1px solid ${tipo.color}`, background: tipo.colorBg, color: tipo.color,
    cursor: busy ? 'wait' : 'pointer', fontSize: 12, fontWeight: 600, fontFamily: "'Open Sans',sans-serif" };
  return React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } }
    , React.createElement('div', { style: { fontSize: 12, color: C.textMuted, lineHeight: 1.55 } },
        'Inviata solo agli allievi (e ai genitori collegati) con l\'app installata e le notifiche attive, circa 24 ore prima dell\'inizio della lezione. ',
        'Non viene inviata per lezioni "Da recuperare", già recuperate, spostate, con assenza segnata, prove e sala prove. Ogni allievo la riceve al massimo una volta al giorno.')
    , React.createElement('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } }
      , React.createElement('button', { style: btn, disabled: !!busy, onClick: test }, busy === 'test' ? '⏳ Invio…' : '🧪 Invia un test a me')
      , React.createElement('button', { style: { ...btn, background: C.bg, color: C.text, borderColor: C.border }, disabled: !!busy, onClick: verifica }, busy === 'dry' ? '⏳ Controllo…' : '🔍 Chi lo riceverà nei prossimi 15 minuti')
    )
    , anteprima && React.createElement('div', { style: { fontSize: 12, background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: '10px 12px' } }
      , (anteprima.dettagli || []).length === 0
        ? 'Nessuna lezione tra 23 ore e 24 ore e 15 minuti da adesso: al momento non partirebbe nessun promemoria.'
        : React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } }
          , (anteprima.dettagli || []).map((d, i) => React.createElement('div', { key: i, style: { color: d.dispositivi ? C.text : C.textDim } }
              , `${d.allievo || 'Allievo ' + d.allievoId} — lezione ${new Date(d.inizio).toLocaleString('it-IT', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
              , d.giaInviato ? ' · già inviato' : !d.dispositivi ? ' · ⚠ nessun dispositivo con notifiche attive' : ` · ${d.dispositivi} dispositiv${d.dispositivi===1?'o':'i'}`))
        )
    )
  );
};

const REMINDER_TYPES = [
  { id:'individuale', label:'Lezioni individuali', icon:'user',     dest:'Allievo', scheduleDefault:'09:00', cronDefault:'0 9 * * *', desc:'Reminder lezione individuale del giorno seguente' },
  { id:'collettivo',  label:'Lezioni collettive',  icon:'users',    dest:'Allievo', scheduleDefault:'09:00', cronDefault:'0 9 * * *', desc:'Reminder lezione collettiva del giorno seguente'  },
  { id:'docente',     label:'Calendario docenti',  icon:'calendar', dest:'Docente', scheduleDefault:'08:00', cronDefault:'0 8 * * *', desc:'Riepilogo lezioni del giorno per il docente'      },
  { id:'pagamento',   label:'Pagamento mensile',   icon:'euro',     dest:'Allievo', scheduleDefault:'09:00', cronDefault:'0 9 1 * *', desc:'Promemoria quota mensile non ancora pagata'       },
  { id:'recupero',    label:'Recuperi in scadenza',icon:'clock',    dest:'Allievo', scheduleDefault:'09:00', cronDefault:'0 9 * * *', desc:'Avviso recupero che scade entro 3 giorni'         },
  { id:'compleanno',  label:'Compleanno allievo',  icon:'star2',    dest:'Allievo', scheduleDefault:'08:00', cronDefault:'0 8 * * *', desc:'Auguri di compleanno (testo diverso per minorenni)' },
  { id:'concerto',    label:'Concerto (giorno stesso)', icon:'music', dest:'Allievo', scheduleDefault:'09:00', cronDefault:'0 9 * * *', desc:'La mattina del concerto: messaggio ai partecipanti e a tutti i docenti (una volta per numero)' },
];

const GIORNI_SETTIMANA = [
  {id:'lun',label:'Lun'},{id:'mar',label:'Mar'},{id:'mer',label:'Mer'},
  {id:'gio',label:'Gio'},{id:'ven',label:'Ven'},{id:'sab',label:'Sab'},{id:'dom',label:'Dom'},
];

const WA_SUPABASE_URL = 'https://ocsxrjommtrjelnbihfr.supabase.co';
// NOTA SICUREZZA: qui c'era una service_role key hardcoded usata come fallback
// quando mancava la sessione utente — bypassava tutte le RLS ed era leggibile
// da chiunque nel codice sorgente pubblico. Rimossa: ora, senza sessione valida,
// l'azione fallisce con un errore invece di usare privilegi elevati dal client.

const RemindersView = ({ ruolo, onNavigate }) => {
  const [log,          setLog]          = useState([]);
  const [logLoading,   setLogLoading]   = useState(false);
  const [sending,      setSending]      = useState({});
  const [saving,       setSaving]       = useState({});
  const [activeTab,    setActiveTab]    = useState('panoramica');
  const [logFilter,    setLogFilter]    = useState('tutti');
  const [editingId,    setEditingId]    = useState(null);
  const [showWizard,   setShowWizard]   = useState(false);

  const defaultCfg = (t) => ({
    attivo: true, ora_invio: t.scheduleDefault,
    giorni: ['lun','mar','mer','gio','ven','sab'], anticipo_ore: 24, note: '',
  });

  const [configs, setConfigs] = useState(() =>
    REMINDER_TYPES.reduce((a, t) => ({ ...a, [t.id]: defaultCfg(t) }), {})
  );

  const [wizard, setWizard] = useState({
    id:'', label:'', dest:'Allievo', ora_invio:'09:00',
    giorni:['lun','mar','mer','gio','ven','sab'], anticipo_ore:24, desc:'', template:'',
  });

  React.useEffect(() => { loadConfig(); loadLog(); }, []);

  const loadConfig = async () => {
    try {
      const sb = window.supabaseClient; if (!sb) return;
      const { data } = await sb.from('whatsapp_config').select('*');
      if (data && data.length > 0) {
        setConfigs(prev => {
          const next = { ...prev };
          data.forEach(row => {
            if (next[row.id]) next[row.id] = {
              attivo:      row.attivo !== false,
              ora_invio:   row.ora_invio   || next[row.id].ora_invio,
              giorni:      Array.isArray(row.giorni) ? row.giorni : next[row.id].giorni,
              anticipo_ore:row.anticipo_ore || 24,
              note:        row.note || '',
            };
          });
          return next;
        });
      }
    } catch(e) { console.warn('[WA config]', e?.message); }
  };

  const loadLog = async () => {
    setLogLoading(true);
    try {
      const sb = window.supabaseClient; if (!sb) return;
      // Usa select('*') — non richiedere 'tipo' esplicitamente perché potrebbe non esistere
      const { data, error, status } = await sb
        .from('whatsapp_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      console.log('[WA log] status:', status, 'count:', data?.length, 'error:', error?.message);

      if (error) {
        if (error.code === '42P01') {
          setLog([{ _errore: 'tabella_mancante' }]);
        } else {
          setLog([{ _errore: 'errore_query', msg: `${error.message} (${error.code})` }]);
        }
        setLogLoading(false);
        return;
      }
      setLog(data || []);
    } catch(e) {
      console.warn('[WA log catch]', e?.message);
      setLog([{ _errore: 'errore_query', msg: e?.message }]);
    }
    setLogLoading(false);
  };

  const toast = (ok, msg) => {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:999999;padding:14px 28px;border-radius:12px;font-family:"Open Sans",sans-serif;font-size:14px;font-weight:600;color:#fff;white-space:nowrap;box-shadow:0 8px 32px rgba(0,0,0,.35);' + (ok ? 'background:#16a34a' : 'background:#dc2626');
    el.textContent = (ok ? '✅  ' : '❌  ') + msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  };

  const saveConfig = async (id, cfg) => {
    setSaving(p => ({ ...p, [id]: true }));
    try {
      const sb = window.supabaseClient;
      if (sb) await sb.from('whatsapp_config').upsert(
        { id, attivo:cfg.attivo, ora_invio:cfg.ora_invio, giorni:cfg.giorni, anticipo_ore:cfg.anticipo_ore, note:cfg.note, updated_at: new Date().toISOString() },
        { onConflict: 'id' }
      );
      setConfigs(p => ({ ...p, [id]: cfg }));
      setEditingId(null);
      toast(true, 'Configurazione salvata');
    } catch(e) { toast(false, 'Errore: ' + e?.message); }
    setSaving(p => ({ ...p, [id]: false }));
  };

  const toggleAttivo = (id) => {
    const cfg = { ...configs[id], attivo: !configs[id].attivo };
    saveConfig(id, cfg);
  };

  const triggerReminder = async (tipoId) => {
    setSending(p => ({ ...p, [tipoId]: true }));
    try {
      const sb = window.supabaseClient;
      if (!sb) { toast(false, 'Supabase non disponibile'); setSending(p=>({...p,[tipoId]:false})); return; }
      // Recupera il token di sessione per l'Authorization header.
      // Nessun fallback a chiavi privilegiate: senza sessione valida l'azione fallisce.
      const { data: { session } } = await sb.auth.getSession();
      const token = session?.access_token;
      if (!token) { toast(false, 'Sessione scaduta: effettua di nuovo il login'); setSending(p=>({...p,[tipoId]:false})); return; }
      // fetch con il token di sessione — il CORS è gestito dall'Edge Function
      const res = await fetch(
        `${WA_SUPABASE_URL}/functions/v1/whatsapp-reminder?tipo=${tipoId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: '{}',
        }
      );
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        const n = json?.sent ?? json?.count ?? '';
        toast(true, `Reminder "${tipoId}" inviato!${n!==''?' ('+n+' messaggi)':''}`);
        setTimeout(loadLog, 2500);
      } else {
        const txt = await res.text().catch(() => res.status);
        toast(false, `Errore ${res.status}: ${txt}`);
      }
    } catch(e) {
      toast(false, 'Errore di rete: ' + e?.message + ' — verifica che l\'Edge Function abbia i CORS headers');
    }
    setSending(p => ({ ...p, [tipoId]: false }));
  };

  // Ora legale UE: dall'ultima domenica di marzo (01:00 UTC) all'ultima domenica di ottobre (01:00 UTC).
  // Calcolo deterministico, non dipende dal fuso del browser dell'admin.
  const isEuDst = (date) => {
    const y = date.getUTCFullYear();
    const lastSunday = (monthIdx) => { // monthIdx 0-based: 2=marzo, 9=ottobre
      const d = new Date(Date.UTC(y, monthIdx + 1, 0, 1, 0, 0));
      d.setUTCDate(d.getUTCDate() - d.getUTCDay());
      return d;
    };
    return date >= lastSunday(2) && date < lastSunday(9);
  };
  const romeUtcOffsetHours = (date) => isEuDst(date) ? 2 : 1;

  const cronExpr = (cfg, tipo) => {
    // Converte l'orario LOCALE italiano scelto nel pannello nell'equivalente UTC,
    // perché pg_cron su Supabase valuta la schedule in UTC.
    const [hh, mm] = (cfg.ora_invio || '09:00').split(':').map(Number);
    const off = romeUtcOffsetHours(new Date());
    let totalMin = ((hh * 60 + mm) - off * 60);
    totalMin = ((totalMin % 1440) + 1440) % 1440;
    const uh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const um = String(totalMin % 60).padStart(2, '0');
    return tipo === 'pagamento' ? `${um} ${uh} 1 * *` : `${um} ${uh} * * *`;
  };

  const alterJobSQL = (cfg, tipoId) => {
    const cron = cronExpr(cfg, tipoId);
    // Convenzione reale osservata su Supabase: "reminder-<tipo>", eccetto compleanno
    // che è stato creato come "whatsapp-reminder-compleanno" (nome irregolare)
    const jobName = tipoId === 'compleanno' ? 'whatsapp-reminder-compleanno' : `reminder-${tipoId}`;
    return `-- Verifica prima il nome esatto del job:\n` +
      `-- select jobid, jobname, schedule from cron.job order by jobname;\n` +
      `select cron.alter_job(\n` +
      `  (select jobid from cron.job where jobname = '${jobName}'),\n` +
      `  schedule => '${cron}'\n` +
      `); -- ${cfg.ora_invio || '09:00'} ora italiana → ${cron} UTC`;
  };

  const realLog     = log.filter(r => !r._errore);
  const logFiltrato = logFilter === 'tutti' ? realLog : realLog.filter(r => r.stato === logFilter);
  const statInviati = realLog.filter(r => r.stato === 'inviato').length;
  const statErrori  = realLog.filter(r => r.stato === 'errore').length;
  const statOggi    = realLog.filter(r => (r.created_at||'').startsWith(new Date().toISOString().split('T')[0])).length;
  const statAttivi  = REMINDER_TYPES.filter(t => configs[t.id]?.attivo !== false).length;
  const isAdmin     = ruolo === 'admin';

  const TABS = [
    { id:'panoramica', label:'⚙️ Panoramica' },
    { id:'log',        label:'📋 Log invii'  },
    { id:'istruzioni', label:'📖 Istruzioni' },
  ];

  const inputStyle = { width:'100%', boxSizing:'border-box', background:C.bg, border:`1px solid ${C.border}`, borderRadius:8, color:C.text, fontSize:13, padding:'9px 12px', fontFamily:"'Open Sans',sans-serif" };
  const labelStyle = { fontSize:11, color:C.textMuted, textTransform:'uppercase', letterSpacing:'0.07em', display:'block', marginBottom:6 };
  const codeStyle  = { background:'#1e1e2e', color:'#cdd6f4', borderRadius:10, padding:'14px 18px', fontSize:11, overflowX:'auto', lineHeight:1.7, margin:0, whiteSpace:'pre' };

  return React.createElement('div', { style:{ maxWidth:960, margin:'0 auto', padding:'28px 24px' } }

    /* ── Header ── */
    , React.createElement('div', { style:{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24 } }
      , React.createElement('div', null
        , React.createElement('h2', { style:{ fontFamily:"'Oswald',sans-serif", fontSize:28, fontWeight:600, margin:0 } }, '📱 Reminders WhatsApp')
        , React.createElement('p',  { style:{ fontSize:13, color:C.textMuted, marginTop:4 } }, 'Gestione notifiche automatiche · Meta Business API · pg_cron su Supabase')
      )
      , React.createElement('button', {
          onClick: loadLog,
          style:{ display:'flex', alignItems:'center', gap:6, padding:'8px 16px', borderRadius:8, border:`1px solid ${C.border}`, background:C.surface, color:C.textMuted, cursor:'pointer', fontSize:12, fontFamily:"'Open Sans',sans-serif" }
        }
        , React.createElement(Ic, { n:'refresh', size:13, stroke:C.textMuted }), ' Aggiorna log'
      )
    )

    /* ── Link a test singolo utente ─────────────────────────────────── */
    , React.createElement('div', { style: { background: C.tealBg, border: `1px solid ${C.tealBorder}`, borderRadius: 12,
        padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' } }
      , React.createElement('div', { style: { fontSize: 13, color: C.text, lineHeight: 1.5 } }
        , '🎯 ', React.createElement('strong', null, 'Vuoi testare su un singolo utente'), ' invece di inviare a tutti i numeri? '
        , 'Apri la scheda dell\'utente in Impostazioni → Utenti e usa il tab "Test".'
      )
      , onNavigate && React.createElement('button', {
          onClick: () => onNavigate('utenti'),
          style: { padding: '8px 16px', borderRadius: 8, border: 'none', background: C.teal, color: '#fff',
            cursor: 'pointer', fontSize: 12, fontWeight: 600, fontFamily: "'Open Sans',sans-serif", flexShrink: 0, whiteSpace: 'nowrap' }
        }, '👥 Vai a Utenti')
    )

    /* ── KPI strip ── */
    , React.createElement('div', { style:{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:24 } }
      , [ {label:'Inviati', value:statInviati, hex:C.green, icon:'check'},
          {label:'Errori',  value:statErrori,  hex:C.red,   icon:'alert'},
          {label:'Oggi',    value:statOggi,    hex:C.gold,  icon:'calendar'},
          {label:'Attivi',  value:statAttivi,  hex:C.teal,  icon:'bell'},
        ].map(k => React.createElement('div', { key:k.label, style:{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:12, padding:'16px 20px', display:'flex', alignItems:'center', gap:12 } }
          , React.createElement('div', { style:{ width:36, height:36, borderRadius:10, background:`${k.hex}18`, display:'flex', alignItems:'center', justifyContent:'center' } }
            , React.createElement(Ic, { n:k.icon, size:18, stroke:k.hex }))
          , React.createElement('div', null
            , React.createElement('div', { style:{ fontFamily:"'Oswald',sans-serif", fontSize:26, fontWeight:600, color:k.hex, lineHeight:1 } }, k.value)
            , React.createElement('div', { style:{ fontSize:11, color:C.textMuted, textTransform:'uppercase', letterSpacing:'0.07em', marginTop:3 } }, k.label)
          )
        ))
    )

    /* ── Tabs ── */
    , React.createElement('div', { style:{ display:'flex', gap:2, marginBottom:20, background:C.surface, borderRadius:10, padding:4, border:`1px solid ${C.border}`, width:'fit-content' } }
      , TABS.map(t => React.createElement('button', { key:t.id, onClick:()=>setActiveTab(t.id),
            style:{ padding:'8px 18px', borderRadius:7, border:'none', fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:"'Open Sans',sans-serif", transition:'all .12s',
              background: activeTab===t.id ? C.gold : 'none', color: activeTab===t.id ? '#fff' : C.textMuted } }
          , t.label))
    )

    /* ═══════════════ TAB PANORAMICA ═══════════════ */
    , activeTab === 'panoramica' && React.createElement('div', { style:{ display:'flex', flexDirection:'column', gap:12 } }
      , REMINDER_TYPES.map(tipo => {
          const cfg   = configs[tipo.id] || defaultCfg(tipo);
          const isEdit= editingId === tipo.id;
          const isOn  = cfg.attivo !== false;
          // tipo potrebbe non esistere come colonna — cerca nel lezione_id e dettaglio come fallback
          const VALID_TIPI = new Set(['individuale','collettivo','docente','pagamento','recupero','compleanno','concerto']);
          const matchTipo = (r) => {
            // Usa r.tipo SOLO se è un tipo reminder valido (non un wamid o stringa casuale)
            if (r.tipo && VALID_TIPI.has(r.tipo)) return r.tipo === tipo.id;
            // Fallback 1: lezione_id prefissato — "docente_xxx" → tipo docente
            const lid = String(r.lezione_id || '');
            if (lid.startsWith(tipo.id + '_')) return true;
            // Fallback 2: lezione_id è un UUID standard → tipo individuale/collettivo/recupero
            if (tipo.id === 'individuale' && lid.match(/^[0-9a-f-]{36}$/i)) return true;
            // Fallback 3: cerca nel dettaglio
            return (r.dettaglio||'').toLowerCase().includes(tipo.id);
          };
          const tLog  = log.filter(r => !r._errore && matchTipo(r));
          const last  = tLog[0];

          return React.createElement('div', { key:tipo.id,
              style:{ background:C.surface, border:`1px solid ${isOn ? C.border : 'rgba(220,38,38,.3)'}`, borderRadius:14, overflow:'hidden', opacity: isOn ? 1 : 0.8, transition:'all .2s' } }

            /* card header */
            , React.createElement('div', { style:{ padding:'16px 20px', display:'flex', alignItems:'center', gap:14 } }
              , React.createElement('div', { style:{ width:40, height:40, borderRadius:10, background:`${isOn?C.green:C.red}18`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 } }
                , React.createElement(Ic, { n:tipo.icon, size:18, stroke:isOn?C.green:C.red }))
              , React.createElement('div', { style:{ flex:1 } }
                , React.createElement('div', { style:{ fontSize:14, fontWeight:700, color:C.text, display:'flex', alignItems:'center', gap:8 } }
                  , tipo.label
                  , !isOn && React.createElement('span', { style:{ fontSize:10, background:C.redBg, color:C.red, border:`1px solid ${C.redBorder}`, borderRadius:20, padding:'2px 8px', fontWeight:600 } }, 'DISATTIVATO'))
                , React.createElement('div', { style:{ fontSize:12, color:C.textMuted, marginTop:2 } }, tipo.desc)
              )
              , React.createElement('div', { style:{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', justifyContent:'flex-end' } }
                , React.createElement('span', { style:{ fontSize:11, background:tipo.dest==='Docente'?C.tealBg:C.purpleBg, color:tipo.dest==='Docente'?C.teal:'#7c3aed', border:`1px solid ${tipo.dest==='Docente'?C.tealBorder:'rgba(139,92,246,.3)'}`, borderRadius:20, padding:'3px 10px', fontWeight:600 } }, tipo.dest)
                , React.createElement('span', { style:{ fontSize:11, background:C.bg, color:C.textMuted, border:`1px solid ${C.border}`, borderRadius:20, padding:'3px 10px', display:'flex', alignItems:'center', gap:4 } }
                  , React.createElement(Ic,{n:'clock',size:11,stroke:C.textDim}), ' ', cfg.ora_invio)
                /* toggle */
                , isAdmin && React.createElement('button', { onClick:()=>toggleAttivo(tipo.id),
                    style:{ padding:'6px 14px', borderRadius:8, border:`1px solid ${isOn?C.greenBorder:C.redBorder}`, background:isOn?C.greenBg:C.redBg, color:isOn?C.green:C.red, cursor:'pointer', fontSize:12, fontWeight:600, fontFamily:"'Open Sans',sans-serif", whiteSpace:'nowrap' } }
                  , isOn ? '🟢 Attivo' : '🔴 Inattivo')
                /* edit */
                , isAdmin && React.createElement('button', { onClick:()=>setEditingId(isEdit?null:tipo.id),
                    style:{ padding:'6px 12px', borderRadius:8, border:`1px solid ${isEdit?C.gold:C.border}`, background:isEdit?C.goldBg:'none', color:isEdit?C.gold:C.textMuted, cursor:'pointer', fontSize:12, fontFamily:"'Open Sans',sans-serif" } }
                  , React.createElement(Ic,{n:'edit',size:13,stroke:isEdit?C.gold:C.textMuted}))
                /* trigger */
                , isAdmin && React.createElement('button', { onClick:()=>triggerReminder(tipo.id),
                    disabled: sending[tipo.id] || !isOn,
                    style:{ display:'flex', alignItems:'center', gap:5, padding:'7px 14px', borderRadius:8, border:'none',
                      background: (!isOn||sending[tipo.id]) ? C.surface : '#25d366',
                      color: (!isOn||sending[tipo.id]) ? C.textMuted : '#fff',
                      cursor:(!isOn||sending[tipo.id])?'not-allowed':'pointer', fontSize:12, fontWeight:600, fontFamily:"'Open Sans',sans-serif", whiteSpace:'nowrap', opacity:!isOn?.4:1 } }
                  , sending[tipo.id] ? React.createElement(React.Fragment,null,React.createElement(Ic,{n:'clock',size:13,stroke:'currentColor'}),' Invio...') : '▶ Invia ora')
              )
            )

            /* pannello edit schedule */
            , isEdit && isAdmin && React.createElement('div', { style:{ borderTop:`1px solid ${C.goldDim}`, background:`${C.gold}06`, padding:'18px 20px' } }
              , React.createElement('div', { style:{ fontSize:12, fontWeight:700, color:C.gold, textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:14 } }, '⚙️ Modifica schedule')
              , React.createElement('div', { style:{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:14, marginBottom:14 } }
                , React.createElement('div', null
                  , React.createElement('label', { style:labelStyle }, 'Orario invio')
                  , React.createElement('input', { type:'time', value:cfg.ora_invio, style:inputStyle,
                      onChange:e=>setConfigs(p=>({...p,[tipo.id]:{...p[tipo.id],ora_invio:e.target.value}})) }))
                , React.createElement('div', null
                  , React.createElement('label', { style:labelStyle }, 'Anticipo (ore)')
                  , React.createElement('select', { value:cfg.anticipo_ore, style:{...inputStyle,appearance:'none'},
                      onChange:e=>setConfigs(p=>({...p,[tipo.id]:{...p[tipo.id],anticipo_ore:Number(e.target.value)}})) }
                    , [1,2,3,6,12,24,48].map(h=>React.createElement('option',{key:h,value:h}, h+' ore prima'))))
                , React.createElement('div', null
                  , React.createElement('label', { style:labelStyle }, 'Note interne')
                  , React.createElement('input', { type:'text', value:cfg.note||'', placeholder:'Solo giorni feriali…', style:inputStyle,
                      onChange:e=>setConfigs(p=>({...p,[tipo.id]:{...p[tipo.id],note:e.target.value}})) }))
              )
              /* giorni settimana */
              , React.createElement('div', { style:{ marginBottom:14 } }
                , React.createElement('label', { style:labelStyle }, 'Giorni di invio')
                , React.createElement('div', { style:{ display:'flex', gap:6, flexWrap:'wrap' } }
                  , GIORNI_SETTIMANA.map(g => {
                      const on = (cfg.giorni||[]).includes(g.id);
                      return React.createElement('button', { key:g.id,
                          onClick:()=>setConfigs(p=>{ const d=p[tipo.id].giorni||[]; return {...p,[tipo.id]:{...p[tipo.id],giorni:on?d.filter(x=>x!==g.id):[...d,g.id]}}; }),
                          style:{ padding:'6px 14px', borderRadius:20, border:`2px solid ${on?C.gold:C.border}`, background:on?C.goldBg:C.bg, color:on?C.gold:C.textMuted, cursor:'pointer', fontSize:12, fontWeight:on?600:400, fontFamily:"'Open Sans',sans-serif", transition:'all .12s' } }
                        , g.label);
                    })
                )
              )
              /* cron preview */
              , React.createElement('div', { style:{ background:C.bg, border:`1px solid ${C.border}`, borderRadius:8, padding:'10px 14px', fontSize:12, color:C.textMuted, marginBottom:14 } }
                , '🕐 pg_cron (UTC): '
                , React.createElement('code', { style:{ fontFamily:'monospace', background:`${C.gold}12`, color:C.gold, padding:'2px 8px', borderRadius:4 } }, cronExpr(cfg, tipo.id))
                , React.createElement('span',{style:{marginLeft:6}}, `— equivalente a ${cfg.ora_invio||'09:00'} ora italiana`)
              )
              , React.createElement('div', { style:{ display:'flex', alignItems:'flex-start', gap:10, background:`${C.gold}08`, border:`1px solid ${C.goldDim}`, borderRadius:8, padding:'10px 14px', marginBottom:14 } }
                , React.createElement('div', { style:{ flex:1, fontSize:12, color:C.textMuted, lineHeight:1.5 } }
                  , 'Salvare qui aggiorna solo la configurazione (attivo/giorni/note), NON il job pg_cron reale. '
                  , 'Per applicare davvero il nuovo orario, esegui questo SQL su Supabase → SQL Editor (verifica prima il nome del job, potrebbe non seguire questa convenzione):'
                  , React.createElement('pre', { style:{ background:C.bg, border:`1px solid ${C.border}`, borderRadius:6, padding:'8px 10px', marginTop:8, fontSize:11, fontFamily:'monospace', whiteSpace:'pre-wrap', overflowX:'auto' } }, alterJobSQL(cfg, tipo.id))
                )
                , React.createElement('button', { onClick:()=>{ navigator.clipboard.writeText(alterJobSQL(cfg, tipo.id)); },
                    style:{ padding:'6px 12px', borderRadius:8, border:`1px solid ${C.gold}`, background:C.goldBg, color:C.gold, cursor:'pointer', fontSize:11, fontWeight:600, fontFamily:"'Open Sans',sans-serif", whiteSpace:'nowrap', flexShrink:0 } }
                  , '📋 Copia SQL')
              )
              /* salva */
              , React.createElement('div', { style:{ display:'flex', gap:10, justifyContent:'flex-end' } }
                , React.createElement('button', { onClick:()=>setEditingId(null),
                    style:{ padding:'8px 18px', borderRadius:8, border:`1px solid ${C.border}`, background:'none', color:C.textMuted, cursor:'pointer', fontSize:13, fontFamily:"'Open Sans',sans-serif" } }, 'Annulla')
                , React.createElement('button', { onClick:()=>saveConfig(tipo.id, configs[tipo.id]), disabled:saving[tipo.id],
                    style:{ padding:'8px 18px', borderRadius:8, border:'none', background:C.gold, color:'#fff', cursor:saving[tipo.id]?'wait':'pointer', fontSize:13, fontWeight:600, fontFamily:"'Open Sans',sans-serif" } }
                  , saving[tipo.id] ? '⏳ Salvo…' : '✓ Salva config')
              )
            )

            /* stats footer */
            , React.createElement('div', { style:{ padding:'10px 20px 12px', borderTop:`1px solid ${C.border}`, background:C.bg, display:'flex', gap:20, flexWrap:'wrap' } }
              , React.createElement('span',{style:{fontSize:12,color:C.textMuted}}, React.createElement('span',{style:{color:C.green,fontWeight:600}}, tLog.filter(r=>r.stato==='inviato').length), ' inviati')
              , React.createElement('span',{style:{fontSize:12,color:C.textMuted}}, React.createElement('span',{style:{color:tLog.filter(r=>r.stato==='errore').length>0?C.red:C.textDim,fontWeight:600}}, tLog.filter(r=>r.stato==='errore').length), ' errori')
              , last && React.createElement('span',{style:{fontSize:12,color:C.textMuted}}, 'Ultimo: ', new Date(last.created_at).toLocaleString('it-IT',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}))
            )
          );
        })

      /* info box */
      , React.createElement('div', { style:{ marginTop:8, padding:'14px 18px', background:`${C.gold}08`, border:`1px solid ${C.goldDim}`, borderRadius:12, fontSize:13, color:C.textMuted, lineHeight:1.6 } }
        , React.createElement('strong',{style:{color:C.gold}}, '🤖 Scheduling automatico via pg_cron')
        , React.createElement('br',null)
        , 'Il servizio gira autonomamente su Supabase tramite pg_cron. L\'Edge Function legge da whatsapp_config solo se il reminder è attivo/disattivo — l\'orario mostrato qui è puramente informativo: il vero orario di invio è quello del job pg_cron su Supabase, che va aggiornato manualmente (usa il pulsante "📋 Copia SQL" nel pannello di modifica del singolo reminder).'
      )
    )

    /* ═══════════════ TAB LOG ═══════════════ */
    , activeTab === 'log' && React.createElement('div', null
      , React.createElement('div', { style:{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 } }
        , React.createElement('div', { style:{ display:'flex', gap:8 } }
          , [ {id:'tutti',label:`Tutti (${realLog.length})`}, {id:'inviato',label:`✅ Inviati (${statInviati})`}, {id:'errore',label:`❌ Errori (${statErrori})`} ]
            .map(f => React.createElement('button', { key:f.id, onClick:()=>setLogFilter(f.id),
                style:{ padding:'6px 14px', borderRadius:8, border:`1px solid ${logFilter===f.id?C.gold:C.border}`, background:logFilter===f.id?C.goldBg:'none', color:logFilter===f.id?C.gold:C.textMuted, cursor:'pointer', fontSize:12, fontFamily:"'Open Sans',sans-serif", fontWeight:logFilter===f.id?600:400 } }
              , f.label))
        )
        , React.createElement('button', { onClick:loadLog,
            style:{ display:'flex', alignItems:'center', gap:5, padding:'6px 14px', borderRadius:8, border:`1px solid ${C.border}`, background:C.surface, color:C.textMuted, cursor:'pointer', fontSize:12, fontFamily:"'Open Sans',sans-serif" } }
          , React.createElement(Ic,{n:'refresh',size:13,stroke:C.textMuted}), ' Ricarica')
      )
      , logLoading ? React.createElement('div',{style:{textAlign:'center',padding:40,color:C.textDim}},'⏳ Caricamento…')
        : log.length === 1 && log[0]?._errore === 'tabella_mancante'
        ? React.createElement('div',{style:{textAlign:'center',padding:32,background:`${C.red}08`,borderRadius:12,border:`1px solid ${C.redBorder}`,color:C.textMuted}}
            , React.createElement('div',{style:{fontSize:15,fontWeight:700,color:C.red,marginBottom:8}}, '⚠️ Tabella whatsapp_log non trovata')
            , React.createElement('div',{style:{fontSize:13}}, 'Esegui le migrazioni SQL indicate nel tab Istruzioni.')
          )
        : log.length === 1 && log[0]?._errore === 'errore_query'
        ? React.createElement('div',{style:{textAlign:'center',padding:32,background:`${C.red}08`,borderRadius:12,border:`1px solid ${C.redBorder}`,color:C.textMuted}}
            , React.createElement('div',{style:{fontSize:15,fontWeight:700,color:C.red,marginBottom:8}}, '⚠️ Errore query')
            , React.createElement('div',{style:{fontSize:13,fontFamily:'monospace'}}, log[0].msg || 'Controlla la console per dettagli.')
            , React.createElement('div',{style:{fontSize:12,color:C.textDim,marginTop:8}}, 'Potrebbe essere un problema di RLS — verifica che la policy "admin_all" sia attiva su whatsapp_log.')
          )
        : logFiltrato.length === 0 ? React.createElement('div',{style:{textAlign:'center',padding:40,background:C.surface,borderRadius:12,border:`1px solid ${C.border}`,color:C.textDim}},'📭 Nessun record trovato')
        : React.createElement('div', { style:{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:12, overflow:'hidden' } }
            , React.createElement('table',{style:{width:'100%',borderCollapse:'collapse'}}
              , React.createElement('thead',null
                , React.createElement('tr',{style:{background:C.bg,borderBottom:`2px solid ${C.border}`}}
                  , ['Data/Ora','Telefono','Tipo','Stato','Dettaglio'].map(h=>
                      React.createElement('th',{key:h,style:{padding:'10px 14px',textAlign:'left',fontSize:10,textTransform:'uppercase',letterSpacing:'0.08em',color:C.textMuted,fontWeight:600}},h))))
              , React.createElement('tbody',null
                , logFiltrato.slice(0,100).map((r,i)=>React.createElement('tr',{key:r.id||i,style:{borderBottom:`1px solid ${C.border}`,background:i%2===0?C.surface:C.bg}}
                    , React.createElement('td',{style:{padding:'9px 14px',fontSize:12,color:C.textMuted,whiteSpace:'nowrap'}}, r.created_at ? new Date(r.created_at).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : '—')
                    , React.createElement('td',{style:{padding:'9px 14px',fontSize:12,fontFamily:'monospace',color:C.text}}, r.telefono||'—')
                    , React.createElement('td',{style:{padding:'9px 14px'}}, (() => {
                        const VALID_T = new Set(['individuale','collettivo','docente','pagamento','recupero','compleanno','concerto']);
                        const lid = String(r.lezione_id||'');
                        // Ricava il tipo: preferisci r.tipo solo se è un tipo valido
                        let label = VALID_T.has(r.tipo) ? r.tipo
                          : lid.startsWith('docente_') ? 'docente'
                          : lid.startsWith('pagamento_') ? 'pagamento'
                          : lid.startsWith('compleanno_') ? 'compleanno'
                          : lid.match(/^[0-9a-f-]{36}$/i) ? 'lezione'
                          : '—';
                        return React.createElement('span',{style:{fontSize:11,background:C.bg,border:`1px solid ${C.border}`,borderRadius:20,padding:'2px 8px',color:C.textMuted}}, label);
                      })())
                    , React.createElement('td',{style:{padding:'9px 14px'}}, React.createElement('span',{style:{fontSize:11,fontWeight:600,background:r.stato==='inviato'?C.greenBg:C.redBg,color:r.stato==='inviato'?C.green:C.red,border:`1px solid ${r.stato==='inviato'?C.greenBorder:C.redBorder}`,borderRadius:20,padding:'3px 10px'}}, r.stato==='inviato'?'✅ Inviato':'❌ Errore'))
                    , React.createElement('td',{style:{padding:'9px 14px',fontSize:11,color:C.textMuted,maxWidth:260,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}, r.dettaglio||'—')
                  ))
              )
            )
            , logFiltrato.length>100 && React.createElement('div',{style:{padding:'10px',textAlign:'center',fontSize:12,color:C.textDim,borderTop:`1px solid ${C.border}`}}, `Mostrati 100 su ${logFiltrato.length}`)
          )
    )

    /* ═══════════════ TAB ISTRUZIONI ═══════════════ */
    , activeTab === 'istruzioni' && React.createElement('div', { style:{ display:'flex', flexDirection:'column', gap:20 } }

      /* wizard CTA */
      , isAdmin && React.createElement('div', { style:{ background:`${C.goldBg}`, border:`1px solid ${C.goldDim}`, borderRadius:16, padding:'24px 28px', display:'flex', alignItems:'center', justifyContent:'space-between', gap:16 } }
        , React.createElement('div', null
          , React.createElement('div',{style:{fontSize:16,fontWeight:700,color:C.gold,marginBottom:4}}, '🧙 Crea nuovo reminder')
          , React.createElement('div',{style:{fontSize:13,color:C.textMuted}}, 'Usa il wizard per generare il codice pronto per Edge Function, REMINDER_TYPES e pg_cron SQL')
        )
        , React.createElement('button', { onClick:()=>setShowWizard(true),
            style:{ padding:'12px 28px', borderRadius:10, border:'none', background:C.gold, color:'#fff', cursor:'pointer', fontSize:14, fontWeight:700, fontFamily:"'Open Sans',sans-serif", whiteSpace:'nowrap', boxShadow:'0 4px 16px rgba(0,0,0,.2)' } }
          , '🚀 Avvia wizard')
      )

      /* step 1 */
      , React.createElement('div',{style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:'20px 24px'}}
        , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:12,marginBottom:12}}
          , React.createElement('div',{style:{width:28,height:28,borderRadius:'50%',background:C.gold,color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:700,flexShrink:0}},'1')
          , React.createElement('h3',{style:{margin:0,fontSize:15,fontWeight:700}},'Crea la tabella whatsapp_config su Supabase'))
        , React.createElement('p',{style:{fontSize:13,color:C.textMuted,marginBottom:10}},'Esegui questo SQL nel SQL Editor di Supabase (una tantum):')
        , React.createElement('pre',{style:codeStyle},
`CREATE TABLE IF NOT EXISTS public.whatsapp_config (
  id          text PRIMARY KEY,
  attivo      boolean NOT NULL DEFAULT true,
  ora_invio   text NOT NULL DEFAULT '09:00',
  giorni      jsonb DEFAULT '["lun","mar","mer","gio","ven","sab"]',
  anticipo_ore integer DEFAULT 24,
  note        text,
  updated_at  timestamptz DEFAULT now()
);
ALTER TABLE public.whatsapp_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin_all" ON public.whatsapp_config
  FOR ALL TO authenticated USING(true) WITH CHECK(true);`)
      )

      /* step 2 */
      , React.createElement('div',{style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:'20px 24px'}}
        , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:12,marginBottom:12}}
          , React.createElement('div',{style:{width:28,height:28,borderRadius:'50%',background:C.gold,color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:700,flexShrink:0}},'2')
          , React.createElement('h3',{style:{margin:0,fontSize:15,fontWeight:700}},'Struttura dell\'Edge Function (Deno/TypeScript)'))
        , React.createElement('p',{style:{fontSize:13,color:C.textMuted,marginBottom:10}},'Template base da copiare in ', React.createElement('code',{style:{background:C.bg,padding:'1px 6px',borderRadius:4}},'supabase/functions/whatsapp-reminder/index.ts'),':')
        , React.createElement('pre',{style:codeStyle},
`import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js";

serve(async (req) => {
  const tipo = new URL(req.url).searchParams.get("tipo") ?? "";
  const sb   = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  // 1. Leggi config — se disattivato esci subito
  const { data: cfg } = await sb.from("whatsapp_config")
    .select("*").eq("id", tipo).maybeSingle();
  if (cfg && !cfg.attivo)
    return new Response(JSON.stringify({ skip: "reminder disattivato" }));

  // 2. Recupera destinatari dal DB (esempio lezioni di domani)
  const domani = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  const { data: lezioni } = await sb.from("lezioni")
    .select("*, studenti(nome, telefono)")
    .eq("data", domani);

  let sent = 0;
  for (const lez of lezioni ?? []) {
    const tel = lez.studenti?.telefono;
    if (!tel) continue;
    const msg = \`Ciao \${lez.studenti.nome}! Reminder lezione domani 🎵\`;
    // 3. Chiama Meta WhatsApp API
    const res = await fetch(\`https://graph.facebook.com/v18.0/\${PHONE_ID}/messages\`, {
      method: "POST",
      headers: { "Authorization": \`Bearer \${WA_TOKEN}\`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product:"whatsapp", to: tel, type:"text", text:{ body: msg } })
    });
    const stato = res.ok ? "inviato" : "errore";
    // 4. Log
    await sb.from("whatsapp_log").insert({ tipo, telefono: tel, lezione_id: lez.id, stato });
    if (res.ok) sent++;
  }
  return new Response(JSON.stringify({ ok: true, sent }));
});`)
      )

      /* step 3 */
      , React.createElement('div',{style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:'20px 24px'}}
        , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:12,marginBottom:12}}
          , React.createElement('div',{style:{width:28,height:28,borderRadius:'50%',background:C.gold,color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:700,flexShrink:0}},'3')
          , React.createElement('h3',{style:{margin:0,fontSize:15,fontWeight:700}},'Registra il pg_cron per lo scheduling automatico'))
        , React.createElement('p',{style:{fontSize:13,color:C.textMuted,marginBottom:10}},'Esegui su Supabase → Database → Cron Jobs (o SQL Editor):')
        , React.createElement('pre',{style:codeStyle},
`SELECT cron.schedule(
  'whatsapp-TIPO',             -- nome univoco del job
  '0 9 * * *',                 -- cron expression
  $$
    SELECT net.http_post(
      url     := 'https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/whatsapp-reminder?tipo=TIPO',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || 'SERVICE_ROLE_KEY',
        'Content-Type',  'application/json'
      ),
      body    := '{}'::jsonb
    );
  $$
);

-- Cron expressions utili:
-- Ogni giorno ore 9:00   →  0 9 * * *
-- 1° del mese ore 9:00   →  0 9 1 * *
-- Ogni lunedì ore 8:00   →  0 8 * * 1
-- Ogni giorno ore 8:30   →  30 8 * * *`)
      )

      /* step 4 */
      , React.createElement('div',{style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:'20px 24px'}}
        , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:12,marginBottom:12}}
          , React.createElement('div',{style:{width:28,height:28,borderRadius:'50%',background:C.gold,color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:700,flexShrink:0}},'4')
          , React.createElement('h3',{style:{margin:0,fontSize:15,fontWeight:700}},'Aggiungi il nuovo tipo a questa scheda'))
        , React.createElement('p',{style:{fontSize:13,color:C.textMuted,marginBottom:10}},'In app-root.js, aggiungi un oggetto all\'array ', React.createElement('code',{style:{background:C.bg,padding:'1px 6px',borderRadius:4}},'REMINDER_TYPES'),':')
        , React.createElement('pre',{style:codeStyle},
`{ id:'nuovo_tipo',   label:'Nome visualizzato',  icon:'bell',
  dest:'Allievo',    scheduleDefault:'09:00',
  cronDefault:'0 9 * * *',
  desc:'Breve descrizione di cosa fa' },`)
      )
    )

    /* ═══════════════ WIZARD MODAL ═══════════════ */
    , showWizard && React.createElement(React.Fragment, null
      , React.createElement('div',{onClick:()=>setShowWizard(false),style:{position:'fixed',inset:0,zIndex:9998,background:'rgba(0,0,0,.65)',backdropFilter:'blur(3px)'}})
      , React.createElement('div',{style:{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',zIndex:9999,background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,width:640,maxWidth:'calc(100vw - 32px)',maxHeight:'88vh',overflow:'auto',boxShadow:'0 20px 60px rgba(0,0,0,.4)',fontFamily:"'Open Sans',sans-serif"}}

        /* modal header */
        , React.createElement('div',{style:{padding:'20px 24px',borderBottom:`1px solid ${C.border}`,display:'flex',alignItems:'center',justifyContent:'space-between',position:'sticky',top:0,background:C.surface,zIndex:1}}
          , React.createElement('div',null
            , React.createElement('div',{style:{fontSize:16,fontWeight:700,color:C.gold}},'🧙 Wizard nuovo reminder')
            , React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginTop:2}},'Compila i campi — il codice viene generato automaticamente'))
          , React.createElement('button',{onClick:()=>setShowWizard(false),style:{background:'none',border:'none',cursor:'pointer',color:C.textMuted,fontSize:22,lineHeight:1}},'×')
        )

        /* modal body */
        , React.createElement('div',{style:{padding:'20px 24px',display:'flex',flexDirection:'column',gap:16}}

          , React.createElement('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:14}}
            , React.createElement('div',null
              , React.createElement('label',{style:labelStyle},'ID univoco *')
              , React.createElement('input',{type:'text',value:wizard.id,placeholder:'es. saggio_annuale',style:{...inputStyle,border:`1px solid ${wizard.id?C.border:'rgba(139,92,246,.5)'}`},
                  onChange:e=>setWizard(p=>({...p,id:e.target.value.toLowerCase().replace(/\s+/g,'_')}))}))
            , React.createElement('div',null
              , React.createElement('label',{style:labelStyle},'Nome visualizzato *')
              , React.createElement('input',{type:'text',value:wizard.label,placeholder:'es. Saggio di fine anno',style:inputStyle,
                  onChange:e=>setWizard(p=>({...p,label:e.target.value}))}))
            , React.createElement('div',null
              , React.createElement('label',{style:labelStyle},'Destinatario')
              , React.createElement('select',{value:wizard.dest,style:{...inputStyle,appearance:'none'},onChange:e=>setWizard(p=>({...p,dest:e.target.value}))}
                , React.createElement('option',{value:'Allievo'},'Allievo')
                , React.createElement('option',{value:'Docente'},'Docente')
                , React.createElement('option',{value:'Entrambi'},'Entrambi')))
            , React.createElement('div',null
              , React.createElement('label',{style:labelStyle},'Orario invio')
              , React.createElement('input',{type:'time',value:wizard.ora_invio,style:inputStyle,onChange:e=>setWizard(p=>({...p,ora_invio:e.target.value}))}))
          )
          , React.createElement('div',null
            , React.createElement('label',{style:labelStyle},'Descrizione breve')
            , React.createElement('input',{type:'text',value:wizard.desc,placeholder:'Cosa fa questo reminder?',style:inputStyle,onChange:e=>setWizard(p=>({...p,desc:e.target.value}))}))
          , React.createElement('div',null
            , React.createElement('label',{style:labelStyle},'Template messaggio (opzionale)')
            , React.createElement('textarea',{value:wizard.template,rows:3,placeholder:'Ciao {{nome}}! 🎵 Reminder: {{evento}} il {{data}} alle {{ora}}.',style:{...inputStyle,resize:'vertical',lineHeight:1.5},onChange:e=>setWizard(p=>({...p,template:e.target.value}))}))

          /* codice generato */
          , wizard.id && wizard.label && React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:12}}
            , React.createElement('div',{style:{fontSize:11,color:C.gold,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.07em'}},'📋 1. Aggiungi a REMINDER_TYPES in app-root.js')
            , React.createElement('pre',{style:{...codeStyle,userSelect:'all'}},
`{ id:'${wizard.id}', label:'${wizard.label}', icon:'bell',
  dest:'${wizard.dest}', scheduleDefault:'${wizard.ora_invio}',
  cronDefault:'${cronExpr({ora_invio:wizard.ora_invio}, wizard.id)}', // UTC — equivale a ${wizard.ora_invio} ora italiana
  desc:'${wizard.desc||'Nuovo reminder'}' },`)

            , React.createElement('div',{style:{fontSize:11,color:C.gold,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.07em'}},'📋 2. SQL pg_cron da eseguire su Supabase')
            , React.createElement('pre',{style:{...codeStyle,userSelect:'all'}},
`-- Nota: orario già convertito da locale italiano a UTC (pg_cron valuta in UTC)
SELECT cron.schedule(
  'whatsapp-${wizard.id}',
  '${cronExpr({ora_invio:wizard.ora_invio}, wizard.id)}',
  $$SELECT net.http_post(
    url     := '${WA_SUPABASE_URL}/functions/v1/whatsapp-reminder?tipo=${wizard.id}',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || 'SERVICE_ROLE_KEY',
      'Content-Type',  'application/json'),
    body    := '{}'::jsonb);$$);`)
          )

          , React.createElement('div',{style:{display:'flex',gap:10,justifyContent:'flex-end',paddingTop:4}}
            , React.createElement('button',{onClick:()=>setShowWizard(false),style:{padding:'9px 20px',borderRadius:8,border:`1px solid ${C.border}`,background:'none',color:C.textMuted,cursor:'pointer',fontSize:13,fontFamily:"'Open Sans',sans-serif"}},'Chiudi')
            , wizard.id && wizard.label && React.createElement('button',{
                onClick:()=>{
                  const code=`{ id:'${wizard.id}', label:'${wizard.label}', icon:'bell', dest:'${wizard.dest}', scheduleDefault:'${wizard.ora_invio}', cronDefault:'${cronExpr({ora_invio:wizard.ora_invio}, wizard.id)}', desc:'${wizard.desc}' },`;
                  navigator.clipboard?.writeText(code);
                  toast(true,'Codice copiato negli appunti!');
                },
                style:{padding:'9px 20px',borderRadius:8,border:'none',background:C.gold,color:'#fff',cursor:'pointer',fontSize:13,fontWeight:600,fontFamily:"'Open Sans',sans-serif"}}
              ,'📋 Copia REMINDER_TYPES')
          )
        )
      )
    )
  );
};

const NotificheView = ({ notifiche: propNotifiche, setNotifiche, ruolo, appUser, lessons, students, richieste }) => {
  const isMobile = useIsMobile();
  const [filter, setFilter] = useState('non_lette');
  const [marking, setMarking] = useState(false);
  const [allNotifiche, setAllNotifiche] = useState(null);
  const [loading, setLoading] = useState(false);
  // Tiene traccia dei live ID già "letti" durante la sessione
  const [dismissedLiveIds, setDismissedLiveIds] = useState(new Set());

  const myId      = appUser?.allievoId || appUser?.docenteId || null;
  const myNome    = appUser?.nome || '';
  const myRuolo   = ruolo || 'admin';

  // Risolvi il teacherKey del docente loggato per matching nome
  const myDocenteTeacherKey = React.useMemo(function() {
    if (myRuolo !== 'docente') return '';
    var allDoc = window.__docenti__ || [];
    var rec = myId
      ? allDoc.find(function(d){ return String(d.id) === String(myId); })
      : allDoc.find(function(d){ return (d.nome||'').toLowerCase() === myNome.toLowerCase(); });
    return rec ? (rec.teacherKey || rec.nome || myNome) : myNome;
  }, [myRuolo, myId, myNome]);

  // Speculare al teacherKey del docente: risolve il nome "ufficiale" dello studente
  // (tabella studenti) invece di affidarsi solo al nome del profilo di login, che
  // potrebbe differire (es. account creato dal genitore con un nome diverso)
  const myAllievoKey = React.useMemo(function() {
    if (myRuolo !== 'allievo') return '';
    var allStu = (window.__FM_DATA__ && window.__FM_DATA__.students) || [];
    var rec = myId
      ? allStu.find(function(s){ return String(s.id) === String(myId); })
      : allStu.find(function(s){ return (s.name||s.nome||'').toLowerCase() === myNome.toLowerCase(); });
    return rec ? (rec.name || rec.nome || myNome) : myNome;
  }, [myRuolo, myId, myNome]);

  // Funzione di matching notifica → utente corrente
  const matchNotifica = function(n) {
    // 1. Filtra per ruolo — deve corrispondere esattamente
    if (!n.destinatario_ruolo || n.destinatario_ruolo !== myRuolo) return false;
    // 2. Band: vede solo notifiche relative alla sala prove
    if (myRuolo === 'band') {
      const tipiSala = ['sala_prove_richiesta','sala_prove_approvata','sala_prove_rifiutata','messaggio_band'];
      return tipiSala.includes(n.tipo) || (n.titolo||'').toLowerCase().includes('sala');
    }
    // 3. Per admin: vede solo le notifiche destinate ad admin
    if (myRuolo === 'admin') return true;
    // 4. Notifica broadcast (nessun destinatario specifico) → visibile a tutto il ruolo
    if (!n.destinatario_id && !n.destinatario_nome) return true;
    // 5. Match per ID specifico
    if (myId && n.destinatario_id && String(n.destinatario_id) === String(myId)) return true;
    // 6. Match per nome (docente: confronto con teacherKey e nome; allievo: idem con allievoKey)
    const destNome = (n.destinatario_nome||'').toLowerCase().trim();
    const mieiNomi = [myNome, myDocenteTeacherKey, myAllievoKey].filter(Boolean).map(s=>s.toLowerCase().trim());
    return mieiNomi.some(function(mn) {
      return destNome === mn || destNome.includes(mn) || mn.includes(destNome);
    });
  };

  // Carica notifiche al mount — filtro server-side stretto per ruolo + id
  React.useEffect(function() {
    const sb = window.supabaseClient;
    if (!sb) return;
    setLoading(true);

    sb.from('notifiche')
      .select('*')
      .eq('destinatario_ruolo', myRuolo)
      .order('created_at', {ascending:false})
      .limit(200)
      .then(function(r) {
        setLoading(false);
        if (!r.data) return;
        // Filtra ulteriormente lato client per destinatario specifico
        setAllNotifiche(r.data.filter(matchNotifica));
      });
  }, [myRuolo, myId, myNome, myDocenteTeacherKey]);

  // Filtra anche la prop (fallback pre-caricamento)
  const _filterNotifiche = function(arr) {
    return (arr||[]).filter(matchNotifica).sort(function(a,b){ return (b.created_at||'').localeCompare(a.created_at||''); });
  };

  // Genera notifiche "live" dagli stessi dati della campanella (lezioni senza presenza, recuperi scaduti, richieste)
  const liveNotifiche = React.useMemo(function() {
    // Band e allievo: nessuna notifica live (solo notifiche DB esplicite)
    if (myRuolo === 'band' || myRuolo === 'allievo') return [];
    const oggi = new Date(); oggi.setHours(0,0,0,0);
    const todayStr = oggi.toISOString().split('T')[0];
    const results = [];
    const allLessons = lessons || [];
    const mieLessons = myRuolo === 'docente'
      ? allLessons.filter(function(l){ const tk = (myDocenteTeacherKey||myNome).toLowerCase(); return tk && (l.teacher||'').toLowerCase().includes(tk); })
      : allLessons;

    // Lezioni senza presenza passate
    // [FM-BELL-NO-DA-RECUPERARE] le lezioni "Da recuperare" (inRecupero=true, attendance vuota)
    // hanno un loro stato e sono gestite nella tab Recuperi: non sono "senza presenza".
    const _daRecuperare = function(l){ return l.inRecupero === true || l.attendance === 'in_recupero'; };
    const senzaPresenza = mieLessons.filter(function(l){
      return l.date && l.date < todayStr && l.tipo !== 'riunione' && !l.attendance && l.attendance !== 'recuperata' && l.attendance !== 'recupero' && !_daRecuperare(l);
    });
    if (senzaPresenza.length > 0) {
      results.push({ id:'__live_senza_presenza__', letto:false, destinatario_ruolo:myRuolo, tipo:'avviso_presenza',
        titolo: senzaPresenza.length + (senzaPresenza.length>1?' lezioni senza presenza':" lezione senza presenza"),
        messaggio: senzaPresenza.slice(0,4).map(function(l){ return (l.student||l.courseName||'—')+' · '+(l.date||''); }).join('; '),
        created_at: todayStr+'T08:00:00', _isLive:true });
    }

    // Recuperi scaduti
    // Per il DOCENTE nessuna notifica sulle lezioni da recuperare (gestite nella tab Recuperi)
    const recuperiScaduti = myRuolo === 'docente' ? [] : mieLessons.filter(function(l){ return l.inRecupero && l.recuperoScadenza && l.recuperoScadenza < todayStr; });
    if (recuperiScaduti.length > 0) {
      results.push({ id:'__live_recuperi_scaduti__', letto:false, destinatario_ruolo:myRuolo, tipo:'recupero_scaduto',
        titolo: recuperiScaduti.length + (recuperiScaduti.length>1?' recuperi scaduti':' recupero scaduto'),
        messaggio: recuperiScaduti.slice(0,4).map(function(l){ return (l.student||'—')+' — scaduto il '+l.recuperoScadenza; }).join('; '),
        created_at: todayStr+'T07:00:00', _isLive:true });
    }

    // Richieste di recupero in attesa
    const richiesteAttesa = (richieste||[]).filter(function(r){ return r.stato === 'in_attesa' || !r.stato; });
    if (richiesteAttesa.length > 0) {
      results.push({ id:'__live_richieste__', letto:false, destinatario_ruolo:myRuolo, tipo:'recupero_richiesto',
        titolo: richiesteAttesa.length + (richiesteAttesa.length>1?' richieste di recupero in attesa':' richiesta di recupero in attesa'),
        messaggio: richiesteAttesa.slice(0,4).map(function(r){ return r.allievo_nome||'—'; }).join(', '),
        created_at: todayStr+'T06:00:00', _isLive:true });
    }

    // Allievi che superano la soglia lezioni individuali nel mese corrente (solo admin)
    if (myRuolo === 'admin') {
      const now2 = new Date();
      const meseCurr = now2.getMonth() + 1;
      const annoCurr = now2.getFullYear();
      // Leggi soglia da config globale (window.__FM_DATA__.config) o default 4
      const cfgGlob = window.__FM_DATA__ && window.__FM_DATA__.config;
      const SOGLIA_IND_GLOB = (cfgGlob && cfgGlob.sogliaLezioniIndividuali != null) ? Number(cfgGlob.sogliaLezioniIndividuali) : 4;
      const MESI_N = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
      const stArr = students || [];
      const getSoglia = function(nomeStudente) {
        const st = stArr.find(function(s){ return (s.name||s.nome||'').toLowerCase() === (nomeStudente||'').toLowerCase(); });
        if (st && st.sogliaIndividualeEcc != null) return Number(st.sogliaIndividualeEcc);
        return SOGLIA_IND_GLOB;
      };
      const conteggioPerAllievo = {};
      allLessons.forEach(function(l) {
        if (l.tipo === 'collettivo' || l.tipo === 'prova' || l.tipo === 'sala_prove' || l.tipo === 'recupero' || l.tipo === 'riunione') return;
        if (l.attendance === 'recuperata') return;
        if (!l.date) return;
        const parts = (l.date||'').split('-').map(Number);
        if (parts[0] !== annoCurr || parts[1] !== meseCurr) return;
        const key = l.student || String(l.studentId||'');
        if (!key) return;
        conteggioPerAllievo[key] = (conteggioPerAllievo[key]||0) + 1;
      });
      const superanoSoglia = Object.entries(conteggioPerAllievo)
        .filter(function([nome, c]){ return c > getSoglia(nome); })
        .map(function([nome, count]){ return nome + ' (' + count + '/' + getSoglia(nome) + ')'; });
      if (superanoSoglia.length > 0) {
        results.push({ id:'__live_lezioni_extra__', letto:false, destinatario_ruolo:'admin', tipo:'lezioni_extra',
          titolo: superanoSoglia.length + ' allievo' + (superanoSoglia.length>1?'i':'') + ' oltre la soglia lezioni ind. di ' + MESI_N[meseCurr-1],
          messaggio: superanoSoglia.slice(0,5).join(' · '),
          created_at: todayStr+'T05:00:00', _isLive:true });
      }
    }
    return results;
  }, [myRuolo, myNome, myDocenteTeacherKey, lessons, richieste, students]);

  // Unione DB + live, ordinate per data
  const mieNotifiche = React.useMemo(function() {
    const db = allNotifiche !== null ? allNotifiche : _filterNotifiche(propNotifiche);
    // Le live vengono filtrate: se l'ID è nei dismissed, vengono mostrate come lette
    const live = liveNotifiche.map(n => dismissedLiveIds.has(n.id) ? {...n, letto:true} : n);
    return [...live, ...db].sort(function(a,b){ return (b.created_at||'').localeCompare(a.created_at||''); });
  }, [allNotifiche, propNotifiche, liveNotifiche, dismissedLiveIds]);

  const nonLette = mieNotifiche.filter(n => !n.letto);
  const mostrate = filter === 'non_lette' ? nonLette : mieNotifiche;

  const markAllRead = async () => {
    if (!nonLette.length) return;
    setMarking(true);

    // Separa notifiche live (no DB) da quelle reali del DB
    const liveIds = nonLette.filter(n => n._isLive).map(n => n.id);
    const dbIds   = nonLette.filter(n => !n._isLive && n.id).map(n => n.id);

    // Marca le live come lette nello stato locale (non esistono su DB)
    if (liveIds.length > 0) {
      setDismissedLiveIds(prev => new Set([...prev, ...liveIds]));
    }

    // Marca le DB come lette su Supabase
    const sb = window.supabaseClient;
    if (sb && dbIds.length > 0) {
      await sb.from('notifiche').update({letto:true}).in('id', dbIds);
      const updater = p => (p||[]).map(n => dbIds.includes(n.id) ? {...n, letto:true} : n);
      setAllNotifiche(updater);
      setNotifiche(updater);
    }
    setMarking(false);
  };

  const markOneRead = async (n) => {
    if (n.letto) return;
    if (n._isLive) {
      // Notifica live: segna come letta solo in stato locale
      setDismissedLiveIds(prev => new Set([...prev, n.id]));
      return;
    }
    const sb = window.supabaseClient;
    if (sb) await sb.from('notifiche').update({letto:true}).eq('id', n.id);
    const updater = p => (p||[]).map(x => x.id===n.id ? {...x, letto:true} : x);
    setAllNotifiche(updater);
    setNotifiche(updater);
  };

  // Elimina una notifica (disponibile per tutti i ruoli). Per le notifiche "live"
  // (calcolate al volo, non su DB) equivale a un dismiss solo locale.
  const deleteOne = async (n, ev) => {
    if (ev) { ev.stopPropagation(); ev.preventDefault(); }
    if (n._isLive) {
      setDismissedLiveIds(prev => new Set([...prev, n.id]));
      return;
    }
    const sb = window.supabaseClient;
    if (sb) {
      const { data, error } = await sb.from('notifiche').delete().eq('id', n.id).select();
      if (error) { console.warn('[FM] errore eliminazione notifica:', error.message); alert('Errore durante l\'eliminazione: ' + error.message); return; }
      if (!data || data.length === 0) {
        // Nessuna riga eliminata: quasi certamente bloccato da una policy RLS (DELETE) su Supabase,
        // non un errore visibile. Non aggiorniamo lo stato locale per non mostrare come eliminata
        // una notifica che in realtà è ancora nel database.
        console.warn('[FM] delete su notifiche: 0 righe eliminate (probabile RLS mancante per DELETE)');
        alert('Impossibile eliminare la notifica: permessi insufficienti sul database (RLS). Contatta l\'amministratore per verificare la policy DELETE sulla tabella "notifiche".');
        return;
      }
    }
    const updater = p => (p||[]).filter(x => x.id !== n.id);
    setAllNotifiche(updater);
    setNotifiche(updater);
  };

  const tipoIcon = (tipo) => {
    if (!tipo) return '🔔';
    if (tipo.includes('recupero')) return '🔄';
    if (tipo.includes('approvato')||tipo.includes('ufficiale')) return '✅';
    if (tipo.includes('rifiutato')) return '❌';
    if (tipo.includes('confermato')) return '✅';
    return '🔔';
  };

  return React.createElement('div', {style:{maxWidth:700, margin:'0 auto', padding: isMobile ? '16px 12px' : '28px 24px'}}
    // Header
    , React.createElement('div', {style: isMobile
        ? {display:'flex', flexDirection:'column', gap:12, marginBottom:20}
        : {display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:24}}
      , React.createElement('div', null
        , React.createElement('h2', {style:{fontFamily:"'Oswald',sans-serif",fontSize: isMobile ? 22 : 28,fontWeight:600,margin:0}}, '🔔 Notifiche')
        , React.createElement('p', {style:{fontSize:13,color:C.textMuted,marginTop:4}},
            nonLette.length > 0 ? `${nonLette.length} non lette su ${mieNotifiche.length} totali` : `${mieNotifiche.length} notifiche · tutte lette`)
      )
      , React.createElement('div', {style: isMobile
          ? {display:'flex', flexDirection:'column', gap:8, width:'100%'}
          : {display:'flex',gap:8,flexShrink:0}}
          , nonLette.length > 0 && React.createElement('button', {
              onClick: markAllRead, disabled: marking,
              style:{padding: isMobile ? '10px 14px' : '9px 18px', borderRadius:8,border:'none',background:C.green,color:'#fff',
                fontSize:13,fontWeight:600,cursor:marking?'wait':'pointer',fontFamily:"'Open Sans',sans-serif",opacity:marking?0.7:1,
                width: isMobile ? '100%' : undefined, boxSizing:'border-box'}}
            , marking ? '...' : `✓ Segna tutte come lette (${nonLette.length})`
          )
          , mieNotifiche.some(n => n.letto && !n._isLive) && React.createElement('button', {
              onClick: async () => {
                if (!window.confirm('Eliminare tutte le notifiche già lette? L\'azione è definitiva.')) return;
                const sb = window.supabaseClient;
                const idsLette = mieNotifiche.filter(n => n.letto && !n._isLive).map(n => n.id);
                if (sb && idsLette.length > 0) {
                  const { data, error } = await sb.from('notifiche').delete().in('id', idsLette).select();
                  if (error) { alert('Errore durante l\'eliminazione: ' + error.message); return; }
                  const eliminate = new Set((data||[]).map(x => x.id));
                  if (eliminate.size === 0) {
                    alert('Impossibile eliminare le notifiche: permessi insufficienti sul database (RLS). Contatta l\'amministratore per verificare la policy DELETE sulla tabella "notifiche".');
                    return;
                  }
                  const updater = p => (p||[]).filter(x => !eliminate.has(x.id));
                  setAllNotifiche(updater);
                  setNotifiche(updater);
                  if (eliminate.size < idsLette.length) {
                    alert(`Eliminate ${eliminate.size} su ${idsLette.length} notifiche: alcune non sono state eliminate per permessi insufficienti.`);
                  }
                }
              },
              style:{padding: isMobile ? '10px 14px' : '9px 18px', borderRadius:8,border:`1px solid ${C.border}`,background:C.surface,color:C.textMuted,
                fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:"'Open Sans',sans-serif",
                width: isMobile ? '100%' : undefined, boxSizing:'border-box'}}
            , '🗑️ Elimina lette'
          )
        )
    )
    // Filter tabs
    , React.createElement('div', {style:{display:'flex',gap:4,marginBottom:16,background:C.surface,borderRadius:10,padding:4,border:`1px solid ${C.border}`,width:'fit-content'}}
      , ['non_lette','tutte'].map(f => React.createElement('button', {key:f,
            onClick:()=>setFilter(f),
            style:{padding:'7px 16px',borderRadius:7,border:'none',fontSize:12,fontWeight:600,cursor:'pointer',
              fontFamily:"'Open Sans',sans-serif",transition:'all .12s',
              background: filter===f ? C.gold : 'none',
              color: filter===f ? '#fff' : C.textMuted}}
          , f==='non_lette' ? `Non lette${nonLette.length>0?' ('+nonLette.length+')':''}` : 'Tutte'
        ))
    )
    // List
    , mostrate.length === 0
      ? React.createElement('div', {style:{textAlign:'center',padding:'40px 20px',color:C.textDim,background:C.surface,borderRadius:12,border:`1px solid ${C.border}`}}
          , React.createElement('div', {style:{fontSize:32,marginBottom:8}}, filter==='non_lette'?'📭':'🔔')
          , filter==='non_lette' ? 'Nessuna notifica da leggere' : 'Nessuna notifica'
        )
      : React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:6}}
          , mostrate.map(n => React.createElement('div', {
              key: n.id,
              onClick: ()=>markOneRead(n),
              style:{
                background: n.letto ? C.surface : `${C.gold}08`,
                border: `1px solid ${n.letto ? C.border : C.goldDim}`,
                borderRadius:12, padding:'14px 18px',
                display:'flex', gap:14, alignItems:'flex-start',
                cursor: n.letto ? 'default' : 'pointer',
                transition:'all .12s',
              },
              onMouseEnter: !n.letto ? e=>{e.currentTarget.style.background=`${C.gold}14`;} : undefined,
              onMouseLeave: !n.letto ? e=>{e.currentTarget.style.background=`${C.gold}08`;} : undefined,
            }
            , React.createElement('div', {style:{fontSize:22,flexShrink:0,marginTop:1}}, tipoIcon(n.tipo))
            , React.createElement('div', {style:{flex:1}}
              , React.createElement('div', {style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:3}}
                , React.createElement('div', {style:{fontSize:14,fontWeight:n.letto?400:700,color:C.text}}, n.titolo||'—')
                , !n.letto && React.createElement('div', {style:{width:8,height:8,borderRadius:'50%',background:C.gold,flexShrink:0}})
              )
              , n.messaggio && React.createElement('div', {style:{fontSize:12,color:C.textMuted,lineHeight:1.5}}, n.messaggio)
              , React.createElement('div', {style:{fontSize:11,color:C.textDim,marginTop:4}},
                  n.created_at ? new Date(n.created_at).toLocaleString('it-IT',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) : '')
            )
            , React.createElement('button', {
                title: 'Elimina notifica',
                onClick: ev => deleteOne(n, ev),
                style:{flexShrink:0,width:26,height:26,borderRadius:7,border:`1px solid ${C.border}`,
                  background:C.surface,color:C.textDim,cursor:'pointer',display:'flex',
                  alignItems:'center',justifyContent:'center',padding:0,transition:'all .12s'},
                onMouseEnter: e=>{e.currentTarget.style.background=C.redBg;e.currentTarget.style.borderColor=C.redBorder;e.currentTarget.style.color=C.red;},
                onMouseLeave: e=>{e.currentTarget.style.background=C.surface;e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.textDim;},
              }
              , React.createElement(Ic, {n:'x', size:13, stroke:'currentColor'})
            )
          ))
        )
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// AVVISO NUOVI MESSAGGI (solo ADMIN) — visibile in qualsiasi vista dell'app
// ───────────────────────────────────────────────────────────────────────────────
// - Realtime su INSERT della tabella `messaggi` + polling di sicurezza ogni 60s e al
//   ritorno sulla scheda (il realtime può cadere su mobile/schermo spento).
// - Considera "per l'admin" gli stessi messaggi che MessaggiView mostra come ricevuti.
// - L'avviso resta a video finché non lo chiudi o apri la scheda Messaggi.
// - Suono: file personalizzato (Impostazioni → Generale, salvato su Supabase Storage,
//   chiave sito_config `suonoMessaggiUrl`) oppure, in mancanza, un "ding" generato.
// - Se la scheda del browser è in background mostra anche la notifica di sistema
//   (solo se il permesso notifiche è già stato concesso) e il contatore nel titolo.
// ═══════════════════════════════════════════════════════════════════════════════
const FM_SUONO_MSG = (() => {
  let ctx = null, audioEl = null, url = null, sbloccato = false;
  const KEY_OFF = 'fm_msg_suono_off';
  const isMuto = () => { try { return localStorage.getItem(KEY_OFF) === '1'; } catch(e) { return false; } };
  const setMuto = (v) => { try { v ? localStorage.setItem(KEY_OFF, '1') : localStorage.removeItem(KEY_OFF); } catch(e) {} };
  const getCtx = () => {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch(e) { ctx = null; }
    return ctx;
  };
  // "Ding" a due note generato al volo (nessun file necessario)
  const ding = () => {
    const c = getCtx(); if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      const t0 = c.currentTime + 0.02;
      [[880, 0], [1318.5, 0.16]].forEach(([freq, dt]) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t0 + dt);
        g.gain.exponentialRampToValueAtTime(0.35, t0 + dt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.45);
        o.connect(g); g.connect(c.destination);
        o.start(t0 + dt); o.stop(t0 + dt + 0.5);
      });
    } catch(e) {}
  };
  const setUrl = (u) => {
    const nu = (u && String(u).trim()) || null;
    if (nu === url) return;
    url = nu; audioEl = null;
    if (url) { try { audioEl = new Audio(url); audioEl.preload = 'auto'; } catch(e) { audioEl = null; } }
  };
  // I browser bloccano l'audio finché l'utente non interagisce con la pagina:
  // al primo tocco/clic/tasto "sblocchiamo" sia l'AudioContext sia il file audio.
  const sblocca = () => {
    if (sbloccato) return; sbloccato = true;
    const c = getCtx(); if (c && c.state === 'suspended') { try { c.resume(); } catch(e) {} }
    if (audioEl) {
      try {
        audioEl.muted = true;
        const p = audioEl.play();
        const fine = () => { try { audioEl.pause(); audioEl.currentTime = 0; audioEl.muted = false; } catch(e) {} };
        if (p && p.then) p.then(fine).catch(() => { audioEl.muted = false; }); else fine();
      } catch(e) {}
    }
  };
  const play = (forza) => {
    if (!forza && isMuto()) return;
    window.__fmSuonoMsgTs = Date.now();
    if (audioEl) {
      try {
        audioEl.muted = false; audioEl.currentTime = 0;
        const p = audioEl.play();
        if (p && p.catch) p.catch(() => ding());
        return;
      } catch(e) {}
    }
    ding();
  };
  if (typeof window !== 'undefined') {
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
      window.addEventListener(ev, sblocca, { once: true, passive: true, capture: true }));
  }
  return { setUrl, play, isMuto, setMuto, sblocca };
})();
window.FM_SUONO_MSG = FM_SUONO_MSG;

// Il messaggio è destinato all'admin? Stessa logica di MessaggiView (isIn) + risposte WhatsApp in ingresso.
const fmMessaggioPerAdmin = (m, myId, mieiIds) => {
  if (!m) return false;
  if (myId && m.mittente_id && String(m.mittente_id) === String(myId)) return false;
  if (m.mittente_ruolo === 'admin' && !m.destinatario_id && !m.destinatario_scheda_id && m.destinatario_ruolo !== 'admin') return false;
  const ids = (mieiIds || []).map(String);
  if (m.destinatario_id && ids.includes(String(m.destinatario_id))) return true;
  if (m.destinatario_scheda_id && ids.includes(String(m.destinatario_scheda_id))) return true;
  if (!m.destinatario_id && m.destinatario_ruolo === 'admin') return true;
  if (m.canale === 'whatsapp' && m.mittente_ruolo !== 'admin' && !m.destinatario_id) return true;
  return false;
};

const AvvisoMessaggiAdmin = ({ appUser, view, onApri, suonoUrl }) => {
  const [avvisi, setAvvisi] = useState([]);
  const [muto, setMuto] = useState(FM_SUONO_MSG.isMuto());
  const isMobile = useIsMobile();
  const visti = React.useRef(new Set());
  const ultimoIso = React.useRef(null);
  const myIdRef = React.useRef(null);
  const viewRef = React.useRef(view);
  viewRef.current = view;

  React.useEffect(() => { FM_SUONO_MSG.setUrl(suonoUrl); }, [suonoUrl]);

  const mieiIds = () => [...new Set([myIdRef.current, appUser && appUser.userId, appUser && appUser.id, appUser && appUser.docenteId,
      appUser && appUser.allievoId, ...((appUser && appUser.allieviIds) || [])].filter(v => v != null && v !== '').map(String))];

  const notificaSistema = (m) => {
    try {
      if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
      const wa = m.canale === 'whatsapp';
      const titolo = wa ? '💬 MESSAGGIO DA FM-APP' : '💬 Nuovo messaggio' + (m.mittente_nome ? ' da ' + m.mittente_nome : '');
      const body = (wa && m.mittente_nome ? m.mittente_nome + ': ' : '') + String(m.oggetto ? m.oggetto + ' — ' : '') + String(m.testo || '').slice(0, 140);
      const opts = wa
        ? { body, icon: '/icons/icon-msg-192.png', badge: '/icons/badge-msg-96.png', image: '/icons/banner-msg-720.png', tag: 'fm-msg-' + m.id, renotify: true,
            requireInteraction: true, vibrate: [500, 150, 500, 150, 500, 150, 900], data: { url: '#/messaggi' } }
        : { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: 'fm-msg-' + m.id };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(reg => reg.showNotification(titolo, opts)).catch(() => { try { new Notification(titolo, opts); } catch(e) {} });
      } else { new Notification(titolo, opts); }
    } catch(e) {}
  };

  // daPolling=true: il "segnalibro" avanza SOLO con i risultati del polling (ordinati per data).
  // Se avanzasse anche con le righe del realtime, un messaggio perso dal realtime ma
  // creato poco prima di uno ricevuto non verrebbe più recuperato.
  const gestisci = React.useCallback((righe, daPolling) => {
    const nuovi = [];
    (righe || []).forEach(m => {
      if (!m || m.id == null) return;
      const k = String(m.id);
      if (daPolling && m.created_at && (!ultimoIso.current || m.created_at > ultimoIso.current)) ultimoIso.current = m.created_at;
      if (visti.current.has(k)) return;
      visti.current.add(k);
      if (fmMessaggioPerAdmin(m, myIdRef.current, mieiIds())) nuovi.push(m);
    });
    if (!nuovi.length) return;
    FM_SUONO_MSG.play();
    nuovi.forEach(notificaSistema);
    // Nella scheda Messaggi la lista si aggiorna da sola: basta il suono
    if (viewRef.current === 'messaggi') return;
    setAvvisi(p => [...nuovi.slice().reverse(), ...p].slice(0, 30));
  }, [appUser]);

  // Inizializzazione: id utente + "punto di partenza" (ultimo messaggio già esistente, ora server)
  React.useEffect(() => {
    const sb = window.supabaseClient; if (!sb) return;
    let vivo = true, ch = null, timer = null, deb = null;
    const poll = async () => {
      if (!ultimoIso.current) return;
      try {
        const { data, error } = await sb.from('messaggi').select('*')
          .gt('created_at', ultimoIso.current).order('created_at', { ascending: true }).limit(50);
        if (!error && vivo) gestisci(data, true);
      } catch(e) {}
    };
    (async () => {
      try {
        const { data: { session } } = await sb.auth.getSession();
        myIdRef.current = session && session.user ? session.user.id : null;
        const { data } = await sb.from('messaggi').select('id,created_at').order('created_at', { ascending: false }).limit(1);
        ultimoIso.current = (data && data[0] && data[0].created_at) || new Date().toISOString();
        (data || []).forEach(r => visti.current.add(String(r.id)));
      } catch(e) { ultimoIso.current = new Date().toISOString(); }
      if (!vivo) return;
      try {
        ch = sb.channel('fm-messaggi-avviso-admin')
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messaggi' }, (payload) => {
            if (payload && payload.new) gestisci([payload.new]);
            clearTimeout(deb); deb = setTimeout(poll, 1500); // recupera eventuali righe perse
          })
          .subscribe();
      } catch(e) { console.warn('[FM] avviso messaggi realtime:', e && e.message); }
      timer = setInterval(poll, 60000);
    })();
    const onVis = () => { if (!document.hidden) poll(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', poll);
    return () => {
      vivo = false; clearInterval(timer); clearTimeout(deb);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('online', poll);
      try { if (ch) sb.removeChannel(ch); } catch(e) {}
    };
  }, [gestisci]);

  // Aprendo la scheda Messaggi gli avvisi si considerano visti
  React.useEffect(() => { if (view === 'messaggi') setAvvisi([]); }, [view]);

  // Contatore nel titolo della scheda del browser
  React.useEffect(() => {
    const base = String(document.title || '').replace(/^\(\d+\)\s*/, '');
    document.title = avvisi.length ? `(${avvisi.length}) ${base}` : base;
  }, [avvisi.length]);

  if (!avvisi.length) return null;

  const chiudi = (id) => setAvvisi(p => p.filter(m => String(m.id) !== String(id)));
  const apri = () => { setAvvisi([]); onApri && onApri(); };
  const toggleMuto = () => { const v = !muto; FM_SUONO_MSG.setMuto(v); setMuto(v); };
  const ora = (iso) => { try { return new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); } catch(e) { return ''; } };
  const mostrati = avvisi.slice(0, 3);
  const altri = avvisi.length - mostrati.length;
  const btn = (primario) => ({ padding: '6px 12px', borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: "'Open Sans',sans-serif",
    border: primario ? 'none' : `1px solid ${C.border}`, background: primario ? C.gold : C.surface, color: primario ? '#fff' : C.textMuted });

  return React.createElement('div', { role: 'alert', 'aria-live': 'assertive',
      style: { position: 'fixed', zIndex: 100000, top: isMobile ? 'calc(env(safe-area-inset-top,0px) + 10px)' : 18,
        right: isMobile ? 10 : 18, left: isMobile ? 10 : 'auto', width: isMobile ? 'auto' : 360,
        display: 'flex', flexDirection: 'column', gap: 8, animation: 'slideIn 0.3s ease' } }
    , avvisi.length > 1 && React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 10,
        background: C.gold, color: '#fff', boxShadow: '0 8px 24px rgba(0,0,0,.18)', fontSize: 13, fontWeight: 700 } }
      , React.createElement('span', { style: { flex: 1 } }, `💬 ${avvisi.length} nuovi messaggi`)
      , React.createElement('button', { onClick: toggleMuto, title: muto ? 'Riattiva suono' : 'Silenzia suono',
          style: { background: 'rgba(255,255,255,.2)', border: 'none', color: '#fff', borderRadius: 6, padding: '3px 8px', cursor: 'pointer', fontSize: 13 } }, muto ? '🔕' : '🔔')
      , React.createElement('button', { onClick: () => setAvvisi([]),
          style: { background: 'rgba(255,255,255,.2)', border: 'none', color: '#fff', borderRadius: 6, padding: '3px 8px', cursor: 'pointer', fontSize: 11, fontWeight: 600 } }, 'Chiudi tutti')
    )
    , mostrati.map(m => {
        const wa = m.canale === 'whatsapp';
        const da = m.mittente_nome || (m.telefono ? '+' + String(m.telefono).replace(/^\+/, '') : 'Mittente sconosciuto');
        return React.createElement('div', { key: m.id, style: { background: C.surface, border: `1px solid ${C.border}`, borderLeft: `4px solid ${wa ? '#16a34a' : C.gold}`,
            borderRadius: 12, boxShadow: '0 10px 32px rgba(0,0,0,.18)', padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'flex-start' } }
          , React.createElement('div', { style: { width: 34, height: 34, borderRadius: 10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17,
              background: wa ? '#dcfce7' : C.goldBg } }, wa ? '📲' : '💬')
          , React.createElement('div', { style: { flex: 1, minWidth: 0 } }
            , React.createElement('div', { style: { display: 'flex', alignItems: 'baseline', gap: 6 } }
              , React.createElement('div', { style: { fontSize: 13, fontWeight: 700, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 } }, da)
              , React.createElement('span', { style: { fontSize: 11, color: C.textDim, flexShrink: 0 } }, (wa ? 'WhatsApp · ' : '') + ora(m.created_at))
            )
            , m.oggetto && React.createElement('div', { style: { fontSize: 12, fontWeight: 600, color: C.teal, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, m.oggetto)
            , React.createElement('div', { style: { fontSize: 12.5, color: C.textMuted, marginTop: 3, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'break-word' } }, m.testo || '')
            , React.createElement('div', { style: { display: 'flex', gap: 8, marginTop: 9 } }
              , React.createElement('button', { onClick: apri, style: btn(true) }, 'Apri messaggi')
              , React.createElement('button', { onClick: () => chiudi(m.id), style: btn(false) }, 'Chiudi')
              , avvisi.length === 1 && React.createElement('button', { onClick: toggleMuto, title: muto ? 'Riattiva suono' : 'Silenzia suono', style: { ...btn(false), marginLeft: 'auto', padding: '6px 9px' } }, muto ? '🔕' : '🔔')
            )
          )
        );
      })
    , altri > 0 && React.createElement('button', { onClick: apri, style: { ...btn(false), alignSelf: 'flex-end', boxShadow: '0 4px 14px rgba(0,0,0,.12)' } }, `+ altri ${altri} — apri Messaggi`)
  );
};

// Impostazioni → Generale: suono personalizzato per l'avviso messaggi (file su Supabase Storage)
const SuonoMessaggiSection = ({ config, setConfig, setD, showToast }) => {
  const [url, setUrl] = useState((config && config.suonoMessaggiUrl) || '');
  const [busy, setBusy] = useState(false);
  const [muto, setMutoS] = useState(FM_SUONO_MSG.isMuto());
  const inputRef = React.useRef(null);
  const salvaUrl = async (nuovo) => {
    const sb = window.supabaseClient; if (!sb) throw new Error('Database non disponibile');
    const { error } = await sb.from('sito_config').upsert(
      { chiave: 'suonoMessaggiUrl', valore: nuovo || '', updated_at: new Date().toISOString() }, { onConflict: 'chiave' });
    if (error) throw error;
    setUrl(nuovo || '');
    if (setD) setD('suonoMessaggiUrl', nuovo || '');
    if (setConfig) setConfig(p => ({ ...p, suonoMessaggiUrl: nuovo || '' }));
    FM_SUONO_MSG.setUrl(nuovo || null);
  };
  const carica = async (file) => {
    if (!file) return;
    if (!/^audio\//.test(file.type || '') && !/\.(mp3|wav|ogg|m4a|aac)$/i.test(file.name)) { showToast && showToast(false, 'Seleziona un file audio (mp3, wav, ogg, m4a)'); return; }
    if (file.size > 1024 * 1024) { showToast && showToast(false, 'File troppo grande: usa un suono breve, sotto 1 MB'); return; }
    const sb = window.supabaseClient; if (!sb) return;
    setBusy(true);
    try {
      const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [, 'mp3'])[1].toLowerCase();
      const path = `suoni/avviso-messaggi-${Date.now()}.${ext}`;
      const { error: upErr } = await sb.storage.from('allegati').upload(path, file, { upsert: true, contentType: file.type || undefined });
      if (upErr) throw upErr;
      const { data } = sb.storage.from('allegati').getPublicUrl(path);
      await salvaUrl(data && data.publicUrl);
      showToast && showToast(true, 'Suono caricato ✅');
    } catch(e) { showToast && showToast(false, 'Caricamento non riuscito: ' + (e && e.message || e)); }
    finally { setBusy(false); if (inputRef.current) inputRef.current.value = ''; }
  };
  const rimuovi = async () => {
    setBusy(true);
    try { await salvaUrl(''); showToast && showToast(true, 'Ripristinato il suono predefinito'); }
    catch(e) { showToast && showToast(false, 'Errore: ' + (e && e.message || e)); }
    finally { setBusy(false); }
  };
  const nomeFile = url ? decodeURIComponent(url.split('/').pop().split('?')[0]) : '';
  const b = { padding: '8px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: busy ? 'wait' : 'pointer', fontFamily: "'Open Sans',sans-serif", border: `1px solid ${C.border}`, background: C.bg, color: C.text };
  return React.createElement('div', null
    , React.createElement('p', { style: { fontSize: 12, color: C.textMuted, marginBottom: 12, lineHeight: 1.5 } },
        'Quando arriva un nuovo messaggio, l\'amministratore vede un avviso in qualsiasi schermata, accompagnato da un suono. Puoi usare il suono predefinito oppure caricare un file audio breve (mp3/wav/ogg, max 1 MB), che viene salvato nello storage di Supabase.')
    , React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '10px 12px', background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, marginBottom: 10 } }
      , React.createElement('span', { style: { fontSize: 13, color: C.text, flex: '1 1 200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
          url ? '🎵 ' + nomeFile : '🔔 Suono predefinito (ding)')
      , React.createElement('button', { type: 'button', style: b, onClick: () => { FM_SUONO_MSG.setUrl(url || null); FM_SUONO_MSG.play(true); } }, '▶ Prova')
      , React.createElement('button', { type: 'button', style: b, disabled: busy, onClick: () => inputRef.current && inputRef.current.click() }, busy ? 'Caricamento…' : (url ? 'Sostituisci file' : 'Carica file audio'))
      , url && React.createElement('button', { type: 'button', style: { ...b, color: C.red }, disabled: busy, onClick: rimuovi }, 'Usa predefinito')
      , React.createElement('input', { ref: inputRef, type: 'file', accept: 'audio/*,.mp3,.wav,.ogg,.m4a', style: { display: 'none' }, onChange: e => carica(e.target.files && e.target.files[0]) })
    )
    , React.createElement('label', { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: C.textMuted, cursor: 'pointer' } }
      , React.createElement('input', { type: 'checkbox', checked: muto, onChange: e => { FM_SUONO_MSG.setMuto(e.target.checked); setMutoS(e.target.checked); } })
      , 'Silenzia il suono su questo dispositivo (l\'avviso a video resta attivo)')
  );
};

// ─── IMPOSTAZIONI VIEW (standalone page) ──────────────────────────────────────
// ⚠ ImpToggle e ImpSection DEVONO essere FUORI da ImpostazioniView.
//   Se fossero dentro, React li tratta come tipi nuovi a ogni render
//   → i campi input perdono il focus dopo 1 carattere.
const ImpSection = ({title, icon, children}) =>
  React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden",marginBottom:20}}
    , React.createElement('div', {style:{padding:"14px 20px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:8}}
      , React.createElement(Ic,{n:icon,size:14,stroke:C.gold})
      , React.createElement('span', {style:{fontSize:12,fontWeight:600,letterSpacing:".08em",textTransform:"uppercase",color:C.gold}}, title)
    )
    , React.createElement('div', {style:{padding:"18px 20px"}}, children)
  );

// Riceve rs, ac, setRS esplicitamente per evitare closure stantia
const ImpRSToggle = ({k, label, rs, ac, setRS}) => {
  const val = rs[k]!==false;
  return React.createElement('label', {style:{display:"flex",alignItems:"flex-start",gap:10,cursor:"pointer",padding:"6px 0"}}
    , React.createElement('div', {onClick:()=>setRS(k,!val),
        style:{width:34,height:20,borderRadius:10,background:val?ac:"#444",position:"relative",cursor:"pointer",transition:"background .15s",flexShrink:0,marginTop:2}}
      , React.createElement('div', {style:{position:"absolute",top:3,left:val?15:3,width:14,height:14,borderRadius:"50%",background:"#fff",transition:"left .15s"}})
    )
    , React.createElement('div', null
      , React.createElement('div', {style:{fontSize:13,color:val?C.text:C.textMuted}}, label)
    )
  );
};

// ─── RESET DATI (solo admin) ──────────────────────────────────────────────────
const ADMIN_RESET_EDGE = 'https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/admin-reset';
const ADMIN_BACKUP_EDGE = 'https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/admin-backup';
const ADMIN_TRIGGER_BACKUP_EDGE = 'https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/admin-trigger-backup';
const ADMIN_LIST_BACKUPS_EDGE = 'https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/admin-list-backups';
const ADMIN_TRIGGER_RESTORE_EDGE = 'https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/admin-trigger-restore';
const ADMIN_ORPHANS_EDGE = 'https://ocsxrjommtrjelnbihfr.supabase.co/functions/v1/admin-orphans';

const callOrphansEdge = async (payload) => {
  try {
    const sb = window.supabaseClient;
    const { data:{session} } = await sb.auth.getSession();
    const res = await fetch(ADMIN_ORPHANS_EDGE, {
      method:'POST',
      headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch(e) {
    return { ok:false, error: e?.message||'Errore di rete' };
  }
};

// Innesca il ripristino di un backup .dump specifico via GitHub Actions.
const triggerPgRestore = async (filename) => {
  try {
    const sb = window.supabaseClient;
    const { data:{session} } = await sb.auth.getSession();
    const res = await fetch(ADMIN_TRIGGER_RESTORE_EDGE, {
      method:'POST',
      headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},
      body: JSON.stringify({ filename }),
    });
    return await res.json();
  } catch(e) {
    return { ok:false, error: e?.message||'Errore di rete' };
  }
};

// Innesca il backup "reale" (pg_dump via GitHub Actions). Ritorna {ok, error, nota, actionsUrl}.
const triggerPgDumpBackup = async () => {
  try {
    const sb = window.supabaseClient;
    const { data:{session} } = await sb.auth.getSession();
    const res = await fetch(ADMIN_TRIGGER_BACKUP_EDGE, {
      method:'POST',
      headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},
    });
    return await res.json();
  } catch(e) {
    return { ok:false, error: e?.message||'Errore di rete' };
  }
};

// Elenca i dump .dump già disponibili nel bucket "backups" con link firmati di download.
const listPgDumpBackups = async () => {
  try {
    const sb = window.supabaseClient;
    const { data:{session} } = await sb.auth.getSession();
    const res = await fetch(ADMIN_LIST_BACKUPS_EDGE, {
      method:'POST',
      headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},
    });
    return await res.json();
  } catch(e) {
    return { ok:false, error: e?.message||'Errore di rete' };
  }
};

// Scarica un backup completo (JSON) chiamando l'edge function admin-backup e
// avvia il download nel browser. Ritorna {ok, error, tabelle, timestamp}.
// Riutilizzata sia da BackupDatiSection che dal reminder dentro Reset dati.
const eseguiBackupEDownload = async () => {
  try {
    const sb = window.supabaseClient;
    const { data:{session} } = await sb.auth.getSession();
    const res = await fetch(ADMIN_BACKUP_EDGE, {
      method:'POST',
      headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},
    });
    const json = await res.json();
    if (!json.ok) return { ok:false, error: json.error||'Errore durante il backup' };

    const stamp = new Date().toISOString().replace(/[:T]/g,'-').slice(0,16);
    const blob = new Blob([JSON.stringify(json, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `futuro-musica-backup-${stamp}.json`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);

    const nTabelle = Object.keys(json.tabelle||{}).length;
    const nRighe = Object.values(json.tabelle||{}).reduce((a,arr)=>a+(arr?.length||0),0);
    return { ok:true, tabelle:nTabelle, righe:nRighe, timestamp: json.timestamp };
  } catch(e) {
    return { ok:false, error: e?.message||'Errore di rete' };
  }
};


const CATEGORIE_RESET = [
  {id:'allievi',    label:'👨‍🎓 Allievi',              desc:'Tutte le schede allievi'},
  {id:'docenti',     label:'👤 Docenti',               desc:'Tutte le schede docenti'},
  {id:'corsi',       label:'🎵 Corsi',                 desc:'Tutti i corsi configurati'},
  {id:'lezioni',     label:'📅 Lezioni',               desc:'Tutto il calendario lezioni'},
  {id:'pagamenti',   label:'💶 Pagamenti/Quote',       desc:'Storico quote e ricevute'},
  {id:'spese',       label:'💸 Spese/Rimborsi',        desc:'Rimborsi spese docenti'},
  {id:'concerti',    label:'🎤 Concerti/Eventi',       desc:'Eventi, scalette, prenotazioni biglietti'},
  {id:'iscrizioni',  label:'📋 Iscrizioni anno',       desc:'Iscrizioni allievi per anno scolastico'},
  {id:'repertorio',  label:'🎼 Repertorio/Brani',      desc:'Catalogo brani'},
  {id:'allegati',    label:'📎 Allegati',              desc:'Riferimenti file allegati'},
  {id:'messaggi',    label:'💬 Messaggi',              desc:'Tutti i messaggi interni'},
  {id:'notifiche',   label:'🔔 Notifiche',             desc:'Storico notifiche'},
  {id:'sala_prove',  label:'🥁 Sala prove',            desc:'Prenotazioni sala prove'},
  {id:'anniScolastici', label:'🗓️ Archivio anni scolastici', desc:'Anni scolastici configurati e relativo stato attivo'},
];

// ─── LOGO SCUOLA (upload icone 192/512 su bucket Storage pubblico "branding") ──
const LogoScuolaSection = ({ showToast }) => {
  const [uploading, setUploading] = React.useState({192:false, 512:false});
  const [cacheBust, setCacheBust] = React.useState(Date.now());
  const [previewOk, setPreviewOk] = React.useState({192:true, 512:true});

  const validaEUpload = (size, file) => {
    if (!file) return;
    if (!/image\/(png|jpeg|webp)/.test(file.type)) {
      showToast && showToast(false, 'Formato non valido — usa PNG, JPG o WEBP');
      return;
    }
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = async () => {
      URL.revokeObjectURL(url);
      if (img.width !== size || img.height !== size) {
        showToast && showToast(false, `L'immagine deve essere esattamente ${size}×${size} px (questa è ${img.width}×${img.height} px)`);
        return;
      }
      setUploading(prev => ({...prev, [size]: true}));
      try {
        const sb = window.supabaseClient;
        const { error } = await sb.storage.from('branding').upload(`icon-${size}.png`, file, {
          upsert: true, contentType: file.type || 'image/png',
        });
        if (error) {
          showToast && showToast(false, `Errore caricamento: ${error.message}`);
        } else {
          showToast && showToast(true, `✅ Icona ${size}×${size} aggiornata in tutta l'app`);
          setCacheBust(Date.now());
          setPreviewOk(prev => ({...prev, [size]: true}));
        }
      } catch(e) {
        showToast && showToast(false, e?.message || 'Errore di rete');
      }
      setUploading(prev => ({...prev, [size]: false}));
    };
    img.onerror = () => { URL.revokeObjectURL(url); showToast && showToast(false, 'File immagine non valido'); };
    img.src = url;
  };

  return React.createElement(ImpSection, {title:"Logo scuola", icon:"upload"}
    , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginBottom:16,lineHeight:1.5}},
        "Il logo caricato qui viene usato in tutta l'app: schermata di login, registrazione, menu laterale e icona dell'app installata (PWA). Servono due dimensioni esatte: 192×192 e 512×512 pixel, PNG con sfondo pieno o trasparente."
      )
    , React.createElement('div', {style:{display:'flex',gap:24,flexWrap:'wrap'}}
      , [192,512].map(size => React.createElement('div', {key:size, style:{textAlign:'center'}}
          , React.createElement('div', {style:{width:size===192?90:110,height:size===192?90:110,borderRadius:10,border:`1px dashed ${C.border}`,
                display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 10px',overflow:'hidden',background:'#fff'}}
              , previewOk[size]
                ? React.createElement('img', {src:`${SCHOOL_LOGO_URL(size)}?v=${cacheBust}`, onError:()=>setPreviewOk(prev=>({...prev,[size]:false})),
                    style:{width:'100%',height:'100%',objectFit:'contain'}})
                : React.createElement('div', {style:{fontSize:10,color:C.textDim}}, 'Nessuna icona')
            )
          , React.createElement('div', {style:{fontSize:11,color:C.textMuted,marginBottom:8}}, `${size}×${size} px`)
          , React.createElement('label', {style:{display:'inline-block',padding:'7px 14px',borderRadius:8,border:`1px solid ${C.border}`,
                background:C.bg,color:C.text,cursor:uploading[size]?'not-allowed':'pointer',fontSize:12,fontWeight:600}}
              , uploading[size] ? '⏳ Carico...' : '📤 Carica'
              , React.createElement('input', {type:'file', accept:'image/png,image/jpeg,image/webp', style:{display:'none'}, disabled:uploading[size],
                  onChange: e => { validaEUpload(size, e.target.files[0]); e.target.value=''; }})
            )
        ))
      )
  );
};

// ─── NOME PER RICEVUTA (solo allievi minorenni) per gli export CSV ─────────────
// Ritorna il "nome per ricevuta" se l'allievo (cercato per id, altrimenti per nome) è minorenne, altrimenti ''.
const fmNomeRicevutaMinorenne = (studenteId, studenteNome, anagrafica) => {
  const lista = (Array.isArray(anagrafica) && anagrafica.length) ? anagrafica
    : ((window.__fmStudents__ && window.__fmStudents__.length) ? window.__fmStudents__
      : ((window.__FM_DATA__ && window.__FM_DATA__.students) || []));
  let st = null;
  if (studenteId !== null && studenteId !== undefined && studenteId !== '') {
    st = lista.find(x => String(x.id) === String(studenteId)) || null;
  }
  if (!st && studenteNome) {
    const n = String(studenteNome).trim().toLowerCase();
    st = lista.find(x => String(x.name || '').trim().toLowerCase() === n) || null;
  }
  if (!st || !st.birthdate) return '';
  const eta = (typeof age === 'function') ? age(st.birthdate) : null;
  if (typeof eta !== 'number' || !(eta < 18)) return '';
  return (st.nomeRicevuta || '').trim();
};
// ─── ESPORTA RICEVUTE (CSV filtrabile) ─────────────────────────────────────────
const csvEscape = (v) => {
  const s = v===null || v===undefined ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s;
};

const EsportaRicevuteSection = ({ anniScolastici: propAnniExp, showToast }) => {
  const [dataDa, setDataDa] = React.useState('');
  const [dataA, setDataA] = React.useState('');
  const [annoSel, setAnnoSel] = React.useState('');
  const [metodoSel, setMetodoSel] = React.useState('');
  const [statoSel, setStatoSel] = React.useState('pagato');
  const [soloEmesse, setSoloEmesse] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [localMsg, setLocalMsg] = React.useState(null); // messaggio visibile qui, non solo nel toast in alto

  const handleExport = async () => {
    setLoading(true);
    setLocalMsg(null);
    try {
      const sb = window.supabaseClient;
      if (!sb) {
        const err = 'Connessione a Supabase non disponibile — ricarica la pagina';
        setLocalMsg({ok:false, testo:err}); showToast && showToast(false, err); setLoading(false); return;
      }
      let q = sb.from('quote').select('num_ricevuta, data_pagamento, studente_id, studente_nome, importo, metodo, stato, mese, anno, anno_scolastico, note, no_ricevuta');
      if (dataDa) q = q.gte('data_pagamento', dataDa);
      if (dataA) q = q.lte('data_pagamento', dataA);
      if (annoSel) q = q.eq('anno_scolastico', parseInt(annoSel));
      if (metodoSel) q = q.eq('metodo', metodoSel);
      if (statoSel) q = q.eq('stato', statoSel);
      if (soloEmesse) q = q.eq('no_ricevuta', false).not('num_ricevuta', 'is', null).neq('num_ricevuta', '');
      q = q.order('data_pagamento', {ascending: true});

      const { data, error } = await q;
      if (error) {
        console.error('[EsportaRicevute] errore query:', error);
        const msg = `Errore: ${error.message}`;
        setLocalMsg({ok:false, testo:msg}); showToast && showToast(false, msg); setLoading(false); return;
      }
      if (!data || data.length === 0) {
        const msg = 'Nessuna ricevuta trovata con questi filtri — prova ad allargare il periodo o togliere qualche filtro';
        setLocalMsg({ok:false, testo:msg}); showToast && showToast(false, msg); setLoading(false); return;
      }

      const header = ['N. Ricevuta','Data pagamento','Socio','Nome per ricevuta','Importo €','Metodo','Stato','Mese','Anno','Anno scolastico','Note'];
      const righe = data.map(r => [
        r.num_ricevuta, r.data_pagamento, r.studente_nome, fmNomeRicevutaMinorenne(r.studente_id, r.studente_nome), r.importo, r.metodo, r.stato, r.mese, r.anno, r.anno_scolastico, r.note
      ].map(csvEscape).join(';'));
      const csv = '\uFEFF' + header.join(';') + '\n' + righe.join('\n'); // BOM per Excel

      const stamp = new Date().toISOString().slice(0,10);
      const blob = new Blob([csv], {type:'text/csv;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `ricevute-${stamp}.csv`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const msg = `✅ ${data.length} ricevute esportate`;
      setLocalMsg({ok:true, testo:msg});
      showToast && showToast(true, msg);
    } catch(e) {
      console.error('[EsportaRicevute] errore imprevisto:', e);
      const msg = e?.message || 'Errore imprevisto — controlla la console del browser (F12)';
      setLocalMsg({ok:false, testo:msg});
      showToast && showToast(false, msg);
    }
    setLoading(false);
  };

  const anniOrdinati = (propAnniExp||[]).slice().sort((a,b)=>(b.annoInizio||0)-(a.annoInizio||0));

  return React.createElement(ImpSection, {title:"Esporta ricevute", icon:"download"}
    , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginBottom:14,lineHeight:1.5}},
        "Scarica l'elenco delle ricevute in formato CSV (apribile con Excel), filtrando per data, anno scolastico, metodo o stato."
      )
    , React.createElement('div', {style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:14},className:'form-2col'}
      , React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,display:'block',marginBottom:4}}, 'Data da')
          , React.createElement('input',{type:'date', value:dataDa, onChange:e=>setDataDa(e.target.value),
              style:{width:'100%',padding:'8px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:12,boxSizing:'border-box'}})
        )
      , React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,display:'block',marginBottom:4}}, 'Data a')
          , React.createElement('input',{type:'date', value:dataA, onChange:e=>setDataA(e.target.value),
              style:{width:'100%',padding:'8px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:12,boxSizing:'border-box'}})
        )
      , React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,display:'block',marginBottom:4}}, 'Anno scolastico')
          , React.createElement('select',{value:annoSel, onChange:e=>setAnnoSel(e.target.value),
              style:{width:'100%',padding:'8px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:12,boxSizing:'border-box'}}
            , React.createElement('option',{value:''}, 'Tutti')
            , anniOrdinati.map(a => React.createElement('option',{key:a.annoInizio, value:a.annoInizio}, a.label||`${a.annoInizio}/${a.annoFine||a.annoInizio+1}`))
            )
        )
      , React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,display:'block',marginBottom:4}}, 'Metodo')
          , React.createElement('select',{value:metodoSel, onChange:e=>setMetodoSel(e.target.value),
              style:{width:'100%',padding:'8px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:12,boxSizing:'border-box'}}
            , React.createElement('option',{value:''}, 'Tutti')
            , ['Contanti','Bonifico bancario','Carta','Assegno','PayPal'].map(m => React.createElement('option',{key:m, value:m}, m))
            )
        )
      , React.createElement('div',null
          , React.createElement('label',{style:{fontSize:11,color:C.textMuted,display:'block',marginBottom:4}}, 'Stato')
          , React.createElement('select',{value:statoSel, onChange:e=>setStatoSel(e.target.value),
              style:{width:'100%',padding:'8px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:12,boxSizing:'border-box'}}
            , React.createElement('option',{value:''}, 'Tutti')
            , [['pagato','Pagato'],['da pagare','Da pagare'],['in ritardo','In ritardo'],['esonerato','Esonerato']].map(([v,l]) => React.createElement('option',{key:v, value:v}, l))
            )
        )
      , React.createElement('label',{style:{display:'flex',alignItems:'center',gap:8,fontSize:12,color:C.textMuted,marginTop:6}}
          , React.createElement('input',{type:'checkbox', checked:soloEmesse, onChange:e=>setSoloEmesse(e.target.checked), style:{width:15,height:15}})
          , 'Solo ricevute con numero effettivamente emesso (deseleziona se non trovi risultati)'
        )
      )
    , React.createElement('button', {onClick:handleExport, disabled:loading,
        style:{padding:'10px 20px',borderRadius:8,border:'none',background:C.gold,color:'#fff',cursor:loading?'not-allowed':'pointer',fontSize:13,fontWeight:700,display:'flex',alignItems:'center',gap:8}}
      , React.createElement(Ic,{n:'download',size:15,stroke:'#fff'})
      , loading ? '⏳ Esporto...' : '📥 Scarica CSV'
      )
    , localMsg && React.createElement('div',{style:{marginTop:12,padding:'10px 14px',borderRadius:8,fontSize:12,fontWeight:600,
        background:localMsg.ok?C.greenBg:C.redBg,border:`1px solid ${localMsg.ok?C.greenBorder:C.redBorder}`,color:localMsg.ok?C.green:C.red}}, localMsg.testo)
  );
};

// ─── ESPORTA MOVIMENTI CONTABILI (entrate + uscite, CSV) ──────────────────────
// Funzioni PURE (testabili): costruiscono le righe a partire dai record GREZZI del DB.
//  - Entrate = tabella quote (tutte le categorie: quota, iscrizione, concerto, evento, altro…), mese 1-12
//  - Uscite  = tabella spese, mese 0-11 (getMonth)
// Metodo REALE del movimento (nessun raggruppamento): vuoto → "Non indicato"
const fmMovMetodo = (m) => { const t = String(m || '').trim(); return t || 'Non indicato'; };
const fmMovAnnoScolastico = (dataIso) => {
  const [y, m] = String(dataIso || '').split('-').map(Number);
  if (!y || !m) return null;
  return m >= 9 ? y : y - 1;
};
const fmMovPad = (n) => String(n).padStart(2, '0');
const fmMovBuild = ({ quote, spese, docenti, filtri }) => {
  const f = filtri || {};
  const tipo = f.tipo || 'tutti'; // tutti | entrate | uscite
  const catLabelE = (id) => { const L = (typeof CAT_ENTRATE_DEFAULT !== 'undefined' ? CAT_ENTRATE_DEFAULT : []); const c = L.find(x => x.id === id); return c ? c.label : (id || ''); };
  const catLabelU = (id) => { const L = (typeof CATEGORIE_DEFAULT !== 'undefined' ? CATEGORIE_DEFAULT : []); const c = L.find(x => x.id === id); return c ? c.label : (id || ''); };
  const nomeDoc = (id) => { if (id == null || id === '') return ''; const d = (docenti || []).find(x => String(x.id) === String(id)); return d ? (d.nome || d.name || '') : ''; };
  const righe = [];
  if (tipo !== 'uscite') (quote || []).forEach(r => {
    if (!r) return;
    const stato = r.stato || 'da pagare';
    if (f.soloPagate !== false && stato !== 'pagato') return;
    const mese = Number(r.mese) || 0, anno = Number(r.anno) || 0;
    const data = r.data_pagamento || (anno && mese ? `${anno}-${fmMovPad(mese)}-01` : '');
    righe.push({
      tipo: 'Entrata', data, dataReale: !!r.data_pagamento,
      categoria: catLabelE(r.categoria || 'quota'), descrizione: r.descrizione || '',
      soggetto: r.studente_nome || r.ricevuta_intestatario || '',
      nomeRicevuta: fmNomeRicevutaMinorenne(r.studente_id, r.studente_nome, f.anagrafica),
      importo: Number(r.importo) || 0, metodo: fmMovMetodo(r.metodo),
      stato, numRicevuta: r.no_ricevuta ? '' : (r.num_ricevuta || ''),
      competenza: mese && anno ? `${fmMovPad(mese)}/${anno}` : '',
      annoScolastico: r.anno_scolastico != null ? Number(r.anno_scolastico) : fmMovAnnoScolastico(data),
      note: r.note || '',
    });
  });
  if (tipo !== 'entrate') (spese || []).forEach(r => {
    if (!r) return;
    const mese0 = r.mese != null && r.mese !== '' ? Number(r.mese) : null, anno = Number(r.anno) || 0;
    const data = r.data || (anno && mese0 != null ? `${anno}-${fmMovPad(mese0 + 1)}-01` : '');
    const desc = r.descrizione || r.desc || '';
    righe.push({
      tipo: 'Uscita', data, dataReale: !!r.data,
      categoria: catLabelU(r.categoria || 'altro'),
      descrizione: r.is_acconto ? `${desc}${desc ? ' ' : ''}(acconto)` : desc,
      soggetto: nomeDoc(r.docente_id),
      nomeRicevuta: '',
      importo: Number(r.importo) || 0, metodo: fmMovMetodo(r.metodo),
      stato: '', numRicevuta: '',
      competenza: mese0 != null && anno ? `${fmMovPad(mese0 + 1)}/${anno}` : '',
      annoScolastico: fmMovAnnoScolastico(data),
      note: r.note || '',
    });
  });
  const out = righe.filter(x => {
    if (f.dataDa && (!x.data || x.data < f.dataDa)) return false;
    if (f.dataA && (!x.data || x.data > f.dataA)) return false;
    if (f.annoScolastico !== undefined && f.annoScolastico !== '' && f.annoScolastico !== null
        && String(x.annoScolastico) !== String(f.annoScolastico)) return false;
    if (f.metodo && x.metodo.toLowerCase() !== String(f.metodo).trim().toLowerCase()) return false;
    return true;
  });
  out.sort((a, b) => (a.data || '').localeCompare(b.data || '') || (a.tipo === b.tipo ? 0 : a.tipo === 'Entrata' ? -1 : 1));
  const tot = { entrate: 0, uscite: 0, perMetodo: {} };
  out.forEach(x => {
    if (x.tipo === 'Entrata') tot.entrate += x.importo; else tot.uscite += x.importo;
    const c = tot.perMetodo[x.metodo] || (tot.perMetodo[x.metodo] = { entrate: 0, uscite: 0 });
    if (x.tipo === 'Entrata') c.entrate += x.importo; else c.uscite += x.importo;
  });
  tot.saldo = tot.entrate - tot.uscite;
  return { righe: out, tot };
};
// Importi con virgola decimale (Excel italiano, separatore di campo ";")
// Escape CSV con separatore ";": la virgola NON va quotata (è il separatore decimale italiano)
const fmMovEsc = (v) => { const t = v == null ? '' : String(v); return /[";\n\r]/.test(t) ? `"${t.replace(/"/g,'""')}"` : t; };
const fmMovNum = (n) => (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace('.', ',');
const fmMovCSV = ({ righe, tot }) => {
  const header = ['Data','Tipo','Categoria','Descrizione','Socio / Docente','Nome per ricevuta','Entrata €','Uscita €','Metodo','Stato','N. Ricevuta','Mese competenza','Anno scolastico','Note'];
  const dIt = (iso) => iso ? iso.split('-').reverse().join('/') : '';
  const as = (a) => a != null ? `${a}/${a + 1}` : '';
  const lines = righe.map(x => [
    dIt(x.data) + (x.data && !x.dataReale ? ' (stimata)' : ''), x.tipo, x.categoria, x.descrizione, x.soggetto, x.nomeRicevuta || '',
    x.tipo === 'Entrata' ? fmMovNum(x.importo) : '', x.tipo === 'Uscita' ? fmMovNum(x.importo) : '',
    x.metodo, x.stato, x.numRicevuta, x.competenza, as(x.annoScolastico), x.note,
  ].map(fmMovEsc).join(';'));
  const vuota = () => new Array(header.length).fill('');
  const riga = (label, e, u) => { const r = vuota(); r[4] = label; r[6] = e; r[7] = u; return r.map(fmMovEsc).join(';'); };
  lines.push('');
  lines.push(riga('TOTALE', fmMovNum(tot.entrate), fmMovNum(tot.uscite)));
  lines.push(riga('SALDO (entrate − uscite)', fmMovNum(tot.saldo), ''));
  Object.keys(tot.perMetodo).sort((p, q) => p.localeCompare(q)).forEach(k => {
    const c = tot.perMetodo[k];
    lines.push(riga(`di cui ${k}`, fmMovNum(c.entrate), fmMovNum(c.uscite)));
  });
  return '\uFEFF' + header.join(';') + '\n' + lines.join('\n');
};
// Legge TUTTE le righe di una tabella (PostgREST restituisce max 1000 righe per richiesta)
const fmMovFetchAll = async (sb, table) => {
  const PAGE = 1000; let from = 0; const all = [];
  for (;;) {
    const { data, error } = await sb.from(table).select('*').range(from, from + PAGE - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    all.push(...(data || []));
    if (!data || data.length < PAGE) break;
    from += PAGE;
  }
  return all;
};

const EsportaMovimentiSection = ({ anniScolastici: propAnniMov, showToast }) => {
  const [dataDa, setDataDa] = React.useState('');
  const [dataA, setDataA] = React.useState('');
  const [annoSel, setAnnoSel] = React.useState('');
  const [tipoSel, setTipoSel] = React.useState('tutti');
  const [metodoSel, setMetodoSel] = React.useState('');
  const [soloPagate, setSoloPagate] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [localMsg, setLocalMsg] = React.useState(null);

  const handleExport = async () => {
    setLoading(true); setLocalMsg(null);
    try {
      const sb = window.supabaseClient;
      if (!sb) throw new Error('Connessione a Supabase non disponibile — ricarica la pagina');
      const [quote, spese] = await Promise.all([
        tipoSel === 'uscite' ? Promise.resolve([]) : fmMovFetchAll(sb, 'quote'),
        tipoSel === 'entrate' ? Promise.resolve([]) : fmMovFetchAll(sb, 'spese'),
      ]);
      const docenti = (window.__FM_DATA__ && window.__FM_DATA__.docenti) || [];
      const res = fmMovBuild({ quote, spese, docenti, filtri: { tipo: tipoSel, dataDa, dataA, annoScolastico: annoSel, metodo: metodoSel, soloPagate } });
      if (res.righe.length === 0) {
        const msg = 'Nessun movimento trovato con questi filtri — prova ad allargare il periodo o togliere qualche filtro';
        setLocalMsg({ ok:false, testo:msg }); showToast && showToast(false, msg); setLoading(false); return;
      }
      const csv = fmMovCSV(res);
      const stamp = new Date().toISOString().slice(0,10);
      const blob = new Blob([csv], { type:'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `movimenti-contabili-${stamp}.csv`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      const nE = res.righe.filter(x => x.tipo === 'Entrata').length, nU = res.righe.length - nE;
      const eur = (v) => '€' + (Math.round(v*100)/100).toLocaleString('it-IT', {minimumFractionDigits:2, maximumFractionDigits:2});
      const msg = `✅ ${res.righe.length} movimenti esportati (${nE} entrate ${eur(res.tot.entrate)} · ${nU} uscite ${eur(res.tot.uscite)} · saldo ${eur(res.tot.saldo)})`;
      setLocalMsg({ ok:true, testo:msg }); showToast && showToast(true, `✅ ${res.righe.length} movimenti esportati`);
    } catch(e) {
      console.error('[EsportaMovimenti] errore:', e);
      const msg = (e && e.message) || 'Errore imprevisto — controlla la console del browser (F12)';
      setLocalMsg({ ok:false, testo:msg }); showToast && showToast(false, msg);
    }
    setLoading(false);
  };

  const anniOrdinati = (propAnniMov||[]).slice().sort((a,b)=>(b.annoInizio||0)-(a.annoInizio||0));
  const inpSt = {width:'100%',padding:'8px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:12,boxSizing:'border-box'};
  const lab = (t) => React.createElement('label',{style:{fontSize:11,color:C.textMuted,display:'block',marginBottom:4}}, t);

  return React.createElement(ImpSection, {title:"Esporta movimenti contabili", icon:"download"}
    , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginBottom:14,lineHeight:1.5}},
        "Scarica in CSV (apribile con Excel) tutti i movimenti: entrate (quote, iscrizioni, concerti, eventi, altro) e uscite (compensi docenti, acconti, utenze, materiale…), con totali, saldo e riepilogo per ciascun metodo di pagamento."
      )
    , React.createElement('div', {style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:14},className:'form-2col'}
      , React.createElement('div',null, lab('Data da'), React.createElement('input',{type:'date', value:dataDa, onChange:e=>setDataDa(e.target.value), style:inpSt}))
      , React.createElement('div',null, lab('Data a'),  React.createElement('input',{type:'date', value:dataA,  onChange:e=>setDataA(e.target.value),  style:inpSt}))
      , React.createElement('div',null, lab('Anno scolastico')
          , React.createElement('select',{value:annoSel, onChange:e=>setAnnoSel(e.target.value), style:inpSt}
            , React.createElement('option',{value:''}, 'Tutti')
            , anniOrdinati.map(a => React.createElement('option',{key:a.annoInizio, value:a.annoInizio}, a.label||`${a.annoInizio}/${a.annoFine||a.annoInizio+1}`))))
      , React.createElement('div',null, lab('Movimenti')
          , React.createElement('select',{value:tipoSel, onChange:e=>setTipoSel(e.target.value), style:inpSt}
            , [['tutti','Entrate e uscite'],['entrate','Solo entrate'],['uscite','Solo uscite']].map(([v,l]) => React.createElement('option',{key:v, value:v}, l))))
      , React.createElement('div',null, lab('Metodo')
          , React.createElement('select',{value:metodoSel, onChange:e=>setMetodoSel(e.target.value), style:inpSt}
            , React.createElement('option',{value:''}, 'Tutti')
            , [...(typeof METODI_PAG !== 'undefined' ? METODI_PAG : ['Bonifico bancario','Contanti','Carta / POS','PayPal / Satispay','Assegno']), 'Non indicato'].map(m => React.createElement('option',{key:m, value:m}, m))))
      , React.createElement('label',{style:{display:'flex',alignItems:'center',gap:8,fontSize:12,color:C.textMuted,marginTop:6}}
          , React.createElement('input',{type:'checkbox', checked:soloPagate, onChange:e=>setSoloPagate(e.target.checked), style:{width:15,height:15}})
          , 'Solo entrate effettivamente incassate (stato "pagato")')
      )
    , React.createElement('button', {onClick:handleExport, disabled:loading,
        style:{padding:'10px 20px',borderRadius:8,border:'none',background:C.gold,color:'#fff',cursor:loading?'not-allowed':'pointer',fontSize:13,fontWeight:700,display:'flex',alignItems:'center',gap:8}}
      , React.createElement(Ic,{n:'download',size:15,stroke:'#fff'})
      , loading ? '⏳ Esporto...' : '📥 Scarica movimenti (CSV)')
    , localMsg && React.createElement('div',{style:{marginTop:12,padding:'10px 14px',borderRadius:8,fontSize:12,fontWeight:600,
        background:localMsg.ok?C.greenBg:C.redBg,border:`1px solid ${localMsg.ok?C.greenBorder:C.redBorder}`,color:localMsg.ok?C.green:C.red}}, localMsg.testo)
  );
};

const ResetDatiSection = ({ anniScolastici: propAnniReset, setAnniScolastici: propSetAnniReset } = {}) => {
  const [selected, setSelected] = React.useState({});
  const [counts, setCounts] = React.useState({});
  const [loadingCounts, setLoadingCounts] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState('');
  const [resetting, setResetting] = React.useState(false);
  const [toast, setToast] = React.useState(null);
  const [showPanel, setShowPanel] = React.useState(false);
  const [showBackupReminder, setShowBackupReminder] = React.useState(false);
  const [reminderBackupState, setReminderBackupState] = React.useState(null); // null | 'loading' | {ok,...}
  const [annoTarget, setAnnoTarget] = React.useState(null);       // anno selezionato per eliminazione singola
  const [annoConfirmText, setAnnoConfirmText] = React.useState('');
  const [annoPreview, setAnnoPreview] = React.useState(null);     // null | 'loading' | {label, allieviCollegati}
  const [annoState, setAnnoState] = React.useState(null);         // null | 'loading' | {ok,...}

  const showToast = (ok, msg) => { setToast({ok,msg}); setTimeout(()=>setToast(null),6000); };

  const toggle = (id) => setSelected(p => ({...p, [id]: !p[id]}));
  const selectedIds = Object.keys(selected).filter(k=>selected[k]);

  const loadCounts = async () => {
    if (selectedIds.length === 0) { setCounts({}); return; }
    setLoadingCounts(true);
    try {
      const sb = window.supabaseClient;
      const { data:{session} } = await sb.auth.getSession();
      const res = await fetch(ADMIN_RESET_EDGE, {
        method:'POST',
        headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},
        body: JSON.stringify({action:'count', categorie:selectedIds})
      });
      const json = await res.json();
      if (json.ok) setCounts(json.counts);
    } catch(e) { console.warn('[FM] count error:', e?.message); }
    setLoadingCounts(false);
  };

  React.useEffect(() => { loadCounts(); }, [JSON.stringify(selectedIds)]);

  const totaleRecord = Object.values(counts).reduce((a,b)=>a+b,0);

  const handleReset = async () => {
    if (confirmText !== 'ELIMINA') { showToast(false, 'Scrivi esattamente ELIMINA per confermare'); return; }
    setResetting(true);
    try {
      const sb = window.supabaseClient;
      const { data:{session} } = await sb.auth.getSession();
      const res = await fetch(ADMIN_RESET_EDGE, {
        method:'POST',
        headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},
        body: JSON.stringify({action:'reset', categorie:selectedIds})
      });
      const json = await res.json();
      if (json.ok) {
        showToast(true, `✅ Reset completato. Ricarica la pagina per vedere i cambiamenti.`);
        setSelected({}); setCounts({}); setConfirmText(''); setShowPanel(false);
      } else {
        showToast(false, json.error||'Errore durante il reset');
      }
    } catch(e) { showToast(false, e?.message||'Errore'); }
    setResetting(false);
  };

  const handleReminderBackup = async () => {
    setReminderBackupState('loading');
    const r = await eseguiBackupEDownload();
    setReminderBackupState(r);
  };

  const handleReminderProceed = () => {
    setShowBackupReminder(false);
    setReminderBackupState(null);
    handleReset();
  };

  const openAnnoDelete = async (anno) => {
    setAnnoTarget(anno); setAnnoConfirmText(''); setAnnoState(null); setAnnoPreview('loading');
    try {
      const sb = window.supabaseClient;
      const { data:{session} } = await sb.auth.getSession();
      const res = await fetch(ADMIN_RESET_EDGE, {
        method:'POST',
        headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},
        body: JSON.stringify({action:'count_anno', annoInizio: anno.annoInizio})
      });
      const json = await res.json();
      setAnnoPreview(json.ok ? json : { ok:false, error: json.error||'Errore nel conteggio' });
    } catch(e) { setAnnoPreview({ ok:false, error: e?.message||'Errore di rete' }); }
  };

  const handleAnnoDelete = async () => {
    if (annoConfirmText !== 'ELIMINA' || !annoTarget) return;
    setAnnoState('loading');
    try {
      const sb = window.supabaseClient;
      const { data:{session} } = await sb.auth.getSession();
      const res = await fetch(ADMIN_RESET_EDGE, {
        method:'POST',
        headers:{'Authorization':'Bearer '+session.access_token,'Content-Type':'application/json'},
        body: JSON.stringify({action:'reset_anno', annoInizio: annoTarget.annoInizio})
      });
      const json = await res.json();
      setAnnoState(json);
      if (json.ok) {
        if (propSetAnniReset) propSetAnniReset(prev => (prev||[]).filter(a => a.annoInizio !== annoTarget.annoInizio));
        showToast(true, `✅ Anno ${json.label||annoTarget.label} eliminato — ${json.allieviScollegati||0} allievi scollegati.`);
      }
    } catch(e) { setAnnoState({ ok:false, error: e?.message||'Errore' }); }
  };

  return React.createElement(ImpSection, {title:"⚠️ Reset dati", icon:"trash"}
    , toast && React.createElement('div',{style:{padding:'10px 14px',borderRadius:8,marginBottom:12,fontSize:13,background:toast.ok?C.greenBg:C.redBg,border:`1px solid ${toast.ok?C.greenBorder:C.redBorder}`,color:toast.ok?C.green:C.red}}, toast.msg)
    , React.createElement('div', {style:{padding:'12px 14px',background:C.redBg,border:`1px solid ${C.redBorder}`,borderRadius:8,marginBottom:14,fontSize:12,color:C.red}}
        , '🔴 Operazione irreversibile. Elimina permanentemente i dati delle categorie selezionate. Non tocca account utente, profili o configurazioni generali.'
      )
    , !showPanel
      ? React.createElement('button', {onClick:()=>setShowPanel(true),
          style:{padding:'9px 18px',borderRadius:8,border:`1px solid ${C.red}`,background:C.redBg,color:C.red,cursor:'pointer',fontSize:13,fontWeight:600}}
        , '🗑️ Apri pannello reset')
      : React.createElement('div', null
        , React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:8,marginBottom:16}}
            , CATEGORIE_RESET.map(cat => React.createElement('label', {key:cat.id,
                style:{display:'flex',alignItems:'center',gap:10,padding:'9px 12px',background:selected[cat.id]?C.redBg:C.bg,border:`1px solid ${selected[cat.id]?C.redBorder:C.border}`,borderRadius:8,cursor:'pointer'}}
                , React.createElement('input',{type:'checkbox', checked:!!selected[cat.id], onChange:()=>toggle(cat.id), style:{width:16,height:16,cursor:'pointer'}})
                , React.createElement('div',{style:{flex:1}}
                  , React.createElement('div',{style:{fontSize:13,fontWeight:600,color:selected[cat.id]?C.red:C.text}}, cat.label)
                  , React.createElement('div',{style:{fontSize:11,color:C.textDim}}, cat.desc)
                )
                , selected[cat.id] && React.createElement('span',{style:{fontSize:12,fontWeight:700,color:C.red}}
                    , loadingCounts ? '...' : (counts[cat.id]!==undefined ? counts[cat.id]+' record' : '')
                  )
              ))
          )
        , Array.isArray(propAnniReset) && propAnniReset.length > 0 && React.createElement('div', {style:{padding:'12px 14px',background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,marginBottom:16}}
            , React.createElement('div',{style:{fontSize:12,fontWeight:600,color:C.text,marginBottom:4}}, '🗓️ Oppure elimina solo UN anno scolastico specifico')
            , React.createElement('div',{style:{fontSize:11,color:C.textDim,marginBottom:10}}, 'Gli allievi collegati a quell\'anno vengono scollegati (non cancellati). Gli altri anni restano intatti.')
            , React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:6}}
              , propAnniReset.slice().sort((a,b)=>(b.annoInizio||0)-(a.annoInizio||0)).map(a => React.createElement('div', {key:a.annoInizio,
                  style:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'7px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg}}
                  , React.createElement('div',{style:{fontSize:12,color:C.text}}
                    , `${a.label || (a.annoInizio+'/'+(a.annoFine||a.annoInizio+1))} `
                    , a.attivo && React.createElement('span',{style:{fontSize:10,color:C.gold,fontWeight:700}}, '● attivo')
                    )
                  , React.createElement('button', {onClick:()=>openAnnoDelete(a),
                      style:{fontSize:11,fontWeight:600,color:C.red,background:'none',cursor:'pointer',padding:'5px 10px',borderRadius:6,border:`1px solid ${C.redBorder||C.red}`}}
                    , '🗑️ Elimina')
                ))
            )
          )
        , selectedIds.length > 0 && React.createElement('div', {style:{padding:'12px 14px',background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,marginBottom:14}}
            , React.createElement('div',{style:{fontSize:13,fontWeight:600,marginBottom:10}}, `Stai per eliminare ${totaleRecord} record totali da ${selectedIds.length} categorie.`)
            , React.createElement('label',{style:{fontSize:11,color:C.textMuted,display:'block',marginBottom:5}}, 'Scrivi "ELIMINA" per confermare:')
            , React.createElement('input',{type:'text', value:confirmText, onChange:e=>setConfirmText(e.target.value), placeholder:'ELIMINA',
                style:{width:'100%',padding:'8px 12px',borderRadius:7,border:`1px solid ${C.redBorder}`,background:C.bg,color:C.text,fontSize:14,fontFamily:"'Open Sans',sans-serif",boxSizing:'border-box'}})
          )
        , React.createElement('div', {style:{display:'flex',gap:10,justifyContent:'flex-end'}}
            , React.createElement('button', {onClick:()=>{setShowPanel(false);setSelected({});setConfirmText('');},
                style:{padding:'9px 16px',borderRadius:8,border:`1px solid ${C.border}`,background:'none',color:C.textMuted,cursor:'pointer',fontSize:13}}, 'Annulla')
            , React.createElement('button', {onClick:()=>setShowBackupReminder(true), disabled:resetting||selectedIds.length===0||confirmText!=='ELIMINA',
                style:{padding:'9px 20px',borderRadius:8,border:'none',
                  background:(resetting||selectedIds.length===0||confirmText!=='ELIMINA')?C.border:C.red,
                  color:'#fff',cursor:(resetting||selectedIds.length===0||confirmText!=='ELIMINA')?'not-allowed':'pointer',fontSize:13,fontWeight:700}}
              , resetting?'⏳ Eliminazione...':'🗑️ Esegui reset definitivo')
          )
      )

    // ── Dialog reminder: ricordare il backup prima del reset definitivo ──
    , showBackupReminder && React.createElement('div', {style:{position:'fixed',inset:0,background:'rgba(0,0,0,.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999}}
        , React.createElement('div', {style:{background:C.surface,borderRadius:14,padding:24,maxWidth:440,width:'90%',boxShadow:'0 10px 40px rgba(0,0,0,.3)'}}
          , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:12}}
            , React.createElement(Ic,{n:'warn',size:20,stroke:C.red})
            , React.createElement('div',{style:{fontSize:16,fontWeight:700,color:C.text,fontFamily:"'Oswald',sans-serif"}}, 'Hai fatto un backup?')
          )
          , React.createElement('div',{style:{fontSize:13,color:C.textMuted,marginBottom:18,lineHeight:1.5}},
              `Stai per eliminare definitivamente ${totaleRecord} record. L'operazione non è reversibile. Ti consigliamo di scaricare un backup prima di procedere.`)
          , reminderBackupState==='loading' && React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:14}}, '⏳ Backup in corso...')
          , reminderBackupState && reminderBackupState!=='loading' && (
              reminderBackupState.ok
                ? React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.greenBg,border:`1px solid ${C.greenBorder}`,fontSize:12,color:C.green,marginBottom:14}}, `✅ Backup scaricato (${reminderBackupState.tabelle} tabelle, ${reminderBackupState.righe} record)`)
                : React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red,marginBottom:14}}, `❌ ${reminderBackupState.error}`)
            )
          , React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:8}}
            , React.createElement('button', {onClick:handleReminderBackup, disabled:reminderBackupState==='loading',
                style:{padding:'10px 16px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,cursor:'pointer',fontSize:13,fontWeight:600,display:'flex',alignItems:'center',justifyContent:'center',gap:8}}
              , React.createElement(Ic,{n:'download',size:14,stroke:C.text}), '📥 Scarica backup ora')
            , React.createElement('button', {onClick:handleReminderProceed, disabled:resetting,
                style:{padding:'10px 16px',borderRadius:8,border:'none',background:C.red,color:'#fff',cursor:'pointer',fontSize:13,fontWeight:700}}
              , '🗑️ Ho già il backup, procedi col reset')
            , React.createElement('button', {onClick:()=>{setShowBackupReminder(false);setReminderBackupState(null);},
                style:{padding:'9px 16px',borderRadius:8,border:'none',background:'none',color:C.textMuted,cursor:'pointer',fontSize:13}}
              , 'Annulla')
          )
        )
      )

    // ── Dialog conferma eliminazione di UN SINGOLO anno scolastico ──
    , annoTarget && React.createElement('div', {style:{position:'fixed',inset:0,background:'rgba(0,0,0,.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999}}
        , React.createElement('div', {style:{background:C.surface,borderRadius:14,padding:24,maxWidth:440,width:'90%',boxShadow:'0 10px 40px rgba(0,0,0,.3)'}}
          , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:12}}
            , React.createElement(Ic,{n:'warn',size:20,stroke:C.red})
            , React.createElement('div',{style:{fontSize:16,fontWeight:700,color:C.text,fontFamily:"'Oswald',sans-serif"}}, `Eliminare l'anno ${annoTarget.label||annoTarget.annoInizio}?`)
          )
          , annoPreview==='loading' && React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:14}}, '⏳ Verifico allievi collegati...')
          , annoPreview && annoPreview!=='loading' && (
              annoPreview.ok
                ? React.createElement('div',{style:{fontSize:13,color:C.textMuted,marginBottom:16,lineHeight:1.5}}
                  , React.createElement('strong',null, annoPreview.allieviCollegati), ` allievi risultano collegati a questo anno — verranno solo `,
                    React.createElement('strong',null,'scollegati'), ` (il riferimento all'anno viene azzerato), NON cancellati. L'anno scolastico stesso verrà eliminato definitivamente. Gli altri anni non vengono toccati.`
                  )
                : React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red,marginBottom:14}}, `❌ ${annoPreview.error}`)
            )
          , annoPreview && annoPreview.ok && React.createElement(React.Fragment, null
            , React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:6}}, 'Scrivi ', React.createElement('strong',null,'ELIMINA'), ' per confermare:')
            , React.createElement('input', {type:'text', value:annoConfirmText, onChange:e=>setAnnoConfirmText(e.target.value),
                placeholder:'ELIMINA',
                style:{width:'100%',padding:'9px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,marginBottom:16,boxSizing:'border-box'}})
            , annoState==='loading' && React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:14}}, '⏳ Eliminazione in corso...')
            , annoState && annoState!=='loading' && !annoState.ok && React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red,marginBottom:14}}, `❌ ${annoState.error}`)
          )
          , React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:8}}
            , annoPreview && annoPreview.ok && !(annoState && annoState.ok) && React.createElement('button', {onClick:handleAnnoDelete, disabled:annoConfirmText!=='ELIMINA'||annoState==='loading',
                style:{padding:'10px 16px',borderRadius:8,border:'none',
                  background:(annoConfirmText!=='ELIMINA'||annoState==='loading')?C.border:C.red,
                  color:'#fff',cursor:(annoConfirmText!=='ELIMINA'||annoState==='loading')?'not-allowed':'pointer',fontSize:13,fontWeight:700}}
              , '🗑️ Conferma eliminazione anno')
            , React.createElement('button', {onClick:()=>{setAnnoTarget(null);setAnnoConfirmText('');setAnnoPreview(null);setAnnoState(null);},
                style:{padding:'9px 16px',borderRadius:8,border:'none',background:'none',color:C.textMuted,cursor:'pointer',fontSize:13}}
              , (annoState&&annoState.ok) ? 'Chiudi' : 'Annulla')
          )
        )
      )
  );
};

// ─── BACKUP DATI ────────────────────────────────────────────────────────────
// ─── ESPORTA ALLIEVI (CSV per Excel) ───────────────────────────────────────────
// Scarica l'anagrafica degli allievi già caricata in memoria (nessuna query aggiuntiva).
// Usa csvEscape (definita sopra, condivisa con EsportaRicevuteSection): separatore ";" + BOM per Excel.
const EsportaAllieviSection = ({ students, showToast }) => {
  const [stato, setStato] = React.useState('tutti');
  const [msg, setMsg] = React.useState(null);

  const lista = () => (Array.isArray(students) && students.length ? students : (window.__fmStudents__ || []));

  const _statoDi = (s) => (s && s.status) ? s.status : 'attivo';
  const filtrati = () => lista().filter(s => stato === 'tutti' ? true : _statoDi(s) === stato);

  const handleExport = () => {
    try {
      const righe = filtrati();
      if (righe.length === 0) {
        const m = 'Nessun allievo da esportare con questo filtro';
        setMsg({ok:false, testo:m}); showToast && showToast(false, m); return;
      }
      const fmtData = (d) => {
        if (!d) return '';
        const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? `${m[3]}/${m[2]}/${m[1]}` : String(d);
      };
      const header = ['Nome','Stato','Email','Telefono','Strumento','Docente','Corso complementare','Strumenti aggiuntivi','Data di nascita','Data iscrizione','Quota mensile €','Tipo quota','Codice fiscale','Nome per ricevuta','Note'];
      const ordinati = [...righe].sort((a,b) => String(a.name||'').localeCompare(String(b.name||''), 'it', {sensitivity:'base'}));
      const corpo = ordinati.map(s => [
        s.name, _statoDi(s), s.email, s.phone, s.instrument, s.teacher, s.complementaryCourse,
        Array.isArray(s.extraInstruments) ? s.extraInstruments.map(x => (x && typeof x === 'object') ? (x.name || x.instrument || x.strumento || '') : x).filter(Boolean).join(' | ') : '',
        fmtData(s.birthdate), fmtData(s.enrollDate),
        (s.monthlyFee != null && s.monthlyFee !== '') ? String(s.monthlyFee).replace('.', ',') : '',
        s.feeType, s.codiceFiscale, s.nomeRicevuta, s.notes
      ].map(csvEscape).join(';'));
      const csv = '\uFEFF' + header.join(';') + '\n' + corpo.join('\n'); // BOM per Excel

      const stamp = new Date().toISOString().slice(0,10);
      const blob = new Blob([csv], {type:'text/csv;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `allievi-${stato === 'tutti' ? 'tutti' : stato}-${stamp}.csv`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const m = `✅ ${ordinati.length} allievi esportati`;
      setMsg({ok:true, testo:m}); showToast && showToast(true, m);
    } catch(e) {
      console.error('[EsportaAllievi] errore imprevisto:', e);
      const m = e?.message || 'Errore imprevisto — controlla la console del browser (F12)';
      setMsg({ok:false, testo:m}); showToast && showToast(false, m);
    }
  };

  const tot = lista().length;
  const nFiltrati = filtrati().length;

  return React.createElement(ImpSection, {title:"Esporta dati allievi", icon:"users"}
    , React.createElement('div', {style:{padding:'12px 14px',background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,marginBottom:14,fontSize:12,color:C.textMuted,lineHeight:1.5}}
        , 'Scarica un file CSV (apribile con Excel o Fogli Google) con l\'anagrafica degli allievi: contatti, strumento, docente, quota, codice fiscale e note.'
      )
    , React.createElement('div', {style:{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}
        , React.createElement('div', null
            , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:'.06em',textTransform:'uppercase',display:'block',marginBottom:5}}, 'Stato allievi')
            , React.createElement('select', {value:stato, onChange:e=>setStato(e.target.value),
                style:{padding:'9px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif"}}
              , React.createElement('option', {value:'tutti'}, 'Tutti')
              , React.createElement('option', {value:'attivo'}, 'Solo attivi')
              , React.createElement('option', {value:'sospeso'}, 'Solo sospesi')
              , React.createElement('option', {value:'inattivo'}, 'Solo inattivi')
            )
          )
        , React.createElement('button', {onClick:handleExport,
            style:{marginTop:18,padding:'10px 20px',borderRadius:8,border:'none',background:C.gold,color:'#fff',cursor:'pointer',fontSize:13,fontWeight:700,display:'flex',alignItems:'center',gap:8,fontFamily:"'Open Sans',sans-serif"}}
          , React.createElement(Ic, {n:'download', size:15, stroke:'#fff'})
          , '📥 Scarica allievi (CSV)'
        )
      )
    , React.createElement('div', {style:{marginTop:10,fontSize:11,color:C.textDim}}, `${nFiltrati} allievi nel filtro selezionato (su ${tot} totali)`)
    , msg && React.createElement('div', {style:{marginTop:12,padding:'10px 14px',borderRadius:8,
        background:msg.ok?C.greenBg:C.redBg,border:`1px solid ${msg.ok?C.greenBorder:C.redBorder}`,fontSize:12,color:msg.ok?C.green:C.red}}, msg.testo)
  );
};

const BackupDatiSection = () => {
  const [state, setState] = React.useState(null); // null | 'loading' | {ok,...}
  const [lastBackup, setLastBackup] = React.useState(null);

  const [pgState, setPgState] = React.useState(null); // null | 'loading' | {ok,...}
  const [dumps, setDumps] = React.useState(null);       // null | 'loading' | array
  const [dumpsError, setDumpsError] = React.useState(null);
  const [restoreTarget, setRestoreTarget] = React.useState(null); // null | {nome,...}
  const [restoreConfirm, setRestoreConfirm] = React.useState('');
  const [restoreState, setRestoreState] = React.useState(null); // null | 'loading' | {ok,...}

  const handleBackup = async () => {
    setState('loading');
    const r = await eseguiBackupEDownload();
    setState(r);
    if (r.ok) setLastBackup(new Date());
  };

  const handleTriggerPgDump = async () => {
    setPgState('loading');
    const r = await triggerPgDumpBackup();
    setPgState(r);
  };

  const handleRefreshDumps = async () => {
    setDumps('loading'); setDumpsError(null);
    const r = await listPgDumpBackups();
    if (r.ok) setDumps(r.backups||[]);
    else { setDumps(null); setDumpsError(r.error||'Errore nel caricamento elenco'); }
  };

  const handleRestoreConfirm = async () => {
    if (restoreConfirm !== 'RIPRISTINA') return;
    setRestoreState('loading');
    const r = await triggerPgRestore(restoreTarget.nome);
    setRestoreState(r);
    if (r.ok) { setRestoreConfirm(''); }
  };

  const fmtSize = (b) => {
    if (b==null) return '—';
    if (b < 1024*1024) return Math.round(b/1024)+' KB';
    return (b/1024/1024).toFixed(1)+' MB';
  };

  return React.createElement(ImpSection, {title:"Backup DB", icon:"download"}
    // ── Backup rapido: export JSON dei dati, scaricato subito nel browser ──
    , React.createElement('div', {style:{fontSize:13,fontWeight:600,color:C.text,marginBottom:8}}, '📄 Backup rapido (JSON)')
    , React.createElement('div', {style:{padding:'12px 14px',background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,marginBottom:14,fontSize:12,color:C.textMuted,lineHeight:1.5}}
        , 'Scarica subito un file JSON con tutti i dati gestionali (allievi, docenti, corsi, lezioni, pagamenti, concerti, repertorio, anni scolastici, ecc). '
        , React.createElement('strong',null, 'Non include: '), 'i file allegati/spartiti/materiali su Storage, i token di Google Calendar e gli account utente (gestiti da Supabase Auth).'
      )
    , React.createElement('button', {onClick:handleBackup, disabled:state==='loading',
        style:{padding:'10px 20px',borderRadius:8,border:'none',background:C.gold,color:'#fff',cursor:state==='loading'?'not-allowed':'pointer',fontSize:13,fontWeight:700,display:'flex',alignItems:'center',gap:8}}
      , React.createElement(Ic,{n:'download',size:15,stroke:'#fff'})
      , state==='loading' ? '⏳ Backup in corso...' : '📥 Scarica backup JSON'
      )
    , state && state!=='loading' && (
        state.ok
          ? React.createElement('div',{style:{marginTop:12,padding:'10px 14px',borderRadius:8,background:C.greenBg,border:`1px solid ${C.greenBorder}`,fontSize:12,color:C.green}}, `✅ Backup scaricato: ${state.tabelle} tabelle, ${state.righe} record totali.`)
          : React.createElement('div',{style:{marginTop:12,padding:'10px 14px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red}}, `❌ ${state.error}`)
      )
    , lastBackup && React.createElement('div',{style:{marginTop:10,fontSize:11,color:C.textDim}}, `Ultimo backup JSON di questa sessione: ${lastBackup.toLocaleString('it-IT')}`)

    // ── Backup completo: vero pg_dump via GitHub Actions ──
    , React.createElement('div', {style:{fontSize:13,fontWeight:600,color:C.text,margin:"26px 0 8px",paddingTop:18,borderTop:`1px solid ${C.border}`}}, '🗄️ Backup completo (pg_dump)')
    , React.createElement('div', {style:{padding:'12px 14px',background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,marginBottom:14,fontSize:12,color:C.textMuted,lineHeight:1.5}}
        , "Avvia un dump completo del database (schema + dati + sequenze) tramite GitHub Actions. Il file viene caricato nel bucket privato \"backups\" e resta disponibile per il download qui sotto. Richiede 1-2 minuti."
      )
    , React.createElement('button', {onClick:handleTriggerPgDump, disabled:pgState==='loading',
        style:{padding:'10px 20px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,cursor:pgState==='loading'?'not-allowed':'pointer',fontSize:13,fontWeight:700,display:'flex',alignItems:'center',gap:8}}
      , React.createElement(Ic,{n:'refresh',size:15,stroke:C.text})
      , pgState==='loading' ? '⏳ Avvio in corso...' : '🚀 Avvia backup pg_dump'
      )
    , pgState && pgState!=='loading' && (
        pgState.ok
          ? React.createElement('div',{style:{marginTop:12,padding:'10px 14px',borderRadius:8,background:C.greenBg,border:`1px solid ${C.greenBorder}`,fontSize:12,color:C.green}}
            , `✅ ${pgState.nota||'Backup avviato.'} `
            , pgState.actionsUrl && React.createElement('a',{href:pgState.actionsUrl, target:'_blank', style:{color:C.green,textDecoration:'underline'}}, 'Vedi avanzamento su GitHub Actions ↗')
            )
          : React.createElement('div',{style:{marginTop:12,padding:'10px 14px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red}}, `❌ ${pgState.error}`)
      )

    // ── Elenco dump disponibili ──
    , React.createElement('div', {style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:20,marginBottom:10}}
        , React.createElement('div',{style:{fontSize:12,fontWeight:600,color:C.text}}, 'Backup .dump disponibili')
        , React.createElement('button', {onClick:handleRefreshDumps, disabled:dumps==='loading',
            style:{padding:'6px 12px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:'pointer',fontSize:11}}
          , dumps==='loading' ? '⏳ Carico...' : '🔄 Aggiorna elenco')
      )
    , dumpsError && React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red,marginBottom:10}}, `❌ ${dumpsError}`)
    , Array.isArray(dumps) && dumps.length===0 && React.createElement('div',{style:{fontSize:12,color:C.textDim,fontStyle:'italic'}}, 'Nessun backup trovato. Avviane uno con il pulsante sopra.')
    , Array.isArray(dumps) && dumps.length>0 && React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:6}}
        , dumps.map(d => React.createElement('div', {key:d.nome, style:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'9px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,flexWrap:'wrap',gap:8}}
            , React.createElement('div',null
              , React.createElement('div',{style:{fontSize:12,color:C.text,fontFamily:'monospace'}}, d.nome)
              , React.createElement('div',{style:{fontSize:10,color:C.textDim,marginTop:2}}, `${fmtSize(d.dimensione)} — ${d.creato ? new Date(d.creato).toLocaleString('it-IT') : '—'}`)
              )
            , React.createElement('div',{style:{display:'flex',gap:8}}
              , d.url
                ? React.createElement('a',{href:d.url, style:{fontSize:11,fontWeight:600,color:C.gold,textDecoration:'none',padding:'6px 12px',borderRadius:7,border:`1px solid ${C.goldDim}`}}, '⬇️ Scarica')
                : React.createElement('span',{style:{fontSize:11,color:C.textDim}}, 'link non disponibile')
              , React.createElement('button', {onClick:()=>{setRestoreTarget(d);setRestoreConfirm('');setRestoreState(null);},
                  style:{fontSize:11,fontWeight:600,color:C.red,background:'none',cursor:'pointer',padding:'6px 12px',borderRadius:7,border:`1px solid ${C.redBorder||C.red}`}}, '♻️ Ripristina')
              )
          ))
      )
    , React.createElement('div',{style:{marginTop:10,fontSize:10,color:C.textDim}}, "I link di download scadono dopo 5 minuti per sicurezza: se necessario, clicca \"Aggiorna elenco\" per generarne di nuovi.")

    // ── Dialog conferma ripristino ──
    , restoreTarget && React.createElement('div', {style:{position:'fixed',inset:0,background:'rgba(0,0,0,.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999}}
        , React.createElement('div', {style:{background:C.surface,borderRadius:14,padding:24,maxWidth:460,width:'90%',boxShadow:'0 10px 40px rgba(0,0,0,.3)'}}
          , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:12}}
            , React.createElement(Ic,{n:'warn',size:20,stroke:C.red})
            , React.createElement('div',{style:{fontSize:16,fontWeight:700,color:C.text,fontFamily:"'Oswald',sans-serif"}}, 'Ripristinare questo backup?')
          )
          , React.createElement('div',{style:{fontSize:13,color:C.textMuted,marginBottom:8,lineHeight:1.5}},
              `Stai per ripristinare `, React.createElement('strong',{style:{fontFamily:'monospace'}}, restoreTarget.nome), '.')
          , React.createElement('div',{style:{fontSize:12,color:C.red,marginBottom:16,lineHeight:1.5,padding:'8px 12px',background:C.redBg,border:`1px solid ${C.redBorder}`,borderRadius:8}},
              '⚠️ Questo SOVRASCRIVE tutti i dati attuali con quelli del backup. Qualsiasi allievo, lezione, pagamento o altro creato/modificato DOPO questo backup verrà perso. Lo schema del database non viene toccato, solo i dati.')
          , React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:6}}, 'Scrivi ', React.createElement('strong',null,'RIPRISTINA'), ' per confermare:')
          , React.createElement('input', {type:'text', value:restoreConfirm, onChange:e=>setRestoreConfirm(e.target.value),
              placeholder:'RIPRISTINA',
              style:{width:'100%',padding:'9px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,marginBottom:16,boxSizing:'border-box'}})
          , restoreState==='loading' && React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:14}}, '⏳ Avvio ripristino...')
          , restoreState && restoreState!=='loading' && (
              restoreState.ok
                ? React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.greenBg,border:`1px solid ${C.greenBorder}`,fontSize:12,color:C.green,marginBottom:14}}
                  , `✅ ${restoreState.nota||'Ripristino avviato.'} `
                  , restoreState.actionsUrl && React.createElement('a',{href:restoreState.actionsUrl, target:'_blank', style:{color:C.green,textDecoration:'underline'}}, 'Vedi avanzamento ↗')
                  )
                : React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red,marginBottom:14}}, `❌ ${restoreState.error}`)
            )
          , React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:8}}
            , React.createElement('button', {onClick:handleRestoreConfirm, disabled:restoreConfirm!=='RIPRISTINA'||restoreState==='loading'||(restoreState&&restoreState.ok),
                style:{padding:'10px 16px',borderRadius:8,border:'none',
                  background:(restoreConfirm!=='RIPRISTINA'||restoreState==='loading')?C.border:C.red,
                  color:'#fff',cursor:(restoreConfirm!=='RIPRISTINA'||restoreState==='loading')?'not-allowed':'pointer',fontSize:13,fontWeight:700}}
              , '♻️ Conferma ripristino')
            , React.createElement('button', {onClick:()=>{setRestoreTarget(null);setRestoreConfirm('');setRestoreState(null);},
                style:{padding:'9px 16px',borderRadius:8,border:'none',background:'none',color:C.textMuted,cursor:'pointer',fontSize:13}}
              , (restoreState&&restoreState.ok) ? 'Chiudi' : 'Annulla')
          )
        )
      )
  );
};

// ─── RECORD SCOLLEGATI (orfani da FK nullificate da precedenti reset) ─────────
const ORPHAN_CHECKS_UI = [
  { id:'spese_docente', label:'💰 Spese senza docente collegato',
    cols:[{key:'descrizione',label:'Descrizione'},{key:'importo',label:'Importo €'},{key:'data',label:'Data'}] },
  { id:'studenti_anno', label:'🎓 Allievi senza anno scolastico collegato',
    cols:[{key:'nome',label:'Nome'},{key:'strumento',label:'Strumento'},{key:'status',label:'Stato'}] },
];

const RecordScollegatiSection = () => {
  const [data, setData] = React.useState({});       // { [checkId]: {rows, targets} | 'loading' | {error} }
  const [relinkSel, setRelinkSel] = React.useState({}); // { [rowId]: targetId }
  const [rowBusy, setRowBusy] = React.useState({});     // { [rowId]: 'loading' | 'confirm-delete' }
  const [rowMsg, setRowMsg] = React.useState({});       // { [rowId]: {ok, error} }
  const [bulkTarget, setBulkTarget] = React.useState(null); // checkId in fase di conferma eliminazione massiva
  const [bulkConfirmText, setBulkConfirmText] = React.useState('');
  const [bulkState, setBulkState] = React.useState(null);   // null | 'loading' | {ok,...}

  const loadCheck = async (checkId) => {
    setData(prev => ({...prev, [checkId]: 'loading'}));
    const r = await callOrphansEdge({ action:'list', checkId });
    setData(prev => ({...prev, [checkId]: r.ok ? {rows:r.rows, targets:r.targets} : {error:r.error} }));
  };

  const handleBulkDelete = async () => {
    if (bulkConfirmText !== 'ELIMINA' || !bulkTarget) return;
    setBulkState('loading');
    const r = await callOrphansEdge({ action:'delete_all', checkId: bulkTarget });
    setBulkState(r);
    if (r.ok) {
      setData(prev => ({...prev, [bulkTarget]: {...prev[bulkTarget], rows: []}}));
    }
  };

  const closeBulkDialog = () => { setBulkTarget(null); setBulkConfirmText(''); setBulkState(null); };

  const handleRelink = async (checkId, row) => {
    const rowId = row.id;
    const target = relinkSel[rowId];
    if (!target) return;
    setRowBusy(prev => ({...prev, [rowId]:'loading'}));
    const r = await callOrphansEdge({ action:'relink', checkId, rowId, newTargetId: target });
    setRowMsg(prev => ({...prev, [rowId]: r}));
    setRowBusy(prev => ({...prev, [rowId]: null}));
    if (r.ok) {
      setData(prev => ({...prev, [checkId]: {...prev[checkId], rows: prev[checkId].rows.filter(x=>x.id!==rowId)}}));
    }
  };

  const handleDeleteClick = (rowId, checkId) => {
    if (rowBusy[rowId] === 'confirm-delete') {
      handleDeleteConfirmed(rowId, checkId);
    } else {
      setRowBusy(prev => ({...prev, [rowId]:'confirm-delete'}));
      setTimeout(() => setRowBusy(prev => prev[rowId]==='confirm-delete' ? {...prev, [rowId]:null} : prev), 4000);
    }
  };

  const handleDeleteConfirmed = async (rowId, checkId) => {
    setRowBusy(prev => ({...prev, [rowId]:'loading'}));
    const r = await callOrphansEdge({ action:'delete', checkId, rowId });
    setRowMsg(prev => ({...prev, [rowId]: r}));
    setRowBusy(prev => ({...prev, [rowId]: null}));
    if (r.ok) {
      setData(prev => ({...prev, [checkId]: {...prev[checkId], rows: prev[checkId].rows.filter(x=>x.id!==rowId)}}));
    }
  };

  return React.createElement(ImpSection, {title:"Record scollegati", icon:"unlock"}
    , React.createElement('div', {style:{padding:'12px 14px',background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,marginBottom:16,fontSize:12,color:C.textMuted,lineHeight:1.5}}
        , "Dopo un reset dati (es. eliminazione di un docente o di un anno scolastico), alcuni record collegati restano nel database senza quel riferimento — non vengono cancellati automaticamente per non perdere dati. Qui puoi vederli, ricollegarli al genitore giusto, oppure eliminarli se non servono più."
      )
    , ORPHAN_CHECKS_UI.map(check => {
        const state = data[check.id];
        return React.createElement('div', {key:check.id, style:{marginBottom:18,paddingBottom:18,borderBottom:`1px solid ${C.border}`}}
          , React.createElement('div', {style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10,flexWrap:'wrap',gap:8}}
              , React.createElement('div',{style:{fontSize:13,fontWeight:600,color:C.text}}, check.label)
              , React.createElement('div',{style:{display:'flex',gap:8}}
                , state && state!=='loading' && !state.error && state.rows && state.rows.length>0 && React.createElement('button', {onClick:()=>{setBulkTarget(check.id);setBulkConfirmText('');setBulkState(null);},
                    style:{padding:'6px 12px',borderRadius:7,border:`1px solid ${C.redBorder||C.red}`,background:'none',color:C.red,cursor:'pointer',fontSize:11,fontWeight:600}}
                  , `🗑️ Elimina tutti (${state.rows.length})`)
                , React.createElement('button', {onClick:()=>loadCheck(check.id), disabled:state==='loading',
                    style:{padding:'6px 12px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:'pointer',fontSize:11}}
                  , state==='loading' ? '⏳ Cerco...' : '🔍 Cerca record scollegati')
                )
            )
          , state && state!=='loading' && state.error && React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red}}, `❌ ${state.error}`)
          , state && state!=='loading' && !state.error && state.rows && state.rows.length===0 && React.createElement('div',{style:{fontSize:12,color:C.textDim,fontStyle:'italic'}}, '✅ Nessun record scollegato trovato.')
          , state && state!=='loading' && !state.error && state.rows && state.rows.length>0 && React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:8}}
              , state.rows.map(row => {
                  const busy = rowBusy[row.id];
                  const msg = rowMsg[row.id];
                  return React.createElement('div', {key:row.id, style:{padding:'10px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg}}
                    , React.createElement('div', {style:{display:'flex',flexWrap:'wrap',gap:14,marginBottom:8,fontSize:12,color:C.text}}
                        , check.cols.map(c => React.createElement('span',{key:c.key}, React.createElement('strong',null,c.label+': '), String(row[c.key] ?? '—')))
                      )
                    , React.createElement('div', {style:{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}
                        , React.createElement('select', {value:relinkSel[row.id]||'', onChange:e=>setRelinkSel(prev=>({...prev,[row.id]:e.target.value})),
                            style:{padding:'6px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:12,minWidth:180}}
                          , React.createElement('option',{value:''}, '-- scegli a chi ricollegare --')
                          , (state.targets||[]).map(t => React.createElement('option',{key:t.id, value:t.id}, t.nome||t.label))
                          )
                        , React.createElement('button', {onClick:()=>handleRelink(check.id, row), disabled:!relinkSel[row.id]||busy==='loading',
                            style:{padding:'6px 12px',borderRadius:7,border:`1px solid ${C.goldDim||C.border}`,background:C.bg,color:C.gold,cursor:!relinkSel[row.id]?'not-allowed':'pointer',fontSize:11,fontWeight:600}}
                          , '🔗 Ricollega')
                        , React.createElement('button', {onClick:()=>handleDeleteClick(row.id, check.id),
                            disabled:busy==='loading',
                            style:{padding:'6px 12px',borderRadius:7,border:`1px solid ${C.redBorder||C.red}`,background:busy==='confirm-delete'?C.red:'none',color:busy==='confirm-delete'?'#fff':C.red,cursor:'pointer',fontSize:11,fontWeight:600}}
                          , busy==='loading' ? '⏳...' : busy==='confirm-delete' ? '⚠️ Conferma eliminazione' : '🗑️ Elimina')
                      )
                    , msg && !msg.ok && React.createElement('div',{style:{marginTop:6,fontSize:11,color:C.red}}, `❌ ${msg.error}`)
                  );
                })
            )
        );
      })

    // ── Dialog conferma eliminazione MASSIVA di un check ──
    , bulkTarget && React.createElement('div', {style:{position:'fixed',inset:0,background:'rgba(0,0,0,.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999}}
        , React.createElement('div', {style:{background:C.surface,borderRadius:14,padding:24,maxWidth:440,width:'90%',boxShadow:'0 10px 40px rgba(0,0,0,.3)'}}
          , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:12}}
            , React.createElement(Ic,{n:'warn',size:20,stroke:C.red})
            , React.createElement('div',{style:{fontSize:16,fontWeight:700,color:C.text,fontFamily:"'Oswald',sans-serif"}}, 'Eliminare tutti questi record?')
          )
          , React.createElement('div',{style:{fontSize:13,color:C.textMuted,marginBottom:16,lineHeight:1.5}},
              `Stai per eliminare TUTTI (${(data[bulkTarget]&&data[bulkTarget].rows&&data[bulkTarget].rows.length)||0}) i record scollegati di "${(ORPHAN_CHECKS_UI.find(c=>c.id===bulkTarget)||{}).label||bulkTarget}". Per gli allievi, vengono eliminate anche lezioni, pagamenti e altri dati collegati a loro. L'operazione non è reversibile.`)
          , React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:6}}, 'Scrivi ', React.createElement('strong',null,'ELIMINA'), ' per confermare:')
          , React.createElement('input', {type:'text', value:bulkConfirmText, onChange:e=>setBulkConfirmText(e.target.value),
              placeholder:'ELIMINA',
              style:{width:'100%',padding:'9px 12px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,marginBottom:16,boxSizing:'border-box'}})
          , bulkState==='loading' && React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:14}}, '⏳ Eliminazione in corso...')
          , bulkState && bulkState!=='loading' && (
              bulkState.ok
                ? React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.greenBg,border:`1px solid ${C.greenBorder}`,fontSize:12,color:C.green,marginBottom:14}}, `✅ ${bulkState.eliminati} record eliminati.`)
                : React.createElement('div',{style:{padding:'8px 12px',borderRadius:8,background:C.redBg,border:`1px solid ${C.redBorder}`,fontSize:12,color:C.red,marginBottom:14}}, `❌ ${bulkState.error}`)
            )
          , React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:8}}
            , !(bulkState && bulkState.ok) && React.createElement('button', {onClick:handleBulkDelete, disabled:bulkConfirmText!=='ELIMINA'||bulkState==='loading',
                style:{padding:'10px 16px',borderRadius:8,border:'none',
                  background:(bulkConfirmText!=='ELIMINA'||bulkState==='loading')?C.border:C.red,
                  color:'#fff',cursor:(bulkConfirmText!=='ELIMINA'||bulkState==='loading')?'not-allowed':'pointer',fontSize:13,fontWeight:700}}
              , '🗑️ Conferma eliminazione di tutti')
            , React.createElement('button', {onClick:closeBulkDialog,
                style:{padding:'9px 16px',borderRadius:8,border:'none',background:'none',color:C.textMuted,cursor:'pointer',fontSize:13}}
              , (bulkState&&bulkState.ok) ? 'Chiudi' : 'Annulla')
          )
        )
      )
  );
};

const ImpostazioniView = ({ config, setConfig, panels: propPanels, setPanels: propSetPanels, ruolo: propRuolo, setRuolo: propSetRuolo, anniScolastici: propAnni, setAnniScolastici: propSetAnni, setIscrizioniAnno: propSetIscrizioniAnno, students: propStudents, docenti: propDocenti, initialTab: propInitialTab, quickAction, clearQuickAction }) => {
  const [draft, setDraft] = useState(config||CONFIG_DEFAULT);
  // NON aggiornare draft quando config cambia dall'esterno — altrimenti handleSave viene interrotto
  // Il draft viene aggiornato solo dall'utente che modifica i campi
  const setD  = (k,v) => setDraft(p=>({...p,[k]:v}));
  const setRS = (k,v) => setDraft(p=>({...p, ricevutaStyle:{...(p.ricevutaStyle||{}), [k]:v}}));
  const rs = draft.ricevutaStyle || {};
  const ac = rs.accentColor || "#1a4fa0";
  const [saveError, setSaveError] = useState('');
  const [toast, setToast] = useState(null);
  const showToast = (ok, msg) => { setToast({ok,msg}); setTimeout(()=>setToast(null),6000); };

  // Panels e Ruolo locali se non passati dall'esterno
  const [_lPanels, _setLPanels] = useState({});
  const [_lRuolo,  _setLRuolo]  = useState("admin");
  const panels    = propPanels    !== undefined ? propPanels    : _lPanels;
  const setPanels = propSetPanels !== undefined ? propSetPanels : _setLPanels;
  const ruolo     = propRuolo     !== undefined ? propRuolo     : _lRuolo;
  const setRuolo  = propSetRuolo  !== undefined ? propSetRuolo  : _setLRuolo;

  // ── Tab del menu Impostazioni ──
  const isAdminImp = (propRuolo==="admin" || !propRuolo);
  const IMPOSTAZIONI_TABS = [
    { id:"generale", label:"Generale",        icon:"grid"     },
    { id:"scuola",   label:"Scuola",          icon:"flag"     },
    { id:"anno",     label:"Anno & Ricevute", icon:"cal"      },
    ...(isAdminImp ? [{ id:"utenti", label:"Utenti", icon:"users" }] : []),
    ...(isAdminImp ? [{ id:"backup", label:"Backup & Reset", icon:"download" }] : []),
  ];
  const [activeTab, setActiveTab] = useState(propInitialTab || "generale");
  // Anno scolastico di cui visualizzare/gestire le festività in "Chiusure e festività"
  // (indipendente dall'anno "attivo": permette di preparare le chiusure di un anno
  // appena aggiunto senza doverlo prima attivare)
  const [festAnnoSel, setFestAnnoSel] = useState(null);
  // Se il componente resta montato ma cambia la vista di provenienza (es. dal menu
  // laterale che punta ancora alle vecchie voci utenti/schedaScuola/modulistica),
  // sincronizza la tab attiva.
  useEffect(() => {
    if (propInitialTab) setActiveTab(propInitialTab);
  }, [propInitialTab]);

  // Popup DOM nativo
  const showPopup = (ok, msg) => {
    // Rimuovi popup precedente
    const existing = document.getElementById('fm-save-popup');
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.id = 'fm-save-popup';
    el.style.cssText = 'position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:999999;padding:16px 32px;border-radius:12px;font-family:"Open Sans",sans-serif;font-size:15px;font-weight:600;color:#fff;box-shadow:0 8px 32px rgba(0,0,0,0.4);white-space:nowrap;' + (ok ? 'background:#16a34a;' : 'background:#dc2626;');
    el.textContent = (ok ? '✅  ' : '❌  ') + msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), ok ? 3000 : 7000);
  };

  const handleSave = async () => {
    // Feedback immediato che il click è stato ricevuto
    const btn = document.querySelector('[data-fm-save-btn]');
    if (btn) { btn.textContent = '⏳ Salvataggio...'; btn.disabled = true; }

    const restore = () => {
      if (btn) { btn.textContent = '💾 Salva impostazioni'; btn.disabled = false; }
    };

    const SUPABASE_URL  = 'https://ocsxrjommtrjelnbihfr.supabase.co';
    const SUPABASE_ANON = 'sb_publishable_hoDexm3CUGWCnH6OrjbQ7Q_zMutnDcO'; // publishable key

    // Token sessione — OBBLIGATORIO per operazioni di scrittura
    let authToken = SUPABASE_ANON;
    try {
      const sb = window.supabaseClient;
      if (sb) {
        const { data } = await sb.auth.getSession();
        if (data?.session?.access_token) {
          authToken = data.session.access_token;
        } else {
          restore();
          showPopup(false, 'Sessione scaduta — rieffettua il login');
          return;
        }
      }
    } catch(e) {
      restore();
      showPopup(false, 'Errore sessione: ' + (e?.message || e));
      return;
    }

    const headers = {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON,
      'Authorization': 'Bearer ' + authToken,
    };

    // Prepara righe (escludi funzioni)
    const rows = [];
    Object.entries(draft).forEach(([chiave, valore]) => {
      if (typeof valore === 'function') return;
      rows.push({
        chiave,
        valore: valore == null ? '' : typeof valore === 'object' ? JSON.stringify(valore) : String(valore),
        updated_at: new Date().toISOString(),
      });
    });

    try {
      // UPSERT riga per riga (onConflict su chiave) invece di DELETE+INSERT globale:
      // il DELETE indiscriminato su tutta la tabella cancellava anche le chiavi
      // gestite da admin.html (testi sito, social_posts, nav_visibili, sezioni_visibili,
      // ecc.) ogni volta che si salvava da qui, anche se non toccate in questa vista.
      const insRes = await fetch(`${SUPABASE_URL}/rest/v1/sito_config?on_conflict=chiave`, {
        method: 'POST',
        headers: { ...headers, 'Prefer': 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      });

      if (!insRes.ok) {
        const body = await insRes.text();
        restore();
        showPopup(false, `Salvataggio fallito (${insRes.status}): ${body.slice(0,80)}`);
        return;
      }

      // Successo
      setConfig({...draft});
      restore();
      showPopup(true, 'Impostazioni salvate!');

    } catch(e) {
      restore();
      showPopup(false, 'Errore rete: ' + (e?.message || String(e)));
    }
  };

  return React.createElement('div', {style:{maxWidth:(activeTab==="utenti"?1100:activeTab==="backup"?900:800),margin:"0 auto",padding:"24px 24px"}}
    , React.createElement('div', {style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24}}
      , React.createElement('div', null
        , React.createElement('h2', {style:{fontFamily:"'Oswald',sans-serif",fontSize:28,fontWeight:600,margin:0}}, "Impostazioni")
        , React.createElement('p', {style:{fontSize:13,color:C.textMuted,marginTop:4}}, "Configurazione generale del gestionale")
      )
    , React.createElement('button', {'data-fm-save-btn':true, onClick:handleSave,
        style:{display:"flex",alignItems:"center",gap:7,padding:"10px 20px",borderRadius:9,
          border:"none", background:C.gold, color:"#ffffff", cursor:"pointer",
          fontSize:13, fontWeight:600, fontFamily:"'Open Sans',sans-serif"}}
      , React.createElement(Ic,{n:"check", size:14, stroke:"#ffffff"})
      , "💾 Salva impostazioni"
    )
    )

    /* ── Tab bar Impostazioni ─────────────────────────────────────────────── */
    , React.createElement('div', {style:{display:"flex",gap:4,marginBottom:22,borderBottom:`1px solid ${C.border}`,flexWrap:"wrap"}}
      , IMPOSTAZIONI_TABS.map(t =>
          React.createElement('button', {key:t.id, onClick:()=>setActiveTab(t.id),
            style:{display:"flex",alignItems:"center",gap:7,padding:"10px 16px",
              border:"none",borderBottom:activeTab===t.id?`2px solid ${C.gold}`:"2px solid transparent",
              background:"transparent",cursor:"pointer",marginBottom:-1,
              color:activeTab===t.id?C.gold:C.textMuted,
              fontFamily:"'Open Sans',sans-serif",fontSize:13,fontWeight:activeTab===t.id?600:400}}
            , React.createElement(Ic,{n:t.icon,size:14,stroke:activeTab===t.id?C.gold:C.textMuted})
            , t.label
          )
        )
    )

    /* ── Toast di conferma/errore (es. handleSetAttivo, handleAddAnno, export ricevute, ecc.) ── */
    , toast && React.createElement('div',{style:{position:'fixed',top:20,left:'50%',transform:'translateX(-50%)',zIndex:99999,
        padding:'12px 20px',borderRadius:10,fontSize:13,fontWeight:600,maxWidth:'90%',boxShadow:'0 6px 24px rgba(0,0,0,.2)',
        background:toast.ok?C.greenBg:C.redBg,border:`1px solid ${toast.ok?C.greenBorder:C.redBorder}`,color:toast.ok?C.green:C.red}}, toast.msg)

    , activeTab==="scuola" && React.createElement(ImpSection, {title:"Identità scuola", icon:"flag"}
      , React.createElement('div', {style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 20px"}}
        , React.createElement(Input,{label:"Nome scuola", value:draft.nomeScuola||"", onChange:e=>setD("nomeScuola",e.target.value), placeholder:"Accademia Musicale"})
        , React.createElement(Input,{label:"Tipo ente", value:draft.tipoEnte||"", onChange:e=>setD("tipoEnte",e.target.value), placeholder:"Associazione no-profit"})
        , React.createElement(Input,{label:"Indirizzo", value:draft.indirizzo||"", onChange:e=>setD("indirizzo",e.target.value), placeholder:"Via..."})
        , React.createElement(Input,{label:"Codice fiscale", value:draft.codiceFiscale||"", onChange:e=>setD("codiceFiscale",e.target.value), placeholder:"CF..."})
        , React.createElement(Input,{label:"Partita IVA", value:draft.pIva||"", onChange:e=>setD("pIva",e.target.value), placeholder:"P.IVA..."})
        , React.createElement(Input,{label:"Telefono", value:draft.telefono||"", onChange:e=>setD("telefono",e.target.value), placeholder:"+39..."})
        , React.createElement(Input,{label:"Email", value:draft.email||"", onChange:e=>setD("email",e.target.value), placeholder:"info@..."})
        , React.createElement(Input,{label:"Codice SDI", value:draft.sdi||"", onChange:e=>setD("sdi",e.target.value), placeholder:"SDI..."})
        , React.createElement(Input,{label:"PEC", value:draft.pec||"", onChange:e=>setD("pec",e.target.value), placeholder:"nome@pec.it"})
        , React.createElement(Input,{label:"IBAN", value:draft.iban||"", onChange:e=>setD("iban",e.target.value), placeholder:"IT..."})
        , React.createElement(Input,{label:"Intestatario conto", value:draft.intestatarioConto||"", onChange:e=>setD("intestatarioConto",e.target.value), placeholder:"..."})
        , React.createElement(Input,{label:"Anno scolastico", value:draft.annoScolastico||"", onChange:e=>setD("annoScolastico",e.target.value), placeholder:"2024/2025"})
      )
    )

    /* ── Logo scuola ──────────────────────────────────────────────────────── */
    , activeTab==="scuola" && React.createElement(LogoScuolaSection, {showToast})

    /* ── Sale lezioni ──────────────────────────────────────────────────────── */
    , activeTab==="scuola" && React.createElement(ImpSection, {title:"Sale e aule", icon:"home"}
      , React.createElement('div', {style:{fontSize:13,color:C.textMuted,marginBottom:12}},
          'Gestisci le sale dove si svolgono le lezioni. Le sale appaiono nel form di creazione lezione. Il colore scelto tinge la colonna della sala in Calendario → Oggi.')
      , React.createElement('div', {style:{display:'flex',alignItems:'center',gap:10,marginBottom:14,flexWrap:'wrap'}}
        , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:'.06em',textTransform:'uppercase',minWidth:150}}, 'Opacità colonne calendario')
        , React.createElement('input', {type:'range', min:0, max:40, step:1, value:fmOpacitaColoriSale(draft),
            onChange: e => setD('opacitaColoriSale', Number(e.target.value)),
            style:{flex:1,minWidth:140,maxWidth:260,cursor:'pointer'}})
        , React.createElement('span', {style:{fontSize:13,color:C.text,minWidth:40,textAlign:'right'}}, fmOpacitaColoriSale(draft) + '%')
        , (draft.opacitaColoriSale != null && draft.opacitaColoriSale !== '' && fmOpacitaColoriSale(draft) !== FM_OPACITA_SALE_DEFAULT)
            ? React.createElement('button', {title:'Torna all\'opacità predefinita (' + FM_OPACITA_SALE_DEFAULT + '%)',
                onClick: () => setD('opacitaColoriSale', FM_OPACITA_SALE_DEFAULT),
                style:{padding:'6px 9px',borderRadius:6,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:'pointer',fontSize:11,whiteSpace:'nowrap'}}, 'Predefinita')
            : null
      )
      , React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:8,marginBottom:10}}
        , (draft.sale||[]).map((sala, i) =>
            React.createElement('div', {key:i, style:{display:'flex',alignItems:'center',gap:8}}
              , React.createElement('input', {type:'color', value:fmColoreAula(sala, draft.sale||[], draft.coloriSale), title:'Colore della colonna in Calendario → Oggi',
                  onChange: e => setD('coloriSale', {...(draft.coloriSale||{}), [sala]: e.target.value}),
                  style:{width:34,height:30,padding:0,border:`1px solid ${C.border}`,borderRadius:6,background:'transparent',cursor:'pointer',flexShrink:0}})
              , React.createElement('input', {type:'text', value:sala, placeholder:'Es. Sala A, Studio 1...',
                  onChange: e => {
                    const nuovo = e.target.value; const ns=[...(draft.sale||[])]; ns[i]=nuovo;
                    // rinominando la sala il colore scelto la segue
                    const col = {...(draft.coloriSale||{})};
                    if (nuovo !== sala && Object.prototype.hasOwnProperty.call(col, sala)) { col[nuovo] = col[sala]; delete col[sala]; }
                    setDraft(p => ({...p, sale: ns, coloriSale: col}));
                  },
                  style:{flex:1,padding:'7px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:13,fontFamily:"'Open Sans',sans-serif"}})
              , (draft.coloriSale && draft.coloriSale[sala]) ? React.createElement('button', {title:'Torna al colore automatico',
                  onClick: () => { const col = {...(draft.coloriSale||{})}; delete col[sala]; setD('coloriSale', col); },
                  style:{padding:'6px 9px',borderRadius:6,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:'pointer',fontSize:11,whiteSpace:'nowrap'}}, 'Auto') : null
              , React.createElement('button', {onClick:()=>{ const col={...(draft.coloriSale||{})}; delete col[sala]; setDraft(p=>({...p, sale:(p.sale||[]).filter((_,j)=>j!==i), coloriSale: col})); },
                  style:{padding:'6px 10px',borderRadius:6,border:`1px solid ${C.redBorder}`,background:C.redBg,color:C.red,cursor:'pointer',fontSize:12}}, '✕')
            )
          )
      )
      , React.createElement('button', {
          onClick:()=>setD('sale',[...(draft.sale||[]),'Sala A'.replace('A',String.fromCharCode(65+(draft.sale||[]).length))]),
          style:{padding:'7px 16px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:'pointer',fontSize:12,fontFamily:"'Open Sans',sans-serif",display:'flex',alignItems:'center',gap:6}}
        , React.createElement(Ic,{n:'plus',size:13,stroke:C.textMuted}), '+ Aggiungi sala'
      )
    )

    /* ── Scheda Scuola (embed) ─────────────────────────────────────────────── */
    , activeTab==="scuola" && React.createElement('div', {style:{margin:"0 0 20px",padding:0}}
      , React.createElement(SchedaScuolaView, {config})
    )

    /* ── Modulistica (embed) ──────────────────────────────────────────────── */
    , activeTab==="scuola" && React.createElement('div', {style:{margin:"0 0 20px",padding:0}}
      , React.createElement(ModulisticaView, {})
    )

    , activeTab==="anno" && React.createElement(ImpSection, {title:"Impostazioni ricevuta", icon:"receipt"}
      , React.createElement('div', {style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 20px",marginBottom:16}}
        , React.createElement('div', {style:{marginBottom:14}}
          , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:".06em",textTransform:"uppercase",display:"block",marginBottom:5}}, "Colore accento ricevuta")
          , React.createElement('div', {style:{display:"flex",flexWrap:"wrap",gap:7,marginBottom:8}}
            , ["#1a4fa0","#2d6a8f","#6a4c93","#2a7d4f","#c0392b","#1a1a2e"].map(col=>
                React.createElement('button', {key:col, onClick:()=>setRS("accentColor",col),
                  style:{width:26,height:26,borderRadius:"50%",background:col,
                    border:ac===col?"3px solid #fff":"2px solid transparent",
                    outline:ac===col?`2px solid ${col}`:"none",cursor:"pointer"}})
              )
          )
          , React.createElement('input', {type:"color", value:ac, onChange:e=>setRS("accentColor",e.target.value),
              style:{width:30,height:30,borderRadius:6,border:"none",cursor:"pointer",padding:0}})
        )
        , React.createElement('div', {style:{marginBottom:14}}
          , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:".06em",textTransform:"uppercase",display:"block",marginBottom:5}}, "Font intestazione ricevuta")
          , ["Cormorant Garamond","Georgia","Times New Roman","Arial"].map(f=>
              React.createElement('label', {key:f, style:{display:"flex",alignItems:"center",gap:7,cursor:"pointer",padding:"3px 0",fontSize:12,color:(rs.fontTitle||"Cormorant Garamond")===f?C.text:C.textMuted}}
                , React.createElement('input', {type:"radio", checked:(rs.fontTitle||"Cormorant Garamond")===f, onChange:()=>setRS("fontTitle",f), style:{accentColor:ac}})
                , React.createElement('span',{style:{fontFamily:f}}, f)
              )
            )
        )
      )
      , React.createElement('div', {style:{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:4,marginBottom:16}}
        , React.createElement(ImpRSToggle,{k:"showIndirizzo",    label:"Indirizzo scuola",  rs:rs,ac:ac,setRS:setRS})
        , React.createElement(ImpRSToggle,{k:"showDataNascita", label:"Data di nascita",    rs:rs,ac:ac,setRS:setRS})
        , React.createElement(ImpRSToggle,{k:"showFirme",       label:"Spazio firme",       rs:rs,ac:ac,setRS:setRS})
        , React.createElement(ImpRSToggle,{k:"showFooter",      label:"Footer",             rs:rs,ac:ac,setRS:setRS})
        , React.createElement(ImpRSToggle,{k:"showCompetenza",  label:"Competenza",         rs:rs,ac:ac,setRS:setRS})
        , React.createElement(ImpRSToggle,{k:"showMetodo",      label:"Metodo pagamento",   rs:rs,ac:ac,setRS:setRS})
      )
      /* Anteprima live ricevuta */
      , React.createElement('div', {style:{background:"#f0ede8",borderRadius:10,padding:"14px",marginBottom:18}}
        , React.createElement('div', {style:{fontSize:10,color:"#888",letterSpacing:".1em",textTransform:"uppercase",marginBottom:8}}, "Anteprima")
        , React.createElement('div', {style:{background:"#fff",borderRadius:8,padding:"16px 20px",boxShadow:"0 2px 10px rgba(0,0,0,.12)",fontSize:10,maxWidth:340}}
          , React.createElement('div', {style:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",borderBottom:`2px solid ${ac}`,paddingBottom:8,marginBottom:10}}
            , React.createElement('div', null
              , React.createElement('div', {style:{fontFamily:`'${rs.fontTitle||"Oswald"}',sans-serif`,fontSize:14,fontWeight:700,color:"#1a1a2e"}}, draft.nomeScuola||"Accademia Musicale")
              , draft.tipoEnte && React.createElement('div', {style:{fontSize:8,color:"#888",textTransform:"uppercase",letterSpacing:".08em",marginTop:1}}, draft.tipoEnte)
              , rs.showIndirizzo!==false && draft.indirizzo && React.createElement('div', {style:{fontSize:8,color:"#666",marginTop:1}}, draft.indirizzo)
            )
            , React.createElement('div', {style:{textAlign:"right"}}
              , React.createElement('div', {style:{fontSize:8,color:"#888",textTransform:"uppercase"}}, "Ricevuta n°")
              , React.createElement('div', {style:{fontFamily:`'${rs.fontTitle||"Oswald"}',sans-serif`,fontSize:16,fontWeight:700,color:ac,lineHeight:1}}, "029/2026")
              , React.createElement('div', {style:{fontSize:8,color:"#888",marginTop:1}}, "05/03/2026")
            )
          )
          , [
              rs.showNominativo!==false   && ["SOCIO","Giulia Romano"],
              rs.showDataNascita!==false  && ["Data di nascita","30/09/2011"],
              rs.showDataPagamento!==false&& ["Data pagamento","01/03/2026"],
              rs.showDescrizione!==false  && ["Descrizione","Quota mensile Marzo 2026"],
              rs.showCompetenza!==false   && ["Competenza","Marzo 2026"],
              rs.showMetodo!==false       && ["Metodo","Bonifico bancario"],
            ].filter(Boolean).map(([k,v],i,arr)=>
              React.createElement('div', {key:k, style:{display:"flex",justifyContent:"space-between",padding:"3px 0",
                borderBottom:i<arr.length-1?"1px solid #eee":"none"}}
                , React.createElement('span', {style:{color:"#888",fontSize:9}}, k)
                , React.createElement('span', {style:{fontWeight:600,color:"#1a1a2e",fontSize:9}}, v)
              )
            )
          , React.createElement('div', {style:{textAlign:"center",margin:"8px 0",padding:"8px",border:`2px solid ${ac}`,borderRadius:5,background:ac+"15"}}
            , React.createElement('div', {style:{fontFamily:`'${rs.fontTitle||"Oswald"}',sans-serif`,fontSize:18,fontWeight:700,color:ac}}, "€ 120,00")
            , React.createElement('div', {style:{fontSize:8,color:"#888",textTransform:"uppercase",letterSpacing:".1em",marginTop:1}}, "Importo ricevuto")
          )
          , rs.showFirme!==false && React.createElement('div', {style:{display:"flex",justifyContent:"flex-end",marginTop:10}}
            , React.createElement('div', {key:"cassiere", style:{textAlign:"center",width:"42%"}}
                , React.createElement('div', {style:{borderTop:"1px solid #333",marginBottom:3}})
                , React.createElement('div', {style:{fontSize:8,color:"#888",textTransform:"uppercase",letterSpacing:".05em"}}, rs.labelCassiere||"Il cassiere")
              )
          )
          , rs.showFooter!==false && rs.noteFooter && React.createElement('div', {style:{marginTop:6,paddingTop:5,borderTop:"1px solid #eee",textAlign:"center",fontSize:8,color:"#888"}}
            , rs.noteFooter
          )
        )
      )
      , React.createElement('div', {style:{display:"grid",gridTemplateColumns:"1fr",gap:"0 20px"}}
        , React.createElement('div', {style:{marginBottom:14}}
          , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:".06em",textTransform:"uppercase",display:"block",marginBottom:5}}, "Etichetta firma cassiere / responsabile")
          , React.createElement('input', {value:rs.labelCassiere||"Il cassiere / responsabile", onChange:e=>setRS("labelCassiere",e.target.value),
              style:{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,padding:"9px 13px",fontFamily:"'Open Sans',sans-serif"}})
        )
        , React.createElement('div', {style:{gridColumn:"1/-1",marginBottom:14}}
          , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:".06em",textTransform:"uppercase",display:"block",marginBottom:5}}, "Firma presidente (immagine per stampa)")
          , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:12}}
            , rs.firmaPresidenteUrl && React.createElement('img', {src:rs.firmaPresidenteUrl, alt:"firma",
                style:{height:50,maxWidth:180,objectFit:"contain",background:"#fff",borderRadius:6,border:`1px solid ${C.border}`,padding:4}})
            , React.createElement('label', {style:{display:"flex",alignItems:"center",gap:7,padding:"8px 14px",borderRadius:8,
                border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:"pointer",fontSize:12}}
              , React.createElement(Ic,{n:"upload",size:13,stroke:C.textMuted})
              , rs.firmaPresidenteUrl ? "Cambia immagine" : "Carica firma"
              , React.createElement('input', {type:"file",accept:"image/*",style:{display:"none"},
                  onChange:e=>{const f=e.target.files[0]; if(!f)return; const r=new FileReader(); r.onload=ev=>setRS("firmaPresidenteUrl",ev.target.result); r.readAsDataURL(f);}})
            )
            , rs.firmaPresidenteUrl && React.createElement('button', {onClick:()=>setRS("firmaPresidenteUrl",""),
                style:{background:"none",border:"none",cursor:"pointer",color:C.textDim,fontSize:11}}, "✕ Rimuovi")
          )
          , React.createElement('p',{style:{fontSize:11,color:C.textDim,marginTop:4}}, "La firma verrà stampata nello spazio «", rs.labelCassiere||"Il cassiere / responsabile", "»")
        )
        , React.createElement('div', {style:{gridColumn:"1/-1",marginBottom:4}}
          , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:".06em",textTransform:"uppercase",display:"block",marginBottom:5}}, "Note aggiuntive footer ricevuta")
          , React.createElement('textarea', {value:rs.noteFooter||"", onChange:e=>setRS("noteFooter",e.target.value),
              placeholder:"Es. IBAN IT00..., note legali...", rows:2,
              style:{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:12,padding:"9px 13px",fontFamily:"'Open Sans',sans-serif",resize:"vertical"}})
        )
      )
    )

    /* ── Contatore ricevute ─────────────────────────────────────────────────── */
    , activeTab==="anno" && React.createElement(ImpSection, {title:"Contatore ricevute", icon:"receipt"}
      , React.createElement('div', {style:{fontSize:13,color:C.textMuted,marginBottom:12}},
          'Il contatore si azzera automaticamente ogni 1° gennaio. Puoi impostare il numero di partenza per l\'anno corrente.')
      , (() => {
          const annoCorrente = new Date().getFullYear();
          const contatoriAnni = draft.contatoriRicevute || {};
          const annoSolare = String(annoCorrente);
          const valoreCorrente = contatoriAnni[annoSolare] ?? draft.progressivoRicevute ?? 1;

          return React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:14}}
            /* Anno corrente */
            , React.createElement('div', {style:{background:C.tealBg,border:`1px solid ${C.tealBorder}`,borderRadius:10,padding:'14px 16px'}}
              , React.createElement('div',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.07em',marginBottom:6}},'📋 Anno solare corrente: ',annoCorrente)
              , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:12}}
                , React.createElement('div',{style:{fontSize:12,color:C.textMuted}},'Prossimo n° ricevuta:')
                , React.createElement('input',{type:'number',min:1,value:valoreCorrente,
                    onChange: e => {
                      const v = parseInt(e.target.value)||1;
                      const nuovi = {...(draft.contatoriRicevute||{}), [annoSolare]: v};
                      setD('contatoriRicevute', nuovi);
                      setD('progressivoRicevute', v);
                    },
                    style:{width:90,padding:'6px 10px',borderRadius:7,border:`1px solid ${C.teal}`,background:C.surface,color:C.text,fontSize:14,fontWeight:700,textAlign:'center',fontFamily:"'Oswald',sans-serif"}})
              )
            )
            /* Anni precedenti */
            , Object.keys(contatoriAnni).filter(a=>a!==annoSolare).sort((a,b)=>b-a).map(anno =>
                React.createElement('div', {key:anno, style:{display:'flex',alignItems:'center',gap:12,padding:'8px 12px',background:C.bg,border:`1px solid ${C.border}`,borderRadius:8}}
                  , React.createElement('span',{style:{fontSize:12,color:C.textMuted,minWidth:60}},'Anno '+anno)
                  , React.createElement('span',{style:{fontSize:13,color:C.textDim}},'Ultimo n° emesso: ')
                  , React.createElement('span',{style:{fontSize:13,fontWeight:600,color:C.text}},contatoriAnni[anno])
                )
              )
          );
        })()
    )

    /* ── Quote e importi ───────────────────────────────────────────────────── */
    , activeTab==="anno" && React.createElement(ImpSection, {title:"Quote e importi", icon:"euro"}
      , React.createElement('div', {style:{fontSize:13,color:C.textMuted,marginBottom:12}},
          'Importo dell\'iscrizione annuale suggerito quando registri una nuova entrata di categoria "Iscrizione". Può cambiare di anno in anno.')
      , React.createElement('div', {style:{maxWidth:220}}
        , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:".06em",textTransform:"uppercase",display:"block",marginBottom:5}}, "Importo iscrizione annuale (€)")
        , React.createElement('input', {type:'number', min:0, step:'0.01',
            value: draft.importoIscrizione != null ? draft.importoIscrizione : 30,
            onChange: e => setD('importoIscrizione', e.target.value===''?0:Number(e.target.value)),
            style:{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:14,fontWeight:600,padding:"9px 13px",fontFamily:"'Oswald',sans-serif"}})
      )
    )

    /* ── Esporta ricevute ─────────────────────────────────────────────────── */
    , activeTab==="anno" && React.createElement(EsportaRicevuteSection, {anniScolastici: propAnni, showToast})
    , activeTab==="anno" && React.createElement(EsportaMovimentiSection, {anniScolastici: propAnni, showToast})

    /* ── Anni scolastici ────────────────────────────────────────────────────── */
    , activeTab==="anno" && React.createElement(ImpSection, {title:"Archivio anni scolastici", icon:"cal"}
      , React.createElement('div', {style:{fontSize:13,color:C.textMuted,marginBottom:12}},
          'Gestisci gli anni scolastici. Imposta quello attivo e i mesi in cui si svolgono le lezioni.')
      , (() => {
          const MESI_LABEL = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
          const anni = propAnni || [];
          const annoAttivo = draft.annoInizioAttivo || (anni[0] && anni[0].annoInizio) || new Date().getFullYear();

          const handleSetAttivo = async (annoInizio) => {
            setD('annoInizioAttivo', annoInizio);
            const sb = window.supabaseClient; if (!sb) return;
            // Disattiva TUTTI, poi attiva quello scelto
            await sb.from('anni_scolastici').update({attivo:false}).gt('anno_inizio', 0);
            await sb.from('anni_scolastici').update({attivo:true}).eq('anno_inizio', annoInizio);
            // Salva anche nel config così persiste al ricaricamento
            await sb.from('sito_config').upsert(
              {chiave:'annoInizioAttivo', valore: String(annoInizio)},
              {onConflict:'chiave'}
            );
            // Aggiorna anche lo sharedConfig globale
            if (setConfig) setConfig(p => ({...p, annoInizioAttivo: annoInizio}));
            showToast && showToast(true, `Anno scolastico ${annoInizio}/${annoInizio+1} impostato come attivo ✅`);
            // Ricarica tutti i dati da Supabase (docenti, allievi, corsi, iscrizioni), POI le lezioni
            // scoped all'anno appena attivato. L'ordine è importante: __FM_FORCE_REFRESH__ ricarica
            // anche le lezioni di "oggi + ultime 24h" indipendentemente dall'anno selezionato, quindi
            // deve completare PRIMA di __FM_LOAD_LEZIONI_ANNO__, altrimenti sovrascriverebbe (in modo
            // asincrono e imprevedibile, essendo la fetch più lenta) i dati corretti dell'anno scelto
            // con un mix che include lezioni fuori anno — causa della Dashboard "non aggiornata".
            if (window.__FM_FORCE_REFRESH__) await window.__FM_FORCE_REFRESH__();
            if (window.__FM_LOAD_LEZIONI_ANNO__) await window.__FM_LOAD_LEZIONI_ANNO__(annoInizio);
          };

          const handleToggleMese = async (annoInizio, mese) => {
            const anno = anni.find(a => a.annoInizio === annoInizio); if (!anno) return;
            const mesiAttivi = anno.mesiAttivi || [];
            const nuovi = mesiAttivi.includes(mese) ? mesiAttivi.filter(m=>m!==mese) : [...mesiAttivi, mese].sort((a,b)=>a-b);
            if (propSetAnni) propSetAnni(prev => prev.map(a => a.annoInizio===annoInizio ? {...a, mesiAttivi:nuovi} : a));
            const sb = window.supabaseClient; if (!sb) return;
            await sb.from('anni_scolastici').update({mesi_attivi: nuovi}).eq('anno_inizio', annoInizio);
          };

          // Salva la data di fine anno scolastico (inserita manualmente) — usata dal Report
          // lezioni individuali per calcolare la soglia prorata dell'ultimo mese di lezioni,
          // quando l'anno si conclude prima della fine naturale del mese.
          const handleSetFineAnno = async (annoInizio, dataFineAnno) => {
            if (propSetAnni) propSetAnni(prev => prev.map(a => a.annoInizio===annoInizio ? {...a, dataFineAnno} : a));
            const sb = window.supabaseClient; if (!sb) return;
            const { error } = await sb.from('anni_scolastici').update({data_fine_anno: dataFineAnno||null}).eq('anno_inizio', annoInizio);
            if (error) showToast && showToast(false, `Impossibile salvare la fine anno scolastico: ${error.message}`);
          };

          const handleAddAnno = async () => {
            const ultimoAnno = anni.reduce((max, a) => Math.max(max, a.annoInizio||0), new Date().getFullYear()-1);
            const nuovoInizio = ultimoAnno + 1;
            const nuovoAnno = { annoInizio: nuovoInizio, annoFine: nuovoInizio+1, mesiAttivi:[0,1,2,3,4,8,9,10,11], attivo:false };
            if (propSetAnni) propSetAnni(prev => [...prev, nuovoAnno]);
            const sb = window.supabaseClient; if (!sb) return;
            const { error } = await sb.from('anni_scolastici').upsert({
                id: crypto.randomUUID(),
                label: `${nuovoInizio}/${nuovoInizio+1}`,
                anno_inizio: nuovoInizio,
                anno_fine: nuovoInizio+1,
                mesi_attivi: [0,1,2,3,4,8,9,10,11],
                attivo: false,
                stato: 'attivo',
              }, {onConflict:'anno_inizio'});
            if (error) {
              showToast && showToast(false, `Errore salvataggio anno: ${error.message}`);
              if (propSetAnni) propSetAnni(prev => prev.filter(a => a.annoInizio !== nuovoInizio)); // rollback ottimistico
            } else {
              showToast && showToast(true, `Anno scolastico ${nuovoInizio}/${nuovoInizio+1} creato ✅`);
              // Ricarica da Supabase per allineare anni_scolastici (e relative iscrizioni) nello stato React
              if (window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__();
            }
          };

          return React.createElement('div', null
            , anni.length === 0 && React.createElement('div',{style:{fontSize:13,color:C.textDim,fontStyle:'italic',marginBottom:12}},'Nessun anno scolastico configurato. Aggiungine uno.')

            , anni.slice().sort((a,b)=>(b.annoInizio||0)-(a.annoInizio||0)).map(anno => {
                const inizio = anno.annoInizio || new Date().getFullYear();
                const fine   = anno.annoFine   || inizio+1;
                const label  = `${inizio}/${fine}`;
                const isAttivo = String(inizio) === String(annoAttivo);
                const mesiAttivi = anno.mesiAttivi || [];

                // Mesi nell'ordine scolastico: set(8), ott(9), nov(10), dic(11), gen(0), feb(1), mar(2), apr(3), mag(4), giu(5), lug(6), ago(7)
                const ORDINE_SCOLASTICO = [8,9,10,11,0,1,2,3,4,5,6,7];

                return React.createElement('div', {key:inizio, style:{background:isAttivo?`${C.teal}0A`:C.bg, border:`1px solid ${isAttivo?C.teal:C.border}`, borderRadius:10, padding:'14px 16px', marginBottom:10}}
                  , React.createElement('div', {style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10}}
                    , React.createElement('div', null
                      , React.createElement('span', {style:{fontSize:15,fontWeight:700,color:isAttivo?C.teal:C.text,fontFamily:"'Oswald',sans-serif"}}, label)
                      , isAttivo && React.createElement('span',{style:{marginLeft:8,fontSize:10,background:C.teal,color:'#fff',borderRadius:20,padding:'2px 8px',fontWeight:600}},'ATTIVO')
                    )
                    , !isAttivo && React.createElement('button', {
                        onClick: ()=>handleSetAttivo(inizio),
                        style:{padding:'5px 12px',borderRadius:6,border:`1px solid ${C.teal}`,background:C.tealBg,color:C.teal,cursor:'pointer',fontSize:11,fontWeight:600}
                      }, '→ Imposta attivo')
                  )
                  /* Mesi nell'ordine scolastico con anno di riferimento */
                  , React.createElement('div', {style:{display:'flex',flexWrap:'wrap',gap:5}}
                    , ORDINE_SCOLASTICO.map(m => {
                        const annoRif = m >= 8 ? inizio : fine;
                        const sel = mesiAttivi.includes(m);
                        return React.createElement('button', {key:m, onClick:()=>handleToggleMese(inizio,m),
                          style:{padding:'4px 8px',borderRadius:20,border:`1px solid ${sel?C.teal:C.border}`,background:sel?C.teal:C.bg,color:sel?'#fff':C.textMuted,cursor:'pointer',fontSize:11,fontFamily:"'Open Sans',sans-serif"}}
                          , MESI_LABEL[m].slice(0,3)+' '+String(annoRif).slice(2)
                        );
                      })
                  )
                  /* Fine anno scolastico — data manuale, non necessariamente coincidente col
                     concerto finale: usata per calcolare la soglia prorata dell'ultimo mese. */
                  , React.createElement('div', {style:{marginTop:10,paddingTop:10,borderTop:`1px solid ${C.border}`,display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}
                    , React.createElement('span',{style:{fontSize:11,color:C.textMuted,fontWeight:600,letterSpacing:'.05em',textTransform:'uppercase'}},'Fine anno scolastico')
                    , React.createElement('input',{type:'date', value:anno.dataFineAnno||'',
                        onChange:e=>handleSetFineAnno(inizio, e.target.value),
                        style:{padding:'5px 8px',borderRadius:6,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:12,fontFamily:"'Open Sans',sans-serif"}})
                    , React.createElement('span',{style:{fontSize:11,color:C.textDim}},'(non necessariamente il concerto finale)')
                  )
                );
              })

            , React.createElement('button', {onClick:handleAddAnno,
                style:{marginTop:6,padding:'7px 16px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:'pointer',fontSize:12,fontFamily:"'Open Sans',sans-serif",display:'flex',alignItems:'center',gap:6}}
              , React.createElement(Ic,{n:'plus',size:13,stroke:C.textMuted}), '+ Aggiungi anno scolastico'
            )

            /* Migrazione una tantum: crea iscrizioni_anno per allievi esistenti */
            , React.createElement('div', {style:{marginTop:18,paddingTop:16,borderTop:`1px solid ${C.border}`}}
              , React.createElement('div',{style:{fontSize:12,color:C.textMuted,marginBottom:8}},
                  '⚠️ Se hai appena attivato questa funzione, importa gli allievi esistenti come iscritti all\'anno attivo:')
              , React.createElement('button', {
                  onClick: async () => {
                    if (!window.confirm(`Iscrivere tutti gli allievi attivi all'anno ${annoAttivo}/${annoAttivo+1}? (Userà il corso/docente attuale di ciascuno)`)) return;
                    const sb = window.supabaseClient; if (!sb) return;
                    const allStu = (window.__FM_DATA__&&window.__FM_DATA__.students) || [];
                    const allCourses = (window.__FM_DATA__&&window.__FM_DATA__.courses) || [];
                    const allDocenti = (window.__FM_DATA__&&window.__FM_DATA__.docenti) || [];
                    if (allStu.length === 0) { alert('⚠️ Nessun allievo trovato in window.__FM_DATA__.students.\nProva a ricaricare la pagina e riprova.'); return; }
                    const annoInt = parseInt(annoAttivo) || annoAttivo;
                    // Risolve l'id del docente dal nome/teacherKey testuale dello studente (students.teacher):
                    // senza questo, docente_id resterebbe null e la RLS "docente_legge_proprie_iscrizioni"
                    // (che confronta docente_id) non farebbe mai vedere queste righe al docente.
                    const trovaDocenteId = (nomeTeacher) => {
                      if (!nomeTeacher) return null;
                      const k = nomeTeacher.toLowerCase().trim();
                      const d = allDocenti.find(d => {
                        const tk = (d.teacherKey||'').toLowerCase().trim();
                        const nm = (d.nome||'').toLowerCase().trim();
                        return tk===k || nm===k || tk.includes(k) || k.includes(tk) || nm.includes(k) || k.includes(nm);
                      });
                      return d ? d.id : null;
                    };
                    const righe = allStu.filter(s=>s.status!=='inattivo').map(s => {
                      const corso = allCourses.find(c=>String(c.id)===String(s.courseId)||c.name===s.course);
                      return {
                        studente_id: parseInt(s.id)||s.id,
                        anno_inizio: annoInt,
                        corso_id: corso?String(corso.id):null,
                        corso_nome: corso?(corso.name||corso.nome):(s.course||''),
                        docente_id: trovaDocenteId(s.teacher||s.docente||''),
                        docente_nome: s.teacher||s.docente||'',
                        data_iscrizione: yyyymmdd(new Date()),
                      };
                    });
                    if (righe.length===0) { alert('Nessun allievo da migrare (tutti segnati come inattivi?)'); return; }
                    const { data: inserted, error } = await sb.from('iscrizioni_anno')
                      .upsert(righe, {onConflict:'studente_id,anno_inizio'})
                      .select();
                    if (error) { alert('❌ Errore upsert:\n'+error.message+'\n\nVerifica che la tabella iscrizioni_anno e le sue RLS siano configurate correttamente.'); return; }
                    // Verifica effettiva nel DB con una query di conferma
                    const { count: countDB } = await sb.from('iscrizioni_anno')
                      .select('*', { count: 'exact', head: true })
                      .eq('anno_inizio', annoInt);
                    alert(`✅ Operazione completata.\n\n`+
                      `Righe inviate: ${righe.length}\n`+
                      `Righe confermate dal DB (upsert): ${inserted?inserted.length:'?'}\n`+
                      `Totale righe in iscrizioni_anno per l'anno ${annoInt}: ${countDB}\n\n`+
                      `Se "Totale righe" è 0, il problema è nelle RLS o nel valore di anno_inizio. Se è > 0, ricarica la pagina (F5) — i dati dovrebbero apparire.`);
                    // Aggiorna subito lo stato locale, senza aspettare il refresh
                    if (inserted && inserted.length > 0 && typeof propSetIscrizioniAnno === 'function') {
                      const nuoveLocali = inserted.map(r => ({
                        id:r.id, studentId:r.studente_id, annoInizio:r.anno_inizio,
                        corsoId:r.corso_id||'', corsoNome:r.corso_nome||'',
                        docenteId:r.docente_id||'', docenteNome:r.docente_nome||'',
                        dataIscrizione:r.data_iscrizione||'',
                      }));
                      propSetIscrizioniAnno(prev => {
                        const idsNuovi = new Set(nuoveLocali.map(n=>`${n.studentId}-${n.annoInizio}`));
                        const filtratiVecchi = prev.filter(p=>!idsNuovi.has(`${p.studentId}-${p.annoInizio}`));
                        return [...filtratiVecchi, ...nuoveLocali];
                      });
                    }
                    if (window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__();
                  },
                  style:{padding:'7px 16px',borderRadius:8,border:`1px solid ${C.gold}`,background:C.goldBg,color:C.gold,cursor:'pointer',fontSize:12,fontWeight:600,fontFamily:"'Open Sans',sans-serif"}
                }, '🔄 Migra allievi esistenti nell\'anno attivo')
            )
          );
        })()
    )

    /* ── Chiusure personalizzate ──────────────────────────────────────────── */
    , activeTab==="anno" && React.createElement(ImpSection, {title:"Chiusure e festività", icon:"cal"}
      // Festività nazionali con toggle aperto/chiuso
      , React.createElement('div', {style:{marginBottom:20}}
        , React.createElement('div', {style:{fontSize:13,fontWeight:600,color:C.text,marginBottom:10}}, '🇮🇹 Festività nazionali')
        , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginBottom:12}},
            'Per default la scuola è chiusa in tutte le festività. Disattiva per segnare che fate lezione.')
        , (() => {
            const anniDisp = (propAnni||[]).slice().sort((a,b)=>(b.annoInizio||0)-(a.annoInizio||0));
            const annoAttivoFest = draft.annoInizioAttivo || (anniDisp[0] && anniDisp[0].annoInizio) || new Date().getFullYear();
            const annoRifFest = festAnnoSel || annoAttivoFest;
            return React.createElement('div', {style:{display:'flex',alignItems:'center',gap:10,marginBottom:14,flexWrap:'wrap'}}
              , React.createElement('label',{style:{fontSize:11,color:C.textMuted,textTransform:'uppercase',letterSpacing:'.05em'}}, 'Anno scolastico')
              , React.createElement('select', {
                  value:String(annoRifFest),
                  onChange:e=>setFestAnnoSel(parseInt(e.target.value)),
                  style:{padding:'6px 10px',borderRadius:7,border:`1px solid ${C.border}`,background:C.bg,color:C.text,fontSize:12,fontFamily:"'Open Sans',sans-serif"}
                }
                , (anniDisp.length ? anniDisp : [{annoInizio:annoAttivoFest, annoFine:annoAttivoFest+1}]).map(a =>
                    React.createElement('option', {key:a.annoInizio, value:a.annoInizio}, `${a.annoInizio}/${a.annoFine||a.annoInizio+1}${String(a.annoInizio)===String(annoAttivoFest)?' (attivo)':''}`)
                  )
              )
              , annoRifFest !== annoAttivoFest && React.createElement('span',{style:{fontSize:11,color:C.textDim,fontStyle:'italic'}}, "— stai visualizzando un anno diverso da quello attivo")
            );
          })()
        , React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:8}}
          , (() => {
              const anniDisp2 = (propAnni||[]);
              const annoAttivoFest2 = draft.annoInizioAttivo || (anniDisp2[0] && anniDisp2[0].annoInizio) || new Date().getFullYear();
              const annoRifFest2 = festAnnoSel || annoAttivoFest2;
              const annoRifObj = anniDisp2.find(a => String(a.annoInizio) === String(annoRifFest2));
              const mesiAttiviRif = (annoRifObj && Array.isArray(annoRifObj.mesiAttivi)) ? annoRifObj.mesiAttivi : [0,1,2,3,4,8,9,10,11];
              // Un anno scolastico "2026/2027" copre Set-Dic 2026 (dal primo anno civile)
              // e Gen-Ago 2027 (dal secondo anno civile) — non entrambi gli anni per intero.
              // Per ogni mese selezionato in mesiAttivi, prendi le festività dal SOLO anno
              // civile corretto: mese >= Settembre (8) → primo anno; mese < Settembre → secondo.
              const holidaysMerged = {};
              Object.entries(getItalianHolidays(annoRifFest2)).forEach(([dateStr, h]) => {
                const mese = parseInt(dateStr.split('-')[1], 10) - 1;
                if (mese >= 8 && mesiAttiviRif.includes(mese)) holidaysMerged[dateStr] = h;
              });
              Object.entries(getItalianHolidays(annoRifFest2 + 1)).forEach(([dateStr, h]) => {
                const mese = parseInt(dateStr.split('-')[1], 10) - 1;
                if (mese < 8 && mesiAttiviRif.includes(mese)) holidaysMerged[dateStr] = h;
              });
              return Object.entries(holidaysMerged)
                .sort((a,b)=>a[0].localeCompare(b[0])).map(([dateStr, h]) => {
              const isAperta = (draft.festivitaConfig||{})[dateStr] === false;
              return React.createElement('div', {key:dateStr, style:{display:'flex',alignItems:'center',gap:12,padding:'8px 12px',borderRadius:8,background:isAperta?C.greenBg:C.redBg,border:`1px solid ${isAperta?C.greenBorder:C.redBorder}`}}
                , React.createElement('span',{style:{fontSize:16}}, h.emoji)
                , React.createElement('div',{style:{flex:1}}
                  , React.createElement('div',{style:{fontSize:13,fontWeight:600,color:isAperta?C.green:'#b91c1c'}}, h.label)
                  , React.createElement('div',{style:{fontSize:11,color:C.textMuted}}, dateStr.split('-').reverse().join('/'))
                )
                , React.createElement('div',{style:{display:'flex',alignItems:'center',gap:8}}
                  , React.createElement('span',{style:{fontSize:11,color:isAperta?C.green:'#b91c1c',fontWeight:600}}, isAperta?'APERTO':'CHIUSO')
                  , React.createElement('button', {
                      onClick: () => {
                        const fc = {...(draft.festivitaConfig||{})};
                        if (isAperta) { delete fc[dateStr]; } else { fc[dateStr] = false; }
                        setD('festivitaConfig', fc);
                      },
                      style:{width:40,height:22,borderRadius:11,border:'none',cursor:'pointer',position:'relative',
                        background:isAperta?C.green:'#d1d5db',transition:'background .2s'}
                    }
                    , React.createElement('div',{style:{position:'absolute',top:3,left:isAperta?22:3,width:16,height:16,borderRadius:'50%',background:'#fff',transition:'left .2s',boxShadow:'0 1px 3px rgba(0,0,0,.2)'}})
                  )
                )
              );
            })
        })()
        )
      )
      // Chiusure personalizzate (periodi arbitrari)
      , React.createElement('div', null
        , React.createElement('div', {style:{fontSize:13,fontWeight:600,color:C.text,marginBottom:10}}, '🔒 Chiusure personalizzate')
        , React.createElement('div', {style:{fontSize:12,color:C.textMuted,marginBottom:12}},
            'Aggiungi periodi di chiusura (es. vacanze natalizie, estive). I giorni appariranno con sfondo grigio striato nel calendario.')
        , (draft.giorniChiusi||[]).map((c, i) => (
            React.createElement('div', {key:i, style:{display:'flex',alignItems:'center',gap:8,marginBottom:8,padding:'10px 12px',borderRadius:8,background:C.bg,border:`1px solid ${C.border}`}}
              , React.createElement('div', {style:{flex:1,display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8,alignItems:'center'}}
                , React.createElement('div',null
                  , React.createElement('div',{style:{fontSize:10,color:C.textMuted,marginBottom:3,textTransform:'uppercase',letterSpacing:'.05em'}},'Dal')
                  , React.createElement('input',{type:'date',value:c.da||'',onChange:e=>{const nc=[...(draft.giorniChiusi||[])];nc[i]={...nc[i],da:e.target.value,reminder:undefined};setD('giorniChiusi',nc);},style:{width:'100%',padding:'5px 8px',borderRadius:6,border:`1px solid ${C.border}`,background:C.surface,color:C.text,fontSize:12,fontFamily:"'Open Sans',sans-serif"}})
                )
                , React.createElement('div',null
                  , React.createElement('div',{style:{fontSize:10,color:C.textMuted,marginBottom:3,textTransform:'uppercase',letterSpacing:'.05em'}},'Al')
                  , React.createElement('input',{type:'date',value:c.a||'',onChange:e=>{const nc=[...(draft.giorniChiusi||[])];nc[i]={...nc[i],a:e.target.value,reminder:undefined};setD('giorniChiusi',nc);},style:{width:'100%',padding:'5px 8px',borderRadius:6,border:`1px solid ${C.border}`,background:C.surface,color:C.text,fontSize:12,fontFamily:"'Open Sans',sans-serif"}})
                )
                , React.createElement('div',null
                  , React.createElement('div',{style:{fontSize:10,color:C.textMuted,marginBottom:3,textTransform:'uppercase',letterSpacing:'.05em'}},'Etichetta')
                  , React.createElement('input',{type:'text',value:c.etichetta||'',placeholder:'Es. Vacanze natalizie',onChange:e=>{const nc=[...(draft.giorniChiusi||[])];nc[i]={...nc[i],etichetta:e.target.value};setD('giorniChiusi',nc);},style:{width:'100%',padding:'5px 8px',borderRadius:6,border:`1px solid ${C.border}`,background:C.surface,color:C.text,fontSize:12,fontFamily:"'Open Sans',sans-serif"}})
                )
              )
              , React.createElement('button',{onClick:()=>{const nc=(draft.giorniChiusi||[]).filter((_,j)=>j!==i);setD('giorniChiusi',nc);},style:{padding:'5px 10px',borderRadius:6,border:`1px solid ${C.redBorder}`,background:C.redBg,color:C.red,cursor:'pointer',fontSize:12,flexShrink:0}},'✕')
            )
          ))
        , React.createElement('button', {
            onClick: () => setD('giorniChiusi', [...(draft.giorniChiusi||[]), {da:'',a:'',etichetta:''}]),
            style:{marginTop:8,padding:'7px 16px',borderRadius:8,border:`1px solid ${C.border}`,background:C.bg,color:C.textMuted,cursor:'pointer',fontSize:12,fontFamily:"'Open Sans',sans-serif",display:'flex',alignItems:'center',gap:6}
          }
          , React.createElement(Ic,{n:'plus',size:13,stroke:C.textMuted}), '+ Aggiungi periodo di chiusura'
        )
      )
    )   /* end React.createElement(ImpSection,...) */

    /* ── Reset dati (solo admin) ──────────────────────────────────────────── */
    , activeTab==="backup" && (propRuolo==="admin"||!propRuolo) && React.createElement(ResetDatiSection, {anniScolastici: propAnni, setAnniScolastici: propSetAnni})

    /* ── Record scollegati (solo admin) ───────────────────────────────────── */
    , activeTab==="backup" && (propRuolo==="admin"||!propRuolo) && React.createElement(RecordScollegatiSection)

    /* ── Esporta allievi CSV (solo admin) ─────────────────────────────────── */
    , activeTab==="backup" && (propRuolo==="admin"||!propRuolo) && React.createElement(EsportaAllieviSection, {students: propStudents, showToast})

    /* ── Backup DB (solo admin) ───────────────────────────────────────────── */
    , activeTab==="backup" && (propRuolo==="admin"||!propRuolo) && React.createElement(BackupDatiSection)

    , activeTab==="generale" && React.createElement(ImpSection, {title:"Stile grafico app", icon:"palette"}
      , React.createElement('div', {style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 20px"}}
        , React.createElement('div', {style:{marginBottom:14}}
          , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:".06em",textTransform:"uppercase",display:"block",marginBottom:5}}, "Colore accento principale")
          , React.createElement('div', {style:{display:"flex",flexWrap:"wrap",gap:8,marginBottom:8}}
            , ["#1a4fa0","#2d6a8f","#6a4c93","#2a7d4f","#c0392b","#e67e22","#1a1a2e"].map(col=>
                React.createElement('button', {key:col, onClick:()=>setD("accentColor",col),
                  style:{width:28,height:28,borderRadius:"50%",background:col,
                    border:(draft.accentColor||"#1a4fa0")===col?"3px solid #fff":"2px solid transparent",
                    outline:(draft.accentColor||"#1a4fa0")===col?`2px solid ${col}`:"none",cursor:"pointer"}})
              )
          )
          , React.createElement('div', {style:{display:"flex",alignItems:"center",gap:8}}
            , React.createElement('input', {type:"color", value:draft.accentColor||"#1a4fa0", onChange:e=>setD("accentColor",e.target.value),
                style:{width:32,height:32,borderRadius:8,border:"none",cursor:"pointer",padding:0}})
            , React.createElement('span',{style:{fontSize:12,color:C.textMuted}}, "Colore personalizzato")
          )
        )
        , React.createElement('div', {style:{marginBottom:14}}
          , React.createElement('label', {style:{fontSize:11,color:C.textMuted,letterSpacing:".06em",textTransform:"uppercase",display:"block",marginBottom:5}}, "Tema")
          , React.createElement('div', {style:{display:"flex",gap:8}}
            , ["Scuro","Chiaro"].map(t=>React.createElement('button', {key:t, onClick:()=>setD("tema",t.toLowerCase()),
                style:{flex:1,padding:"8px",borderRadius:8,border:`1px solid ${(draft.tema||"scuro")===t.toLowerCase()?C.gold:C.border}`,
                  background:(draft.tema||"scuro")===t.toLowerCase()?C.goldBg:C.bg,color:(draft.tema||"scuro")===t.toLowerCase()?C.gold:C.textMuted,
                  cursor:"pointer",fontSize:12,fontFamily:"'Open Sans',sans-serif"}}, t))
          )
          , React.createElement('p',{style:{fontSize:11,color:C.textDim,marginTop:6}},"Nota: il cambio tema sarà applicato al prossimo caricamento")
        )
      )
    )

    /* ── Pannelli Dashboard ── */
    , activeTab==="generale" && React.createElement(ImpSection, {title:"Pannelli Dashboard", icon:"grid"}
      , React.createElement('p',{style:{fontSize:12,color:C.textDim,marginBottom:14}}, "Attiva/disattiva e riordina i pannelli della dashboard con le frecce ▲▼. Le KPI card sono sempre visibili.")
      , React.createElement('div', {style:{display:"flex",flexDirection:"column",gap:6}}
        , (() => {
            const order = (panels.panelOrder && panels.panelOrder.length > 0)
              ? panels.panelOrder
              : PANNELLI_DEF.map(p=>p.id);
            const ordered = order
              .map(id => PANNELLI_DEF.find(p=>p.id===id))
              .filter(Boolean)
              .concat(PANNELLI_DEF.filter(p=>!order.includes(p.id)));

            const movePanel = (idx, dir) => {
              const newOrder = ordered.map(p=>p.id);
              const target = idx + dir;
              if (target < 0 || target >= newOrder.length) return;
              [newOrder[idx], newOrder[target]] = [newOrder[target], newOrder[idx]];
              const newPanels = {...panels, panelOrder: newOrder};
              setPanels(() => newPanels);
              if (window.__FM_PERSIST_PANELS__) window.__FM_PERSIST_PANELS__(newPanels);
            };

            return ordered.map((p, idx) => {
              const on = panels[p.id]!==false;
              return React.createElement('div', {key:p.id,
                style:{display:"flex",alignItems:"center",gap:10,padding:"11px 14px",
                  borderRadius:10,border:`1px solid ${on&&!p.sempre?C.goldDim:C.border}`,
                  background:on&&!p.sempre?C.goldBg:C.bg,transition:"all .15s",opacity:p.sempre?0.6:1}}
                , React.createElement('div',{style:{display:'flex',flexDirection:'column',gap:2,flexShrink:0}}
                  , React.createElement('button',{onClick:()=>movePanel(idx,-1),disabled:idx===0,
                      style:{padding:'1px 5px',borderRadius:4,border:`1px solid ${C.border}`,background:'none',cursor:idx===0?'not-allowed':'pointer',color:idx===0?C.textDim:C.textMuted,fontSize:10,lineHeight:1,opacity:idx===0?0.3:1}},'▲')
                  , React.createElement('button',{onClick:()=>movePanel(idx,+1),disabled:idx===ordered.length-1,
                      style:{padding:'1px 5px',borderRadius:4,border:`1px solid ${C.border}`,background:'none',cursor:idx===ordered.length-1?'not-allowed':'pointer',color:idx===ordered.length-1?C.textDim:C.textMuted,fontSize:10,lineHeight:1,opacity:idx===ordered.length-1?0.3:1}},'▼')
                  )
                , React.createElement('div', {style:{width:32,height:32,borderRadius:8,
                    background:on?`${C.gold}18`:C.surface,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}
                  , React.createElement(Ic,{n:p.icon,size:15,stroke:on?C.gold:C.textDim})
                  )
                , React.createElement('div', {style:{flex:1}}
                  , React.createElement('div',{style:{fontSize:13,fontWeight:500,color:on?C.text:C.textMuted}}, p.label)
                  , React.createElement('div',{style:{fontSize:11,color:C.textDim,marginTop:1}}, p.desc)
                  )
                , p.sempre
                  ? React.createElement('span',{style:{fontSize:10,color:C.textDim,letterSpacing:".06em"}}, "FISSO")
                  : React.createElement(Toggle, {value:on, onChange:function(v){ const newPanels=Object.assign({},panels,{[p.id]:v}); setPanels(()=>newPanels); if (window.__FM_PERSIST_PANELS__) window.__FM_PERSIST_PANELS__(newPanels); }})
              );
            });
          })()
      )
    )

    /* ── Ordine KPI cards ────────────────────────────────────────────────── */
    , activeTab==="generale" && React.createElement(ImpSection, {title:"Ordine KPI cards", icon:"chart"}
      , React.createElement('p',{style:{fontSize:12,color:C.textDim,marginBottom:14}}, "Cambia l'ordine delle card riassuntive in cima alla dashboard.")
      , (() => {
          const ALL_KPI_DEF = [
            {id:'allievi', icon:'users',    label:'Allievi attivi'},
            {id:'lezioni', icon:'calendar', label:'Lezioni oggi'},
            {id:'entrate', icon:'up',       label:'Entrate mese'},
            {id:'uscite',  icon:'down',     label:'Uscite mese'},
            {id:'saldo',   icon:'chart',    label:'Saldo anno'},
          ];
          const kpiOrder = (panels.kpiOrder && panels.kpiOrder.length > 0)
            ? panels.kpiOrder
            : ALL_KPI_DEF.map(k=>k.id);
          const ordered = kpiOrder
            .map(id => ALL_KPI_DEF.find(k=>k.id===id))
            .filter(Boolean)
            .concat(ALL_KPI_DEF.filter(k=>!kpiOrder.includes(k.id)));

          const moveKpi = (idx, dir) => {
            const newOrder = ordered.map(k=>k.id);
            const target = idx + dir;
            if (target < 0 || target >= newOrder.length) return;
            [newOrder[idx], newOrder[target]] = [newOrder[target], newOrder[idx]];
            const newPanels = {...panels, kpiOrder: newOrder};
            setPanels(() => newPanels);
            if (window.__FM_PERSIST_PANELS__) window.__FM_PERSIST_PANELS__(newPanels);
          };

          return React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:6}}
            , ordered.map((k, idx) => React.createElement('div', {key:k.id,
                  style:{display:'flex',alignItems:'center',gap:10,padding:'10px 14px',
                    borderRadius:10,border:`1px solid ${C.border}`,background:C.bg}}
                , React.createElement('div',{style:{width:24,height:24,borderRadius:6,background:`${C.gold}18`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}
                  , React.createElement(Ic,{n:k.icon,size:13,stroke:C.gold}))
                , React.createElement('span',{style:{flex:1,fontSize:13,color:C.text,fontWeight:500}}, k.label)
                , React.createElement('span',{style:{fontSize:11,color:C.textDim,marginRight:4}}, `#${idx+1}`)
                , React.createElement('button',{onClick:()=>moveKpi(idx,-1),disabled:idx===0,
                    style:{padding:'3px 7px',borderRadius:6,border:`1px solid ${C.border}`,background:'none',cursor:idx===0?'not-allowed':'pointer',color:idx===0?C.textDim:C.text,fontFamily:"'Open Sans',sans-serif",fontSize:13,opacity:idx===0?0.4:1}},'▲')
                , React.createElement('button',{onClick:()=>moveKpi(idx,+1),disabled:idx===ordered.length-1,
                    style:{padding:'3px 7px',borderRadius:6,border:`1px solid ${C.border}`,background:'none',cursor:idx===ordered.length-1?'not-allowed':'pointer',color:idx===ordered.length-1?C.textDim:C.text,fontFamily:"'Open Sans',sans-serif",fontSize:13,opacity:idx===ordered.length-1?0.4:1}},'▼')
              ))
          );
        })()
    )

    /* ── Soglie lezioni mensili ──────────────────────────────────────────── */
    , activeTab==="generale" && React.createElement(ImpSection, {title:"Soglie lezioni mensili", icon:"alert"}
      , React.createElement('p', {style:{fontSize:12,color:C.textMuted,marginBottom:12,lineHeight:1.5}}
        , 'Definisci quante lezioni standard prevede il mese. Vengono generate notifiche per gli allievi che superano queste soglie (salvo eccezioni individuali), e sono usate anche dal report "Lezioni mese" in dashboard.')
      , React.createElement('div', {style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10},className:"form-2col"}
        , React.createElement(Input,{label:"Lezioni individuali / mese", type:"number",
            value: draft.sogliaLezioniIndividuali != null ? draft.sogliaLezioniIndividuali : 4,
            onChange: e => setD("sogliaLezioniIndividuali", Math.max(1, parseInt(e.target.value)||4)),
            placeholder:"4"})
        , React.createElement(Input,{label:"Lezioni collettive / mese", type:"number",
            value: draft.sogliaLezioniCollettive != null ? draft.sogliaLezioniCollettive : 4,
            onChange: e => setD("sogliaLezioniCollettive", Math.max(1, parseInt(e.target.value)||4)),
            placeholder:"4"})
      )
    )

    /* ── Avviso nuovi messaggi (suono) ──────────────────────────────────── */
    , activeTab==="generale" && isAdminImp && React.createElement(ImpSection, {title:"Avviso nuovi messaggi", icon:"alert"}
      , React.createElement(SuonoMessaggiSection, {config, setConfig, setD, showToast})
    )

    /* ── Google Calendar ─────────────────────────────────────────────────── */
    , activeTab==="generale" && React.createElement(ImpSection, {title:"Google Calendar", icon:"calendar"}
      , typeof GoogleCalendarSection !== 'undefined'
        ? React.createElement(GoogleCalendarSection, {appUser: window.__appUser__||null})
        : React.createElement('div', {style:{fontSize:13,color:C.textMuted}}, '⏳ Caricamento modulo Google Calendar...')
    )


    /* ── Utenti (embed, solo admin) ────────────────────────────────────────── */
    , activeTab==="utenti" && isAdminImp && React.createElement('div', {style:{margin:"0 0 20px",padding:0}}
      , React.createElement(UtentiView, {students: propStudents, docenti: propDocenti, quickAction: quickAction, clearQuickAction: clearQuickAction})
    )

  );
};

// ─── SCHEDA SCUOLA VIEW ────────────────────────────────────────────────────────
const SchedaScuolaView = ({ config }) => {
  const cfg = config || CONFIG_DEFAULT;
  const handlePrint = () => {
    const w = window.fmFinestraStampa({ titolo: `Scheda Scuola — ${cfg.nomeScuola||""}` });
    if(!w){ alert("Abilita i popup per stampare"); return; }
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8">
    <title>Scheda Scuola — ${cfg.nomeScuola||""}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=Libre+Baskerville:ital,wght@0,400;1,400&family=Open+Sans:wght@300;400;500;600&display=swap');
      @page{margin:20mm 22mm;size:A4}
      *{margin:0;padding:0;box-sizing:border-box}
      body{font-family:'Open Sans',sans-serif;color:#1a1a2e;background:#fff;font-size:13px}
      .header{border-bottom:2px solid #1a4fa0;padding-bottom:16px;margin-bottom:28px;display:flex;justify-content:space-between;align-items:flex-start}
      .nome{font-family:'Oswald',sans-serif;font-size:28px;font-weight:700}
      .sub{font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.1em;margin-top:3px}
      .section{margin-bottom:24px}
      .section-title{font-size:10px;color:#888;text-transform:uppercase;letter-spacing:.12em;margin-bottom:10px;padding-bottom:4px;border-bottom:1px solid #eee}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 24px}
      .field label{font-size:10px;color:#888;display:block;margin-bottom:2px}
      .field .val{font-size:13px;font-weight:600;color:#1a1a2e}
      .iban-box{background:#f9f6f0;border:1px solid #1a4fa030;border-radius:8px;padding:14px 18px;margin-top:12px;text-align:center}
      .iban-val{font-family:'Courier New',monospace;font-size:16px;font-weight:700;letter-spacing:.08em;color:#1a4fa0;margin-bottom:3px}
      .footer{margin-top:32px;padding-top:12px;border-top:1px solid #eee;font-size:10px;color:#999;text-align:center}
    </style></head><body>
    <div class="header">
      <div>
        <div class="nome">${cfg.nomeScuola||"Accademia Musicale"}</div>
        <div class="sub">${cfg.tipoEnte||""}</div>
      </div>
      <div style="text-align:right;font-size:11px;color:#888">
        <div>Anno scolastico</div>
        <div style="font-size:14px;font-weight:600;color:#1a1a2e;margin-top:2px">${cfg.annoScolastico||""}</div>
      </div>
    </div>
    <div class="section">
      <div class="section-title">Dati identificativi</div>
      <div class="grid">
        ${cfg.codiceFiscale?`<div class="field"><label>Codice Fiscale</label><div class="val">${cfg.codiceFiscale}</div></div>`:""}
        ${cfg.pIva?`<div class="field"><label>Partita IVA</label><div class="val">${cfg.pIva}</div></div>`:""}
        ${cfg.sdi?`<div class="field"><label>Codice SDI</label><div class="val">${cfg.sdi}</div></div>`:""}
        ${cfg.pec?`<div class="field"><label>PEC</label><div class="val">${cfg.pec}</div></div>`:""}
        ${cfg.indirizzo?`<div class="field" style="grid-column:1/-1"><label>Sede legale</label><div class="val">${cfg.indirizzo}</div></div>`:""}
      </div>
    </div>
    <div class="section">
      <div class="section-title">Recapiti</div>
      <div class="grid">
        ${cfg.telefono?`<div class="field"><label>Telefono</label><div class="val">${cfg.telefono}</div></div>`:""}
        ${cfg.email?`<div class="field"><label>Email</label><div class="val">${cfg.email}</div></div>`:""}
      </div>
    </div>
    ${cfg.iban?`<div class="section">
      <div class="section-title">Dati bancari</div>
      ${cfg.intestatarioConto?`<div class="field" style="margin-bottom:8px"><label>Intestatario conto</label><div class="val">${cfg.intestatarioConto}</div></div>`:""}
      <div class="iban-box">
        <div style="font-size:10px;color:#888;text-transform:uppercase;letter-spacing:.1em;margin-bottom:4px">IBAN</div>
        <div class="iban-val">${cfg.iban}</div>
      </div>
    </div>`:""}
    <div class="footer">${cfg.nomeScuola||""} · ${cfg.notaRicevuta||"Ricevuta non fiscale"} · ${cfg.annoScolastico||""}</div>
    <script>window.onload=function(){window.print();}<\/script>
    </body></html>`);
    w.document.close();
  };

  const cfg_rows = [
    {label:"Nome scuola",        value:cfg.nomeScuola},
    {label:"Tipo ente",          value:cfg.tipoEnte},
    {label:"Anno scolastico",    value:cfg.annoScolastico},
    {label:"Codice Fiscale",     value:cfg.codiceFiscale},
    {label:"Partita IVA",        value:cfg.pIva},
    {label:"Codice SDI",         value:cfg.sdi},
    {label:"PEC",                value:cfg.pec},
    {label:"Indirizzo",          value:cfg.indirizzo},
    {label:"Telefono",           value:cfg.telefono},
    {label:"Email",              value:cfg.email},
    {label:"IBAN",               value:cfg.iban, mono:true},
    {label:"Intestatario conto", value:cfg.intestatarioConto},
  ].filter(r=>r.value!=null);

  const ALL_FIELDS = [
    {k:"nomeScuola",      label:"Nome scuola"},
    {k:"tipoEnte",        label:"Tipo ente"},
    {k:"annoScolastico",  label:"Anno scolastico"},
    {k:"codiceFiscale",   label:"Codice Fiscale"},
    {k:"pIva",            label:"Partita IVA"},
    {k:"sdi",             label:"Codice SDI"},
    {k:"pec",             label:"PEC"},
    {k:"indirizzo",       label:"Indirizzo"},
    {k:"telefono",        label:"Telefono"},
    {k:"email",           label:"Email"},
    {k:"iban",            label:"IBAN"},
    {k:"intestatarioConto",label:"Intestatario conto"},
    {k:"notaRicevuta",    label:"Nota ricevuta"},
  ];
  const [hidden, setHidden] = useState({});
  const toggleField = k => setHidden(p=>({...p,[k]:!p[k]}));
  const visible_rows = cfg_rows.filter(r=>{
    const field = ALL_FIELDS.find(f=>f.label===r.label);
    return field ? !hidden[field.k] : true;
  });

  return React.createElement('div', {style:{maxWidth:700,margin:"0 auto",padding:"24px"}}
    , React.createElement('div', {style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24}}
      , React.createElement('div', null
        , React.createElement('h2', {style:{fontFamily:"'Oswald',sans-serif",fontSize:28,fontWeight:600,margin:0}}, "Scheda Scuola")
        , React.createElement('p', {style:{fontSize:13,color:C.textMuted,marginTop:4}}, "Riepilogo dati fiscali e contatto")
      )
      , React.createElement('button', {onClick:handlePrint,
          style:{display:"flex",alignItems:"center",gap:7,padding:"10px 18px",borderRadius:9,
            border:`1px solid ${C.goldDim}`,background:C.goldBg,color:C.gold,cursor:"pointer",fontSize:13,fontFamily:"'Open Sans',sans-serif"}}
        , React.createElement(Ic,{n:"receipt",size:14,stroke:C.gold}), " Stampa scheda"
      )
    )
    /* Visibility toggles */
    , React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"14px 18px",marginBottom:18}}
      , React.createElement('div', {style:{fontSize:11,color:C.textMuted,letterSpacing:".08em",textTransform:"uppercase",marginBottom:10,display:"flex",alignItems:"center",gap:6}}
        , React.createElement(Ic,{n:"list",size:12,stroke:C.textMuted}), "Campi visibili"
      )
      , React.createElement('div', {style:{display:"flex",flexWrap:"wrap",gap:6}}
        , ALL_FIELDS.filter(f=>cfg[f.k]).map(f=>
            React.createElement('button', {key:f.k, onClick:()=>toggleField(f.k),
              style:{padding:"4px 10px",borderRadius:20,fontSize:11,cursor:"pointer",transition:"all .15s",
                border:`1px solid ${hidden[f.k]?C.border:C.goldDim}`,
                background:hidden[f.k]?"transparent":C.goldBg,
                color:hidden[f.k]?C.textDim:C.gold,
                fontFamily:"'Open Sans',sans-serif"}}
              , React.createElement(Ic,{n:hidden[f.k]?"eye-off":"eye",size:11,stroke:"currentColor"})
              , " ", f.label
            )
          )
      )
    )
    , React.createElement('div', {style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}
      , React.createElement('div', {style:{padding:"18px 22px",background:`linear-gradient(135deg,${C.goldBg},transparent)`,borderBottom:`2px solid ${C.gold}`}}
        , React.createElement('div', {style:{fontFamily:"'Oswald',sans-serif",fontSize:24,fontWeight:700}}, cfg.nomeScuola||"—")
        , cfg.tipoEnte && React.createElement('div', {style:{fontSize:11,color:C.textMuted,marginTop:2,letterSpacing:".08em",textTransform:"uppercase"}}, cfg.tipoEnte)
        , cfg.annoScolastico && React.createElement('div', {style:{fontSize:12,color:C.textDim,marginTop:2}}, "Anno scolastico: ", React.createElement('strong',{style:{color:C.text}}, cfg.annoScolastico))
      )
      , visible_rows.map((r,i)=>React.createElement('div', {key:r.label, style:{display:"flex",justifyContent:"space-between",
          alignItems:"center",padding:"13px 22px",borderBottom:i<visible_rows.length-1?`1px solid ${C.border}`:"none"}}
          , React.createElement('span', {style:{fontSize:12,color:C.textMuted,minWidth:180}}, r.label)
          , React.createElement('span', {style:{fontSize:13,fontWeight:600,fontFamily:r.mono?"'Courier New',monospace":"inherit",
              color:r.label==="IBAN"?C.gold:C.text}}, r.value)
        ))
    )
    , visible_rows.length===0 && React.createElement('div', {style:{textAlign:"center",padding:"48px 0",color:C.textDim,border:`1px dashed ${C.border}`,borderRadius:12,marginTop:16}}
      , React.createElement(Ic,{n:"flag",size:28,stroke:C.textDim})
      , React.createElement('p',{style:{marginTop:12,fontSize:13}}, "Nessun dato configurato")
      , React.createElement('p',{style:{fontSize:11,marginTop:4}}, "Vai in Impostazioni per compilare i dati della scuola")
    )
  );
};

// ─── MODULISTICA VIEW ─────────────────────────────────────────────────────────
const ModulisticaView = () => {
  const [docs,     setDocs]     = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [uploading,setUploading]= useState(false);
  const [dragging, setDragging] = useState(false);
  const [error,    setError]    = useState(null);

  const BUCKET = 'allegati';
  const MOD_PREFIX = 'modulistica/';
  const META_KEY   = 'fm_modulistica_meta';

  // Carica metadati + lista file da Supabase Storage
  const loadDocs = async () => {
    setLoading(true);
    const sb = window.supabaseClient;
    if (!sb) { setLoading(false); return; }
    try {
      const { data, error: listErr } = await sb.storage.from(BUCKET).list(MOD_PREFIX, { limit: 200, sortBy:{column:'created_at',order:'desc'} });
      if (listErr) throw listErr;
      // Carica metadati (categoria) da sito_config
      const { data: metaRow } = await sb.from('sito_config').select('valore').eq('chiave', META_KEY).maybeSingle();
      const meta = (() => { try { return JSON.parse(metaRow?.valore||'{}'); } catch { return {}; } })();
      const rows = (data||[]).filter(f=>f.name&&f.name!=='.emptyFolderPlaceholder').map(f => {
        const { data: urlData } = sb.storage.from(BUCKET).getPublicUrl(MOD_PREFIX+f.name);
        return {
          id:   f.name,
          name: f.name,
          size: f.metadata?.size || 0,
          type: f.metadata?.mimetype || '',
          fileUrl: urlData?.publicUrl || '',
          categoria: meta[f.name] || 'generale',
          uploadDate: f.created_at ? new Date(f.created_at).toLocaleDateString('it-IT') : '',
        };
      });
      setDocs(rows);
    } catch(e) { setError('Errore caricamento: '+e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadDocs(); }, []);

  // Salva metadati categoria su sito_config
  const saveMeta = async (newMeta) => {
    const sb = window.supabaseClient;
    if (!sb) return;
    await sb.from('sito_config').upsert({chiave:META_KEY, valore:JSON.stringify(newMeta), updated_at:new Date().toISOString()},{onConflict:'chiave'});
  };

  const handleFiles = async (files) => {
    const sb = window.supabaseClient;
    if (!sb) return;
    setUploading(true);
    for (const file of Array.from(files)) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
      const path = MOD_PREFIX + Date.now() + '_' + safeName;
      const { error: upErr } = await sb.storage.from(BUCKET).upload(path, file, { upsert:false });
      if (upErr) { console.warn('[FM] upload modulistica error:', upErr.message); }
    }
    setUploading(false);
    await loadDocs();
  };

  const removeDoc = async (id) => {
    const sb = window.supabaseClient;
    if (!sb) return;
    await sb.storage.from(BUCKET).remove([MOD_PREFIX+id]);
    setDocs(prev=>prev.filter(d=>d.id!==id));
  };

  const renameDoc = async (doc) => {
    const nuovoNome = prompt('Nuovo nome file (con estensione):', doc.name);
    if (nuovoNome == null) return;
    const nome = nuovoNome.trim();
    if (!nome || nome === doc.name) return;
    const sb = window.supabaseClient;
    if (!sb) return;
    const safeName = nome.replace(/[^a-zA-Z0-9._-]/g,'_');
    const fromPath = MOD_PREFIX + doc.id;
    const toPath   = MOD_PREFIX + safeName;
    const { error } = await sb.storage.from(BUCKET).move(fromPath, toPath);
    if (error) { alert('Errore rinomina: '+error.message); return; }
    // La chiave dei metadati (categoria) è il nome file: la riassocia al nuovo nome
    const meta = {};
    docs.forEach(d => { meta[d.id === doc.id ? safeName : d.id] = d.categoria; });
    await saveMeta(meta);
    await loadDocs();
  };

  const updateCat = async (id, cat) => {
    setDocs(prev=>prev.map(d=>d.id===id?{...d,categoria:cat}:d));
    const meta = {};
    docs.forEach(d=>{ meta[d.id]=d.categoria; });
    meta[id]=cat;
    await saveMeta(meta);
  };

  const CATS = ["generale","iscrizione","regolamento","verbale","contratto","modulo","altro"];
  const [filterCat, setFilterCat] = useState("tutti");
  const filtered = filterCat==="tutti" ? docs : docs.filter(d=>d.categoria===filterCat);
  const fmtSize = b => b>1024*1024 ? (b/1024/1024).toFixed(1)+" MB" : (b/1024).toFixed(0)+" KB";
  const getIcon = t => t.includes("pdf")?"file":t.includes("image")?"image":t.includes("word")?"file":"file";

  return React.createElement('div', {style:{maxWidth:900,margin:"0 auto",padding:"24px"}}
    , loading && React.createElement('div',{style:{textAlign:'center',padding:'60px 0',color:C.textMuted}}
      , React.createElement('div',{style:{fontSize:13}},'Caricamento modulistica...')
    )
    , !loading && React.createElement(React.Fragment, null
    , React.createElement('div', {style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24}}
      , React.createElement('div', null
        , React.createElement('h2', {style:{fontFamily:"'Oswald',sans-serif",fontSize:28,fontWeight:600,margin:0}}, "Modulistica")
        , React.createElement('p', {style:{fontSize:13,color:C.textMuted,marginTop:4}}, docs.length, " documenti caricati · Storage Supabase")
      )
      , React.createElement('label', {style:{display:"flex",alignItems:"center",gap:8,padding:"10px 18px",borderRadius:9,
          border:`1px solid ${C.border}`,background:uploading?C.surface:C.goldBg,color:uploading?C.textMuted:C.gold,
          cursor:uploading?"not-allowed":"pointer",fontSize:13,fontFamily:"'Open Sans',sans-serif",opacity:uploading?0.7:1}}
        , uploading ? "Upload in corso..." : React.createElement(React.Fragment,null,React.createElement(Ic,{n:"upload",size:14,stroke:C.gold}), " Carica documenti")
        , !uploading && React.createElement('input', {type:"file",multiple:true,accept:".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg",style:{display:"none"},
            onChange:e=>handleFiles(e.target.files)})
      )
    )

    , React.createElement('div', {
        onDragOver:e=>{e.preventDefault();setDragging(true);},
        onDragLeave:()=>setDragging(false),
        onDrop:e=>{e.preventDefault();setDragging(false);handleFiles(e.dataTransfer.files);},
        style:{border:`2px dashed ${dragging?C.gold:C.border}`,borderRadius:12,padding:"24px",
          textAlign:"center",marginBottom:20,transition:"all .2s",background:dragging?C.goldBg:C.surface}}
      , React.createElement(Ic,{n:"upload",size:24,stroke:dragging?C.gold:C.textDim})
      , React.createElement('p',{style:{marginTop:8,fontSize:13,color:dragging?C.gold:C.textDim}}, "Trascina qui i documenti, oppure usa il pulsante «Carica»")
      , React.createElement('p',{style:{fontSize:11,color:C.textDim,marginTop:2}}, "PDF, Word, Excel, immagini")
    )

    , docs.length>0 && React.createElement('div', {style:{display:"flex",gap:6,flexWrap:"wrap",marginBottom:16}}
      , ["tutti",...CATS].map(cat=>React.createElement('button', {key:cat, onClick:()=>setFilterCat(cat),
          style:{padding:"5px 12px",borderRadius:14,border:`1px solid ${filterCat===cat?C.gold:C.border}`,
            background:filterCat===cat?C.goldBg:"transparent",color:filterCat===cat?C.gold:C.textMuted,
            cursor:"pointer",fontSize:11,fontFamily:"'Open Sans',sans-serif",textTransform:"capitalize"}}
        , cat==="tutti"?`Tutti (${docs.length})`:cat))
    )

    , error && React.createElement('div',{style:{padding:'12px 16px',borderRadius:9,background:C.redBg,border:`1px solid ${C.redBorder}`,color:C.red,fontSize:13,marginBottom:16}}, error)
    , filtered.length===0 && docs.length===0 && React.createElement('div', {style:{textAlign:"center",padding:"60px 0",color:C.textDim,border:`1px dashed ${C.border}`,borderRadius:12}}
      , React.createElement(Ic,{n:"file",size:32,stroke:C.textDim})
      , React.createElement('p',{style:{marginTop:12,fontSize:14}}, "Nessun documento caricato")
      , React.createElement('p',{style:{fontSize:12,marginTop:4}}, "Carica regolamenti, moduli di iscrizione, verbali e altri documenti")
    )

    , React.createElement('div', {style:{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:12}}
      , filtered.map(doc=>React.createElement('div', {key:doc.id, style:{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}
          , React.createElement('div', {style:{padding:"14px 16px",display:"flex",alignItems:"flex-start",gap:12}}
            , React.createElement('div', {style:{width:40,height:40,borderRadius:10,background:C.goldBg,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}
              , React.createElement(Ic,{n:getIcon(doc.type),size:18,stroke:C.gold})
            )
            , React.createElement('div', {style:{flex:1,minWidth:0}}
              , React.createElement('div', {style:{fontSize:13,fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",marginBottom:2}}, doc.name)
              , React.createElement('div', {style:{fontSize:11,color:C.textDim}}, fmtSize(doc.size), " · ", doc.uploadDate)
              , React.createElement('select', {value:doc.categoria, onChange:e=>updateCat(doc.id,e.target.value),
                  style:{marginTop:6,fontSize:11,background:C.bg,border:`1px solid ${C.border}`,borderRadius:6,
                    color:C.textMuted,padding:"2px 6px",fontFamily:"'Open Sans',sans-serif",cursor:"pointer"}}
                , CATS.map(c=>React.createElement('option',{key:c,value:c}, c.charAt(0).toUpperCase()+c.slice(1)))
              )
            )
          )
          , React.createElement('div', {style:{padding:"10px 16px",borderTop:`1px solid ${C.border}`,display:"flex",gap:8}}
            , React.createElement('a', {href:doc.fileUrl, target:"_blank", rel:"noreferrer",
                style:{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:6,padding:"7px 0",
                  borderRadius:7,border:`1px solid ${C.border}`,color:C.textMuted,fontSize:11,textDecoration:"none",fontFamily:"'Open Sans',sans-serif"}}
              , React.createElement(Ic,{n:"eye",size:12,stroke:C.textMuted}), " Visualizza"
            )
            , React.createElement('a', {href:doc.fileUrl, download:doc.name,
                style:{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:6,padding:"7px 0",
                  borderRadius:7,background:C.goldBg,border:`1px solid ${C.goldDim}`,color:C.gold,fontSize:11,textDecoration:"none",fontFamily:"'Open Sans',sans-serif"}}
              , React.createElement(Ic,{n:"download",size:12,stroke:C.gold}), " Scarica"
            )
            , React.createElement('button', {onClick:()=>renameDoc(doc), title:"Rinomina file",
                style:{padding:"7px 10px",borderRadius:7,border:`1px solid ${C.border}`,background:"none",
                  color:C.textDim,cursor:"pointer"},
                onMouseEnter:e=>{e.currentTarget.style.borderColor=C.gold;e.currentTarget.style.color=C.gold;},
                onMouseLeave:e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.textDim;}}
              , React.createElement(Ic,{n:"edit",size:12,stroke:"currentColor"})
            )
            , React.createElement('button', {onClick:()=>removeDoc(doc.id), title:"Elimina",
                style:{padding:"7px 10px",borderRadius:7,border:`1px solid ${C.border}`,background:"none",
                  color:C.textDim,cursor:"pointer"},
                onMouseEnter:e=>{e.currentTarget.style.borderColor=C.red;e.currentTarget.style.color=C.red;},
                onMouseLeave:e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.textDim;}}
              , React.createElement(Ic,{n:"trash",size:12,stroke:"currentColor"})
            )
          )
        ))
    )
    )  // end !loading Fragment
  );
};

// Espone App al bootstrap in index.html
window.__AppComponent = App;
  } catch(err) { window.__BOOT_ERROR = window.__BOOT_ERROR || err; console.error('[FM]', err.message||err); }
})();
