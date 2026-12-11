/*
 * frictionExperiment.js —— 小铁块摩擦实验（可交互）
 *
 * 玩家在canvas里向右拖动弹簧测力计手柄，拉力实时显示。
 * 拉力增大到物块刚要滑动（阈值 20 N）时指针定格、物块微移，
 * 线索 friction_test 由回调归档到线索栏。物理量全部来自案件数据层。
 */
(function (global) {
  'use strict';

  var W = 720, H = 340;
  var MAX_DRAG = 200;          // 拖满 200px 对应阈值拉力
  var TARGET_X = 300, TARGET_Y = 231;
  var HANDLE_DX = 118;

  var cfg = { mass: 4, g: 10, threshold: 20, mu: 0.5, hint: '' };
  var onComplete = null;
  var canvas = null, ctx = null, raf = null;
  var state = { drag: 0, dragging: false, success: false, demo: false, shown: false, startX: 0, startDrag: 0 };
  var bound = false;

  function el(id) { return document.getElementById(id); }

  function force() {
    return Math.min(cfg.threshold, (state.drag / MAX_DRAG) * cfg.threshold);
  }

  // 用 rect 而非 arcTo：圆角只是装饰，某些软件渲染环境下 arcTo 不产生路径
  function roundedRect(c, x, y, w, h) {
    c.beginPath();
    c.rect(x, y, w, h);
    c.closePath();
  }

  function draw() {
    if (!ctx) return;
    var f = force();
    var blockX = 140 + (state.success ? 46 : 0);
    var scaleX = TARGET_X + state.drag;
    var handleX = scaleX + HANDLE_DX;

    // 背景
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0d1a2a');
    grad.addColorStop(1, '#08111d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 地面与刻度
    ctx.strokeStyle = '#2b3d52';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(30, 262); ctx.lineTo(W - 30, 262); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,120,150,0.25)';
    ctx.lineWidth = 1;
    for (var gx = 60; gx < W - 40; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, 262); ctx.lineTo(gx - 12, 282); ctx.stroke();
    }

    // 小铁块
    var bg = ctx.createLinearGradient(blockX, 200, blockX, 262);
    bg.addColorStop(0, '#b8cbda');
    bg.addColorStop(1, '#7790a5');
    ctx.fillStyle = bg;
    roundedRect(ctx, blockX, 200, 110, 62, 6);
    ctx.fill();
    ctx.strokeStyle = state.success ? '#5fe0a0' : '#ff9866';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#0d1a2a';
    ctx.font = '700 26px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.mass + ' kg', blockX + 55, 232);

    // 绳子
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(blockX + 110, 231); ctx.lineTo(scaleX - 4, 231); ctx.stroke();

    // 弹簧测力计外壳
    ctx.fillStyle = '#e8c27a';
    roundedRect(ctx, scaleX, 206, 92, 50, 7);
    ctx.fill();
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 刻度
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 1;
    for (var t = 0; t <= 8; t += 1) {
      var tx = scaleX + 10 + t * 9;
      ctx.beginPath(); ctx.moveTo(tx, 214); ctx.lineTo(tx, t % 2 ? 224 : 230); ctx.stroke();
    }
    // 指针随拉力移动
    var needleX = scaleX + 10 + (f / cfg.threshold) * 72;
    ctx.strokeStyle = '#a6402f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(needleX, 210); ctx.lineTo(needleX, 244); ctx.stroke();

    // 手柄
    ctx.fillStyle = state.success ? '#5fe0a0' : '#ff9866';
    ctx.beginPath(); ctx.arc(handleX, 231, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff0d0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#1a1308';
    ctx.font = '700 12px "Microsoft YaHei", sans-serif';
    ctx.fillText('拖', handleX, 232);

    // 拉力读数
    ctx.fillStyle = state.success ? '#a8f0cc' : '#ffd166';
    ctx.font = '700 22px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('F = ' + f.toFixed(1) + ' N', scaleX + 46, 182);

    // 状态说明
    ctx.font = '14px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#93a3b5';
    ctx.fillText(state.success ? '物块刚开始滑动 · 读数定格' : '物块静止 · 静摩擦力 = 拉力', 250, 302);

    if (state.success) {
      ctx.fillStyle = 'rgba(95,224,160,0.95)';
      ctx.font = '700 20px "Microsoft YaHei", sans-serif';
      ctx.fillText('✓ 刚好拉动：F = ' + cfg.threshold + ' N', W / 2, 64);
    }
  }

  function loop() {
    if (state.demo && !state.success) {
      state.drag = Math.min(MAX_DRAG, state.drag + MAX_DRAG / 72);
      if (state.drag >= MAX_DRAG) { state.demo = false; succeed(); }
    }
    draw();
    updateReadout();
    raf = global.requestAnimationFrame(loop);
  }

  function updateReadout() {
    var readout = el('experimentReadout');
    if (!readout) return;
    var f = force();
    readout.textContent = state.success
      ? '刚好拉动！测力计定格在 ' + cfg.threshold.toFixed(1) + ' N'
      : '拉力 F = ' + f.toFixed(1) + ' N · 物块静止（静摩擦力随拉力增大）';
    readout.classList.toggle('success', state.success);
  }

  function succeed() {
    if (state.success) return;
    state.success = true;
    state.dragging = false;
    state.demo = false;
    state.drag = MAX_DRAG;
    var result = el('experimentResult');
    if (result) {
      result.innerHTML = '✅ 亲手实验完成：物块刚要滑动时拉力定格在 <b>' + cfg.threshold +
        ' N</b>。<br>μ = F / (m·g) = ' + cfg.threshold + ' / (' + cfg.mass + ' × ' + cfg.g +
        ') = <b>' + cfg.mu + '</b> —— 这条线索已归档到线索栏。';
      result.classList.remove('hidden');
    }
    if (onComplete) {
      var cb = onComplete;
      onComplete = null;
      global.setTimeout(cb, 650);
    }
  }

  function reset() {
    state.drag = 0;
    state.dragging = false;
    state.demo = false;
    state.success = false;
    var result = el('experimentResult');
    if (result) result.classList.add('hidden');
    updateReadout();
  }

  function canvasPoint(e) {
    var rect = canvas.getBoundingClientRect();
    var sx = canvas.width / rect.width;
    var sy = canvas.height / rect.height;
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
  }

  function handleX() { return TARGET_X + state.drag + HANDLE_DX; }

  function bind() {
    if (bound || !canvas) return;
    bound = true;
    canvas.addEventListener('pointerdown', function (e) {
      if (state.success) return;
      var p = canvasPoint(e);
      if (Math.hypot(p.x - handleX(), p.y - TARGET_Y) > 34) return;
      state.dragging = true;
      state.demo = false;
      state.startX = p.x;
      state.startDrag = state.drag;
      canvas.classList.add('dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!state.dragging) return;
      var p = canvasPoint(e);
      state.drag = Math.max(0, Math.min(MAX_DRAG, state.startDrag + (p.x - state.startX)));
      if (force() >= cfg.threshold) succeed();
      e.preventDefault();
    });
    function endDrag() {
      if (!state.dragging) return;
      state.dragging = false;
      canvas.classList.remove('dragging');
      if (!state.success) state.drag = 0;   // 未达阈值，弹簧回位
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    var demo = el('btnDemoExperiment');
    if (demo) demo.addEventListener('click', function () {
      if (state.success) return;
      state.demo = true;
    });
    var again = el('btnResetExperiment');
    if (again) again.addEventListener('click', reset);
  }

  function open(options) {
    options = options || {};
    cfg = Object.assign({}, cfg, options.config || {});
    onComplete = options.onComplete || null;
    canvas = el('experimentCanvas');
    if (canvas && canvas.getContext) {
      try { ctx = canvas.getContext('2d'); } catch (err) { ctx = null; }
    }
    var note = el('experimentNote');
    if (note) note.textContent = cfg.hint || '';
    reset();
    var mask = el('experimentMask');
    if (mask) mask.classList.remove('hidden');
    bind();
    if (raf) global.cancelAnimationFrame(raf);
    loop();
  }

  function close() {
    var mask = el('experimentMask');
    if (mask) mask.classList.add('hidden');
    if (raf) { global.cancelAnimationFrame(raf); raf = null; }
    state.dragging = false;
    state.demo = false;
  }

  /** 测试/无障碍用：直接完成实验并触发归档回调 */
  function complete() {
    succeed();
    if (onComplete) {
      var cb = onComplete;
      onComplete = null;
      cb();
    }
  }

  global.FrictionExperiment = {
    open: open, close: close, reset: reset, complete: complete,
    getState: function () { return { force: force(), success: state.success }; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
