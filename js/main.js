/* ---------- Custom cursor ---------- */
(function () {
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  var motionOK = window.matchMedia('(prefers-reduced-motion: no-preference)');
  if (!fine.matches || !motionOK.matches) return;

  var dot = document.querySelector('.cursor-dot');
  var ring = document.querySelector('.cursor-ring');
  if (!dot || !ring) return;

  document.documentElement.classList.add('cursor-fx');

  /* anything matching this list makes the disc grow and pulse */
  var HOT = 'a, button, [role="button"], [data-bs-toggle], input, select, textarea, label, summary';

  var tx = window.innerWidth / 2, ty = window.innerHeight / 2;
  var rx = tx, ry = ty;
  var shown = false;

  window.addEventListener('mousemove', function (e) {
    tx = e.clientX; ty = e.clientY;
    if (!shown) {
      shown = true; rx = tx; ry = ty;
      dot.classList.add('is-on'); ring.classList.add('is-on');
    }
  }, { passive: true });

  window.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget) { /* pointer left the window */
      shown = false;
      dot.classList.remove('is-on'); ring.classList.remove('is-on');
    }
  });

  document.addEventListener('mouseover', function (e) {
    var hot = !!(e.target.closest && e.target.closest(HOT));
    ring.classList.toggle('is-engaged', hot);
  });

  window.addEventListener('mousedown', function () { ring.classList.add('is-pressed'); });
  window.addEventListener('mouseup',   function () { ring.classList.remove('is-pressed'); });

  /* dot tracks instantly; disc eases toward it for the trailing feel */
  (function loop() {
    rx += (tx - rx) * 0.35;
    ry += (ty - ry) * 0.35;
    dot.style.transform  = 'translate3d(' + (tx - 3)  + 'px,' + (ty - 3)  + 'px,0)';
    ring.style.transform = 'translate3d(' + (rx - 32) + 'px,' + (ry - 32) + 'px,0)';
    window.requestAnimationFrame(loop);
  })();
})();

/* ---------- Magnetic buttons ----------
   (styles: "Magnetic buttons"). While the pointer is within REACH px of a
   button, the button's label leans toward it and the button itself follows
   a little; a spring carries both back when the pointer leaves. Mouse and
   trackpad only, and skipped for visitors who asked for reduced motion.
   To change which buttons take part, edit TARGETS.
   The rotating name rings are pulled letter by letter: as the ring turns
   past the pointer, the letters nearest to it lift off the circle toward
   it. To switch that off, set RING_OUT, RING_IN and RING_SIDE to 0. */
(function () {
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  var motionOK = window.matchMedia('(prefers-reduced-motion: no-preference)');
  if (!fine.matches || !motionOK.matches) return;
  if (!(window.CSS && CSS.supports && CSS.supports('translate', '1px 1px'))) return;

  var TARGETS = '.updates-btn, .site-nav .nav-link, .site-nav .navbar-brand, .theme-toggle, .pub-btn, .dial-badge';
  var REACH = 70;                  /* how far outside a button the pull starts, in px */
  var PULL = 0.3;                  /* the label covers this share of the distance to the pointer... */
  var MAX_X = 12, MAX_Y = 6;       /* ...up to this many px, so it never leaves its button */
  var SHELL = 0.4;                 /* the button moves this share of what its label moves; 0 = label only */
  var STIFF = 0.045, DAMP = 0.8;   /* the spring, per 1/120 s: higher STIFF is snappier, higher DAMP bouncier */

  /* the name rings, measured in ring units: the dial is 100 wide and the letters sit on a circle of radius 35 */
  var RING_REACH = 26;             /* a letter feels the pointer from this far away */
  var RING_OUT = 5;                /* most a letter moves outward, away from the photo */
  var RING_IN = 2;                 /* most it moves inward: any more and it slides under the photo */
  var RING_SIDE = 1.2;             /* most it slides along the circle toward the pointer */
  var RING_MID = 37.5;             /* radius of the middle of a letter */

  /* wrap each button's contents, so the label can move apart from the button */
  var items = Array.prototype.map.call(document.querySelectorAll(TARGETS), function (el) {
    var inner = document.createElement('span');
    inner.className = 'mag-in';
    while (el.firstChild) inner.appendChild(el.firstChild);
    el.appendChild(inner);
    return { el: el, inner: inner, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, on: false };
  });
  var rings = Array.prototype.map.call(document.querySelectorAll('.ring-text'), function (svg) {
    return { svg: svg, text: svg.querySelector('.circular-text'), box: svg.closest('.circle-container'), g: null, on: false };
  }).filter(function (ring) { return ring.text && ring.box && ring.text.getStartPositionOfChar; });

  if (!items.length && !rings.length) return;

  var mx = 0, my = 0, inside = false, running = false, last = 0;

  /* where each letter of a ring sits on its circle (its angle), read while the
     ring is at rest. Fails quietly while the ring is not drawn (a closed sheet). */
  function measureRing(ring) {
    ring.g = null;
    try {
      var t = ring.text, n = t.getNumberOfChars(), g = [];
      for (var i = 0; i < n; i++) {
        var a = t.getStartPositionOfChar(i), b = t.getEndPositionOfChar(i);
        g.push({ ang: Math.atan2((a.y + b.y) / 2 - 50, (a.x + b.x) / 2 - 50),
                 edge: Math.min(1, i / 2, (n - 1 - i) / 2),   /* the first and last letters must not slide off the ends of the path */
                 a: 0, b: 0, va: 0, vb: 0, ta: 0, tb: 0 });
      }
      if (g.length) ring.g = g;
    } catch (e) {}
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  function tick(now) {
    var steps = Math.max(1, Math.min(6, Math.round((now - last) * 0.12)));   /* 120 spring steps a second on any display */
    last = now;
    /* while a detail sheet is open, only the buttons inside it respond */
    var blocked = document.body.classList.contains('modal-open');
    var sheet = blocked ? document.querySelector('.modal.show') : null;

    /* read: where the pointer is relative to each button at rest */
    items.forEach(function (it) {
      it.tx = it.ty = 0;
      if (!inside || (blocked && !(sheet && sheet.contains(it.el)))) return;
      var r = it.el.getBoundingClientRect();
      if (!r.width) return;                                                  /* hidden, e.g. inside a closed sheet */
      var dx = mx - (r.left + r.width / 2 - it.x * SHELL);
      var dy = my - (r.top + r.height / 2 - it.y * SHELL);
      var ox = Math.max(Math.abs(dx) - r.width / 2, 0), oy = Math.max(Math.abs(dy) - r.height / 2, 0);
      var gap = Math.sqrt(ox * ox + oy * oy);                                /* distance from the button's edge */
      if (gap >= REACH) return;
      var s = 1 - gap / REACH;
      s = s * s * (3 - 2 * s);
      var lx = Math.min(r.width * 0.14, MAX_X), ly = Math.min(r.height * 0.16, MAX_Y);
      it.tx = Math.max(-lx, Math.min(lx, dx * PULL)) * s;
      it.ty = Math.max(-ly, Math.min(ly, dy * PULL)) * s;
    });

    /* write: step each spring and move what changed */
    var busy = false;
    items.forEach(function (it) {
      for (var i = 0; i < steps; i++) {
        it.vx = (it.vx + (it.tx - it.x) * STIFF) * DAMP; it.x += it.vx;
        it.vy = (it.vy + (it.ty - it.y) * STIFF) * DAMP; it.y += it.vy;
      }
      if (Math.abs(it.tx - it.x) + Math.abs(it.ty - it.y) + Math.abs(it.vx) + Math.abs(it.vy) < 0.04) {
        it.x = it.tx; it.y = it.ty; it.vx = it.vy = 0;
      } else {
        busy = true;
      }
      var moved = it.x !== 0 || it.y !== 0;
      if (!moved && !it.on) return;
      it.on = moved;
      it.inner.style.translate = moved ? it.x.toFixed(2) + 'px ' + it.y.toFixed(2) + 'px' : '';
      it.el.style.translate = moved && SHELL ? (it.x * SHELL).toFixed(2) + 'px ' + (it.y * SHELL).toFixed(2) + 'px' : '';
    });

    /* the name rings. a = a letter's shift along the circle, b = its shift outward */
    rings.forEach(function (ring) {
      var near = false, ux = 0, uy = 0;
      if (inside && !(blocked && !(sheet && sheet.contains(ring.svg)))) {
        var r = ring.box.getBoundingClientRect();
        if (r.width) {
          /* the pointer in ring units, measured from the middle of the dial */
          ux = (mx - r.left - r.width / 2) * 100 / r.width;
          uy = (my - r.top - r.height / 2) * 100 / r.height;
          near = ux * ux + uy * uy < Math.pow(RING_MID + RING_REACH, 2);
        }
      }
      if (near && !ring.on) measureRing(ring);
      if (!ring.g) return;

      if (near) {
        /* the ring is turning: undo its current angle, so the pointer is in the letters' own frame */
        var m = /matrix\(([^)]+)\)/.exec(getComputedStyle(ring.svg).transform), q = m ? m[1].split(',') : null;
        var rot = q ? Math.atan2(+q[1], +q[0]) : 0, cs = Math.cos(rot), sn = Math.sin(rot);
        var lx = ux * cs + uy * sn, ly = uy * cs - ux * sn;
      }

      var moving = false, dxs = [], dys = [], pa = 0, pb = 0;
      ring.g.forEach(function (c) {
        c.ta = c.tb = 0;
        if (near) {
          var nx = Math.cos(c.ang), ny = Math.sin(c.ang);                    /* outward at this letter */
          var dx = lx - nx * RING_MID, dy = ly - ny * RING_MID, d = Math.sqrt(dx * dx + dy * dy);
          if (d < RING_REACH && d > 0.01) {
            var s = 1 - d / RING_REACH;
            s = s * s * (3 - 2 * s);
            var pull = Math.min(s * RING_OUT, d * 0.7) / d;                  /* never past the pointer itself */
            c.tb = clamp((dx * nx + dy * ny) * pull, -RING_IN, RING_OUT);
            c.ta = clamp((dy * nx - dx * ny) * pull, -RING_SIDE, RING_SIDE) * c.edge;
          }
        }
        for (var i = 0; i < steps; i++) {
          c.va = (c.va + (c.ta - c.a) * STIFF) * DAMP; c.a += c.va;
          c.vb = (c.vb + (c.tb - c.b) * STIFF) * DAMP; c.b += c.vb;
        }
        if (Math.abs(c.ta - c.a) + Math.abs(c.tb - c.b) + Math.abs(c.va) + Math.abs(c.vb) < 0.01) {
          c.a = c.ta; c.b = c.tb; c.va = c.vb = 0;
        } else {
          busy = true;
        }
        if (c.a !== 0 || c.b !== 0) moving = true;
        /* dx and dy each add to the letter before, so every letter gets the difference.
           On a path, dx runs along it and a positive dy points inward. */
        dxs.push((c.a - pa).toFixed(2)); dys.push((pb - c.b).toFixed(2));
        pa = c.a; pb = c.b;
      });

      if (near) busy = true;                                                 /* the ring keeps turning under a resting pointer */
      if (moving) {
        ring.text.setAttribute('dx', dxs.join(' '));
        ring.text.setAttribute('dy', dys.join(' '));
        ring.on = true;
      } else if (ring.on) {
        ring.text.removeAttribute('dx');
        ring.text.removeAttribute('dy');
        ring.on = false;
      }
    });

    if (busy) requestAnimationFrame(tick); else running = false;
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    mx = e.clientX; my = e.clientY; inside = true;
    wake();
  }, { passive: true });

  window.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget) { inside = false; wake(); }   /* pointer left the window */
  });

  /* the page can move under a resting pointer */
  window.addEventListener('scroll', wake, { passive: true });
})();

/* ---------- Scroll reveal: cards, skill graph, contact block ---------- */
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var targets = [];
  document.querySelectorAll('.blur-on-hover').forEach(function (card) {
    targets.push(card.closest('[class*="col-"]') || card);
  });
  document.querySelectorAll('.sg').forEach(function (el) { targets.push(el); });
  var contact = document.querySelector('#contact .title-block');
  if (contact) targets.push(contact);

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

  targets.forEach(function (el, i) {
    el.classList.add('reveal');
    el.style.transitionDelay = (i % 3) * 80 + 'ms';
    io.observe(el);
  });
})();

/* ---------- Decoding text: section titles, sheet titles, button labels ----------
   (styles: "Decoding text" under "Scroll reveal"). The letters of a title or
   a button label flicker through the ink field's glyphs, one after another
   from the left, before each becomes the real letter.
     section titles  once, when they scroll into view (with the dimension
                     line above the section drawing outward)
     sheet titles    every time a detail sheet opens
   Cards and buttons stay readable: their labels never scramble.
   Skipped for visitors who asked for reduced motion. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

  var TITLES = '.section-heading';
  var SHEET_TITLES = '.modal-title';
  var BUTTON_SPEED = 0.6;                /* the nav brand runs in this share of a title's time */

  var HOT = '#$80&?', WARM = '+x=*';     /* glyphs the ink field cools through, minus the widest ones */
  var SLIM = '|/\\!';                    /* for narrow letters (i, j, l, t...), so glyphs do not pile up */
  var STAGGER = 40;                      /* ms between one letter starting and the next */
  var HOT_MS = 260, WARM_MS = 90;        /* how long a letter spends on each kind of glyph */
  var FLICKER = 45;                      /* ms each glyph is shown */

  function pick(set) { return set.charAt(Math.floor(Math.random() * set.length)); }

  /* The element that holds a title's or button's words. Loose text (next to an
     icon, say) is wrapped in a span so it can be worked on alone. Anything
     with more than one piece of text is left alone. */
  function labelOf(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), node, found = null;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue.trim()) continue;
      if (found) return null;
      found = node;
    }
    if (!found) return null;
    var parent = found.parentNode;
    if (parent !== el && parent.childNodes.length === 1 && !parent.classList.contains('mag-in')) return parent;
    return wrap(found);
  }

  function wrap(textNode) {
    var span = document.createElement('span');
    textNode.parentNode.replaceChild(span, textNode);
    span.appendChild(textNode);
    return span;
  }

  /* opts.typed  true: letters are invisible until their turn and glow red (titles)
                 false: letters stay readable and scramble in place (buttons)
     opts.speed  1 = a title's pace */
  function decode(label, opts) {
    label.classList.remove('title-wait');
    if (label._decoding || !label.getBoundingClientRect().width) return;
    label._decoding = true;

    var text = label.textContent, k = opts.speed || 1, chars = [];

    /* a one-line label keeps its exact width for the duration: split letters lose
       their kerning, which would otherwise nudge a button's width by a pixel */
    var pinned = label.getClientRects().length === 1;
    if (pinned) {
      label.style.width = label.getBoundingClientRect().width.toFixed(2) + 'px';
      label.style.display = 'inline-block';
      label.style.whiteSpace = 'nowrap';
    }

    /* screen readers keep reading the real words (an invisible copy) while the letters are split up */
    label.textContent = '';
    var plain = document.createElement('span');
    plain.className = 'visually-hidden';
    plain.textContent = text;
    label.appendChild(plain);
    text.split(/(\s+)/).forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part)) { label.appendChild(document.createTextNode(' ')); return; }
      var word = document.createElement('span');           /* a word never breaks across lines */
      word.className = 'title-word';
      word.setAttribute('aria-hidden', 'true');
      Array.from(part).forEach(function (ch) {
        var el = document.createElement('span');
        el.className = 'title-char';
        el.textContent = ch;
        word.appendChild(el);
        chars.push({ el: el, ch: ch, step: -1, done: false });
      });
      label.appendChild(word);
    });

    /* measure every letter, then pin its width so the changing glyphs cannot push its neighbours */
    var em = parseFloat(getComputedStyle(label).fontSize) || 16;
    chars.forEach(function (c) { c.w = c.el.getBoundingClientRect().width; c.slim = c.w < em * 0.4; });
    chars.forEach(function (c) {
      c.el.style.width = c.w.toFixed(2) + 'px';
      if (opts.typed) c.el.classList.add('is-hot', 'is-unlit');
    });

    function finish() {
      label.textContent = text;
      if (pinned) label.style.width = label.style.display = label.style.whiteSpace = '';
      label._decoding = false;
    }

    var t0 = performance.now();
    requestAnimationFrame(function frame(now) {
      var left = 0;
      chars.forEach(function (c, i) {
        if (c.done) return;
        var u = (now - t0) / k - i * STAGGER;
        if (u < 0) { left++; return; }
        if (u >= HOT_MS + WARM_MS) {
          c.done = true;
          c.el.textContent = c.ch;
          c.el.classList.remove('is-hot', 'is-unlit');
          return;
        }
        left++;
        var step = Math.floor(u / FLICKER);
        if (step === c.step) return;
        c.step = step;
        c.el.classList.remove('is-unlit');
        c.el.textContent = pick(c.slim ? SLIM : u < HOT_MS ? HOT : WARM);
      });
      if (left) { requestAnimationFrame(frame); return; }
      /* a title first cools from red to ink; then the plain words go back */
      if (opts.typed) setTimeout(finish, 460); else finish();
    });
  }

  /* lets other scripts (the nav brand) scramble a label the same way */
  window.siteDecode = function (label) { decode(label, { speed: BUTTON_SPEED }); };

  function start() {
    var seen = [];                                         /* element -> what to do when it comes into view */
    function watch(el, fn) { seen.push([el, fn]); io.observe(el); }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        seen.forEach(function (pair) { if (pair[0] === entry.target) pair[1](); });
      });
    }, { threshold: 0.6, rootMargin: '0px 0px -8% 0px' });

    /* section titles, and the dimension line above each section */
    Array.prototype.forEach.call(document.querySelectorAll(TITLES), function (h) {
      var label = labelOf(h);
      if (!label) return;
      label.classList.add('title-wait');
      watch(h, function () { decode(label, { typed: true }); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('hr.title-spacer'), function (hr) {
      hr.classList.add('rule-wait');
      watch(hr, function () { hr.classList.add('is-in'); });
    });

    /* sheet titles: hidden as the sheet starts to open, decoded as soon as it is laid out */
    Array.prototype.forEach.call(document.querySelectorAll(SHEET_TITLES), function (title) {
      var label = labelOf(title), sheet = title.closest('.modal');
      if (!label || !sheet) return;
      sheet.addEventListener('show.bs.modal', function (e) {
        if (e.target !== sheet || label._decoding) return;
        label.classList.add('title-wait');
        var tries = 0;
        (function wait() {
          if (label.getBoundingClientRect().width || ++tries > 40) decode(label, { typed: true });
          else requestAnimationFrame(wait);
        })();
      });
    });

  }

  /* letter widths are measured, so wait for the web fonts */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start, start); else start();
})();

/* ---------- Ring text fit ----------
   Scale each ring so its text fills the circle without ever clipping.
   Iterative: re-measures after every adjustment and aims just under the
   true circumference (219.91), so engines whose text measurement differs
   slightly from their rendering (mobile WebKit) can only err into the
   invisible seam space, never into dropped glyphs. */
(function () {
  var TARGET = 218.6; /* 2 * pi * 35 minus safety slack */
  function fitRings() {
    document.querySelectorAll('.circular-text').forEach(function (t) {
      try {
        t.style.fontSize = '';
        var size = parseFloat(window.getComputedStyle(t).fontSize) || 7;
        for (var i = 0; i < 4; i++) {
          var len = t.getComputedTextLength();
          if (!len) return; /* not rendered yet (e.g. its modal is closed) */
          if (Math.abs(len - TARGET) < 0.3) break;
          size *= TARGET / len;
          t.style.fontSize = size.toFixed(3) + 'px';
        }
      } catch (e) {}
    });
  }
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(fitRings); }
  document.addEventListener('shown.bs.modal', fitRings);
  window.addEventListener('pageshow', fitRings);
  fitRings();
})();

/* ---------- Keyboard-activatable cards and active nav link ---------- */
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('.blur-on-hover[role="button"]').forEach(function (card) {
    card.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        card.click();
      }
    });
  });

  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.site-nav .nav-link'));
  var navSections = navLinks
    .map(function (link) { return { link: link, section: document.querySelector(link.getAttribute('href')) }; })
    .filter(function (item) { return item.section; });

  function setActiveLink(id) {
    navLinks.forEach(function (link) {
      var active = link.getAttribute('href') === '#' + id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function updateActiveLink() {
    var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom) { setActiveLink('contact'); return; }

    var readingLine = window.scrollY + window.innerHeight * 0.35;
    var activeSection = navSections.length ? navSections[0].section : null;
    navSections.forEach(function (item) {
      if (item.section.offsetTop <= readingLine) activeSection = item.section;
    });
    if (activeSection) setActiveLink(activeSection.id);
  }

  updateActiveLink();
  window.addEventListener('scroll', updateActiveLink, { passive: true });
  window.addEventListener('resize', updateActiveLink);
});

/* ---------- Theme toggle ----------
   The theme is already set (script in <head>); this keeps the toggle's
   label and the browser's theme colour in step and saves the choice.
   Bootstrap 5.3 recolours the modal close buttons on its own. */
(function () {
  var btn = document.getElementById('themeToggle');
  var root = document.documentElement;
  function applyTheme(theme) {
    root.setAttribute('data-bs-theme', theme);
    var label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
    if (btn) { btn.setAttribute('aria-label', label); btn.title = label; }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#050d1a' : '#e3ecf7');
  }
  applyTheme(root.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light');
  if (btn) btn.addEventListener('click', function () {
    var next = root.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('site-theme', next); } catch (e) {}
  });
})();

/* ---------- About-me avatar (screens under 1200px) ----------
   Below 1200px the about-me dial is a small avatar the text wraps around.
   When the modal opens, the dial appears large, centred at the top
   of the text, then shrinks into place. Tapping the avatar enlarges it
   again; tapping it or the text shrinks it back. The large state is a
   transform measured from the layout, so the text never reflows. */
(function () {
  var modal = document.getElementById('aboutMeModal');
  var body = modal && modal.querySelector('.about-me-content');
  var dial = body && body.querySelector('.circle-container');
  var text = body && body.querySelector('.about-me-text');
  if (!dial || !text) return;
  var compact = window.matchMedia('(max-width: 1199.98px)');
  var motionOK = window.matchMedia('(prefers-reduced-motion: no-preference)');
  var timer = 0, waiting = 0;

  function isBig() { return body.classList.contains('is-big'); }

  /* translate + scale that centres the dial, 300px or as wide as fits, at the top of the text */
  function bigTransform() {
    var cs = getComputedStyle(body);
    var padL = parseFloat(cs.paddingLeft);
    var avail = body.clientWidth - padL - parseFloat(cs.paddingRight);
    var w = dial.offsetWidth, big = Math.min(300, avail);
    var tx = padL + avail / 2 - (dial.offsetLeft + w / 2);
    return 'translate(' + tx.toFixed(1) + 'px,' + ((big - w) / 2).toFixed(1) + 'px) scale(' + (big / w).toFixed(4) + ')';
  }

  function setBig(on, instant) {
    clearTimeout(timer);
    body.classList.toggle('is-big', on);
    if (compact.matches) dial.setAttribute('aria-label', on ? 'Shrink photo' : 'Enlarge photo');
    if (instant) dial.style.transition = text.style.transition = 'none';
    dial.style.transform = on ? bigTransform() : '';
    if (instant) { void dial.offsetWidth; dial.style.transition = text.style.transition = ''; }
  }

  /* the avatar is a button only while it is an avatar */
  function sync() {
    if (compact.matches) {
      dial.setAttribute('role', 'button');
      dial.setAttribute('tabindex', '0');
      dial.setAttribute('aria-label', isBig() ? 'Shrink photo' : 'Enlarge photo');
    } else {
      setBig(false, true);
      dial.removeAttribute('role');
      dial.removeAttribute('tabindex');
      dial.removeAttribute('aria-label');
    }
  }

  modal.addEventListener('show.bs.modal', function () {
    if (!compact.matches || !motionOK.matches) return;
    /* wait for Bootstrap to lay the modal out, then go large before its paint */
    (function wait() {
      if (!dial.offsetWidth) { waiting = requestAnimationFrame(wait); return; }
      setBig(true, true);
    })();
  });

  modal.addEventListener('shown.bs.modal', function () {
    if (isBig()) timer = setTimeout(function () { setBig(false); }, 600);
  });

  modal.addEventListener('hidden.bs.modal', function () {
    cancelAnimationFrame(waiting);
    setBig(false, true);
  });

  body.addEventListener('click', function (e) {
    if (!compact.matches) return;
    if (dial.contains(e.target)) setBig(!isBig());
    else if (isBig()) setBig(false);
  });

  dial.addEventListener('keydown', function (e) {
    if (compact.matches && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setBig(!isBig()); }
  });

  window.addEventListener('resize', function () { if (isBig()) setBig(true, true); });

  if (compact.addEventListener) compact.addEventListener('change', sync); else compact.addListener(sync);
  sync();
})();

/* ---------- Photo rows ----------
   Give each figure in a .sheet-row its photo's width-to-height ratio, and
   the row their sum, so the photos share one height whatever their shapes
   (styles: ".sheet-row"). Runs again as each photo finishes loading. */
(function () {
  document.querySelectorAll('.sheet-row').forEach(function (row) {
    var imgs = Array.prototype.slice.call(row.querySelectorAll('.sheet-fig img'));
    function fit() {
      var sum = 0, ready = 0;
      imgs.forEach(function (img) {
        if (!img.naturalWidth || !img.naturalHeight) return;   /* not loaded yet */
        var ar = img.naturalWidth / img.naturalHeight;
        img.closest('.sheet-fig').style.setProperty('--ar', ar.toFixed(4));
        sum += ar; ready++;
      });
      if (ready && ready === imgs.length) {
        row.style.setProperty('--ar-sum', sum.toFixed(4));
        row.style.setProperty('--gaps', String(ready - 1));
      }
    }
    imgs.forEach(function (img) { img.addEventListener('load', fit); });
    fit();
  });
})();

/* ---------- Clips in detail sheets ----------
   A clip plays (muted) while at least half of it is on screen and rests
   otherwise, which includes when its sheet is closed. Visitors who asked
   for reduced motion start it themselves with the player's controls. */
(function () {
  var clips = document.querySelectorAll('.sheet-fig video');
  if (!clips.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var clip = entry.target;
      if (entry.isIntersecting) {
        var playing = clip.play();
        if (playing && playing.catch) playing.catch(function () {});   /* the browser may refuse; the controls still work */
      } else {
        clip.pause();
      }
    });
  }, { threshold: 0.5 });
  Array.prototype.forEach.call(clips, function (clip) { io.observe(clip); });
})();

/* ---------- Back button closes a sheet ----------
   Opening a sheet adds a history entry (index.html#modalHearo), so the
   browser's back button, or a back swipe on a phone, closes the sheet and
   leaves the visitor where they were on the page, instead of leaving the
   site. A link to index.html#modalHearo opens that sheet directly. */
(function () {
  if (!window.bootstrap || !window.history || !history.pushState) return;
  var closingByBack = false;

  document.querySelectorAll('.modal[id]').forEach(function (m) {
    m.addEventListener('shown.bs.modal', function () {
      if (!(history.state && history.state.sheet === m.id)) history.pushState({ sheet: m.id }, '', '#' + m.id);
    });
    m.addEventListener('hidden.bs.modal', function () {
      if (closingByBack) { closingByBack = false; return; }
      if (history.state && history.state.sheet === m.id) history.back();   /* closed with the X, Esc or a click outside */
    });
  });

  window.addEventListener('popstate', function () {
    var open = document.querySelector('.modal.show');
    var want = history.state && history.state.sheet;
    if (open && open.id !== want) {
      closingByBack = true;
      bootstrap.Modal.getOrCreateInstance(open).hide();
    } else if (!open && want && document.getElementById(want)) {
      bootstrap.Modal.getOrCreateInstance(document.getElementById(want)).show();
    }
  });

  var linked = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (linked && linked.classList.contains('modal')) {
    history.replaceState(null, '', location.pathname + location.search);
    bootstrap.Modal.getOrCreateInstance(linked).show();
  }
})();

/* ---------- Hero absorbed into the nav ----------
   As the page scrolls, the hero card (with the big name) and the hero's two buttons shrink and
   fade as they slide under the nav. The nav brand stays empty until the
   name is gone; then the name scrambles into the nav and keeps trading
   places with the Korean name every few seconds. Once the buttons are gone, their shortcuts (.nav-action)
   slide into the nav. Scrolling back up undoes all of it.
   To change the names, edit NAMES. */
(function () {
  var nav = document.querySelector('.site-nav');
  var frame = document.querySelector('.hero-card');
  var actions = document.querySelector('.hero-actions');
  var brand = nav && nav.querySelector('.brand-text');
  if (!nav || !frame || !actions || !brand) return;

  var NAMES = { rest: '', full: 'Ryan Minkyu Chung', short: 'Ryan Chung', korean: '\uC815\uBBFC\uADDC' };   /* korean: 정민규 */
  var SWAP_MS = 3500;                      /* how long each name stays before the other takes its place */
  var motionOK = window.matchMedia('(prefers-reduced-motion: no-preference)');
  var narrow = window.matchMedia('(max-width: 575.98px)');

  /* range: px of scrolling the fade takes; lead: share of the element that has
     passed under the nav when it is fully gone; shrink: how much smaller it gets */
  var parts = [
    { el: frame, range: 260, lead: 0.5, shrink: 0.2, s0: 0, s1: 1, p: -1 },
    { el: actions, range: 200, lead: 0.5, shrink: 0.2, s0: 0, s1: 1, p: -1 }
  ];
  var named = false, korean = false, swapTimer = 0, want = NAMES.rest, ticking = false;

  function measure() {
    var navH = nav.offsetHeight;
    parts.forEach(function (o) {
      var top = o.el.getBoundingClientRect().top + window.scrollY;   /* scaled from its top edge, so the top stays put */
      o.s1 = Math.max(1, top + o.el.offsetHeight * o.lead - navH);
      o.s0 = Math.max(0, o.s1 - o.range);
      o.p = -1;
    });
  }

  function nameFor() { return korean ? NAMES.korean : narrow.matches ? NAMES.short : NAMES.full; }

  /* the English and Korean names take turns while the brand is showing */
  function startSwap() {
    if (swapTimer) return;
    swapTimer = setInterval(function () {
      if (document.hidden) return;
      korean = !korean;
      setBrand(nameFor());
    }, SWAP_MS);
  }
  function stopSwap() { clearInterval(swapTimer); swapTimer = 0; korean = false; }

  /* swap the brand's words, waiting for a scramble in progress to finish first */
  function setBrand(text) {
    want = text;
    (function apply() {
      if (brand._decoding) { setTimeout(apply, 60); return; }
      if (brand.textContent === want) return;
      brand.textContent = want;
      if (want && window.siteDecode) window.siteDecode(brand);
    })();
  }

  function update() {
    ticking = false;
    var y = window.scrollY;
    parts.forEach(function (o) {
      var p = Math.min(1, Math.max(0, (y - o.s0) / (o.s1 - o.s0)));
      if (p === o.p) return;
      o.p = p;
      o.el.style.opacity = p ? (1 - p).toFixed(3) : '';
      o.el.style.transform = motionOK.matches && p ? 'scale(' + (1 - o.shrink * p).toFixed(3) + ')' : '';
      o.el.style.pointerEvents = p > 0.85 ? 'none' : '';
    });
    var t = parts[0].p, a = parts[1].p;
    if (!named && t >= 0.95) { named = true; nav.classList.add('is-named'); setBrand(nameFor()); startSwap(); }
    else if (named && t < 0.7) { named = false; nav.classList.remove('is-named'); stopSwap(); setBrand(NAMES.rest); }
    if (a >= 0.9) nav.classList.add('has-actions');
    else if (a < 0.6) nav.classList.remove('has-actions');
  }

  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  function remeasure() { measure(); update(); }

  if (narrow.addEventListener) narrow.addEventListener('change', function () { if (named) setBrand(nameFor()); });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  remeasure();
})();

/* ---------- No copying ----------
   Text can't be selected (user-select in the stylesheet), and copying,
   cutting, dragging and the right-click menu are blocked. */
(function () {
  ['copy', 'cut', 'dragstart', 'contextmenu', 'selectstart'].forEach(function (type) {
    document.addEventListener(type, function (e) { e.preventDefault(); });
  });
})();

/* ---------- Walking robot ----------
   A small ASCII robot walks the dry sand on the left as the page scrolls:
   scrolling down it walks toward you (face showing), scrolling up it walks
   away (its back showing), its antenna swaying with each step. Every step
   leaves a footprint that scrolls away with the page and fades.
   On wider screens it also talks, in a bubble: a greeting, a line about Ryan
   when clicked, an ice-breaker when left alone, a word when the page is
   flung past too fast, and a note at the end. On phones it walks in silence.
   While the title panel is in view it lives there instead, on the line under
   the name: it walks in when the page opens, follows the mouse along the
   line, and says its lines beside itself. Scrolled past, it is back on the sand.
   (styles: "Walking robot" and "the robot's line") */
(function () {
  var bot = document.createElement('pre');
  bot.className = 'walk-bot';
  bot.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bot);
  var prints = document.createElement('div');
  prints.className = 'walk-prints';
  prints.setAttribute('aria-hidden', 'true');
  document.body.appendChild(prints);

  var HEAD = { down: ' [o_o] ', up: ' [___] ', blink: ' [-_-] ' };
  var BODY = { down: ' /|=|\\ ', up: ' /| |\\ ', wave: ' \\|=|\\ ' };
  var LEGS = ['  / \\  ', '  | \\  ', '  / \\  ', '  / |  '];
  /* the antenna: tip and stem, leaning left, upright or right */
  var ANT = {
    '-1': ['  o    ', '   \\   '],
    '0':  ['   o   ', '   |   '],
    '1':  ['    o  ', '   /   ']
  };
  var SWAY = [0, 1, 0, -1];
  var motion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  var small = window.matchMedia && window.matchMedia('(max-width: 767.98px)');
  var dir = 'down', step = 0, walked = 0, lastY = window.scrollY, idle = 0, side = 0, lean = 0, hover = false;

  /* its place in the title panel */
  var strip = document.querySelector('.hero-walk'), panel = document.querySelector('.hero-card');
  var heroBot = document.createElement('pre'), heroSay = document.createElement('div');
  heroBot.className = 'hero-bot'; heroSay.className = 'hero-say';
  if (strip) { strip.appendChild(heroBot); strip.appendChild(heroSay); }
  var home = false;                                  /* true while it is up in the panel */
  function here() { return home ? heroBot : bot; }

  function draw(blink) {
    var a = ANT[String(lean)];
    var body = BODY[hover ? 'wave' : dir].replace('=', '<span class="bot-red">=</span>');
    /* the antenna is drawn in a smaller block of its own (styles: .bot-ant) */
    bot.innerHTML = '<span class="bot-ant">' + a[0].replace('o', '<span class="bot-red">o</span>') + '\n' + a[1] + '</span>' +
      (blink ? HEAD.blink : HEAD[hover ? 'down' : dir]) + '\n' + body + '\n' + LEGS[step % 4];
    heroBot.innerHTML = bot.innerHTML;
    bot.classList.toggle('is-step', step % 2 === 1);
  }

  function footprint() {
    if (home) return;
    var r = bot.getBoundingClientRect();
    var f = document.createElement('span');
    f.textContent = ':';
    f.style.left = (r.left + r.width / 2 + (side ? 4 : -12)) + 'px';
    f.style.top = (window.scrollY + r.bottom - 6) + 'px';
    prints.appendChild(f);
    side = 1 - side;
    setTimeout(function () { f.remove(); }, 6000);
  }

  /* ---- what it says ---- */
  var say = document.createElement('div');
  say.className = 'walk-say';
  say.setAttribute('aria-hidden', 'true');
  document.body.appendChild(say);
  var GREETING = 'walk with me along this coastline ~ (click me!)';
  var ABOUT = [
    'he likes machines that bend instead of break.',
    'he builds grippers gentle enough to hold fruit. i asked for a hug. still waiting.',
    'his designs fold up small. unlike my laundry.',
    'he has talked with generals and with robots. i am the better listener.',
    'english, korean, a little japanese. i only speak binary, but fluently.',
    'he once wired up a race car. now it has feelings.',
    'if it can be 3D printed, he has probably printed it twice.',
    'curious, careful, a little stubborn. the good kind.',
    'he asks why it works even after it works. rare trait.',
    'he prototypes fast and fails politely.',
    'he has a patent pending. i have an update pending.',
    'he could build a better robot than me. please don\'t tell him.'
  ];
  var ICE = [
    'nice weather for scrolling, huh?',
    'do you come here often?',
    'psst. you can click me.',
    'why did the robot go to the beach? to recharge.',
    'what\'s a robot\'s favourite snack? micro-chips.',
    'i was counting waves. lost count. again.',
    'the sea keeps coming back. so should you.',
    'still there? i\'ll just stand here, looking busy.',
    'i tried surfing once. rusted.'
  ];
  var TO_DARK = [
    'lights out. my optical sensors thank you.',
    'ah, night mode. the sea looks better in the dark anyway.',
    'dark mode? very mysterious. very engineer.'
  ];
  var TO_LIGHT = [
    'whoa, bright! where did i put my sunglasses?',
    'good morning, sunshine.',
    'light mode. bold choice. i respect it.'
  ];
  var FAST = 'hey, slow down! are you gonna skip all this content?';
  var END = 'phew, that was a long walk down.';
  var sayTimer = 0, typeTimer = 0, quietUntil = 0, saying = '';
  var ai = Math.floor(Math.random() * ABOUT.length), ii = Math.floor(Math.random() * ICE.length);

  /* true if the bubble, holding this text, would sit on top of the page's content */
  var CONTENT = '.hero-card, .updates-btn, .btnSwitch, .section-heading, .blur-on-hover, .pub-dock, .title-block, .sg';
  function covers(text) {
    var was = say.textContent;
    say.textContent = text;
    var b = bot.getBoundingClientRect(), x0 = b.left, x1 = x0 + say.offsetWidth, y1 = b.top - 10, y0 = y1 - say.offsetHeight;
    say.textContent = was;
    return Array.prototype.some.call(document.querySelectorAll(CONTENT), function (el) {
      var r = el.getBoundingClientRect();
      return r.width && r.left < x1 && r.right > x0 && r.top < y1 && r.bottom > y0;
    });
  }
  function hush() {
    clearTimeout(sayTimer); clearInterval(typeTimer);
    say.classList.remove('is-on'); heroSay.classList.remove('is-on');
    quietUntil = 0;
  }

  function speak(text, hold) {
    if (small && small.matches) return;               /* walks in silence on phones */
    if (!home && covers(text)) return;                /* never talks over the page */
    hush();
    saying = text;
    var out = home ? heroSay : say;
    if (home) placeSay();
    else {
      var r = bot.getBoundingClientRect();
      say.style.left = Math.round(r.left) + 'px';
      say.style.top = Math.round(r.top - 10) + 'px';
    }
    out.textContent = '';
    out.classList.add('is-on');
    var n = motion ? 0 : text.length;
    out.textContent = text.slice(0, n);
    if (n < text.length) typeTimer = setInterval(function () {
      n++; out.textContent = text.slice(0, n);
      if (n >= text.length) clearInterval(typeTimer);
    }, 28);
    var ms = hold || 2600 + text.length * 45;
    quietUntil = Date.now() + ms;
    sayTimer = setTimeout(function () { out.classList.remove('is-on'); }, ms);
  }
  function busy() { return Date.now() < quietUntil; }

  /* the robot sits under the page, so clicks are caught on the document:
     a click on its spot that isn't on a link, button or card makes it talk */
  function onBot(e) {
    var r = here().getBoundingClientRect();
    if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8) return false;
    return !(e.target.closest && e.target.closest('a, button, [role="button"], input, .blur-on-hover, .modal'));
  }
  /* under the mouse it faces you, raises an arm and hops, and the cursor
     disc grows as it does over a button (a hand cursor where the custom one is
     off), to show it can be clicked. Not on phones, where it is silent */
  var disc = document.querySelector('.cursor-ring');
  function setHover(on) {
    if (on === hover) return;
    hover = on;
    bot.classList.toggle('is-hover', on);
    if (disc) disc.classList.toggle('is-on-bot', on);
    document.documentElement.style.cursor = on ? 'pointer' : '';
    draw(false);
  }
  document.addEventListener('pointermove', function (e) {
    setHover(e.pointerType === 'mouse' && !(small && small.matches) && onBot(e));
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { setHover(false); });

  document.addEventListener('click', function (e) {
    if (!onBot(e)) return;
    idle = 0;
    speak(ABOUT[ai]); ai = (ai + 1) % ABOUT.length;
  });
  setTimeout(function () { if (!busy()) speak(GREETING); }, 1800);

  /* a word when the lights change */
  if (window.MutationObserver) {
    var themeWas = document.documentElement.getAttribute('data-bs-theme');
    new MutationObserver(function () {
      var now = document.documentElement.getAttribute('data-bs-theme');
      if (now === themeWas) return;
      themeWas = now;
      var set = now === 'dark' ? TO_DARK : TO_LIGHT;
      idle = 0;
      speak(set[Math.floor(Math.random() * set.length)]);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });
  }

  /* ---- walking the line in the title panel ---- */
  var PACE = 150, STRIDE = 14;                       /* px a second, px a step */
  var x = motion ? -90 : 0, goal = 0, stride = 0, walking = 0, walkT = 0;

  /* its words go on whichever side has more room */
  function placeSay() {
    var w = heroBot.offsetWidth, W = strip.clientWidth, right = x + w / 2 < W / 2;
    var room = right ? W - x - w - 14 : x - 14;
    heroSay.style.maxWidth = Math.min(480, Math.max(80, room)) + 'px';
    heroSay.style.left = right ? (x + w + 14) + 'px' : 'auto';
    heroSay.style.right = right ? 'auto' : (W - x + 14) + 'px';
    heroSay.style.textAlign = right ? 'left' : 'right';
  }
  function stand() { heroBot.style.transform = 'translateX(' + x.toFixed(1) + 'px)'; if (strip) placeSay(); }

  function walkOn(now) {
    var dt = Math.min(0.05, (now - walkT) / 1000), d = goal - x, go = Math.min(Math.abs(d), PACE * dt);
    walkT = now;
    x += d < 0 ? -go : go;
    stride += go;
    if (stride >= STRIDE) {
      stride = 0; step++; lean = SWAY[step % 4];
      if (x >= 0) {
        var f = document.createElement('span');
        f.className = 'hero-print'; f.textContent = ':';
        f.style.left = (x + heroBot.offsetWidth / 2 + (step % 2 ? 4 : -12)) + 'px';
        strip.appendChild(f);
        setTimeout(function () { f.remove(); }, 3000);
      }
      draw(false);
    }
    stand();
    if (Math.abs(goal - x) > 0.5 && home) walking = requestAnimationFrame(walkOn);
    else { walking = 0; lean = 0; draw(false); }
  }
  function walkTo(to) {
    goal = Math.max(0, Math.min(strip.clientWidth - heroBot.offsetWidth, to));
    idle = 0;
    if (!walking && Math.abs(goal - x) > 6) { walkT = performance.now(); walking = requestAnimationFrame(walkOn); }
  }

  function checkHome() {
    var now = !!strip && strip.getBoundingClientRect().top > 90;   /* clear of the nav */
    if (now === home) return;
    hush(); setHover(false);
    home = now;
    bot.classList.toggle('is-away', home);
    if (home && motion) walkTo(goal);
  }

  draw(false);
  checkHome();
  if (strip) {
    stand();
    window.addEventListener('resize', function () { checkHome(); x = Math.min(x, Math.max(0, strip.clientWidth - heroBot.offsetWidth)); goal = Math.min(goal, Math.max(0, x)); stand(); });
    if (motion) {
      setTimeout(function () { walkTo(0); }, 300);
      panel.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || !home) return;
        walkTo(e.clientX - strip.getBoundingClientRect().left - heroBot.offsetWidth / 2);
      }, { passive: true });
    }
  }

  /* scroll speed, smoothed: px per second */
  var speed = 0, lastT = performance.now(), fastWarned = 0;
  var atEnd = false;

  window.addEventListener('scroll', function () {
    checkHome();
    var y = window.scrollY, dy = y - lastY, t = performance.now();
    lastY = y;
    if (!dy) return;
    if (busy() && !home && covers(saying)) hush();             /* content has scrolled under the bubble */
    var dt = Math.max(8, t - lastT); lastT = t;
    speed = speed * 0.7 + 0.3 * Math.abs(dy) / dt * 1000;
    idle = 0;

    var end = document.documentElement.scrollHeight - window.innerHeight;
    if (y >= end - 4) {
      if (!atEnd) { atEnd = true; setTimeout(function () { if (atEnd) speak(END, 4200); }, 300); }
    } else if (y < end - 160 && atEnd) { atEnd = false; }

    if (speed > 5000 && Date.now() - fastWarned > 20000 && !atEnd) {
      fastWarned = Date.now();
      speak(FAST, 3200);
    }

    if (!motion) return;
    var d = dy > 0 ? 'down' : 'up';
    if (d !== dir) { dir = d; walked = 0; }
    walked += Math.abs(dy);
    while (walked > 34) {                     /* one step per 34px of scrolling */
      walked -= 34;
      step++;
      footprint();
    }
    lean = SWAY[step % 4];
    draw(false);
  }, { passive: true });

  /* standing still: the antenna settles, a blink now and then, and after a
     while an ice-breaker */
  setInterval(function () {
    if (document.hidden) return;
    idle++;
    speed *= 0.5;
    if (idle === 2 && lean !== 0) { lean = 0; draw(false); }
    if (motion && idle > 3 && idle % 6 === 0) { draw(true); setTimeout(function () { draw(false); }, 180); }
    if (idle > 0 && idle % 30 === 0 && !busy()) { speak(ICE[ii]); ii = (ii + 1) % ICE.length; }   /* every 15 s left alone */
  }, 500);
})();
