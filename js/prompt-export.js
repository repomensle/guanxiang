// 双联观测图合成器、Gemini 深度 Prompt 生成器与 AI 回复解析器

/**
 * 生成发给 Gemini 订阅版（或千问视觉）的结构化深度观神 Prompt
 */
export function buildAnalysisPrompt(summary, mode = 'gemini') {
  const m = summary.metrics;
  const r = m.ratios;
  const t = m.thirds;
  const wxText = m.wuxing.map((w) => `${w.label} ${w.pct}%`).join(' / ');

  const intro =
    mode === 'qwen' || mode === 'api'
      ? '你是一位精通《麻衣神相》观察体系与现代性格心理学的面相分析顾问。请仔细观察用户上传的正脸高清原图，结合下方由前端算法测出的客观面部几何数据，完成一次“以形观神、先证后断”的深度性格与隐性人格解码。'
      : '你是一位精通《麻衣神相》观察体系与现代性格心理学的面相分析顾问。我已附上一张「双联观测图」：左侧为无遮挡高清原图（供你观察眼神聚散、气色、肌肉松弛度与细微纹路），右侧为前端算法标注的三停与星盘点位图。请结合画面肉眼可见的神态细节与下方客观几何数据，完成一次“以形观神、先证后断”的深度性格与隐性人格解码。';

  return `${intro}

【客观几何测绘数据（已做歪头旋转校正，仅作形态参考）】
- 五行轮廓几何权重：${wxText}（${summary.elementCombo}）
- 三停比例：上停 ${t.upperPct}% / 中停 ${t.middlePct}% / 下停 ${t.lowerPct}%（${summary.thirdsPattern}）
- 骨相轮廓：面长颧宽比 ${r.faceAspect}，额宽比 ${r.foreheadRatio}，下颌角比 ${r.jawRatio}，地阁宽比 ${r.chinRatio}
- 印堂与眉：印堂/眼宽比 ${r.yintangRatio}，眉眼距 ${r.browEyeRatio}，眉势倾角 ${r.browTiltDeg}°，眉长比 ${r.browLengthRatio}
- 眼部结构：眼裂高宽比 ${r.eyeOpenness}，眼尾倾角 ${r.eyeTiltDeg}°
- 鼻与口唇：鼻长比 ${r.noseLenRatio}，鼻翼/眼宽比 ${r.noseWingRatio}，口宽比 ${r.mouthWidthRatio}，唇厚比 ${r.lipThickness}，上下唇比 ${r.lipBalance}，嘴角走势 ${r.mouthCornerTilt}，人中占比 ${r.philtrumRatio}
- 左右脸微差：综合指数 ${m.asymmetry.score}/100（眉高差 ${m.asymmetry.browHeightDiff}，眼裂差 ${m.asymmetry.eyeOpenDiff}，嘴角差 ${m.asymmetry.mouthCornerDiff}，颌宽差 ${m.asymmetry.jawWidthDiff}）
- 姿态角参考：Roll ${m.pose.rollDeg}° / Yaw ${m.pose.yawDeg}° / Pitch ${m.pose.pitchDeg}°

【分析要求】
1. 剔除封建宿命论与吉凶寿元断语，聚焦真实可感的性格特质、情绪防御机制、表里反差与具体可落地的成长/相处建议。
2. 严禁说“外冷内热、很有想法、有时容易内耗”这类放之四海皆准的套话；每一个判断都必须先点明**原图里具体看到的证据**（如眼神松紧、下眼睑与嘴角用力习惯、眉间肌理、气色明暗、左右半脸表情差），再推演性格。
3. 必须给出 2 到 3 条真正有建设性、能立刻执行的建议（例如在沟通、决策、情绪恢复或亲密关系里的具体调整方式）。
4. 语气直白、清醒、克制，不讨好、不吓人。

请先输出清晰易读的中文深度分析，然后在回复的最末尾附带一个标准 JSON 代码块（字段名保持英文完全一致，以便回填进「观相」应用渲染星盘卡片）：

\`\`\`json
{
  "archetype": "四到八字精准人格称号",
  "verdict": "一句 40 字以内的直白核心总评",
  "plainTraits": ["一句具体的性格底色", "一句藏在背后的真实需求", "一句处事与情绪节奏"],
  "oracleVerse": ["七字古谶句一", "七字古谶句二", "七字古谶句三", "七字古谶句四"],
  "spiritObservation": "关于眼神聚散、气色质感与面部肌肉松弛度的观神洞察（约 80-140 字）",
  "outerMask": "外在社交面具与第一印象（约 60-110 字）",
  "innerSelf": "隐藏在背后的真实人格底色与情绪需求（约 60-110 字）",
  "blindSpot": "具体可执行的 2-3 条盲区提醒与相处/成长建议（约 80-140 字）",
  "highlights": [
    { "part": "眼/眉/鼻/唇/印堂/颧颌其一", "insight": "引用画面具体证据的一句精准解读" },
    { "part": "部位二", "insight": "引用画面具体证据的一句精准解读" },
    { "part": "部位三", "insight": "引用画面具体证据的一句精准解读" }
  ]
}
\`\`\``;
}

/**
 * 健壮解析 Gemini / 千问 返回文本：支持 ```json 代码块、裸 JSON 对象与纯 Markdown 降级
 */
export function parseAiResponse(rawText) {
  // 剥离混合思考模型可能输出的 <think>...</think> 思考块
  const text = String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
  if (!text) {
    throw new Error('粘贴内容为空，请先复制 AI 回复。');
  }

  let parsed = null;

  // 1) 优先匹配 ```json ... ``` 或 ``` ... ``` 代码块
  const fencedMatches = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  for (let i = fencedMatches.length - 1; i >= 0; i--) {
    const candidate = fencedMatches[i][1].trim();
    const obj = safeParseJsonObject(candidate);
    if (obj) {
      parsed = obj;
      break;
    }
  }

  // 2) 尝试整段作为裸 JSON
  if (!parsed) {
    parsed = safeParseJsonObject(text);
  }

  // 3) 尝试从文本末尾提取最外层 {...}
  if (!parsed) {
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      parsed = safeParseJsonObject(text.slice(firstBrace, lastBrace + 1));
    }
  }

  if (parsed && typeof parsed === 'object') {
    const highlights = Array.isArray(parsed.highlights)
      ? parsed.highlights
          .filter((item) => item && (item.part || item.insight))
          .map((item) => ({
            part: String(item.part || '特征').trim(),
            insight: String(item.insight || '').trim()
          }))
      : [];

    const narrative = text.replace(/```(?:json)?\s*[\s\S]*?```/gi, '').trim();
    const oracleVerse = Array.isArray(parsed.oracleVerse)
      ? parsed.oracleVerse.map((s) => cleanStr(String(s))).filter(Boolean).slice(0, 4)
      : typeof parsed.oracleVerse === 'string'
      ? parsed.oracleVerse.split(/\r?\n|，|,|。/).map((s) => s.trim()).filter(Boolean).slice(0, 4)
      : [];
    const plainTraits = Array.isArray(parsed.plainTraits)
      ? parsed.plainTraits.map((s) => cleanStr(String(s))).filter(Boolean).slice(0, 3)
      : [];

    return {
      structured: true,
      archetype: cleanStr(parsed.archetype),
      verdict: cleanStr(parsed.verdict),
      plainTraits,
      oracleVerse,
      spiritObservation: cleanStr(parsed.spiritObservation),
      outerMask: cleanStr(parsed.outerMask),
      innerSelf: cleanStr(parsed.innerSelf),
      blindSpot: cleanStr(parsed.blindSpot),
      highlights,
      rawNarrative: narrative || text
    };
  }

  // 4) 纯文字降级（即使 Gemini 没输出 JSON 也可优雅呈现）
  return {
    structured: false,
    archetype: '',
    verdict: '',
    plainTraits: [],
    oracleVerse: [],
    spiritObservation: text,
    outerMask: '',
    innerSelf: '',
    blindSpot: '',
    highlights: [],
    rawNarrative: text
  };
}

/**
 * 判断 parseAiResponse 的结果是否为包含有效解相字段的结构化 JSON
 */
export function isValidAiPayload(parsed) {
  if (!parsed || typeof parsed !== 'object' || !parsed.structured) {
    return false;
  }
  return Boolean(
    parsed.archetype ||
      parsed.verdict ||
      parsed.spiritObservation ||
      parsed.outerMask ||
      parsed.innerSelf ||
      parsed.blindSpot ||
      (Array.isArray(parsed.highlights) && parsed.highlights.length > 0) ||
      (Array.isArray(parsed.plainTraits) && parsed.plainTraits.length > 0) ||
      (Array.isArray(parsed.oracleVerse) && parsed.oracleVerse.length > 0)
  );
}

function safeParseJsonObject(str) {
  try {
    const val = JSON.parse(str);
    return val && typeof val === 'object' && !Array.isArray(val) ? val : null;
  } catch {
    return null;
  }
}

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : '';
}

/**
 * 合成 1600x1040 高清双联观测图（左：无遮挡原图，右：星盘测绘标尺图，底：关键数据条）
 */
export function buildDualPanelCanvas(sourceImage, overlayCanvas, summary, theme = 'dark') {
  const width = 1600;
  const height = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const isDark = theme !== 'light';
  const palette = isDark
    ? {
        bg: '#080B12',
        panel: '#101522',
        border: 'rgba(214, 185, 134, 0.28)',
        text: '#F1F3F8',
        muted: '#98A3B8',
        accent: '#D6B986'
      }
    : {
        bg: '#F5F4F0',
        panel: '#FFFFFF',
        border: 'rgba(20, 26, 38, 0.14)',
        text: '#141821',
        muted: '#586276',
        accent: '#8E6E3B'
      };

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // 顶部标题栏
  ctx.fillStyle = palette.accent;
  ctx.font = '600 28px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.fillText('观相 · 双联观测图', 48, 58);

  ctx.fillStyle = palette.muted;
  ctx.font = '400 20px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('左：无遮挡原图（观神察色）   右：星盘测绘（定形量停）', width - 48, 56);
  ctx.textAlign = 'left';

  const pad = 48;
  const gap = 36;
  const panelTop = 88;
  const panelW = (width - pad * 2 - gap) / 2;
  const panelH = 796;

  drawFittedPanel(ctx, sourceImage, pad, panelTop, panelW, panelH, palette, '原图 · 观神');
  drawFittedPanel(ctx, overlayCanvas, pad + panelW + gap, panelTop, panelW, panelH, palette, '星盘测绘 · 定形');

  // 底部量化数据条
  const barY = panelTop + panelH + 28;
  const barH = 92;
  ctx.fillStyle = palette.panel;
  roundRect(ctx, pad, barY, width - pad * 2, barH, 16);
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const m = summary.metrics;
  const items = [
    ['五行几何', summary.elementCombo],
    ['三停比例', `${m.thirds.upperPct}% / ${m.thirds.middlePct}% / ${m.thirds.lowerPct}%`],
    ['眼裂 / 眉眼', `${m.ratios.eyeOpenness} / ${m.ratios.browEyeRatio}`],
    ['鼻翼 / 唇厚', `${m.ratios.noseWingRatio} / ${m.ratios.lipThickness}`],
    ['左右微差', `${m.asymmetry.score} / 100`]
  ];
  const cellW = (width - pad * 2) / items.length;
  items.forEach(([label, val], idx) => {
    const cx = pad + cellW * idx + 28;
    ctx.fillStyle = palette.muted;
    ctx.font = '400 18px "PingFang SC", "SF Pro Display", sans-serif';
    ctx.fillText(label, cx, barY + 34);
    ctx.fillStyle = palette.text;
    ctx.font = '600 22px "PingFang SC", "SF Pro Display", sans-serif';
    ctx.fillText(val, cx, barY + 68);
  });

  return canvas;
}

function drawFittedPanel(ctx, media, x, y, w, h, palette, label) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = palette.panel;
  ctx.fill();
  ctx.clip();

  const srcW = media.naturalWidth || media.width || 1;
  const srcH = media.naturalHeight || media.height || 1;
  const scale = Math.min(w / srcW, h / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(media, dx, dy, drawW, drawH);

  // 角标说明
  ctx.fillStyle = 'rgba(8, 11, 18, 0.62)';
  roundRect(ctx, x + 18, y + 18, 178, 38, 19);
  ctx.fill();
  ctx.fillStyle = '#F1F3F8';
  ctx.font = '500 18px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.fillText(label, x + 36, y + 43);

  ctx.restore();

  roundRect(ctx, x, y, w, h, 20);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function canvasToBlob(canvas, type = 'image/png', quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('图片导出失败'));
      },
      type,
      quality
    );
  });
}
