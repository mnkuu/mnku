/* The sea under the paper (styles: "Sea field" in the stylesheet).
   Horizontal lines in drafting blue, each lifted by a sum of three travelling
   swells of different lengths and speeds, so the sheet rolls like open water.
   The pointer stirs it: lines part around the cursor, harder the faster it
   moves, and a click sends a ring of ripples outward.
   Kept light on purpose: a few thousand line segments in one stroke per frame,
   at most 30 frames a second, nothing while the tab is hidden or a detail
   sheet is open, and one still frame when the visitor prefers less motion. */
(function () {
  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx || !window.matchMedia) return;
  canvas.className = 'sea-field';
  canvas.setAttribute('aria-hidden', 'true');
  var sheet = document.querySelector('.sheet-bg');
  if (sheet && sheet.parentNode) sheet.parentNode.insertBefore(canvas, sheet.nextSibling);
  else document.body.insertBefore(canvas, document.body.firstChild);

  var still = !window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  var GAP = 30;                 /* px between lines */
  var STEP = 14;                /* px between points along a line */
  var FRAME = 1000 / 30;        /* frame budget */
  var TAU = Math.PI * 2;
  var K1 = TAU / 560, K2 = TAU / 270, K3 = TAU / 150;   /* swell wavenumbers */

  var W = 0, H = 0, dpr = 1, color = '30,74,138', alpha = 0.14;
  var mx = -9999, my = -9999, px = null, py = null, stir = 0;
  var rings = [];
  var t = 0, last = 0, acc = 0, raf = 0;

  function modalOpen() { return document.body.classList.contains('modal-open'); }

  function inks() {
    var css = getComputedStyle(document.documentElement);
    var c = (css.getPropertyValue('--field-cold') || '#1e4a8a').trim();
    ctx.fillStyle = '#000'; ctx.fillStyle = c;
    var s = String(ctx.fillStyle), m;
    if (s.charAt(0) === '#') color = [1, 3, 5].map(function (i) { return parseInt(s.substr(i, 2), 16); }).join(',');
    else if ((m = s.match(/[\d.]+/g))) color = m.slice(0, 3).join(',');
    alpha = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 0.26 : 0.15;
  }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);   /* soft lines need no more */
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1;
    var scroll = window.scrollY * 0.35;          /* the sea drifts a little as the page scrolls */
    var sig2 = 2 * 110 * 110, push = stir * 26;
    var live = rings.length;

    for (var band = 0; band < 2; band++) {      /* two inks: every other line a touch fainter */
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(' + color + ',' + (band ? alpha * 0.55 : alpha).toFixed(3) + ')';
      for (var y0 = -GAP + band * GAP; y0 < H + GAP * 2; y0 += GAP * 2) {
        var ph = (y0 + scroll) * 0.012;
        for (var x = -STEP; x <= W + STEP; x += STEP) {
          var env = 0.7 + 0.3 * Math.sin(x * 0.0017 - t * 0.21 + ph * 0.6);     /* sets of bigger waves */
          var y = y0
            + env * (9 * Math.sin(x * K1 + t * 0.55 + ph)
                   + 4.5 * Math.sin(x * K2 - t * 0.9 + ph * 1.7 + 1.3))
            + 2.2 * Math.sin((x * 0.8 + y0) * K3 + t * 1.6);

          var dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
          if (push > 0.3 && d2 < 90000) y += (dy < 0 ? -1 : 1) * push * Math.exp(-d2 / sig2);   /* part around the pointer */

          for (var k = 0; k < live; k++) {
            var r = rings[k], rx = x - r.x, ry = y - r.y, d = Math.sqrt(rx * rx + ry * ry), off = d - r.age * 300;
            if (off > -260 && off < 40) y += r.amp * Math.exp(-r.age * 1.3) * Math.sin(off * 0.07) * Math.exp(-off * off / 9000);
          }
          if (x === -STEP) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
  }

  function loop(now) {
    raf = 0;
    if (document.hidden) return;
    var dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now; acc += dt * 1000;
    if (acc >= FRAME && !modalOpen()) {
      var step = acc / 1000; acc = 0;
      t += step;
      stir *= Math.pow(0.35, step);             /* the stir settles in about a second */
      for (var k = rings.length - 1; k >= 0; k--) { rings[k].age += step; if (rings[k].age > 2.4) rings.splice(k, 1); }
      draw();
    }
    raf = requestAnimationFrame(loop);
  }

  function start() { if (!still && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }

  window.addEventListener('pointermove', function (e) {
    mx = e.clientX; my = e.clientY;
    if (px !== null) stir = Math.min(1, stir + Math.sqrt((mx - px) * (mx - px) + (my - py) * (my - py)) / 220);
    px = mx; py = my;
  }, { passive: true });
  window.addEventListener('mouseout', function (e) { if (!e.relatedTarget) { px = null; mx = my = -9999; } });
  window.addEventListener('pointerdown', function (e) {
    if (modalOpen()) return;
    rings.push({ x: e.clientX, y: e.clientY, age: 0, amp: 9 });
    if (rings.length > 5) rings.shift();
  }, { passive: true });

  window.addEventListener('resize', function () { resize(); if (still) draw(); });
  document.addEventListener('visibilitychange', start);
  new MutationObserver(function () { inks(); if (still) draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });

  inks(); resize(); draw(); start();
})();
