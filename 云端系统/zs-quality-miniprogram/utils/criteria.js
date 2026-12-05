module.exports = {
  "meta": {
    "系统名称": "机电设备质量管控系统",
    "工位代号": "WS-042-A",
    "当前工序": "OP01"
  },
  "steps": [
    {
      "code": "OP01",
      "name": "送料部件(二维工作台)装配与检测"
    },
    {
      "code": "OP02",
      "name": "机械冲料机构与转塔部件调整检测"
    },
    {
      "code": "OP03",
      "name": "模具装配调整与检测"
    },
    {
      "code": "OP04",
      "name": "整机联调与自动加工"
    },
    {
      "code": "OP05",
      "name": "电气接线与驱动参数设置"
    }
  ],
  "criteria": [
    {
      "op": "OP01",
      "name": "直线导轨2与中立板基准面B平行度",
      "unit": "mm",
      "lower": 0,
      "upper": 0.01,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP01",
      "name": "两根直线导轨2平行度(运动精度)",
      "unit": "mm",
      "lower": 0,
      "upper": 0.01,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP01",
      "name": "丝杠2两端等高(轴承座垫片调整)",
      "unit": "mm",
      "lower": 0,
      "upper": 0.03,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP01",
      "name": "丝杠2轴线位于两直线导轨对称中心",
      "unit": "mm",
      "lower": 0,
      "upper": 0.04,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP01",
      "name": "丝杠2与直线导轨2平行度",
      "unit": "mm",
      "lower": 0,
      "upper": 0.03,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP01",
      "name": "中立板直线导轨2与底板直线导轨1垂直度",
      "unit": "mm",
      "lower": 0,
      "upper": 0.03,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP01",
      "name": "夹手电磁铁定位圆头出导套高度(得电后)",
      "unit": "mm",
      "lower": 5,
      "upper": 8,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP01",
      "name": "十字滑台接近开关GKB-M0524NA感应块距离",
      "unit": "mm",
      "lower": 2,
      "upper": 5,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP02",
      "name": "上模盘与下模盘同轴度(含下端面跳动)",
      "unit": "mm",
      "lower": 0,
      "upper": 0.05,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP02",
      "name": "M4螺丝紧固扭矩",
      "unit": "N·M",
      "lower": 2.87,
      "upper": 3.5,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP02",
      "name": "M6螺丝紧固扭矩",
      "unit": "N·M",
      "lower": 9.66,
      "upper": 12,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP02",
      "name": "冲料机构两床身板之间距离",
      "unit": "mm",
      "lower": 222,
      "upper": 222,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP02",
      "name": "冲头到下模打击头距离(曲轴最高点)",
      "unit": "mm",
      "lower": 18,
      "upper": 19,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP02",
      "name": "转塔原点接近开关LE4-1K检测距离",
      "unit": "mm",
      "lower": 2,
      "upper": 4,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP03",
      "name": "下料孔与下模盘最低点间隙δ",
      "unit": "mm",
      "lower": 0.02,
      "upper": 0.08,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP03",
      "name": "上下模同心检验(0.3mm铜皮曲轴可转一周)",
      "unit": "mm",
      "lower": 0.3,
      "upper": 0.3,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP03",
      "name": "方孔冲裁差边与毛坯边平行度",
      "unit": "mm",
      "lower": 0,
      "upper": 0.01,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP03",
      "name": "模具刃口圆角半径(达此值需刃磨)",
      "unit": "mm",
      "lower": 0,
      "upper": 0.1,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP03",
      "name": "模具每次刃磨量",
      "unit": "mm",
      "lower": 0,
      "upper": 0.013,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP04",
      "name": "皮带张紧下垂量",
      "unit": "mm",
      "lower": 0,
      "upper": 10,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP04",
      "name": "夹手夹持面高出下模固定块",
      "unit": "mm",
      "lower": 0,
      "upper": 2,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP04",
      "name": "夹手夹持面与铸件底座平行度",
      "unit": "mm",
      "lower": 0,
      "upper": 0.1,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP04",
      "name": "整机自动加工孔数",
      "unit": "个",
      "lower": 9,
      "upper": 9,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP04",
      "name": "整机冲孔电机运行频率",
      "unit": "Hz",
      "lower": 9,
      "upper": 11,
      "source": "THMDTK使用手册判定标准"
    },
    {
      "op": "OP05",
      "name": "伺服驱动器惯量比设定",
      "unit": "-",
      "lower": 25,
      "upper": 25,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP05",
      "name": "伺服电子齿轮比(2:1)",
      "unit": "-",
      "lower": 2,
      "upper": 2,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP05",
      "name": "变频器加减速斜坡时间",
      "unit": "s",
      "lower": 2.8,
      "upper": 3.2,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP05",
      "name": "变频器正转中速频率",
      "unit": "Hz",
      "lower": 29,
      "upper": 31,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP05",
      "name": "变频器反转低速频率",
      "unit": "Hz",
      "lower": 19,
      "upper": 21,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP05",
      "name": "步进驱动器平均电流",
      "unit": "A",
      "lower": 2.6,
      "upper": 2.8,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP05",
      "name": "工作台正方形边长D设定",
      "unit": "mm",
      "lower": 20,
      "upper": 80,
      "source": "GZ-067赛项样题判定标准"
    },
    {
      "op": "OP05",
      "name": "二维工作台两轴运行速度",
      "unit": "mm/s",
      "lower": 39,
      "upper": 41,
      "source": "THMDTK使用手册判定标准"
    }
  ]
};
