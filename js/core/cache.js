/* ---------- instant start ----------
   The last data loaded for a player is kept on this device (IndexedDB), so the next visit can draw the market at
   once from it while live data loads (marked by a thin moving bar at the top). It is replaced on every load and
   deleted on log out. While saved data is on screen, anything that changes the game waits for the live data. */
const SNAP_V = 1; // bump when the queries in data.js change shape, so old saved copies are ignored
const SNAP_MAX_AGE = 7 * 864e5;
let snapDb = null;
const snapOpen = new Promise((ok) => {
  try {
    const r = indexedDB.open('peershares', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('snap');
    r.onsuccess = () => ok((snapDb = r.result));
    r.onerror = r.onblocked = () => ok(null);
  } catch {
    ok(null); // no IndexedDB (some locked-down browsers): start the normal way
  }
});
// the copy saved for this account, if there is a usable one
const snapRead = (uid) =>
  snapOpen.then(
    (db) =>
      db &&
      new Promise((ok) => {
        try {
          const g = db.transaction('snap').objectStore('snap').get('last');
          g.onsuccess = () => {
            const s = g.result;
            ok(s && s.v === SNAP_V && s.uid === uid && Date.now() - s.at < SNAP_MAX_AGE ? s : null);
          };
          g.onerror = () => ok(null);
        } catch {
          ok(null);
        }
      }),
  );
// put() copies the data straight away, so later changes to the same objects don't leak into the saved copy
function snapSave(s) {
  try {
    snapDb
      ?.transaction('snap', 'readwrite')
      .objectStore('snap')
      .put({ ...s, v: SNAP_V, at: Date.now() }, 'last');
  } catch {}
}
function snapClear() {
  snapOpen.then((db) => {
    try {
      db?.transaction('snap', 'readwrite').objectStore('snap').clear();
    } catch {}
  });
}

let freshGate = null, // a promise while saved data is on screen; it resolves once live data has replaced it
  freshDone = null;
function setStale(on) {
  document.documentElement.toggleAttribute('data-stale', on);
  if (on) $('#main')?.setAttribute('aria-busy', 'true');
  else $('#main')?.removeAttribute('aria-busy');
  if (on && !freshGate) freshGate = new Promise((r) => (freshDone = r));
  if (!on && freshGate) {
    freshDone();
    freshGate = null;
  }
}
// the RPCs the start-up load itself uses must not wait for it
const LOAD_RPCS = new Set(['am_i_admin', 'my_account', 'my_subjects', 'short_interest']);
if (sb) {
  const _rpc = sb.rpc;
  sb.rpc = (fn, args, opts) =>
    freshGate && !LOAD_RPCS.has(fn) ? freshGate.then(() => _rpc(fn, args, opts)) : _rpc(fn, args, opts);
}
