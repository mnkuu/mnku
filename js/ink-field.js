/* The ASCII layer over the sheet background (styles: "Ink field" in the stylesheet).
   Every 14px cell holds a heat value that only ever cools:
     - the red dot heats the cells along its path, harder the faster it moves
     - a click (or a tap on touch screens) sends a ring of heat outward
     - (the paper no longer pings rings on its own)
   Hot cells scramble dense glyphs in signal red; as they cool they settle
   through  + x = *,  then flow strokes  - \ | /  pointing along the motion,
   then  :  and a dot in drafting blue, and vanish. Glyphs are pre-drawn
   into a small sprite atlas, so a frame is a few hundred image copies,
   and the loop sleeps whenever the field is empty.
   Under the ink runs the sea, seen from above: a beach with the water on
   the right. Swells roll in from the right edge, all from one direction, as
   ASCII lines that thicken and turn red as they reach the shore. Each swell
   rushes up the sand as a foam line, then slowly draws back, once every
   PERIOD seconds. Only greys, white and red: water in four greys, foam in
   white (a dark grey on the light theme, where white would vanish), and red
   on the breaking crests and the foam's leading edge.
   The water draws back from the pointer, and it breaks against the cards,
   panels and open detail sheets: foam laps along their edges, flaring red
   when a crest hits. The sea draws at most 30 frames a second and stops
   while the tab is hidden. Its inks come from the --wave-* tokens. */
(function () {
  if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;
  canvas.className = 'ink-field';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);

  var CELL = 14;                                   /* px per glyph cell */
  /* atlas columns: 0 dot, 1 colon, 2-5 flow  - \ | /  (6 = no direction),
     7-10 warm  + x = *,  11-18 hot scramble */
  var TILDE = 19;                                  /* the foam's glyph */
  var GLYPHS = ['\u00b7', ':', '-', '\\', '|', '/', '+', '+', 'x', '=', '*', '#', '@', '%', '&', '$', '8', '0', '?', '~'];
  var TIERS = 6;                                   /* color steps, drafting blue to signal red */
  var READING = 'p, li';                           /* text blocks get a gentler wake */

  var atlas = document.createElement('canvas');
  var actx = atlas.getContext('2d');
  var atlasReady = false, strength = 1, waveStrength = 1;
  var dpr = 1, S = CELL, W = 0, H = 0, cols = 0, rows = 0;
  var heat = new Float32Array(0), warm = new Float32Array(0), dir = new Uint8Array(0), seed = new Uint8Array(0);
  var ripples = [], path = [];                     /* path: x, y, time triples */
  var lastX = null, lastY = null, lastTs = 0, speed = 0;
  var dim = 1, dimTarget = 1;
  var running = false, lastT = 0, needResize = false;
  var inkLive = false;
  /* atlas rows after the ink tiers: four greys (faint to strong), foam, red */
  var WAVE = TIERS, FOAMROW = TIERS + 4, RED = TIERS + 5;
  var RAMP = [0, 1, 2, 9, 7, 10, 19];             /* .  :  -  =  +  *  ~  */
  var seaU = new Float32Array(0), seaV = new Float32Array(0), rocks = new Uint8Array(0), rockAge = 1e9;
  var seaT = 0, lastSea = 0, stir = 0, mx = -1e4, my = -1e4;

  function modalOpen() { return document.body.classList.contains('modal-open'); }

  function token(name, fallback) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }

  /* any CSS color -> [r, g, b], with the canvas doing the parsing */
  function rgb(color) {
    actx.fillStyle = '#000';
    actx.fillStyle = color;
    var c = String(actx.fillStyle);
    if (c.charAt(0) === '#') return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)];
    var m = c.match(/[\d.]+/g) || [0, 0, 0];
    return [+m[0], +m[1], +m[2]];
  }

  function buildAtlas() {
    var cold = rgb(token('--field-cold', '#1e4a8a'));
    var hot = rgb(token('--field-hot', '#dc143c'));
    strength = parseFloat(token('--field-strength', '1')) || 1;
    waveStrength = parseFloat(token('--wave-strength', '1')) || 1;
    atlas.width = GLYPHS.length * S;               /* resizing also resets the context */
    atlas.height = (TIERS + 6) * S;
    actx.font = '600 ' + (11 * dpr).toFixed(1) + 'px ' + token('--font-label', 'sans-serif');
    actx.textAlign = 'center';
    actx.textBaseline = 'middle';
    for (var t = 0; t < TIERS; t++) {
      var k = t / (TIERS - 1);
      actx.fillStyle = 'rgb(' + Math.round(cold[0] + (hot[0] - cold[0]) * k) + ',' +
        Math.round(cold[1] + (hot[1] - cold[1]) * k) + ',' +
        Math.round(cold[2] + (hot[2] - cold[2]) * k) + ')';
      for (var g = 0; g < GLYPHS.length; g++) actx.fillText(GLYPHS[g], g * S + S / 2, t * S + S / 2);
    }
    /* the sea's inks: greys blended from faint to strong, then foam and red */
    var lo = rgb(token('--wave-grey-lo', '#a3a3a3')), hi = rgb(token('--wave-grey-hi', '#4a4a4a'));
    var inks = [];
    for (t = 0; t < 4; t++) {
      k = t / 3;
      inks.push('rgb(' + Math.round(lo[0] + (hi[0] - lo[0]) * k) + ',' + Math.round(lo[1] + (hi[1] - lo[1]) * k) + ',' + Math.round(lo[2] + (hi[2] - lo[2]) * k) + ')');
    }
    inks.push(token('--wave-foam', '#262626'), token('--wave-red', '#dc143c'));
    for (t = 0; t < inks.length; t++) {
      actx.fillStyle = inks[t];
      for (g = 0; g < GLYPHS.length; g++) actx.fillText(GLYPHS[g], g * S + S / 2, (WAVE + t) * S + S / 2);
    }
    atlasReady = true;
  }

  function resize() {
    var oldCols = cols, oldRows = rows, oldHeat = heat, oldWarm = warm, oldDir = dir, oldDpr = dpr;
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    /* full sharpness, but keep the bitmap under ~12 megapixels on very large screens */
    dpr = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(12e6 / Math.max(1, W * H)));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cols = Math.ceil(W / CELL);
    rows = Math.ceil(H / CELL);
    var n = cols * rows;
    heat = new Float32Array(n); warm = new Float32Array(n); dir = new Uint8Array(n); seed = new Uint8Array(n);
    for (var i = 0; i < n; i++) seed[i] = Math.random() * 256;
    /* whatever is still cooling stays where it was */
    for (var r = 0; r < Math.min(rows, oldRows); r++) {
      for (var c = 0; c < Math.min(cols, oldCols); c++) {
        heat[r * cols + c] = oldHeat[r * oldCols + c];
        warm[r * cols + c] = oldWarm[r * oldCols + c];
        dir[r * cols + c] = oldDir[r * oldCols + c];
      }
    }
    var s = Math.max(8, Math.round(CELL * dpr));
    if (!atlasReady || s !== S || dpr !== oldDpr) { S = s; buildAtlas(); }
    measureSea();
  }

  /* ---------- the sea ---------- */
  /* the swells travel along TRAVEL (screen y points down): leftward, a little upward */
  var TX = -0.97, TY = -0.24;
  var PERIOD = 9;                                  /* seconds per swell: one rush up the sand, one slow draw-back */
  var SHORE = 0.6, REACH = 0.15;                    /* the water's lowest point and how far each rush runs, as shares of the window */
  var WAVELEN = 230;                               /* px between swells out at sea */
  var seaSpan = 1, wMin = 0, wRun = 0;

  /* each cell's place on the beach: U runs with the swells, from the far edge
     of the sea (0) toward the shore; V runs along the shore */
  function measureSea() {
    var n = cols * rows;
    seaU = new Float32Array(n); seaV = new Float32Array(n); rocks = new Uint8Array(n); rockAge = 1e9;
    var u0 = Math.min(0, W * TX) + Math.min(0, H * TY);        /* the most upstream corner */
    seaSpan = Math.abs(W * TX) + Math.abs(H * TY);
    wMin = seaSpan * SHORE; wRun = seaSpan * REACH;
    for (var r = 0, i = 0; r < rows; r++) {
      var y = r * CELL + CELL / 2;
      for (var c = 0; c < cols; c++, i++) {
        var x = c * CELL + CELL / 2;
        seaU[i] = x * TX + y * TY - u0;
        seaV[i] = -x * TY + y * TX;
      }
    }
  }

  /* the cards, panels and open detail sheets the water breaks against:
     1 = under one (nothing drawn), 2 = the band of foam along its edge */
  var ROCKS = '.blur-on-hover, .pub-dock, .sg, .title-block, .name-frame, .site-nav, .modal.show .modal-content';
  function mapRocks() {
    rocks.fill(0);
    var els = document.querySelectorAll(ROCKS), HALO = 2;
    for (var k = 0; k < els.length; k++) {
      var b = els[k].getBoundingClientRect();
      if (b.bottom < 0 || b.top > H || b.right < 0 || b.left > W || !b.width) continue;
      var c0 = Math.floor(b.left / CELL), c1 = Math.floor((b.right - 1) / CELL);
      var r0 = Math.floor(b.top / CELL), r1 = Math.floor((b.bottom - 1) / CELL);
      for (var r = Math.max(0, r0 - HALO); r <= Math.min(rows - 1, r1 + HALO); r++) {
        for (var c = Math.max(0, c0 - HALO); c <= Math.min(cols - 1, c1 + HALO); c++) {
          var i = r * cols + c, inside = r >= r0 && r <= r1 && c >= c0 && c <= c1;
          if (inside) rocks[i] = 1; else if (!rocks[i]) rocks[i] = 2;
        }
      }
    }
  }

  /* how far the water has run up the sand: a quick rush, then a slow, even draw-back */
  function surge(ph) {
    ph -= Math.floor(ph);
    if (ph < 0.32) { var a = ph / 0.32; return 1 - (1 - a) * (1 - a) * (1 - a); }
    var b = (ph - 0.32) / 0.68; return 1 - b * b * (3 - 2 * b);
  }

  function seaOn() { return !document.hidden && cols > 0; }

  /* direction of travel -> 0 '-', 1 '\', 2 '|', 3 '/' (screen y points down) */
  function quant(dx, dy) {
    var a = Math.atan2(dy, dx);
    if (a < 0) a += Math.PI;
    return Math.round(a / (Math.PI / 4)) % 4;
  }

  /* cheap per-cell hash so hot cells flicker out of step with each other */
  function scramble(i, n) {
    var h = Math.imul(i ^ Math.imul(n, 0x27d4eb2d), 0x165667b1);
    return (h ^ (h >>> 15)) & 7;
  }

  /* heat the cells within R of a pointer segment; a cell only ever takes the hotter value */
  function stamp(x0, y0, x1, y1, R, amp) {
    var dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy, R2 = R * R;
    var d = quant(dx, dy);
    var c0 = Math.max(0, Math.floor((Math.min(x0, x1) - R) / CELL)), c1 = Math.min(cols - 1, Math.floor((Math.max(x0, x1) + R) / CELL));
    var r0 = Math.max(0, Math.floor((Math.min(y0, y1) - R) / CELL)), r1 = Math.min(rows - 1, Math.floor((Math.max(y0, y1) + R) / CELL));
    for (var r = r0; r <= r1; r++) {
      var py = r * CELL + CELL / 2;
      for (var c = c0; c <= c1; c++) {
        var px = c * CELL + CELL / 2;
        var t = len2 ? ((px - x0) * dx + (py - y0) * dy) / len2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        var qx = x0 + t * dx - px, qy = y0 + t * dy - py, d2 = qx * qx + qy * qy;
        if (d2 >= R2) continue;
        var f = 1 - d2 / R2, v = amp * f * f, i = r * cols + c;
        if (v > heat[i]) { heat[i] = v; warm[i] = 1; dir[i] = d; }
      }
    }
  }

  /* heat the band the ring's front swept since last frame (prev..rad), so
     a slow frame can't leave gaps; strokes point outward */
  function ring(q, prev, rad) {
    var out = rad + q.w, inn = prev - q.w;
    var c0 = Math.max(0, Math.floor((q.x - out) / CELL)), c1 = Math.min(cols - 1, Math.floor((q.x + out) / CELL));
    var r0 = Math.max(0, Math.floor((q.y - out) / CELL)), r1 = Math.min(rows - 1, Math.floor((q.y + out) / CELL));
    for (var r = r0; r <= r1; r++) {
      var dy = r * CELL + CELL / 2 - q.y;
      for (var c = c0; c <= c1; c++) {
        var dx = c * CELL + CELL / 2 - q.x, d = Math.sqrt(dx * dx + dy * dy);
        if (d > out || d < inn) continue;
        var at = d < prev ? prev : d > rad ? rad : d;      /* nearest point of the swept band */
        var v = q.amp * (1 - Math.pow(at / q.max, q.pow)) * (1 - Math.abs(d - at) / q.w), i = r * cols + c;
        if (v > heat[i]) { heat[i] = v; warm[i] = q.warm; dir[i] = d < CELL ? 4 : quant(dx, dy); }
      }
    }
  }

  /* a click fades linearly as it spreads (hot centre, then a starburst);
     a ping holds its strength longer (pow 2), so it reads as a ring.
     Both shrink on small screens, where a full-size ring would cover the text. */
  function ripple(x, y, mine) {
    var k = Math.max(0.6, Math.min(1, Math.min(W, H) / 900));
    ripples.push(mine
      ? { x: x, y: y, t: 0, r: 0, v: 560 * k, max: 240 * k, amp: 1, pow: 1, warm: 1, w: 16 }
      : { x: x, y: y, t: 0, r: 0, v: (180 + Math.random() * 60) * k, max: (90 + Math.random() * 70) * k, amp: 0.6, pow: 2, warm: 0, w: 13 });
    wake();
  }

  function wake() {
    if (running) return;
    running = true;
    lastT = performance.now();
    requestAnimationFrame(tick);
  }

  function tick(now) {
    if (needResize) { needResize = false; resize(); }
    var inkBusy = path.length || ripples.length || inkLive;
    if (!inkBusy && now - lastSea < 33) {          /* the sea alone needs only 30 frames a second */
      if (seaOn()) requestAnimationFrame(tick); else running = false;
      return;
    }
    lastSea = now;
    var dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    dim += (dimTarget - dim) * Math.min(1, dt * 8);

    /* 1. heat along the pointer's path since the last frame. Speed is
          measured over the whole frame, so it doesn't depend on how
          often the mouse reports; a long gap means it was resting. */
    if (modalOpen()) { path.length = 0; lastX = null; }
    if (path.length) {
      var travel = 0, px = lastX, py = lastY;
      for (var p = 0; p < path.length; p += 3) {
        if (px !== null) travel += Math.sqrt((path[p] - px) * (path[p] - px) + (path[p + 1] - py) * (path[p + 1] - py));
        px = path[p]; py = path[p + 1];
      }
      var span = path[path.length - 1] - (lastX === null ? path[2] : lastTs);
      var inst = travel / Math.max(span, 8) * 1000;
      speed = span > 150 ? inst : speed + (inst - speed) * 0.5;
      var amp = Math.min(1, 0.5 + speed / 800) * dim, R = Math.min(68, 22 + speed * 0.03);
      for (p = 0; p < path.length; p += 3) {
        var x = path[p], y = path[p + 1];
        if (lastX !== null && (x !== lastX || y !== lastY)) stamp(lastX, lastY, x, y, R, amp);
        lastX = x; lastY = y;
      }
      lastTs = path[path.length - 1];
      path.length = 0;
    }

    /* 2. rings travelling outward */
    for (var k = ripples.length - 1; k >= 0; k--) {
      var q = ripples[k], rad = Math.min(q.max, q.v * q.t);
      ring(q, q.r, rad);
      q.r = rad;
      q.t += dt;
      if (rad >= q.max) ripples.splice(k, 1);
    }

    /* 3. move the sea on */
    var sea = seaOn() && seaU.length === cols * rows;
    if (sea) {
      seaT += dt;
      stir *= Math.pow(0.4, dt);
      rockAge += dt;
      if (rockAge > 0.2) { rockAge = 0; mapRocks(); }    /* cards move on hover and scroll */
    }

    /* 4. cool every cell (dh/dt = -(0.3 + 1.05h), a little over a second
          from hot to gone) and draw the ones still warm */
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var live = false, alpha = -1, k1 = dt * 0.3, k2 = dt * 1.05, clock = now / 75;
    var sig = 2 * 120 * 120, tick4 = (seaT * 4) | 0;
    var ph = seaT / PERIOD, run = surge(ph), rising = (ph - Math.floor(ph)) < 0.32;
    var crest0 = wMin + WAVELEN * (ph - Math.floor(ph));   /* the swell arriving now: it meets the low water as the rush begins */
    for (var r = 0; r < rows; r++) {
      var py = Math.round(r * CELL * dpr);
      for (var c = 0, i = r * cols; c < cols; c++, i++) {
        var h = heat[i];
        if (h === 0) {
          if (!sea) continue;
          var rk = rocks[i];
          if (rk === 1) continue;                      /* under a card */
          var u = seaU[i], v = seaV[i];
          if (stir > 0.05) {                           /* the water draws back from the pointer */
            var ddx = c * CELL + CELL / 2 - mx, ddy = r * CELL + CELL / 2 - my, dd = ddx * ddx + ddy * ddy;
            if (dd < 4 * sig) u += stir * 90 * Math.exp(-dd / sig);
          }
          /* the waterline, ragged along the shore */
          var edge = wMin + wRun * run + 30 * Math.sin(v * 0.006 + seaT * 0.21) + 14 * Math.sin(v * 0.019 - seaT * 0.37);
          var d = edge - u;                            /* > 0: in the water, this far from its edge */
          if (d < 0) continue;                         /* dry sand */
          var near = 1 - d / (seaSpan * 0.75);            /* 0 far out at sea, 1 at the shore */
          near = near < 0 ? 0 : near;
          var sg = -1, row = WAVE, sa = 0, hot = (seed[i] + tick4 * 37) & 15;
          if (d < 40) {                                /* the foam line at the water's edge */
            sg = d < 14 ? TILDE : d < 28 ? 10 : 7;
            row = rising && d < 28 && hot < 9 ? RED : FOAMROW;
            sa = rising ? 0.85 : 0.5 + 0.3 * run;
          } else {
            /* the swells: lines parallel to the shore, thicker as they come in */
            var q = (u - crest0 + 18 * Math.sin(v * 0.004 + 1.3)) / WAVELEN;
            q -= Math.floor(q); q = q > 0.5 ? 1 - q : q;               /* 0 on a crest, 0.5 halfway between */
            var thick = 0.12 + 0.2 * near * near;
            if (q < thick) {
              var k = 1 - q / thick;                   /* 1 on the crest line */
              var lv = k * (0.6 + 0.4 * near);
              sg = RAMP[Math.min(RAMP.length - 1, (lv * RAMP.length) | 0)];
              row = lv > 0.62 && hot < 3 + near * 9 ? RED : lv > 0.75 ? FOAMROW : WAVE + Math.min(3, (lv * 4) | 0);
              sa = 0.3 + 0.55 * lv;
            } else if (d < 90 && (hot & 3) === 0) {   /* bubbles left behind the foam */
              sg = 0; row = WAVE + 2; sa = 0.4 * (1 - d / 90);
            } else if (hot < 2) {                       /* a faint shimmer on open water */
              sg = hot ? 0 : 1; row = WAVE + 1; sa = 0.26;
            }
            if (rk === 2) {                            /* breaking against a card: foam laps its edge, red when a crest hits */
              var lap = 0.5 + 0.5 * Math.sin(seaT * 1.6 + v * 0.05 + (seed[i] & 7));
              if (q < thick * 1.6) { sg = 10; row = hot < 10 ? RED : FOAMROW; sa = 0.85; }
              else if (lap > 0.45) { sg = TILDE; row = FOAMROW; sa = 0.3 + 0.4 * lap * (0.4 + 0.6 * near); }
            }
          }
          if (sg < 0) continue;
          sa = Math.round(Math.min(0.95, sa * waveStrength) * 32) / 32;
          if (sa !== alpha) { ctx.globalAlpha = sa; alpha = sa; }
          ctx.drawImage(atlas, sg * S, row * S, S, S, Math.round(c * CELL * dpr), py, S, S);
          continue;
        }
        h -= k1 + k2 * h;
        if (h < 0.05) { heat[i] = 0; continue; }
        heat[i] = h;
        live = true;
        var g = h < 0.2 ? 0 : h < 0.36 ? 1 : h < 0.6 ? 2 + dir[i] : h < 0.8 ? 7 + (seed[i] & 3) : 11 + scramble(i, (clock + seed[i]) | 0);
        var s = (h - 0.25) * 2;
        s = s < 0 ? 0 : s > 1 ? 1 : s;
        var tier = Math.round(warm[i] * s * s * (3 - 2 * s) * (TIERS - 1));
        var a = Math.round(Math.min(0.95, (0.12 + 0.62 * h) * strength) * 32) / 32;
        if (a !== alpha) { ctx.globalAlpha = a; alpha = a; }
        ctx.drawImage(atlas, g * S, tier * S, S, S, Math.round(c * CELL * dpr), py, S, S);
      }
    }

    inkLive = live;
    if (live || ripples.length || sea) requestAnimationFrame(tick);
    else running = false;
  }

  /* the red dot: only on mouse/pen devices, matching the custom cursor */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      if (modalOpen()) { lastX = null; path.length = 0; return; }   /* a detail sheet is open: the paper rests */
      path.push(e.clientX, e.clientY, e.timeStamp || performance.now());
      if (mx > -1e4) stir = Math.min(1, stir + Math.sqrt((e.clientX - mx) * (e.clientX - mx) + (e.clientY - my) * (e.clientY - my)) / 150);
      mx = e.clientX; my = e.clientY;
      wake();
    }, { passive: true });

    /* pointer left the window: don't draw a line to where it comes back in */
    window.addEventListener('mouseout', function (e) {
      if (!e.relatedTarget) { lastX = null; path.length = 0; }
    });

    document.addEventListener('mouseover', function (e) {
      dimTarget = e.target.closest && e.target.closest(READING) ? 0.45 : 1;
    });
  }

  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch' && e.button === 0 && !modalOpen()) ripple(e.clientX, e.clientY, true);
  }, { passive: true });

  /* touch: a pan cancels the pointer, so a pointerup here is a tap */
  window.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'touch' && !modalOpen()) ripple(e.clientX, e.clientY, true);
  }, { passive: true });

  window.addEventListener('resize', function () { needResize = true; wake(); });

  /* new theme, new inks */
  new MutationObserver(buildAtlas).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });

  resize();
  document.addEventListener('visibilitychange', function () { if (seaOn()) wake(); });
  new MutationObserver(function () { if (seaOn()) wake(); })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  wake();

  /* redraw the glyphs once the web font has arrived */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(buildAtlas);

  /* allocate the bitmap and upload the atlas while the page is idle, so the
     first ping or mouse move doesn't pay for it */
  (window.requestIdleCallback || function (f) { return setTimeout(f, 300); })(function () {
    ctx.drawImage(atlas, 0, 0, 1, 1, 0, 0, 1, 1);
    ctx.clearRect(0, 0, 1, 1);
  });
})();
