// 「观相」主应用控制器（Mobile-First PWA）

import {
  clamp,
  computeFaceMetrics,
  computeThirdsPercentages,
  estimateDefaultCalibration
} from './metrics.js';
import { analyzePhysiognomy } from './physiognomy.js';
import {
  buildLandmarksFromManualAnchors,
  createDefaultManualAnchors,
  detectFaceLandmarks,
  loadAndNormalizeImage
} from './vision.js';
import {
  hitTestManualAnchor,
  hitTestPalaceAnchor,
  hitTestThirdsLine,
  renderAstrolabeCanvas
} from './canvas-overlay.js';
import {
  buildAnalysisPrompt,
  buildDualPanelCanvas,
  canvasToBlob,
  parseAiResponse
} from './prompt-export.js';
import {
  callQwenVision,
  getEffectiveModel,
  loadQwenSettings,
  saveQwenSettings
} from './api-client.js';
import { buildShareCardCanvas } from './card-export.js';

const THEME_STORAGE_KEY = 'guanxiang_theme_v1';

const state = {
  theme: 'dark',
  view: 'upload', // 'upload' | 'loading' | 'calibrate' | 'report'
  image: null,
  imageAspect: 1,
  landmarks: null,
  calibration: null,
  defaultCalibration: null,
  manualMode: false,
  manualAnchors: null,
  report: null,
  aiInsight: null,
  layer: 'thirds',
  selectedPalaceId: null,
  activeDragKey: null,
  calGeom: null,
  reportGeom: null,
  dualBlob: null,
  dualObjectUrl: null,
  cardBlob: null,
  cardObjectUrl: null,
  qwenSettings: loadQwenSettings()
};

const els = {};
let toastTimer = null;

function cacheElements() {
  const ids = [
    'themeColorMeta',
    'brandHomeBtn',
    'themeToggleBtn',
    'themeToggleLabel',
    'settingsOpenBtn',
    'uploadView',
    'loadingView',
    'calibrateView',
    'reportView',
    'dropZone',
    'photoInput',
    'cameraInput',
    'cameraTriggerBtn',
    'loadingTitle',
    'loadingStatus',
    'skipToManualBtn',
    'calibrateCanvas',
    'calibrateHeading',
    'calibrateSubtitle',
    'poseNotice',
    'calUpperVal',
    'calMiddleVal',
    'calLowerVal',
    'calibrateGuideText',
    'toggleManualModeBtn',
    'resetCalibrationBtn',
    'confirmCalibrateBtn',
    'changePhotoFromCalBtn',
    'reportCanvas',
    'layerTabs',
    'focusPalaceName',
    'focusPalaceMetric',
    'focusPalaceText',
    'recalibrateBtn',
    'replacePhotoBtn',
    'archetypeHeading',
    'reportSourceText',
    'verdictCopy',
    'dominantElementsText',
    'wuxingBars',
    'thirdsPatternText',
    'thirdsBarUpper',
    'thirdsBarMiddle',
    'thirdsBarLower',
    'thirdsLegend',
    'aiInsightBlock',
    'aiInsightHeading',
    'aiInsightBody',
    'clearAiInsightBtn',
    'qwenStatusHint',
    'openGeminiExportBtn',
    'importGeminiBtn',
    'runQwenBtn',
    'exportCardBtn',
    'reportDetailTabs',
    'tabContrast',
    'tabPalaces',
    'tabMetrics',
    'contrastStack',
    'palaceList',
    'metricsTable',
    'geminiExportDialog',
    'dualPreviewImg',
    'shareDualImgBtn',
    'copyPromptBtn',
    'promptPreviewText',
    'geminiImportDialog',
    'geminiPasteInput',
    'confirmImportBtn',
    'settingsDialog',
    'settingsForm',
    'qwenRegionSelect',
    'customEndpointGroup',
    'qwenEndpointInput',
    'qwenModelSelect',
    'customModelGroup',
    'qwenCustomModelInput',
    'qwenApiKeyInput',
    'toggleKeyVisibilityBtn',
    'clearQwenKeyBtn',
    'cardPreviewDialog',
    'cardPreviewImg',
    'shareCardBtn',
    'toast'
  ];
  for (const id of ids) {
    els[id] = document.getElementById(id);
  }
}

function showToast(message, duration = 2600) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('show');
  }, duration);
}

function applyTheme(theme) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  els.themeToggleLabel.textContent = state.theme === 'dark' ? '亮色' : '暗色';
  els.themeColorMeta.setAttribute('content', state.theme === 'dark' ? '#080B12' : '#F5F4F0');
  try {
    localStorage.setItem(THEME_STORAGE_KEY, state.theme);
  } catch {
    // 忽略本地存储异常
  }
  rerenderActiveCanvas();
}

function switchView(view) {
  state.view = view;
  els.uploadView.classList.toggle('hidden', view !== 'upload');
  els.loadingView.classList.toggle('hidden', view !== 'loading');
  els.calibrateView.classList.toggle('hidden', view !== 'calibrate');
  els.reportView.classList.toggle('hidden', view !== 'report');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  requestAnimationFrame(() => rerenderActiveCanvas());
}

function rerenderActiveCanvas() {
  if (state.view === 'calibrate' && state.image) {
    state.calGeom = renderAstrolabeCanvas(els.calibrateCanvas, {
      image: state.image,
      landmarks: state.landmarks,
      calibration: state.calibration,
      mode: state.manualMode ? 'manual' : 'calibrate',
      theme: state.theme,
      activeDragKey: state.activeDragKey,
      manualAnchors: state.manualAnchors
    });
  } else if (state.view === 'report' && state.image && state.landmarks) {
    state.reportGeom = renderAstrolabeCanvas(els.reportCanvas, {
      image: state.image,
      landmarks: state.landmarks,
      calibration: state.calibration,
      mode: 'report',
      layer: state.layer,
      theme: state.theme,
      selectedPalaceId: state.selectedPalaceId
    });
  }
}

function updateQwenStatusHint() {
  if (state.qwenSettings.apiKey) {
    const modelName = getEffectiveModel(state.qwenSettings);
    els.qwenStatusHint.textContent = `已配置 · ${modelName}`;
  } else {
    els.qwenStatusHint.textContent = '未配置千问 Key';
  }
}

function populateSettingsForm() {
  const s = state.qwenSettings;
  els.qwenRegionSelect.value = s.region || 'cn';
  els.customEndpointGroup.classList.toggle('hidden', s.region !== 'custom');
  els.qwenEndpointInput.value = s.endpoint || '';

  const knownModels = ['qwen-vl-plus', 'qwen-vl-max', 'qwen2.5-vl-72b-instruct', 'qwen2.5-vl-7b-instruct'];
  if (knownModels.includes(s.model)) {
    els.qwenModelSelect.value = s.model;
  } else {
    els.qwenModelSelect.value = 'custom';
  }
  els.customModelGroup.classList.toggle('hidden', els.qwenModelSelect.value !== 'custom');
  els.qwenCustomModelInput.value = s.customModel || (knownModels.includes(s.model) ? '' : s.model);
  els.qwenApiKeyInput.value = s.apiKey || '';
}

async function handleFileSelected(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('请选择图片文件（JPG、PNG 或 WebP）');
    return;
  }

  state.aiInsight = null;
  state.selectedPalaceId = null;
  state.manualMode = false;
  switchView('loading');
  els.loadingTitle.textContent = '正在准备星盘画布';
  els.loadingStatus.textContent = '本地读取并优化图片分辨率，照片不会上传。';
  els.skipToManualBtn.classList.add('hidden');

  let skipTimer = setTimeout(() => {
    if (state.view === 'loading') {
      els.skipToManualBtn.classList.remove('hidden');
    }
  }, 4200);

  try {
    const normalized = await loadAndNormalizeImage(file, 1440);
    state.image = normalized.image;
    state.imageAspect = normalized.aspect;

    els.loadingTitle.textContent = '正在定位星盘关键点';
    const landmarks = await detectFaceLandmarks(state.image, (status) => {
      if (state.view === 'loading') els.loadingStatus.textContent = status;
    });
    clearTimeout(skipTimer);

    if (state.view !== 'loading') return; // 用户已跳过至手动模式

    state.landmarks = landmarks;
    state.defaultCalibration = estimateDefaultCalibration(landmarks);
    state.calibration = { ...state.defaultCalibration };
    enterCalibrateView(false);
  } catch (err) {
    clearTimeout(skipTimer);
    if (!state.image) {
      showToast(err.message || '图片读取失败');
      switchView('upload');
      return;
    }
    showToast(
      err.code === 'NO_FACE'
        ? err.message
        : '当前网络未能载入本地模型，已为你切换至手动 12 点星盘定位。',
      3800
    );
    enterManualMode();
  } finally {
    els.photoInput.value = '';
    els.cameraInput.value = '';
  }
}

function enterManualMode() {
  state.manualMode = true;
  state.manualAnchors = createDefaultManualAnchors();
  state.landmarks = buildLandmarksFromManualAnchors(state.manualAnchors);
  state.defaultCalibration = estimateDefaultCalibration(state.landmarks);
  state.calibration = { ...state.defaultCalibration };
  enterCalibrateView(true);
}

function enterCalibrateView(isManual) {
  state.manualMode = isManual;
  els.calibrateHeading.textContent = isManual ? '手动星盘 12 点定位' : '校准三停基准线';
  els.calibrateSubtitle.textContent = isManual
    ? '拖动照片上的 12 个金色圆点对齐五官轮廓，完成后即可生成完整星盘报告。'
    : '拖动照片右侧标尺上下微调位置，确认发际线后即可解相。';
  els.calibrateGuideText.textContent = isManual
    ? '可重点对齐发际线、印堂、双外眼角、鼻底、双颧骨与下巴，系统会即时重算三停与五行比例。'
    : '若有刘海遮挡，请将最上方标尺移至真实发际线位置。也可切换为手动 12 点定位。';
  els.toggleManualModeBtn.textContent = isManual ? '返回三停基准线' : '切换手动 12 点定位';

  const metrics = computeFaceMetrics(state.landmarks, state.calibration, state.imageAspect);
  if (metrics.pose.warnings.length > 0 && !isManual) {
    els.poseNotice.textContent = metrics.pose.warnings.join(' ');
    els.poseNotice.classList.remove('hidden');
  } else {
    els.poseNotice.classList.add('hidden');
  }

  updateCalibrateReadout();
  switchView('calibrate');
}

function updateCalibrateReadout() {
  if (!state.calibration) return;
  const thirds = computeThirdsPercentages(state.calibration);
  els.calUpperVal.textContent = `${thirds.upperPct}%`;
  els.calMiddleVal.textContent = `${thirds.middlePct}%`;
  els.calLowerVal.textContent = `${thirds.lowerPct}%`;
}

function getCanvasPointerPos(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}

function bindCalibrateCanvasEvents() {
  const canvas = els.calibrateCanvas;

  canvas.addEventListener('pointerdown', (e) => {
    if (!state.calGeom || !state.image) return;
    const pos = getCanvasPointerPos(canvas, e);
    if (state.manualMode && state.manualAnchors) {
      const hitId = hitTestManualAnchor(pos.x, pos.y, state.manualAnchors, state.calGeom);
      if (hitId) {
        state.activeDragKey = hitId;
        canvas.setPointerCapture(e.pointerId);
        rerenderActiveCanvas();
      }
    } else if (state.calibration) {
      const hitKey = hitTestThirdsLine(pos.y, state.calibration, state.calGeom);
      if (hitKey) {
        state.activeDragKey = hitKey;
        canvas.setPointerCapture(e.pointerId);
        rerenderActiveCanvas();
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.activeDragKey || !state.calGeom) return;
    const pos = getCanvasPointerPos(canvas, e);
    const norm = state.calGeom.fromCanvas(pos.x, pos.y);

    if (state.manualMode && state.manualAnchors) {
      const anchor = state.manualAnchors.find((a) => a.id === state.activeDragKey);
      if (anchor) {
        anchor.x = norm.x;
        anchor.y = norm.y;
        state.landmarks = buildLandmarksFromManualAnchors(state.manualAnchors);
        const hAnchor = state.manualAnchors.find((a) => a.id === 'hairline');
        const bAnchor = state.manualAnchors.find((a) => a.id === 'browCenter');
        const nAnchor = state.manualAnchors.find((a) => a.id === 'noseBase');
        const cAnchor = state.manualAnchors.find((a) => a.id === 'chin');
        state.calibration = {
          hairlineY: clamp(hAnchor.y, 0.02, bAnchor.y - 0.04),
          browY: clamp(bAnchor.y, hAnchor.y + 0.04, nAnchor.y - 0.04),
          noseBaseY: clamp(nAnchor.y, bAnchor.y + 0.04, cAnchor.y - 0.04),
          chinY: clamp(cAnchor.y, nAnchor.y + 0.04, 0.99)
        };
        updateCalibrateReadout();
        rerenderActiveCanvas();
      }
    } else if (state.calibration) {
      const minGap = 0.045;
      const cal = state.calibration;
      if (state.activeDragKey === 'hairlineY') {
        cal.hairlineY = clamp(norm.y, 0.015, cal.browY - minGap);
      } else if (state.activeDragKey === 'browY') {
        cal.browY = clamp(norm.y, cal.hairlineY + minGap, cal.noseBaseY - minGap);
      } else if (state.activeDragKey === 'noseBaseY') {
        cal.noseBaseY = clamp(norm.y, cal.browY + minGap, cal.chinY - minGap);
      } else if (state.activeDragKey === 'chinY') {
        cal.chinY = clamp(norm.y, cal.noseBaseY + minGap, 0.99);
      }
      updateCalibrateReadout();
      rerenderActiveCanvas();
    }
  });

  const endDrag = () => {
    if (!state.activeDragKey) return;
    state.activeDragKey = null;
    rerenderActiveCanvas();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
}

function generateAndShowReport() {
  if (state.manualMode && state.manualAnchors) {
    state.landmarks = buildLandmarksFromManualAnchors(state.manualAnchors);
  }
  const metrics = computeFaceMetrics(state.landmarks, state.calibration, state.imageAspect);
  state.report = analyzePhysiognomy(metrics);
  state.selectedPalaceId = state.report.palaces[0]?.id || null;
  renderReportContent();
  switchView('report');
}

function renderReportContent() {
  const report = state.report;
  if (!report) return;
  const m = report.metrics;
  const ai = state.aiInsight;

  els.archetypeHeading.textContent = ai?.archetype || report.archetypeTitle;
  els.reportSourceText.textContent = ai
    ? `${ai.provider || 'AI'}深度观神`
    : m.source === 'manual'
    ? '手动星盘测绘'
    : '本地测绘';
  els.verdictCopy.textContent = ai?.verdict || report.verdict;
  els.dominantElementsText.textContent = report.elementCombo;

  // 五行分布
  els.wuxingBars.innerHTML = m.wuxing
    .map((w) => {
      const isTop = w.key === m.primaryElement.key;
      return `
        <div class="wx-row ${isTop ? 'is-primary' : ''}">
          <span class="wx-name">${w.label}形</span>
          <div class="wx-track"><div class="wx-fill" style="width:${w.pct}%"></div></div>
          <span class="wx-pct">${w.pct}%</span>
        </div>`;
    })
    .join('');

  // 三停刻度
  const { upperPct, middlePct, lowerPct } = m.thirds;
  els.thirdsPatternText.textContent = report.thirdsInsight.pattern;
  els.thirdsBarUpper.style.width = `${upperPct}%`;
  els.thirdsBarMiddle.style.width = `${middlePct}%`;
  els.thirdsBarLower.style.width = `${lowerPct}%`;
  els.thirdsLegend.innerHTML = `
    <div class="thirds-item">
      <span class="thirds-item-head">上停 ${upperPct}%</span>
      <span class="thirds-item-desc">思辨与洞察</span>
    </div>
    <div class="thirds-item">
      <span class="thirds-item-head">中停 ${middlePct}%</span>
      <span class="thirds-item-desc">意志与行动</span>
    </div>
    <div class="thirds-item">
      <span class="thirds-item-head">下停 ${lowerPct}%</span>
      <span class="thirds-item-desc">情绪与承托</span>
    </div>`;

  // AI 深度观神融合区
  if (ai) {
    els.aiInsightBlock.classList.remove('hidden');
    els.aiInsightHeading.textContent = `${ai.provider || 'AI'}深度观神洞察${ai.model ? ` · ${ai.model}` : ''}`;
    const blocks = [];
    if (ai.spiritObservation) {
      blocks.push(`<p class="ai-paragraph">${escapeHtml(ai.spiritObservation)}</p>`);
    }
    if (ai.outerMask) {
      blocks.push(`
        <div class="ai-subrow">
          <span class="ai-subrow-title">外在社交面具</span>
          <p class="ai-paragraph">${escapeHtml(ai.outerMask)}</p>
        </div>`);
    }
    if (ai.innerSelf) {
      blocks.push(`
        <div class="ai-subrow">
          <span class="ai-subrow-title">隐藏人格底色</span>
          <p class="ai-paragraph">${escapeHtml(ai.innerSelf)}</p>
        </div>`);
    }
    if (ai.blindSpot) {
      blocks.push(`
        <div class="ai-subrow">
          <span class="ai-subrow-title">盲区与相处建议</span>
          <p class="ai-paragraph">${escapeHtml(ai.blindSpot)}</p>
        </div>`);
    }
    if (ai.highlights?.length) {
      blocks.push(`
        <div class="ai-subrow">
          <span class="ai-subrow-title">细节证据锚点</span>
          ${ai.highlights
            .map(
              (h) => `<p class="muted-copy"><strong style="color:var(--text)">${escapeHtml(h.part)}：</strong>${escapeHtml(h.insight)}</p>`
            )
            .join('')}
        </div>`);
    }
    els.aiInsightBody.innerHTML = blocks.join('');
  } else {
    els.aiInsightBlock.classList.add('hidden');
    els.aiInsightBody.innerHTML = '';
  }

  // 表里反差页签
  els.contrastStack.innerHTML = [
    {
      title: `三停重心 · ${report.thirdsInsight.pattern}`,
      body: report.thirdsInsight.summary
    },
    ...report.contrast
  ]
    .map(
      (item) => `
      <article class="contrast-item">
        <h3 class="contrast-title">${escapeHtml(item.title)}</h3>
        <p class="body-copy">${escapeHtml(item.body)}</p>
      </article>`
    )
    .join('');

  // 五官宫位页签
  els.palaceList.innerHTML = report.palaces
    .map(
      (p) => `
      <article class="palace-item ${p.id === state.selectedPalaceId ? 'is-selected' : ''}" data-palace-id="${p.id}" tabindex="0" role="button">
        <div class="palace-head">
          <span class="palace-name">${escapeHtml(p.name)}</span>
          <span class="palace-reading">${escapeHtml(p.state)} · ${escapeHtml(p.metricText)}</span>
        </div>
        <p class="body-copy">${escapeHtml(p.reading)}</p>
        <p class="palace-classic">${escapeHtml(p.classic)}</p>
      </article>`
    )
    .join('');

  els.palaceList.querySelectorAll('.palace-item').forEach((node) => {
    const activate = () => {
      selectPalace(node.dataset.palaceId, false);
    };
    node.addEventListener('click', activate);
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
  });

  // 量化测绘数据页签
  const r = m.ratios;
  const rows = [
    ['三停比例', `${upperPct}% / ${middlePct}% / ${lowerPct}%`, report.thirdsInsight.pattern],
    ['面长颧宽比', r.faceAspect.toFixed(2), r.faceAspect >= 1.28 ? '偏修长' : r.faceAspect <= 1.12 ? '偏圆阔' : '均衡'],
    ['额宽 / 颧宽', r.foreheadRatio.toFixed(2), r.foreheadRatio >= 0.88 ? '上庭开阔' : '线条收敛'],
    ['下颌 / 颧宽', r.jawRatio.toFixed(2), r.jawRatio >= 0.85 ? '骨力支撑强' : r.jawRatio <= 0.75 ? '清秀收拢' : '过渡匀称'],
    ['地阁 / 颧宽', r.chinRatio.toFixed(2), r.chinRatio >= 0.56 ? '下停敦实' : '灵巧收尖'],
    ['印堂 / 眼宽', r.yintangRatio.toFixed(2), r.yintangRatio >= 1.15 ? '开阔舒展' : r.yintangRatio <= 0.92 ? '紧凑专注' : '适中'],
    ['眉眼间距比', r.browEyeRatio.toFixed(2), r.browEyeRatio >= 0.92 ? '克制疏朗' : r.browEyeRatio <= 0.68 ? '直接紧密' : '协调'],
    ['眉势倾角', `${r.browTiltDeg.toFixed(1)}°`, r.browTiltDeg >= 5 ? '上扬' : r.browTiltDeg <= -3 ? '柔和微垂' : '平缓'],
    ['眼裂高宽比', r.eyeOpenness.toFixed(2), r.eyeOpenness >= 0.36 ? '圆润敏锐' : r.eyeOpenness <= 0.27 ? '修长沉静' : '匀衡'],
    ['眼尾仰角', `${r.eyeTiltDeg.toFixed(1)}°`, r.eyeTiltDeg >= 4 ? '略上扬' : r.eyeTiltDeg <= -3 ? '略下垂' : '平和'],
    ['鼻长占比', r.noseLenRatio.toFixed(2), r.noseLenRatio >= 0.33 ? '清直有主见' : '灵动协调'],
    ['鼻翼 / 眼宽', r.noseWingRatio.toFixed(2), r.noseWingRatio >= 1.12 ? '扎实务实' : r.noseWingRatio <= 0.92 ? '秀气内敛' : '匀称'],
    ['口宽 / 颧宽', r.mouthWidthRatio.toFixed(2), r.mouthWidthRatio >= 0.42 ? '外放爽朗' : '内敛含蓄'],
    ['唇厚比', r.lipThickness.toFixed(2), r.lipThickness >= 0.72 ? '丰润重情' : r.lipThickness <= 0.48 ? '利落慎言' : '适中'],
    ['上下唇比', r.lipBalance.toFixed(2), r.lipBalance >= 0.95 ? '偏重给予' : '偏重感受'],
    ['嘴角自然势', r.mouthCornerTilt.toFixed(2), r.mouthCornerTilt >= 0.06 ? '天然微扬' : r.mouthCornerTilt <= -0.05 ? '偏平清冷' : '平静'],
    ['人中占比', r.philtrumRatio.toFixed(2), '相对下停高度'],
    ['左右微差指数', `${m.asymmetry.score} / 100`, m.asymmetry.score >= 34 ? '反差鲜明' : m.asymmetry.score >= 16 ? '自然适度' : '高度一致'],
    ['姿态角 Roll / Yaw', `${m.pose.rollDeg}° / ${m.pose.yawDeg}°`, m.pose.quality === 'optimal' ? '正脸佳' : '已校正参考']
  ];
  els.metricsTable.innerHTML = rows
    .map(
      ([name, val, note]) => `
      <div class="metric-row">
        <span class="metric-row-name">${name}</span>
        <span class="metric-row-val">${val}</span>
        <span class="metric-row-note">${note}</span>
      </div>`
    )
    .join('');

  updateFocusCallout();
  updateQwenStatusHint();
}

function selectPalace(palaceId, switchTab = false) {
  state.selectedPalaceId = palaceId;
  els.palaceList.querySelectorAll('.palace-item').forEach((node) => {
    node.classList.toggle('is-selected', node.dataset.palaceId === palaceId);
  });
  updateFocusCallout();
  if (switchTab) {
    activateDetailTab('palaces');
  }
  rerenderActiveCanvas();
}

function updateFocusCallout() {
  if (!state.report) return;
  const target = state.report.palaces.find((p) => p.id === state.selectedPalaceId) || state.report.palaces[0];
  if (!target) return;
  els.focusPalaceName.textContent = `${target.name} · ${target.state}`;
  els.focusPalaceMetric.textContent = target.metricText;
  els.focusPalaceText.textContent = target.reading;
}

function activateDetailTab(tabName) {
  els.reportDetailTabs.querySelectorAll('.u-tab').forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  els.tabContrast.classList.toggle('hidden', tabName !== 'contrast');
  els.tabPalaces.classList.toggle('hidden', tabName !== 'palaces');
  els.tabMetrics.classList.toggle('hidden', tabName !== 'metrics');
}

function openDialog(dialog) {
  if (!dialog) return;
  document.documentElement.classList.add('dialog-open');
  if (!dialog.open) {
    dialog.showModal();
  }
  const body = dialog.querySelector('.dialog-body');
  if (body) body.scrollTop = 0;
}

function syncDialogScrollLock() {
  const anyOpen = Boolean(document.querySelector('.sheet-dialog[open]'));
  document.documentElement.classList.toggle('dialog-open', anyOpen);
}

async function openGeminiExportDialog() {
  if (!state.report || !state.image) return;
  // 先离屏渲染一张“三停标尺 + 关键锚点”清晰图用于双联右侧
  const tempCanvas = document.createElement('canvas');
  const tempHost = document.createElement('div');
  tempHost.style.position = 'fixed';
  tempHost.style.left = '-9999px';
  tempHost.style.width = '760px';
  tempHost.appendChild(tempCanvas);
  document.body.appendChild(tempHost);
  renderAstrolabeCanvas(tempCanvas, {
    image: state.image,
    landmarks: state.landmarks,
    calibration: state.calibration,
    mode: 'report',
    layer: 'thirds',
    theme: state.theme,
    selectedPalaceId: null
  });
  const dualCanvas = buildDualPanelCanvas(state.image, tempCanvas, state.report, state.theme);
  document.body.removeChild(tempHost);

  if (state.dualObjectUrl) {
    URL.revokeObjectURL(state.dualObjectUrl);
  }
  state.dualBlob = await canvasToBlob(dualCanvas, 'image/png', 0.94);
  state.dualObjectUrl = URL.createObjectURL(state.dualBlob);
  els.dualPreviewImg.src = state.dualObjectUrl;
  els.promptPreviewText.value = buildAnalysisPrompt(state.report, 'gemini');
  openDialog(els.geminiExportDialog);
}

async function shareOrDownloadBlob(blob, filename, title) {
  if (!blob) return;
  const file = new File([blob], filename, { type: blob.type || 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      showToast('已打开系统分享面板');
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast('已开始下载图片');
}

async function handleRunQwen() {
  if (!state.report || !state.image) return;
  if (!state.qwenSettings.apiKey) {
    populateSettingsForm();
    openDialog(els.settingsDialog);
    showToast('请先填入千问 API Key 后保存');
    return;
  }

  const btn = els.runQwenBtn;
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '正在观神深析…';
  try {
    const insight = await callQwenVision(state.image, state.report, state.qwenSettings);
    state.aiInsight = insight;
    renderReportContent();
    showToast('千问视觉深度观神已完成');
    els.aiInsightBlock.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    showToast(err.message || '千问调用失败，可改用免费 Gemini 模式', 4200);
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

async function openShareCardDialog() {
  if (!state.report || !state.image) return;
  const cardCanvas = buildShareCardCanvas({
    sourceImage: state.image,
    report: state.report,
    aiInsight: state.aiInsight,
    theme: state.theme
  });
  if (state.cardObjectUrl) {
    URL.revokeObjectURL(state.cardObjectUrl);
  }
  state.cardBlob = await canvasToBlob(cardCanvas, 'image/png', 0.94);
  state.cardObjectUrl = URL.createObjectURL(state.cardBlob);
  els.cardPreviewImg.src = state.cardObjectUrl;
  openDialog(els.cardPreviewDialog);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function bindEvents() {
  els.themeToggleBtn.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  els.brandHomeBtn.addEventListener('click', () => {
    switchView('upload');
  });

  els.settingsOpenBtn.addEventListener('click', () => {
    populateSettingsForm();
    openDialog(els.settingsDialog);
  });

  // 关闭弹窗通用处理
  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeDialog)?.close();
    });
  });

  // 点击 dialog 背景遮罩关闭 + 同步页面滚动锁
  document.querySelectorAll('.sheet-dialog').forEach((dialog) => {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', syncDialogScrollLock);
  });

  // 文件选择与拍照
  els.photoInput.addEventListener('change', (e) => handleFileSelected(e.target.files?.[0]));
  els.cameraInput.addEventListener('change', (e) => handleFileSelected(e.target.files?.[0]));
  els.cameraTriggerBtn.addEventListener('click', () => els.cameraInput.click());

  // 拖拽上传
  ['dragenter', 'dragover'].forEach((evt) => {
    els.dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropZone.classList.add('drag-over');
    });
  });
  ['dragleave', 'drop'].forEach((evt) => {
    els.dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropZone.classList.remove('drag-over');
    });
  });
  els.dropZone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelected(file);
  });

  els.skipToManualBtn.addEventListener('click', () => {
    if (state.image) enterManualMode();
  });

  // 校准阶段控制
  bindCalibrateCanvasEvents();

  els.toggleManualModeBtn.addEventListener('click', () => {
    if (state.manualMode) {
      if (state.landmarks) {
        enterCalibrateView(false);
      }
    } else {
      enterManualMode();
    }
  });

  els.resetCalibrationBtn.addEventListener('click', () => {
    if (state.manualMode) {
      state.manualAnchors = createDefaultManualAnchors();
      state.landmarks = buildLandmarksFromManualAnchors(state.manualAnchors);
      state.calibration = estimateDefaultCalibration(state.landmarks);
    } else if (state.defaultCalibration) {
      state.calibration = { ...state.defaultCalibration };
    }
    updateCalibrateReadout();
    rerenderActiveCanvas();
    showToast('已恢复默认位置');
  });

  els.confirmCalibrateBtn.addEventListener('click', generateAndShowReport);
  els.changePhotoFromCalBtn.addEventListener('click', () => switchView('upload'));

  // 报告画布图层切换
  els.layerTabs.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.layer = btn.dataset.layer;
      els.layerTabs.querySelectorAll('.seg-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      rerenderActiveCanvas();
    });
  });

  // 报告画布点击宫位锚点联动
  els.reportCanvas.addEventListener('click', (e) => {
    if (!state.reportGeom || !state.landmarks) return;
    if (state.layer === 'clean' || state.layer === 'symmetry') return;
    const pos = getCanvasPointerPos(els.reportCanvas, e);
    const hitId = hitTestPalaceAnchor(pos.x, pos.y, state.landmarks, state.reportGeom);
    if (hitId) {
      selectPalace(hitId, true);
    }
  });

  els.recalibrateBtn.addEventListener('click', () => {
    enterCalibrateView(state.manualMode);
  });
  els.replacePhotoBtn.addEventListener('click', () => switchView('upload'));

  // 报告详情下划线页签
  els.reportDetailTabs.querySelectorAll('.u-tab').forEach((btn) => {
    btn.addEventListener('click', () => activateDetailTab(btn.dataset.tab));
  });

  // AI 与导出交互
  els.openGeminiExportBtn.addEventListener('click', openGeminiExportDialog);
  els.shareDualImgBtn.addEventListener('click', () =>
    shareOrDownloadBlob(state.dualBlob, 'guanxiang-dual-analysis.png', '观相 · 双联观测图')
  );
  els.copyPromptBtn.addEventListener('click', async () => {
    const prompt = els.promptPreviewText.value;
    try {
      await navigator.clipboard.writeText(prompt);
      showToast('已复制深度提示词，直接发给 Gemini 即可');
    } catch {
      els.promptPreviewText.select();
      document.execCommand?.('copy');
      showToast('已复制深度提示词');
    }
  });

  els.importGeminiBtn.addEventListener('click', () => {
    openDialog(els.geminiImportDialog);
  });
  els.confirmImportBtn.addEventListener('click', () => {
    try {
      const parsed = parseAiResponse(els.geminiPasteInput.value);
      state.aiInsight = {
        provider: 'Gemini',
        model: '订阅版',
        ...parsed
      };
      els.geminiImportDialog.close();
      renderReportContent();
      showToast(parsed.structured ? '已融合 Gemini 深度观神结果' : '已按纯文字模式融入 Gemini 解读');
    } catch (err) {
      showToast(err.message);
    }
  });

  els.clearAiInsightBtn.addEventListener('click', () => {
    state.aiInsight = null;
    renderReportContent();
    showToast('已还原为本地星盘测绘结果');
  });

  els.runQwenBtn.addEventListener('click', handleRunQwen);
  els.exportCardBtn.addEventListener('click', openShareCardDialog);
  els.shareCardBtn.addEventListener('click', () =>
    shareOrDownloadBlob(state.cardBlob, 'guanxiang-report-card.png', '观相 · 星盘人格长图')
  );

  // 千问设置表单
  els.qwenRegionSelect.addEventListener('change', () => {
    els.customEndpointGroup.classList.toggle('hidden', els.qwenRegionSelect.value !== 'custom');
  });
  els.qwenModelSelect.addEventListener('change', () => {
    els.customModelGroup.classList.toggle('hidden', els.qwenModelSelect.value !== 'custom');
  });
  els.toggleKeyVisibilityBtn.addEventListener('click', () => {
    const isPwd = els.qwenApiKeyInput.type === 'password';
    els.qwenApiKeyInput.type = isPwd ? 'text' : 'password';
    els.toggleKeyVisibilityBtn.textContent = isPwd ? '隐藏' : '显示';
  });
  els.clearQwenKeyBtn.addEventListener('click', () => {
    els.qwenApiKeyInput.value = '';
    state.qwenSettings = saveQwenSettings({ ...state.qwenSettings, apiKey: '' });
    updateQwenStatusHint();
    showToast('已清除本地 API Key');
  });
  els.settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const region = els.qwenRegionSelect.value;
    const model = els.qwenModelSelect.value;
    if (region === 'custom' && !els.qwenEndpointInput.value.trim()) {
      showToast('请输入自定义代理接口地址');
      return;
    }
    state.qwenSettings = saveQwenSettings({
      region,
      endpoint: els.qwenEndpointInput.value,
      model,
      customModel: els.qwenCustomModelInput.value,
      apiKey: els.qwenApiKeyInput.value
    });
    updateQwenStatusHint();
    els.settingsDialog.close();
    showToast('千问视觉设置已保存到本机');
  });

  // 窗口变化时重绘高清 Canvas
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => rerenderActiveCanvas(), 120);
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // 本地开发或受限环境静默忽略
    });
  }
}

function init() {
  cacheElements();
  let savedTheme = 'dark';
  try {
    savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || 'dark';
  } catch {
    savedTheme = 'dark';
  }
  applyTheme(savedTheme);
  updateQwenStatusHint();
  bindEvents();
  registerServiceWorker();
}

init();
