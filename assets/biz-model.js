/* ============================================================================
 * v0.14 新增：业务模型管理（模型目录 / 模型设计 / 跨模型关联 / 模型检查与发布）
 *   核心理念：业务对象是积木 → 业务模型是按业务领域组织的关系网络 → 知识图谱按模型蓝图与真实数据构建。
 *   ⚠ 对象定义**只读** OBJTPL（业务对象管理里的 17 个标准模板 / 13 个企业对象），本文件不重复定义对象与属性。
 *   ⚠ 全部为演示（MOCK）数据；不连接真实 SAP / 后端。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK;
  function T() { return global.OBJTPL; }

  /* ---------------- 数据：业务域 ---------------- */
  var DOMAINS = [
    { id: 'D-MASTER', name: '主数据与组织域', order: 1, note: '企业基础主数据与组织地点' },
    { id: 'D-PUR', name: '寻源与采购执行域', order: 2, note: '供应商、供货与采购单据' },
    { id: 'D-PLAN', name: '计划与库存域', order: 3, note: '需求计划与库存归属' },
    { id: 'D-PROD', name: '生产与委外域', order: 4, note: '生产执行与委外履约' },
    { id: 'D-FIN', name: '财务与结算域', order: 5, note: '（暂无启用模型，演示企业可自定义业务域）' }
  ];

  /* ---------------- 数据：业务模型（对象引用 + 关系定义，全部引用 OBJTPL 对象） ---------------- */
  var MODELS = [
    {
      id: 'M-PUR', code: 'BM-PUR-01', name: '采购执行模型', domain: 'D-PUR',
      desc: '围绕采购执行主题，组织供应商、材料、工厂与采购单据之间的业务关系。',
      status: '已发布', version: 'V1.2', at: '2026-12-08',
      objs: [
        { code: 'OBJ-SUP', grp: '供应资源' }, { code: 'OBJ-MAT', grp: '供应资源' },
        { code: 'OBJ-SUP-MAT', grp: '供应资源' }, { code: 'OBJ-FAC', grp: '供应资源' },
        { code: 'OBJ-PR', grp: '采购业务' }, { code: 'OBJ-PO', grp: '采购业务' }
      ],
      rels: [
        { id: 'MR-PUR-01', code: 'REL-PUR-01', name: '供应商通过供货关系供应材料', from: 'OBJ-SUP', via: 'OBJ-SUP-MAT', to: 'OBJ-MAT',
          type: '供货关系', dir: '单向', card: 'N:M', desc: '供货关系自身带价格 / MOQ / 供货工厂 / 采购周期等属性，必须用关系对象表达。', cons: '仅已生效的供货关系参与供应计算' },
        { id: 'MR-PUR-02', code: 'REL-PUR-02', name: '采购申请申请采购材料', from: 'OBJ-PR', to: 'OBJ-MAT',
          type: '单据关联', dir: '单向', card: 'N:M', desc: '采购申请按材料与需求工厂提出净需求。', cons: '净需求须先做供应平衡' },
        { id: 'MR-PUR-03', code: 'REL-PUR-03', name: '采购订单向供应商采购', from: 'OBJ-PO', to: 'OBJ-SUP',
          type: '单据关联', dir: '单向', card: 'N:1', desc: '采购订单的供应方；用于交付表现与履约跟踪。', cons: '订单必须经人工确认后生成' },
        { id: 'MR-PUR-04', code: 'REL-PUR-04', name: '采购订单在工厂收货', from: 'OBJ-PO', to: 'OBJ-FAC',
          type: '单据关联', dir: '单向', card: 'N:1', desc: '区分「直送代工厂」与「入中心仓后调拨」两种实物路径。', cons: '' }
      ],
      history: [
        { v: 'V1.0', at: '2026-11-20', by: '采购策略委员会（演示）', note: '初版：供应商 / 材料 / 供货关系 / 采购订单' },
        { v: 'V1.2', at: '2026-12-08', by: '采购策略委员会（演示）', note: '新增「采购申请」「采购订单收货工厂」关系' }
      ]
    },
    {
      id: 'M-PLAN', code: 'BM-PLAN-01', name: '计划与库存模型', domain: 'D-PLAN',
      desc: '围绕需求计划与库存归属，组织 SKU、材料、仓库与库存地点之间的业务关系。',
      status: '已发布', version: 'V1.0', at: '2026-11-28',
      objs: [
        { code: 'OBJ-SKU', grp: '需求与产品' }, { code: 'OBJ-MAT', grp: '需求与产品' },
        { code: 'OBJ-MAT-SUB', grp: '需求与产品' }, { code: 'OBJ-BOM', grp: '需求与产品' },
        { code: 'OBJ-FAC', grp: '库存与地点' }, { code: 'OBJ-WH', grp: '库存与地点' }, { code: 'OBJ-LOC', grp: '库存与地点' }
      ],
      rels: [
        { id: 'MR-PLAN-01', code: 'REL-PLAN-01', name: 'SKU 通过 BOM 组成材料', from: 'OBJ-SKU', via: 'OBJ-BOM', to: 'OBJ-MAT',
          type: '组成关系', dir: '单向', card: 'N:M', desc: 'BOM 自身带单台用量 / 单位 / 损耗率 / 生效版本，必须用关系对象表达。', cons: 'BOM 须为有效版本' },
        { id: 'MR-PLAN-02', code: 'REL-PLAN-02', name: '材料可替代为替代材料', from: 'OBJ-MAT', via: 'OBJ-MAT-SUB', to: 'OBJ-MAT',
          type: '替代关系', dir: '双向', card: 'N:M', desc: '替代关系带替代比例 / 认证状态 / 生效期。', cons: '未认证替代料不得用于切换建议' },
        { id: 'MR-PLAN-03', code: 'REL-PLAN-03', name: '材料存放于库存地点', from: 'OBJ-MAT', to: 'OBJ-LOC',
          type: '归属关系', dir: '单向', card: 'N:M', desc: '库存按地点状态（可用 / 质检 / 冻结 / 不合格）区分有效量。', cons: '质检与冻结量不计入可用' },
        { id: 'MR-PLAN-04', code: 'REL-PLAN-04', name: '库存地点隶属仓库', from: 'OBJ-LOC', to: 'OBJ-WH',
          type: '归属关系', dir: '单向', card: 'N:1', desc: '库存地点归口中心仓。', cons: '' }
      ],
      history: [
        { v: 'V1.0', at: '2026-11-28', by: '计划与库存组（演示）', note: '初版：SKU / 材料 / BOM / 替代 / 库存地点 / 仓库' }
      ]
    },
    {
      id: 'M-PROD', code: 'BM-PROD-01', name: '生产与委外模型', domain: 'D-PROD',
      desc: '围绕生产与委外履约，组织 SKU、材料、代工厂与生产订单之间的业务关系。',
      status: '草稿', version: 'V0.3', at: '2026-12-10',
      objs: [
        { code: 'OBJ-SKU', grp: '生产对象' }, { code: 'OBJ-MAT', grp: '生产对象' }, { code: 'OBJ-BOM', grp: '生产对象' },
        { code: 'OBJ-FAC', grp: '执行主体' }, { code: 'OBJ-WO', grp: '执行单据' }
      ],
      rels: [
        { id: 'MR-PROD-01', code: 'REL-PROD-01', name: '生产订单生产 SKU', from: 'OBJ-WO', to: 'OBJ-SKU',
          type: '单据关联', dir: '单向', card: 'N:1', desc: '委外订单对应的成品。', cons: '' },
        { id: 'MR-PROD-02', code: 'REL-PROD-02', name: '生产订单由工厂执行', from: 'OBJ-WO', to: 'OBJ-FAC',
          type: '管理关系', dir: '单向', card: 'N:1', desc: '委外订单执行主体（OEM 代工厂）。', cons: '同一 SKU 只有一个指定代工厂' },
        { id: 'MR-PROD-03', code: 'REL-PROD-03', name: '生产委外领用材料', from: 'OBJ-WO', to: 'OBJ-MAT',
          type: '组成关系', dir: '单向', card: 'N:M', desc: '按 BOM 展开的领料需求（委外领料/成品收货对象尚未启用）。', cons: '当前缺少领料与成品收货对象' }
      ],
      history: [
        { v: 'V0.1', at: '2026-12-05', by: '生产运营组（演示）', note: '初版草稿' },
        { v: 'V0.3', at: '2026-12-10', by: '生产运营组（演示）', note: '补充「委外领用材料」关系（待补领料/收货对象）' }
      ]
    },
    {
      id: 'M-SETTLE', code: 'BM-FIN-01', name: '结算与对账模型', domain: 'D-FIN',
      desc: '（演示：已停用模型，保留历史版本，不参与图谱构建）',
      status: '已停用', version: 'V1.0', at: '2026-10-30', objs: [], rels: [],
      history: [{ v: 'V1.0', at: '2026-10-30', by: '财务共享（演示）', note: '初版试运行后停用（本次原型不做财务节点）' }]
    }
  ];

  /* ---------------- 数据：跨模型关联 ---------------- */
  var ASSOC = [
    { id: 'XA-01', type: '共享对象', srcModel: 'M-PLAN', srcObj: 'OBJ-MAT', dstModel: 'M-PUR', dstObj: 'OBJ-MAT',
      desc: '材料对象被「计划与库存模型」与「采购执行模型」共享引用（同一对象定义，不复制）', status: '有效', version: 'V1.0', at: '2026-12-01' },
    { id: 'XA-02', type: '跨模型业务关系', srcModel: 'M-PUR', srcObj: 'OBJ-PO', dstModel: 'M-PLAN', dstObj: 'OBJ-WH',
      desc: '采购订单收货进入中心仓，再由仓库调拨至代工厂（实物路径 B）', status: '有效', version: 'V1.1', at: '2026-12-05' },
    { id: 'XA-03', type: '模型间依赖', srcModel: 'M-PROD', srcObj: 'OBJ-WO', dstModel: 'M-PLAN', dstObj: 'OBJ-MAT',
      desc: '生产委外依赖计划模型的材料口径与库存可用量', status: '待确认', version: 'V1.0', at: '2026-12-10' }
  ];

  /* ---------------- 数据：检查结果（按模型） ---------------- */
  var CHECKS = {
    'M-PUR': [
      { cat: '对象检查', item: '对象是否已启用', result: '6 / 6 对象均已启用', state: '通过', where: '供应商 / 材料 / 供应商供货关系 / 工厂 / 采购申请 / 采购订单', fix: '—' },
      { cat: '关系检查', item: '起点与终点有效性', result: '4 / 4 关系两端对象有效', state: '通过', where: 'REL-PUR-01..04', fix: '—' },
      { cat: '关系检查', item: '关系方向完整性', result: '全部关系均已声明方向', state: '通过', where: '—', fix: '—' },
      { cat: '结构检查', item: '孤立对象', result: '无孤立对象', state: '通过', where: '—', fix: '—' },
      { cat: '跨模型检查', item: '共享对象有效性', result: '材料对象与计划与库存模型共享', state: '通过', where: 'XA-01', fix: '—' }
    ],
    'M-PLAN': [
      { cat: '对象检查', item: '对象是否已启用', result: '7 / 7 对象均已启用', state: '通过', where: 'SKU / 材料 / 材料替代关系 / BOM / 工厂 / 仓库 / 库存地点', fix: '—' },
      { cat: '关系检查', item: '关系属性是否符合定义', result: '3 条关系引用关系对象（BOM / 替代）', state: '通过', where: 'REL-PLAN-01/02', fix: '—' },
      { cat: '结构检查', item: '库龄口径一致性', result: '库存地点状态与「可用/质检/冻结」口径一致', state: '警告', where: 'REL-PLAN-03', fix: '确认各库存地点的状态映射规则' },
      { cat: '跨模型检查', item: '依赖模型版本', result: '依赖「采购执行模型 V1.2」', state: '通过', where: 'XA-02', fix: '—' }
    ],
    'M-PROD': [
      { cat: '对象检查', item: '对象是否已启用', result: '5 / 5 对象均已启用', state: '通过', where: 'SKU / 材料 / BOM / 工厂 / 生产订单', fix: '—' },
      { cat: '关系检查', item: '关系两端业务含义', result: '「生产委外领用材料」缺少领料与成品收货对象支撑', state: '阻断', where: 'REL-PROD-03', fix: '先在「业务对象管理 → 标准对象库」启用相应对象，再补关系' },
      { cat: '结构检查', item: '孤立对象', result: 'BOM 对象在当前模型中仅被 1 条关系引用', state: '警告', where: 'OBJ-BOM', fix: '确认是否需要在模型中显式引用 BOM 关系对象' },
      { cat: '跨模型检查', item: '循环 / 不合理依赖', result: '依赖「计划与库存模型」为单向依赖，无循环', state: '通过', where: 'XA-03', fix: '—' }
    ],
    'M-SETTLE': [{ cat: '对象检查', item: '模型状态', result: '模型已停用，不参与检查与构建', state: '警告', where: '—', fix: '如需启用请重新发布' }]
  };

  /* ---------------- 状态 ---------------- */
  var F = { dom: '', sel: 'M-PUR', objSel: null, relSel: null, pos: {}, scale: 1, kw: '', cat: '', showLayer: true, relFilter: '', role: 'all' };

  /* ---------------- 辅助 ---------------- */
  function tabs(tab, list) {
    return '<div class="tabs">' + list.map(function (t) {
      return '<span class="tab ' + (t.id === tab ? 'active' : '') + '" data-tab="' + t.id + '">' + U.esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  function obj(code) { var T0 = T(); return (T0 && T0.obj) ? T0.obj(code) : null; }
  function objName(code) { var o = obj(code); return o ? o.name : code; }
  function tpl(code) { var o = obj(code); var T0 = T(); return (o && T0) ? T0.tpl(o.tpl) : null; }
  function objCat(code) { var t = tpl(code); return t ? t.type : '—'; }
  function model(id) { return MODELS.filter(function (m) { return m.id === id; })[0] || null; }
  function domains() { return DOMAINS.slice().sort(function (a, b) { return a.order - b.order; }); }
  function modelsOf(dom) { return MODELS.filter(function (m) { return !dom || m.domain === dom; }); }
  function allObjsUsed() { var s = {}; MODELS.forEach(function (m) { (m.objs || []).forEach(function (o) { s[o.code] = (s[o.code] || 0) + 1; }); }); return s; }
  function refsOf(code) { return MODELS.filter(function (m) { return (m.objs || []).some(function (o) { return o.code === code; }); }).map(function (m) { return m.name; }); }
  function domainName(id) { var d = DOMAINS.filter(function (x) { return x.id === id; })[0]; return d ? d.name : '—'; }
  function enabledObjs() {
    var T0 = T(); if (!T0) return [];
    return T0.tenant().map(function (o) { return { code: o.code, name: o.name, tpl: o.tpl, cat: (T0.tpl(o.tpl) || {}).type || '—', group: o.group, inst: o.inst, status: T0.objStatus(o.code) }; });
  }
  function layout(m, w, h) {
    var key = m.id, p = F.pos[key];
    var ids = (m.objs || []).map(function (o) { return o.code; });
    if (p && p.__n === ids.length) return p;
    p = {}; p.__n = ids.length;
    var gs = {}; (m.objs || []).forEach(function (o) { var g = o.grp || '对象'; (gs[g] = gs[g] || []).push(o.code); });
    var gk = Object.keys(gs), cols = Math.max(1, Math.ceil(Math.sqrt(ids.length)));
    var x0 = 46, y0 = 40, dx = (w - x0 * 2) / Math.max(1, cols - 1 || 1), dy = (h - y0 * 2) / Math.max(1, Math.ceil(ids.length / cols) - 1 || 1);
    var i = 0;
    gk.forEach(function (g) {
      gs[g].forEach(function (id) {
        var c = i % cols, r = Math.floor(i / cols);
        p[id] = [x0 + c * (dx || 0), y0 + r * (dy || 0)]; i++;
      });
    });
    if (F.pos[key] && F.pos[key].__user) { /* 保留用户拖拽位置 */ var u = F.pos[key]; Object.keys(u).forEach(function (k) { if (k !== '__n' && k !== '__user') p[k] = u[k]; }); }
    F.pos[key] = p; return p;
  }

  /* ---------------- 目录 ---------------- */
  function catalogPane() {
    var ms = modelsOf(F.dom);
    var domList = domains().map(function (d) {
      var n = modelsOf(d.id).length;
      return '<div data-bm-dom="' + d.id + '" style="cursor:pointer;padding:7px 10px;border-radius:8px;margin-bottom:3px;display:flex;justify-content:space-between;font-size:13px;' +
        ((F.dom === d.id) ? 'background:#eef3ff;color:#2558c9;font-weight:600' : 'color:#42506a') + '"><span>' + U.esc(d.name) + '</span>' +
        '<span style="color:#8b96a9;font-family:monospace">' + n + '</span></div>';
    }).join('');
    var rows = ms.map(function (m) {
      return [ '<span data-bm-view="' + m.id + '" style="cursor:pointer;color:#2558c9;font-weight:600">' + U.esc(m.name) + '</span>',
        m.code, domainName(m.domain), U.esc(m.desc),
        (m.objs || []).length, (m.rels || []).length,
        ASSOC.filter(function (a) { return a.srcModel === m.id || a.dstModel === m.id; }).length,
        m.version, U.statusTag(m.status === '已发布' ? '正常' : (m.status === '草稿' ? '待处理' : (m.status === '已停用' ? '历史' : '预警'))), m.at ];
    });
    return '<div style="display:flex;gap:16px;align-items:flex-start">' +
      '<div style="width:216px;flex:0 0 216px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">' +
      '<b style="font-size:13px">业务域目录</b><span class="btn sm ghost" data-bm-domnew>新建业务域</span></div>' +
      '<div data-bm-dom="" style="cursor:pointer;padding:7px 10px;border-radius:8px;margin-bottom:3px;display:flex;justify-content:space-between;font-size:13px;' +
      (F.dom === '' ? 'background:#eef3ff;color:#2558c9;font-weight:600' : 'color:#42506a') + '"><span>全部业务模型</span><span style="color:#8b96a9;font-family:monospace">' + MODELS.length + '</span></div>' +
      domList + '<div class="tbl-cap" style="margin-top:6px">删除业务域不会删除其中的模型，需先迁移或确认。</div></div>' +
      '<div style="flex:1;min-width:0"><div class="actions" style="margin-bottom:10px"><span class="btn primary sm" data-bm-new>新建模型</span>' +
      '<span class="btn sm ghost" data-bm-edit>' + (F.sel ? '编辑当前模型' : '编辑当前模型') + '</span>' +
      '<span class="btn sm ghost" data-bm-copy>复制模型</span>' +
      '<span class="btn sm ghost" data-bm-enter>进入模型设计</span>' +
      '<span class="btn sm ghost" data-bm-stop>停用模型</span></div>' +
      U.table({ head: ['模型名称', '编码', '所属业务域', '模型说明', '对象数', '关系数', '跨模型关联', '版本', '状态', '最近更新'], rows: rows, raw: true,
        note: '共 ' + ms.length + ' 个模型｜状态 草稿 / 检查通过 / 已发布 / 已停用 与实际操作联动；已发布模型修改时创建新草稿版本' }) +
      '</div></div>';
  }

  /* ---------------- 模型设计（三栏） ---------------- */
  function designPane() {
    var m = model(F.sel) || model('M-PUR');
    if (!m) return '<div class="tip">请先在「模型目录」选择一个模型。</div>';
    var used = {}; (m.objs || []).forEach(function (o) { used[o.code] = 1; });
    var usedAll = allObjsUsed();
    var objs = enabledObjs();
    var groups = {};
    objs.forEach(function (o) { var g = o.cat || '对象'; (groups[g] = groups[g] || []).push(o); });
    var libHtml = Object.keys(groups).map(function (g) {
      return '<div class="bm-lib-g">' + U.esc(g) + ' · ' + groups[g].length + '</div>' + groups[g].filter(function (o) {
        if (F.kw && (o.code + o.name).toUpperCase().indexOf(F.kw.toUpperCase()) < 0) return false;
        if (F.cat && o.cat !== F.cat) return false;
        return true;
      }).map(function (o) {
        var inM = used[o.code], otherN = usedAll[o.code] - (inM ? 1 : 0);
        return '<div class="bm-lib-o" data-bm-add="' + o.code + '" title="' + U.esc(o.name + '（' + o.cat + '）｜实例 ' + (o.inst || 0) + '｜被 ' + (usedAll[o.code] || 0) + ' 个模型引用') + '">' +
          '<b>' + U.esc(o.name) + '</b><em>' + U.esc(o.code) + '</em>' +
          (inM ? '<span class="tag b">本模型已引用</span>' : (otherN > 0 ? '<span class="tag">其他模型 ' + otherN + '</span>' : '')) + '</div>';
      }).join('');
    }).join('');

    var W = 660, H = 420;
    var pos = layout(m, W, H);
    var byId = {}; (m.objs || []).forEach(function (o) { byId[o.code] = o; });
    var rels = (m.rels || []).filter(function (r) { return !F.relFilter || r.type === F.relFilter; });
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="bm-canvas" style="width:100%;height:' + H + 'px">';
    svg += '<defs><marker id="bm-arrow" markerWidth="9" markerHeight="9" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="#8e9bb0"/></marker></defs>';
    rels.forEach(function (r, i) {
      var a = pos[r.from], b = pos[r.to], via = r.via ? pos[r.via] : null;
      var isSel = F.relSel === r.id;
      var col = isSel ? '#2563eb' : (r.status === '待确认' ? '#c02626' : '#8e9bb0');
      if (via) {
        svg += '<path class="bm-rel" data-bm-rel="' + r.id + '" d="M' + a[0] + ' ' + a[1] + ' L' + via[0] + ' ' + via[1] + ' L' + b[0] + ' ' + b[1] + '" fill="none" stroke="' + col + '" stroke-width="' + (isSel ? 3 : 1.6) + '"' + (r.status === '待确认' ? ' stroke-dasharray="5 4"' : '') + ' marker-end="url(#bm-arrow)"><title>' + U.esc(r.name + '｜' + r.type + '｜' + (r.card || '') + '｜' + r.desc) + '</title></path>';
      } else {
        var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - 26;
        svg += '<path class="bm-rel" data-bm-rel="' + r.id + '" d="M' + a[0] + ' ' + a[1] + ' Q' + mx + ' ' + my + ' ' + b[0] + ' ' + b[1] + '" fill="none" stroke="' + col + '" stroke-width="' + (isSel ? 3 : 1.6) + '"' + (r.status === '待确认' ? ' stroke-dasharray="5 4"' : '') + ' marker-end="url(#bm-arrow)"><title>' + U.esc(r.name + '｜' + r.type + '｜' + (r.card || '') + '｜' + r.desc) + '</title></path>';
        svg += '<text x="' + mx + '" y="' + (my + 12) + '" text-anchor="middle" class="bm-rel-lb">' + U.esc(r.name.length > 12 ? r.name.slice(0, 12) + '…' : r.name) + '</text>';
      }
    });
    Object.keys(pos).forEach(function (id) {
      if (id === '__n' || id === '__user' || !byId[id]) return;
      var q = pos[id], sel = F.objSel === id, cat = objCat(id);
      var fill = ({ '核心业务实体': '#eef4ff', '业务结构与关系': '#f2fbf6', '业务事务': '#f7f4ff', '业务计划': '#fff8ee' })[cat] || '#fff';
      svg += '<g class="bm-node' + (sel ? ' sel' : '') + '" data-bm-node="' + U.esc(id) + '"><rect x="' + (q[0] - 52) + '" y="' + (q[1] - 19) + '" width="104" height="38" rx="9" fill="' + fill + '" stroke="' + (sel ? '#2563eb' : '#9fb0c9') + '" stroke-width="' + (sel ? 2.4 : 1.2) + '"/>' +
        '<text x="' + q[0] + '" y="' + (q[1] - 3) + '" text-anchor="middle" class="bm-node-lb">' + U.esc(objName(id)) + '</text>' +
        '<text x="' + q[0] + '" y="' + (q[1] + 11) + '" text-anchor="middle" class="bm-node-code">' + U.esc(id) + '</text>' +
        '<title>' + U.esc(objName(id) + '｜' + cat + '｜' + id) + '</title></g>';
    });
    svg += '</svg>';

    var catOpts = ['', '核心业务实体', '业务结构与关系', '业务事务', '业务计划'].map(function (x) {
      return '<option value="' + x + '"' + (F.cat === x ? ' selected' : '') + '>' + (x || '全部对象分类') + '</option>';
    }).join('');
    var lib = '<div class="bm-lib"><div class="bm-h">业务对象库（' + objs.length + ' 个企业对象）</div>' +
      '<div style="display:flex;gap:6px;margin:6px 0"><input data-bm-kw placeholder="搜索对象" value="' + U.esc(F.kw) + '" style="flex:1;min-width:80px">' +
      '<select data-bm-cat>' + catOpts + '</select></div>' + libHtml + '</div>';

    var relTypes = ['', '供货关系', '组成关系', '替代关系', '归属关系', '单据关联', '管理关系', '转换关系', '其他'];
    var cfg = F.relSel ? (function () {
      var r = (m.rels || []).filter(function (x) { return x.id === F.relSel; })[0]; if (!r) return '';
      return U.table({ head: ['项', '内容'], cls: 'compact', rows: [
        ['关系名称', r.name], ['关系编码', r.code], ['起点对象', r.from + ' ' + objName(r.from)],
        ['关系对象', r.via ? r.via + ' ' + objName(r.via) : '—（普通对象关系）'],
        ['终点对象', r.to + ' ' + objName(r.to)], ['关系方向', r.dir], ['基数', r.card || '—'],
        ['业务含义', r.desc], ['关系属性', r.via ? '由关系对象携带（价格 / MOQ / 提前期 / 用量 / 认证状态等）' : '—'],
        ['业务约束', r.cons || '—'], ['状态', r.status]
      ] }) + '<div class="actions" style="margin-top:8px"><span class="btn sm ghost" data-bm-reldel="' + r.id + '">删除关系</span></div>';
    })() : (F.objSel ? (function () {
      var o = obj(F.objSel) || {}, t0 = T(), attrs = t0 ? t0.stdAttrs(F.objSel) : [], ex = t0 ? t0.customAttrs(F.objSel) : [];
      return U.table({ head: ['项', '内容'], cls: 'compact', rows: [
        ['对象名称', o.name + '（' + F.objSel + '）'], ['对象分类', objCat(F.objSel)],
        ['来自模板', o.tpl + ' v' + o.tplVersion], ['建模状态', U.statusTag(t0 ? t0.objStatus(F.objSel) : '未知')],
        ['实例数量', o.inst ? U.num(o.inst, 0) : '暂无实例'],
        ['主要属性', attrs.slice(0, 6).map(function (a) { return a.name; }).join(' / ') + (attrs.length > 6 ? ' 等 ' + attrs.length + ' 项' : '')],
        ['企业扩展属性', ex.length ? ex.map(function (a) { return a.name; }).join(' / ') : '—'],
        ['来源信息', o.src], ['被哪些模型引用', refsOf(F.objSel).join(' / ') || '仅本模型']
      ] }) + '<div class="actions" style="margin-top:8px"><span class="btn sm primary" data-bm-newrel="' + F.objSel + '">以该对象为起点建立关系</span>' +
        '<span class="btn sm ghost" data-bm-objdel="' + F.objSel + '">从本模型移除引用</span></div>';
    })() : '<div class="tip">点击画布中的对象或关系以查看与配置；从左侧对象库点击对象即可加入当前模型。</div>');

    return U.statBar([
      { label: '当前模型', value: m.name + '（' + m.code + '）', sub: domainName(m.domain) },
      { label: '对象引用', value: (m.objs || []).length, sub: '同一对象可被多个模型引用' },
      { label: '关系定义', value: (m.rels || []).length, sub: F.relFilter ? '已按类型筛选' : '含关系对象 ' + (m.rels || []).filter(function (r) { return r.via; }).length + ' 条' },
      { label: '状态 / 版本', value: m.status + ' · ' + m.version, tone: m.status === '已发布' ? 'ok' : (m.status === '草稿' ? 'warn' : ''), sub: '最近更新 ' + m.at }
    ]) +
      '<div class="actions" style="margin:10px 0"><span class="btn primary sm" data-bm-auto>自动布局</span>' +
      '<span class="btn sm ghost" data-bm-zin>放大</span><span class="btn sm ghost" data-bm-zout>缩小</span><span class="btn sm ghost" data-bm-zfit>适配画布</span>' +
      '<select data-bm-relfilter style="max-width:170px"><option value="">关系类型：全部</option>' + relTypes.slice(1).map(function (t) { return '<option value="' + t + '"' + (F.relFilter === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
      '<span class="ev-note">当前缩放 ' + Math.round(F.scale * 100) + '%｜只显示本模型的对象与关系（不展示全企业对象）｜拖拽节点可调整布局</span></div>' +
      '<div class="bm-wrap">' + lib +
      '<div class="bm-stage">' + svg + '</div>' +
      '<div class="bm-cfg"><div class="bm-h">' + (F.relSel ? '关系配置' : (F.objSel ? '对象配置' : '属性与关系配置')) + '</div>' + cfg + '</div></div>' +
      U.noteList([
        '对象定义统一在「业务对象管理」维护；本页只做**引用**与关系组织，不重复定义对象与属性。',
        '关系自身带价格 / MOQ / 提前期 / 用量 / 认证状态等属性时，应使用**关系对象**（BOM / 供应商供货关系 / 材料替代关系，均来自标准对象库）。',
        '删除模型中的对象引用**不会删除原始对象**；模型内同一对象原则上只引用一次。',
        '跨模型关联、模型版本与发布记录在「跨模型关联」「模型检查与发布」页签维护。'
      ], { id: 'nt-bizmodel-design', brief: '设计口径：引用不复制 / 关系对象 / 删除不影响对象定义' });
  }

  /* ---------------- 跨模型关联 ---------------- */
  function crossPane() {
    var rows = ASSOC.map(function (a) {
      var sm = model(a.srcModel), dm = model(a.dstModel);
      return [a.type, (sm ? sm.name : a.srcModel) + ' · ' + a.srcObj + ' ' + objName(a.srcObj),
        (dm ? dm.name : a.dstModel) + ' · ' + a.dstObj + ' ' + objName(a.dstObj),
        a.desc, a.status, a.version, a.at,
        '<span class="btn sm ghost" data-bm-xadel="' + a.id + '">删除</span>'];
    });
    var shared = {};
    MODELS.forEach(function (m) { (m.objs || []).forEach(function (o) { (shared[o.code] = shared[o.code] || []).push(m.name); }); });
    var sharedRows = Object.keys(shared).filter(function (k) { return shared[k].length > 1; }).map(function (k) {
      return [k + ' ' + objName(k), shared[k].join(' / '), shared[k].length + ' 个模型'];
    });
    return U.statBar([
      { label: '跨模型关联', value: ASSOC.length, sub: '共享对象 / 跨模型业务关系 / 模型间依赖' },
      { label: '共享对象', value: sharedRows.length, sub: '被 2 个以上模型引用（同一对象定义）' },
      { label: '待确认关联', value: ASSOC.filter(function (a) { return a.status !== '有效'; }).length, tone: 'warn', sub: '需检查后才可发布' },
      { label: '业务域', value: domains().length, sub: '含 1 个暂无模型的域（演示可自定义）' }
    ]) +
      '<div class="actions" style="margin:10px 0"><span class="btn primary sm" data-bm-xanew>新增关联</span>' +
      '<span class="ev-note">跨模型关联必须明确业务含义；不允许根据相同编码自动推断关系，不允许复制共享对象</span></div>' +
      U.table({ head: ['关联类型', '来源模型 · 对象', '目标模型 · 对象', '关联说明', '状态', '版本', '更新时间', '操作'], rows: rows, raw: true,
        note: '共 ' + ASSOC.length + ' 条跨模型关联｜共享对象不需要额外创建跨模型关系' }) +
      '<div class="mini-h">共享对象（同一对象定义被多个模型引用，不做复制）</div>' +
      U.table({ head: ['对象', '被引用模型', '引用数'], rows: sharedRows, note: '检查时会校验共享对象有效性与版本一致性' });
  }

  /* ---------------- 模型检查与发布 ---------------- */
  function checkPane() {
    var m = model(F.sel) || model('M-PUR');
    var cs = CHECKS[m.id] || [];
    var block = cs.filter(function (c) { return c.state === '阻断'; }).length;
    var warn = cs.filter(function (c) { return c.state === '警告'; }).length;
    var pass = cs.filter(function (c) { return c.state === '通过'; }).length;
    var resRows = cs.map(function (c) { return [c.cat, c.item, c.result, U.statusTag(c.state === '通过' ? '正常' : (c.state === '阻断' ? '失败' : '预警')), c.where, c.fix]; });
    var hist = (m.history || []).map(function (h) { return [h.v, h.at, h.by, h.note]; });
    return U.statBar([
      { label: '通过', value: pass, sub: '可继续' }, { label: '警告', value: warn, tone: warn ? 'warn' : 'ok', sub: '不阻断发布' },
      { label: '阻断', value: block, tone: block ? 'bad' : 'ok', sub: block ? '必须先处理才能发布' : '无' },
      { label: '当前模型', value: m.name, sub: m.status + ' · ' + m.version }
    ]) +
      (block ? '<div class="tip">存在 <b>' + block + '</b> 个阻断问题：' + U.esc(cs.filter(function (c) { return c.state === '阻断'; }).map(function (c) { return c.item + '（' + c.where + '）'; }).join('；')) + ' → 修复建议见下表「修复建议」列，处理后重新检查。</div>' : '<div class="tip">检查通过，可执行发布（发布后生成模型版本，原版本继续保留）。</div>') +
      U.table({ head: ['检查类别', '检查项', '结论', '状态', '涉及对象 / 关系', '修复建议'], rows: resRows, raw: true,
        note: '不应只显示通过率：逐项给出结论、涉及对象与定位，可通过「进入模型设计」定位到对应对象 / 关系' }) +
      '<div class="actions" style="margin-top:10px">' +
      '<span class="btn primary sm" data-bm-check>重新检查</span>' +
      '<span class="btn sm' + (block ? ' ghost' : ' primary') + '" data-bm-publish' + (block ? ' disabled' : '') + '>确认发布</span>' +
      '<span class="btn sm ghost" data-bm-draft>另存草稿版本</span>' +
      '<span class="ev-note">流程：保存草稿 → 执行检查 → 处理阻断 → 确认发布 → 生成模型版本；<b>发布模型 ≠ 图谱已构建</b></span></div>' +
      '<div class="mini-h">版本与发布记录</div>' +
      U.table({ head: ['模型版本', '发布时间', '发布人', '变更说明'], rows: hist, note: '已发布模型不能直接覆盖修改；修改时创建新草稿版本，原版本继续保留' }) +
      '<div class="mini-h">与知识图谱引擎的接口（模型发布后向图谱引擎提供）</div>' +
      U.table({ head: ['提供给图谱引擎', '内容'], cls: 'compact', rows: [
        ['模型编码 / 版本', m.code + ' / ' + m.version + '（图谱构建须记录所用模型版本）'],
        ['业务域', domainName(m.domain)],
        ['对象类型引用', (m.objs || []).map(function (o) { return o.code; }).join(' / ') || '—'],
        ['关系定义', (m.rels || []).map(function (r) { return r.code + ' ' + r.name; }).join('；') || '—'],
        ['关系对象定义', 'BOM / 供应商供货关系 / 材料替代关系（来自标准对象库，不复制）'],
        ['跨模型关联定义', ASSOC.filter(function (a) { return a.srcModel === m.id || a.dstModel === m.id; }).map(function (a) { return a.id + ' ' + a.type; }).join('；') || '—'],
        ['实例准备与关系生成', '在「知识图谱引擎 → 实例准备（原实际建模）」按已发布模型与真实数据生成实例与关系边']
      ], note: '模型升级后不得自动覆盖现有图谱；需由图谱构建流程决定重新构建或增量更新，模型版本与图谱版本分别记录' });
  }

  /* ---------------- 注册视图 ---------------- */
  var TABS = [{ id: 'catalog', label: '模型目录' }, { id: 'design', label: '模型设计' }, { id: 'cross', label: '跨模型关联' }, { id: 'check', label: '模型检查与发布' }];
  U.register('bizmodel', {
    title: '业务模型管理', crumb: 'AI采购与供应链策略平台 · 业务建模 · 业务模型管理',
    tabs: TABS,
    render: function (p, tab) {
      tab = tab || 'catalog';
      var body = tab === 'catalog' ? catalogPane() : tab === 'design' ? designPane() : tab === 'cross' ? crossPane() : checkPane();
      return U.pageHead({
        title: '业务模型管理', tags: [U.tag('业务建模', 'b'), U.tag('演示数据 · 未连接真实 SAP', 'demo')],
        brief: '按业务领域把已启用的业务对象组织成有边界、可复用的业务关系网络，并检查、发布给知识图谱引擎。',
        longNote: '核心理念：<b>业务对象是积木</b>（在「业务对象管理」中定义）→ <b>业务模型是按业务领域组织的关系网络</b>（本页）→ <b>知识图谱按模型蓝图与真实数据构建</b>（图谱引擎）。<br><br>' +
          '<b>硬边界</b>：对象定义统一在业务对象管理维护，模型只做引用，<b>不重复定义对象与属性</b>；模型之间的关系必须归属到具体模型，不再维护脱离业务主题的全局关系网；关系自身带独立属性时必须用<b>关系对象</b>（BOM / 供应商供货关系 / 材料替代关系）；<b>发布模型 ≠ 图谱已构建</b>。<br><br>' +
          '<b>四类组织概念不可混用</b>：对象分类（标准对象库）≠ 对象分组（对象管理）≠ 业务域（模型目录）≠ 模型内分层（模型设计）。'
      }) +
        U.chain({ kind: 'task', title: '任务衔接（当前步高亮）', nodes: [
          { t: '业务对象管理', s: '定义对象与属性', ico: '◇', to: { view: 'bizobj', tab: 'types' } },
          { t: '模型目录', s: '按业务域管理模型', ico: '▤', cur: tab === 'catalog', to: { view: 'bizmodel', tab: 'catalog' } },
          { t: '模型设计', s: '引用对象 + 组织关系', ico: '⛬', cur: tab === 'design', to: { view: 'bizmodel', tab: 'design' } },
          { t: '跨模型关联', s: '共享 / 依赖', ico: '⧉', cur: tab === 'cross', to: { view: 'bizmodel', tab: 'cross' } },
          { t: '检查与发布', s: '版本 + 检查', ico: '✓', cur: tab === 'check', to: { view: 'bizmodel', tab: 'check' } },
          { t: '实例准备', s: '原实际建模', ico: '⚙', to: { view: 'kgengine', tab: 'prep' } },
          { t: '知识图谱', s: '构建 / 查询', ico: '▲', to: { view: 'kgengine', tab: 'build' } }
        ], note: '这是<b>任务衔接</b>（接下来可以做什么），不是对象之间的业务关系。' }) +
        tabs(tab, TABS) + body;
    },
    after: function (host, p, tab) {
      tab = tab || 'catalog';
      U.$$('.tab', host).forEach(function (t) { if (t.dataset.bohub) return; t.onclick = function () { U.go('bizmodel', { tab: t.dataset.tab }); }; });
      var kw = U.$('[data-bm-kw]', host); if (kw) kw.onchange = function () { F.kw = kw.value; U.paintView(); };
    }
  });

  global.BMODEL = { domains: domains, models: function () { return MODELS.slice(); }, model: model, assoc: function () { return ASSOC.slice(); }, checks: function (id) { return (CHECKS[id] || []).slice(); }, state: F, objName: objName, shared: function () { var s = {}; MODELS.forEach(function (m) { (m.objs || []).forEach(function (o) { (s[o.code] = s[o.code] || []).push(m.name); }); }); return s; } };

  /* ---------------- 交互（document 级委托；状态存 F，重绘走 U.paintView） ---------------- */
  function inView(el) { var v = U.$('#view'); return v && v.contains(el); }
  function hit(e, s) { var el = e.target.closest ? e.target.closest(s) : null; return (el && inView(el)) ? el : null; }
  document.addEventListener('click', function (e) {
    var el;
    if ((el = hit(e, '[data-bm-dom]'))) { F.dom = el.dataset.bmDom; U.paintView(); return; }
    if ((el = hit(e, '[data-bm-view]'))) { F.sel = el.dataset.bmView; F.objSel = null; F.relSel = null; U.go('bizmodel', { tab: 'catalog' }); return; }
    if ((el = hit(e, '[data-bm-enter]'))) { U.go('bizmodel', { tab: 'design' }); return; }
    if ((el = hit(e, '[data-bm-node]'))) { F.objSel = el.dataset.bmNode; F.relSel = null; U.paintView(); return; }
    if ((el = hit(e, '[data-bm-rel]'))) { F.relSel = el.dataset.bmRel; F.objSel = null; U.paintView(); return; }
    if ((el = hit(e, '[data-bm-add]'))) {
      var m = model(F.sel), code = el.dataset.bmAdd;
      if (!code || !m) return;
      if ((m.objs || []).some(function (o) { return o.code === code; })) { U.toast('该对象已被本模型引用（同一模型不重复引用同一对象）'); return; }
      m.objs.push({ code: code, grp: objCat(code) }); delete F.pos[m.id]; F.objSel = code;
      U.toast('已把「' + objName(code) + '」加入 ' + m.name + '（仅引用对象定义，未复制）'); U.paintView(); return;
    }
    if ((el = hit(e, '[data-bm-objdel]'))) {
      var m2 = model(F.sel), c2 = el.dataset.bmObjdel;
      var relN = (m2.rels || []).filter(function (r) { return r.from === c2 || r.to === c2 || r.via === c2; }).length;
      if (relN) { U.toast('该对象还有 ' + relN + ' 条关系，请先删除关系（不会删除原始对象）'); return; }
      m2.objs = m2.objs.filter(function (o) { return o.code !== c2; }); delete F.pos[m2.id]; F.objSel = null;
      U.toast('已从模型移除引用（原始业务对象未被删除）'); U.paintView(); return;
    }
    if ((el = hit(e, '[data-bm-reldel]'))) {
      var m3 = model(F.sel); m3.rels = m3.rels.filter(function (r) { return r.id !== el.dataset.bmReldel; }); F.relSel = null;
      U.toast('已删除该关系定义（对象引用不受影响）'); U.paintView(); return;
    }
    if ((el = hit(e, '[data-bm-auto]'))) { delete F.pos[(model(F.sel) || {}).id]; U.toast('已按业务分组重新自动布局'); U.paintView(); return; }
    if ((el = hit(e, '[data-bm-zin]'))) { F.scale = Math.min(1.6, F.scale + 0.1); U.paintView(); return; }
    if ((el = hit(e, '[data-bm-zout]'))) { F.scale = Math.max(0.7, F.scale - 0.1); U.paintView(); return; }
    if ((el = hit(e, '[data-bm-zfit]'))) { F.scale = 1; U.toast('已适配画布（100%）'); U.paintView(); return; }
    if ((el = hit(e, '[data-bm-check]'))) { U.toast('已重新检查：' + (CHECKS[(model(F.sel) || {}).id] || []).filter(function (c) { return c.state === '通过'; }).length + ' 项通过 / ' + (CHECKS[(model(F.sel) || {}).id] || []).filter(function (c) { return c.state !== '通过'; }).length + ' 项需处理'); U.paintView(); return; }
    if ((el = hit(e, '[data-bm-publish]'))) {
      var mm = model(F.sel);
      if ((CHECKS[mm.id] || []).some(function (c) { return c.state === '阻断'; })) { U.toast('存在阻断问题，不能发布'); return; }
      var nv = 'V' + (parseFloat(String(mm.version).replace('V', '')) + 0.1).toFixed(1);
      mm.version = nv; mm.status = '已发布'; mm.at = '2026-12-11';
      mm.history.push({ v: nv, at: mm.at, by: '模型负责人（演示）', note: '由「模型检查与发布」确认发布（检查通过）' });
      U.toast('已发布 ' + mm.name + ' ' + nv + '（生成模型版本；发布模型≠图谱已构建）'); U.paintView(); return;
    }
    if ((el = hit(e, '[data-bm-draft]'))) {
      var md = model(F.sel); md.status = '草稿'; md.at = '2026-12-11';
      md.history.push({ v: md.version + '-draft', at: md.at, by: '模型负责人（演示）', note: '另存草稿版本（原版本继续保留）' });
      U.toast('已另存草稿版本（已发布版本继续保留，不被覆盖）'); U.paintView(); return;
    }
    if ((el = hit(e, '[data-bm-stop]'))) { var ms = model(F.sel); ms.status = '已停用'; U.toast('已停用该模型（不参与图谱构建，历史保留）'); U.paintView(); return; }
    if ((el = hit(e, '[data-bm-xadel]'))) { var id0 = el.dataset.bmXadel; for (var i = ASSOC.length - 1; i >= 0; i--) { if (ASSOC[i].id === id0) ASSOC.splice(i, 1); } U.toast('已删除跨模型关联（草稿关联可直接删除）'); U.paintView(); return; }
    if ((el = hit(e, '[data-bm-domnew]'))) { U.toast('原型演示：新增业务域需在生产环境配置（此处不虚构新域）'); return; }
    if ((el = hit(e, '[data-bm-new]')) || (el = hit(e, '[data-bm-xanew]')) || (el = hit(e, '[data-bm-newrel]'))) { U.toast('原型演示：新建操作需按表单填写；本版以既有 MOCK 模型演示完整链路'); return; }
    if ((el = hit(e, '[data-bm-edit]')) || (el = hit(e, '[data-bm-copy]'))) { U.toast('原型演示：编辑 / 复制模型保留既有字段与校验规则（本版不展开表单）'); return; }
  });
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || !t.hasAttribute || !inView(t)) return;
    if (t.hasAttribute('data-bm-cat')) { F.cat = t.value; U.paintView(); }
    else if (t.hasAttribute('data-bm-relfilter')) { F.relFilter = t.value; U.paintView(); }
  });

  /* 画布拖拽：mousedown 记录 → mousemove 更新坐标 → mouseup 结束 */
  (function () {
    var drag = null;
    document.addEventListener('mousedown', function (e) {
      var n = e.target.closest ? e.target.closest('[data-bm-node]') : null;
      if (!n || !inView(n)) return;
      var svg = n.ownerSVGElement; if (!svg) return;
      var box = svg.getBoundingClientRect();
      var m = model(F.sel), pos = F.pos[(m || {}).id]; if (!m || !pos) return;
      var p = pos[n.dataset.bmNode]; if (!p) return;
      drag = { id: n.dataset.bmNode, model: m.id, sx: e.clientX, sy: e.clientY, ox: p[0], oy: p[1], box: box, vbW: 660, vbH: 420 };
      e.preventDefault();
    });
    document.addEventListener('mousemove', function (e) {
      if (!drag) return;
      var kx = drag.vbW / drag.box.width, ky = drag.vbH / drag.box.height;
      var pos = F.pos[drag.model]; if (!pos) return;
      pos[drag.id] = [drag.ox + (e.clientX - drag.sx) * kx, drag.oy + (e.clientY - drag.sy) * ky];
      pos.__user = 1;
      clearTimeout(drag._t);
      drag._t = setTimeout(function () { U.paintView(); }, 60);
    });
    document.addEventListener('mouseup', function () { if (drag) { drag = null; U.paintView(); } });
  })();
})(window);
