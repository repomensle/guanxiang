// 旋转归一化几何测绘引擎
// 输入：标准化点位对象（由 MediaPipe 478 点或手动 12 点兜底生成）及三停水平标尺

export const DEFAULT_CONTOUR_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109
];

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function avgPoint(points) {
  const len = points.length || 1;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
    sz += p.z || 0;
  }
  return { x: sx / len, y: sy / len, z: sz / len };
}

export function rotatePoint(point, origin, angleRad) {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  return {
    x: origin.x + dx * cos - dy * sin,
    y: origin.y + dx * sin + dy * cos,
    z: point.z || 0
  };
}

/**
 * 从 MediaPipe 478 原始关键点（归一化 0..1）抽取语义点位字典
 */
export function extractSemanticLandmarks(raw) {
  const get = (idx) => {
    const p = raw[idx];
    return p ? { x: p.x, y: p.y, z: p.z || 0 } : { x: 0.5, y: 0.5, z: 0 };
  };

  return {
    source: 'mediapipe',
    foreheadTop: get(10),
    browCenter: get(9),
    noseBridge: get(168),
    noseTip: get(1),
    noseBase: get(2),
    chin: get(152),

    // 画面左侧（观察者视角左侧）
    leftBrowInner: get(107),
    leftBrowPeak: get(105),
    leftBrowOuter: get(46),

    // 画面右侧
    rightBrowInner: get(336),
    rightBrowPeak: get(334),
    rightBrowOuter: get(276),

    // 画面左眼
    leftEyeOuter: get(33),
    leftEyeInner: get(133),
    leftEyeTop: get(159),
    leftEyeBottom: get(145),

    // 画面右眼
    rightEyeInner: get(362),
    rightEyeOuter: get(263),
    rightEyeTop: get(386),
    rightEyeBottom: get(374),

    // 鼻翼
    leftNoseWing: get(129),
    rightNoseWing: get(358),

    // 唇部
    mouthLeft: get(61),
    mouthRight: get(291),
    upperLipTop: get(0),
    upperLipInner: get(13),
    lowerLipInner: get(14),
    lowerLipBottom: get(17),

    // 骨相轮廓
    foreheadLeft: get(103),
    foreheadRight: get(332),
    cheekLeft: get(234),
    cheekRight: get(454),
    jawLeft: get(172),
    jawRight: get(397),
    chinLeft: get(149),
    chinRight: get(378),

    contour: DEFAULT_CONTOUR_INDICES.map(get)
  };
}

/**
 * 估算三停默认基准线（归一化坐标 y，相对于原图高度）
 */
export function estimateDefaultCalibration(landmarks) {
  const faceSpan = Math.max(0.08, landmarks.chin.y - landmarks.foreheadTop.y);
  const hairlineY = clamp(landmarks.foreheadTop.y - faceSpan * 0.11, 0.02, landmarks.browCenter.y - 0.05);
  return {
    hairlineY,
    browY: clamp(landmarks.browCenter.y, hairlineY + 0.04, landmarks.noseBase.y - 0.05),
    noseBaseY: clamp(landmarks.noseBase.y, landmarks.browCenter.y + 0.04, landmarks.chin.y - 0.05),
    chinY: clamp(landmarks.chin.y, landmarks.noseBase.y + 0.04, 0.99)
  };
}

/**
 * 对所有语义点位进行滚转角归一化（保证轻微歪头时结果稳定）
 */
function normalizePose(landmarks, imageAspect = 1) {
  const toMetric = (p) => ({ x: p.x * imageAspect, y: p.y, z: (p.z || 0) * imageAspect });
  const origin = toMetric(landmarks.browCenter);
  const lEye = toMetric(landmarks.leftEyeOuter);
  const rEye = toMetric(landmarks.rightEyeOuter);
  const rollRad = Math.atan2(rEye.y - lEye.y, rEye.x - lEye.x);

  const mapPoint = (p) => rotatePoint(toMetric(p), origin, -rollRad);
  const rotated = {};
  for (const [k, v] of Object.entries(landmarks)) {
    if (k === 'source' || k === 'contour') continue;
    rotated[k] = mapPoint(v);
  }
  rotated.contour = (landmarks.contour || []).map(mapPoint);
  return { rotated, origin, rollRad, rollDeg: (rollRad * 180) / Math.PI };
}

/**
 * 计算五行连续权重（金、木、水、火、土），严格归一化总和为 100
 */
function computeWuxingScores(ratios) {
  const {
    faceAspect,     // 面长 / 颧宽
    foreheadRatio,  // 额宽 / 颧宽
    jawRatio,       // 下颌宽 / 颧宽
    chinRatio,      // 地阁宽 / 颧宽
    noseWingRatio,  // 鼻翼 / 眼宽
    eyeOpenness,    // 眼裂高 / 眼宽
    lipThickness    // 唇厚 / 眼宽
  } = ratios;

  // 平滑打分核
  const bell = (val, target, width) => {
    const d = (val - target) / width;
    return Math.exp(-0.5 * d * d);
  };

  // 金：方阔明朗、轮廓利落、下颌与额宽均衡
  const metal =
    0.35 +
    bell(faceAspect, 1.18, 0.16) * 0.8 +
    bell(jawRatio, 0.84, 0.11) * 0.75 +
    bell(foreheadRatio, 0.86, 0.11) * 0.55;

  // 木：偏修长、额高庭清、骨感舒展
  const wood =
    0.3 +
    clamp((faceAspect - 1.12) / 0.28, 0, 1.2) * 0.95 +
    bell(foreheadRatio, 0.82, 0.13) * 0.45 +
    clamp((0.8 - jawRatio) / 0.18, 0, 1) * 0.45;

  // 水：圆润丰盈、唇眼柔和、轮廓过渡缓
  const water =
    0.3 +
    clamp((1.22 - faceAspect) / 0.25, 0, 1.15) * 0.7 +
    clamp((lipThickness - 0.52) / 0.35, 0, 1) * 0.55 +
    clamp((eyeOpenness - 0.30) / 0.18, 0, 1) * 0.5 +
    bell(chinRatio, 0.52, 0.12) * 0.4;

  // 火：颧骨明晰、上宽下收、眼神锐利倾向
  const fire =
    0.28 +
    clamp((foreheadRatio - jawRatio) / 0.24, 0, 1.2) * 0.85 +
    clamp((0.68 - chinRatio) / 0.22, 0, 1.1) * 0.7 +
    bell(faceAspect, 1.28, 0.18) * 0.35;

  // 土：敦厚稳重、下停与地阁扎实、鼻翼厚实
  const earth =
    0.3 +
    clamp((jawRatio - 0.76) / 0.18, 0, 1.15) * 0.8 +
    clamp((chinRatio - 0.46) / 0.22, 0, 1.05) * 0.7 +
    clamp((noseWingRatio - 0.95) / 0.35, 0, 1) * 0.45 +
    bell(faceAspect, 1.14, 0.18) * 0.3;

  const rawList = [
    { key: 'metal', label: '金', score: metal },
    { key: 'wood', label: '木', score: wood },
    { key: 'water', label: '水', score: water },
    { key: 'fire', label: '火', score: fire },
    { key: 'earth', label: '土', score: earth }
  ];

  const sum = rawList.reduce((acc, item) => acc + item.score, 0) || 1;
  const exact = rawList.map((item) => (item.score / sum) * 100);
  const rounded = exact.map((v) => Math.floor(v));
  let remainder = 100 - rounded.reduce((acc, v) => acc + v, 0);

  const order = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    rounded[order[k % order.length].i] += 1;
  }

  return rawList.map((item, idx) => ({
    key: item.key,
    label: item.label,
    pct: rounded[idx]
  }));
}

/**
 * 归一化三停整数百分比（总和恒为 100）
 */
export function computeThirdsPercentages(calibration) {
  const upper = Math.max(0.01, calibration.browY - calibration.hairlineY);
  const middle = Math.max(0.01, calibration.noseBaseY - calibration.browY);
  const lower = Math.max(0.01, calibration.chinY - calibration.noseBaseY);
  const total = upper + middle + lower;

  const exact = [(upper / total) * 100, (middle / total) * 100, (lower / total) * 100];
  const base = exact.map((v) => Math.floor(v));
  let rem = 100 - (base[0] + base[1] + base[2]);
  const order = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < rem; k++) {
    base[order[k].i] += 1;
  }

  return {
    upperPct: base[0],
    middlePct: base[1],
    lowerPct: base[2],
    upperLen: upper,
    middleLen: middle,
    lowerLen: lower,
    totalLen: total
  };
}

/**
 * 完整几何测绘计算入口
 */
export function computeFaceMetrics(landmarks, calibrationInput, imageAspect = 1) {
  const calibration = calibrationInput || estimateDefaultCalibration(landmarks);
  const { rotated: p, origin, rollDeg, rollRad } = normalizePose(landmarks, imageAspect);

  // 将三停基准线映射到旋转后纵坐标
  const mapCalY = (yNorm) => rotatePoint({ x: landmarks.browCenter.x * imageAspect, y: yNorm, z: 0 }, origin, -rollRad).y;
  const calUpperLen = Math.max(0.01, mapCalY(calibration.browY) - mapCalY(calibration.hairlineY));
  const calMidLen = Math.max(0.01, mapCalY(calibration.noseBaseY) - mapCalY(calibration.browY));
  const calLowLen = Math.max(0.01, mapCalY(calibration.chinY) - mapCalY(calibration.noseBaseY));

  const thirds = computeThirdsPercentages({
    hairlineY: calibration.hairlineY,
    browY: calibration.browY,
    noseBaseY: calibration.noseBaseY,
    chinY: calibration.chinY
  });

  // 核心宽度基准
  const cheekWidth = Math.max(0.05, dist(p.cheekLeft, p.cheekRight));
  const foreheadWidth = Math.max(0.03, dist(p.foreheadLeft, p.foreheadRight));
  const jawWidth = Math.max(0.03, dist(p.jawLeft, p.jawRight));
  const chinWidth = Math.max(0.02, dist(p.chinLeft, p.chinRight));
  const totalFaceHeight = calUpperLen + calMidLen + calLowLen;

  // 双眼与印堂
  const leftEyeW = Math.max(0.01, dist(p.leftEyeOuter, p.leftEyeInner));
  const rightEyeW = Math.max(0.01, dist(p.rightEyeOuter, p.rightEyeInner));
  const avgEyeW = (leftEyeW + rightEyeW) / 2;

  const leftEyeH = Math.max(0.002, Math.abs(p.leftEyeBottom.y - p.leftEyeTop.y));
  const rightEyeH = Math.max(0.002, Math.abs(p.rightEyeBottom.y - p.rightEyeTop.y));
  const eyeOpenness = ((leftEyeH / leftEyeW) + (rightEyeH / rightEyeW)) / 2;

  const interEyeDist = dist(p.leftEyeInner, p.rightEyeInner);
  const yintangRatio = interEyeDist / avgEyeW;

  // 眼尾仰角（外眼角相对内眼角向上翘为正）
  const leftEyeTilt = (Math.atan2(p.leftEyeInner.y - p.leftEyeOuter.y, p.leftEyeInner.x - p.leftEyeOuter.x) * 180) / Math.PI;
  const rightEyeTilt = (Math.atan2(p.rightEyeInner.y - p.rightEyeOuter.y, p.rightEyeOuter.x - p.rightEyeInner.x) * 180) / Math.PI;
  const eyeTiltDeg = (leftEyeTilt + rightEyeTilt) / 2;

  // 眉毛
  const browEyeLeft = Math.abs(p.leftEyeTop.y - p.leftBrowPeak.y) / avgEyeW;
  const browEyeRight = Math.abs(p.rightEyeTop.y - p.rightBrowPeak.y) / avgEyeW;
  const browEyeRatio = (browEyeLeft + browEyeRight) / 2;

  const leftBrowTilt = (Math.atan2(p.leftBrowInner.y - p.leftBrowOuter.y, p.leftBrowInner.x - p.leftBrowOuter.x) * 180) / Math.PI;
  const rightBrowTilt = (Math.atan2(p.rightBrowInner.y - p.rightBrowOuter.y, p.rightBrowOuter.x - p.rightBrowInner.x) * 180) / Math.PI;
  const browTiltDeg = (leftBrowTilt + rightBrowTilt) / 2;

  const browSpanLeft = dist(p.leftBrowInner, p.leftBrowOuter);
  const browSpanRight = dist(p.rightBrowInner, p.rightBrowOuter);
  const browLengthRatio = ((browSpanLeft + browSpanRight) / 2) / avgEyeW;

  // 鼻子
  const noseLen = Math.max(0.02, p.noseBase.y - p.noseBridge.y);
  const noseLenRatio = noseLen / totalFaceHeight;
  const noseWingWidth = dist(p.leftNoseWing, p.rightNoseWing);
  const noseWingRatio = noseWingWidth / avgEyeW;
  const noseWingToCheek = noseWingWidth / cheekWidth;

  // 口唇与人中
  const mouthWidth = dist(p.mouthLeft, p.mouthRight);
  const mouthWidthRatio = mouthWidth / cheekWidth;
  const upperLipH = Math.max(0.002, Math.abs(p.upperLipInner.y - p.upperLipTop.y));
  const lowerLipH = Math.max(0.002, Math.abs(p.lowerLipBottom.y - p.lowerLipInner.y));
  const lipThickness = (upperLipH + lowerLipH) / avgEyeW;
  const lipBalance = upperLipH / lowerLipH;

  const mouthCenterY = (p.upperLipInner.y + p.lowerLipInner.y) / 2;
  const mouthCornerLeftLift = (mouthCenterY - p.mouthLeft.y) / avgEyeW;
  const mouthCornerRightLift = (mouthCenterY - p.mouthRight.y) / avgEyeW;
  const mouthCornerTilt = (mouthCornerLeftLift + mouthCornerRightLift) / 2;

  const philtrumLen = Math.max(0.004, p.upperLipTop.y - p.noseBase.y);
  const philtrumRatio = philtrumLen / Math.max(0.02, calLowLen);

  // 骨相比例
  const faceAspect = totalFaceHeight / cheekWidth;
  const foreheadRatio = foreheadWidth / cheekWidth;
  const jawRatio = jawWidth / cheekWidth;
  const chinRatio = chinWidth / cheekWidth;

  // 姿态预检（Yaw/Pitch 估算）
  const leftCheekDist = Math.abs(p.noseTip.x - p.cheekLeft.x);
  const rightCheekDist = Math.abs(p.cheekRight.x - p.noseTip.x);
  const yawProxy = (leftCheekDist - rightCheekDist) / Math.max(0.04, leftCheekDist + rightCheekDist);
  const yawDeg = clamp(yawProxy * 62, -45, 45);

  const pitchRatio = (p.noseTip.y - p.browCenter.y) / Math.max(0.04, p.chin.y - p.browCenter.y);
  const pitchDeg = clamp((pitchRatio - 0.43) * 110, -35, 35);

  // 左右脸微差（外在社交面具 vs 内在情绪）
  const axisX = p.browCenter.x;
  const browHeightDiff = (p.leftBrowPeak.y - p.rightBrowPeak.y) / avgEyeW;
  const eyeOpenDiff = (leftEyeH / leftEyeW) - (rightEyeH / rightEyeW);
  const mouthCornerDiff = (p.mouthRight.y - p.mouthLeft.y) / avgEyeW;
  const jawWidthDiff = (Math.abs(axisX - p.jawLeft.x) - Math.abs(p.jawRight.x - axisX)) / cheekWidth;

  const rawAsym =
    Math.abs(browHeightDiff) * 32 +
    Math.abs(eyeOpenDiff) * 58 +
    Math.abs(mouthCornerDiff) * 45 +
    Math.abs(jawWidthDiff) * 90;
  const asymmetryScore = clamp(Math.round(rawAsym), 2, 96);

  // 五行连续分布
  const wuxing = computeWuxingScores({
    faceAspect,
    foreheadRatio,
    jawRatio,
    chinRatio,
    noseWingRatio,
    eyeOpenness,
    lipThickness
  });

  const sortedWx = [...wuxing].sort((a, b) => b.pct - a.pct);

  // 姿态提示
  const poseWarnings = [];
  if (Math.abs(rollDeg) > 10) {
    poseWarnings.push(`头部轻微倾斜约 ${Math.round(Math.abs(rollDeg))}°，系统已自动做旋转校正。`);
  }
  if (Math.abs(yawDeg) > 16) {
    poseWarnings.push('检测到轻微侧脸，左右脸微差指标可能受角度影响，建议正脸复测。');
  }
  if (Math.abs(pitchDeg) > 14) {
    poseWarnings.push(pitchDeg > 0 ? '镜头偏低或略低头，上停与下停比例可能出现轻微偏差。' : '镜头偏高或略仰头，建议平视镜头拍摄以获得更准比例。');
  }

  return {
    source: landmarks.source || 'mediapipe',
    pose: {
      rollDeg: round1(rollDeg),
      yawDeg: round1(yawDeg),
      pitchDeg: round1(pitchDeg),
      quality: poseWarnings.length === 0 ? 'optimal' : 'fair',
      warnings: poseWarnings
    },
    thirds,
    wuxing,
    primaryElement: sortedWx[0],
    secondaryElement: sortedWx[1],
    ratios: {
      faceAspect: round2(faceAspect),
      foreheadRatio: round2(foreheadRatio),
      jawRatio: round2(jawRatio),
      chinRatio: round2(chinRatio),
      yintangRatio: round2(yintangRatio),
      browEyeRatio: round2(browEyeRatio),
      browTiltDeg: round1(browTiltDeg),
      browLengthRatio: round2(browLengthRatio),
      eyeOpenness: round2(eyeOpenness),
      eyeTiltDeg: round1(eyeTiltDeg),
      noseLenRatio: round2(noseLenRatio),
      noseWingRatio: round2(noseWingRatio),
      noseWingToCheek: round2(noseWingToCheek),
      mouthWidthRatio: round2(mouthWidthRatio),
      lipThickness: round2(lipThickness),
      lipBalance: round2(lipBalance),
      mouthCornerTilt: round2(mouthCornerTilt),
      philtrumRatio: round2(philtrumRatio)
    },
    asymmetry: {
      score: asymmetryScore,
      browHeightDiff: round2(browHeightDiff),
      eyeOpenDiff: round2(eyeOpenDiff),
      mouthCornerDiff: round2(mouthCornerDiff),
      jawWidthDiff: round2(jawWidthDiff)
    },
    calibration
  };
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function round2(v) {
  return Math.round(v * 100) / 100;
}
