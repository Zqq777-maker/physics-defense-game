/*
 * scene3d_newton.js —— 《牛顿电梯·死亡自由落体》精简版 3D 密室
 *
 * 扩大后的电梯轿厢：左壁第一锁（斜面 + 物块 + 绳）、右壁第二锁（水平 AB 接倾斜 BC）、
 * 门侧第三锁（37° 斜面 AB 接水平 BC）。所有线索只用发光圆球表示，点击圆球弹出线索卡；
 * 装置本体点击则打开对应密码锁。场景内没有冗余文字面板。
 * 支持动画：震动 shake / 自由落体 fall / 开门 open / 电梯下行 descend。
 */
(function () {
  'use strict';

  var T = typeof THREE !== 'undefined' ? THREE : (typeof window !== 'undefined' ? window.THREE : null);
  var global = typeof window !== 'undefined' ? window : globalThis;

  var C = {
    bg: '#080f19', metal: '#243243', metalLight: '#35485e', metalDark: '#162231',
    floor: '#121d29', brass: '#d4a54a', gold: '#ffd166', cyan: '#55e3ff',
    teal: '#7fd6c6', red: '#e0604a', green: '#6fbf8a', paper: '#f0d99a',
    glass: '#6fa8c4', screen: '#0c2233', rope: '#e8bd68'
  };

  function mat(color, o) {
    o = o || {};
    return new T.MeshStandardMaterial({
      color: color,
      roughness: o.roughness === undefined ? 0.62 : o.roughness,
      metalness: o.metalness || 0,
      transparent: !!o.transparent,
      opacity: o.opacity === undefined ? 1 : o.opacity,
      emissive: o.emissive || 0x000000,
      emissiveIntensity: o.emissiveIntensity || 0,
      side: o.side || T.FrontSide,
      depthWrite: o.depthWrite !== false
    });
  }
  function box(w, h, d, color, o) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(color, o));
    if (o && o.castShadow) m.castShadow = true;
    if (o && o.receiveShadow) m.receiveShadow = true;
    return m;
  }
  function sphere(r, color, o) {
    return new T.Mesh(new T.SphereGeometry(r, 14, 12), mat(color, o));
  }
  function makeLabel(text, o) {
    o = o || {};
    var c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);
    var fs = o.fontSize || 34;
    ctx.font = 'bold ' + fs + 'px "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'middle';
    var w = ctx.measureText(text).width + 48;
    var bx = (512 - w) / 2;
    ctx.fillStyle = o.bg || 'rgba(11,20,33,0.9)';
    ctx.fillRect(bx, 22, w, 84);
    ctx.strokeStyle = o.border || C.brass;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, 22, w, 84);
    ctx.fillStyle = o.color || C.paper;
    ctx.fillText(text, 512 / 2, 65);
    var tex = new T.CanvasTexture(c);
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(512 * (o.scale || 0.009), 128 * (o.scale || 0.009), 1);
    return sp;
  }
  function register(obj, target, list) {
    obj.traverse(function (ch) {
      if (ch.isMesh) { ch.userData.clickTarget = target; list.push(ch); }
    });
  }
  function line(points, color) {
    return new T.Line(
      new T.BufferGeometry().setFromPoints(points.map(function (p) {
        return new T.Vector3(p[0], p[1], p[2]);
      })),
      new T.LineBasicMaterial({ color: color, linewidth: 2 })
    );
  }

  /** 扩大后的轿厢：14×14×7，相机从外侧透过半透明后壁看进去 */
  function buildCabin(group) {
    var floor = new T.Mesh(new T.PlaneGeometry(14, 14), mat(C.floor, { roughness: 0.62, metalness: 0.12 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
    for (var i = -6.5; i <= 6.5; i += 1) {
      var seam = new T.Mesh(new T.PlaneGeometry(0.015, 14),
        new T.MeshBasicMaterial({ color: 0x2a3a4c, transparent: true, opacity: 0.32 }));
      seam.rotation.x = -Math.PI / 2;
      seam.position.set(i, 0.01, 0);
      group.add(seam);
    }

    var ceil = new T.Mesh(new T.PlaneGeometry(14, 14), mat(C.metalDark, { roughness: 0.8 }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 7;
    group.add(ceil);
    var lamp = box(4.2, 0.08, 1.6, 0x9fc4dd, { emissive: 0x8fc4e6, emissiveIntensity: 0.35, roughness: 0.2 });
    lamp.position.set(0, 6.9, 0);
    group.add(lamp);

    // 后壁观察玻璃（剖面展示，不遮挡视线）
    var back = box(14, 7, 0.06, C.glass, {
      transparent: true, opacity: 0.09, roughness: 0.1, metalness: 0.1, depthWrite: false, side: T.DoubleSide
    });
    back.position.set(0, 3.5, 6.5);
    group.add(back);
    [-6.85, 6.85].forEach(function (x) {
      var post = box(0.16, 7, 0.18, C.metalLight, { metalness: 0.6 });
      post.position.set(x, 3.5, 6.5);
      group.add(post);
    });
    var edge = box(14, 0.12, 0.18, C.metalLight, { metalness: 0.6 });
    edge.position.set(0, 7, 6.5);
    group.add(edge);

    // 左右壁
    [-6.6, 6.6].forEach(function (x) {
      var wall = box(0.18, 7, 14, C.metal, { metalness: 0.55, roughness: 0.42 });
      wall.position.set(x, 3.5, 0);
      group.add(wall);
      var strip = box(0.06, 0.1, 12.6, C.cyan, { emissive: 0x55e3ff, emissiveIntensity: 0.55 });
      strip.position.set(x > 0 ? x - 0.12 : x + 0.12, 6.4, 0);
      group.add(strip);
    });

    // 门与门后走廊
    var frameTop = box(14, 0.5, 0.3, C.metalLight, { metalness: 0.6 });
    frameTop.position.set(0, 6.75, -6.5);
    group.add(frameTop);
    [-5.7, 5.7].forEach(function (x) {
      var fr = box(0.4, 7, 0.3, C.metalLight, { metalness: 0.6 });
      fr.position.set(x, 3.5, -6.5);
      group.add(fr);
    });
    var corridor = new T.Mesh(new T.PlaneGeometry(10.8, 6.4),
      new T.MeshBasicMaterial({ color: 0xdfeaf2 }));
    corridor.position.set(0, 3.3, -6.85);
    group.add(corridor);
    var corridorGlow = new T.PointLight(0xffffff, 0, 10);
    corridorGlow.position.set(0, 3.4, -7.1);
    group.add(corridorGlow);

    var doors = [];
    [-1, 1].forEach(function (side) {
      var dg = new T.Group();
      var leaf = box(5.3, 6.4, 0.14, C.metal, { metalness: 0.7, roughness: 0.35 });
      leaf.position.y = 3.2;
      dg.add(leaf);
      var groove = box(0.04, 6.4, 0.02, C.brass, { metalness: 0.8 });
      groove.position.set(side * 2.2, 3.2, 0.08);
      dg.add(groove);
      dg.position.set(side * 2.7, 0, -6.42);
      dg.userData.baseX = side * 2.7;
      group.add(dg);
      doors.push(dg);
    });
    corridor.visible = false;

    // 楼层显示（第二锁解开后切换），这是唯一保留的场景文字
    var floorUp = makeLabel('4F  ▼  3F', { fontSize: 40, scale: 0.008, border: C.cyan, color: C.cyan });
    floorUp.position.set(0, 6.35, -6.2);
    group.add(floorUp);
    var floorDown = makeLabel('3F  ▼  2F', { fontSize: 40, scale: 0.008, border: C.gold, color: C.gold });
    floorDown.position.set(0, 6.35, -6.2);
    floorDown.visible = false;
    group.add(floorDown);

    var descentGlow = new T.PointLight(0xffd166, 0, 12);
    descentGlow.position.set(0, 4, -5.5);
    group.add(descentGlow);

    return {
      doors: doors, corridor: corridor, corridorGlow: corridorGlow,
      floorLabel: floorUp, floorLabels: { up: floorUp, down: floorDown },
      descentGlow: descentGlow
    };
  }

  /** 第一锁：左壁只保留斜面、物块、绳子 */
  function buildLock1(group, clickMeshes) {
    var g = new T.Group();
    g.position.set(-6.35, 0, 0);
    g.rotation.y = Math.PI / 2;
    var target = { type: 'lock', lockId: 'lock1' };

    var plane = box(4.6, 0.16, 2.2, C.metalLight, { metalness: 0.5, roughness: 0.5 });
    plane.rotation.z = Math.PI / 6;
    plane.position.set(0, 2.0, 0);
    g.add(plane);
    register(plane, target, clickMeshes);

    var support = box(3.6, 1.6, 0.14, C.metalDark, { metalness: 0.4 });
    support.position.set(0.4, 0.8, 0);
    g.add(support);
    register(support, target, clickMeshes);

    // 物块底面贴合斜面：斜面中心 (−1.04, 1.40)，法向 (−0.5, 0.866)，
    // 沿法向抬升 半厚 0.08 + 半边长 0.36 = 0.44 → 中心 (−1.26, 1.78)
    var block = box(0.72, 0.72, 0.72, C.brass, { metalness: 0.6, roughness: 0.35 });
    block.position.set(-1.26, 1.78, 0);
    block.rotation.z = Math.PI / 6;
    g.add(block);
    register(block, target, clickMeshes);

    // 轻绳：与斜面成 30°、与水平地面成 60°，从物块右上角斜向上拉
    // 方向 (cos60°, sin60°) = (0.5, 0.866)
    g.add(line([[-1.25, 2.12, 0], [0.45, 5.04, 0]], C.rope));

    group.add(g);
    return g;
  }

  /** 第二锁：右壁水平 AB 在左、倾斜 BC 在右，B 处相连；只有几何体，无文字面板 */
  function buildLock2(group, clickMeshes) {
    var g = new T.Group();
    g.position.set(6.35, 0, 0);
    g.rotation.y = -Math.PI / 2;
    var target = { type: 'lock', lockId: 'lock2' };

    var ab = box(3.6, 0.16, 1.0, C.metalLight, { metalness: 0.5 });
    ab.position.set(-1.6, 2.2, 0);
    g.add(ab);
    register(ab, target, clickMeshes);

    var bc = box(3.8, 0.16, 1.0, C.metalLight, { metalness: 0.5 });
    bc.rotation.z = -0.32;
    bc.position.set(2.0, 1.6, 0);
    g.add(bc);
    register(bc, target, clickMeshes);

    var block = box(0.46, 0.46, 0.46, C.brass, { metalness: 0.6 });
    block.position.set(-2.3, 2.55, 0);
    g.add(block);
    register(block, target, clickMeshes);

    [[-3.4, 2.2], [0.2, 2.2], [3.8, 1.0]].forEach(function (p) {
      var dot = sphere(0.09, C.cyan, { emissive: 0x55e3ff, emissiveIntensity: 0.8 });
      dot.position.set(p[0], p[1], 0.12);
      g.add(dot);
    });

    group.add(g);
    return g;
  }

  /** 第三锁：门侧斜面 AB（37°）从左向右接水平 BC */
  function buildLock3(group, clickMeshes) {
    var g = new T.Group();
    g.position.set(0, 0, -6.0);
    var target = { type: 'lock', lockId: 'lock3' };

    var ab = box(5.0, 0.16, 1.1, C.metalLight, { metalness: 0.5 });
    ab.rotation.z = -Math.atan2(3, 4);
    ab.position.set(-2.5, 2.5, 0);
    g.add(ab);
    register(ab, target, clickMeshes);

    var bc = box(5.0, 0.16, 1.1, C.metalLight, { metalness: 0.5 });
    bc.position.set(2.0, 1.0, 0);
    g.add(bc);
    register(bc, target, clickMeshes);

    var ball = sphere(0.3, C.teal, { emissive: 0x7fd6c6, emissiveIntensity: 0.4, metalness: 0.4 });
    ball.position.set(-4.3, 4.3, 0);
    g.add(ball);
    register(ball, target, clickMeshes);

    [[-4.5, 4.0], [-0.5, 1.0], [4.5, 1.0]].forEach(function (p) {
      var dot = sphere(0.1, C.cyan, { emissive: 0x55e3ff, emissiveIntensity: 0.8 });
      dot.position.set(p[0], p[1], 0.15);
      g.add(dot);
    });

    var lockLamp = sphere(0.16, C.red, { emissive: 0xe0604a, emissiveIntensity: 1.0 });
    lockLamp.position.set(0, 3.2, -0.4);
    g.add(lockLamp);

    group.add(g);
    g.userData.lockLamp = lockLamp;
    return g;
  }

  /** 线索热点：只保留发光圆球与光环，无任何文字说明 */
  function makeHotspot(marker, index) {
    var g = new T.Group();
    g.position.fromArray(marker.position);
    var core = sphere(0.19, C.gold, { emissive: 0xffd166, emissiveIntensity: 0.8, roughness: 0.3 });
    g.add(core);
    var halo = new T.Mesh(new T.RingGeometry(0.28, 0.36, 24),
      new T.MeshBasicMaterial({ color: C.gold, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false }));
    g.add(halo);
    var pulse = new T.Mesh(new T.RingGeometry(0.24, 0.29, 24),
      new T.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.38, side: T.DoubleSide, depthWrite: false }));
    g.add(pulse);
    g.userData = { id: marker.id, lockId: marker.lockId, core: core, halo: halo, pulse: pulse, index: index };
    var target = { type: 'clue', clueId: marker.id, lockId: marker.lockId, markerId: marker.id };
    core.userData.clickTarget = target;
    halo.userData.clickTarget = target;
    return { group: g, core: core, halo: halo, pulse: pulse };
  }

  function addLights(scene) {
    scene.add(new T.AmbientLight(0x7c92ad, 0.55));
    scene.add(new T.HemisphereLight(0xa8c4de, 0x0a1018, 0.36));
    var key = new T.PointLight(0xffdca0, 0.5, 20);
    key.position.set(0, 6.2, 1.5);
    key.castShadow = true;
    scene.add(key);
    var fillA = new T.PointLight(0x7fc8f0, 0.3, 14);
    fillA.position.set(-5, 3.5, -1);
    scene.add(fillA);
    var fillB = new T.PointLight(0x7fc8f0, 0.3, 14);
    fillB.position.set(5, 3.5, -1);
    scene.add(fillB);
    var doorLight = new T.PointLight(0xffcf8a, 0.35, 12);
    doorLight.position.set(0, 3.2, -5);
    scene.add(doorLight);
  }

  function build(caseData) {
    var group = new T.Group();
    var clickMeshes = [];
    var hotspots = [];
    var cabin = buildCabin(group);
    var lock1 = buildLock1(group, clickMeshes);
    var lock2 = buildLock2(group, clickMeshes);
    var lock3 = buildLock3(group, clickMeshes);

    (caseData.markers || []).forEach(function (m, i) {
      var hs = makeHotspot(m, i);
      group.add(hs.group);
      hotspots.push(hs.group);
      clickMeshes.push(hs.core, hs.halo);
    });

    var scene = new T.Scene();
    scene.background = new T.Color(C.bg);
    scene.fog = new T.FogExp2(0x080f19, 0.011);
    scene.add(group);
    addLights(scene);

    return {
      scene: scene, group: group, clickMeshes: clickMeshes, hotspots: hotspots,
      cabin: cabin, lockGroups: { lock1: lock1, lock2: lock2, lock3: lock3 },
      presetViews: caseData.views || [], active: 'overview'
    };
  }

  global.Scene3DNewton = { build: build, makeLabel: makeLabel };
})();
