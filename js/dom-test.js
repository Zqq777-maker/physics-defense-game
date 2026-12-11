/* DOM 端到端自检：node js/dom-test.js
 * 用 jsdom 真实加载 index.html 与三个脚本，模拟点击热点与提交表单。 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('C:/Users/Zqq/.workbuddy/binaries/node/versions/22.22.2-3/node_modules/@tencent/slidep/node_modules/jsdom');

const root = __dirname;
const html = fs.readFileSync(path.join(root, '..', 'index.html'), 'utf8');
const dom = new JSDOM(html, { url: 'file:///game/index.html', runScripts: 'outside-only' });
const w = dom.window;
const d = w.document;

w.fetch = () => Promise.reject(new Error('测试环境禁用 fetch，使用兜底数据'));
w.Element.prototype.scrollIntoView = function () {};

['cases.js', 'physics.js', 'game.js'].forEach(function (file) {
  w.eval(fs.readFileSync(path.join(root, file), 'utf8'));
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async function () {
  await wait(50);

  const images = d.querySelectorAll('#evidenceGallery .evidence-card img');
  const srcs = Array.from(images).map((el) => el.getAttribute('src'));
  console.log('证据图数量 =', images.length, '|', srcs.join(', '));
  if (images.length !== 5) throw new Error('证据图数量不对');
  if (!srcs.every((s) => /^images\/\d+_.*\.svg$/.test(s))) throw new Error('证据图路径不对');

  const counter = d.getElementById('clueCount').textContent;
  const clues = d.querySelectorAll('#clueList .clue-card');
  console.log('线索计数 =', counter, '| 线索卡片 =', clues.length);
  if (counter !== '5/5') throw new Error('线索未全部归档');
  if (clues.length !== 5) throw new Error('线索卡片数量不对');

  const form = d.getElementById('reasonForm');
  const set = (name, value) => { form.elements.namedItem(name).value = value; };
  set('mu', '0.5'); set('sin', '0.6'); set('cos', '0.8');
  set('TBoxMin', '909'); set('TPersonMax', '500');
  Array.from(form.querySelectorAll('input[name="answer"]')).forEach(function (el) {
    el.checked = (el.value === 'guard_lie');
  });
  Array.from(form.querySelectorAll('input[name="reason"]')).forEach(function (el) {
    el.checked = (el.value === 'person_friction_insufficient');
  });

  form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await wait(20);

  const result = d.getElementById('resultPanel').innerHTML;
  const checks = [
    ['判定通过', result.indexOf('判定通过') >= 0],
    ['909 N 推导', result.indexOf('909 N') >= 0],
    ['500 N 推导', result.indexOf('500 N') >= 0],
    ['评分 5', result.indexOf('>5<') >= 0],
    ['物理边界声明', result.indexOf('F=ma') >= 0]
  ];
  checks.forEach(([name, ok]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + name));
  if (checks.some(([, ok]) => !ok)) throw new Error('结果区渲染不完整');

  console.log('\nDOM 端到端自检全部通过。');
})().catch(function (err) {
  console.error('DOM 自检失败：', err.message);
  process.exit(1);
});
