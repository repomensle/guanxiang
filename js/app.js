// 「观相」主应用控制器（Mobile-First PWA）

import {
  clamp,
  computeFaceMetrics,
  computeThirdsPercentages,
  estimateDefaultCalibration
} from './metrics.js';
import { getDailyOracle, summarizeMeasurements } from './physiognomy.js';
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
  isValidAiPayload,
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
  summary: null,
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
  oracleOffset: 0,
  grabOffsetX: 0,
  grabOffsetY: 0,
  loadSessionId: 0,
  qwenSettings: loadQwenSettings()
};

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Apple 物理工具函数：动量预测 & 橡皮筋阻尼 & 临界阻尼弹簧
function projectMomentum(velocityPxPerSec, decelerationRate = 0.998) {
  return (velocityPxPerSec / 1000) * decelerationRate / (1 - decelerationRate);
}

function rubberband(overshoot, dimension, constant = 0.45) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

function createSpring(initialValue, onUpdate) {
  let value = initialValue;
  let velocity = 0;
  let target = initialValue;
  let rafId = null;
  let lastTs = 0;

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const snap = (next) => {
    stop();
    value = next;
    velocity = 0;
    target = next;
    onUpdate(value);
  };

  const animateTo = (nextTarget, options = {}) => {
    const { damping = 1.0, response = 0.34, initialVelocity = null, onComplete = null } = options;
    if (prefersReducedMotion()) {
      snap(nextTarget);
      onComplete?.();
      return;
    }
    target = nextTarget;
    if (initialVelocity !== null) {
      velocity = initialVelocity;
    }
    const omega = (2 * Math.PI) / Math.max(0.12, response);
    const stiffness = omega * omega;
    const dampingCoeff = 2 * damping * omega;

    const step = (ts) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.032, (ts - lastTs) / 1000);
      lastTs = ts;

      const accel = stiffness * (target - value) - dampingCoeff * velocity;
      velocity += accel * dt;
      value += velocity * dt;
      onUpdate(value);

      if (Math.abs(target - value) < 0.002 && Math.abs(velocity) < 0.01) {
        value = target;
        velocity = 0;
        onUpdate(value);
        rafId = null;
        lastTs = 0;
        onComplete?.();
        return;
      }
      rafId = requestAnimationFrame(step);
    };

    if (rafId === null) {
      lastTs = 0;
      rafId = requestAnimationFrame(step);
    }
  };

  return { snap, animateTo, stop, getValue: () => value, getVelocity: () => velocity };
}

const segSprings = new WeakMap();
const settleSpring = createSpring(0, () => {});
let activeSettleCancel = null;

const els = {};
let toastTimer = null;

function cacheElements() {
  const ids = [
    'siteHeader',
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
    'homeOracleCard',
    'homeOracleLines',
    'homeOracleNote',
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
    'recalibrateBtn',
    'replacePhotoBtn',
    'aiResultSection',
    'aiArchetypeTitle',
    'aiSourceTag',
    'aiVerdictCopy',
    'aiPlainTraits',
    'aiOracleCard',
    'aiOracleSource',
    'aiOracleLines',
    'aiDetailTabs',
    'aiTabInsight',
    'aiTabEvidence',
    'aiInsightBody',
    'aiEvidenceList',
    'clearAiInsightBtn',
    'qwenStatusHint',
    'openGeminiExportBtn',
    'importGeminiBtn',
    'runQwenBtn',
    'exportCardBtn',
    'measureSourceText',
    'dominantElementsText',
    'wuxingBars',
    'thirdsPatternText',
    'thirdsBarUpper',
    'thirdsBarMiddle',
    'thirdsBarLower',
    'thirdsLegend',
    'metricsTable',
    'geminiExportDialog',
    'dualPreviewImg',
    'shareDualImgBtn',
    'copyPromptBtn',
    'promptPreviewText',
    'geminiImportDialog',
    'geminiPasteInput',
    'pasteClipboardBtn',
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

function goHome() {
  state.loadSessionId += 1;
  activeSettleCancel?.();
  activeSettleCancel = null;
  state.activeDragKey = null;
  state.grabOffsetX = 0;
  state.grabOffsetY = 0;

  document.querySelectorAll('.sheet-dialog[open]').forEach((dialog) => {
    dialog.close();
  });
  document.documentElement.classList.remove('dialog-open');

  if (state.view === 'upload') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  switchView('upload');
  window.scrollTo({ top: 0, behavior: 'auto' });
  els.siteHeader.classList.remove('is-scrolled');
}

async function handleFileSelected(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('请选择图片文件（JPG、PNG 或 WebP）');
    return;
  }

  const sessionId = ++state.loadSessionId;
  state.aiInsight = null;
  state.selectedPalaceId = null;
  state.manualMode = false;
  switchView('loading');
  els.loadingTitle.textContent = '正在准备星盘画布';
  els.loadingStatus.textContent = '本地读取并优化图片分辨率，照片不会上传。';
  els.skipToManualBtn.classList.add('hidden');

  let skipTimer = setTimeout(() => {
    if (sessionId === state.loadSessionId && state.view === 'loading') {
      els.skipToManualBtn.classList.remove('hidden');
    }
  }, 4200);

  try {
    const normalized = await loadAndNormalizeImage(file, 1440);
    if (sessionId !== state.loadSessionId) return;
    state.image = normalized.image;
    state.imageAspect = normalized.aspect;

    els.loadingTitle.textContent = '正在定位星盘关键点';
    const landmarks = await detectFaceLandmarks(state.image, (status) => {
      if (sessionId === state.loadSessionId && state.view === 'loading') {
        els.loadingStatus.textContent = status;
      }
    });
    clearTimeout(skipTimer);

    if (sessionId !== state.loadSessionId || state.view !== 'loading') return;

    state.landmarks = landmarks;
    state.defaultCalibration = estimateDefaultCalibration(landmarks);
    state.calibration = { ...state.defaultCalibration };
    enterCalibrateView(false);
  } catch (err) {
    clearTimeout(skipTimer);
    if (sessionId !== state.loadSessionId) return;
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
    ? '可重点对齐发际线、印堂、双外眼角、鼻底、双颧骨与下巴，系统会即时重算三停与几何比例。'
    : '若有刘海遮挡，请将最上方标尺移至真实发际线位置。也可切换为手动 12 点定位。';
  els.toggleManualModeBtn.textContent = isManual ? '返回三停基准线' : '切换手动 12 点定位';

  const metrics = computeFaceMetrics(state.landmarks, state.calibration, state.imageAspect);
  if (isManual) {
    els.poseNotice.textContent = '当前为手动 12 点定位，请先拖动金色圆点对齐五官，再点「生成测绘数据」。';
    els.poseNotice.classList.remove('hidden');
  } else if (metrics.pose.warnings.length > 0) {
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

function formatOracleLinesHtml(lines) {
  if (!lines || !lines.length) return '';
  if (lines.length >= 4) {
    return `<span class="oracle-pair">${escapeHtml(lines[0])}，${escapeHtml(lines[1])}</span><span class="oracle-pair">${escapeHtml(lines[2])}，${escapeHtml(lines[3])}</span>`;
  }
  return lines.map((line) => `<span class="oracle-pair">${escapeHtml(line)}</span>`).join('');
}

function renderHomeOracle(animate = false) {
  const oracle = getDailyOracle(state.oracleOffset);
  if (!animate || prefersReducedMotion()) {
    els.homeOracleLines.innerHTML = formatOracleLinesHtml(oracle.verse);
    els.homeOracleNote.textContent = oracle.note;
    return;
  }
  els.homeOracleLines.classList.add('is-switching');
  setTimeout(() => {
    els.homeOracleLines.innerHTML = formatOracleLinesHtml(oracle.verse);
    els.homeOracleNote.textContent = oracle.note;
    els.homeOracleLines.classList.remove('is-switching');
  }, 150);
}

function updateSegmentedIndicator(container, instant = false) {
  if (!container) return;
  const indicator = container.querySelector('.seg-indicator');
  const buttons = [...container.querySelectorAll('.seg-btn')];
  if (!indicator || !buttons.length) return;
  const activeIdx = Math.max(0, buttons.findIndex((b) => b.classList.contains('active')));
  const pctTarget = activeIdx * 100;

  let spring = segSprings.get(container);
  if (!spring) {
    spring = createSpring(pctTarget, (val) => {
      indicator.style.transform = `translate3d(${val}%, 0, 0)`;
    });
    segSprings.set(container, spring);
  }
  if (instant) {
    spring.snap(pctTarget);
  } else {
    spring.animateTo(pctTarget, { damping: 0.92, response: 0.32 });
  }
}

function bindSheetDragDismiss(dialog) {
  const grabber = dialog.querySelector('.sheet-grabber-wrap');
  const header = dialog.querySelector('.dialog-header');
  const handles = [grabber, header].filter(Boolean);
  if (!handles.length) return;

  let dragging = false;
  let startY = 0;
  let currentY = 0;
  let history = [];
  const spring = createSpring(0, (y) => {
    dialog.style.transform = `translate3d(0, ${y}px, 0)`;
  });

  const onStart = (e) => {
    if (window.innerWidth > 480) return;
    if (e.target.closest('button')) return;
    dragging = true;
    spring.stop();
    startY = e.clientY - currentY;
    history = [{ y: e.clientY, t: performance.now() }];
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onMove = (e) => {
    if (!dragging) return;
    const rawDelta = e.clientY - startY;
    const sheetH = dialog.getBoundingClientRect().height || 400;
    currentY = rawDelta >= 0 ? rawDelta : -rubberband(-rawDelta, sheetH * 0.4, 0.35);
    dialog.style.transform = `translate3d(0, ${currentY}px, 0)`;

    const now = performance.now();
    history.push({ y: e.clientY, t: now });
    if (history.length > 5) history.shift();
  };

  const onEnd = () => {
    if (!dragging) return;
    dragging = false;
    let vy = 0;
    if (history.length >= 2) {
      const first = history[0];
      const last = history[history.length - 1];
      const dt = Math.max(0.016, (last.t - first.t) / 1000);
      vy = (last.y - first.y) / dt;
    }
    const projected = currentY + projectMomentum(vy, 0.996);
    const sheetH = dialog.getBoundingClientRect().height || 420;
    if (projected > sheetH * 0.36 || (vy > 680 && currentY > 24)) {
      spring.animateTo(sheetH + 40, {
        damping: 1.0,
        response: 0.28,
        initialVelocity: vy,
        onComplete: () => {
          currentY = 0;
          dialog.style.transform = '';
          dialog.close();
        }
      });
    } else {
      spring.animateTo(0, {
        damping: 0.88,
        response: 0.34,
        initialVelocity: vy,
        onComplete: () => {
          currentY = 0;
        }
      });
    }
  };

  for (const h of handles) {
    h.addEventListener('pointerdown', onStart);
    h.addEventListener('pointermove', onMove);
    h.addEventListener('pointerup', onEnd);
    h.addEventListener('pointercancel', onEnd);
  }
  dialog.addEventListener('close', () => {
    spring.snap(0);
    currentY = 0;
    dialog.style.transform = '';
  });
}

function bindCalibrateCanvasEvents() {
  const canvas = els.calibrateCanvas;

  canvas.addEventListener('pointerdown', (e) => {
    if (!state.calGeom || !state.image) return;
    activeSettleCancel?.();
    activeSettleCancel = null;
    const pos = getCanvasPointerPos(canvas, e);

    if (state.manualMode && state.manualAnchors) {
      const hitId = hitTestManualAnchor(pos.x, pos.y, state.manualAnchors, state.calGeom);
      if (hitId) {
        const anchor = state.manualAnchors.find((a) => a.id === hitId);
        const pt = state.calGeom.toCanvas(anchor);
        state.grabOffsetX = pos.x - pt.x;
        state.grabOffsetY = pos.y - pt.y;
        state.activeDragKey = hitId;
        canvas.setPointerCapture(e.pointerId);
        rerenderActiveCanvas();
      }
    } else if (state.calibration) {
      const hitKey = hitTestThirdsLine(pos.y, state.calibration, state.calGeom);
      if (hitKey) {
        const lineY = state.calGeom.offsetY + state.calibration[hitKey] * state.calGeom.drawH;
        state.grabOffsetY = pos.y - lineY;
        state.activeDragKey = hitKey;
        canvas.setPointerCapture(e.pointerId);
        rerenderActiveCanvas();
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.activeDragKey || !state.calGeom) return;
    const pos = getCanvasPointerPos(canvas, e);
    const adjX = pos.x - state.grabOffsetX;
    const adjY = pos.y - state.grabOffsetY;
    const rawNorm = {
      x: (adjX - state.calGeom.offsetX) / state.calGeom.drawW,
      y: (adjY - state.calGeom.offsetY) / state.calGeom.drawH
    };

    if (state.manualMode && state.manualAnchors) {
      const anchor = state.manualAnchors.find((a) => a.id === state.activeDragKey);
      if (anchor) {
        const bx = clamp(rawNorm.x, 0.02, 0.98);
        const by = clamp(rawNorm.y, 0.02, 0.98);
        anchor.x = rawNorm.x === bx ? bx : bx + rubberband(rawNorm.x - bx, 0.14, 0.45);
        anchor.y = rawNorm.y === by ? by : by + rubberband(rawNorm.y - by, 0.14, 0.45);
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
      let minB = 0.015;
      let maxB = 0.99;
      if (state.activeDragKey === 'hairlineY') {
        maxB = cal.browY - minGap;
      } else if (state.activeDragKey === 'browY') {
        minB = cal.hairlineY + minGap;
        maxB = cal.noseBaseY - minGap;
      } else if (state.activeDragKey === 'noseBaseY') {
        minB = cal.browY + minGap;
        maxB = cal.chinY - minGap;
      } else if (state.activeDragKey === 'chinY') {
        minB = cal.noseBaseY + minGap;
      }
      const clampedY = clamp(rawNorm.y, minB, maxB);
      cal[state.activeDragKey] =
        rawNorm.y === clampedY
          ? clampedY
          : clampedY + rubberband(rawNorm.y - clampedY, 0.12, 0.42);
      updateCalibrateReadout();
      rerenderActiveCanvas();
    }
  });

  const endDrag = () => {
    if (!state.activeDragKey) return;
    const key = state.activeDragKey;
    state.activeDragKey = null;
    state.grabOffsetX = 0;
    state.grabOffsetY = 0;

    // 超出边界时用临界阻尼弹簧回弹到合法区间
    if (!state.manualMode && state.calibration) {
      const minGap = 0.045;
      const cal = state.calibration;
      let minB = 0.015;
      let maxB = 0.99;
      if (key === 'hairlineY') maxB = cal.browY - minGap;
      else if (key === 'browY') { minB = cal.hairlineY + minGap; maxB = cal.noseBaseY - minGap; }
      else if (key === 'noseBaseY') { minB = cal.browY + minGap; maxB = cal.chinY - minGap; }
      else if (key === 'chinY') minB = cal.noseBaseY + minGap;
      const cur = cal[key];
      const target = clamp(cur, minB, maxB);
      if (Math.abs(cur - target) > 0.001) {
        let live = cur;
        const s = createSpring(live, (v) => {
          cal[key] = v;
          updateCalibrateReadout();
          rerenderActiveCanvas();
        });
        activeSettleCancel = () => s.stop();
        s.animateTo(target, { damping: 1.0, response: 0.3 });
        return;
      }
    }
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
  state.summary = summarizeMeasurements(metrics);
  state.selectedPalaceId = null;
  renderReportContent();
  switchView('report');
}

function renderReportContent() {
  const summary = state.summary;
  if (!summary) return;
  const m = summary.metrics;
  const ai = state.aiInsight;

  // 客观测绘区
  els.measureSourceText.textContent = m.source === 'manual' ? '手动 12 点测绘' : '478 点自动测绘';
  els.dominantElementsText.textContent = summary.elementCombo;

  const { upperPct, middlePct, lowerPct } = m.thirds;
  els.thirdsPatternText.textContent = summary.thirdsPattern;
  els.thirdsBarUpper.style.width = `${upperPct}%`;
  els.thirdsBarMiddle.style.width = `${middlePct}%`;
  els.thirdsBarLower.style.width = `${lowerPct}%`;
  els.thirdsLegend.innerHTML = `
    <div class="thirds-item">
      <span class="thirds-item-head">上停 ${upperPct}%</span>
      <span class="thirds-item-desc">发际至眉心</span>
    </div>
    <div class="thirds-item">
      <span class="thirds-item-head">中停 ${middlePct}%</span>
      <span class="thirds-item-desc">眉心至鼻底</span>
    </div>
    <div class="thirds-item">
      <span class="thirds-item-head">下停 ${lowerPct}%</span>
      <span class="thirds-item-desc">鼻底至下巴</span>
    </div>`;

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

  els.metricsTable.innerHTML = summary.items
    .map(
      (it) => `
      <div class="metric-row ${it.group === state.selectedPalaceId ? 'is-highlighted' : ''}" data-group="${it.group}">
        <span class="metric-row-name">${escapeHtml(it.name)}</span>
        <span class="metric-row-val">${escapeHtml(it.value)}</span>
        <span class="metric-row-note">${escapeHtml(it.shape)}</span>
      </div>`
    )
    .join('');

  // AI 深度解相区（按需展示）
  if (ai) {
    els.aiResultSection.classList.remove('hidden');
    els.aiArchetypeTitle.textContent = ai.archetype || `${ai.provider || 'AI'}深度观神`;
    els.aiSourceTag.textContent = `${ai.provider || 'AI'}${ai.model ? ` · ${ai.model}` : ''}`;
    els.aiVerdictCopy.textContent = ai.verdict || '';
    els.aiVerdictCopy.classList.toggle('hidden', !ai.verdict);

    if (ai.plainTraits?.length) {
      const labels = ['性格底色', '藏在背后', '处事节奏'];
      els.aiPlainTraits.innerHTML = ai.plainTraits
        .slice(0, 3)
        .map(
          (txt, idx) => `
          <div class="plain-row">
            <span class="plain-label">${labels[idx] || '要点'}</span>
            <p class="plain-text">${escapeHtml(txt)}</p>
          </div>`
        )
        .join('');
      els.aiPlainTraits.classList.remove('hidden');
    } else {
      els.aiPlainTraits.classList.add('hidden');
      els.aiPlainTraits.innerHTML = '';
    }

    if (ai.oracleVerse?.length >= 4) {
      els.aiOracleSource.textContent = `${ai.provider || 'AI'}依神定谶`;
      els.aiOracleLines.innerHTML = formatOracleLinesHtml(ai.oracleVerse);
      els.aiOracleCard.classList.remove('hidden');
    } else {
      els.aiOracleCard.classList.add('hidden');
      els.aiOracleLines.innerHTML = '';
    }

    const insightBlocks = [];
    if (ai.spiritObservation) {
      insightBlocks.push(`<p class="ai-paragraph">${escapeHtml(ai.spiritObservation)}</p>`);
    }
    if (ai.outerMask) {
      insightBlocks.push(`
        <div class="ai-subrow">
          <span class="ai-subrow-title">外在社交呈象</span>
          <p class="ai-paragraph">${escapeHtml(ai.outerMask)}</p>
        </div>`);
    }
    if (ai.innerSelf) {
      insightBlocks.push(`
        <div class="ai-subrow">
          <span class="ai-subrow-title">隐藏人格底色</span>
          <p class="ai-paragraph">${escapeHtml(ai.innerSelf)}</p>
        </div>`);
    }
    if (ai.blindSpot) {
      insightBlocks.push(`
        <div class="ai-subrow">
          <span class="ai-subrow-title">建设性建议与盲区提醒</span>
          <p class="ai-paragraph">${escapeHtml(ai.blindSpot)}</p>
        </div>`);
    }
    els.aiInsightBody.innerHTML = insightBlocks.join('');

    if (ai.highlights?.length) {
      els.aiEvidenceList.innerHTML = ai.highlights
        .map(
          (h) => `
          <div class="evidence-item">
            <span class="evidence-part">${escapeHtml(h.part)}</span>
            <p class="body-copy">${escapeHtml(h.insight)}</p>
          </div>`
        )
        .join('');
    } else {
      els.aiEvidenceList.innerHTML = '<p class="muted-copy">本次回复未包含分部位证据摘要。</p>';
    }
  } else {
    els.aiResultSection.classList.add('hidden');
    els.aiInsightBody.innerHTML = '';
    els.aiEvidenceList.innerHTML = '';
  }

  updateQwenStatusHint();
  requestAnimationFrame(() => {
    updateSegmentedIndicator(els.layerTabs, true);
    if (ai) updateSegmentedIndicator(els.aiDetailTabs, true);
  });
}

function selectPalace(palaceId) {
  state.selectedPalaceId = palaceId;
  els.metricsTable.querySelectorAll('.metric-row').forEach((row) => {
    row.classList.toggle('is-highlighted', row.dataset.group === palaceId);
  });
  const firstMatch = els.metricsTable.querySelector(`.metric-row[data-group="${palaceId}"]`);
  if (firstMatch && window.innerWidth < 900) {
    firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  rerenderActiveCanvas();
}

function activateAiDetailTab(tabName) {
  els.aiDetailTabs.querySelectorAll('.seg-btn').forEach((btn) => {
    const active = btn.dataset.aiTab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  updateSegmentedIndicator(els.aiDetailTabs, false);
  els.aiTabInsight.classList.toggle('hidden', tabName !== 'insight');
  els.aiTabEvidence.classList.toggle('hidden', tabName !== 'evidence');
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
  if (!state.summary || !state.image) return;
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
  const dualCanvas = buildDualPanelCanvas(state.image, tempCanvas, state.summary, state.theme);
  document.body.removeChild(tempHost);

  if (state.dualObjectUrl) {
    URL.revokeObjectURL(state.dualObjectUrl);
  }
  state.dualBlob = await canvasToBlob(dualCanvas, 'image/png', 0.94);
  state.dualObjectUrl = URL.createObjectURL(state.dualBlob);
  els.dualPreviewImg.src = state.dualObjectUrl;
  els.promptPreviewText.value = buildAnalysisPrompt(state.summary, 'gemini');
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
  if (!state.summary || !state.image) return;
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
    const insight = await callQwenVision(state.image, state.summary, state.qwenSettings);
    state.aiInsight = insight;
    renderReportContent();
    showToast('千问视觉深度观神已完成');
    els.aiResultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    showToast(err.message || '千问调用失败，可改用导出 Gemini 提示词', 4200);
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

async function openShareCardDialog() {
  if (!state.summary || !state.image) return;
  const cardCanvas = buildShareCardCanvas({
    sourceImage: state.image,
    summary: state.summary,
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

  els.brandHomeBtn.addEventListener('click', goHome);

  els.settingsOpenBtn.addEventListener('click', () => {
    populateSettingsForm();
    openDialog(els.settingsDialog);
  });

  // 关闭弹窗通用处理（主动收起键盘）
  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.activeElement?.blur?.();
      document.getElementById(btn.dataset.closeDialog)?.close();
    });
  });

  // 点击 dialog 背景遮罩关闭 + 同步页面滚动锁 + 手机下拉关闭
  document.querySelectorAll('.sheet-dialog').forEach((dialog) => {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        document.activeElement?.blur?.();
        dialog.close();
      }
    });
    dialog.addEventListener('close', () => {
      document.activeElement?.blur?.();
      syncDialogScrollLock();
    });
    bindSheetDragDismiss(dialog);
  });

  // 首页「今日相谶」轻触换签
  const nextHomeOracle = () => {
    state.oracleOffset += 1;
    renderHomeOracle(true);
  };
  els.homeOracleCard.addEventListener('click', nextHomeOracle);
  els.homeOracleCard.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      nextHomeOracle();
    }
  });

  // 滚动时柔和呈现头部磨砂分隔线
  const updateHeaderScroll = () => {
    els.siteHeader.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  window.addEventListener('scroll', updateHeaderScroll, { passive: true });
  updateHeaderScroll();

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
      updateSegmentedIndicator(els.layerTabs, false);
      rerenderActiveCanvas();
    });
  });

  // 报告画布点击宫位锚点联动高亮对应实测行
  els.reportCanvas.addEventListener('click', (e) => {
    if (!state.reportGeom || !state.landmarks) return;
    if (state.layer === 'clean' || state.layer === 'symmetry') return;
    const pos = getCanvasPointerPos(els.reportCanvas, e);
    const hitId = hitTestPalaceAnchor(pos.x, pos.y, state.landmarks, state.reportGeom);
    if (hitId) {
      selectPalace(hitId);
    }
  });

  els.recalibrateBtn.addEventListener('click', () => {
    enterCalibrateView(state.manualMode);
  });
  els.replacePhotoBtn.addEventListener('click', () => switchView('upload'));

  // AI 深度解相分段页签
  els.aiDetailTabs.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => activateAiDetailTab(btn.dataset.aiTab));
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

  const applyGeminiParsed = (parsed, toastMsg) => {
    state.aiInsight = {
      provider: 'Gemini',
      model: '订阅版',
      ...parsed
    };
    document.activeElement?.blur?.();
    if (els.geminiImportDialog.open) {
      els.geminiImportDialog.close();
    }
    renderReportContent();
    showToast(toastMsg);
    requestAnimationFrame(() => {
      els.aiResultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // 一键剪贴板极速回填（识别到观相 JSON 直接跳过弹窗与键盘）
  els.importGeminiBtn.addEventListener('click', async () => {
    if (navigator.clipboard?.readText) {
      try {
        const clipText = (await navigator.clipboard.readText()).trim();
        if (clipText) {
          const parsed = parseAiResponse(clipText);
          if (isValidAiPayload(parsed)) {
            applyGeminiParsed(parsed, '已自动读取剪贴板 JSON 并更新星盘');
            return;
          }
          // 剪贴板有较长纯文字时预填到弹窗方便用户确认
          if (clipText.length >= 24) {
            els.geminiPasteInput.value = clipText;
          }
        }
      } catch {
        // 权限拒绝或浏览器不支持时静默回退到弹窗
      }
    }
    openDialog(els.geminiImportDialog);
  });

  // 弹窗内一键粘贴按钮
  els.pasteClipboardBtn.addEventListener('click', async () => {
    if (!navigator.clipboard?.readText) {
      els.geminiPasteInput.focus();
      showToast('当前浏览器不支持自动读取，请长按输入框粘贴');
      return;
    }
    try {
      const clipText = (await navigator.clipboard.readText()).trim();
      if (!clipText) {
        showToast('剪贴板为空，请先复制 Gemini 的回复');
        return;
      }
      els.geminiPasteInput.value = clipText;
      const parsed = parseAiResponse(clipText);
      if (isValidAiPayload(parsed)) {
        showToast('已粘贴合法 JSON，点击「融合并更新星盘」即可');
      } else {
        showToast('已粘贴内容，点击「融合并更新星盘」即可');
      }
    } catch {
      els.geminiPasteInput.focus();
      showToast('请允许剪贴板读取，或长按输入框粘贴');
    }
  });

  els.geminiPasteInput.addEventListener('paste', () => {
    setTimeout(() => {
      const val = els.geminiPasteInput.value.trim();
      if (!val) return;
      try {
        if (isValidAiPayload(parseAiResponse(val))) {
          showToast('已识别到观相 JSON');
        }
      } catch {
        // 忽略粘贴瞬间的空文本异常
      }
    }, 30);
  });

  els.confirmImportBtn.addEventListener('click', () => {
    try {
      const parsed = parseAiResponse(els.geminiPasteInput.value);
      applyGeminiParsed(
        parsed,
        parsed.structured ? '已融合 Gemini 深度观神结果' : '已按纯文字模式融入 Gemini 解读'
      );
    } catch (err) {
      showToast(err.message);
    }
  });

  els.clearAiInsightBtn.addEventListener('click', () => {
    state.aiInsight = null;
    renderReportContent();
    showToast('已清除 AI 解读');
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
  renderHomeOracle(false);
  updateQwenStatusHint();
  bindEvents();
  registerServiceWorker();
}

init();
