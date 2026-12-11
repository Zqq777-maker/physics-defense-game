/*
 * game3d.js —— 3D 全屏勘验现场控制层
 *
 * 职责：加载案件数据 → 初始化 3D 场景 → 点击热点收集线索 →
 *       底部线索栏展示与详情查看 → 提交推理 → 评分与真实推理过程展示。
 * 物理量计算与判定全部委托 physics.js 纯函数。
 */
(function () {
  'use strict';

  var caseData = null;
  var collected = new Set();
  var sceneCtx = null;
  var renderer = null;
  var camera = null;
  var controls = null;
  var raycaster = null;
  var pointerStart = null;
  var toastTimer = null;
  var subtitleTimer = null;
  var webglError = null;

  /** 字幕文案：参考案例视频的底部旁白风格 */
  var CAPTIONS = {
    drag_scene: '地上只留下一道长长的拖痕。',
    box_mass: '铭牌上写着：钢板焊的，200 公斤。',
    rope_geometry: '保安回忆：绳子绷直两米，把手离地零点三米，手离地一点五米。',
    suspect_mass: '保安说：那人体重约五十公斤。',
    friction_test: '亲手实验：四公斤小铁块刚滑动时，测力计定格二十牛。',
    person: '警方查明：鞋底与地面的摩擦因数也是零点五。'
  };

  var HINTS = {
    mu: '提示：用警方实验数据 μ = F / (m·g) = 20 / (4×10)。',
    rope: '提示：sinθ = (1.5−0.3) / 2，cosθ = 1.6 / 2。绳子是斜的，要分解。',
    box: '提示：T箱,min = μMg / (cosθ + μ·sinθ)，向上分力会减小正压力。',
    person: '提示：T人,max = μ鞋·m·g / (cosθ − μ鞋·sinθ)，向上分力同样会减小人的正压力。',
    conclusion: '提示：比较两个拉力。若 T箱,min > T人,max，箱子还没动人就先打滑。'
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function toast(message) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function updateSubtitle(text) {
    var el = document.getElementById('subtitleBar');
    if (!el || !text) return;
    el.textContent = text;
    el.classList.remove('soft');
    clearTimeout(subtitleTimer);
    subtitleTimer = setTimeout(function () { el.classList.add('soft'); }, 4200);
  }

  function loadCase() {
    return fetch('data/warehouse_trace.json')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .catch(function () {
        if (window.CASE_FALLBACK) return window.CASE_FALLBACK;
        throw new Error('案件数据加载失败');
      });
  }

  function renderHeader() {
    document.getElementById('caseTitle').textContent = '《' + caseData.title + '》';
    document.getElementById('caseDomain').textContent =
      (caseData.physics_domain || []).map(function (d) {
        return ({ force_analysis: '受力分析', friction: '摩擦力', newton_first_law: '牛顿第一定律' })[d] || d;
      }).join(' · ');
    document.getElementById('briefing').textContent = caseData.scene || '';
    document.getElementById('questionMini').textContent = caseData.question || '';
    document.getElementById('questionText').textContent = caseData.question || '';
    var recall = caseData.recall || {};
    document.getElementById('recallIntro').textContent = recall.intro || '';
    document.getElementById('recallNote').textContent = recall.suspectTip || '';
    var video = document.getElementById('recallVideo');
    if (video && recall.video) video.src = recall.video;
  }

  function optionMarkup(name, option) {
    return '<label class="option"><input type="radio" name="' + name + '" value="' +
      esc(option.id) + '"><span>' + esc(option.label) + '</span></label>';
  }

  function renderOptions() {
    document.getElementById('answerOptions').innerHTML = (caseData.answer_options || []).map(function (o) {
      return optionMarkup('answer', o);
    }).join('');
    document.getElementById('reasonOptions').innerHTML = (caseData.reason_options || []).map(function (o) {
      return optionMarkup('reason', o);
    }).join('');
  }

  function markerFor(clueId) {
    var list = (caseData.markers || []).filter(function (m) { return m.clueId === clueId; });
    return list[0] || {};
  }

  function quantityChip(q) {
    return '<span class="qty-chip">' + esc(q.label) + ' = ' + esc(q.value) +
      (q.unit ? ' ' + esc(q.unit) : '') + '</span>';
  }

  /** 底部线索栏：密室道具栏风格，收集后亮起可点击 */
  function renderTray() {
    var list = caseData.clues || [];
    document.getElementById('traySlots').innerHTML = list.map(function (c, i) {
      var ok = collected.has(c.id);
      var m = markerFor(c.id);
      var icon = m.icon || (m.form === 'paper' ? '📄' : '🔍');
      var name = m.label || c.title;
      return '<div class="tray-slot ' + (ok ? 'filled' : 'empty') + '"' +
        (ok ? ' role="button" tabindex="0" data-clue="' + esc(c.id) + '" title="' + esc(c.title) + '"' : '') + '>' +
          '<span class="slot-num">' + (i + 1) + '</span>' +
          (ok ? '<span class="slot-check">✓</span>' : '') +
          '<span class="slot-icon">' + esc(icon) + '</span>' +
          '<span class="slot-name">' + esc(name) + '</span>' +
        '</div>';
    }).join('');

    Array.prototype.forEach.call(document.querySelectorAll('#traySlots .tray-slot.filled'), function (el) {
      el.addEventListener('click', function () { showDetail(el.getAttribute('data-clue')); });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showDetail(el.getAttribute('data-clue')); }
      });
    });
  }

  /** 线索详情卡：显示已收集线索的完整内容 */
  function showDetail(clueId) {
    var clue = (caseData.clues || []).filter(function (c) { return c.id === clueId; })[0];
    if (!clue || !collected.has(clueId)) return;
    var m = markerFor(clueId);
    var typeLabel = clue.type === 'testimony' ? '证词记录' : '现场物证';
    var paperLabel = m.form === 'paper' ? ' · 文档报告' : ' · 现场痕迹';

    document.getElementById('detailIcon').textContent = m.icon || '📄';
    document.getElementById('detailTitle').textContent = clue.title || '';
    document.getElementById('detailType').textContent = typeLabel + paperLabel + '　·　' + (m.tip || '');
    document.getElementById('detailContent').textContent = clue.content || '';
    document.getElementById('detailText').textContent = clue.detail || '';
    document.getElementById('detailQty').innerHTML = (clue.quantities || []).map(quantityChip).join('');
    document.getElementById('detailSource').textContent = m.form === 'paper'
      ? '来源：散落在仓库地面的警方纸质报告' : '来源：3D 勘验现场';
    var card = document.getElementById('detailCard');
    if (window.PanelZoom) window.PanelZoom.collapse(card);
    card.classList.remove('hidden');
  }

  function closeDetail() {
    var card = document.getElementById('detailCard');
    if (window.PanelZoom) window.PanelZoom.collapse(card);
    card.classList.add('hidden');
  }

  function updateCounts() {
    var total = (caseData.clues || []).length;
    document.getElementById('clueCount').textContent = collected.size + '/' + total;
  }

  /** 2D 平面示意图：保险箱原位 → 拖痕 → 大门 + 各线索点 */
  function renderMinimap() {
    var host = document.getElementById('minimapSvg');
    if (!host || !caseData) return;
    function mx(x) { return 12 + (x + 8.5) / 17 * 176; }
    function my(z) { return 12 + (z + 11) / 22 * 206; }
    var safeX = mx(-3.2), safeY = my(-6.4);
    var doorX = mx(1.2), doorY = my(-10.2);
    var short = {
      m_dust: '原位', m_scene: '拖痕', m_box: '保险箱', m_rope: '保安',
      m_test: '实验', m_shoe: '报告'
    };
    var markers = (caseData.markers || []).filter(function (m) {
      return Array.isArray(m.position) && Math.abs(m.position[0]) < 50;
    });
    var nodes = markers.map(function (m, i) {
      var x = mx(m.position[0]), y = my(m.position[2]);
      var ok = collected.has(m.clueId);
      var color = ok ? '#5fe0a0' : '#d4a54a';
      return '<g><title>' + esc(m.label || '') + '：' + esc(m.tip || '') + '</title>' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6.5" fill="' + color +
        '" stroke="#0a1420" stroke-width="1.5"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (y + 2.3).toFixed(1) +
        '" font-size="7" text-anchor="middle" fill="#0a1420" font-weight="700">' + (i + 1) + '</text>' +
        '<text x="' + (x + 8).toFixed(1) + '" y="' + (y + 2.5).toFixed(1) +
        '" font-size="7.5" fill="#cfdbe6">' + esc(short[m.id] || (m.label || '').slice(0, 3)) + '</text></g>';
    }).join('');

    host.innerHTML =
      '<svg viewBox="0 0 200 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="仓库平面图">' +
        '<defs><marker id="mpArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">' +
        '<path d="M0,0 L10,5 L0,10 z" fill="#55e3ff"/></marker></defs>' +
        '<rect x="8" y="8" width="184" height="214" rx="5" fill="#10202f" stroke="#3d536b"/>' +
        '<line x1="12" y1="12" x2="188" y2="12" stroke="#3d536b" stroke-width="2"/>' +
        '<rect x="' + (doorX - 11).toFixed(1) + '" y="10" width="22" height="7" rx="1" fill="#44566a" stroke="#55e3ff"/>' +
        '<text x="' + doorX.toFixed(1) + '" y="26" font-size="8" text-anchor="middle" fill="#9ab8cc">大门</text>' +
        '<line x1="' + safeX.toFixed(1) + '" y1="' + safeY.toFixed(1) + '" x2="' + doorX.toFixed(1) +
        '" y2="' + doorY.toFixed(1) + '" stroke="#55e3ff" stroke-width="3" marker-end="url(#mpArrow)"/>' +
        '<circle cx="' + safeX.toFixed(1) + '" cy="' + safeY.toFixed(1) +
        '" r="10" fill="none" stroke="#55e3ff" stroke-dasharray="3 2" stroke-width="1.5"/>' +
        '<circle cx="' + mx(3.4).toFixed(1) + '" cy="' + my(-8.2).toFixed(1) +
        '" r="4" fill="#7fa8bd"/>' +
        nodes +
      '</svg>';
  }

  /** 收集线索：同步 3D 标记外观、计数与底部线索栏 */
  function collect(clueId, silent) {
    if (collected.has(clueId)) {
      if (!silent) toast('这条线索已经在线索栏里了。');
      return false;
    }
    var clue = (caseData.clues || []).filter(function (c) { return c.id === clueId; })[0];
    if (!clue) return false;
    collected.add(clueId);

    if (sceneCtx) {
      sceneCtx.hotspots.forEach(function (h) {
        if (h.userData.clueId !== clueId) return;
        h.userData.collected = true;
        h.userData.core.material.color.set('#357a54');
        h.userData.core.material.emissive.set('#357a54');
        h.userData.core.material.emissiveIntensity = 0.35;
        h.userData.halo.visible = false;
        h.userData.pulse.visible = false;
        h.userData.ring.material.color.set('#357a54');
        h.userData.ring.material.opacity = 0.6;
      });
      (sceneCtx.papers || []).forEach(function (p) {
        if (p.userData.clueId !== clueId) return;
        p.userData.collected = true;
        p.userData.stamp.visible = true;
        p.userData.glow.material.color.set('#357a54');
        p.userData.glow.material.opacity = 0.4;
      });
    }

    if (sceneCtx) {
      [sceneCtx.dust, sceneCtx.experimentArea].forEach(function (g) {
        if (!g || g.userData.clueId !== clueId) return;
        g.userData.collected = true;
        if (g.userData.glow) {
          g.userData.glow.material.color.set('#5fe0a0');
          g.userData.glow.material.opacity = 0.42;
        }
      });
    }

    updateCounts();
    renderTray();
    updateReportCount();
    renderMinimap();
    if (!silent) {
      toast('已收集线索：' + clue.title);
      updateSubtitle(CAPTIONS[clueId] || ('已收集线索：' + clue.title));
      if (collected.size === (caseData.clues || []).length) {
        setTimeout(function () {
          toast('线索已全部收集，可以提交推理结论了。');
          updateSubtitle('全部线索已归档，现在可以提交你的推理了。');
        }, 1300);
      }
    }
    return true;
  }

  function collectAll() {
    (caseData.clues || []).forEach(function (c) { collect(c.id, true); });
    updateCounts();
    renderTray();
    updateSubtitle('全部线索已归档，现在可以提交你的推理了。');
  }

  // ---------- 3D 初始化 ----------
  function init3D() {
    if (!window.THREE || !THREE.WebGLRenderer) throw new Error('Three.js 未加载');
    if (!window.Scene3D) throw new Error('3D 场景模块未加载');

    var viewport = document.getElementById('viewport');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.9;
    }
    viewport.appendChild(renderer.domElement);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
    camera.position.set(4.6, 4.8, 7);

    sceneCtx = Scene3D.build(caseData);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.target.copy(sceneCtx.cameraTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 7;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI / 2.03;
    controls.update();

    raycaster = new THREE.Raycaster();
    bindScenePointer();
    window.addEventListener('resize', onResize);
    animate();
  }

  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  /** 命中检测：地面热点 → 保险箱 → 保安 */
  function pickTarget(clientX, clientY) {
    if (!raycaster || !sceneCtx) return null;
    var rect = renderer.domElement.getBoundingClientRect();
    var ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    var cores = sceneCtx.hotspots.map(function (h) { return h.userData.core; });
    var hits = raycaster.intersectObjects(cores, false);
    if (hits.length) {
      var h = hits[0].object.userData.hotspot;
      return { type: 'clue', clueId: h.userData.clueId };
    }
    var objectHits = raycaster.intersectObjects(sceneCtx.clickMeshes || [], false);
    if (objectHits.length) return objectHits[0].object.userData.clickTarget || null;
    return null;
  }

  function bindScenePointer() {
    var el = renderer.domElement;
    el.addEventListener('pointerdown', function (e) {
      pointerStart = { x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointerup', function (e) {
      if (!pointerStart) return;
      var moved = Math.hypot(e.clientX - pointerStart.x, e.clientY - pointerStart.y);
      pointerStart = null;
      if (moved > 7) return;
      var target = pickTarget(e.clientX, e.clientY);
      if (!target) return;
      if (target.type === 'guard') openRecall();
      else if (target.type === 'experiment') openExperiment();
      else if (target.type === 'clue') collect(target.clueId);
    });
    el.addEventListener('pointermove', function (e) {
      if (pointerStart) return;
      el.style.cursor = pickTarget(e.clientX, e.clientY) ? 'pointer' : 'grab';
    });
  }

  function animate() {
    requestAnimationFrame(animate);
    var t = performance.now() / 1000;

    if (sceneCtx) {
      sceneCtx.hotspots.forEach(function (h, i) {
        var phase = t * 1.8 + i * 0.7;
        if (!h.userData.collected) {
          h.userData.halo.scale.setScalar(1 + 0.16 * Math.sin(phase));
          var k = (t * 0.55 + i * 0.19) % 1;
          h.userData.pulse.scale.setScalar(1 + k * 1.5);
          h.userData.pulse.material.opacity = 0.42 * (1 - k);
          h.userData.core.material.emissiveIntensity = 0.42 + 0.22 * Math.sin(phase * 1.4);
        }
        h.userData.label.position.y = 1.05 + 0.055 * Math.sin(phase);
      });

      var rope = sceneCtx.rope;
      if (rope && rope.userData.bead) {
        var u = (t * 0.45) % 1;
        rope.userData.bead.position.lerpVectors(rope.userData.a, rope.userData.b, u);
        rope.userData.bead.material.opacity = 0.55 + 0.45 * Math.sin(u * Math.PI);
      }

      (sceneCtx.papers || []).forEach(function (p, i) {
        if (p.userData.collected) return;
        var ph = t * 1.45 + i * 0.9;
        p.userData.glow.scale.setScalar(1 + 0.12 * Math.sin(ph));
        p.userData.glow.material.opacity = 0.42 + 0.2 * Math.sin(ph);
        p.userData.label.position.y = 0.95 + 0.04 * Math.sin(ph);
      });

      // 高对比标记脉冲：青（灰尘轮廓）/ 橙（实验区）
      [sceneCtx.dust, sceneCtx.experimentArea].forEach(function (g, i) {
        if (!g || !g.userData.glow || g.userData.collected) return;
        var ph2 = t * 1.6 + i * 1.3;
        g.userData.glow.scale.setScalar(1 + 0.1 * Math.sin(ph2));
        g.userData.glow.material.opacity = 0.44 + 0.22 * Math.sin(ph2);
        if (g.userData.label) {
          if (g.userData.label.userData.baseY === undefined) {
            g.userData.label.userData.baseY = g.userData.label.position.y;
          }
          g.userData.label.position.y = g.userData.label.userData.baseY + 0.035 * Math.sin(ph2);
        }
      });

      if (sceneCtx.camLed) {
        sceneCtx.camLed.material.color.setHex(Math.sin(t * 3.2) > 0 ? 0xa6402f : 0x4a231d);
      }
      if (sceneCtx.needle) sceneCtx.needle.rotation.z = 0.12 * Math.sin(t * 1.3);
      if (sceneCtx.trace && sceneCtx.trace.material.map) {
        sceneCtx.trace.material.map.offset.y = (t * 0.03) % 1;
      }
    }

    controls.update();
    renderer.render(sceneCtx.scene, camera);
  }

  // ---------- 保安回忆 / 受力图 / 警方报告 ----------
  function forceCount() {
    if (!window.ForceAnalysis) return 0;
    var s = window.ForceAnalysis.getState();
    return s ? ((s.done.box ? 1 : 0) + (s.done.person ? 1 : 0)) : 0;
  }

  function renderForceButton() {
    var el = document.getElementById('forceCount');
    if (el) el.textContent = forceCount() + '/2';
  }

  function openForceAnalysis() {
    closeDetail();
    closeRecall();
    if (!window.ForceAnalysis) { toast('受力分析模块未加载。'); return; }
    window.ForceAnalysis.open({
      config: caseData.force_analysis || {},
      onTargetComplete: function (target) {
        renderForceButton();
        updateSubtitle(target === 'box'
          ? '保险箱：绳的向上分力减小正压力，所以拉箱子需要的力更大。'
          : '人：绳的向下分力反而增大正压力，人更容易打滑。');
      },
      onComplete: function () {
        collect('rope_geometry');
        renderForceButton();
        toast('受力图构建完成：两个对象的四个力与绳力分解均正确。');
        updateSubtitle('受力图已完成，比较两个拉力，看看谁先到达极限。');
      }
    });
  }

  function openRecall() {
    closeDetail();
    document.getElementById('recallMask').classList.remove('hidden');
    var video = document.getElementById('recallVideo');
    if (video) {
      try { video.currentTime = 0; video.play(); } catch (e) { /* 自动播放被拦截时用户可手动播放 */ }
    }
    document.getElementById('suspectHotspot').classList.toggle('collected', collected.has('suspect_mass'));
    // 回忆画面里带着绳长与两端高度标注，观看即归档这条证词线索
    collect('rope_geometry');
    var next = document.querySelector('.recall-next');
    if (next) next.classList.add('highlight');
  }

  function openExperiment() {
    closeDetail();
    if (collected.has('friction_test')) {
      showDetail('friction_test');
      return;
    }
    if (!window.FrictionExperiment) {
      toast('实验模块未加载。');
      return;
    }
    window.FrictionExperiment.open({
      config: caseData.experiment || {},
      onComplete: function () {
        collect('friction_test');
        toast('实验完成：μ = 0.5 已归档。');
      }
    });
  }

  function closeRecall() {
    document.getElementById('recallMask').classList.add('hidden');
    var video = document.getElementById('recallVideo');
    if (video) { try { video.pause(); } catch (e) { /* noop */ } }
  }

  function collectSuspect() {
    collect('suspect_mass');
    document.getElementById('suspectHotspot').classList.add('collected');
  }

  function updateReportCount() {
    var el = document.getElementById('reportCount');
    if (!el) return;
    var n = (collected.has('friction_test') ? 1 : 0) + (collected.has('person') ? 1 : 0);
    el.textContent = n + '/2';
  }

  function renderReports() {
    var ids = ['friction_test', 'person'];
    document.getElementById('reportList').innerHTML = ids.map(function (id) {
      var clue = (caseData.clues || []).filter(function (c) { return c.id === id; })[0] || {};
      var m = markerFor(id);
      var ok = collected.has(id);
      return '<div class="report-card' + (ok ? ' archived' : '') + '">' +
        '<span class="report-icon">' + esc(m.icon || '📄') + '</span>' +
        '<div><h3>' + esc(clue.title || '') + '</h3><p>' + esc(clue.content || '') + '</p></div>' +
        '<button type="button" data-report="' + esc(id) + '"' + (ok ? ' disabled' : '') + '>' +
        (ok ? '已归档' : '点击归档') + '</button></div>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#reportList button[data-report]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-report');
        if (!collected.has(id)) {
          collect(id);
          renderReports();
        }
      });
    });
    updateReportCount();
  }

  function openReports() {
    var n = (collected.has('friction_test') ? 1 : 0) + (collected.has('person') ? 1 : 0);
    if (n >= 2) {
      toast('两份警方报告都已归档。');
      return;
    }
    toast('地面的橙色实验区与米黄纸质报告尚未归档，旋转视角找到并点击它们。');
    updateSubtitle('警方把摩擦实验和鞋底调查都留在了地面，去现场亲手试试。');
  }

  function closeReports() {
    document.getElementById('reportMask').classList.add('hidden');
  }

  // ---------- 模态框 ----------
  function openSubmit() {
    closeDetail();
    document.getElementById('submitMask').classList.remove('hidden');
  }
  function closeSubmit() {
    document.getElementById('submitMask').classList.add('hidden');
  }
  function closeResult() {
    document.getElementById('resultMask').classList.add('hidden');
  }

  function readSubmission(form) {
    var data = new FormData(form);
    return {
      mu: data.get('mu'), sin: data.get('sin'), cos: data.get('cos'),
      TBoxMin: data.get('TBoxMin'), TPersonMax: data.get('TPersonMax'),
      answer: data.get('answer'), reason: data.get('reason')
    };
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (caseData.mode === 'crime') {
      toast('犯案模式尚未实现，当前仅开放侦探模式。');
      return;
    }
    var result = Physics.validateSubmission(caseData, readSubmission(event.target));
    renderResult(result);
    closeSubmit();
    document.getElementById('resultMask').classList.remove('hidden');
  }

  function renderResult(result) {
    var panel = document.getElementById('resultPanel');
    var passed = result.verdict.passed;
    var steps = Physics.renderDerivation(caseData, result.analysis);
    var rubric = caseData.rubric || [];

    var banner = passed
      ? '<div class="verdict-banner pass"><span class="verdict-icon">✓</span><span>判定通过：保安说谎，其陈述与受力平衡结论不符。</span></div>'
      : '<div class="verdict-banner fail"><span class="verdict-icon">!</span><span>判定未通过：结论或理由不成立，请重新审视两个拉力的大小关系。</span></div>';

    var derivationHtml = steps.map(function (s) {
      return '<div class="deriv-step"><h4>' + esc(s.title) + '</h4><pre>' + esc(s.formula) + '</pre></div>';
    }).join('');

    var rubricHtml = rubric.map(function (item) {
      var ok = !!result.checks[item.id];
      return '<li class="' + (ok ? 'ok' : 'no') + '"><span class="mark">' + (ok ? '✓' : '×') +
        '</span><span>' + esc(item.label) + '</span></li>';
    }).join('');

    var hints = rubric.filter(function (item) { return !result.checks[item.id]; })
      .map(function (item) { return item.hint || HINTS[item.id] || ('提示：请检查「' + item.label + '」这一步。'); });
    var hintHtml = hints.length
      ? '<div class="hint-box">' + hints.map(esc).join('<br>') + '</div>'
      : '<div class="hint-box">五步全部正确，推理完整。</div>';

    panel.innerHTML = banner +
      '<div class="result-grid">' +
        '<div><h3>事件真实推理过程</h3><div class="derivation">' + derivationHtml + '</div>' +
          '<div class="boundary-note">' + esc((caseData.solution && caseData.solution.boundary_note) || '') + '</div></div>' +
        '<div><h3>评分明细</h3>' +
          '<div class="score-head"><span class="score-num">' + result.score + '</span><span class="score-total">/ ' + result.total + ' 分</span></div>' +
          '<div class="score-bar"><div class="score-bar-fill" style="width:' +
            (result.total ? (result.score / result.total * 100) : 0) + '%"></div></div>' +
          '<ul class="rubric">' + rubricHtml + '</ul>' + hintHtml +
        '</div>' +
      '</div>';
  }

  function bindUI() {
    document.getElementById('btnCloseDetail').addEventListener('click', closeDetail);
    document.getElementById('btnSubmit').addEventListener('click', openSubmit);
    document.getElementById('btnCloseSubmit').addEventListener('click', closeSubmit);
    document.getElementById('submitMask').addEventListener('click', function (e) {
      if (e.target === this) closeSubmit();
    });
    document.getElementById('btnCloseResult').addEventListener('click', closeResult);
    document.getElementById('resultMask').addEventListener('click', function (e) {
      if (e.target === this) closeResult();
    });
    document.getElementById('btnCloseRecall').addEventListener('click', closeRecall);
    document.getElementById('recallMask').addEventListener('click', function (e) {
      if (e.target === this) closeRecall();
    });
    document.getElementById('suspectHotspot').addEventListener('click', collectSuspect);
    document.getElementById('btnGoForce').addEventListener('click', openForceAnalysis);
    document.getElementById('btnForce').addEventListener('click', openForceAnalysis);
    document.getElementById('btnCloseForce').addEventListener('click', function () {
      if (window.ForceAnalysis) window.ForceAnalysis.close();
    });
    document.getElementById('btnCloseExperiment').addEventListener('click', function () {
      if (window.FrictionExperiment) window.FrictionExperiment.close();
    });
    document.getElementById('btnReports').addEventListener('click', openReports);
    document.getElementById('btnCloseReports').addEventListener('click', closeReports);
    document.getElementById('reportMask').addEventListener('click', function (e) {
      if (e.target === this) closeReports();
    });
    document.getElementById('reasonForm').addEventListener('submit', handleSubmit);

    var fsBtn = document.getElementById('btnFullscreen');
    fsBtn.addEventListener('click', function () {
      try {
        if (!document.fullscreenElement) {
          var fn = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
          if (fn) fn.call(document.documentElement);
          else toast('当前浏览器不支持全屏 API，页面已铺满窗口。');
        } else {
          var exit = document.exitFullscreen || document.webkitExitFullscreen;
          if (exit) exit.call(document);
        }
      } catch (err) { toast('全屏切换失败：' + err.message); }
    });
    function syncFsLabel() { fsBtn.textContent = document.fullscreenElement ? '退出全屏' : '全屏'; }
    document.addEventListener('fullscreenchange', syncFsLabel);
    document.addEventListener('webkitfullscreenchange', syncFsLabel);
  }

  function init() {
    loadCase().then(function (data) {
      caseData = data;
      renderHeader();
      renderOptions();
      renderTray();
      updateCounts();
      updateReportCount();
      renderMinimap();
      renderForceButton();
      bindUI();

      try {
        init3D();
      } catch (err) {
        webglError = err.message;
        document.getElementById('viewport').innerHTML =
          '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#93a3b5;' +
          'background:#0b1420;font-size:14px;text-align:center;padding:24px">' +
          '当前环境不支持 WebGL，3D 场景无法渲染。<br>线索栏与推理提交功能仍可正常使用。</div>';
      }

      if (caseData.mode === 'crime') toast('案件数据预留了犯案模式接口，当前仅侦探模式可用。');

      window.__game3d = {
        getCase: function () { return caseData; },
        getCollected: function () { return Array.from(collected); },
        collect: collect,
        collectAll: collectAll,
        showDetail: showDetail,
        openRecall: openRecall,
        closeRecall: closeRecall,
        collectSuspect: collectSuspect,
        openExperiment: openExperiment,
        openForceAnalysis: openForceAnalysis,
        forceComplete: function () {
          if (!window.ForceAnalysis) return;
          window.ForceAnalysis.complete();
          renderForceButton();
        },
        getForceState: function () { return window.ForceAnalysis ? window.ForceAnalysis.getState() : null; },
        renderMinimap: renderMinimap,
        openReports: openReports,
        openSubmit: openSubmit,
        submit: function (values) {
          var r = Physics.validateSubmission(caseData, values);
          renderResult(r);
          document.getElementById('resultMask').classList.remove('hidden');
          return r;
        },
        getWebglError: function () { return webglError; }
      };
    }).catch(function (err) {
      document.getElementById('briefing').textContent = '案件加载失败：' + err.message;
      toast('案件加载失败：' + err.message);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
