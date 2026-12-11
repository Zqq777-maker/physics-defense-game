/* 3D 场景构建自检：node js/scene3d-test.js
 * 在 Node 中加载真实 Three.js，mock Canvas 2D，验证整个仓库场景能无异常构建，
 * 五个线索热点与关键道具（保险箱/绳子/实验区/监控）都已就位。 */
const fs = require('fs');
const path = require('path');

function fakeCtx() {
  return {
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, textBaseline: '',
    textAlign: 'left', shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
    measureText: (t) => ({ width: String(t).length * 18 }),
    fillRect() {}, clearRect() {}, strokeRect() {}, beginPath() {}, moveTo() {},
    lineTo() {}, arc() {}, arcTo() {}, closePath() {}, fill() {}, stroke() {},
    fillText() {}, save() {}, restore() {}, translate() {}, rotate() {},
    createLinearGradient: () => ({ addColorStop() {} })
  };
}
global.document = {
  createElement: function () {
    return { width: 1, height: 1, getContext: () => fakeCtx(), style: {} };
  }
};

const THREE = require(path.join(__dirname, '..', 'vendor', 'three.min.js'));
global.THREE = THREE;
require(path.join(__dirname, 'cases.js'));
require(path.join(__dirname, 'scene3d.js'));

const caseData = global.CASE_FALLBACK;
const built = global.Scene3D.build(caseData);

let count = 0;
built.scene.traverse(() => { count += 1; });
console.log('场景对象数 =', count);
console.log('线索热点 =', built.hotspots.length);
console.log('热点 ID =', built.hotspots.map((h) => h.userData.clueId).join(','));

if (built.hotspots.length !== 1) throw new Error('地面热点数量不对（应只剩拖痕）');
if (built.hotspots[0].userData.clueId !== 'drag_scene') throw new Error('拖痕热点缺失');
if (!built.trace) throw new Error('长拖痕未构建');
if (!Array.isArray(built.papers) || built.papers.length !== 1 || built.papers[0].userData.clueId !== 'person') {
  throw new Error('地面纸质报告数量不对（应只剩鞋底报告）');
}
if (!built.dust || !built.experimentArea) throw new Error('高对比标记未构建');
if (!built.dust.userData.glow || !built.experimentArea.userData.glow) {
  throw new Error('高对比标记缺少发光环');
}
if (built.ropeSchematic) throw new Error('独立的绳子角度示意应已移除');
if (!Array.isArray(built.clickMeshes) || built.clickMeshes.length < 15) throw new Error('可点击对象登记不足');
const targets = built.clickMeshes.map((m) => m.userData.clickTarget && m.userData.clickTarget.type);
['clue', 'guard', 'experiment'].forEach((t) => {
  if (targets.indexOf(t) < 0) throw new Error('缺少点击目标类型：' + t);
});
if (targets.indexOf('rope') >= 0) throw new Error('绳子示意的点击回放入口应已移除');
const clickIds = built.clickMeshes.map((m) => m.userData.clickTarget && m.userData.clickTarget.clueId);
['drag_scene', 'box_mass', 'person'].forEach((id) => {
  if (clickIds.indexOf(id) < 0) throw new Error('未登记点击线索：' + id);
});
if (count < 80) throw new Error('场景对象过少，建模可能失败');

console.log('3D 场景构建自检全部通过。');
