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

// 每日相谶池（12 首东方相学古谶，聚焦性情与自省）
export const DAILY_ORACLES = [
  {
    verse: ['眉间一寸藏山海', '静水深流不见波', '莫道清冷难相近', '识得真心最温和'],
    note: '越安静的人，心里往往越有分寸。'
  },
  {
    verse: ['眼底星河明似镜', '言辞未吐意先通', '世间喧哗随风过', '心有尺规自不惊'],
    note: '先看清再开口，是最稳的底气。'
  },
  {
    verse: ['骨有棱角心有度', '逢弯不折直如松', '看似锋芒生冷意', '护人周全不言功'],
    note: '原则感不是冷漠，而是可靠的边界。'
  },
  {
    verse: ['方寸庭前纳晚风', '思量万里不匆忙', '慢步未必输先手', '沉得住气自成章'],
    note: '不急着证明自己的人，往往走得更远。'
  },
  {
    verse: ['半面春风迎过客', '半面霜雪守孤灯', '外圆内方非虚面', '留得真我待知音'],
    note: '圆融是教养，清醒是本心。'
  },
  {
    verse: ['山根起处藏傲骨', '唇角收时见宽容', '不争一时高与下', '自有清名在心中'],
    note: '把劲使在正事上，比争口舌更有力量。'
  },
  {
    verse: ['眸光聚散分晴雨', '笑意深浅藏冷暖', '不必处处逢迎去', '自在松弛最动人'],
    note: '松下来的时候，运势与人缘都更顺。'
  },
  {
    verse: ['额宽能容千般事', '下停厚实担风霜', '早岁思多常自耗', '行至中盘渐从容'],
    note: '想太多的时候，先迈一小步就破局了。'
  },
  {
    verse: ['清声慢语非无力', '浅笑低眉自有锋', '柔能克刚知进退', '人间难得是通融'],
    note: '温柔而坚定，是最耐看的气质。'
  },
  {
    verse: ['星轨无声移昼夜', '心相随时自更新', '今日眉目胜昨日', '只因放下了执念'],
    note: '相随心转，松一口气眉眼便舒展。'
  },
  {
    verse: ['一念清澈照万里', '三分留白纳清风', '莫求万事皆圆满', '留有余地福自生'],
    note: '不必事事做到满分，留白才有新意。'
  },
  {
    verse: ['鼻直心正不偏倚', '目澄神定少犹疑', '踏雪无痕凭本色', '灯火阑珊见归期'],
    note: '按自己的节奏来，稳住就是最好的状态。'
  }
];

export function getDailyOracle(offset = 0) {
  const now = new Date();
  const daySeed = now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
  const len = DAILY_ORACLES.length;
  const idx = ((daySeed + offset) % len + len) % len;
  return DAILY_ORACLES[idx];
}

// 5 x 5 五行主次复合人格原型（剔除宿命论，聚焦心理特质与内在动力）
const ARCHETYPES = {
  'metal-metal': {
    title: '冷锻秩序者',
    plainSummary: '外表干脆利落、原则很强，遇到乱局先讲逻辑，不爱被情绪牵着走。',
    verdict: '判断利落且重视规则边界，遇到混乱局面时习惯先抽丝剥茧，很少让情绪主导关键决定。',
    oracle: ['金骨铮然立尺规', '千重迷雾一刀开', '冷眼旁观尘里事', '自有清风拂面来']
  },
  'metal-wood': {
    title: '静思架构师',
    plainSummary: '表面克制讲章法，脑子里其实在默默盘算更长远的大局。',
    verdict: '兼具骨相上的决断与线条里的理想感，表面克制讲章法，心里往往在推演更长远的全局。',
    oracle: ['刚中带秀骨清奇', '独坐深庭算远机', '不露声色成大局', '静待春雷动地时']
  },
  'metal-water': {
    title: '清明共情者',
    plainSummary: '看起来冷静理性、有边界感，其实心很软，懂得体谅别人难处。',
    verdict: '理智外壳下藏着柔和的感知力，待人分寸得体，既能守住原则也懂得体察对方的难处。',
    oracle: ['寒潭映月骨含霜', '外冷心柔最难量', '分寸之间留暖意', '一诺千金不张扬']
  },
  'metal-fire': {
    title: '锐锋决断者',
    plainSummary: '脾气直爽、讨厌拖泥带水，认准一件事就会很快冲上去做完。',
    verdict: '行动直截了当，对低效与含糊缺乏耐心，一旦确认目标便会迅速聚焦并推进到底。',
    oracle: ['剑气出匣生明光', '去留决断不彷徨', '疾风知劲看本色', '直指云霄志四方']
  },
  'metal-earth': {
    title: '稳石守约人',
    plainSummary: '话不多但极其靠谱，不轻易答应别人，一旦答应就一定会做到。',
    verdict: '讲求事实、信用与确定感，不轻易许诺，但答应下来的事往往会用最扎实的方式落定。',
    oracle: ['金石为开信作基', '踏稳脚跟不轻移', '浮云散尽见真骨', '岁久方知是良知']
  },

  'wood-metal': {
    title: '清衡策论者',
    plainSummary: '想法多又有条理，能把虚的想法理成方案，对自己要求不低。',
    verdict: '思维敏锐且条理分明，擅长把抽象念头翻译成清晰方案，内心对自己有较高的审美与标准。',
    oracle: ['青木含锋骨自清', '万千思绪一线明', '心有高标不随俗', '落笔成章自生风']
  },
  'wood-wood': {
    title: '深谷思想者',
    plainSummary: '内心世界很丰富，喜欢安静独处消化情绪，不太爱凑无效热闹。',
    verdict: '精神世界丰盈，习惯用观察和思考消化外界信息，相比热闹的即时反馈更重视内在自洽。',
    oracle: ['深林幽径独行客', '万籁无声自问心', '不争喧哗求通透', '一叶飘然知秋深']
  },
  'wood-water': {
    title: '温润理想家',
    plainSummary: '敏感细腻、说话温和，但心里非常有主见，在舒服的关系里最有活力。',
    verdict: '对氛围、情绪与细节都极为敏锐，表达温和却自有主见，在安静信任的关系里最具生命力。',
    oracle: ['翠竹临溪风过轻', '眉眼柔和意最清', '遇水成舟随势去', '心向暖阳不争鸣']
  },
  'wood-fire': {
    title: '敏锐造梦者',
    plainSummary: '反应快、点子多、感受力强，只是有时想太多容易把自己耗累。',
    verdict: '灵感与求知欲兼备，思考速度快、感受力强，既向往突破常规，也容易在过度思考时消耗精力。',
    oracle: ['星火燎林思如电', '不甘平淡向高飞', '若能收放留余力', '一念通明万物辉']
  },
  'wood-earth': {
    title: '厚植规划者',
    plainSummary: '既看得见远方，也愿意踏踏实实打基础，越是长线的事越拿手。',
    verdict: '懂得把远景拆成一步步可落地的日常，耐心充足，越是慢热的长线事情越能体现优势。',
    oracle: ['根深土厚叶方荣', '不慕昙花一时红', '日积寸功终成器', '风雨不动立长风']
  },

  'water-metal': {
    title: '镜面洞察者',
    plainSummary: '看起来随和好相处，其实看人很准，很少把自己的底牌轻易亮出来。',
    verdict: '随和外表下保留着清醒的距离感，极善察言观色，但很少把真实底牌轻易摊开。',
    oracle: ['明镜无尘照物真', '随和笑语藏三分', '世情冷暖心先晓', '深藏不露是高人']
  },
  'water-wood': {
    title: '流云感知者',
    plainSummary: '通透灵活、共情力很强，善于察觉别人情绪，但也容易跟着受影响。',
    verdict: '富有弹性与想象力，懂得顺势而为，擅长在人际与情绪间搭桥，也容易吸收周围人的情绪波澜。',
    oracle: ['行云流水不拘形', '一缕春风入耳清', '莫把旁愁揽入怀', '澄心自有月华明']
  },
  'water-water': {
    title: '海潮共鸣者',
    plainSummary: '心思软、包容度高，喜欢松弛和谐的氛围，安全感足时创造力很强。',
    verdict: '感受细腻、包容度高，本能地寻求柔和与和谐，在松弛安全的环境里会展现极强的创造力。',
    oracle: ['柔波万里纳星辰', '润物无声性最纯', '退一步时天更阔', '心安之处皆归春']
  },
  'water-fire': {
    title: '暗涌魅力者',
    plainSummary: '平时温和安静，但好恶非常鲜明，真正投入一件事时特别真诚专注。',
    verdict: '外显温和灵动，内里却藏着鲜明的好恶与热度，安静时若即若离，投入时格外真挚专注。',
    oracle: ['静水之下藏暖流', '淡眉浅笑意难收', '冷眼看穿千重戏', '真情一点不回头']
  },
  'water-earth': {
    title: '归岸安抚者',
    plainSummary: '自带让人安心的松弛感，能接住别人的情绪，也会为自己留好退路。',
    verdict: '自带令人放松的稳定气场，既能承接他人情绪，也懂得为自己和身边人留出踏实的退路。',
    oracle: ['岸稳波平风自息', '能容急浪亦容迟', '不喧不躁心宽厚', '处处逢安如有期']
  },

  'fire-metal': {
    title: '炬光行动派',
    plainSummary: '目标清楚、反应够快，遇事正面解决不躲闪，非常在意自己的尊严。',
    verdict: '目标感清晰且反应敏捷，遇到阻力时倾向正面拆解而非退缩，对自尊与主体性格外看重。',
    oracle: ['长明炬火照前路', '敢逆长风不低头', '刚烈收来成锐气', '一往无前莫停留']
  },
  'fire-wood': {
    title: '星火探索者',
    plainSummary: '好奇心旺、直觉准，喜欢新东西，需要足够自由的空间才更有劲头。',
    verdict: '好奇心旺盛、直觉敏锐，容易被新想法点燃，需要足够的精神空间才能持续释放热情。',
    oracle: ['一点灵犀生火光', '奇思妙想越重墙', '留些天地方展翼', '自有清辉照四方']
  },
  'fire-water': {
    title: '炽柔双面人',
    plainSummary: '爱憎直接又顾及对方感受，既想说真话，也懂得给彼此留体面。',
    verdict: '情感来得直接而真切，同时又顾及对方感受，在自我表达与保持体面之间经常切换自如。',
    oracle: ['晴雨交融在一身', '敢爱敢言也体人', '炽热之中留分寸', '相逢最易动真心']
  },
  'fire-fire': {
    title: '烈风破局者',
    plainSummary: '直觉快、性格鲜明，受不了枯燥重复，越有挑战的环境越容易出彩。',
    verdict: '直觉反应极快、鲜活有穿透力，厌倦平淡重复，越是充满挑战和未知的场景越容易激发状态。',
    oracle: ['赤焰腾空破沉寂', '千山万壑一跃过', '不甘平庸随流俗', '风起云飞见本色']
  },
  'fire-earth': {
    title: '熔岩务实者',
    plainSummary: '看着热情鲜明，其实落地非常稳，能把一时冲动变成实实在在的结果。',
    verdict: '看似热情鲜明，实则落脚点稳健，懂得把冲动转化为实际成果，既有冲劲也有收束能力。',
    oracle: ['内藏烈火外如山', '动静之间俱泰然', '热忱终化实在事', '一步一印稳向前']
  },

  'earth-metal': {
    title: '基石掌舵者',
    plainSummary: '沉稳耐压、遇事不慌，再大的变化也能先稳住局面再想办法。',
    verdict: '沉稳、耐压且讲求秩序，面对变故通常情绪平稳，习惯先托住局面再寻找最优解法。',
    oracle: ['磐石压浪纹不动', '临危方见定盘星', '不争虚名争实在', '稳舵长行千里平']
  },
  'earth-wood': {
    title: '松柏沉思者',
    plainSummary: '表面低调踏实，骨子里却很有坚持，更看重经得起时间检验的东西。',
    verdict: '外在敦实低调，内心却有细腻的精神坚持，不爱争一时风头，更看重经得起时间检验的价值。',
    oracle: ['青松扎根厚土中', '沉默不语自成峰', '不趋时好守本色', '经霜历雪愈葱茏']
  },
  'earth-water': {
    title: '暖壤承托者',
    plainSummary: '重情义、脾气稳，很少说难听的话，习惯默默扛事照顾身边人。',
    verdict: '重情重义且富有耐心，很少用锋利的方式伤人，习惯默默扛起责任并给予身边人稳定陪伴。',
    oracle: ['厚壤涵泉润万物', '宽厚无声护周全', '莫将委屈全吞下', '偶尔示弱亦怡然']
  },
  'earth-fire': {
    title: '厚土蓄能者',
    plainSummary: '平时温和不急躁，但谁要踩到底线，爆发力和决心都非常强。',
    verdict: '平时温和内敛、不急不躁，但底线被触碰时很有爆发力，一旦下定决心便不容易动摇。',
    oracle: ['沉山静默藏雷火', '不动如山动如风', '平日温柔不露刺', '触线之时势难逢']
  },
  'earth-earth': {
    title: '镇岳守护者',
    plainSummary: '踏实可靠、抗压很强，节奏稳当，是身边人最容易信任依靠的人。',
    verdict: '极重视踏实感与长期可靠，节奏稳健、承压能力突出，是团体中最容易让人安心的核心支撑。',
    oracle: ['五岳居中镇四方', '步稳心定寿且康', '风雨来时撑广厦', '人间最贵是安常']
  }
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

  // 印堂（命宫，真实眉内端距/眼宽比，均值约 0.95-1.05）
  const yintangTrait =
    r.yintangRatio >= 1.12
      ? {
          state: '开阔舒展',
          text: '印堂相对宽敞，面对突如其来的变化包容度较高，不容易第一时间陷入焦虑或钻牛角尖，心态留有余地。',
          classic: '《麻衣神相》称印堂为命宫，重在开阔明净，现代视角下映射情绪容错与心理弹性。'
        }
      : r.yintangRatio <= 0.88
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

  // 眉（保寿官，真实眉眼距均值约 0.50-0.62）
  const browTextParts = [];
  if (r.browEyeRatio >= 0.64) {
    browTextParts.push('眉眼间距较开，情绪外露克制，在社交场合注重体面与个人空间，慢热而有分寸。');
  } else if (r.browEyeRatio <= 0.48) {
    browTextParts.push('眉眼靠得较近，情感反应直接、行动力紧凑，对亲近的人投入度高，也更容易被对方态度牵动。');
  } else {
    browTextParts.push('眉眼距恰到好处，既能保持观察距离，也不会显得过于疏离。');
  }
  if (r.browTiltDeg >= 5) {
    browTextParts.push('眉尾略扬，内在藏着不服输的志气与向上动力。');
  } else if (r.browTiltDeg <= -3) {
    browTextParts.push('眉势偏平缓微垂，性格底色里温和善解人意，冲突面前常选择先降温。');
  }
  const browState = r.browEyeRatio >= 0.64 ? '疏朗克制' : r.browEyeRatio <= 0.48 ? '紧凑直率' : '平和协调';

  // 眼（监察官，真实眼裂高宽比均值约 0.30-0.37）
  const eyeParts = [];
  if (r.eyeOpenness >= 0.38) {
    eyeParts.push('眼裂相对圆润饱满，情绪接收敏锐、共情速度快，心里对善意与冷漠有很直观的雷达。');
  } else if (r.eyeOpenness <= 0.29) {
    eyeParts.push('眼型偏修长沉静，观察世界习惯多看一步再下判断，带有天然的冷静审视感。');
  } else {
    eyeParts.push('眼型比例舒展，感性感知与理性筛选配合得比较自然。');
  }
  if (r.eyeTiltDeg >= 4) {
    eyeParts.push('眼尾微扬，表达与自尊心偏鲜明，内心有自己的骄傲与审美门槛。');
  } else if (r.eyeTiltDeg <= -2) {
    eyeParts.push('眼尾微垂，自带亲和与软化冲突的能量，容易让人卸下防备倾诉心事。');
  }
  const eyeState = r.eyeOpenness >= 0.38 ? '圆润敏锐' : r.eyeOpenness <= 0.29 ? '修长审慎' : '明净匀衡';

  // 鼻（审辨官，真实鼻翼/眼宽比均值约 1.05-1.24）
  const noseParts = [];
  if (r.noseLenRatio >= 0.33) {
    noseParts.push('鼻梁占比偏修长，自我主体意识强，有自己的做事准则，不易被外界三言两语轻易带偏。');
  } else if (r.noseLenRatio <= 0.27) {
    noseParts.push('中庭鼻部小巧灵活，对变化适应快，合作沟通中不爱强硬对抗，更讲究方式方法。');
  } else {
    noseParts.push('鼻长与面部比例协调，原则感与变通性兼顾。');
  }
  if (r.noseWingRatio >= 1.24) {
    noseParts.push('鼻翼轮廓扎实，对现实资源、生活质量与风险控制有清晰的务实考量。');
  } else if (r.noseWingRatio <= 1.04) {
    noseParts.push('鼻翼秀气内敛，物欲相对克制，更在意精神体验、审美品质与内在舒适。');
  }
  const noseState = r.noseWingRatio >= 1.24 ? '扎实务实' : r.noseWingRatio <= 1.04 ? '秀气内敛' : r.noseLenRatio >= 0.33 ? '清直重原则' : '匀称协调';

  // 口唇（出纳官，真实唇厚比均值约 0.48-0.63）
  const mouthParts = [];
  if (r.lipThickness >= 0.64) {
    mouthParts.push('唇部丰润，情感表达欲望与体验力充沛，重视真实温度、真诚互动与生活质感。');
  } else if (r.lipThickness <= 0.47) {
    mouthParts.push('唇线偏利落克制，话语往往经过筛选才出口，越是关键情绪越习惯内部消化。');
  } else {
    mouthParts.push('唇厚适中，感性表达与理性克制保持均衡。');
  }
  if (r.mouthCornerTilt >= 0.06) {
    mouthParts.push('自然放松时嘴角略微上扬，潜意识里带着积极应对的缓冲力。');
  } else if (r.mouthCornerTilt <= -0.05) {
    mouthParts.push('静止时嘴角略平或微沉，容易显得严肃清冷，实则可能只是专注或习惯收着情绪。');
  }
  const mouthState = r.lipThickness >= 0.64 ? '丰润重情' : r.lipThickness <= 0.47 ? '清敛慎言' : '匀停有度';

  // 颧颌与地阁（骨相支撑，真实颌宽比均值 0.75-0.83，地阁比均值 0.34-0.42）
  const jawParts = [];
  if (r.jawRatio >= 0.83) {
    jawParts.push('下颌骨支撑有力，心理抗压底盘稳，面对高压或质疑时不容易轻易放弃自己的立场。');
  } else if (r.jawRatio <= 0.75) {
    jawParts.push('下颌线条收拢秀气，审美敏感、感知精致，在冲突中更依赖策略与灵巧而非硬碰硬。');
  } else {
    jawParts.push('颧颌过渡匀称，既有独立主见也留出合作回旋的余地。');
  }
  if (r.chinRatio >= 0.42) {
    jawParts.push('地阁偏厚实，重视长期稳定感与身边人的踏实相处。');
  } else if (r.chinRatio <= 0.34) {
    jawParts.push('地阁线条收尖灵巧，直觉与审美感受力突出，处事讲求效率与分寸。');
  }
  const jawState = r.jawRatio >= 0.83 ? '骨力稳健' : r.jawRatio <= 0.75 ? '清秀灵巧' : '匀称柔韧';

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
  const rationalBone = r.jawRatio >= 0.82 || r.browEyeRatio >= 0.62 || r.lipThickness <= 0.48;
  const softFeatures = r.eyeOpenness >= 0.36 || r.lipThickness >= 0.62 || r.eyeTiltDeg <= -2;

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

function buildPlainHighlights(metrics, archetype) {
  const r = metrics.ratios;
  const asym = metrics.asymmetry;
  const t = metrics.thirds;

  const baseTone = archetype.plainSummary;

  const hiddenSide =
    asym.score >= 34
      ? '外人眼前保持得体和体面，真正放松或委屈只会留给极少数信任的人。'
      : r.eyeOpenness >= 0.37 || r.lipThickness >= 0.63
      ? '嘴上不一定软，但心很容易被真诚打动，对细节和冷暖非常敏感。'
      : r.jawRatio >= 0.83
      ? '看着随和好说话，遇到原则问题其实非常硬气，不容易被轻易说服。'
      : '心里标准清晰，喜欢平等舒适的相处距离，不太习惯强行讨好谁。';

  const pace =
    t.upperPct >= 36
      ? '习惯先想明白再动手，适合规划与判断，注意别因想太多卡住第一步。'
      : t.middlePct >= 36
      ? '推进感和执行力强，遇事倾向直接解决，偶尔放慢半拍会更顺手。'
      : '耐力足、后劲稳，越到关键时刻越扛得住，记得及时说出口自己的需求。';

  return [
    { label: '性格底色', text: baseTone },
    { label: '藏在背后', text: hiddenSide },
    { label: '处事节奏', text: pace }
  ];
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
  const plainHighlights = buildPlainHighlights(metrics, archetype);
  const oracle = {
    lines: archetype.oracle,
    note: `主${pName}辅${sName} · ${thirdsInsight.pattern}，${ELEMENT_TRAITS[metrics.primaryElement.key].core}`
  };

  return {
    archetypeTitle: `${pName}${sName}相成 · ${archetype.title}`,
    shortArchetype: archetype.title,
    elementCombo: `主${pName}（${metrics.primaryElement.pct}%） · 辅${sName}（${metrics.secondaryElement.pct}%）`,
    elementHint: ELEMENT_TRAITS[metrics.primaryElement.key].core,
    plainSummary: archetype.plainSummary,
    plainHighlights,
    oracle,
    verdict: archetype.verdict,
    thirdsInsight,
    palaces,
    contrast,
    metrics
  };
}
