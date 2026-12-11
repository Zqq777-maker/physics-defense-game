/* DOM 端到端自检：node js/dom_rainy-test.js
 * jsdom 加载 rainy.html：视角导航 → 线索收集(含口供配音) → 照片 → 两道题 → 评分 → 视频字幕配音 → 音频控件。 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('C:/Users/Zqq/.workbuddy/binaries/node/versions/22.22.2-3/node_modules/@tencent/slidep/node_modules/jsdom');
const root = __dirname;
const html = fs.readFileSync(path.join(root, '..', 'rainy.html'), 'utf8');
const dom = new JSDOM(html, { url: 'file:///game/rainy.html', runScripts: 'outside-only' });
const w = dom.window;
const d = w.document;

w.fetch = () => Promise.reject(new Error('测试环境禁用 fetch，使用兜底数据'));
w.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
w.HTMLMediaElement.prototype.pause = function () {};
w.HTMLCanvasElement.prototype.getContext = function () {
  const noop = () => {};
  return {
    clearRect: noop, fillRect: noop, strokeRect: noop, fillText: noop, beginPath: noop, arc: noop,
    measureText: () => ({ width: 20 }), font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, textBaseline: ''
  };
};
w.requestAnimationFrame = () => 0;
w.cancelAnimationFrame = () => {};

// 记录自然语音 mp3 播放（DOM 自检环境无真实音频）
const spoken = [];
function FakeAudio(src) {
  this.src = src;
  this.volume = 1;
  this.play = function () {
    const A = w.AudioRainy;
    const clips = A ? A.getClips() : {};
    let text = src, speaker = 'narrator';
    Object.keys(clips).forEach((k) => { if (clips[k].file === src) { text = clips[k].text; speaker = clips[k].speaker; } });
    // 用 pitch 字段承载音色语义，供下方断言复用
    const pitch = speaker === 'liu' ? 1.42 : (speaker === 'police' ? 0.76 : 1);
    const rate = speaker === 'liu' ? 1.18 : (speaker === 'police' ? 0.9 : 1);
    spoken.push({ text: text, src: src, speaker: speaker, pitch: pitch, rate: rate, file: src });
    return Promise.resolve();
  };
  this.pause = function () {};
}
w.Audio = FakeAudio;
// SpeechSynthesis 兜底 mock（正常情况下不会用到）
w.SpeechSynthesisUtterance = function Utterance(text) { this.text = String(text); this.pitch = 1; this.rate = 1; this.volume = 1; };
w.speechSynthesis = {
  speak(u) { spoken.push({ text: u.text, pitch: u.pitch, rate: u.rate, fallback: true }); },
  cancel() {},
  getVoices() { return [{ lang: 'zh-CN', name: 'Microsoft Huihui' }]; }
};

['cases_rainy.js', 'physics_rainy.js', 'scene3d_rainy.js', 'audio_rainy.js', 'panel_zoom.js', 'game3d_rainy.js'].forEach(function (file) {
  w.eval(fs.readFileSync(path.join(root, file), 'utf8'));
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

(async function () {
  await wait(60);
  if (!w.__gameRainy) throw new Error('控制层接口未就绪');
  if (d.getElementById('clueCount').textContent !== '0/5') throw new Error('初始线索计数不对');

  // 1. 视角导航（同一场景内三个视角）
  const tabs = d.querySelectorAll('.view-tab');
  if (tabs.length !== 3) throw new Error('视角导航按钮数量不对');
  click(tabs[1]);
  await wait(10);
  if (w.__gameRainy.getActiveView() !== 'sceneA') throw new Error('未切到案发现场视角');
  if (!tabs[1].classList.contains('active')) throw new Error('案发现场视角标签未激活');
  click(tabs[2]);
  await wait(10);
  if (w.__gameRainy.getActiveView() !== 'sceneB') throw new Error('未切到监控路口视角');
  click(tabs[0]);
  await wait(10);
  if (w.__gameRainy.getActiveView() !== 'overview') throw new Error('未切回全景视角');
  console.log('三视角导航（全景 / 现场 / 监控）正常');

  // 2. 路线示意图：比例标注
  const svgText = d.querySelector('#minimapSvg svg').textContent;
  if (!/垃圾桶/.test(svgText) || !/电线杆/.test(svgText) || !/100 m/.test(svgText) || !/2 m/.test(svgText)) {
    throw new Error('路线示意图缺比例标注');
  }
  console.log('路线示意图含 2m / 100m 比例标注');

  // 3. 音频控件存在
  ['btnAudioToggle', 'btnAmbientToggle', 'btnVoiceToggle', 'audioVolume'].forEach((id) => {
    if (!d.getElementById(id)) throw new Error('音频控件缺失：' + id);
  });
  const A = w.__gameRainy.getAudio();
  if (!A) throw new Error('音频模块未接入');
  click(d.getElementById('btnAudioToggle'));
  await wait(5);
  if (A.isEnabled()) throw new Error('声音总开关未关闭');
  click(d.getElementById('btnAudioToggle'));
  if (!A.isEnabled()) throw new Error('声音总开关未打开');
  click(d.getElementById('btnAmbientToggle'));
  click(d.getElementById('btnVoiceToggle'));
  if (w.__gameRainy.getVoiceOn() !== false) throw new Error('配音开关异常');
  click(d.getElementById('btnVoiceToggle'));
  console.log('音频控件（总开关 / 背景音乐 / 配音 / 音量）正常');

  // 3b. 自然语音 + 解谜氛围配置
  const initInfo = w.__gameRainy.getAudio().init ? null : null;
  const allClips = A.getClips();
  if (Object.keys(allClips).length < 20) throw new Error('自然语音片段数量不足');
  if (!A.getClip('brief') || !/雨夜/.test(A.getClip('brief').text)) throw new Error('缺案情简报朗读片段');
  if (A.getClip('brief').voice !== 'zh-CN-XiaoxiaoNeural') throw new Error('旁白音色不是自然女声');
  if (A.getClip('clue_liu_statement').voice !== 'zh-CN-YunxiNeural') throw new Error('小刘音色不对');
  if (A.getClip('clue_scene_status').voice !== 'zh-CN-YunyangNeural') throw new Error('警察音色不对');
  const caseData = w.__gameRainy.getCase();
  if (caseData.audio.ambient.style !== 'puzzle') throw new Error('背景音乐不是解谜氛围');
  if ('rainLevel' in caseData.audio.ambient || 'thunderLevel' in caseData.audio.ambient) throw new Error('仍残留雨声/雷声配置');
  console.log('自然语音片段 ' + Object.keys(allClips).length + ' 段 + 解谜氛围（无雨声）+ 人物音色匹配');

  // 3c. 案情简报朗读按钮
  const btnBrief = d.getElementById('btnSpeakBrief');
  if (!btnBrief) throw new Error('案情简报朗读按钮缺失');
  click(btnBrief);
  await wait(10);
  if (!btnBrief.classList.contains('speaking')) throw new Error('简报朗读按钮未进入播放态');
  if (!spoken.some((s) => s.src && /brief\.mp3/.test(s.src))) throw new Error('简报未播放自然语音片段');
  console.log('案情简报朗读按钮：点击播放 brief.mp3');

  // 4. 收集线索；小刘口供应触发配音，音色与旁白/警察不同
  w.__gameRainy.collect('vehicle');
  w.__gameRainy.collect('liu_statement');
  w.__gameRainy.collect('scene_status');
  if (d.getElementById('clueCount').textContent !== '3/5') throw new Error('线索未收集');
  if (!spoken.length) throw new Error('口供/证词未配音');
  const liuVoice = spoken.find((s) => /三十六千米/.test(s.text));
  const policeVoice = spoken.find((s) => /勘验|监控损毁/.test(s.text));
  if (!liuVoice) throw new Error('小刘口供未配音');
  if (liuVoice.pitch <= 1 || liuVoice.rate <= 1) throw new Error('小刘音色不贴合年轻紧张形象');
  if (policeVoice && policeVoice.pitch >= 1) throw new Error('警察音色不贴合沉稳形象');
  console.log('人物配音音色：小刘 pitch=' + liuVoice.pitch + ' rate=' + liuVoice.rate +
    ' | 警察 pitch=' + (policeVoice ? policeVoice.pitch : 'n/a'));

  // 5. 监控照片：三张图 + 文字描述
  w.__gameRainy.openPhotos('photos_12');
  await wait(10);
  if (d.getElementById('photoMask').classList.contains('hidden')) throw new Error('照片面板未打开');
  const imgs = d.querySelectorAll('#photoStrip img');
  const descs = d.querySelectorAll('#photoStrip .photo-desc');
  const note = d.getElementById('photoNote').textContent;
  if (imgs.length !== 3 || descs.length !== 3 || !/文字描述/.test(note)) throw new Error('照片或文字描述缺失');
  if (d.getElementById('clueCount').textContent !== '5/5') throw new Error('照片线索未归档');
  w.__gameRainy.closePhotos();
  console.log('监控照片：3 张图 + 每张文字描述 + 汇总描述 正常');

  // 6. 提交表单动态填空
  click(d.getElementById('btnSubmit'));
  await wait(10);
  if (!d.getElementById('q1Fillup').classList.contains('hidden')) throw new Error('第一题填空初始应隐藏');
  if (d.getElementById('q2Fillup').classList.contains('hidden')) throw new Error('第二题填空应始终显示');
  const q1False = Array.from(d.querySelectorAll('input[name="q1Truth"]')).find((e) => e.value === 'not_true');
  q1False.checked = true;
  q1False.dispatchEvent(new w.Event('change', { bubbles: true }));
  await wait(10);
  if (d.getElementById('q1Fillup').classList.contains('hidden')) throw new Error('选不真实后填空未出现');
  const placeholders = Array.from(d.querySelectorAll('#reasonForm input')).map((e) => e.getAttribute('placeholder'));
  if (placeholders.some((p) => /\d/.test(p))) throw new Error('输入框出现数字提示');

  // 7. 正确答案 → 4/4
  d.querySelector('input[name="q1Speed"]').value = '20';
  const q2No = Array.from(d.querySelectorAll('input[name="q2Hit"]')).find((e) => e.value === 'no');
  q2No.checked = true;
  d.querySelector('input[name="q2Speed"]').value = '0';
  d.getElementById('reasonForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await wait(10);
  const resultText = d.getElementById('resultPanel').textContent;
  if (!/判定通过/.test(resultText) || d.querySelector('.score-num').textContent !== '4') throw new Error('评分结果不对');
  ['20 m/s', '100 m', '0 m/s', '事件真实推理过程'].forEach((t) => {
    if (resultText.indexOf(t) < 0) throw new Error('结果缺内容：' + t);
  });
  console.log('两道题评分 4/4 + 真实推理 正常');

  // 8. 视频 + 字幕配音时间轴
  click(d.getElementById('btnPlayVideo'));
  await wait(10);
  if (d.getElementById('videoMask').classList.contains('hidden')) throw new Error('视频弹窗未打开');
  const src = d.getElementById('resultVideo').getAttribute('src');
  const ending = d.getElementById('videoEnding').textContent;
  if (!/case2_reconstruction\.mp4/.test(src || '') || !/摔碎的花盆/.test(ending)) throw new Error('视频或悬念不对');
  const before = spoken.length;
  const video = d.getElementById('resultVideo');
  video.currentTime = 14.2; // 小刘口供字幕
  video.dispatchEvent(new w.Event('timeupdate', { bubbles: true }));
  await wait(5);
  if (spoken.length <= before) throw new Error('视频字幕未触发配音');
  const last = spoken[spoken.length - 1];
  if (!/三十六千米/.test(last.text) || last.pitch <= 1) throw new Error('视频中人物字幕音色不对');
  const caption = d.getElementById('videoCaption').textContent;
  if (!/三十六千米/.test(caption)) throw new Error('视频字幕文本未显示');
  console.log('视频字幕配音：' + last.text + ' | 音色 pitch=' + last.pitch);

  console.log('\n《雨夜斑马线》DOM 端到端自检全部通过。');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
