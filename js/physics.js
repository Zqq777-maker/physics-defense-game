/*
 * physics.js —— 案件物理校验纯函数层
 *
 * 设计约束：
 * 1. 本文件不触碰 DOM、不读写全局状态、不产生副作用，输入输出只依赖参数。
 * 2. 物理边界：只用受力平衡（牛顿第一定律）与最大静摩擦；
 *    不出现 F = ma，不计算加速度，不涉及牛顿第二定律。
 * 3. 数据与 UI 解耦：所有数值从 caseData 的 quantities 读取，
 *    新增案件时无需修改本文件或 UI 主流程。
 */
(function (global) {
  'use strict';

  /** 从案件线索中提取物理量：{ clueId: { label: number } } */
  function extractQuantities(caseData) {
    var result = {};
    (caseData.clues || []).forEach(function (clue) {
      var bag = {};
      (clue.quantities || []).forEach(function (q) {
        var n = Number(String(q.value).trim());
        bag[q.label] = isFinite(n) ? n : NaN;
      });
      result[clue.id] = bag;
    });
    return result;
  }

  /** 最大静摩擦因数：水平刚好拉动时 F = μmg（受力平衡） */
  function calcMu(pullForce, mass, g) {
    return pullForce / (mass * g);
  }

  /** 绳力方向：由几何关系分解出 sinθ、cosθ */
  function calcRopeTrig(handHeight, attachHeight, horizontal, length) {
    return {
      sin: (handHeight - attachHeight) / length,
      cos: horizontal / length
    };
  }

  /** 保险箱临界被拉动所需的最小拉力（水平分量克服最大静摩擦） */
  function calcTBoxMin(mu, boxMass, g, cos, sin) {
    var denominator = cos + mu * sin;
    return denominator <= 0 ? Infinity : (mu * boxMass * g) / denominator;
  }

  /** 人脚底不打滑所能施加的最大拉力（水平分量由地面静摩擦平衡） */
  function calcTPersonMax(mu, personMass, g, cos, sin) {
    var denominator = cos - mu * sin;
    return denominator <= 0 ? Infinity : (mu * personMass * g) / denominator;
  }

  /** 由案件数据推导全部物理量；返回纯对象，不修改入参 */
  function analyzeCase(caseData) {
    var q = extractQuantities(caseData);
    var box = q.box_mass || {};
    var test = q.friction_test || {};
    var rope = q.rope_geometry || {};
    var person = q.person || {};

    var g = box.g;
    var M = box.M;
    var mTest = test.mTest;
    var FTest = test.FTest;
    var h1 = rope.h1;
    var h2 = rope.h2;
    var x = rope.x;
    var L = rope.L;
    // 嫌疑人体重来自保安证词还原图，鞋底 μ 来自警方调查线索
    var m = rope.m;
    var muShoe = person.muShoe;

    var mu = calcMu(FTest, mTest, g);
    var trig = calcRopeTrig(h2, h1, x, L);
    var TBoxMin = calcTBoxMin(mu, M, g, trig.cos, trig.sin);
    var TPersonMax = calcTPersonMax(muShoe, m, g, trig.cos, trig.sin);

    return {
      g: g,
      M: M,
      mTest: mTest,
      FTest: FTest,
      h1: h1,
      h2: h2,
      x: x,
      L: L,
      m: m,
      muShoe: muShoe,
      mu: mu,
      sin: trig.sin,
      cos: trig.cos,
      TBoxMin: TBoxMin,
      TBoxMinApprox: Math.round(TBoxMin),
      TPersonMax: TPersonMax,
      guardLies: TBoxMin > TPersonMax
    };
  }

  /** 读取玩家输入：空串/非数字返回 NaN，交由评分判定为错 */
  function toNumber(value) {
    if (value === null || value === undefined || String(value).trim() === '') return NaN;
    var n = Number(String(value).trim());
    return isFinite(n) ? n : NaN;
  }

  function within(value, target, tolerance) {
    return isFinite(value) && Math.abs(value - target) <= tolerance;
  }

  /**
   * 五维量规评分：
   * mu / rope / box / person / conclusion
   */
  function checkSubmission(caseData, submission) {
    var a = analyzeCase(caseData);
    var tol = caseData.tolerance || {};
    var expected = caseData.expected || {};

    return {
      mu: within(toNumber(submission.mu), a.mu, tol.mu !== undefined ? tol.mu : 0.02),
      rope: within(toNumber(submission.sin), a.sin, tol.sin !== undefined ? tol.sin : 0.02) &&
            within(toNumber(submission.cos), a.cos, tol.cos !== undefined ? tol.cos : 0.02),
      box: within(toNumber(submission.TBoxMin), a.TBoxMin, tol.TBoxMin !== undefined ? tol.TBoxMin : 15),
      person: within(toNumber(submission.TPersonMax), a.TPersonMax, tol.TPersonMax !== undefined ? tol.TPersonMax : 10),
      conclusion: submission.answer === expected.answer && submission.reason === expected.reason
    };
  }

  /**
   * 提交校验（纯函数）：
   * - verdict.passed 只看结论（保安说谎 + 理由正确），对应案件通关判定
   * - score 是五维评分，反映计算过程的完成度
   */
  function validateSubmission(caseData, submission) {
    var analysis = analyzeCase(caseData);
    var checks = checkSubmission(caseData, submission);
    var rubric = caseData.rubric || [];
    var score = rubric.reduce(function (sum, item) {
      return sum + (checks[item.id] ? 1 : 0);
    }, 0);

    return {
      verdict: {
        passed: checks.conclusion,
        culprit: analysis.guardLies ? caseData.solution.culprit : 'guard_truth',
        reason: checks.conclusion ? caseData.solution.reason : 'not_established',
        expectedAnswer: caseData.expected.answer,
        expectedReason: caseData.expected.reason
      },
      score: score,
      total: rubric.length,
      checks: checks,
      analysis: analysis
    };
  }

  /** 把解析模板中的 {{key}} 替换为推导出的数值，返回字符串数组 */
  function renderDerivation(caseData, analysis) {
    var steps = (caseData.solution && caseData.solution.derivation) || [];
    return steps.map(function (step) {
      var text = step.formula || '';
      Object.keys(analysis).forEach(function (key) {
        var value = analysis[key];
        var display = typeof value === 'number' && !isFinite(value)
          ? '∞'
          : (typeof value === 'number' ? String(Number(value.toFixed(4))) : String(value));
        text = text.split('{{' + key + '}}').join(display);
      });
      return { title: step.title, formula: text };
    });
  }

  global.Physics = {
    extractQuantities: extractQuantities,
    calcMu: calcMu,
    calcRopeTrig: calcRopeTrig,
    calcTBoxMin: calcTBoxMin,
    calcTPersonMax: calcTPersonMax,
    analyzeCase: analyzeCase,
    checkSubmission: checkSubmission,
    validateSubmission: validateSubmission,
    renderDerivation: renderDerivation
  };
})(typeof window !== 'undefined' ? window : globalThis);
