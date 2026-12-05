// Futuro Musica — Service Worker v6
// STRATEGIA CACHE:
//   - app.js, fm_sync.js, supabase_integration.js → NETWORK-FIRST (sempre freschi)
//   - webapp.html, manifest.json, icone          → NETWORK-FIRST con fallback cache
//   - API Supabase, font Google (googleapis/gstatic) → solo network, mai cache
const CACHE_VERSION = 'fm-v17'; // v17: SW_UPDATED solo su vero aggiornamento (non alla prima installazione).  // v16: // v15: push messaggi WhatsApp riconoscibili (titolo, icona, vibrazione, persistenza).  // v14: promemoria esercizi cliccabile → apre la lezione (deep-link). v13: URL notifica ricostruito sulla base attuale (404 su Android)

// File pre-cachati all'install (solo per fallback offline)
const CACHE_STATIC = [
  '/webapp.html',
  '/manifest.json',
];

// ── Install ──────────────────────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(CACHE_STATIC))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: rimuove cache vecchie e notifica l'app dell'aggiornamento ───────
self.addEventListener('activate', event => {
  // [FM-FIX-BANNER-AGGIORNA] avvisa le schede SOLO se questo è un vero aggiornamento, cioè se esisteva
  // già una cache di una versione precedente. Alla prima installazione non c'è nulla da aggiornare:
  // prima l'avviso "Nuova versione disponibile" compariva comunque (installazione nuova, cache pulita dal browser).
  let eraAggiornamento = false;
  event.waitUntil(
    caches.keys()
      .then(keys => {
        eraAggiornamento = keys.some(k => k.startsWith('fm-') && k !== CACHE_VERSION);
        return Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k)));
      })
      .then(() => self.clients.claim())
      .then(() => {
        if (!eraAggiornamento) return;
        // Notifica tutte le tab aperte che c'è una nuova versione
        return self.clients.matchAll({ type: 'window' }).then(clients => {
          clients.forEach(client => {
            client.postMessage({ type: 'SW_UPDATED', version: CACHE_VERSION });
          });
        });
      })
  );
});

// ── Fetch ────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // 1) API esterne e font Google → solo network, non intercettare
  if (
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('graph.facebook.com') ||
    url.hostname.includes('anthropic.com') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('gstatic.com')
  ) {
    return;
  }

  // 2) File JS/CSS → NETWORK-FIRST (aggiornamento immediato)
  //    Cache usata solo se network fallisce (offline)
  if (
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css')
  ) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then(response => {
          // Salva in cache solo le versioni SENZA cache-busting (?v=...): quelle
          // versionate sono uniche ad ogni caricamento pagina e non verrebbero mai
          // ritrovate in cache — salvarle farebbe solo crescere lo storage a vuoto.
          // La Cache API accetta SOLO richieste GET: le HEAD del controllo periodico
          // di aggiornamento (webapp.html) andrebbero a schiantarsi su c.put() con
          // "Request method 'HEAD' is unsupported" se non escluse qui.
          if (response && response.status === 200 && !url.search && event.request.method === 'GET') {
            const clone = response.clone();
            caches.open(CACHE_VERSION).then(c => c.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request, { ignoreSearch: true }))
    );
    return;
  }

  // 3) HTML e altri statici → network-first con fallback cache
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then(response => {
        if (response && response.status === 200 && response.type !== 'opaque' && event.request.method === 'GET') {
          const clone = response.clone();
          caches.open(CACHE_VERSION).then(c => c.put(event.request, clone));
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request).then(cached => {
          if (cached) return cached;
          if (event.request.destination === 'document') {
            return caches.match('/webapp.html');
          }
        });
      })
  );
});

// ── URL di apertura sicuro ────────────────────────────────────────────────────
// Ricostruisce SEMPRE il link su <scope attuale> + "webapp.html", tenendo dall'URL
// ricevuto solo query e hash (deep-link). Usato sia alla ricezione del push sia al
// click: le notifiche mostrate da una versione precedente del service worker
// (fm-v9…v12) possono avere salvato in data.url un percorso vecchio come
// "https://www.fmspettacolo.it/FM-webapp/webapp.html", che sul dominio personalizzato
// non esiste più → 404 al tocco sulla notifica (caso segnalato su Android).
function urlApp(rawUrl) {
  const base = self.registration.scope;
  let target = base + 'webapp.html';
  try {
    if (rawUrl) {
      const parsed = new URL(rawUrl, base);
      target = base + 'webapp.html' + parsed.search + parsed.hash;
    }
  } catch (e) { /* default */ }
  return target;
}

// ── Push: riceve le notifiche dal server ─────────────────────────────────────
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; }
  catch (e) { data = { title: 'Futuro Musica', body: event.data?.text() || '' }; }

  // Base reale dell'app, letta a runtime dallo scope del service worker — es.
  // "https://www.fmspettacolo.it/". Non ci fidiamo del dominio/percorso che il server
  // mette in data.url: dopo un cambio di dominio (com'è successo qui: da GitHub Pages
  // sotto /FM-webapp/ al dominio proprio www.fmspettacolo.it) quel valore resta spesso
  // vecchio (es. "/FM-webapp/webapp.html") e produce un 404 anche se il DOMINIO combacia,
  // perché è il PERCORSO a non esistere più su quel dominio. Per questo ricostruiamo
  // sempre il link sulla nostra base nota + nome file fisso, tenendo dal valore del
  // server solo eventuali query/hash utili per un deep-link (es. "#notifiche").
  const base = self.registration.scope;

  const title = data.title || 'Futuro Musica';

  // [FM-PUSH-ESERCIZI] Link della notifica:
  //  1) data.lezioneId (se la Edge Function lo invia)  → apre esattamente quella lezione
  //  2) data.url con un deep-link (#/…)                → usato così com'è
  //  3) promemoria esercizi senza link                 → apre la lezione della settimana corrente
  let rawUrl = data.url;
  let haHash = false;
  try { haHash = !!(rawUrl && new URL(rawUrl, base).hash); } catch (e) {}
  if (data.lezioneId) {
    rawUrl = '#/calendario?qa=' + encodeURIComponent('openLesson:' + data.lezioneId);
  } else if (!haHash && /ricordati degli esercizi|promemoria_esercizi/i.test([data.tag, data.tipo, data.body].filter(Boolean).join(' '))) {
    rawUrl = '#/calendario?qa=openLezioneSettimana';
  }
  const targetUrl = urlApp(rawUrl);

  const iconUrl  = new URL('icons/icon-192.png', base).href;
  console.log('[FM SW] push ricevuto — base:', base, '| data.url originale:', data.url, '| targetUrl risolto:', targetUrl);

  // [FM-PUSH-MSG-WA] Messaggio WhatsApp ricevuto nella scheda MESSAGGI: notifica ben
  // distinguibile dalle altre (titolo fisso, icona rossa, vibrazione lunga, resta a
  // video finché non la tocchi, mai accorpata alle precedenti).
  // NB: il Web Push NON permette di scegliere un suono né un colore della notifica
  // (li decide il sistema): le leve disponibili sono titolo, icona, vibrazione e
  // persistenza; il suono personalizzato parte in-app (messaggio ai client aperti).
  const marker = [data.tipo, data.type, data.canale, data.tag].filter(Boolean).join(' ');
  const esplicito = /whatsapp|messaggio_wa|msg[-_]?wa|^wa[-_]|fm-msg-wa/i.test(marker) || data.canale === 'whatsapp';
  const dalTesto  = /whatsapp/i.test((data.title || '') + ' ' + (data.body || '')) ||
                    /^\s*(💬|📩)?\s*(nuovo messaggio|risposta)/i.test(data.title || '');
  const eReminder = /promemoria|reminder|esercizi|lezione/i.test(marker + ' ' + (data.title || ''));
  const eMsgWA = (esplicito || dalTesto) && !eReminder;

  if (eMsgWA) {
    const mitt = data.mittente || data.mittente_nome || data.title || '';
    const corpo = (mitt && mitt !== data.title ? mitt + ': ' : '') + (data.body || 'Hai un nuovo messaggio');
    const iconMsg = new URL('icons/icon-msg-192.png', base).href;
    const badgeMsg = new URL('icons/badge-msg-96.png', base).href;
    const bannerMsg = new URL('icons/banner-msg-720.png', base).href;
    const optsMsg = {
      body:               corpo,
      icon:               iconMsg,
      badge:              badgeMsg,
      image:              bannerMsg,   // banner rosso a tutta larghezza (visibile espandendo la notifica)
      tag:                'fm-msg-wa-' + Date.now(),   // unico: non sostituisce le notifiche precedenti
      renotify:           true,
      requireInteraction: true,
      silent:             false,
      timestamp:          Date.now(),
      vibrate:            [500, 150, 500, 150, 500, 150, 900],
      data:               { url: urlApp('#/messaggi') },
      actions:            [{ action: 'open', title: '💬 Apri messaggi' }],
    };
    event.waitUntil(Promise.all([
      self.registration.showNotification('💬 MESSAGGIO DA FM-APP', optsMsg),
      // Se l'app è aperta (anche in background) fa suonare l'avviso personalizzato
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list =>
        list.forEach(c => { try { c.postMessage({ type: 'FM_MSG_PUSH' }); } catch (e) {} })),
    ]));
    return;
  }

  const options = {
    body:               data.body || 'Hai una nuova notifica',
    icon:               iconUrl,
    badge:              iconUrl,
    tag:                data.tag  || 'fm-notification',
    data:               { url: targetUrl },
    vibrate:            [200, 100, 200],
    requireInteraction: false,
    actions:            [{ action: 'open', title: '📅 Apri app' }],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// ── Click sulla notifica → apre/porta in primo piano l'app ───────────────────
// Se la PWA è installata e la url richiesta rientra nel suo scope, il sistema operativo/
// browser la instrada automaticamente all'app installata (comportamento nativo PWA);
// altrimenti clients.openWindow() apre l'URL nel browser mobile di default. Qui ci limitiamo
// a garantire che l'URL sia sempre corretto (sulla base reale del dominio attuale) e a
// riusare una finestra dell'app già aperta, se presente, invece di aprirne una nuova.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const base = self.registration.scope;
  const targetUrl = urlApp(event.notification.data && event.notification.data.url);
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if (client.url.startsWith(base) && 'focus' in client) {
          // Se il client già aperto punta a una pagina diversa (es. deep-link diverso),
          // naviga verso l'URL corretto prima di dare il focus.
          if (client.url !== targetUrl && 'navigate' in client) {
            return client.navigate(targetUrl).then(c => c ? c.focus() : client.focus());
          }
          return client.focus();
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});
