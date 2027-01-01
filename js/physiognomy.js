// 《麻衣神相》现代心理学结构化规则与人格张力引擎

const ELEMENT_TRAITS = {
  metal: {
    name: '金',
    tone: '轮廓清晰、骨感克制',
    core: '秩序感、边界意识与果断执行'
  },
  wood: {
    name: '木',
    tone: '线条舒展、眉庭清透',
    core: '抽象思辨、理想主义与长期主义'
  },
  water: {
    name: '水',
    tone: '过渡柔润、唇眼温厚',
    core: '圆融共情、环境感知与弹性变通'
  },
  fire: {
    name: '火',
    tone: '上庭明朗、重心集中',
    core: '敏锐直觉、表达张力与瞬时决断'
  },
  earth: {
    name: '土',
    tone: '下庭扎实、稳重沉静',
    core: '抗压韧性、务实守诺与安全感经营'
  }
};

// 5 x 5 五行主次复合人格原型（剔除宿命论，聚焦心理特质与内在动力）
const ARCHETYPES = {
  'metal-metal': { title: '冷锻秩序者', verdict: '判断利落且重视规则边界，遇到混乱局面时习惯先抽丝剥茧，很少让情绪主导关键决定。' },
  'metal-wood': { title: '静思架构师', verdict: '兼具骨相上的决断与线条里的理想感，表面克制讲章法，心里往往在推演更长远的全局。' },
  'metal-water': { title: '清明共情者', verdict: '理智外壳下藏着柔和的感知力，待人分寸得体，既能守住原则也懂得体察对方的难处。' },
  'metal-fire': { title: '锐锋决断者', verdict: '行动直截了当，对低效与含糊缺乏耐心，一旦确认目标便会迅速聚焦并推进到底。' },
  'metal-earth': { title: '稳石守约人', verdict: '讲求事实、信用与确定感，不轻易许诺，但答应下来的事往往会用最扎实的方式落定。' },

  'wood-metal': { title: '清衡策论者', verdict: '思维敏锐且条理分明，擅长把抽象念头翻译成清晰方案，内心对自己有较高的审美与标准。' },
  'wood-wood': { title: '深谷思想者', verdict: '精神世界丰盈，习惯用观察和思考消化外界信息，相比热闹的即时反馈更重视内在自洽。' },
  'wood-water': { title: '温润理想家', verdict: '对氛围、情绪与细节都极为敏锐，表达温和却自有主见，在安静信任的关系里最具生命力。' },
  'wood-fire': { title: '敏锐造梦者', verdict: '灵感与求知欲兼备，思考速度快、感受力强，既向往突破常规，也容易在过度思考时消耗精力。' },
  'wood-earth': { title: '厚植规划者', verdict: '懂得把远景拆成一步步可落地的日常，耐心充足，越是慢热的长线事情越能体现优势。' },

  'water-metal': { title: '镜面洞察者', verdict: '随和外表下保留着清醒的距离感，极善察言观色，但很少把真实底牌轻易摊开。' },
  'water-wood': { title: '流云感知者', verdict: '富有弹性与想象力，懂得顺势而为，擅长在人际与情绪间搭桥，也容易吸收周围人的情绪波澜。' },
  'water-water': { title: '海潮共鸣者', verdict: '感受细腻、包容度高，本能地寻求柔和与和谐，在松弛安全的环境里会展现极强的创造力。' },
  'water-fire': { title: '暗涌魅力者', verdict: '外显温和灵动，内里却藏着鲜明的好恶与热度，安静时若即若离，投入时格外真挚专注。' },
  'water-earth': { title: '归岸安抚者', verdict: '自带令人放松的稳定气场，既能承接他人情绪，也懂得为自己和身边人留出踏实的退路。' },

  'fire-metal': { title: '炬光行动派', verdict: '目标感清晰且反应敏捷，遇到阻力时倾向正面拆解而非退缩，对自尊与主体性格外看重。' },
  'fire-wood': { title: '星火探索者', verdict: '好奇心旺盛、直觉敏锐，容易被新想法点燃，需要足够的精神空间才能持续释放热情。' },
  'fire-water': { title: '炽柔双面人', verdict: '情感来得直接而真切，同时又顾及对方感受，在自我表达与保持体面之间经常切换自如。' },
  'fire-fire': { title: '烈风破局者', verdict: '直觉反应极快、鲜活有穿透力，厌倦平淡重复，越是充满挑战和未知的场景越容易激发状态。' },
  'fire-earth': { title: '熔岩务实者', verdict: '看似热情鲜明，实则落脚点稳健，懂得把冲动转化为实际成果，既有冲劲也有收束能力。' },

  'earth-metal': { title: '基石掌舵者', verdict: '沉稳、耐压且讲求秩序，面对变故通常情绪平稳，习惯先托住局面再寻找最优解法。' },
  'earth-wood': { title: '松柏沉思者', verdict: '外在敦实低调，内心却有细腻的精神坚持，不爱争一时风头，更看重经得起时间检验的价值。' },
  'earth-water': { title: '暖壤承托者', verdict: '重情重义且富有耐心，很少用锋利的方式伤人，习惯默默扛起责任并给予身边人稳定陪伴。' },
  'earth-fire': { title: '厚土蓄能者', verdict: '平时温和内敛、不急不躁，但底线被触碰时很有爆发力，一旦下定决心便不容易动摇。' },
  'earth-earth': { title: '镇岳守护者', verdict: '极重视踏实感与长期可靠，节奏稳健、承压能力突出，是团体中最容易让人安心的核心支撑。' }
};

function describeThirds(thirds) {
  const { upperPct, middlePct, lowerPct } = thirds;
  const maxVal = Math.max(upperPct, middlePct, lowerPct);
  const spread = maxVal - Math.min(upperPct, middlePct, lowerPct);

  let pattern = '三停均衡';
  let summary = '思维、执行与情绪承托比例接近，适应面较宽，不易在单一维度上失衡。';

  if (spread <= 4) {
    pattern = '三停匀称';
    summary = '上中下三停分布平稳，理性判断、社会行动力与情绪恢复力之间配合协调。';
  } else if (upperPct === maxVal && upperPct >= 36) {
    pattern = '上停偏丰';
    summary = '思考与抽象洞察占比较高，做决定前习惯先想透逻辑与后果，精神独立性较强。';
  } else if (middlePct === maxVal && middlePct >= 36) {
    pattern = '中停偏强';
    summary = '主体意志与社会行动力突出，重视掌控感与结果落地，面对机会更倾向主动争取。';
  } else if (lowerPct === maxVal && lowerPct >= 36) {
    pattern = '下停偏厚';
    summary = '情绪承托力与耐力扎实，重视安全感、日常秩序与归属体验，越到后半程越显后劲。';
  } else if (upperPct < 30) {
    pattern = '中下停主导';
    summary = '相比空想更信赖真实体感与行动反馈，务实高效，从实践中学习的速度很快。';
  } else if (lowerPct < 29) {
    pattern = '上中停主导';
    summary = '思维与行动节奏较快，精神驱动力强，平时需多留意给自己留出放松与情绪缓冲的节奏。';
  }

  return { pattern, summary };
}

function buildPalaces(metrics) {
  const r = metrics.ratios;

  // 印堂（命宫）
  const yintangTrait =
    r.yintangRatio >= 1.15
      ? {
          state: '开阔舒展',
          text: '印堂相对宽敞，面对突如其来的变化包容度较高，不容易第一时间陷入焦虑或钻牛角尖，心态留有余地。',
          classic: '《麻衣神相》称印堂为命宫，重在开阔明净，现代视角下映射情绪容错与心理弹性。'
        }
      : r.yintangRatio <= 0.92
      ? {
          state: '聚拢紧密',
          text: '眉心距离偏紧凑，专注度与钻研劲头较强，但遇到在意的事时容易绷紧神经、反复复盘细节。',
          classic: '古相以印堂紧蹙主思虑深，转化为现代心理学即高投入度与轻微的自我要求过严。'
        }
      : {
          state: '适中清朗',
          text: '眉心比例匀称，在聚焦目标与保持松弛之间能找到平衡，面对陌生环境通常不卑不亢。',
          classic: '传统相学重“印堂宽窄适中”，对应稳定适度的边界感与应变节奏。'
        };

  // 眉（保寿官）
  const browTextParts = [];
  if (r.browEyeRatio >= 0.92) {
    browTextParts.push('眉眼间距较开，情绪外露克制，在社交场合注重体面与个人空间，慢热而有分寸。');
  } else if (r.browEyeRatio <= 0.68) {
    browTextParts.push('眉眼靠得较近，情感反应直接、行动力紧凑，对亲近的人投入度高，也更容易被对方态度牵动。');
  } else {
    browTextParts.push('眉眼距恰到好处，既能保持观察距离，也不会显得过于疏离。');
  }
  if (r.browTiltDeg >= 5) {
    browTextParts.push('眉尾略扬，内在藏着不服输的志气与向上动力。');
  } else if (r.browTiltDeg <= -3) {
    browTextParts.push('眉势偏平缓微垂，性格底色里温和善解人意，冲突面前常选择先降温。');
  }
  const browState = r.browEyeRatio >= 0.92 ? '疏朗克制' : r.browEyeRatio <= 0.68 ? '紧凑直率' : '平和协调';

  // 眼（监察官）
  const eyeParts = [];
  if (r.eyeOpenness >= 0.36) {
    eyeParts.push('眼裂相对圆润饱满，情绪接收敏锐、共情速度快，心里对善意与冷漠有很直观的雷达。');
  } else if (r.eyeOpenness <= 0.27) {
    eyeParts.push('眼型偏修长沉静，观察世界习惯多看一步再下判断，带有天然的冷静审视感。');
  } else {
    eyeParts.push('眼型比例舒展，感性感知与理性筛选配合得比较自然。');
  }
  if (r.eyeTiltDeg >= 4) {
    eyeParts.push('眼尾微扬，表达与自尊心偏鲜明，内心有自己的骄傲与审美门槛。');
  } else if (r.eyeTiltDeg <= -3) {
    eyeParts.push('眼尾微垂，自带亲和与软化冲突的能量，容易让人卸下防备倾诉心事。');
  }
  const eyeState = r.eyeOpenness >= 0.36 ? '圆润敏锐' : r.eyeOpenness <= 0.27 ? '修长审慎' : '明净匀衡';

  // 鼻（审辨官）
  const noseParts = [];
  if (r.noseLenRatio >= 0.33) {
    noseParts.push('鼻梁占比偏修长，自我主体意识强，有自己的做事准则，不易被外界三言两语轻易带偏。');
  } else if (r.noseLenRatio <= 0.27) {
    noseParts.push('中庭鼻部小巧灵活，对变化适应快，合作沟通中不爱强硬对抗，更讲究方式方法。');
  } else {
    noseParts.push('鼻长与面部比例协调，原则感与变通性兼顾。');
  }
  if (r.noseWingRatio >= 1.12) {
    noseParts.push('鼻翼轮廓扎实，对现实资源、生活质量与风险控制有清晰的务实考量。');
  } else if (r.noseWingRatio <= 0.92) {
    noseParts.push('鼻翼秀气内敛，物欲相对克制，更在意精神体验、审美品质与内在舒适。');
  }
  const noseState = r.noseWingRatio >= 1.12 ? '扎实有主见' : r.noseLenRatio >= 0.33 ? '清直重原则' : '灵动善变通';

  // 口唇（出纳官）
  const mouthParts = [];
  if (r.lipThickness >= 0.72) {
    mouthParts.push('唇部丰润，情感表达欲望与体验力充沛，重视真实温度、真诚互动与生活质感。');
  } else if (r.lipThickness <= 0.48) {
    mouthParts.push('唇线偏利落克制，话语往往经过筛选才出口，越是关键情绪越习惯内部消化。');
  } else {
    mouthParts.push('唇厚适中，感性表达与理性克制保持均衡。');
  }
  if (r.mouthCornerTilt >= 0.06) {
    mouthParts.push('自然放松时嘴角略微上扬，潜意识里带着积极应对的缓冲力。');
  } else if (r.mouthCornerTilt <= -0.05) {
    mouthParts.push('静止时嘴角略平或微沉，容易显得严肃清冷，实则可能只是专注或习惯收着情绪。');
  }
  const mouthState = r.lipThickness >= 0.72 ? '丰润重情' : r.lipThickness <= 0.48 ? '清敛慎言' : '匀停有度';

  // 颧颌与地阁（骨相支撑）
  const jawParts = [];
  if (r.jawRatio >= 0.85) {
    jawParts.push('下颌骨支撑有力，心理抗压底盘稳，面对高压或质疑时不容易轻易放弃自己的立场。');
  } else if (r.jawRatio <= 0.75) {
    jawParts.push('下颌线条收拢秀气，审美敏感、感知精致，在冲突中更依赖策略与灵巧而非硬碰硬。');
  } else {
    jawParts.push('颧颌过渡匀称，既有独立主见也留出合作回旋的余地。');
  }
  if (r.chinRatio >= 0.56) {
    jawParts.push('地阁偏厚实，重视长期稳定感与身边人的踏实相处。');
  }
  const jawState = r.jawRatio >= 0.85 ? '骨力稳健' : r.jawRatio <= 0.75 ? '清秀灵巧' : '匀称柔韧';

  return [
    {
      id: 'yintang',
      name: '印堂 · 命宫',
      shortName: '印堂',
      state: yintangTrait.state,
      metricText: `印堂/眼宽 ${r.yintangRatio.toFixed(2)}`,
      reading: yintangTrait.text,
      classic: yintangTrait.classic
    },
    {
      id: 'brow',
      name: '眉部 · 保寿官',
      shortName: '眉',
      state: browState,
      metricText: `眉眼距 ${r.browEyeRatio.toFixed(2)}`,
      reading: browTextParts.join(''),
      classic: '《麻衣神相》以眉观情志与交际疏密，现代视角对应情绪外露度与边界习惯。'
    },
    {
      id: 'eye',
      name: '眼部 · 监察官',
      shortName: '眼',
      state: eyeState,
      metricText: `眼裂比 ${r.eyeOpenness.toFixed(2)}`,
      reading: eyeParts.join(''),
      classic: '相学核心“问贵在眼，神大于形”，几何仅看轮廓，眼神与松弛感建议配合 Gemini 或千问观察原图。'
    },
    {
      id: 'nose',
      name: '鼻部 · 审辨官',
      shortName: '鼻',
      state: noseState,
      metricText: `鼻翼/眼宽 ${r.noseWingRatio.toFixed(2)}`,
      reading: noseParts.join(''),
      classic: '古法以鼻为中岳审辨官，主见与取舍方式对应现代心理学里的自我主体性与现实掌控感。'
    },
    {
      id: 'mouth',
      name: '口唇 · 出纳官',
      shortName: '口唇',
      state: mouthState,
      metricText: `唇厚比 ${r.lipThickness.toFixed(2)}`,
      reading: mouthParts.join(''),
      classic: '古籍以口唇观言语出纳与信诺，现代维度对应表达欲、克制度与情感需求表达。'
    },
    {
      id: 'jaw',
      name: '颧颌 · 骨相底盘',
      shortName: '颧颌',
      state: jawState,
      metricText: `颌宽/颧宽 ${r.jawRatio.toFixed(2)}`,
      reading: jawParts.join(''),
      classic: '传统相学强调“骨为里、肉为表”，颧颌走势反映抗压韧性与面对冲突时的底色反应。'
    }
  ];
}

function buildContrast(metrics) {
  const r = metrics.ratios;
  const asym = metrics.asymmetry;
  const items = [];

  // 张力 1：外在骨相 vs 内在五官柔软度
  const rationalBone = r.jawRatio >= 0.83 || r.browEyeRatio >= 0.9 || r.lipThickness <= 0.5;
  const softFeatures = r.eyeOpenness >= 0.34 || r.lipThickness >= 0.68 || r.eyeTiltDeg <= -2.5;

  if (rationalBone && softFeatures) {
    items.push({
      title: '外在社交面具与内在需求',
      body: '骨相与眉眼轮廓给人冷静、克制、有分寸的第一印象，但眼型或唇部的柔和特征说明你内心很看重真诚的情感回应。外人觉得你独立甚至略带距离，熟悉你的人却知道你其实心软重情。'
    });
  } else if (!rationalBone && !softFeatures) {
    items.push({
      title: '外在社交面具与内在需求',
      body: '整体线条偏向干净敏锐，初见时未必张扬，但内里的判断标准非常清晰。相比被过度照顾，你更希望被平等尊重、留出独立的呼吸空间。'
    });
  } else if (softFeatures) {
    items.push({
      title: '外在社交面具与内在需求',
      body: '五官气质偏柔和亲近，让人容易信任和靠近；但遇到真正涉及底线的事时，你心里的界限比外表看起来清晰得多，温和并不等同于轻易妥协。'
    });
  } else {
    items.push({
      title: '外在社交面具与内在需求',
      body: '轮廓偏利落务实，习惯用行动和结果证明自己，很少主动展示脆弱面。其实在长期高压下，你也极需要一段不需要解释太多的安全关系来卸下防备。'
    });
  }

  // 张力 2：左右脸微差映射“公开自我 vs 私密情绪”
  if (asym.score >= 34) {
    items.push({
      title: `表里切换弹性 · 左右微差指数 ${asym.score}`,
      body: '左右半脸呈现较鲜明的细微差异，在传统相学与微表情观察中往往代表“社交场合的角色感”与“独处时的真实情绪”反差明显。你在外能迅速调整到得体状态，回到私密空间才会彻底松开紧绷感。'
    });
  } else if (asym.score >= 16) {
    items.push({
      title: `表里切换弹性 · 左右微差指数 ${asym.score}`,
      body: '左右脸存在自然适度的微差，说明你在公开表达与内在感受之间保留着健康缓冲，既不会完全戴着面具强撑，也能在必要时稳住情绪不失态。'
    });
  } else {
    items.push({
      title: `表里切换弹性 · 左右微差指数 ${asym.score}`,
      body: '左右脸结构对称度很高，代表外在言行与内在价值倾向的一致性较强，你不太擅长长期伪装不喜欢的关系或状态，真正在意的事容易写在气质里。'
    });
  }

  // 张力 3：潜意识盲区与相处建议
  const advice =
    metrics.thirds.upperPct >= 36
      ? '容易因为想得太多而在行动前反复推演，给自己设定偏高的心理预期。日常可以多尝试“先完成 60 分小步验证”，把过载的脑内推演落到真实反馈里。'
      : metrics.thirds.middlePct >= 36
      ? '执行与推进感很强，有时会无意中用自己的节奏要求身边人，忽略了对方的缓冲时间。在亲密关系和协作里放慢半拍听完对方顾虑，反而能省下更多力气。'
      : '很擅长顾全大局和照顾情绪，但也容易把自己的真实委屈往后排，直到累积过载才突然抽离。把小小的不适早点温和说出来，比默默忍耐更保护关系。';

  items.push({
    title: '潜意识盲区与相处建议',
    body: advice
  });

  return items;
}

/**
 * 汇总生成完整《麻衣神相》现代人格报告对象
 */
export function analyzePhysiognomy(metrics) {
  const key = `${metrics.primaryElement.key}-${metrics.secondaryElement.key}`;
  const archetype = ARCHETYPES[key] || ARCHETYPES['metal-water'];
  const pName = ELEMENT_TRAITS[metrics.primaryElement.key].name;
  const sName = ELEMENT_TRAITS[metrics.secondaryElement.key].name;

  const thirdsInsight = describeThirds(metrics.thirds);
  const palaces = buildPalaces(metrics);
  const contrast = buildContrast(metrics);

  return {
    archetypeTitle: `${pName}${sName}相成 · ${archetype.title}`,
    shortArchetype: archetype.title,
    elementCombo: `主${pName}（${metrics.primaryElement.pct}%） · 辅${sName}（${metrics.secondaryElement.pct}%）`,
    elementHint: ELEMENT_TRAITS[metrics.primaryElement.key].core,
    verdict: archetype.verdict,
    thirdsInsight,
    palaces,
    contrast,
    metrics
  };
}
