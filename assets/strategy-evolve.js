/* ============================================================================
 * v0.16 新增：策略验证与优化（闭环：效果验证 → AI 诊断 → 优化建议 → 候选方案验证 → 人工确认升版 → 新版本生效跟踪）
 *   ⚠ 不再使用「审批」概念：人工动作统一为「策略升版」（确认升版 / 调整后升版 / 不升版 / 暂缓升版）。
 *   ⚠ 正式策略与版本管理仍由「策略资产」承担（SLAB），本文件不重复建设版本管理。
 *   ⚠ 三类反馈分开记录：用户决策反馈 / 实际执行反馈 / 业务结果反馈。全部为 MOCK 演示数据。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK;
  function SL() { return global.SLAB; }

  /* ---------- ① 策略效果验证记录 ---------- */
  var VERIFY = [
    { id: 'VR-0001', stg: 'ST-01', name: '安全库存策略（14 天）', ver: 'V1.2', at: '2026-12-08 09:20', scope: '12 项材料（电子料为主）', dataVer: 'DATA-2026-12-08-B',
      execRate: '92%', execDetail: '11 / 12 项按策略正确执行', execIssue: 'M014 未按策略自动生成采购申请（人工改为加急采购）',
      biz: '缺料 2 项（M014 / M027）· 库存资金占用 +3.1%', result: '未达到预期', risk: 'M014 连续两个周期缺料', next: '已触发 AI 诊断 DG-0001' },
    { id: 'VR-0002', stg: 'ST-04', name: '供应商份额策略', ver: 'V1.3', at: '2026-12-06 10:05', scope: '3 家供应商（S03 / S07 / S11）', dataVer: 'DATA-2026-12-06-A',
      execRate: '100%', execDetail: '3 / 3 项按策略执行', execIssue: '—',
      biz: '交付及时率 94.2% → 95.1% · 采购金额分布符合目标', result: '达到预期', risk: '无', next: '保持监测' },
    { id: 'VR-0003', stg: 'SA-0001', name: '长周期材料提前采购', ver: 'V1.0', at: '2026-12-09 08:40', scope: '8 项长周期料', dataVer: 'DATA-2026-12-09-A',
      execRate: '—', execDetail: '执行情况可查（提前采购已下发）', execIssue: '—',
      biz: '数据不足：提前期参数尚未按最新批次更新', result: '数据不足，暂时无法判断', risk: '结论不确定，不编造判断', next: '待最新批次数据到位后重新验证' },
    { id: 'VR-0004', stg: 'ST-06', name: '呆滞库存治理策略', ver: 'V1.0', at: '2026-12-07 15:10', scope: '6 项长库龄料', dataVer: 'DATA-2026-12-07-A',
      execRate: '83%', execDetail: '5 / 6 项按策略处理', execIssue: 'M035 支架五金件未按期处置（业务暂缓）',
      biz: '呆滞金额 1083.9 万 → 1021.5 万（改善 5.8%）', result: '基本达到预期', risk: 'M035 库龄持续增长', next: '保持监测，必要时再触发诊断' }
  ];

  /* ---------- ② AI 诊断 ---------- */
  var DIAG = [
    { id: 'DG-0001', vr: 'VR-0001', problem: 'M014 缺料 2 周，安全库存策略未达成预期', objs: 'M014（材料）· S07（供应商）· 采购申请记录',
      cat: '策略执行问题 + 外部环境问题',
      root: '主因并非「安全库存天数不足」：① M014 的采购申请未按策略自动生成（人工改为加急）；② S07 交付延迟 6 天，超出承诺',
      basis: '采购台账（近 8 周）· 收货记录（S07 承诺 vs 实际到货）· 安全库存参数 PA-SS-M014 = 14 天 · 提前期实测 95 天（标准 78 天）',
      trust: '中等：执行偏差可确证；供应商延迟原因需业务核实',
      todo: '核实 S07 交付延迟原因；确认 M014 提前期是否已发生结构性变化',
      concl: '不宜直接通过「提高安全库存」掩盖执行与供应侧问题；但提前期上升确实抬高了风险，需一并评估' },
    { id: 'DG-0002', vr: 'VR-0003', problem: '长周期材料提前采购的效果无法验证', objs: '提前采购批次 · 提前期参数',
      cat: '数据问题', root: '提前期数据未更新到最新批次，导致库存目标与实际下单窗口口径不一致',
      basis: '指标口径（LT 五阶段实测）· 数据版本 DATA-2026-12-09-A',
      trust: '高：数据缺口可直接确认', todo: '先补齐提前期实测数据，再重新计算', concl: '数据不足时不出结论，不修改策略参数掩盖数据问题' }
  ];

  /* ---------- ③ AI 优化建议（含多方向方案） ---------- */
  var SUGGEST = [
    { id: 'SG-0001', stg: 'ST-01', name: '安全库存策略', ver: 'V1.2', at: '2026-12-08 11:20',
      reason: 'M014 供应风险上升，当前库存天数不足以覆盖提前期波动',
      basis: '提前期实测 95 天（标准 78 天）· 单源 · 近 8 周缺口 2 次 · S07 交付延迟 6 天',
      effect: '降低缺料概率（预计减少缺料 1–2 次 / 季度）', side: '库存资金占用上升', noAction: '缺料风险持续，可能影响成品交付',
      plans: [
        { p: 'A', t: '安全库存 14 → 21 天', good: '缺料风险明显下降', bad: '资金占用 +8.4%', rec: true },
        { p: 'B', t: '维持 14 天，提前锁定 S07 产能', good: '不增加库存', bad: '依赖供应商承诺兑现' },
        { p: 'C', t: '维持 14 天，加强采购订单交付跟踪', good: '成本最低', bad: '风险缓解有限' },
        { p: 'D', t: '先修正提前期参数（78 → 95 天），重新评估库存需求', good: '口径更准', bad: '需先核实数据' }
      ],
      alt: '替代方案：M003 已有已认证替代料，可评估改源以降低单源风险' },
    { id: 'SG-0002', stg: 'ST-04', name: '供应商份额策略', ver: 'V1.1', at: '2026-12-05 09:10',
      reason: 'S03 交付波动加大，原份额目标与实际表现不匹配',
      basis: '供应商画像（交付及时率 / 质量合格率）· 采购台账近 12 周',
      effect: '提升整体交付稳定性', side: '短期切换成本', noAction: '交付波动可能传导到成品交付',
      plans: [{ p: 'A', t: 'S03 份额 40% → 30%，S07 补足', good: '交付更稳', bad: '议价空间略降', rec: true },
        { p: 'B', t: '维持份额，增加月度交付考核', good: '无切换成本', bad: '见效慢' }], alt: '—' }
  ];

  /* ---------- ④ 候选方案 + 验证 ---------- */
  var CANDID = [
    { id: 'CD-0001', from: 'SG-0001', plan: 'A', stg: 'ST-01', name: '安全库存提升至 21 天（先覆盖 3 项高风险料）', oldVer: 'V1.2',
      params: '安全库存天数 14 → 21（范围：M014 / M027 / M033）',
      method: '历史回测（近 24 周）+ 情景模拟', dataVer: 'DATA-2026-12-08-B', range: '2026-06-01 ~ 2026-12-07',
      rows: [['安全库存', '14 天', '21 天'], ['预计缺料风险', '较高', '较低'], ['预计库存资金占用', '基准', '+8.4%（约 12.6 万元）'],
        ['回测缺料周数', '7 周', '2 周'], ['回测服务水平', '96.1%', '99.2%']],
      gain: '回测缺料周数 7 → 2 周；服务水平 +3.1pt', risk: '资金占用 +8.4%',
      concl: '在资金可承受前提下建议试用（先覆盖 3 项高风险料，小范围验证）', limits: '回测未包含 2027 春节停工；供应商交付波动未建模',
      status: '待人工决策' },
    { id: 'CD-0002', from: 'SG-0002', plan: 'A', stg: 'ST-04', name: 'S03 份额下调至 30%，S07 补足', oldVer: 'V1.1',
      params: '份额目标 S03 40% → 30%，S07 25% → 35%',
      method: '情景模拟（近 12 周交付数据）', dataVer: 'DATA-2026-12-05-A', range: '2026-09-01 ~ 2026-12-04',
      rows: [['S03 份额', '40%', '30%'], ['S07 份额', '25%', '35%'], ['预计交付及时率', '94.2%', '95.1%'], ['预计单价影响', '基准', '+0.6%']],
      gain: '交付及时率 +0.9pt', risk: '单价 +0.6%', concl: '建议升版并在下一周期验证', limits: '未考虑季度议价影响',
      status: '已升版' },
    { id: 'CD-0003', from: 'SG-0001', plan: 'B', stg: 'ST-01', name: '维持 14 天，提前锁定 S07 产能', oldVer: 'V1.2',
      params: '安全库存不变；新增产能锁定条款',
      method: '情景模拟', dataVer: 'DATA-2026-12-04-A', range: '近 8 周',
      rows: [['安全库存', '14 天', '14 天'], ['预计缺料风险', '较高', '中等（依赖承诺）'], ['资金占用', '基准', '基准']],
      gain: '不增加库存资金占用', risk: '依赖供应商承诺兑现', concl: '用户选择不升版（供应商已承诺加强产能保障）', limits: '承诺兑现率无历史数据',
      status: '已不升版' }
  ];

  /* ---------- ⑤ 人工升版决策 ---------- */
  var DECISION = [
    { id: 'DC-0001', cd: 'CD-0002', type: '确认升版', stg: 'ST-04', oldVer: 'V1.1', newVer: 'V1.3', by: '采购策略委员会（演示）', at: '2026-12-05 16:40',
      reason: '回测与情景模拟一致，单价影响可接受', adjust: '—', follow: '新版本生效 → 已进入下一轮效果验证（VR-0002，已达预期）' },
    { id: 'DC-0002', cd: 'CD-0001', type: '暂缓升版', stg: 'ST-01', oldVer: 'V1.2', newVer: '—', by: '采购负责人（演示）', at: '2026-12-09 14:10',
      reason: '等待 Q1 资金计划确认后再评估', adjust: '—', follow: '候选方案保留；正式策略仍为 V1.2（未提前修改）' },
    { id: 'DC-0003', cd: 'CD-0003', type: '不升版', stg: 'ST-01', oldVer: 'V1.2', newVer: '—', by: '采购负责人（演示）', at: '2026-12-04 11:30',
      reason: '供应商已承诺加强产能保障，暂不需要提高库存', adjust: '—', follow: 'AI 建议保留为历史记录；不升版 ≠ 策略失败，也不固化为通用规则' },
    { id: 'DC-0004', cd: 'CD-0001', type: '调整后升版', stg: 'ST-01', oldVer: 'V1.2', newVer: 'V1.4', by: '采购策略委员会（演示）', at: '2026-11-28 17:05',
      reason: '先小范围试用，避免一次性抬高整体库存', adjust: '适用范围由 12 项收窄为 3 项高风险料；安全库存 18 天（非 21 天）', follow: '调整后已重新验证并升版为 V1.4' }
  ];

  /* ---------- ⑥ 三类反馈 ---------- */
  var FEEDBACK = [
    { cd: 'CD-0003', userD: '不升版', userWhy: '供应商已承诺加强产能保障', userAt: '2026-12-04',
      execD: '未执行（维持 14 天）', execManual: '无', execNote: '—',
      bizPeriod: '不升版后 3 周', bizItems: '未发生缺料 · S07 按承诺交货 · 库存资金占用无明显增加',
      learn: '该情景下供应保障措施已覆盖风险 → AI 后续对同类情景应先评估供应保障方案（不把单次结果固化为通用规则）' },
    { cd: 'CD-0001', userD: '暂缓升版', userWhy: '等待 Q1 资金计划', userAt: '2026-12-09',
      execD: '待定（未执行）', execManual: '—', execNote: '正式策略保持 V1.2',
      bizPeriod: '—', bizItems: '—', learn: '资金约束需在下一次优化中纳入成本–风险权衡' },
    { cd: 'CD-0002', userD: '确认升版', userWhy: '回测与模拟一致', userAt: '2026-12-05',
      execD: '已执行（V1.3 参数已应用到 3 家供应商）', execManual: '无', execNote: '—',
      bizPeriod: '升版后 1 周', bizItems: '交付及时率 94.2% → 95.1%（改善）', learn: '升版有效，可作为同类场景参考' }
  ];

  /* ---------- ⑦ AI 学习场景 ---------- */
  var LEARN = [
    { id: 'LC-01', title: '场景一：用户拒绝提高安全库存，业务结果良好',
      steps: 'AI 建议 14 → 21 天 → 用户「不升版」（原因：供应商已承诺加强产能保障）→ 后续 3 周未发生缺料、S07 按承诺交货、资金占用无明显增加',
      ai: '理解「供应保障措施已覆盖风险」→ 后续同类情景优先评估供应保障方案；<b>但不把单次结果固化为通用规则</b>（不能因此认为所有物料都不需要提高安全库存）' },
    { id: 'LC-02', title: '场景二：用户拒绝提高安全库存，后续发生缺料',
      steps: 'AI 建议 14 → 21 天 → 用户「不升版」（原因：暂时资金紧张）→ 后续 M014 发生缺料',
      ai: '<b>不直接归因于「用户拒绝」</b>：重新诊断（是否真因安全库存不足 / 供应商延期 / 需求突增 / 采购未按时执行 / 替代保障措施失效）→ 保留资金约束，在下一轮优化中做成本–风险平衡' },
    { id: 'LC-03', title: '场景三：用户接受建议并升版，但执行效果不好',
      steps: 'AI 建议 14 → 21 天 → 用户「确认升版」→ 后续缺料仍存在、库存明显增加',
      ai: '判断「<b>升版 ≠ 有效</b>」：核查新策略是否真正执行 / 提前期是否准确 / 供应商是否履约 / 是否存在需求预测偏差 → 必要时改变策略方向，而不是继续机械提高安全库存' }
  ];

  /* ---------- 状态与工具 ---------- */
  var F = { sel: 'CD-0001' };
  function cand(id) { return CANDID.filter(function (c) { return c.id === id; })[0] || null; }
  function decisionOf(cd) { return DECISION.filter(function (d) { return d.cd === cd; })[0] || null; }
  function badge(st) {
    var m = { '待人工决策': 'warn', '已升版': 'ok', '已不升版': 'bad', '已暂缓': 'warn' };
    return U.tag(st, m[st] || '');
  }

  /* ---------- 页 1：闭环总览 ---------- */
  function loopPane() {
    var wait = CANDID.filter(function (c) { return c.status === '待人工决策'; }).length;
    var bad = VERIFY.filter(function (v) { return v.result === '未达到预期' || v.result === '存在潜在风险'; }).length;
    var st = U.statBar([
      { label: '生效策略（策略资产）', value: (SL() && SL().assets ? SL().assets().length : 0) + ' 项', sub: '正式版本由其统一管理' },
      { label: '本轮效果验证', value: VERIFY.length, sub: '未达预期 ' + bad + ' 项', tone: bad ? 'warn' : 'ok' },
      { label: 'AI 诊断 / 优化建议', value: DIAG.length + ' / ' + SUGGEST.length, sub: '建议均含多方向方案' },
      { label: '待人工决策候选', value: wait, tone: wait ? 'warn' : 'ok', sub: '确认升版后才产生新版本' }
    ]);
    var flow = '<div class="filters" style="flex-wrap:wrap;gap:6px">' +
      ['正式策略生效', '策略执行', '效果验证', 'AI 诊断', '优化建议', '候选方案验证', '人工确认升版', '新版本生效与跟踪']
        .map(function (s, i) { return '<span class="tag ' + (i === 6 ? 'b' : '') + '">' + (i + 1) + '. ' + U.esc(s) + '</span>'; }).join('<span class="ev-note">→</span>') + '</div>';
    var vrows = VERIFY.map(function (v) {
      return ['<span class="ev-btn" data-sev-vr="' + v.id + '">' + v.id + '</span>', v.stg + ' ' + v.name, v.ver, v.at, v.execRate, v.biz, v.result, v.next];
    });
    var drows = DIAG.map(function (d) {
      return ['<span class="ev-btn" data-sev-diag="' + d.id + '">' + d.id + '</span>', d.vr, d.problem, d.cat, d.trust, d.todo];
    });
    return st +
      '<div class="mini-h">闭环链路（当前关注「人工确认升版」环节）</div>' + flow +
      '<div class="mini-h">① 策略效果验证（执行情况 与 实际效果 分开判断）</div>' +
      U.table({ head: ['验证记录', '策略（正式版本）', '版本', '验证时间', '执行情况', '实际业务结果', '验证结论', '后续动作'], rows: vrows, raw: true,
        note: '共 ' + VERIFY.length + ' 条｜<b>策略执行情况（有没有被执行）</b> ≠ <b>策略实际效果（业务有没有变好）</b>；数据不足时明确写「暂时无法判断」，不编造结论' }) +
      '<div class="mini-h">② AI 问题诊断（先判断问题来自哪里，再谈改策略）</div>' +
      U.table({ head: ['诊断记录', '关联验证', '发现的问题', '根因分类', '可信程度', '建议核实事项'], rows: drows, raw: true,
        note: '诊断范围：数据 / 指标 / 分析模型 / 策略执行 / 策略本身 / 外部环境 / 业务约束——<b>问题来自数据或模型时，不得靠改策略参数掩盖</b>' }) +
      '<div class="mini-h">③ AI 优化建议（含多方向方案，不是一律提高库存）</div>' +
      U.table({ head: ['建议', '策略', '原版本', '为什么调整', '预期改善', '可能副作用'], raw: true,
        rows: SUGGEST.map(function (s) {
          return ['<span class="ev-btn" data-sev-sg="' + s.id + '">' + s.id + '</span>', s.name, s.ver, s.reason, s.effect, s.side];
        }), note: '共 ' + SUGGEST.length + ' 条建议，含 ' + SUGGEST.reduce(function (a, s) { return a + s.plans.length; }, 0) + ' 个方案（A/B/C/D）' });
  }

  /* ---------- 页 2：候选方案与升版 ---------- */
  function candidPane() {
    var c = cand(F.sel) || CANDID[0];
    var d = decisionOf(c.id);
    var rows = CANDID.map(function (x) {
      return ['<span class="ev-btn" data-sev-pick="' + x.id + '">' + x.id + '</span>', x.stg + ' ' + x.name, x.oldVer, x.method, x.gain, x.risk, badge(x.status)];
    });
    var cmp = U.table({ head: ['比较项目', '原策略 ' + c.oldVer, '候选方案'], cls: 'compact', rows: c.rows,
      note: '验证方法：' + c.method + '｜数据范围 ' + c.range + '｜数据版本 ' + c.dataVer + '｜<b>以上为模拟验证数据</b>，不代表真实业务结果' });
    var tail = (c.status === '待人工决策')
      ? '<div class="actions" style="margin-top:10px">' +
        '<span class="btn primary sm" data-sev-act="confirm">确认升版</span>' +
        '<span class="btn sm" data-sev-act="adjust">调整后升版</span>' +
        '<span class="btn sm ghost" data-sev-act="reject">不升版</span>' +
        '<span class="btn sm ghost" data-sev-act="defer">暂缓升版</span>' +
        '<span class="ev-note">未确认升版前，当前正式策略始终生效；<b>不会因生成候选方案而提前修改正式策略</b></span></div>'
      : '<div class="tip">该候选方案已决策：<b>' + U.esc(c.status) + '</b>' + (d ? '（' + U.esc(d.type) + ' · ' + U.esc(d.at) + ' · ' + U.esc(d.reason) + '）' : '') + '</div>';
    return U.statBar([
      { label: '候选方案', value: CANDID.length, sub: '待决策 ' + CANDID.filter(function (x) { return x.status === '待人工决策'; }).length },
      { label: '当前选中', value: c.id + '（方案 ' + c.plan + '）', sub: c.stg + ' · 原版本 ' + c.oldVer },
      { label: '验证结论', value: c.status === '待人工决策' ? '待人工决策' : c.status, tone: c.status === '已升版' ? 'ok' : '', sub: c.gain },
      { label: '潜在风险', value: c.risk, tone: 'warn', sub: '数据局限：' + c.limits }
    ]) +
      U.table({ head: ['候选方案', '策略与内容', '原版本', '验证方法', '预期收益', '潜在风险', '状态'], rows: rows, raw: true,
        note: '共 ' + CANDID.length + ' 个候选方案｜点方案编号查看对比验证与升版决策' }) +
      '<div class="mini-h">候选方案对比验证 · ' + U.esc(c.id) + '【' + U.esc(c.name) + '】</div>' +
      '<div class="tbl-cap">参数变化：' + U.esc(c.params) + '</div>' + cmp +
      '<div class="tbl-cap">验证结论：' + U.esc(c.concl) + '</div>' + tail +
      '<div class="mini-h">人工升版决策记录（决策 / 原因 / 调整 / 新版本全部留痕）</div>' +
      U.table({ head: ['决策', '候选方案', '决策类型', '决策人', '时间', '原版本 → 新版本', '决策原因', '人工调整', '后续跟踪'],
        rows: DECISION.map(function (x) { return [x.id, x.cd, x.type, x.by, x.at, x.oldVer + ' → ' + x.newVer, x.reason, x.adjust, x.follow]; }),
        note: '共 ' + DECISION.length + ' 条｜<b>策略版本号在正式升版时确定</b>；候选方案使用候选编号，不提前冒充正式版本' });
  }

  /* ---------- 页 3：反馈与学习 ---------- */
  function learnPane() {
    var frows = FEEDBACK.map(function (f) {
      return [f.cd, f.userD, f.userWhy, f.execD, f.execManual, f.bizPeriod + '：' + f.bizItems];
    });
    return U.statBar([
      { label: '反馈记录', value: FEEDBACK.length, sub: '三类反馈分开记录' },
      { label: '学习场景', value: LEARN.length, sub: '拒绝 / 拒绝后缺料 / 升版后效果不佳' },
      { label: '不升版', value: FEEDBACK.filter(function (f) { return f.userD === '不升版'; }).length, sub: '不等于策略失败或建议错误' },
      { label: '升版并改善', value: FEEDBACK.filter(function (f) { return f.userD === '确认升版'; }).length, tone: 'ok', sub: '升版 ≠ 有效，须跟踪结果' }
    ]) +
      '<div class="mini-h">三类反馈（用户决策 / 实际执行 / 业务结果，不可混为一谈）</div>' +
      U.table({ head: ['候选方案', '用户决策', '决策原因', '实际执行', '人工干预', '业务结果'], rows: frows,
        note: '<b>用户接受建议 ≠ 建议已执行；建议已执行 ≠ 业务效果良好</b>｜每条反馈的学习结论见下方场景' }) +
      LEARN.map(function (l) {
        return '<div class="mini-h">' + U.esc(l.title) + '</div>' +
          '<div class="tip">过程：' + U.esc(l.steps) + '</div>' +
          '<div class="tbl-cap">AI 学习：' + l.ai + '</div>';
      }).join('') +
      '<div class="mini-h">学习机制约束</div>' +
      U.table({ head: ['约束', '说明'], cls: 'compact', rows: [
        ['不固化单次结果', '一次拒绝不写进永久业务规则；同类情景仍会重新评估'],
        ['不重复打扰', 'AI 建议保留为历史记录，不得对同一建议反复要求确认'],
        ['区分归因', '不把「用户拒绝」直接当作缺料原因，须重新诊断'],
        ['不掩盖数据问题', '问题来自数据 / 指标 / 模型时，不以调整策略参数掩盖']
      ] });
  }

  /* ---------- 决策动作 ---------- */
  function nextId() { return 'DC-' + ('000' + (DECISION.length + 1)).slice(-4); }
  function act(kind) {
    var c = cand(F.sel); if (!c) return;
    if (c.status !== '待人工决策') { U.toast('该候选方案已决策（' + c.status + '），不重复打扰'); return; }
    var now = '2026-12-11 17:20';
    if (kind === 'confirm') {
      var nv = 'V' + (parseFloat(String(c.oldVer).replace('V', '')) + 0.1).toFixed(1);
      c.status = '已升版';
      DECISION.push({ id: nextId(), cd: c.id, type: '确认升版', stg: c.stg, oldVer: c.oldVer, newVer: nv, by: '采购策略委员会（演示）', at: now,
        reason: '接受 AI 优化建议（人工确认）', adjust: '—', follow: '新版本 ' + nv + ' 已生效 → 进入下一轮效果验证' });
      U.toast('已确认升版：' + c.stg + ' ' + c.oldVer + ' → ' + nv + '（新版本由策略资产统一管理）');
    } else if (kind === 'adjust') {
      var nv2 = 'V' + (parseFloat(String(c.oldVer).replace('V', '')) + 0.2).toFixed(1);
      c.status = '已升版';
      DECISION.push({ id: nextId(), cd: c.id, type: '调整后升版', stg: c.stg, oldVer: c.oldVer, newVer: nv2, by: '采购负责人（演示）', at: now,
        reason: '人工调整参数与范围后升版', adjust: '安全库存 21 → 18 天；适用范围收窄为 2 项高风险料', follow: '调整内容已留痕，并重新验证后升版' });
      U.toast('已调整后升版（参数与范围按人工修改，调整内容已留痕）');
    } else if (kind === 'reject') {
      c.status = '已不升版';
      DECISION.push({ id: nextId(), cd: c.id, type: '不升版', stg: c.stg, oldVer: c.oldVer, newVer: '—', by: '采购负责人（演示）', at: now,
        reason: '（示例：当前供应保障措施已足够）', adjust: '—', follow: '正式策略保持 ' + c.oldVer + '；AI 建议保留为历史记录，不固化为规则' });
      U.toast('已选择不升版（原策略继续生效；不升版 ≠ 策略失败）');
    } else {
      c.status = '已暂缓';
      DECISION.push({ id: nextId(), cd: c.id, type: '暂缓升版', stg: c.stg, oldVer: c.oldVer, newVer: '—', by: '采购负责人（演示）', at: now,
        reason: '（示例：等待资金 / 需求条件成熟）', adjust: '—', follow: '候选方案保留，待条件成熟再评估' });
      U.toast('已暂缓升版（候选方案保留，正式策略不变）');
    }
    U.paintView();
  }

  /* ---------- 注册视图（覆盖 views-strategy-assets.js 的 strategyverify） ---------- */
  var TABS = [{ id: 'loop', label: '闭环总览' }, { id: 'candid', label: '候选方案与升版' }, { id: 'learn', label: '反馈与学习' }];
  function tabs(tab, list) {
    return '<div class="tabs">' + list.map(function (t) {
      return '<span class="tab ' + (t.id === tab ? 'active' : '') + '" data-tab="' + t.id + '">' + U.esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  U.register('strategyverify', {
    title: '策略验证与优化', crumb: 'AI采购与供应链策略平台 · 分析与策略 · 策略验证与优化',
    tabs: TABS,
    render: function (p, tab) {
      tab = tab || 'loop';
      var body = tab === 'loop' ? loopPane() : tab === 'candid' ? candidPane() : learnPane();
      return U.pageHead({
        title: '策略验证与优化', tags: [U.tag('分析与策略', 'b'), U.tag('演示数据 · 未接大模型', 'demo')],
        brief: '观察正式策略的执行与结果 → AI 诊断与建议 → 候选方案验证 → 人工确认升版 → 新版本持续跟踪。',
        longNote: '<b>闭环</b>：正式策略 → 策略执行 → 效果验证 → AI 诊断 → 优化建议 → 候选方案验证 → <b>人工确认升版</b> → 新版本生效 → 持续验证（持续循环，不是一次性流程）。<br><br>' +
          '<b>职责边界</b>：正式策略与版本管理由「策略资产」承担，本页<b>不重复建设版本管理</b>；本页只做策略进化（验证 / 诊断 / 建议 / 候选验证 / 升版决策）。<br><br>' +
          '<b>不使用「审批」概念</b>：人工动作统一为「策略升版」——确认升版 / 调整后升版 / 不升版 / 暂缓升版；策略版本号在正式升版时确定。<br><br>' +
          '<b>三类反馈分开</b>：用户决策反馈 ≠ 实际执行反馈 ≠ 业务结果反馈；接受建议不代表已执行，已执行不代表效果良好。'
      }) + tabs(tab, TABS) + body;
    },
    after: function (host, p, tab) {
      tab = tab || 'loop';
      U.$$('.tab', host).forEach(function (t) { if (t.dataset.bohub) return; t.onclick = function () { U.go('strategyverify', { tab: t.dataset.tab }); }; });
    }
  });

  global.SEV = { verify: function () { return VERIFY.slice(); }, diag: function () { return DIAG.slice(); }, suggest: function () { return SUGGEST.slice(); },
    candid: function () { return CANDID.slice(); }, decision: function () { return DECISION.slice(); }, feedback: function () { return FEEDBACK.slice(); },
    learn: function () { return LEARN.slice(); }, state: F, act: act };

  /* ---------- 交互（document 级委托） ---------- */
  function inView(el) { var v = U.$('#view'); return v && v.contains(el); }
  function hit(e, s) { var el = e.target.closest ? e.target.closest(s) : null; return (el && inView(el)) ? el : null; }
  document.addEventListener('click', function (e) {
    var el;
    if ((el = hit(e, '[data-sev-pick]'))) { F.sel = el.dataset.sevPick; U.paintView(); return; }
    if ((el = hit(e, '[data-sev-act]'))) { act(el.dataset.sevAct); return; }
    if ((el = hit(e, '[data-sev-vr]'))) {
      var v = VERIFY.filter(function (x) { return x.id === el.dataset.sevVr; })[0]; if (!v) return;
      U.drawer({ title: U.esc('效果验证 · ' + v.id), tag: U.tag(v.result, v.result === '达到预期' ? 'ok' : (v.result === '未达到预期' ? 'bad' : 'warn')),
        body: U.table({ head: ['项', '内容'], cls: 'compact', rows: [
          ['策略 / 正式版本', v.stg + ' ' + v.name + ' · ' + v.ver], ['验证时间', v.at], ['验证范围', v.scope], ['数据版本', v.dataVer],
          ['策略执行情况', v.execRate + '｜' + v.execDetail], ['执行偏差', v.execIssue], ['实际业务结果', v.biz],
          ['验证结论', v.result], ['异常与风险', v.risk], ['后续动作', v.next]
        ], note: '<b>执行情况与效果分开判断</b>；数据不足时必须写明「暂时无法判断」' }) });
      return;
    }
    if ((el = hit(e, '[data-sev-diag]'))) {
      var d = DIAG.filter(function (x) { return x.id === el.dataset.sevDiag; })[0]; if (!d) return;
      U.drawer({ title: U.esc('AI 诊断 · ' + d.id), tag: U.tag(d.cat, 'warn'),
        body: U.table({ head: ['项', '内容'], cls: 'compact', rows: [
          ['关联验证', d.vr], ['发现的问题', d.problem], ['对应业务对象', d.objs], ['根因分类', d.cat],
          ['可能根因', d.root], ['判断依据（证据）', d.basis], ['判断可信程度', d.trust], ['建议核实事项', d.todo], ['诊断结论', d.concl]
        ], note: '数据 / 指标 / 模型类问题不得用「改策略参数」掩盖' }) });
      return;
    }
    if ((el = hit(e, '[data-sev-sg]'))) {
      var s = SUGGEST.filter(function (x) { return x.id === el.dataset.sevSg; })[0]; if (!s) return;
      U.drawer({ title: U.esc('优化建议 · ' + s.id + ' ' + s.name), tag: U.tag('含 ' + s.plans.length + ' 个方案', 'b'),
        body: U.table({ head: ['项', '内容'], cls: 'compact', rows: [
          ['当前正式策略', s.name], ['当前正式版本', s.ver], ['为什么需要调整', s.reason], ['依据的数据与分析', s.basis],
          ['预计改善指标', s.effect], ['可能副作用', s.side], ['若不调整的影响', s.noAction], ['其他替代方案', s.alt]
        ] }) + '<div class="mini-h">多方向方案（不默认以「提高库存」解决）</div>' +
        U.table({ head: ['方案', '内容', '优点', '代价', 'AI 倾向'], rows: s.plans.map(function (p) { return [p.p, p.t, p.good, p.bad, p.rec ? U.tag('推荐', 'ok') : '—']; }), raw: true,
          note: '方案必须有业务依据，不得随机生成' }) });
      return;
    }
  });
})(window);
