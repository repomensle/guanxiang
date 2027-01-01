// 双态高清竖版星盘长图生成器：
// 1) 仅有测绘数据时：输出干净现代的星盘测绘档案（1080 x 1560，零套话）
// 2) 已接入千问 / Gemini 时：输出完整深度解相长图（1080 x 2160）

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

function getPalette(theme) {
  return theme !== 'light'
    ? {
        bg: '#080B12',
        surface: '#111624',
        surfaceSoft: 'rgba(214, 185, 134, 0.07)',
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
        surfaceSoft: 'rgba(142, 110, 59, 0.06)',
        track: '#E7E4DC',
        border: 'rgba(142, 110, 59, 0.24)',
        borderSoft: 'rgba(20, 26, 38, 0.08)',
        text: '#141821',
        muted: '#586276',
        accent: '#8E6E3B',
        silver: '#4A5873',
        tertiary: '#7A8699'
      };
}

function drawHeaderAndAvatar(ctx, width, sourceImage, c, serifFont) {
  ctx.save();
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(width / 2, 264, 206, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([4, 12]);
  ctx.beginPath();
  ctx.arc(width / 2, 264, 174, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.fillStyle = c.accent;
  ctx.font = serifFont(600, 34);
  ctx.textAlign = 'center';
  ctx.fillText('观相', width / 2, 74);

  const avatarR = 136;
  const avatarCy = 264;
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
}

function drawStatsCard(ctx, cardX, y, cardW, summary, c, serifFont, sansFont) {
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
  ctx.fillText('五行轮廓权重', cardX + 36, y + 48);

  const wx = summary.metrics.wuxing;
  const barX = cardX + 92;
  const barW = cardW / 2 - 140;
  wx.forEach((item, idx) => {
    const ry = y + 96 + idx * 38;
    const isTop = item.key === summary.metrics.primaryElement.key;
    ctx.fillStyle = isTop ? c.accent : c.muted;
    ctx.font = sansFont(500, 21);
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

  const rightX = cardX + cardW / 2 + 26;
  const rightW = cardW / 2 - 62;
  const { upperPct, middlePct, lowerPct } = summary.metrics.thirds;
  ctx.fillStyle = c.text;
  ctx.font = serifFont(600, 23);
  ctx.fillText(`三停 · ${summary.thirdsPattern}`, rightX, y + 48);

  const uW = (rightW * upperPct) / 100;
  const mW = (rightW * middlePct) / 100;
  const lW = rightW - uW - mW;
  ctx.fillStyle = c.accent;
  ctx.fillRect(rightX, y + 84, Math.max(6, uW - 3), 14);
  ctx.fillStyle = c.silver;
  ctx.fillRect(rightX + uW, y + 84, Math.max(6, mW - 3), 14);
  ctx.fillStyle = c.tertiary;
  ctx.fillRect(rightX + uW + mW, y + 84, Math.max(6, lW), 14);

  ctx.font = sansFont(400, 20);
  ctx.fillStyle = c.muted;
  ctx.fillText(`上停（发际至眉心） ${upperPct}%`, rightX, y + 132);
  ctx.fillText(`中停（眉心至鼻底） ${middlePct}%`, rightX, y + 166);
  ctx.fillText(`下停（鼻底至下巴） ${lowerPct}%`, rightX, y + 200);

  ctx.fillStyle = c.accent;
  ctx.font = sansFont(500, 21);
  ctx.fillText(`左右微差指数  ${summary.metrics.asymmetry.score} / 100`, rightX, y + 248);

  return y + statsH;
}

export function buildShareCardCanvas({ sourceImage, summary, aiInsight = null, theme = 'dark' }) {
  const width = 1080;
  const hasAi = Boolean(aiInsight);
  const height = hasAi ? 2160 : 1560;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const c = getPalette(theme);
  const sansFont = (weight, size) => `${weight} ${size}px -apple-system, "PingFang SC", "SF Pro Display", "Noto Sans SC", sans-serif`;
  const serifFont = (weight, size) => `${weight} ${size}px "Noto Serif SC", "Songti SC", "STSong", Georgia, serif`;

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, width, height);

  drawHeaderAndAvatar(ctx, width, sourceImage, c, serifFont);

  const cardX = 64;
  const cardW = width - 128;

  if (!hasAi) {
    ctx.textAlign = 'center';
    ctx.fillStyle = c.text;
    ctx.font = serifFont(600, 48);
    ctx.fillText('星盘测绘档案', width / 2, 504);

    ctx.fillStyle = c.accent;
    ctx.font = serifFont(500, 23);
    ctx.fillText(`${summary.elementCombo} · ${summary.thirdsPattern}`, width / 2, 550);

    let y = drawStatsCard(ctx, cardX, 608, cardW, summary, c, serifFont, sansFont) + 26;

    const pickNames = [
      '面长颧宽比', '下颌 / 颧宽',
      '印堂 / 眼宽', '眉眼间距比',
      '眼裂高宽比', '鼻翼 / 眼宽',
      '唇厚比', '嘴角走势'
    ];
    const picked = pickNames.map((n) => summary.items.find((it) => it.name === n)).filter(Boolean);
    const gap = 18;
    const tileW = (cardW - gap) / 2;
    const tileH = 124;

    picked.forEach((it, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const tx = cardX + col * (tileW + gap);
      const ty = y + row * (tileH + gap);
      ctx.fillStyle = c.surface;
      roundRect(ctx, tx, ty, tileW, tileH, 20);
      ctx.fill();
      ctx.strokeStyle = c.borderSoft;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = c.muted;
      ctx.font = serifFont(500, 20);
      ctx.fillText(it.name, tx + 28, ty + 46);

      ctx.fillStyle = c.text;
      ctx.font = sansFont(600, 28);
      ctx.fillText(it.value, tx + 28, ty + 92);

      ctx.textAlign = 'right';
      ctx.fillStyle = c.accent;
      ctx.font = sansFont(500, 20);
      ctx.fillText(it.shape, tx + tileW - 28, ty + 90);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = c.muted;
    ctx.font = sansFont(400, 19);
    ctx.fillText('观相 · 客观几何测绘档案，配合千问视觉或 Gemini 可得深度解读', width / 2, height - 54);
    return canvas;
  }

  const titleText = aiInsight.archetype || '深度观神解读';
  const verdictText = aiInsight.verdict || '';
  ctx.textAlign = 'center';
  ctx.fillStyle = c.text;
  ctx.font = serifFont(600, 50);
  ctx.fillText(titleText, width / 2, 504);

  ctx.fillStyle = c.accent;
  ctx.font = serifFont(500, 22);
  ctx.fillText(`${summary.elementCombo} · ${aiInsight.provider || 'AI'}深度观神`, width / 2, 548);

  ctx.fillStyle = c.text;
  ctx.font = serifFont(500, 26);
  let y = wrapText(ctx, verdictText, width / 2, 602, width - 160, 40, 2);

  if (aiInsight.plainTraits?.length) {
    y = Math.max(y + 18, 690);
    const traitsH = 224;
    ctx.fillStyle = c.surface;
    roundRect(ctx, cardX, y, cardW, traitsH, 26);
    ctx.fill();
    ctx.strokeStyle = c.borderSoft;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const labels = ['性格底色', '藏在背后', '处事节奏'];
    aiInsight.plainTraits.slice(0, 3).forEach((txt, idx) => {
      const ry = y + 48 + idx * 66;
      ctx.textAlign = 'left';
      ctx.fillStyle = c.accent;
      ctx.font = serifFont(600, 21);
      ctx.fillText(labels[idx] || '要点', cardX + 36, ry);
      ctx.fillStyle = c.text;
      ctx.font = sansFont(400, 22);
      wrapText(ctx, txt, cardX + 148, ry, cardW - 184, 30, 2);
      if (idx < 2) {
        ctx.strokeStyle = c.borderSoft;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cardX + 36, ry + 26);
        ctx.lineTo(cardX + cardW - 36, ry + 26);
        ctx.stroke();
      }
    });
    y += traitsH + 26;
  } else {
    y += 28;
  }

  if (aiInsight.oracleVerse?.length >= 4) {
    const oracleH = 236;
    ctx.fillStyle = c.surfaceSoft;
    roundRect(ctx, cardX, y, cardW, oracleH, 26);
    ctx.fill();
    ctx.strokeStyle = c.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = c.accent;
    ctx.font = serifFont(600, 22);
    ctx.fillText('观神定谶', width / 2, y + 48);

    ctx.fillStyle = c.text;
    ctx.font = serifFont(500, 31);
    ctx.fillText(`${aiInsight.oracleVerse[0]}，${aiInsight.oracleVerse[1]}`, width / 2, y + 114);
    ctx.fillText(`${aiInsight.oracleVerse[2]}，${aiInsight.oracleVerse[3]}`, width / 2, y + 168);
    y += oracleH + 26;
  }

  y = drawStatsCard(ctx, cardX, y, cardW, summary, c, serifFont, sansFont) + 26;

  const obsH = 264;
  ctx.fillStyle = c.surface;
  roundRect(ctx, cardX, y, cardW, obsH, 26);
  ctx.fill();
  ctx.strokeStyle = c.borderSoft;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = c.accent;
  ctx.font = serifFont(600, 23);
  ctx.fillText('观神洞察与建议', cardX + 36, y + 48);

  ctx.fillStyle = c.text;
  ctx.font = sansFont(400, 22);
  let cy = wrapText(ctx, aiInsight.spiritObservation || aiInsight.outerMask || '', cardX + 36, y + 92, cardW - 72, 34, 3);
  if (aiInsight.blindSpot) {
    ctx.fillStyle = c.muted;
    ctx.font = sansFont(400, 20);
    wrapText(ctx, `建议：${aiInsight.blindSpot}`, cardX + 36, Math.max(cy + 10, y + 190), cardW - 72, 30, 2);
  }
  y += obsH + 26;

  if (aiInsight.highlights?.length) {
    const picked = aiInsight.highlights.slice(0, 4);
    const gap = 20;
    const tileW = (cardW - gap) / 2;
    const tileH = 148;
    picked.forEach((h, idx) => {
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
      ctx.fillStyle = c.accent;
      ctx.font = serifFont(600, 22);
      ctx.fillText(h.part || '特征', tx + 28, ty + 46);
      ctx.fillStyle = c.text;
      ctx.font = sansFont(400, 20);
      wrapText(ctx, h.insight, tx + 28, ty + 84, tileW - 56, 28, 2);
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = c.muted;
  ctx.font = sansFont(400, 19);
  ctx.fillText('观相 · 基于《麻衣神相》观察体系与现代心理学转译，仅供文化探索参考', width / 2, height - 48);

  return canvas;
}
