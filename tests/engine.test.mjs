import test from 'node:test';
import assert from 'node:assert/strict';

import { computeFaceMetrics, estimateDefaultCalibration, rotatePoint } from '../js/metrics.js';
import { DAILY_ORACLES, getDailyOracle, summarizeMeasurements } from '../js/physiognomy.js';
import { buildAnalysisPrompt, isValidAiPayload, parseAiResponse } from '../js/prompt-export.js';
import { resolveChatCompletionsUrl } from '../js/api-client.js';
import { buildLandmarksFromManualAnchors, createDefaultManualAnchors } from '../js/vision.js';

function createRotatedLandmarks(landmarks, deg) {
  const rad = (deg * Math.PI) / 180;
  const origin = landmarks.browCenter;
  const out = { source: landmarks.source };
  for (const [k, v] of Object.entries(landmarks)) {
    if (k === 'source' || k === 'contour') continue;
    out[k] = rotatePoint(v, origin, rad);
  }
  out.contour = landmarks.contour.map((p) => rotatePoint(p, origin, rad));
  return out;
}

test('旋转不变性：轻微歪头 12° 与正脸算出一致的几何比例', () => {
  const base = buildLandmarksFromManualAnchors(createDefaultManualAnchors());
  const tilted = createRotatedLandmarks(base, 12);

  const metricsBase = computeFaceMetrics(base, estimateDefaultCalibration(base), 1);
  const metricsTilted = computeFaceMetrics(tilted, estimateDefaultCalibration(tilted), 1);

  assert.ok(Math.abs(metricsTilted.pose.rollDeg - 12) < 1.2, `期望滚转角约 12°，实际 ${metricsTilted.pose.rollDeg}°`);
  assert.ok(Math.abs(metricsBase.ratios.yintangRatio - metricsTilted.ratios.yintangRatio) < 0.03);
  assert.ok(Math.abs(metricsBase.ratios.jawRatio - metricsTilted.ratios.jawRatio) < 0.03);
  assert.ok(Math.abs(metricsBase.ratios.noseWingRatio - metricsTilted.ratios.noseWingRatio) < 0.03);
});

test('五行几何权重与三停占比始终归一化为 100%', () => {
  const scenarios = [
    { cheekW: 0.42, chinY: 0.88 },
    { cheekW: 0.56, chinY: 0.78 },
    { cheekW: 0.48, chinY: 0.82 }
  ];

  for (const s of scenarios) {
    const anchors = createDefaultManualAnchors().map((a) => {
      if (a.id === 'cheekLeft') return { ...a, x: 0.5 - s.cheekW / 2 };
      if (a.id === 'cheekRight') return { ...a, x: 0.5 + s.cheekW / 2 };
      if (a.id === 'chin') return { ...a, y: s.chinY };
      return a;
    });
    const lm = buildLandmarksFromManualAnchors(anchors);
    const metrics = computeFaceMetrics(lm, estimateDefaultCalibration(lm), 1);

    const wxSum = metrics.wuxing.reduce((acc, w) => acc + w.pct, 0);
    const thirdsSum = metrics.thirds.upperPct + metrics.thirds.middlePct + metrics.thirds.lowerPct;

    assert.equal(wxSum, 100, `五行总和应为 100，实际 ${wxSum}`);
    assert.equal(thirdsSum, 100, `三停总和应为 100，实际 ${thirdsSum}`);
  }
});

test('客观测绘汇总无预设套话，且 Prompt 不再锚定本地初判原型', () => {
  const lm = buildLandmarksFromManualAnchors(createDefaultManualAnchors());
  const metrics = computeFaceMetrics(lm, estimateDefaultCalibration(lm), 1);
  const summary = summarizeMeasurements(metrics);

  assert.equal(summary.items.length, 19);
  assert.ok(summary.elementCombo.includes('主'));
  assert.ok(summary.thirdsPattern.length > 0);
  for (const item of summary.items) {
    assert.ok(item.name && item.value && item.shape);
  }

  const prompt = buildAnalysisPrompt(summary, 'gemini');
  assert.ok(prompt.includes('双联观测图'));
  assert.ok(!prompt.includes('本地初判原型'), 'Prompt 不应再包含先入为主的本地初判原型');
  assert.ok(prompt.includes('严禁说“外冷内热'));
  assert.ok(prompt.includes('spiritObservation'));
});

test('首页今日相谶池完整且可循环切换', () => {
  assert.ok(DAILY_ORACLES.length >= 12);
  const o0 = getDailyOracle(0);
  const o1 = getDailyOracle(1);
  assert.equal(o0.verse.length, 4);
  assert.ok(o0.note.length > 0);
  assert.notDeepEqual(o0, o1);
});

test('parseAiResponse 正确解析代码块 JSON、裸 JSON 与纯文本降级', () => {
  const fenced = `以下是我的深度观察：眼神清亮且专注。\n\n\`\`\`json\n{"archetype":"清明独立者","verdict":"外表冷静克制，内里很有主见","plainTraits":["冷静克制","重情心软","先想后做"],"oracleVerse":["眸澄心定自成章","外冷内温藏暖光","不随人潮争喧哗","一念清通万事长"],"spiritObservation":"眼神聚焦且松弛","outerMask":"待人得体","innerSelf":"渴望深度信任","blindSpot":"具体建议：每周留出半天独处复盘","highlights":[{"part":"眼","insight":"清亮有神"}]}\n\`\`\``;
  const r1 = parseAiResponse(fenced);
  assert.equal(r1.structured, true);
  assert.equal(r1.archetype, '清明独立者');
  assert.equal(r1.highlights.length, 1);
  assert.equal(r1.plainTraits.length, 3);
  assert.equal(r1.oracleVerse.length, 4);

  assert.equal(isValidAiPayload(r1), true);

  const bare = `{"archetype":"静水洞察者","verdict":"克制敏锐"}`;
  const r2 = parseAiResponse(bare);
  assert.equal(r2.structured, true);
  assert.equal(r2.archetype, '静水洞察者');
  assert.equal(isValidAiPayload(r2), true);

  const unrelated = parseAiResponse('{"foo": 123}');
  assert.equal(isValidAiPayload(unrelated), false);

  const plain = '这是一段没有输出 JSON 代码块的纯文字 Gemini 解读。';
  const r3 = parseAiResponse(plain);
  assert.equal(r3.structured, false);
  assert.equal(r3.spiritObservation, plain);
  assert.equal(isValidAiPayload(r3), false);

  const withThink = `<think>先观察眉眼和下颌比例……</think>\n\n\`\`\`json\n{"archetype":"沉静实干者","verdict":"稳重利落"}\n\`\`\``;
  const r4 = parseAiResponse(withThink);
  assert.equal(r4.structured, true);
  assert.equal(r4.archetype, '沉静实干者');
  assert.equal(isValidAiPayload(r4), true);

  assert.throws(() => parseAiResponse('   '), /粘贴内容为空/);
});

test('resolveChatCompletionsUrl 规范化 OpenAI 通用 Base URL', () => {
  assert.equal(
    resolveChatCompletionsUrl('https://dashscope.aliyuncs.com/compatible-mode/v1'),
    'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
  );
  assert.equal(
    resolveChatCompletionsUrl('https://api.openai.com/v1/'),
    'https://api.openai.com/v1/chat/completions'
  );
  assert.equal(
    resolveChatCompletionsUrl('https://proxy.example/v1/chat/completions'),
    'https://proxy.example/v1/chat/completions'
  );
  assert.ok(resolveChatCompletionsUrl('').endsWith('/chat/completions'));
});

test('五种典型真实比例脸型能够准确区分对应五行几何权重', () => {
  function makeFace(opts) {
    const {
      fw, fh, foreW, jawW, chinW,
      eyeW = 0.22, eyeH, interEye = 1.0, eyeTilt = 0,
      browGap = 0.55, noseW = 1.15, lipT, upperPct = 0.33, midPct = 0.34
    } = opts;
    const cx = 0.5;
    const topY = 0.20;
    const chinY = topY + fh;
    const browY = topY + fh * (upperPct - 0.04);
    const noseBaseY = browY + fh * midPct;
    const eyeY = browY + fh * 0.11;
    const ew = fw * eyeW;
    const ie = ew * interEye;
    const eh = ew * eyeH;
    const tiltDy = Math.tan((eyeTilt * Math.PI) / 180) * ew;
    const mouthY = noseBaseY + (chinY - noseBaseY) * 0.38;
    const lh = ew * lipT;
    const hairY = Math.max(0.02, topY - fh * 0.11);
    return {
      landmarks: {
        source: 'mediapipe',
        foreheadTop: { x: cx, y: topY, z: 0 },
        browCenter: { x: cx, y: browY, z: 0 },
        noseBridge: { x: cx, y: eyeY, z: 0 },
        noseTip: { x: cx, y: noseBaseY - fh * 0.04, z: 0 },
        noseBase: { x: cx, y: noseBaseY, z: 0 },
        chin: { x: cx, y: chinY, z: 0 },
        leftBrowInner: { x: cx - (ew * interEye) / 2, y: browY, z: 0 },
        leftBrowPeak: { x: cx - ie / 2 - ew * 0.5, y: eyeY - eh / 2 - ew * browGap, z: 0 },
        leftBrowOuter: { x: cx - ie / 2 - ew * 1.1, y: browY + 0.01, z: 0 },
        rightBrowInner: { x: cx + (ew * interEye) / 2, y: browY, z: 0 },
        rightBrowPeak: { x: cx + ie / 2 + ew * 0.5, y: eyeY - eh / 2 - ew * browGap, z: 0 },
        rightBrowOuter: { x: cx + ie / 2 + ew * 1.1, y: browY + 0.01, z: 0 },
        leftEyeOuter: { x: cx - ie / 2 - ew, y: eyeY - tiltDy, z: 0 },
        leftEyeInner: { x: cx - ie / 2, y: eyeY, z: 0 },
        leftEyeTop: { x: cx - ie / 2 - ew / 2, y: eyeY - eh / 2, z: 0 },
        leftEyeBottom: { x: cx - ie / 2 - ew / 2, y: eyeY + eh / 2, z: 0 },
        rightEyeInner: { x: cx + ie / 2, y: eyeY, z: 0 },
        rightEyeOuter: { x: cx + ie / 2 + ew, y: eyeY - tiltDy, z: 0 },
        rightEyeTop: { x: cx + ie / 2 + ew / 2, y: eyeY - eh / 2, z: 0 },
        rightEyeBottom: { x: cx + ie / 2 + ew / 2, y: eyeY + eh / 2, z: 0 },
        leftNoseWing: { x: cx - (ew * noseW) / 2, y: noseBaseY - 0.01, z: 0 },
        rightNoseWing: { x: cx + (ew * noseW) / 2, y: noseBaseY - 0.01, z: 0 },
        mouthLeft: { x: cx - fw * 0.21, y: mouthY, z: 0 },
        mouthRight: { x: cx + fw * 0.21, y: mouthY, z: 0 },
        upperLipTop: { x: cx, y: mouthY - lh * 0.45, z: 0 },
        upperLipInner: { x: cx, y: mouthY, z: 0 },
        lowerLipInner: { x: cx, y: mouthY + 0.002, z: 0 },
        lowerLipBottom: { x: cx, y: mouthY + lh * 0.55, z: 0 },
        foreheadLeft: { x: cx - (fw * foreW) / 2, y: topY + fh * 0.1, z: 0 },
        foreheadRight: { x: cx + (fw * foreW) / 2, y: topY + fh * 0.1, z: 0 },
        cheekLeft: { x: cx - fw / 2, y: eyeY + fh * 0.18, z: 0 },
        cheekRight: { x: cx + fw / 2, y: eyeY + fh * 0.18, z: 0 },
        jawLeft: { x: cx - (fw * jawW) / 2, y: mouthY + fh * 0.08, z: 0 },
        jawRight: { x: cx + (fw * jawW) / 2, y: mouthY + fh * 0.08, z: 0 },
        chinLeft: { x: cx - (fw * chinW) / 2, y: chinY - fh * 0.04, z: 0 },
        chinRight: { x: cx + (fw * chinW) / 2, y: chinY - fh * 0.04, z: 0 },
        contour: []
      },
      calibration: { hairlineY: hairY, browY, noseBaseY, chinY }
    };
  }

  const cases = [
    ['water', { fw: 0.34, fh: 0.38, foreW: 0.80, jawW: 0.77, chinW: 0.39, eyeH: 0.42, eyeTilt: -3, lipT: 0.72, noseW: 1.12 }],
    ['wood',  { fw: 0.27, fh: 0.42, foreW: 0.82, jawW: 0.72, chinW: 0.36, eyeH: 0.31, lipT: 0.50, noseW: 1.00, upperPct: 0.38, midPct: 0.31 }],
    ['metal', { fw: 0.31, fh: 0.39, foreW: 0.87, jawW: 0.88, chinW: 0.40, eyeH: 0.28, lipT: 0.42, noseW: 1.10 }],
    ['fire',  { fw: 0.30, fh: 0.40, foreW: 0.88, jawW: 0.68, chinW: 0.28, eyeH: 0.35, eyeTilt: 7, lipT: 0.54, noseW: 1.02 }],
    ['earth', { fw: 0.33, fh: 0.39, foreW: 0.80, jawW: 0.89, chinW: 0.47, eyeH: 0.32, lipT: 0.60, noseW: 1.38, upperPct: 0.29, midPct: 0.32 }]
  ];

  const combos = new Set();
  for (const [expectedPrimary, opts] of cases) {
    const { landmarks, calibration } = makeFace(opts);
    const m = computeFaceMetrics(landmarks, calibration, 1);
    const summary = summarizeMeasurements(m);
    assert.equal(
      m.primaryElement.key,
      expectedPrimary,
      `期望主五行 ${expectedPrimary}，实际 ${m.primaryElement.key}`
    );
    combos.add(summary.elementCombo);
  }
  assert.equal(combos.size, 5);
});
