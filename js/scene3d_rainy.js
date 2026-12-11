/*
 * scene3d_rainy.js —— 《雨夜斑马线》单一连续 3D 场景
 *
 * 一条道路串起全部线索：右侧同侧「垃圾桶(z=0.8) / 电线杆(z=0)」——相距 2 m；
 * 电线杆到斑马线(z=-39)代表 100 m；对侧(z 同、x 相反)是监控摄像头；
 * 斑马线附近是轿车、倒地女人、小刘、警察与损坏监控。
 * 所有地面对象的 marker.position.y = 0，模型自身从 y=0 向上构建，确保贴地。
 * 视角预设 presetViews 供相机在「全景 / 案发现场 / 监控路口」间跳转，不切换场景可见性。
 */
(function () {
  'use strict';

  var T = typeof THREE !== 'undefined' ? THREE : (typeof window !== 'undefined' ? window.THREE : null);
  var global = typeof window !== 'undefined' ? window : globalThis;

  var C = {
    ground: '#141f2d', road: '#1a2636', wet: '#223449',
    zebra: '#c8d6e2', brass: '#d4a54a', gold: '#ffd166',
    cyan: '#55e3ff', red: '#c96a56', blood: '#8e2b28',
    paper: '#f0d99a', figure: '#7fa8bd'
  };

  function mat(color, opts) {
    var o = opts || {};
    return new T.MeshStandardMaterial({
      color: color, roughness: o.roughness === undefined ? 0.92 : o.roughness,
      metalness: o.metalness || 0, transparent: !!o.transparent,
      opacity: o.opacity === undefined ? 1 : o.opacity,
      emissive: o.emissive || 0x000000, emissiveIntensity: o.emissiveIntensity || 0,
      side: o.side || T.FrontSide, depthWrite: o.depthWrite !== false
    });
  }

  function box(w, h, d, color, opts) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(color, opts));
    if (opts && opts.castShadow) m.castShadow = true;
    if (opts && opts.receiveShadow) m.receiveShadow = true;
    return m;
  }

  function makeLabel(text, opts) {
    var o = opts || {};
    var c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);
    var fontSize = o.fontSize || 34;
    ctx.font = 'bold ' + fontSize + 'px "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'middle';
    var w = ctx.measureText(text).width + 44;
    var bx = (512 - w) / 2;
    ctx.fillStyle = o.bg || 'rgba(13,23,37,0.88)';
    ctx.fillRect(bx, 24, w, 80);
    ctx.strokeStyle = o.border || C.brass;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, 24, w, 80);
    ctx.fillStyle = o.color || C.paper;
    ctx.fillText(text, 512 / 2, 66);
    var tex = new T.CanvasTexture(c);
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    var scale = o.scale || 0.011;
    sp.scale.set(512 * scale, 128 * scale, 1);
    return sp;
  }

  /** 长距离湿滑路面：z 从 +8 到 -46 */
  function makeGround(group) {
    var ground = new T.Mesh(new T.PlaneGeometry(64, 62), mat(C.ground, { roughness: 0.62 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -19;
    ground.receiveShadow = true;
    group.add(ground);

    var road = new T.Mesh(new T.PlaneGeometry(8.6, 62), mat(C.road, { roughness: 0.45 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.012, -19);
    group.add(road);

    var sheen = new T.Mesh(
      new T.PlaneGeometry(2.4, 62),
      new T.MeshBasicMaterial({ color: C.wet, transparent: true, opacity: 0.22, depthWrite: false })
    );
    sheen.rotation.x = -Math.PI / 2;
    sheen.position.set(0.6, 0.02, -19);
    group.add(sheen);

    // 车道虚线
    for (var z = -45; z <= 7; z += 3) {
      var dash = box(0.12, 0.02, 1.4, '#70869a', { roughness: 0.8 });
      dash.position.set(0, 0.035, z);
      group.add(dash);
    }

    // 斑马线：z=-41.5 ~ -37.5，女人躺在 -39.3，车头停在 -38.5
    for (var i = 0; i < 6; i += 1) {
      var stripe = box(6.9, 0.03, 0.5, C.zebra, { roughness: 0.7 });
      stripe.position.set(0, 0.045, -41.6 + i * 0.82);
      group.add(stripe);
    }
    var zl = makeLabel('斑 马 线 · 案发现场', { fontSize: 24, scale: 0.0085, border: C.cyan, color: C.cyan });
    zl.position.set(-4.4, 0.5, -39.6);
    group.add(zl);

    // 距离标注：从电线杆(z=0)到斑马线(z=-39) = 100 m
    var dist = makeLabel('◀ 100 m ▶  刹车距离', { fontSize: 23, scale: 0.008, border: C.brass, color: C.paper });
    dist.position.set(3.2, 0.5, -19.5);
    group.add(dist);

    // 路口两侧路肩
    [-4.7, 4.7].forEach(function (x) {
      var curb = box(0.4, 0.18, 62, '#2a3a4c', { roughness: 0.9 });
      curb.position.set(x, 0.09, -19);
      group.add(curb);
    });
  }

  function addLights(scene) {
    scene.add(new T.AmbientLight(0x6c829c, 0.5));
    // 案发现场路灯
    var lampA = new T.PointLight(0xffd58a, 0.85, 26);
    lampA.position.set(-2, 6, -38);
    scene.add(lampA);
    var coolA = new T.PointLight(0x8fc4e6, 0.5, 24);
    coolA.position.set(4, 5, -40);
    scene.add(coolA);
    // 监控路口路灯
    var lampB = new T.PointLight(0xffd58a, 0.7, 24);
    lampB.position.set(-2, 6, 0);
    scene.add(lampB);
    var coolB = new T.PointLight(0x8fc4e6, 0.42, 22);
    coolB.position.set(4, 5, 2);
    scene.add(coolB);
  }

  /** 雨滴粒子（动画由控制层更新） */
  function makeRain(group) {
    var count = 520;
    var pos = new Float32Array(count * 3);
    for (var i = 0; i < count; i += 1) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = Math.random() * 10;
      pos[i * 3 + 2] = -46 + Math.random() * 56;
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    var pts = new T.Points(geo, new T.PointsMaterial({
      color: 0xbcd8ee, size: 0.07, transparent: true, opacity: 0.5, depthWrite: false
    }));
    group.add(pts);
    return pts;
  }

  /** 发光热点环 */
  function makeHotspot(marker, index) {
    var g = new T.Group();
    g.position.fromArray(marker.position);
    var core = new T.Mesh(
      new T.SphereGeometry(0.19, 14, 12),
      mat(C.gold, { emissive: 0xffd166, emissiveIntensity: 0.55, roughness: 0.4 })
    );
    g.add(core);
    var halo = new T.Mesh(
      new T.RingGeometry(0.34, 0.46, 28),
      new T.MeshBasicMaterial({ color: C.gold, side: T.DoubleSide, transparent: true, opacity: 0.5, depthWrite: false })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -marker.position[1] + 0.06;
    g.add(halo);
    var pulse = new T.Mesh(
      new T.RingGeometry(0.3, 0.36, 28),
      new T.MeshBasicMaterial({ color: C.cyan, side: T.DoubleSide, transparent: true, opacity: 0.4, depthWrite: false })
    );
    pulse.rotation.x = -Math.PI / 2;
    pulse.position.y = -marker.position[1] + 0.07;
    g.add(pulse);
    var label = makeLabel(marker.label, { fontSize: 26, scale: 0.008, border: C.brass, color: C.paper });
    label.position.y = 0.85;
    g.add(label);
    g.userData = { clueId: marker.clueId, markerId: marker.id, core: core, halo: halo, pulse: pulse, label: label, collected: false, index: index };
    return g;
  }

  /** 轿车：车头朝 -z（驶向斑马线） */
  function makeCar() {
    var car = new T.Group();
    var body = box(1.9, 0.72, 4.0, '#33506d', { metalness: 0.35, roughness: 0.5 });
    body.position.y = 0.72;
    car.add(body);
    var cabin = box(1.7, 0.62, 2.0, '#24405a', { metalness: 0.3, roughness: 0.45 });
    cabin.position.set(0, 1.32, 0.25);
    car.add(cabin);
    var glass = box(1.55, 0.5, 0.06, '#6e9fbd', { transparent: true, opacity: 0.55, roughness: 0.2 });
    glass.position.set(0, 1.34, -0.76);
    car.add(glass);
    [[-1.0, -1.35], [1.0, -1.35], [-1.0, 1.35], [1.0, 1.35]].forEach(function (p) {
      var wheel = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.2, 16), mat('#101820', { roughness: 0.95 }));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(p[0], 0.36, p[1]);
      car.add(wheel);
    });
    var plate = makeLabel('车长 4 m', { fontSize: 26, scale: 0.0075, border: C.brass, color: C.paper });
    plate.position.set(0, 1.9, 0);
    car.add(plate);
    return car;
  }

  /** 几何人形（站立脚底 y=0，躺卧贴地） */
  function makePerson(color, lying) {
    var g = new T.Group();
    if (lying) {
      var body = box(0.5, 0.22, 1.5, color, { roughness: 0.9 });
      body.position.y = 0.14;
      g.add(body);
      var head = new T.Mesh(new T.SphereGeometry(0.2, 12, 10), mat('#b98f76', { roughness: 0.9 }));
      head.position.set(0, 0.18, -0.85);
      g.add(head);
      var pool = new T.Mesh(
        new T.CircleGeometry(0.72, 24),
        new T.MeshBasicMaterial({ color: C.blood, transparent: true, opacity: 0.62, depthWrite: false })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0.2, 0.06, -0.4);
      g.add(pool);
    } else {
      var torso = box(0.46, 1.0, 0.3, color, { roughness: 0.9 });
      torso.position.y = 1.05;
      g.add(torso);
      var head2 = new T.Mesh(new T.SphereGeometry(0.22, 12, 10), mat('#b98f76', { roughness: 0.9 }));
      head2.position.y = 1.78;
      g.add(head2);
      [-0.16, 0.16].forEach(function (x) {
        var leg = box(0.16, 0.7, 0.18, '#203247', { roughness: 0.9 });
        leg.position.set(x, 0.35, 0);
        g.add(leg);
      });
    }
    return g;
  }

  /** 损坏监控（案发现场，立杆贴地） */
  function makeCamera(broken) {
    var g = new T.Group();
    var pole = box(0.14, 3.0, 0.14, '#5a6c80', { metalness: 0.4 });
    pole.position.y = 1.5;
    g.add(pole);
    var arm = box(0.9, 0.12, 0.12, '#5a6c80', { metalness: 0.4 });
    arm.position.set(-0.45, 2.9, 0);
    g.add(arm);
    var cam = box(0.5, 0.3, 0.62, broken ? '#6b4038' : '#3f5f78', { metalness: 0.45 });
    cam.position.set(-0.85, 2.8, 0);
    g.add(cam);
    var led = new T.Mesh(new T.SphereGeometry(0.08, 10, 8), mat(broken ? C.red : '#6fbf8a', { emissive: broken ? 0xc96a56 : 0x6fbf8a, emissiveIntensity: 0.9 }));
    led.position.set(-0.85, 2.8, -0.34);
    g.add(led);
    g.userData.led = led;
    g.userData.broken = broken;
    return g;
  }

  /** 垃圾桶（贴地） */
  function makeBin() {
    var g = new T.Group();
    var bin = new T.Mesh(new T.CylinderGeometry(0.42, 0.34, 0.9, 16), mat('#4a6076', { metalness: 0.3 }));
    bin.position.y = 0.45;
    g.add(bin);
    var rim = new T.Mesh(new T.CylinderGeometry(0.46, 0.46, 0.08, 16), mat('#6b8298', { metalness: 0.4 }));
    rim.position.y = 0.92;
    g.add(rim);
    return g;
  }

  /** 电线杆（右侧同侧，贴地，装监控） */
  function makePoleWithCamera() {
    var g = new T.Group();
    var pole = box(0.2, 4.2, 0.2, '#63778b', { metalness: 0.4 });
    pole.position.y = 2.1;
    g.add(pole);
    var arm = box(0.9, 0.12, 0.12, '#63778b', { metalness: 0.4 });
    arm.position.set(-0.4, 3.9, 0);
    g.add(arm);
    var cam = box(0.46, 0.28, 0.56, '#3f5f78', { metalness: 0.45 });
    cam.position.set(-0.8, 3.8, 0);
    g.add(cam);
    var led = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), mat('#6fbf8a', { emissive: 0x6fbf8a, emissiveIntensity: 0.9 }));
    led.position.set(-0.8, 3.8, -0.3);
    g.add(led);
    var label = makeLabel('距斑马线 100 m', { fontSize: 24, scale: 0.008, border: C.cyan, color: C.cyan });
    label.position.set(0, 4.6, 0);
    g.add(label);
    return g;
  }

  function registerClickable(obj, target, list) {
    obj.traverse(function (child) {
      if (child.isMesh) {
        child.userData.clickTarget = target;
        list.push(child);
      }
    });
  }

  /** 构建单一连续场景 */
  function build(caseData) {
    var markers = (caseData.markers || []);
    var group = new T.Group();
    var clickMeshes = [];
    var hotspots = [];
    var objects = [];

    makeGround(group);
    var rain = makeRain(group);

    markers.forEach(function (m, i) {
      var obj = null;
      var isHotspot = m.form !== 'object';

      if (!isHotspot) {
        if (m.id === 'm_cam_broken') obj = makeCamera(true);
        else if (m.id === 'm_car') obj = makeCar();
        else if (m.id === 'm_victim') obj = makePerson('#8e2b28', true);
        else if (m.id === 'm_liu') obj = makePerson('#c9a86a', false);
        else if (m.id === 'm_police_a' || m.id === 'm_police_b') obj = makePerson('#33507a', false);
        else if (m.id === 'm_bin') obj = makeBin();
        else if (m.id === 'm_pole') obj = makePoleWithCamera();
        else obj = makePerson(C.figure, false);

        obj.position.fromArray(m.position);
        group.add(obj);
        objects.push({ id: m.id, obj: obj, marker: m });
        registerClickable(obj, { type: 'object', clueId: m.clueId, markerId: m.id }, clickMeshes);

        var lbl = makeLabel(m.label, { fontSize: 23, scale: 0.0074, border: C.brass, color: C.paper });
        lbl.position.set(m.position[0], m.position[1] + 0.85, m.position[2]);
        group.add(lbl);

        if (m.clueId) {
          var ring = new T.Mesh(
            new T.RingGeometry(0.5, 0.62, 30),
            new T.MeshBasicMaterial({ color: C.gold, side: T.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(m.position[0], 0.07, m.position[2]);
          group.add(ring);
          clickMeshes.push(ring);
          ring.userData.clickTarget = { type: 'object', clueId: m.clueId, markerId: m.id };
          obj.userData.ring = ring;
        }
      } else {
        var hs = makeHotspot(m, i);
        group.add(hs);
        hotspots.push(hs);
        var target = { type: m.form, clueId: m.clueId, markerId: m.id };
        hs.userData.core.userData.clickTarget = target;
        clickMeshes.push(hs.userData.core);
        hs.userData.halo.userData.clickTarget = target;
        clickMeshes.push(hs.userData.halo);
        // 照片热点：对侧监控立杆（贴地），摄像头在杆顶，热点球位于摄像头处
        if (m.form === 'photos') {
          var pr = new T.Mesh(
            new T.RingGeometry(0.62, 0.78, 30),
            new T.MeshBasicMaterial({ color: C.cyan, side: T.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false })
          );
          pr.rotation.x = -Math.PI / 2;
          pr.position.set(m.position[0], 0.07, m.position[2]);
          group.add(pr);
          pr.userData.clickTarget = target;
          clickMeshes.push(pr);
          var camPole = box(0.16, 2.9, 0.16, '#4a6178', { metalness: 0.4 });
          camPole.position.set(m.position[0], 1.45, m.position[2]);
          group.add(camPole);
          var camBox = box(0.52, 0.3, 0.6, '#3f5f78', { metalness: 0.45 });
          camBox.position.set(m.position[0], 2.92, m.position[2]);
          group.add(camBox);
          var camLbl = makeLabel('监控 · 每 0.1 s 一张', { fontSize: 22, scale: 0.0074, border: C.cyan, color: C.cyan });
          camLbl.position.set(m.position[0], 3.55, m.position[2]);
          group.add(camLbl);
        }
      }
    });

    var scene = new T.Scene();
    scene.background = new T.Color('#0b1420');
    scene.fog = new T.FogExp2(0x0b1420, 0.012);
    scene.add(group);
    addLights(scene);

    var hemi = new T.HemisphereLight(0x8fb0cc, 0x0b1420, 0.36);
    scene.add(hemi);
    var sun = new T.DirectionalLight(0xa9c6e2, 0.32);
    sun.position.set(-6, 14, -18);
    scene.add(sun);

    var sceneCfg = (caseData.scenes || [])[0] || {};
    var views = sceneCfg.views || [
      { id: 'overview', name: '全景', position: [17, 15, 17], target: [0, 1, -19] }
    ];

    return {
      scene: scene, group: group, rain: rain,
      clickMeshes: clickMeshes, hotspots: hotspots, objects: objects,
      presetViews: views, active: 'overview'
    };
  }

  global.Scene3DRainy = { build: build, makeLabel: makeLabel };
})();
