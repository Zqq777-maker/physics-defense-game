/*
 * forceAnalysis.js —— 受力图构建交互（保险箱 / 人）
 *
 * 玩家在 canvas 上为两个研究对象分别标注：重力 G、支持力 N、摩擦力 f、绳拉力 T，
 * 并把绳拉力分解成水平分力 Tx 与竖直分力 Ty。系统检查每个箭头的方向是否符合
 * 受力平衡与绳几何，通过后给出对应的平衡方程与最小/最大拉力公式。
 *
 * 全部几何来自案件数据层 force_analysis 配置，不写死数值。
 */
(function (global) {
  'use strict';

  var W = 760, H = 420;
  var CX = 380, CY = 214;
  var MIN_LEN = 46, MAX_LEN = 158;

  var COLORS = {
    gravity: '#ff8878',
    normal: '#55d9ff',
    friction: '#8fe0a8',
    tension: '#ffd166',
    tx: '#ffb15c',
    ty: '#c8a6ff'
  };
  var NAMES = {
    gravity: '重力 G', normal: '支持力 N', friction: '摩擦力 f',
    tension: '绳拉力 T', tx: '水平分力 Tx', ty: '竖直分力 Ty'
  };
  var MAIN_KEYS = ['gravity', 'normal', 'friction', 'tension'];
  var COMP_KEYS = ['tx', 'ty'];
  var ALL_KEYS = MAIN_KEYS.concat(COMP_KEYS);

  var cfg = { sin: 0.6, cos: 0.8, toleranceDeg: { cardinal: 26, tension: 20 }, equations: {}, hint: '' };
  var onComplete = null, onTargetComplete = null;
  var canvas = null, ctx = null, raf = null;
  var state = null;
  var bound = false;

  function el(id) { return document.getElementById(id); }

  function freshState() {
    return {
      target: 'box',
      arrows: { box: {}, person: {} },
      done: { box: false, person: false },
      placedTension: { box: false, person: false },
      placing: null, preview: null, placeStart: null, armed: null,
      dragging: null, feedback: '', lastCheck: null, allDone: false
    };
  }

  function expected(key, target) {
    var s = cfg.sin, c = cfg.cos;
    var box = (target || state.target) === 'box';
    var map = {
      gravity: [0, 1],
      normal: [0, -1],
      friction: box ? [-1, 0] : [1, 0],
      tension: box ? [c, -s] : [-c, s],
      tx: box ? [1, 0] : [-1, 0],
      ty: box ? [0, -1] : [0, 1]
    };
    return map[key] || [0, 0];
  }

  function tolerance(key) {
    return key === 'tension' || key === 'tx' || key === 'ty'
      ? (cfg.toleranceDeg.tension || 20)
      : (cfg.toleranceDeg.cardinal || 26);
  }

  function directionOK(key) {
    var a = state.arrows[state.target][key];
    if (!a) return false;
    var len = Math.hypot(a.dx, a.dy);
    if (len < MIN_LEN * 0.7) return false;
    var e = expected(key);
    var elen = Math.hypot(e[0], e[1]) || 1;
    var dot = (a.dx * e[0] + a.dy * e[1]) / (len * elen);
    return dot >= Math.cos((tolerance(key) * Math.PI) / 180);
  }

  function missedReason(key) {
    var box = state.target === 'box';
    var reasons = {
      gravity: '重力必须竖直向下（箭头指向地面）。',
      normal: '支持力必须竖直向上，与重力反向。',
      friction: box
        ? '摩擦力应水平向左：它阻碍保险箱被人向右拉走。'
        : '摩擦力应水平向右：绳子把人往箱子方向拉，鞋底摩擦力反向抵抗。',
      tension: box
        ? '绳拉力沿绳斜向上指向人（右上），与水平成 θ 角。'
        : '绳拉力沿绳斜向下指向箱子（左下），与水平成 θ 角。',
      tx: box ? '水平分力 Tx 应指向右（拉箱子的方向）。' : '水平分力 Tx 应指向左（指向箱子）。',
      ty: box ? '竖直分力 Ty 应向上（减小箱子对地面的压力）。' : '竖直分力 Ty 应向下（增大人对地面的压力）。'
    };
    return reasons[key] || '方向不正确。';
  }

  // ---------- 绘制 ----------
  function arrow(x1, y1, x2, y2, color, label, width, dashed) {
    if (!ctx) return;
    var ang = Math.atan2(y2 - y1, x2 - x1);
    var head = 13;
    ctx.save();
    if (dashed && ctx.setLineDash) ctx.setLineDash([7, 5]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 3.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (dashed && ctx.setLineDash) ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
    ctx.closePath(); ctx.fill();
    ctx.font = '700 15px "Microsoft YaHei", sans-serif';
    ctx.textAlign = x2 < x1 ? 'right' : 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x2 + (x2 < x1 ? -10 : 10), y2 - 12);
    ctx.restore();
  }

  function drawObject() {
    if (!ctx) return;
    if (state.target === 'box') {
      var grad = ctx.createLinearGradient(CX - 50, CY - 45, CX + 50, CY + 45);
      grad.addColorStop(0, '#546b82');
      grad.addColorStop(1, '#2e4055');
      ctx.fillStyle = grad;
      ctx.fillRect(CX - 50, CY - 42, 100, 84);
      ctx.strokeStyle = '#7f9bb4'; ctx.lineWidth = 2.5;
      ctx.strokeRect(CX - 50, CY - 42, 100, 84);
      ctx.fillStyle = '#f0d99a';
      ctx.fillRect(CX - 22, CY - 8, 44, 18);
      ctx.fillStyle = '#2a1d10';
      ctx.font = '700 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('200 kg', CX, CY + 1);
    } else {
      ctx.strokeStyle = '#9fc0d6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(CX, CY - 40, 15, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(CX, CY - 24); ctx.lineTo(CX, CY + 24);
      ctx.moveTo(CX - 24, CY - 8); ctx.lineTo(CX + 24, CY - 8);
      ctx.moveTo(CX, CY + 24); ctx.lineTo(CX - 18, CY + 54);
      ctx.moveTo(CX, CY + 24); ctx.lineTo(CX + 18, CY + 54);
      ctx.stroke();
      ctx.fillStyle = '#9fc0d6';
      ctx.font = '12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('50 kg', CX + 42, CY - 42);
    }
  }

  function draw() {
    if (!ctx) return;
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#101f30');
    bg.addColorStop(1, '#08111d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(120,160,195,0.10)'; ctx.lineWidth = 1;
    for (var gx = 40; gx < W; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (var gy = 40; gy < H; gy += 40) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }
    ctx.strokeStyle = '#3d536b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(40, CY + 92); ctx.lineTo(W - 40, CY + 92); ctx.stroke();

    // 绳方向参考虚线：帮助学生判断斜拉方向
    var te = expected('tension');
    ctx.save();
    if (ctx.setLineDash) ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.lineTo(CX + te[0] * 185, CY + te[1] * 185);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,209,102,0.8)';
    ctx.font = '12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('绳方向参考', CX + te[0] * 196, CY + te[1] * 196);

    // θ 角：绳力与水平方向的夹角，帮助理解为什么必须分解
    var baseAng = te[0] >= 0 ? 0 : Math.PI;
    var ang = Math.atan2(te[1], te[0]);
    var a0 = Math.min(baseAng, ang), a1 = Math.max(baseAng, ang);
    ctx.save();
    if (ctx.setLineDash) ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(CX + (te[0] >= 0 ? 115 : -115), CY); ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(CX, CY, 50, a0, a1); ctx.stroke();
    var mid = (a0 + a1) / 2;
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 14px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('θ', CX + 64 * Math.cos(mid), CY + 64 * Math.sin(mid));
    ctx.restore();

    drawObject();

    var arrows = state.arrows[state.target];
    ALL_KEYS.forEach(function (key) {
      var a = arrows[key];
      if (!a) return;
      var ok = state.lastCheck && state.lastCheck[state.target];
      var color = state.done[state.target] ? '#5fe0a0'
        : (ok && ok.details && ok.details[key] === false ? '#ff8878' : COLORS[key]);
      arrow(CX, CY, CX + a.dx, CY + a.dy, color, NAMES[key], key === 'tension' ? 4 : 3.2,
        key === 'tx' || key === 'ty');
    });

    if (state.preview && state.placing) {
      var p = state.preview;
      arrow(CX, CY, p.x, p.y, COLORS[state.placing], NAMES[state.placing], 2.4, true);
    }

    ctx.fillStyle = '#7f93a8';
    ctx.font = '13px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('从色块按住拖到物体上，或点选色块后点画布；拖动箭头尖可微调方向', 28, H - 18);
  }

  function loop() {
    draw();
    updateReadout();
    raf = global.requestAnimationFrame(loop);
  }

  function updateReadout() {
    var readout = el('forceReadout');
    if (!readout) return;
    var n = Object.keys(state.arrows[state.target]).length;
    var need = state.placedTension[state.target] ? 6 : 4;
    var label = state.target === 'box' ? '保险箱' : '人';
    readout.textContent = state.done[state.target]
      ? '✓ ' + label + '的受力图已通过校验。'
      : '已放置 ' + n + ' / ' + need + ' 个箭头' +
        (state.placedTension[state.target] ? '（含绳力分解）' : '（放好绳拉力后出现分解项）');
    readout.classList.toggle('success', !!state.done[state.target]);
  }

  function refreshPalette() {
    Array.prototype.forEach.call(document.querySelectorAll('#forcePalette .force-chip'), function (btn) {
      btn.classList.toggle('selected', btn.getAttribute('data-force') === state.armed);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#forceCompPalette .force-chip'), function (btn) {
      btn.classList.toggle('selected', btn.getAttribute('data-force') === state.armed);
    });
    var comp = el('forceCompWrap');
    if (comp) comp.classList.toggle('hidden', !state.placedTension[state.target]);
  }

  function refreshTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('.force-tab'), function (tab) {
      tab.classList.toggle('active', tab.getAttribute('data-target') === state.target);
    });
    var count = (state.done.box ? 1 : 0) + (state.done.person ? 1 : 0);
    var progress = el('forceProgress');
    if (progress) progress.textContent = count + ' / 2 已完成';
    var hud = el('forceCount');
    if (hud) hud.textContent = count + '/2';
    refreshPalette();
  }

  // ---------- 校验 ----------
  function checkTarget() {
    var details = {}, allOK = true;
    ALL_KEYS.forEach(function (key) {
      var ok = directionOK(key);
      details[key] = ok;
      if (!ok) allOK = false;
    });
    var feedback = ALL_KEYS.map(function (key) {
      return '<li class="' + (details[key] ? 'ok' : 'no') + '"><span>' +
        (details[key] ? '✓' : '×') + '</span><b>' + NAMES[key] + '</b>' +
        (details[key] ? ' 方向正确' : ' ' + missedReason(key)) + '</li>';
    }).join('');

    state.lastCheck = state.lastCheck || {};
    state.lastCheck[state.target] = { ok: allOK, details: details };

    var box = state.target === 'box';
    var eq = (cfg.equations && cfg.equations[state.target]) || [];
    var boxHtml = '<div class="force-feedback"><ul>' + feedback + '</ul></div>';
    var okHtml = '<div class="force-equation"><h4>' + (box ? '保险箱受力平衡' : '人受力平衡') + '</h4>' +
      eq.map(function (line) { return '<div>' + line + '</div>'; }).join('') + '</div>';

    var result = el('forceResult');
    if (result) {
      result.classList.remove('hidden');
      result.innerHTML = (allOK
        ? '<div class="force-pass">✓ 受力图正确：四个力与绳力分解均符合平衡条件。</div>'
        : '<div class="force-fail">还有箭头方向不对，逐条检查下面各项。</div>') +
        boxHtml + okHtml;
    }
    if (allOK && !state.done[state.target]) {
      state.done[state.target] = true;
      refreshTabs();
      if (onTargetComplete) onTargetComplete(state.target);
      if (state.done.box && state.done.person && !state.allDone) {
        state.allDone = true;
        if (onComplete) {
          var cb = onComplete;
          onComplete = null;
          global.setTimeout(cb, 700);
        }
      }
    }
    draw();
    updateReadout();
    return allOK;
  }

  // ---------- 交互 ----------
  function canvasPoint(e) {
    var rect = canvas.getBoundingClientRect();
    var sx = canvas.width / (rect.width || canvas.width);
    var sy = canvas.height / (rect.height || canvas.height);
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
  }

  function inside(p) { return p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H; }

  function placeArrow(key, p) {
    var dx = p.x - CX, dy = p.y - CY;
    var len = Math.hypot(dx, dy);
    if (len < 1) return;
    var k = Math.max(MIN_LEN, Math.min(MAX_LEN, len)) / len;
    state.arrows[state.target][key] = { dx: dx * k, dy: dy * k };
    if (key === 'tension') state.placedTension[state.target] = true;
    state.lastCheck = null;
    refreshPalette();
    updateReadout();
  }

  function setArrow(target, key, dx, dy) {
    if (!state || !state.arrows[target]) return;
    state.arrows[target][key] = { dx: dx, dy: dy };
    if (key === 'tension') state.placedTension[target] = true;
    state.lastCheck = null;
    if (target === state.target) refreshPalette();
  }

  function findHead(p) {
    var keys = Object.keys(state.arrows[state.target]);
    for (var i = 0; i < keys.length; i++) {
      var a = state.arrows[state.target][keys[i]];
      if (Math.hypot(p.x - (CX + a.dx), p.y - (CY + a.dy)) < 26) return keys[i];
    }
    return null;
  }

  function onPointerMove(e) {
    if (!canvas) return;
    var p = canvasPoint(e);
    if (state.placing) {
      state.preview = inside(p) ? p : null;
    } else if (state.dragging) {
      state.arrows[state.target][state.dragging] = {
        dx: p.x - CX, dy: p.y - CY
      };
    }
  }

  function onPointerUp(e) {
    if (state.placing) {
      var key = state.placing;
      var moved = state.placeStart &&
        Math.hypot(e.clientX - state.placeStart.x, e.clientY - state.placeStart.y) > 6;
      if (state.preview) {
        placeArrow(key, state.preview);
        state.armed = null;
      } else if (!moved) {
        state.armed = key;
      }
      state.placing = null;
      state.preview = null;
      state.placeStart = null;
      canvas.classList.remove('placing');
      refreshPalette();
    }
    if (state.dragging) {
      var a = state.arrows[state.target][state.dragging];
      if (a) {
        var len = Math.hypot(a.dx, a.dy);
        var k = Math.max(MIN_LEN, Math.min(MAX_LEN, len)) / (len || 1);
        a.dx *= k; a.dy *= k;
      }
      state.dragging = null;
      state.lastCheck = null;
      updateReadout();
    }
  }

  function startPlace(key, e) {
    state.placing = key;
    state.placeStart = e ? { x: e.clientX, y: e.clientY } : null;
    state.preview = null;
    if (canvas) canvas.classList.add('placing');
    if (e && e.preventDefault) e.preventDefault();
  }

  function bind() {
    if (bound || !canvas) return;
    bound = true;

    function bindChips(selector) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), function (btn) {
        btn.addEventListener('pointerdown', function (e) { startPlace(btn.getAttribute('data-force'), e); });
        btn.addEventListener('click', function () {
          if (state.placing) return;
          state.armed = btn.getAttribute('data-force');
          refreshPalette();
        });
      });
    }
    bindChips('#forcePalette .force-chip');
    bindChips('#forceCompPalette .force-chip');

    canvas.addEventListener('pointerdown', function (e) {
      var p = canvasPoint(e);
      var hit = findHead(p);
      if (hit && !state.placing) {
        state.dragging = hit;
        e.preventDefault();
      }
    });
    canvas.addEventListener('click', function (e) {
      if (!state.armed || state.placing) return;
      placeArrow(state.armed, canvasPoint(e));
      state.armed = null;
      refreshPalette();
    });
    global.addEventListener('pointermove', onPointerMove);
    global.addEventListener('pointerup', onPointerUp);
    global.addEventListener('pointercancel', onPointerUp);

    Array.prototype.forEach.call(document.querySelectorAll('.force-tab'), function (tab) {
      tab.addEventListener('click', function () {
        state.target = tab.getAttribute('data-target');
        state.armed = null;
        state.lastCheck = null;
        var result = el('forceResult');
        if (result) result.classList.add('hidden');
        refreshTabs();
        updateReadout();
        draw();
      });
    });

    var check = el('btnCheckForce');
    if (check) check.addEventListener('click', checkTarget);
    var reset = el('btnResetForce');
    if (reset) reset.addEventListener('click', function () {
      state.arrows[state.target] = {};
      state.placedTension[state.target] = false;
      state.done[state.target] = false;
      state.lastCheck = null;
      state.armed = null;
      var result = el('forceResult');
      if (result) result.classList.add('hidden');
      refreshTabs(); updateReadout(); draw();
    });
    var demo = el('btnSolveForce');
    if (demo) demo.addEventListener('click', function () { solve(state.target); checkTarget(); });
  }

  function solve(target) {
    if (!state || !state.arrows[target]) return;
    ALL_KEYS.forEach(function (key) {
      var e = expected(key, target);
      state.arrows[target][key] = { dx: e[0] * 132, dy: e[1] * 132 };
    });
    state.placedTension[target] = true;
    if (target === state.target) { refreshPalette(); draw(); updateReadout(); }
  }

  function open(options) {
    options = options || {};
    cfg = Object.assign({}, cfg, options.config || {});
    onComplete = options.onComplete || null;
    onTargetComplete = options.onTargetComplete || null;
    if (!state) state = freshState();
    canvas = el('forceCanvas');
    if (canvas && canvas.getContext) {
      try { ctx = canvas.getContext('2d'); } catch (err) { ctx = null; }
    }
    var note = el('forceNote');
    if (note) note.textContent = cfg.hint || '';
    var mask = el('forceMask');
    if (mask) mask.classList.remove('hidden');
    refreshTabs();
    updateReadout();
    bind();
    if (raf) global.cancelAnimationFrame(raf);
    loop();
  }

  function close() {
    var mask = el('forceMask');
    if (mask) mask.classList.add('hidden');
    if (raf) { global.cancelAnimationFrame(raf); raf = null; }
    if (state) { state.placing = null; state.dragging = null; }
  }

  /** 测试/无障碍：画出两份正确受力图并触发归档回调 */
  function complete() {
    if (!state) state = freshState();
    solve('box'); solve('person');
    state.done.box = true; state.done.person = true;
    state.allDone = true;
    refreshTabs();
    if (onTargetComplete) { onTargetComplete('box'); onTargetComplete('person'); }
    if (onComplete) { var cb = onComplete; onComplete = null; cb(); }
  }

  global.ForceAnalysis = {
    open: open, close: close, check: checkTarget, solve: solve, complete: complete,
    setArrow: setArrow,
    setTarget: function (t) { if (state && state.arrows[t]) { state.target = t; refreshTabs(); } },
    getState: function () {
      return state ? {
        target: state.target,
        done: Object.assign({}, state.done),
        arrows: JSON.parse(JSON.stringify(state.arrows))
      } : null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
