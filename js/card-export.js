// 高分辨率竖版星盘人格分享长图生成器（1080 x 1720 PNG）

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
  const height = 1720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const isDark = theme !== 'light';
  const c = isDark
    ? {
        bg: '#080B12',
        surface: '#101522',
        track: '#192136',
        border: 'rgba(214, 185, 134, 0.24)',
        text: '#F1F3F8',
        muted: '#98A3B8',
        accent: '#D6B986',
        silver: '#8FA3C0',
        tertiary: '#6C7E99'
      }
    : {
        bg: '#F5F4F0',
        surface: '#FFFFFF',
        track: '#E8E5DC',
        border: 'rgba(20, 26, 38, 0.14)',
        text: '#141821',
        muted: '#586276',
        accent: '#8E6E3B',
        silver: '#4A5873',
        tertiary: '#7A8699'
      };

  // 背景与星盘装饰轨
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(width / 2, 340, 270, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([4, 12]);
  ctx.beginPath();
  ctx.arc(width / 2, 340, 224, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 顶部品牌字
  ctx.fillStyle = c.accent;
  ctx.font = '600 34px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('观相', width / 2, 86);

  // 圆形星盘头像
  const avatarR = 176;
  const avatarCy = 340;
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
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 主原型标题与总批
  const titleText = aiInsight?.archetype || report.archetypeTitle;
  const verdictText = aiInsight?.verdict || report.verdict;
  ctx.fillStyle = c.text;
  ctx.font = '600 54px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.fillText(titleText, width / 2, 616);

  ctx.fillStyle = c.accent;
  ctx.font = '500 24px "PingFang SC", "SF Pro Display", sans-serif';
  const sourceLabel = aiInsight ? `${report.elementCombo} · ${aiInsight.provider || 'AI'}深度观神` : `${report.elementCombo} · 本地星盘测绘`;
  ctx.fillText(sourceLabel, width / 2, 666);

  ctx.textAlign = 'left';
  ctx.fillStyle = c.text;
  ctx.font = '400 28px "PingFang SC", "SF Pro Display", sans-serif';
  let curY = wrapText(ctx, verdictText, 96, 738, width - 192, 46, 3);

  // 数据卡片：五行与三停
  const cardX = 72;
  const cardW = width - 144;
  const statsY = Math.max(888, curY + 28);
  const statsH = 310;
  ctx.fillStyle = c.surface;
  roundRect(ctx, cardX, statsY, cardW, statsH, 26);
  ctx.fill();
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = c.text;
  ctx.font = '600 26px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.fillText('五行面型权重', cardX + 40, statsY + 54);

  const wx = report.metrics.wuxing;
  const barStartX = cardX + 104;
  const barMaxW = cardW - 220;
  wx.forEach((item, idx) => {
    const ry = statsY + 102 + idx * 36;
    const isTop = item.key === report.metrics.primaryElement.key;
    ctx.fillStyle = isTop ? c.accent : c.muted;
    ctx.font = '500 22px "PingFang SC", "SF Pro Display", sans-serif';
    ctx.fillText(item.label, cardX + 40, ry);

    ctx.fillStyle = c.track;
    roundRect(ctx, barStartX, ry - 14, barMaxW, 12, 6);
    ctx.fill();

    ctx.fillStyle = isTop ? c.accent : c.silver;
    roundRect(ctx, barStartX, ry - 14, Math.max(12, (barMaxW * item.pct) / 100), 12, 6);
    ctx.fill();

    ctx.textAlign = 'right';
    ctx.fillStyle = isTop ? c.accent : c.text;
    ctx.fillText(`${item.pct}%`, cardX + cardW - 40, ry);
    ctx.textAlign = 'left';
  });

  // 三停刻度条
  const tY = statsY + statsH + 34;
  const tH = 148;
  ctx.fillStyle = c.surface;
  roundRect(ctx, cardX, tY, cardW, tH, 26);
  ctx.fill();
  ctx.strokeStyle = c.border;
  ctx.stroke();

  const { upperPct, middlePct, lowerPct } = report.metrics.thirds;
  ctx.fillStyle = c.text;
  ctx.font = '600 26px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.fillText(`三停比例 · ${report.thirdsInsight.pattern}`, cardX + 40, tY + 52);

  const trackW = cardW - 80;
  const uW = (trackW * upperPct) / 100;
  const mW = (trackW * middlePct) / 100;
  const lW = trackW - uW - mW;

  ctx.fillStyle = c.accent;
  ctx.fillRect(cardX + 40, tY + 76, uW - 3, 14);
  ctx.fillStyle = c.silver;
  ctx.fillRect(cardX + 40 + uW, tY + 76, mW - 3, 14);
  ctx.fillStyle = c.tertiary;
  ctx.fillRect(cardX + 40 + uW + mW, tY + 76, lW, 14);

  ctx.fillStyle = c.muted;
  ctx.font = '500 22px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.fillText(`上停思维 ${upperPct}%`, cardX + 40, tY + 122);
  ctx.textAlign = 'center';
  ctx.fillText(`中停行动 ${middlePct}%`, width / 2, tY + 122);
  ctx.textAlign = 'right';
  ctx.fillText(`下停承托 ${lowerPct}%`, cardX + cardW - 40, tY + 122);
  ctx.textAlign = 'left';

  // 表里反差摘要
  const cY = tY + tH + 34;
  const cH = 216;
  ctx.fillStyle = c.surface;
  roundRect(ctx, cardX, cY, cardW, cH, 26);
  ctx.fill();
  ctx.strokeStyle = c.border;
  ctx.stroke();

  const insightHeading = aiInsight?.spiritObservation ? '观神与隐性人格' : '表里反差洞察';
  const insightBody =
    aiInsight?.spiritObservation || aiInsight?.innerSelf || report.contrast[0]?.body || '';

  ctx.fillStyle = c.accent;
  ctx.font = '600 24px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.fillText(insightHeading, cardX + 40, cY + 52);

  ctx.fillStyle = c.text;
  ctx.font = '400 24px "PingFang SC", "SF Pro Display", sans-serif';
  wrapText(ctx, insightBody, cardX + 40, cY + 98, cardW - 80, 39, 3);

  // 底部说明
  ctx.textAlign = 'center';
  ctx.fillStyle = c.muted;
  ctx.font = '400 20px "PingFang SC", "SF Pro Display", sans-serif';
  ctx.fillText('观相 · 基于《麻衣神相》观察体系与现代性格心理学转译，仅供文化探索与趣味参考', width / 2, height - 56);

  return canvas;
}
