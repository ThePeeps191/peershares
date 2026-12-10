/* ---------- ticker tape: scrolls by itself, and players can move it ----------
   Mouse wheel (or a trackpad swipe) scrolls it, a mouse can drag it, and on phones and tablets a finger can
   swipe it (with a little glide after letting go). Vertical swipes still scroll the page. It pauses while the
   mouse is over it, while it has keyboard focus, and for a moment after each drag, swipe or wheel turn.
   The strip holds its items twice over (see renderChrome / hostSync), so moving it by exactly one half and
   wrapping back is seamless in both directions. With reduced motion it never moves by itself or glides. */
function tapeScroller(wrap) {
  const strip = wrap?.firstElementChild;
  if (!strip) return;
  const SPEED = 40, // px per second when it scrolls by itself
    IDLE = 2500, // ms after a drag, swipe or wheel turn before it starts moving again
    FRICTION = 0.995; // how quickly a swipe's glide slows down (per ms)
  let x = 0, // how far the strip is moved left, in px, kept within [0, period)
    period = 0,
    v = 0, // glide speed in px per ms
    last = 0,
    resumeAt = 0,
    hover = false,
    focus = false,
    drag = null,
    dragged = false;
  const still = () =>
    document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const measure = () => {
    const k = strip.children;
    period = k.length >= 2 ? k[Math.floor(k.length / 2)].offsetLeft - k[0].offsetLeft : 0;
  };
  const apply = () => {
    if (period > 0) x = ((x % period) + period) % period;
    strip.style.transform = `translate3d(${-x}px,0,0)`;
  };
  const rest = () => {
    resumeAt = performance.now() + IDLE;
  };
  new ResizeObserver(measure).observe(strip); // new prices, a font that finished loading, a text-size change

  const tick = (t) => {
    const dt = Math.min(64, t - (last || t));
    last = t;
    if (!drag && wrap.offsetParent) {
      if (v && !still()) {
        x += v * dt;
        v *= FRICTION ** dt;
        if (Math.abs(v) < 0.02) v = 0;
        apply();
      } else if (!hover && !focus && t > resumeAt && !still()) {
        v = 0;
        x += (SPEED * dt) / 1000;
        apply();
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  // mouse wheel / trackpad: either direction of the wheel moves the tape sideways
  wrap.addEventListener(
    'wheel',
    (e) => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!d) return;
      e.preventDefault();
      x += d * (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? wrap.clientWidth : 1);
      v = 0;
      rest();
      apply();
    },
    { passive: false },
  );

  // drag with a mouse, swipe with a finger or pen (touch-action: pan-y in the CSS leaves vertical swipes to the page)
  wrap.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { id: e.pointerId, x0: e.clientX, from: x, lastX: e.clientX, lastT: e.timeStamp };
    dragged = false;
    v = 0;
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    if (!dragged && Math.abs(dx) > 6) {
      dragged = true; // past this, letting go is a drag, not a tap on a ticker
      wrap.setPointerCapture(e.pointerId);
      wrap.classList.add('dragging');
    }
    if (!dragged) return;
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) v = 0.7 * ((drag.lastX - e.clientX) / dt) + 0.3 * v;
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    x = drag.from - dx;
    apply();
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!dragged || e.type === 'pointercancel' || e.timeStamp - drag.lastT > 80) v = 0; // held still before letting go: no glide
    v = Math.max(-4, Math.min(4, v));
    drag = null;
    wrap.classList.remove('dragging');
    rest();
  };
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);
  // a drag that ends on a ticker must not open it
  wrap.addEventListener(
    'click',
    (e) => {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
        dragged = false;
      }
    },
    true,
  );
  wrap.addEventListener('dragstart', (e) => e.preventDefault()); // no ghost image of a link while dragging
  wrap.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') hover = true;
  });
  wrap.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') hover = false;
  });

  // keyboard: Tab to the tape, then the arrow keys move it
  wrap.addEventListener('focus', () => (focus = true));
  wrap.addEventListener('blur', () => (focus = false));
  wrap.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    if (still()) {
      x += dir * 160;
      apply();
    } else v = dir * 1.1;
  });
}
for (const w of document.querySelectorAll('.tape')) tapeScroller(w);
