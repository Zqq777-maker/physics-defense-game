/* 纯函数自检脚本：node js/verify.js */
require('./cases.js');
require('./physics.js');

var P = globalThis.Physics;
var c = globalThis.CASE_FALLBACK;
var a = P.analyzeCase(c);

var expected = {
  mu: 0.5,
  sin: 0.6,
  cos: 0.8,
  TBoxMin: 1000 / 1.1,
  TPersonMax: 500
};

var failures = [];
function check(name, actual, target, tol) {
  var ok = Math.abs(actual - target) <= (tol || 1e-6);
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + ' = ' + Number(actual.toFixed(4)) + ' (期望 ' + Number(target.toFixed(4)) + ')');
  if (!ok) failures.push(name);
}

check('μ', a.mu, expected.mu);
check('sinθ', a.sin, expected.sin);
check('cosθ', a.cos, expected.cos);
check('T箱,min', a.TBoxMin, expected.TBoxMin);
check('T人,max', a.TPersonMax, expected.TPersonMax);
console.log('判定 guardLies =', a.guardLies);

var result = P.validateSubmission(c, {
  mu: '0.5', sin: '0.6', cos: '0.8',
  TBoxMin: '909', TPersonMax: '500',
  answer: 'guard_lie', reason: 'person_friction_insufficient'
});
console.log('通过判定 =', result.verdict.passed, '| 评分 =', result.score + '/' + result.total);
if (!result.verdict.passed || result.score !== 5) failures.push('validateSubmission');

var wrong = P.validateSubmission(c, {
  mu: '', sin: '', cos: '', TBoxMin: '', TPersonMax: '',
  answer: 'guard_truth', reason: 'rope_break'
});
console.log('错误答案判定 =', wrong.verdict.passed, '| 评分 =', wrong.score + '/' + wrong.total);
if (wrong.verdict.passed) failures.push('wrong answer should fail');

console.log(failures.length === 0 ? '\n全部自检通过。' : '\n自检失败: ' + failures.join(', '));
process.exit(failures.length === 0 ? 0 : 1);
