global.window = global;
require('./mock-data.js');
var B = global.MOCK_BASE;
function ok(v, label){ console.log((String(v).indexOf('NaN')>=0||String(v).indexOf('undefined')>=0?'FAIL ':'ok   ') + label + ' = ' + v); }
console.log('== 规模 ==');
ok(B.SKUS.length,'SKU'); ok(B.MATERIALS.length,'材料'); ok(B.SUPPLIERS.length,'供应商');
ok(B.FACTORIES.length,'工厂'); ok(B.POS.length,'PO'); ok(B.WOS.length,'委外'); ok(B.PRS.length,'PR');
ok(B.LEDGER.length,'台账行'); ok(B.STRATEGIES.length,'策略'); ok(B.CANDIDATES.length,'候选'); ok(B.RISKS.length,'风险'); 
console.log('== 计算 ==');
var g = B.gapOf('M014',8); ok(g.need+'/'+g.usable+'/'+g.effTransit+'/'+g.gap+'/'+g.rounded+'/'+g.trust,'gapOf(M014)');
ok(B.gapOf('M001',8).gap, 'gapOf(M001).gap');
ok(JSON.stringify(B.invOf('M005')), 'invOf(M005)');
var st = B.supStats('S07'); ok(st.onTimeRate+'/'+st.amount.toFixed(0)+'/'+st.share,'supStats(S07)');
var st2 = B.supStats('S11'); ok(st2.onTimeRate+'/'+st2.amount.toFixed(0),'supStats(S11=OEM)');
ok(B.dashboard().total.toFixed(0),'dashboard.total');
ok(B.dashboard().delivery.onTimeRate,'dashboard.onTimeRate');
ok(B.invCost('M035').judge + ' / ' + B.invCost('M035').value.toFixed(0), 'invCost(M035)');
ok(B.altOf('M003').length + ' / ' + B.altOf('M003')[0].status + ' / ' + B.altOf('M003')[0].switchCost, 'altOf(M003)');
ok(B.growthOf('M005').growth, 'growthOf(M005)');
var pa = B.prepAdvice({weeks:8}); ok(pa.length + ' 项 / 场景数 ' + (function(){var s={};pa.forEach(function(r){r.scenario.forEach(function(k){s[k]=1;});});return Object.keys(s).length;})(), 'prepAdvice');
ok(B.alerts().length,'alerts');
console.log('== 图谱 ==');
ok(B.GRAPH.nodes.length+'/'+B.GRAPH.edges.length,'graph n/e');
ok(B.neighbors('M014').length,'neighbors(M014)');
console.log('== AI 场景 ==');
['s1','s2','s3','s4','s5','s6','alerts'].forEach(function(id){
  var t = B.AI.run(id);
  console.log('  ' + id + ': ' + t.status + ' | 结论 ' + t.reply.conclusions.length + ' | 块 ' + t.blocks.length + ' | KPI ' + t.kpis.length + ' | ' + t.title);
});
var fb = B.AI.run('你好'); ok(fb.status,'fallback');
var t1 = B.AI.run('S07 产能风险影响'); ok(t1.id + ' ' + t1.title, 'S07 keyword route');
var t6 = B.AI.run('M008 有哪些替代料'); ok(t6.id + ' ' + t6.title, 'M008 keyword route');
/* ---------------- v0.1 新增：两阶段分类模型自检 ---------------- */
require('./models.js');
var MD = global.MODELS;
console.log('== 两阶段模型（v0.1） ==');
function cntOf(arr, f) { var o = {}; arr.forEach(function (x) { var k = f(x); o[k] = (o[k] || 0) + 1; }); return o; }
['mat', 'sku', 'sup'].forEach(function (kind) {
  var d = MD.dist(kind);
  var list = MD.listOf(kind);
  var quads = MD.kraljicOf ? list.map(function (x) { return MD.kraljicOf(kind, x.code).quad; }) : [];
  console.log('  ' + kind + ' 对象 ' + list.length + '｜第一阶段 ' + JSON.stringify(kind === 'sup' ? d.abc : d.nine) + '｜XYZ ' + JSON.stringify(d.xyz) + '｜四象限 ' + JSON.stringify(d.quad));
  var missing = ['战略型', '杠杆型', '瓶颈型', '常规型'].filter(function (q) { return !d.quad[q]; });
  console.log('    四象限覆盖：' + (missing.length ? '缺 ' + missing.join('/') : '四类齐全 ok'));
  if (kind !== 'sup') {
    var mx = ['X', 'Y', 'Z'].filter(function (x) { return !d.xyz[x]; });
    console.log('    XYZ 覆盖：' + (mx.length ? '缺 ' + mx.join('/') : 'X/Y/Z 齐全 ok'));
  }
});
var unfair = ['mat', 'sku', 'sup'].map(function (k) {
  var list = MD.listOf(k), bad = list.filter(function (x) { return MD.of(k, x.code).abc && MD.of(k, x.code).kraljic.value !== null && ((MD.of(k, x.code).abc.abc === 'A') === (MD.of(k, x.code).kraljic.quad === '战略型')); });
  return k + ' ' + bad.length + '/' + list.length;
});
console.log('  A 类 ≠ 战略型 的交叉检查（证明第二阶段不是标签查表）：' + unfair.join('｜'));
console.log('  模型参数条数：' + B.PARAMS.filter(function (p) { return /^PA-(ABC|XYZ|KR)/.test(p.id); }).length + '（并入策略参数）');
/* ---------------- v0.2 新增：关系网络（知识图谱）自检 ---------------- */
console.log('== 关系网络（v0.2） ==');
(function () {
  var g = B.GRAPH, bySrcType = {}, bad = [];
  g.edges.forEach(function (e) {
    bySrcType[e.srcType] = (bySrcType[e.srcType] || 0) + 1;
    if (!e.srcType || !e.status || !e.updatedAt || !e.basis || !e.scope || !e.validFrom) bad.push(e);
  });
  console.log('  图谱节点 ' + g.nodes.length + ' / 关系 ' + g.edges.length + '｜来源类型分布 ' + JSON.stringify(bySrcType));
  console.log('  元数据完整性：' + (bad.length ? '缺失 ' + bad.length + ' 条 ✗' : '来源类型/状态/有效期/适用范围/更新时间/业务依据 全部具备 ok'));
  var ai = g.edges.filter(function (e) { return e.srcType === 'AI推测关系'; });
  console.log('  AI 推测关系 ' + ai.length + ' 条：' + (ai.every(function (e) { return e.status.indexOf('待确认') >= 0; }) ? '全部标记「AI推测 / 待确认」ok' : '存在未标记项 ✗'));
  /* 数据一致性：画像对象 ⇄ 图谱节点 双向核对 */
  var nodeIds = {}; g.nodes.forEach(function (n) { nodeIds[n.id] = 1; });
  var profIds = {};
  B.MATERIALS.forEach(function (m) { profIds[m.code] = '材料'; });
  B.SKUS.forEach(function (s) { profIds[s.code] = 'SKU'; });
  B.SUPPLIERS.forEach(function (s) { profIds[s.code] = '供应商'; });
  var missingInGraph = Object.keys(profIds).filter(function (id) { return !nodeIds[id]; });
  var notInProfile = Object.keys(nodeIds).filter(function (id) { return !profIds[id] && /^(M0|S\d|NB-|KB-|MS-|HP-|MP-|GM-|MC-|AD-|CB-|HB-)/.test(id); });
  console.log('  画像对象在图谱中缺失：' + (missingInGraph.length ? missingInGraph.join('/') + ' ✗' : '无 ok') + '｜图谱中的业务对象不在画像中：' + (notInProfile.length ? notInProfile.join('/') + ' ✗' : '无 ok'));
  /* 典型场景覆盖 */
  var multiSku = B.MATERIALS.filter(function (m) { return B.SKUS.filter(function (s) { return B.bomQty(s.code, m.code) > 0; }).length >= 2; }).length;
  var multiSup = B.MATERIALS.filter(function (m) { return m.suppliers.length >= 2; }).length;
  var single = B.MATERIALS.filter(function (m) { return m.single; }).length;
  var subs = B.MATERIALS.filter(function (m) { return m.subs.length; }).length;
  var sharedSup = {}; B.MATERIALS.forEach(function (m) { m.suppliers.forEach(function (s) { sharedSup[s] = (sharedSup[s] || 0) + 1; }); });
  var shared = Object.keys(sharedSup).filter(function (k) { return sharedSup[k] >= 3; });
  console.log('  典型场景：一料多SKU ' + multiSku + ' 项｜一料多供应商 ' + multiSup + ' 项｜单源 ' + single + ' 项｜有替代料 ' + subs + ' 项｜共同供应商（供 ≥3 项材料）' + shared.length + ' 家(' + shared.join('/') + ')');
})();
/* ---------------- v0.3 新增：业务建模自检 ---------------- */
console.log('== 业务建模（v0.3） ==');
(function () {
  require('./biz-data.js');
  var Z = global.BIZ, M = global.MODELS, s = Z.scaled();
  console.log('  数据源 ' + Z.datasources.length + '｜数据对象 ' + Z.objects.length + '｜字段映射 ' + Z.mappings.length +
    '｜同步任务 ' + Z.jobs.length + '｜质量问题 ' + Z.quality.length);
  console.log('  对象类型 ' + Z.objTypes.length + '｜属性合计 ' + Object.keys(Z.props).reduce(function (a, k) { return a + Z.props[k].length; }, 0) +
    '｜模型目录 ' + Z.catalog().length + '｜版本 ' + Z.versions.length + '｜运行记录 ' + Z.runs.length);
  /* 一致性：数据对象规模必须与 MOCK 一致 */
  var ok = (s.mat === 50 && s.sku === 21 && s.sup === 12 && s.fac === 4 && s.po === 50 && s.wo === 14);
  console.log('  与 MOCK 一致性（材料50/SKU21/供应商12/工厂4/PO50/委外14）：' + (ok ? 'ok' : '不一致 ✗ 实际 ' + JSON.stringify(s)));
  /* 模型参数可配置 & 试运行会产生合理变化 */
  var r1 = Z.runModel({ cumA: 60, cumB: 85 });
  console.log('  试运行（ABC 60/85）：变化对象 ' + r1.changes.length + ' 个；SKU A/B/C → ' + r1.after.A + '/' + r1.after.B + '/' + r1.after.C);
  Z.runModel({ cumA: 80, cumB: 95 });
  var r2 = Z.runModel({ split: 40 });
  var quadChg = r2.changes.filter(function (c) { return c.moved.indexOf('象限') >= 0; }).length;
  console.log('  试运行（卡拉杰克分界 40）：象限变化 ' + quadChg + ' 个' + (quadChg > 0 ? ' ok' : ' ✗'));
  Z.runModel({ split: 50 });
  var r3 = Z.runModel({ W_OVERRIDE: { '供应商集中度': 2 } });
  console.log('  试运行（权重倍率 ×2）：变化 ' + r3.changes.length + ' 个' + (r3.changes.length > 0 ? ' ok' : ' ✗'));
  Z.runModel({ resetWeights: true });
  console.log('  发布/回滚：发布 ' + Z.publish('自检发布') + ' → 当前生效 ' + Z.versions.filter(function (v) { return v.status.indexOf('当前生效') >= 0; })[0].v);
  console.log('  建模验证检查项 ' + Z.validate().length + ' 项（通过 ' + Z.validate().filter(function (c) { return c[2] === 'ok'; }).length + ' / 告警 ' + Z.validate().filter(function (c) { return c[2] !== 'ok'; }).length + '）');
})();
/* ---------------- v0.6 新增：三引擎递进 + 图谱依赖门 + 版本追溯自检（含 v0.5 分析模型收敛断言） ---------------- */
console.log('== 三引擎体系（v0.6） ==');
(function () {
  require('./engines.js');
  var E = global.ENG, fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }

  /* ---- 一级：数据引擎 ---- */
  ck(E.dataJobs().length === 6, '数据引擎 JOB 6 个（数据域：' + E.dataJobs().map(function (j) { return j.domain; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('/') + '）');
  ck(E.dataJobs().filter(function (j) { return j.status === '失败'; }).length === 1, '初始有 1 个失败 JOB（JOB-D04 委外订单同步，含异常原因与下游影响）');
  ck(E.dataComplete() === false && E.dataValid() === 'DATA-2026-12-10-A', '当前批次「部分有效 · 未生效」，最近完整有效版本 ' + E.dataValid());

  /* ---- 二级：指标引擎 ---- */
  ck(E.metrics().length === 22, '指标 22 项（供应商 6 / 材料 10 / SKU 6）');
  ck(E.metricReady('MET-MGP') === false, 'MET-MGP（缺料风险缺口）因上游委外域缺失 → 未就绪');
  ck(E.metricValue('MET-MGP', 'M001') === null && typeof E.metricRaw('MET-MGP', 'M001') === 'number', '未就绪指标对外值 = null（不冒充有效结果），底层原始值仍可算');
  var types = {}; E.metricRels().forEach(function (r) { types[r.type] = (types[r.type] || 0) + 1; });
  ck(E.MET_TYPES.every(function (t) { return types[t] > 0; }), '指标关系四类语义齐全：' + E.MET_TYPES.map(function (t) { return t + ' ' + types[t]; }).join(' / '));
  ck(E.metricRels().filter(function (r) { return r.status !== '有效'; }).every(function (r) { return r.src.indexOf('AI推测') >= 0; }), 'AI 推测的指标关系标「待确认」，不与已确认业务事实混用');

  /* ---- 关系定义 vs 关系实例 ---- */
  var rs = E.relStats();
  ck(rs.length === 7, '关系定义 7 条（供应 / BOM / 替代 / 销售 / 委外生产 / 库存归属 / 采购履约）');
  ck(rs.every(function (r) { return r.consistent || r.gapNote || r.missing; }), '定义预期实例数与图谱实际边数：一致或已如实说明原因（' +
    rs.map(function (r) { return r.id + '=' + r.graph + (r.consistent ? '' : '≠' + r.expect); }).join(' ') + '）');
  ck(rs.filter(function (r) { return r.graph === 0; }).length === 1, 'RLD-04 销售关系 0 实例：客户主数据未接入，如实标注缺失');

  /* ---- 三级：知识图谱引擎 ---- */
  var gm = E.graphModel();
  ck(gm.totals.readyMetricNodes === 21 && gm.totals.metricNodes === 22, '类型层指标节点 21/22 就绪，未就绪指标不进图谱');
  ck(gm.totals.objNodes === global.MOCK.GRAPH.nodes.length && gm.totals.objEdges === global.MOCK.GRAPH.edges.length, '实例层与统一 MOCK 图谱一致（' + gm.totals.objNodes + ' 节点 / ' + gm.totals.objEdges + ' 关系）');
  ck(E.currentGraph().v === 'KG-V1.3' && E.currentGraph().status.indexOf('部分就绪') >= 0, '当前图谱版本标记为「部分就绪」（缺少 MET-MGP 指标节点）');
  ck(E.graphChecks().filter(function (c) { return c.state === '未通过'; }).length === 1, '图谱构建检查能识别「指标节点缺失」并定位到上游');

  /* ---- 建模验证 vs 实际建模 ---- */
  ck(E.bmChecks().length === 6, '建模验证 6 项检查（属性启用 / 来源关联 / 源数据接入 / 实际数据 / 关系定义 / 缺失项）');
  var b1 = E.runBuild('手动');
  ck(!!b1.err && E.bmState().current === 'MODEL-2026-12-10-A', '数据批次不完整时实际建模被拒，且不覆盖上一次有效模型');

  /* ---- 模型依赖门 ---- */
  ck(E.gate('matKR').ok === false && E.gate('matKR').missingMetric.indexOf('MET-MGP') >= 0, '材料卡拉杰克被依赖门拦截（缺 MET-MGP）');
  ck(['skuABC', 'matABC', 'supABC', 'skuKR', 'supKR'].every(function (k) { return E.gate(k).ok; }), '其余 5 个运行单元初始即可运行');

  /* ---- 依赖补齐链 ---- */
  E.retryDataJob('JOB-D04'); E.runMetricJob('JOB-M02'); E.runGraphJob('JOB-K02');
  ck(E.dataComplete() === true && E.metricReady('MET-MGP') === true && E.currentGraph().v === 'KG-V1.4' && E.currentGraph().metricReady === 22,
    '按依赖顺序补齐：数据重试 → 指标重算 → 图谱增量 → ' + E.currentGraph().v + '（指标 22/22）');
  ck(['skuABC', 'matABC', 'supABC', 'skuKR', 'matKR', 'supKR'].every(function (k) { return E.gate(k).ok; }), '补齐后 6/6 运行单元全部可运行');
  var b2 = E.runBuild('手动');
  ck(!!b2.ok && E.bmState().current === 'MODEL-2026-12-11-A', '数据完整后实际建模成功 → 当前有效模型 ' + E.bmState().current);

  /* ---- 追溯链与画像评分 ---- */
  var tr = E.trace({ subject: '自检示例策略' });
  ck(tr.length === 6 && tr[2].ver === 'KG-V1.4', '追溯链 6 层：策略 → 模型结果 → 图谱版本 → 指标结果及版本 → 数据版本 → 数据来源');
  ck(['sup', 'mat', 'sku'].every(function (k) { return E.radar(k, E.objsOfKind(k)[0]).dims.length === 6; }), '三类画像雷达图各 6 个维度（统一 10 分制）');
  ck(['sup', 'mat', 'sku'].every(function (k) {
    return E.radar(k, E.objsOfKind(k)[0]).dims.every(function (d) {
      return d.score >= 0 && d.score <= 10 && d.parts.every(function (p) { return p.basis && p.raw !== undefined; });
    });
  }), '评分全部落在 0–10 且每个维度都带「原始值 + 评分依据」');
  ck(E.scoreOf('MET-SCP', 'S12').inadequate === true, '产能未报备的供应商维度标注「依据不足」（中性 5 分）');
  ck(String(E.radarSvg('mat', 'M001')).indexOf('<svg') === 0, '雷达图 SVG 正常生成');
  ck(E.stageStatus().length === 5, '三引擎递进状态条 5 段（含可运行运行单元数）');

  console.log('  —— v0.6 三引擎自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();

console.log('== 分析模型收敛 + 图谱依赖门（v0.5 → v0.6） ==');
(function () {
  global.document = global.document || { addEventListener: function () {}, querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
  global.U = global.U || { register: function () {}, esc: String, tag: function (a) { return a; }, toast: function () {}, drawer: function () {}, showEvidence: function () {} };
  global.MOCK.EV = global.MOCK.EV || { rows: function () { return {}; } };
  require('./model-lab.js');
  var L = global.MLAB, E = global.ENG, MD = global.MODELS, fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }

  /* 三固定模型 → 六运行单元（v0.5 断言保留） */
  ck(L.MODELS3.length === 3, '前台固定 3 个模型（ABC+XYZ / 供应商 ABC / 卡拉杰克）');
  var units = []; L.MODELS3.forEach(function (m) { m.objs.forEach(function (o) { units.push(L.kindOf(m.id, o)); }); });
  ck(units.length === 6 && units.join('|') === 'skuABC|matABC|supABC|skuKR|matKR|supKR', '模型 × 对象 → 6 个运行单元：' + units.join(' / '));
  ck(L.kindOf('supabc', 'sup') === 'supABC' && L.kindOf('kraljic', 'sup') === 'supKR', '供应商 ABC 与供应商卡拉杰克是两个独立运行单元（未合并）');
  L.init();
  ck(units.every(function (k) { return !L.ran(k); }), '初始化不自动运行任何模型（按需运行）');

  /* 依赖门：上一段已完成「数据重试 → 指标重算 → 图谱增量」，此时依赖门应放行；
     拦截行为（未就绪图谱不得运行）已在上一段断言（见「材料卡拉杰克被依赖门拦截」） */
  ck(E.gate('matKR').ok === true, '依赖门已放行材料卡拉杰克（当前图谱 ' + E.currentGraph().v + '，指标 ' + E.currentGraph().metricReady + '/22）');
  var r0 = L.run('matKR');
  ck(!!r0 && !r0.err && L.ran('matKR'), '放行后材料卡拉杰克可运行并产生批次');

  /* 五个可运行单元独立运行 */
  var okUnits = units.filter(function (k) { return !L.ran(k) && E.gate(k).ok; });
  var info = okUnits.map(function (k) { var b = L.run(k); return k + '=' + (b && b.items ? b.items.length : 'ERR'); });
  ck(okUnits.length === 5 && okUnits.every(function (k) { return L.ran(k); }), '5 个可运行单元独立运行：' + info.join(' '));

  /* 临时参数隔离 + 参数快照（v0.5 断言保留） */
  var D = L.platformDefaults(), dJson = JSON.stringify([D.cumA, D.cumB, D.xMax, D.yMax, D.split, D.W_OVERRIDE || {}]);
  var bT = L.run('matABC', { cumA: 72, cumB: 91, split: 36, W_OVERRIDE: { '供应商集中度': 1.8 } });
  var live = MD.config(), lJson = JSON.stringify([live.cumA, live.cumB, live.xMax, live.yMax, live.split, live.W_OVERRIDE || {}]);
  ck(dJson === lJson, '临时参数运行后平台默认配置已复原（运行级隔离）：' + lJson);
  ck(bT.tempUsed === true && bT.cfgSnapshot.cumA === 72 && bT.cfgSnapshot.split === 36, '本次运行参数快照已保存（cumA/cumB/split = 72/91/36）');
  ck(bT.graphVersion === E.currentGraph().v && !!bT.metricVersion && !!bT.dataVersion,
    '运行批次绑定实际使用的版本：图谱 ' + bT.graphVersion + ' / 指标 ' + bT.metricVersion + ' / 数据 ' + bT.dataVersion);

  /* 人工调整 / 重新运行 / 固化 三条铁律（v0.5 断言保留） */
  var items = L.st('matABC').batch.items;
  var it = items.filter(function (i) { return L.NINE.indexOf(i.suggested) >= 0; })[0];
  var id0 = it.id, sug0 = it.suggested, alt0 = L.NINE.filter(function (n) { return n !== sug0; })[0];
  L.adjust('matABC', id0, alt0, '自检：人工调整');
  ck(L.labels('matABC', 'suggested')[id0] === sug0 && L.labels('matABC', 'current')[id0] === alt0, '① 人工调整不覆盖模型建议（' + id0 + '：建议 ' + sug0 + ' / 确认 ' + alt0 + '）');
  L.confirmAll('matABC'); var fz = L.freeze('matABC');
  ck(!!fz && L.labels('matABC', 'official')[id0] === alt0, '② 固化形成正式标签 ' + fz.version);
  ck(fz.graphVersion === E.currentGraph().v && !!fz.metricVersion && !!fz.dataVersion, '② 固化记录所用图谱 / 指标 / 数据版本：' + fz.graphVersion + ' / ' + fz.metricVersion + ' / ' + fz.dataVersion);
  L.run('matABC');
  ck(L.labels('matABC', 'official')[id0] === alt0 && L.labels('matABC', 'current')[id0] === sug0, '② 重新运行不覆盖正式标签（official 仍 ' + alt0 + '）');
  ck(!!L.st('matABC').batch.graphVersion, '② 新批次仍绑定当前图谱版本 ' + L.st('matABC').batch.graphVersion);

  /* 补齐上游后：依赖门放行 + 运行记录保留版本（v0.6 新增） */
  if (!E.dataComplete()) E.retryDataJob('JOB-D04');
  E.runMetricJob('JOB-M02'); E.runGraphJob('JOB-K02');
  ck(E.gate('matKR').ok === true && E.currentGraph().v === 'KG-V1.4', '补齐上游后依赖门放行（图谱 ' + E.currentGraph().v + '）');
  var bK = L.run('matKR');
  ck(bK.graphVersion === 'KG-V1.4' && bK.items.length > 0, '材料卡拉杰克在补齐后可运行，并绑定图谱 ' + bK.graphVersion);
  ck(L.RUNS[0].graphVersion === 'KG-V1.4' && !!L.RUNS[0].metricVersion, '运行记录保留图谱 / 指标 / 数据版本，便于结果复现与追溯');

  /* 交叉分析仍只用双方正式标签（v0.5 断言保留） */
  L.confirmAll('matKR'); L.freeze('matKR');
  var cx = L.cross('abc2kr');
  var sum = cx.rows.reduce(function (a, r) { return a + cx.cols.reduce(function (b, c) { return b + cx.matrix[r][c].length; }, 0); }, 0);
  ck(cx.official === true && cx.total === sum, '③ 交叉分析只用双方正式标签：交集 ' + cx.total + ' = 矩阵合计 ' + sum);
  console.log('  —— 分析模型自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
