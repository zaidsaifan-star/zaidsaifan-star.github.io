// Zaid Saifan Portfolio — interactive demos. Each one mounts on [data-demo="name"].
// They are teaching models of the real projects. Pages stay readable without this file.
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var TAU = Math.PI * 2, D2R = Math.PI / 180;
  function css(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  function fmt(v, d) { return v.toFixed(d).replace('-', '−'); }

  // Runs fn(dt seconds) only while the element is on screen and the tab is visible.
  function animate(el, fn) {
    var on = false, seen = false, last = 0;
    function frame(t) {
      if (!on) return;
      var dt = last ? Math.min((t - last) / 1000, 0.05) : 0.016; last = t;
      fn(dt); requestAnimationFrame(frame);
    }
    function sync() {
      var want = seen && !document.hidden;
      if (want && !on) { on = true; last = 0; requestAnimationFrame(frame); } else if (!want) on = false;
    }
    new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; sync(); }).observe(el);
    document.addEventListener('visibilitychange', sync);
  }

  // Sharp canvas that follows its CSS width. draw(ctx, w, h) is called on resize and theme change.
  function canvas(el, ratio, draw) {
    var ctx = el.getContext('2d'), o = { w: 0, h: 0, ctx: ctx };
    function fit() {
      var w = el.clientWidth || 600, h = Math.round(w * (w < 480 && ratio > 0.4 ? Math.max(ratio, 0.66) : ratio)), d = Math.min(window.devicePixelRatio || 1, 2);
      o.w = w; o.h = h; el.width = w * d; el.height = h * d; el.style.height = h + 'px';
      ctx.setTransform(d, 0, 0, d, 0, 0); draw(o);
    }
    var last = 0;
    new ResizeObserver(function () { if (el.clientWidth !== last) { last = el.clientWidth; fit(); } }).observe(el);
    document.addEventListener('themechange', function () { draw(o); });
    fit();
    return o;
  }

  function slider(host, name) {
    var input = $('[name="' + name + '"]', host);
    var out = $('output[for="' + input.id + '"]', host);
    return {
      el: input,
      get v() { return parseFloat(input.value); },
      set v(x) { input.value = x; this.paint(); },
      paint: function () {
        var lo = +input.min, hi = +input.max;
        input.style.setProperty('--f', ((input.value - lo) / (hi - lo) * 100) + '%');
        if (out) out.textContent = (input.dataset.fmt || '{}').replace('{}', String(input.value).replace('-', '−'));
      },
      on: function (fn) { var s = this; input.addEventListener('input', function () { s.paint(); fn(s.v); }); s.paint(); return s; }
    };
  }
  function pick(host, sel, fn) { // segmented button group
    var bs = $$(sel, host);
    bs.forEach(function (b) {
      b.setAttribute('aria-pressed', b.classList.contains('is-on'));
      b.addEventListener('click', function () {
        bs.forEach(function (x) { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
        fn(b.value);
      });
    });
  }

  /* ================= Tabs ================= */
  $$('[data-tabs]').forEach(function (box) {
    var tabs = $$('[role="tab"]', box), panels = $$('[role="tabpanel"]', box);
    box.classList.add('is-live');
    function show(i, focus) {
      tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
      panels.forEach(function (p, k) { p.hidden = k !== i; });
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i); });
      t.addEventListener('keydown', function (e) {
        var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); show((i + d + tabs.length) % tabs.length, true); }
      });
    });
    show(0);
  });

  /* ================= BLDC motor =================
     Winding (DLRK, 12 slots / 14 poles) from the project's winding table.
     Phase axes in electrical degrees follow from that table: A 15, B 255, C 135. */
  var WIND = [['A', 1], ['A', -1], ['B', -1], ['B', 1], ['C', 1], ['C', -1], ['A', -1], ['A', 1], ['B', 1], ['B', -1], ['C', -1], ['C', 1]];
  var AXIS = { A: 15 * D2R, B: 255 * D2R, C: 135 * D2R };
  var PHASES = ['A', 'B', 'C'];

  function motorSVG(labels) {
    var s = '<svg class="motor-svg" viewBox="-44 -44 88 88" role="img" aria-label="Top view of the inrunner motor: twelve wound teeth around a rotor with fourteen magnets">';
    s += '<circle class="m-ring" r="32.6" />';
    for (var i = 0; i < 12; i++) {
      var p = WIND[i][0];
      s += '<g class="m-tooth" data-phase="' + p + '" transform="rotate(' + (-30 * i) + ')">' +
        '<rect class="m-iron" x="-2" y="-31.6" width="4" height="7.4"/>' +
        '<path class="m-tip" data-i="' + i + '" d="M-4.9 -25.4 A25.9 25.9 0 0 1 4.9 -25.4 L4.55 -23.7 A24.1 24.1 0 0 0 -4.55 -23.7Z"/>' +
        '<rect class="m-coil" data-i="' + i + '" x="-5" y="-31" width="3" height="5" rx=".9"/><rect class="m-coil" data-i="' + i + '" x="2" y="-31" width="3" height="5" rx=".9"/>' +
        (labels ? '<g transform="translate(0 -38.6) rotate(' + (30 * i) + ')"><text class="m-num" y="-.2">' + (i + 1) + '</text><text class="m-dir" y="3">' + (WIND[i][1] > 0 ? 'CW' : 'CCW') + '</text></g>' : '') + '</g>';
    }
    s += '<g class="m-rotor"><circle class="m-body" r="23.1"/>';
    for (var h = 0; h < 7; h++) s += '<circle class="m-hole" r="3.9" cx="' + (11.6 * Math.cos(h * TAU / 7)).toFixed(2) + '" cy="' + (11.6 * Math.sin(h * TAU / 7)).toFixed(2) + '"/>';
    for (var m = 0; m < 14; m++) {
      var n = m % 2 === 0;
      s += '<g transform="rotate(' + (-m * 360 / 14).toFixed(3) + ')"><rect class="' + (n ? 'm-n' : 'm-s') + '" x="-2.25" y="-22.35" width="4.5" height="4.5" rx=".4"/><text class="' + (n ? 'm-nt' : 'm-st') + '" y="-19.1">' + (n ? 'N' : 'S') + '</text></g>';
    }
    s += '<circle class="m-hub" r="3.4"/><path class="m-shaft" d="M-1.5 -.2A1.5 1.5 0 1 0 1.5 -.2L1.1 -1H-1.1Z"/><path class="m-flag" d="M0 -5.4 L1.3 -8 H-1.3Z"/></g></svg>';
    return s;
  }

  // Electrical-angle model: two-state rotor pulled round by three phase currents.
  function MotorModel() { this.a = 0; this.e = 0; this.w = 0; this.rpm = 0; this.sgn = { A: 1, B: 1, C: 1 }; this.i = { A: 0, B: 0, C: 0 }; this.k = 1; }
  MotorModel.prototype.step = function (dt, target, strength) {
    this.rpm += clamp(target - this.rpm, -40 * dt, 40 * dt);
    var n = 20, h = dt / n, G = 900 * strength;
    for (var j = 0; j < n; j++) {
      this.a += this.rpm / 60 * 7 * TAU * h;
      var T = 0;
      for (var q = 0; q < 3; q++) { var p = PHASES[q]; T += this.sgn[p] * Math.cos(AXIS[p] - this.a) * Math.sin(AXIS[p] - this.e); }
      this.w += (G * T - 9 * this.w) * h;
      this.e += this.w * h;
    }
    for (q = 0; q < 3; q++) { p = PHASES[q]; this.i[p] = this.sgn[p] * Math.cos(AXIS[p] - this.a) * strength; }
  };
  function paintMotor(svg, M) {
    $('.m-rotor', svg).setAttribute('transform', 'rotate(' + (-M.e / 7 / D2R).toFixed(2) + ')');
    svg._coils = svg._coils || $$('.m-coil', svg); svg._tips = svg._tips || $$('.m-tip', svg);
    svg._coils.forEach(function (c) { c.style.fillOpacity = (0.16 + 0.84 * Math.abs(M.i[WIND[c.dataset.i][0]])).toFixed(2); });
    svg._tips.forEach(function (t) {
      var w = WIND[t.dataset.i], v = w[1] * M.i[w[0]];
      t.setAttribute('class', 'm-tip ' + (v > 0.12 ? 'is-s' : v < -0.12 ? 'is-n' : ''));
    });
  }

  $$('[data-demo="motor-mini"]').forEach(function (el) {
    el.innerHTML = motorSVG(false);
    var svg = $('svg', el), M = new MotorModel(), fast = false, out = $('[data-motor-rpm]', el.closest('.board') || el);
    M.e = M.a = 0.4; M.step(0, 0, 1); paintMotor(svg, M);
    if (reduce) return;
    var host = el.closest('.board') || el;
    host.addEventListener('pointerenter', function () { fast = true; });
    host.addEventListener('pointerleave', function () { fast = false; });
    animate(el, function (dt) { M.step(dt, fast ? 90 : 18, 1); paintMotor(svg, M); if (out) out.textContent = Math.round(M.rpm) + ' rpm'; });
  });

  $$('[data-demo="motor"]').forEach(function (el) {
    var stage = $('.motor-stage', el); stage.innerHTML = motorSVG(true);
    var svg = $('svg', stage), M = new MotorModel(), run = !reduce, slipT = 0;
    var spd = slider(el, 'rpm').on(function () {}), str = slider(el, 'drive').on(function () {});
    var play = $('.demo-play', el), rev = $('[name="reverse"]', el), status = $('.motor-status', el);
    var rRpm = $('[data-r="rpm"]', el), rHz = $('[data-r="hz"]', el), rRot = $('[data-r="rot"]', el), wasE = 0;
    M.e = M.a = 0.4; M.step(0, 0, 1);
    var colors;
    function readColors() { colors = { A: css('--copper'), B: css('--mask'), C: css('--third'), line: css('--line-2'), muted: css('--muted'), ink: css('--ink') }; }
    readColors(); document.addEventListener('themechange', readColors);
    function scope(o) {
      var c = o.ctx; c.clearRect(0, 0, o.w, o.h); if (!colors) readColors();
      c.strokeStyle = colors.line; c.lineWidth = 1; c.beginPath(); c.moveTo(0, o.h / 2); c.lineTo(o.w, o.h / 2); c.stroke();
      PHASES.forEach(function (p) {
        c.strokeStyle = colors[p]; c.lineWidth = 2; c.beginPath();
        for (var x = 0; x <= o.w; x += 2) { var a = M.a - (1 - x / o.w) * 2 * TAU, y = o.h / 2 - M.sgn[p] * Math.cos(AXIS[p] - a) * str.v / 100 * (o.h / 2 - 8); x ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.stroke();
      });
    }
    var sc = canvas($('.motor-scope', el), 0.3, scope);
    // Field locus: the tip of the total stator field over one electrical turn.
    function locus(o) {
      var c = o.ctx, R = Math.min(o.w, o.h) / 2 - 10, cx = o.w / 2, cy = o.h / 2; c.clearRect(0, 0, o.w, o.h); if (!colors) readColors();
      c.strokeStyle = colors.line; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
      function F(a) { var x = 0, y = 0; PHASES.forEach(function (p) { var i = M.sgn[p] * Math.cos(AXIS[p] - a) * str.v / 100; x += i * Math.cos(AXIS[p]); y += i * Math.sin(AXIS[p]); }); return [cx + x / 1.5 * R, cy - y / 1.5 * R]; }
      c.strokeStyle = colors.A; c.globalAlpha = 0.45; c.lineWidth = 2; c.beginPath();
      for (var k = 0; k <= 72; k++) { var q = F(k / 72 * TAU); k ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.stroke(); c.globalAlpha = 1;
      var f = F(M.a); c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(f[0], f[1]); c.stroke(); c.fillStyle = colors.A; c.beginPath(); c.arc(f[0], f[1], 4, 0, TAU); c.fill();
      c.strokeStyle = colors.ink; c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * 0.72 * Math.cos(M.e), cy - R * 0.72 * Math.sin(M.e)); c.stroke(); c.setLineDash([]);
    }
    var lc = canvas($('.motor-field', el), 1, locus);
    var STATES = { ok: 'In sync: the rotor is following the field', slip: 'Slipping: the field is outrunning the rotor', rev: 'Phase A reversed: the field is lopsided and sweeps the wrong way', stop: 'Holding position' };
    function setStatus(k) { if (status.dataset.k !== k) { status.dataset.k = k; status.textContent = STATES[k]; } }
    function paint() { paintMotor(svg, M); scope(sc); locus(lc); rHz.textContent = (M.rpm * 7 / 60).toFixed(1) + ' Hz'; rRpm.textContent = Math.round(M.rpm) + ' rpm'; }
    paint();
    function label() { play.textContent = run ? 'Pause' : 'Play'; }
    label();
    play.addEventListener('click', function () { run = !run; label(); });
    rev.addEventListener('change', function () { M.sgn.A = rev.checked ? -1 : 1; paint(); });
    str.el.addEventListener('input', function () { if (!run) { M.step(0, 0, str.v / 100); paint(); } });
    pick(el, '.motor-phase button', function (v) { svg.setAttribute('data-show', v); });
    animate(el, function (dt) {
      if (!run) return;
      M.step(dt, spd.v, str.v / 100);
      slipT += dt;
      if (slipT > 0.7) {
        var got = (M.e - wasE) / slipT / TAU / 7 * 60; wasE = M.e; slipT = 0;
        rRot.textContent = fmt(Math.round(got) || 0, 0) + ' rpm';
        setStatus(M.sgn.A < 0 ? 'rev' : M.rpm < 1 ? 'stop' : Math.abs(got - M.rpm) > Math.max(6, M.rpm * 0.25) ? 'slip' : 'ok');
      }
      paint();
    });
  });

  /* ================= Motor design calculator ================= */
  $$('[data-demo="motor-calc"]').forEach(function (el) {
    var V = slider(el, 'v'), I = slider(el, 'i'), n = slider(el, 'n');
    function set(k, t) { $('[data-c="' + k + '"]', el).textContent = t; }
    function calc() {
      var P = V.v * I.v, w = n.v * TAU / 60, T = P / w, B = 1.2 * 4.5 / (4.5 + 1.65 + 1.2);
      var N = T / (4 * 4 * B * 0.021 * 0.024 * I.v);
      set('p', P.toFixed(1) + ' W'); set('w', w.toFixed(1) + ' rad/s'); set('t', T.toFixed(3) + ' N·m'); set('k', (V.v / w).toFixed(4));
      set('f', (7 * n.v / 60).toFixed(0) + ' Hz'); set('turns', N.toFixed(1));
      var bad = []; if (P > 45) bad.push('over the 45 W limit'); if (N > 50) bad.push('needs more than 50 turns'); if (N < 5) bad.push('needs fewer than 5 turns');
      var v = $('.calc-verdict', el); v.textContent = bad.length ? 'Outside the course limits: ' + bad.join(', ') + '.' : 'Inside the course limits (15 V, 3 A, 45 W, 5 to 50 turns).'; v.classList.toggle('is-bad', !!bad.length);
    }
    [V, I, n].forEach(function (s) { s.on(calc); }); calc();
    $('.demo-reset', el).addEventListener('click', function () { V.v = 12; I.v = 2.5; n.v = 2000; calc(); });
  });

  /* ================= IPC-2221 trace width ================= */
  $$('[data-demo="trace"]').forEach(function (el) {
    var I = slider(el, 'amps'), dT = slider(el, 'rise'), oz = 2, layers = 2;
    function width(i, oz) { return Math.pow(i / (0.048 * Math.pow(dT.v, 0.44)), 1 / 0.725) / (1.378 * oz) * 0.0254; }
    function calc() {
      var w = width(I.v / layers, oz), ref = width(I.v, 1);
      $('[data-c="w"]', el).textContent = w.toFixed(1) + ' mm';
      $('[data-c="ref"]', el).textContent = ref.toFixed(1) + ' mm';
      $('.trace-a', el).style.width = clamp(w / 45 * 100, 1, 100) + '%';
      $('.trace-b', el).style.width = clamp(ref / 45 * 100, 1, 100) + '%';
      $('[data-c="save"]', el).textContent = oz === 1 && layers === 1 ? 'This is the baseline: 1 oz copper on one layer.' : Math.round((1 - w / ref) * 100) + '% narrower than one 1 oz layer carrying the same current.';
    }
    [I, dT].forEach(function (s) { s.on(calc); });
    pick(el, '.seg-oz button', function (v) { oz = +v; calc(); });
    pick(el, '.seg-layers button', function (v) { layers = +v; calc(); });
    calc();
  });

  /* ================= RC car: the script's own mixing maths ================= */
  $$('[data-demo="mixer"]').forEach(function (el) {
    var st = slider(el, 'steer'), r2 = slider(el, 'gas'), l2 = slider(el, 'brake'), cv = $('canvas', el), keys = {}, pad = false, cross = false, auto = false;
    var car = { x: 0.5, y: 0.6, a: -Math.PI / 2 }, trail = [], L = 0, R = 0, msg = $('.mix-pad', el);
    function mix() {
      var s = st.v / 100, g = r2.v / 100, b = l2.v / 100;
      if (Math.abs(s) < 0.1) s = 0;                      // DEADZONE
      var t = g - b;
      L = Math.trunc(clamp(t + s, -1, 1) * 255); R = Math.trunc(clamp(t - s, -1, 1) * 255);
      $('[data-c="cmd"]', el).textContent = L + ',' + R;
      [['l', L], ['r', R]].forEach(function (p) {
        var bar = $('.mix-bar[data-s="' + p[0] + '"]', el); bar.style.setProperty('--v', p[1] / 255);
        $('b', bar).textContent = fmt(p[1], 0);
      });
    }
    function draw(o) {
      var c = o.ctx, w = o.w, h = o.h; c.clearRect(0, 0, w, h);
      c.strokeStyle = css('--line'); c.lineWidth = 1; c.beginPath();
      for (var x = 0; x < w; x += 32) { c.moveTo(x, 0); c.lineTo(x, h); } for (var y = 0; y < h; y += 32) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke();
      var cu = css('--copper'), bl = css('--mask');
      c.lineWidth = 2; c.globalAlpha = 0.55;
      ['l', 'r'].forEach(function (k) { c.strokeStyle = k === 'l' ? cu : bl; c.beginPath(); trail.forEach(function (p, i) { (i && !p.jump) ? c.lineTo(p[k][0] * w, p[k][1] * h) : c.moveTo(p[k][0] * w, p[k][1] * h); }); c.stroke(); });
      c.globalAlpha = 1; c.save(); c.translate(car.x * w, car.y * h); c.rotate(car.a);
      c.fillStyle = css('--panel-2'); c.strokeStyle = css('--ink'); c.lineWidth = 1.5; c.beginPath(); c.roundRect(-22, -11, 44, 22, 6); c.fill(); c.stroke();
      c.fillStyle = cu; c.fillRect(-20, -17, 13, 6); c.fillStyle = bl; c.fillRect(-20, 11, 13, 6);
      c.fillStyle = css('--muted'); [-14.5, 14.5].forEach(function (yy) { c.save(); c.translate(13, yy); c.rotate(st.v / 100 * 0.5); c.fillRect(-6, -2.5, 12, 5); c.restore(); });
      c.fillStyle = css('--ink'); c.fillRect(-21, -9, 3, 18); c.restore();
    }
    var o = canvas(cv, 0.5, draw);
    [st, r2, l2].forEach(function (s) { s.on(function () { pad = false; mix(); }); }); mix();
    var KEY = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r' };
    function key(e, on) {
      var k = KEY[e.key]; if (!k || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); keys[k] = on;
      r2.v = keys.u ? 70 : 0; l2.v = keys.d ? 60 : 0; st.v = (keys.r ? 45 : 0) - (keys.l ? 45 : 0); mix();
    }
    cv.addEventListener('keydown', function (e) { key(e, true); }); cv.addEventListener('keyup', function (e) { key(e, false); });
    cv.addEventListener('blur', function () { if (keys.u || keys.d || keys.l || keys.r) { keys = {}; r2.v = l2.v = st.v = 0; mix(); } });
    $('.demo-reset', el).addEventListener('click', function () { car = { x: 0.5, y: 0.6, a: -Math.PI / 2 }; trail = []; st.v = r2.v = l2.v = 0; mix(); draw(o); });
    window.addEventListener('gamepadconnected', function () { msg.textContent = 'Controller connected. R2 is gas, L2 is brake, left stick steers.'; });
    window.addEventListener('gamepaddisconnected', function () { msg.textContent = 'Controller disconnected.'; st.v = r2.v = l2.v = 0; mix(); });
    animate(el, function (dt) {
      var gp = navigator.getGamepads && Array.prototype.filter.call(navigator.getGamepads(), Boolean)[0];
      if (gp && gp.buttons.length > 7) {
        var act = Math.abs(gp.axes[0]) > 0.1 || gp.buttons[6].value > 0.02 || gp.buttons[7].value > 0.02;
        if (act) pad = true;
        if (pad) { st.v = Math.round(gp.axes[0] * 100); l2.v = Math.round(gp.buttons[6].value * 100); r2.v = Math.round(gp.buttons[7].value * 100); mix(); }
      }
      if (!L && !R) { return; }
      var v = (L + R) / 510 * 230, w = (L - R) / 510 * 5.2, W = o.w, H = o.h;
      car.a += w * dt; car.x += Math.cos(car.a) * v * dt / W; car.y += Math.sin(car.a) * v * dt / H;
      var jump = car.x < 0 || car.x > 1 || car.y < 0 || car.y > 1; car.x = (car.x + 1) % 1; car.y = (car.y + 1) % 1;
      function wheel(s) { return [car.x + (-14 * Math.cos(car.a) - s * 14 * Math.sin(car.a)) / W, car.y + (-14 * Math.sin(car.a) + s * 14 * Math.cos(car.a)) / H]; }
      trail.push({ l: wheel(-1), r: wheel(1), jump: jump }); if (trail.length > 420) trail.shift();
      draw(o);
    });
  });

  /* ================= Hospital robot: stop distance and RFID lock ================= */
  $$('[data-demo="robot"]').forEach(function (el) {
    var d = slider(el, 'dist'), svg = $('svg', el), wheel = 0, open = false, tm;
    var lcd = $$('.lcd span', el), stopped;
    function pad16(s) { return (s + '                ').slice(0, 16); }
    function paint() {
      var cm = d.v; stopped = cm < 20;
      $('.rb-wall', svg).setAttribute('transform', 'translate(' + (196 + cm * 3.6) + ' 0)');
      $('.rb-beam', svg).setAttribute('d', 'M190 92 L' + (196 + cm * 3.6) + ' 66 V118Z');
      $('.rb-dim', svg).setAttribute('d', 'M190 172 H' + (196 + cm * 3.6)); $('.rb-cm', svg).setAttribute('x', 193 + cm * 1.8); $('.rb-cm', svg).textContent = cm + ' cm';
      svg.classList.toggle('is-stopped', stopped); svg.classList.toggle('is-open', open);
      lcd[0].textContent = pad16(stopped ? 'STOP: OBSTACLE' : 'DRIVING'); lcd[1].textContent = pad16(open ? 'BOX UNLOCKED' : 'BOX LOCKED');
      $('[data-c="motors"]', el).textContent = stopped ? 'Stopped' : 'Driving'; $('[data-c="latch"]', el).textContent = open ? 'Open' : 'Locked';
    }
    d.on(paint); paint();
    $$('.rfid button', el).forEach(function (b) {
      b.addEventListener('click', function () {
        clearTimeout(tm); open = b.value === 'ok'; paint();
        if (!open) lcd[1].textContent = pad16('ACCESS DENIED');
        tm = setTimeout(function () { open = false; paint(); }, 3500);
      });
    });
    if (!reduce) animate(el, function (dt) { if (stopped) return; wheel = (wheel + 160 * dt) % 360; $$('.rb-spoke', svg).forEach(function (s) { s.setAttribute('transform', 'translate(' + s.dataset.x + ' 146) rotate(' + wheel.toFixed(1) + ')'); }); });
  });

  /* ================= Roboracer: 2D LiDAR building a map ================= */
  $$('[data-demo="lidar"]').forEach(function (el) {
    var cv = $('canvas', el), hits = {}, count = 0, t = 0, run = !reduce, walls = false, noisy = false, beam = 0;
    var S = [], poly = function (p) { p.forEach(function (a, i) { var b = p[(i + 1) % p.length]; S.push([a[0], a[1], b[0], b[1]]); }); };
    poly([[4, 6], [30, 4], [62, 5], [96, 8], [97, 34], [92, 54], [60, 56], [34, 53], [6, 55], [3, 30]]);
    poly([[24, 22], [44, 24], [58, 20], [74, 24], [76, 37], [56, 39], [40, 35], [25, 38]]);
    poly([[86, 12], [90, 12], [90, 16], [86, 16]]); poly([[10, 44], [14, 43], [15, 48], [11, 49]]);
    function pose(t) { // smooth loop round the track
      var P = [[15, 30], [16, 15], [34, 13], [58, 12], [80, 15], [85, 30], [82, 46], [60, 47], [38, 44], [20, 46]], n = P.length, u = (t * 0.42) % n, i = Math.floor(u), f = u - i;
      function g(k, c) { return P[(k + n) % n][c]; }
      function cr(c) { var a = g(i - 1, c), b = g(i, c), d = g(i + 1, c), e = g(i + 2, c); return [0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f), 0.5 * ((d - a) + 2 * (2 * a - 5 * b + 4 * d - e) * f + 3 * (3 * b - a - 3 * d + e) * f * f)]; }
      var x = cr(0), y = cr(1); return { x: x[0], y: y[0], a: Math.atan2(y[1], x[1]) };
    }
    function cast(x, y, a) {
      var dx = Math.cos(a), dy = Math.sin(a), best = 60;
      S.forEach(function (s) { var ex = s[2] - s[0], ey = s[3] - s[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) return; var u = ((s[0] - x) * ey - (s[1] - y) * ex) / den, v = ((s[0] - x) * dy - (s[1] - y) * dx) / den; if (u > 0 && v >= 0 && v <= 1 && u < best) best = u; });
      return best;
    }
    function sweep(p) {
      for (var k = 0; k < 24; k++) {
        beam = (beam + 1) % 180; var a = p.a + (beam - 90) * 1.5 * D2R, r = cast(p.x, p.y, a); if (r >= 60) continue;
        if (noisy) r += (Math.random() - 0.5) * 5;
        var x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r, key = Math.round(x * 2.5) + ',' + Math.round(y * 2.5);
        if (!hits[key]) { hits[key] = [x, y]; count++; }
      }
    }
    function draw(o) {
      var c = o.ctx, k = Math.min(o.w / 100, o.h / 60), ox = (o.w - 100 * k) / 2, oy = (o.h - 60 * k) / 2, p = pose(t);
      c.clearRect(0, 0, o.w, o.h); c.save(); c.translate(ox, oy); c.scale(k, k);
      if (walls) { c.strokeStyle = css('--line-2'); c.lineWidth = 0.8; c.beginPath(); S.forEach(function (s) { c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); }); c.stroke(); }
      c.strokeStyle = css('--mask'); c.lineWidth = 0.12; c.globalAlpha = 0.4; c.beginPath();
      for (var b = -90; b < 90; b += 5) { var a = p.a + b * 1.5 * D2R, r = cast(p.x, p.y, a); c.moveTo(p.x, p.y); c.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } c.stroke(); c.globalAlpha = 1;
      c.fillStyle = css('--copper'); for (var h in hits) { c.fillRect(hits[h][0] - 0.22, hits[h][1] - 0.22, 0.44, 0.44); }
      c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = css('--ink'); c.beginPath(); c.roundRect(-2.2, -1.2, 4.4, 2.4, 0.6); c.fill(); c.fillStyle = css('--mask'); c.beginPath(); c.arc(0.6, 0, 0.7, 0, TAU); c.fill(); c.restore();
      $('[data-c="pts"]', el).textContent = count;
    }
    var o = canvas(cv, 0.56, draw), play = $('.demo-play', el);
    if (reduce) { for (var z = 0; z < 400; z++) { t += 0.06; sweep(pose(t)); } draw(o); }
    function label() { play.textContent = run ? 'Pause' : 'Play'; } label();
    play.addEventListener('click', function () { run = !run; label(); });
    $('.demo-reset', el).addEventListener('click', function () { hits = {}; count = 0; draw(o); });
    $('[name="walls"]', el).addEventListener('change', function (e) { walls = e.target.checked; draw(o); });
    $('[name="noise"]', el).addEventListener('change', function (e) { noisy = e.target.checked; hits = {}; count = 0; draw(o); });
    animate(el, function (dt) { if (!run) return; t += dt; sweep(pose(t)); draw(o); });
  });

  /* ================= Function generator: waveform and spectrum ================= */
  $$('[data-demo="scope"]').forEach(function (el) {
    var wave = 'square', H = slider(el, 'harm');
    var amp = { square: function (n) { return n % 2 ? 4 / Math.PI / n : 0; }, triangle: function (n) { return n % 2 ? 8 / (Math.PI * Math.PI) / (n * n) * (n % 4 === 1 ? 1 : -1) : 0; }, sine: function (n) { return n === 1 ? 1 : 0; } };
    var ideal = { square: function (p) { return p < 0.5 ? 1 : -1; }, triangle: function (p) { return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4; }, sine: function (p) { return Math.sin(TAU * p); } };
    function grid(c, w, h) { c.clearRect(0, 0, w, h); c.strokeStyle = css('--line'); c.lineWidth = 1; c.beginPath(); for (var i = 1; i < 10; i++) { c.moveTo(i * w / 10, 0); c.lineTo(i * w / 10, h); } for (i = 1; i < 8; i++) { c.moveTo(0, i * h / 8); c.lineTo(w, i * h / 8); } c.stroke(); }
    function time(o) {
      var c = o.ctx, w = o.w, h = o.h, x; grid(c, w, h); var Y = function (v) { return h / 2 - v * h * 0.33; };
      c.strokeStyle = css('--mask'); c.globalAlpha = 0.6; c.setLineDash([5, 5]); c.lineWidth = 1.5; c.beginPath(); for (x = 0; x <= w; x++) { var p = (x / w * 2.2) % 1; x ? c.lineTo(x, Y(ideal[wave](p))) : c.moveTo(x, Y(ideal[wave](p))); } c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      c.strokeStyle = css('--copper'); c.lineWidth = 2.5; c.beginPath(); for (x = 0; x <= w; x++) { var s = 0; for (var n = 1; n <= H.v; n += 2) s += amp[wave](n) * Math.sin(TAU * n * x / w * 2.2); x ? c.lineTo(x, Y(s)) : c.moveTo(x, Y(s)); } c.stroke();
    }
    function spec(o) {
      var c = o.ctx, w = o.w, h = o.h, b = 22; c.clearRect(0, 0, w, h); c.font = '500 11px ' + css('--f-mono'); c.textAlign = 'center';
      for (var k = 0; k < 10; k++) {
        var n = 2 * k + 1, v = Math.abs(amp[wave](n)) / 1.28, x = (k + 0.5) * w / 10, bh = v * (h - b - 14);
        c.fillStyle = n <= H.v ? css('--copper') : css('--line-2'); c.fillRect(x - w / 34, h - b - bh, w / 17, Math.max(bh, 1)); c.fillStyle = css('--muted'); c.fillText(n + '×', x, h - 6);
      }
    }
    var a = canvas($('.scope-time', el), 0.42, time), s = canvas($('.scope-spec', el), 0.24, spec);
    var NOTE = { square: 'A square wave is odd harmonics falling off as 1/n. It never quite settles: the ringing at each edge is the Gibbs effect.', triangle: 'Integrating the square wave divides each harmonic by n again, so they fall off as 1/n². Two or three terms already look like a triangle.', sine: 'The shaper stage removes what is left, leaving only the fundamental at 4.4 kHz.' };
    function up() { time(a); spec(s); $('.scope-note', el).textContent = NOTE[wave]; }
    H.on(up); pick(el, '.seg-wave button', function (v) { wave = v; up(); }); up();
  });

  /* ================= FPGA: pattern detector and state encoding ================= */
  $$('[data-demo="fsm"]').forEach(function (el) {
    var pat = '1011', st = 0, stream = '', found = 0, tape = $('.fsm-tape', el), ring = $('.fsm-states', el);
    function next(s, b) { var seen = pat.slice(0, s) + b; for (var k = Math.min(4, seen.length); k > 0; k--) if (seen.slice(-k) === pat.slice(0, k)) return k; return 0; }
    function paint(note) {
      ring.innerHTML = [0, 1, 2, 3, 4].map(function (k) { return '<li class="' + (k === st ? 'is-on' : '') + (k === 4 ? ' is-final' : '') + '"><b>' + (k ? pat.slice(0, k) : '–') + '</b><span>' + ['nothing yet', '1 bit', '2 bits', '3 bits', 'found'][k] + '</span></li>'; }).join('');
      tape.innerHTML = stream.slice(-22).split('').map(function (c, i, all) { return '<i class="' + (i >= all.length - st ? 'is-match' : '') + '">' + c + '</i>'; }).join('') || '<em>Press 0 or 1 to feed bits in</em>';
      $('[data-c="found"]', el).textContent = found; $('.fsm-say', el).textContent = note || '';
    }
    function feed(b) {
      var was = st; st = next(st, b); stream += b; if (st === 4) found++;
      paint(st === 4 ? 'Match: ' + pat + ' found.' : st > was ? 'One bit closer.' : st > 0 ? 'Match broken, but the last ' + st + (st > 1 ? ' bits' : ' bit') + ' could start a new one, so the machine keeps that progress.' : 'Match broken with nothing to reuse. Back to the start.');
    }
    $$('.fsm-bits button', el).forEach(function (b) { b.addEventListener('click', function () { if (b.value === 'r') { for (var i = 0; i < 8; i++) feed(Math.random() < 0.5 ? '0' : '1'); } else feed(b.value); }); });
    pick(el, '.seg-pat button', function (v) { pat = v; st = 0; stream = ''; found = 0; paint(); });
    paint();
  });
  $$('[data-demo="gray"]').forEach(function (el) {
    var i = 0, nB = 0, nG = 0, steps = 0; function bin(n) { return ('00' + n.toString(2)).slice(-3); }
    function flips(a, b) { var n = 0; for (var k = 0; k < 3; k++) n += a[k] !== b[k]; return n; }
    function row(k, now, was) { $('[data-row="' + k + '"] .bits', el).innerHTML = now.split('').map(function (c, j) { return '<i class="' + (was && was[j] !== c ? 'is-flip' : '') + '">' + c + '</i>'; }).join(''); }
    function go() {
      var j = (i + 1) % 8, a = bin(i), b = bin(j), c = bin(i ^ i >> 1), d = bin(j ^ j >> 1); nB += flips(a, b); nG += flips(c, d); steps++; i = j; row('bin', b, a); row('gray', d, c); out();
    }
    function out() { $('[data-c="bin"]', el).textContent = nB; $('[data-c="gray"]', el).textContent = nG; $('[data-c="steps"]', el).textContent = 'S' + i; }
    row('bin', '000'); row('gray', '000'); out();
    $('.gray-step', el).addEventListener('click', go); $('.gray-lap', el).addEventListener('click', function () { for (var k = 0; k < 8; k++) go(); });
    $('.demo-reset', el).addEventListener('click', function () { i = nB = nG = steps = 0; row('bin', '000'); row('gray', '000'); out(); });
  });

  /* ================= Project pages: section list in the sidebar ================= */
  var prose = $('.project-page .prose'), aside = $('.ds-aside');
  if (prose && aside) {
    var secs = $$(':scope > section', prose).filter(function (s) { return $('h2', s); }), nav = document.createElement('nav');
    nav.className = 'toc'; nav.setAttribute('aria-label', 'On this page');
    nav.innerHTML = '<p class="label">On this page</p>';
    secs.forEach(function (s, i) {
      var h = $('h2', s), small = $('small', h), a = document.createElement('a'); if (!s.id) s.id = 's' + (i + 1);
      a.href = '#' + s.id; a.textContent = h.textContent.replace(small ? small.textContent : '', '').trim(); nav.appendChild(a); s._a = a;
    });
    aside.appendChild(nav);
    var upd = function () { var cur = secs[0]; secs.forEach(function (s) { if (s.getBoundingClientRect().top < window.innerHeight * 0.35) cur = s; }); secs.forEach(function (s) { s._a.classList.toggle('is-on', s === cur); }); };
    window.addEventListener('scroll', upd, { passive: true }); upd();
  }

  /* ================= Home: skill chips show where the skill was used ================= */
  var use = $('.skill-use');
  if (use) {
    var P = { motor: ['BLDC motor', 'projects/bldc-motor.html'], robot: ['Hospital delivery robot', 'projects/hospital-delivery-robot.html'], golf: ['Golf cart power board', 'projects/golf-cart-power-and-throttle.html'], race: ['Roboracer race car', 'projects/roboracer-autonomous-race-car.html'], rc: ['Wireless RC car', 'projects/wireless-rc-car.html'], gen: ['Function generator', 'projects/analog-function-generator.html'], fpga: ['FPGA sequence detector', 'projects/fpga-sequence-detector.html'], eps: ['Internship at Epsilon', '#experience'] };
    var active = null;
    $$('.skills .chips li[data-in]').forEach(function (li) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = li.textContent; b.setAttribute('aria-pressed', 'false'); li.textContent = ''; li.appendChild(b);
      b.addEventListener('click', function () {
        if (active) active.setAttribute('aria-pressed', 'false');
        if (active === b) { active = null; use.innerHTML = '<p>Pick a skill to see where I used it.</p>'; return; }
        active = b; b.setAttribute('aria-pressed', 'true');
        use.innerHTML = '<p><b></b> was used in</p>'; $('b', use).textContent = b.textContent;
        li.dataset.in.split(' ').forEach(function (k) { var a = document.createElement('a'); a.href = P[k][1]; a.textContent = P[k][0] + ' →'; use.appendChild(a); });
      });
    });
  }
})();
