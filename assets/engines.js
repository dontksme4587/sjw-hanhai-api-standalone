/* ============================================================================
 * v0.6 新增：三引擎体系数据层（数据引擎 → 指标引擎 → 知识图谱引擎）
 *   —— 统一对象 / 关系定义与实例 / 指标与指标关系 / 版本 / 追溯链；
 *      三引擎严格递进：上游未就绪或失败时，下游不得冒充有效结果。
 * ⚠ 全部为演示数据与前端模拟运行；不连接真实 SAP，不写入任何真实凭据。
 * ⚠ 本文件不依赖 UI，可在 Node 中直接 require 做自检。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var B = global.MOCK, Z = global.BIZ, MOD = global.MODELS;

  function pad2(n) { return ('0' + n).slice(-2); }
  function now() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function rn(v, d) { return v === null || v === undefined || isNaN(v) ? null : Number(v.toFixed(d === undefined ? 2 : d)); }
  function uniq(a) { var o = {}; a.forEach(function (x) { o[x] = 1; }); return Object.keys(o); }

  /* ==========================================================================
   * 一、数据引擎（一级推进）
   * ========================================================================*/
  var DJOBS = [
    { id: 'JOB-D01', name: '主数据 · 材料 / SKU 同步', domain: '主数据', obj: ['材料', 'SKU'], source: 'DS-01', mode: '增量',
      schedule: '每日 02:10', status: '成功', last: '2026-12-11 02:14', lastOK: '2026-12-11 02:14', rows: 71, ver: 'DATA-2026-12-11-A',
      note: 'MARA/MARC + 替代料主数据；含 1 条淘汰停用标识未启用（见数据质量 DQ-04）' },
    { id: 'JOB-D02', name: '主数据 · 供应商 / 工厂同步', domain: '主数据', obj: ['供应商', '工厂'], source: 'DS-01', mode: '增量',
      schedule: '每日 02:10', status: '成功', last: '2026-12-11 02:16', lastOK: '2026-12-11 02:16', rows: 16, ver: 'DATA-2026-12-11-A',
      note: '含 2 家供应商产能未报备（如实呈现，不补造）' },
    { id: 'JOB-D03', name: '业务单据 · 采购申请 / 采购订单同步', domain: '业务单据', obj: ['采购申请', '采购订单'], source: 'DS-02', mode: '增量',
      schedule: '每 4 小时', status: '成功', last: '2026-12-11 06:05', lastOK: '2026-12-11 06:05', rows: 50, ver: 'DATA-2026-12-11-A',
      note: 'PR/PO 状态、承诺交期、收货数量' },
    { id: 'JOB-D04', name: '业务单据 · 委外订单同步', domain: '业务单据', obj: ['委外订单'], source: 'DS-03', mode: '增量',
      schedule: '每 4 小时', status: '失败', last: '2026-12-11 06:00', lastOK: '2026-12-10 22:02', rows: 0, ver: '—', retry: 2,
      err: '接口超时：委外协同门户返回 504（重试 2 次均失败）', impact: '委外域数据停留在 2026-12-10 22:02 批次；材料类指标「缺料风险缺口 / 库存资金占用」无法完成本次计算' },
    { id: 'JOB-D05', name: '库存与在途 · 库存快照同步', domain: '库存与在途', obj: ['库存', '在途'], source: 'DS-01', mode: '全量',
      schedule: '每日 05:30', status: '成功', last: '2026-12-11 05:36', lastOK: '2026-12-11 05:36', rows: 20, ver: 'DATA-2026-12-11-A',
      note: '非限制可用 / 质检 / 冻结 / 已分配 分列，避免把冻结库存当可用' },
    { id: 'JOB-D06', name: '台账与消耗 · 采购台账同步', domain: '台账与消耗', obj: ['采购台账', '消耗'], source: 'DS-06', mode: '增量',
      schedule: '每日 03:00', status: '成功', last: '2026-12-11 03:12', lastOK: '2026-12-11 03:12', rows: 1200, ver: 'DATA-2026-12-11-A',
      note: '近 12 个月 × 50 材料（月度），用于金额 / 数量 / 波动口径' }
  ];
  var DVERS = [
    { v: 'DATA-2026-12-11-A', at: '2026-12-11 06:05', status: '当前批次 · 部分有效（未生效）', kind: '部分批次', complete: false,
      scope: '材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 50 · 库存 20 · 台账 1200（缺委外 14）',
      jobs: ['JOB-D01', 'JOB-D02', 'JOB-D03', 'JOB-D05', 'JOB-D06'], rows: 1359,
      note: 'JOB-D04（委外订单）失败 → 本批次缺「业务单据 · 委外订单」域；按规则不得作为有效数据版本替换上一批' },
    { v: 'DATA-2026-12-10-A', at: '2026-12-10 06:35', status: '最近完整有效版本', kind: '完整批次', complete: true,
      scope: '材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 50 · 委外 14 · 库存 20 · 台账 1200',
      jobs: ['JOB-D01', 'JOB-D02', 'JOB-D03', 'JOB-D04', 'JOB-D05', 'JOB-D06'], rows: 1373,
      note: '六个数据域全部成功，作为下游指标与图谱的最近完整输入' },
    { v: 'DATA-2026-12-03-A', at: '2026-12-03 06:31', status: '历史', kind: '完整批次', complete: true,
      scope: '材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 48 · 委外 14 · 库存 20 · 台账 1200',
      jobs: ['JOB-D01', 'JOB-D02', 'JOB-D03', 'JOB-D04', 'JOB-D05', 'JOB-D06'], rows: 1371, note: '上一周完整批次' }
  ];
  var DRECORDS = [
    { at: '2026-12-11 06:05', job: 'JOB-D03', status: '成功', rows: 50, err: '', note: '2 条 PO 交期变更、1 条部分收货' },
    { at: '2026-12-11 06:00', job: 'JOB-D04', status: '失败', rows: 0, err: '网关超时 504（第 3 次尝试）', note: '已自动重试 2 次仍失败，任务保留为「失败」' },
    { at: '2026-12-11 05:36', job: 'JOB-D05', status: '成功', rows: 20, err: '', note: '含 3 条质检/冻结库存（不计入可用）' },
    { at: '2026-12-11 03:12', job: 'JOB-D06', status: '成功', rows: 1200, err: '', note: '增量 34 行' },
    { at: '2026-12-11 02:16', job: 'JOB-D02', status: '成功', rows: 16, err: '', note: '2 家产能未报备' },
    { at: '2026-12-11 02:14', job: 'JOB-D01', status: '成功', rows: 71, err: '', note: '1 条淘汰停用标识未启用' },
    { at: '2026-12-10 22:02', job: 'JOB-D04', status: '成功', rows: 14, err: '', note: '上一次成功批次（本次失败后仍作为有效委外数据）' },
    { at: '2026-12-10 06:14', job: 'JOB-D01', status: '成功', rows: 70, err: '', note: '—' }
  ];
  var DSTATE = { live: 'DATA-2026-12-11-A', patchDone: false, stopped: [] };

  function dataJobs() { return DJOBS; }
  function dataVersions() { return DVERS; }
  function dataRecords() { return DRECORDS; }
  function dataLive() { return DSTATE.live; }
  function dataComplete() { var d = DVERS.filter(function (x) { return x.v === DSTATE.live; })[0]; return !!(d && d.complete); }
  function dataValid() { return (DVERS.filter(function (x) { return x.complete && x.status.indexOf('历史') !== 0; })[0] || DVERS[1]).v; }
  function addRecord(at, job, status, rows, err, note) { DRECORDS.unshift({ at: at, job: job, status: status, rows: rows, err: err || '', note: note || '' }); }
  function runDataJob(id) {
    var j = DJOBS.filter(function (x) { return x.id === id; })[0]; if (!j) return null;
    if (j.status === '失败') { return retryDataJob(id); }
    j.last = now(); j.status = '成功'; j.lastOK = j.last; j.rows = j.rows || 1;
    addRecord(j.last, j.id, '成功', j.rows, '', '手动发起运行（演示）');
    return j;
  }
  function retryDataJob(id) {
    var j = DJOBS.filter(function (x) { return x.id === id; })[0]; if (!j) return null;
    var t = now();
    j.last = t; j.status = '成功'; j.lastOK = t; j.retry = 0; j.err = ''; j.impact = ''; j.rows = 14; j.ver = 'DATA-2026-12-11-B';
    addRecord(t, j.id, '成功', 14, '', '失败重试成功：委外协同门户恢复（第 3 次尝试）');
    DSTATE.patchDone = true;
    var dv = DVERS.filter(function (x) { return x.v === 'DATA-2026-12-11-B'; })[0];
    if (!dv) {
      DVERS.forEach(function (x) { if (x.status === '当前有效') x.status = '历史'; });
      DVERS.splice(1, 0, { v: 'DATA-2026-12-11-B', at: t, status: '当前有效（完整）', kind: '完整批次', complete: true,
        scope: '材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 50 · 委外 14 · 库存 20 · 台账 1200',
        jobs: ['JOB-D01', 'JOB-D02', 'JOB-D03', 'JOB-D04', 'JOB-D05', 'JOB-D06'], rows: 1373,
        note: '委外订单域补齐后的完整批次；指标引擎需重新计算，图谱引擎需增量更新' });
      var dvA = DVERS.filter(function (x) { return x.v === 'DATA-2026-12-11-A'; })[0];
      if (dvA) dvA.status = '历史（部分批次，未生效）';
      var dv10 = DVERS.filter(function (x) { return x.v === 'DATA-2026-12-10-A'; })[0];
      if (dv10) dv10.status = '历史';
      DSTATE.live = 'DATA-2026-12-11-B';
    }
    return j;
  }
  function stopDataJob(id) {
    var j = DJOBS.filter(function (x) { return x.id === id; })[0]; if (!j) return null;
    j.status = '已终止'; j.last = now();
    addRecord(j.last, j.id, '已终止', 0, '', '用户手动终止（演示）');
    return j;
  }
  function toggleSchedule(id) {
    var j = DJOBS.filter(function (x) { return x.id === id; })[0]; if (!j) return null;
    j.scheduleOn = j.scheduleOn === false ? true : false;
    j.schedule = j.scheduleOn === false ? j.schedule.replace('每日', '已暂停 · 每日').replace('每 4 小时', '已暂停 · 每 4 小时') : j.schedule.replace('已暂停 · ', '');
    return j;
  }

  /* ==========================================================================
   * 二、指标引擎（二级推进）
   *   指标定义 → 可计算值 → 指标关系（四类语义）→ 计算 JOB → 结果与版本
   * ========================================================================*/
  function supOf(c) { return B.supStats(c); }
  function matOf(c) { return B.MAT_MAP[c]; }
  function skuOf(c) { return B.SKU_MAP[c]; }

  var METRICS = [
    /* ---------- 供应商（6） ---------- */
    { id: 'MET-SPT', name: '采购金额贡献', cat: '成本与规模', objs: ['sup'], unit: '万元', dir: 'up',
      meaning: '供应商在平台采购金额中的贡献规模（按其在各材料中的供货份额折算）',
      formula: 'Σ（采购台账行金额 × 该供应商在该材料中的供货份额）',
      dep: { data: ['供应商主数据', '采购台账'], metrics: [] }, src: '采购台账 / 供应商主数据（演示）',
      val: function (c) { var s = supOf(c); return s.amount ? rn(s.amount / 10000, 1) : null; } },
    { id: 'MET-SOT', name: '交付及时率', cat: '交付表现', objs: ['sup'], unit: '%', dir: 'up',
      meaning: '已交货订单中按期或提前到货的比例', formula: '按期到货订单数 / 已交货订单数 × 100%',
      dep: { data: ['采购订单'], metrics: [] }, src: '采购订单明细（演示）',
      val: function (c) { var s = supOf(c); return s.onTimeRate; } },
    { id: 'MET-SQR', name: '质量合格率', cat: '质量表现', objs: ['sup'], unit: '%', dir: 'up',
      meaning: '来料检验合格批次占比（IQC 口径）', formula: '合格批次数 / 检验批次数 × 100%',
      dep: { data: ['供应商主数据', '收货与质量检验'], metrics: [] }, src: '供应商主数据（演示）',
      val: function (c) { var s = B.SUP_MAP[c]; return s && s.qualityRate !== undefined ? s.qualityRate : null; } },
    { id: 'MET-SCP', name: '报备产能', cat: '产能保障', objs: ['sup'], unit: '千件/月', dir: 'up',
      meaning: '供应商报备的月度产能上限；未报备时按「依据不足」处理', formula: '供应商主数据字段（人工报备）',
      dep: { data: ['供应商主数据'], metrics: [] }, src: '供应商主数据（演示；2 家未报备）',
      val: function (c) { var s = B.SUP_MAP[c]; if (!s || !s.capacity) return null; var n = parseFloat(String(s.capacity).replace(/[^\d.]/g, '')); return isNaN(n) ? null : rn(n / 1000, 1); } },
    { id: 'MET-SCN', name: '采购金额占比', cat: '依赖风险', objs: ['sup'], unit: '%', dir: 'down',
      meaning: '该供应商采购金额占全公司采购金额的比例（越高越集中）', formula: '该供应商金额 / 全部供应商金额 × 100%',
      dep: { data: ['采购台账'], metrics: [] }, src: '采购台账（演示）',
      val: function (c) { var s = supOf(c); return s.share; } },
    { id: 'MET-SAV', name: '平均逾期天数', cat: '交付表现', objs: ['sup'], unit: '天', dir: 'down',
      meaning: '已交货订单的平均逾期天数（未逾期计 0）', formula: 'Σmax(0, 实际到货日 − 承诺交期) / 已交货订单数',
      dep: { data: ['采购订单'], metrics: [] }, src: '采购订单明细（演示）',
      val: function (c) { var s = supOf(c); return s.avgLate; } },

    /* ---------- 材料（10） ---------- */
    { id: 'MET-MAM', name: '材料消耗金额', cat: '成本与规模', objs: ['mat'], unit: '万元', dir: 'up',
      meaning: '近 12 个月该材料的实际消耗金额（ABC 的价值贡献口径）', formula: 'Σ（近 12 个月采购台账金额 × 供货份额）',
      dep: { data: ['物料主数据', '采购台账'], metrics: [] }, src: '采购台账 / 物料主数据（演示）',
      val: function (c) { var f = MOD.of('mat', c); return f.abc && f.abc.amount !== null ? rn(f.abc.amount / 10000, 1) : null; } },
    { id: 'MET-MVL', name: '需求波动率', cat: '需求稳定性', objs: ['mat'], unit: 'CV', dir: 'down',
      meaning: '月度消耗数量的变异系数（XYZ 的稳定性口径）', formula: '标准差 / 均值（近 12 个月消耗）',
      dep: { data: ['采购台账'], metrics: [] }, src: '采购台账（演示）',
      val: function (c) { var f = MOD.of('mat', c); return f.xyz && f.xyz.stats ? f.xyz.stats.cv : null; } },
    { id: 'MET-MLT', name: '采购提前期', cat: '供应保障', objs: ['mat'], unit: '天', dir: 'down',
      meaning: '从 PR 到可投产的完整提前期（五阶段合计）', formula: 'PR→PO + 供应商备料 + 运输 + IQC + 上架',
      dep: { data: ['物料主数据'], metrics: [] }, src: '物料主数据 + 采购提前期五阶段（演示）',
      val: function (c) { var m = matOf(c); return m ? m.ltTotal : null; } },
    { id: 'MET-MDO', name: '库存覆盖天数', cat: '库存健康', objs: ['mat'], unit: '天', dir: 'band', band: [15, 60],
      meaning: '按未来日均需求计算的库存可支撑天数（过低缺料、过高积压）', formula: '非限制可用库存 / 日均需求',
      dep: { data: ['物料主数据', '库存及库存变动'], metrics: [] }, src: 'SAP 库存快照（演示）',
      val: function (c) { var inv = B.invOf(c); return inv.days || null; } },
    { id: 'MET-MGP', name: '缺料风险缺口', cat: '供应保障', objs: ['mat'], unit: '件', dir: 'down',
      meaning: '未来 8 周已确认需求减去可用库存与有效在途后的缺口', formula: '缺口 = 已确认需求 −（非限制可用 − 已分配 + 有效在途）',
      dep: { data: ['物料主数据', '采购订单', '库存及库存变动', '委外订单'], metrics: ['MET-MLT', 'MET-MDO'] },
      src: '需求（BOM 展开）+ 库存 + PR/PO 在途 + 委外订单（委外域缺失时本指标不可用）',
      val: function (c) { var g = B.gapOf(c, 8); return g.gap > 0 ? rn(g.gap, 0) : 0; } },
    { id: 'MET-MSU', name: '单一来源标志', cat: '依赖风险', objs: ['mat'], unit: '0/1', dir: 'down',
      meaning: '该材料仅有唯一供应商时为 1（单点失效风险）', formula: '供应商数量 = 1 → 1，否则 0',
      dep: { data: ['物料主数据'], metrics: [] }, src: '物料主数据（演示）',
      val: function (c) { var m = matOf(c); return m ? (m.suppliers.length === 1 ? 1 : 0) : null; } },
    { id: 'MET-MAL', name: '替代料可用性', cat: '供应保障', objs: ['mat'], unit: '%', dir: 'up',
      meaning: '已认证替代料占全部替代料的比例（无替代料时为 0 并标注）', formula: '已认证替代料数 / 替代料总数 × 100%',
      dep: { data: ['物料主数据'], metrics: [] }, src: '替代料主数据 + 认证状态（演示）',
      val: function (c) { var alts = B.altOf(c); if (!alts.length) return 0; var ok = alts.filter(function (a) { return a.status === '已认证'; }).length; return rn(ok / alts.length * 100, 1); } },
    { id: 'MET-MPR', name: '采购价格波动', cat: '成本与规模', objs: ['mat'], unit: '%', dir: 'down',
      meaning: '当前采购价相对标准价的变化幅度', formula: '(当前价 − 标准价) / 标准价 × 100%',
      dep: { data: ['物料主数据'], metrics: [] }, src: '物料主数据价格（演示）',
      val: function (c) { var m = matOf(c); return m && m.price ? rn((m.priceCur - m.price) / m.price * 100, 2) : null; } },
    { id: 'MET-MST', name: '库存资金占用', cat: '库存健康', objs: ['mat'], unit: '万元', dir: 'band', band: [0, 300],
      meaning: '非限制可用库存对应的资金占用金额', formula: '非限制可用库存 × 当前单价',
      dep: { data: ['物料主数据', '库存及库存变动'], metrics: [] }, src: 'SAP 库存快照 + 采购价格（演示）',
      val: function (c) { var v = B.invCost(c); return v ? rn(v.value / 10000, 1) : null; } },
    { id: 'MET-MCN', name: '关联 SKU 数', cat: '关键性', objs: ['mat'], unit: '项', dir: 'up',
      meaning: 'BOM 中实际使用该材料的 SKU 数量（材料中断影响面）', formula: 'count(SKU | BOM 用量 > 0)',
      dep: { data: ['物料主数据', 'SKU 主数据'], metrics: [] }, src: 'BOM 主数据（演示）',
      val: function (c) { return B.SKUS.filter(function (s) { return B.bomQty(s.code, c) > 0; }).length; } },

    /* ---------- SKU（6） ---------- */
    { id: 'MET-KRV', name: '收入贡献', cat: '成本与规模', objs: ['sku'], unit: '万元', dir: 'up',
      meaning: 'SKU 年度销售收入（ABC 的价值贡献口径）', formula: '年度需求 × 单价',
      dep: { data: ['SKU 主数据', '销售/需求'], metrics: [] }, src: 'FCST / OEM 确认 + 产品主数据（演示）',
      val: function (c) { var f = MOD.of('sku', c); return f.abc && f.abc.amount !== null ? rn(f.abc.amount / 10000, 1) : null; } },
    { id: 'MET-KVL', name: '需求波动率', cat: '需求稳定性', objs: ['sku'], unit: 'CV', dir: 'down',
      meaning: '周需求量的变异系数（XYZ 的稳定性口径）', formula: '标准差 / 均值（近 12 周需求）',
      dep: { data: ['SKU 主数据', '销售/需求'], metrics: [] }, src: 'FCST / 实际需求（演示）',
      val: function (c) { var f = MOD.of('sku', c); return f.xyz && f.xyz.stats ? f.xyz.stats.cv : null; } },
    { id: 'MET-KPF', name: '计划兑现率', cat: '计划质量', objs: ['sku'], unit: '%', dir: 'up',
      meaning: '历史 FCST 与实际需求的吻合度', formula: 'Σmin(预测, 实际) / Σ实际 × 100%',
      dep: { data: ['SKU 主数据', '销售/需求'], metrics: [] }, src: '需求记录（演示）',
      val: function (c) { var s = skuOf(c); return s ? s.planFulfil : null; } },
    { id: 'MET-KCH', name: '计划变更次数', cat: '计划质量', objs: ['sku'], unit: '次', dir: 'down',
      meaning: '近一个季度内 FCST 的变更次数（含冻结期内变更）', formula: 'count(变更事件)',
      dep: { data: ['SKU 主数据', '销售/需求'], metrics: [] }, src: '需求变更记录（演示）',
      val: function (c) { var s = skuOf(c); return s ? s.changeTimes : null; } },
    { id: 'MET-KOF', name: 'OEM 交付异常率', cat: '交付表现', objs: ['sku'], unit: '%', dir: 'down',
      meaning: '该 SKU 所属代工厂的委外订单逾期未完工占比', formula: '逾期未完工订单数 / 委外订单数 × 100%',
      dep: { data: ['委外订单'], metrics: [] }, src: '委外订单（演示）',
      val: function (c) {
        var s = skuOf(c); if (!s || !s.oem) return null;
        var f = B.FACTORIES.filter(function (x) { return x.code === s.oem; })[0];
        if (!f || !f.supplier) return null;
        var o = B.oemStats(f.supplier);
        return o && o.orders ? rn(o.overdue / o.orders * 100, 1) : null;
      } },
    { id: 'MET-KCN', name: '关键材料风险', cat: '供应保障', objs: ['sku'], unit: '项', dir: 'down',
      meaning: 'BOM 中「单一来源且无已认证替代料」的材料项数（断料直接影响该 SKU）', formula: 'count(材料 | 单一来源 且 已认证替代料 = 0)',
      dep: { data: ['物料主数据', 'SKU 主数据'], metrics: ['MET-MSU', 'MET-MAL'] }, src: 'BOM + 替代料认证状态（演示）',
      val: function (c) {
        return (B.BOM_MAP[c] && B.BOM_MAP[c].comps ? B.BOM_MAP[c].comps : []).filter(function (x) {
          var m = B.MAT_MAP[x.mat]; if (!m) return false;
          var alts = B.altOf(x.mat), ok = alts.some(function (a) { return a.status === '已认证'; });
          return m.suppliers.length === 1 && !ok;
        }).length;
      } }
  ];
  var MET_MAP = {}; METRICS.forEach(function (m) { MET_MAP[m.id] = m; });

  /* ---------- 指标关系：必须区分语义（计算依赖 / 业务关联 / 数学关系 / 影响关系） ---------- */
  var MREL_TYPES = ['计算依赖关系', '业务关联关系', '数学关系', '影响关系'];
  var MRELS = [
    { id: 'MR-01', type: '计算依赖关系', from: 'MET-MLT', to: 'MET-MGP', basis: '缺料风险判断需用采购提前期与需求日期比较', src: '指标定义（公式）', status: '有效' },
    { id: 'MR-02', type: '计算依赖关系', from: 'MET-MDO', to: 'MET-MGP', basis: '缺口计算使用库存覆盖天数所依据的可用库存', src: '指标定义（公式）', status: '有效' },
    { id: 'MR-03', type: '计算依赖关系', from: 'MET-MSU', to: 'MET-KCN', basis: 'SKU 关键材料风险按材料的单一来源标志统计', src: '指标定义（公式）', status: '有效' },
    { id: 'MR-04', type: '计算依赖关系', from: 'MET-MAL', to: 'MET-KCN', basis: '已认证替代料可解除关键材料风险', src: '指标定义（公式）', status: '有效' },
    { id: 'MR-05', type: '数学关系', from: 'MET-MDO', to: 'MET-MST', basis: '库存资金占用 = 覆盖天数 × 日均需求 × 单价（同一库存口径可互推）', src: '口径推导（演示）', status: '有效' },
    { id: 'MR-06', type: '业务关联关系', from: 'MET-SPT', to: 'MET-SCN', basis: '供应商金额规模与其在全公司采购金额中的占比同源同口径', src: '业务口径（演示）', status: '有效' },
    { id: 'MR-07', type: '业务关联关系', from: 'MET-SQR', to: 'MET-SOT', basis: '质量异常通常伴随交付异常，但二者不存在必然因果', src: '业务经验（演示）', status: '有效' },
    { id: 'MR-08', type: '影响关系', from: 'MET-SOT', to: 'MET-MGP', basis: '交付及时率下降 → 补货到达延迟 → 缺料缺口上升（采购补货规则支持）', src: '规则推导（补货规则）', status: '有效' },
    { id: 'MR-09', type: '影响关系', from: 'MET-MVL', to: 'MET-MDO', basis: '需求波动大的材料通常需要更高的覆盖天数（安全库存策略）', src: '规则推导（安全库存规则）', status: '有效' },
    { id: 'MR-10', type: '影响关系', from: 'MET-MPR', to: 'MET-MGP', basis: '价格波动与缺料风险的相关性尚未验证', src: 'AI推测关系', status: '待确认', confirm: '不得作为业务事实使用，需人工确认' }
  ];

  /* ---------- 指标计算 JOB 与结果版本 ---------- */
  var MJOBS = [
    { id: 'JOB-M01', name: '供应商类指标计算', obj: '供应商', metrics: ['MET-SPT', 'MET-SOT', 'MET-SQR', 'MET-SCP', 'MET-SCN', 'MET-SAV'],
      dep: { data: ['DATA-2026-12-10-A', 'DATA-2026-12-11-A'], metrics: [] }, schedule: '每日 06:30', status: '成功', last: '2026-12-11 06:44', lastOK: '2026-12-11 06:44', ver: 'METRIC-2026-12-11-A', note: '6/6 指标就绪；2 家供应商产能未报备（值缺失，按依据不足处理）' },
    { id: 'JOB-M02', name: '材料类指标计算', obj: '材料', metrics: ['MET-MAM', 'MET-MVL', 'MET-MLT', 'MET-MDO', 'MET-MGP', 'MET-MSU', 'MET-MAL', 'MET-MPR', 'MET-MST', 'MET-MCN'],
      dep: { data: ['DATA-2026-12-11-A'], metrics: ['MET-MLT', 'MET-MDO'] }, schedule: '每日 06:40', status: '部分成功', last: '2026-12-11 06:52', lastOK: '2026-12-10 06:48', ver: 'METRIC-2026-12-11-A',
      blocked: ['MET-MGP'], note: '9/10 指标就绪；MET-MGP（缺料风险缺口）因上游 JOB-D04 委外域失败未完成 → 标记「未就绪」，不得进入图谱' },
    { id: 'JOB-M03', name: 'SKU 类指标计算', obj: 'SKU', metrics: ['MET-KRV', 'MET-KVL', 'MET-KPF', 'MET-KCH', 'MET-KOF', 'MET-KCN'],
      dep: { data: ['DATA-2026-12-11-A'], metrics: ['MET-MSU', 'MET-MAL'] }, schedule: '每日 06:50', status: '成功', last: '2026-12-11 06:58', lastOK: '2026-12-11 06:58', ver: 'METRIC-2026-12-11-A', note: '6/6 指标就绪' },
    { id: 'JOB-M04', name: '指标关系校验', obj: '指标', metrics: ['MR-01', 'MR-02', 'MR-03', 'MR-04', 'MR-05', 'MR-06', 'MR-07', 'MR-08', 'MR-09', 'MR-10'],
      dep: { data: ['DATA-2026-12-11-A'], metrics: [] }, schedule: '每日 07:00', status: '成功', last: '2026-12-11 07:02', lastOK: '2026-12-11 07:02', ver: '—', note: '10 条指标关系：9 条有效 / 1 条 AI推测待确认（MR-10）' }
  ];
  var MVERS = [
    { v: 'METRIC-2026-12-11-A', at: '2026-12-11 07:02', status: '当前有效', basedOn: 'DATA-2026-12-11-A',
      scope: '指标 22（供应商 6 / 材料 10 / SKU 6）', ready: 21, blocked: ['MET-MGP'], note: '按「最新一次运行结果为当前有效」的滚动口径：材料类 1 项未就绪' },
    { v: 'METRIC-2026-12-10-A', at: '2026-12-10 07:04', status: '历史', basedOn: 'DATA-2026-12-10-A',
      scope: '指标 22', ready: 22, blocked: [], note: '上一完整批次' },
    { v: 'METRIC-2026-12-03-A', at: '2026-12-03 07:01', status: '历史', basedOn: 'DATA-2026-12-03-A',
      scope: '指标 22', ready: 22, blocked: [], note: '—' }
  ];
  var MRECORDS = [
    { at: '2026-12-11 07:02', job: 'JOB-M04', status: '成功', note: '10 条指标关系校验通过（含 1 条待确认标注）' },
    { at: '2026-12-11 06:58', job: 'JOB-M03', status: '成功', note: '6/6 指标就绪（SKU 21 个对象）' },
    { at: '2026-12-11 06:52', job: 'JOB-M02', status: '部分成功', note: '9/10 就绪；MET-MGP 未就绪（上游委外域失败）' },
    { at: '2026-12-11 06:44', job: 'JOB-M01', status: '成功', note: '6/6 指标就绪（供应商 12 个对象）' },
    { at: '2026-12-10 06:48', job: 'JOB-M02', status: '成功', note: '10/10 指标就绪（上一完整批次）' }
  ];
  var MSTATE = { blocked: ['MET-MGP'], live: 'METRIC-2026-12-11-A' };

  function metrics(list) { return METRICS.filter(function (m) { return !list || list.indexOf(m.id) >= 0; }); }
  function metricOf(id) { return MET_MAP[id]; }
  function metricRels() { return MRELS; }
  function metricJobs() { return MJOBS; }
  function metricVersions() { return MVERS; }
  function metricRecords() { return MRECORDS; }
  function objsOfKind(kind) {
    if (kind === 'sup') return B.SUPPLIERS.map(function (s) { return s.code; });
    if (kind === 'sku') return B.SKUS.map(function (s) { return s.code; });
    return B.MATERIALS.map(function (m) { return m.code; });
  }
  function metricReady(id) { return MSTATE.blocked.indexOf(id) < 0; }
  function metricRaw(id, code) {
    var m = MET_MAP[id]; if (!m || !m.val) return null;
    var v = m.val(code); return v === undefined ? null : v;
  }
  /* ⛔ 未就绪的指标不得对外提供数值，否则等于用失败的上游冒充有效结果 */
  function metricValue(id, code) { return metricReady(id) ? metricRaw(id, code) : null; }
  /* 指标范围：由真实数据分布推导（评分与「评分依据」都用它，不凭空给分） */
  var RANGE_CACHE = {};
  function rangeOf(id) {
    if (RANGE_CACHE[id]) return RANGE_CACHE[id];
    var m = MET_MAP[id], kind = m.objs[0], vals = objsOfKind(kind).map(function (c) { return metricValue(id, c); })
      .filter(function (v) { return v !== null && v !== undefined && !isNaN(v); });
    var lo = vals.length ? Math.min.apply(null, vals) : 0, hi = vals.length ? Math.max.apply(null, vals) : 1;
    if (lo === hi) hi = lo + 1;
    RANGE_CACHE[id] = { lo: lo, hi: hi, n: vals.length };
    return RANGE_CACHE[id];
  }
  /* 0–10 分：方向感知（正向 / 反向 / 区间最优） */
  function scoreOf(id, code) {
    var m = MET_MAP[id], v = metricValue(id, code);
    if (v === null || v === undefined || isNaN(v)) {
      return { id: id, raw: null, score: 5, dir: m.dir, unit: m.unit, basis: '指标值缺失（如产能未报备 / 数据未接入）→ 按中性 5 分计，并标注「依据不足」', inadequate: true };
    }
    var rg = rangeOf(id), s;
    if (m.dir === 'up') s = (v - rg.lo) / (rg.hi - rg.lo) * 10;
    else if (m.dir === 'down') s = 10 - (v - rg.lo) / (rg.hi - rg.lo) * 10;
    else { /* band */
      var band = m.band || [rg.lo, rg.hi];
      s = (v >= band[0] && v <= band[1]) ? 10 :
        (v < band[0] ? Math.max(0, 10 - (band[0] - v) / (band[0] - rg.lo || 1) * 10) :
          Math.max(0, 10 - (v - band[1]) / (rg.hi - band[1] || 1) * 10));
    }
    return {
      id: id, raw: v, score: rn(Math.max(0, Math.min(10, s)), 1), dir: m.dir, unit: m.unit,
      basis: '方向：' + (m.dir === 'up' ? '正向（越大越好）' : m.dir === 'down' ? '反向（越小越好）' : '区间最优（' + (m.band || band) + '）') +
        '｜数据分布：' + rn(rg.lo, 1) + ' ~ ' + rn(rg.hi, 1) + '（n=' + rg.n + '）｜公式：' + m.formula
    };
  }
  function runMetricJob(id) {
    var j = MJOBS.filter(function (x) { return x.id === id; })[0]; if (!j) return null;
    var t = now(); j.last = t;
    if (j.blocked && j.blocked.length) {
      if (!DSTATE.patchDone) { MRECORDS.unshift({ at: t, job: j.id, status: '部分成功', note: '上游委外域仍未就绪，未就绪指标 ' + j.blocked.join('/') }); return j; }
      MSTATE.blocked = [];
      j.blocked = []; j.status = '成功'; j.lastOK = t; j.ver = 'METRIC-2026-12-11-B';
      MRECORDS.unshift({ at: t, job: j.id, status: '成功', note: '上游补齐后重新计算：10/10 指标就绪' });
      MVERS.forEach(function (v) { if (v.status === '当前有效') v.status = '历史'; });
      MVERS.unshift({ v: 'METRIC-2026-12-11-B', at: t, status: '当前有效', basedOn: DSTATE.live, scope: '指标 22', ready: 22, blocked: [],
        note: '委外域补齐后重新计算（由用户触发）' });
      MSTATE.live = 'METRIC-2026-12-11-B';
      return j;
    }
    j.status = '成功'; j.lastOK = t;
    MRECORDS.unshift({ at: t, job: j.id, status: '成功', note: '由用户手动重新计算（演示）' });
    return j;
  }

  /* ==========================================================================
   * 三、关系定义 / 关系实例（业务建模与图谱之间的边界）
   *   关系定义：企业允许存在什么关系（建模阶段维护）
   *   关系实例：现实数据中实际存在的关系（由实际建模 / 数据接入形成）
   * ========================================================================*/
  function graphFamilyCount(prefix) {
    return allEdges().filter(function (e) { return String(e.rel).indexOf(prefix) === 0; }).length;
  }
  /* ---------- v0.10：共建策略作为图谱「策略节点」（SA:SA-0001）+「策略 → 适用物料」关系 ---------- */
  function strategyAssets() { var S = global.SLAB; return (S && S.assets) ? S.assets() : []; }
  function strategyNodes() {
    return strategyAssets().map(function (a) {
      return { id: 'SA:' + a.id, type: '策略实体 · 共建策略', label: a.name,
        meta: { version: a.version, status: a.status, verify: a.verifyState, domains: (a.domains || []).join('/'),
          objects: (a.objects || []).length, src: '策略共建（用户与 AI 共同形成）' },
        ready: a.status.indexOf('已停用') < 0 };
    });
  }
  function strategyEdges() {
    var out = [];
    strategyAssets().forEach(function (a) {
      (a.objects || []).forEach(function (code) {
        if (!B.MAT_MAP[code]) return;
        out.push({ from: 'SA:' + a.id, to: code, rel: '策略适用范围（RLD-08）', src: '策略资产生效范围（演示）',
          srcType: '规则推导关系', scope: (a.domains || []).join('/'), validFrom: a.at, validTo: '',
          status: a.status.indexOf('已停用') >= 0 ? '已失效' : '有效', updatedAt: a.at,
          basis: '策略资产 ' + a.id + ' 的生效范围（' + (a.objects || []).length + ' 个对象）' });
      });
    });
    return out;
  }
  function allEdges() { return B.GRAPH.edges.concat(strategyEdges()); }
  function allNodes() { return B.GRAPH.nodes.concat(strategyNodes()); }
  var RELDEFS = [
    { id: 'RLD-01', name: '供应关系', from: '供应商', to: '材料', dir: '单向', scope: '全局',
      props: '供货份额 / 是否主供 / 生效日期 / 有效期', constraint: '同一材料可多供应商；多源时份额合计 100%',
      expect: function () { return B.MATERIALS.reduce(function (a, m) { return a + m.suppliers.length; }, 0); },
      graphKey: '供应', srcKind: '主数据关系（SAP 源清单）' },
    { id: 'RLD-02', name: 'BOM 组成关系', from: '材料', to: 'SKU', dir: '反向（材料 → SKU 使用关系）', scope: '全局',
      props: '单台用量 / 单位 / 损耗率 / BOM 版本', constraint: '同一 SKU 的 BOM 版本不得重叠；组件用量必须 > 0',
      expect: function () { return B.BOMS.reduce(function (a, b) { return a + (b.comps || []).length; }, 0); },
      graphKey: '包含组件', srcKind: '主数据关系（BOM）+ OEM 反馈' },
    { id: 'RLD-03', name: '替代关系', from: '材料', to: '材料', dir: '双向（可替代为单向限制）', scope: '按工厂 / 按客户',
      props: '替代等级 / 认证状态 / 切换成本', constraint: '替代料必须通过认证后才能用于生产；未认证仅可分析',
      expect: function () { return B.MATERIALS.reduce(function (a, m) { return a + m.subs.length; }, 0); },
      graphKey: '替代关系', srcKind: '主数据关系（替代料主数据）' },
    { id: 'RLD-04', name: '销售关系', from: 'SKU', to: '客户', dir: '单向', scope: '按客户 / 按渠道',
      props: '客户名称 / 合同量 / 交付地点', constraint: '客户对象必须先在业务对象建模中定义并接入主数据',
      expect: function () { return 0; }, graphKey: '销售', srcKind: '未接入（客户主数据缺失）', missing: '客户对象类型已定义，但客户主数据与销售记录尚未接入 → 关系实例为 0' },
    { id: 'RLD-05', name: '委外生产关系', from: 'SKU', to: '工厂', dir: '单向', scope: '按 SKU',
      props: '指定代工厂 / 代工单价 / 生产周期', constraint: '同一 SKU 只有一个指定代工厂（本企业规则）',
      expect: function () { return B.SKUS.filter(function (s) { return !!s.oem; }).length; },
      graphKey: '由代工厂生产', srcKind: '主数据关系（SKU → OEM 指定）' },
    { id: 'RLD-06', name: '库存归属关系', from: '库存', to: '工厂 / 仓库', dir: '单向', scope: '按库存地点',
      props: '库存地点 / 库存状态（可用 / 质检 / 冻结 / 已分配）', constraint: '冻结与质检库存不得计入可用库存',
      expect: function () { return B.INVENTORY.length; },
      graphKey: '库存所在地', srcKind: '交易形成关系（SAP 库存快照）',
      gapNote: '现有 50 行库存快照，图谱中按代表性库存节点展开 20 条；交易明细保留在业务数据层并通过对象 ID 关联，不全部展开为图节点' },
    { id: 'RLD-07', name: '采购履约关系', from: '采购订单', to: '材料 / 供应商', dir: '单向', scope: '按采购组织',
      props: '订单数量 / 承诺交期 / 已收货数量 / 状态', constraint: '已取消与已完成订单不再作为有效在途',
      expect: function () { return B.POS.length; },
      graphKey: '采购材料', srcKind: '交易形成关系（PR / PO）' }
    ,{ id: 'RLD-08', name: '策略适用范围关系', from: '策略资产（SA）', to: '材料', dir: '单向', scope: '按策略生效范围',
      props: '适用业务域 / 生效范围（物料对象集合）/ 版本 / 状态', constraint: '策略停用后其适用范围关系标记「已失效」；生效范围变更需留痕',
      expect: function () { return strategyEdges().length; },
      graphKey: '策略适用', srcKind: '规则推导关系（策略资产的生效范围）' }
  ];
  function relDefOf(id) { return RELDEFS.filter(function (r) { return r.id === id; })[0]; }
  function relStats() {
    return RELDEFS.map(function (r) {
      var expect = r.expect(), actual = graphFamilyCount(r.graphKey);
      return {
        id: r.id, name: r.name, from: r.from, to: r.to, dir: r.dir, scope: r.scope, props: r.props,
        constraint: r.constraint, srcKind: r.srcKind, missing: r.missing || '', gapNote: r.gapNote || '',
        expect: expect, graph: actual, consistent: expect === actual
      };
    });
  }
  function relInstances(defId, limit) {
    var r = relDefOf(defId); if (!r) return [];
    var out = B.GRAPH.edges.filter(function (e) { return String(e.rel).indexOf(r.graphKey) === 0; });
    return limit ? out.slice(0, limit) : out;
  }

  /* ==========================================================================
   * 四、知识图谱引擎（三级推进）
   *   类型层（定义层）：对象类型 + 指标节点 + 指标关系
   *   实例层：业务对象实例 + 关系实例
   * ========================================================================*/
  var OBJ_TYPE_MAP = { mat: 'OBJ-MAT', sku: 'OBJ-SKU', sup: 'OBJ-SUP', fac: 'OBJ-FAC', po: 'OBJ-PO', wo: 'OBJ-WO' };
  function typeNodes() {
    return (Z.objTypes || []).map(function (t) { return { id: t.code, name: t.name, layer: '类型层', kind: '业务对象类型', type: t.name, inst: t.inst }; });
  }
  function metricNodes() {
    return METRICS.map(function (m) {
      return { id: m.id, name: m.name, layer: '类型层', kind: '指标', objs: m.objs, unit: m.unit,
        ready: metricReady(m.id), belong: OBJ_TYPE_MAP[m.objs[0]] };
    });
  }
  function typeEdges() {
    var out = [];
    METRICS.forEach(function (m) { out.push({ from: m.id, to: OBJ_TYPE_MAP[m.objs[0]], rel: '归属关系', src: '指标定义', status: '有效' }); });
    MRELS.forEach(function (r) { out.push({ from: r.from, to: r.to, rel: r.type, src: r.src, status: r.status, basis: r.basis }); });
    return out;
  }
  function graphModel() {
    var tN = typeNodes(), mN = metricNodes(), tE = typeEdges();
    var readyM = mN.filter(function (n) { return n.ready; });
    return {
      typeNodes: tN, metricNodes: mN, readyMetricNodes: readyM, typeEdges: tE,
      objNodes: B.GRAPH.nodes, objEdges: B.GRAPH.edges,
      strategyNodes: strategyNodes(), strategyEdges: strategyEdges(),
      totals: {
        typeNodes: tN.length, metricNodes: mN.length, readyMetricNodes: readyM.length,
        objNodes: B.GRAPH.nodes.length, objEdges: B.GRAPH.edges.length,
        strategyNodes: strategyNodes().length, strategyEdges: strategyEdges().length,
        typeEdges: tE.length, totalNodes: tN.length + mN.length + B.GRAPH.nodes.length,
        totalEdges: tE.length + B.GRAPH.edges.length + strategyEdges().length
      }
    };
  }
  function typeNodeExists(id) { return typeNodes().filter(function (n) { return n.id === id; }).length > 0; }
  function graphNodeExists(id) {
    if (String(id).indexOf('MET-') === 0) return metricNodes().filter(function (n) { return n.id === id && n.ready; }).length > 0;
    return typeNodeExists(id);
  }
  var GJOBS = [
    { id: 'JOB-K01', name: '图谱全量构建', mode: '全量', schedule: '按需 / 重大结构调整时', status: '成功', last: '2026-11-20 09:00', ver: 'KG-V1.1',
      note: '首次构建：对象实例 + 关系实例（不含指标层）' },
    { id: 'JOB-K02', name: '图谱增量更新', mode: '增量', schedule: '每日 07:30', status: '部分成功', last: '2026-12-11 07:20', ver: 'KG-V1.3',
      note: '受影响节点与关系增量更新；本次因 MET-MGP 未就绪，跳过该指标节点并标注缺失' },
    { id: 'JOB-K03', name: '图谱定期校验', mode: '校验', schedule: '每日 08:10', status: '发现不一致', last: '2026-12-11 08:12', ver: '—',
      note: '校验发现 1 项不一致：当前图谱缺少 MET-MGP 指标节点（上游指标未就绪）' }
    ,{ id: 'JOB-K04', name: '策略节点增量更新', mode: '增量', schedule: '策略发布后触发（演示）', status: '待执行', last: '—', ver: '—',
      note: '把已确认 / 已发布的共建策略作为「策略节点」写入图谱，并建立「策略 → 适用物料」关系（RLD-08）' }
  ];
  function gvers() {
    var base = GVERS.slice();
    var n = strategyAssets().length, e = strategyEdges().length;
    if (n > 0) {
      base.forEach(function (v) { if (v.status.indexOf('当前有效') >= 0) v.status = '历史'; });
      base.unshift({ v: 'KG-V1.5', at: strategyAssets()[0].at, status: '当前有效（含策略节点）',
        basedOn: { data: DSTATE.live, metric: MSTATE.live, model: BM.current },
        scope: '对象节点 184 · 对象关系 845 · 指标节点 22 · 指标关系 10 · 策略节点 ' + n + ' · 策略适用关系 ' + e,
        metricReady: 22, metricMissing: [],
        note: '由「策略节点增量更新」产生：把共建策略资产纳入图谱（含 «策略 → 适用物料» 关系），策略停用后关系标记已失效' });
    }
    return base;
  }
  var GVERS = [
    { v: 'KG-V1.3', at: '2026-12-11 07:20', status: '当前有效 · 部分就绪', basedOn: { data: 'DATA-2026-12-11-A', metric: 'METRIC-2026-12-11-A', model: 'MODEL-2026-12-10-A' },
      scope: '对象节点 184 · 对象关系 845 · 指标节点 21/22 · 指标关系 10', metricReady: 21, metricMissing: ['MET-MGP'],
      note: '因 MET-MGP 未就绪，本版本被标记为「部分就绪」，下游模型需按依赖门判断可用性' },
    { v: 'KG-V1.2', at: '2026-12-10 07:30', status: '历史', basedOn: { data: 'DATA-2026-12-10-A', metric: 'METRIC-2026-12-10-A', model: 'MODEL-2026-12-10-A' },
      scope: '对象节点 184 · 对象关系 845 · 指标节点 22 · 指标关系 10', metricReady: 22, metricMissing: [],
      note: '上一完整版本（指标 22 项全部就绪）' },
    { v: 'KG-V1.1', at: '2026-11-20 09:00', status: '历史', basedOn: { data: '—', metric: '—', model: '—' },
      scope: '对象节点 184 · 对象关系 845', metricReady: 0, metricMissing: [], note: '初版：仅对象与关系实例' }
  ];
  var GRECORDS = [
    { at: '2026-12-11 08:12', job: 'JOB-K03', status: '发现不一致', note: '缺少指标节点 MET-MGP（上游指标未就绪）' },
    { at: '2026-12-11 07:20', job: 'JOB-K02', status: '部分成功', note: '增量更新 12 个节点 / 34 条关系；跳过 1 个未就绪指标节点' },
    { at: '2026-12-11 07:18', job: 'JOB-K02', status: '检查通过', note: '上游检查：指标版本 METRIC-2026-12-11-A（21/22 就绪）· 数据版本 DATA-2026-12-11-A' },
    { at: '2026-12-11 07:16', job: 'JOB-K02', status: '阻塞', note: '初次尝试：MET-MGP 未就绪 → 中止构建（不产生新版本，保留 KG-V1.3 之前的有效状态）' },
    { at: '2026-12-10 07:30', job: 'JOB-K02', status: '成功', note: '增量更新产生 KG-V1.2（指标 22/22）' }
  ];
  var GSTATE = { live: 'KG-V1.3', missing: ['MET-MGP'], partial: true };
  function graphJobs() {
    return GJOBS.map(function (j) {
      if (j.id !== 'JOB-K04') return j;
      var n = strategyAssets().length, e = strategyEdges().length;
      return Object.assign({}, j, { status: n ? '成功' : '待执行', last: n ? (strategyAssets()[0].at || '—') : '—', ver: n ? 'KG-V1.5' : '—',
        note: n ? ('已把 ' + n + ' 个共建策略写入图谱（含 ' + e + ' 条「策略 → 适用物料」关系）') : j.note });
    });
  }
  function graphVersions() { return gvers(); }
  function graphRecords() { return GRECORDS; }
  function currentGraph() {
    var vs = gvers();
    return vs.filter(function (v) { return v.status.indexOf('当前有效') >= 0; })[0] || vs[0];
  }
  function graphChecks() {
    var gm = graphModel(), t = gm.totals;
    var noBasisEdges = B.GRAPH.edges.filter(function (e) { return !e.basis || !e.src; }).length;
    var pendingRels = MRELS.filter(function (r) { return r.status !== '有效'; }).length;
    var pendObj = B.GRAPH.edges.filter(function (e) { return e.status !== '有效'; }).length;
    var zeroInst = RELDEFS.filter(function (r) { return r.expect() === 0; });
    return [
      { item: '上游依赖（数据 / 指标版本）', result: '数据 ' + dataLive() + '｜指标 ' + MSTATE.live, state: DSTATE.patchDone ? '通过' : '待处理',
        locate: '数据引擎 → 数据版本 / 指标引擎 → 指标版本' },
      { item: '指标节点就绪', result: t.readyMetricNodes + '/' + t.metricNodes, state: GSTATE.missing.length ? '未通过' : '通过',
        locate: GSTATE.missing.length ? '缺失：' + GSTATE.missing.join('/') + '（指标引擎 JOB-M02 未就绪）' : '全部就绪' },
      { item: '对象节点覆盖', result: t.objNodes + ' 个实例节点 / ' + t.typeNodes + ' 个类型节点', state: '通过', locate: '业务对象建模 → 对象类型管理' },
      { item: '对象关系覆盖', result: RELDEFS.length + ' 条定义 / ' + t.objEdges + ' 条实例关系', state: zeroInst.length ? '待处理' : '通过',
        locate: zeroInst.length ? zeroInst.map(function (r) { return r.id + ' ' + r.name + '（缺实例）'; }).join('；') : '全部定义均有实例' },
      { item: '关系来源与依据完整', result: noBasisEdges ? noBasisEdges + ' 条缺来源/依据' : '全部具备', state: noBasisEdges ? '预警' : '通过', locate: '图谱关系明细' },
      { item: '指标关系语义与确认状态', result: MRELS.length + ' 条（待确认 ' + pendingRels + ' 条 · AI推测）', state: pendingRels ? '待处理' : '通过', locate: '指标引擎 → 指标关系' },
      { item: '策略节点覆盖（v0.10）', result: strategyAssets().length + ' 个共建策略 → 图谱策略节点 ' + strategyNodes().length + ' 个 ｜ 策略适用关系 ' + strategyEdges().length + ' 条',
        state: strategyAssets().length ? '通过' : '待处理',
        locate: strategyAssets().length ? '策略停用后其关系自动标记「已失效」' : '尚无共建策略资产：在「策略共建」保存并发布策略后执行「策略节点增量更新」' },
      { item: '对象关系待确认实例', result: pendObj + ' 条（含 AI 推测）', state: pendObj ? '待处理' : '通过', locate: '业务画像 → 关系网络（虚线）' }
    ];
  }
  function runGraphJob(id) {
    var j = GJOBS.filter(function (x) { return x.id === id; })[0]; if (!j) return null;
    var t = now(); j.last = t;
    if (id === 'JOB-K03') {
      j.status = GSTATE.missing.length ? '发现不一致' : '通过';
      GRECORDS.unshift({ at: t, job: id, status: j.status, note: GSTATE.missing.length ? '缺少指标节点 ' + GSTATE.missing.join('/') : '图谱与最新数据/指标一致' });
      return j;
    }
    if (MSTATE.blocked.length) {
      j.status = '部分成功';
      GRECORDS.unshift({ at: t, job: id, status: '部分成功', note: '指标 ' + MSTATE.blocked.join('/') + ' 未就绪 → 跳过该指标节点，图谱版本标记为「部分就绪」' });
      return j;
    }
    /* 指标全部就绪 → 产生新的完整图谱版本 */
    GSTATE.missing = []; GSTATE.partial = false;
    GVERS.forEach(function (v) { if (v.status.indexOf('当前有效') >= 0) v.status = '历史'; });
    var nv = 'KG-V1.4';
    GVERS.unshift({ v: nv, at: t, status: '当前有效', basedOn: { data: DSTATE.live, metric: MSTATE.live, model: BM.current },
      scope: '对象节点 184 · 对象关系 845 · 指标节点 22 · 指标关系 10', metricReady: 22, metricMissing: [],
      note: '上游指标补齐后增量更新产生的完整版本（由用户触发）' });
    GSTATE.live = nv; j.status = '成功'; j.ver = nv;
    GRECORDS.unshift({ at: t, job: id, status: '成功', note: '增量更新产生 ' + nv + '（指标 22/22 就绪）' });
    return j;
  }

  /* ==========================================================================
   * 五、建模验证 与 实际建模（业务对象建模 → 关系实例）
   * ========================================================================*/
  var BM_CHECK = [
    { item: '对象是否有已启用属性（至少 1 项）', result: '6/6 类对象均具备启用属性', state: '通过', locate: '材料：10 项属性中 1 项（淘汰/停用标识）未启用' },
    { item: '数据来源是否已关联', result: '54 项属性中 53 项已关联来源', state: '警告', locate: '未关联 1 项：材料「淘汰/停用标识」的 SAP 自定义字段未接入' },
    { item: '对应源数据是否已接入', result: '12 类数据对象中 11 类已接入', state: '警告', locate: '客户主数据与销售记录未接入 → 销售关系（RLD-04）无实例' },
    { item: '是否获取到实际数据', result: '数据版本 ' + dataLive(), state: '待确认', locate: '数据引擎 → 数据版本：2026-12-11 批次为部分批次，未生效' },
    { item: '对象关系定义是否具备必要条件', result: '6/7 条定义具备实例', state: '待处理', locate: 'RLD-04 销售关系缺客户主数据；其余 6 条定义具备实例' },
    { item: '是否存在影响实际建模的缺失项', result: '3 项（客户主数据 / 委外域数据 / 1 项未启用属性）', state: '待处理', locate: '见「数据质量治理」DQ-04 / DQ-11 / 委外域批次' }
  ];
  var BM_RUNS = [
    { at: '2026-12-10 08:05', mode: '定时', scope: '对象实例 + 关系实例', objs: '材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 50 · 库存 20', rels: '供应 60 · BOM 471 · 替代 7 · 委外 21 · 库存归属 20 · 采购履约 50',
      source: 'DATA-2026-12-10-A', dataVer: 'DATA-2026-12-10-A', deadline: '2026-12-10 06:35', status: '成功', current: true },
    { at: '2026-12-11 08:05', mode: '定时', scope: '对象实例 + 关系实例', objs: '—', rels: '—',
      source: 'DATA-2026-12-11-A', dataVer: 'DATA-2026-12-11-A', deadline: '2026-12-11 06:05', status: '失败', current: false,
      err: '上游数据批次未完整生效（委外订单域缺失）→ 建模中止，不覆盖上一次有效模型 MODEL-2026-12-10-A' },
    { at: '2026-12-03 08:04', mode: '定时', scope: '对象实例 + 关系实例', objs: '材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 48 · 库存 20', rels: '供应 60 · BOM 471 · 替代 7 · 委外 21 · 库存归属 20 · 采购履约 48',
      source: 'DATA-2026-12-03-A', dataVer: 'DATA-2026-12-03-A', deadline: '2026-12-03 06:31', status: '成功', current: false }
  ];
  var BM = { current: 'MODEL-2026-12-10-A', schedule: '每日 08:00（可手动触发）', lastFail: '2026-12-11 08:05' };

  function bmChecks() {
    return BM_CHECK.map(function (c) {
      var r = { item: c.item, result: c.result, state: c.state, locate: c.locate };
      if (r.item.indexOf('对象关系定义') >= 0) {
        var zero = RELDEFS.filter(function (x) { return x.expect() === 0; });
        r.result = (RELDEFS.length - zero.length) + '/' + RELDEFS.length + ' 条定义具备实例';
      }
      if (r.item.indexOf('是否获取到实际数据') >= 0 && DSTATE.patchDone) { r.result = '数据版本 ' + dataLive() + '（完整批次，已生效）'; r.state = '通过'; }
      return r;
    });
  }
  function bmRuns() { return BM_RUNS; }
  function bmState() { return BM; }
  function runBuild(mode) {
    var t = now();
    if (!dataComplete()) {
      BM_RUNS.unshift({ at: t, mode: mode || '手动', scope: '对象实例 + 关系实例', objs: '—', rels: '—', source: DSTATE.live, dataVer: DSTATE.live, deadline: '—', status: '失败', current: false,
        err: '上游数据批次未完整生效 → 建模中止，不覆盖上一次有效模型 ' + BM.current });
      BM.lastFail = t;
      return { err: '上游数据批次未完整生效（' + DSTATE.live + '）→ 建模中止，未覆盖上一次有效模型 ' + BM.current };
    }
    BM_RUNS.forEach(function (r) { r.current = false; });
    var nv = 'MODEL-2026-12-11-A';
    BM_RUNS.unshift({ at: t, mode: mode || '手动', scope: '对象实例 + 关系实例', objs: '材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 50 · 库存 20',
      rels: '供应 60 · BOM 471 · 替代 7 · 委外 21 · 库存归属 20 · 采购履约 50', source: DSTATE.live, dataVer: DSTATE.live, deadline: t, status: '成功', current: true });
    BM.current = nv;
    return { ok: nv };
  }

  /* ==========================================================================
   * 六、模型依赖门（分析模型必须通过图谱，不得绕过）
   * ========================================================================*/
  var GATE = {
    skuABC: { objType: 'OBJ-SKU', metrics: ['MET-KRV', 'MET-KVL'], rels: ['RLD-02'] },
    matABC: { objType: 'OBJ-MAT', metrics: ['MET-MAM', 'MET-MVL'], rels: ['RLD-01', 'RLD-02'] },
    supABC: { objType: 'OBJ-SUP', metrics: ['MET-SPT'], rels: ['RLD-01'] },
    skuKR: { objType: 'OBJ-SKU', metrics: ['MET-KRV', 'MET-KCN'], rels: ['RLD-02', 'RLD-03'] },
    matKR: { objType: 'OBJ-MAT', metrics: ['MET-MAM', 'MET-MLT', 'MET-MSU', 'MET-MAL', 'MET-MGP'], rels: ['RLD-01', 'RLD-03'] },
    supKR: { objType: 'OBJ-SUP', metrics: ['MET-SPT', 'MET-SCN', 'MET-SQR', 'MET-SOT'], rels: ['RLD-01'] }
  };
  function gate(kind) {
    var g = GATE[kind]; if (!g) return { ok: false, reasons: ['未定义的运行单元'] };
    var graph = currentGraph(), mv = MVERS.filter(function (v) { return v.status === '当前有效'; })[0] || MVERS[0];
    var need = g.metrics, missing = need.filter(function (id) { return !metricReady(id); });
    var relDefs = g.rels.map(function (id) { return relDefOf(id); }).filter(Boolean);
    var relMissingInst = relDefs.filter(function (r) { return r.expect() === 0; });
    var reasons = [];
    if (missing.length) reasons.push('图谱当前版本（' + graph.v + '，' + graph.status + '）缺少所需指标节点：' + missing.join('/') + '；上游原因：' + '指标引擎 JOB-M02 未就绪（委外域数据缺失）');
    if (missing.length) reasons.push('图谱版本状态：' + graph.status + ' → 不得作为模型分析基础；请先补齐上游（数据引擎重试 → 指标重算 → 图谱增量更新）');
    if (!graphNodeExists(g.objType)) reasons.push('图谱缺少对象类型节点 ' + g.objType);
    return {
      ok: reasons.length === 0, kind: kind, graph: graph.v, graphStatus: graph.status,
      metricVersion: mv.v, dataVersion: dataLive(), model: BM.current,
      needMetric: need, missingMetric: missing, rels: g.rels, relDefs: relDefs, relMissingInst: relMissingInst, reasons: reasons
    };
  }
  /* 追溯链：策略 / 模型结果 → 图谱版本 → 指标结果 → 数据版本 → 数据来源 */
  function trace(opt) {
    opt = opt || {};
    var graph = currentGraph(), mv = MVERS.filter(function (v) { return v.status === '当前有效'; })[0] || MVERS[0];
    var dvv = DVERS.filter(function (v) { return v.v === dataLive(); })[0] || DVERS[0];
    var srcIds = uniq((dvv.jobs || []).map(function (jid) { var j = DJOBS.filter(function (x) { return x.id === jid; })[0]; return j ? j.source : null; }).filter(Boolean));
    var srcNames = srcIds.map(function (sid) { var d = (Z.datasources || []).filter(function (x) { return x.id === sid; })[0]; return sid + (d ? ' ' + d.name : ''); });
    return [
      { layer: '业务结论 / 策略建议', item: opt.subject || '（演示：以该策略为例）', ver: opt.subjectVer || '—', note: opt.note || '策略建议基于图谱中的业务对象、对象关系、指标及模型分析结果形成' },
      { layer: '模型分析结果', item: opt.model || 'ABC+XYZ / 卡拉杰克（分析模型）', ver: opt.label || '（未固化则为模型建议）', note: '模型运行时绑定实际使用的图谱版本与指标 / 数据版本' },
      { layer: '图谱版本', item: opt.graphItem || '业务知识图谱（对象 + 关系 + 指标 + 指标关系）', ver: graph.v, note: graph.status + '｜' + graph.scope },
      { layer: '指标结果及版本', item: (opt.metrics || []).length ? opt.metrics.join(' / ') : '采购金额 / 交付及时率 / 采购提前期 / 缺料风险缺口 等 22 项', ver: mv.v, note: mv.status + '｜就绪 ' + mv.ready + '/22' },
      { layer: '数据版本', item: dvv.scope, ver: dvv.v, note: dvv.status + '｜' + dvv.note },
      { layer: '数据来源', item: srcNames.join(' · '), ver: '—', note: '数据引擎 JOB 产出：' + (dvv.jobs || []).join(' / ') }
    ];
  }

  /* ==========================================================================
   * 七、画像评分（统一 10 分制 + 原始值 + 评分依据；方向感知）
   * ========================================================================*/
  var RADAR = {
    sup: [
      { name: '交付表现', parts: [{ id: 'MET-SOT', w: 1 }], rule: '交付及时率 按供应商群体分布映射 0–10 分' },
      { name: '质量表现', parts: [{ id: 'MET-SQR', w: 1 }], rule: '质量合格率 按群体分布映射 0–10 分' },
      { name: '产能保障', parts: [{ id: 'MET-SCP', w: 1 }], rule: '报备产能 按群体分布映射；未报备按中性 5 分并标注依据不足' },
      { name: '规模支撑', parts: [{ id: 'MET-SPT', w: 1 }], rule: '采购金额贡献 按群体分布映射' },
      { name: '集中风险', parts: [{ id: 'MET-SCN', w: 1 }], rule: '采购金额占比 越高越集中 → 反向计分' },
      { name: '交付稳定', parts: [{ id: 'MET-SAV', w: 1 }], rule: '平均逾期天数 → 反向计分' }
    ],
    mat: [
      { name: '价值贡献', parts: [{ id: 'MET-MAM', w: 1 }], rule: '消耗金额 按材料群体分布映射' },
      { name: '需求稳定', parts: [{ id: 'MET-MVL', w: 1 }], rule: 'CV 波动率 → 反向计分' },
      { name: '提前期', parts: [{ id: 'MET-MLT', w: 1 }], rule: '采购提前期（天）→ 反向计分' },
      { name: '库存健康', parts: [{ id: 'MET-MDO', w: 1 }], rule: '覆盖天数 区间最优（15–60 天）' },
      { name: '断料风险', parts: [{ id: 'MET-MGP', w: 1 }, { id: 'MET-MSU', w: 0.6 }], rule: '缺料缺口（反向）+ 单一来源标志（反向，权重 0.6）加权' },
      { name: '来源安全', parts: [{ id: 'MET-MAL', w: 1 }, { id: 'MET-MSU', w: 0.5 }], rule: '已认证替代料占比（正向）+ 非单一来源（反向标志 0.5 权重）' }
    ],
    sku: [
      { name: '收入贡献', parts: [{ id: 'MET-KRV', w: 1 }], rule: '收入金额 按 SKU 群体分布映射' },
      { name: '需求稳定', parts: [{ id: 'MET-KVL', w: 1 }], rule: 'CV 波动率 → 反向计分' },
      { name: '计划质量', parts: [{ id: 'MET-KPF', w: 1 }], rule: '计划兑现率 正向计分' },
      { name: '变更活跃', parts: [{ id: 'MET-KCH', w: 1 }], rule: '变更次数 → 反向计分' },
      { name: '委外交付', parts: [{ id: 'MET-KOF', w: 1 }], rule: 'OEM 交付异常率 → 反向计分' },
      { name: '材料风险', parts: [{ id: 'MET-KCN', w: 1 }], rule: '关键材料项数 → 反向计分' }
    ]
  };
  function radar(kind, code) {
    var dims = RADAR[kind] || [], out = [], tot = 0, tw = 0;
    dims.forEach(function (d) {
      var sum = 0, ws = 0, parts = [];
      d.parts.forEach(function (p) {
        var s = scoreOf(p.id, code);
        parts.push({ id: p.id, name: MET_MAP[p.id].name, w: p.w, raw: s.raw, score: s.score, unit: s.unit, basis: s.basis, inadequate: !!s.inadequate });
        sum += s.score * p.w; ws += p.w;
      });
      var sc = rn(sum / ws, 1);
      out.push({ name: d.name, score: sc, rule: d.rule, parts: parts, inadequate: parts.some(function (p) { return p.inadequate; }) });
      tot += sc; tw++;
    });
    return { kind: kind, code: code, dims: out, overall: tw ? rn(tot / tw, 1) : 0, metrics: RADAR[kind] ? dims.map(function (d) { return d.parts.map(function (p) { return p.id; }); }) : [] };
  }
  function radarSvg(kind, code, size) {
    var r = radar(kind, code), n = r.dims.length, S = size || 220, cx = S / 2, cy = S / 2, R = S / 2 - 26;
    if (!n) return '<div class="tip">该对象类型暂未配置评分维度</div>';
    var pt = function (i, v) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / n, k = Math.max(0, Math.min(10, v)) / 10;
      return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k];
    };
    var svg = '<svg viewBox="0 0 ' + S + ' ' + S + '" width="' + S + '" height="' + S + '" class="radar">';
    [2, 4, 6, 8, 10].forEach(function (g) {
      var d = [];
      for (var i = 0; i < n; i++) { var p = pt(i, g); d.push((i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)); }
      svg += '<path d="' + d.join(' ') + ' Z" fill="none" stroke="rgba(24,40,72,.10)"/>';
    });
    for (var i = 0; i < n; i++) { var e = pt(i, 10); svg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + e[0].toFixed(1) + '" y2="' + e[1].toFixed(1) + '" stroke="rgba(24,40,72,.10)"/>'; }
    var d2 = r.dims.map(function (dd, i) { var p = pt(i, dd.score); return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    svg += '<path d="' + d2 + ' Z" fill="rgba(47,99,224,.18)" stroke="#2f63e0" stroke-width="2"/>';
    r.dims.forEach(function (dd, i) {
      var p = pt(i, dd.score);
      svg += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3" fill="#2f63e0"/>';
      var l = pt(i, 11.6);
      svg += '<text x="' + l[0].toFixed(1) + '" y="' + (l[1] + 3).toFixed(1) + '" text-anchor="middle" font-size="9" fill="#5b6b8c">' + dd.name + ' ' + dd.score + '</text>';
    });
    svg += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" font-size="15" font-weight="700" class="mono" fill="#1b2432">' + r.overall + '</text>';
    svg += '</svg>';
    return svg;
  }

  /* ==========================================================================
   * 八、三引擎状态（供流程状态条与 AI 工作空间使用）
   * ========================================================================*/
  function stageStatus() {
    var dOk = !DJOBS.some(function (j) { return j.status === '失败'; });
    var mOk = MSTATE.blocked.length === 0;
    var gOk = GSTATE.missing.length === 0;
    return [
      { no: '01–02', name: '数据接入与治理 / 业务对象建模', state: '就绪', detail: '6 数据源 · 12 数据对象 · 6 类对象 · 7 条关系定义', view: 'datahub', tab: 'sources' },
      { no: '03', name: '数据引擎', state: dOk ? '正常' : '异常', detail: '6 个 JOB｜成功 5 · 失败 1（委外订单）', view: 'dataengine', tab: 'jobs' },
      { no: '04', name: '指标引擎', state: mOk ? '正常' : '部分就绪', detail: '22 项指标｜就绪 ' + (22 - MSTATE.blocked.length) + ' · 未就绪 ' + MSTATE.blocked.length, view: 'metricengine', tab: 'catalog' },
      { no: '05', name: '知识图谱引擎', state: gOk ? '正常' : '部分就绪', detail: '当前版本 ' + GSTATE.live + '｜指标节点 ' + (22 - GSTATE.missing.length) + '/22', view: 'kgengine', tab: 'build' },
      { no: '06', name: '分析模型与策略', state: (mOk && gOk) ? '可用' : '部分受阻', detail: '6 个运行单元｜可运行 ' + ['skuABC', 'matABC', 'supABC', 'skuKR', 'matKR', 'supKR'].filter(function (k) { return gate(k).ok; }).length + '/6', view: 'analytics', tab: 'catalog' }
    ];
  }

  global.ENG = {
    /* 数据引擎 */
    dataJobs: dataJobs, dataVersions: dataVersions, dataRecords: dataRecords, dataLive: dataLive,
    dataComplete: dataComplete, dataValid: dataValid,
    runDataJob: runDataJob, retryDataJob: retryDataJob, stopDataJob: stopDataJob, toggleSchedule: toggleSchedule,
    /* 指标引擎 */
    metrics: metrics, metricOf: metricOf, metricRels: metricRels, metricJobs: metricJobs, metricVersions: metricVersions,
    metricRecords: metricRecords, metricReady: metricReady, metricRaw: metricRaw, metricValue: metricValue, metricRange: rangeOf, scoreOf: scoreOf,
    runMetricJob: runMetricJob, objsOfKind: objsOfKind, MET_TYPES: MREL_TYPES,
    /* 关系定义与实例 */
    relDefs: function () { return RELDEFS; }, relDefOf: relDefOf, relStats: relStats, relInstances: relInstances,
    /* 图谱引擎 */
    graphJobs: graphJobs, graphVersions: graphVersions, graphRecords: graphRecords, graphModel: graphModel,
    graphChecks: graphChecks, runGraphJob: runGraphJob, currentGraph: currentGraph,
    strategyNodes: strategyNodes, strategyEdges: strategyEdges, allNodes: allNodes, allEdges: allEdges,
    /* 建模验证 / 实际建模 */
    bmChecks: bmChecks, bmRuns: bmRuns, bmState: bmState, runBuild: runBuild,
    /* 依赖门 / 追溯 / 画像评分 */
    gate: gate, GATE: GATE, trace: trace, radar: radar, radarSvg: radarSvg, RADAR: RADAR,
    stageStatus: stageStatus, versions: function () { return { data: dataLive(), metric: MSTATE.live, graph: GSTATE.live, model: BM.current }; }
  };
})(window);
