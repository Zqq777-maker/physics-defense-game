/*
 * panel_zoom.js —— 案情简报 / 线索详情卡的全屏放大通用能力
 * 点击面板内容或标题栏的「⤢ 全屏」按钮放大到整个屏幕；「✕ 收起」或 Esc 退出。
 * 依赖：面板带 .zoom-panel 类，内部含 .brief-zoom / .zoom-btn 按钮。
 */
(function () {
  'use strict';
  var w = typeof window !== 'undefined' ? window : globalThis;

  function buttonsOf(panel) {
    return panel.querySelectorAll('.brief-zoom, .zoom-btn');
  }

  function syncButtons(panel, on) {
    Array.prototype.forEach.call(buttonsOf(panel), function (b) {
      b.textContent = on ? '✕ 收起' : '⤢ 全屏';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('title', on ? '退出全屏' : '全屏放大');
      b.setAttribute('aria-label', on ? '退出全屏' : '全屏放大');
    });
  }

  function setZoom(panel, on) {
    if (!panel) return;
    panel.classList.toggle('zoomed', !!on);
    syncButtons(panel, !!on);
    if (document.body && document.body.classList) {
      document.body.classList.toggle('zoom-active', !!document.querySelector('.zoom-panel.zoomed'));
    }
  }

  function bind(panel) {
    if (!panel || panel.getAttribute('data-zoom-bound') === '1') return;
    panel.setAttribute('data-zoom-bound', '1');
    Array.prototype.forEach.call(buttonsOf(panel), function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setZoom(panel, !panel.classList.contains('zoomed'));
      });
    });
    panel.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('button, input, select, textarea, a')) return;
      if (!panel.classList.contains('zoomed')) setZoom(panel, true);
    });
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('.zoom-panel'), bind);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.keyCode === 27) {
        Array.prototype.forEach.call(document.querySelectorAll('.zoom-panel.zoomed'), function (p) { setZoom(p, false); });
      }
    });
  }

  w.PanelZoom = {
    init: init,
    setZoom: setZoom,
    collapse: function (panel) { setZoom(panel, false); },
    collapseAll: function () {
      Array.prototype.forEach.call(document.querySelectorAll('.zoom-panel.zoomed'), function (p) { setZoom(p, false); });
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
