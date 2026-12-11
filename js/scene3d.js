/*
 * scene3d.js —— 3D 勘验现场构建层（精简叙事版）
 *
 * 现场只保留：仓库地面与墙、后门、保险箱原位、从原位延伸到大门的长拖痕、
 * 唯一目击证人保安。拥挤的货架、实验桌、绳子还原模型均已移除。
 * 交互目标：保险箱本体（收集 200 kg）、保安本体（回放证词）、拖痕热点。
 */
(function (global) {
  'use strict';

  var T = global.THREE;

  var PALETTE = {
    bg: 0x0d1725,
    floor: '#141d2b',
    wall: '#1a2636',
    skirt: '#233146',
    safe: '#46586a',
    safeDoor: '#57697b',
    brass: '#d4a54a',
    green: '#5fae7d',
    paper: '#f0d99a',
    ink: '#3a2a18',
    detectCyan: '#55e3ff',   // 现场痕迹：高对比青
    detectGold: '#ffd166',   // 证词示意：高对比金
    detectOrange: '#ff9866', // 实验区：高对比橙
    detectGreen: '#5fe0a0'
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + r, y, x + r, y + r, r);
    ctx.arcTo(x + r, y + r, x, y + r, r);
    ctx.arcTo(x, y + r, x, y, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  /** 米黄纸质标签 Sprite */
  function makeLabel(text, opts) {
    opts = opts || {};
    var fontSize = opts.fontSize || 34;
    var pad = opts.padding || 14;
    var font = '700 ' + fontSize + 'px "Microsoft YaHei", "PingFang SC", sans-serif';
    var probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    var w = Math.ceil(probe.measureText(text).width) + pad * 2;
    var h = fontSize + pad * 2;
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = opts.bg || 'rgba(240,217,154,0.95)';
    roundRect(ctx, 1, 1, w - 2, h - 2, 8);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = opts.border || PALETTE.brass;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = opts.color || PALETTE.ink;
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, pad, h / 2 + 1);
    var tex = new T.CanvasTexture(canvas);
    tex.minFilter = T.LinearFilter;
    var sprite = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true }));
    var s = opts.scale || 0.0095;
    sprite.scale.set(w * s, h * s, 1);
    return sprite;
  }

  function makeFloorTexture() {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    var ctx = c.getContext('2d');
    ctx.fillStyle = PALETTE.floor;
    ctx.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 9000; i += 1) {
      var x = Math.random() * 512, y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5
        ? 'rgba(180,204,226,' + (0.02 + Math.random() * 0.05).toFixed(3) + ')'
        : 'rgba(6,12,22,' + (0.05 + Math.random() * 0.1).toFixed(3) + ')';
      ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    for (var s = 0; s < 18; s += 1) {
      ctx.beginPath();
      var sx = Math.random() * 512, sy = Math.random() * 512;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 90, sy + (Math.random() - 0.5) * 90);
      ctx.strokeStyle = 'rgba(5,11,20,0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    var tex = new T.CanvasTexture(c);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(3, 4);
    return tex;
  }

  function makeTraceTexture() {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);
    var grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(85,227,255,0)');
    grad.addColorStop(0.5, 'rgba(85,227,255,0.45)');
    grad.addColorStop(1, 'rgba(85,227,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 8, 512, 112);
    for (var i = 0; i < 130; i += 1) {
      ctx.fillStyle = 'rgba(6,12,22,' + (0.18 + Math.random() * 0.36).toFixed(3) + ')';
      ctx.fillRect(Math.random() * 512, 24 + Math.random() * 80, 5 + Math.random() * 30, 1 + Math.random() * 2);
    }
    var tex = new T.CanvasTexture(c);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    return tex;
  }

  function box(w, h, d, color, opts) {
    opts = opts || {};
    var mat = new T.MeshStandardMaterial({
      color: color,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.86,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.05
    });
    var mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** 把所有子 mesh 登记为可点击目标 */
  function registerClickable(group, targetData, list) {
    group.traverse(function (child) {
      if (child.isMesh) {
        child.userData.clickTarget = targetData;
        list.push(child);
      }
    });
  }

  /** 几何剪影保安 */
  function buildGuard() {
    var g = new T.Group();
    var torso = box(0.5, 0.8, 0.3, '#34465b');
    torso.position.y = 1.18;
    g.add(torso);
    var head = new T.Mesh(
      new T.SphereGeometry(0.19, 14, 10),
      new T.MeshStandardMaterial({ color: '#c2a47e', roughness: 0.95 })
    );
    head.position.y = 1.78;
    g.add(head);
    [-0.15, 0.15].forEach(function (x) {
      var leg = box(0.13, 0.74, 0.15, '#283444');
      leg.position.set(x, 0.37, 0);
      g.add(leg);
    });
    var arm = box(0.11, 0.62, 0.11, '#34465b');
    arm.position.set(-0.3, 1.24, 0);
    arm.rotation.z = -0.35;
    g.add(arm);
    return g;
  }

  /** 拖痕上的可点击热点 */
  function buildHotspot(marker, index) {
    var g = new T.Group();
    g.position.fromArray(marker.position);
    g.userData.clueId = marker.clueId;
    g.userData.markerId = marker.id;
    g.userData.collected = false;
    var baseY = -marker.position[1] + 0.03;

    var ring = new T.Mesh(
      new T.RingGeometry(0.34, 0.44, 32),
      new T.MeshBasicMaterial({ color: PALETTE.brass, side: T.DoubleSide, transparent: true, opacity: 0.8 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = baseY;
    g.add(ring);

    var pulse = new T.Mesh(
      new T.RingGeometry(0.32, 0.38, 32),
      new T.MeshBasicMaterial({ color: PALETTE.brass, side: T.DoubleSide, transparent: true, opacity: 0.32, depthWrite: false })
    );
    pulse.rotation.x = -Math.PI / 2;
    pulse.position.y = baseY + 0.01;
    g.add(pulse);

    var core = new T.Mesh(
      new T.SphereGeometry(0.23, 18, 14),
      new T.MeshStandardMaterial({
        color: '#fff2cf', emissive: PALETTE.brass, emissiveIntensity: 0.6, roughness: 0.3
      })
    );
    core.position.y = 0.36;
    core.userData.hotspot = g;
    g.add(core);

    var halo = new T.Mesh(
      new T.SphereGeometry(0.31, 16, 12),
      new T.MeshBasicMaterial({ color: PALETTE.brass, transparent: true, opacity: 0.18, depthWrite: false })
    );
    halo.position.y = 0.36;
    g.add(halo);

    var label = makeLabel((index + 1) + ' · ' + marker.label, {
      fontSize: 30, scale: 0.0085, border: PALETTE.brass, color: PALETTE.ink
    });
    label.position.set(0, 1.0, 0);
    g.add(label);

    g.userData.core = core;
    g.userData.halo = halo;
    g.userData.ring = ring;
    g.userData.pulse = pulse;
    g.userData.label = label;
    return g;
  }

  /** 警方纸质报告的纸面纹理 */
  function makePaperTexture(marker, index) {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 340;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#f2dfae';
    ctx.fillRect(0, 0, 512, 340);
    for (var i = 0; i < 1400; i += 1) {
      ctx.fillStyle = Math.random() > 0.5
        ? 'rgba(140,110,60,0.045)' : 'rgba(255,250,225,0.09)';
      ctx.fillRect(Math.random() * 512, Math.random() * 340, 2, 2);
    }
    ctx.strokeStyle = '#b08a3e';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 320);
    ctx.fillStyle = '#1c2a3a';
    ctx.fillRect(24, 24, 464, 54);
    ctx.fillStyle = '#f0d99a';
    ctx.font = '700 28px "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('警方勘验报告 · ' + (index + 1), 40, 52);
    ctx.fillStyle = '#3a2a18';
    ctx.font = '700 36px "Microsoft YaHei", sans-serif';
    ctx.fillText(marker.label || '报告', 40, 122);
    ctx.fillStyle = '#6b4a26';
    ctx.font = '28px "Microsoft YaHei", sans-serif';
    ctx.fillText(marker.related || '', 40, 176);
    ctx.font = '22px "Microsoft YaHei", sans-serif';
    ctx.fillText('编号 PHY-004 · 现场采集', 40, 230);
    ctx.fillText('勘验记录 / POLICE REPORT', 40, 268);
    ctx.save();
    ctx.translate(388, 258);
    ctx.rotate(-0.16);
    ctx.strokeStyle = 'rgba(166,64,47,0.7)';
    ctx.lineWidth = 5;
    ctx.strokeRect(-72, -30, 144, 60);
    ctx.fillStyle = 'rgba(166,64,47,0.82)';
    ctx.font = '700 26px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('警方报告', 0, 2);
    ctx.restore();
    var tex = new T.CanvasTexture(c);
    tex.minFilter = T.LinearFilter;
    return tex;
  }

  /** 收集后盖上的绿色「已归档」印章 */
  function makeStampTexture() {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    var ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(128, 64);
    ctx.rotate(-0.12);
    ctx.strokeStyle = 'rgba(47,125,82,0.9)';
    ctx.lineWidth = 6;
    ctx.strokeRect(-112, -40, 224, 80);
    ctx.fillStyle = 'rgba(47,125,82,0.95)';
    ctx.font = '700 44px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('已归档', 0, 2);
    ctx.restore();
    var tex = new T.CanvasTexture(c);
    tex.minFilter = T.LinearFilter;
    return tex;
  }

  /** 地面纸质报告：纸面 + 金色提示环 + 归档印章 */
  function buildPaperReport(marker, index) {
    var g = new T.Group();
    g.position.fromArray(marker.position);
    g.rotation.y = index % 2 ? 0.16 : -0.13;
    g.userData.clueId = marker.clueId;
    g.userData.markerId = marker.id;
    g.userData.collected = false;

    var paper = new T.Mesh(
      new T.PlaneGeometry(1.7, 1.15),
      new T.MeshStandardMaterial({
        map: makePaperTexture(marker, index), roughness: 0.94, side: T.DoubleSide
      })
    );
    paper.rotation.x = -Math.PI / 2;
    paper.position.y = 0.045;
    paper.userData.clickTarget = { type: 'clue', clueId: marker.clueId };
    g.add(paper);

    var glow = new T.Mesh(
      new T.RingGeometry(0.62, 0.78, 32),
      new T.MeshBasicMaterial({
        color: PALETTE.brass, side: T.DoubleSide, transparent: true,
        opacity: 0.55, depthWrite: false
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.031;
    g.add(glow);

    var stamp = new T.Mesh(
      new T.PlaneGeometry(0.92, 0.46),
      new T.MeshBasicMaterial({
        map: makeStampTexture(), transparent: true, depthWrite: false, side: T.DoubleSide
      })
    );
    stamp.rotation.x = -Math.PI / 2;
    stamp.position.set(0.3, 0.075, 0.1);
    stamp.visible = false;
    g.add(stamp);

    var label = makeLabel((index + 1) + ' · ' + (marker.label || '警方报告'), {
      fontSize: 26, scale: 0.008, border: '#a6402f', color: '#5a2e22',
      bg: 'rgba(242,223,174,0.96)'
    });
    label.position.set(0, 0.95, 0);
    g.add(label);

    g.userData.paper = paper;
    g.userData.glow = glow;
    g.userData.stamp = stamp;
    g.userData.label = label;
    return g;
  }

  /** 保险箱原位：青色虚线圈 + 发光底盘 + 脉冲光环（可被发现性优先） */
  function buildDustOutline(pos, detectorMarker) {
    var g = new T.Group();
    g.position.set(pos[0], 0, pos[2]);
    g.userData.clueId = detectorMarker ? detectorMarker.clueId : 'drag_scene';

    var disc = new T.Mesh(
      new T.CircleGeometry(1.02, 40),
      new T.MeshBasicMaterial({ color: PALETTE.detectCyan, transparent: true, opacity: 0.11, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.022;
    g.add(disc);

    // 28 段青色虚线，围出清晰的"灰尘轮廓"
    for (var i = 0; i < 28; i += 1) {
      var a = i / 28 * Math.PI * 2;
      var seg = new T.Mesh(
        new T.BoxGeometry(0.23, 0.02, 0.065),
        new T.MeshBasicMaterial({ color: PALETTE.detectCyan })
      );
      seg.position.set(Math.cos(a) * 1.07, 0.034, Math.sin(a) * 1.07);
      seg.rotation.y = -a;
      g.add(seg);
    }

    var halo = new T.Mesh(
      new T.RingGeometry(1.1, 1.24, 40),
      new T.MeshBasicMaterial({
        color: PALETTE.detectCyan, side: T.DoubleSide, transparent: true,
        opacity: 0.6, depthWrite: false
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.028;
    g.add(halo);

    var label = makeLabel('◇ 灰尘轮廓 · 保险箱原位', {
      fontSize: 26, scale: 0.008, border: PALETTE.detectCyan,
      color: '#082a38', bg: 'rgba(190,245,255,0.96)'
    });
    label.position.set(-1.5, 0.85, 0);
    g.add(label);

    g.userData.glow = halo;
    g.userData.label = label;
    return g;
  }

  /** 小铁块摩擦实验区：橙色高对比平台 + 物块 + 弹簧测力计模型 */
  function buildExperimentArea(marker) {
    var g = new T.Group();
    g.position.fromArray(marker.position);
    g.rotation.y = -0.12;
    g.userData.clueId = marker.clueId;

    var pad = box(1.7, 0.05, 1.2, '#233448', { castShadow: false });
    pad.position.y = 0.025;
    g.add(pad);

    var outline = new T.Mesh(
      new T.RingGeometry(0.89, 1.0, 4),
      new T.MeshBasicMaterial({ color: PALETTE.detectOrange, side: T.DoubleSide, transparent: true, opacity: 0.85 })
    );
    outline.rotation.x = -Math.PI / 2;
    outline.rotation.z = Math.PI / 4;
    outline.scale.set(1.15, 0.84, 1);
    outline.position.y = 0.055;
    g.add(outline);

    var iron = new T.Mesh(
      new T.BoxGeometry(0.46, 0.3, 0.38),
      new T.MeshStandardMaterial({
        color: '#9fb6c8', emissive: PALETTE.detectOrange, emissiveIntensity: 0.32,
        roughness: 0.5, metalness: 0.5
      })
    );
    iron.position.set(-0.32, 0.21, 0);
    g.add(iron);

    var ropeCurve = new T.Line(
      new T.BufferGeometry().setFromPoints([
        new T.Vector3(-0.09, 0.21, 0), new T.Vector3(0.42, 0.21, 0)
      ]),
      new T.LineBasicMaterial({ color: PALETTE.detectGold })
    );
    g.add(ropeCurve);

    var scaleBody = box(0.44, 0.16, 0.16, '#e8c27a', { metalness: 0.5, roughness: 0.35 });
    scaleBody.position.set(0.58, 0.21, 0);
    g.add(scaleBody);
    var hook = new T.Mesh(
      new T.SphereGeometry(0.08, 12, 10),
      new T.MeshBasicMaterial({ color: PALETTE.detectOrange })
    );
    hook.position.set(0.86, 0.21, 0);
    g.add(hook);

    var halo = new T.Mesh(
      new T.RingGeometry(1.02, 1.14, 32),
      new T.MeshBasicMaterial({
        color: PALETTE.detectOrange, side: T.DoubleSide, transparent: true,
        opacity: 0.55, depthWrite: false
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.06;
    g.add(halo);

    var label = makeLabel('🧪 摩擦实验区 · 点击亲手拉动', {
      fontSize: 26, scale: 0.008, border: PALETTE.detectOrange,
      color: '#3a1a0c', bg: 'rgba(255,226,196,0.96)'
    });
    label.position.set(0, 1.0, 0);
    g.add(label);

    g.userData.glow = halo;
    g.userData.label = label;
    return g;
  }

  function build(caseData) {
    var scene = new T.Scene();
    scene.background = new T.Color(PALETTE.bg);
    scene.fog = new T.Fog(PALETTE.bg, 32, 62);

    // 地面
    var ground = new T.Mesh(
      new T.PlaneGeometry(17, 22),
      new T.MeshStandardMaterial({ map: makeFloorTexture(), roughness: 0.99 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    var grid = new T.GridHelper(22, 22, 0x2b3c50, 0x243345);
    grid.position.y = 0.012;
    grid.material.opacity = 0.06;
    grid.material.transparent = true;
    scene.add(grid);

    // 墙、高窗、护墙板
    var wallMat = new T.MeshStandardMaterial({ color: PALETTE.wall, roughness: 0.98, side: T.DoubleSide });
    var backWall = new T.Mesh(new T.PlaneGeometry(17, 6), wallMat);
    backWall.position.set(0, 3, -11);
    backWall.receiveShadow = true;
    scene.add(backWall);
    [-8.5, 8.5].forEach(function (x) {
      var side = new T.Mesh(new T.PlaneGeometry(22, 6), wallMat);
      side.rotation.y = Math.PI / 2;
      side.position.set(x, 3, 0);
      side.receiveShadow = true;
      scene.add(side);
    });
    var skirt = new T.Mesh(
      new T.PlaneGeometry(17, 1.0),
      new T.MeshStandardMaterial({ color: PALETTE.skirt, roughness: 0.9 })
    );
    skirt.position.set(0, 0.5, -10.96);
    scene.add(skirt);
    [-5.2, 0.4, 5.8].forEach(function (wx) {
      var pane = new T.Mesh(
        new T.PlaneGeometry(1.7, 1.2),
        new T.MeshBasicMaterial({ color: 0x9ab8cc, transparent: true, opacity: 0.6, side: T.DoubleSide })
      );
      pane.position.set(wx, 4.1, -10.93);
      scene.add(pane);
      var frame = box(1.92, 1.42, 0.1, '#1c2a3a');
      frame.position.set(wx, 4.1, -11.02);
      scene.add(frame);
      var bar = box(0.06, 1.25, 0.12, '#1c2a3a');
      bar.position.set(wx, 4.1, -10.86);
      scene.add(bar);
    });

    // 后门
    var doorFrame = box(3.1, 4.1, 0.24, '#273648');
    doorFrame.position.set(1.2, 2.05, -10.88);
    scene.add(doorFrame);
    var door = box(2.78, 3.82, 0.1, '#44566a', { metalness: 0.3, roughness: 0.5 });
    door.position.set(1.2, 1.95, -10.72);
    scene.add(door);
    var seam = box(0.06, 3.7, 0.02, '#b6d0e0', { castShadow: false });
    seam.position.set(1.2, 1.95, -10.64);
    scene.add(seam);
    var doorLabel = makeLabel('后 门', {
      fontSize: 28, scale: 0.009,
      bg: 'rgba(24,36,52,0.9)', border: PALETTE.brass, color: '#f0d99a'
    });
    doorLabel.position.set(1.2, 4.5, -10.7);
    scene.add(doorLabel);

    // 保险箱原位：青色高对比灰尘轮廓 + 保险箱本体（可点击）
    var safePos = [-3.2, 0, -6.4];
    var dustMarker = (caseData.markers || []).filter(function (m) { return m.id === 'm_dust'; })[0];
    var dust = buildDustOutline(safePos, dustMarker);
    scene.add(dust);

    var safe = new T.Group();
    safe.position.fromArray(safePos);
    var body = box(1.85, 1.85, 1.45, PALETTE.safe, { metalness: 0.5, roughness: 0.44 });
    body.position.y = 0.93;
    safe.add(body);
    var plate = box(1.45, 1.3, 0.08, PALETTE.safeDoor, { metalness: 0.55, roughness: 0.36 });
    plate.position.set(0, 0.96, 0.76);
    safe.add(plate);
    var dial = new T.Mesh(
      new T.CylinderGeometry(0.23, 0.23, 0.06, 18),
      new T.MeshStandardMaterial({ color: '#c8a15c', metalness: 0.6, roughness: 0.32 })
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 0.98, 0.82);
    safe.add(dial);
    var nameplate = box(0.6, 0.23, 0.04, '#e8d2a0');
    nameplate.position.set(-0.32, 1.5, 0.82);
    safe.add(nameplate);
    var safeLabel = makeLabel('点击保险箱 · 查看铭牌', {
      fontSize: 28, scale: 0.008, border: PALETTE.brass, color: PALETTE.ink
    });
    safeLabel.position.set(0, 2.35, 0);
    safe.add(safeLabel);
    scene.add(safe);

    // 长拖痕：保险箱原位 → 大门
    var traceGroup = new T.Group();
    var from = new T.Vector2(safePos[0], safePos[2]);
    var to = new T.Vector2(1.2, -10.2);
    var mid = from.clone().add(to).multiplyScalar(0.5);
    traceGroup.position.set(mid.x, 0, mid.y);
    traceGroup.rotation.y = Math.atan2(-(to.x - from.x), -(to.y - from.y));
    var traceLen = from.distanceTo(to);
    var trace = new T.Mesh(
      new T.PlaneGeometry(1.05, traceLen),
      new T.MeshBasicMaterial({
        map: makeTraceTexture(), transparent: true, depthWrite: false, opacity: 1
      })
    );
    trace.rotation.x = -Math.PI / 2;
    trace.position.y = 0.035;
    traceGroup.add(trace);
    // 中央亮带：让拖痕在暗地面上更醒目
    var streak = new T.Mesh(
      new T.PlaneGeometry(0.12, traceLen * 0.94),
      new T.MeshBasicMaterial({ color: 0x9fb6c9, transparent: true, opacity: 0.26, depthWrite: false })
    );
    streak.rotation.x = -Math.PI / 2;
    streak.position.y = 0.038;
    traceGroup.add(streak);
    scene.add(traceGroup);

    // 高对比描边：两条青色边线让拖痕在暗地面上"跳"出来
    var perp = new T.Vector2(-(to.y - from.y), to.x - from.x).normalize().multiplyScalar(0.56);
    [-1, 1].forEach(function (sign) {
      var p1 = from.clone().add(perp.clone().multiplyScalar(sign));
      var p2 = to.clone().add(perp.clone().multiplyScalar(sign));
      var edge = new T.Line(
        new T.BufferGeometry().setFromPoints([
          new T.Vector3(p1.x, 0.062, p1.y), new T.Vector3(p2.x, 0.062, p2.y)
        ]),
        new T.LineBasicMaterial({ color: PALETTE.detectCyan, transparent: true, opacity: 0.92 })
      );
      scene.add(edge);
    });
    var traceLabel = makeLabel('➜ 青色高亮：长拖痕 → 大门', {
      fontSize: 26, scale: 0.008,
      bg: 'rgba(8,40,54,0.92)', border: PALETTE.detectCyan, color: '#d4f7ff'
    });
    traceLabel.position.set(-0.5, 0.62, -8.8);
    scene.add(traceLabel);

    // 保安（可点击，触发回忆）
    var guard = buildGuard();
    guard.position.set(3.4, 0, -8.2);
    guard.rotation.y = -0.35;
    scene.add(guard);
    var guardLabel = makeLabel('点击保安 · 回放证词', {
      fontSize: 28, scale: 0.008, border: '#7fa8bd', color: '#e6f0f7',
      bg: 'rgba(24,36,52,0.9)'
    });
    guardLabel.position.set(3.4, 2.25, -8.2);
    scene.add(guardLabel);

    // 灯光：冷蓝底光 + 金色重点光
    scene.add(new T.AmbientLight(0x809bb8, 0.3));
    scene.add(new T.HemisphereLight(0x9ab8d0, 0x121c2a, 0.28));
    var sun = new T.DirectionalLight(0xbcd4e6, 0.58);
    sun.position.set(-6, 12, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    var lamp = new T.PointLight(0xffd58a, 0.42, 26);
    lamp.position.set(-1, 5.2, -7);
    scene.add(lamp);

    // 高对比实验区
    var experimentMarker = (caseData.markers || []).filter(function (m) { return m.form === 'experiment'; })[0];
    var experimentArea = experimentMarker ? buildExperimentArea(experimentMarker) : null;
    if (experimentArea) scene.add(experimentArea);

    // 可点击对象登记
    var clickMeshes = [];
    registerClickable(safe, { type: 'clue', clueId: 'box_mass' }, clickMeshes);
    registerClickable(guard, { type: 'guard' }, clickMeshes);
    registerClickable(dust, { type: 'clue', clueId: 'drag_scene' }, clickMeshes);
    if (experimentArea) registerClickable(experimentArea, { type: 'experiment' }, clickMeshes);
    [trace, streak].forEach(function (m) {
      if (!m) return;
      m.userData.clickTarget = { type: 'clue', clueId: 'drag_scene' };
      clickMeshes.push(m);
    });

    // 地面上的警方纸质报告（可点击收集）
    var papers = (caseData.markers || [])
      .filter(function (m) { return m.form === 'paper'; })
      .map(function (m, i) { return buildPaperReport(m, i); });
    papers.forEach(function (p) {
      scene.add(p);
      clickMeshes.push(p.userData.paper);
    });

    // 只创建 form=scene 的地面热点（拖痕）
    var hotspots = (caseData.markers || [])
      .filter(function (m) { return (m.form || 'scene') === 'scene'; })
      .map(function (m, i) { return buildHotspot(m, i); });
    hotspots.forEach(function (h) { scene.add(h); });

    return {
      scene: scene,
      hotspots: hotspots,
      papers: papers,
      dust: dust,
      experimentArea: experimentArea,
      clickMeshes: clickMeshes,
      trace: trace,
      cameraTarget: new T.Vector3(-0.2, 1, -7.6)
    };
  }

  global.Scene3D = { build: build, makeLabel: makeLabel };
})(typeof window !== 'undefined' ? window : globalThis);
