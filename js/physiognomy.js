// 首页每日相谶池 + 纯客观面部测绘数据汇总（零预设性格套话）

export const DAILY_ORACLES = [
  {
    verse: ['眉间一寸藏山海', '静水深流不见波', '莫道清冷难相近', '识得真心最温和'],
    note: '越安静的人，心里往往越有分寸。'
  },
  {
    verse: ['眼底星河明似镜', '言辞未吐意先通', '世间喧哗随风过', '心有尺规自不惊'],
    note: '先看清再开口，是最稳的底气。'
  },
  {
    verse: ['骨有棱角心有度', '逢弯不折直如松', '看似锋芒生冷意', '护人周全不言功'],
    note: '原则感不是冷漠，而是可靠的边界。'
  },
  {
    verse: ['方寸庭前纳晚风', '思量万里不匆忙', '慢步未必输先手', '沉得住气自成章'],
    note: '不急着证明自己的人，往往走得更远。'
  },
  {
    verse: ['半面春风迎过客', '半面霜雪守孤灯', '外圆内方非虚面', '留得真我待知音'],
    note: '圆融是教养，清醒是本心。'
  },
  {
    verse: ['山根起处藏傲骨', '唇角收时见宽容', '不争一时高与下', '自有清名在心中'],
    note: '把劲使在正事上，比争口舌更有力量。'
  },
  {
    verse: ['眸光聚散分晴雨', '笑意深浅藏冷暖', '不必处处逢迎去', '自在松弛最动人'],
    note: '松下来的时候，运势与人缘都更顺。'
  },
  {
    verse: ['额宽能容千般事', '下停厚实担风霜', '早岁思多常自耗', '行至中盘渐从容'],
    note: '想太多的时候，先迈一小步就破局了。'
  },
  {
    verse: ['清声慢语非无力', '浅笑低眉自有锋', '柔能克刚知进退', '人间难得是通融'],
    note: '温柔而坚定，是最耐看的气质。'
  },
  {
    verse: ['星轨无声移昼夜', '心相随时自更新', '今日眉目胜昨日', '只因放下了执念'],
    note: '相随心转，松一口气眉眼便舒展。'
  },
  {
    verse: ['一念清澈照万里', '三分留白纳清风', '莫求万事皆圆满', '留有余地福自生'],
    note: '不必事事做到满分，留白才有新意。'
  },
  {
    verse: ['鼻直心正不偏倚', '目澄神定少犹疑', '踏雪无痕凭本色', '灯火阑珊见归期'],
    note: '按自己的节奏来，稳住就是最好的状态。'
  }
];

export function getDailyOracle(offset = 0) {
  const now = new Date();
  const daySeed = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
  const len = DAILY_ORACLES.length;
  const idx = ((daySeed + offset) % len + len) % len;
  return DAILY_ORACLES[idx];
}

function classifyThirds(thirds) {
  const { upperPct, middlePct, lowerPct } = thirds;
  const maxVal = Math.max(upperPct, middlePct, lowerPct);
  const spread = maxVal - Math.min(upperPct, middlePct, lowerPct);
  if (spread <= 4) return '三停匀称';
  if (upperPct === maxVal && upperPct >= 36) return '上停偏长';
  if (middlePct === maxVal && middlePct >= 36) return '中停偏长';
  if (lowerPct === maxVal && lowerPct >= 36) return '下停偏长';
  if (upperPct < 30) return '中下停偏长';
  if (lowerPct < 29) return '上中停偏长';
  return '三停均衡';
}

/**
 * 汇总纯客观面部几何测绘结果（不含预设性格臆测）
 */
export function summarizeMeasurements(metrics) {
  const r = metrics.ratios;
  const t = metrics.thirds;
  const pName = metrics.primaryElement.label;
  const sName = metrics.secondaryElement.label;
  const thirdsPattern = classifyThirds(t);

  const items = [
    { group: 'thirds', name: '三停比例', value: `${t.upperPct}% / ${t.middlePct}% / ${t.lowerPct}%`, shape: thirdsPattern },
    { group: 'jaw', name: '面长颧宽比', value: r.faceAspect.toFixed(2), shape: r.faceAspect >= 1.48 ? '偏修长' : r.faceAspect <= 1.32 ? '偏圆阔' : '匀称' },
    { group: 'yintang', name: '额宽 / 颧宽', value: r.foreheadRatio.toFixed(2), shape: r.foreheadRatio >= 0.85 ? '偏宽' : r.foreheadRatio <= 0.78 ? '偏窄' : '适中' },
    { group: 'jaw', name: '下颌 / 颧宽', value: r.jawRatio.toFixed(2), shape: r.jawRatio >= 0.83 ? '宽方' : r.jawRatio <= 0.75 ? '收窄' : '匀称' },
    { group: 'jaw', name: '地阁 / 颧宽', value: r.chinRatio.toFixed(2), shape: r.chinRatio >= 0.42 ? '宽厚' : r.chinRatio <= 0.34 ? '收尖' : '适中' },
    { group: 'yintang', name: '印堂 / 眼宽', value: r.yintangRatio.toFixed(2), shape: r.yintangRatio >= 1.12 ? '偏宽' : r.yintangRatio <= 0.88 ? '偏窄' : '适中' },
    { group: 'brow', name: '眉眼间距比', value: r.browEyeRatio.toFixed(2), shape: r.browEyeRatio >= 0.64 ? '偏宽' : r.browEyeRatio <= 0.48 ? '偏近' : '适中' },
    { group: 'brow', name: '眉势倾角', value: `${r.browTiltDeg.toFixed(1)}°`, shape: r.browTiltDeg >= 5 ? '上扬' : r.browTiltDeg <= -3 ? '微垂' : '平缓' },
    { group: 'eye', name: '眼裂高宽比', value: r.eyeOpenness.toFixed(2), shape: r.eyeOpenness >= 0.38 ? '偏圆' : r.eyeOpenness <= 0.29 ? '偏长' : '匀称' },
    { group: 'eye', name: '眼尾仰角', value: `${r.eyeTiltDeg.toFixed(1)}°`, shape: r.eyeTiltDeg >= 4 ? '微扬' : r.eyeTiltDeg <= -2 ? '微垂' : '平和' },
    { group: 'nose', name: '鼻长占比', value: r.noseLenRatio.toFixed(2), shape: r.noseLenRatio >= 0.33 ? '偏长' : r.noseLenRatio <= 0.27 ? '偏短' : '适中' },
    { group: 'nose', name: '鼻翼 / 眼宽', value: r.noseWingRatio.toFixed(2), shape: r.noseWingRatio >= 1.24 ? '偏宽' : r.noseWingRatio <= 1.04 ? '偏窄' : '适中' },
    { group: 'mouth', name: '口宽 / 颧宽', value: r.mouthWidthRatio.toFixed(2), shape: r.mouthWidthRatio >= 0.42 ? '偏宽' : '偏窄' },
    { group: 'mouth', name: '唇厚比', value: r.lipThickness.toFixed(2), shape: r.lipThickness >= 0.64 ? '偏厚' : r.lipThickness <= 0.47 ? '偏薄' : '适中' },
    { group: 'mouth', name: '上下唇比', value: r.lipBalance.toFixed(2), shape: r.lipBalance >= 0.95 ? '上唇较厚' : '下唇较厚' },
    { group: 'mouth', name: '嘴角走势', value: r.mouthCornerTilt.toFixed(2), shape: r.mouthCornerTilt >= 0.06 ? '微扬' : r.mouthCornerTilt <= -0.05 ? '微沉' : '平直' },
    { group: 'mouth', name: '人中占比', value: r.philtrumRatio.toFixed(2), shape: '相对下停' },
    { group: 'symmetry', name: '左右微差指数', value: `${metrics.asymmetry.score} / 100`, shape: metrics.asymmetry.score >= 34 ? '差异明显' : metrics.asymmetry.score >= 16 ? '自然微差' : '高度对称' },
    { group: 'pose', name: '姿态角 Roll / Yaw', value: `${metrics.pose.rollDeg}° / ${metrics.pose.yawDeg}°`, shape: metrics.pose.quality === 'optimal' ? '正脸佳' : '已校正参考' }
  ];

  return {
    elementCombo: `主${pName}（${metrics.primaryElement.pct}%） · 辅${sName}（${metrics.secondaryElement.pct}%）`,
    thirdsPattern,
    items,
    metrics
  };
}
