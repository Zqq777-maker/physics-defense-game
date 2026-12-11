/* DOM 端到端自检：node js/dom3d-test.js
 * 用 jsdom 加载 index3d.html，验证新叙事流程：
 * 报告归档 → 点击保安回放回忆 → 视频内点击嫌疑人 → 线索栏 6/6 →
 * 详情卡、无数字提示的提交表单、评分与真实推理过程展示。WebGL 缺失时走降级分支。 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('C:/Users/Zqq/.workbuddy/binaries/node/versions/22.22.2-3/node_modules/@tencent/slidep/node_modules/jsdom');

const root = __dirname;
const html = fs.readFileSync(path.join(root, '..', 'index3d.html'), 'utf8');
const dom = new JSDOM(html, { url: 'file:///game/index3d.html', runScripts: 'outside-only' });
const w = dom.window;
const d = w.document;

w.fetch = () => Promise.reject(new Error('测试环境禁用 fetch，使用兜底数据'));
w.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
w.HTMLMediaElement.prototype.pause = function () { };

// jsdom 无 canvas：提供最小 2D mock，并冻结动画帧便于测试
w.HTMLCanvasElement.prototype.getContext = function () {
  var noop = function () {};
  return {
    createLinearGradient: function () { return { addColorStop: noop }; },
    fillRect: noop, beginPath: noop, moveTo: noop, lineTo: noop,
    stroke: noop, fill: noop, arc: noop, arcTo: noop, rect: noop, closePath: noop,
    save: noop, restore: noop, strokeRect: noop, setLineDash: noop,
    fillText: noop, measureText: function () { return { width: 20 }; },
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, textAlign: '', textBaseline: ''
  };
};
w.requestAnimationFrame = function () { return 0; };
w.cancelAnimationFrame = function () {};

['cases.js', 'physics.js', 'scene3d.js', 'frictionExperiment.js', 'forceAnalysis.js', 'panel_zoom.js', 'game3d.js'].forEach(function (file) {
  w.eval(fs.readFileSync(path.join(root, file), 'utf8'));
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

(async function () {
  await wait(60);

  // 1. 初始状态
  const viewport = d.getElementById('viewport');
  const initial = d.getElementById('clueCount').textContent;
  const initialSlots = d.querySelectorAll('#traySlots .tray-slot.empty').length;
  console.log('3D 容器 =', !!viewport, '| 初始线索 =', initial, '| 空线索格 =', initialSlots);
  if (!viewport || initial !== '0/6' || initialSlots !== 6) throw new Error('初始状态不对');
  if (!w.__game3d) throw new Error('控制层接口未就绪');
  if (!d.getElementById('recallVideo') || !d.getElementById('suspectHotspot')) throw new Error('回忆视频结构缺失');

  // 2. 2D 平面示意图 + 警方线索入口（可交互实验 + 地面纸质报告）
  const svg = d.querySelector('#minimapSvg svg');
  const svgText = svg ? svg.textContent : '';
  console.log('平面示意图 =', !!svg, '| 含大门/原位 =', /大门/.test(svgText), /原位/.test(svgText));
  if (!svg || !/大门/.test(svgText) || !/原位/.test(svgText)) throw new Error('平面示意图缺失');

  const paperMarkers = w.__game3d.getCase().markers.filter((m) => m.form === 'paper');
  const expMarkers = w.__game3d.getCase().markers.filter((m) => m.form === 'experiment');
  console.log('纸质报告 =', paperMarkers.length, '| 实验区 =', expMarkers.length);
  if (paperMarkers.length !== 1 || expMarkers.length !== 1) throw new Error('线索入口配置不对');
  paperMarkers.forEach((m) => { if (Math.abs(m.position[1]) > 0.2) throw new Error('报告未放在地面'); });
  const ropeEntries = w.__game3d.getCase().markers.filter((m) => m.form === 'rope' || m.id === 'm_rope_diagram');
  console.log('独立绳子示意入口 =', ropeEntries.length, '（应为 0）');
  if (ropeEntries.length !== 0) throw new Error('独立的绳子角度示意应已删除');

  click(d.getElementById('btnReports'));
  await wait(10);
  const reportMaskHidden = d.getElementById('reportMask').classList.contains('hidden');
  const hintText = d.getElementById('toast').textContent;
  console.log('顶栏按钮仅提示 =', reportMaskHidden, '| 提示 =', hintText);
  if (!reportMaskHidden || !/地面/.test(hintText)) throw new Error('报告入口应改为地面寻找提示');

  // 点击实验区 → 拖动测力计 → 20 N 定格 → 归档
  w.__game3d.openExperiment();
  await wait(10);
  const expVisible = !d.getElementById('experimentMask').classList.contains('hidden');
  console.log('实验面板 =', expVisible, '| 初始读数 =', d.getElementById('experimentReadout').textContent);
  if (!expVisible) throw new Error('实验面板未打开');
  w.FrictionExperiment.complete();
  await wait(720);
  const expResult = d.getElementById('experimentResult').textContent;
  console.log('实验结果 =', expResult.slice(0, 46));
  if (!/20\s*N/.test(expResult) || !/0\.5/.test(expResult)) throw new Error('实验结果未定格在 20 N / μ=0.5');
  w.FrictionExperiment.close();

  // 点击地面鞋底纸质报告
  w.__game3d.collect('person');
  console.log('报告归档计数 =', d.getElementById('reportCount').textContent);
  if (d.getElementById('reportCount').textContent !== '2/2') throw new Error('报告未归档');

  // 3. 点击保安 → 回放回忆，绳几何线索随观看归档
  w.__game3d.openRecall();
  await wait(10);
  const recallVisible = !d.getElementById('recallMask').classList.contains('hidden');
  const videoSrc = d.getElementById('recallVideo').getAttribute('src');
  const afterRecall = d.getElementById('clueCount').textContent;
  console.log('回忆面板 =', recallVisible, '| 视频 =', videoSrc, '| 线索 =', afterRecall);
  if (!recallVisible || !/guard_recall\.mp4/.test(videoSrc || '')) throw new Error('回忆视频未打开');
  if (afterRecall !== '3/6') throw new Error('绳几何线索未随回忆归档');

  // 4. 点击视频里的嫌疑人 → 体重 50 kg 线索
  click(d.getElementById('suspectHotspot'));
  await wait(10);
  const afterSuspect = d.getElementById('clueCount').textContent;
  const hotCollected = d.getElementById('suspectHotspot').classList.contains('collected');
  console.log('点击嫌疑人后线索 =', afterSuspect, '| 热区已标记 =', hotCollected);
  if (afterSuspect !== '4/6' || !hotCollected) throw new Error('嫌疑人体重线索未收集');
  click(d.getElementById('btnCloseRecall'));

  // 4b. 受力图构建：回忆弹窗入口 → 拖拽标注 → 方向与分解校验 → 两个对象完成
  click(d.getElementById('btnGoForce'));
  await wait(10);
  const forceVisible = !d.getElementById('forceMask').classList.contains('hidden');
  const chips = d.querySelectorAll('#forcePalette .force-chip').length;
  const compChips = d.querySelectorAll('#forceCompPalette .force-chip').length;
  console.log('受力图面板 =', forceVisible, '| 主箭头 =', chips, '| 分力箭头 =', compChips);
  if (!forceVisible || chips !== 4 || compChips !== 2) throw new Error('受力图面板结构不对');

  const FA = w.ForceAnalysis;
  // 故意把保险箱摩擦力画反：应判错
  FA.setArrow('box', 'gravity', 0, 120);
  FA.setArrow('box', 'normal', 0, -120);
  FA.setArrow('box', 'friction', 120, 0);
  FA.setArrow('box', 'tension', 106, -80);
  FA.setArrow('box', 'tx', 120, 0);
  FA.setArrow('box', 'ty', 0, -90);
  FA.check();
  const wrongResult = d.getElementById('forceResult').textContent;
  console.log('错误方向判定 =', wrongResult.slice(0, 34));
  if (!/摩擦力/.test(wrongResult) || !/向左/.test(wrongResult)) throw new Error('未指出摩擦力方向错误');

  // 改为正确方向后应通过，并出现两个对象的平衡方程
  FA.solve('box');
  const boxOK = FA.check();
  const boxResult = d.getElementById('forceResult').textContent;
  console.log('保险箱受力图 =', boxOK, '| 方程 =', /T箱,min/.test(boxResult));
  if (!boxOK || !/T箱,min/.test(boxResult) || !/N \+ T·sinθ/.test(boxResult)) throw new Error('保险箱受力图校验未通过');

  // 切到人：绳对人的拉力斜向下，分力方向相反
  FA.setTarget('person');
  FA.solve('person');
  const personOK = FA.check();
  const personResult = d.getElementById('forceResult').textContent;
  console.log('人受力图 =', personOK, '| 方程 =', /T人,max/.test(personResult));
  if (!personOK || !/T人,max/.test(personResult) || !/N = mg \+ T·sinθ/.test(personResult)) throw new Error('人受力图校验未通过');
  await wait(780);
  const forceProgress = d.getElementById('forceCount').textContent;
  console.log('受力图进度 =', forceProgress);
  if (forceProgress !== '2/2') throw new Error('受力图完成进度未更新');
  w.ForceAnalysis.close();

  // 5. 现场拖痕与点击保险箱
  w.__game3d.collect('drag_scene');
  w.__game3d.collect('box_mass');
  const counter = d.getElementById('clueCount').textContent;
  const filled = d.querySelectorAll('#traySlots .tray-slot.filled').length;
  console.log('收集后线索 =', counter, '| 亮起线索格 =', filled);
  if (counter !== '6/6' || filled !== 6) throw new Error('线索栏未正确更新');

  // 6. 点击线索格查看详情
  const slot = d.querySelector('#traySlots .tray-slot.filled');
  click(slot);
  await wait(10);
  const detailVisible = !d.getElementById('detailCard').classList.contains('hidden');
  console.log('详情卡可见 =', detailVisible, '| 标题 =', d.getElementById('detailTitle').textContent);
  if (!detailVisible || !d.getElementById('detailTitle').textContent) throw new Error('线索详情未展示');
  click(d.getElementById('btnCloseDetail'));

  // 7. 提交面板：输入框不得含数字提示
  click(d.getElementById('btnSubmit'));
  await wait(10);
  const inputs = Array.from(d.querySelectorAll('#reasonForm input[type="number"]'));
  const placeholders = inputs.map((el) => el.getAttribute('placeholder') || '');
  console.log('输入框数量 =', inputs.length, '| 提示 =', JSON.stringify(placeholders));
  if (inputs.length !== 5) throw new Error('推理输入框数量不对');
  placeholders.forEach(function (p) {
    if (/\d/.test(p)) throw new Error('输入框含数字提示：' + p);
  });

  const form = d.getElementById('reasonForm');
  const set = (name, value) => { form.elements.namedItem(name).value = value; };
  set('mu', '0.5'); set('sin', '0.6'); set('cos', '0.8');
  set('TBoxMin', '909'); set('TPersonMax', '500');
  ['answer', 'reason'].forEach(function (name) {
    Array.from(form.querySelectorAll('input[name="' + name + '"]')).forEach(function (el) {
      el.checked = (name === 'answer' && el.value === 'guard_lie') ||
        (name === 'reason' && el.value === 'person_friction_insufficient');
    });
  });

  form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await wait(20);

  // 8. 评分与推理过程
  const result = d.getElementById('resultPanel').innerHTML;
  const resultVisible = !d.getElementById('resultMask').classList.contains('hidden');
  const checks = [
    ['结果面板已弹出', resultVisible],
    ['判定通过', result.indexOf('判定通过') >= 0],
    ['909 N 推导', result.indexOf('909 N') >= 0],
    ['500 N 推导', result.indexOf('500 N') >= 0],
    ['评分 5/5', result.indexOf('>5<') >= 0],
    ['真实推理过程标题', result.indexOf('事件真实推理过程') >= 0],
    ['物理边界声明', result.indexOf('F=ma') >= 0]
  ];
  checks.forEach(([name, ok]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + name));
  if (checks.some(([, ok]) => !ok)) throw new Error('结果区渲染不完整');

  console.log('\nDOM 端到端自检全部通过。');
})().catch(function (err) {
  console.error('DOM 自检失败：', err.message);
  process.exit(1);
});
