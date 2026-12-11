/*
 * game.js —— 单页游戏控制层
 * 勘验现场为静态证据图集（无热点交互）；五条线索随图集直接归档。
 * 物理量计算与判定全部委托给 physics.js 的纯函数。
 */
(function () {
  'use strict';

  var caseData = null;
  var toastTimer = null;

  var HINTS = {
    mu: '提示：用警方实验数据 μ = F / (m·g) = 20 / (4×10)。',
    rope: '提示：sinθ = (1.5−0.3) / 2，cosθ = 1.6 / 2。绳子是斜的，要分解。',
    box: '提示：T箱,min = μMg / (cosθ + μ·sinθ)，向上分力会减小正压力。',
    person: '提示：T人,max = μ鞋·m·g / (cosθ − μ鞋·sinθ)，向上分力同样会减小人的正压力。',
    conclusion: '提示：比较两个拉力。若 T箱,min > T人,max，箱子还没动人就先打滑。'
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function toast(message) {
    var el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /** 优先读取本地 JSON 数据层；file:// 下改用 cases.js 镜像 */
  function loadCase() {
    return fetch('data/warehouse_trace.json')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .catch(function () {
        if (window.CASE_FALLBACK) return window.CASE_FALLBACK;
        throw new Error('案件数据加载失败');
      });
  }

  function renderHeader() {
    document.getElementById('caseTitle').textContent = '《' + caseData.title + '》';
    document.getElementById('caseDomain').textContent =
      (caseData.physics_domain || []).map(function (d) {
        return ({ force_analysis: '受力分析', friction: '摩擦力', newton_first_law: '牛顿第一定律' })[d] || d;
      }).join(' · ');

    document.getElementById('modeBadge').textContent =
      caseData.mode === 'crime' ? '犯案模式 · 待开放' : '侦探模式';
    document.getElementById('briefing').textContent = caseData.scene || '';
    document.getElementById('questionText').textContent = caseData.question || '';
  }

  /** 静态渲染五张证据图，不绑定任何交互 */
  function renderGallery() {
    var gallery = document.getElementById('evidenceGallery');
    gallery.innerHTML = (caseData.evidence_images || []).map(function (img) {
      return '' +
        '<article class="evidence-card">' +
          '<img src="' + esc(img.file) + '" alt="' + esc(img.title) + '" loading="lazy">' +
          '<div class="evidence-body">' +
            '<div class="evidence-top"><h3>' + esc(img.title) + '</h3><span class="evidence-tag">' + esc(img.tag) + '</span></div>' +
            '<p class="evidence-caption">' + esc(img.caption) + '</p>' +
          '</div>' +
        '</article>';
    }).join('');
  }

  function sourceLabel(sourceId) {
    var list = caseData.evidence_images || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === sourceId) return '来自图 ' + (i + 1);
    }
    return '';
  }

  function quantityChip(q) {
    return '<span class="qty-chip">' + esc(q.label) + ' = ' + esc(q.value) + (q.unit ? ' ' + esc(q.unit) : '') + '</span>';
  }

  /** 图片即证据：五条线索全部直接归档到线索板 */
  function renderClueList() {
    var list = document.getElementById('clueList');
    var cards = caseData.clues || [];
    var html = cards.map(function (c) {
      var chips = (c.quantities || []).map(quantityChip).join('');
      var typeLabel = c.type === 'testimony' ? '证词' : '物证';
      var src = sourceLabel(c.source);
      return '' +
        '<article class="clue-card">' +
          '<div class="clue-top"><h3>' + esc(c.title) + '</h3><span class="clue-type ' + esc(c.type) + '">' + typeLabel + '</span></div>' +
          '<div class="clue-content">' + esc(c.content) + '</div>' +
          '<div class="clue-detail">' + esc(c.detail || '') + '</div>' +
          (chips ? '<div class="qty-row">' + chips + '</div>' : '') +
          (src ? '<div class="clue-source">' + esc(src) + '</div>' : '') +
        '</article>';
    }).join('');
    list.innerHTML = html || '<div class="empty-state">暂无线索。</div>';

    var counter = document.getElementById('clueCount');
    if (counter) counter.textContent = cards.length + '/' + cards.length;
  }

  function renderOptions() {
    document.getElementById('answerOptions').innerHTML = (caseData.answer_options || []).map(function (o) {
      return optionMarkup('answer', o);
    }).join('');
    document.getElementById('reasonOptions').innerHTML = (caseData.reason_options || []).map(function (o) {
      return optionMarkup('reason', o);
    }).join('');
  }

  function optionMarkup(name, option) {
    return '<label class="option"><input type="radio" name="' + name + '" value="' + esc(option.id) + '"><span>' + esc(option.label) + '</span></label>';
  }

  function readSubmission(form) {
    var data = new FormData(form);
    return {
      mu: data.get('mu'),
      sin: data.get('sin'),
      cos: data.get('cos'),
      TBoxMin: data.get('TBoxMin'),
      TPersonMax: data.get('TPersonMax'),
      answer: data.get('answer'),
      reason: data.get('reason')
    };
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (caseData.mode === 'crime') {
      toast('犯案模式尚未实现，当前仅开放侦探模式。');
      return;
    }
    var result = Physics.validateSubmission(caseData, readSubmission(event.target));
    renderResult(result);
    document.getElementById('resultPanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderResult(result) {
    var panel = document.getElementById('resultPanel');
    var passed = result.verdict.passed;
    var steps = Physics.renderDerivation(caseData, result.analysis);
    var rubric = caseData.rubric || [];

    var banner = passed
      ? '<div class="verdict-banner pass"><span class="verdict-icon">✓</span><span>判定通过：保安说谎，其陈述与受力平衡结论不符。</span></div>'
      : '<div class="verdict-banner fail"><span class="verdict-icon">!</span><span>判定未通过：结论或理由不成立，请重新审视两个拉力的大小关系。</span></div>';

    var derivationHtml = steps.map(function (s) {
      return '<div class="deriv-step"><h4>' + esc(s.title) + '</h4><pre>' + esc(s.formula) + '</pre></div>';
    }).join('');

    var rubricHtml = rubric.map(function (item) {
      var ok = !!result.checks[item.id];
      return '<li class="' + (ok ? 'ok' : 'no') + '"><span class="mark">' + (ok ? '✓' : '×') + '</span><span>' + esc(item.label) + '</span></li>';
    }).join('');

    var hints = rubric.filter(function (item) { return !result.checks[item.id]; })
      .map(function (item) { return item.hint || HINTS[item.id] || ('提示：请检查「' + item.label + '」这一步。'); });
    var hintHtml = hints.length
      ? '<div class="hint-box">' + hints.map(esc).join('<br>') + '</div>'
      : '<div class="hint-box">五步全部正确，推理完整。</div>';

    panel.innerHTML = banner +
      '<div class="result-grid">' +
        '<div>' +
          '<h3>物理推导解析</h3>' +
          '<div class="derivation">' + derivationHtml + '</div>' +
          '<div class="boundary-note">' + esc((caseData.solution && caseData.solution.boundary_note) || '') + '</div>' +
        '</div>' +
        '<div>' +
          '<h3>评分明细</h3>' +
          '<div class="score-head"><span class="score-num">' + result.score + '</span><span class="score-total">/ ' + result.total + ' 分</span></div>' +
          '<div class="score-bar"><div class="score-bar-fill" style="width:' + (result.total ? (result.score / result.total * 100) : 0) + '%"></div></div>' +
          '<ul class="rubric">' + rubricHtml + '</ul>' +
          hintHtml +
        '</div>' +
      '</div>';
    panel.classList.remove('hidden');
  }

  function init() {
    loadCase().then(function (data) {
      caseData = data;
      renderHeader();
      renderGallery();
      renderClueList();
      renderOptions();
      document.getElementById('reasonForm').addEventListener('submit', handleSubmit);
      if (caseData.mode === 'crime') {
        toast('案件数据预留了犯案模式接口，当前仅侦探模式可用。');
      }
    }).catch(function (err) {
      document.getElementById('briefing').textContent = '案件加载失败：' + err.message;
      toast('案件加载失败：' + err.message);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
