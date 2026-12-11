/*
 * game3d_rainy.js —— 《雨夜斑马线》控制层
 * 单一连续 3D 场景 → 视角导航（全景/案发现场/监控路口）→ 点击对象收集线索 →
 * 监控照片（文字描述+三张图）→ 音频（背景音乐/点击音效/人物配音）→
 * 两道题评分 → 结案视频（字幕按时轴配音）→ 悬念。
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
  var activeView = 'overview';
  var webglError = null;
  var voiceOn = true;
  var videoCaptionTimer = null;

  var CAPTIONS = {
    vehicle: '车长四米，最大刹车加速度每二次方秒两米。',
    photos_12: '零点一秒里，车头相对垃圾桶走了半个车长——两米。',
    photo3_distance: '塑料布遮住挡风玻璃时，车头正到电线杆，离斑马线一百米。',
    liu_statement: '小刘说：我当时车速三十六千米每小时。',
    scene_status: '路口监控损毁，现场没有别的车辆停留记录。'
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
    subtitleTimer = setTimeout(function () { el.classList.add('soft'); }, 4600);
  }

  function loadCase() {
    return fetch('data/rainy_crosswalk.json')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .catch(function () {
        if (window.CASE_RAINY) return window.CASE_RAINY;
        throw new Error('案件数据加载失败');
      });
  }

  function markerFor(clueId) {
    var list = (caseData.markers || []).filter(function (m) { return m.clueId === clueId; });
    return list[0] || {};
  }

  function renderHeader() {
    document.getElementById('caseTitle').textContent = '《' + caseData.title + '》';
    document.getElementById('caseDomain').textContent =
      (caseData.physics_domain || []).map(function (d) {
        return ({ motion: '运动学', uniform_deceleration: '匀减速', speed_from_photos: '照片测速' })[d] || d;
      }).join(' · ');
    document.getElementById('briefing').textContent = caseData.scene || '';
    document.getElementById('questionMini').textContent = caseData.question || '';
    document.getElementById('questionText').textContent = caseData.question || '';
    var rec = caseData.reconstruction || {};
    document.getElementById('videoIntro').textContent = rec.intro || '';
    document.getElementById('videoEnding').innerHTML = '<b>' + esc(rec.ending || '') + '</b>';
  }

  /** 底部线索栏 */
  function renderTray() {
    var list = caseData.clues || [];
    document.getElementById('traySlots').innerHTML = list.map(function (c, i) {
      var ok = collected.has(c.id);
      var m = markerFor(c.id);
      return '<div class="tray-slot ' + (ok ? 'filled' : 'empty') + '"' +
        (ok ? ' role="button" tabindex="0" data-clue="' + esc(c.id) + '" title="' + esc(c.title) + '"' : '') + '>' +
          '<span class="slot-num">' + (i + 1) + '</span>' +
          (ok ? '<span class="slot-check">✓</span>' : '') +
          '<span class="slot-icon">' + esc(m.icon || '🔍') + '</span>' +
          '<span class="slot-name">' + esc(m.label || c.title) + '</span>' +
        '</div>';
    }).join('');

    Array.prototype.forEach.call(document.querySelectorAll('#traySlots .tray-slot.filled'), function (el) {
      el.addEventListener('click', function () { showDetail(el.getAttribute('data-clue')); });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showDetail(el.getAttribute('data-clue')); }
      });
    });
  }

  function showDetail(clueId) {
    var clue = (caseData.clues || []).filter(function (c) { return c.id === clueId; })[0];
    if (!clue || !collected.has(clueId)) return;
    var m = markerFor(clueId);
    var typeLabel = clue.type === 'testimony' ? '证词记录' : '现场物证';
    document.getElementById('detailIcon').textContent = m.icon || '📄';
    document.getElementById('detailTitle').textContent = clue.title || '';
    document.getElementById('detailType').textContent = typeLabel + '　·　' + (m.tip || '');
    document.getElementById('detailContent').textContent = clue.content || '';
    document.getElementById('detailText').textContent = clue.detail || '';
    document.getElementById('detailQty').innerHTML = (clue.quantities || []).map(function (q) {
      return '<span class="qty-chip">' + esc(q.label) + ' = ' + esc(q.value) + (q.unit ? ' ' + esc(q.unit) : '') + '</span>';
    }).join('');
    document.getElementById('detailSource').textContent = '来源：' + (m.label || '') +
      (m.speaker ? ' · 音色：' + (((caseData.audio || {}).voices || {})[m.speaker] || {}).label || m.speaker : '');
    var card = document.getElementById('detailCard');
    if (window.PanelZoom) window.PanelZoom.collapse(card);
    card.classList.remove('hidden');
    // 证词类详情：提供重听按钮
    var replay = document.getElementById('btnReplayVoice');
    if (replay) replay.classList.toggle('hidden', !m.speaker || m.speaker === 'narrator');
    document.getElementById('detailCard').setAttribute('data-speaker', m.speaker || 'narrator');
    document.getElementById('detailCard').setAttribute('data-voice-text', clue.voiceText || clue.detail || clue.content || '');
  }

  function closeDetail() {
    var card = document.getElementById('detailCard');
    if (window.PanelZoom) window.PanelZoom.collapse(card);
    card.classList.add('hidden');
  }

  function updateCounts() {
    document.getElementById('clueCount').textContent = collected.size + '/' + (caseData.clues || []).length;
  }

  /** 路线示意图：严格按 2 m : 100 m 比例绘制
   *  scale = 150/100 = 1.5 px/m ⇒ 2 m = 3 px（垃圾桶与电线杆紧贴）*/
  function renderMinimap() {
    var host = document.getElementById('minimapSvg');
    if (!host || !caseData) return;
    var mm = (caseData.audio || {}).minimap || {};
    var binM = mm.binPoleMeters || 2;
    var crossM = mm.poleCrossMeters || 100;
    var scale = 150 / crossM; // px per meter
    var poleX = 28;
    var binX = poleX - binM * scale;          // 2m → 2px 之外
    var crossX = poleX + crossM * scale;      // 100m → 150px
    var nodes = [
      { x: binX, label: '垃圾桶', id: 'm_bin', clue: 'photos_12', dy: 0 },
      { x: poleX, label: '电线杆', id: 'm_pole', clue: 'photo3_distance', dy: 12 },
      { x: crossX, label: '斑马线', id: 'm_victim', clue: 'scene_status', dy: 0 }
    ];
    var dots = nodes.map(function (n, i) {
      var ok = collected.has(n.clue);
      var color = ok ? '#5fe0a0' : '#d4a54a';
      var ly = 92 + n.dy;
      var leader = n.dy ? '<line x1="' + n.x + '" y1="76" x2="' + n.x + '" y2="' + (ly - 9) + '" stroke="#6b8298" stroke-width="0.8"/>' : '';
      return leader +
        '<circle cx="' + n.x + '" cy="72" r="5.5" fill="' + color + '" stroke="#0a1420" stroke-width="1.2"/>' +
        '<text x="' + n.x + '" y="75" font-size="6" text-anchor="middle" fill="#0a1420" font-weight="700">' + (i + 1) + '</text>' +
        '<text x="' + n.x + '" y="' + ly + '" font-size="7.5" text-anchor="middle" fill="#cfdbe6">' + n.label + '</text>';
    }).join('');
    host.innerHTML =
      '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="路线示意图（按真实距离比例）">' +
        '<defs><marker id="rArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">' +
        '<path d="M0,0 L10,5 L0,10 z" fill="#55e3ff"/></marker></defs>' +
        '<rect x="6" y="16" width="188" height="122" rx="5" fill="#10202f" stroke="#3d536b"/>' +
        '<text x="12" y="30" font-size="7" fill="#7f97ac">真实距离比例 1 : ' + Math.round(1 / scale * 10) / 10 + ' m/px</text>' +
        // 长距离段：电线杆 → 斑马线 100m
        '<line x1="' + poleX + '" y1="72" x2="' + crossX + '" y2="72" stroke="#55e3ff" stroke-width="2.6" marker-end="url(#rArrow)"/>' +
        '<line x1="' + poleX + '" y1="52" x2="' + crossX + '" y2="52" stroke="#9fd8c6" stroke-width="0.8" stroke-dasharray="3 2"/>' +
        '<text x="' + ((poleX + crossX) / 2) + '" y="49" font-size="9" text-anchor="middle" fill="#9fd8c6" font-weight="700">100 m</text>' +
        // 短距离段：垃圾桶 → 电线杆 2m（局部放大圈）
        '<circle cx="' + binX + '" cy="72" r="13" fill="none" stroke="#d4a54a" stroke-width="0.9" stroke-dasharray="2 2"/>' +
        '<line x1="' + binX + '" y1="62" x2="' + poleX + '" y2="62" stroke="#d4a54a" stroke-width="1.2"/>' +
        '<text x="' + ((binX + poleX) / 2) + '" y="46" font-size="8" text-anchor="middle" fill="#e8bd68" font-weight="700">2 m</text>' +
        // 斑马线竖条
        '<rect x="' + (crossX - 3.5) + '" y="40" width="7" height="64" fill="#34495d"/>' +
        dots +
      '</svg>';
  }

  /** 收集线索；证词类按人物音色配音 */
  function collect(clueId, silent) {
    if (collected.has(clueId)) {
      if (!silent) toast('这条线索已经在线索栏里了。');
      return false;
    }
    var clue = (caseData.clues || []).filter(function (c) { return c.id === clueId; })[0];
    if (!clue) return false;
    collected.add(clueId);
    updateCounts();
    renderTray();
    renderMinimap();
    if (!silent) {
      toast('已收集线索：' + clue.title);
      updateSubtitle(CAPTIONS[clueId] || ('已收集线索：' + clue.title));
      // 自然语音朗读：证词类朗读证词详情（贴合人物音色），物证类朗读字幕解说
      if (voiceOn && window.AudioRainy) {
        if (clue.speaker && clue.speaker !== 'narrator') {
          window.AudioRainy.speak(clue.voiceText || clue.detail || clue.content, clue.speaker, 'clue_' + clueId);
        } else {
          window.AudioRainy.speak(CAPTIONS[clueId] || clue.title, 'narrator', 'cap_' + clueId);
        }
      }
      if (collected.size === (caseData.clues || []).length) {
        setTimeout(function () {
          toast('线索已全部收集，可以提交推理了。');
          updateSubtitle('五条线索全部归档，现在可以提交你的推理了。');
          if (voiceOn && window.AudioRainy) {
            window.AudioRainy.speak('五条线索全部归档，现在可以提交你的推理了。', 'narrator', 'notify_all');
          }
        }, 1300);
      }
    }
    return true;
  }

  function collectAll() {
    (caseData.clues || []).forEach(function (c) { collect(c.id, true); });
    updateCounts();
    renderTray();
    renderMinimap();
    updateSubtitle('全部线索已归档，现在可以提交你的推理了。');
  }

  // ---------- 3D 单一场景 ----------
  function init3D() {
    if (!window.THREE || !THREE.WebGLRenderer) throw new Error('Three.js 未加载');
    if (!window.Scene3DRainy) throw new Error('3D 场景模块未加载');
    var viewport = document.getElementById('viewport');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
    }
    viewport.appendChild(renderer.domElement);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 240);
    sceneCtx = Scene3DRainy.build(caseData);
    focusView('overview', true);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4;
    controls.maxDistance = 90;
    controls.maxPolarAngle = Math.PI / 2.03;
    controls.update();

    raycaster = new THREE.Raycaster();
    bindScenePointer();
    window.addEventListener('resize', onResize);
    animate();
  }

  function focusView(id, silent) {
    var views = ((caseData.scenes || [])[0] || {}).views || [];
    var v = views.filter(function (x) { return x.id === id; })[0] || views[0];
    if (!v) return;
    activeView = v.id;
    if (camera) {
      camera.position.set(v.position[0], v.position[1], v.position[2]);
      if (controls) { controls.target.set(v.target[0], v.target[1], v.target[2]); controls.update(); }
    }
    Array.prototype.forEach.call(document.querySelectorAll('.view-tab'), function (tab) {
      tab.classList.toggle('active', tab.getAttribute('data-view') === id);
    });
    if (sceneCtx) sceneCtx.active = id;
    if (!silent) updateSubtitle('视角 · ' + v.name + ' · ' + (v.sub || ''));
  }

  // 兼容旧接口（自检脚本与调试用）
  function switchScene(key) { focusView(key === 'A' ? 'sceneA' : key === 'B' ? 'sceneB' : 'overview'); }

  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function pickTarget(clientX, clientY) {
    if (!raycaster || !sceneCtx) return null;
    var rect = renderer.domElement.getBoundingClientRect();
    var ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    var hits = raycaster.intersectObjects(sceneCtx.clickMeshes || [], false);
    if (hits.length) return hits[0].object.userData.clickTarget || null;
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
      if (target.type === 'photos') openPhotos(target.clueId);
      else if (target.type === 'object' && target.clueId) {
        var m = (caseData.markers || []).filter(function (x) { return x.id === target.markerId; })[0] || {};
        if (m.note) toast(m.note);
        collect(target.clueId);
      } else if (target.type === 'clue' && target.clueId) collect(target.clueId);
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
      var rain = sceneCtx.rain;
      if (rain && rain.geometry && rain.geometry.attributes && rain.geometry.attributes.position) {
        var arr = rain.geometry.attributes.position.array;
        for (var i = 1; i < arr.length; i += 3) {
          arr[i] -= 0.16;
          if (arr[i] < 0) arr[i] = 10;
        }
        rain.geometry.attributes.position.needsUpdate = true;
      }
      (sceneCtx.hotspots || []).forEach(function (h, i) {
        if (h.userData.collected) return;
        var ph = t * 1.8 + i * 0.7;
        h.userData.halo.scale.setScalar(1 + 0.16 * Math.sin(ph));
        var kk = (t * 0.55 + i * 0.19) % 1;
        h.userData.pulse.scale.setScalar(1 + kk * 1.5);
        h.userData.pulse.material.opacity = 0.42 * (1 - kk);
        h.userData.core.material.emissiveIntensity = 0.42 + 0.22 * Math.sin(ph * 1.4);
        h.userData.label.position.y = 0.85 + 0.05 * Math.sin(ph);
      });
    }
    controls.update();
    renderer.render(sceneCtx.scene, camera);
  }

  // ---------- 监控照片（文字描述 + 三张图片） ----------
  function openPhotos(clueId) {
    closeDetail();
    var photos = caseData.photos || [];
    document.getElementById('photoStrip').innerHTML = photos.map(function (p) {
      return '<div class="photo-card"><img src="' + esc(p.file) + '" alt="' + esc(p.caption) + '">' +
        '<div class="photo-cap"><b>' + esc(p.caption) + '</b><span>' + esc(p.time.slice(11)) + '</span></div>' +
        '<div class="photo-desc">' + esc(p.desc) + '</div></div>';
    }).join('');
    document.getElementById('photoReadout').innerHTML =
      '照片1 → 照片2：车头相对垃圾桶前进 <b>2 m</b>，用时 <b>0.1 s</b> ⇒ 车速 <b>20 m/s</b>（72 km/h）<br>' +
      '照片3：车头到电线杆时塑料布遮窗 → 从这里开始刹车，杆到斑马线 <b>100 m</b>。';
    document.getElementById('photoNote').textContent =
      '文字描述　照片1：' + photos[0].desc + ' 照片2：' + photos[1].desc + ' 照片3：' + photos[2].desc;
    document.getElementById('photoMask').classList.remove('hidden');
    if (clueId) collect(clueId);
    if (clueId === 'photos_12') collect('photo3_distance');
  }

  function closePhotos() { document.getElementById('photoMask').classList.add('hidden'); }

  // ---------- 两道题表单 ----------
  function optionMarkup(name, option) {
    return '<label class="option"><input type="radio" name="' + name + '" value="' +
      esc(option.id) + '"><span>' + esc(option.label) + '</span></label>';
  }

  function renderQuestions() {
    var qs = caseData.questions || [];
    var q1 = qs[0] || {}, q2 = qs[1] || {};
    document.getElementById('q1Legend').textContent = q1.title || '第一题';
    document.getElementById('q2Legend').textContent = q2.title || '第二题';
    document.getElementById('q1Options').innerHTML = (q1.options || []).map(function (o) { return optionMarkup('q1Truth', o); }).join('');
    document.getElementById('q2Options').innerHTML = (q2.options || []).map(function (o) { return optionMarkup('q2Hit', o); }).join('');
    document.getElementById('q1FillLabel').textContent = (q1.followup || {}).label || '';
    document.getElementById('q2FillLabel').textContent = (q2.followup || {}).label || '';
    syncFollowups();
  }

  function syncFollowups() {
    var q1 = (caseData.questions || [])[0] || {};
    var chosen = document.querySelector('input[name="q1Truth"]:checked');
    var show = !!(q1.followup && q1.followup.showWhen === 'always') ||
      !!(chosen && q1.followup && chosen.value === q1.followup.showWhen);
    document.getElementById('q1Fillup').classList.toggle('hidden', !show);
  }

  function openSubmit() {
    closeDetail();
    document.getElementById('submitMask').classList.remove('hidden');
  }
  function closeSubmit() { document.getElementById('submitMask').classList.add('hidden'); }
  function closeResult() { document.getElementById('resultMask').classList.add('hidden'); }

  function handleSubmit(event) {
    event.preventDefault();
    if (caseData.mode === 'crime') { toast('犯案模式尚未实现。'); return; }
    var form = event.target;
    var fd = new FormData(form);
    var submission = {
      q1Truth: fd.get('q1Truth'), q1Speed: fd.get('q1Speed'),
      q2Hit: fd.get('q2Hit'), q2Speed: fd.get('q2Speed')
    };
    var result = window.PhysicsRainy.validateSubmission(caseData, submission);
    renderResult(result);
    closeSubmit();
    document.getElementById('resultMask').classList.remove('hidden');
  }

  function renderResult(result) {
    var panel = document.getElementById('resultPanel');
    var passed = result.verdict.passed;
    var steps = window.PhysicsRainy.renderDerivation(caseData, result.analysis);
    var banner = passed
      ? '<div class="verdict-banner pass"><span class="verdict-icon">✓</span><span>判定通过：口供不真实，女人不是被小刘撞死。</span></div>'
      : '<div class="verdict-banner fail"><span class="verdict-icon">!</span><span>判定未通过：请重新核对照片测速与刹车距离。</span></div>';
    var derivationHtml = steps.map(function (s) {
      return '<div class="deriv-step"><h4>' + esc(s.title) + '</h4><pre>' + esc(s.formula) + '</pre></div>';
    }).join('');
    var rubricHtml = (caseData.rubric || []).map(function (item) {
      var ok = !!result.checks[item.id];
      return '<li class="' + (ok ? 'ok' : 'no') + '"><span class="mark">' + (ok ? '✓' : '×') +
        '</span><span>' + esc(item.label) + '</span></li>';
    }).join('');
    var hints = [];
    if (!result.checks.q1_truth) hints.push('照片测速 20 m/s 与小刘说的 36 km/h（10 m/s）不符，口供不真实。');
    if (!result.checks.q1_speed) hints.push('真实车速 = 半个车长 2 m ÷ 0.1 s = 20 m/s。');
    if (!result.checks.q2_hit) hints.push('车从电线杆开始刹车，100 m 后刚好停在斑马线前，没有撞到她。');
    if (!result.checks.q2_speed) hints.push('车到女人面前时已经停住，速度为 0 m/s。');
    var hintHtml = '<div class="hint-box">' + (hints.length ? hints.map(esc).join('<br>') : '四步全部正确，推理完整。') + '</div>';

    panel.innerHTML = banner +
      '<div class="result-grid">' +
        '<div><h3>事件真实推理过程</h3><div class="derivation">' + derivationHtml + '</div>' +
          '<div class="boundary-note">' + esc((caseData.solution || {}).boundary_note || '') + '</div></div>' +
        '<div><h3>评分明细</h3>' +
          '<div class="score-head"><span class="score-num">' + result.score + '</span><span class="score-total">/ ' + result.total + ' 分</span></div>' +
          '<div class="score-bar"><div class="score-bar-fill" style="width:' + (result.total ? result.score / result.total * 100 : 0) + '%"></div></div>' +
          '<ul class="rubric">' + rubricHtml + '</ul>' + hintHtml +
        '</div>' +
      '</div>' +
      '<div class="result-cta"><button type="button" id="btnPlayVideo">▶ 播放结案还原（带配音）</button></div>';
    document.getElementById('btnPlayVideo').addEventListener('click', openVideo);
  }

  // ---------- 结案还原视频（字幕按时轴配音） ----------
  function showVideoCaption(sub) {
    var el = document.getElementById('videoCaption');
    if (!el) return;
    el.textContent = sub ? sub.text : '';
    el.classList.toggle('hidden', !sub);
    clearTimeout(videoCaptionTimer);
    if (sub) videoCaptionTimer = setTimeout(function () { el.classList.add('hidden'); }, 4200);
  }

  function openVideo() {
    document.getElementById('resultMask').classList.add('hidden');
    document.getElementById('videoMask').classList.remove('hidden');
    var video = document.getElementById('resultVideo');
    var src = ((caseData.reconstruction || {}).video) || 'media/case2_reconstruction.mp4';
    if (video.getAttribute('src') !== src) video.src = src;
    if (window.AudioRainy) window.AudioRainy.resetVideo();
    showVideoCaption(null);
    try { video.currentTime = 0; video.play(); } catch (e) { /* 用户可手动播放 */ }
  }
  function closeVideo() {
    document.getElementById('videoMask').classList.add('hidden');
    var video = document.getElementById('resultVideo');
    if (video) { try { video.pause(); } catch (e) { /* noop */ } }
    if (window.AudioRainy) window.AudioRainy.stopSpeak();
    showVideoCaption(null);
  }

  function onVideoTimeUpdate() {
    if (!voiceOn || !window.AudioRainy) return;
    var video = document.getElementById('resultVideo');
    var sub = window.AudioRainy.syncVideoTime(video.currentTime, caseData.videoSubtitles || []);
    if (sub) showVideoCaption(sub);
  }

  // ---------- 音频控件 ----------
  function initAudioUI() {
    if (!window.AudioRainy) return;
    window.AudioRainy.init(caseData);
    var btnMain = document.getElementById('btnAudioToggle');
    var btnAmb = document.getElementById('btnAmbientToggle');
    var btnVoice = document.getElementById('btnVoiceToggle');
    var slider = document.getElementById('audioVolume');
    var volText = document.getElementById('audioVolumeText');

    function syncLabels() {
      var A = window.AudioRainy;
      if (btnMain) {
        btnMain.textContent = A.isEnabled() ? '🔊 声音开' : '🔇 声音关';
        btnMain.classList.toggle('off', !A.isEnabled());
      }
      if (btnAmb) {
        btnAmb.textContent = A.getAmbientOn() ? '背景音乐：开' : '背景音乐：关';
        btnAmb.classList.toggle('off', !A.getAmbientOn());
      }
      if (btnVoice) {
        btnVoice.textContent = voiceOn ? '人物配音：开' : '人物配音：关';
        btnVoice.classList.toggle('off', !voiceOn);
      }
      var sb = document.getElementById('btnSpeakBrief');
      if (sb) sb.classList.toggle('off', !voiceOn);
      if (slider) slider.value = Math.round(A.getVolume() * 100);
      if (volText) volText.textContent = Math.round(A.getVolume() * 100) + '%';
    }

    if (btnMain) btnMain.addEventListener('click', function () {
      var on = !window.AudioRainy.isEnabled();
      window.AudioRainy.setEnabled(on);
      if (!on) window.AudioRainy.stopSpeak();
      syncLabels();
    });
    if (btnAmb) btnAmb.addEventListener('click', function () {
      window.AudioRainy.setAmbient(!window.AudioRainy.getAmbientOn());
      syncLabels();
    });
    if (btnVoice) btnVoice.addEventListener('click', function () {
      voiceOn = !voiceOn;
      if (!voiceOn) window.AudioRainy.stopSpeak();
      syncLabels();
    });
    if (slider) slider.addEventListener('input', function () {
      window.AudioRainy.setVolume(Number(slider.value) / 100);
      if (volText) volText.textContent = slider.value + '%';
    });
    syncLabels();
  }

  /** 全局 UI 点击音效（按钮、线索格、选项） */
  function bindClickSfx() {
    document.addEventListener('click', function (e) {
      if (!window.AudioRainy || !window.AudioRainy.isEnabled()) return;
      var el = e.target;
      while (el && el !== document) {
        if (el.nodeType === 1 && (el.tagName === 'BUTTON' || el.classList && (
          el.classList.contains('tray-slot') || el.classList.contains('option') || el.classList.contains('view-tab')))) {
          window.AudioRainy.click();
          return;
        }
        el = el.parentNode;
      }
    }, true);
  }

  function bindUI() {
    document.getElementById('btnCloseDetail').addEventListener('click', closeDetail);
    document.getElementById('btnSubmit').addEventListener('click', openSubmit);
    document.getElementById('btnCloseSubmit').addEventListener('click', closeSubmit);
    document.getElementById('submitMask').addEventListener('click', function (e) { if (e.target === this) closeSubmit(); });
    document.getElementById('btnCloseResult').addEventListener('click', closeResult);
    document.getElementById('resultMask').addEventListener('click', function (e) { if (e.target === this) closeResult(); });
    document.getElementById('btnClosePhoto').addEventListener('click', closePhotos);
    document.getElementById('photoMask').addEventListener('click', function (e) { if (e.target === this) closePhotos(); });
    document.getElementById('btnCloseVideo').addEventListener('click', closeVideo);
    document.getElementById('videoMask').addEventListener('click', function (e) { if (e.target === this) closeVideo(); });
    document.getElementById('btnReplayVideo').addEventListener('click', function () {
      var v = document.getElementById('resultVideo');
      if (window.AudioRainy) window.AudioRainy.resetVideo();
      try { v.currentTime = 0; v.play(); } catch (e) { /* noop */ }
    });
    document.getElementById('resultVideo').addEventListener('timeupdate', onVideoTimeUpdate);
    document.getElementById('resultVideo').addEventListener('play', function () {
      if (window.AudioRainy) window.AudioRainy.resetVideo();
    });
    var replayVoice = document.getElementById('btnReplayVoice');
    if (replayVoice) replayVoice.addEventListener('click', function () {
      var card = document.getElementById('detailCard');
      if (window.AudioRainy) {
        window.AudioRainy.speak(card.getAttribute('data-voice-text') || '', card.getAttribute('data-speaker') || 'narrator');
      }
    });
    // 案情简报朗读：点击小音响图标朗读全文
    var speakBrief = document.getElementById('btnSpeakBrief');
    if (speakBrief) speakBrief.addEventListener('click', function () {
      if (!window.AudioRainy) return;
      if (!voiceOn) { toast('人物配音已关闭，请先在声音面板打开。'); return; }
      window.AudioRainy.speakBrief();
      speakBrief.classList.add('speaking');
      clearTimeout(speakBrief._timer);
      speakBrief._timer = setTimeout(function () { speakBrief.classList.remove('speaking'); }, 12000);
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="q1Truth"]'), function (el) {
      el.addEventListener('change', syncFollowups);
    });
    document.getElementById('reasonForm').addEventListener('submit', handleSubmit);
    Array.prototype.forEach.call(document.querySelectorAll('.view-tab'), function (tab) {
      tab.addEventListener('click', function () { focusView(tab.getAttribute('data-view')); });
    });
    var fsBtn = document.getElementById('btnFullscreen');
    fsBtn.addEventListener('click', function () {
      try {
        if (!document.fullscreenElement) {
          var fn = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
          if (fn) fn.call(document.documentElement);
          else toast('当前浏览器不支持全屏 API。');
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
      renderQuestions();
      renderTray();
      updateCounts();
      renderMinimap();
      bindUI();
      initAudioUI();
      bindClickSfx();
      try { init3D(); } catch (err) {
        webglError = err.message;
        document.getElementById('viewport').innerHTML =
          '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#93a3b5;' +
          'background:#0b1420;font-size:14px;text-align:center;padding:24px">' +
          '当前环境不支持 WebGL，3D 场景无法渲染。<br>线索栏与推理提交功能仍可正常使用。</div>';
      }
      window.__gameRainy = {
        getCase: function () { return caseData; },
        getCollected: function () { return Array.from(collected); },
        collect: collect, collectAll: collectAll,
        showDetail: showDetail, openPhotos: openPhotos, closePhotos: closePhotos,
        focusView: focusView, getActiveView: function () { return activeView; },
        switchScene: switchScene, getActiveScene: function () { return activeView; },
        openSubmit: openSubmit, openVideo: openVideo, closeVideo: closeVideo,
        getAudio: function () { return window.AudioRainy; },
        getVoiceOn: function () { return voiceOn; },
        submit: function (values) {
          var r = window.PhysicsRainy.validateSubmission(caseData, values);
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

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
