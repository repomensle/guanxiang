// OpenAI 通用多模态视觉接口客户端（兼容阿里云百炼千问最新混合模型、OpenAI、OpenRouter、硅基流动及任意兼容代理）

import { buildAnalysisPrompt, parseAiResponse } from './prompt-export.js';

const STORAGE_KEY = 'guanxiang_openai_api_v1';
const LEGACY_STORAGE_KEY = 'guanxiang_qwen_settings_v1';

export const API_PRESETS = {
  'dashscope-cn': {
    label: '阿里云百炼 · 中国内地',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen3.5-plus'
  },
  'dashscope-intl': {
    label: '阿里云百炼 · 国际站',
    baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen3.5-plus'
  },
  openai: {
    label: 'OpenAI 官方',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o'
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'qwen/qwen3.5-plus'
  },
  siliconflow: {
    label: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-VL-72B-Instruct'
  },
  custom: {
    label: '自定义 OpenAI 兼容接口',
    baseUrl: '',
    defaultModel: ''
  }
};

const DEFAULT_BASE_URL = API_PRESETS['dashscope-cn'].baseUrl;
const DEFAULT_MODEL = API_PRESETS['dashscope-cn'].defaultModel;

/**
 * 将用户填写的 Base URL 智能规范化为完整的 /chat/completions 地址
 */
export function resolveChatCompletionsUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return `${DEFAULT_BASE_URL}/chat/completions`;
  }
  const clean = trimmed.replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(clean)) {
    return clean;
  }
  return `${clean}/chat/completions`;
}

function stripCompletionsSuffix(url) {
  return String(url || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/i, '');
}

export function loadApiSettings() {
  const defaults = {
    preset: 'dashscope-cn',
    baseUrl: DEFAULT_BASE_URL,
    model: DEFAULT_MODEL,
    apiKey: ''
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        baseUrl: stripCompletionsSuffix(parsed.baseUrl || defaults.baseUrl),
        model: String(parsed.model || defaults.model).trim(),
        apiKey: String(parsed.apiKey || '').trim()
      };
    }

    // 平滑迁移旧版千问设置，不丢失用户已有 Key
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const legacyPreset =
        legacy.region === 'intl'
          ? 'dashscope-intl'
          : legacy.region === 'custom'
          ? 'custom'
          : 'dashscope-cn';
      const legacyBase =
        legacy.endpoint
          ? stripCompletionsSuffix(legacy.endpoint)
          : API_PRESETS[legacyPreset]?.baseUrl || DEFAULT_BASE_URL;
      const legacyModel =
        legacy.model === 'custom' && legacy.customModel
          ? legacy.customModel
          : legacy.model && legacy.model !== 'custom'
          ? legacy.model
          : DEFAULT_MODEL;
      return {
        preset: legacyPreset,
        baseUrl: legacyBase,
        model: String(legacyModel).trim(),
        apiKey: String(legacy.apiKey || '').trim()
      };
    }
  } catch {
    // 隐私模式或存储受限时返回默认值
  }
  return defaults;
}

export function saveApiSettings(next) {
  const preset = next.preset && API_PRESETS[next.preset] ? next.preset : 'custom';
  const normalized = {
    preset,
    baseUrl: stripCompletionsSuffix(next.baseUrl || API_PRESETS[preset]?.baseUrl || DEFAULT_BASE_URL),
    model: String(next.model || DEFAULT_MODEL).trim() || DEFAULT_MODEL,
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
  return String(settings?.model || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
}

/**
 * 将图片等比压缩为 JPEG data URL（长边 <= 1024px，控制 Token 与带宽）
 */
export function encodeImageForApi(sourceImage, maxEdge = 1024, quality = 0.86) {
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
 * 调用任意 OpenAI 兼容多模态/混合模型完成“观神”深度解读
 */
export async function callVisionApi(sourceImage, summary, settingsInput) {
  const settings = settingsInput || loadApiSettings();
  if (!settings.apiKey) {
    const err = new Error('请先在右上角「设置」中填入 API Key，或直接使用「导出 Gemini 提示词」。');
    err.code = 'MISSING_KEY';
    throw err;
  }

  const endpoint = resolveChatCompletionsUrl(settings.baseUrl);
  const model = getEffectiveModel(settings);
  const dataUrl = encodeImageForApi(sourceImage, 1024, 0.86);
  const prompt = buildAnalysisPrompt(summary, 'api');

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
    const err = new Error('请求接口失败，可能是网络中断或浏览器跨域限制（CORS）。请检查 Base URL，或改用「导出 Gemini 提示词」。');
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
      throw new Error(`接口鉴权失败（${response.status}）：请检查 API Key 是否正确且匹配当前 Base URL。`);
    }
    if (response.status === 404) {
      throw new Error(`接口地址或模型不存在（404）：请核对 Base URL 与模型名「${model}」${detail ? `（${detail}）` : ''}。`);
    }
    if (response.status === 429) {
      throw new Error('接口触发频率或额度限制（429），请稍后再试，或先使用「导出 Gemini 提示词」。');
    }
    throw new Error(`接口返回错误（${response.status}）${detail ? `：${detail}` : ''}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('\n')
    : String(content || '');

  if (!text.trim()) {
    throw new Error('模型返回内容为空，请重试或更换模型。');
  }

  return {
    model,
    provider: 'API 观神',
    ...parseAiResponse(text)
  };
}
