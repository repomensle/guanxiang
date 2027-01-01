// MediaPipe Face Landmarker 本地检测 + 手动 12 点星盘定位兜底

import { clamp, extractSemanticLandmarks } from './metrics.js';

const VISION_CDNS = [
  {
    name: 'jsDelivr',
    bundleUrl: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs',
    wasmBase: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
  },
  {
    name: 'unpkg',
    bundleUrl: 'https://unpkg.com/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs',
    wasmBase: 'https://unpkg.com/@mediapipe/tasks-vision@0.10.18/wasm'
  }
];

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let landmarkerPromise = null;

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label}超时`)), ms);
    })
  ]);
}

/**
 * 将手机拍摄的超大图片等比缩放归一化（长边 <= 1440px）并修正方向
 */
export async function loadAndNormalizeImage(file, maxEdge = 1440) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法读取该图片文件，请更换 JPG 或 PNG 格式重试。'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    const normalizedUrl = canvas.toDataURL('image/jpeg', 0.92);
    const finalImg = await new Promise((resolve, reject) => {
      const out = new Image();
      out.onload = () => resolve(out);
      out.onerror = () => reject(new Error('图片归一化失败'));
      out.src = normalizedUrl;
    });

    return {
      image: finalImg,
      width: w,
      height: h,
      aspect: w / h
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function getLandmarker(onStatus) {
  if (landmarkerPromise) return landmarkerPromise;

  landmarkerPromise = (async () => {
    let lastError = null;
    for (const cdn of VISION_CDNS) {
      try {
        onStatus?.(`正在加载视觉测绘组件（${cdn.name}）…`);
        const visionMod = await withTimeout(import(cdn.bundleUrl), 10000, '加载视觉模块');
        const fileset = await withTimeout(
          visionMod.FilesetResolver.forVisionTasks(cdn.wasmBase),
          12000,
          '加载 WASM 运行时'
        );
        onStatus?.('正在载入 478 点人脸星盘模型…');
        const detector = await withTimeout(
          visionMod.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: MODEL_URL,
              delegate: 'CPU'
            },
            runningMode: 'IMAGE',
            numFaces: 1,
            outputFaceBlendshapes: false,
            outputFacialTransformationMatrixes: false
          }),
          15000,
          '载入人脸模型'
        );
        return detector;
      } catch (err) {
        lastError = err;
      }
    }
    landmarkerPromise = null;
    throw lastError || new Error('未能加载人脸识别模型');
  })();

  return landmarkerPromise;
}

/**
 * 执行本地人脸关键点识别
 */
export async function detectFaceLandmarks(imageElement, onStatus) {
  const detector = await getLandmarker(onStatus);
  onStatus?.('正在测绘面部 478 个星盘坐标…');
  const result = detector.detect(imageElement);
  const faces = result?.faceLandmarks || [];
  if (!faces.length) {
    const err = new Error('未在照片中检测到清晰正脸。你可以更换更明亮的正脸照，或直接进入「手动星盘定位」。');
    err.code = 'NO_FACE';
    throw err;
  }
  return extractSemanticLandmarks(faces[0]);
}

/**
 * 手动 12 点兜底默认值（居中正脸参考模板）
 */
export function createDefaultManualAnchors() {
  return [
    { id: 'hairline', label: '发际线', x: 0.5, y: 0.2 },
    { id: 'browCenter', label: '印堂', x: 0.5, y: 0.36 },
    { id: 'leftBrowPeak', label: '左眉峰', x: 0.38, y: 0.34 },
    { id: 'rightBrowPeak', label: '右眉峰', x: 0.62, y: 0.34 },
    { id: 'leftEyeOuter', label: '左外眼角', x: 0.32, y: 0.42 },
    { id: 'rightEyeOuter', label: '右外眼角', x: 0.68, y: 0.42 },
    { id: 'cheekLeft', label: '左颧骨', x: 0.25, y: 0.5 },
    { id: 'cheekRight', label: '右颧骨', x: 0.75, y: 0.5 },
    { id: 'noseBase', label: '鼻底', x: 0.5, y: 0.58 },
    { id: 'mouthLeft', label: '左嘴角', x: 0.41, y: 0.69 },
    { id: 'mouthRight', label: '右嘴角', x: 0.59, y: 0.69 },
    { id: 'chin', label: '下巴', x: 0.5, y: 0.82 }
  ];
}

/**
 * 由手动 12 个锚点插值生成与 MediaPipe 完全一致的语义点位对象
 */
export function buildLandmarksFromManualAnchors(anchors) {
  const byId = {};
  for (const a of anchors) {
    byId[a.id] = { x: clamp(a.x, 0.02, 0.98), y: clamp(a.y, 0.02, 0.98), z: 0 };
  }

  const faceW = Math.max(0.14, byId.cheekRight.x - byId.cheekLeft.x);
  const faceH = Math.max(0.2, byId.chin.y - byId.hairline.y);
  const cx = byId.browCenter.x;
  const eyeY = (byId.leftEyeOuter.y + byId.rightEyeOuter.y) / 2;
  const eyeSpan = Math.max(0.12, byId.rightEyeOuter.x - byId.leftEyeOuter.x);
  const mouthY = (byId.mouthLeft.y + byId.mouthRight.y) / 2;
  const mouthW = Math.max(0.06, byId.mouthRight.x - byId.mouthLeft.x);
  const noseTipY = byId.noseBase.y - faceH * 0.04;
  const upperLipY = byId.noseBase.y + (mouthY - byId.noseBase.y) * 0.42;

  const browOuterL = { x: byId.leftBrowPeak.x - faceW * 0.12, y: byId.leftBrowPeak.y + faceH * 0.02, z: 0 };
  const browInnerL = { x: byId.browCenter.x - faceW * 0.08, y: byId.browCenter.y + faceH * 0.005, z: 0 };
  const browInnerR = { x: byId.browCenter.x + faceW * 0.08, y: byId.browCenter.y + faceH * 0.005, z: 0 };
  const browOuterR = { x: byId.rightBrowPeak.x + faceW * 0.12, y: byId.rightBrowPeak.y + faceH * 0.02, z: 0 };

  const lEyeInner = { x: byId.leftEyeOuter.x + eyeSpan * 0.29, y: byId.leftEyeOuter.y + faceH * 0.006, z: 0 };
  const rEyeInner = { x: byId.rightEyeOuter.x - eyeSpan * 0.29, y: byId.rightEyeOuter.y + faceH * 0.006, z: 0 };
  const eyeHalfH = eyeSpan * 0.095;

  const foreheadLeft = { x: byId.cheekLeft.x + faceW * 0.08, y: byId.hairline.y + faceH * 0.14, z: 0 };
  const foreheadRight = { x: byId.cheekRight.x - faceW * 0.08, y: byId.hairline.y + faceH * 0.14, z: 0 };
  const jawLeft = { x: byId.cheekLeft.x + faceW * 0.1, y: byId.chin.y - faceH * 0.12, z: 0 };
  const jawRight = { x: byId.cheekRight.x - faceW * 0.1, y: byId.chin.y - faceH * 0.12, z: 0 };
  const chinLeft = { x: cx - faceW * 0.24, y: byId.chin.y - faceH * 0.03, z: 0 };
  const chinRight = { x: cx + faceW * 0.24, y: byId.chin.y - faceH * 0.03, z: 0 };

  const contour = [
    byId.hairline,
    foreheadRight,
    byId.cheekRight,
    jawRight,
    chinRight,
    byId.chin,
    chinLeft,
    jawLeft,
    byId.cheekLeft,
    foreheadLeft
  ];

  return {
    source: 'manual',
    foreheadTop: { x: cx, y: clamp(byId.hairline.y + faceH * 0.05, 0.02, 0.95), z: 0 },
    browCenter: byId.browCenter,
    noseBridge: { x: cx, y: eyeY, z: 0 },
    noseTip: { x: byId.noseBase.x, y: noseTipY, z: 0 },
    noseBase: byId.noseBase,
    chin: byId.chin,

    leftBrowInner: browInnerL,
    leftBrowPeak: byId.leftBrowPeak,
    leftBrowOuter: browOuterL,
    rightBrowInner: browInnerR,
    rightBrowPeak: byId.rightBrowPeak,
    rightBrowOuter: browOuterR,

    leftEyeOuter: byId.leftEyeOuter,
    leftEyeInner: lEyeInner,
    leftEyeTop: { x: (byId.leftEyeOuter.x + lEyeInner.x) / 2, y: byId.leftEyeOuter.y - eyeHalfH, z: 0 },
    leftEyeBottom: { x: (byId.leftEyeOuter.x + lEyeInner.x) / 2, y: byId.leftEyeOuter.y + eyeHalfH, z: 0 },

    rightEyeInner: rEyeInner,
    rightEyeOuter: byId.rightEyeOuter,
    rightEyeTop: { x: (byId.rightEyeOuter.x + rEyeInner.x) / 2, y: byId.rightEyeOuter.y - eyeHalfH, z: 0 },
    rightEyeBottom: { x: (byId.rightEyeOuter.x + rEyeInner.x) / 2, y: byId.rightEyeOuter.y + eyeHalfH, z: 0 },

    leftNoseWing: { x: byId.noseBase.x - faceW * 0.14, y: byId.noseBase.y - faceH * 0.015, z: 0 },
    rightNoseWing: { x: byId.noseBase.x + faceW * 0.14, y: byId.noseBase.y - faceH * 0.015, z: 0 },

    mouthLeft: byId.mouthLeft,
    mouthRight: byId.mouthRight,
    upperLipTop: { x: cx, y: upperLipY, z: 0 },
    upperLipInner: { x: cx, y: mouthY, z: 0 },
    lowerLipInner: { x: cx, y: mouthY + faceH * 0.008, z: 0 },
    lowerLipBottom: { x: cx, y: mouthY + Math.max(0.014, mouthW * 0.16), z: 0 },

    foreheadLeft,
    foreheadRight,
    cheekLeft: byId.cheekLeft,
    cheekRight: byId.cheekRight,
    jawLeft,
    jawRight,
    chinLeft,
    chinRight,
    contour
  };
}
