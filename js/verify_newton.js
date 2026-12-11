/* 物理 + 语音自检：node js/verify_newton.js
 * 三锁密码全部由参数推导；并逐一检查所有配音文件存在、可解码、映射正确。 */
const fs = require('fs');
const path = require('path');
require('./cases_newton.js');
require('./physics_newton.js');
const d = globalThis.CASE_NEWTON, P = globalThis.PhysicsNewton;
const a = P.analyzeCase(d);
let fail = 0;
function eq(label, got, exp, tol) {
  const ok = Math.abs(got - exp) <= (tol === undefined ? 1e-6 : tol);
  console.log((ok ? 'PASS ' : 'FAIL ') + label + ' = ' + got + '（期望 ' + exp + '）');
  if (!ok) fail += 1;
}
function ok(label, cond) { console.log((cond ? 'PASS ' : 'FAIL ') + label); if (!cond) fail += 1; }

// 第一锁
eq('N = 5√3', a.lock1.N, 5 * Math.sqrt(3));
eq('摩擦力 f = 3', a.lock1.f, 3);
eq('合力 F = 2', a.lock1.F, 2);
eq('加速度 a1 = 1', a.lock1.a, 1);
eq('3 秒速度 = 3', a.lock1.v, 3);
eq('2 秒位移 = 2', a.lock1.s, 2);
// 第二锁
eq('AB 加速度 = 2', a.lock2.aAB, 2);
eq('AB 用时 = 4', a.lock2.tAB, 4);
eq('B→C 用时由总时间推算 = 2', a.lock2.tBC, 2);
eq('BC 加速度 = 2', a.lock2.aBC, 2);
eq('C 点速度 = 12（由运动学推算）', a.lock2.vC, 12);
eq('BC 阻力 = 66', a.lock2.f, 66);
// 第三锁（新场景）
eq('AB 加速度 = 1', a.lock3.aAB, 1);
eq('AB 运动时间 = 4', a.lock3.tAB, 4);
eq('等效重力 = 5', a.lock3.geff, 5, 1e-9);
eq('电梯加速度大小 = 5', Math.abs(a.lock3.aElev), 5, 1e-9);
eq('BC 减速度 = 1', a.lock3.decel, 1);
eq('BC 动摩擦因数 = 0.2', a.lock3.muBC, 0.2, 1e-9);
ok('第三锁状态 = 加速下落', a.lock3.state === 'accel_down');
ok('第三锁密码 = 542', a.lock3.digit === '542');

ok('第一锁密码 = 10302', a.lock1.pwd === '10302');
ok('第二锁密码 = 21266', a.lock2.pwd === '21266');
ok('第三锁选项仅两项', (d.locks[2].choices || []).length === 2);

const cases = [
  ['lock1', { value: '10302' }, true], ['lock1', { value: '00000' }, false],
  ['lock2', { value: '21266' }, true], ['lock2', { value: '21265' }, false],
  ['lock3', { digit: '542', choice: 'accel_down' }, true],
  ['lock3', { digit: '542', choice: 'decel_down' }, false],
  ['lock3', { digit: '542', choice: 'accel_up' }, false],
  ['lock3', { digit: '541', choice: 'accel_down' }, false]
];
cases.forEach(([lid, sub, exp]) => {
  const got = P.checkLock(d, lid, sub).ok;
  ok('checkLock(' + lid + ', ' + JSON.stringify(sub) + ') = ' + got, got === exp);
});

['lock1', 'lock2', 'lock3'].forEach((lid) => {
  const steps = P.renderDerivation(d, lid);
  const txt = steps.map(s => s.formula).join('\n');
  ok('推导渲染 ' + lid + '（' + steps.length + ' 步，无占位符）', steps.length > 0 && !/\{\{/.test(txt));
});

// 精简检查
ok('无作废第一锁标记', !d.markers.some(m => /^(m1_start|m1_angle|m1_surface|m1_note)$/.test(m.id)));
ok('无作废第三锁装置标记', !d.markers.some(m => /^(m3_scaleB|m3_blockB|m3_scaleA|m3_floor|m3_note)$/.test(m.id)));
ok('线索球数量 = 13', d.markers.length === 13);
const timerClue = d.markers.filter(m => m.id === 'm2_timer')[0];
ok('第二锁计时线索只给 A→C 总时间 6 s', !!timerClue && /6 s/.test(timerClue.content) && !/B 到 C/.test(timerClue.content) && !/两秒/.test(timerClue.voiceText));
ok('第二锁已说明 AB/BC 均做匀加速直线运动', !!timerClue && /匀加速直线运动/.test(timerClue.content));
ok('第二锁 C 点速度线索已删除', !d.markers.some(m => m.id === 'm2_c'));

// 所有语音播报逐一检查：文件存在、体积合理、MP3 头有效、文本与音色映射完整
const clips = d.audio.voiceClips || {};
ok('计时配音不含 B→C 用时', !/两秒|B 到 C/.test(clips.clue_m2_timer.text) && /匀加速直线运动/.test(clips.clue_m2_timer.text));
ok('第二锁提示改为六个圆球', /六个圆球/.test(clips.hint_lock2.text));
ok('C 点速度配音映射已移除', !('clue_m2_c' in clips));
const voiceFor = { narrator: 'zh-CN-XiaoxiaoNeural', system: 'zh-CN-YunyangNeural' };
const root = path.join(__dirname, '..');
let voiceBad = 0;
Object.keys(clips).forEach((key) => {
  const c = clips[key];
  const file = path.join(root, c.file || '');
  let good = !!c.text && voiceFor[c.speaker] === c.voice && fs.existsSync(file);
  if (good) {
    const size = fs.statSync(file).size;
    const head = fs.readFileSync(file).subarray(0, 3);
    good = size > 5000 && (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33 ||
      (head[0] === 0xff && (head[1] === 0xfb || head[1] === 0xf3 || head[1] === 0xf2)));
  }
  if (!good) { voiceBad += 1; console.log('FAIL 语音片段 ' + key + ' 文件/映射异常'); }
});
ok('全部 ' + Object.keys(clips).length + ' 段语音文件与映射正常（异常 ' + voiceBad + '）', voiceBad === 0);
d.markers.forEach((m) => {
  ok('线索 ' + m.id + ' 有对应配音', !!clips['clue_' + m.id]);
});

console.log(fail === 0 ? '\n《牛顿电梯》物理 + 语音自检全部通过。' : '\n自检失败 ' + fail + ' 项');
process.exit(fail === 0 ? 0 : 1);
