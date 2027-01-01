import test from 'node:test';
import assert from 'node:assert/strict';

import { computeFaceMetrics, estimateDefaultCalibration, rotatePoint } from '../js/metrics.js';
import { analyzePhysiognomy, DAILY_ORACLES, getDailyOracle } from '../js/physiognomy.js';
import { buildAnalysisPrompt, parseAiResponse } from '../js/prompt-export.js';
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

  const calBase = estimateDefaultCalibration(base);
  const metricsBase = computeFaceMetrics(base, calBase, 1);

  // 对旋转后使用相同的物理三停高度作为对照
  const calTilted = estimateDefaultCalibration(tilted);
  const metricsTilted = computeFaceMetrics(tilted, calTilted, 1);

  assert.ok(Math.abs(metricsTilted.pose.rollDeg - 12) < 1.2, `期望滚转角约 12°，实际 ${metricsTilted.pose.rollDeg}°`);
  assert.ok(Math.abs(metricsBase.ratios.yintangRatio - metricsTilted.ratios.yintangRatio) < 0.03);
  assert.ok(Math.abs(metricsBase.ratios.jawRatio - metricsTilted.ratios.jawRatio) < 0.03);
  assert.ok(Math.abs(metricsBase.ratios.noseWingRatio - metricsTilted.ratios.noseWingRatio) < 0.03);
});

test('五行面型与三停占比始终归一化为 100%，覆盖多种轮廓', () => {
  const scenarios = [
    { cheekW: 0.42, chinY: 0.88 }, // 偏修长（木/火）
    { cheekW: 0.56, chinY: 0.78 }, // 偏圆阔（水/土）
    { cheekW: 0.48, chinY: 0.82 }  // 均衡（金）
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

test('表里人格张力与六大宫位报告生成完整无空值', () => {
  const anchors = createDefaultManualAnchors().map((a) => {
    if (a.id === 'leftBrowPeak') return { ...a, y: a.y - 0.03 };
    if (a.id === 'mouthRight') return { ...a, y: a.y + 0.015 };
    return a;
  });
  const lm = buildLandmarksFromManualAnchors(anchors);
  const metrics = computeFaceMetrics(lm, estimateDefaultCalibration(lm), 1);
  const report = analyzePhysiognomy(metrics);

  assert.equal(report.palaces.length, 6);
  assert.ok(report.contrast.length >= 3);
  assert.ok(report.archetypeTitle.length > 0);
  assert.ok(report.verdict.length > 10);
  for (const p of report.palaces) {
    assert.ok(p.name && p.reading && p.classic);
  }
  const prompt = buildAnalysisPrompt(report, 'gemini');
  assert.ok(prompt.includes('双联观测图'));
  assert.ok(prompt.includes('spiritObservation'));
});

test('古谶语池、直白总结与专属命盘古谶生成完整', () => {
  assert.ok(DAILY_ORACLES.length >= 12);
  const o0 = getDailyOracle(0);
  const o1 = getDailyOracle(1);
  assert.equal(o0.verse.length, 4);
  assert.ok(o0.note.length > 0);
  assert.notDeepEqual(o0, o1);

  const lm = buildLandmarksFromManualAnchors(createDefaultManualAnchors());
  const report = analyzePhysiognomy(computeFaceMetrics(lm, estimateDefaultCalibration(lm), 1));
  assert.equal(report.plainHighlights.length, 3);
  assert.ok(report.plainSummary.length > 8);
  assert.equal(report.oracle.lines.length, 4);
  assert.ok(report.oracle.note.length > 0);
});

test('parseAiResponse 正确解析代码块 JSON、裸 JSON 与纯文本降级', () => {
  const fenced = `以下是我的深度观察：眼神清亮且专注。\n\n\`\`\`json\n{"archetype":"清明独立者","verdict":"外表冷静克制，内里很有主见","plainTraits":["冷静克制","重情心软","先想后做"],"oracleVerse":["眸澄心定自成章","外冷内温藏暖光","不随人潮争喧哗","一念清通万事长"],"spiritObservation":"眼神聚焦且松弛","outerMask":"待人得体","innerSelf":"渴望深度信任","blindSpot":"容易内耗","highlights":[{"part":"眼","insight":"清亮有神"}]}\n\`\`\``;
  const r1 = parseAiResponse(fenced);
  assert.equal(r1.structured, true);
  assert.equal(r1.archetype, '清明独立者');
  assert.equal(r1.highlights.length, 1);
  assert.equal(r1.plainTraits.length, 3);
  assert.equal(r1.oracleVerse.length, 4);

  const bare = `{"archetype":"静水洞察者","verdict":"克制敏锐"}`;
  const r2 = parseAiResponse(bare);
  assert.equal(r2.structured, true);
  assert.equal(r2.archetype, '静水洞察者');

  const plain = '这是一段没有输出 JSON 代码块的纯文字 Gemini 解读。';
  const r3 = parseAiResponse(plain);
  assert.equal(r3.structured, false);
  assert.equal(r3.spiritObservation, plain);

  assert.throws(() => parseAiResponse('   '), /粘贴内容为空/);
});
