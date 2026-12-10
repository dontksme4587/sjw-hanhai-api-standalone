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
/* ---------------- v0.4 新增：分析模型闭环自检（分布 → 确认 → 固化 → 交叉） ---------------- */
console.log('== 分析模型闭环（v0.4） ==');
(function () {
  global.document = global.document || { addEventListener: function () {}, querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
  global.U = global.U || { register: function () {}, esc: String, tag: function (a) { return a; }, toast: function () {}, drawer: function () {}, showEvidence: function () {} };
  global.MOCK.EV = global.MOCK.EV || { rows: function () { return {}; } };
  require('./model-lab.js');
  var L = global.MLAB;
  L.init();
  console.log('  六模型批次：' + Object.keys(L.KINDS).map(function (k) { return k + '=' + L.st(k).batch.items.length; }).join(' '));
  console.log('  材料 ABC+XYZ 建议分布 ' + JSON.stringify(L.st('matABC').batch.counts));
  console.log('  材料卡拉杰克建议分布 ' + JSON.stringify(L.st('matKR').batch.counts));
  console.log('  供应商 ABC 建议分布 ' + JSON.stringify(L.st('supABC').batch.counts));
  /* ① 人工调整不篡改模型原始结果 */
  L.adjust('matABC', 'M001', 'AY', '需求存在季节性，需重新评估稳定性');
  var ok1 = L.labels('matABC', 'suggested').M001 === 'AZ' && L.labels('matABC', 'current').M001 === 'AY';
  console.log('  ① 人工调整不覆盖模型建议：' + (ok1 ? 'ok（建议 AZ / 确认 AY）' : '✗ ' + L.labels('matABC', 'suggested').M001 + '/' + L.labels('matABC', 'current').M001));
  /* ② 固化后才产生正式标签；重新运行不覆盖正式标签 */
  L.confirmAll('matABC');
  var fz = L.freeze('matABC');
  var ok2 = fz && L.labels('matABC', 'official').M001 === 'AY';
  console.log('  ② 固化产生正式标签 ' + (fz ? fz.version : '—') + '：' + (ok2 ? 'ok（official M001 = AY）' : '✗'));
  L.run('matABC');
  var ok3 = L.labels('matABC', 'official').M001 === 'AY' && L.labels('matABC', 'current').M001 === 'AZ';
  console.log('  ② 重新运行不覆盖正式标签：' + (ok3 ? 'ok（official 仍 AY，新批次回到模型建议 AZ 待确认）' : '✗'));
  /* ③ 未固化时不冒充正式标签；双方固化后交叉分析 */
  L.freeze('matKR');
  var cx = L.cross('abc2kr');
  var sum = cx.rows.reduce(function (a, r) { return a + cx.cols.reduce(function (b, c) { return b + cx.matrix[r][c].length; }, 0); }, 0);
  console.log('  ③ 交叉分析：' + (cx.official ? '双方均为正式标签' : '模拟交叉分布（已标注）') + '｜交集对象 ' + cx.total + '｜矩阵合计 ' + sum + '：' + (cx.total === sum ? 'ok（矩阵合计 = 有效交集总数）' : '✗ 不一致'));
  console.log('  ③ 未配对/无法分类对象 ' + cx.unpaired.length + ' 个（单独统计，不混入矩阵）');
  /* ④ 差异比较 */
  var d = L.diff('matABC');
  var changed = d.rows.filter(function (r) { return r.status === '分类发生变化'; }).length;
  console.log('  ④ 差异比较：对象 ' + d.rows.length + ' 个，其中分类发生变化 ' + changed + ' 个（上一正式 ' + d.base + ' ↔ 本次 ' + d.cur + '）');
  /* ⑤ 撤销调整 / 撤销固化 保留历史 */
  L.undoAdjust('matABC', 'M001');
  console.log('  ⑤ 撤销人工调整后 current[M001] = ' + L.labels('matABC', 'current').M001 + '（回到模型建议）；操作历史 ' + L.st('matABC').history.length + ' 条');
})();