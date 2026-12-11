/*
 * physics_rainy.js —— 《雨夜斑马线》物理校验纯函数
 *
 * 只用运动学：匀速 v = Δx / Δt；匀减速停车距离 s = v² / (2a)。
 * 不涉及受力分析与 F = ma，不计算力，只算速度与刹车距离。
 * 所有期望值由案件 data 推导，便于新增案件复用。
 */
(function () {
  'use strict';

  var global = typeof window !== 'undefined' ? window : globalThis;

  function toNum(v) {
    if (v === null || v === undefined || v === '') return NaN;
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  }

  /** 由案件参数推出全部物理量 */
  function analyzeCase(caseData) {
    var params = caseData.vehicle || {};
    var L = Number(params.length) || 4;
    var a = Number(params.brakeAcceleration) || 2;
    var dt = Number(params.photoInterval) || 0.1;
    var pole = Number(params.poleDistance) || 100;
    var claimKmh = Number(params.claimSpeedKmh) || 36;

    var halfCar = L / 2;
    var vReal = halfCar / dt;                 // 20 m/s
    var claimMs = claimKmh / 3.6;             // 10 m/s
    var sReal = vReal * vReal / (2 * a);      // 100 m
    var sClaim = claimMs * claimMs / (2 * a); // 25 m
    var gap = pole - sClaim;                  // 75 m

    return {
      L: L, a: a, dt: dt, pole: pole, claimKmh: claimKmh,
      halfCar: halfCar, vReal: vReal, claimMs: claimMs,
      sReal: sReal, sClaim: sClaim, gap: gap,
      vAtCrosswalk: Math.sqrt(Math.max(0, vReal * vReal - 2 * a * pole))
    };
  }

  /** 校验玩家提交：返回判定、评分、检查项与真实分析 */
  function validateSubmission(caseData, submission) {
    var sub = submission || {};
    var a = analyzeCase(caseData);
    var tolerance = Number((caseData.tolerance || {}).speed) || 0.6;
    var expected = caseData.expected || {};

    var q1Truth = sub.q1Truth;
    var q1Speed = toNum(sub.q1Speed);
    var q2Hit = sub.q2Hit;
    var q2Speed = toNum(sub.q2Speed);

    var checks = {
      q1_truth: q1Truth === expected.q1_truth,
      q1_speed: Math.abs(q1Speed - a.vReal) <= tolerance,
      q2_hit: q2Hit === expected.q2_hit,
      q2_speed: Math.abs(q2Speed - a.vAtCrosswalk) <= tolerance
    };

    var rubric = caseData.rubric || [];
    var score = rubric.reduce(function (sum, item) { return sum + (checks[item.id] ? 1 : 0); }, 0);
    var total = rubric.length;
    var passed = rubric.every(function (item) { return !!checks[item.id]; });

    return {
      verdict: {
        passed: passed,
        q1Correct: checks.q1_truth && checks.q1_speed,
        q2Correct: checks.q2_hit && checks.q2_speed
      },
      checks: checks,
      score: score,
      total: total,
      analysis: a,
      submission: { q1Truth: q1Truth, q1Speed: q1Speed, q2Hit: q2Hit, q2Speed: q2Speed }
    };
  }

  /** 把解析模板里的 {{key}} 替换为真实数值 */
  function renderDerivation(caseData, analysis) {
    var a = analysis || analyzeCase(caseData);
    var map = {
      L: a.L, dt: a.dt, a: a.a, pole: a.pole,
      vReal: a.vReal.toFixed(0),
      sReal: a.sReal.toFixed(0),
      sClaim: a.sClaim.toFixed(0),
      gap: a.gap.toFixed(0)
    };
    return (caseData.solution && caseData.solution.derivation || []).map(function (step) {
      var formula = String(step.formula || '').replace(/\{\{(\w+)\}\}/g, function (m, key) {
        return Object.prototype.hasOwnProperty.call(map, key) ? String(map[key]) : m;
      });
      return { title: step.title, formula: formula };
    });
  }

  global.PhysicsRainy = {
    analyzeCase: analyzeCase,
    validateSubmission: validateSubmission,
    renderDerivation: renderDerivation
  };
})();
