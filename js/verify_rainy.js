/* 《雨夜斑马线》物理纯函数自检：node js/verify_rainy.js */
const fs = require('fs');
const path = require('path');
const root = __dirname;
require(path.join(root, 'cases_rainy.js'));
require(path.join(root, 'physics_rainy.js'));
const c = globalThis.CASE_RAINY;
const P = globalThis.PhysicsRainy;
const a = P.analyzeCase(c);

const eq = (got, want, tol, label) => {
  const ok = Math.abs(got - want) <= tol;
  console.log((ok ? 'PASS ' : 'FAIL ') + label + ' = ' + got.toFixed(4) + '（期望 ' + want + '）');
  if (!ok) throw new Error(label + ' 不符');
};

eq(a.vReal, 20, 1e-6, '真实车速 v');
eq(a.claimMs, 10, 1e-6, '口供车速换算');
eq(a.sReal, 100, 1e-6, '真实刹车距离');
eq(a.sClaim, 25, 1e-6, '按口供刹车距离');
eq(a.gap, 75, 1e-6, '到不了斑马线的差距');
eq(a.vAtCrosswalk, 0, 1e-6, '到斑马线时速度');

const good = P.validateSubmission(c, { q1Truth: 'not_true', q1Speed: 20, q2Hit: 'no', q2Speed: 0 });
console.log('正确答案判定 =', good.verdict.passed, '| 评分 =', good.score + '/' + good.total);
if (!good.verdict.passed || good.score !== 4) throw new Error('正确答案未通过');

const bad1 = P.validateSubmission(c, { q1Truth: 'true', q1Speed: 10, q2Hit: 'no', q2Speed: 0 });
const bad2 = P.validateSubmission(c, { q1Truth: 'not_true', q1Speed: 20, q2Hit: 'yes', q2Speed: 5 });
console.log('错误答案判定 =', bad1.verdict.passed, bad2.verdict.passed, '| 评分 =', bad1.score, bad2.score);
if (bad1.verdict.passed || bad2.verdict.passed) throw new Error('错误答案被误判为通过');

const steps = P.renderDerivation(c, a);
if (steps.length !== 5 || !steps[0].formula.includes('20 m/s') || !steps[2].formula.includes('100 m')) {
  throw new Error('推导渲染异常');
}
console.log('推导步骤 =', steps.length, '步，含 20 m/s 与 100 m');
console.log('\n《雨夜斑马线》物理自检全部通过。');
