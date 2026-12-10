/* PeerShares service worker: opens the site from a saved copy of its own files.
   GitHub Pages lets browsers reuse files for only 10 minutes; after that every visit first re-checks index.html and
   its ~50 css/js files with the server before anything runs. This serves them from a saved, complete set instead,
   then re-downloads the set in the background after each visit and swaps it in whole for the next visit (only if
   every file arrived and something changed), so old and new files are never mixed. So: a new deploy reaches each
   player on their next visit after it's out.
   Only the site's own files are touched; the database, CDNs and fonts go to the network as always.
   To turn it off for everyone: see README ("Service worker"). */
const PREFIX = 'ps-site-'; // one cache per saved set
const META = 'ps-meta'; // names the current complete set; only moved once a new set is fully written
const ROOT = new URL(self.registration.scope).pathname; // e.g. /peershares/
const INDEX = ROOT; // the page itself, saved under the folder URL
const POINTER = ROOT + '__current-set';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim().then(refresh))); // first set right away

// the current complete saved set, if any
async function currentSet() {
  const m = await (await caches.open(META)).match(POINTER);
  const name = m && (await m.text());
  return name && (await caches.has(name)) ? caches.open(name) : null;
}

self.addEventListener('fetch', (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(ROOT)) return;
  const page = req.mode === 'navigate';
  // the page: only the site's start page (any ?query, e.g. coming back from Google sign-in); other pages: network
  if (page && url.pathname !== ROOT && url.pathname !== ROOT + 'index.html') return;
  if (!page && (url.search || req.headers.has('range'))) return;
  e.respondWith(
    (async () => {
      const set = await currentSet();
      const hit = set && (await set.match(page ? INDEX : url.pathname));
      if (page) e.waitUntil(refresh()); // fetch the newest files for next time
      return hit || fetch(req);
    })().catch(() => fetch(req)),
  );
});

// Re-download index.html and every file it refers to; save them as a new set if all arrived and anything changed.
let refreshing = null;
const refresh = () =>
  (refreshing ||= saveSet()
    .catch(() => {})
    .finally(() => (refreshing = null)));
async function saveSet() {
  const get = (path) => fetch(path, { cache: 'no-cache' }); // ask GitHub Pages; unchanged files come back cheaply
  const index = await get(INDEX);
  if (!index.ok || index.redirected) return; // a redirected response can't be used to open the page
  const html = await index.clone().text();
  const files = [...new Set([...html.matchAll(/(?:src|href)="([^"#?:]+)"/g)].map((m) => m[1]))]
    .filter((f) => !f.startsWith('/'))
    .map((f) => ROOT + f);
  const resps = await Promise.all(files.map(get));
  if (resps.some((r) => !r.ok)) return; // a file is missing (deploy still going out?): keep the old set
  // only save when something changed: compare a hash of every file with the current set's
  const sum = async (rs) => {
    const bufs = await Promise.all(rs.map((r) => r.clone().arrayBuffer()));
    const all = new Uint8Array(bufs.reduce((n, b) => n + b.byteLength + 1, 0));
    let at = 0;
    for (const b of bufs) {
      all.set(new Uint8Array(b), at);
      at += b.byteLength + 1;
    }
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('');
  };
  const fresh = await sum([index, ...resps]);
  const set = await currentSet();
  if (set) {
    const old = await Promise.all([INDEX, ...files].map((f) => set.match(f)));
    if (old.every(Boolean) && (await sum(old)) === fresh) return;
  }
  const name = PREFIX + String(Date.now()).padStart(15, '0');
  const c = await caches.open(name);
  await c.put(INDEX, index);
  await Promise.all(files.map((f, i) => c.put(f, resps[i])));
  const prev = (await (await caches.open(META)).match(POINTER))?.text();
  await (await caches.open(META)).put(POINTER, new Response(name)); // switch only now that the set is complete
  // keep the previous set too (a page that started loading from it can finish); drop anything older
  const keep = [name, await prev];
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && !keep.includes(k)) await caches.delete(k);
}
