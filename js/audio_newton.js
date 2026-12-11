/*
 * audio_newton.js —— 《牛顿电梯》音频引擎（自然语音版）
 *
 * 1) 背景音乐：适合解谜的克制氛围乐 —— 缓慢和弦 pad + 稀疏琴键音符，
 *    音量低、不喧宾夺主，不干扰玩家推理。已彻底移除雨声/雷声。
 * 2) UI 点击音效：短促轻点，点击即时反馈。
 * 3) 配音：优先播放预生成的微软神经网络自然语音 mp3（有感情、贴合人物）。
 *    - narrator 晓晓（温暖女声，叙事）
 *    - liu      云希（年轻男声，略快）
 *    - police   云阳（沉稳可靠男声）
 *    找不到对应片段时才降级到浏览器 SpeechSynthesis。
 *    支持案情简报全文朗读、线索证词、视频字幕按时轴配音。
 *
 * 在无 AudioContext / Audio / SpeechSynthesis 的环境（如 Node DOM 自检）
 * 里自动降级为空实现，不抛错。
 */
(function () {
  'use strict';

  var global = typeof window !== 'undefined' ? window : globalThis;
  var caseData = null;
  var ctx = null;
  var master = null;       // 总输出（受开关控制）
  var ambientGain = null;  // 背景音乐增益（受音量滑块控制）
  var sfxGain = null;      // 点击音效增益
  var padNodes = [];       // 和弦 pad 振荡器
  var noteTimer = null;    // 稀疏音符定时器
  var chordTimer = null;   // 和弦切换定时器
  var enabled = true;
  var ambientOn = false;
  var volume = 0.4;
  var lastSubtitleIndex = -1;
  var lastSpokenText = '';
  var currentAudio = null; // 当前正在播放的自然语音

  function cfg() { return (caseData && caseData.audio) || {}; }
  function ambCfg() { return cfg().ambient || {}; }
  function clickCfg() { return cfg().click || {}; }
  function voices() { return cfg().voices || {}; }
  function clips() { return cfg().voiceClips || {}; }

  function haveAudio() {
    if (!global) return false;
    return !!(global.AudioContext || global.webkitAudioContext);
  }
  function haveSpeech() {
    return !!(global && global.speechSynthesis && global.SpeechSynthesisUtterance);
  }
  function haveAudioEl() { return !!(global && global.Audio); }

  function ensureContext() {
    if (!haveAudio()) return null;
    if (!ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      ambientGain = ctx.createGain();
      sfxGain = ctx.createGain();
      ambientGain.connect(master);
      sfxGain.connect(master);
      master.connect(ctx.destination);
      master.gain.value = enabled ? 1 : 0;
      ambientGain.gain.value = 0;
      sfxGain.gain.value = clickCfg().volume === undefined ? 0.18 : clickCfg().volume;
    }
    if (ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  // ---------- 解谜氛围背景音乐（无雨声） ----------
  // 缓慢的小调/大调和弦垫，音色柔和（sine/triangle），音量低；
  // 稀疏的高音琴键点缀，制造悬疑思考氛围而不干扰推理。
  var CHORDS = [
    [146.83, 220.00, 261.63, 349.23], // Dm7  D3 A3 C4 F4
    [130.81, 196.00, 261.63, 329.63], // Cmaj7
    [110.00, 164.81, 220.00, 277.18], // Am7
    [123.47, 185.00, 246.94, 311.13]  // Bm7b5-ish
  ];
  var chordIndex = 0;

  function startPad() {
    if (!ctx || padNodes.length) return;
    var pLevel = ambCfg().padLevel === undefined ? 0.26 : ambCfg().padLevel;
    var padGain = ctx.createGain();
    padGain.gain.value = pLevel;
    padGain.connect(ambientGain);
    var base = CHORDS[0];
    base.forEach(function (f, i) {
      var osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      var og = ctx.createGain();
      og.gain.value = i === 0 ? 0.5 : 0.2;
      // 极缓慢呼吸，避免声音呆板
      var lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.012;
      var lg = ctx.createGain();
      lg.gain.value = 0.02;
      lfo.connect(lg); lg.connect(og.gain);
      osc.connect(og); og.connect(padGain);
      osc.start(); lfo.start();
      padNodes.push({ osc: osc, lfo: lfo });
    });
    padNodes._gain = padGain;
    scheduleChord();
  }

  function scheduleChord() {
    clearInterval(chordTimer);
    var secs = ambCfg().chordSeconds || 9;
    chordTimer = setInterval(function () {
      if (!ctx || !ambientOn) return;
      chordIndex = (chordIndex + 1) % CHORDS.length;
      var chord = CHORDS[chordIndex];
      padNodes.forEach(function (n, i) {
        if (n.osc && chord[i]) n.osc.frequency.setTargetAtTime(chord[i], ctx.currentTime, 1.4);
      });
    }, secs * 1000);
  }

  /** 稀疏琴键点缀：一颗柔和高音，短促衰减 */
  function playNote() {
    if (!ctx || !ambientOn || !enabled) return;
    var scale = [523.25, 587.33, 659.25, 698.46, 783.99]; // C5 D5 E5 F5 G5
    var f = scale[Math.floor(Math.random() * scale.length)];
    var osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    var g = ctx.createGain();
    var nLevel = ambCfg().noteLevel === undefined ? 0.12 : ambCfg().noteLevel;
    var now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(nLevel, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    osc.connect(g); g.connect(ambientGain);
    osc.start(now); osc.stop(now + 2.0);
  }

  function scheduleNote() {
    clearTimeout(noteTimer);
    var lo = (ambCfg().noteMinGap || 5) * 1000;
    var hi = (ambCfg().noteMaxGap || 11) * 1000;
    noteTimer = setTimeout(function () {
      playNote();
      scheduleNote();
    }, lo + Math.random() * Math.max(0, hi - lo));
  }

  /** 启动/停止背景音乐 */
  function setAmbient(on) {
    ambientOn = !!on;
    if (ambientOn) {
      if (!ensureContext()) return false;
      if (padNodes.length === 0) startPad();
      scheduleNote();
      ambientGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.5);
    } else if (ctx && ambientGain) {
      ambientGain.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
      clearTimeout(noteTimer);
      clearInterval(chordTimer);
    }
    return true;
  }

  /** 音量：0~1 */
  function setVolume(v) {
    volume = Math.max(0, Math.min(1, Number(v) || 0));
    if (ctx && ambientGain && ambientOn) ambientGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.12);
    return volume;
  }

  /** 总开关（背景音乐 + 点击音效 + 配音） */
  function setEnabled(on) {
    enabled = !!on;
    if (ctx && master) master.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, 0.12);
    if (!enabled) stopSpeak();
    return enabled;
  }

  /** 点击音效 */
  function click() {
    if (!enabled) return false;
    if (!ensureContext()) return false;
    var f = clickCfg().frequency === undefined ? 880 : clickCfg().frequency;
    var dur = clickCfg().duration === undefined ? 0.07 : clickCfg().duration;
    var osc = ctx.createOscillator();
    osc.type = 'sine';
    var g = ctx.createGain();
    var now = ctx.currentTime;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.9, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g); g.connect(sfxGain);
    osc.start(now); osc.stop(now + dur + 0.02);
    return true;
  }

  // ---------- 自然语音配音 ----------
  /** 选择中文语音（仅作降级兜底，正常走 mp3） */
  function pickVoice(speaker, allVoices) {
    if (!allVoices || !allVoices.length) return null;
    var zh = allVoices.filter(function (v) { return /^zh/i.test(v.lang || ''); });
    var pool = zh.length ? zh : allVoices;
    if (pool.length === 1) return pool[0];
    var wantFemale = speaker === 'narrator';
    var females = pool.filter(function (v) { return /female|女|Xiaoxiao|Yaoyao|Mei| Ting/i.test(v.name || ''); });
    var males = pool.filter(function (v) { return /male|男|Yunxi|Yunyang|Kangkang|Daniel|George/i.test(v.name || ''); });
    if (wantFemale && females.length) return females[0];
    if (!wantFemale && males.length) return males[0];
    var order = { narrator: 0, liu: 1, police: 2 };
    return pool[(order[speaker] || 0) % pool.length];
  }

  /** 降级：浏览器机械语音（仅在无 mp3 片段时使用） */
  function speakFallback(text, speaker) {
    if (!haveSpeech()) return false;
    try {
      global.speechSynthesis.cancel();
      var u = new global.SpeechSynthesisUtterance(String(text));
      var v = voices()[speaker] || {};
      u.lang = 'zh-CN';
      u.pitch = v.pitch === undefined ? 1 : v.pitch;
      u.rate = v.rate === undefined ? 1 : v.rate;
      u.volume = v.volume === undefined ? 1 : v.volume;
      var all = global.speechSynthesis.getVoices ? global.speechSynthesis.getVoices() : [];
      var picked = pickVoice(speaker, all);
      if (picked) u.voice = picked;
      global.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }

  function stopSpeak() {
    lastSpokenText = '';
    if (currentAudio) {
      try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (e) {}
      currentAudio = null;
    }
    if (haveSpeech()) { try { global.speechSynthesis.cancel(); } catch (e) {} }
  }

  /**
   * 朗读文本。
   * @param {string} text 文本（用于匹配片段 / 降级朗读）
   * @param {string} speaker narrator|liu|police
   * @param {string} [clipId] 显式指定片段 id（简报=brief，字幕=sub_i 等）
   * @returns {boolean} 是否成功发起朗读
   */
  function speak(text, speaker, clipId) {
    if (!enabled || !text) return false;
    lastSpokenText = String(text);
    speaker = speaker || 'narrator';

    // 1) 优先自然语音 mp3
    var store = clips();
    var key = clipId;
    if (!key || !store[key]) key = findClipKey(String(text), speaker, store);
    if (key && store[key] && haveAudioEl()) {
      stopSpeak();
      try {
        var audio = new global.Audio(store[key].file);
        var vv = cfg().voiceVolume === undefined ? 1 : cfg().voiceVolume;
        audio.volume = Math.max(0, Math.min(1, vv));
        currentAudio = audio;
        var played = audio.play();
        if (played && typeof played.catch === 'function') {
          played.catch(function () { speakFallback(text, speaker); });
        }
        return true;
      } catch (e) { /* 落到降级 */ }
    }
    // 2) 降级机械语音
    return speakFallback(text, speaker);
  }

  /** 按文本/说话人匹配片段 key（精确 → 包含 → 说话人首个） */
  function findClipKey(text, speaker, store) {
    var normText = String(text).replace(/\s+/g, '');
    var keys = Object.keys(store);
    var i, k;
    for (i = 0; i < keys.length; i += 1) {
      k = keys[i];
      if (String(store[k].text || '').replace(/\s+/g, '') === normText) return k;
    }
    for (i = 0; i < keys.length; i += 1) {
      k = keys[i];
      var st = String(store[k].text || '').replace(/\s+/g, '');
      if (normText && (normText.indexOf(st) >= 0 || st.indexOf(normText) >= 0)) return k;
    }
    for (i = 0; i < keys.length; i += 1) {
      k = keys[i];
      if (store[k].speaker === speaker) return k;
    }
    return null;
  }

  /** 朗读案情简报全文 */
  function speakBrief() {
    var s = (caseData && caseData.scene) || '';
    return speak(s, 'narrator', 'brief');
  }

  /** 视频字幕按时间轴配音：同一句不重复朗读 */
  function syncVideoTime(currentSeconds, subtitles) {
    if (!enabled || !Array.isArray(subtitles)) return null;
    var t = Number(currentSeconds) || 0;
    var idx = -1;
    for (var i = 0; i < subtitles.length; i += 1) {
      if (t >= subtitles[i].time) idx = i; else break;
    }
    if (idx < 0 || idx === lastSubtitleIndex) return null;
    lastSubtitleIndex = idx;
    var sub = subtitles[idx];
    speak(sub.text, sub.speaker || 'narrator', 'sub_' + idx);
    return sub;
  }

  function resetVideo() { lastSubtitleIndex = -1; }

  function init(data) {
    caseData = data || caseData;
    var a = ambCfg();
    volume = a.defaultVolume === undefined ? 0.4 : a.defaultVolume;
    enabled = true;
    if (a.defaultOn === true && haveAudio()) setAmbient(true);
    return {
      hasAudio: haveAudio(), hasSpeech: haveSpeech(), hasAudioEl: haveAudioEl(),
      voiceMode: cfg().voiceMode || 'fallback',
      clipCount: Object.keys(clips()).length,
      enabled: enabled, ambientOn: ambientOn, volume: volume
    };
  }

  global.AudioNewton = {
    init: init,
    setAmbient: setAmbient, getAmbientOn: function () { return ambientOn; },
    setVolume: setVolume, getVolume: function () { return volume; },
    setEnabled: setEnabled, isEnabled: function () { return enabled; },
    click: click,
    speak: speak, speakBrief: speakBrief, stopSpeak: stopSpeak,
    getLastSpoken: function () { return lastSpokenText; },
    getClip: function (k) { return clips()[k] || null; },
    getClips: function () { return clips(); },
    syncVideoTime: syncVideoTime, resetVideo: resetVideo,
    hasAudio: haveAudio, hasSpeech: haveSpeech, hasAudioEl: haveAudioEl
  };
})();
