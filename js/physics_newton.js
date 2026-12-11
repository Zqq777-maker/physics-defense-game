/*
 * physics_newton.js —— 《牛顿电梯·死亡自由落体》三锁物理校验纯函数
 *
 * 锁1 斜面拉力：垂直方向求 N → 摩擦力 → 沿斜面合力 → a → v(3s)/s(2s)
 * 锁2 直道斜面：v²=2as 求 AB 加速度 → BC 位移公式求 a → v_C → 阻力
 * 锁3 斜面+水平道：AB 由 v_B²=2as 求 a 与 t → 由 37°/μ 反推电梯等效重力与实际加速度 →
 *                  BC 由 4 m/s 在 8 m 停住求减速度 → μ_BC = a′/g′ → 三位密码 + 下落状态
 * 所有密码由 data.params 推导，不硬编码。
 */
(function () {
  'use strict';

  var global = typeof window !== 'undefined' ? window : globalThis;
  var SQRT3 = Math.sqrt(3);

  function num(v) { var n = Number(v); return isFinite(n) ? n : NaN; }
  function two(n) { var s = String(Math.round(Math.abs(n))); return s.length >= 2 ? s : '0' + s; }

  /** 第一锁：斜面拉力 */
  function lock1(p) {
    var m = num(p.mass) || 2, g = num(p.g) || 10;
    var T = (num(p.tensionCoef) || 10) * SQRT3;
    var sinA = Math.sin((num(p.angleDeg) || 30) * Math.PI / 180);
    var cosA = Math.cos((num(p.angleDeg) || 30) * Math.PI / 180);
    var mu = SQRT3 / (num(p.muDenom) || 5);
    var G = m * g;

    var N = G * cosA - T * sinA;   // 5√3
    var f = mu * N;                // 3
    var Tpar = T * cosA;           // 15
    var Gpar = G * sinA;           // 10
    var F = Tpar - Gpar - f;       // 2
    var a = F / m;                 // 1
    var v = a * (num(p.tV) || 3);  // 3
    var s = 0.5 * a * Math.pow(num(p.tS) || 2, 2); // 2

    return {
      T: T, N: N, f: f, Tpar: Tpar, Gpar: Gpar, F: F,
      a: a, v: v, s: s, m: m, tV: num(p.tV) || 3, tS: num(p.tS) || 2,
      vDigit: two(v), sDigit: two(s), pwd: String(Math.round(a)) + two(v) + two(s)
    };
  }

  /** 第二锁：直道 AB + 倾斜 BC */
  function lock2(p) {
    var ab = num(p.abLen) || 16, bc = num(p.bcLen) || 20;
    var vB = num(p.vB) || 8, sinT = num(p.sinTheta) || 0.26;
    var m = num(p.mass) || 110, g = num(p.g) || 10;
    var tTotal = num(p.tTotal) || 6;

    var aAB = vB * vB / (2 * ab);                    // 2
    var tAB = vB / aAB;                              // 4
    // 线索只给 A→C 总时间；B→C 用时由总时间减去 AB 用时得到，不再直接给出
    var tBC = tTotal - tAB;
    if (!(tBC > 0)) tBC = num(p.tBC) || 2;
    var aBC = 2 * (bc - vB * tBC) / (tBC * tBC);     // 2
    var vC = vB + aBC * tBC;                         // 12
    var mg = m * g;                                  // 1100
    var gravityComp = mg * sinT;                     // 286
    var netForce = m * aBC;                          // 220
    var f = gravityComp - netForce;                  // 66

    return {
      aAB: aAB, tAB: tAB, aBC: aBC, vC: vC, mg: mg,
      gravityComp: gravityComp, netForce: netForce, f: f,
      tBC: tBC, tTotal: tTotal, vDigit: two(vC), fDigit: two(f),
      pwd: String(Math.round(aAB)) + two(vC) + two(f)
    };
  }

  /** 第三锁：斜面 AB + 水平 BC + 电梯运动状态 */
  function lock3(p) {
    var m = num(p.mass) || 2, g = num(p.g) || 10;
    var sin37 = num(p.sin37) || 0.6, cos37 = num(p.cos37) || 0.8;
    var ab = num(p.abLen) || 8, muAB = num(p.muAB) || 0.5;
    var vB = num(p.vB) || 4, bc = num(p.bcLen) || 8;
    var mul = num(p.muMul) || 10;

    // 斜面 AB：从 A 静止滑到 B，v² = 2a·s
    var aAB = vB * vB / (2 * ab);          // 1
    var tAB = vB / aAB;                    // 4

    // 电梯内的斜面：a_AB = g′(sin37 − μ cos37) → 反推等效重力与实际电梯加速度
    var drive = sin37 - muAB * cos37;      // 0.6 - 0.4 = 0.2
    var geff = aAB / drive;                // 5
    var aElev = g - geff;                  // 5，方向向下
    var down = aElev > 0;

    // 水平 BC：由 v_B 在 s_BC 内停下 → 减速度 a′ = v²/(2s)
    var decel = vB * vB / (2 * bc);        // 1
    var muBC = decel / geff;               // 0.2
    var muDigit = String(Math.round(muBC * mul)); // 2

    // 运动状态：第二锁解开后电梯已开始向下运动，此处加速度也向下 → 加速下落
    var velocityDown = p.velocityDown !== false;
    var state = velocityDown ? (down ? 'accel_down' : 'decel_down')
                             : (down ? 'decel_up' : 'accel_up');

    var firstDigit = String(Math.round(Math.abs(aElev))); // 5
    var pwd = firstDigit + String(Math.round(tAB)) + muDigit; // 542
    return {
      aAB: aAB, tAB: tAB, drive: drive, geff: geff, aElev: aElev, down: down,
      decel: decel, muBC: muBC, muDigit: muDigit, firstDigit: firstDigit,
      digit: pwd, state: state, velocityDown: velocityDown, pwd: pwd
    };
  }

  function analyzeCase(caseData) {
    var p = caseData.params || {};
    return {
      lock1: lock1(p.lock1 || {}),
      lock2: lock2(p.lock2 || {}),
      lock3: lock3(p.lock3 || {})
    };
  }

  function checkLock(caseData, lockId, submission) {
    var a = analyzeCase(caseData);
    var sub = submission || {};
    var ok = false;
    if (lockId === 'lock1') ok = String(sub.value || '').trim() === a.lock1.pwd;
    else if (lockId === 'lock2') ok = String(sub.value || '').trim() === a.lock2.pwd;
    else if (lockId === 'lock3') {
      ok = String(sub.digit || '').trim() === a.lock3.digit && sub.choice === a.lock3.state;
    }
    return {
      ok: ok,
      lockId: lockId,
      expected: lockId === 'lock3' ? { digit: a.lock3.digit, choice: a.lock3.state } : a[lockId].pwd
    };
  }

  function renderDerivation(caseData, lockId) {
    var a = analyzeCase(caseData);
    var d = a[lockId] || {};
    var map = {};
    if (lockId === 'lock1') {
      map = { N: d.N.toFixed(2), f: d.f.toFixed(0), Tpar: d.Tpar.toFixed(0), Gpar: d.Gpar.toFixed(0),
        F: d.F.toFixed(0), m: d.m, a: d.a.toFixed(0), tV: d.tV, tS: d.tS,
        v: d.v.toFixed(0), s: d.s.toFixed(0), vDigit: d.vDigit, sDigit: d.sDigit, pwd: d.pwd };
    } else if (lockId === 'lock2') {
      map = { aAB: d.aAB.toFixed(0), tAB: d.tAB.toFixed(0), tBC: d.tBC, tTotal: d.tTotal,
        aBC: d.aBC.toFixed(0), vC: d.vC.toFixed(0), vDigit: d.vDigit,
        mg: d.mg.toFixed(0), f: d.f.toFixed(0), fDigit: d.fDigit, pwd: d.pwd };
    } else {
      var stateLabel = { accel_up: '加速上升', decel_up: '减速上升', accel_down: '加速下落', decel_down: '减速下落' }[d.state];
      map = { aAB: d.aAB.toFixed(0), tAB: d.tAB.toFixed(0), geff: d.geff.toFixed(0),
        aElev: d.aElev.toFixed(0), decel: d.decel.toFixed(0), muBC: d.muBC.toFixed(1),
        muDigit: d.muDigit, state: stateLabel, digit: d.digit, pwd: d.pwd };
    }
    var steps = ((caseData.solutions || {})[lockId] || {}).derivation || [];
    return steps.map(function (step) {
      var formula = String(step.formula || '').replace(/\{\{(\w+)\}\}/g, function (m, k) {
        return Object.prototype.hasOwnProperty.call(map, k) ? String(map[k]) : m;
      });
      return { title: step.title, formula: formula };
    });
  }

  global.PhysicsNewton = {
    analyzeCase: analyzeCase, checkLock: checkLock, renderDerivation: renderDerivation,
    lock1: lock1, lock2: lock2, lock3: lock3
  };
})();
