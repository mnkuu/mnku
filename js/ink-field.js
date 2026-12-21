/* The ASCII layer over the sheet background (styles: "Ink field" in the stylesheet).
   Every 14px cell holds a heat value that only ever cools: the red dot
   leaves a light trail of heat along its path, a little stronger the
   faster it moves (clicks and taps no longer send rings).
   Hot cells scramble dense glyphs in signal red; as they cool they settle
   through  + x = *,  then flow strokes  - \ | /  pointing along the motion,
   then  :  and a dot in drafting blue, and vanish. Glyphs are pre-drawn
   into a small sprite atlas, so a frame is a few hundred image copies,
   and the loop sleeps whenever the field is empty.
   Under the ink runs the sea, seen from above: a beach with the water on
   the right, modelled as a small physical system.
     - Swells arrive one every 6-10 s within ~10 degrees of shore-normal.
       Each is sampled every 20px along the shore, so it can bend.
     - Shallow-water speed: every sample moves at c ~ sqrt(depth), and the
       depth falls toward the shore, so crests slow down and bunch up, and
       a slanted crest turns to meet the beach square-on (refraction).
     - Shoaling: height grows as depth^-1/4 (Green's law). A sample breaks
       once its height passes a fixed share of the depth, so big swells
       break farther out. Broken water runs on as a foaming bore.
     - Waves in shallow water all travel at one speed, so they can't pass
       each other; a slightly faster (taller) one that catches the one
       ahead merges into it, heights adding as energy.
     - The bore reaching the sand throws a sheet of water up the beach
       (swash): it decelerates under gravity, stops, and slides back
       (backwash), leaving wet sand that slowly dries.
     - Foam left by breaking waves lingers and fades.
     - The dry sand has a faint grain and a few seashells; now and then a
       seagull glides over.
   Only greys, white and red: water in four greys, foam in white (charcoal
   on the light theme), red on breaking crests and the uprushing edge, less
   of it on the dark theme (--wave-red-share). The pointer pushes the water
   back. At most 30 frames a second; stops while the tab is hidden. */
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
  var atlasReady = false, strength = 1, waveStrength = 1, redShare = 1;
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
  var seaU = new Float32Array(0), seaV = new Float32Array(0);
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
    redShare = parseFloat(token('--wave-red-share', '1'));
    if (isNaN(redShare)) redShare = 1;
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
  var SHORE = 0.55;                                /* the still-water shoreline, as a share of the window */
  var DV = 20;                                     /* px between samples along the shore */
  var C0 = 46;                                     /* px/s: swell speed far out */
  var KB = 62;                                     /* breaks when height * KB > distance to shore */
  var G = 70;                                      /* px/s^2: how hard gravity pulls the swash back */
  var seaSpan = 1, wMin = 0, vMin = 0, NV = 0;
  var shoreOff = new Float32Array(0);              /* gentle bays and points along the shore */
  var swE = new Float32Array(0), swW = new Float32Array(0), wet = new Float32Array(0);   /* swash reach, its speed, wet sand */
  var foam = new Float32Array(0);
  var swells = [], nextSwell = 0;

  /* each cell's place on the beach: U runs with the swells, from the far edge
     of the sea toward the shore; V runs along the shore */
  function measureSea() {
    var n = cols * rows;
    seaU = new Float32Array(n); seaV = new Float32Array(n); foam = new Float32Array(n);
    var u0 = Math.min(0, W * TX) + Math.min(0, H * TY);        /* the most upstream corner */
    seaSpan = Math.abs(W * TX) + Math.abs(H * TY);
    wMin = seaSpan * SHORE;
    var lo = 1e9, hi = -1e9;
    for (var r = 0, i = 0; r < rows; r++) {
      var y = r * CELL + CELL / 2;
      for (var c = 0; c < cols; c++, i++) {
        var x = c * CELL + CELL / 2;
        seaU[i] = x * TX + y * TY - u0;
        var v = seaV[i] = -x * TY + y * TX;
        if (v < lo) lo = v; if (v > hi) hi = v;
      }
    }
    vMin = lo - DV; NV = Math.ceil((hi - lo) / DV) + 3;
    shoreOff = new Float32Array(NV);
    var p1 = Math.random() * 6.28, p2 = Math.random() * 6.28;
    for (var j = 0; j < NV; j++) {
      var vv = vMin + j * DV;
      shoreOff[j] = 20 * Math.sin(vv * 0.005 + p1) + 8 * Math.sin(vv * 0.016 + p2);
    }
    swE = new Float32Array(NV); swW = new Float32Array(NV); wet = new Float32Array(NV);
    swells = []; nextSwell = 0;
    for (var t = 0; t < 400; t++) stepSea(0.1);    /* start with a beach already in motion */
  }

  function spawnSwell() {
    var th = (Math.random() - 0.5) * 0.35, tn = Math.tan(th);   /* up to ~10 degrees off square-on */
    var a0 = 0.65 + Math.random() * 0.8, ph = Math.random() * 6.28, span = NV * DV;
    var o = { s: new Float32Array(NV), a: new Float32Array(NV), br: new Uint8Array(NV), hb: new Float32Array(NV) };
    for (var j = 0; j < NV; j++) {
      o.s[j] = -60 - (j * DV - span / 2) * tn - Math.abs(tn) * span / 2;
      o.a[j] = a0 * (0.72 + 0.28 * Math.sin(j * DV * 0.004 + ph));   /* a swell is taller in some stretches */
    }
    swells.push(o);
  }

  /* seagulls: one at a time, gliding across with a slow flap */
  var gulls = [], nextGull = 6;
  function stepGulls(dt) {
    nextGull -= dt;
    if (nextGull <= 0 && gulls.length < 2) {
      var ltr = Math.random() < 0.5;
      gulls.push({ x: ltr ? -40 : W + 40, y: H * (0.12 + Math.random() * 0.6), vx: (ltr ? 1 : -1) * (45 + Math.random() * 25),
                   vy: (Math.random() - 0.5) * 12, ph: Math.random() * 6.28, t: 0 });
      nextGull = 18 + Math.random() * 22;
    }
    for (var k = gulls.length - 1; k >= 0; k--) {
      var g = gulls[k];
      g.t += dt; g.x += g.vx * dt; g.y += (g.vy + 10 * Math.sin(g.t * 0.6 + g.ph)) * dt;
      if (g.x < -80 || g.x > W + 80) gulls.splice(k, 1);
    }
  }
  function drawGulls() {
    var a = Math.round(Math.min(0.95, 0.7 * waveStrength) * 32) / 32;
    ctx.globalAlpha = a;
    for (var k = 0; k < gulls.length; k++) {
      var g = gulls[k], up = ((g.t * 2.2 + g.ph) | 0) % 3 !== 2;   /* glide, glide, flap */
      var B = Math.round(S * 2.1), x = Math.round(g.x * dpr), y = Math.round(g.y * dpr), step = Math.round(B * 0.55);
      ctx.drawImage(atlas, (up ? 3 : 2) * S, (WAVE + 3) * S, S, S, x - step, y, B, B);   /* \  or - */
      ctx.drawImage(atlas, (up ? 5 : 2) * S, (WAVE + 3) * S, S, S, x, y, B, B);          /* /  or - */
    }
    return a;
  }

  function stepSea(dt) {
    nextSwell -= dt;
    if (nextSwell <= 0) { spawnSwell(); nextSwell = 6 + Math.random() * 4; }
    var D0 = wMin;
    for (var k = swells.length - 1; k >= 0; k--) {
      var o = swells[k], alive = false;
      for (var j = 0; j < NV; j++) {
        if (o.a[j] <= 0) continue;
        alive = true;
        var d = wMin + shoreOff[j] - o.s[j];                    /* distance to the still shoreline: depth goes with it */
        var D = d < 18 ? 18 : d;
        var c = C0 * Math.min(1.08, Math.sqrt(D / D0));          /* c ~ sqrt(g h) */
        if (!o.br[j]) {
          c *= 1 + 0.1 * (o.a[j] - 1);                           /* taller waves run a touch faster */
          var hgt = o.a[j] * Math.min(2.4, Math.pow(D0 / D, 0.25));   /* Green's law */
          if (hgt * KB > d) { o.br[j] = 1; o.hb[j] = hgt; }
        }
        o.s[j] += c * dt;
        if (d <= 0) {                                            /* the bore reaches the sand: swash */
          var runup = 30 + 52 * (o.br[j] ? o.hb[j] : o.a[j]);
          var w0 = Math.sqrt(2 * G * runup);
          if (swW[j] < w0) swW[j] = w0;
          o.a[j] = 0;
        }
      }
      if (!alive) swells.splice(k, 1);
    }
    /* swells are kept oldest first: a later one that catches the one ahead merges into it */
    for (k = swells.length - 1; k >= 1; k--) {
      var back = swells[k], ahead = swells[k - 1];
      for (j = 0; j < NV; j++) {
        if (back.a[j] > 0 && ahead.a[j] > 0 && back.s[j] > ahead.s[j] - 16) {
          ahead.a[j] = Math.min(2.2, Math.sqrt(ahead.a[j] * ahead.a[j] + back.a[j] * back.a[j]));
          if (back.br[j]) { ahead.br[j] = 1; ahead.hb[j] = Math.max(ahead.hb[j], back.hb[j]); }
          back.a[j] = 0;
        }
      }
    }
    /* swash: up the slope against gravity, back down slowed by the sand */
    for (j = 0; j < NV; j++) {
      var w = swW[j];
      w -= (w > 0 ? G : G * 0.6) * dt;
      if (w < -38) w = -38;
      var e = swE[j] + w * dt;
      if (e <= 0) { e = 0; w = 0; }
      swE[j] = e; swW[j] = w;
      wet[j] = Math.max(wet[j] - dt * 9, e);                    /* wet sand dries back toward the water */
    }
    for (j = 1; j < NV - 1; j++) swE[j] += 0.12 * (swE[j - 1] + swE[j + 1] - 2 * swE[j]);   /* the sheet spreads along the shore */
    var fk = Math.exp(-dt / 4);
    for (j = 0; j < foam.length; j++) if (foam[j] > 0.01) foam[j] *= fk; else foam[j] = 0;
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
      var amp = Math.min(0.62, 0.3 + speed / 1500) * dim, R = Math.min(38, 14 + speed * 0.016);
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
      stepSea(dt);
      stepGulls(dt);
    }

    /* 4. cool every cell (dh/dt = -(0.3 + 1.05h), a little over a second
          from hot to gone) and draw the ones still warm */
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var live = false, alpha = -1, k1 = dt * 0.3, k2 = dt * 1.05, clock = now / 75;
    var sig = 2 * 120 * 120, tick4 = (seaT * 4) | 0;
    var nsw = swells.length;
    var sandRow = Math.floor(window.scrollY / CELL), sandOff = Math.round((window.scrollY - sandRow * CELL) * dpr);
    var shellA = Math.round(Math.min(0.95, 0.75 * waveStrength) * 32) / 32, grainA = Math.round(Math.min(0.95, 0.13 * waveStrength) * 32) / 32;
    var big = Math.round(S * 1.45), bigPad = Math.round((big - S) / 2);
    for (var r = 0; r < rows; r++) {
      var py = Math.round(r * CELL * dpr);
      for (var c = 0, i = r * cols; c < cols; c++, i++) {
        var h = heat[i];
        if (h === 0) {
          if (!sea) continue;
          var u = seaU[i], v = seaV[i];
          if (stir > 0.05) {                           /* the water draws back from the pointer */
            var ddx = c * CELL + CELL / 2 - mx, ddy = r * CELL + CELL / 2 - my, dd = ddx * ddx + ddy * ddy;
            if (dd < 4 * sig) u += stir * 90 * Math.exp(-dd / sig);
          }
          var fj = (v - vMin) / DV, j0 = fj | 0, ft = fj - j0;
          if (j0 < 0) { j0 = 0; ft = 0; } else if (j0 >= NV - 1) { j0 = NV - 2; ft = 1; }
          var jn = ft < 0.5 ? j0 : j0 + 1;
          var shore = wMin + shoreOff[j0] + (shoreOff[j0 + 1] - shoreOff[j0]) * ft;
          var reach = swE[j0] + (swE[j0 + 1] - swE[j0]) * ft;
          var d = shore - u;                           /* > 0: out past the still shoreline */
          var sg = -1, row = WAVE, sa = 0, hot = (seed[i] + tick4 * 37) & 15;
          if (d < -reach) {                            /* dry sand, or wet where the last swash reached */
            var wt = wet[j0] + (wet[j0 + 1] - wet[j0]) * ft;
            if (-d < wt && (seed[i] & 7) === 0) { sg = 0; row = WAVE + 1; sa = 0.16 + 0.14 * (1 + (d + wt) / Math.max(1, wt)); }
            else {
              /* the sand's grain and shells belong to the page, not the window:
                 they're hashed by page row and drawn shifted, so they scroll by */
              var hs = Math.imul(c + 1, 0x9E3779B1) ^ Math.imul(r + sandRow + 7919, 0x85EBCA77);
              hs = Math.imul(hs ^ (hs >>> 15), 0x2C1B3C6D); hs = (hs ^ (hs >>> 12)) >>> 0;
              if ((hs & 255) === 7 && -d > 50) {           /* a seashell, about one cell in two hundred and fifty */
                if (shellA !== alpha) { ctx.globalAlpha = shellA; alpha = shellA; }
                ctx.drawImage(atlas, 12 * S, ((hs & 4096) && redShare > 0.5 ? RED : FOAMROW) * S, S, S,
                              Math.round(c * CELL * dpr) - bigPad, py - sandOff - bigPad, big, big);
              } else if ((hs & 15) === 3) {                /* the grain of the sand */
                if (grainA !== alpha) { ctx.globalAlpha = grainA; alpha = grainA; }
                ctx.drawImage(atlas, ((hs & 64) ? 1 : 0) * S, (WAVE + 1) * S, S, S, Math.round(c * CELL * dpr), py - sandOff, S, S);
              }
              continue;
            }
          } else if (d < 0) {                          /* the swash: a thin sheet running up the sand */
            var de = reach + d;                        /* distance back from its leading edge */
            if (de < 14) {
              sg = TILDE;
              row = swW[jn] > 8 && hot < 9 * redShare ? RED : FOAMROW;
              sa = swW[jn] > 8 ? 0.85 : 0.55;
              foam[i] = Math.max(foam[i], 0.7);
            } else if (foam[i] > 0.1 && (seed[i] & 3) < foam[i] * 5) { sg = (seed[i] & 4) ? 0 : 1; row = FOAMROW; sa = 0.2 + 0.4 * foam[i]; }
            else if ((hot & 7) === 0) { sg = 0; row = WAVE + 2; sa = 0.3; }
          } else {
            /* the swells: a steep face toward the shore, a long gentle back */
            var k = 0, kb = 0, cap = false;
            for (var sw = 0; sw < nsw; sw++) {
              var o = swells[sw], am = o.a[jn];
              if (am <= 0) continue;
              var dist = u - (o.s[j0] + (o.s[j0 + 1] - o.s[j0]) * ft);
              var kk;
              if (o.br[jn]) {
                var bh = d / KB; if (bh < 0.3) bh = 0.3;              /* a bore: height held to the depth */
                kk = dist >= 0 ? 1 - dist / 9 : 1 + dist / (26 + 26 * bh);
              } else {
                var hg = am * Math.min(2.4, Math.pow(wMin / Math.max(18, d), 0.25));
                kk = dist >= 0 ? 1 - dist / (5 + 5 * hg) : 1 + dist / (12 + 22 * hg);
                kk *= Math.min(1, hg / 1.6);
              }
              if (kk > k) {
                k = kk; kb = o.br[jn];
                cap = !kb && kk > 0.7 && hg * KB > d * 0.85;           /* about to break: whitecap */
              }
            }
            if (kb && k > 0) {                         /* breaking: turbulent foam */
              sg = k > 0.7 ? 11 : k > 0.4 ? 10 : TILDE;
              row = k > 0.55 && hot < 8 * redShare ? RED : FOAMROW;
              sa = 0.45 + 0.45 * k;
              if (foam[i] < 0.9 * k) foam[i] = 0.9 * k;
            } else if (cap) {                          /* a whitecap on a crest about to break */
              sg = 10; row = hot < 6 * redShare ? RED : FOAMROW; sa = 0.8;
            } else if (k > 0) {
              var lv = k;
              sg = RAMP[Math.min(RAMP.length - 1, (lv * RAMP.length) | 0)];
              row = WAVE + Math.min(3, (lv * 4) | 0);
              sa = 0.3 + 0.5 * lv;
            } else if (foam[i] > 0.08 && (seed[i] & 3) < foam[i] * 5) {   /* foam left behind, fading */
              sg = (seed[i] & 4) ? 0 : 1; row = FOAMROW; sa = 0.18 + 0.45 * foam[i];
            } else if (hot < 2) {                      /* a faint shimmer on open water */
              sg = hot ? 0 : 1; row = WAVE + 1; sa = 0.24;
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

    if (sea && gulls.length) alpha = drawGulls();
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
