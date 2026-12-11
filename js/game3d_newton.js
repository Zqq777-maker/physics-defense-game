/*
 * game3d_newton.js —— 《牛顿电梯·死亡自由落体》控制层
 * 3D 轿厢 → 点击装置收集线索 → 三锁依次解锁（密码键盘 / 数字+选项）→
 * 错误则震动+自由落体+死亡窗口；三锁全对则开门+逃脱窗口。
 * 全流程自然语音播报；电梯平面图随解锁状态更新。
 */
(function () {
  'use strict';

  var caseData = null;
  var collected = new Set();
  var unlocked = new Set();
  var currentLock = 'lock1';
  var sceneCtx = null;
  var renderer = null, camera = null, controls = null, raycaster = null;
  var pointerStart = null, toastTimer = null, subtitleTimer = null;
  var voiceOn = true;
  var activeView = 'overview';
  var webglError = null;
  var answer = [];
  var answerChoice = null;
  var animMode = null; // 'shake' | 'fall' | 'open' | 'descend'
  var animT = 0;
  var descendOffset = 0;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function A() { return window.AudioNewton; }
  function speak(text, speaker, clipId) { if (voiceOn && A()) A().speak(text, speaker || 'narrator', clipId); }

  function toast(msg) {
    var el = document.getElementById('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }
  function updateSubtitle(text) {
    var el = document.getElementById('subtitleBar'); if (!el || !text) return;
    el.textContent = text; el.classList.remove('soft');
    clearTimeout(subtitleTimer);
    subtitleTimer = setTimeout(function () { el.classList.add('soft'); }, 5000);
  }
  function loadCase() {
    return fetch('data/newton_elevator.json')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .catch(function () { if (window.CASE_NEWTON) return window.CASE_NEWTON; throw new Error('案件数据加载失败'); });
  }
  function lockById(id) { return (caseData.locks || []).filter(function (l) { return l.id === id; })[0] || {}; }
  function markersOf(lockId) { return (caseData.markers || []).filter(function (m) { return m.lockId === lockId; }); }
  function firstUnlocked() {
    var ls = caseData.locks || [];
    for (var i = 0; i < ls.length; i += 1) if (!unlocked.has(ls[i].id)) return ls[i].id;
    return null;
  }

  function renderHeader() {
    document.getElementById('caseTitle').textContent = '《' + caseData.title + '》';
    document.getElementById('caseDomain').textContent = (caseData.physics_domain || []).join(' · ');
    document.getElementById('briefing').textContent = caseData.scene || '';
    document.getElementById('clueCount').textContent = '0/' + (caseData.markers || []).length;
  }

  /** 三锁进度条 */
  function renderProgress() {
    var host = document.getElementById('lockProgress');
    if (!host || !caseData) return;
    host.innerHTML = (caseData.locks || []).map(function (l) {
      var done = unlocked.has(l.id);
      var active = !done && currentLock === l.id;
      return '<div class="lock-chip ' + (done ? 'done' : (active ? 'active' : '')) + '">' +
        '<span class="lc-num">' + (done ? '✓' : l.index) + '</span>' +
        '<span>' + esc(l.name) + '</span></div>';
    }).join('');
  }

  /** 电梯平面图：左=第一锁 右=第二锁 上=门(第三锁) */
  function renderMinimap() {
    var host = document.getElementById('minimapSvg');
    if (!host || !caseData) return;
    function color(id) { return unlocked.has(id) ? '#6fbf8a' : '#d4a54a'; }
    function node(x, y, id, label, sub) {
      var c = color(id);
      return '<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + c + '" stroke="#0a1420" stroke-width="2"/>' +
        '<text x="' + x + '" y="' + (y + 3) + '" font-size="9" text-anchor="middle" fill="#0a1420" font-weight="800">✓</text>' +
        '<text x="' + x + '" y="' + (y + 24) + '" font-size="8" text-anchor="middle" fill="#dbe6f0">' + label + '</text>' +
        '<text x="' + x + '" y="' + (y + 34) + '" font-size="6.5" text-anchor="middle" fill="#8fa6ba">' + sub + '</text>';
    }
    host.innerHTML =
      '<svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="电梯轿厢平面图">' +
        '<rect x="34" y="16" width="132" height="112" rx="6" fill="#10202f" stroke="#3d536b" stroke-width="2"/>' +
        '<text x="100" y="12" font-size="7" text-anchor="middle" fill="#7f97ac">轿厢俯视图 · CABIN</text>' +
        // 门（上方）
        '<rect x="82" y="18" width="36" height="5" fill="#55e3ff" opacity="0.7"/>' +
        '<text x="100" y="32" font-size="6.5" text-anchor="middle" fill="#55e3ff">电梯门</text>' +
        // 三锁节点
        node(52, 74, 'lock1', '第一锁', '斜面拉力') +
        node(148, 74, 'lock2', '第二锁', '直道斜面') +
        node(100, 56, 'lock3', '第三锁', '斜面+水平道') +
        // 玩家
        '<circle cx="100" cy="100" r="7" fill="#55e3ff" opacity="0.85"/>' +
        '<text x="100" y="103" font-size="7" text-anchor="middle" fill="#08202c" font-weight="800">你</text>' +
        // 连接线
        '<line x1="100" y1="100" x2="52" y2="74" stroke="#3d536b" stroke-width="0.8" stroke-dasharray="2 2"/>' +
        '<line x1="100" y1="100" x2="148" y2="74" stroke="#3d536b" stroke-width="0.8" stroke-dasharray="2 2"/>' +
        '<line x1="100" y1="100" x2="100" y2="56" stroke="#3d536b" stroke-width="0.8" stroke-dasharray="2 2"/>' +
      '</svg>';
  }

  /** 点击线索：收集 + 详情 + 朗读 */
  function collect(clueId) {
    var m = (caseData.markers || []).filter(function (x) { return x.id === clueId; })[0];
    if (!m) return false;
    var isNew = !collected.has(clueId);
    if (isNew) {
      collected.add(clueId);
      document.getElementById('clueCount').textContent = collected.size + '/' + (caseData.markers || []).length;
      renderMinimap();
    }
    showDetail(clueId);
    if (isNew) {
      updateSubtitle('已记录线索：' + m.label + ' — ' + m.title);
      speak(m.voiceText || m.content, m.speaker, 'clue_' + m.id);
      var ms = markersOf(m.lockId);
      var got = ms.filter(function (x) { return collected.has(x.id); }).length;
      if (got === ms.length) {
        toast('「' + lockById(m.lockId).name + '」条件已集齐，可以解锁了。');
      }
    }
    return true;
  }

  function showDetail(clueId) {
    var m = (caseData.markers || []).filter(function (x) { return x.id === clueId; })[0];
    if (!m) return;
    document.getElementById('detailIcon').textContent = m.icon || '📄';
    document.getElementById('detailTitle').textContent = m.title || '';
    document.getElementById('detailType').textContent = (lockById(m.lockId).name || '') + ' · ' + m.label;
    document.getElementById('detailContent').textContent = m.content || '';
    document.getElementById('detailSource').textContent = '来源：' + m.label;
    var rp = document.getElementById('btnReplayVoice');
    if (rp) rp.classList.remove('hidden');
    var card = document.getElementById('detailCard');
    if (window.PanelZoom) window.PanelZoom.collapse(card);
    card.setAttribute('data-clip', 'clue_' + m.id);
    card.setAttribute('data-speaker', m.speaker || 'narrator');
    card.setAttribute('data-voice-text', m.voiceText || m.content || '');
    card.classList.remove('hidden');
  }
  function closeDetail() {
    var card = document.getElementById('detailCard');
    if (window.PanelZoom) window.PanelZoom.collapse(card);
    card.classList.add('hidden');
  }

  // ---------- 3D 场景 ----------
  function init3D() {
    if (!window.THREE || !THREE.WebGLRenderer) throw new Error('Three.js 未加载');
    if (!window.Scene3DNewton) throw new Error('3D 场景模块未加载');
    var viewport = document.getElementById('viewport');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    if (THREE.ACESFilmicToneMapping) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.96; }
    viewport.appendChild(renderer.domElement);

    camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 120);
    sceneCtx = Scene3DNewton.build(caseData);
    focusView('overview', true);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.minDistance = 3; controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI / 2.02;
    controls.update();
    raycaster = new THREE.Raycaster();
    bindScenePointer();
    window.addEventListener('resize', onResize);
    animate();
  }

  function focusView(id, silent) {
    var views = caseData.views || [];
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
  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  function pickTarget(x, y) {
    if (!raycaster || !sceneCtx) return null;
    var rect = renderer.domElement.getBoundingClientRect();
    var ndc = new THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    var hits = raycaster.intersectObjects(sceneCtx.clickMeshes || [], false);
    if (hits.length) return hits[0].object.userData.clickTarget || null;
    return null;
  }
  function bindScenePointer() {
    var el = renderer.domElement;
    el.addEventListener('pointerdown', function (e) { pointerStart = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', function (e) {
      if (!pointerStart) return;
      var moved = Math.hypot(e.clientX - pointerStart.x, e.clientY - pointerStart.y);
      pointerStart = null;
      if (moved > 7 || animMode) return;
      var t = pickTarget(e.clientX, e.clientY);
      if (!t) return;
      if (t.type === 'clue') collect(t.clueId);
      else if (t.type === 'lock') {
        var lid = t.lockId;
        if (lid !== currentLock) {
          if (unlocked.has(lid)) toast('这道锁已经解开了。');
          else toast('必须先解开前面的锁。');
          return;
        }
        openLock(lid);
      }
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
      (sceneCtx.hotspots || []).forEach(function (h, i) {
        var ud = h.userData;
        if (!ud || !ud.core) return;
        if (collected.has(ud.id)) { ud.core.material.color.set(0x6fbf8a); ud.core.material.emissive.set(0x6fbf8a); }
        var ph = t * 1.7 + i * 0.6;
        ud.halo.scale.setScalar(1 + 0.16 * Math.sin(ph));
        ud.pulse.scale.setScalar(1 + ((t * 0.5 + i * 0.17) % 1) * 1.4);
      });
      // 门锁灯：当前锁红色闪烁，已解锁绿色
      var lamp = sceneCtx.lockGroups.lock3.userData.lockLamp;
      if (lamp) {
        if (unlocked.has('lock3')) { lamp.material.color.set(0x6fbf8a); lamp.material.emissive.set(0x6fbf8a); lamp.material.emissiveIntensity = 0.9; }
        else { lamp.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 4); }
      }
    }
    // 动画模式
    if (animMode === 'descend') {
      // 第二锁解开：闪光 + 轻微震动，轿厢开始持续下行
      animT += 0.02;
      descendOffset = Math.min(1.4, descendOffset + 0.028);
      sceneCtx.group.position.x = animT < 1.4 ? (Math.random() - 0.5) * 0.06 * (1.4 - animT) : 0;
      sceneCtx.group.position.y = -descendOffset + (animT < 1.4 ? Math.sin(animT * 14) * 0.02 : 0);
      sceneCtx.cabin.descentGlow.intensity = Math.max(0, 2.2 * (1 - animT));
      if (animT > 1.4) { animMode = null; animT = 0; }
    } else if (animMode === 'shake') {
      animT += 0.05;
      var amp = Math.max(0, 1 - animT / 1.2) * 0.12;
      sceneCtx.group.position.x = (Math.random() - 0.5) * amp;
      sceneCtx.group.position.y = -descendOffset + (Math.random() - 0.5) * amp;
    } else if (animMode === 'fall') {
      animT += 0.018;
      sceneCtx.group.position.y = -descendOffset - animT * animT * 9;
      sceneCtx.group.rotation.z = Math.sin(animT * 5) * 0.03;
    } else if (animMode === 'open') {
      animT = Math.min(1, animT + 0.012);
      var d = sceneCtx.cabin.doors;
      d[0].position.x = d[0].userData.baseX - animT * 3.2;
      d[1].position.x = d[1].userData.baseX + animT * 3.2;
      sceneCtx.cabin.corridor.visible = true;
      sceneCtx.cabin.corridorGlow.intensity = animT * 1.2;
    } else {
      sceneCtx.group.position.x = 0;
      sceneCtx.group.position.y = -descendOffset;
      sceneCtx.group.rotation.z = 0;
    }
    if (controls && animMode !== 'fall') controls.update();
    renderer.render(sceneCtx.scene, camera);
  }

  // ---------- 密码输入 ----------
  function openLock(lockId) {
    closeDetail();
    var lock = lockById(lockId);
    document.getElementById('lockModalTitle').textContent = '第 ' + lock.index + ' 道锁 · ' + lock.name;
    document.getElementById('lockModalSub').textContent = lock.imageTitle || '';
    document.getElementById('lockRule').textContent = lock.answerLabel || '';
    document.getElementById('collectedNote').textContent =
      '已收集 ' + markersOf(lockId).filter(function (m) { return collected.has(m.id); }).length + '/' + markersOf(lockId).length + ' 条条件';
    answer = [];
    answerChoice = null;
    var isChoice = lock.answerKind === 'digit_and_choice';
    // 答案格
    var digits = lock.answerDigits || 5;
    var aa = document.getElementById('answerArea');
    aa.innerHTML = Array.apply(null, Array(digits)).map(function (_, i) {
      return '<div class="answer-cell' + (i === 0 ? ' active' : '') + '" data-i="' + i + '"></div>';
    }).join('');
    // 数字键盘
    var keys = ['1','2','3','4','5','6','7','8','9','清除','0','⌫'];
    document.getElementById('keypad').innerHTML = keys.map(function (k) {
      return '<button type="button" class="key' + (k === '清除' || k === '⌫' ? ' fn' : '') + '" data-k="' + k + '">' + k + '</button>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#keypad .key'), function (btn) {
      btn.addEventListener('click', function () { onKey(btn.getAttribute('data-k'), digits); });
    });
    // 第三锁选项
    var ca = document.getElementById('choiceArea');
    if (isChoice) {
      ca.classList.remove('hidden');
      ca.innerHTML = (lock.choices || []).map(function (c) {
        return '<button type="button" class="choice-btn" data-c="' + c.id + '">' + c.label + '</button>';
      }).join('');
      Array.prototype.forEach.call(ca.querySelectorAll('.choice-btn'), function (btn) {
        btn.addEventListener('click', function () {
          answerChoice = btn.getAttribute('data-c');
          Array.prototype.forEach.call(ca.querySelectorAll('.choice-btn'), function (b) { b.classList.remove('selected'); });
          btn.classList.add('selected');
          speak(btn.textContent, 'narrator');
        });
      });
    } else ca.classList.add('hidden');
    document.getElementById('lockMask').classList.remove('hidden');
    speak(lock.voiceHint, 'system', 'hint_' + lockId);
  }
  function onKey(k, digits) {
    if (k === '清除') { answer = []; }
    else if (k === '⌫') { answer.pop(); }
    else if (/^\d$/.test(k) && answer.length < digits) { answer.push(k); }
    renderAnswer(digits);
  }
  function renderAnswer(digits) {
    var cells = document.querySelectorAll('#answerArea .answer-cell');
    Array.prototype.forEach.call(cells, function (c, i) {
      var v = answer[i] || '';
      c.textContent = v;
      c.classList.toggle('filled', !!v);
      c.classList.toggle('active', i === answer.length);
    });
  }
  function closeLock() { document.getElementById('lockMask').classList.add('hidden'); }

  function submitLock() {
    var lock = lockById(currentLock);
    var isChoice = lock.answerKind === 'digit_and_choice';
    var value = answer.join('');
    var sub = isChoice ? { digit: value, choice: answerChoice } : { value: value };
    var result = window.PhysicsNewton.checkLock(caseData, currentLock, sub);
    if (result.ok) {
      closeLock();
      var solved = currentLock;
      unlocked.add(solved);
      renderProgress(); renderMinimap();
      if (solved === 'lock2') {
        animMode = 'descend'; animT = 0;
        if (sceneCtx && sceneCtx.cabin.floorLabels) {
          sceneCtx.cabin.floorLabels.up.visible = false;
          sceneCtx.cabin.floorLabels.down.visible = true;
        }
        updateSubtitle('第二道锁已解开 · 电梯开始向下运行……');
      }
      speak((caseData.solutions[solved] || {}).conclusion || '解锁成功', 'narrator', 'solve_' + solved);
      var next = firstUnlocked();
      if (!next) { escapeGame(); }
      else {
        currentLock = next;
        renderProgress();
        toast('第 ' + lock.index + ' 道锁已解开！下一道锁已激活。');
        updateSubtitle('解锁成功。' + lockById(next).name + ' 已激活。');
        focusView(lockById(next).view || next);
      }
    } else {
      closeLock();
      playDeath();
    }
  }

  function playDeath() {
    animMode = 'shake'; animT = 0;
    speak('密码错误。钢缆断裂，电梯开始自由落体。', 'system', 'wrong');
    var mask = document.getElementById('deathMask');
    mask.classList.remove('hidden');
    mask.classList.add('shake');
    document.getElementById('deathText').textContent = caseData.endings.death.text;
    setTimeout(function () {
      mask.classList.remove('shake');
      mask.classList.add('falling');
      animMode = 'fall'; animT = 0;
      setTimeout(function () {
        var e = caseData.endings.death;
        speak(e.voiceText, 'system', 'end_death');
        document.getElementById('deathTitle').textContent = e.title;
      }, 600);
    }, 850);
  }

  function escapeGame() {
    animMode = 'open'; animT = 0;
    updateSubtitle('三道锁全部解开，电梯门缓缓打开……');
    var e = caseData.endings.escape;
    speak(e.voiceText, 'system', 'end_escape');
    setTimeout(function () {
      document.getElementById('escapeTitle').textContent = e.title;
      document.getElementById('escapeText').textContent = e.text;
      document.getElementById('escapeMask').classList.remove('hidden');
    }, 1600);
  }

  function resetGame() {
    collected.clear(); unlocked.clear();
    currentLock = 'lock1';
    animMode = null; animT = 0; descendOffset = 0;
    document.getElementById('deathMask').classList.add('hidden');
    document.getElementById('deathMask').classList.remove('shake', 'falling');
    document.getElementById('escapeMask').classList.add('hidden');
    if (sceneCtx) {
      sceneCtx.group.position.set(0, 0, 0); sceneCtx.group.rotation.z = 0;
      var d = sceneCtx.cabin.doors;
      d[0].position.x = d[0].userData.baseX; d[1].position.x = d[1].userData.baseX;
      sceneCtx.cabin.corridor.visible = false;
      sceneCtx.cabin.corridorGlow.intensity = 0;
      sceneCtx.cabin.descentGlow.intensity = 0;
      if (sceneCtx.cabin.floorLabels) {
        sceneCtx.cabin.floorLabels.up.visible = true;
        sceneCtx.cabin.floorLabels.down.visible = false;
      }
    }
    document.getElementById('clueCount').textContent = '0/' + (caseData.markers || []).length;
    renderProgress(); renderMinimap();
    focusView('overview', true);
    updateSubtitle('重新挑战：三道锁依次解开。');
  }

  // ---------- 音频控件 ----------
  function initAudioUI() {
    if (!A()) return;
    A().init(caseData);
    var bMain = document.getElementById('btnAudioToggle');
    var bAmb = document.getElementById('btnAmbientToggle');
    var bVoice = document.getElementById('btnVoiceToggle');
    var slider = document.getElementById('audioVolume');
    var volText = document.getElementById('audioVolumeText');
    function sync() {
      if (bMain) { bMain.textContent = A().isEnabled() ? '🔊 声音开' : '🔇 声音关'; bMain.classList.toggle('off', !A().isEnabled()); }
      if (bAmb) { bAmb.textContent = A().getAmbientOn() ? '背景音乐：开' : '背景音乐：关'; bAmb.classList.toggle('off', !A().getAmbientOn()); }
      if (bVoice) { bVoice.textContent = voiceOn ? '语音播报：开' : '语音播报：关'; bVoice.classList.toggle('off', !voiceOn); }
      var sb = document.getElementById('btnSpeakBrief'); if (sb) sb.classList.toggle('off', !voiceOn);
      if (slider) slider.value = Math.round(A().getVolume() * 100);
      if (volText) volText.textContent = Math.round(A().getVolume() * 100) + '%';
    }
    if (bMain) bMain.addEventListener('click', function () { A().setEnabled(!A().isEnabled()); if (!A().isEnabled()) A().stopSpeak(); sync(); });
    if (bAmb) bAmb.addEventListener('click', function () { A().setAmbient(!A().getAmbientOn()); sync(); });
    if (bVoice) bVoice.addEventListener('click', function () { voiceOn = !voiceOn; if (!voiceOn) A().stopSpeak(); sync(); });
    if (slider) slider.addEventListener('input', function () { A().setVolume(Number(slider.value) / 100); if (volText) volText.textContent = slider.value + '%'; });
    sync();
  }
  function bindClickSfx() {
    document.addEventListener('click', function (e) {
      if (!A() || !A().isEnabled()) return;
      var el = e.target;
      while (el && el !== document) {
        if (el.nodeType === 1 && (el.tagName === 'BUTTON' || (el.classList && (
          el.classList.contains('view-tab') || el.classList.contains('choice-btn'))))) { A().click(); return; }
        el = el.parentNode;
      }
    }, true);
  }

  function bindUI() {
    document.getElementById('btnCloseDetail').addEventListener('click', closeDetail);
    document.getElementById('btnCloseLock').addEventListener('click', closeLock);
    document.getElementById('lockMask').addEventListener('click', function (e) { if (e.target === this) closeLock(); });
    document.getElementById('btnUnlock').addEventListener('click', submitLock);
    document.getElementById('btnHintVoice').addEventListener('click', function () {
      var l = lockById(currentLock);
      speak(l.voiceHint || l.answerLabel, 'system', 'note_' + currentLock);
    });
    var rp = document.getElementById('btnReplayVoice');
    if (rp) rp.addEventListener('click', function () {
      var c = document.getElementById('detailCard');
      speak(c.getAttribute('data-voice-text') || '', c.getAttribute('data-speaker') || 'narrator', c.getAttribute('data-clip'));
    });
    var sb = document.getElementById('btnSpeakBrief');
    if (sb) sb.addEventListener('click', function () {
      if (!A()) return;
      if (!voiceOn) { toast('语音播报已关闭，请先在声音面板打开。'); return; }
      A().speakBrief(); sb.classList.add('speaking');
      clearTimeout(sb._t); sb._t = setTimeout(function () { sb.classList.remove('speaking'); }, 12000);
    });
    document.getElementById('btnRetry').addEventListener('click', resetGame);
    document.getElementById('btnReplay').addEventListener('click', resetGame);
    Array.prototype.forEach.call(document.querySelectorAll('.view-tab'), function (tab) {
      tab.addEventListener('click', function () { focusView(tab.getAttribute('data-view')); });
    });
    var fs = document.getElementById('btnFullscreen');
    fs.addEventListener('click', function () {
      try {
        if (!document.fullscreenElement) { var fn = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen; if (fn) fn.call(document.documentElement); }
        else { var ex = document.exitFullscreen || document.webkitExitFullscreen; if (ex) ex.call(document); }
      } catch (e) { toast('全屏切换失败：' + e.message); }
    });
  }

  function init() {
    loadCase().then(function (data) {
      caseData = data;
      renderHeader(); renderProgress(); renderMinimap();
      bindUI(); initAudioUI(); bindClickSfx();
      try { init3D(); } catch (err) {
        webglError = err.message;
        document.getElementById('viewport').innerHTML =
          '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#93a3b5;' +
          'background:#0b1420;font-size:14px;text-align:center;padding:24px">' +
          '当前环境不支持 WebGL，3D 场景无法渲染。<br>三道锁的线索与解锁功能仍可正常使用。</div>';
      }
      window.__gameNewton = {
        getCase: function () { return caseData; },
        getCollected: function () { return Array.from(collected); },
        getUnlocked: function () { return Array.from(unlocked); },
        collect: collect, focusView: focusView, getActiveView: function () { return activeView; },
        openLock: openLock, submitLock: submitLock, resetGame: resetGame,
        getAnswer: function () { return { value: answer.join(''), choice: answerChoice }; },
        getDescendOffset: function () { return descendOffset; },
        getAnimMode: function () { return animMode; },
        pressKey: function (k) { onKey(k, (lockById(currentLock).answerDigits) || 5); },
        choose: function (id) { answerChoice = id; },
        getAudio: function () { return A(); }, getVoiceOn: function () { return voiceOn; },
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
