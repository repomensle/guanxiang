// 阿里云百炼通义千问视觉模型（DashScope OpenAI 兼容模式）客户端

import { buildAnalysisPrompt, parseAiResponse } from './prompt-export.js';

const STORAGE_KEY = 'guanxiang_qwen_settings_v1';

export const REGION_ENDPOINTS = {
  cn: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  intl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions'
};

export function loadQwenSettings() {
  const defaults = {
    region: 'cn',
    endpoint: REGION_ENDPOINTS.cn,
    model: 'qwen-vl-plus',
    customModel: '',
    apiKey: ''
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed
    };
  } catch {
    return defaults;
  }
}

export function saveQwenSettings(next) {
  const endpoint =
    next.region === 'custom'
      ? String(next.endpoint || '').trim()
      : REGION_ENDPOINTS[next.region] || REGION_ENDPOINTS.cn;

  const normalized = {
    region: next.region || 'cn',
    endpoint,
    model: next.model || 'qwen-vl-plus',
    customModel: String(next.customModel || '').trim(),
    apiKey: String(next.apiKey || '').trim()
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // 隐私模式或存储受限时忽略持久化报错
  }
  return normalized;
}

export function getEffectiveModel(settings) {
  if (settings.model === 'custom' && settings.customModel) {
    return settings.customModel;
  }
  return settings.model === 'custom' ? 'qwen-vl-plus' : settings.model || 'qwen-vl-plus';
}

export function getEffectiveEndpoint(settings) {
  if (settings.region === 'custom') {
    return settings.endpoint || REGION_ENDPOINTS.cn;
  }
  return REGION_ENDPOINTS[settings.region] || REGION_ENDPOINTS.cn;
}

/**
 * 将图片等比压缩为 JPEG data URL（长边 <= 1024px，控制 Token 与带宽）
 */
export function encodeImageForQwen(sourceImage, maxEdge = 1024, quality = 0.86) {
  const srcW = sourceImage.naturalWidth || sourceImage.width || 1;
  const srcH = sourceImage.naturalHeight || sourceImage.height || 1;
  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#080B12';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(sourceImage, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * 调用千问视觉模型完成“观神”深度解读
 */
export async function callQwenVision(sourceImage, report, settingsInput) {
  const settings = settingsInput || loadQwenSettings();
  if (!settings.apiKey) {
    const err = new Error('请先在右上角「设置」中填入阿里云百炼 API Key，或直接使用免费的「导出给 Gemini」模式。');
    err.code = 'MISSING_KEY';
    throw err;
  }

  const endpoint = getEffectiveEndpoint(settings);
  const model = getEffectiveModel(settings);
  const dataUrl = encodeImageForQwen(sourceImage, 1024, 0.86);
  const prompt = buildAnalysisPrompt(report, 'qwen');

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.65,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: dataUrl } },
              { type: 'text', text: prompt }
            ]
          }
        ]
      })
    });
  } catch {
    const err = new Error('请求千问接口失败，可能是网络中断或浏览器跨域限制（CORS）。可尝试配置代理地址，或改用「导出给 Gemini」零费用模式。');
    err.code = 'NETWORK_ERROR';
    throw err;
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = await response.json();
      detail = errBody?.error?.message || errBody?.message || '';
    } catch {
      detail = '';
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(`千问接口鉴权失败（${response.status}）：请确认 API Key 是否正确及是否匹配当前服务区域（中国内地 / 国际站）。`);
    }
    if (response.status === 429) {
      throw new Error('千问接口触发频率或额度限制（429），请稍后再试，或先使用「导出给 Gemini」模式。');
    }
    throw new Error(`千问接口返回错误（${response.status}）${detail ? `：${detail}` : ''}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((part) => part?.text || '').join('\n')
    : String(content || '');

  if (!text.trim()) {
    throw new Error('千问返回内容为空，请重试或切换模型。');
  }

  return {
    model,
    provider: '千问视觉',
    ...parseAiResponse(text)
  };
}
