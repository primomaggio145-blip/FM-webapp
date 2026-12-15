// ═══════════════════════════════════════════════════════════════════════════════
//  FUTURO MUSICA — fm_sync.js  v4
//
//  DESIGN SEMPLIFICATO:
//  1. loadAll() carica i dati da Supabase → window.__FM_DATA__
//  2. Carica i moduli app-*.js dinamicamente (React legge __FM_DATA__ nel primo useState)
//  3. Dopo 1.5s dal mount React, attiva il sync
//  4. __FM_ON_STATE__ riceve ogni cambio di stato e scrive su Supabase (debounced)
//  5. Nessuna magia con re-login: App non si smonta mai, il sync resta attivo
// ═══════════════════════════════════════════════════════════════════════════════

(function () {
  'use strict';

  const log  = (...a) => console.log('%c[FM]', 'color:#1a4fa0;font-weight:700;font-size:12px', ...a);
  const warn = (...a) => console.warn('%c[FM]', 'color:#c9a84c;font-weight:700;font-size:12px', ...a);
  const fail = (...a) => console.error('%c[FM] ⚠️', 'color:#8c1818;font-weight:700;font-size:12px', ...a);

  // [FM-FETCH-ALL] PostgREST/Supabase restituisce al massimo ~1000 righe per richiesta (senza errore):
  // le tabelle grandi (lezioni, quote, spese, allegati, studenti, brani) venivano TRONCATE in silenzio.
  // fetchAllRows legge a pagine finché non ha TUTTE le righe: usa il conteggio esatto restituito dal
  // server e avanza di quante righe riceve davvero (robusto anche se il limite del server è diverso
  // da 1000). Ordina sempre anche per id, così la paginazione è stabile.
  //   table  : nome tabella · apply: q => q.eq(...).order(...) (filtri/ordinamenti) · selectStr: default '*'
  //   ritorna { data, error } come una query normale.
  const FETCH_PAGE = 1000;
  // [FM-DISKIO] Prima ogni pagina chiedeva { count: 'exact' }: PostgREST eseguiva un count(*) completo
  // sulle righe filtrate a OGNI richiesta (query da 2-5 s su lezioni, causa del Disk IO alto).
  // Ora nessun conteggio: si legge a pagine e ci si ferma alla prima pagina più corta di FETCH_PAGE
  // (o vuota). NB: presuppone che il "Max rows" dell'API Supabase sia >= FETCH_PAGE (default 1000);
  // se lo abbassi nelle impostazioni API, abbassa di conseguenza anche FETCH_PAGE.
  async function fetchAllRows(table, apply, selectStr) {
    const sbx = window.supabaseClient;
    const out = [];
    for (let guard = 0; guard < 500; guard++) {
      let q = sbx.from(table).select(selectStr || '*');
      if (apply) q = apply(q);
      const { data, error } = await q.order('id', { ascending: true }).range(out.length, out.length + FETCH_PAGE - 1);
      if (error) return { data: null, error };
      if (!data || !data.length) break;
      out.push(...data);
      if (data.length < FETCH_PAGE) break;
    }
    return { data: out, error: null };
  }
  window.__FM_FETCH_ALL__ = fetchAllRows;

  // ─── Stato ──────────────────────────────────────────────────────────────────
  let _prev       = {};         // snapshot dati al momento dell'ultimo sync
  let _ready      = false;      // true dopo che React ha ricevuto i dati Supabase
  let _timer      = null;
  const DEBOUNCE  = 1200;       // ms — aspetta che l'utente finisca di modificare

  // ─── Utility ────────────────────────────────────────────────────────────────
  function setStatus(msg) {
    const el = document.getElementById('status');
    if (el) el.textContent = msg;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  ADAPTERS  DB → React
  // ═══════════════════════════════════════════════════════════════════════════
  function adaptStudente(r) {
    const FA = window.FMAdapter;
    const base = FA ? FA.studente(r) : r;
    const parseJson = (v, fallback=[]) => { if (!v) return fallback; if (Array.isArray(v)) return v; if (typeof v === 'object') return v; try { return JSON.parse(v); } catch(e) { return fallback; } };
    base.repertorio      = parseJson(r.repertorio, []);
    base.extraInstruments = parseJson(r.extra_instruments, []);
    base.extraTeachers    = parseJson(r.extra_teachers, {});
    // FMAdapter.studente() potrebbe non conoscere ancora questi due campi (aggiunti di recente
    // allo schema): recuperiamo qui il dato grezzo, altrimenti si perde in lettura anche se
    // scritto correttamente su database — non sovrascrive se FMAdapter li mappa già da solo.
    if (base.nomeRicevuta === undefined) base.nomeRicevuta = r.nome_ricevuta || '';
    if (base.codiceFiscale === undefined) base.codiceFiscale = r.codice_fiscale || '';
    // [FM-COMPENSAZIONE-DOCENTE] allievo che è anche docente della scuola (studenti.docente_id)
    if (base.docenteId === undefined) base.docenteId = (r.docente_id != null && r.docente_id !== '') ? String(r.docente_id) : null;
    return base;
  }
  function adaptDocente(r) {
    const FA = window.FMAdapter;
    const base = FA ? FA.docente(r) : r;
    base.annoCreazione = (r.anno_creazione != null) ? r.anno_creazione : null;
    return base;
  }
  function adaptCorso(r) {
    const FA = window.FMAdapter;
    const base = FA ? FA.corso(r) : r;
    base.annoCreazione = (r.anno_creazione != null) ? r.anno_creazione : null;
    // FA.corso() potrebbe non conoscere ancora questo campo (aggiunto di recente allo schema):
    // senza questo recupero il colore assegnato al corso si perderebbe in lettura.
    if (base.colore === undefined) base.colore = r.colore || null;
    // [FM-CORSO-CATEGORIA] 'obbligatorio' | 'complementare' (solo corsi collettivi)
    base.categoria = r.categoria || null;
    return base;
  }
  // Deduplica un array di record per id, mantenendo l'ultima occorrenza
  // (usato per le lezioni: previene doppioni visivi da race tra sync debounced e realtime)
  function dedupeById(arr) {
    if (!Array.isArray(arr)) return arr;
    const map = new Map();
    arr.forEach(item => { if (item && item.id != null) map.set(String(item.id), item); });
    return Array.from(map.values());
  }

  // Parse JSON tollerante alla doppia (o tripla) codifica: "[...]" → '[...]' → [...]
  function _parseJsonDeep(v, fallback) {
    let cur = v;
    for (let i = 0; i < 3 && typeof cur === 'string'; i++) {
      const t = cur.trim();
      if (!t) return fallback;
      try { cur = JSON.parse(t); }
      catch(e) {
        // stringa con virgolette interne ancora escapate (\") → tenta di de-escaparle
        try { cur = JSON.parse(t.replace(/\\"/g, '"')); } catch(e2) { return fallback; }
      }
    }
    return (cur === null || cur === undefined) ? fallback : cur;
  }
  window.__FM_PARSE_JSON_DEEP__ = _parseJsonDeep;

  function adaptLezione(r, allegatiAll) {
    // Collega gli allegati di questa lezione (dal array globale allegati)
    const allegati = allegatiAll
      ? allegatiAll.filter(a => a.lezione_id === r.id).map(a => ({
          id: a.id,
          fileName: a.file_name || '',
          fileUrl: a.file_url || null,
          fileType: a.file_type || '',
          descrizione: a.descrizione || '',
          corso: a.corso || '',
          lezioneId: a.lezione_id || null,
          allievoNome: a.allievo_nome || '',
          createdAt: a.created_at || null,
        }))
      : [];
    return {
      id: r.id, date: r.data,
      // Normalizza ora da "HH:MM:SS" (TIME Postgres) a "HH:MM"
      hour: r.ora ? r.ora.slice(0,5) : '',
      student: r.student || '',
      tipo: r.tipo || 'individuale',
      type: r.tipo || 'individuale',   // alias per compatibilità
      studentId: r.studente_id || null,
      instrument: r.strumento || r.instrument || '', teacher: r.teacher || '', room: r.room || '',
      topic: r.topic || '', attendance: r.attendance || '',
      recurrence: r.recurrence || 'Nessuna', notes: r.notes || '',
      exercises: r.exercises || '', repertorio: r.repertorio || '',
      notesRecupero: r.notes_recupero || '',
      linkUrl: r.link_url || '',
      inRecupero: r.in_recupero || false,
      recuperoScadenza: r.recupero_scadenza || null,
      motivoAssenza: r.motivo_assenza || null,
      extraDaDecidere: r.extra_da_decidere || false,
      extraDataPotenziale: r.extra_data_potenziale || null,
      extraDecisione: r.extra_decisione || null,
      isLezioneExtra: r.is_lezione_extra || false,
      extraContabilizzata: r.extra_contabilizzata || false,
      extraLessonId: r.extra_lesson_id || null,
      manualiIds: (() => {
        if (!r.manuali_ids) return [];
        try { return JSON.parse(r.manuali_ids); } catch(e) { return []; }
      })(),
      gapGiorni: r.gap_giorni != null ? Number(r.gap_giorni) : null,
      contactName: r.contact_name || '',
      phone: r.phone || '',
      // Flag "NUOVO ISCRITTO": lezione calendarizzata prima di aver inserito l'allievo
      // (o i suoi dati completi) in anagrafica — vedi checkNuoviIscrittiScaduti()
      nuovoIscritto: r.nuovo_iscritto || false,
      // [FM-PROVA-GIA-ISCRITTO] lezione di prova di un altro strumento per un allievo già iscritto
      giaIscritto: r.gia_iscritto === true,
      durata: r.durata
        ? parseInt(r.durata)
        : (r.tipo === 'collettivo' ? 60 : r.tipo === 'prova' ? 30 : 45),
      repertorioIds: (() => {
        if (!r.repertorio_ids) return [];
        try { return JSON.parse(r.repertorio_ids); } catch(e) { return []; }
      })(),
      repertorioVersioni: (() => {
        if (!r.repertorio_versioni) return {};
        try { return JSON.parse(r.repertorio_versioni); } catch(e) { return {}; }
      })(),
      // [FM-STATO-BRANO-LEZIONE] stato di ciascun brano IN QUESTA LEZIONE ({branoId: stato});
      // jsonb, ma accetta anche una stringa JSON per robustezza.
      repertorioStati: (() => {
        const v = r.repertorio_stati;
        if (!v) return {};
        if (typeof v === 'object') return v;
        try { return JSON.parse(v) || {}; } catch(e) { return {}; }
      })(),
      // Campi collettive
      courseId:   r.corso_id   || null,
      courseName: r.corso_nome || null,
      // Gruppo collettivo da cui sono stati presi gli allievi (per riproporlo in modifica)
      gruppoId:   r.gruppo_id   || null,
      gruppoNome: r.gruppo_nome || null,
      // [FM-ETICHETTA-COLL] etichetta facoltativa (titolo) delle lezioni collettive; _hasEtichetta = la
      // colonna esiste sul DB (così non si scrive il campo prima della migrazione SQL)
      etichetta:  r.etichetta || '',
      _hasEtichetta: Object.prototype.hasOwnProperty.call(r, 'etichetta'),
      // [FM-COLL-CONVOCATI] docenti convocati alla collettiva (array di id); jsonb, ma tollera stringa JSON.
      // _hasDocentiConvocati = la colonna esiste sul DB (non si scrive prima della migrazione SQL)
      provaConcertoId: r.prova_concerto_id || null,   // [FM-PROVE-COMPENSO]
      _hasProvaConcertoId: Object.prototype.hasOwnProperty.call(r, 'prova_concerto_id'),
      docentiConvocati: (() => {
        const v = _parseJsonDeep(r.docenti_convocati, []);
        return Array.isArray(v) ? v.map(String).filter(Boolean) : [];
      })(),
      _hasDocentiConvocati: Object.prototype.hasOwnProperty.call(r, 'docenti_convocati'),
      // [FM-LEZIONI-UTENTE] parsing "profondo": alcune righe hanno students salvato come
      // stringa JSON dentro una colonna jsonb (doppia codifica) — un solo JSON.parse
      // restituiva ancora una stringa, quindi .some() falliva e l'allievo non vedeva
      // le proprie lezioni collettive.
      students: (() => {
        const v = _parseJsonDeep(r.students, []);
        return Array.isArray(v) ? v : [];
      })(),
      // Mese/anno di competenza per il pacchetto/soglia mensile — vedi commento in toDB.lezioni()
      pacchettoMese: r.pacchetto_mese != null ? Number(r.pacchetto_mese) : null,
      pacchettoAnno: r.pacchetto_anno != null ? Number(r.pacchetto_anno) : null,
      // [FM-MESE-SOLARE] true solo se il mese di riferimento è stato scelto a mano dall'admin
      pacchettoManuale: r.pacchetto_manuale === true,
      allegati,
    };
  }
  // Esposta globalmente: un'unica fonte di verità per il mapping DB→React delle
  // lezioni, usata anche da __FM_FORCE_REFRESH__ (app-root.js) invece di mantenere
  // una copia duplicata — che in passato si è disallineata (mancavano contactName,
  // phone, nuovoIscritto) causando dati corretti su Supabase ma non mostrati in UI.
  window.__FM_ADAPT_LEZIONE__ = adaptLezione;
  function adaptQuota(r) {
    const sm = { 'da pagare': 'attesa', 'in ritardo': 'ritardo' };
    return {
      id: String(r.id), studentId: r.studente_id || null,
      studentName: r.studente_nome || '', importo: parseFloat(r.importo) || 0,
      mese: r.mese, anno: r.anno, data: r.data_pagamento || '',
      metodo: r.metodo || 'Contanti', categoria: r.categoria || 'quota', desc: r.descrizione || '',
      note: r.note || '',
      stato: sm[r.stato] || r.stato || 'attesa',
      dataPagamento: r.data_pagamento || '', numRicevuta: r.num_ricevuta || '',
      noRicevuta: r.no_ricevuta === true,
      // Convenzioni: intestazione ricevuta "fotografata" al momento dell'emissione
      convenzioneId: r.convenzione_id || null,
      convenzioneNome: r.convenzione_nome || '',
      ricevutaIntestatario: r.ricevuta_intestatario || '',
      ricevutaCf: r.ricevuta_cf || '',
      ricevutaIndirizzo: r.ricevuta_indirizzo || '',
      // Agevolazioni socio: 'sconto' | 'esonero' | null
      agevolazione: r.agevolazione || null,
      importoPieno: r.importo_pieno != null ? parseFloat(r.importo_pieno) : null,
      motivoAgevolazione: r.motivo_agevolazione || '',
      // [FM-ORD-QUOTE] momento di inserimento del record (ordinamento "record più/meno recente"); mai riscritto sul DB
      createdAt: r.created_at || '',
    };
  }
  function adaptSpesa(r) {
    return {
      id: r.id, categoria: r.categoria || 'altro', desc: r.desc || '',
      importo: parseFloat(r.importo) || 0, mese: r.mese ?? 0,
      anno: r.anno || new Date().getFullYear(), metodo: r.metodo || '',
      data: r.data || '', docenteId: r.docente_id || null, note: r.note || '',
      haAcconto: r.ha_acconto || false,
      isAcconto: r.is_acconto === true,
      // Tipo pagamento docente: true=extra, false=compenso, null=record vecchio (vedi fmTipoVoceDocente)
      isExtra: r.is_extra === true ? true : (r.is_extra === false ? false : null),
      accontoImporto: r.acconto_importo != null ? parseFloat(r.acconto_importo) : null,
      importoLordo: r.importo_lordo != null ? parseFloat(r.importo_lordo) : null,
    };
  }
  function adaptBrano(r) {
    const parseJson = (v, fallback=[]) => { if (!v) return fallback; if (Array.isArray(v)) return v; if (typeof v==='object') return v; try { return JSON.parse(v); } catch(e) { return fallback; } };
    let versioni = parseJson(r.versioni, []);
    // Migrazione automatica: se non ci sono versioni ma ci sono dati legacy
    // (tonalita/tonality, spartiti, files, link_backing), crea la prima versione al volo
    if (versioni.length === 0) {
      const tonLegacy = r.tonalita || r.tonality || '';
      const spartitiLegacy = parseJson(r.spartiti, []);
      const filesLegacy = parseJson(r.files, []);
      const linkLegacy = r.link_backing ? [{url:r.link_backing, label:'Backing track'}] : [];
      if (tonLegacy || spartitiLegacy.length || filesLegacy.length || linkLegacy.length) {
        versioni = [{ tonalita: tonLegacy, spartiti: spartitiLegacy, allegati: filesLegacy, link: linkLegacy, allievi: [] }];
      }
    }
    return {
      id: r.id,
      title: r.titolo || r.title || '',
      composer: r.compositore || r.composer || '',
      tipo: r.tipo || 'individuale',
      strumento: r.strumento || '',           // '' = ensemble/tutti gli strumenti
      genere: r.genere || '',
      bambini: r.bambini === true,            // [FM-BRANO-BAMBINI] brano adatto ai bambini
      eventiIds: parseJson(r.eventi_ids, []),
      versioni: versioni,
      fileUniversali: parseJson(r.file_universali, []), // [FM-FILE-UNIVERSALI] file validi per tutte le versioni
      manuali: parseJson(r.riferimenti_manuali, []),    // [FM-BRANO-MANUALI] riferimenti a manuali/libri della Biblioteca
      note: r.note || '', dataPrima: r.data_prima || '',
      dataUltima: r.data_ultima || '',
      lezioni: r.lezioni || 0,
      // Campi legacy mantenuti per retrocompatibilità (letti, non più scritti)
      periodo: r.periodo || '',
      difficulty: r.difficolta || r.difficulty || '',
    };
  }
  // [FM-CONCERTO-GIORNO] true se l'admin ha corretto i partecipanti dell'appuntamento "tutto il giorno" del concerto
  function fmHaGiornoPart(g) { return !!g && ((g.aggiunti || []).length > 0 || (g.esclusi || []).length > 0); }
  function adaptConcerto(r, partecipantiMap) {
    const pj = (v, f) => { if(!v) return f; if(Array.isArray(v)) return v; if(typeof v==='object') return v; try { return JSON.parse(v); } catch(e) { return f; } };
    // Partecipanti: fonte di verità = tabella concerti_partecipanti (relazionale)
    const partecipantiDaTabella = (partecipantiMap && partecipantiMap[r.id]) || null;
    return {
      id: r.id,
      tipo: r.tipo || 'saggio',
      titolo: r.titolo || '',
      data: r.data || null,
      ora: r.ora || null,
      luogo: r.luogo || null,
      capienza: r.capienza ? parseInt(r.capienza) : 0,
      biglietto: r.biglietto || false,
      prezzoBiglietto: parseFloat(r.prezzo_biglietto) || 0,
      stato: r.stato || 'programmato',
      descrizione: r.descrizione || '',
      note: r.note || '',
      programma: pj(r.programma, []),
      scaletta: pj(r.scaletta, []),
      // [FM-LISTA-BRANI] lista brani proposti (allievi la consultano); _hasListaBrani = la colonna esiste sul DB
      listaBrani: pj(r.lista_brani, []),
      _hasListaBrani: Object.prototype.hasOwnProperty.call(r, 'lista_brani'),
      // [FM-PROVE] prove del concerto (colonna jsonb `prove`); _hasProve = la colonna esiste sul DB
      prove: pj(r.prove, []),
      _hasProve: Object.prototype.hasOwnProperty.call(r, 'prove'),
      // [FM-CONCERTO-GIORNO] correzioni dell'admin ai partecipanti dell'appuntamento "tutto il giorno" del concerto
      // ({ aggiunti:[{id,name}], esclusi:[chiave] }); _hasGiornoPart = la colonna esiste sul DB
      giornoPartecipanti: (() => { const v = pj(r.giorno_partecipanti, {}); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; })(),
      _hasGiornoPart: Object.prototype.hasOwnProperty.call(r, 'giorno_partecipanti'),
      partecipanti: (partecipantiDaTabella && partecipantiDaTabella.length>0) ? partecipantiDaTabella : pj(r.partecipanti, []),
      prenotazioni: pj(r.prenotazioni, []),
    };
  }

  function adaptPrenotazioneSala(r) {
    return {
      id:          r.id,
      userId:      r.user_id     || null,
      richiedente: r.richiedente || '',
      ruolo:       r.ruolo       || 'allievo',
      data:        r.data        || '',
      oraInizio:   r.ora_inizio  ? r.ora_inizio.slice(0,5)  : '',
      oraFine:     r.ora_fine    ? r.ora_fine.slice(0,5)    : '',
      telefono:    r.telefono    || '',
      motivo:      r.motivo      || '',
      stato:       r.stato       || 'in_attesa',
      noteAdmin:   r.note_admin  || '',
      createdAt:   r.created_at  || '',
      updatedAt:   r.updated_at  || '',
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  ADAPTERS  React → DB
  // ═══════════════════════════════════════════════════════════════════════════
  const toDB = {
    studenti(s) {
      const row = {
        id: s.id, nome: s.name || '', email: s.email || null,
        phone: s.phone || null, strumento: s.instrument || null,
        docente: s.teacher || null,
        codice_fiscale: s.codiceFiscale || null,
        nome_ricevuta: s.nomeRicevuta || null,
        status: s.status || 'attivo', monthly_fee: parseFloat(s.monthlyFee) || 0,
        fee_type: s.feeType || 'fisso', birthdate: s.birthdate || null,
        enroll_date: s.enrollDate || null,
        complementary_course: s.complementaryCourse || null,
        notes: s.notes || null,
        extra_instruments: s.extraInstruments && s.extraInstruments.length > 0
          ? JSON.stringify(s.extraInstruments) : null,
        extra_teachers: s.extraTeachers && Object.keys(s.extraTeachers).length > 0
          ? JSON.stringify(s.extraTeachers) : null,
        // NOTA: mancava dal mapper — un brano aggiunto al repertorio dell'allievo
        // (es. dal modal LEZIONE) veniva aggiornato solo nello stato React locale;
        // al primo resync/refresh il campo tornava al valore DB (senza il brano nuovo),
        // dando l'impressione che il brano appena salvato fosse stato eliminato.
        repertorio: s.repertorio && s.repertorio.length > 0
          ? JSON.stringify(s.repertorio) : null,
        updated_at: new Date().toISOString(),
      };
      // [FM-COMPENSAZIONE-DOCENTE] docente_id inviato solo se valorizzato: se la migrazione SQL non
      // è ancora stata eseguita la colonna non esiste e l'upsert di TUTTI gli allievi fallirebbe.
      // La rimozione del collegamento (null) la scrive esplicitamente il salvataggio della scheda.
      if (s.docenteId != null && s.docenteId !== '') row.docente_id = s.docenteId;
      return row;
    },
    docenti(d) {
      // strumenti: l'app usa stringa "Piano · Violino", il DB può avere jsonb array o text
      const strumentiVal = Array.isArray(d.strumenti)
        ? d.strumenti
        : (d.strumenti ? d.strumenti.split(' · ').map(s => s.trim()).filter(Boolean) : null);
      return {
        id: d.id || null,
        nome: d.nome || d.name || '',
        teacher_key: d.teacherKey || d.nome || '',
        email: d.email || null, phone: d.phone || null,
        strumenti: strumentiVal,
        colore: d.colore || null,
        bio: d.bio || null,
        tariffa_ora: parseFloat(d.tariffaOra) || 0,
        contratto: d.contratto || null,
        data_inizio: d.dataInizio || null,
        attivo: d.attivo !== false,
        anno_creazione: d.annoCreazione != null ? d.annoCreazione : undefined,
      };
    },
    corsi(c) {
      return {
        id: c.id || null,
        nome: c.name || c.nome || '',
        tipo: c.type || c.tipo || 'individuale',  // DB usa "tipo"
        descrizione: c.description || null,
        ...((c.type || c.tipo) === 'collettivo' ? { categoria: c.categoria || null } : {}), // [FM-CORSO-CATEGORIA] solo collettivi
        // NOTA: 'livelli' e 'foto' sono gestiti ESCLUSIVAMENTE da admin.html (pannello
        // sito pubblico) — il form corsi della webapp gestionale non li mostra né li
        // modifica mai. Scriverli qui comunque, con il valore (spesso obsoleto/vuoto)
        // presente in memoria locale della gestionale, sovrascriveva silenziosamente
        // foto/livelli appena salvati da admin.html ad ogni modifica fatta dalla
        // gestionale su QUALSIASI altro campo dello stesso corso.
        visible: c.visible !== false,
        anno_creazione: c.annoCreazione != null ? c.annoCreazione : undefined,
      };
    },
    lezioni(l) {
      return {
        id: l.id || null,
        data: l.date, ora: l.hour || null,
        student: l.student || null,
        studente_id: l.studentId ? parseInt(l.studentId, 10) : null,
        strumento: l.instrument || l.strumento || null,
        teacher: l.teacher || null, room: l.room || null,
        topic: l.topic || null, attendance: l.attendance || null,
        recurrence: l.recurrence || 'Nessuna', notes: l.notes || null,
        // tipo: leggi da l.tipo PRIMA di l.type (l.type è il vecchio alias, tipo è il campo corretto)
        tipo: l.tipo || l.type || 'individuale',
        updated_at: new Date().toISOString(),
        link_url: l.linkUrl || null,
        in_recupero: l.inRecupero || false,
        recupero_scadenza: l.recuperoScadenza || null,
        motivo_assenza: l.motivoAssenza || null,
        extra_da_decidere: l.extraDaDecidere || false,
        extra_data_potenziale: l.extraDataPotenziale || null,
        extra_decisione: l.extraDecisione || null,
        is_lezione_extra: l.isLezioneExtra || false,
        extra_contabilizzata: l.extraContabilizzata || false,
        extra_lesson_id: l.extraLessonId || null,
        gap_giorni: l.gapGiorni != null ? l.gapGiorni : null,
        contact_name: l.contactName || null,
        phone: l.phone || null,
        nuovo_iscritto: l.nuovoIscritto || false,
        gia_iscritto: l.giaIscritto === true,
        durata: l.durata ? parseInt(l.durata) : null,
        exercises: l.exercises || null,
        repertorio_ids: l.repertorioIds && l.repertorioIds.length > 0
          ? JSON.stringify(l.repertorioIds)
          : null,
        repertorio_versioni: l.repertorioVersioni && Object.keys(l.repertorioVersioni).length > 0
          ? JSON.stringify(l.repertorioVersioni)
          : null,
        repertorio_stati: l.repertorioStati && Object.keys(l.repertorioStati).length > 0
          ? l.repertorioStati : null, // [FM-STATO-BRANO-LEZIONE]
        manuali_ids: l.manualiIds && l.manualiIds.length > 0
          ? JSON.stringify(l.manualiIds)
          : null,
        // Campi collettive — essenziali per non perdere gli allievi
        corso_id:   l.courseId   || null,
        corso_nome: l.courseName || null,
        gruppo_id:   l.gruppoId   ? String(l.gruppoId) : null,
        gruppo_nome: l.gruppoNome || null,
        // [FM-ETICHETTA-COLL] scritta solo se valorizzata o se la colonna esiste già (per poterla svuotare)
        ...((l.etichetta || l._hasEtichetta) ? { etichetta: (l.etichetta || '').trim() || null } : {}),
        // [FM-COLL-CONVOCATI] array jsonb (non stringa); scritta solo se valorizzata o se la colonna esiste già
        ...((l.provaConcertoId || l._hasProvaConcertoId) ? { prova_concerto_id: l.provaConcertoId || null } : {}),   // [FM-PROVE-COMPENSO]
        ...(((l.docentiConvocati && l.docentiConvocati.length) || l._hasDocentiConvocati)
            ? { docenti_convocati: (l.docentiConvocati && l.docentiConvocati.length) ? l.docentiConvocati.map(String) : null } : {}),
        // [FM-STUDENTS-JSONB] La colonna è jsonb: va inviato l'ARRAY, non JSON.stringify().
        // Con la stringa Postgres salvava uno scalare jsonb "[...]" (doppia codifica) e la
        // policy RLS allievo_legge_proprie_lezioni (jsonb_array_elements) andava in errore
        // "cannot extract elements from a scalar", facendo fallire l'intera lettura lezioni
        // per TUTTI gli allievi.
        students: Array.isArray(l.students) && l.students.length > 0
          ? l.students
          : null,
        // Mese/anno di COMPETENZA per il pacchetto/soglia mensile — impostato una volta sola
        // alla creazione e MAI ricalcolato quando la lezione viene spostata con "Cambio ora"
        // oltre il confine del mese (es. martedì 29/09 spostato a giovedì 01/10 resta di
        // competenza di settembre). Se non impostato, chi legge usa il mese/anno della data.
        pacchetto_mese: l.pacchettoMese != null ? l.pacchettoMese : null,
        pacchetto_anno: l.pacchettoAnno != null ? l.pacchettoAnno : null,
      };
    },
    quote(q) {
      // React state → DB values
      const smToDB = { 'attesa': 'da pagare', 'ritardo': 'in ritardo', 'pagato': 'pagato' };
      return {
        id: String(q.id), studente_id: q.studentId ? parseInt(q.studentId, 10) : null,
        studente_nome: q.studentName || '', importo: parseFloat(q.importo) || 0,
        mese: q.mese, anno: q.anno,
        anno_scolastico: (q.anno && q.mese) ? (q.mese >= 9 ? q.anno : q.anno - 1) : null,
        stato: smToDB[q.stato] || q.stato || 'da pagare',
        data_pagamento: q.dataPagamento || q.data || null,
        num_ricevuta: q.numRicevuta || '', metodo: q.metodo || 'Contanti',
        categoria: q.categoria || 'quota', descrizione: q.desc || '',
        note: q.note || '', no_ricevuta: q.noRicevuta === true,
        convenzione_id: q.convenzioneId || null,
        convenzione_nome: q.convenzioneNome || null,
        ricevuta_intestatario: q.ricevutaIntestatario || null,
        ricevuta_cf: q.ricevutaCf || null,
        ricevuta_indirizzo: q.ricevutaIndirizzo || null,
        agevolazione: q.agevolazione || null,
        importo_pieno: q.importoPieno != null && q.importoPieno !== '' ? parseFloat(q.importoPieno) : null,
        motivo_agevolazione: q.motivoAgevolazione || null,
      };
    },
    spese(s) {
      return {
        id: s.id, categoria: s.categoria || 'altro', descrizione: s.desc || s.descrizione || null,
        importo: parseFloat(s.importo) || 0, mese: s.mese ?? null,
        anno: s.anno || new Date().getFullYear(), metodo: s.metodo || null,
        data: s.data || null, docente_id: s.docenteId || null, note: s.note || null,
        ha_acconto: s.haAcconto || false,
        is_acconto: s.isAcconto === true,
        is_extra: s.isExtra === true ? true : (s.isExtra === false ? false : null),
        acconto_importo: s.accontoImporto != null ? s.accontoImporto : null,
        importo_lordo: s.importoLordo != null ? s.importoLordo : null,
        updated_at: new Date().toISOString(),
      };
    },
    brani(b) {
      return {
        id: b.id || null,
        titolo: b.title || b.titolo || '',
        compositore: b.composer || b.compositore || null,
        periodo: b.periodo || null, tonality: b.tonality || null,
        difficulty: b.difficulty || null, tipo: b.tipo || 'individuale',
        note: b.note || null,
        ...(b.bambini === true ? { bambini: true } : {}), // [FM-BRANO-BAMBINI]
        link_backing: b.linkBacking || null,
        files: b.files ? JSON.stringify(b.files) : null,
        spartiti: b.spartiti ? JSON.stringify(b.spartiti) : null,
      };
    },
    allegati(a) {
      return {
        id: a.id || null,
        lezione_id: a.lezioneId || null,
        allievo_id: a.allievoId || null,
        allievo_nome: a.allievoNome || null,
        corso: a.corso || null,
        descrizione: a.descrizione || null,
        file_url: a.fileUrl || null,
        file_name: a.fileName || null,
        file_type: a.fileType || null,
        created_at: a.createdAt || new Date().toISOString(),
      };
    },
    concerti(c) {
      return {
        id: c.id || null,
        tipo: c.tipo || 'saggio',
        titolo: c.titolo || '',
        data: c.data || null,
        ora: c.ora || null,
        luogo: c.luogo || null,
        capienza: c.capienza ? parseInt(c.capienza) : null,
        biglietto: c.biglietto || false,
        prezzo_biglietto: parseFloat(c.prezzoBiglietto) || 0,
        stato: c.stato || 'programmato',
        descrizione: c.descrizione || null,
        note: c.note || null,
        partecipanti: JSON.stringify(c.partecipanti || []),
        scaletta: JSON.stringify(c.scaletta || []),
        // [FM-LISTA-BRANI] inviata solo se la colonna esiste (migrazione eseguita) o se c'è una lista:
        // così, prima della migrazione, il salvataggio degli altri concerti non si rompe
        ...((c._hasListaBrani || (c.listaBrani || []).length) ? { lista_brani: c.listaBrani || [] } : {}),
        // [FM-PROVE] come lista_brani: inviata solo se la colonna esiste o se ci sono prove
        ...((c._hasProve || (c.prove || []).length) ? { prove: c.prove || [] } : {}),
        // [FM-CONCERTO-GIORNO] inviata solo se la colonna esiste (migrazione eseguita) o se ci sono correzioni
        ...((c._hasGiornoPart || fmHaGiornoPart(c.giornoPartecipanti)) ? { giorno_partecipanti: c.giornoPartecipanti || {} } : {}),
      };
    },
    prenotazioni_sala(p) {
      return {
        id:          p.id || null,
        user_id:     p.userId || null,
        richiedente: p.richiedente || '',
        ruolo:       p.ruolo || 'allievo',
        data:        p.data || null,
        ora_inizio:  p.oraInizio || null,
        ora_fine:    p.oraFine || null,
        motivo:      p.motivo    || null,
        telefono:    p.telefono  || null,
        stato:       p.stato || 'in_attesa',
        note_admin:  p.noteAdmin || null,
        updated_at:  new Date().toISOString(),
      };
    },
  };

  // ═══════════════════════════════════════════════════════════════════════════
  //  DIFF
  // ═══════════════════════════════════════════════════════════════════════════
  function diff(prev, next) {
    if (!Array.isArray(prev) || !Array.isArray(next)) return { added:[], updated:[], deleted:[] };
    const pm = new Map(prev.map(r => [String(r.id), r]));
    const nm = new Map(next.map(r => [String(r.id), r]));
    const added = [], updated = [], deleted = [];
    nm.forEach((item, id) => {
      if (!pm.has(id)) added.push(item);
      else if (JSON.stringify(pm.get(id)) !== JSON.stringify(item)) updated.push(item);
    });
    pm.forEach((item, id) => { if (!nm.has(id)) deleted.push(item); });
    return { added, updated, deleted };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  CESTINO GLOBALE — ogni cancellazione (qualunque tabella) passa prima da qui.
  //  Il record eliminato viene salvato in 'cestino' (snapshot JSON) prima della
  //  DELETE vera, così può essere ripristinato entro 30gg. Se la tabella 'cestino'
  //  non esiste ancora su Supabase, procede comunque con l'eliminazione normale
  //  (nessun blocco), segnalando solo un avviso in console.
  // ═══════════════════════════════════════════════════════════════════════════
  async function cestinaEDelete(sb, table, id, record) {
    try {
      if (record) {
        const { error: eCestino } = await sb.from('cestino').insert({
          tabella: table, record_id: String(id), dati: record,
        });
        if (eCestino) warn('cestino insert fallito (procedo comunque con la delete):', eCestino.message);
      }
    } catch(e) { warn('cestino insert error (procedo comunque con la delete):', e); }
    return sb.from(table).delete().eq('id', id);
  }

  // Esposta a window per le cancellazioni dirette da app-*.js che bypassano il motore
  // di sync generico (es. handleDelCourse, handleDeleteAllegato): 'record' deve già
  // essere in formato database (stesso shape scritto su Supabase), non formato React.
  window.__FM_CESTINA_E_ELIMINA__ = async function(table, id, recordDbShape) {
    const sb = window.supabaseClient;
    if (!sb) return { error: 'Supabase non disponibile' };
    const { error } = await cestinaEDelete(sb, table, id, recordDbShape);
    return { error: error ? error.message : null };
  };

  // Svuota subito tutto il cestino — esposto alla UI (solo admin)
  window.__FM_CESTINO_SVUOTA__ = async function() {
    const sb = window.supabaseClient;
    if (!sb) return { error: 'Supabase non disponibile' };
    const { error } = await sb.from('cestino').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    return { error: error ? error.message : null };
  };

  // Ripristina un record dal cestino nella sua tabella originale — esposto alla UI
  window.__FM_CESTINO_RIPRISTINA__ = async function(cestinoId) {
    const sb = window.supabaseClient;
    if (!sb) return { error: 'Supabase non disponibile' };
    const { data: riga, error: e1 } = await sb.from('cestino').select('*').eq('id', cestinoId).single();
    if (e1 || !riga) return { error: e1 ? e1.message : 'Voce non trovata nel cestino' };
    const { error: e2 } = await sb.from(riga.tabella).upsert(riga.dati);
    if (e2) return { error: e2.message };
    await sb.from('cestino').delete().eq('id', cestinoId);
    if (window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__(true);
    return { error: null };
  };

  // Elimina definitivamente (dal cestino, non dalla tabella originale) una singola voce
  window.__FM_CESTINO_ELIMINA_DEF__ = async function(cestinoId) {
    const sb = window.supabaseClient;
    if (!sb) return { error: 'Supabase non disponibile' };
    const { error } = await sb.from('cestino').delete().eq('id', cestinoId);
    return { error: error ? error.message : null };
  };

  // Elimina automaticamente le voci più vecchie di 30 giorni — chiamata all'apertura
  // del pannello Cestino e una volta per sessione admin (non c'è un cron server-side
  // in un'app statica GitHub Pages, quindi la pulizia avviene "alla prima occasione utile")
  window.__FM_CESTINO_PURGA_SCADUTI__ = async function() {
    const sb = window.supabaseClient;
    if (!sb) return;
    try {
      const soglia = new Date(Date.now() - 30*24*60*60*1000).toISOString();
      await sb.from('cestino').delete().lt('eliminato_il', soglia);
    } catch(e) { warn('purga cestino', e); }
  };

  // Genera un UUID v4 valido per Supabase (colonne di tipo uuid)
  function newId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  // Pulisce un oggetto row rimuovendo solo i valori `undefined` (non null)
  function cleanRow(row) {
    const r = {};
    Object.entries(row).forEach(([k, v]) => { if (v !== undefined) r[k] = v; });
    return r;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  WRITE — scrive una tabella su Supabase
  //
  //  Strategia ID per tabella:
  //  - studenti: ID intero auto-increment → per NUOVI record, rimuoviamo l'ID client
  //              e lasciamo generare a Supabase
  //  - tutte le altre (docenti, corsi, lezioni, quote, spese, brani): ID text
  //              assegnato dall'app → MANTENIAMO sempre l'ID; per nuovi record
  //              con ID placeholder (corto, tipo 'c3'), generiamo un vero ID univoco
  // ═══════════════════════════════════════════════════════════════════════════
  // Se Supabase segnala che una colonna non esiste nello schema (PGRST204,
  // "Could not find the 'X' column..."), la rimuove dalla row e restituisce true
  // per permettere un retry — evita che UNA colonna mancante blocchi l'intera riga.
  function stripMissingColumn(row, errorMessage) {
    const m = /Could not find the '([^']+)' column/i.exec(errorMessage || '');
    if (!m || !(m[1] in row)) return null;
    const col = m[1];
    delete row[col];
    return col;
  }

  async function writeTable(table, changes, adapter) {
    const sb = window.supabaseClient;
    if (!sb) return;

    // Per record già esistenti in Supabase: UPDATE diretto
    for (const item of changes.updated) {
      try {
        const row = cleanRow(adapter(item));
        if (table === 'lezioni' && ('contact_name' in row || 'phone' in row)) {
          log(`[DEBUG contatto] UPDATE lezioni [${item.id}] → contact_name="${row.contact_name}" phone="${row.phone}"`);
        }
        let { error } = await sb.from(table).update(row).eq('id', item.id);
        if (error) {
          const missingCol = stripMissingColumn(row, error.message);
          if (missingCol) {
            fail(`UPDATE ${table} [${item.id}]: colonna '${missingCol}' mancante sul DB — riprovo senza (AGGIUNGERE LA COLONNA!):`, error.message);
            ({ error } = await sb.from(table).update(row).eq('id', item.id));
          }
        }
        if (error) fail(`UPDATE ${table} [${item.id}]:`, error.message, '| row:', row);
        else {
          log(`✎ ${table}`, item.id);
          window.__FM_RECENTLY_WRITTEN__ = window.__FM_RECENTLY_WRITTEN__ || new Map();
          window.__FM_RECENTLY_WRITTEN__.set(`${table}:${item.id}`, Date.now());
        }
      } catch(e) { fail('update error', table, e); }
    }

    // Per nuovi record: INSERT con ID corretto
    for (const item of changes.added) {
      try {
        const row = cleanRow(adapter(item));
        if (table === 'lezioni' && ('contact_name' in row || 'phone' in row)) {
          log(`[DEBUG contatto] INSERT lezioni [${item.id}] → contact_name="${row.contact_name}" phone="${row.phone}"`);
        }
        if (table === 'studenti') {
          // studenti: ID intero auto-increment → Supabase lo genera
          delete row.id;
        } else {
          // Tutte le altre tabelle: ID text assegnato dall'app
          // Se l'ID non è un UUID valido, generiamo uno nuovo
          const isValidUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(row.id || ''));
          if (!row.id || !isValidUUID) row.id = newId();
        }
        let { error } = await sb.from(table).insert(row);
        if (error) {
          const missingCol = stripMissingColumn(row, error.message);
          if (missingCol) {
            fail(`INSERT ${table}: colonna '${missingCol}' mancante sul DB — riprovo senza (AGGIUNGERE LA COLONNA!):`, error.message);
            ({ error } = await sb.from(table).insert(row));
          }
        }
        if (error) {
          // Se duplicate key (record già esiste): proviamo upsert
          if (error.code === '23505') {
            const { error: e2 } = await sb.from(table).upsert(row);
            if (e2) fail(`UPSERT fallback ${table}:`, e2.message);
            else {
              log(`✚ (upsert) ${table}`, row.id || '(auto)');
              window.__FM_RECENTLY_WRITTEN__ = window.__FM_RECENTLY_WRITTEN__ || new Map();
              window.__FM_RECENTLY_WRITTEN__.set(`${table}:${row.id}`, Date.now());
            }
          } else {
            fail(`INSERT ${table}:`, error.message, '| row:', row);
          }
        } else {
          log(`✚ ${table}`, row.id || '(auto)');
          window.__FM_RECENTLY_WRITTEN__ = window.__FM_RECENTLY_WRITTEN__ || new Map();
          window.__FM_RECENTLY_WRITTEN__.set(`${table}:${row.id}`, Date.now());
        }
      } catch(e) { fail('upsert error', table, e); }
    }

    for (const item of changes.deleted) {
      const id = item && item.id != null ? item.id : item;
      try {
        let dbRow = null;
        try { dbRow = cleanRow(adapter(item)); } catch(e) { dbRow = item; }
        const { error } = await cestinaEDelete(sb, table, id, dbRow);
        if (error) fail(`DELETE ${table} [${id}]:`, error.message);
        else log(`✕ ${table}`, id);
      } catch(e) { fail('delete error', table, e); }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  NOTIFICHE AUTOMATICHE — campanella (tabella `notifiche`) + push PWA
  //
  //  Ogni riga inserita in `notifiche` appare sulla campanella del destinatario
  //  e — se il destinatario ha la PWA installata con push attivo — genera anche
  //  una notifica push nativa (stessa infrastruttura già usata per recuperi/pagamenti).
  //  Rispetta il toggle "attivo" configurato in Impostazioni Notifiche (admin),
  //  se presente per il tipo (window.__FM_NOTIFICHE_CONFIG__).
  // ═══════════════════════════════════════════════════════════════════════════

  // Esposto su window così può essere richiamato anche dagli altri file dell'app
  // (es. RepertorioView, modal Modifica Lezione) per gli eventi che non passano
  // dal diff automatico di questo file.
  // ═══════════════════════════════════════════════════════════════════════════
  //  NUOVO ISCRITTO — controllo lezioni scadute senza allievo collegato
  //  Una lezione marcata "nuovo iscritto" viene calendarizzata PRIMA di inserire
  //  l'allievo in anagrafica. Se la data della lezione passa e nel frattempo
  //  nessuno ha ancora collegato/creato l'allievo (studente_id resta vuoto),
  //  avvisa l'amministratore una sola volta per lezione.
  // ═══════════════════════════════════════════════════════════════════════════
  async function checkNuoviIscrittiScaduti() {
    const sb = window.supabaseClient;
    if (!sb) return;
    try {
      const oggi = new Date().toISOString().split('T')[0];
      const { data, error } = await sb.from('lezioni').select('id,student,contact_name,phone,data,ora')
        .eq('nuovo_iscritto', true)
        .is('studente_id', null)
        .lt('data', oggi)
        .or('notificato_nuovo_iscritto.is.null,notificato_nuovo_iscritto.eq.false');
      if (error || !data || !data.length) return;
      for (const l of data) {
        const nomeProv = l.contact_name || l.student || 'un nuovo allievo';
        let dataFmt = l.data;
        try { dataFmt = new Date(l.data + 'T00:00:00').toLocaleDateString('it-IT', {day:'2-digit',month:'2-digit',year:'numeric'}); } catch(e) {}
        await window.FM_NOTIFY({
          tipo:      'nuovo_iscritto_scaduto',
          titolo:    '⚠️ Dati allievo mancanti',
          messaggio: `La prima lezione di ${nomeProv} (${dataFmt}${l.ora ? ' alle ' + l.ora.slice(0,5) : ''}) è passata ma l'allievo non è ancora stato inserito in anagrafica.` + (l.phone ? ` Recapito: ${l.phone}.` : ''),
          push: true,
          includeAdmin: true,
          meta: { lezioneId: l.id },
        });
        await sb.from('lezioni').update({ notificato_nuovo_iscritto: true }).eq('id', l.id);
      }
    } catch(e) { warn('checkNuoviIscrittiScaduti', e); }
  }

  window.FM_NOTIFY = async function(opts) {
    const sb = window.supabaseClient;
    if (!sb || !opts || !opts.tipo) return;
    const cfg = (window.__FM_NOTIFICHE_CONFIG__ || {})[opts.tipo];
    if (cfg && cfg.attivo === false) return; // rispetta il toggle admin, se configurato
    // Ruoli effettivamente abilitati per questo tipo (se l'admin ha configurato i destinatari
    // in Impostazioni Notifiche, altrimenti nessun filtro: si usano i destinatari passati alla chiamata)
    const ruoliAbilitati = (cfg && Array.isArray(cfg.destinatari)) ? cfg.destinatari : null;

    const now  = new Date().toISOString();
    const meta = opts.meta ? JSON.stringify(opts.meta) : null;
    const rows = [];
    const seen = new Set();
    const pushEnabled = opts.push !== false; // default true — solo i tipi che passano push:false lo disattivano
    const pushRow = (ruolo, id, nome) => {
      if (ruoliAbilitati && !ruoliAbilitati.includes(ruolo)) return; // ruolo escluso dall'admin → nessuna notifica
      const key = ruolo + ':' + (id != null ? 'id:' + id : 'nome:' + String(nome || '').toLowerCase());
      if (seen.has(key)) return;
      seen.add(key);
      rows.push({
        destinatario_ruolo: ruolo,
        destinatario_id:    id != null ? String(id) : null,
        destinatario_nome:  nome || null,
        tipo:               opts.tipo,
        titolo:             opts.titolo,
        messaggio:          opts.messaggio,
        letto:              false,
        push:               pushEnabled, // false = solo campanella, nessuna notifica push
        created_at:         now,
        meta:               meta,
      });
    };
    (opts.studentIds    || []).forEach(id   => { if (id != null) pushRow('allievo', id, null); });
    (opts.studentNames  || []).forEach(nome => { if (nome) pushRow('allievo', null, nome); });
    (opts.teacherIds    || []).forEach(id   => { if (id != null) pushRow('docente', id, null); });
    (opts.teacherNames  || []).forEach(nome => { if (nome) pushRow('docente', null, nome); });
    // Broadcast: notifica l'intero ruolo (nessun destinatario_id/nome → visibile a tutti quelli del ruolo)
    (opts.broadcastRoles || []).forEach(ruolo => pushRow(ruolo, null, null));
    if (opts.includeAdmin !== false) pushRow('admin', null, null);

    if (!rows.length) return;
    try {
      const { error } = await sb.from('notifiche').insert(rows);
      if (error) warn('FM_NOTIFY insert error:', error.message);
    } catch(e) { warn('FM_NOTIFY exception:', e && e.message); }
  };

  // Estrae allievo/i e docente destinatari di una lezione (gestisce sia
  // individuali — student/studentId/teacher — sia collettive — students[]/teacher).
  // Quando possibile risolve il NOME al vero ID (studenti/docenti) così il match a
  // valle (bell/tab notifiche) è per id e non per confronto testuale del nome,
  // che può differire tra profili.nome e studenti.nome/docenti.nome.
  // [FM-COLL-CONVOCATI] copia locale: fm_sync.js si carica PRIMA di app-core.js
  const _convIds = (l) => (l && Array.isArray(l.docentiConvocati)) ? l.docentiConvocati.map(String).filter(Boolean) : [];
  function _lezioneDestinatari(l, studentsList, docentiList) {
    let teacherIds = [], teacherNames = [];
    if (l.teacher) {
      const doc = (docentiList || []).find(d => (d.name || d.nome || '').toLowerCase().trim() === String(l.teacher).toLowerCase().trim());
      if (doc && doc.id != null) teacherIds = [doc.id]; else teacherNames = [l.teacher];
    }
    // [FM-COLL-CONVOCATI] i docenti convocati ricevono le stesse notifiche del docente principale
    if (Array.isArray(l.docentiConvocati)) {
      l.docentiConvocati.forEach(id => {
        if (id != null && id !== '' && !teacherIds.some(t => String(t) === String(id))) teacherIds.push(id);
      });
    }
    let studentIds = [], studentNames = [];
    if (Array.isArray(l.students) && l.students.length > 0) {
      l.students.forEach(s => {
        if (!s) return;
        if (s.id != null) { studentIds.push(s.id); return; }
        if (s.name) {
          const stu = (studentsList || []).find(st => (st.name || st.nome || '').toLowerCase().trim() === String(s.name).toLowerCase().trim());
          if (stu && stu.id != null) studentIds.push(stu.id); else studentNames.push(s.name);
        }
      });
    } else if (l.studentId != null) {
      studentIds = [l.studentId];
    } else if (l.student) {
      const stu = (studentsList || []).find(st => (st.name || st.nome || '').toLowerCase().trim() === String(l.student).toLowerCase().trim());
      if (stu && stu.id != null) studentIds = [stu.id]; else studentNames = [l.student];
    }
    return { teacherIds, teacherNames, studentIds, studentNames };
  }

  function _fmtDataOraLezione(l) {
    let d = l.date || l.data || '';
    if (d) { try { d = new Date(d + 'T00:00:00').toLocaleDateString('it-IT', { day:'2-digit', month:'2-digit' }); } catch(e) {} }
    return (d || '') + (l.hour ? ' ore ' + l.hour : '');
  }

  const ATTENDANCE_LABEL = {
    presente:    'Presente',
    assente:     'Assente',
    recuperata:  'Recuperata',
    in_recupero: 'In attesa di recupero',
    recupero:    'Lezione di recupero',
    non_recuperata: 'Non recuperata',
  };

  // Tipi di lezione con un proprio flusso di notifiche dedicato già esistente
  // (sala prove ha già le sue notifiche di richiesta/approvazione) → esclusi qui
  const LEZIONI_TIPI_ESCLUSI = new Set(['sala_prove']);

  async function notifyLezioniChanges(d, prevMap, studentsList, docentiList) {
    if (!d) return;

    for (const l of d.added) {
      if (LEZIONI_TIPI_ESCLUSI.has(l.tipo)) continue;
      const { teacherIds, teacherNames, studentIds, studentNames } = _lezioneDestinatari(l, studentsList, docentiList);
      if (!teacherIds.length && !teacherNames.length && !studentIds.length && !studentNames.length) continue;
      const nomeCorso = l.courseName || l.instrument || 'Lezione';
      await window.FM_NOTIFY({
        tipo:      'lezione_creata',
        titolo:    '📅 Nuova lezione in calendario',
        messaggio: nomeCorso + ' — ' + _fmtDataOraLezione(l) + (l.teacher ? ' con ' + l.teacher : ''),
        studentIds, studentNames, teacherIds, teacherNames,
        push: false, // solo campanella, nessuna notifica push (richiesta esplicita)
        meta: { lezioneId: l.id },
      });
    }

    for (const item of d.deleted) {
      const id = item && item.id != null ? item.id : item;
      const l = (prevMap && prevMap.get(String(id))) || item;
      if (!l || LEZIONI_TIPI_ESCLUSI.has(l.tipo)) continue;
      const { teacherIds, teacherNames, studentIds, studentNames } = _lezioneDestinatari(l, studentsList, docentiList);
      if (!teacherIds.length && !teacherNames.length && !studentIds.length && !studentNames.length) continue;
      const nomeCorso = l.courseName || l.instrument || 'Lezione';
      await window.FM_NOTIFY({
        tipo:      'lezione_eliminata',
        titolo:    '🗑️ Lezione eliminata',
        messaggio: nomeCorso + ' — ' + _fmtDataOraLezione(l) + (l.teacher ? ' con ' + l.teacher : ''),
        studentIds, studentNames, teacherIds, teacherNames,
        push: false, // solo campanella, nessuna notifica push
        meta: { lezioneId: id },
      });
    }

    for (const l of d.updated) {
      if (LEZIONI_TIPI_ESCLUSI.has(l.tipo)) continue;
      const prevL  = prevMap.get(String(l.id));
      // [FM-COLL-CONVOCATI] docente convocato in una lezione già esistente → notifica solo ai nuovi convocati
      {
        const prevConv = new Set(_convIds(prevL));
        const nuoviConv = _convIds(l).filter(id => !prevConv.has(id));
        if (nuoviConv.length) {
          const nomeCorsoC = l.courseName || l.instrument || 'Lezione';
          await window.FM_NOTIFY({
            tipo:      'lezione_creata',
            titolo:    '📅 Convocazione a lezione collettiva',
            messaggio: nomeCorsoC + ' — ' + _fmtDataOraLezione(l) + (l.teacher ? ' con ' + l.teacher : ''),
            teacherIds: nuoviConv,
            push: false,
            meta: { lezioneId: l.id },
          });
        }
      }
      const attNew = l.attendance || '';
      const attOld = (prevL && prevL.attendance) || '';
      if (!attNew || attNew === attOld) continue; // nessuna variazione di presenza reale
      const { teacherIds, teacherNames, studentIds, studentNames } = _lezioneDestinatari(l, studentsList, docentiList);
      if (!teacherIds.length && !teacherNames.length && !studentIds.length && !studentNames.length) continue;
      const nomeCorso = l.courseName || l.instrument || 'Lezione';
      const label = ATTENDANCE_LABEL[attNew] || attNew;
      await window.FM_NOTIFY({
        tipo:      'presenza_variata',
        titolo:    '✔️ Presenza registrata',
        messaggio: nomeCorso + ' — ' + _fmtDataOraLezione(l) + ': ' + label,
        studentIds, studentNames, teacherIds, teacherNames,
        push: false, // solo campanella, nessuna notifica push
        meta: { lezioneId: l.id, attendance: attNew },
      });
    }
  }

  async function notifyConcertiChanges(d) {
    if (!d) return;
    for (const c of d.added) {
      const studentIds   = (c.partecipanti || []).map(p => p && p.studentId).filter(v => v != null);
      const studentNames = (c.partecipanti || []).map(p => p && p.studentName).filter(Boolean);
      let dataFmt = c.data || '';
      try { if (dataFmt) dataFmt = new Date(dataFmt + 'T00:00:00').toLocaleDateString('it-IT', { day:'2-digit', month:'2-digit', year:'numeric' }); } catch(e) {}
      await window.FM_NOTIFY({
        tipo:      'concerto_evento',
        titolo:    '🎤 Nuovo evento: ' + (c.titolo || 'Concerto'),
        messaggio: (dataFmt || '') + (c.luogo ? ' — ' + c.luogo : ''),
        studentIds, studentNames,
        broadcastRoles: ['docente'], // tutti i docenti vengono informati dei nuovi eventi
        push: false, // solo campanella, nessuna notifica push
        meta: { concertoId: c.id },
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  SYNC — confronta _prev con lo stato corrente e scrive le differenze
  // ═══════════════════════════════════════════════════════════════════════════
  async function syncState(state) {
    if (!_ready) { warn('Sync non ancora attivo — salto'); return; }

    // NOTA: le lezioni NON sono in questo MAP — vengono scritte direttamente
    // dall'app (handleEdit, handleAttendance, safeInsertRecurringLesson, ecc.)
    // Includerle qui causerebbe scritture duplicate e falsi "~151 modifiche" ad ogni sync.
    const MAP = [
      ['studenti', 'students', toDB.studenti],
      ['docenti',  'docenti',  toDB.docenti ],
      ['corsi',    'courses',  toDB.corsi   ],
      ['lezioni',  'lessons',  toDB.lezioni ],  // ← ri-aggiunto: handleAdd non scrive direttamente
      ['quote',    'entrate',  toDB.quote   ],
      ['spese',    'spese',    toDB.spese   ],
      // brani: gestiti direttamente da RepertorioView (no double-insert)
     ['concerti', 'concerti', toDB.concerti],
      ['allegati', 'allegati', toDB.allegati],
      ['prenotazioni_sala', 'prenotazioni_sala', toDB.prenotazioni_sala],
    ];

    // Snapshot pre-scrittura di prev.lessons: serve a notifyLezioniChanges per
    // recuperare i dati di una lezione eliminata e il vecchio valore di "attendance"
    const prevLezioniMap = new Map((_prev.lessons || []).map(l => [String(l.id), l]));
    const diffsByKey = {};

    let totalChanges = 0;
    const tasks = MAP.map(([table, key, adapter]) => {
      if (!state[key] || _prev[key] === undefined) return Promise.resolve();
      const d = diff(_prev[key], state[key]);
      diffsByKey[key] = d;
      const n = d.added.length + d.updated.length + d.deleted.length;
      if (n === 0) return Promise.resolve();
      totalChanges += n;
      log(`Sync ${table}: +${d.added.length} ~${d.updated.length} -${d.deleted.length}`);
      return writeTable(table, d, adapter);
    });

    await Promise.all(tasks);

    // ── Notifiche automatiche (campanella + push PWA) ────────────────────────
    try {
      if (diffsByKey.lessons)  await notifyLezioniChanges(diffsByKey.lessons, prevLezioniMap, state.students, state.docenti);
      if (diffsByKey.concerti) await notifyConcertiChanges(diffsByKey.concerti);
    } catch(e) { warn('Errore notifiche automatiche:', e && e.message); }

    if (totalChanges > 0) {
      // Aggiorna snapshot
      _prev = {
        students: state.students ? [...state.students] : _prev.students,
        docenti:  state.docenti  ? [...state.docenti]  : _prev.docenti,
        courses:  state.courses  ? [...state.courses]  : _prev.courses,
        lessons:  state.lessons  ? [...state.lessons]  : _prev.lessons,
        entrate:  state.entrate  ? [...state.entrate]  : _prev.entrate,
        spese:    state.spese    ? [...state.spese]    : _prev.spese,
        brani:    state.brani    ? [...state.brani]    : _prev.brani,
        concerti: state.concerti ? [...state.concerti] : _prev.concerti,
        allegati: state.allegati ? [...state.allegati] : _prev.allegati,
        prenotazioni_sala: state.prenotazioni_sala ? [...state.prenotazioni_sala] : _prev.prenotazioni_sala,
      };
      log(`Sync completato (${totalChanges} modifiche) [lezioni scritte direttamente dall'app]`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  LOAD ALL — carica tutti i dati da Supabase
  //  PER LE LEZIONI: solo ultimi 60 giorni + future (non tutto il DB storico)
  //  Le lezioni più vecchie rimangono in memoria dal caricamento iniziale
  // ═══════════════════════════════════════════════════════════════════════════
  async function loadAllOnce() {
    const sb = window.supabaseClient;
    if (!sb) return null;
    log('Caricamento da Supabase...');
    try {
      // Soglia: 60 giorni fa (abbastanza per calendario mensile + recuperi)
      const oggi = new Date();
      const soglia60g = new Date(oggi);
      soglia60g.setDate(soglia60g.getDate() - 60);
      const sogliaISO = soglia60g.toISOString().split('T')[0];

      // [FM-LEZIONI-UTENTE] Memorizza con QUALE utente autenticato è stata caricata la
      // base delle lezioni. Il boot avviene spesso PRIMA del login (pagina di login
      // aperta = utente anonimo): con le policy RLS l'anonimo non legge le lezioni, quindi
      // la base resta vuota. __FM_FORCE_REFRESH__ (app-root.js) confronta questo valore
      // con l'utente attuale e, se diverso, ricarica TUTTE le lezioni della finestra
      // invece del solo "oggi + ultime 24h" — altrimenti l'allievo vedeva solo la
      // lezione di oggi e quelle modificate di recente.
      try {
        const { data: { session: _sessBoot } } = await sb.auth.getSession();
        window.__FM_LESSONS_AUTH_UID__ = (_sessBoot && _sessBoot.user && _sessBoot.user.id) || 'anon';
      } catch(e) { window.__FM_LESSONS_AUTH_UID__ = 'anon'; }
      window.__FM_LESSONS_SOGLIA_GIORNI__ = 60;

      const [
        { data: sS, error: e1 }, { data: sD, error: e2 }, { data: sC, error: e3 },
        { data: sL, error: e4 }, { data: sB, error: e5 },
        { data: sP, error: e6 }, { data: sQ, error: e7 },
        { data: sEV, error: e8 }, { data: sAL, error: e9 },
        { data: sCFG, error: e11 },
        { data: sSALA, error: e10 },
        { data: sANNI, error: e12 },
        { data: sISCR, error: e13 },
        { data: sCP, error: e14 },
        { data: sGR, error: e15 },
      ] = await Promise.all([
        fetchAllRows('studenti', q => q.order('nome')),
        sb.from('docenti').select('*').order('nome'),
        sb.from('corsi').select('*, corsi_docenti(docente_id)').order('nome'),
        // Lezioni: solo ultimi 60 giorni + future (non lo storico completo)
        fetchAllRows('lezioni', q => q.gte('data', sogliaISO).order('data', { ascending: false })),
        fetchAllRows('brani', q => q.order('titolo')),
        fetchAllRows('spese', q => q.order('data', { ascending: false })),
        fetchAllRows('quote', q => q.order('anno').order('mese')),
        sb.from('concerti').select('*').order('data', { ascending: false }),
        fetchAllRows('allegati', q => q.order('created_at', { ascending: false })),
        sb.from('sito_config').select('*'),
        sb.from('prenotazioni_sala').select('*').order('data').order('ora_inizio'),
        sb.from('anni_scolastici').select('*').order('anno_inizio', { ascending: false }),
        sb.from('iscrizioni_anno').select('*'),
        sb.from('concerti_partecipanti').select('*'),
        sb.from('gruppi_collettivi').select('*'),
      ]);

      // Log errori — TUTTE le 15 query, non solo un sottoinsieme (prima mancavano
      // sito_config, anni_scolastici, iscrizioni_anno, concerti_partecipanti,
      // gruppi_collettivi: se una di queste falliva per un problema di rete
      // transitorio al primo caricamento pagina, l'errore passava inosservato e
      // la sezione risultava vuota finché l'utente non premeva "Aggiorna dati".
      const erroriQuery = [
        ['studenti',e1],['docenti',e2],['corsi',e3],['lezioni',e4],
        ['brani',e5],['spese',e6],['quote',e7],['concerti',e8],['allegati',e9],
        ['sito_config',e11],['prenotazioni_sala',e10],['anni_scolastici',e12],
        ['iscrizioni_anno',e13],['concerti_partecipanti',e14],['gruppi_collettivi',e15],
      ];
      let hasErrors = false;
      erroriQuery.forEach(([t,e]) => {
        if (e) { fail(`Errore lettura ${t}:`, e.message); hasErrors = true; }
      });

      // [FM-LEZIONI-ANNO-ATTIVO] La query iniziale copre solo gli ultimi 60 giorni: le lezioni dei mesi
      // precedenti dell'anno scolastico ATTIVO (es. settembre, a dicembre) restavano fuori e non
      // comparivano in Docenti → Compensi (né in altre viste) finché non si passava dal Calendario.
      // Allineato a __FM_FORCE_REFRESH__ (app-root.js), che include già l'anno attivo dal 1° settembre.
      let lezioniBoot = sL || [];
      try {
        const _annoAttBoot = (sANNI || []).find(r => r.attivo === true);
        if (_annoAttBoot && _annoAttBoot.anno_inizio && !e4) {
          const _inizioAnnoBoot = `${_annoAttBoot.anno_inizio}-09-01`;
          if (_inizioAnnoBoot < sogliaISO) {
            const { data: _extraL, error: _eExtra } = await fetchAllRows('lezioni', q => q
              .gte('data', _inizioAnnoBoot).lt('data', sogliaISO).order('data', { ascending: false }));
            if (_eExtra) { warn('lezioni anno attivo (mesi precedenti):', _eExtra.message); }
            else {
              const _idsBoot = new Set(lezioniBoot.map(r => r.id));
              lezioniBoot = [...lezioniBoot, ..._extraL.filter(r => !_idsBoot.has(r.id))];
              log(`Lezioni anno attivo ${_annoAttBoot.anno_inizio}/${Number(_annoAttBoot.anno_inizio) + 1} (dal 1° settembre): +${_extraL.length}`);
            }
          }
        }
      } catch(e) { warn('lezioni anno attivo (mesi precedenti):', e); }

      // Converti array di righe sito_config in oggetto config
      const configFromDB = {};
      (sCFG || []).forEach(r => {
        try { configFromDB[r.chiave] = JSON.parse(r.valore); }
        catch(e) { configFromDB[r.chiave] = r.valore; }
      });
      // dashboardPanels from sito_config
      const dashboardPanelsDB = configFromDB.dashboardPanels && typeof configFromDB.dashboardPanels === 'object' ? configFromDB.dashboardPanels : null;
      if (dashboardPanelsDB) delete configFromDB.dashboardPanels;
      // Remove legacy anniScolastici from sito_config if present (now stored in anni_scolastici table)
      if (configFromDB.anniScolastici) delete configFromDB.anniScolastici;

      // Adatta righe anni_scolastici → formato app
      const anniScolasticiDB = (sANNI||[]).map(r => ({
        id:         r.id,
        label:      r.label,
        annoInizio: r.anno_inizio,
        annoFine:   r.anno_fine || (r.anno_inizio+1),
        mesiAttivi: Array.isArray(r.mesi_attivi) ? r.mesi_attivi : [0,1,2,3,4,8,9,10,11],
        dataFineAnno: r.data_fine_anno || null,
        attivo:     r.attivo || false,
        stato:      r.stato,
        note:       r.note || '',
      }));
      log('Anni scolastici DB: ' + anniScolasticiDB.length + ' — ' + anniScolasticiDB.map(a=>a.label+'('+a.stato+')').join(', '));

      // annoInizioAttivo: usa l'anno con attivo=true come fonte di verità
      // (coerente con la stessa logica in app-root.js __FM_FORCE_REFRESH__)
      const annoAttivoFromDB = (sANNI||[]).find(r => r.attivo === true);
      if (annoAttivoFromDB) {
        configFromDB.annoInizioAttivo = annoAttivoFromDB.anno_inizio;
      } else if (configFromDB.annoInizioAttivo) {
        configFromDB.annoInizioAttivo = parseInt(configFromDB.annoInizioAttivo) || configFromDB.annoInizioAttivo;
      }

      // Mappa concerto_id → lista partecipanti (da tabella relazionale concerti_partecipanti)
      const partecipantiMap = {};
      (sCP || []).forEach(p => {
        const cid = String(p.concerto_id);
        if (!partecipantiMap[cid]) partecipantiMap[cid] = [];
        partecipantiMap[cid].push({ studentId: p.studente_id, studentName: p.studente_nome||'', brani: p.brani||[] });
      });

      // Iscrizioni per anno scolastico (chi è iscritto, a che corso, con che docente)
      const iscrizioniAnnoDB = (sISCR || []).map(r => ({
        id: r.id, studentId: r.studente_id, annoInizio: r.anno_inizio,
        corsoId: r.corso_id||'', corsoNome: r.corso_nome||'',
        docenteId: r.docente_id||'', docenteNome: r.docente_nome||'',
        dataIscrizione: r.data_iscrizione||'', note: r.note||'',
      }));

      // Gruppi collettivi: sottogruppi fissi di allievi all'interno di un corso collettivo
      const gruppiDB = (sGR || []).map(r => ({
        id:         r.id,
        corsoId:    r.corso_id || '',
        nome:       r.nome || '',
        docenteId:  r.docente_id || '',
        giorno:     r.giorno || '',
        ora:        r.ora || '',
        room:       r.room || '',
        note:       r.note || '',   // [FM-GRUPPI-NOTE]
        annoInizio: r.anno_inizio != null ? r.anno_inizio : null,
        allievi:    Array.isArray(r.allievi) ? r.allievi : (() => { try { return JSON.parse(r.allievi||'[]'); } catch(e){ return []; } })(),
      }));

      // Utenti (profili) e Manuali & Libri (biblioteca): usati SOLO dalla ricerca
      // globale. Query separate dal blocco sopra e NON soggette a retry: 'profili'
      // può essere ristretto via RLS per ruoli non-admin — in quel caso restituisce
      // semplicemente un array vuoto, senza bloccare il boot per tutti gli altri.
      const [{ data: sUT }, { data: sBIB }] = await Promise.all([
        sb.from('profili').select('*').order('nome').then(r=>r, ()=>({data:[]})),
        sb.from('biblioteca').select('*').order('titolo').then(r=>r, ()=>({data:[]})),
      ]);

      const data = {
        config: Object.keys(configFromDB).length > 0 ? configFromDB : null,
        anniScolastici: anniScolasticiDB, // sempre passato, anche se []
        iscrizioniAnno: iscrizioniAnnoDB, // sempre passato, anche se []
        gruppi: gruppiDB, // sempre passato, anche se []
        dashboardPanels: dashboardPanelsDB,
        students: (sS || []).map(adaptStudente),
        docenti:  (sD || []).map(adaptDocente),
        courses:  (sC || []).map(adaptCorso),
        lessons:  dedupeById((lezioniBoot || []).map(r => adaptLezione(r, sAL || []))),
        brani:    (sB || []).map(adaptBrano),
        spese:    (sP || []).map(adaptSpesa),
        entrate:  (sQ || []).map(adaptQuota),
        concerti: (sEV || []).map(r => adaptConcerto(r, partecipantiMap)),
        allegati: (sAL || []).map(r => ({
          id: r.id,
          lezioneId: r.lezione_id || null,
          allievoId: r.allievo_id || null,
          allievoNome: r.allievo_nome || null,
          corso: r.corso || null,
          descrizione: r.descrizione || null,
          fileUrl: r.file_url || null,
          fileName: r.file_name || null,
          fileType: r.file_type || null,
          createdAt: r.created_at || null,
        })),
        prenotazioni_sala: (sSALA || []).map(adaptPrenotazioneSala),
        utenti: (sUT || []).map(r => ({
          id: r.id, nome: r.nome || '', email: r.email || '', ruolo: r.ruolo || '',
          stato: r.stato || 'attivo', docenteId: r.docente_id||null, allievoId: r.allievo_id||null,
        })),
        manuali: (sBIB || []).map(r => ({
          id: r.id, titolo: r.titolo || '', corso: r.corso || '', categoria: r.categoria || '',
          fileUrl: r.file_url || null, fileName: r.file_name || null, createdAt: r.created_at || null,
        })),
      };

      log('Caricati →',
        `studenti:${data.students.length}`,
        `docenti:${data.docenti.length}`,
        `corsi:${data.courses.length}`,
        `lezioni:${data.lessons.length}`,
        `utenti:${data.utenti.length}`,
        `manuali:${data.manuali.length}`
      );
      data._hasErrors = hasErrors;
      return data;
    } catch(e) { fail('loadAllOnce fallito:', e); return null; }
  }

  // Wrapper con retry automatico: se una o più query del caricamento iniziale
  // falliscono (es. un hiccup di rete proprio all'apertura della pagina — il
  // momento più delicato, con 15 richieste lanciate in parallelo), ritenta fino
  // a 3 volte con attesa crescente, invece di mostrare dati incompleti finché
  // l'utente non preme manualmente "Aggiorna dati".
  async function loadAll() {
    const TENTATIVI = 3;
    let risultato = null;
    for (let i = 0; i < TENTATIVI; i++) {
      risultato = await loadAllOnce();
      if (risultato && !risultato._hasErrors) return risultato;
      if (i < TENTATIVI - 1) {
        warn(`Caricamento incompleto (tentativo ${i+1}/${TENTATIVI}), ritento tra ${(i+1)*1000}ms…`);
        await new Promise(r => setTimeout(r, (i+1) * 1000));
      }
    }
    if (risultato && risultato._hasErrors) {
      warn('Caricamento completato con alcuni errori dopo ' + TENTATIVI + ' tentativi — vedi i log sopra.');
    }
    return risultato;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  REALTIME
  // ═══════════════════════════════════════════════════════════════════════════
  function subscribeRealtime() {
    const sb = window.supabaseClient;
    if (!sb || typeof sb.channel !== 'function') return;

    const cfg = [
      { t: 'studenti', k: 'students', o: 'nome',  a: adaptStudente },
      { t: 'docenti',  k: 'docenti',  o: 'nome',  a: adaptDocente  },
      { t: 'corsi',    k: 'courses',  o: 'nome',  a: adaptCorso    },
      { t: 'lezioni',  k: 'lessons',  o: 'data',  a: (r) => adaptLezione(r, [])  },
  { t: 'allegati', k: 'allegati', o: 'created_at', a: r => ({ id:r.id, lezioneId:r.lezione_id||null, allievoNome:r.allievo_nome||null, corso:r.corso||null, descrizione:r.descrizione||null, fileUrl:r.file_url||null, fileName:r.file_name||null, fileType:r.file_type||null, createdAt:r.created_at||null }) },
      { t: 'quote',    k: 'entrate',  o: 'mese',  a: adaptQuota    },
      { t: 'spese',    k: 'spese',    o: 'data',  a: adaptSpesa    },
      { t: 'brani',    k: 'brani',    o: 'titolo', a: adaptBrano    },
      { t: 'concerti', k: 'concerti', o: 'data',   a: adaptConcerto },
      { t: 'prenotazioni_sala', k: 'prenotazioni_sala', o: 'data', a: adaptPrenotazioneSala },
    ];

    // Unisce alla lista appena letta da Supabase eventuali record presenti SOLO nello
    // stato React ancora in attesa di sync (non salvati/non ancora confermati) — senza
    // questo, un evento realtime scatenato dalla modifica di UN ALTRO utente/tab può
    // sovrascrivere per intero lo stato locale e cancellare un record appena creato in
    // questa scheda ma non ancora scritto su Supabase (bug globale: allievi, docenti,
    // corsi, brani, concerti, ecc. — non solo lezioni).
    function proteggiPendenti(k, freshList) {
      const pending = _pendingState && _pendingState[k];
      if (!pending || !pending.length) return freshList;
      const freshIds = new Set(freshList.map(r => String(r.id)));
      const daPreservare = pending.filter(p => p && p.id != null && !freshIds.has(String(p.id)));
      return daPreservare.length ? [...freshList, ...daPreservare] : freshList;
    }

    // [FM-DISKIO] Debounce + coalescing per tabella: una raffica di eventi (es. generazione di molte
    // lezioni ricorrenti) produce UNA sola rilettura invece di una per evento; se arriva un evento
    // mentre la rilettura è in corso, ne parte al massimo un'altra subito dopo. Attesa massima 5 s.
    const _rtState = {};
    function scheduleRealtime(t, fn, delay) {
      const st = _rtState[t] || (_rtState[t] = { timer: null, running: false, pending: false, first: 0 });
      const go = async () => {
        st.timer = null; st.first = 0;
        if (st.running) { st.pending = true; return; }
        st.running = true;
        try { await fn(); } catch (e) { warn('realtime', t, e); }
        st.running = false;
        if (st.pending) { st.pending = false; st.timer = setTimeout(go, delay); }
      };
      const now = Date.now();
      if (!st.first) st.first = now;
      if (st.timer) clearTimeout(st.timer);
      const wait = (now - st.first >= 5000) ? 0 : delay;
      st.timer = setTimeout(go, wait);
    }

    cfg.forEach(({ t, k, o, a }) => {
      try {
        sb.channel(`fm4:${t}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: t }, () => scheduleRealtime(t, async () => {
            // Per 'lezioni': carica solo oggi + ultime modifiche (non tutto il DB)
            if (t === 'lezioni') {
              const todayISO = new Date().toISOString().split('T')[0];
              const recentThreshold = new Date(Date.now() - 5 * 60 * 1000).toISOString();
              const [{ data: dToday }, { data: dRecent }] = await Promise.all([
                fetchAllRows('lezioni', q => q.eq('data', todayISO)),
                fetchAllRows('lezioni', q => q.gt('updated_at', recentThreshold).neq('data', todayISO)),
              ]);
              const allFetched = [...(dToday||[]), ...(dRecent||[])];
              // Guard: se una lezione è stata scritta LOCALMENTE negli ultimi secondi, non fidarsi
              // di questo re-fetch per quella riga — potrebbe essere una lettura leggermente in
              // anticipo rispetto alla scrittura appena avvenuta (causa nota di dati "svuotati"
              // subito dopo il salvataggio, es. contact_name/phone delle lezioni di prova).
              const recentWrites = window.__FM_RECENTLY_WRITTEN__;
              const now = Date.now();
              const freshFetched = allFetched.filter(r => {
                const t0 = recentWrites && recentWrites.get(`${t}:${r.id}`);
                return !(t0 && (now - t0) < 4000);
              });
              const fetchedIds = new Set(freshFetched.map(r => String(r.id)));
              const existing = (_prev[k] || []).filter(l => !fetchedIds.has(String(l.id)));
              const adapted = proteggiPendenti(k, dedupeById([...existing, ...freshFetched.map(r => adaptLezione(r, []))]));
              _prev[k] = adapted;
              if (window.__FM_RELOAD__) window.__FM_RELOAD__({ [k]: adapted });
              return;
            }
            // Per le altre tabelle: carica tutto (sono tabelle piccole)
            const asc = (t !== 'spese');
            // Per corsi: include il join con corsi_docenti per preservare l'assegnazione docenti
            const selectStr = t === 'corsi' ? '*, corsi_docenti(docente_id)' : '*';
            const { data, error } = await fetchAllRows(t, q => q.order(o, { ascending: asc }), selectStr);
            if (error) { warn('realtime', t, error.message); return; }
            // Stessa protezione già usata per le lezioni: esclude righe scritte da NOI
            // negli ultimissimi secondi (possibile lettura racy) mantenendo la versione
            // locale, poi reintegra eventuali record ancora solo in stato React pendente.
            const recentWrites = window.__FM_RECENTLY_WRITTEN__;
            const now = Date.now();
            const freshFetched = (data || []).filter(r => {
              const t0 = recentWrites && recentWrites.get(`${t}:${r.id}`);
              return !(t0 && (now - t0) < 4000);
            });
            const fetchedIds = new Set(freshFetched.map(r => String(r.id)));
            const existingRecenti = (_prev[k] || []).filter(item => {
              const t0 = recentWrites && recentWrites.get(`${t}:${item.id}`);
              return t0 && (now - t0) < 4000 && !fetchedIds.has(String(item.id));
            });
            const adapted = proteggiPendenti(k, [...freshFetched.map(a), ...existingRecenti]);
            _prev[k] = adapted;
            if (window.__FM_RELOAD__) window.__FM_RELOAD__({ [k]: adapted });
          }, t === 'lezioni' ? 800 : 1500))
          .subscribe();
      } catch(e) { warn('subscribe error', t, e); }
    });

    log('Realtime attivo');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  HOOK __FM_ON_STATE__ — chiamato da React ad ogni cambio di stato
  // ═══════════════════════════════════════════════════════════════════════════
  let _pendingState = null;
  window.__FM_ON_STATE__ = function(state) {
    if (!_ready) return;
    clearTimeout(_timer);
    _pendingState = state;
    _timer = setTimeout(() => { _pendingState = null; syncState(state); }, DEBOUNCE);
  };

  // Invia SUBITO una scrittura debounced ancora in attesa, invece di perderla.
  // CRITICO: senza questo, qualunque reload (manuale o automatico, es. dopo un deploy)
  // che avvenga entro la finestra di DEBOUNCE da una modifica cancellava il timer
  // (vedi 'beforeunload' più sotto) SENZA MAI scrivere su Supabase — il record
  // appariva creato/modificato in UI ma non veniva mai davvero salvato: al refresh
  // successivo semplicemente non c'era, dando l'impressione di una "cancellazione".
  window.__FM_FLUSH__ = async function() {
    if (!_timer || !_pendingState) return;
    clearTimeout(_timer);
    const state = _pendingState;
    _pendingState = null;
    _timer = null;
    try { await syncState(state); } catch(e) { warn('flush', e); }
  };

  // Esposto ai moduli app-*.js per aggiornare _prev dopo un caricamento/reload diretto da Supabase
  // (es. window.__FM_FORCE_REFRESH__, window.__FM_LOAD_LEZIONI_ANNO__).
  // IMPORTANTE: senza questo, __FM_FORCE_REFRESH__ aggiorna lo stato React ma NON la
  // baseline _prev usata dal diff-sync — al giro successivo, ogni entità ricaricata
  // (es. corsi) verrebbe vista come "nuova" rispetto alla vecchia _prev, causando un
  // INSERT duplicato su un record già esistente → 409 Conflict su Supabase.
  //
  // ATTENZIONE — _prev deve restare SEMPRE nello stesso formato "React" (camelCase)
  // di state[key]: diff() confronta le due cose con un JSON.stringify diretto, senza
  // normalizzare i nomi dei campi. Se qui si converte in formato database (snake_case,
  // come faceva la versione precedente tramite toDB.*), OGNI record risulta per sempre
  // "diverso" — anche se identico — e viene riscritto per intero al giro di sync
  // successivo, usando il valore (a volte incompleto) presente in quel momento nello
  // stato React. È la causa esatta di cancellazioni di massa apparentemente casuali
  // (es. contact_name/phone delle lezioni azzerati dopo aver eliminato un allegato).
  window.__FM_UPDATE_PREV__ = function(data) {
    ['students','docenti','courses','lessons','entrate','spese','concerti','allegati','prenotazioni_sala'].forEach(key => {
      if (data[key] !== undefined && data[key] !== null) {
        _prev[key] = [...data[key]];
      }
    });
  };

  // Esposto alle view (Allievi/Corsi/Docenti/Impostazioni): carica SOLO le lezioni
  // dell'anno scolastico indicato (1 set annoInizio → 31 ago annoInizio+1) e SOSTITUISCE
  // per intero lo stato React `lessons`, così calendario/registro mostrano solo quell'anno.
  // Resetta anche _prev.lessons alla stessa selezione: senza questo, il prossimo giro di
  // syncState() vedrebbe tutte le lezioni fuori range come "cancellate" e le eliminerebbe
  // davvero da Supabase — vedi window.__FM_UPDATE_PREV__ sopra, stesso principio.
  window.__FM_LOAD_LEZIONI_ANNO__ = async function(annoInizio) {
    const sb = window.supabaseClient;
    if (!sb || annoInizio == null) return null;
    try {
      const dataInizio = `${annoInizio}-09-01`;
      const dataFine   = `${Number(annoInizio) + 1}-08-31`;
      const { data, error } = await fetchAllRows('lezioni', q => q
        .gte('data', dataInizio).lte('data', dataFine)
        .order('data', { ascending: true }));
      if (error) { warn('load lezioni anno', error.message); return null; }
      const adapted = dedupeById((data || []).map(r => adaptLezione(r, [])));
      _prev.lessons = adapted;
      // Mantiene window.__FM_DATA__.lessons allineato: è uno snapshot fissato al boot,
      // altrimenti il prossimo __FM_FORCE_REFRESH__ calcolerebbe "untouched" contro dati
      // vecchi e potrebbe reintrodurre lezioni dell'anno precedente.
      window.__FM_DATA__ = { ...(window.__FM_DATA__ || {}), lessons: adapted };
      if (window.__FM_RELOAD__) window.__FM_RELOAD__({ lessons: adapted });
      log(`Lezioni caricate per anno ${annoInizio}/${Number(annoInizio) + 1}: ${adapted.length}`);
      return adapted;
    } catch(e) { warn('load lezioni anno', e); return null; }
  };

  // Guard globale: set di chiavi "data_ora_corso/studente" per cui un insert è in corso o completato
  // Previene inserimenti doppi da handleEdit + debounce fm_sync
  window.__FM_LESSON_INSERTED__ = window.__FM_LESSON_INSERTED__ || new Set();

  // ═══════════════════════════════════════════════════════════════════════════
  //  MOUNT REACT
  // ═══════════════════════════════════════════════════════════════════════════
  function mountReact() {
    const rootEl    = document.getElementById('root');
    const loadingEl = document.getElementById('loading');
    setStatus('Avvio React…');
    try {
      if (window.__BOOT_ERROR) throw window.__BOOT_ERROR;
      const App = window.__AppComponent;
      if (!App) throw new Error('__AppComponent non definito — controlla app-root.js');
      window.ReactDOM.createRoot(rootEl).render(window.React.createElement(App));
      loadingEl.style.opacity = '0';
      loadingEl.style.transition = 'opacity 0.5s';
      setTimeout(() => { loadingEl.style.display = 'none'; }, 550);
      log('React montato ✓');
    } catch(e) {
      document.getElementById('spinner').style.display = 'none';
      setStatus('⚠️ Errore avvio');
      const d = document.createElement('div');
      d.className = 'err';
      d.textContent = 'ERRORE:\n' + (e.stack || e.message || String(e));
      loadingEl.appendChild(d);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  BOOT — punto di ingresso
  // ═══════════════════════════════════════════════════════════════════════════
  async function boot() {
    if (!window.supabaseClient) {
      warn('supabaseClient non trovato');
      loadAppThen(mountReact);
      return;
    }

    // 1. Carica dati da Supabase PRIMA di caricare i moduli app-*.js
    setStatus('Connessione Supabase…');
    const data = await loadAll();

    if (data) {
      // 2. Inietta in __FM_DATA__ — React lo legge nel primo useState
      window.__FM_DATA__ = data;

      // 3. Snapshot per il diff
      _prev = {
        students: [...data.students], docenti: [...data.docenti],
        courses:  [...data.courses],  lessons: [...data.lessons],
        entrate:  [...data.entrate],  spese:   [...data.spese],
        brani:    [...data.brani],    concerti: [...(data.concerti||[])],
        allegati: [...(data.allegati||[])],
        prenotazioni_sala: [...(data.prenotazioni_sala||[])],
      };
    } else {
      warn('Supabase non disponibile — uso dati demo (modalità offline)');
    }

    // 4. Carica i moduli app-*.js e monta React
    setStatus('Caricamento app…');
    loadAppThen(() => {
      mountReact();

      if (data) {
        // 5. Attiva sync dopo 2s — tempo sufficiente per React di montarsi
        //    e per ricevere i dati da __FM_DATA__ senza scrivere demo su Supabase
        setTimeout(() => {
          _ready = true;
          log('✅ Sync attivo — pronto a scrivere su Supabase');
          subscribeRealtime();
          // Auto-refresh silenzioso ad ogni caricamento pagina: corregge il caso in cui
          // il caricamento iniziale (loadAll) mostri dati incompleti o non aggiornati
          // (es. per un hiccup di rete) senza che l'utente debba premere manualmente
          // il pulsante "Aggiorna dati".
          if (window.__FM_FORCE_REFRESH__) window.__FM_FORCE_REFRESH__(true);
          checkNuoviIscrittiScaduti();
        }, 2000);
      }
    });
  }

  function loadAppThen(callback) {
    // Carica i moduli in sequenza — ogni file espone i propri componenti globalmente
    const MODULES = [
      './app-core.js',
      './app-dashboard.js',
      './app-calendario.js',
      './app-views-a.js',
      './app-views-b.js',
      './app-root.js',
      './app-gcal.js',
    ];
    // Cache-busting: senza questo, dopo un deploy il browser/CDN di GitHub Pages può
    // continuare a servire versioni vecchie di questi file finché non si fa un hard
    // refresh — window.__FM_BUILD__ è impostato in webapp.html con un timestamp
    // univoco per ogni caricamento pagina, quindi ogni URL è sempre "nuovo" per la cache.
    const V = window.__FM_BUILD__ ? ('?v=' + window.__FM_BUILD__) : '';
    let idx = 0;
    function loadNext() {
      if (idx >= MODULES.length) { callback(); return; }
      const src = MODULES[idx++] + V;
      const script = document.createElement('script');
      script.src = src;
      script.onload = loadNext;
      script.onerror = () => {
        document.getElementById('spinner').style.display = 'none';
        setStatus('ERRORE: ' + src + ' non trovato (404)');
      };
      document.body.appendChild(script);
    }
    loadNext();
  }

  boot();

  // ── Cleanup ──────────────────────────────────────────────────────────────
  // IMPORTANTE: prima si tenta di inviare una scrittura pendente (vedi __FM_FLUSH__),
  // solo se non c'è nulla in sospeso si cancella il timer. 'beforeunload' non garantisce
  // che una fetch asincrona finisca, ma tentare è comunque meglio di scartare a priori;
  // 'pagehide' copre anche i casi in cui 'beforeunload' non scatta (es. iOS Safari).
  const _flushOnExit = () => { if (window.__FM_FLUSH__) window.__FM_FLUSH__(); };
  window.addEventListener('beforeunload', _flushOnExit);
  window.addEventListener('pagehide', _flushOnExit);

  // ── API debug da console ──────────────────────────────────────────────────
  window.__FM_SYNC__ = {
    // Forza ricaricamento dati da Supabase
    reload: async () => {
      const d = await loadAll();
      if (d && window.__FM_RELOAD__) {
        _prev = { students:[...d.students], docenti:[...d.docenti], courses:[...d.courses],
                  lessons:[...d.lessons], entrate:[...d.entrate], spese:[...d.spese],
                  brani:[...d.brani], concerti:[...(d.concerti||[])], allegati:[...(d.allegati||[])],
                  prenotazioni_sala:[...(d.prenotazioni_sala||[])] };
        window.__FM_RELOAD__(d);
        log('Reload manuale OK');
      }
    },
    // Test scrittura: prova a fare un UPDATE su un record esistente
    testWrite: async (table = 'studenti') => {
      const sb = window.supabaseClient;
      const { data, error } = await sb.from(table).select('id').limit(1);
      if (error) { fail('testWrite SELECT:', error.message); return; }
      if (!data?.length) { warn('testWrite: tabella vuota'); return; }
      const id = data[0].id;
      const { error: e2 } = await sb.from(table).update({ updated_at: new Date().toISOString() }).eq('id', id);
      if (e2) fail(`testWrite UPDATE ${table} [${id}]:`, e2.message);
      else log(`testWrite OK — ${table} [${id}] aggiornato`);
    },
    status: () => ({
      ready: _ready,
      snap: Object.fromEntries(Object.entries(_prev).map(([k,v]) => [k, Array.isArray(v) ? v.length : '?'])),
    }),
  };

})();
