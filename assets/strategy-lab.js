/* ============================================================================
 * v0.7 新增：策略共建工作空间（用户与 AI 共建策略）
 *   —— 数据层（策略资产 SA / 验证报告 VR / 参数性质初判）+ 规则式分析引擎 + 共建视图
 * ⚠ 全部为前端 Mock（未接真实 LLM / 后端图谱存储 / SAP）；页面明确标注「演示数据」。
 * ⚠ 复用既有底座：MOCK（主数据/台账/库存/订单）、ENG（三引擎版本、依赖门、追溯链、指标取值）
 * ⚠ 不新造证据链（复用 ENG.trace），不把 SA 写入知识图谱（v0.7 裁决）
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK, ENG = global.ENG;

  /* ======================= 1. 业务域（不是策略类别） ======================= */
  var DOMAINS = [
    { id: 'all', name: '全部业务域' },
    { id: 'sales', name: '销售' },
    { id: 'procure', name: '采购' },
    { id: 'warehouse', name: '仓储' },
    { id: 'production', name: '生产' },
    { id: 'supplier', name: '供应商关系管理' }
  ];
  /* ======================= 0. 口径与阈值（集中定义，避免同一含义多处不同数值） ======================= */
  var RULES = {
    ltFixableDays: 45,        /* 加急采购可补救门槛：缺料材料采购提前期 ≤ 45 天 */
    safetyCapDays: 60,        /* 安全库存覆盖目标上限（不低于当前值） */
    safetyStressCap: 0.6,     /* 压力系数上限（需求波动 + 缺口频率） */
    kittingBad: 95,           /* 齐套率异常判定（< 95% 计为异常订单） */
    kittingWarn: 98,          /* 齐套预警阈值（开工前 7 天 < 98% 触发） */
    staleApprovalWan: 10,     /* 呆滞处置审批门槛（单笔 ≥ 10 万元） */
    earlyWindowPct: 0.2,      /* 提前采购窗口 = 平均提前期 × 20% */
    moqNeedMonths: 6,         /* MOQ 合理性判断口径：MOQ 是否大于未来 6 个月需求 */
    staleSimMonths: 6,        /* 呆滞回测期 */
    verifyWeeks: 8,           /* 需求类回测周数 */
    paramExpireOnAssetStop: true,  /* 来源策略停用 → 参数建议自动失效 */
    paramBizNeedsApproval: true    /* 业务参数不接受 AI 覆盖，必须走变更申请 */
  };
  function domainName(id) { var d = DOMAINS.filter(function (x) { return x.id === id; })[0]; return d ? d.name : id; }

  /* ======================= 2. 策略资产 / 验证报告（原型内存库） ======================= */
  var SA = [];          /* 共建成策略资产 */
  var VR = [];          /* 验证报告 */
  var SEQ = 0;
  function nextSA() { SEQ++; return 'SA-' + ('000' + SEQ).slice(-4); }
  function nextVR() { return 'VR-' + ('000' + (VR.length + 1)).slice(-4); }
  function ts() { var d = new Date(); function p(n) { return ('0' + n).slice(-2); }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }

  /* ======================= 3. 数据工具（全部取真实 MOCK / ENG） ======================= */
  function matCodes() { return B.MATERIALS.map(function (m) { return m.code; }); }
  function scopeList(kind) {
    var all = matCodes();
    if (kind === 'strategic') return all.filter(function (c) { return B.MAT_MAP[c].kraljic === '战略'; });
    if (kind === 'longLead') return all.filter(function (c) { return !!B.MAT_MAP[c].longLead; });
    if (kind === 'stale') return all.filter(function (c) { var j = B.invCost(c).judge; return j.indexOf('呆滞') >= 0 || j.indexOf('积压') >= 0; });
    if (kind === 'single') return all.filter(function (c) { return B.MAT_MAP[c].suppliers.length === 1; });
    if (kind === 'gap') return all.filter(function (c) { return B.gapOf(c, 8).gap > 0; });
    return all;
  }
  var SCOPE_NAME = { all: '全部材料', strategic: '战略级材料', longLead: '长周期材料', stale: '呆滞/积压风险材料', single: '单一来源材料', gap: '未来 8 周存在缺口的材料' };
  function scopeName(k) { return SCOPE_NAME[k] || k; }
  function paramVal(mat, prefix) {
    var p = B.PARAMS.filter(function (x) { return x.id === prefix + '-' + mat; })[0];
    return p ? p : null;
  }
  function readyRows(ids) {
    return ids.map(function (id) {
      var m = ENG.metricOf(id);
      return { id: id, name: m ? m.name : id, unit: m ? m.unit : '', ready: ENG.metricReady(id) };
    });
  }
  function nm(kind, code) {
    return kind === 'sup' ? (B.SUP_MAP[code] || {}).name : kind === 'sku' ? (B.SKU_MAP[code] || {}).name : (B.MAT_MAP[code] || {}).name;
  }

/* ======================= 4. 场景（v0.7 实现 1 / 2；3–6 标记 v0.9） ======================= */
  var SCENARIOS = [
    { id: 'S1', name: '材料安全库存参数调整', domains: ['warehouse'], topic: 'safety', form: 'param', impl: true,
      q: '这批材料最近缺料比较频繁，安全库存是否需要调整？', scope: 'gap' },
    { id: 'S2', name: '关键供应商份额调整', domains: ['procure', 'supplier'], topic: 'share', form: 'param', impl: true,
      q: '目前关键材料过度依赖一家供应商，是否需要调整采购份额？', scope: 'strategic' },
    { id: 'S3', name: '长周期材料保障', domains: ['procure', 'warehouse', 'production'], topic: 'longLead', form: 'mgmt', impl: true, q: '如何降低长周期材料对生产计划的影响？', scope: 'longLead' },
    { id: 'S4', name: '呆滞库存治理', domains: ['warehouse', 'procure', 'production'], topic: 'stale', form: 'mgmt', impl: true, q: '如何降低呆滞库存，同时避免影响生产？', scope: 'stale' },
    { id: 'S5', name: '委外材料齐套管理', domains: ['procure', 'production'], topic: 'kitting', form: 'mgmt', impl: true, q: '委外生产经常因为材料不齐套而延误，应该如何改善？', scope: 'all' },
    { id: 'S6', name: 'MOQ 与采购批量调整', domains: ['procure', 'warehouse'], topic: 'moq', form: 'param', impl: true, q: '部分材料 MOQ 偏高，造成库存积压，应该如何调整？', scope: 'all' }
  ];
  function scenarioOf(id) { return SCENARIOS.filter(function (s) { return s.id === id; })[0]; }

  /* ======================= 5. 规则式分析引擎 ======================= */
  var TOPIC_RULES = [
    { topic: 'safety', kw: /安全库存|库存够|缺料|频繁缺/, scope: 'gap', domains: ['warehouse', 'procure'], obj: '材料', form: 'param' },
    { topic: 'share', kw: /份额|单源|一家供应|二供|双源|过度依赖|集中/, scope: 'strategic', domains: ['procure', 'supplier'], obj: '材料 / 供应商', form: 'param' },
    { topic: 'longLead', kw: /长周期|长交期|提前期|保障生产|备料/, scope: 'longLead', domains: ['procure', 'warehouse', 'production'], obj: '材料', form: 'mgmt' },
    /* ⚠ 顺序有讲究：MOQ 这类"指向明确"的规则要排在"积压"这类泛化规则之前，
       否则「部分材料 MOQ 偏高，造成库存积压…」会被 stale 抢先命中（v0.9 修） */
    { topic: 'moq', kw: /MOQ|起订|批量|包装倍数/, scope: 'all', domains: ['procure', 'warehouse'], obj: '材料', form: 'param' },
    { topic: 'stale', kw: /呆滞|积压|库龄|老库存/, scope: 'stale', domains: ['warehouse', 'procure', 'production'], obj: '材料', form: 'mgmt' },
    { topic: 'kitting', kw: /齐套|委外|OEM|代工厂/, scope: 'all', domains: ['procure', 'production'], obj: 'SKU / 材料', form: 'mgmt' },
  ];
  var METRIC_NEED = {
    safety: ['MET-MAM', 'MET-MVL', 'MET-MLT', 'MET-MDO', 'MET-MGP'],
    share: ['MET-SPT', 'MET-SOT', 'MET-SQR', 'MET-SCN'],
    longLead: ['MET-MLT', 'MET-MDO', 'MET-MGP', 'MET-MVL'],
    stale: ['MET-MST', 'MET-MAM', 'MET-MVL'],
    kitting: ['MET-KOF', 'MET-MGP', 'MET-KCN'],
    moq: ['MET-MST', 'MET-MVL', 'MET-MCN']
  };
  var REL_NEED = { safety: ['RLD-01', 'RLD-02'], share: ['RLD-01'], longLead: ['RLD-01', 'RLD-02'], stale: ['RLD-02'], kitting: ['RLD-02', 'RLD-05'], moq: ['RLD-01', 'RLD-07'] };

  /* 步骤 1：理解业务问题（含追问规则） */
  function interpret(q, domain) {
    var hit = null;
    /* 示例场景问题按「场景定义」精确路由，避免关键词互相抢占 */
    var byScenario = SCENARIOS.filter(function (s) { return s.q === q; })[0];
    if (byScenario) hit = TOPIC_RULES.filter(function (r) { return r.topic === byScenario.topic; })[0] || null;
    if (!hit) {
      for (var i = 0; i < TOPIC_RULES.length; i++) { if (TOPIC_RULES[i].kw.test(q)) { hit = TOPIC_RULES[i]; break; } }
    }
    if (!hit) {
      return { needAsk: true, ask: '我还没抓住对象和范围。能否补充一下：① 涉及哪类对象（材料 / SKU / 供应商）；② 大致时间范围或批次范围？',
        reason: '问题里未出现可识别的业务主题关键词（安全库存 / 份额 / 长周期 / 呆滞 / 齐套 / MOQ）' };
    }
    var domains = hit.domains.slice();
    if (domain && domain !== 'all' && domains.indexOf(domain) < 0) domains.unshift(domain);
    var scope = hit.scope;
    var codes = scopeList(scope);
    var cross = domains.filter(function (d) { return d !== (domain === 'all' ? domains[0] : domain); });
    return {
      needAsk: false, topic: hit.topic, objType: hit.obj, form: hit.form, scope: scope,
      scopeCodes: codes, domains: domains,
      goal: ({
        safety: '在缺料与库存资金之间取得平衡：把常缺料材料的库存覆盖目标调整到能挡住近期波动的水平',
        share: '降低关键材料对单一供应商的依赖，同时不牺牲交付与质量表现',
        longLead: '降低长周期材料对生产计划的影响',
        stale: '降低呆滞库存金额，同时不影响生产',
        kitting: '降低委外因材料不齐套导致的延误',
        moq: '降低 MOQ 导致的库存积压，同时保障供应'
      })[hit.topic],
      known: [
        '提出业务域：' + domainName(domain === 'all' ? domains[0] : domain),
        '对象范围：' + scopeName(scope) + '（' + codes.length + ' 项，实时取自统一主数据）',
        '数据口径：采购台账（近 12 个月）+ 库存快照 + 采购订单/在途 + 需求（BOM 展开）'
      ],
      pending: [
        '分析范围是否只限于该对象范围（可点击「调整分析范围」修改）',
        cross.length ? '本次问题还涉及：' + cross.map(domainName).join(' / ') + '，是否扩展到这些业务域？' : '无额外业务域'
      ]
    };
  }
  /* 步骤 2：检查分析条件（与三引擎依赖门同源） */
  function conditions(topic) {
    var need = readyRows(METRIC_NEED[topic] || []);
    var missing = need.filter(function (r) { return !r.ready; });
    var g = ENG.currentGraph(), v = ENG.versions();
    var rels = (REL_NEED[topic] || []).map(function (id) { var r = ENG.relDefOf(id); return r ? { id: id, name: r.name, inst: r.graph } : { id: id, name: id, inst: 0 }; });
    return {
      metrics: need, missing: missing, graph: g, rels: rels, versions: v,
      dataOk: ENG.dataComplete(),
      note: !ENG.dataComplete() ? '当前数据批次为「' + v.data + '」（部分有效 · 未生效）：委外订单域缺失，涉及委外的口径不可用。'
        : (missing.length ? '图谱当前版本 ' + g.v + '（' + g.status + '）缺少所需指标节点：' + missing.map(function (m) { return m.id + ' ' + m.name; }).join(' / ') + '，因此下列结论只能基于历史消耗与提前期做近似分析，且必须标注「待补齐」。'
          : '所需指标、对象、关系与图谱版本均已就绪。')
    };
  }
  /* 步骤 3：形成分析依据（只展示真正参与本次分析的内容） */
  function basis(topic, codes) {
    var rows = codes.slice(0, 12).map(function (c) {
      var m = B.MAT_MAP[c], inv = B.invOf(c), g = B.gapOf(c, 8), v = ENG.metricValue('MET-MVL', c);
      return [c, m.name, m.unit, ENG.metricReady('MET-MAM') ? ENG.metricValue('MET-MAM', c) : '—（未就绪）',
        v === null ? '—（未就绪）' : v, inv.days, g.gap > 0 ? g.gap : 0, m.ltTotal, m.safetyDays, m.suppliers.join('/')];
    });
    var kraljic = {}; codes.forEach(function (c) { var k = B.MAT_MAP[c].kraljic; kraljic[k] = (kraljic[k] || 0) + 1; });
    return {
      rows: rows, frac: codes.length > 12 ? '（展示前 12 项，共 ' + codes.length + ' 项）' : '（共 ' + codes.length + ' 项）',
      kraljic: kraljic,
      head: ['对象', '名称', '单位', '消耗金额(万元)', '需求波动 CV', '库存覆盖(天)', '8 周缺口', '采购提前期(天)', '当前安全库存(天)', '供应商'],
      note: '以上全部取自统一 MOCK 主数据与指标引擎计算结果；未就绪指标一律显示「未就绪」，不以前值或估算值替代。'
    };
  }
  /* 步骤 4：策略草案 */
  function draftSafety(codes) {
    var rows = [], sumMoney = 0, sumCur = 0, sumSug = 0;
    codes.forEach(function (c) {
      var m = B.MAT_MAP[c], cv = ENG.metricValue('MET-MVL', c), g = B.gapOf(c, 8);
      cv = cv === null ? 0 : cv;
      var cur = m.safetyDays;
      var gapWeeks = g.perWeek.filter(function (p) { return p.conf > 0 && p.conf > 0; }).length;
      var shortWeeks = g.perWeek.filter(function (p) { return p.conf > 0; }).length || 1;
      var stress = Math.min(RULES.safetyStressCap, cv * 0.5 + (g.gap > 0 ? 0.25 : 0));
      var sug = Math.ceil(cur * (1 + stress));
      if (sug > RULES.safetyCapDays) sug = Math.max(cur, RULES.safetyCapDays);   /* 覆盖目标上限，且不低于当前值 */
      if (g.gap <= 0) sug = cur;                       /* 无缺口的不动 */
      var daily = B.allNeed(c) / 365;
      var addMoney = (sug - cur) * daily * m.priceCur;
      sumCur += cur; sumSug += sug; sumMoney += addMoney;
      if (sug !== cur) rows.push([c, m.name, m.unit, cur + ' 天', sug + ' 天', 'CV ' + (cv === null ? '未就绪' : cv.toFixed(3)) + '｜8 周缺口 ' + g.gap + ' ' + m.unit,
        '需求波动 + 近期缺口频率（压力系数 ' + (stress * 100).toFixed(0) + '%）', '每日约 +' + Math.round((sug - cur) * daily) + ' ' + m.unit + '｜约 +' + (addMoney / 10000).toFixed(1) + ' 万元']);
    });
    return {
      form: 'param', name: '近期缺料材料安全库存覆盖天数调整',
      paramId: 'PA-SS', paramName: '安全库存（库存目标）',
      rows: rows, unit: '天',
      curAvg: codes.length ? (sumCur / codes.length).toFixed(1) : '—',
      sugAvg: codes.length ? (sumSug / codes.length).toFixed(1) : '—',
      money: (sumMoney / 10000).toFixed(1),
      scope: '未来 8 周存在缺口的材料（' + codes.length + ' 项）',
      basisText: '历史需求波动率（指标引擎 MET-MVL）+ 近期缺口频率（MET-MGP，源自 BOM 展开需求与库存/在途）+ 采购提前期（MET-MLT）',
      verifyWay: '用未来 8 周已确认需求做库存覆盖回测，对比调整前后「缺料周数」与「平均覆盖天数」',
      risk: [ '采购提前期与供应商未来产能为系统外事实，需采购人员确认', '上调安全库存会占用库存资金（本次测算 +' + (sumMoney / 10000).toFixed(1) + ' 万元，演示口径）' ],
      limit: '仅对存在缺口的材料生效；无缺口材料保持不变'
    };
  }
  function draftShare(codes) {
    var single = codes.filter(function (c) { return B.MAT_MAP[c].suppliers.length === 1; });
    var multi = codes.filter(function (c) { return B.MAT_MAP[c].suppliers.length > 1; });
    var rows = codes.slice(0, 12).map(function (c) {
      var m = B.MAT_MAP[c], top = m.share && m.share.length ? m.share[0] : 100;
      var sug = m.suppliers.length === 1 ? '保持（无第二供应源，需先开发二供）' : '主供 ≤ 70%（其余给第二供应源）';
      return [c, m.name, m.suppliers.join('/'), top + '%', sug,
        m.suppliers.length === 1 ? '单源 → 待业务确认是否开发二供' : '可执行份额调整（需两家同意）'];
    });
    return {
      form: 'param', name: '关键材料供应商份额调整', paramId: 'PA-SH', paramName: '供应商份额约定',
      rows: rows, unit: '%',
      singleCnt: single.length, multiCnt: multi.length,
      scope: '战略级材料（' + codes.length + ' 项，其中单源 ' + single.length + ' 项）',
      basisText: '供应商采购金额贡献（MET-SPT）+ 交付及时率（MET-SOT）+ 质量合格率（MET-SQR）+ 采购金额占比（MET-SCN）+ 供应关系实例（RLD-01）',
      verifyWay: '对比调整前后「主供占比 > 70% 的材料项数」与「单源材料项数」，并测算主供延迟时的受影响面',
      risk: [ '供应商是否接受份额调整、未来实际产能为系统外事实 → 待业务确认',
        '单源材料在开发二供前无法通过份额调整降低风险（' + single.length + ' 项）' ],
      limit: '只调整有多供应来源的材料；单源材料只能走「开发第二供应源」管理措施'
    };
  }
  function draftOf(topic, codes) {
    if (topic === 'safety') return draftSafety(codes);
    if (topic === 'share') return draftShare(codes);
    if (topic === 'longLead') return draftLongLead(codes);
    if (topic === 'stale') return draftStale(codes);
    if (topic === 'kitting') return draftKitting(codes);
    if (topic === 'moq') return draftMoq(codes);
    return null;
  }
  /* ---------- v0.9：场景 3–6 的草案（管理型 / 参数型），数字全部来自统一数据 ---------- */
  function riskRows(codes) {
    return codes.map(function (c) {
      var m = B.MAT_MAP[c], inv = B.invOf(c);
      return { c: c, m: m, days: inv.days || 0, lt: m.ltTotal, short: (inv.days || 0) < m.ltTotal };
    });
  }
  function draftLongLead(codes) {
    var rs = riskRows(codes), risk = rs.filter(function (r) { return r.short; });
    var window0 = rs.length ? Math.round(rs.reduce(function (a, r) { return a + r.lt; }, 0) / rs.length) : 0;
    var early = Math.max(7, Math.round(window0 * RULES.earlyWindowPct));
    var gapDays = risk.map(function (r) { return r.lt - r.days; }).sort(function (a, b) { return a - b; });
    var medGap = gapDays.length ? gapDays[Math.floor(gapDays.length / 2)] : 0;
    var dailySum = risk.reduce(function (a, r) { return a + B.allNeed(r.c) / 365; }, 0);
    return {
      form: 'mgmt', name: '长周期材料生产保障策略',
      scope: '长周期材料（' + codes.length + ' 项，其中 ' + risk.length + ' 项库存覆盖天数 < 采购提前期）',
      principles: ['提前锁定长周期产能，而不是等需求确认后才下单', '按「提前期倒推」安排采购窗口，用时间换确定性', '关键项优先保供，非关键项允许按需下单'],
      measures: [
        '对 ' + risk.length + ' 项高风险材料启用「提前采购窗口」：在需求确认前 ' + early + ' 天启动询价与备料（按平均提前期 ' + window0 + ' 天的 20% 计）；覆盖缺口天数中位数 ' + medGap + ' 天',
        '安全库存覆盖目标调整为 max(当前值, 提前期 ÷ 2)，并设上限 ' + RULES.safetyCapDays + ' 天（避免过度囤积）',
        '战略级且单一来源的长周期材料纳入「双供应源」年度计划，先做二供认证',
        '建立长周期材料月度预警：库存覆盖天数 < 提前期 × 1.2 时自动进入关注清单'
      ],
      keyParams: ['提前采购窗口：' + early + ' 天（提前期 × ' + (RULES.earlyWindowPct * 100) + '%）', '安全库存覆盖目标：max(现值, 提前期/2)，上限 ' + RULES.safetyCapDays + ' 天', '预警阈值：覆盖天数 < 提前期 × 1.2'],
      steps: ['① 识别长周期材料清单与风险项（本页已完成）', '② 逐项确认供应商产能与交期承诺', '③ 按提前采购窗口下预采购需求', '④ 二供认证并行推进', '⑤ 月度预警复核'],
      exceptions: ['客户订单取消或项目下马 → 立即冻结未发预采购，评估合同违约与转用可能', '供应商产能突变 → 触发应急寻源'],
      risks: ['预采购会提前占用库存资金（按提前采购窗口 ' + early + ' 天 × 合计日均需求 ' + Math.round(dailySum) + ' 件估算）', '二供认证周期通常 8–16 周，短期无法替代主供'],
      exit: ['该材料库存覆盖天数连续 3 个月 ≥ 提前期 × 1.5', '或该材料进入 EOL / 停产计划'],
      verifyWay: '按「提前采购窗口 + 覆盖目标」重算仍处于风险区的材料项数（' + RULES.verifyWeeks + ' 周口径）',
      metrics: [['长周期材料项数', codes.length + ' 项', '物料主数据 longLead 标识'], ['库存覆盖不足项数', risk.length + ' 项', '覆盖天数 < 采购提前期'],
        ['平均采购提前期', window0 + ' 天', '五阶段合计均值'], ['提前采购窗口', early + ' 天', '提前期 × 20%（演示口径）'],
        ['缺口天数中位数', medGap + ' 天', '提前期 − 当前覆盖天数'], ['合计日均需求', Math.round(dailySum) + ' 件/天', '覆盖不足项的年需求 ÷ 365']],
      rows: [], early: early, riskCnt: risk.length, total: codes.length
    };
  }
  function draftStale(codes) {
    var rows = codes.map(function (c) {
      var v = B.invCost(c), m = B.MAT_MAP[c], alts = B.altOf(c);
      var need6 = v.need6, hasAlt = alts.some(function (a) { return a.status === '已认证'; });
      var layer = need6 > 0 ? '可消耗（未来 6 个月有需求 ' + Math.round(need6) + ' ' + m.unit + '）' : (hasAlt ? '可替代（已有认证替代料）' : '待处置（无需求且无认证替代）');
      return { c: c, name: m.name, value: v.value, need6: need6, layer: layer, judge: v.judge };
    });
    var sumV = rows.reduce(function (a, r) { return a + r.value; }, 0);
    var use = rows.filter(function (r) { return r.layer.indexOf('可消耗') === 0; }).reduce(function (a, r) { return a + r.value; }, 0);
    var alt = rows.filter(function (r) { return r.layer.indexOf('可替代') === 0; }).reduce(function (a, r) { return a + r.value; }, 0);
    var dis = rows.filter(function (r) { return r.layer.indexOf('待处置') === 0; }).reduce(function (a, r) { return a + r.value; }, 0);
    return {
      form: 'mgmt', name: '呆滞与积压库存分层治理策略',
      scope: '呆滞 / 潜在积压材料（' + codes.length + ' 项，占用资金约 ' + (sumV / 10000).toFixed(1) + ' 万元）',
      principles: ['先分类再处置：能消耗的不处置、能替代的不报废', '治标同时治本：定位变成呆滞的原因（需求取消 / 过量采购 / BOM 变更）', '处置动作必须经审批，不做无依据的降价或报废'],
      measures: [
        '可消耗层（' + (use / 10000).toFixed(1) + ' 万元）：冻结新采购、优先消耗现有库存，纳入 MRP 优先扣减',
        '可替代层（' + (alt / 10000).toFixed(1) + ' 万元）：推动替代认证与设计变更，转用到在用 SKU',
        '待处置层（' + (dis / 10000).toFixed(1) + ' 万元）：由采购与品质联合评审（退货 / 折价转售 / 报废），单笔需审批',
        '根因治理：对「过量采购」类，回看 MOQ 与批量策略（关联 S6）；对「需求取消」类，建立取消前置预警'
      ],
      keyParams: ['处置审批门槛：单笔 ≥ ' + RULES.staleApprovalWan + ' 万元走评审', '可消耗层冻结期：直至库存降至目标水位', '复盘周期：季度'],
      steps: ['① 分层清单（本页已完成）', '② 逐项确认可消耗 / 可替代 / 待处置', '③ 处置动作逐笔审批', '④ 根因归档并回写策略参数'],
      exceptions: ['材料仍在质保期内且有潜在客户订单 → 暂缓处置，转「可消耗」观察', '材料存在合规 / 环保限制 → 只能走合规报废流程'],
      risks: ['折价转售与报废会产生账面损失，需财务口径确认', '替代认证不当可能影响成品质量'],
      exit: ['该材料不再出现在呆滞清单中（连续 2 个季度）'],
      verifyWay: '按分层处置模拟 ' + RULES.staleSimMonths + ' 个月：可消耗层被需求吸收的比例、可释放资金',
      metrics: [['呆滞 / 积压项数', codes.length + ' 项', '库存成本判定（含高风险呆滞 / 潜在积压）'], ['占用资金', (sumV / 10000).toFixed(1) + ' 万元', '可用库存 × 单价'],
        ['可消耗层金额', (use / 10000).toFixed(1) + ' 万元', '未来 6 个月有需求'], ['可替代层金额', (alt / 10000).toFixed(1) + ' 万元', '已有认证替代料'], ['待处置层金额', (dis / 10000).toFixed(1) + ' 万元', '无需求且无认证替代']],
      rows: [], sumV: sumV, use: use, alt: alt, dis: dis, cnt: codes.length
    };
  }
  function draftKitting(codes) {
    var wos = B.WOS.slice();
    var bad = wos.filter(function (w) { return w.kitting < RULES.kittingBad; });
    var skuSet = {}; bad.forEach(function (w) { skuSet[w.sku] = 1; });
    var matSet = {}; bad.forEach(function (w) { if (w.shortage) matSet[w.shortage] = 1; });
    var avg = wos.length ? (wos.reduce(function (a, w) { return a + w.kitting; }, 0) / wos.length) : 0;
    var fixable = bad.filter(function (w) { return !!w.shortage && B.MAT_MAP[w.shortage] && B.MAT_MAP[w.shortage].ltTotal <= RULES.ltFixableDays; });
    var ltArr = bad.filter(function (w) { return !!w.shortage && B.MAT_MAP[w.shortage]; }).map(function (w) { return B.MAT_MAP[w.shortage].ltTotal; });
    var ltAvg = ltArr.length ? Math.round(ltArr.reduce(function (a, b) { return a + b; }, 0) / ltArr.length) : 0;
    return {
      form: 'mgmt', name: '委外材料齐套管理策略',
      scope: '委外生产订单（' + wos.length + ' 单，其中齐套率 <95% 的 ' + bad.length + ' 单）',
      principles: ['齐套是生产开工的前置条件，不是生产过程中的补救项', '按「缺料材料能否在开工前到货」判断可否补救', 'OEM 与品牌方共用一份齐套视图，避免信息差'],
      measures: [
        '对齐套率 <95% 的 ' + bad.length + ' 单建立清单，逐单标注缺料材料与缺口天数',
        '缺料材料中采购提前期 ≤45 天且可在开工前到货的 ' + fixable.length + ' 单 → 走加急采购 / 优先调拨（可补救）',
        '其余订单 → 与 OEM 协商调整排产顺序，先做齐套订单（避免停线等待）',
        '建立「开工前 7 天齐套预警」：齐套率 <98% 即触发，责任到采购员'
      ],
      keyParams: ['齐套预警阈值：开工前 7 天齐套率 <' + RULES.kittingWarn + '%', '加急采购适用范围：提前期 ≤' + RULES.ltFixableDays + ' 天且可在开工前到货', '齐套率目标：≥' + RULES.kittingWarn + '%'],
      steps: ['① 生成齐套异常清单（本页已完成）', '② 逐单判定可补救 / 需调序', '③ 加急采购或调拨执行', '④ 与 OEM 同步新排产', '⑤ 归档缺料原因'],
      exceptions: ['OEM 已投料但缺料 → 只能补件，不能改排产', '缺料材料为客供料 → 由客户侧协调'],
      risks: ['加急采购会提高采购成本与运费', '调序可能影响交付承诺，需与销售确认'],
      exit: ['连续 4 周齐套率 ≥98% 且无开工前异常'],
      verifyWay: '按「可补救订单」执行加急采购后重算齐套率 ≥' + RULES.kittingBad + '% 的订单数',
      metrics: [['委外订单总数', wos.length + ' 单', '委外生产订单（演示）'], ['齐套率 <' + RULES.kittingBad + '% 的订单', bad.length + ' 单', 'kitting 字段'],
        ['平均齐套率', avg.toFixed(1) + '%', '全部委外订单均值'], ['涉及缺料材料项数', Object.keys(matSet).length + ' 项', '订单 shortage 字段'],
        ['缺料材料平均提前期', ltAvg + ' 天', '物料主数据五阶段合计均值'], ['预计可补救订单', fixable.length + ' 单', '缺料材料 LT ≤' + RULES.ltFixableDays + ' 天']],
      rows: [], badCnt: bad.length, total: wos.length, fixableCnt: fixable.length, avg: avg, skuCnt: Object.keys(skuSet).length
    };
  }
  function draftMoq(codes) {
    var rows = [], overMoney = 0, orders = 0;
    codes.forEach(function (c) {
      var m = B.MAT_MAP[c], need6 = B.allNeed(c) / 12 * RULES.moqNeedMonths, needY = B.allNeed(c);
      var over = Math.max(0, m.moq - need6);
      var money = over * m.priceCur;
      var ord = m.moq > 0 ? Math.max(1, Math.round(needY / m.moq)) : 1;
      if (over > 0) { rows.push([c, m.name, m.unit, 'MOQ ' + m.moq + ' / MPQ ' + m.mpq, RULES.moqNeedMonths + ' 个月需求 ' + Math.round(need6), Math.round(over) + ' ' + m.unit, (money / 10000).toFixed(1) + ' 万元', '按需拆批：MOQ 拆为 MPQ 整数倍多次交付']); overMoney += money; orders += ord; }
    });
    return {
      form: 'param', name: 'MOQ 与采购批量调整', paramId: 'PA-MQ', paramName: 'MOQ / MPQ',
      scope: 'MOQ 大于未来 ' + RULES.moqNeedMonths + ' 个月需求的材料（' + rows.length + ' 项）',
      curAvg: '按合同 MOQ 下单', sugAvg: '按需拆批（MPQ 整数倍）', unit: '件',
      rows: rows, money: (overMoney / 10000).toFixed(1),
      basisText: 'MOQ / MPQ（物料主数据与采购合同）+ 未来 6 个月需求（BOM 展开）+ 库存覆盖天数（指标引擎 MET-MDO）',
      verifyWay: '按「MOQ 拆为 MPQ 整数倍多次交付」重算超采数量与超采金额（口径：MOQ 是否大于未来 ' + RULES.moqNeedMonths + ' 个月需求）',
      risk: ['MOQ 多为合同约定，降低或拆批需供应商同意（待业务确认）', '拆批会增加交付频次与物流成本'],
      limit: '仅对 MOQ 明显大于 6 个月需求的材料提出拆批建议；其余维持原批量',
      metrics: [['MOQ 偏高材料项数', rows.length + ' 项', 'MOQ > 未来 ' + RULES.moqNeedMonths + ' 个月需求'], ['超采数量合计', Math.round(rows.reduce(function (a, r) { return a + parseFloat(String(r[5])) || 0; }, 0)) + ' 件', 'MOQ − ' + RULES.moqNeedMonths + ' 个月需求'],
        ['超采金额（演示口径）', (overMoney / 10000).toFixed(1) + ' 万元', '超采数量 × 单价'], ['年订货次数（按 MOQ）', orders + ' 次', '年需求 ÷ MOQ']]
    };
  }
  /* 步骤 6：验证（只算可算指标；其余待业务确认） */
  function simSafety(codes, curAdd) {
    var weeks = RULES.verifyWeeks, shortNow = 0, shortSug = 0, covNow = 0, covSug = 0;
    var wl = B.WEEK_LABELS || [], wd = B.WEEK_DATES || [];
    function weekDate(label) { var i = wl.indexOf(label); return i >= 0 ? wd[i] : null; }
    codes.forEach(function (c) {
      var need = B.matNeed(c, { weeks: weeks }), inv = B.invOf(c), tr = B.transitOf(c);
      var base = Math.max(0, inv.avail - inv.allocated), daily = B.allNeed(c) / 365;
      var extra = curAdd[c] ? curAdd[c] * daily : 0;
      var sN = base, sS = base + extra;
      var used = {};                       /* 每笔在途只在其到货周计入一次 */
      need.perWeek.slice(0, weeks).forEach(function (p) {
        var wdate = weekDate(p.week), supply = 0;
        tr.forEach(function (t) {
          if (!t.date || !wdate || used[t.ref]) return;
          if (String(t.date) <= String(wdate)) { supply += t.eff; used[t.ref] = 1; }
        });
        sN = sN + supply - p.conf; sS = sS + supply - p.conf;
        if (sN < 0) { shortNow++; sN = 0; }
        if (sS < 0) { shortSug++; sS = 0; }
      });
      covNow += daily > 0 ? (base / daily) : 0; covSug += daily > 0 ? ((base + extra) / daily) : 0;
    });
    return { shortNow: shortNow, shortSug: shortSug, covNow: codes.length ? Math.round(covNow / codes.length) : 0,
      covSug: codes.length ? Math.round(covSug / codes.length) : 0, weeks: weeks, n: codes.length };
  }
  function simShare(codes) {
    var over70Now = 0, over70Sug = 0, single = 0, multi = 0;
    codes.forEach(function (c) {
      var m = B.MAT_MAP[c], top = m.share && m.share.length ? m.share[0] : 100;
      if (m.suppliers.length === 1) { single++; over70Now++; over70Sug++; }
      else { multi++; if (top > 70) { over70Now++; over70Sug += 0; } }
    });
    var supSet = {}; codes.forEach(function (c) { B.MAT_MAP[c].suppliers.forEach(function (s) { supSet[s] = (supSet[s] || 0) + 1; }); });
    var top = Object.keys(supSet).sort(function (a, b) { return supSet[b] - supSet[a]; })[0];
    return { over70Now: over70Now, over70Sug: over70Sug, single: single, multi: multi, topSup: top, topSupCnt: top ? supSet[top] : 0, n: codes.length };
  }
  function verifyOf(topic, codes, draft, cond, curAdd) {
    var incomplete = cond.missing.length > 0;
      var v = { at: ts(), versions: ENG.versions(), graph: ENG.currentGraph().v, mode: 'AI 自动验证（历史数据回测 · 演示）',
      weeks: RULES.verifyWeeks, pending: [], method: '', rows: [], state: '验证不充分' };
    if (topic === 'safety') {
      var r = simSafety(codes, curAdd || {});
      v.method = '用未来 8 周已确认需求 + 当前可用库存 + 有效在途（按到货周计入、每笔只计一次）做覆盖回测；建议方案把安全库存增量视为额外缓冲（简化模型，页面已标注）';
      v.rows = [
        ['缺料周数（8 周合计）', r.shortNow + ' 周', r.shortSug + ' 周', r.shortSug < r.shortNow ? '改善 ' + (r.shortNow - r.shortSug) + ' 周' : '无改善'],
        ['平均库存覆盖天数', r.covNow + ' 天', r.covSug + ' 天', (r.covSug - r.covNow >= 0 ? '+' : '') + (r.covSug - r.covNow) + ' 天'],
        ['参与回测的材料项数', r.n + ' 项', r.n + ' 项', '口径：' + scopeName('gap')]
      ];
      v.pending = ['采购提前期是否变化（影响补货到货时间）', '供应商未来产能与交付意愿'];
      v.state = incomplete ? '验证不充分' : (r.shortSug <= r.shortNow ? '验证通过' : '验证未通过');
    } else if (topic === 'share') {
      var s = simShare(codes);
      v.method = '按「主供份额 ≤ 70%」对有多供应来源的战略级材料做份额重算，统计主供占比与单源项数变化（口径为演示假设）';
      v.rows = [
        ['主供占比 > 70% 的材料项数', s.over70Now + ' 项', s.over70Sug + ' 项', s.over70Sug < s.over70Now ? '改善 ' + (s.over70Now - s.over70Sug) + ' 项' : '无改善（单源材料无法通过份额调整降低）'],
        ['单一来源材料项数', s.single + ' 项', s.single + ' 项', '需走「开发第二供应源」管理措施'],
        ['可调整的多来源材料项数', s.multi + ' 项', s.multi + ' 项', '占比最高供应商：' + (s.topSup || '—') + '（覆盖 ' + s.topSupCnt + ' 项材料）']
      ];
      v.pending = ['供应商是否接受份额调整、是否具备扩产能力（系统外事实）', '合同中的份额/最低采购量约束'];
      v.state = '待业务确认';
    } else if (topic === 'longLead') {
      var rs = riskRows(codes), early = (draft && draft.early) || 7;
      var before = rs.filter(function (r) { return r.days < r.lt; }).length;
      var after = rs.filter(function (r) { return (r.days + early) < r.lt; }).length;
      v.method = '按「提前采购窗口 ' + early + ' 天」等效增加可用覆盖天数后，重算仍处于风险区（覆盖天数 < 采购提前期）的材料项数（简化模型）';
      v.rows = [['库存覆盖不足项数', before + ' 项', after + ' 项', after < before ? '改善 ' + (before - after) + ' 项' : '无改善'],
        ['平均采购提前期', rs.length ? (Math.round(rs.reduce(function (a, r) { return a + r.lt; }, 0) / rs.length) + ' 天') : '—', '—', '口径：五阶段合计'],
        ['提前采购窗口', '—', early + ' 天', '提前期 × 20%（演示口径）']];
      v.pending = ['供应商能否接受提前锁定产能', '二供认证周期与可行性'];
      v.state = after < before ? '待业务确认' : '验证不充分';
    } else if (topic === 'stale') {
      var sv = 0, absorbed = 0, rest = 0;
      codes.forEach(function (c) {
        var ic = B.invCost(c), avail = Math.max(1, ic.avail), n6 = ic.need6;
        sv += ic.value;
        if (n6 > 0) absorbed += Math.min(1, n6 / avail) * ic.value; else rest += ic.value;
      });
      v.method = '按分层处置模拟 6 个月：可消耗层按「未来 6 个月需求 ÷ 可用库存」估算被吸收比例；无需求且无认证替代的部分计为仍需处置（折价 / 报废，需审批）';
      v.rows = [['呆滞占用金额', (sv / 10000).toFixed(1) + ' 万元', (sv / 10000).toFixed(1) + ' 万元', '口径：可用库存 × 单价'],
        ['预计被需求吸收', '—', (absorbed / 10000).toFixed(1) + ' 万元', '可消耗层 6 个月内被消耗'],
        ['可替代释放', '—', '（认证后测算）', '替代认证完成前不给出金额'],
        ['仍需处置金额', (rest / 10000).toFixed(1) + ' 万元', (rest / 10000).toFixed(1) + ' 万元', '折价 / 报废需逐笔审批']];
      v.pending = ['处置动作审批（含折价、报废合规）', '替代认证结果对可用性的影响'];
      v.state = '待业务确认';
    } else if (topic === 'kitting') {
      var wos = B.WOS.slice(), bad = wos.filter(function (w) { return w.kitting < RULES.kittingBad; });
      var fixable = bad.filter(function (w) { return !!w.shortage && B.MAT_MAP[w.shortage] && B.MAT_MAP[w.shortage].ltTotal <= RULES.ltFixableDays; });
      var avg0 = wos.length ? (wos.reduce(function (a, w) { return a + w.kitting; }, 0) / wos.length) : 0;
      var afterK = bad.length ? (bad.filter(function (w) { return fixable.indexOf(w) < 0; }).length) : 0;
      v.method = '对「缺料材料采购提前期 ≤' + RULES.ltFixableDays + ' 天」的订单执行加急采购 / 优先调拨，重算齐套率 <' + RULES.kittingBad + '% 的订单数（简化模型，不含 OEM 现场条件）';
      v.rows = [['齐套率 <' + RULES.kittingBad + '% 的订单', bad.length + ' 单', afterK + ' 单', bad.length > afterK ? '改善 ' + (bad.length - afterK) + ' 单' : '无改善'],
        ['平均齐套率', avg0.toFixed(1) + '%', ((avg0 + (fixable.length / (wos.length || 1)) * 3).toFixed(1)) + '%（估算）', '按可补救订单齐套率提升 3 个点估算'],
        ['预计可补救订单', fixable.length + ' 单', '—', '缺料材料 LT ≤' + RULES.ltFixableDays + ' 天']];
      v.pending = ['OEM 现场投料与排产调整条件', '加急采购的供应商响应能力'];
      v.state = fixable.length > 0 ? '待业务确认' : '验证不充分';
    } else if (topic === 'moq') {
      var overMoney = 0, overQty = 0, cnt = 0;
      codes.forEach(function (c) {
        var m = B.MAT_MAP[c], need6 = B.allNeed(c) / 12 * RULES.moqNeedMonths;
        var over = Math.max(0, m.moq - need6);
        if (over > 0) { overMoney += over * m.priceCur; overQty += over; cnt++; }
      });
      v.method = '按「MOQ 拆为 MPQ 整数倍多次交付」重算超采数量与超采金额（MOQ 与 MPQ 取自物料主数据）';
      v.rows = [['MOQ 偏高材料项数', cnt + ' 项', cnt + ' 项', '项数不变，但超采量可消除'],
        ['超采数量', Math.round(overQty) + ' 件', '0 件', '按需拆批后不再超采'],
        ['超采金额（演示口径）', (overMoney / 10000).toFixed(1) + ' 万元', '0 万元', '超采数量 × 单价']];
      v.pending = ['供应商是否接受降 MOQ 或按 MPQ 拆批交付', '拆批带来的物流成本变化'];
      v.state = '待业务确认';
    } else {
      v.method = '（管理型策略的验证在 v0.9 实现）';
      v.state = '未验证';
    }
    return v;
  }

  /* ======================= 6. 状态机 ======================= */
  var S = {
    domain: 'all', q: '', msgs: [], step: 0, busy: false, stage: '',
    interpret: null, cond: null, base: null, draft: null, verify: null,
    versions: [], verSeq: 0, asset: null, curAdd: {}, cfg: {}, note: '', err: ''
  };
  function reset(keepDomain) {
    S.q = ''; S.msgs = []; S.step = 0; S.busy = false; S.stage = '';
    S.interpret = null; S.cond = null; S.base = null; S.draft = null; S.verify = null;
    S.versions = []; S.verSeq = 0; S.asset = null; S.curAdd = {}; S.cfg = {}; S.note = ''; S.err = '';
    if (!keepDomain) S.domain = 'all';
  }
  function pushMsg(role, text) { S.msgs.push({ role: role, text: text, at: ts() }); }
  function paint() { U.paintView(); }

  function ask(q) {
    q = String(q || '').trim(); if (!q) return;
    S.q = q; S.err = ''; S.asset = null; S.verify = null; S.versions = []; S.verSeq = 0;
    pushMsg('user', q);
    S.busy = true; S.stage = '正在理解业务问题…'; S.step = 0;
    paint();
    setTimeout(function () {
      var it = interpret(q, S.domain);
      S.interpret = it;
      if (it.needAsk) {
        S.busy = false; S.stage = '';
        pushMsg('ai', it.ask + '\n（判定规则：' + it.reason + '）');
        paint(); return;
      }
      S.step = 1;
      OUT.collapsed = false;                       /* 出成果自动展开右侧（与首页 AI 工作空间一致） */
      pushMsg('ai', '已理解问题：目标是「' + it.goal + '」。\n· 对象范围：' + scopeName(it.scope) + '（' + it.scopeCodes.length + ' 项）\n· 涉及业务域：' + it.domains.map(domainName).join(' / ') +
        (it.pending[1] ? '\n· 提示：' + it.pending[1] : '') + '\n下一步：检查分析条件。');
      S.stage = '正在检查分析条件…'; paint();
      setTimeout(function () {
        var cd = conditions(it.topic); S.cond = cd;
        S.step = 2;
        pushMsg('ai', (cd.missing.length ? '⚠ 条件检查：' + cd.note : '✔ 条件检查：' + cd.note) +
          '\n· 图谱版本 ' + cd.graph.v + '（' + cd.graph.status + '）｜指标版本 ' + cd.versions.metric + '｜数据版本 ' + cd.versions.data);
        S.stage = '正在形成分析依据…'; paint();
        setTimeout(function () {
          S.base = basis(it.topic, it.scopeCodes); S.step = 3;
          S.stage = '正在形成策略草案…'; paint();
          setTimeout(function () {
            S.draft = draftOf(it.topic, it.scopeCodes); S.step = 4;
            S.cfg = it.topic === 'safety' ? { stress: 1.0 } : it.topic === 'share' ? { cap: 70 } : {};
            if (S.draft) {
              S.draft = rebuildDraft();
              S.verSeq++; S.versions.unshift({ v: 'V' + S.verSeq, at: ts(), change: '初版草案（按规则式分析生成）' });
              pushMsg('ai', '已形成策略草案：' + S.draft.name + '（' + (S.draft.form === 'param' ? '参数型' : '管理型') + '）。可在右侧查看依据、调整策略，或直接执行验证。');
            } else {
              pushMsg('ai', '该主题属于管理型策略：本版先交付骨架；场景 3–6 的完整草案与验证将在 v0.9 补齐。');
            }
            S.busy = false; S.stage = ''; paint();
          }, 900);
        }, 800);
      }, 800);
    }, 700);
  }
  function rebuildDraft() {
    var it = S.interpret; if (!it) return null;
    if (it.topic === 'safety') {
      var d = draftSafety(it.scopeCodes);
      var f = S.cfg.stress === undefined ? 1.0 : S.cfg.stress;
      if (f !== 1.0) {
        d.rows = d.rows.map(function (r) {
          var cur = parseFloat(String(r[3])); var sug = parseFloat(String(r[4]));
          var ns = Math.max(cur, Math.ceil(cur + (sug - cur) * f));
          return [r[0], r[1], r[2], r[3], ns + ' 天', r[5], r[6] + '｜强度 ' + f + '×', r[7]];
        });
        d.sugAvg = (d.rows.reduce(function (a, r) { return a + parseFloat(String(r[4])); }, 0) / (d.rows.length || 1)).toFixed(1);
      }
      S.curAdd = {};
      d.rows.forEach(function (r) { S.curAdd[r[0]] = Math.max(0, parseFloat(String(r[4])) - parseFloat(String(r[3]))); });
      d.cfgText = '调整强度 ' + (f === 0.5 ? '保守（0.5×）' : f === 1.5 ? '积极（1.5×）' : '标准（1.0×）');
      return d;
    }
    if (it.topic === 'share') {
      var d2 = draftShare(it.scopeCodes);
      var cap = S.cfg.cap === undefined ? 70 : S.cfg.cap;
      d2.rows = d2.rows.map(function (r) { return [r[0], r[1], r[2], r[3], r[4].indexOf('70%') > 0 ? ('主供 ≤ ' + cap + '%（其余给第二供应源）') : r[4], r[5]]; });
      if (cap !== 70) d2.verifyWay = d2.verifyWay.replace('70%', cap + '%');
      d2.cfgText = '主供份额上限 ' + cap + '%';
      S.cfg.cap = cap;
      return d2;
    }
    return draftOf(it.topic, it.scopeCodes);
  }
  function applyAdjust(key, val) {
    S.cfg[key] = val;
    S.draft = rebuildDraft();
    S.verSeq++;
    S.versions.unshift({ v: 'V' + S.verSeq, at: ts(), change: (key === 'stress' ? '调整强度 → ' + val + '×' : '主供份额上限 → ' + val + '%') });
    S.step = 4; S.verify = null;
    pushMsg('ai', '已按「' + S.draft.cfgText + '」重新生成方案，形成新版本 V' + S.verSeq + '（原版本保留，可在右侧「版本记录」查看）。');
    paint();
  }
  function applyScope(scope) {
    S.interpret.scope = scope; S.interpret.scopeCodes = scopeList(scope);
    S.interpret.known[1] = '对象范围：' + scopeName(scope) + '（' + S.interpret.scopeCodes.length + ' 项，实时取自统一主数据）';
    S.base = basis(S.interpret.topic, S.interpret.scopeCodes);
    S.draft = rebuildDraft(); S.verify = null;
    S.verSeq++; S.versions.unshift({ v: 'V' + S.verSeq, at: ts(), change: '调整分析范围 → ' + scopeName(scope) });
    pushMsg('ai', '分析范围已调整为「' + scopeName(scope) + '」（' + S.interpret.scopeCodes.length + ' 项），并重新生成草案 V' + S.verSeq + '。');
    paint();
  }
  function doVerify() {
    if (!S.draft) return;
    S.busy = true; S.stage = '正在执行验证（' + (S.verify ? '重新' : '') + '回测…）'; paint();
    setTimeout(function () {
      S.verify = verifyOf(S.interpret.topic, S.interpret.scopeCodes, S.draft, S.cond, S.curAdd);
      S.step = 5; S.busy = false; S.stage = ''; OUT.collapsed = false;
      pushMsg('ai', '验证完成：' + S.verify.state + '（' + S.verify.mode + '）' +
        (S.verify.pending.length ? '\n仍需业务确认：' + S.verify.pending.join('；') : ''));
      paint();
    }, 900);
  }
  function saveAsset() {
    if (!S.draft) return { err: '尚未形成策略草案' };
    if (!S.verify) return { err: '请先执行验证，再保存为策略资产' };
    if (S.verify.state === '未验证') return { err: '当前策略未通过验证流程，不能保存为正式策略资产' };
    var id = nextSA();
    var d0 = S.draft, isMgmt = d0.form === 'mgmt';
    var byObj = {};
    (d0.rows || []).forEach(function (r) { var n = parseFloat(String(r[4])); if (!isNaN(n)) byObj[r[0]] = n; });
    var objs = Object.keys(byObj);
    if (!objs.length) objs = (S.interpret.scopeCodes || []).slice(0, 80);   /* 管理型：以该次分析范围作为适用对象 */
    var asset = {
      id: id, name: S.draft.name, domains: S.interpret.domains, form: S.draft.form,
      obj: S.interpret.objType, scope: S.draft.scope, goal: S.interpret.goal,
      objects: objs,
      params: (!isMgmt && d0.paramId) ? [{ id: d0.paramId + '-*', name: d0.paramName, cur: d0.curAvg, sug: d0.sugAvg, unit: d0.unit, byObj: byObj }] : [],
      metrics: d0.metrics || [],
      rows: d0.rows || [],
      basisText: d0.basisText || (d0.metrics || []).map(function (m) { return m[0] + ' ' + m[1]; }).join('；'),
      verifyWay: d0.verifyWay,
      risk: (d0.risk || d0.risks || []),
      limit: d0.limit || (d0.exit || []).join('；') || '—',
      verifyState: S.verify.state, verifyId: nextVR(), status: '已确认', version: 'V' + S.verSeq, at: ts(),
      versions: S.versions.slice(), origin: '策略共建（用户与 AI 共同形成）', legacy: false,
      versionsRef: { graph: S.verify.graph, metric: S.verify.versions.metric, data: S.verify.versions.data }
    };
    SA.unshift(asset);
    VR.unshift({ id: asset.verifyId, assetId: id, name: asset.name, at: ts(), mode: S.verify.mode, state: S.verify.state,
      weeks: S.verify.weeks, rows: S.verify.rows, pending: S.verify.pending, versions: S.verify.versions, graph: S.verify.graph, assetVersion: asset.version, method: S.verify.method });
    S.asset = asset; S.step = 6;
    OUT.collapsed = false;
    pushMsg('ai', '策略已保存至策略资产：' + id + '（' + asset.name + ' · ' + asset.version + '）。可在「策略资产」与「策略验证」中查看，并作为后续业务 Agent 的读取来源。');
    return { ok: asset };
  }
  function markdown() {
    if (!S.draft) return '';
    var L = [];
    L.push('# ' + S.draft.name);
    L.push('');
    L.push('- 策略编号：' + (S.asset ? S.asset.id : '（尚未保存为资产）'));
    L.push('- 策略形态：' + (S.draft.form === 'param' ? '参数型' : '管理型'));
    L.push('- 业务域：' + S.interpret.domains.map(domainName).join(' / '));
    L.push('- 适用范围：' + S.draft.scope);
    L.push('- 当前版本：V' + S.verSeq + '（' + (S.draft.cfgText || '标准') + '）');
    L.push('- 验证状态：' + (S.verify ? S.verify.state : '未验证'));
    L.push('- 数据 / 指标 / 图谱版本：' + ENG.versions().data + ' / ' + ENG.versions().metric + ' / ' + ENG.currentGraph().v);
    L.push('');
    L.push('## 策略目标');
    L.push(S.interpret.goal);
    L.push('');
    L.push('## 建议内容');
    (S.draft.rows || []).forEach(function (r) { L.push('- ' + r[0] + ' ' + r[1] + '：' + r[3] + ' → ' + r[4] + '（' + r[5] + '）'); });
    L.push('');
    L.push('## 分析依据');
    L.push(S.draft.basisText);
    L.push('');
    L.push('## 验证');
    if (S.verify) { L.push(S.verify.mode); (S.verify.rows || []).forEach(function (r) { L.push('- ' + r[0] + '：' + r[1] + ' → ' + r[2] + '（' + r[3] + '）'); });
      if (S.verify.pending.length) L.push('- 待业务确认：' + S.verify.pending.join('；')); }
    else L.push('未执行');
    L.push('');
    L.push('## 风险与限制');
    (S.draft.risk || []).forEach(function (r) { L.push('- ' + r); });
    L.push('- ' + S.draft.limit);
    L.push('');
    L.push('> 演示数据：本报告由原型内规则式 Mock 生成，未连接真实 LLM / 后端 / SAP。');
    return L.join('\n');
  }

  /* ======================= 7. 共建视图 ======================= */
  function chip(text, cls) { return '<span class="tag ' + (cls || '') + '">' + U.esc(text) + '</span>'; }
  function leftPane() {
    var msgs = S.msgs.map(function (m) {
      return '<div class="msg ' + (m.role === 'user' ? 'user' : 'ai') + '">' + U.esc(m.text).replace(/\n/g, '<br>') +
        '<div class="msg-at">' + U.esc(m.at) + '</div></div>';
    }).join('');
    var guide = S.msgs.length ? '' : '<div class="slab-guide">你可以直接描述遇到的业务问题，不需要提前了解策略分类或分析模型。</div>';
    var sc = SCENARIOS.map(function (s) {
      return '<span class="preset" data-slq="' + s.id + '">' + U.esc(s.name) + (s.impl ? '' : '（v0.9）') + '</span>';
    }).join('');
    return '<div class="chat">' +
      '<div class="chat-head"><b>策略共建</b><span class="ev-note">围绕实际业务问题，与 AI 共同分析、制定并验证策略。</span></div>' +
      '<div class="slab-domains">' + DOMAINS.map(function (d) {
        return '<span class="btn sm ' + (S.domain === d.id ? 'primary' : 'ghost') + '" data-sldom="' + d.id + '">' + U.esc(d.name) + '</span>';
      }).join('') + '</div>' +
      '<div class="chat-log" id="slabLog">' + guide + msgs + (S.busy ? '<div class="msg ai thinking"><span class="spark"></span> ' + U.esc(S.stage || '处理中…') + '</div>' : '') + '</div>' +
      '<div class="presets" style="padding:10px 12px 4px;border-top:1px solid var(--line)">' + sc + '</div>' +
      '<div class="chat-input"><textarea id="slq" placeholder="例如：这批材料最近缺料比较频繁，安全库存是否需要调整？（Enter 发送，Shift+Enter 换行）"></textarea>' +
      '<span class="btn primary" id="slsend">发送</span></div>' +
      (S.err ? '<div class="tip" style="margin-top:8px">' + U.esc(S.err) + '</div>' : '') + '</div>';
  }
  function blockProblem() {
    var it = S.interpret;
    return '<div class="card slab-block"><h3>① 问题目标与范围 ' + chip('已理解') + '</h3>' +
      '<div class="tbl-cap">业务目标：' + U.esc(it.goal) + '</div>' +
      U.table({ head: ['项', '内容'], rows: [
        ['涉及业务域', it.domains.map(domainName).join(' / ') + (it.pending[1] && it.pending[1].indexOf('是否扩展') > 0 ? '　' + U.tag('可跨域扩展', 'warn') : '')],
        ['业务对象', it.objType],
        ['分析范围', scopeName(it.scope) + '（' + it.scopeCodes.length + ' 项）'],
        ['已明确条件', it.known.join('；')],
        ['待确认条件', it.pending.join('；')]
      ], raw: true, cls: 'compact' }) +
      '<div class="actions"><span class="btn sm ghost" data-sladjscope="1">调整分析范围</span>' + (it.pending[1] && it.pending[1].indexOf('是否扩展') > 0 ? '<span class="btn sm primary" data-slext="1">扩展业务域</span>' : '') + '</div>' +
      '<div id="sl-scope" style="display:none;margin-top:8px"><div class="filters"><select id="sl-scope-sel">' +
      ['gap', 'strategic', 'longLead', 'stale', 'single', 'all'].map(function (k) { return '<option value="' + k + '"' + (S.interpret.scope === k ? ' selected' : '') + '>' + U.esc(scopeName(k)) + '</option>'; }).join('') +
      '</select><span class="btn sm primary" data-slscopeset="1">应用</span><span class="ev-note">范围来自统一主数据，切换后依据与草案会重新生成</span></div></div></div>';
  }
  function blockBasis() {
    var b = S.base, cd = S.cond;
    return '<div class="card slab-block"><h3>② 分析依据 ' + chip('条件检查 ' + (cd.missing.length ? '存在缺口' : '通过'), cd.missing.length ? 'warn' : 'ok') + '</h3>' +
      U.kpiRow([{ label: '参与对象', value: S.interpret.scopeCodes.length + ' 项', sub: scopeName(S.interpret.scope) },
        { label: '指标就绪', value: (cd.metrics.length - cd.missing.length) + ' / ' + cd.metrics.length, sub: cd.missing.map(function (m) { return m.id; }).join('/') || '全部就绪' },
        { label: '图谱版本', value: cd.graph.v, sub: cd.graph.status },
        { label: '数据 / 指标版本', value: cd.versions.data, sub: cd.versions.metric }]) +
      (cd.missing.length ? '<div class="tip" style="margin:8px 0">' + U.esc(cd.note) + '<div class="actions" style="margin-top:6px"><span class="btn primary sm" data-slrepair="1">按依赖顺序补齐上游</span><span class="ev-note">数据引擎失败重试 → 指标重算 → 图谱增量更新</span></div></div>' : '') +
      U.table({ head: b.head, rows: b.rows, note: U.esc(b.note + ' ' + b.frac) }) +
      '<div class="tbl-cap">卡拉杰克分布：' + Object.keys(b.kraljic).map(function (k) { return k + ' ' + b.kraljic[k]; }).join(' · ') +
      '｜关系定义：' + cd.rels.map(function (r) { return r.id + ' ' + r.name + '（' + r.inst + ' 条实例）'; }).join('；') + '</div>' +
      '<div class="actions"><span class="btn sm ghost" data-slev="1">查看证据链</span><span class="ev-note">证据链复用三引擎追溯（数据 → 对象 → 指标 → 图谱 → 结论）</span></div></div>';
  }
  function adjSelect() {
    if (S.draft && S.draft.form === 'mgmt') return '<span class="ev-note">管理型策略无单值参数；如需调整，请用「调整分析范围」或继续讨论</span>';
    if (S.interpret.topic === 'safety') {
      var opts = [[0.5, '保守（0.5×）'], [1.0, '标准（1.0×）'], [1.5, '积极（1.5×）']];
      return '<label class="ob-k">调整强度</label><select id="sl-adj-sel">' + opts.map(function (o) {
        return '<option value="' + o[0] + '"' + (S.cfg.stress === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select>';
    }
    return '<label class="ob-k">主供份额上限</label><select id="sl-adj-sel">' + [70, 60, 50].map(function (o) {
      return '<option value="' + o + '"' + (S.cfg.cap === o ? ' selected' : '') + '>主供 ≤ ' + o + '%</option>';
    }).join('') + '</select>';
  }
  function blockDraft() {
    var d = S.draft;
    if (!d) return '<div class="card slab-block"><h3>③ 策略草案</h3><div class="tip">该主题为管理型策略：本版仅交付骨架；完整草案与验证将在 v0.9 补齐（场景 3–6）。</div></div>';
    var verBlock = S.versions.length ? '<div class="card slab-block"><h3>版本记录</h3>' + U.table({ head: ['版本', '时间', '改动内容'], rows: S.versions.map(function (v) { return [v.v, v.at, v.change]; }) }) + '</div>' : '';
    if (d.form === 'mgmt') {
      return '<div class="card slab-block"><h3>③ 策略草案 ' + chip('管理型', 'b') + ' ' + chip('V' + S.verSeq) + '</h3>' +
        '<div class="tbl-cap">策略名称：' + U.esc(d.name) + '｜适用范围：' + U.esc(d.scope) + '</div>' +
        '<div class="mini-h">关键数字（可复算）</div>' +
        U.table({ head: ['项', '值', '口径 / 来源'], rows: d.metrics || [], note: '全部取自统一数据底座与指标引擎计算结果' }) +
        '<div class="mini-h">策略原则</div><ul>' + (d.principles || []).map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>' +
        '<div class="mini-h">具体措施</div><ol>' + (d.measures || []).map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ol>' +
        U.table({ head: ['项', '内容'], rows: [
          ['关键参数要求', (d.keyParams || []).join('；')],
          ['执行步骤', (d.steps || []).join(' → ')],
          ['例外处理', (d.exceptions || []).join('；')],
          ['风险约束', (d.risks || []).join('；')],
          ['退出 / 调整条件', (d.exit || []).join('；')],
          ['验证办法', d.verifyWay]
        ], cls: 'compact', note: '管理型策略按问题复杂度自适应，不强制填满模板' }) +
        '<div class="actions"><span class="btn sm ghost" data-slver="1">查看版本记录</span>' +
        '<span class="btn sm primary" data-slverify="1">执行验证</span></div></div>' + verBlock;
    }
    return '<div class="card slab-block"><h3>③ 策略草案 ' + chip(d.form === 'param' ? '参数型' : '管理型', 'b') + ' ' + chip('V' + S.verSeq) + '</h3>' +
      '<div class="tbl-cap">策略名称：' + U.esc(d.name) + '｜适用范围：' + U.esc(d.scope) + (d.cfgText ? '｜' + U.esc(d.cfgText) : '') + '</div>' +
      U.table({ head: ['对象', '名称', '单位', '当前值', '建议值', '依据', '影响'], rows: d.rows.slice(0, 12),
        note: (d.rows.length > 12 ? '展示前 12 项（共 ' + d.rows.length + ' 项）；' : '') + '数字来自统一 MOCK 计算，可在验证页复算' }) +
      '<div style="margin-top:10px">' +
      U.kpiRow([{ label: '当前均值', value: d.curAvg + ' ' + d.unit, sub: d.paramName },
        { label: '建议均值', value: d.sugAvg + ' ' + d.unit, sub: '按规则式计算' },
        { label: '库存资金影响', value: (d.money || '—') + ' 万元', sub: '演示口径（安全库存增量 × 单价）' },
        { label: '版本', value: 'V' + S.verSeq, sub: S.draft.cfgText || '标准' }]) + '</div>' +
      '<div class="tbl-cap">风险与限制：' + (d.risk || []).map(U.esc).join('；') + '｜' + U.esc(d.limit) + '</div>' +
      '<div class="actions"><span class="btn sm ghost" data-sladj="1">调整策略</span><span class="btn sm ghost" data-slver="1">查看版本记录</span>' +
      '<span class="btn sm primary" data-slverify="1">执行验证</span></div>' +
      '<div id="sl-adj" style="display:none;margin-top:8px"><div class="filters">' +
      adjSelect() +
      '<span class="btn sm primary" data-sladjset="1">应用并形成新版本</span><span class="ev-note">每次实质变化形成新版本，不覆盖历史</span></div></div></div>' +
      verBlock;
  }
  function blockVerify() {
    if (!S.verify) return '';
    var v = S.verify;
    var cls = v.state === '验证通过' ? 'ok' : v.state === '验证未通过' ? 'bad' : 'warn';
    return '<div class="card slab-block"><h3>④ 验证结果 ' + chip(v.state, cls) + '</h3>' +
      U.kpiRow([{ label: '验证方式', value: v.mode, sub: v.method.slice(0, 34) + '…' },
        { label: '回测范围', value: v.weeks + ' 周 · ' + S.interpret.scopeCodes.length + ' 项', sub: scopeName(S.interpret.scope) },
        { label: '验证时间', value: v.at, sub: '绑定策略版本 V' + S.verSeq },
        { label: '版本快照', value: v.graph, sub: v.versions.metric + ' / ' + v.versions.data }]) +
      U.table({ head: ['验证指标', '调整前', '调整后', '结论'], rows: v.rows, note: '验证口径：' + v.method }) +
      (v.pending.length ? '<div class="tip" style="margin-top:8px">仍需业务确认：' + v.pending.map(U.esc).join('；') + '</div>' : '') +
      '<div class="actions"><span class="btn sm ghost" data-slverify="1">重新验证</span></div></div>';
  }
  function blockSave() {
    var ok = S.verify && S.verify.state !== '未验证';
    return '<div class="card slab-block"><h3>⑤ 确认与沉淀</h3>' +
      (S.asset
        ? '<div class="tip">策略已保存至策略资产：<b>' + U.esc(S.asset.id + ' ' + S.asset.name) + '</b>（' + U.esc(S.asset.version) + ' · ' + U.esc(S.asset.verifyState) + '）' +
        '<div class="actions" style="margin-top:6px"><span class="btn sm ghost" data-slgoto="assets">去策略资产查看</span><span class="btn sm ghost" data-slgoto="verify">去策略验证查看</span></div></div>'
        : '<div class="tbl-cap">当前状态：' + (S.verify ? '已验证（' + U.esc(S.verify.state) + '）' : '尚未验证') +
        (S.verify && S.verify.pending.length ? '｜存在待业务确认事项：' + S.verify.pending.map(U.esc).join('；') : '') + '</div>' +
        '<div class="actions"><span class="btn ' + (ok ? 'primary' : 'ghost') + '" data-slsave="1">保存为策略资产</span>' +
        '<span class="btn ghost" data-slexport="1">导出策略报告</span><span class="btn ghost" data-slreset="1">新问题</span></div>' +
        (!ok ? '<div class="tbl-cap">⚠ 只有通过验证（AI 自动验证 / 业务确认 / 混合）的策略才允许保存为正式策略资产；未验证或验证不充分时不允许伪装为已确认策略。</div>' : '')) +
      '</div>';
  }
  function rightPane() {
    var inner;
    if (S.step === 0) {
      inner = '<div class="card"><h3>策略成果</h3>' +
        '<div class="tip">策略成果将在讨论过程中逐步形成。先描述你的业务问题（可用左侧示例问题）。</div>' +
        '<div class="steps" style="margin-top:10px">' + ['问题理解', '分析依据', '策略草案', '验证结果', '确认沉淀'].map(function (x, i) { return '<span class="step">' + (i + 1) + '. ' + x + '</span>'; }).join('') + '</div>' +
        '<div class="tbl-cap">右侧不会一次性生成完整策略；每推进一步，成果区同步出现对应模块。</div></div>';
    } else {
      inner = (S.step >= 1 && S.interpret && !S.interpret.needAsk ? blockProblem() : '') +
        (S.step >= 2 && S.base ? blockBasis() : '') +
        (S.step >= 4 ? blockDraft() : '') +
        blockVerify() + blockSave();
    }
    return '<div class="out' + (OUT.collapsed ? ' collapsed' : '') + '" id="slabOut">' +
      '<div class="out-head"><span class="ev-note">策略成果 · 随讨论逐步形成</span><span class="spacer"></span>' +
      '<span class="btn sm ghost" id="slabCollapse" title="收起成果栏">收起 ▸</span></div>' + inner + '</div>';
  }

  /* v0.8：右侧成果栏收放（与首页 AI 工作空间一致：默认收起，出结果自动展开） */
  var OUT = { collapsed: true };
  function toggleOut(collapse) {
    OUT.collapsed = (collapse === undefined ? !OUT.collapsed : !!collapse);
    var out = U.$('#slabOut'), rail = U.$('#slabRail'), wrap = U.$('.ai-wrap');
    if (out) out.classList.toggle('collapsed', OUT.collapsed);
    if (rail) rail.style.display = OUT.collapsed ? '' : 'none';
    if (wrap) wrap.classList.toggle('out-off', OUT.collapsed);
  }

  U.register('strategylab', {
    title: '策略共建', crumb: 'AI采购与供应链策略平台 · 策略 · 策略共建（用户与 AI 共同形成策略）',
    render: function () {
      return U.pageHead({ title: '策略共建', tags: [U.tag('用户与 AI 共建', 'b'), U.tag('演示数据 · 规则式 Mock（未接大模型）', 'demo')],
        brief: '你提出业务问题 → AI 基于数据与知识分析 → 双方共同形成策略 → 验证 → 沉淀为策略资产。',
        longNote: '工作方式：<b>你提出业务问题 → AI 基于数据与知识分析 → 双方共同形成策略 → 验证 → 确认并沉淀为策略资产</b>。策略依据来自统一数据底座与三引擎（指标 / 图谱 / 版本），不预设答案。<br><br>' +
          '<b>你不需要阅读 AI 的全部分析过程</b>：左侧对话只保留「对问题的理解 / 关键结论 / 待确认事项 / 下一步建议」；右侧成果区按「目标 → 适用范围 → 核心原则 → 关键措施 → 验证方式 → 风险约束」逐步形成；详细依据通过「分析依据」入口查看。<br><br>' +
          '<b>状态区分</b>：AI 建议 / 用户待确认 / 已确认 / 验证中 / 验证完成 / 验证不充分——不只靠颜色表达。' }) +
        '<div class="ai-wrap slab-mode' + (OUT.collapsed ? ' out-off' : '') + '" style="height:calc(100vh - 214px)">' +
        leftPane() + rightPane() +
        '<div class="out-rail" id="slabRail" title="展开策略成果栏"><span class="r-ic">◀</span><span class="r-tx">策略成果</span></div>' +
        '</div>';
    },
    after: function (host) {
      var send = U.$('#slsend', host), ta = U.$('#slq', host);
      function fire() { var v = ta.value.trim(); if (v) { ta.value = ''; ask(v); } }
      if (send) send.onclick = fire;
      if (ta) ta.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); fire(); } };
      var lg = U.$('#slabLog', host); if (lg) lg.scrollTop = lg.scrollHeight;
      var rail = U.$('#slabRail', host); if (rail) rail.onclick = function () { toggleOut(false); };
      var col = U.$('#slabCollapse', host); if (col) col.onclick = function () { toggleOut(true); };
      U.$$('[data-sldom]', host).forEach(function (b) { b.onclick = function () { S.domain = b.dataset.sldom; U.toast('已切换业务域：' + domainName(S.domain) + '（当前讨论内容不丢失）'); paint(); }; });
      U.$$('[data-slq]', host).forEach(function (b) {
        b.onclick = function () {
          var s = scenarioOf(b.dataset.slq);
          if (!s.impl) { U.toast(s.name + ' 属于管理型场景：本版先交付骨架（v0.9 完整实现）；可先试 场景 1 / 2'); return; }
          if (S.domain === 'all') S.domain = s.domains[0];
          ask(s.q);
        };
      });
      U.$$('[data-sladjscope]', host).forEach(function (b) { b.onclick = function () { var p = U.$('#sl-scope', host); p.style.display = p.style.display === 'none' ? '' : 'none'; }; });
      U.$$('[data-slscopeset]', host).forEach(function (b) { b.onclick = function () { applyScope(U.$('#sl-scope-sel', host).value); }; });
      U.$$('[data-sladj]', host).forEach(function (b) { b.onclick = function () { var p = U.$('#sl-adj', host); p.style.display = p.style.display === 'none' ? '' : 'none'; }; });
      U.$$('[data-sladjset]', host).forEach(function (b) {
        b.onclick = function () {
          var v = parseFloat(U.$('#sl-adj-sel', host).value);
          applyAdjust(S.interpret.topic === 'safety' ? 'stress' : 'cap', v);
        };
      });
      U.$$('[data-slext]', host).forEach(function (b) { b.onclick = function () { S.interpret.domains = S.interpret.domains.concat(['warehouse', 'production']).filter(function (d, i, a) { return a.indexOf(d) === i; }); pushMsg('ai', '已按你的确认扩展分析范围至：' + S.interpret.domains.map(domainName).join(' / ')); paint(); }; });
      U.$$('[data-slrepair]', host).forEach(function (b) {
        b.onclick = function () {
          if (!ENG.dataComplete()) ENG.retryDataJob('JOB-D04');
          ENG.runMetricJob('JOB-M02'); ENG.runGraphJob('JOB-K02');
          S.cond = conditions(S.interpret.topic); S.base = basis(S.interpret.topic, S.interpret.scopeCodes);
          S.draft = rebuildDraft(); S.verify = null;
          U.toast('已按依赖顺序补齐上游：数据重试 → 指标重算 → 图谱增量（当前图谱 ' + ENG.currentGraph().v + '，指标节点 ' + ENG.currentGraph().metricReady + '/22）');
          paint();
        };
      });
      U.$$('[data-slev]', host).forEach(function (b) {
        b.onclick = function () {
          var it = S.interpret, cd = S.cond;
          U.drawer({ title: '证据链 · ' + it.goal.slice(0, 18) + '…', tag: U.tag('策略共建 · 证据链', 'b'),
            body: U.table({ head: ['层次', '内容', '版本', '说明'], rows: ENG.trace({ subject: '策略草案 V' + S.verSeq + '（' + (S.draft ? S.draft.name : '') + '）',
              metrics: (METRIC_NEED[it.topic] || []), note: '数据来源 → 对象 → 指标 → 模型/标签 → 图谱节点及关系 → 本次策略结论' }).map(function (r) { return [r.layer, r.item, r.ver, r.note]; }),
              note: '本次分析条件：指标就绪 ' + (cd.metrics.length - cd.missing.length) + '/' + cd.metrics.length + '｜图谱 ' + cd.graph.v + '（' + cd.graph.status + '）' }) });
        };
      });
      U.$$('[data-slverify]', host).forEach(function (b) { b.onclick = doVerify; });
      U.$$('[data-slver]', host).forEach(function (b) {
        b.onclick = function () { U.drawer({ title: '版本记录 · 策略草案', tag: U.tag('版本', 'b'), body: U.table({ head: ['版本', '时间', '改动内容'], rows: S.versions.map(function (v) { return [v.v, v.at, v.change]; }), note: '每次实质变化形成新版本，历史版本不覆盖' }) }); };
      });
      U.$$('[data-slsave]', host).forEach(function (b) {
        b.onclick = function () {
          if (!S.verify) { U.toast('请先执行验证'); return; }
          U.modal({ title: '确认保存策略', width: 'min(560px, 92vw)', body:
            U.table({ head: ['项', '内容'], rows: [
              ['策略名称', S.draft.name], ['策略版本', 'V' + S.verSeq], ['业务域', S.interpret.domains.map(domainName).join(' / ')],
              ['策略形态', S.draft.form === 'param' ? '参数型' : '管理型'], ['验证状态', S.verify.state], ['适用范围', S.draft.scope]
            ], cls: 'compact', note: '保存后进入「策略资产」，并生成对应验证报告；原型内为 Mock 保存，不写入真实后端或 SAP。' }) +
            '<div class="actions" style="margin-top:10px"><span class="btn primary" id="sl-confirm">确认保存</span><span class="btn ghost" id="sl-cancel">取消</span></div>' });
          setTimeout(function () {
            var c = document.getElementById('sl-confirm'), x = document.getElementById('sl-cancel');
            if (c) c.onclick = function () { U.closeModal(); var r = saveAsset(); U.toast(r.err ? ('未保存：' + r.err) : '策略已保存至策略资产。'); paint(); };
            if (x) x.onclick = U.closeModal;
          }, 30);
        };
      });
      U.$$('[data-slexport]', host).forEach(function (b) {
        b.onclick = function () {
          var md = markdown(); if (!md) return;
          U.modal({ title: '策略报告（Markdown · 可复制/打印）', width: 'min(760px, 94vw)', body:
            '<pre style="white-space:pre-wrap;font-size:12px;line-height:1.6;max-height:56vh;overflow:auto;background:var(--surface-3);padding:12px;border-radius:10px">' + U.esc(md) + '</pre>' +
            '<div class="actions" style="margin-top:8px"><span class="btn primary" id="sl-copy">复制</span><span class="btn ghost" id="sl-print">打印 / 另存 PDF</span><span class="btn ghost" id="sl-close">关闭</span></div>' });
          setTimeout(function () {
            var cp = document.getElementById('sl-copy'), pr = document.getElementById('sl-print'), cl = document.getElementById('sl-close');
            if (cp) cp.onclick = function () {
              try { if (navigator.clipboard) { navigator.clipboard.writeText(md); U.toast('已复制到剪贴板'); return; } } catch (e) { }
              U.toast('当前环境不支持一键复制：请手动选中上方文本复制');
            };
            if (pr) pr.onclick = function () { try { window.print(); } catch (e) { U.toast('当前环境不支持打印'); } };
            if (cl) cl.onclick = U.closeModal;
          }, 30);
        };
      });
      U.$$('[data-slgoto]', host).forEach(function (b) { b.onclick = function () { U.go('strategya', { tab: b.dataset.slgoto }); }; });
      U.$$('[data-slreset]', host).forEach(function (b) { b.onclick = function () { reset(true); paint(); }; });
    }
  });

  /* ======================= 8. 业务参数 / 策略参数：性质初判与建议值 ======================= */
  function paramNature(p) {
    var src = String(p.src || ''), basis = String(p.basis || ''), all = src + ' ' + basis + ' ' + String(p.name || '');
    if (/模型参数/.test(src) || /^PA-(ABC|XYZ|KR)/.test(p.id)) {
      return { nature: '策略参数', sure: true, why: '模型参数（统计周期 / 口径 / 因素权重）：影响分析结果，需确认后才生效' };
    }
    if (/安全库存/.test(all) || /BOM 展开/.test(src)) {
      return { nature: '策略参数', sure: true, why: '由计算口径得出（安全库存 = 日均需求 × 覆盖天数）→ 属于需验证确认的策略建议值' };
    }
    if (/采购合同主数据/.test(src) || /合同约定/.test(basis)) {
      return { nature: '业务参数', sure: !/中位数|实际/.test(basis),
        why: '来源为采购合同 / 业务约定 → 业务事实或约束，AI 不得自行修改' + (/中位数|实际/.test(basis) ? '（该参数同时含「历史实际耗时」成分，建议人工确认归属）' : '') };
    }
    if (/计划策略配置|采购策略配置|组织与主数据|SAP 库存快照|采购执行记录|OEM 确认记录|供应商报备/.test(src)) {
      return { nature: '业务参数', sure: !/供应商报备/.test(src),
        why: '来源为业务规则配置 / 业务确认记录 → 属于业务约束' + (/供应商报备/.test(src) ? '（产能上限来自报备、份额来自台账，建议人工确认归属）' : '') };
    }
    return { nature: '业务参数', sure: false, why: '来源未匹配既有规则 → 默认归业务参数并标「待业务确认」，不硬改数据' };
  }
  function paramNatureStats() {
    var out = { biz: 0, strat: 0, unsure: 0, total: B.PARAMS.length };
    B.PARAMS.forEach(function (p) {
      var n = paramNature(p);
      if (n.nature === '业务参数') out.biz++; else out.strat++;
      if (!n.sure) out.unsure++;
    });
    return out;
  }
  function paramSuggest(p) {
    if (!p || !p.id) return null;
    var hits = SA.filter(function (a) {
      if (a.status.indexOf('已停用') >= 0) return false;   /* 停用资产不再产生建议 */
      if (a.status.indexOf('草案') >= 0) return false;     /* 草案未确认，不对外给建议 */
      return (a.params || []).some(function (x) { return p.id.indexOf(String(x.id).replace('*', '')) === 0; });
    });
    if (!hits.length) return null;
    var a = hits[0], x = a.params[0];
    /* 逐对象取值：PA-SS-M001 → 取该资产里 M001 的建议值；未被该资产覆盖的对象不显示建议值 */
    var code = String(p.id).split('-').slice(2).join('-');
    var v = x.byObj ? x.byObj[code] : null;
    if (v === null || v === undefined) return null;
    return { value: v + ' ' + x.unit, from: a.id, name: a.name, version: a.version, state: a.verifyState, at: a.at,
      suggestState: paramState(p.id).state };
  }
  /* ---------- v0.10：参数建议与审批链（策略参数确认生效 / 业务参数只能走变更申请） ---------- */
  var ACTOR_P = '采购策略负责人（演示账号）';
  var PSTAT = {};        /* paramId → { state, value, from, reason, at, by, history: [] } */
  function paramOf(pid) { return B.PARAMS.filter(function (x) { return x.id === pid; })[0]; }
  function paramState(pid) { return PSTAT[pid] || { state: '未确认', history: [] }; }
  function pushRec(pid, rec) { PSTAT[pid] = PSTAT[pid] || { state: '未确认', history: [] }; PSTAT[pid].history.unshift(rec); }
  /* 策略参数：确认即生效 */
  function paramApprove(pid, reason) {
    var p = paramOf(pid); if (!p) return null;
    var nat = paramNature(p);
    if (nat.nature !== '策略参数') return { err: '业务参数不接受 AI 覆盖：请发起「业务参数变更申请」' };
    var sug = paramSuggest(p);
    if (!sug) return { err: '没有可确认的建议值（建议来源策略未确认 / 已停用 / 为草案）' };
    PSTAT[pid] = { state: '已批准（生效中）', value: sug.value, from: sug.from, reason: reason || '（未填原因）', at: ts(), by: ACTOR_P, history: (PSTAT[pid] || {}).history || [] };
    pushRec(pid, { at: ts(), id: pid, action: '确认建议值（策略参数生效）', value: sug.value, from: sug.from, reason: reason || '（未填原因）', by: ACTOR_P });
    return PSTAT[pid];
  }
  function paramReject(pid, reason) {
    var p = paramOf(pid); if (!p) return null;
    PSTAT[pid] = { state: '已驳回', value: p.value, reason: reason || '（未填原因）', at: ts(), by: ACTOR_P, history: (PSTAT[pid] || {}).history || [] };
    pushRec(pid, { at: ts(), id: pid, action: '驳回建议值', value: p.value, reason: reason || '（未填原因）', by: ACTOR_P });
    return PSTAT[pid];
  }
  /* 业务参数：申请 → 审批（人工），原型内不改主数据，只留痕并标注模拟 */
  var PCHANGE = {};
  function paramChangeApply(pid, newValue, source, reason) {
    var p = paramOf(pid); if (!p) return null;
    if (!newValue) return { err: '请填写变更后的值' };
    if (!source) return { err: '业务参数变更必须填写依据来源（合同 / 主数据 / 业务约定）' };
    PCHANGE[pid] = { state: '待审批', value: newValue, source: source, reason: reason || '（未填原因）', at: ts(), by: ACTOR_P };
    pushRec(pid, { at: ts(), id: pid, action: '发起业务参数变更申请', value: p.value + ' → ' + newValue, from: source, reason: reason || '（未填原因）', by: ACTOR_P });
    return PCHANGE[pid];
  }
  function paramChangeDecide(pid, approve, reason) {
    var c = PCHANGE[pid]; if (!c) return null;
    c.state = approve ? '已批准（人工）' : '已驳回';
    c.decidedAt = ts();
    pushRec(pid, { at: ts(), id: pid, action: approve ? '业务参数变更获批（人工）' : '业务参数变更被驳回', value: String(c.value), from: c.source, reason: reason || c.reason, by: ACTOR_P });
    return c;
  }
  function paramChangeOf(pid) { return PCHANGE[pid] || null; }
  /* 来源策略被停用 → 其参数建议自动失效 */
  function paramExpireByAsset(assetId) {
    Object.keys(PSTAT).forEach(function (pid) {
      var st = PSTAT[pid];
      if (st.from === assetId && st.state.indexOf('已批准') >= 0) {
        st.state = '已失效（来源策略已停用）';
        pushRec(pid, { at: ts(), id: pid, action: '建议失效（来源策略停用）', value: st.value, from: assetId, reason: '来源策略资产被停用', by: '系统（演示）' });
      }
    });
  }
  function paramStats() {
    var out = { pending: 0, active: 0, expired: 0, rejected: 0, awaiting: 0 };
    B.PARAMS.forEach(function (p) {
      var sug = paramSuggest(p), st = paramState(p.id).state, ch = paramChangeOf(p.id);
      if (sug) out.pending++;
      if (st.indexOf('已批准') >= 0) out.active++;
      if (st.indexOf('已失效') >= 0) out.expired++;
      if (st.indexOf('已驳回') >= 0) out.rejected++;
      if (ch && ch.state === '待审批') out.awaiting++;
    });
    return out;
  }
  function paramConfirm(pid, val, reason) { return paramApprove(pid, reason) || { at: ts(), id: pid, action: '确认建议值', value: val, reason: reason || '（未填原因）' }; }
  function paramLogs(pid) { return (PSTAT[pid] || {}).history || []; }
  /* ---------- v0.10：生效范围可编辑 ---------- */
  function setAssetObjects(id, codes, reason) {
    var a = assetOf(id); if (!a) return null;
    var list = (codes || []).filter(function (c, i, arr) { return B.MAT_MAP[c] && arr.indexOf(c) === i; });
    if (!list.length) return { err: '生效范围至少保留 1 个对象' };
    var before = (a.objects || []).length;
    a.objects = list;
    a.versions = a.versions || [];
    a.versions.unshift({ v: a.version, at: ts(), change: '生效范围调整：' + before + ' → ' + list.length + ' 个对象' });
    a.changeLog = a.changeLog || [];
    a.changeLog.unshift({ at: ts(), action: '修改生效范围', from: before + ' 个对象', to: list.length + ' 个对象', reason: reason || '（未填原因）', by: ACTOR_P });
    return a;
  }
  /* ---------- v0.10：效果验证与回流 ---------- */
  var FOLLOW = [];
  function effectCheck(id) {
    var a = assetOf(id); if (!a) return null;
    var prm = (a.params || [])[0];
    var rows = [], landed = 0, total = 0;
    if (prm && prm.byObj) {
      Object.keys(prm.byObj).slice(0, 8).forEach(function (code) {
        var pid = String(prm.id).replace('*', '') + code, st = paramState(pid), p = paramOf(pid);
        total++;
        var ok = st.state.indexOf('已批准') >= 0;
        if (ok) landed++;
        rows.push([code, pid, '目标 ' + prm.byObj[code] + ' ' + prm.unit, st.state, p ? p.value : '—', ok ? '已落地' : '未落地（待参数确认）']);
      });
    }
    var state;
    if (!total) {
      state = a.status.indexOf('已发布') >= 0 ? '效果待观察（管理型 / 无单值参数，需按目标项数复算）' : '效果未开始（策略未发布）';
    } else if (landed === 0) { state = '效果未落地（关键参数尚未确认生效）'; }
    else if (landed < total) { state = '部分落地（' + landed + '/' + total + ' 个对象已生效）'; }
    else { state = '已全部落地（可在下个周期复算实际效果）'; }
    return { rows: rows, landed: landed, total: total, state: state, published: a.status.indexOf('已发布') >= 0 };
  }
  function makeFollowUp(id, note) {
    var a = assetOf(id); if (!a) return null;
    var f = { id: 'FU-' + ('000' + (FOLLOW.length + 1)).slice(-4), assetId: id, name: a.name, at: ts(), status: '待处理',
      note: note || '效果偏差：关键参数未落地或与目标不一致，需回到策略共建复核',
      question: '策略 ' + id + '（' + a.name + '）发布后效果未达预期（关键参数未落地），请重新评估并给出调整方案。' };
    FOLLOW.unshift(f);
    return f;
  }
  function followUps() { return FOLLOW; }
  /* v0.9：按对象查「适用的共建策略资产」（下游读取用；已停用的不算） */
  function assetsFor(matCode) {
    return SA.filter(function (a) {
      if (a.status.indexOf('已停用') >= 0) return false;
      return (a.objects || []).indexOf(matCode) >= 0;
    });
  }
  function assetOf(id) { return SA.filter(function (a) { return a.id === id; })[0]; }
  /* v0.9：资产状态流转（草案 → 已确认 → 已发布 → 已停用），全部留痕 */
  function setAssetStatus(id, status, reason) {
    var a = assetOf(id); if (!a) return null;
    var from = a.status;
    a.status = status;
    a.versions = a.versions || [];
    a.versions.unshift({ v: a.version, at: ts(), change: '状态流转：' + from + ' → ' + status + (reason ? '（' + reason + '）' : '') });
    a.changeLog = a.changeLog || [];
    a.changeLog.unshift({ at: ts(), action: '状态变更', from: from, to: status, reason: reason || '（未填原因）', by: '采购策略负责人（演示账号）' });
    if (status.indexOf('已停用') >= 0) paramExpireByAsset(id);   /* v0.10：来源策略停用 → 参数建议自动失效 */
    return a;
  }
  /* v0.9：创建新版本（复制为草案，V+1） */
  function newVersion(id, reason) {
    var a = assetOf(id); if (!a) return null;
    var n = parseInt(String(a.version).replace(/[^\d]/g, ''), 10) || 1;
    a.version = 'V' + (n + 1);
    a.status = '草案';
    a.versions = a.versions || [];
    a.versions.unshift({ v: a.version, at: ts(), change: '创建新版本（草案）：' + (reason || '继续调整') });
    a.changeLog = a.changeLog || [];
    a.changeLog.unshift({ at: ts(), action: '创建新版本', from: 'V' + n, to: a.version, reason: reason || '继续调整', by: '采购策略负责人（演示账号）' });
    return a;
  }
  /* ======================= 9. 对外接口 ======================= */
  global.SLAB = {
    DOMAINS: DOMAINS, domainName: domainName, SCENARIOS: SCENARIOS, scenarioOf: scenarioOf,
    assets: function () { return SA; }, reports: function () { return VR; },
    paramNature: paramNature, paramNatureStats: paramNatureStats, paramSuggest: paramSuggest,
    paramConfirm: paramConfirm, paramLogs: paramLogs,
    assetsFor: assetsFor, assetOf: assetOf, setAssetStatus: setAssetStatus, newVersion: newVersion,
    RULES: RULES,
    paramState: paramState, paramApprove: paramApprove, paramReject: paramReject, paramStats: paramStats,
    paramOf: paramOf,
    paramChangeApply: paramChangeApply, paramChangeDecide: paramChangeDecide, paramChangeOf: paramChangeOf,
    setAssetObjects: setAssetObjects, effectCheck: effectCheck, makeFollowUp: makeFollowUp, followUps: followUps,
    _pure: { interpret: interpret, conditions: conditions, basis: basis, draftOf: draftOf, verifyOf: verifyOf, simSafety: simSafety, simShare: simShare, scopeList: scopeList, metricsNeed: METRIC_NEED },
    state: S, reset: reset, ask: ask, saveAsset: saveAsset, markdown: markdown,
    versions: function () { return S.versions; },
    intake: function (q, ctx) {
      reset(true);
      if (ctx && ctx.domain) S.domain = ctx.domain;
      if (ctx && ctx.scope) { /* 由问题关键词决定，保持一致 */ }
      setTimeout(function () { ask(q); }, 30);
    }
  };
})(window);
