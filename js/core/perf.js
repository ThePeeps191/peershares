/* ---------- load timing ----------
   Start-up leaves performance marks so it can be measured on the real site: open the browser console and run
   psTiming(). Every time is in milliseconds since the page started loading. */
const perfMark = (name) => {
  try {
    if (!performance.getEntriesByName('ps:' + name).length) performance.mark('ps:' + name);
  } catch {}
};
window.psTiming = () => {
  const at = (n) => {
    const e = performance.getEntriesByName('ps:' + n)[0];
    return e ? Math.round(e.startTime) : '–';
  };
  const nav = performance.getEntriesByType('navigation')[0];
  const api = performance.getEntriesByType('resource').filter((e) => e.name.startsWith(SB_URL));
  const rows = {
    'page files loaded': nav ? Math.round(nav.domContentLoadedEventEnd) : '–',
    'sign-in restored, start-up begins': at('boot'),
    'saved data on screen (instant start)': at('cached'),
    'live data loaded': at('data'),
    'live data on screen': at('live'),
    'database requests so far': api.length,
  };
  console.table(rows);
  return rows;
};
