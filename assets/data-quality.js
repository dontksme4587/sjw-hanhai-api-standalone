/* ============================================================================
 * v0.17 新增：数据质量检查（原「数据质量治理」深化为「数据质量检查」）
 *   职责边界：只检查**已接入数据本身**的质量（完整性/有效性/准确性/一致性/唯一性/时效性/属性完整性异常）；
 *             不判断业务模型是否完整、不判断业务关系是否成立、不因为将来要建模而要求企业改数据结构。
 *   闭环：发现问题 → 生成治理事项 → 分析与判断 → 治理处理 → 重新检查 → 关闭（或回到待处理）。
 *   规则与问题分开维护；原始数据不被直接覆盖；状态写入 localStorage（可恢复初始演示态）。
 * ⚠ 全部为 MOCK 演示数据。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U;
  var KEY = 'psp_dq_v017';

  /* ---------------- ① 检查规则（规则 ≠ 问题） ---------------- */
  var RULES = [
    { id: 'R-01', name: '必填字段非空', obj: '物料主数据', field: '基本计量单位 / 材料类型', way: '确定性规则', cond: '必填字段为空', on: true, last: '2026-12-11 06:30' },
    { id: 'R-02', name: '编码唯一性', obj: '物料主数据', field: '材料编码', way: '确定性规则', cond: '同一编码出现多条记录', on: true, last: '2026-12-11 06:30' },
    { id: 'R-03', name: '日期合法性与先后关系', obj: '采购订单', field: '承诺交期 / 创建日期', way: '确定性规则', cond: '非法日期，或交期早于创建日期', on: true, last: '2026-12-11 06:31' },
    { id: 'R-04', name: '属性完整性分布（统计）', obj: '物料主数据', field: '颜色 / 关键标识', way: '统计检查', cond: '同类记录 ≥ 90% 有值而个别为空', on: true, last: '2026-12-11 06:32' },
    { id: 'R-05', name: '同步时效性', obj: '各接入数据源', field: '最近更新时间', way: '确定性规则', cond: '超过规定同步周期未更新', on: true, last: '2026-12-11 06:33' },
    { id: 'R-06', name: '数值分布异常（统计）', obj: '库存 / 消耗台账', field: '消耗数量', way: '统计检查', cond: '偏离同类分布（> 均值 + 2σ）', on: true, last: '2026-12-11 06:34' },
    { id: 'R-07', name: '编码映射完整性', obj: '供应商主数据 / 物料主数据', field: '供应商编码 / 自定义字段', way: '确定性规则', cond: '源值无对应映射记录，或源字段未接入', on: true, last: '2026-12-11 06:35' }
  ];

  /* ---------------- ② 问题记录（重整 v0.15 的 DQ-01..14，并新增属性完整性/复核失败示例） ---------------- */
  function I(id, cat, level, obj, desc, recs, src, way, rule, status, fix, verify, ev, ai, advice) {
    return { id: id, cat: cat, level: level, obj: obj, desc: desc, recs: recs, src: src, way: way, rule: rule,
      status: status, fix: fix || '', verify: verify || 'pass', ev: ev || '', ai: ai || '', advice: advice || '', hist: [] };
  }
  var SEED = [
    I('DQ-01', '完整性', '明确问题', '物料主数据', 'M031 基本计量单位（必填）为空', '1 条（M031）', 'DS-01（SAP 物料主数据）', '规则检查', 'R-01', '待处理',
      '', 'pass', 'MARA.MEINS 为空；同批次导入 1,286 条中仅此 1 条为空', '该字段为必填，缺失会导致单位换算与需求计算错误。', '补充基本计量单位后重新检查'),
    I('DQ-02', '属性完整性异常', '疑似问题', '物料主数据', '同类物料大多有「颜色」值，6 条为空', '6 / 42 条（示例：M009 / M017 / M024 / M030 / M038 / M041）', 'DS-01（SAP 物料主数据）', '统计检查', 'R-04', '待确认',
      '', 'pass', '同类别 42 条中 36 条有值（85.7%），6 条为空；不构成「必填」规则违反', '可能是属性对部分物料不适用（如内部结构件无颜色要求），也可能是漏填。', '由业务确认：确实缺失 / 该属性不适用 / 属正常情况'),
    I('DQ-03', '完整性', '明确问题', '采购提前期分段', 'M014 / M032 的「收货与 IQC / 入库上架」分段耗时未采集', '2 条（M014 / M032）', 'DS-01（采购订单历史）', '规则检查', 'R-01', '处理中',
      '', 'fail', '五阶段提前期仅采集到 3 段，缺失 2 段', '分段缺失使提前期只能按合同标准值估算，影响库存目标口径。', '补齐分段耗时；若确实无法采集，应改用其它口径并留痕'),
    I('DQ-04', '完整性', '明确问题', '采购订单', '部分订单未回传承诺交期（字段为空）', '7 条', 'DS-02（采购订单与交付）', '规则检查', 'R-01', '待处理',
      '', 'pass', 'EKES.EINDT 为空，涉及 7 条订单行', '承诺交期为空会使交付及时率的分母口径不完整。', '向供应商回传承诺交期后补录'),
    I('DQ-05', '唯一性', '疑似问题', '物料主数据', '2 条材料名称高度相似（同名不同料号），疑似重复', '2 条（M022 / M023）', 'DS-01（SAP 物料主数据）', '统计检查', 'R-02', '待确认',
      '', 'pass', '名称相似度 96%，但料号、供应商、用量均不同', '可能是历史遗留编码，也可能本来就是两种料，<b>不能直接判为重复</b>。', '由主数据责任人确认是否需要合并评审'),
    I('DQ-06', '一致性', '明确问题', 'BOM 组件关系', '1 个 SKU 的两版 BOM 生效时间重叠', '1 组（NB-A16）', 'DS-03（外部 BOM 反馈）', '规则检查', 'R-03', '待确认',
      '', 'pass', '同一 SKU 两条 BOM 的生效区间存在交集', '本项为<b>数据冲突</b>（同一数据的两种记录不一致）；取哪一版属业务判断，不在数据治理范围。', '确认应以哪一版为准，并修正生效日期'),
    I('DQ-07', '准确性', '疑似问题', '库存及库存变动', 'M027 库龄 205 天、M035 库龄 178 天，偏离同类区间', '2 条', 'DS-01（库存快照）', '统计检查', 'R-06', '待确认',
      '', 'pass', '库龄分布中位 46 天，该 2 条明显偏离', '可能为真实的长库龄（业务解释：有未来需求），也可能是日期记录错误。', '确认是否存在对应的未来需求；无需求则按呆滞治理'),
    I('DQ-08', '准确性', '疑似问题', '消耗台账', '3 项材料出现异常尖峰消耗（> 均值 + 2σ）', '3 条', 'DS-01 / DS-06（台账）', '统计检查', 'R-06', '待确认',
      '', 'pass', 'M005 / M012 / M027 单月消耗为均值的 3.6–5.2 倍', '尖峰可能来自一次性补单等业务原因，<b>异常不等于错误</b>。', '由业务确认原因；若为正常业务，标记正常并保留记录'),
    I('DQ-09', '有效性', '明确问题', '供应商主数据', '1 条供应商编码在 SAP 中无对应记录（门户导入）', '1 条（源值：S9999）', 'DS-05（协同门户导入）', '规则检查', 'R-07', '待处理',
      '', 'pass', '映射规则：门户 supplierCode → SAP LFA1.LIFNR；失败记录 1 条', '该供应商暂不纳入采购金额与评分计算。', '核对源值并修正映射，或确认为无效导入'),
    I('DQ-10', '完整性', '明确问题', '物料主数据', '自定义字段「淘汰/停用标识」未接入', '整字段（源字段未接入）', 'DS-01（SAP 物料主数据）', '规则检查', 'R-07', '待处理',
      '', 'pass', '字段未在字段映射中启用（MAP-14 未启用）', '字段未接入导致旧款淘汰料需人工标记。', '在「字段映射」中启用该字段后重新接入'),
    I('DQ-11', '完整性', '明确问题', '委外业务数据', '2 笔委外订单未回传余料数量', '2 笔', 'DS-03（委外协同系统）', '规则检查', 'R-01', '待处理',
      '', 'pass', '余料数量字段为空（齐套率与损耗可正常计算）', '仅影响余料管理结论的完整性。', '向代工厂追回余料数量'),
    I('DQ-12', '时效性', '明确问题', '委外业务数据', 'DS-03 委外协同系统最近同步停在 2026-12-09 18:20（超过同步周期）', '整数据源', 'DS-03', '规则检查', 'R-05', '待处理',
      '', 'pass', '同步周期 1 次 / 日，已超期约 1.5 天', '委外齐套率与在制数据可能滞后。', '检查同步任务（数据引擎 → JOB）并重新同步'),
    I('DQ-13', '时效性', '疑似问题', '库存及库存变动', '库存快照存在延迟（部分地点最近更新早于当前周期）', '3 个地点', 'DS-01（库存快照）', '规则检查', 'R-05', '待确认',
      '', 'pass', '快照时间戳晚于口径截止时间', '缺口计算按快照口径，结论需标注数据截止时间。', '确认快照生成是否正常；必要时重新抽取'),
    I('DQ-14', '完整性', '明确问题', '采购提前期分段', 'M014「收货与 IQC」分段补齐后重新检查仍未通过', '1 条（M014）', 'DS-01', '规则检查', 'R-01', '待处理',
      '', 'fail', '上次处理已补充「收货与 IQC」段，但「入库上架」段仍为空', '复核未通过：处理动作已记录，问题重新进入待处理，<b>不覆盖历史处理记录</b>。', '继续补齐剩余分段，再次提交复核')
  ];

  /* ---------------- ③ 状态与持久化 ---------------- */
  var S = { issues: [], rules: [], sel: null, f: { cat: '', lvl: '', st: '', src: '' } };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function seed() { S.issues = clone(SEED); S.rules = clone(RULES); S.sel = null; S.f = { cat: '', lvl: '', st: '', src: '' }; }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify({ issues: S.issues, rules: S.rules })); } catch (e) { }
  }
  function load() {
    try { var raw = localStorage.getItem(KEY); if (!raw) return false; var d = JSON.parse(raw); if (!d || !d.issues) return false; S.issues = d.issues; S.rules = d.rules || clone(RULES); return true; } catch (e) { return false; }
  }
  function restore() { try { localStorage.removeItem(KEY); } catch (e) { } seed(); }
  seed();

  /* ---------------- ④ 统计（全部按当前记录动态计算） ---------------- */
  function counts() {
    var c = { total: S.issues.length, 待确认: 0, 待处理: 0, 处理中: 0, 待复核: 0, 已关闭: 0, 已忽略: 0, 明确问题: 0, 疑似问题: 0 };
    S.issues.forEach(function (i) { c[i.status] = (c[i.status] || 0) + 1; c[i.level] = (c[i.level] || 0) + 1; });
    return c;
  }
  function issue(id) { return S.issues.filter(function (i) { return i.id === id; })[0] || null; }

  /* ---------------- ⑤ 治理动作（按状态可用，动作不同按钮不同） ---------------- */
  function actsOf(i) {
    var a = [];
    if (i.status === '待确认') a.push('确认存在问题', '确认属于正常情况', '忽略本次异常', '标记不适用');
    else if (i.status === '待处理') a.push('补充数据', '修复数据', '忽略本次异常', '标记不适用');
    else if (i.status === '处理中') a.push('补充数据', '修复数据');
    else if (i.status === '待复核') a.push('重新检查');
    return a;
  }
  function log(i, type, note, before, after) {
    i.hist.push({ at: '2026-12-11 17:40', by: '采购数据责任人（演示）', type: type, note: note || '', before: before || '', after: after || '' });
  }
  function act(i, type) {
    if (!i) return;
    if (actsOf(i).indexOf(type) < 0) { U.toast('当前状态（' + i.status + '）不支持该操作'); return; }
    if (type === '确认存在问题') { i.status = '待处理'; log(i, type, '确认该问题成立'); }
    else if (type === '确认属于正常情况') { i.status = '已关闭'; log(i, type, '业务确认属正常情况，<b>未修改原始数据</b>'); }
    else if (type === '忽略本次异常') { i.status = '已忽略'; log(i, type, '用户决定本次不处理（原因示例：影响可控）'); }
    else if (type === '标记不适用') { i.status = '已关闭'; log(i, type, '该属性对相关记录不适用，<b>未修改原始数据</b>'); }
    else if (type === '补充数据' || type === '修复数据') {
      var before = i.fix || '（空）';
      i.fix = type === '补充数据' ? '已补充：按业务口径填入' : '已修复：按规则修正';
      i.status = '待复核';
      log(i, type, '处理完成，等待重新检查', before, i.fix);
    } else if (type === '重新检查') {
      var pass = (i.verify !== 'fail');
      log(i, '重新检查', pass ? '检查通过' : '检查<b>未通过</b>（仍存在同类问题）');
      if (pass) i.status = '已关闭'; else { i.status = '待处理'; }
      U.toast(pass ? '重新检查通过 → 问题已关闭' : '重新检查未通过 → 问题回到「待处理」（处理记录保留）');
      persist(); render(); return;
    }
    U.toast('已执行：' + type + '（问题状态 → ' + i.status + '）');
    persist(); render();
  }

  /* ---------------- ⑥ 页面：质量概况 + 问题列表 ---------------- */
  function pane() {
    var c = counts();
    var st = U.statBar([
      { label: '检查数据规模', value: '1,286 条 + 4 个数据源', sub: '物料 / 供应商 / 采购 / 库存 / 委外' },
      { label: '发现问题', value: c.total, sub: '明确 ' + c.明确问题 + ' · 疑似 ' + c.疑似问题, tone: 'warn' },
      { label: '待确认', value: c.待确认, tone: c.待确认 ? 'warn' : 'ok', sub: '尚未判断' },
      { label: '待处理 / 处理中', value: c.待处理 + ' / ' + c.处理中, tone: (c.待处理 + c.处理中) ? 'warn' : 'ok', sub: '已确认需治理' },
      { label: '待复核', value: c.待复核, sub: '等待重新检查' },
      { label: '已关闭 / 已忽略', value: c.已关闭 + ' / ' + c.已忽略, tone: 'ok', sub: '闭环完成' }
    ]);
    var cats = ['完整性', '有效性', '准确性', '一致性', '唯一性', '时效性', '属性完整性异常'];
    var srcs = S.issues.map(function (i) { return i.src; }).filter(function (v, i2, a) { return a.indexOf(v) === i2; });
    var f = S.f;
    var rows = S.issues.filter(function (i) {
      if (f.cat && i.cat !== f.cat) return false;
      if (f.lvl && i.level !== f.lvl) return false;
      if (f.st && i.status !== f.st) return false;
      if (f.src && i.src !== f.src) return false;
      return true;
    }).map(function (i) {
      return ['<span class="ev-btn" data-dqopen="' + i.id + '">' + i.id + '</span>', i.cat, i.level === '明确问题' ? U.tag('明确问题', 'bad') : U.tag('疑似问题', 'warn'),
        i.obj, i.desc, i.recs, i.src, i.way, i.status, '<span class="btn sm ghost" data-dqopen="' + i.id + '">查看 / 处理</span>'];
    });
    var opts = function (list, v, all) { return ['<option value="">' + all + '</option>'].concat(list.map(function (x) { return '<option value="' + U.esc(x) + '"' + (v === x ? ' selected' : '') + '>' + U.esc(x) + '</option>'; })).join(''); };
    var filters = '<div class="filters" style="flex-wrap:wrap">' +
      '<select data-dq-f="cat">' + opts(cats, f.cat, '全部问题类型') + '</select>' +
      '<select data-dq-f="lvl">' + opts(['明确问题', '疑似问题'], f.lvl, '全部级别') + '</select>' +
      '<select data-dq-f="st">' + opts(['待确认', '待处理', '处理中', '待复核', '已关闭', '已忽略'], f.st, '全部状态') + '</select>' +
      '<select data-dq-f="src">' + opts(srcs, f.src, '全部数据来源') + '</select>' +
      '<span style="flex:1"></span><span class="btn sm ghost" data-dq-reset>恢复初始演示态</span>' +
      '<span class="ev-note">共 ' + S.issues.length + ' 条问题｜当前筛选 ' + rows.length + ' 条</span></div>';
    var ruleRows = S.rules.map(function (r) {
      return [r.id, r.name, r.obj, r.field, r.way, r.cond, r.on ? U.tag('启用', 'ok') : U.tag('停用', ''), r.last];
    });
    return st + filters +
      U.table({ head: ['问题编号', '问题类型', '级别', '数据对象', '问题描述', '涉及记录', '数据来源', '发现方式', '状态', '操作'], rows: rows, raw: true,
        note: '共 ' + S.issues.length + ' 条问题｜<b>异常 ≠ 错误、缺失 ≠ 问题</b>：疑似问题需业务确认后才进入治理｜点编号查看详情与治理操作' }) +
      U.block({ title: '检查规则（规则 ≠ 问题）', note: '共 ' + S.rules.length + ' 条规则；删除或停用规则不会连带删除已发现的问题与历史治理记录', collapse: true,
        body: U.table({ head: ['规则', '规则名称', '检查对象', '检查字段', '检查方式', '判断条件', '状态', '最近检查时间'], rows: ruleRows, raw: true,
          note: '修改规则不会覆盖历史检查结果，需重新执行检查产生新结果' }) }) +
      U.noteList([
        '<b>职责边界</b>：本页只检查已接入数据本身的质量（完整性 / 有效性 / 准确性 / 一致性 / 唯一性 / 时效性 / 属性完整性异常）；<b>不判断业务模型是否完整、不判断业务关系是否成立</b>。',
        '原 DQ-01（SKU 无 BOM）、DQ-11（替代料未建立适用 SKU/工厂关联）属业务建模范畴，已移出问题清单，改由「业务模型管理」处理。',
        '原始数据不被治理操作直接覆盖：确认正常 / 忽略 / 标记不适用均不改数据；补充或修复会记录修改前值、修改后值、操作者与时间。',
        '状态流转：待确认 → 待处理 → 处理中 → 待复核 → 已关闭（复核未通过则回到待处理，历史处理记录保留）。'
      ], { id: 'nt-dq', brief: '口径与说明：职责边界 / 移出项 / 数据保护 / 状态流转' });
  }

  /* ---------------- ⑦ 详情抽屉（含治理操作） ---------------- */
  function detail(id) {
    var i = issue(id); if (!i) return;
    var acts = actsOf(i).map(function (a) { return '<span class="btn ' + (a === '重新检查' ? 'primary ' : '') + 'sm" data-dqact="' + a + '" data-dqid="' + i.id + '">' + a + '</span>'; }).join('');
    var hist = i.hist.length ? U.table({ head: ['时间', '操作人', '动作', '说明', '修改前', '修改后'], cls: 'compact',
      rows: i.hist.map(function (h) { return [h.at, h.by, h.type, h.note, h.before, h.after]; }) }) : '<div class="tbl-cap">暂无处理记录</div>';
    U.drawer({
      title: '数据质量问题 · ' + i.id, tag: i.level === '明确问题' ? U.tag('明确问题', 'bad') : U.tag('疑似问题', 'warn'),
      body: U.table({ head: ['项', '内容'], cls: 'compact', rows: [
        ['问题描述', i.desc], ['问题类型 / 级别', i.cat + ' · ' + i.level], ['数据对象', i.obj],
        ['检查依据', i.rule + '（' + ((S.rules.filter(function (r) { return r.id === i.rule; })[0] || {}).name || '') + '）'],
        ['涉及记录', i.recs], ['数据来源', i.src], ['发现方式', i.way],
        ['异常字段与原始值', i.ev || '—'], ['问题发现时间', '2026-12-11 06:30 ~ 06:35（本轮检查）'],
        ['AI 分析说明', i.ai || '—'], ['处理建议', i.advice || '—'], ['当前状态', i.status],
        ['治理后值', i.fix ? i.fix : '（未处理，原始数据未被修改）']
      ], note: '原始值与治理后值分开显示；确认正常 / 忽略 / 不适用均不修改原始数据' }) +
        '<div class="actions" style="margin:10px 0">' + (acts || '<span class="ev-note">当前状态无可执行动作</span>') + '</div>' +
        '<div class="mini-h">历史处理记录</div>' + hist
    });
  }

  /* ---------------- ⑧ 渲染桥（供 views-modeling 调用） ---------------- */
  var HOST = null;
  function render() { if (HOST) { HOST.innerHTML = '<div class="view-grid">' + pane() + '</div>'; U.animatedBars(HOST); U.animatedFills(HOST); } }
  function mount(host) { HOST = host; }

  /* ---------------- ⑨ 交互（document 级委托） ---------------- */
  function inView(el) { var v = U.$('#view'); return v && v.contains(el); }
  function hit(e, s) { var el = e.target.closest ? e.target.closest(s) : null; return (el && inView(el)) ? el : null; }
  document.addEventListener('click', function (e) {
    var el;
    if ((el = hit(e, '[data-dqopen]'))) { detail(el.dataset.dqopen); return; }
    if ((el = hit(e, '[data-dq-reset]'))) { restore(); U.toast('已恢复初始演示态（数据质量问题全部复位）'); render(); return; }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-dqact]') : null;
    if (!b) return;
    var d = U.$('#drawerBody'); if (!d || !d.contains(b)) return;
    act(issue(b.dataset.dqid), b.dataset.dqact);
    detail(b.dataset.dqid);
  });
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || !t.hasAttribute || !t.hasAttribute('data-dq-f')) return;
    if (!inView(t)) return;
    S.f[t.getAttribute('data-dq-f')] = t.value; render();
  });

  global.DQ = { pane: pane, detail: detail, act: act, counts: counts, issues: function () { return S.issues; }, rules: function () { return S.rules; },
    state: S, mount: mount, render: render, persist: persist, load: load, restore: restore, actsOf: actsOf };
})(window);
