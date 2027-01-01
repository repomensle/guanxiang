// 高分辨率竖版星盘人格分享长图生成器（1080 x 2180 PNG）

import { roundRect } from './prompt-export.js';

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const chars = Array.from(String(text || ''));
  let line = '';
  let lineCount = 0;
  let curY = y;

  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line.slice(0, -1)}…`, x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      line = chars[i];
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

export function buildShareCardCanvas({ sourceImage, report, aiInsight = null, theme = 'dark' }) {
  const width = 1080;
  const height = 2180;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const isDark = theme !== 'light';
  const c = isDark
    ? {
        bg: '#080B12',
        surface: '#111624',
        surfaceSoft: 'rgba(214, 185, 134, 0.06)',
        track: '#1A2236',
        border: 'rgba(214, 185, 134, 0.24)',
        borderSoft: 'rgba(241, 243, 248, 0.08)',
        text: '#F2F4F8',
        muted: '#9AA6BC',
        accent: '#D6B986',
        silver: '#8FA3C0',
        tertiary: '#6C7E99'
      }
    : {
        bg: '#F4F3EF',
        surface: '#FFFFFF',
        surfaceSoft: 'rgba(142, 110, 59, 0.05)',
        track: '#E7E4DC',
        border: 'rgba(142, 110, 59, 0.24)',
        borderSoft: 'rgba(20, 26, 38, 0.08)',
        text: '#141821',
        muted: '#586276',
        accent: '#8E6E3B',
        silver: '#4A5873',
        tertiary: '#7A8699'
      };

  const font = (weight, size) => `${weight} ${size}px -apple-system, "PingFang SC", "SF Pro Display", "Noto Sans SC", sans-serif`;
  const serifFont = (weight, size) => `${weight} ${size}px "Noto Serif SC", "Songti SC", "STSong", Georgia, serif`;

  // 背景与星盘双环
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(width / 2, 272, 212, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([4, 12]);
  ctx.beginPath();
  ctx.arc(width / 2, 272, 178, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 顶部标识
  ctx.fillStyle = c.accent;
  ctx.font = serifFont(600, 34);
  ctx.textAlign = 'center';
  ctx.fillText('观相', width / 2, 74);

  // 圆形星盘头像
  const avatarR = 138;
  const avatarCy = 272;
  ctx.save();
  ctx.beginPath();
  ctx.arc(width / 2, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.clip();
  const sw = sourceImage.naturalWidth || sourceImage.width || 1;
  const sh = sourceImage.naturalHeight || sourceImage.height || 1;
  const scale = Math.max((avatarR * 2) / sw, (avatarR * 2) / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(sourceImage, width / 2 - dw / 2, avatarCy - dh / 2, dw, dh);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(width / 2, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 主原型标题与直白总评
  const titleText = aiInsight?.archetype || report.archetypeTitle;
  const verdictText = aiInsight?.verdict || report.plainSummary || report.verdict;
  ctx.fillStyle = c.text;
  ctx.font = serifFont(600, 50);
  ctx.fillText(titleText, width / 2, 508);

  ctx.fillStyle = c.accent;
  ctx.font = serifFont(500, 22);
  const sourceLabel = aiInsight
    ? `${report.elementCombo} · ${aiInsight.provider || 'AI'}深度观神`
    : `${report.elementCombo} · 本地星盘测绘`;
  ctx.fillText(sourceLabel, width / 2, 552);

  ctx.textAlign = 'center';
  ctx.fillStyle = c.text;
  ctx.font = serifFont(500, 26);
  let y = wrapText(ctx, verdictText, width / 2, 608, width - 160, 40, 2);

  // 3 条直白核心特征摘要
  const cardX = 64;
  const cardW = width - 128;
  const traits = aiInsight?.plainTraits?.length === 3
    ? aiInsight.plainTraits.map((txt, i) => ({
        label: ['性格底色', '藏在背后', '处事节奏'][i],
        text: txt
      }))
    : report.plainHighlights || [];

  y = Math.max(y + 18, 696);
  const traitsH = 228;
  ctx.fillStyle = c.surface;
  roundRect(ctx, cardX, y, cardW, traitsH, 26);
  ctx.fill();
  ctx.strokeStyle = c.borderSoft;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  traits.slice(0, 3).forEach((item, idx) => {
    const ry = y + 48 + idx * 66;
    ctx.textAlign = 'left';
    ctx.fillStyle = c.accent;
    ctx.font = serifFont(600, 21);
    ctx.fillText(item.label, cardX + 36, ry);
    ctx.fillStyle = c.text;
    ctx.font = font(400, 22);
    wrapText(ctx, item.text, cardX + 148, ry, cardW - 184, 30, 2);
    if (idx < 2) {
      ctx.strokeStyle = c.borderSoft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + 36, ry + 26);
      ctx.lineTo(cardX + cardW - 36, ry + 26);
      ctx.stroke();
    }
  });

  // 专属命盘古谶卡
  y += traitsH + 26;
  const oracleH = 264;
  ctx.fillStyle = c.surfaceSoft;
  roundRect(ctx, cardX, y, cardW, oracleH, 26);
  ctx.fill();
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const oracleLines = aiInsight?.oracleVerse?.length >= 4
    ? aiInsight.oracleVerse
    : report.oracle?.lines || [];
  ctx.textAlign = 'center';
  ctx.fillStyle = c.accent;
  ctx.font = serifFont(600, 22);
  ctx.fillText('命盘古谶', width / 2, y + 48);

  ctx.fillStyle = c.text;
  ctx.font = serifFont(500, 31);
  if (oracleLines.length >= 4) {
    ctx.fillText(`${oracleLines[0]}，${oracleLines[1]}`, width / 2, y + 114);
    ctx.fillText(`${oracleLines[2]}，${oracleLines[3]}`, width / 2, y + 168);
  } else {
    ctx.fillText(oracleLines.join('，'), width / 2, y + 138);
  }

  ctx.fillStyle = c.muted;
  ctx.font = font(400, 20);
  ctx.fillText(report.oracle?.note || report.elementHint, width / 2, y + 224);

  // 五行与三停合并紧凑数据卡
  y += oracleH + 26;
  const statsH = 290;
  ctx.fillStyle = c.surface;
  roundRect(ctx, cardX, y, cardW, statsH, 26);
  ctx.fill();
  ctx.strokeStyle = c.borderSoft;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = c.text;
  ctx.font = serifFont(600, 23);
  ctx.fillText('五行面型权重', cardX + 36, y + 48);

  const wx = report.metrics.wuxing;
  const barX = cardX + 92;
  const barW = cardW / 2 - 140;
  wx.forEach((item, idx) => {
    const ry = y + 96 + idx * 38;
    const isTop = item.key === report.metrics.primaryElement.key;
    ctx.fillStyle = isTop ? c.accent : c.muted;
    ctx.font = font(500, 21);
    ctx.fillText(item.label, cardX + 36, ry);
    ctx.fillStyle = c.track;
    roundRect(ctx, barX, ry - 14, barW, 11, 5.5);
    ctx.fill();
    ctx.fillStyle = isTop ? c.accent : c.silver;
    roundRect(ctx, barX, ry - 14, Math.max(12, (barW * item.pct) / 100), 11, 5.5);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillStyle = isTop ? c.accent : c.text;
    ctx.fillText(`${item.pct}%`, barX + barW + 58, ry);
    ctx.textAlign = 'left';
  });

  // 右侧：三停比例 + 左右微差
  const rightX = cardX + cardW / 2 + 26;
  const rightW = cardW / 2 - 62;
  const { upperPct, middlePct, lowerPct } = report.metrics.thirds;
  ctx.fillStyle = c.text;
  ctx.font = serifFont(600, 23);
  ctx.fillText(`三停比例 · ${report.thirdsInsight.pattern}`, rightX, y + 48);

  const uW = (rightW * upperPct) / 100;
  const mW = (rightW * middlePct) / 100;
  const lW = rightW - uW - mW;
  ctx.fillStyle = c.accent;
  ctx.fillRect(rightX, y + 84, Math.max(6, uW - 3), 14);
  ctx.fillStyle = c.silver;
  ctx.fillRect(rightX + uW, y + 84, Math.max(6, mW - 3), 14);
  ctx.fillStyle = c.tertiary;
  ctx.fillRect(rightX + uW + mW, y + 84, Math.max(6, lW), 14);

  ctx.font = font(400, 20);
  ctx.fillStyle = c.muted;
  ctx.fillText(`上停思维 ${upperPct}%`, rightX, y + 132);
  ctx.fillText(`中停行动 ${middlePct}%`, rightX, y + 166);
  ctx.fillText(`下停承托 ${lowerPct}%`, rightX, y + 200);

  ctx.fillStyle = c.accent;
  ctx.font = font(500, 21);
  ctx.fillText(`左右微差指数  ${report.metrics.asymmetry.score} / 100`, rightX, y + 248);

  // 表里反差与相处建议（或 AI 深度观神）
  y += statsH + 26;
  const contrastH = 264;
  ctx.fillStyle = c.surface;
  roundRect(ctx, cardX, y, cardW, contrastH, 26);
  ctx.fill();
  ctx.strokeStyle = c.borderSoft;
  ctx.stroke();

  const blockTitle = aiInsight?.spiritObservation ? '观神与表里洞察' : '表里反差与相处建议';
  const line1 = aiInsight?.outerMask || report.contrast[0]?.body || '';
  const line2 = aiInsight?.blindSpot || report.contrast[2]?.body || '';
  ctx.fillStyle = c.accent;
  ctx.font = serifFont(600, 23);
  ctx.fillText(blockTitle, cardX + 36, y + 48);

  ctx.fillStyle = c.text;
  ctx.font = font(400, 22);
  let cy = wrapText(ctx, aiInsight?.spiritObservation || line1, cardX + 36, y + 92, cardW - 72, 34, 3);
  ctx.fillStyle = c.muted;
  ctx.font = font(400, 20);
  wrapText(ctx, `建议：${line2}`, cardX + 36, Math.max(cy + 10, y + 190), cardW - 72, 30, 2);

  // 精选 4 项五官要点（2x2 网格）
  y += contrastH + 26;
  const pickedIds = ['yintang', 'eye', 'nose', 'mouth'];
  const picked = pickedIds.map((id) => report.palaces.find((p) => p.id === id)).filter(Boolean);
  const gap = 20;
  const tileW = (cardW - gap) / 2;
  const tileH = 148;

  picked.forEach((p, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = cardX + col * (tileW + gap);
    const ty = y + row * (tileH + gap);
    ctx.fillStyle = c.surface;
    roundRect(ctx, tx, ty, tileW, tileH, 22);
    ctx.fill();
    ctx.strokeStyle = c.borderSoft;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = c.text;
    ctx.font = serifFont(600, 22);
    ctx.fillText(`${p.shortName} · ${p.state}`, tx + 28, ty + 46);
    ctx.fillStyle = c.muted;
    ctx.font = font(400, 20);
    wrapText(ctx, p.reading, tx + 28, ty + 84, tileW - 56, 28, 2);
  });

  // 底部说明
  ctx.textAlign = 'center';
  ctx.fillStyle = c.muted;
  ctx.font = font(400, 19);
  ctx.fillText('观相 · 基于《麻衣神相》观察体系与现代心理学转译，仅供文化探索与趣味参考', width / 2, height - 48);

  return canvas;
}
