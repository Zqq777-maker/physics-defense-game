/* 案件数据镜像：镜像自 data/rainy_crosswalk.json。通过 HTTP 访问时优先 fetch 原始 JSON；直接双击打开 HTML 时改用此兜底数据。 */
(typeof window !== 'undefined' ? window : globalThis).CASE_RAINY = {
  "id": "rainy_crosswalk",
  "title": "雨夜斑马线",
  "mode": "detective",
  "map": "rainy_intersection",
  "physics_domain": [
    "motion",
    "uniform_deceleration",
    "speed_from_photos"
  ],
  "scene": "雨夜，司机小刘报警：前挡风玻璃突然被一块塑料布遮住，视线受阻，他立即以最大刹车加速度刹车，到斑马线刚好刹停，没有碰到任何人；下车后发现车头前躺着一个浑身是血的女人，已经死亡。警方到场发现斑马线路口监控损坏，现场无其他车辆停留记录；距斑马线 100 米的另一路口监控每隔 0.1 秒拍一张照片，案发时拍到小刘的车三张连续照片。",
  "question": "小刘的口供是否完全真实？女人是否为小刘撞死？",
  "vehicle": {
    "length": 4,
    "brakeAcceleration": 2,
    "photoInterval": 0.1,
    "poleDistance": 100,
    "claimSpeedKmh": 36
  },
  "tolerance": {
    "speed": 0.6
  },
  "expected": {
    "q1_truth": "not_true",
    "q1_speed": 20,
    "q2_hit": "no",
    "q2_speed": 0
  },
  "sceneMode": "single",
  "scenes": [
    {
      "id": "one",
      "name": "雨夜路口全线",
      "subtitle": "同一场景：前方监控路口（垃圾桶 / 电线杆 / 对侧监控）→ 100 m → 斑马线案发现场",
      "camera": {
        "position": [
          26,
          19,
          -8
        ],
        "target": [
          0,
          0,
          -19
        ]
      },
      "views": [
        {
          "id": "overview",
          "name": "全景",
          "sub": "全线观察",
          "position": [
            26,
            19,
            -8
          ],
          "target": [
            0,
            0,
            -19
          ]
        },
        {
          "id": "sceneA",
          "name": "案发现场",
          "sub": "斑马线",
          "position": [
            4.5,
            4.6,
            -31
          ],
          "target": [
            0,
            0.8,
            -38
          ]
        },
        {
          "id": "sceneB",
          "name": "监控路口",
          "sub": "距现场 100 m",
          "position": [
            5.5,
            4.4,
            9
          ],
          "target": [
            0,
            1.4,
            0
          ]
        }
      ]
    }
  ],
  "clues": [
    {
      "id": "vehicle",
      "type": "physical",
      "speaker": "narrator",
      "title": "车辆参数",
      "content": "车长 4 m · 最大刹车加速度 2 m/s²",
      "detail": "小刘驾驶的轿车：车身全长 4 m，刹车系统最大加速度（减速度大小）为 2 m/s²。照片里车头经过参照物到车身一半经过，正好是半个车长 2 m。",
      "quantities": [
        {
          "label": "车长 L",
          "value": "4",
          "unit": "m"
        },
        {
          "label": "a_max",
          "value": "2",
          "unit": "m/s²"
        }
      ],
      "source": "scene_car"
    },
    {
      "id": "photos_12",
      "type": "physical",
      "speaker": "narrator",
      "title": "照片1与照片2",
      "content": "0.1 s 内车头相对垃圾桶移动半个车长",
      "detail": "监控每隔 0.1 秒拍一张。照片1车头刚到垃圾桶，照片2车身一半经过垃圾桶——车头相对垃圾桶前进了半个车长 2 m。由 v = Δx/Δt 得实际车速 2 ÷ 0.1 = 20 m/s（72 km/h）。",
      "quantities": [
        {
          "label": "Δx",
          "value": "2",
          "unit": "m"
        },
        {
          "label": "Δt",
          "value": "0.1",
          "unit": "s"
        },
        {
          "label": "v",
          "value": "20",
          "unit": "m/s"
        }
      ],
      "source": "scene_camera"
    },
    {
      "id": "photo3_distance",
      "type": "physical",
      "speaker": "narrator",
      "title": "照片3与距离",
      "content": "车头到电线杆时塑料布遮窗 · 杆到斑马线 100 m",
      "detail": "照片3里车头到达监控所在电线杆，此时塑料布刚好遮住前挡风玻璃，说明小刘正是从这里开始刹车。警方核实：该电线杆到斑马线刚好 100 m。以 20 m/s 用 2 m/s² 刹车，距离 v²/(2a) = 100 m，恰好停在斑马线。",
      "quantities": [
        {
          "label": "v₀",
          "value": "20",
          "unit": "m/s"
        },
        {
          "label": "a",
          "value": "2",
          "unit": "m/s²"
        },
        {
          "label": "s",
          "value": "100",
          "unit": "m"
        }
      ],
      "source": "scene_pole"
    },
    {
      "id": "liu_statement",
      "type": "testimony",
      "speaker": "liu",
      "title": "小刘口供",
      "content": "“车速 36 km/h，最大刹车，斑马线刚好停住，没碰到她。”",
      "detail": "小刘称：车速 36 km/h（即 10 m/s）。挡风玻璃被塑料布遮住后立即以最大刹车加速度刹车，到斑马线刚好停住；声称没碰到女人，车只是停在她身前。",
      "voiceText": "我当时车速三十六千米每小时。挡风玻璃被塑料布遮住后，我立刻以最大刹车加速度刹车，到斑马线上刚好刹停。我没有碰到那个女人，车只是刚好停在她身前。",
      "quantities": [
        {
          "label": "口供车速",
          "value": "36",
          "unit": "km/h"
        },
        {
          "label": "换算",
          "value": "10",
          "unit": "m/s"
        }
      ],
      "source": "scene_liu"
    },
    {
      "id": "scene_status",
      "type": "physical",
      "speaker": "police",
      "title": "现场状态",
      "content": "路口监控损毁 · 无其他车辆记录 · 女人已死亡",
      "detail": "警方勘验：斑马线路口监控损毁无法提供画面；案发现场无其他车辆停留记录；女人躺在车头前斑马线上，浑身是血，已死亡。现场没有留下肇事逃逸车辆的痕迹。",
      "voiceText": "警方勘验结果：路口监控损毁，无法提供画面；现场没有其他车辆停留记录；女人躺在斑马线上，浑身是血，已经死亡。",
      "quantities": [],
      "source": "scene_police"
    }
  ],
  "markers": [
    {
      "id": "m_cam_broken",
      "scene": "one",
      "clueId": null,
      "label": "损坏监控",
      "form": "object",
      "icon": "📷",
      "speaker": "police",
      "position": [
        -5.2,
        0,
        -37.5
      ],
      "related": "摄像头已损坏",
      "tip": "摄像头已损坏，无法提供画面",
      "note": "摄像头已损坏，路口没有留下影像。"
    },
    {
      "id": "m_car",
      "scene": "one",
      "clueId": "vehicle",
      "label": "轿车",
      "form": "object",
      "icon": "🚗",
      "speaker": "narrator",
      "position": [
        -1.0,
        0,
        -36.5
      ],
      "related": "车长 4 m · a=2 m/s²",
      "tip": "点击轿车读取车辆参数",
      "note": "车身全长 4 米，最大刹车加速度 2 米每二次方秒。"
    },
    {
      "id": "m_victim",
      "scene": "one",
      "clueId": "scene_status",
      "label": "倒在斑马线的女人",
      "form": "object",
      "icon": "🩸",
      "speaker": "police",
      "position": [
        -1.0,
        0,
        -39.3
      ],
      "related": "浑身是血，已死亡",
      "tip": "点击查看现场状态",
      "note": "女人躺在车头前的斑马线上，浑身是血，已经死亡。"
    },
    {
      "id": "m_liu",
      "scene": "one",
      "clueId": "liu_statement",
      "label": "司机小刘",
      "form": "object",
      "icon": "🧍",
      "speaker": "liu",
      "position": [
        1.9,
        0,
        -35.2
      ],
      "related": "点击听取口供",
      "tip": "点击小刘听取口供",
      "note": "“我车速三十六千米每小时，一直踩着最大刹车停住的。”"
    },
    {
      "id": "m_police_a",
      "scene": "one",
      "clueId": "scene_status",
      "label": "现场警察",
      "form": "object",
      "icon": "👮",
      "speaker": "police",
      "position": [
        3.4,
        0,
        -37.0
      ],
      "related": "监控损毁 · 无其他车辆",
      "tip": "点击警察了解勘验结果",
      "note": "路口监控损毁，现场没有其它车辆停留记录。"
    },
    {
      "id": "m_camera",
      "scene": "one",
      "clueId": "photos_12",
      "label": "监控摄像头",
      "form": "photos",
      "icon": "🎞",
      "speaker": "narrator",
      "position": [
        -4.2,
        3.1,
        0.3
      ],
      "related": "三张连续照片（间隔 0.1 s）",
      "tip": "点击调取三张连续照片与文字描述",
      "note": "监控每隔 0.1 秒拍一张，案发时留下三张连续照片。"
    },
    {
      "id": "m_bin",
      "scene": "one",
      "clueId": "photos_12",
      "label": "垃圾桶",
      "form": "object",
      "icon": "🗑",
      "speaker": "narrator",
      "position": [
        4.2,
        0,
        0.8
      ],
      "related": "照片1、2 的参照物",
      "tip": "点击垃圾桶查看它在照片中的位置",
      "note": "照片1车头刚到这里，照片2车身一半经过这里。垃圾桶与电线杆同在路口右侧，相距约 2 米。"
    },
    {
      "id": "m_pole",
      "scene": "one",
      "clueId": "photo3_distance",
      "label": "电线杆",
      "form": "object",
      "icon": "📍",
      "speaker": "police",
      "position": [
        4.2,
        0,
        0
      ],
      "related": "监控所在 · 距斑马线 100 m",
      "tip": "点击电线杆核对距离",
      "note": "电线杆紧贴地面，到斑马线刚好 100 米；垃圾桶就在它旁边约 2 米。"
    },
    {
      "id": "m_police_b",
      "scene": "one",
      "clueId": "photo3_distance",
      "label": "现场警察",
      "form": "object",
      "icon": "👮",
      "speaker": "police",
      "position": [
        3.0,
        0,
        2.6
      ],
      "related": "照片3 · 杆到斑马线 100 m",
      "tip": "点击警察了解监控与距离",
      "note": "最后一张照片里车头经过的电线杆，到斑马线刚好 100 米。"
    }
  ],
  "photos": [
    {
      "id": "p1",
      "file": "images/case2_photo1.svg",
      "time": "22:13:58.0",
      "caption": "照片1 · 车头刚到垃圾桶",
      "desc": "小刘车辆车头刚刚到达路边垃圾桶的位置。"
    },
    {
      "id": "p2",
      "file": "images/case2_photo2.svg",
      "time": "22:13:58.1",
      "caption": "照片2 · 车身一半经过垃圾桶",
      "desc": "0.1 秒后，车身一半经过垃圾桶，车头相对垃圾桶前进了半个车长 2 m。"
    },
    {
      "id": "p3",
      "file": "images/case2_photo3.svg",
      "time": "22:13:58.2",
      "caption": "照片3 · 车头到电线杆，塑料布遮窗",
      "desc": "又过 0.1 秒，车头到达监控所在电线杆，塑料布刚好遮住前挡风玻璃——从这里开始刹车。"
    }
  ],
  "questions": [
    {
      "id": "q1",
      "title": "第一题 · 口供真假",
      "prompt": "小刘的口供是否完全真实？",
      "options": [
        {
          "id": "true",
          "label": "真实"
        },
        {
          "id": "not_true",
          "label": "不真实"
        }
      ],
      "followup": {
        "showWhen": "not_true",
        "field": "q1Speed",
        "label": "小刘的真实速度为 ______ 米每秒",
        "unit": "m/s"
      }
    },
    {
      "id": "q2",
      "title": "第二题 · 死因判断",
      "prompt": "女人是否为小刘撞死？",
      "options": [
        {
          "id": "yes",
          "label": "是"
        },
        {
          "id": "no",
          "label": "否"
        }
      ],
      "followup": {
        "showWhen": "always",
        "field": "q2Speed",
        "label": "小刘碰到女人时车辆速度为 ______ 米每秒",
        "unit": "m/s"
      }
    }
  ],
  "rubric": [
    {
      "id": "q1_truth",
      "label": "判断口供是否完全真实"
    },
    {
      "id": "q1_speed",
      "label": "算出真实车速 20 m/s"
    },
    {
      "id": "q2_hit",
      "label": "判断女人是否被撞死"
    },
    {
      "id": "q2_speed",
      "label": "碰到女人时的车速 0 m/s"
    }
  ],
  "solution": {
    "q1_truth": "not_true",
    "q1_speed": 20,
    "q2_hit": "no",
    "q2_speed": 0,
    "derivation": [
      {
        "title": "① 由照片1、2 求真实车速",
        "formula": "车头相对垃圾桶移动半个车长：Δx = L/2 = {{L}}/2 = 2 m\n间隔 Δt = {{dt}} s\nv = Δx / Δt = 2 / 0.1 = {{vReal}} m/s = 72 km/h"
      },
      {
        "title": "② 对照口供",
        "formula": "口供车速 36 km/h = 10 m/s\n实测 20 m/s ≠ 10 m/s\n⇒ 口供不真实（小刘实际在超速）"
      },
      {
        "title": "③ 刹车距离验算",
        "formula": "最大刹车加速度 a = {{a}} m/s²，匀减速停车距离 s = v² / (2a)\n按真实车速：s = {{vReal}}² / (2×{{a}}) = {{sReal}} m ⇒ 恰好等于电线杆到斑马线的 {{pole}} m，吻合\n按口供车速：s = 10² / (2×{{a}}) = {{sClaim}} m ⇒ 离斑马线还差 {{gap}} m，根本到不了"
      },
      {
        "title": "④ 到达斑马线时的速度",
        "formula": "从电线杆开始刹车，刹车距离正好 100 m\n到斑马线时 v = v₀ − a·t = 0（车刚好停住）\n⇒ 车停在女人身前，没有碰到她"
      },
      {
        "title": "⑤ 结论",
        "formula": "小刘口供不完全真实：真实车速 {{vReal}} m/s（72 km/h），不是 36 km/h\n女人不是小刘撞死的：车到她面前时速度已为 0 m/s\n浑身是血的致命伤不可能来自一辆已经停住的车——她在此之前就已遇害"
      }
    ],
    "boundary_note": "本关使用匀速运动 v=Δx/Δt 与匀减速停车距离 s=v²/(2a)（由运动学公式推导，不涉及受力分析与 F=ma）。"
  },
  "reconstruction": {
    "video": "media/case2_reconstruction.mp4",
    "intro": "结案还原 · 雨夜超速与那具倒在斑马线上的身体",
    "ending": "那么，这个女人到底是怎么死的？详情请见下个案件《摔碎的花盆》。"
  },
  "audio": {
    "ambient": {
      "defaultVolume": 0.4,
      "defaultOn": true,
      "padLevel": 0.26,
      "noteLevel": 0.12,
      "chordSeconds": 9,
      "noteMinGap": 5,
      "noteMaxGap": 11,
      "style": "puzzle"
    },
    "click": {
      "frequency": 880,
      "duration": 0.07,
      "volume": 0.18
    },
    "voices": {
      "narrator": {
        "label": "旁白",
        "pitch": 1.0,
        "rate": 0.96,
        "volume": 1.0
      },
      "liu": {
        "label": "小刘",
        "pitch": 1.42,
        "rate": 1.18,
        "volume": 1.0
      },
      "police": {
        "label": "警察",
        "pitch": 0.76,
        "rate": 0.9,
        "volume": 1.0
      }
    },
    "minimap": {
      "binPoleMeters": 2,
      "poleCrossMeters": 100,
      "note": "垃圾桶与电线杆相距 2 m，电线杆到斑马线 100 m，按 1:50 比例绘制"
    },
    "voiceClips": {
      "brief": {
        "file": "media/voice/brief.mp3",
        "speaker": "narrator",
        "text": "雨夜，司机小刘报警：前挡风玻璃突然被一块塑料布遮住，视线受阻，他立即以最大刹车加速度刹车，到斑马线刚好刹停，没有碰到任何人；下车后发现车头前躺着一个浑身是血的女人，已经死亡。警方到场发现斑马线路口监控损坏，现场无其他车辆停留记录；距斑马线 100 米的另一路口监控每隔 0.1 秒拍一张照片，案发时拍到小刘的车三张连续照片。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "question": {
        "file": "media/voice/question.mp3",
        "speaker": "narrator",
        "text": "小刘的口供是否完全真实？女人是否为小刘撞死？",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_vehicle": {
        "file": "media/voice/clue_vehicle.mp3",
        "speaker": "narrator",
        "text": "小刘驾驶的轿车：车身全长 4 m，刹车系统最大加速度（减速度大小）为 2 m/s²。照片里车头经过参照物到车身一半经过，正好是半个车长 2 m。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_photos_12": {
        "file": "media/voice/clue_photos_12.mp3",
        "speaker": "narrator",
        "text": "监控每隔 0.1 秒拍一张。照片1车头刚到垃圾桶，照片2车身一半经过垃圾桶——车头相对垃圾桶前进了半个车长 2 m。由 v = Δx/Δt 得实际车速 2 ÷ 0.1 = 20 m/s（72 km/h）。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_photo3_distance": {
        "file": "media/voice/clue_photo3_distance.mp3",
        "speaker": "narrator",
        "text": "照片3里车头到达监控所在电线杆，此时塑料布刚好遮住前挡风玻璃，说明小刘正是从这里开始刹车。警方核实：该电线杆到斑马线刚好 100 m。以 20 m/s 用 2 m/s² 刹车，距离 v²/(2a) = 100 m，恰好停在斑马线。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_liu_statement": {
        "file": "media/voice/clue_liu_statement.mp3",
        "speaker": "liu",
        "text": "我当时车速三十六千米每小时。挡风玻璃被塑料布遮住后，我立刻以最大刹车加速度刹车，到斑马线上刚好刹停。我没有碰到那个女人，车只是刚好停在她身前。",
        "voice": "zh-CN-YunxiNeural"
      },
      "clue_scene_status": {
        "file": "media/voice/clue_scene_status.mp3",
        "speaker": "police",
        "text": "警方勘验结果：路口监控损毁，无法提供画面；现场没有其他车辆停留记录；女人躺在斑马线上，浑身是血，已经死亡。",
        "voice": "zh-CN-YunyangNeural"
      },
      "cap_vehicle": {
        "file": "media/voice/cap_vehicle.mp3",
        "speaker": "narrator",
        "text": "车长四米，最大刹车加速度，每二次方秒两米。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "cap_photos_12": {
        "file": "media/voice/cap_photos_12.mp3",
        "speaker": "narrator",
        "text": "零点一秒里，车头相对垃圾桶走了半个车长，两米。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "cap_photo3_distance": {
        "file": "media/voice/cap_photo3_distance.mp3",
        "speaker": "narrator",
        "text": "塑料布遮住挡风玻璃时，车头正到电线杆，离斑马线一百米。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "cap_liu_statement": {
        "file": "media/voice/cap_liu_statement.mp3",
        "speaker": "liu",
        "text": "小刘说，我当时车速三十六千米每小时。",
        "voice": "zh-CN-YunxiNeural"
      },
      "cap_scene_status": {
        "file": "media/voice/cap_scene_status.mp3",
        "speaker": "narrator",
        "text": "路口监控损毁，现场没有别的车辆停留记录。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "sub_0": {
        "file": "media/voice/sub_0.mp3",
        "speaker": "narrator",
        "text": "雨夜，小刘看周边环境人少，就在市区内超速开车。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "sub_1": {
        "file": "media/voice/sub_1.mp3",
        "speaker": "narrator",
        "text": "行驶中，一块塑料雨布突然遮住前挡风玻璃。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "sub_2": {
        "file": "media/voice/sub_2.mp3",
        "speaker": "narrator",
        "text": "视线受阻，小刘踩死刹车，车辆到斑马线刚好停住。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "sub_3": {
        "file": "media/voice/sub_3.mp3",
        "speaker": "narrator",
        "text": "小刘下车查看，发现车前躺着一个浑身是血的女人。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "sub_4": {
        "file": "media/voice/sub_4.mp3",
        "speaker": "narrator",
        "text": "小刘被吓了一跳，马上报警。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "sub_5": {
        "file": "media/voice/sub_5.mp3",
        "speaker": "liu",
        "text": "我当时车速三十六千米每小时，是最大刹车停住的。",
        "voice": "zh-CN-YunxiNeural"
      },
      "sub_6": {
        "file": "media/voice/sub_6.mp3",
        "speaker": "narrator",
        "text": "为了掩盖超速的事实，小刘谎报了自己的车速。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "sub_7": {
        "file": "media/voice/sub_7.mp3",
        "speaker": "police",
        "text": "最终，小刘因超速等违法行为被扣 6 分、罚款 200 元。",
        "voice": "zh-CN-YunyangNeural"
      },
      "sub_8": {
        "file": "media/voice/sub_8.mp3",
        "speaker": "narrator",
        "text": "那么这个女人到底是怎么死的？详情请见下个案件《摔碎的花盆》。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "notify_all": {
        "file": "media/voice/notify_all.mp3",
        "speaker": "narrator",
        "text": "五条线索全部归档，现在可以提交你的推理了。",
        "voice": "zh-CN-XiaoxiaoNeural"
      }
    },
    "voiceMode": "neural",
    "voiceVolume": 1.0
  },
  "videoSubtitles": [
    {
      "time": 0.4,
      "text": "雨夜，小刘看周边环境人少，就在市区内超速开车。",
      "speaker": "narrator"
    },
    {
      "time": 3.0,
      "text": "行驶中，一块塑料雨布突然遮住前挡风玻璃。",
      "speaker": "narrator"
    },
    {
      "time": 5.8,
      "text": "视线受阻，小刘踩死刹车，车辆到斑马线刚好停住。",
      "speaker": "narrator"
    },
    {
      "time": 8.6,
      "text": "小刘下车查看，发现车前躺着一个浑身是血的女人。",
      "speaker": "narrator"
    },
    {
      "time": 11.4,
      "text": "小刘被吓了一跳，马上报警。",
      "speaker": "narrator"
    },
    {
      "time": 14.0,
      "text": "我当时车速三十六千米每小时，是最大刹车停住的。",
      "speaker": "liu"
    },
    {
      "time": 16.4,
      "text": "为了掩盖超速的事实，小刘谎报了自己的车速。",
      "speaker": "narrator"
    },
    {
      "time": 18.4,
      "text": "最终，小刘因超速等违法行为被扣 6 分、罚款 200 元。",
      "speaker": "police"
    },
    {
      "time": 20.0,
      "text": "那么这个女人到底是怎么死的？详情请见下个案件《摔碎的花盆》。",
      "speaker": "narrator"
    }
  ]
};
