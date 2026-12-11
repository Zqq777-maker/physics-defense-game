/* 案件数据镜像：镜像自 data/warehouse_trace.json。通过 HTTP 访问时优先 fetch 原始 JSON；直接双击打开 HTML 时改用此兜底数据。 */
(typeof window !== 'undefined' ? window : globalThis).CASE_FALLBACK = {
  "id": "warehouse_trace",
  "title": "密闭仓库的拖痕",
  "mode": "detective",
  "map": "warehouse",
  "physics_domain": ["force_analysis", "friction", "newton_first_law"],
  "scene": "警方到场后勘验：仓库内侧角落留有保险箱原位的灰尘轮廓，一条长长的拖痕从那里一直延伸到大门；监控已损坏，保安是唯一目击证人。地面还散落着两份警方纸质报告与一个摩擦实验区。点击发光标记、保险箱或保安收集线索。",
  "question": "保安说：“我看见一个人用一根绳子，把 200 kg 的保险箱一路拖到门口拖走了。”请判断他是否说谎。",
  "tolerance": {
    "mu": 0.02,
    "sin": 0.02,
    "cos": 0.02,
    "TBoxMin": 15,
    "TPersonMax": 10
  },
  "expected": {
    "answer": "guard_lie",
    "reason": "person_friction_insufficient"
  },
  "answer_options": [
    { "id": "guard_lie", "label": "保安说谎" },
    { "id": "guard_truth", "label": "保安说的是真话" }
  ],
  "reason_options": [
    { "id": "person_friction_insufficient", "label": "人的最大静摩擦力不足以提供拉动保险箱所需的拉力，人会先打滑" },
    { "id": "rope_break", "label": "保险箱太重，绳子一定会断" },
    { "id": "self_slide", "label": "地面太滑，保险箱自己滑到了门口" },
    { "id": "camera_broken", "label": "监控损坏是人为破坏，所以保安一定在说谎" }
  ],
  "rubric": [
    { "id": "mu", "label": "求出摩擦因数 μ", "hint": "提示：在实验区拉动小物块，用刚拉动时的读数计算 μ = F / (m·g) = 20 / (4×10)。" },
    { "id": "rope", "label": "分解绳力：求 sinθ、cosθ", "hint": "提示：sinθ = (1.5−0.3) / 2，cosθ = 1.6 / 2。绳子是斜的，要分解。" },
    { "id": "box", "label": "求保险箱所需最小拉力 T箱,min", "hint": "提示：T箱,min = μMg / (cosθ + μ·sinθ)，向上分力会减小正压力。" },
    { "id": "person", "label": "求人不打滑的最大拉力 T人,max", "hint": "提示：T人,max = μ鞋·m·g / (cosθ − μ鞋·sinθ)，向上分力同样会减小人的正压力。" },
    { "id": "conclusion", "label": "结论：保安是否说谎 + 理由", "hint": "提示：比较两个拉力。若 T箱,min > T人,max，箱子还没动人就先打滑。" }
  ],
  "clues": [
    {
      "id": "drag_scene",
      "type": "physical",
      "title": "仓库现场与拖痕",
      "content": "灰尘轮廓 + 通向大门的长拖痕",
      "detail": "警方到场后拍摄：保险箱原位的灰尘轮廓清晰（青色描边），一条长拖痕（青色高亮）从原位延伸到大门；监控损坏，无影像佐证。点击轮廓或拖痕均可归档。",
      "quantities": [],
      "source": "scene"
    },
    {
      "id": "box_mass",
      "type": "physical",
      "title": "保险箱铭牌",
      "content": "M = 200 kg",
      "detail": "点击现场的保险箱，铭牌显示自重 200 kg；取 g = 10 N/kg。",
      "quantities": [
        { "label": "M", "value": "200", "unit": "kg" },
        { "label": "g", "value": "10", "unit": "N/kg" }
      ],
      "source": "object"
    },
    {
      "id": "rope_geometry",
      "type": "testimony",
      "title": "证词回放：绳子的几何",
      "content": "L=2m, h1=0.3m, h2=1.5m",
      "detail": "点击现场的保安回放回忆：绳子绷直长 2 m，一端绑在离地 0.3 m 的把手上，另一端被人拉起到离地 1.5 m 处。看完回忆后进入受力图构建：分别为保险箱和人标出四个力并分解绳拉力，系统检查箭头方向与分力。",
      "quantities": [
        { "label": "L", "value": "2", "unit": "m" },
        { "label": "h1", "value": "0.3", "unit": "m" },
        { "label": "h2", "value": "1.5", "unit": "m" },
        { "label": "x", "value": "1.6", "unit": "m" },
        { "label": "m", "value": "50", "unit": "kg" }
      ],
      "source": "recall"
    },
    {
      "id": "suspect_mass",
      "type": "testimony",
      "title": "嫌疑人体重",
      "content": "保安称：m ≈ 50 kg",
      "detail": "在保安回忆视频里点击嫌疑人：保安说那人体重约 50 kg。计算时按 50 kg 取值。",
      "quantities": [
        { "label": "m", "value": "50", "unit": "kg" }
      ],
      "source": "recall_suspect"
    },
    {
      "id": "friction_test",
      "type": "physical",
      "title": "小铁块摩擦实验",
      "content": "亲手拉动：刚滑动时 F = 20 N",
      "detail": "在仓库地面的实验区亲手拉动 4 kg 小物块：拉力逐渐增大，物块刚要滑动时测力计读数定格在 20 N，由此得到最大静摩擦因数 μ = F / (m·g) = 20 / (4×10) = 0.5。",
      "quantities": [
        { "label": "mTest", "value": "4", "unit": "kg" },
        { "label": "FTest", "value": "20", "unit": "N" },
        { "label": "μ", "value": "0.5", "unit": "" }
      ],
      "source": "experiment"
    },
    {
      "id": "person",
      "type": "physical",
      "title": "警方鞋底线索",
      "content": "μ鞋 = 0.5",
      "detail": "警方调查：正常人鞋底与这种地面的最大静摩擦因数约为 0.5。嫌疑人拉绳时，绳子也以同样大小反拉人。地面纸质报告位于实验区旁边。",
      "quantities": [
        { "label": "muShoe", "value": "0.5", "unit": "" }
      ],
      "source": "report"
    }
  ],
  "markers": [
    { "id": "m_scene", "clueId": "drag_scene", "label": "长拖痕", "form": "scene", "icon": "➜", "position": [-1.0, 0.45, -8.3], "related": "从原位延伸到大门", "tip": "点击地面的青色高亮拖痕" },
    { "id": "m_dust", "clueId": "drag_scene", "label": "灰尘轮廓", "form": "mark", "icon": "◇", "position": [-3.2, 0.45, -6.4], "related": "保险箱原位", "tip": "点击地面的青色虚线轮廓" },
    { "id": "m_box", "clueId": "box_mass", "label": "保险箱", "form": "object", "icon": "🏦", "position": [-3.2, 1.1, -6.4], "related": "点击铭牌读取重量", "tip": "点击场景中的保险箱" },
    { "id": "m_rope", "clueId": "rope_geometry", "label": "证词回放", "form": "recall", "icon": "🎞", "position": [3.4, 1.3, -8.2], "related": "点击保安播放回忆", "tip": "点击保安，观看证词回放" },
    { "id": "m_suspect", "clueId": "suspect_mass", "label": "嫌疑人", "form": "suspect", "icon": "🧍", "position": [800, 480, 0], "related": "回忆视频中点击嫌疑人", "tip": "在回忆视频里点击嫌疑人" },
    { "id": "m_test", "clueId": "friction_test", "label": "摩擦实验区", "form": "experiment", "icon": "🧪", "position": [3.6, 0, -2.0], "related": "亲手拉动 4 kg 物块", "tip": "点击实验区，自己拉动铁块读数" },
    { "id": "m_shoe", "clueId": "person", "label": "鞋底调查记录", "form": "paper", "icon": "📋", "position": [5.2, 0, -4.2], "related": "μ = 0.5", "tip": "点击地上的纸质报告" }
  ],
  "experiment": {
    "mass": 4,
    "g": 10,
    "threshold": 20,
    "mu": 0.5,
    "title": "警方小实验 · 拉动小铁块",
    "hint": "缓慢向右拖动测力计手柄；拉力增大到物块刚要滑动时读数会定格。"
  },
  "force_analysis": {
    "title": "受力分析 · 构建受力图",
    "hint": "先看清回忆里绳子的角度：对保险箱和人分别拖出重力、支持力、摩擦力、绳拉力；放好绳拉力后再补上水平与竖直分力。",
    "sin": 0.6,
    "cos": 0.8,
    "toleranceDeg": { "cardinal": 26, "tension": 20 },
    "equations": {
      "box": [
        "竖直：N + T·sinθ = Mg　（绳的向上分力减小正压力）",
        "水平：刚好拉动时 T·cosθ = f_max = μN",
        "⇒ T箱,min = μMg / (cosθ + μ·sinθ)"
      ],
      "person": [
        "竖直：N = mg + T·sinθ　（绳的向下分力增大正压力）",
        "水平：刚好打滑时 T·cosθ = f_max = μN",
        "⇒ T人,max = μmg / (cosθ − μ·sinθ)"
      ]
    }
  },
  "recall": {
    "video": "media/guard_recall.mp4",
    "intro": "保安回忆：他看见一个人用绳子把保险箱拖向大门。",
    "suspectTip": "点击画面中的嫌疑人读取体重线索；看完回忆后点「构建受力图」，为保险箱和人分别标注四个力并分解绳拉力"
  },
  "solution": {
    "culprit": "guard_lie",
    "reason": "T_box_min > T_person_max",
    "derivation": [
      { "title": "① 由警方实验求最大静摩擦因数", "formula": "匀速拉动时受力平衡：μ = F / (m·g)\n= {{FTest}} / ({{mTest}} × {{g}}) = {{mu}}" },
      { "title": "② 把斜向绳力分解", "formula": "sinθ = (h₂ − h₁) / L = ({{h2}} − {{h1}}) / {{L}} = {{sin}}\ncosθ = x / L = {{x}} / {{L}} = {{cos}}" },
      { "title": "③ 保险箱刚好被拉动时所需拉力", "formula": "T箱,min = μMg / (cosθ + μ·sinθ)\n= {{mu}} × {{M}} × {{g}} / ({{cos}} + {{mu}} × {{sin}})\n= 1000 / 1.1 ≈ {{TBoxMinApprox}} N" },
      { "title": "④ 人不打滑所能施加的最大拉力", "formula": "T人,max = μ鞋·m·g / (cosθ − μ鞋·sinθ)\n= {{muShoe}} × {{m}} × {{g}} / ({{cos}} − {{muShoe}} × {{sin}})\n= {{TPersonMax}} N（嫌疑人体重按保安证词约 {{m}} kg）" },
      { "title": "⑤ 比较与结论", "formula": "T箱,min ≈ {{TBoxMinApprox}} N > T人,max = {{TPersonMax}} N\n箱子还没动，人就已经先打滑了。一个人用绳子直接拖走保险箱做不到，保安陈述不成立。" }
    ],
    "boundary_note": "本关只用受力平衡（牛顿第一定律）与最大静摩擦，不涉及 F=ma，也不计算加速度。"
  }
}
;
