/* DOM 端到端自检：node js/dom_newton-test.js
 * jsdom 加载 newton.html：线索收集 → 三锁依次解锁 → 错误死亡 → 重置 → 正确逃脱 → 语音片段/地图/按钮。 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('C:/Users/Zqq/.workbuddy/binaries/node/versions/22.22.2-3/node_modules/@tencent/slidep/node_modules/jsdom');
const root = __dirname;
const html = fs.readFileSync(path.join(root, '..', 'newton.html'), 'utf8');
const dom = new JSDOM(html, { url: 'file:///game/newton.html', runScripts: 'outside-only' });
const w = dom.window, d = w.document;

w.fetch = () => Promise.reject(new Error('禁用 fetch，使用兜底数据'));
w.HTMLMediaElement.prototype.play = function(){ return Promise.resolve(); };
w.HTMLMediaElement.prototype.pause = function(){};
w.HTMLCanvasElement.prototype.getContext = function(){
  const noop=()=>{}; return { clearRect:noop,fillRect:noop,strokeRect:noop,fillText:noop,measureText:()=>({width:20}),
    set font(v){},set textBaseline(v){},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){} };
};
w.requestAnimationFrame=()=>0; w.cancelAnimationFrame=()=>{};

// 自然语音 mock：记录播放的 mp3 片段
const spoken=[];
function FakeAudio(src){ this.src=src; this.volume=1; this.play=function(){
  const clips=w.AudioNewton?w.AudioNewton.getClips():{}; let text=src,speaker='narrator';
  Object.keys(clips).forEach(k=>{if(clips[k].file===src){text=clips[k].text;speaker=clips[k].speaker;}});
  spoken.push({src,text,speaker}); return Promise.resolve(); }; this.pause=function(){}; }
w.Audio=FakeAudio;
w.SpeechSynthesisUtterance=function(t){this.text=String(t);this.pitch=1;this.rate=1;this.volume=1;};
w.speechSynthesis={speak(u){spoken.push({text:u.text,fallback:true});},cancel(){},getVoices(){return [{lang:'zh-CN',name:'Huihui'}];}};

['cases_newton.js','physics_newton.js','scene3d_newton.js','audio_newton.js','panel_zoom.js','game3d_newton.js'].forEach(f=>{
  w.eval(fs.readFileSync(path.join(root,f),'utf8'));
});

const wait=ms=>new Promise(r=>setTimeout(r,ms));
const click=el=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));

(async function(){
  await wait(60);
  const G=w.__gameNewton;
  if(!G) throw new Error('控制层接口未就绪');
  if(d.getElementById('clueCount').textContent!=='0/13') throw new Error('初始线索计数不对（应为 0/13）');
  if(d.getElementById('detailText')) throw new Error('线索卡仍有重复的朗读文本');

  // 1. 视角导航
  const tabs=d.querySelectorAll('.view-tab');
  if(tabs.length!==4) throw new Error('视角导航按钮数量不对');
  click(tabs[1]); await wait(5);
  if(G.getActiveView()!=='lock1') throw new Error('未切到第一锁视角');
  click(tabs[0]); await wait(5);
  console.log('四视角导航正常');

  // 2. 地图 + 三锁进度
  const svg=d.querySelector('#minimapSvg svg').textContent;
  if(!/第一锁/.test(svg)||!/第二锁/.test(svg)||!/第三锁/.test(svg)||!/电梯门/.test(svg)) throw new Error('地图缺电梯三锁标注');
  if(d.querySelectorAll('.lock-chip').length!==3) throw new Error('三锁进度条不对');
  console.log('电梯平面图 + 三锁进度正常');

  // 3. 音频配置 + 简报朗读
  ['btnAudioToggle','btnAmbientToggle','btnVoiceToggle','audioVolume','btnSpeakBrief'].forEach(id=>{
    if(!d.getElementById(id)) throw new Error('音频控件缺失:'+id); });
  const clips=w.AudioNewton.getClips();
  if(Object.keys(clips).length<27) throw new Error('自然语音片段不足（应 ≥27 段）');
  if(!w.AudioNewton.getClip('clue_m1_rope')) throw new Error('缺第一锁绳子线索语音');
  if(w.AudioNewton.getClip('clue_m1_rope').voice!=='zh-CN-XiaoxiaoNeural') throw new Error('旁白音色不对');
  const caseData=G.getCase();
  if(caseData.audio.ambient.style!=='puzzle') throw new Error('背景音乐非解谜氛围');
  if('rainLevel' in caseData.audio.ambient) throw new Error('仍残留雨声');
  click(d.getElementById('btnSpeakBrief')); await wait(5);
  if(!spoken.some(s=>/intro\.mp3/.test(s.src))) throw new Error('简报未朗读');
  console.log('自然语音 '+Object.keys(clips).length+' 段 + 解谜氛围 + 简报朗读正常');

  // 4. 线索收集（第一锁）
  const m1=caseData.markers.filter(m=>m.lockId==='lock1');
  m1.forEach(m=>G.collect(m.id));
  if(d.getElementById('clueCount').textContent.split('/')[0]!==String(m1.length)) throw new Error('第一锁线索未收集');
  if(!spoken.some(s=>/clue_m1/.test(s.src))) throw new Error('线索语音未播放');
  console.log('第一锁 '+m1.length+' 条线索收集 + 语音播报正常');

  // 3.5 简报 / 线索全屏放大
  const brief=d.getElementById('briefPanel');
  if(!brief || !brief.classList.contains('zoom-panel')) throw new Error('简报未接入全屏能力');
  click(brief); await wait(5);
  if(!brief.classList.contains('zoomed')) throw new Error('点击简报未全屏放大');
  click(brief.querySelector('.brief-zoom')); await wait(5);
  if(brief.classList.contains('zoomed')) throw new Error('简报全屏按钮未收起');
  const card=d.getElementById('detailCard');
  const zoomBtn=card.querySelector('.zoom-btn');
  if(!zoomBtn) throw new Error('线索卡缺少全屏按钮');
  click(zoomBtn); await wait(5);
  if(!card.classList.contains('zoomed')) throw new Error('线索卡未全屏放大');
  d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true})); await wait(5);
  if(card.classList.contains('zoomed')) throw new Error('Esc 未退出线索全屏');
  console.log('简报 / 线索点击全屏放大 + 按钮与 Esc 收起正常');

  // 5. 顺序限制：第一锁未解不能开第二锁
  G.openLock('lock2');
  click(d.getElementById('btnUnlock')); await wait(5);
  if(G.getUnlocked().length!==0) throw new Error('顺序限制失效');
  d.getElementById('lockMask').classList.add('hidden');

  // 6. 错误密码 → 死亡窗口
  G.openLock('lock1');
  '00000'.split('').forEach(k=>G.pressKey(k));
  G.submitLock(); await wait(10);
  if(d.getElementById('deathMask').classList.contains('hidden')) throw new Error('错误密码未触发死亡窗口');
  console.log('错误密码 → 你已死亡 正常');

  // 7. 重置 → 正确解三锁 → 逃脱
  G.resetGame(); await wait(5);
  if(G.getUnlocked().length!==0 || G.getCollected().length!==0) throw new Error('重置不彻底');
  // 解开每道锁（直接收集线索后输入正确密码）
  const P=w.PhysicsNewton, an=P.analyzeCase(caseData);
  [['lock1',an.lock1.pwd],['lock2',an.lock2.pwd]].forEach(([lid,pwd])=>{
    caseData.markers.filter(m=>m.lockId===lid).forEach(m=>G.collect(m.id));
    G.openLock(lid);
    pwd.split('').forEach(k=>G.pressKey(k));
    G.submitLock();
    if(lid==='lock2' && G.getAnimMode()!=='descend') throw new Error('第二锁解开后电梯未开始下行');
  });
  if(!/整数部分/.test(caseData.locks[1].answerLabel)) throw new Error('第二锁第一位说明未细化');
  // 第三锁：三位数字 + 两个下落选项
  caseData.markers.filter(m=>m.lockId==='lock3').forEach(m=>G.collect(m.id));
  G.openLock('lock3');
  if(d.querySelectorAll('#choiceArea .choice-btn').length!==2) throw new Error('第三锁选项不是两个');
  an.lock3.digit.split('').forEach(k=>G.pressKey(k));
  G.choose(an.lock3.state);
  G.submitLock();
  await wait(1800);
  if(G.getUnlocked().length!==3) throw new Error('三锁未全部解开');
  if(d.getElementById('escapeMask').classList.contains('hidden')) throw new Error('正确解锁未弹出逃脱窗口');
  if(!/逃脱/.test(d.getElementById('escapeTitle').textContent)) throw new Error('逃脱标题不对');
  if(!spoken.some(s=>/end_escape\.mp3/.test(s.src))) throw new Error('逃脱结局语音未播放');
  console.log('三锁正确 → 开门 → 恭喜你已逃脱 + 结局语音 正常');

  console.log('\n《牛顿电梯》DOM 端到端自检全部通过。');
})().catch(e=>{console.error('FAIL',e.message);process.exit(1);});
