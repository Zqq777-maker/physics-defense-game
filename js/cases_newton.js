/* 案件数据镜像：镜像自 data/newton_elevator.json。通过 HTTP 访问时优先 fetch 原始 JSON；直接双击打开 HTML 时改用此兜底数据。 */
(typeof window !== 'undefined' ? window : globalThis).CASE_NEWTON = {
  "title": "牛顿电梯·死亡自由落体",
  "subtitle": "三道物理锁 · 一步错，自由落体",
  "physics_domain": [
    "牛顿第二定律",
    "受力分解",
    "超重与失重",
    "匀变速直线运动"
  ],
  "scene": "你困在废弃实验楼的电梯里。三道锁依次亮起：斜面拉力、直道斜面、斜面与水平道。任意一道输错，电梯自由落体；三道全对，门才会开。点击发光圆球收集条件。",
  "rules": "三锁依次解开。输错 → 你已死亡；全对 → 恭喜你已逃脱。",
  "question": "依次解开三道物理锁，逃出电梯。",
  "mode": "escape",
  "params": {
    "lock1": {
      "angleDeg": 30,
      "mass": 2,
      "g": 10,
      "tensionCoef": 10,
      "tensionAngleDeg": 30,
      "muDenom": 5,
      "tV": 3,
      "tS": 2,
      "digits": 5
    },
    "lock2": {
      "abLen": 16,
      "vB": 8,
      "bcLen": 20,
      "sinTheta": 0.26,
      "mass": 110,
      "g": 10,
      "tTotal": 6,
      "digits": 5
    },
    "lock3": {
      "mass": 2,
      "g": 10,
      "sin37": 0.6,
      "cos37": 0.8,
      "abLen": 8,
      "muAB": 0.5,
      "vB": 4,
      "bcLen": 8,
      "muMul": 10,
      "velocityDown": true
    }
  },
  "locks": [
    {
      "id": "lock1",
      "index": 1,
      "name": "斜面拉力锁",
      "icon": "⟱",
      "view": "lock1",
      "imageTitle": "第一道锁 · 斜面拉力",
      "answerLabel": "五位密码：第一位是加速度的整数；第二、三位是 3 秒时速度的两位数字；第四、五位是 2 秒时位移的两位数字。",
      "answerKind": "digits",
      "answerDigits": 5,
      "voiceHint": "第一道锁，斜面拉力。点击三个圆球收集条件。",
      "markers": [
        {
          "id": "m1_slope",
          "lockId": "lock1",
          "label": "斜面",
          "icon": "📐",
          "position": [
            -5.7,
            1.4,
            0
          ],
          "title": "斜面 30° · μ=√3/5",
          "content": "倾角 θ=30°（sin30°=0.5，cos30°=√3/2）；物块与斜面间动摩擦因数 μ=√3/5。",
          "voiceText": "这是一个三十度斜面，物块与斜面之间的动摩擦因数是五分之根号三。",
          "speaker": "narrator"
        },
        {
          "id": "m1_block",
          "lockId": "lock1",
          "label": "物块",
          "icon": "🧊",
          "position": [
            -5.7,
            2.0,
            1.3
          ],
          "title": "物块 2 kg · 从静止出发",
          "content": "质量 m=2 kg，重力 G=20 N；初速度 v₀=0，沿斜面向上运动。",
          "voiceText": "物块质量两千克，重力二十牛，从静止开始沿斜面向上运动。",
          "speaker": "narrator"
        },
        {
          "id": "m1_rope",
          "lockId": "lock1",
          "label": "绳子",
          "icon": "🪢",
          "position": [
            -5.7,
            3.6,
            0.4
          ],
          "title": "轻绳拉力 10√3 N",
          "content": "拉力 T=10√3 N；绳子与斜面成 30° 夹角，方向沿斜面向上。",
          "voiceText": "轻绳拉力十倍根号三牛，绳子与斜面成三十度夹角，方向沿斜面向上。",
          "speaker": "narrator"
        }
      ]
    },
    {
      "id": "lock2",
      "index": 2,
      "name": "直道斜面运动锁",
      "icon": "⟍",
      "view": "lock2",
      "imageTitle": "第二道锁 · 直道与斜面",
      "answerLabel": "五位密码。第一位：取水平直道 AB 段加速度的整数部分；第二、三位：经过 C 点时速度的两位数字；第四、五位：倾斜直道 BC 段受到阻力的两位数字。",
      "answerKind": "digits",
      "answerDigits": 5,
      "voiceHint": "第二道锁，直道与斜面。点击六个圆球收集条件。第一位取水平直道 AB 段加速度的整数部分。",
      "markers": [
        {
          "id": "m2_a",
          "lockId": "lock2",
          "label": "A点",
          "icon": "●",
          "position": [
            5.7,
            2.9,
            -2.9
          ],
          "title": "A 点速度 0",
          "content": "物块从 A 点静止出发，初速度 v₀=0。",
          "voiceText": "A 点，物块从这里静止出发，初速度为零。",
          "speaker": "narrator"
        },
        {
          "id": "m2_block",
          "lockId": "lock2",
          "label": "小物块",
          "icon": "🧊",
          "position": [
            5.7,
            3.6,
            -1.7
          ],
          "title": "质量 110 kg",
          "content": "小物块质量 m=110 kg。",
          "voiceText": "小物块质量一百一十千克。",
          "speaker": "narrator"
        },
        {
          "id": "m2_ab",
          "lockId": "lock2",
          "label": "AB段",
          "icon": "━━",
          "position": [
            5.7,
            1.6,
            -1.1
          ],
          "title": "水平直道 AB = 16 m",
          "content": "水平直道 AB 长度 16 m。",
          "voiceText": "水平直道 A B，长十六米。",
          "speaker": "narrator"
        },
        {
          "id": "m2_b",
          "lockId": "lock2",
          "label": "B点",
          "icon": "●",
          "position": [
            5.7,
            3.2,
            0.1
          ],
          "title": "B 点速度 8 m/s",
          "content": "物块到达 B 点时速度 v_B=8 m/s。",
          "voiceText": "B 点，物块速度每秒八米。",
          "speaker": "narrator"
        },
        {
          "id": "m2_bc",
          "lockId": "lock2",
          "label": "BC段",
          "icon": "⟍",
          "position": [
            5.7,
            2.0,
            1.5
          ],
          "title": "倾斜直道 BC = 20 m",
          "content": "倾斜直道 BC 长 20 m；倾角正弦值 sinθ=0.26，g=10 m/s²。",
          "voiceText": "倾斜直道 B C 长二十米，倾角正弦值零点二六，重力加速度取每二次方秒十米。",
          "speaker": "narrator"
        },
        {
          "id": "m2_timer",
          "lockId": "lock2",
          "label": "计时器",
          "icon": "⏱",
          "position": [
            5.7,
            4.9,
            0
          ],
          "title": "总用时 6 s",
          "content": "A 到 C 总用时 6 s。物块在 AB 段和 BC 段均做匀加速直线运动。",
          "voiceText": "从 A 到 C 总用时六秒。物块在 A B 段和 B C 段均做匀加速直线运动。",
          "speaker": "narrator"
        }
      ]
    },
    {
      "id": "lock3",
      "index": 3,
      "name": "斜面与水平道锁",
      "icon": "⟍",
      "view": "lock3",
      "imageTitle": "第三道锁 · 斜面 AB + 水平直道 BC",
      "answerLabel": "三位密码：第一位是你此刻加速度大小；第二位是在斜面 AB 上的运动时间；第三位是水平直道 BC 动摩擦因数的 10 倍。再选运动状态：A 加速下落 / B 减速下落。",
      "answerKind": "digit_and_choice",
      "answerDigits": 3,
      "choices": [
        {
          "id": "accel_down",
          "label": "A 加速下落"
        },
        {
          "id": "decel_down",
          "label": "B 减速下落"
        }
      ],
      "voiceHint": "第三道锁。密码三位：加速度大小、A B 上的运动时间、B C 动摩擦因数的十倍。再选运动状态：A 加速下落，B 减速下落。",
      "markers": [
        {
          "id": "m3_block",
          "lockId": "lock3",
          "label": "小球",
          "icon": "●",
          "position": [
            -4.2,
            4.5,
            -5.4
          ],
          "title": "小球 2 kg",
          "content": "小球从 A 点由静止释放，质量 m=2 kg。",
          "voiceText": "斜面顶端的小球质量两千克，从静止开始下滑。",
          "speaker": "narrator"
        },
        {
          "id": "m3_slope",
          "lockId": "lock3",
          "label": "斜面AB",
          "icon": "📐",
          "position": [
            -2.5,
            2.4,
            -5.4
          ],
          "title": "AB：37° · 8 m · μ=0.5",
          "content": "斜面 AB 倾角 37°（sin37°=0.6，cos37°=0.8），长 8 m，动摩擦因数 0.5。",
          "voiceText": "斜面 A B 倾角三十七度，长八米，动摩擦因数零点五。",
          "speaker": "narrator"
        },
        {
          "id": "m3_b",
          "lockId": "lock3",
          "label": "B点",
          "icon": "●",
          "position": [
            -0.4,
            1.5,
            -5.4
          ],
          "title": "B 点速度 4 m/s",
          "content": "小球滑到 B 点时速度 v_B=4 m/s。",
          "voiceText": "小球滑到 B 点时，速度是每秒四米。",
          "speaker": "narrator"
        },
        {
          "id": "m3_bc",
          "lockId": "lock3",
          "label": "BC段",
          "icon": "━━",
          "position": [
            2.4,
            1.5,
            -5.4
          ],
          "title": "水平直道 BC = 8 m",
          "content": "水平直道 BC 长 8 m，小球过 B 点后最终停在 C 点。",
          "voiceText": "水平直道 B C 长八米，小球最终停在 C 点。",
          "speaker": "narrator"
        }
      ]
    }
  ],
  "solutions": {
    "lock1": {
      "derivation": [
        {
          "title": "垂直斜面方向",
          "formula": "N + T·sin30° = G·cos30° → N = {{N}} N"
        },
        {
          "title": "动摩擦力",
          "formula": "f = μN = {{f}} N，方向沿斜面向下"
        },
        {
          "title": "沿斜面合力",
          "formula": "F = {{Tpar}} − {{Gpar}} − {{f}} = {{F}} N"
        },
        {
          "title": "加速度",
          "formula": "a = F/m = {{a}} m/s² → 第一位 {{a}}"
        },
        {
          "title": "3 秒速度",
          "formula": "v = a·t = {{a}}×{{tV}} = {{v}} → 第二、三位 {{vDigit}}"
        },
        {
          "title": "2 秒位移",
          "formula": "s = ½at² = {{s}} → 第四、五位 {{sDigit}}"
        },
        {
          "title": "第一锁密码",
          "formula": "{{pwd}}"
        }
      ],
      "conclusion": "加速度 1，3 秒速度 3，2 秒位移 2，第一锁密码 10302。"
    },
    "lock2": {
      "derivation": [
        {
          "title": "AB 段加速度（第一位）",
          "formula": "v_B² = 2a·AB → 8² = 2a×16 → a_AB = {{aAB}} m/s² → 取整数 {{aAB}}"
        },
        {
          "title": "用时核对",
          "formula": "t_AB = v_B/a_AB = {{tAB}} s；t_BC = t总 − t_AB = {{tTotal}} − {{tAB}} = {{tBC}} s"
        },
        {
          "title": "BC 段加速度",
          "formula": "20 = 8×{{tBC}} + ½a×{{tBC}}² → a_BC = {{aBC}} m/s²"
        },
        {
          "title": "C 点速度（第二、三位）",
          "formula": "v_C = v_B + a_BC·t_BC = 8 + {{aBC}}×{{tBC}} = {{vC}} → {{vDigit}}"
        },
        {
          "title": "BC 段阻力（第四、五位）",
          "formula": "f = mg·sinθ − ma = {{mg}}×0.26 − 110×{{aBC}} = {{f}} N → {{fDigit}}"
        },
        {
          "title": "第二锁密码",
          "formula": "{{pwd}}"
        }
      ],
      "conclusion": "AB 加速度 2，C 点速度 12，BC 阻力 66，第二锁密码 21266。电梯开始下降。"
    },
    "lock3": {
      "derivation": [
        {
          "title": "斜面 AB 加速度",
          "formula": "v_B² = 2a·AB → 4² = 2a×8 → a_AB = {{aAB}} m/s²"
        },
        {
          "title": "AB 运动时间（第二位）",
          "formula": "t_AB = v_B/a_AB = 4/{{aAB}} = {{tAB}} s → 第二位 {{tAB}}"
        },
        {
          "title": "电梯加速度（第一位）",
          "formula": "a_AB = g′(sin37° − μ·cos37°) = g′(0.6 − 0.5×0.8) → g′ = {{geff}}；a_电梯 = 10 − {{geff}} = {{aElev}} m/s² → 第一位 {{aElev}}"
        },
        {
          "title": "BC 段减速度",
          "formula": "小球由 4 m/s 在 8 m 内停下 → a′ = 4²/(2×8) = {{decel}} m/s²"
        },
        {
          "title": "BC 动摩擦因数（第三位）",
          "formula": "μ_BC = a′/g′ = {{decel}}/{{geff}} = {{muBC}} → ×10 = {{muDigit}} → 第三位 {{muDigit}}"
        },
        {
          "title": "运动状态",
          "formula": "电梯向下运动，加速度也向下 → {{state}}"
        },
        {
          "title": "第三锁密码",
          "formula": "{{pwd}}"
        }
      ],
      "conclusion": "加速度大小 5，AB 运动时间 4 s，BC 动摩擦因数 0.2，第三锁密码 542，状态选 A 加速下落。"
    }
  },
  "expected": {
    "lock1": "10302",
    "lock2": "21266",
    "lock3": {
      "digit": "542",
      "choice": "accel_down"
    }
  },
  "endings": {
    "death": {
      "title": "你已死亡",
      "text": "密码错误！钢缆断裂，电梯自由落体……",
      "voiceText": "密码错误。钢缆断裂，电梯自由落体。你已死亡。"
    },
    "escape": {
      "title": "恭喜你已逃脱！",
      "text": "三道锁全部解开，电梯门缓缓打开，门外是明亮的实验楼走廊。通关！",
      "voiceText": "三道锁全部解开。电梯门缓缓打开，门外是明亮的实验楼走廊。恭喜你已逃脱！"
    }
  },
  "audio": {
    "ambient": {
      "style": "puzzle",
      "defaultVolume": 0.38,
      "defaultOn": true,
      "padLevel": 0.24,
      "noteLevel": 0.1,
      "chordSeconds": 8,
      "noteMinGap": 5,
      "noteMaxGap": 11
    },
    "click": {
      "frequency": 880,
      "duration": 0.07,
      "volume": 0.18
    },
    "voiceVolume": 1.0,
    "voiceMode": "neural",
    "voices": {
      "narrator": {
        "label": "主持人",
        "pitch": 1.0,
        "rate": 1.0,
        "volume": 1.0
      },
      "system": {
        "label": "电梯系统",
        "pitch": 0.8,
        "rate": 0.92,
        "volume": 1.0
      }
    },
    "voiceClips": {
      "intro": {
        "file": "media/voice_newton/intro.mp3",
        "speaker": "narrator",
        "text": "你困在废弃实验楼的电梯里。三道锁依次亮起：斜面拉力、直道斜面、斜面与水平道。任意一道输错，电梯自由落体；三道全对，门才会开。点击发光圆球收集条件。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "rules": {
        "file": "media/voice_newton/rules.mp3",
        "speaker": "system",
        "text": "三锁依次解开。输错 → 你已死亡；全对 → 恭喜你已逃脱。",
        "voice": "zh-CN-YunyangNeural"
      },
      "hint_lock1": {
        "file": "media/voice_newton/hint_lock1.mp3",
        "speaker": "system",
        "text": "第一道锁，斜面拉力。点击三个圆球收集条件。",
        "voice": "zh-CN-YunyangNeural"
      },
      "note_lock1": {
        "file": "media/voice_newton/note_lock1.mp3",
        "speaker": "system",
        "text": "五位密码：第一位是加速度的整数；第二、三位是 3 秒时速度的两位数字；第四、五位是 2 秒时位移的两位数字。",
        "voice": "zh-CN-YunyangNeural"
      },
      "clue_m1_slope": {
        "file": "media/voice_newton/clue_m1_slope.mp3",
        "speaker": "narrator",
        "text": "这是一个三十度斜面，物块与斜面之间的动摩擦因数是五分之根号三。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m1_block": {
        "file": "media/voice_newton/clue_m1_block.mp3",
        "speaker": "narrator",
        "text": "物块质量两千克，重力二十牛，从静止开始沿斜面向上运动。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m1_rope": {
        "file": "media/voice_newton/clue_m1_rope.mp3",
        "speaker": "narrator",
        "text": "轻绳拉力十倍根号三牛，绳子与斜面成三十度夹角，方向沿斜面向上。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "solve_lock1": {
        "file": "media/voice_newton/solve_lock1.mp3",
        "speaker": "narrator",
        "text": "加速度 1，3 秒速度 3，2 秒位移 2，第一锁密码 10302。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "hint_lock2": {
        "file": "media/voice_newton/hint_lock2.mp3",
        "speaker": "system",
        "text": "第二道锁，直道与斜面。点击六个圆球收集条件。第一位取水平直道 AB 段加速度的整数部分。",
        "voice": "zh-CN-YunyangNeural"
      },
      "note_lock2": {
        "file": "media/voice_newton/note_lock2.mp3",
        "speaker": "system",
        "text": "五位密码。第一位：取水平直道 AB 段加速度的整数部分；第二、三位：经过 C 点时速度的两位数字；第四、五位：倾斜直道 BC 段受到阻力的两位数字。",
        "voice": "zh-CN-YunyangNeural"
      },
      "clue_m2_a": {
        "file": "media/voice_newton/clue_m2_a.mp3",
        "speaker": "narrator",
        "text": "A 点，物块从这里静止出发，初速度为零。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m2_block": {
        "file": "media/voice_newton/clue_m2_block.mp3",
        "speaker": "narrator",
        "text": "小物块质量一百一十千克。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m2_ab": {
        "file": "media/voice_newton/clue_m2_ab.mp3",
        "speaker": "narrator",
        "text": "水平直道 A B，长十六米。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m2_b": {
        "file": "media/voice_newton/clue_m2_b.mp3",
        "speaker": "narrator",
        "text": "B 点，物块速度每秒八米。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m2_bc": {
        "file": "media/voice_newton/clue_m2_bc.mp3",
        "speaker": "narrator",
        "text": "倾斜直道 B C 长二十米，倾角正弦值零点二六，重力加速度取每二次方秒十米。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m2_timer": {
        "file": "media/voice_newton/clue_m2_timer.mp3",
        "speaker": "narrator",
        "text": "从 A 到 C 总用时六秒。物块在 A B 段和 B C 段均做匀加速直线运动。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "solve_lock2": {
        "file": "media/voice_newton/solve_lock2.mp3",
        "speaker": "narrator",
        "text": "AB 加速度 2，C 点速度 12，BC 阻力 66，第二锁密码 21266。电梯开始下降。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "hint_lock3": {
        "file": "media/voice_newton/hint_lock3.mp3",
        "speaker": "system",
        "text": "第三道锁。密码三位：加速度大小、A B 上的运动时间、B C 动摩擦因数的十倍。再选运动状态：A 加速下落，B 减速下落。",
        "voice": "zh-CN-YunyangNeural"
      },
      "note_lock3": {
        "file": "media/voice_newton/note_lock3.mp3",
        "speaker": "system",
        "text": "三位密码：第一位是你此刻加速度大小；第二位是在斜面 AB 上的运动时间；第三位是水平直道 BC 动摩擦因数的 10 倍。再选运动状态：A 加速下落 / B 减速下落。",
        "voice": "zh-CN-YunyangNeural"
      },
      "clue_m3_block": {
        "file": "media/voice_newton/clue_m3_block.mp3",
        "speaker": "narrator",
        "text": "斜面顶端的小球质量两千克，从静止开始下滑。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m3_slope": {
        "file": "media/voice_newton/clue_m3_slope.mp3",
        "speaker": "narrator",
        "text": "斜面 A B 倾角三十七度，长八米，动摩擦因数零点五。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m3_b": {
        "file": "media/voice_newton/clue_m3_b.mp3",
        "speaker": "narrator",
        "text": "小球滑到 B 点时，速度是每秒四米。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "clue_m3_bc": {
        "file": "media/voice_newton/clue_m3_bc.mp3",
        "speaker": "narrator",
        "text": "水平直道 B C 长八米，小球最终停在 C 点。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "solve_lock3": {
        "file": "media/voice_newton/solve_lock3.mp3",
        "speaker": "narrator",
        "text": "加速度大小 5，AB 运动时间 4 s，BC 动摩擦因数 0.2，第三锁密码 542，状态选 A 加速下落。",
        "voice": "zh-CN-XiaoxiaoNeural"
      },
      "end_death": {
        "file": "media/voice_newton/end_death.mp3",
        "speaker": "system",
        "text": "密码错误。钢缆断裂，电梯自由落体。你已死亡。",
        "voice": "zh-CN-YunyangNeural"
      },
      "end_escape": {
        "file": "media/voice_newton/end_escape.mp3",
        "speaker": "system",
        "text": "三道锁全部解开。电梯门缓缓打开，门外是明亮的实验楼走廊。恭喜你已逃脱！",
        "voice": "zh-CN-YunyangNeural"
      },
      "wrong": {
        "file": "media/voice_newton/wrong.mp3",
        "speaker": "system",
        "text": "密码错误。钢缆断裂，电梯开始自由落体。",
        "voice": "zh-CN-YunyangNeural"
      }
    },
    "minimap": {
      "note": "电梯轿厢平面图：左=第一锁，右=第二锁，门侧=第三锁"
    }
  },
  "camera": {
    "position": [
      0,
      8.2,
      16.5
    ],
    "target": [
      0,
      3.2,
      -2.0
    ]
  },
  "views": [
    {
      "id": "overview",
      "name": "全景",
      "sub": "扩大后的轿厢",
      "position": [
        0,
        8.2,
        16.5
      ],
      "target": [
        0,
        3.2,
        -2.0
      ]
    },
    {
      "id": "lock1",
      "name": "第一锁",
      "sub": "斜面拉力",
      "position": [
        -1.0,
        4.4,
        2.5
      ],
      "target": [
        -5.7,
        2.6,
        0
      ]
    },
    {
      "id": "lock2",
      "name": "第二锁",
      "sub": "直道斜面",
      "position": [
        1.0,
        4.4,
        2.5
      ],
      "target": [
        5.7,
        2.6,
        0
      ]
    },
    {
      "id": "lock3",
      "name": "第三锁",
      "sub": "斜面 + 水平道",
      "position": [
        0,
        5.0,
        2.6
      ],
      "target": [
        -0.4,
        2.9,
        -5.7
      ]
    }
  ],
  "scenes": [],
  "markers": [
    {
      "id": "m1_slope",
      "lockId": "lock1",
      "label": "斜面",
      "icon": "📐",
      "position": [
        -5.7,
        1.4,
        0
      ],
      "title": "斜面 30° · μ=√3/5",
      "content": "倾角 θ=30°（sin30°=0.5，cos30°=√3/2）；物块与斜面间动摩擦因数 μ=√3/5。",
      "voiceText": "这是一个三十度斜面，物块与斜面之间的动摩擦因数是五分之根号三。",
      "speaker": "narrator"
    },
    {
      "id": "m1_block",
      "lockId": "lock1",
      "label": "物块",
      "icon": "🧊",
      "position": [
        -5.7,
        2.0,
        1.3
      ],
      "title": "物块 2 kg · 从静止出发",
      "content": "质量 m=2 kg，重力 G=20 N；初速度 v₀=0，沿斜面向上运动。",
      "voiceText": "物块质量两千克，重力二十牛，从静止开始沿斜面向上运动。",
      "speaker": "narrator"
    },
    {
      "id": "m1_rope",
      "lockId": "lock1",
      "label": "绳子",
      "icon": "🪢",
      "position": [
        -5.7,
        3.6,
        0.4
      ],
      "title": "轻绳拉力 10√3 N",
      "content": "拉力 T=10√3 N；绳子与斜面成 30° 夹角，方向沿斜面向上。",
      "voiceText": "轻绳拉力十倍根号三牛，绳子与斜面成三十度夹角，方向沿斜面向上。",
      "speaker": "narrator"
    },
    {
      "id": "m2_a",
      "lockId": "lock2",
      "label": "A点",
      "icon": "●",
      "position": [
        5.7,
        2.9,
        -2.9
      ],
      "title": "A 点速度 0",
      "content": "物块从 A 点静止出发，初速度 v₀=0。",
      "voiceText": "A 点，物块从这里静止出发，初速度为零。",
      "speaker": "narrator"
    },
    {
      "id": "m2_block",
      "lockId": "lock2",
      "label": "小物块",
      "icon": "🧊",
      "position": [
        5.7,
        3.6,
        -1.7
      ],
      "title": "质量 110 kg",
      "content": "小物块质量 m=110 kg。",
      "voiceText": "小物块质量一百一十千克。",
      "speaker": "narrator"
    },
    {
      "id": "m2_ab",
      "lockId": "lock2",
      "label": "AB段",
      "icon": "━━",
      "position": [
        5.7,
        1.6,
        -1.1
      ],
      "title": "水平直道 AB = 16 m",
      "content": "水平直道 AB 长度 16 m。",
      "voiceText": "水平直道 A B，长十六米。",
      "speaker": "narrator"
    },
    {
      "id": "m2_b",
      "lockId": "lock2",
      "label": "B点",
      "icon": "●",
      "position": [
        5.7,
        3.2,
        0.1
      ],
      "title": "B 点速度 8 m/s",
      "content": "物块到达 B 点时速度 v_B=8 m/s。",
      "voiceText": "B 点，物块速度每秒八米。",
      "speaker": "narrator"
    },
    {
      "id": "m2_bc",
      "lockId": "lock2",
      "label": "BC段",
      "icon": "⟍",
      "position": [
        5.7,
        2.0,
        1.5
      ],
      "title": "倾斜直道 BC = 20 m",
      "content": "倾斜直道 BC 长 20 m；倾角正弦值 sinθ=0.26，g=10 m/s²。",
      "voiceText": "倾斜直道 B C 长二十米，倾角正弦值零点二六，重力加速度取每二次方秒十米。",
      "speaker": "narrator"
    },
    {
      "id": "m2_timer",
      "lockId": "lock2",
      "label": "计时器",
      "icon": "⏱",
      "position": [
        5.7,
        4.9,
        0
      ],
      "title": "总用时 6 s",
      "content": "A 到 C 总用时 6 s。物块在 AB 段和 BC 段均做匀加速直线运动。",
      "voiceText": "从 A 到 C 总用时六秒。物块在 A B 段和 B C 段均做匀加速直线运动。",
      "speaker": "narrator"
    },
    {
      "id": "m3_block",
      "lockId": "lock3",
      "label": "小球",
      "icon": "●",
      "position": [
        -4.2,
        4.5,
        -5.4
      ],
      "title": "小球 2 kg",
      "content": "小球从 A 点由静止释放，质量 m=2 kg。",
      "voiceText": "斜面顶端的小球质量两千克，从静止开始下滑。",
      "speaker": "narrator"
    },
    {
      "id": "m3_slope",
      "lockId": "lock3",
      "label": "斜面AB",
      "icon": "📐",
      "position": [
        -2.5,
        2.4,
        -5.4
      ],
      "title": "AB：37° · 8 m · μ=0.5",
      "content": "斜面 AB 倾角 37°（sin37°=0.6，cos37°=0.8），长 8 m，动摩擦因数 0.5。",
      "voiceText": "斜面 A B 倾角三十七度，长八米，动摩擦因数零点五。",
      "speaker": "narrator"
    },
    {
      "id": "m3_b",
      "lockId": "lock3",
      "label": "B点",
      "icon": "●",
      "position": [
        -0.4,
        1.5,
        -5.4
      ],
      "title": "B 点速度 4 m/s",
      "content": "小球滑到 B 点时速度 v_B=4 m/s。",
      "voiceText": "小球滑到 B 点时，速度是每秒四米。",
      "speaker": "narrator"
    },
    {
      "id": "m3_bc",
      "lockId": "lock3",
      "label": "BC段",
      "icon": "━━",
      "position": [
        2.4,
        1.5,
        -5.4
      ],
      "title": "水平直道 BC = 8 m",
      "content": "水平直道 BC 长 8 m，小球过 B 点后最终停在 C 点。",
      "voiceText": "水平直道 B C 长八米，小球最终停在 C 点。",
      "speaker": "narrator"
    }
  ]
};
