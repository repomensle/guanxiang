// 高 DPI 星盘 Canvas 渲染器：支持校准拖动（三停线 / 手动 12 点）与报告交互宫位点击

import { clamp, computeThirdsPercentages } from './metrics.js';

const THEME_STYLES = {
  dark: {
    gold: '#D6B986',
    goldSoft: 'rgba(214, 185, 134, 0.28)',
    goldGlow: 'rgba(214, 185, 134, 0.14)',
    silver: '#8FA3C0',
    silverSoft: 'rgba(143, 163, 192, 0.36)',
    scrim: 'rgba(8, 11, 18, 0.16)',
    pillBg: 'rgba(8, 11, 18, 0.78)',
    pillText: '#F1F3F8',
    handleFill: '#080B12'
  },
  light: {
    gold: '#8E6E3B',
    goldSoft: 'rgba(142, 110, 59, 0.34)',
    goldGlow: 'rgba(142, 110, 59, 0.15)',
    silver: '#4A5873',
    silverSoft: 'rgba(74, 88, 115, 0.36)',
    scrim: 'rgba(245, 244, 240, 0.08)',
    pillBg: 'rgba(255, 255, 255, 0.88)',
    pillText: '#141821',
    handleFill: '#FFFFFF'
  }
};

function getDisplayMetrics(canvas, image) {
  const maxWidth = canvas.parentElement?.clientWidth || 420;
  const srcW = image.naturalWidth || image.width || 1;
  const srcH = image.naturalHeight || image.height || 1;
  const aspect = srcW / srcH;

  const cssW = Math.max(240, Math.round(maxWidth));
  const rawH = Math.round(cssW / aspect);
  const cssH = clamp(rawH, 260, 560);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
  }

  // 计算 cover 模式裁切区域，避免留白黑边
  const scale = Math.max(cssW / srcW, cssH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const offsetX = (cssW - drawW) / 2;
  const offsetY = (cssH - drawH) / 2;

  const toCanvas = (p) => ({
    x: offsetX + p.x * drawW,
    y: offsetY + p.y * drawH
  });

  const fromCanvas = (cx, cy) => ({
    x: clamp((cx - offsetX) / drawW, 0.01, 0.99),
    y: clamp((cy - offsetY) / drawH, 0.01, 0.99)
  });

  return { cssW, cssH, dpr, drawW, drawH, offsetX, offsetY, toCanvas, fromCanvas };
}

function drawAstrolabeFrame(ctx, landmarks, geom, palette) {
  const center = geom.toCanvas(landmarks.noseBridge);
  const faceW = Math.abs(geom.toCanvas(landmarks.cheekRight).x - geom.toCanvas(landmarks.cheekLeft).x);
  const radius = clamp(faceW * 0.88, 72, Math.min(geom.cssW, geom.cssH) * 0.44);

  ctx.save();
  ctx.strokeStyle = palette.goldSoft;
  ctx.lineWidth = 1;

  // 外环轨道
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // 内虚线刻度环
  ctx.save();
  ctx.setLineDash([2, 7]);
  ctx.strokeStyle = palette.silverSoft;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius * 0.84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 12 等分星盘短刻度
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const inner = radius * 0.95;
    const outer = radius * 1.03;
    ctx.beginPath();
    ctx.moveTo(center.x + Math.cos(angle) * inner, center.y + Math.sin(angle) * inner);
    ctx.lineTo(center.x + Math.cos(angle) * outer, center.y + Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

function drawContourAndFeatures(ctx, landmarks, geom, palette) {
  const contour = (landmarks.contour || []).map(geom.toCanvas);
  if (contour.length >= 4) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(contour[0].x, contour[0].y);
    for (let i = 1; i < contour.length; i++) {
      ctx.lineTo(contour[i].x, contour[i].y);
    }
    ctx.closePath();
    ctx.strokeStyle = palette.goldSoft;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  const drawPath = (pts, stroke, close = false) => {
    const mapped = pts.map(geom.toCanvas);
    ctx.beginPath();
    ctx.moveTo(mapped[0].x, mapped[0].y);
    for (let i = 1; i < mapped.length; i++) ctx.lineTo(mapped[i].x, mapped[i].y);
    if (close) ctx.closePath();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.15;
    ctx.stroke();
  };

  drawPath([landmarks.leftBrowInner, landmarks.leftBrowPeak, landmarks.leftBrowOuter], palette.goldSoft);
  drawPath([landmarks.rightBrowInner, landmarks.rightBrowPeak, landmarks.rightBrowOuter], palette.goldSoft);
  drawPath([landmarks.leftEyeOuter, landmarks.leftEyeTop, landmarks.leftEyeInner, landmarks.leftEyeBottom], palette.silverSoft, true);
  drawPath([landmarks.rightEyeInner, landmarks.rightEyeTop, landmarks.rightEyeOuter, landmarks.rightEyeBottom], palette.silverSoft, true);
  drawPath([landmarks.noseBridge, landmarks.noseTip, landmarks.noseBase], palette.goldSoft);
  drawPath([landmarks.mouthLeft, landmarks.upperLipTop, landmarks.mouthRight, landmarks.lowerLipBottom], palette.silverSoft, true);
}

function drawThirdsOverlay(ctx, calibration, geom, palette, interactive = false, activeLine = null) {
  const lines = [
    { key: 'hairlineY', label: '发际线', y: calibration.hairlineY },
    { key: 'browY', label: '眉心', y: calibration.browY },
    { key: 'noseBaseY', label: '鼻底', y: calibration.noseBaseY },
    { key: 'chinY', label: '下巴', y: calibration.chinY }
  ];

  const thirds = computeThirdsPercentages(calibration);

  // 左侧三停占比标尺文字
  const spanPairs = [
    { y1: lines[0].y, y2: lines[1].y, text: `上停 ${thirds.upperPct}%` },
    { y1: lines[1].y, y2: lines[2].y, text: `中停 ${thirds.middlePct}%` },
    { y1: lines[2].y, y2: lines[3].y, text: `下停 ${thirds.lowerPct}%` }
  ];

  ctx.save();
  lines.forEach((line) => {
    const py = geom.offsetY + line.y * geom.drawH;
    const isActive = activeLine === line.key;

    ctx.beginPath();
    ctx.setLineDash(isActive ? [] : [5, 5]);
    ctx.strokeStyle = isActive ? palette.gold : palette.goldSoft;
    ctx.lineWidth = isActive ? 2 : 1.2;
    ctx.moveTo(14, py);
    ctx.lineTo(geom.cssW - 14, py);
    ctx.stroke();
    ctx.setLineDash([]);

    if (interactive) {
      const handleX = geom.cssW - 56;
      ctx.fillStyle = isActive ? palette.gold : palette.pillBg;
      drawCapsule(ctx, handleX - 30, py - 12, 68, 24, 12);
      ctx.fill();
      ctx.strokeStyle = palette.gold;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = isActive ? palette.handleFill : palette.pillText;
      ctx.font = '500 12px "PingFang SC", "SF Pro Display", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line.label, handleX + 4, py + 0.5);
    } else {
      ctx.fillStyle = palette.pillBg;
      drawCapsule(ctx, geom.cssW - 68, py - 10, 54, 20, 10);
      ctx.fill();
      ctx.fillStyle = palette.gold;
      ctx.font = '500 11px "PingFang SC", "SF Pro Display", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line.label, geom.cssW - 41, py + 0.5);
    }
  });

  // 左侧三停区间百分比
  spanPairs.forEach((seg) => {
    const midY = geom.offsetY + ((seg.y1 + seg.y2) / 2) * geom.drawH;
    ctx.fillStyle = palette.pillBg;
    drawCapsule(ctx, 14, midY - 11, 70, 22, 11);
    ctx.fill();
    ctx.fillStyle = palette.pillText;
    ctx.font = '500 11px "PingFang SC", "SF Pro Display", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seg.text, 49, midY + 0.5);
  });

  ctx.restore();
}

export function getPalaceAnchorPositions(landmarks) {
  return [
    { id: 'yintang', label: '印堂', point: landmarks.browCenter },
    { id: 'brow', label: '眉', point: landmarks.rightBrowPeak },
    { id: 'eye', label: '眼', point: landmarks.leftEyeOuter },
    { id: 'nose', label: '鼻', point: landmarks.noseTip },
    { id: 'mouth', label: '口唇', point: landmarks.lowerLipBottom },
    { id: 'jaw', label: '颧颌', point: landmarks.jawRight }
  ];
}

function drawPalaceAnchors(ctx, landmarks, geom, palette, selectedId) {
  const anchors = getPalaceAnchorPositions(landmarks);
  ctx.save();
  for (const a of anchors) {
    const pt = geom.toCanvas(a.point);
    const active = a.id === selectedId;

    if (active) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = palette.goldGlow;
      ctx.fill();
      ctx.strokeStyle = palette.gold;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, active ? 5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = active ? palette.gold : palette.pillBg;
    ctx.fill();
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 标签避免遮挡
    const labelW = a.label.length * 12 + 16;
    const offsetX = a.id === 'eye' ? -labelW - 8 : 10;
    const lx = clamp(pt.x + offsetX, 8, geom.cssW - labelW - 8);
    const ly = clamp(pt.y - 11, 8, geom.cssH - 28);

    ctx.fillStyle = active ? palette.gold : palette.pillBg;
    drawCapsule(ctx, lx, ly, labelW, 22, 11);
    ctx.fill();
    ctx.strokeStyle = palette.goldSoft;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = active ? palette.handleFill : palette.pillText;
    ctx.font = '500 11px "PingFang SC", "SF Pro Display", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(a.label, lx + labelW / 2, ly + 11.5);
  }
  ctx.restore();
}

function drawSymmetryOverlay(ctx, landmarks, geom, palette) {
  const top = geom.toCanvas(landmarks.foreheadTop);
  const chin = geom.toCanvas(landmarks.chin);
  const dx = chin.x - top.x;
  const dy = chin.y - top.y;
  const extTop = { x: top.x - dx * 0.28, y: top.y - dy * 0.28 };
  const extBot = { x: chin.x + dx * 0.14, y: chin.y + dy * 0.14 };

  ctx.save();
  // 中轴子午线
  ctx.beginPath();
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 1.5;
  ctx.moveTo(extTop.x, extTop.y);
  ctx.lineTo(extBot.x, extBot.y);
  ctx.stroke();

  // 对称水平参照线
  const pairs = [
    [landmarks.leftBrowPeak, landmarks.rightBrowPeak],
    [landmarks.leftEyeOuter, landmarks.rightEyeOuter],
    [landmarks.cheekLeft, landmarks.cheekRight],
    [landmarks.mouthLeft, landmarks.mouthRight],
    [landmarks.jawLeft, landmarks.jawRight]
  ];
  pairs.forEach(([l, r]) => {
    const pl = geom.toCanvas(l);
    const pr = geom.toCanvas(r);
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = palette.silver;
    ctx.lineWidth = 1.2;
    ctx.moveTo(pl.x, pl.y);
    ctx.lineTo(pr.x, pr.y);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const p of [pl, pr]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = palette.silver;
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawManualAnchorsOverlay(ctx, anchors, geom, palette, activeId) {
  ctx.save();
  ctx.strokeStyle = palette.goldSoft;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const byId = Object.fromEntries(anchors.map((a) => [a.id, geom.toCanvas(a)]));
  if (byId.hairline && byId.chin) {
    ctx.moveTo(byId.hairline.x, byId.hairline.y);
    ctx.lineTo(byId.chin.x, byId.chin.y);
  }
  if (byId.cheekLeft && byId.cheekRight) {
    ctx.moveTo(byId.cheekLeft.x, byId.cheekLeft.y);
    ctx.lineTo(byId.cheekRight.x, byId.cheekRight.y);
  }
  ctx.stroke();

  for (const a of anchors) {
    const pt = geom.toCanvas(a);
    const isActive = a.id === activeId;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, isActive ? 11 : 7, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? palette.gold : palette.pillBg;
    ctx.fill();
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = palette.pillBg;
    const lw = a.label.length * 11 + 12;
    const ly = pt.y - 24;
    drawCapsule(ctx, pt.x - lw / 2, ly, lw, 18, 9);
    ctx.fill();
    ctx.fillStyle = palette.pillText;
    ctx.font = '500 10.5px "PingFang SC", "SF Pro Display", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(a.label, pt.x, ly + 9.5);
  }
  ctx.restore();
}

function drawCapsule(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * 主渲染入口
 */
export function renderAstrolabeCanvas(canvas, options) {
  const {
    image,
    landmarks,
    calibration,
    mode = 'report', // 'calibrate' | 'manual' | 'report'
    layer = 'thirds', // 'thirds' | 'palaces' | 'symmetry' | 'clean'
    theme = 'dark',
    selectedPalaceId = null,
    activeDragKey = null,
    manualAnchors = null
  } = options;

  if (!canvas || !image) return null;
  const geom = getDisplayMetrics(canvas, image);
  const ctx = canvas.getContext('2d');
  const palette = THEME_STYLES[theme] || THEME_STYLES.dark;

  ctx.save();
  ctx.setTransform(geom.dpr, 0, 0, geom.dpr, 0, 0);
  ctx.clearRect(0, 0, geom.cssW, geom.cssH);

  // 原图底片
  ctx.drawImage(image, geom.offsetX, geom.offsetY, geom.drawW, geom.drawH);

  if (layer !== 'clean' || mode !== 'report') {
    ctx.fillStyle = palette.scrim;
    ctx.fillRect(0, 0, geom.cssW, geom.cssH);
  }

  if (mode === 'manual' && manualAnchors) {
    drawManualAnchorsOverlay(ctx, manualAnchors, geom, palette, activeDragKey);
  } else if (mode === 'calibrate') {
    drawAstrolabeFrame(ctx, landmarks, geom, palette);
    drawContourAndFeatures(ctx, landmarks, geom, palette);
    drawThirdsOverlay(ctx, calibration, geom, palette, true, activeDragKey);
  } else {
    if (layer === 'thirds') {
      drawAstrolabeFrame(ctx, landmarks, geom, palette);
      drawThirdsOverlay(ctx, calibration, geom, palette, false, null);
      drawPalaceAnchors(ctx, landmarks, geom, palette, selectedPalaceId);
    } else if (layer === 'palaces') {
      drawAstrolabeFrame(ctx, landmarks, geom, palette);
      drawContourAndFeatures(ctx, landmarks, geom, palette);
      drawPalaceAnchors(ctx, landmarks, geom, palette, selectedPalaceId);
    } else if (layer === 'symmetry') {
      drawAstrolabeFrame(ctx, landmarks, geom, palette);
      drawSymmetryOverlay(ctx, landmarks, geom, palette);
    }
  }

  ctx.restore();
  return geom;
}

/**
 * 命中检测：三停基准线（返回 'hairlineY' | 'browY' | 'noseBaseY' | 'chinY' | null）
 */
export function hitTestThirdsLine(cy, calibration, geom) {
  const keys = ['hairlineY', 'browY', 'noseBaseY', 'chinY'];
  let bestKey = null;
  let bestDist = 28; // 触屏友好热区
  for (const key of keys) {
    const py = geom.offsetY + calibration[key] * geom.drawH;
    const d = Math.abs(cy - py);
    if (d < bestDist) {
      bestDist = d;
      bestKey = key;
    }
  }
  return bestKey;
}

/**
 * 命中检测：手动 12 个锚点
 */
export function hitTestManualAnchor(cx, cy, anchors, geom) {
  let best = null;
  let bestDist = 28;
  for (const a of anchors) {
    const pt = geom.toCanvas(a);
    const d = Math.hypot(cx - pt.x, cy - pt.y);
    if (d < bestDist) {
      bestDist = d;
      best = a.id;
    }
  }
  return best;
}

/**
 * 命中检测：报告态宫位锚点
 */
export function hitTestPalaceAnchor(cx, cy, landmarks, geom) {
  const anchors = getPalaceAnchorPositions(landmarks);
  let best = null;
  let bestDist = 28;
  for (const a of anchors) {
    const pt = geom.toCanvas(a.point);
    const d = Math.hypot(cx - pt.x, cy - pt.y);
    if (d < bestDist) {
      bestDist = d;
      best = a.id;
    }
  }
  return best;
}
