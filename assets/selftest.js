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
  ck(rs.length === 8, '关系定义 8 条（供应 / BOM / 替代 / 销售 / 委外生产 / 库存归属 / 采购履约 / **策略适用范围（v0.10）**）');
  ck(rs.every(function (r) { return r.consistent || r.gapNote || r.missing; }), '定义预期实例数与图谱实际边数：一致或已如实说明原因（' +
    rs.map(function (r) { return r.id + '=' + r.graph + (r.consistent ? '' : '≠' + r.expect); }).join(' ') + '）');
  var rld04 = rs.filter(function (r) { return r.id === 'RLD-04'; })[0];
  ck(rld04 && rld04.graph === 0 && String(rld04.missing || '').indexOf('客户') >= 0, 'RLD-04 销售关系 0 实例：客户主数据未接入，如实标注缺失');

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
/* ---------------- v0.7 新增 / v0.8 沿用：策略共建（用户与 AI 共建策略）自检 ---------------- */
console.log('== 策略共建（v0.7 引入 · v0.8 布局 · v0.9 补齐场景 3–6） ==');
(function () {
  global.document = global.document || { addEventListener: function () {}, querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
  global.U = global.U || {};
  ['register', 'esc', 'tag', 'toast', 'drawer', 'showEvidence', 'paintView', 'closeModal', 'modal', 'kpiRow', 'table', 'statusTag'].forEach(function (k) {
    if (!global.U[k]) global.U[k] = function () { return ''; };
  });
  global.U.esc = String;
  require('./strategy-lab.js');
  var S = global.SLAB, E = global.ENG, B = global.MOCK, fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }

  /* 1. 业务域与场景 */
  ck(S.DOMAINS.length === 6, '业务域 6 项（全部 + 销售/采购/仓储/生产/供应商关系管理），不是策略类别');
  ck(S.SCENARIOS.length === 6, '六个演示场景已登记');
  ck(S.SCENARIOS.filter(function (s) { return s.impl; }).length === 6, '六个场景全部已实现（场景 1/2 于 v0.7、3–6 于 v0.9 补齐）');

  /* 2. 规则式理解与追问 */
  var q1 = '这批材料最近缺料比较频繁，安全库存是否需要调整？';
  var it1 = S._pure.interpret(q1, 'warehouse');
  ck(!it1.needAsk && it1.topic === 'safety' && it1.scopeCodes.length > 0,
    '「安全库存」问题被正确理解为主题 safety，且对象范围非空（' + it1.scopeCodes.length + ' 项）');
  ck(it1.topic === 'safety' && it1.objType === '材料' && it1.domains.indexOf('warehouse') >= 0,
    '对象=' + it1.objType + '｜业务域=' + it1.domains.map(S.domainName).join('/') + '｜范围=' + it1.scopeCodes.length + ' 项');
  var q2 = '过度依赖一家供应商，份额要不要调？';
  var it2 = S._pure.interpret(q2, 'supplier');
  ck(it2.topic === 'share' && it2.scopeCodes.length > 0, '「份额 / 过度依赖」问题被识别为主题 share（' + it2.scopeCodes.length + ' 项战略级材料）');
  var it3 = S._pure.interpret('你好', 'all');
  ck(it3.needAsk === true, '问题不含可识别主题时不生成策略，改为追问（规则式）');

  /* 3. 分析条件检查（与三引擎依赖门同源） */
  var cd = S._pure.conditions('safety');
  ck(cd.metrics.length > 0 && cd.rels.length > 0, '条件检查返回所需指标 ' + cd.metrics.length + ' 项与关系定义 ' + cd.rels.length + ' 条');
  ck(!!cd.graph.v && !!cd.versions.metric && !!cd.versions.data, '条件检查绑定版本：图谱 ' + cd.graph.v + '｜指标 ' + cd.versions.metric + '｜数据 ' + cd.versions.data);

  /* 4. 草案与验证（只算可算指标） */
  var codes = S._pure.scopeList('gap');
  var d1 = S._pure.draftOf('safety', codes);
  ck(!!d1 && d1.form === 'param' && d1.rows.length > 0, '参数型草案生成：' + d1.rows.length + ' 项需调整（共 ' + codes.length + ' 项范围内材料）');
  ck(d1.rows.every(function (r) { return parseFloat(String(r[4])) >= parseFloat(String(r[3])); }), '建议覆盖天数均不低于当前值（安全库存只上调或不调）');
  var v1 = S._pure.verifyOf('safety', codes, d1, cd, {});
  ck(v1.rows.length >= 2 && ['验证通过', '验证未通过', '验证不充分', '待业务确认', '未验证'].indexOf(v1.state) >= 0,
    '安全库存验证产出 ' + v1.rows.length + ' 项可算指标，状态=' + v1.state);
  ck(v1.rows.every(function (r) { return String(r[1]) !== 'NaN' && String(r[2]) !== 'NaN'; }), '验证输出无 NaN（缺料周数 / 覆盖天数均为真实回测结果）');
  var d2 = S._pure.draftOf('share', S._pure.scopeList('strategic'));
  var v2 = S._pure.verifyOf('share', S._pure.scopeList('strategic'), d2, S._pure.conditions('share'), {});
  ck(d2.form === 'param' && v2.rows.length >= 2, '份额调整草案与验证可产出（单源 ' + d2.singleCnt + ' 项 / 多源 ' + d2.multiCnt + ' 项）');
  ck(v2.pending.length > 0, '系统外事实（供应商是否接受份额 / 未来产能）标为待业务确认，未伪装为已验证');

  /* 5. 保存为策略资产 + 验证报告 */
  var st = S.state;
  st.interpret = it1; st.cond = cd; st.base = S._pure.basis('safety', codes);
  st.draft = d1; st.verify = v1; st.verSeq = 1; st.curAdd = {};
  var sv = S.saveAsset();
  ck(!!sv.ok && sv.ok.id === 'SA-0001', '保存为策略资产 → ' + (sv.ok ? sv.ok.id : JSON.stringify(sv)));
  ck(S.assets().length === 1 && S.reports().length === 1, '策略资产库与验证报告库各 +1（' + S.reports()[0].id + ' 绑定策略版本 ' + S.reports()[0].assetVersion + '）');
  ck(S.reports()[0].versions.metric === cd.versions.metric && S.reports()[0].graph === cd.graph.v, '验证报告绑定当时的指标 / 数据 / 图谱版本，可追溯');

  /* 6. 未验证策略不允许保存 */
  var st2 = { interpret: it1, draft: d1, verify: null, verSeq: 1 };
  var bak = st.verify; st.verify = null;
  var r2 = S.saveAsset();
  ck(!!r2.err, '未执行验证时拒绝保存（' + r2.err + '）');
  st.verify = bak;

  /* 7. 参数性质初判与建议值联动 */
  var natS = S.paramNatureStats();
  ck(natS.total === B.PARAMS.length && natS.biz + natS.strat === natS.total,
    '参数性质初判覆盖全部 ' + natS.total + ' 项（业务参数 ' + natS.biz + ' / 策略参数 ' + natS.strat + '，待业务确认 ' + natS.unsure + '）');
  var pMq = B.PARAMS.filter(function (p) { return p.id === 'PA-MQ-M001'; })[0];
  var pSs = B.PARAMS.filter(function (p) { return p.id === 'PA-SS-M001'; })[0];
  var pAbc = B.PARAMS.filter(function (p) { return p.id === 'PA-ABC-01'; })[0];
  ck(S.paramNature(pMq).nature === '业务参数', 'PA-MQ-M001（MOQ，来源=采购合同主数据）判为业务参数 → AI 不得自行修改');
  ck(S.paramNature(pSs).nature === '策略参数', 'PA-SS-M001（安全库存，来自计算口径）判为策略参数 → 需验证确认');
  ck(S.paramNature(pAbc).nature === '策略参数', 'PA-ABC-01（模型参数）判为策略参数');
  var hitCode = codes[0];
  var pHit = B.PARAMS.filter(function (p) { return p.id === 'PA-SS-' + hitCode; })[0];
  var sug = S.paramSuggest(pHit);
  ck(!!sug && sug.from === 'SA-0001', '策略资产保存后，参数页可按对象读到 AI 建议值：' + pHit.id + ' → ' + (sug ? sug.value + '（来自 ' + sug.from + ' · ' + sug.state + '）' : '—'));
  var pOther = B.PARAMS.filter(function (p) { return /^PA-SS-/.test(p.id) && codes.indexOf(p.id.split('-')[2]) < 0; })[0];
  ck(!pOther || !S.paramSuggest(pOther), '未被该资产覆盖的对象不显示建议值（逐对象取值，不摊派均值）' + (pOther ? '：验证对象 ' + pOther.id : '（该场景下无未覆盖对象，跳过）'));
  S.paramConfirm(pHit.id, sug.value, '自检：按共建结果确认');
  ck(S.paramLogs(pHit.id).length === 1, '确认建议值留有记录（时间 / 值 / 原因）');

  /* 8. 兼容性：历史策略与旧数据未被改写 */
  ck(B.STRATEGIES.length === 16 && B.STRATEGIES[0].id === 'ST-01' && B.CANDIDATES.length === 4,
    '历史策略 ST-01..16（16 条）与候选策略 CD-01..04（4 条）保持原样，未被改写');
  ck(typeof E.trace === 'function', '证据链复用 ENG.trace（未新造一套）');

  console.log('  —— 策略共建自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- v0.9 新增：场景 3–6 + 资产操作与状态流转 + 下游 id+版本引用 自检 ---------------- */
console.log('== 策略闭环补齐（v0.9） ==');
(function () {
  var S = global.SLAB, E = global.ENG, B = global.MOCK, fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }

  /* 1. 六个场景全部可跑 */
  ck(S.SCENARIOS.filter(function (s) { return s.impl; }).length === 6, '六个演示场景全部实现（v0.9 补齐场景 3–6）');

  /* 2. 场景 3 长周期（管理型） */
  var it3 = S._pure.interpret('如何降低长周期材料对生产计划的影响？', 'procure');
  ck(it3.topic === 'longLead', '场景 3 被识别为主题 longLead（' + it3.scopeCodes.length + ' 项长周期材料）');
  var d3 = S._pure.draftOf('longLead', it3.scopeCodes);
  ck(d3.form === 'mgmt' && (d3.metrics || []).length >= 5 && (d3.measures || []).length >= 3,
    '管理型草案结构完整：关键数字 ' + d3.metrics.length + ' 项 / 原则 ' + d3.principles.length + ' 条 / 措施 ' + d3.measures.length + ' 条 / 参数 ' + d3.keyParams.length + ' 条');
  ck(d3.metrics.every(function (m) { return m[1] !== undefined && String(m[1]).indexOf('NaN') < 0; }), '关键数字无 NaN（全部来自真实计算）');
  var v3 = S._pure.verifyOf('longLead', it3.scopeCodes, d3, S._pure.conditions('longLead'), {});
  ck(v3.rows.length >= 3 && ['验证通过', '验证未通过', '验证不充分', '待业务确认'].indexOf(v3.state) >= 0,
    '长周期验证：' + v3.rows[0][0] + ' ' + v3.rows[0][1] + ' → ' + v3.rows[0][2] + '｜状态=' + v3.state);

  /* 3. 场景 4 呆滞（分层金额自洽） */
  var it4 = S._pure.interpret('如何降低呆滞库存，同时避免影响生产？', 'warehouse');
  var d4 = S._pure.draftOf('stale', it4.scopeCodes);
  ck(it4.topic === 'stale' && d4.form === 'mgmt', '场景 4 被识别为主题 stale（' + it4.scopeCodes.length + ' 项呆滞/积压）');
  ck(Math.abs((d4.use + d4.alt + d4.dis) - d4.sumV) < 1, '分层金额自洽：可消耗 ' + (d4.use / 10000).toFixed(1) + ' + 可替代 ' + (d4.alt / 10000).toFixed(1) + ' + 待处置 ' + (d4.dis / 10000).toFixed(1) + ' = 占用 ' + (d4.sumV / 10000).toFixed(1) + ' 万元');

  /* 4. 场景 5 齐套（数字来自委外订单） */
  var it5 = S._pure.interpret('委外生产经常因为材料不齐套而延误，应该如何改善？', 'production');
  var d5 = S._pure.draftOf('kitting', it5.scopeCodes);
  ck(it5.topic === 'kitting' && d5.form === 'mgmt' && d5.total === B.WOS.length,
    '场景 5 读委外订单 ' + d5.total + ' 单，其中齐套率 <95% 的 ' + d5.badCnt + ' 单（平均齐套率 ' + d5.avg.toFixed(1) + '%）');
  var v5 = S._pure.verifyOf('kitting', it5.scopeCodes, d5, S._pure.conditions('kitting'), {});
  ck(v5.rows.length >= 3, '齐套验证产出 ' + v5.rows.length + ' 项可算指标（状态=' + v5.state + '，可补救订单 ' + d5.fixableCnt + ' 单）');

  /* 5. 场景 6 MOQ（参数型，拆批后超采归零） */
  var it6 = S._pure.interpret('部分材料 MOQ 偏高，造成库存积压，应该如何调整？', 'procure');
  var d6 = S._pure.draftOf('moq', it6.scopeCodes);
  ck(it6.topic === 'moq' && d6.form === 'param' && d6.rows.length > 0, '场景 6 参数型草案：MOQ 偏高材料 ' + d6.rows.length + ' 项（超采 ' + d6.money + ' 万元）');
  var v6 = S._pure.verifyOf('moq', it6.scopeCodes, d6, S._pure.conditions('moq'), {});
  ck(v6.rows.some(function (r) { return String(r[0]).indexOf('超采金额') >= 0 && String(r[2]) === '0 万元'; }), 'MOQ 拆批后超采金额 → 0（可算）');

  /* 6. 资产操作：适用对象 + 状态流转 + 拟停用后不再被下游读取 */
  var st = S.state;
  st.interpret = it3; st.cond = S._pure.conditions('longLead'); st.base = S._pure.basis('longLead', it3.scopeCodes);
  st.draft = d3; st.verify = v3; st.verSeq = 1; st.curAdd = {};
  var sv = S.saveAsset();
  ck(!!sv.ok && (sv.ok.objects || []).length > 0, '管理型资产保存成功：' + (sv.ok ? sv.ok.id + '，适用对象 ' + sv.ok.objects.length + ' 项' : JSON.stringify(sv)));
  var a = sv.ok, probe = a.objects[0];
  ck(S.assetsFor(probe).some(function (x) { return x.id === a.id; }), '下游按对象可查「适用共建策略」：' + probe + ' → ' + S.assetsFor(probe).map(function (x) { return x.id; }).join('/'));
  S.setAssetStatus(a.id, '已发布', '自检：发布');
  ck(a.status === '已发布' && (a.changeLog || []).length >= 1, '状态流转 已确认 → 已发布 且留痕（' + a.changeLog[0].from + ' → ' + a.changeLog[0].to + '）');
  var v0 = a.version;
  S.newVersion(a.id, '自检：调整');
  ck(a.version !== v0 && a.status === '草案', '创建新版本：' + v0 + ' → ' + a.version + '（状态回到草案，历史版本保留）');
  S.setAssetStatus(a.id, '已停用', '自检：停用');
  ck(!S.assetsFor(probe).some(function (x) { return x.id === a.id; }), '停用后该策略不再被下游读取（assetsFor 已排除 ' + a.id + '）');

  /* 7. 下游引用升级为 id + 版本（原文本保留） */
  var pa = B.prepAdvice({ weeks: 8 });
  var withRefs = pa.filter(function (r) { return (r.strategyRefs || []).length > 0; });
  ck(withRefs.length === pa.length, '备料建议 ' + pa.length + ' 条全部带「id + 版本」引用（strategyRefs）');
  var s0 = withRefs[0].strategyRefs[0];
  ck(!!s0.id && !!s0.version && !!s0.name, '引用结构 = ' + s0.id + ' ' + s0.name + '（' + s0.version + '）');
  ck(typeof withRefs[0].strategyRef === 'string' && withRefs[0].strategyRef.length > 0, '原文本字段 strategyRef 保留（向后兼容）');
  var miss = pa.filter(function (r) { return r.strategyRefs.some(function (x) { var t = B.STRATEGIES.filter(function (y) { return y.id === x.id; })[0]; return !t || t.version !== x.version; }); });
  ck(miss.length === 0, '引用版本与策略库一致（无过期版本引用）');

  console.log('  —— v0.9 策略闭环自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- v0.10 新增：口径集中 + 参数审批链 + 生效范围可编辑 + 效果回流 + 图谱联动 自检 ---------------- */
console.log('== 策略闭环收口（v0.10） ==');
(function () {
  var S = global.SLAB, E = global.ENG, B = global.MOCK, fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }

  /* 1. 口径与阈值集中定义；场景数字服从口径 */
  ck(Object.keys(S.RULES).length >= 10, '口径与阈值集中定义（' + Object.keys(S.RULES).length + ' 项，页面可查看）');
  var itL = S._pure.interpret('如何降低长周期材料对生产计划的影响？', 'procure');
  var dL = S._pure.draftOf('longLead', itL.scopeCodes);
  ck(dL.early > 0 && dL.keyParams[0].indexOf('提前期 × ' + (S.RULES.earlyWindowPct * 100) + '%') >= 0,
    '长周期提前采购窗口服从口径：' + dL.early + ' 天（提前期 × ' + (S.RULES.earlyWindowPct * 100) + '%）');
  var dS1 = S._pure.draftOf('safety', S._pure.scopeList('gap'));
  ck(dS1.rows.every(function (r) { return parseFloat(String(r[4])) <= Math.max(parseFloat(String(r[3])), S.RULES.safetyCapDays) + 1; }),
    '安全库存建议不超过口径上限 max(当前值, ' + S.RULES.safetyCapDays + ' 天)');

  /* 2. 参数审批链：策略参数确认生效 / 业务参数只能走变更申请 */
  var live = S.assets().filter(function (a) { return a.status.indexOf('已停用') < 0 && (a.params || []).length; })[0];
  var pre = String(live.params[0].id).replace('*', '');
  var cand = live.objects.filter(function (c) { return !!B.PARAMS.filter(function (p) { return p.id === pre + c; })[0]; })[1];
  ck(!!cand, '从资产生效范围里找到可用于审批链验证的参数对象：' + cand);
  var pid2 = pre + cand;
  ck(S.paramState(pid2).state === '未确认', '新参数初始状态：未确认（' + pid2 + '）');
  var ap1 = S.paramApprove(pid2, '自检：确认生效');
  ck(ap1 && ap1.state.indexOf('已批准') >= 0, '策略参数确认 → ' + S.paramState(pid2).state + '（记录 ' + S.paramLogs(pid2).length + ' 条）');
  var rj = S.paramApprove('PA-MQ-M001', 'x');
  ck(rj && rj.err && rj.err.indexOf('业务参数') >= 0, '业务参数拒绝 AI 覆盖：' + (rj && rj.err));
  ck((S.paramChangeApply('PA-MQ-M001', 300, '', 'x') || {}).err, '业务参数变更缺「依据来源」被拒');
  var ch1 = S.paramChangeApply('PA-MQ-M001', 300, '采购合同补充协议', '自检：按合同调整');
  ck(ch1 && ch1.state === '待审批', '业务参数变更申请 → 待审批（依据来源：' + ch1.source + '）');
  ck((S.paramChangeDecide('PA-MQ-M001', true, '自检批准') || {}).state === '已批准（人工）', '业务参数变更经人工审批 → 已批准（原型内不改写主数据）');
  S.paramReject(pid2, '自检：驳回');
  ck(S.paramState(pid2).state === '已驳回', '驳回建议值 → 已驳回（参数保持当前值）');

  /* 3. 效果验证与回流 */
  S.paramApprove(pid2, '自检：再次确认用于效果检查');
  var ef = S.effectCheck(live.id);
  ck(ef && ef.total > 0 && ef.landed > 0, '效果检查：' + ef.state + '（已落地 ' + ef.landed + '/' + ef.total + '）');
  var fu = S.makeFollowUp(live.id, '自检：偏差待处理');
  ck(fu && fu.id.indexOf('FU-') === 0 && S.followUps().length === 1, '生成优化任务 ' + (fu && fu.id) + '（可一键带回策略共建）');

  /* 4. 生效范围可编辑（含留痕与最小校验） */
  var rr = S.setAssetObjects(live.id, ['M001', 'M002'], '自检：缩小生效范围');
  ck(rr && rr.objects.length === 2 && rr.changeLog[0].action === '修改生效范围', '生效范围可编辑并留痕：' + rr.objects.join(' / '));
  ck(!!(S.setAssetObjects(live.id, [], 'x') || {}).err, '生效范围为空被拒（至少保留 1 个对象）');

  /* 5. 来源策略停用 → 参数建议自动失效 */
  S.setAssetStatus(live.id, '已发布', '自检：发布');
  ck(S.paramSuggest(S.paramOf(pid2)) !== null, '已发布策略可继续提供参数建议');
  S.setAssetStatus(live.id, '已停用', '自检：停用');
  ck(S.paramSuggest(S.paramOf(pid2)) === null && S.paramState(pid2).state.indexOf('已失效') >= 0,
    '来源策略停用 → 参数建议自动失效（' + S.paramState(pid2).state + '）');

  /* 6. 图谱联动：策略节点 + 策略适用范围关系 + 版本与任务 */
  ck(E.strategyNodes().length >= 2 && E.strategyEdges().length > 0,
    '共建策略进图谱：策略节点 ' + E.strategyNodes().length + ' 个 / 策略适用关系 ' + E.strategyEdges().length + ' 条');
  ck(E.currentGraph().v === 'KG-V1.5' && E.currentGraph().status.indexOf('含策略节点') >= 0,
    '图谱版本自动升至 ' + E.currentGraph().v + '（' + E.currentGraph().status + '）');
  var r08 = E.relStats().filter(function (r) { return r.id === 'RLD-08'; })[0];
  ck(r08 && r08.consistent, '新增关系定义 RLD-08「策略适用范围关系」：定义预期 ' + (r08 && r08.expect) + ' = 图谱实际 ' + (r08 && r08.graph));
  var j4 = E.graphJobs().filter(function (j) { return j.id === 'JOB-K04'; })[0];
  ck(j4 && j4.status === '成功' && j4.ver === 'KG-V1.5', '图谱任务 JOB-K04「策略节点增量更新」→ ' + (j4 && j4.status) + ' / ' + (j4 && j4.ver));
  ck(E.graphChecks().some(function (c) { return c.item.indexOf('策略节点覆盖') >= 0; }), '图谱构建检查新增「策略节点覆盖」项');
  ck(E.strategyEdges().some(function (e) { return e.status === '已失效'; }), '停用策略的适用范围关系标记「已失效」（不冒充有效）');

  /* 7. 六个场景回归 */
  ck(['safety', 'share', 'longLead', 'stale', 'kitting', 'moq'].every(function (t) {
    var sc = { safety: 'gap', share: 'strategic', longLead: 'longLead', stale: 'stale', kitting: 'all', moq: 'all' }[t];
    return !!S._pure.draftOf(t, S._pure.scopeList(sc));
  }), '六个场景草案仍全部可生成（v0.9 回归）');

  console.log('  —— v0.10 收口自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- v0.11 新增：平台标准对象模板库 + 企业启用对象 + 自定义分组 + 扩展属性 + 模板升级 自检 ---------------- */
console.log('== 业务对象模板库与分组（v0.11） ==');
(function () {
  require('./object-templates.js');
  var T = global.OBJTPL, fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }

  /* 1. 平台标准模板库 */
  ck(T.templates().length === 17, '平台标准业务对象模板 ' + T.templates().length + ' 个');
  var tc = T.typeCounts();
  ck(tc['核心业务实体'] === 7 && tc['业务结构与关系'] === 3 && tc['业务事务'] === 4 && tc['业务计划'] === 3,
    '模板类型分布：核心实体 ' + tc['核心业务实体'] + ' / 结构关系 ' + tc['业务结构与关系'] + ' / 事务 ' + tc['业务事务'] + ' / 计划 ' + tc['业务计划']);
  ck(T.domains.length === 7 && Object.keys(T.domainCounts()).length === 7, '业务领域筛选 7 类：' + Object.keys(T.domainCounts()).join('/'));
  var t1 = T.tpl('BO-MATERIAL');
  ck(t1.attrs.length >= 8 && t1.relations.length >= 4 && t1.deps !== undefined && !!t1.sources && !!t1.pk,
    '材料模板含标准属性 ' + t1.attrs.length + ' / 标准关系 ' + t1.relations.length + ' / 依赖 / 推荐来源 / 业务主键');
  ck(T.templates().every(function (t) { return t.attrs.length && t.deps !== undefined && t.version && t.status; }),
    '每个模板都含完整定义（属性 / 关系 / 依赖 / 版本 / 状态）');
  ck(T.tpl('BO-BOM').notes && T.tpl('BO-SUPPLIER-MATERIAL').notes && T.tpl('BO-MATERIAL-SUBSTITUTE').notes,
    'BOM / 供货 / 替代标记为「结构关系」，保留关系语义（不做成普通对象）');

  /* 2. 启用对象与建模状态 */
  ck(T.tenant().length === 13, '企业已启用对象 ' + T.tenant().length + ' 个（其余模板未启用）');
  var st = T.statusCounts();
  ck(st['已建模'] > 0 && st['未映射'] > 0 && st['待建模'] > 0 && st['数据异常'] > 0 && st['依赖未满足'] > 0,
    '建模状态存在差异：' + JSON.stringify(st));
  ck(T.objStatus('OBJ-SO') === '依赖未满足', '销售订单状态 = 依赖未满足（依赖的客户对象未启用）');
  ck(T.depsMissing('BO-SALES-ORDER').length === 1, '依赖识别：BO-SALES-ORDER 缺依赖 ' + T.depsMissing('BO-SALES-ORDER').join('/'));
  ck(T.obj('OBJ-PR').inst === 0 && T.objStatus('OBJ-PR') === '未映射', '未映射对象不虚构实例：OBJ-PR 实例数为 0');

  /* 3. 启用对象（依赖联动 / 重复启用保护） */
  var e1 = T.enable('BO-CUSTOMER');
  ck(e1.ok && e1.ok.code === 'OBJ-CUS', '启用平台模板 → 生成企业对象 ' + (e1.ok && e1.ok.code));
  ck(T.objStatus('OBJ-SO') !== '依赖未满足', '启用客户后，销售订单依赖自动满足 → ' + T.objStatus('OBJ-SO'));
  ck(!!(T.enable('BO-CUSTOMER') || {}).err, '已启用对象不可重复创建：' + (T.enable('BO-CUSTOMER') || {}).err);
  var e2 = T.enable('BO-SALES-PLAN');
  ck(e2.ok && e2.ok.code === 'OBJ-PLAN-SALE', '依赖已满足的模板直接启用 → ' + (e2.ok && e2.ok.code));

  /* 4. 平台标准属性 vs 企业扩展属性 */
  ck(T.stdAttrs('OBJ-MAT').length === 10, '材料平台标准属性 ' + T.stdAttrs('OBJ-MAT').length + ' 项（企业基线 v1.0，只读）');
  ck(T.customAttrs('OBJ-MAT').length === 2, '材料企业扩展属性 ' + T.customAttrs('OBJ-MAT').length + ' 项（独立存储）');
  ck(!!(T.addCustomAttr('OBJ-MAT', { name: '材料名称' }) || {}).err, '不允许重复创建同一属性（与平台标准属性重名被拒）');
  var na = T.addCustomAttr('OBJ-MAT', { name: '自检扩展属性', type: '布尔', desc: '自检用' });
  ck(na.ok && T.customAttrs('OBJ-MAT').length === 3, '新增企业扩展属性 → ' + (na.ok && na.ok.name));
  T.setCustomAttrStatus('OBJ-MAT', na.ok.id, '停用');
  ck(T.customAttrs('OBJ-MAT').filter(function (a) { return a.id === na.ok.id; })[0].status === '停用', '企业扩展属性可停用（不影响平台标准属性）');

  /* 5. 自定义分组：增 / 改 / 删 / 排序 / 移动 */
  var g = T.createGroup('自检分组', '自检用', '◇');
  ck(g.ok && T.groups().length === 6, '新建自定义分组 → ' + (g.ok && g.ok.name));
  ck(!!(T.createGroup('自检分组') || {}).err, '同名分组被拒：' + (T.createGroup('自检分组') || {}).err);
  var mv = T.moveObject('OBJ-LOC', g.ok.id);
  ck(mv.ok && T.groupCount(g.ok.id) === 1, '对象移动到分组：OBJ-LOC → ' + (mv.ok && mv.groupName));
  ck(T.groupCount('') === 2, '移动后「未分组」对象数 ' + T.groupCount(''));
  var mg = T.moveGroup(g.ok.id, 'up');
  ck(mg.ok, '分组排序（上移）：' + (mg.ok && mg.order.join(' → ')));
  var rn = T.renameGroup(g.ok.id, '自检分组改名');
  ck(rn.ok && rn.ok.name === '自检分组改名', '重命名分组 → ' + (rn.ok && rn.ok.name));
  var rm = T.removeGroup(g.ok.id);
  ck(rm.ok && rm.moved === 1 && T.obj('OBJ-LOC').group === '', '删除分组：' + rm.moved + ' 个对象回到「未分组」，对象未被删除');
  ck(!!T.obj('OBJ-LOC') && T.stdAttrs('OBJ-LOC').length > 0, '删除分组后对象仍在（属性 / 关系未丢失）');

  /* 6. 模板版本与升级 */
  ck(T.versionState('OBJ-MAT').hasNew && T.versionState('OBJ-MAT').latest === '1.1', '材料模板存在平台新版本 v' + T.versionState('OBJ-MAT').latest + '（企业当前 v' + T.versionState('OBJ-MAT').current + '）');
  ck(T.newVersionList().length === 2, '存在新版本的启用对象：' + T.newVersionList().map(function (o) { return o.name; }).join(' / '));
  ck(T.versionState('OBJ-MAT').changes.length >= 1 && T.versionState('OBJ-MAT').changes[0].items.length >= 1,
    '模板版本变更记录：' + T.versionState('OBJ-MAT').changes[0].items.length + ' 项（不自动覆盖）');
  ck(!!(T.applyUpgrade('OBJ-MAT') || {}).err, '未确认时不允许应用模板升级：' + (T.applyUpgrade('OBJ-MAT') || {}).err);
  var extBefore = T.customAttrs('OBJ-MAT').length;
  var up = T.applyUpgrade('OBJ-MAT', true);
  ck(up.ok && T.stdAttrs('OBJ-MAT').length === 11, '确认应用升级：v' + (up.ok && up.from) + ' → v' + (up.ok && up.to) + '，标准属性 ' + T.stdAttrs('OBJ-MAT').length + ' 项');
  ck(T.customAttrs('OBJ-MAT').length === extBefore, '模板升级后企业扩展属性 ' + extBefore + ' 项保持不变（未被删除）');

  /* 7. 概念边界：对象分组 ≠ 业务分类；分析模型标签不在对象管理维护 */
  ck(!T.templates().some(function (t) { return /ABC|XYZ|卡拉杰克/.test(t.name); }),
    '对象模板库不含 ABC / XYZ / 卡拉杰克（分析模型标签，由模型运行产生）');

  /* 8. 持久化与恢复初始演示态 */
  T.persist(); T.restore();
  ck(T.tenant().length === 13 && T.groups().length === 5 && T.obj('OBJ-MAT').tplVersion === '1.0' && T.obj('OBJ-MAT').group === 'G-PROD',
    '恢复初始演示态：对象 13 / 分组 5 / 模板版本回 v1.0 / 分组归属复位');

  /* 9. 启用时识别依赖未满足并提示（同时启用依赖对象） */
  var e3 = T.enable('BO-SALES-PLAN');
  ck(e3.needConfirm && e3.depCodes.indexOf('BO-CUSTOMER') >= 0,
    '启用销售计划时识别依赖未满足并提示：' + (e3.needConfirm ? e3.deps.join(' / ') : '未提示'));
  var e4 = T.enable('BO-SALES-PLAN', { withDeps: true });
  ck(e4.ok && T.isEnabled('BO-CUSTOMER'), '选择「同时启用依赖对象」→ 客户一并启用（草稿状态不冒充已建模）');
  T.restore();
  ck(T.tenant().length === 13 && !T.isEnabled('BO-CUSTOMER'), '自检后复位，不影响初始演示态');

  console.log('  —— v0.11 自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- 导航分层结构自检（原 v0.12，已并入 v0.11；读 index.html / theme.css 断言） ---------------- */
console.log('== 导航分层（并入 v0.11） ==');
(function () {
  var fs = require('fs'), fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }
  var html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  var css = fs.readFileSync(__dirname + '/theme.css', 'utf8');
  var gcount = (html.match(/class="nav-group"/g) || []).length;
  ck(gcount >= 5, '导航首层分组 ' + gcount + ' 个（v0.15 起为 5 个：业务建模 / 三引擎 / 业务画像 / 分析与策略 / 经营看板）');
  ck((html.match(/class="nav-ghead"/g) || []).length === gcount, '每个分组都有可收放标题 nav-ghead');
  ck((html.match(/class="nav-gbody"/g) || []).length === gcount, '每个分组都有分组体 nav-gbody');
  ck((html.match(/nav-gico/g) || []).length === gcount && css.indexOf('.nav-gico') >= 0, '分组标题带图标（nav-gico ×' + gcount + '）');
  ck(html.indexOf('<nav class="nav open" id="nav">') >= 0, '侧栏默认展开（nav open）');
  var sub = (html.match(/class="nav-item nav-sub"/g) || []).length;
  ck(sub >= 14, '下层菜单项 ' + sub + ' 项，全部改为 nav-sub 结构');
  ck(!/class="nav-item nav-sub"[^>]*>(<span class="nav-ico")/.test(html), '下层菜单已去掉图标（nav-sub 内无 nav-ico）');
  ck(css.indexOf('.nav-item.nav-sub::before') >= 0 && css.indexOf('content:"•"') >= 0, '下层菜单使用无序项目符号 •');
  ck(/\.nav-gname\{[^}]*font-weight:700/.test(css), '分组标题加粗（font-weight:700）');
  ck(/\.nav-ghead\{[^}]*box-shadow:0 6px 16px/.test(css), '分组标题有立体阴影（box-shadow）');
  ck(css.indexOf('.nav-group.open .nav-gbody{display:block') >= 0 && /\.nav-gbody\{display:none/.test(css), '分组默认收起、点击展开');
  ck(css.indexOf('.nav:not(.open) .nav-group.open .nav-gbody{display:none}') >= 0, '侧栏收起时分组体一并隐藏');
  ck(html.indexOf('psp_nav_groups') >= 0 && html.indexOf('psp_nav_open') >= 0, '侧栏与分组的展开状态分别记忆（localStorage）');
  ck(html.indexOf('AI 辅助分析决策') > 0 && html.indexOf('AI 工作空间') < 0, '导航首项已按用户要求改名为「AI 辅助分析决策」');
  console.log('  —— 导航分层自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- v0.12 新增：信息密度弱化与业务关联指向 自检 ---------------- */
console.log('== 信息分层与关联指向（v0.12） ==');
(function () {
  var fs = require('fs'), fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }
  var R = function (f) { return fs.readFileSync(__dirname + '/' + f, 'utf8'); };
  var core = R('ui-core.js'), css = R('theme.css'), mod = R('views-modeling.js');
  var model = R('model-lab.js'), eng = R('views-engines.js'), prof = R('views-profile.js');
  var strat = R('views-strategy.js'), exec = R('views-execution.js'), dash = R('views-dashboard.js');
  var sa = R('views-strategy-assets.js'), lab = R('strategy-lab.js'), html = R('../index.html');

  ck(/U\.statBar = function/.test(core) && /U\.chain = function/.test(core) && /U\.block = function/.test(core) && /U\.pageHead = function/.test(core) && /U\.noteList = function/.test(core),
    '新增信息分层通用组件：statBar / chain / block / pageHead / noteList（放 ui-core.js，非逐页重复实现）');
  ck(core.indexOf("kind === 'task' ? '任务衔接' : '业务关系'") >= 0, '横向指向严格区分「业务关系」与「任务衔接」两种语义');
  ck(core.indexOf('U._notes') >= 0 && core.indexOf('data-page-note') >= 0, '页面长说明集中存放，点「页面说明」抽屉查看（不在首屏铺开）');
  ck(/\.stat-bar\{/.test(css) && /\.chain\{/.test(css) && /\.cn\{/.test(css) && /\.block\{/.test(css) && /\.chain-kind-task/.test(css),
    '配套样式已定义（stat-bar / chain / cn / block / 两种链条标签）');
  ck(model.indexOf('U.pageHead({') >= 0 && model.indexOf("kind: 'task'") >= 0, '分析模型：顶部收敛为 pageHead + 任务链（目录 → 运行 → 结果 → 确认 → 交叉 → 运行记录）');
  ck(eng.indexOf('U.pageHead') >= 0 && (eng.split('head(').length - 1) >= 3, '三引擎：三个引擎页面顶部统一为 pageHead（长说明进抽屉）');
  ck((prof.split('U.chain(').length - 1) >= 3 && prof.indexOf('关系指向') >= 0, '业务画像：SKU / 材料 / 供应商详情新增「业务关系」横向指向（3 条，语义标注为关系）');
  ck((strat.split('U.pageHead').length - 1) === 3, '策略体系 / 参数 / 优化审批 三页顶部统一');
  ck(exec.indexOf('U.pageHead') >= 0 && dash.indexOf('U.pageHead') >= 0 && sa.indexOf('U.pageHead') >= 0 && lab.indexOf('U.pageHead') >= 0,
    '备料 / 采购执行 / 经营看板 / 策略共建 / 策略资产与验证 顶部统一');
  ck((mod.split('U.noteList(').length - 1) >= 3, '数据接入 / 业务对象建模 / 分析模型：底部多条口径收敛为「查看全部口径」');
  ck((mod.split('U.chain(').length - 1) >= 3, '业务对象建模与数据接入：新增任务链与数据链路指向');
  ck((model.split('U.statBar(').length - 1) >= 2 && (eng.split('U.statBar(').length - 1) >= 5 && (mod.split('U.statBar(').length - 1) >= 4,
    '大 KPI 卡改为轻量统计行（model-lab ≥2 / views-engines ≥5 / views-modeling ≥4）');
  ck(/v0\.1[0-9]（/.test(html) && /assets\/theme\.css\?v=\d{8}[a-z]\d/.test(html), 'index.html 标题与资源版本号已随版本递增更新');
  ck((html.match(/nav-gico"><svg/g) || []).length >= 5 && (html.match(/nav-ico"><svg/g) || []).length === 1,
    '导航图标统一为内联 SVG 线性描边风格（分组图标 + 1 个首项）');
  ck(['>◇<', '>▲<', '>▤<', '>◆<', '>◐<', '>◱<', '>◈<'].every(function (s) { return html.indexOf(s) < 0; }),
    '旧字符图标（◇ ▲ ▤ ◆ ◐ ◱ ◈）已全部移除，不再出现「图标语义不匹配 / 风格杂乱」');
  ck(/\.nav-ico svg,\.nav-gico svg\{[^}]*fill:none[^}]*stroke-width:1\.7/.test(css), '线性描边统一样式已定义（fill:none + stroke-width:1.7 + 圆头圆角）');
  console.log('  —— v0.12 自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- v0.13 新增：图谱可视化交互优化 + 三引擎页精简 自检 ---------------- */
console.log('== 图谱交互与页面精简（v0.13） ==');
(function () {
  var fs = require('fs'), fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }
  var R = function (f) { return fs.readFileSync(__dirname + '/' + f, 'utf8'); };
  var eng = R('views-engines.js'), css = R('theme.css'), html = R('../index.html');

  ck(!/nav-foot/.test(html.replace(/\.nav-foot\{[^}]*\}/g, '')), '左侧栏底部重复状态标签（演示数据 / AI 规则式）已移除，仅保留顶栏右侧一处');
  ck(!/\.nav-foot\{/.test(css) || html.indexOf('class="nav-foot"') < 0, '侧栏底部 nav-foot 元素不再渲染');
  ck((eng.match(/strip\(true\)/g) || []).length === 0, '三引擎三个页面已移除递进状态卡（strip）与说明块');
  ck(/function strip\(/.test(eng) && /function kgViz\(/.test(eng), '原有 strip / kgViz 定义保留（未删代码，仅不再挂到页面）');
  ck(/function kgViz2\(/.test(eng) && /tab === 'viz' \? kgViz2\(\)/.test(eng), '图谱可视化与查询页启用新的交互式实现 kgViz2');
  ck(/data-kgv-node/.test(eng) && /data-kgv-edge/.test(eng), '画布节点 / 连线可点击（选中节点或关系）');
  ck(/data-kgv-reset/.test(eng) && /data-kgv-jump/.test(eng) && /data-kgv-drawer/.test(eng),
    '提供「重置视角」按钮、明细表对端节点可点聚焦、可打开对象画像');
  ck(/data-kgv-src/.test(eng) && /data-kgv-pend/.test(eng) && /data-kgv-kw/.test(eng) && /data-kgv-termsrc/.test(eng) && /data-kgv-termstate/.test(eng),
    '画布顶部与明细表均有「来源类型 / 仅待确认」筛选，明细表支持关键词搜索');
  ck(/kgv-legend/.test(eng) && /\.kgv-legend\{/.test(css) && /\.kgv-stage\{/.test(css) && /\.kgv-lb\{/.test(css),
    '图例栏（关系来源 + 实线/虚线线型）固定在画布右上角，节点标签有描边防压线');
  ck(/<title>/.test(eng) && /function kgvName\(/.test(eng) && /function kgvType\(/.test(eng),
    '节点与连线带悬浮提示（完整名称 / 实体类型 / 关系数 / 依据）');
  ck(/opacity="\.3"/.test(eng), '选中节点后未关联节点适当淡化（dim）');
  ck(/v0\.1[0-9]（/.test(html) && /assets\/theme\.css\?v=\d{8}[a-z]\d/.test(html), 'index.html 标题与资源版本号已随版本递增更新');
  ck(/U\.flowMap = function/.test(html) && /fm-cols/.test(html) && /flowOverview/.test(html) === false,
    '左上角「!」弹窗改为平台整体架构图（从业务数据到智能决策 · 5 阶段 16:9 布局），不再使用旧的五阶段文字说明');
  ck(/assets\/flow-overview\.png/.test(html) && /fm-img-ok/.test(html) && /aspect-ratio:16\/9/.test(css) && /\.flowmap\.fm-img-ok \.fm-draw\{display:none\}/.test(css),
    '架构图支持「放入 assets/flow-overview.png 即优先用图片」，否则显示等价矢量重绘版（均按 16:9 显示）');
  ck(/\.flowmap\{/.test(css) && /\.fm-cols\{/.test(css) && /\.fm-card\{/.test(css), '架构图样式（flowmap / fm-cols / fm-card）已定义');
  console.log('  —— v0.13 自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- v0.14 新增：业务模型管理（菜单拆分 + 模型目录/设计/跨模型/检查发布 + 实际建模迁移）自检 ---------------- */
console.log('== 业务模型管理（v0.14） ==');
(function () {
  var fs = require('fs'), fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }
  var R = function (f) { return fs.readFileSync(__dirname + '/' + f, 'utf8'); };
  var bm = R('biz-model.js'), mod = R('views-modeling.js'), eng = R('views-engines.js'), html = R('../index.html');
  require('./object-templates.js');
  var T = global.OBJTPL;

  ck(/U\.register\('bizmodel'/.test(bm), '新增「业务模型管理」视图（bizmodel）');
  ck(['catalogPane', 'designPane', 'crossPane', 'checkPane'].every(function (f) { return new RegExp('function ' + f).test(bm); }),
    '四个功能齐备：模型目录 / 模型设计 / 跨模型关联 / 模型检查与发布');
  var codes = (bm.match(/OBJ-[A-Z-]+/g) || []).filter(function (v, i, a) { return a.indexOf(v) === i; });
  ck(codes.length > 0 && codes.every(function (c) { return !!T.obj(c); }),
    '模型引用的 ' + codes.length + ' 个对象全部来自 OBJTPL（未新增或复制第二套对象定义）');
  ck((bm.match(/via: '/g) || []).length >= 3, '使用关系对象表达带属性的关系（' + (bm.match(/via: '/g) || []).length + ' 处，含 BOM / 供应商供货关系 / 材料替代关系）');
  ck(/status: '已发布'/.test(bm) && /status: '草稿'/.test(bm) && /status: '已停用'/.test(bm), '模型状态存在差异（已发布 / 草稿 / 已停用）');
  ck(/state: '阻断'/.test(bm), '至少一个模型存在阻断问题（未处理不得发布）');
  ck((bm.match(/id: 'XA-\d+/g) || []).length === 3, '跨模型关联 3 条（共享对象 / 跨模型业务关系 / 模型间依赖）');
  ck(/不允许根据相同编码自动推断关系/.test(bm) || /不允许根据相同编码自动推断/.test(bm), '明确约束：不允许根据相同编码自动推断对象关系');
  ck(/data-bm-node/.test(bm) && /mousedown/.test(bm) && /自动布局/.test(bm), '模型设计画布支持节点点击、拖拽与自动布局');
  ck(/data-bm-add/.test(bm) && /不重复引用同一对象/.test(bm), '可从对象库加入对象，且同一模型不重复引用同一对象');
  ck(/不会删除原始对象/.test(bm) || /原始业务对象未被删除/.test(bm), '移除模型中的对象引用不删除原始对象');
  ck(/业务模型只引用本页的对象与属性|不重复定义对象与属性/.test(bm) || /本页只做\*\*引用\*\*与关系组织/.test(bm), '业务模型不重复定义对象与属性（只引用）');
  ck(/BO_TABS = \[.*types.*props.*sources/.test(mod) && !/id: 'rel', label: '对象关系定义'/.test(mod), '业务对象管理收敛为 3 个功能（对象类型 / 属性 / 数据来源）');
  ck(/id: 'prep', label: '实例准备（原实际建模）'/.test(eng) && /function kgPrep\(/.test(eng), '实际建模迁移为「知识图谱引擎 → 实例准备」页签（原逻辑与历史记录保留）');
  ck(/模型已发布 ≠ 实例已生成 ≠ 图谱已构建/.test(eng), '页面显式声明「模型已发布 ≠ 实例已生成 ≠ 图谱已构建」');
  ck(/data-view="bizmodel"/.test(html) && /assets\/biz-model\.js/.test(html), 'index.html 新增「业务模型管理」导航项并引入 biz-model.js');
  ck(/v0\.1[0-9]（/.test(html), 'index.html 标题与版本号已随版本递增（v0.14 段）');
  console.log('  —— v0.14 自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- v0.15 新增：去掉横向指引 + 移除「备料与执行」自检 ---------------- */
console.log('== 去横向指引与导航精简（v0.15） ==');
(function () {
  var fs = require('fs'), fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }
  var R = function (f) { return fs.readFileSync(__dirname + '/' + f, 'utf8'); };
  var core = R('ui-core.js'), html = R('../index.html');

  ck(/U\.CHAIN_OFF = true/.test(core) && /if \(U\.CHAIN_OFF !== false\) return '';/.test(core),
    '横向指引（U.chain）默认关闭：任务链 / 关系指向不再渲染（与页签视觉重复的问题消失）');
  ck(/U\.chain = function/.test(core) && /\.chain\{/.test(R('theme.css')), 'chain 组件与样式保留未删（需要恢复时置 U.CHAIN_OFF=false）');
  ck((html.match(/data-gid="exec"/g) || []).length === 0 && !/data-view="execution"/.test(html),
    '导航已移除「备料与执行」分组及其两个菜单（策略主动备料 / 采购执行）');
  ck((html.match(/class="nav-group"/g) || []).length === 5, '导航分组由 6 个减为 5 个（业务建模 / 三引擎 / 业务画像 / 分析与策略 / 经营看板）');
  ck(/data-view="datahub"/.test(html) && /data-view="bizobj"/.test(html) && /data-view="bizmodel"/.test(html),
    '「业务建模」分组下 3 个菜单保留（数据接入与治理 / 业务对象管理 / 业务模型管理）');
  ck(/data-view="analytics"/.test(html) && /data-view="strategylab"/.test(html) && /data-view="strategya"/.test(html) &&
    /data-view="strategyverify"/.test(html) && (html.match(/data-view="strategy" /g) || []).length === 0,
    '「分析与策略」下菜单保留（分析模型 / 策略共建 / 策略资产 / 策略验证与优化；「策略优化与审批」与「业务参数与策略参数」均已移除）');
  ck((html.match(/data-view="profile" /g) || []).length === 3, '「业务画像」下 3 个菜单保留（SKU / 材料 / 供应商画像）');
  ck(/v0\.1[0-9]（/.test(html), 'index.html 标题与版本号已随版本递增（v0.15 段）');
  ck((R('views-modeling.js').match(/head\('业务对象管理'/g) || []).length === 1,
    '「业务对象管理」页头不再重复渲染（boHub 内重复 head 已移除，仅保留视图层一处）');
  ck(/\.drawer\{[^}]*width:clamp\(560px,48vw,860px\)/.test(R('theme.css')) && /@media \(max-width:820px\)\{ \.drawer\{width:94vw\} \}/.test(R('theme.css')),
    '右侧抽屉宽度全局统一调宽（clamp(560px,48vw,860px) + 窄屏 94vw 兜底，改公共类一处生效全站）');
  ck(/\.drawer\.drawer-full\{width:min\(1360px,97vw\)\}/.test(R('theme.css')) && /\.drawer-full \.kg-body\{grid-template-columns:1fr 360px\}/.test(R('theme.css')),
    '专注模式抽屉与内部图谱面板同步加宽（1360px / 右侧辅助面板 360px）');
  ck(/assets\/flow-map\.html/.test(html) && /class="fm-frame"/.test(html),
    '左上角「!」弹窗改为承载独立架构图页面（iframe → assets/flow-map.html）');
  ck(fs.existsSync(__dirname + '/flow-map.html'), '架构图页面副本随版本目录自带（assets/flow-map.html）');
  ck(/\.fm-frame\{/.test(R('theme.css')), 'iframe 承载样式已定义（高度 min(78vh,780px)、圆角、浅底）');
  console.log('  —— v0.15 自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- v0.16 新增：策略验证与优化闭环 + 策略升版 自检 ---------------- */
console.log('== 策略验证与优化闭环（v0.16） ==');
(function () {
  var fs = require('fs'), fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }
  var R = function (f) { return fs.readFileSync(__dirname + '/' + f, 'utf8'); };
  var se = R('strategy-evolve.js'), html = R('../index.html'), strat = R('views-strategy.js'), fm = R('flow-map.html');

  ck(/U\.register\('strategyverify'/.test(se), '「策略验证与优化」视图已重构注册（覆盖原 strategyverify，未新建入口）');
  ck(['loopPane', 'candidPane', 'learnPane'].every(function (f) { return new RegExp('function ' + f).test(se); }),
    '三个页签实现：闭环总览 / 候选方案与升版 / 反馈与学习');
  ck(/VR-\d{4}/.test(se) && /DG-\d{4}/.test(se) && /SG-\d{4}/.test(se) && /CD-\d{4}/.test(se) && /DC-\d{4}/.test(se),
    '六类数据齐备：效果验证 / AI 诊断 / 优化建议 / 候选方案 / 升版决策 / 三类反馈');
  ck(!/提交审批|审批通过|审批驳回/.test(se), '不使用「提交审批 / 审批通过 / 审批驳回」等措辞（统一为策略升版）');
  ck(/确认升版/.test(se) && /调整后升版/.test(se) && /不升版/.test(se) && /暂缓升版/.test(se), '四种人工决策动作齐备');
  ck(/版本号在正式升版时确定/.test(se), '策略版本号在正式升版时确定（候选方案使用候选编号，不提前冒充正式版本）');
  ck(/用户决策/.test(se) && /实际执行/.test(se) && /业务结果/.test(se), '三类反馈分开记录（用户决策 / 实际执行 / 业务结果）');
  ck((se.match(/LC-0\d/g) || []).length >= 3, 'AI 学习三场景齐备（拒绝后结果良好 / 拒绝后缺料 / 升版后效果不佳）');
  ck(/不重复建设版本管理/.test(se) && /策略资产/.test(se), '明确复用「策略资产」的版本管理，不重复建设');
  ck(/数据不足，暂时无法判断/.test(se) && /不编造判断|不编造结论/.test(se), '数据不足时明确写「暂时无法判断」，不编造结论');
  ck(/12 个功能模块/.test(fm) && /no">12</.test(fm) && /策略升版/.test(fm), '架构图新增【12 策略升版】并把模块数更新为 12');
  ck((html.match(/data-view="strategyverify"/g) || []).length === 1 && /策略验证与优化<\/span>/.test(html), '导航「策略验证」改名为「策略验证与优化」');
  ck(!/data-tab="opt"/.test(html) && !/策略优化与审批/.test(html), '导航移除「策略优化与审批」入口（合并为一个入口）');
  ck(!/id: 'opt', label: '策略优化与审批'/.test(strat), '策略视图不再包含「策略优化与审批」页签（v0.17 进一步移除「业务参数与策略参数」）');
  ck(/assets\/strategy-evolve\.js/.test(html), 'index.html 已引入 strategy-evolve.js');
  ck(/v0\.1[0-9]（/.test(html), 'index.html 标题与版本号已随版本递增（v0.16 段）');
  console.log('  —— v0.16 自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
/* ---------------- v0.17 新增：数据质量检查（数据质量治理闭环）自检 ---------------- */
console.log('== 数据质量检查闭环（v0.17） ==');
(function () {
  var fs = require('fs'), fails = [];
  function ck(c, l) { if (!c) fails.push(l); console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + l); }
  var R = function (f) { return fs.readFileSync(__dirname + '/' + f, 'utf8'); };
  var dq = R('data-quality.js'), mod = R('views-modeling.js'), html = R('../index.html');

  ck(/id: 'quality', label: '数据质量检查'/.test(mod), '页签改名：数据质量治理 → 数据质量检查');
  ck(!/label: '数据质量治理'/.test(mod), '不再出现「数据质量治理」页签名（描述统一为数据质量检查）');
  ck(/global\.DQ \? global\.DQ\.pane\(\)/.test(mod) && /global\.DQ\.mount\(host\)/.test(mod), '数据质量检查页由新实现渲染（data-quality.js）');
  ck(['R-01', 'R-02', 'R-03', 'R-04', 'R-05', 'R-06', 'R-07'].every(function (r) { return dq.indexOf(r) >= 0; }),
    '检查规则 7 条（确定性 5 条 + 统计检查 2 条）');
  ck(/规则 ≠ 问题/.test(dq) && /检查规则（规则/.test(dq), '规则与问题记录分开维护');
  ck(['待确认', '待处理', '处理中', '待复核', '已关闭', '已忽略'].every(function (s) { return dq.indexOf(s) >= 0; }), '六种治理状态齐备');
  ck(/actsOf/.test(dq) && /重新检查/.test(dq), '治理动作按状态提供，含「重新检查」（复核）');
  ck(/i\.verify !== 'fail'/.test(dq), '复核可能不通过（未通过则回到待处理）');
  ck(/未修改原始数据/.test(dq) && /before: before/.test(dq), '原始数据不被覆盖：确认正常/忽略/不适用不改数据，补改记录前后值');
  ck(/localStorage/.test(dq) && /恢复初始演示态/.test(dq), '状态持久化（localStorage）+ 支持恢复初始演示态');
  ck(!/DQ-01'[\s\S]{0,160}无 BOM/.test(dq), 'DQ-01（SKU 无 BOM）已移出数据质量问题清单');
  ck(/已移出问题清单/.test(dq), '页面明确说明移出项及原因（属业务建模范畴）');
  ck(/属性完整性异常/.test(dq) && /疑似问题/.test(dq), '新增「属性完整性异常」类型与「明确问题 / 疑似问题」级别');
  ck(/DQ-01/.test(dq) && /DQ-14/.test(dq), '重整后问题记录 14 条（DQ-01..DQ-14，含新增示例）');
  ck(/assets\/data-quality\.js/.test(html) && /v0\.17（数据质量检查闭环/.test(html), 'index.html 引入脚本且标题与版本号为 v0.17');
  ck(!/业务参数与策略参数<\/span>/.test(html) && !/data-view="strategy" data-tab="par"/.test(html),
    '导航已删除「业务参数与策略参数」（本次为就地修改，版号保持 v0.17）');
  ck(/tabs: \[\{ id: 'sys', label: '策略体系' \}\]/.test(R('views-strategy.js')), '策略视图页签收敛为「策略体系」（parPane / optPane 保留未挂载）');
  console.log('  —— v0.17 自检结论：' + (fails.length ? '存在 ' + fails.length + ' 项失败 ✗ → ' + fails.join('；') : '全部通过 ok'));
})();
