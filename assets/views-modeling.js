/* ============================================================================
 * v0.3 新增：业务建模（一级菜单，四个二级入口）
 *   数据接入与治理 / 业务对象建模 / 知识图谱（仅入口与治理视图，不重做图谱）/ 分析模型
 * ⚠ 全部为演示数据与模拟交互；不连接真实 SAP，不写入真实凭据。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK, Z = global.BIZ;

  function tabs(tab, list) {
    return '<div class="tabs">' + list.map(function (t) {
      return '<span class="tab ' + (t.id === tab ? 'active' : '') + '" data-tab="' + t.id + '">' + U.esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  function head(title, sub, tags) {
    return '<div class="sec"><h2>' + U.esc(title) + '</h2><span class="line"></span>' + (tags || []).join('') + '</div>' +
      (sub ? '<div class="tip" style="margin-bottom:12px">' + sub + '</div>' : '');
  }
  function drawerKV(title, rows, note, tag) {
    U.drawer({ title: U.esc(title), tag: tag || U.tag('业务建模 · 演示数据', 'b'), body: U.table({ head: ['项', '内容'], rows: rows, note: note || '' }) });
  }
  var DEMO = U.tag('演示数据 · 未连接真实 SAP', 'demo');

  /* ============================ 1. 数据接入与治理 ============================ */
  var DH_TABS = [{ id: 'sources', label: '数据源管理' }, { id: 'sap', label: 'SAP 连接配置' }, { id: 'objects', label: '数据对象管理' },
    { id: 'mapping', label: '字段映射' }, { id: 'jobs', label: '数据同步任务' }, { id: 'quality', label: '数据质量治理' }];
  var DH_F = { q: '' };

  function dhSources() {
    var rows = Z.datasources;
    return U.table({ head: ['编码', '数据源名称', '数据源类型', '所属系统', '连接状态', '最近同步时间', '同步方式', '数据对象'],
      rows: rows.map(function (d) { return [d.id, d.name, d.type, d.system, d.status, d.lastSync, d.mode, d.objects.join(' / ')]; }),
      rowAttr: function (r) { return 'data-ds="' + r[0] + '"'; }, clickCol: 0,
      note: '共 ' + rows.length + ' 个数据源｜点击行查看数据对象清单并可模拟重新同步' });
  }
  function dhSap() {
    return U.kpiRow([{ label: '系统', value: Z.sap.system }, { label: '环境', value: Z.sap.env, sub: '原型不使用生产环境' },
      { label: '连接方式', value: Z.sap.conn }, { label: '连接状态', value: Z.state.sap.testStatus, sub: '最近测试 ' + Z.state.sap.testAt }]) +
      U.table({ head: ['配置项', '值', '说明'], rows: [
        ['接口地址 / 连接标识', Z.sap.endpoint, '模拟标识，非真实地址'],
        ['认证方式', Z.sap.auth, '凭据由平台密钥库托管，原型不存储任何账号密码'],
        ['客户端', Z.sap.client, '沙箱客户端'],
        ['连接延迟', Z.sap.latency, '模拟值'],
        ['最大并发 / 限流', '4 个并发任务 · 每接口 60 次/分钟（模拟）', '避免影响业务系统'],
        ['增量水位', '按变更时间戳（AEDAT/UDATE）+ 上次成功时间（模拟）', '失败任务自动重试 2 次'],
        ['敏感字段', '供应价格、结算条件按角色脱敏', '与平台权限体系联动']
      ], cls: 'compact' }) +
      '<div class="actions"><span class="btn primary sm" id="sapTest">连接测试（模拟）</span>' +
      '<span class="btn ghost sm" id="sapSyncAll">全量重新同步（模拟）</span>' +
      '<span class="ev-note">' + U.esc(Z.sap.notes) + '</span></div>';
  }
  function dhObjects() { return U.table({ head: ['数据对象', '接口 / 表对象', '接入规模', '来源数据源', '同步方式', '状态', '责任方'],
    rows: Z.objects.map(function (o) { return [o.obj, o.key, o.count, o.source, o.sync, o.status, o.owner]; }),
    note: 'FCST / 生产计划仅作外部输入，不建设计划管理功能' }); }
  function dhMapping() {
    return U.table({ head: ['映射编码', '外部字段', '来源对象', '平台业务属性', '数据类型', '转换规则', '映射状态', '异常说明'],
      rows: Z.mappings.map(function (m) { return [m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7] || '—']; }),
      rowAttr: function (r) { return 'data-map="' + r[0] + '"'; }, clickCol: 0,
      note: '共 ' + Z.mappings.length + ' 条映射：有效 11 / 部分异常 3 / 未启用 1｜点击行查看详情' });
  }
  function dhJobs() {
    return U.table({ head: ['任务编码', '任务名称', '数据对象', '同步方式', '同步周期', '最近执行时间', '执行状态', '成功数量', '失败数量', '操作'],
      rows: Z.jobs.map(function (j) { return [j.id, j.name, j.obj, j.mode, j.cycle, j.last, j.status, j.ok, j.fail,
        '<span class="btn sm ghost" data-jobview="' + j.id + '">同步记录</span> <span class="btn sm primary" data-jobrun="' + j.id + '">模拟重新执行</span>']; }),
      raw: true, note: '支持查看同步记录、异常详情与模拟重新执行（原型内模拟，不触发真实作业）' });
  }
  function dhQuality() {
    var q = DH_F.q;
    var rows = Z.quality.filter(function (x) { return !q || x.cat === q; });
    var cats = Z.quality.map(function (x) { return x.cat; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    return '<div class="filters"><select id="dq-cat"><option value="">全部问题类型</option>' + cats.map(function (c) { return '<option ' + (q === c ? 'selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' +
      '<span class="ev-note">共 ' + Z.quality.length + ' 项质量问题，其中待处理 ' + Z.quality.filter(function (x) { return x.status === '待处理'; }).length + ' 项</span></div>' +
      U.table({ head: ['编码', '问题类型', '数据对象', '问题明细', '来源', '处理状态', '对后续建模/分析的影响', '操作'],
        rows: rows.map(function (x) { return [x.id, x.cat, x.obj, x.detail, x.src, x.status, x.impact,
          x.status.indexOf('已处理') >= 0 ? '—' : '<span class="btn sm ghost" data-dqfix="' + x.id + '">标记已处理</span>']; }),
        raw: true, note: '数据质量直接影响后续建模与分析的结论可信度（页面内已与画像/证据链口径对齐）' });
  }

  U.register('datahub', {
    title: '数据接入与治理', crumb: 'AI采购与供应链策略平台 · 业务建模 · 数据接入与治理',
    tabs: DH_TABS,
    render: function (p, tab) {
      tab = tab || 'sources';
      var body = tab === 'sources' ? dhSources() : tab === 'sap' ? dhSap() : tab === 'objects' ? dhObjects()
        : tab === 'mapping' ? dhMapping() : tab === 'jobs' ? dhJobs() : dhQuality();
      var kpis = U.kpiRow([
        { label: '数据源', value: Z.datasources.length, sub: '正常 ' + Z.datasources.filter(function (d) { return d.status === '正常'; }).length + ' · 预警/异常 ' + Z.datasources.filter(function (d) { return d.status !== '正常'; }).length },
        { label: '数据对象', value: Z.objects.length, sub: '含外部输入的 FCST（不建计划功能）' },
        { label: '字段映射', value: Z.mappings.length, sub: '部分异常 3 · 未启用 1' },
        { label: '同步任务', value: Z.jobs.length, sub: '成功 ' + Z.jobs.filter(function (j) { return j.status === '成功'; }).length + ' · 其他 ' + Z.jobs.filter(function (j) { return j.status !== '成功'; }).length }]);
      return head('数据接入与治理', '职责：从 SAP 及其他外部系统获取数据，整理为平台可用的统一业务数据；<b>原型为模拟连接与模拟同步</b>。', [U.tag('业务建模', 'b'), DEMO]) +
        tabs(tab, DH_TABS) + kpis + '<div style="margin-top:14px">' + body + '</div>' +
        '<div class="tbl-cap">口径：数量类指标由统一 MOCK 数据派生（材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 50 · 委外 14），与业务画像、图谱、看板保持一致。</div>';
    },
    after: function (host, p, tab) {
      tab = tab || 'sources';
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('datahub', { tab: t.dataset.tab }); }; });
      var c = U.$('#dq-cat', host); if (c) c.onchange = function () { DH_F.q = c.value; U.paintView(); };
      var t1 = U.$('#sapTest', host);
      if (t1) t1.onclick = function () { var s = Z.testSap(); U.toast('连接测试完成（模拟）：' + s.testStatus + ' · ' + s.testAt); U.paintView(); };
      var t2 = U.$('#sapSyncAll', host);
      if (t2) t2.onclick = function () { Z.datasources.forEach(function (d) { Z.syncSource(d.id); }); U.toast('已模拟触发全量重新同步：' + Z.datasources.length + ' 个数据源'); U.paintView(); };
      U.$$('tbody tr', host).forEach(function (tr) {
        if (tr.dataset.ds) tr.onclick = function () {
          var d = Z.datasources.filter(function (x) { return x.id === tr.dataset.ds; })[0];
          drawerKV('数据源 · ' + d.name, [['数据源类型', d.type], ['所属系统', d.system], ['连接状态', d.status], ['同步方式', d.mode], ['最近同步', d.lastSync], ['数据对象', d.objects.join(' / ')]],
            '「重新同步」为原型模拟，不触发真实作业', U.tag('数据源', 'b'));
        };
        if (tr.dataset.map) tr.onclick = function () {
          var m = Z.mappings.filter(function (x) { return x[0] === tr.dataset.map; })[0];
          drawerKV('字段映射 · ' + m[0], [['外部字段', m[1]], ['来源对象', m[2]], ['平台业务属性', m[3]], ['数据类型', m[4]], ['转换规则', m[5]], ['映射状态', m[6]], ['异常说明', m[7] || '—']],
            m[6] === '有效' ? '' : '异常项需业务确认后才能用于建模', U.tag(m[6], m[6] === '有效' ? 'ok' : 'warn'));
        };
      });
      U.$$('[data-jobview]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); U.drawer({ title: '同步记录 · ' + b.dataset.jobview, tag: U.tag('同步记录（演示）', 'b'), body: U.table({ head: ['执行时间', '任务', '状态', '成功', '失败', '说明'], rows: Z.jobRuns.map(function (r) { return [r[0], r[1], r[2], r[3], r[4], r[5]]; }) }) }); }; });
      U.$$('[data-jobrun]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var j = Z.runJob(b.dataset.jobrun); U.toast('已模拟重新执行 ' + j.name + '：' + j.status + '（成功 ' + j.ok + ' / 失败 ' + j.fail + '）'); U.paintView(); }; });
      U.$$('[data-dqfix]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); Z.resolveQuality(b.dataset.dqfix); U.toast('已标记该质量问题为「已处理（演示）」'); U.paintView(); }; });
    }
  });

  /* ============================ 2. 业务对象建模 ============================ */
  var BO_TABS = [{ id: 'types', label: '对象类型管理' }, { id: 'props', label: '对象属性管理' }, { id: 'sources', label: '数据来源关联' }, { id: 'validate', label: '对象建模验证' }];
  var BO_F = { sel: 'OBJ-MAT' };
  function boTypes() {
    return '<div class="grid c3">' + Z.objTypes.map(function (t) {
      return '<div class="card ' + (BO_F.sel === t.code ? 'accent' : '') + '" data-objtype="' + t.code + '" style="cursor:pointer"><h3>' + U.esc(t.name) + ' <span class="ev-note">' + U.esc(t.code) + '</span></h3>' +
        '<p class="hint">' + U.esc(t.scope) + '</p>' + U.kpiRow([{ label: '实例数量', value: t.inst }, { label: '来源', value: t.src }]) +
        '<div class="tbl-cap">用途：' + U.esc(t.used) + '</div>' +
        '<div class="tbl-cap">建模方式：' + U.esc(t.model) + '</div></div>';
    }).join('') + '</div>' + '<div class="tbl-cap">点击对象卡片可切换下方「对象属性管理」的目标对象</div>';
  }
  function boProps() {
    var t = Z.objTypes.filter(function (x) { return x.code === BO_F.sel; })[0] || Z.objTypes[0];
    var props = Z.props[t.code] || [];
    return U.kpiRow([{ label: '对象', value: t.name + '（' + t.code + '）' }, { label: '属性数', value: props.length, sub: '启用 ' + props.filter(function (p) { return p[6] === '启用'; }).length + ' · 未启用 ' + props.filter(function (p) { return p[6] !== '启用'; }).length },
      { label: '实例数量', value: t.inst }, { label: '必填属性', value: props.filter(function (p) { return p[5] === '是'; }).length }]) +
      U.table({ head: ['属性名称', '属性编码', '数据类型', '业务含义', '数据来源', '必填', '是否启用'],
        rows: props.map(function (p) { return [p[0], p[1], p[2], p[3], p[4], p[5], p[6]]; }),
        rowAttr: function (r) { return 'data-prop="' + BO_F.sel + '|' + r[1] + '"'; }, clickCol: 0,
        note: '属性定义不等于复制 SAP 表结构：这里是「平台如何认识该业务对象」的语义定义｜点击行查看数据来源关联' });
  }
  function boSources() {
    var rows = [];
    Z.objTypes.forEach(function (t) {
      (Z.props[t.code] || []).forEach(function (p) {
        rows.push([t.name, p[0], p[4], p[4].indexOf('SAP') === 0 ? 'SAP' : '外部/平台', p[4], p[6] === '启用' ? '同步更新（增量）' : '未接入']);
      });
    });
    return U.table({ head: ['对象', '属性', '来源系统 / 来源字段', '来源类型', '来源数据对象', '更新方式'],
      rows: rows, note: '共 ' + rows.length + ' 项属性来源关联（含 1 项未接入）｜用于追溯「一个业务属性的数据来自哪里」' });
  }
  function boValidate() { return '<div class="actions" style="margin-bottom:10px"><span class="btn primary sm" id="boRun">重新校验</span><span class="ev-note">校验属性完整性、来源明确性、映射有效性、重复冲突与建模符合度</span></div>' + U.table({ head: ['校验项', '结论', '结果'],
    rows: Z.validate().map(function (c) { return [c[0], c[1], U.statusTag(c[2] === 'ok' ? '正常' : '预警')]; }), raw: true,
    note: '校验不通过项不影响其他对象使用；未启用属性会在分析结论中按「依据不足」处理' }); }

  U.register('bizobj', {
    title: '业务对象建模', crumb: 'AI采购与供应链策略平台 · 业务建模 · 业务对象建模',
    tabs: BO_TABS,
    render: function (p, tab) {
      tab = tab || 'types';
      var body = tab === 'types' ? boTypes() : tab === 'props' ? boProps() : tab === 'sources' ? boSources() : boValidate();
      return head('业务对象建模', '职责：定义平台如何认识企业中的业务对象，把外部系统数据转化为<b>统一的业务对象与属性语义</b>（不是复制 SAP 表结构）。', [U.tag('业务建模', 'b'), DEMO]) +
        tabs(tab, BO_TABS) + body +
        '<div class="tbl-cap">衔接：对象定义完成后 → ① 可作为知识图谱实体（关系由「知识图谱」入口与业务画像的关系网络承接）；② 可作为 ABC+XYZ / 卡拉杰克分析对象（见「分析模型」）；③ 产品与生产能力（产品 / 工艺 / 资源 / 时间）通过 SKU 与代工厂、供应商的关联体现，不作为 SKU 固有属性。</div>';
    },
    after: function (host, p, tab) {
      tab = tab || 'types';
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('bizobj', { tab: t.dataset.tab }); }; });
      U.$$('.card[data-objtype]', host).forEach(function (c) { c.onclick = function () { BO_F.sel = c.dataset.objtype; U.go('bizobj', { tab: 'props' }); }; });
      var r = U.$('#boRun', host); if (r) r.onclick = function () { U.paintView(); U.toast('已重新校验业务对象建模（' + Z.validate().filter(function (c) { return c[2] === 'ok'; }).length + ' 项通过 / ' + Z.validate().filter(function (c) { return c[2] !== 'ok'; }).length + ' 项告警）'); };
      U.$$('tbody tr[data-prop]', host).forEach(function (tr) {
        tr.onclick = function () {
          var parts = tr.dataset.prop.split('|'), t = Z.objTypes.filter(function (x) { return x.code === parts[0]; })[0];
          var pr = (Z.props[parts[0]] || []).filter(function (x) { return x[1] === parts[1]; })[0];
          drawerKV('属性来源关联 · ' + t.name + ' / ' + pr[0], [['属性编码', pr[1]], ['数据类型', pr[2]], ['业务含义', pr[3]],
            ['来源系统 / 字段', pr[4]], ['更新方式', pr[6] === '启用' ? '随数据同步增量更新' : '未接入'],
            ['是否必填', pr[5]], ['是否启用', pr[6]]], pr[6] === '启用' ? '' : '该属性来源未接入，相关分析结论按「依据不足」处理', U.tag('对象属性', 'b'));
        };
      });
    }
  });
  /* ============================ 3. 知识图谱（治理视图，不重做图谱） ============================ */
  var KG_TABS = [{ id: 'entities', label: '实体类型' }, { id: 'relations', label: '关系类型' }, { id: 'quality', label: '图谱质量' }, { id: 'version', label: '版本与使用' }];
  function kgEntities() {
    var g = {}; B.GRAPH.nodes.forEach(function (n) { var t = n.type; g[t] = (g[t] || 0) + 1; });
    var rows = Object.keys(g).sort(function (a, b) { return g[b] - g[a]; }).map(function (t) { return [t, g[t]]; });
    return U.table({ head: ['实体类型', '节点数量'], rows: rows, note: '实体由「业务对象建模」的对象定义产生；图谱只组织实体与关系实例，不重复业务计算' }) +
      U.kpiRow([{ label: '图谱节点', value: B.GRAPH.nodes.length }, { label: '图谱关系', value: B.GRAPH.edges.length },
        { label: '实体类型', value: rows.length }, { label: '前台入口', value: '业务画像 → 关系网络', sub: '不新增独立图谱菜单' }]);
  }
  function kgRelations() {
    var byType = {}, bySrc = {}, pending = [];
    B.GRAPH.edges.forEach(function (e) {
      var fam = e.rel.replace(/[（(].*?[)）]/g, '').replace(/[×\d]+$/g, '').trim();
      byType[fam] = byType[fam] || { n: 0, src: e.srcType };
      byType[fam].n++;
      bySrc[e.srcType] = (bySrc[e.srcType] || 0) + 1;
      if (e.status !== '有效') pending.push(e);
    });
    var rows = Object.keys(byType).sort(function (a, b) { return byType[b].n - byType[a].n; }).map(function (k) { return [k, byType[k].n, byType[k].src]; });
    var sample = B.GRAPH.edges.slice(0, 3).map(function (e) { return e.from + ' → ' + e.to; });
    return U.kpiRow(Object.keys(bySrc).map(function (k) { return { label: k, value: bySrc[k], sub: '来源类型分布（演示）' }; })) +
      U.table({ head: ['关系类型（去参数化）', '关系数量', '来源类型'], rows: rows.slice(0, 14), note: '共 ' + rows.length + ' 类关系｜关系由业务数据/规则/AI 识别形成，四类来源分别标注' }) +
      '<div class="mini-h">待确认关系（不得与已确认事实混用）</div>' +
      U.table({ head: ['起点', '终点', '关系', '来源类型', '状态', '最近更新'], rows: pending.slice(0, 12).map(function (e) { return [e.from, e.to, e.rel, e.srcType, e.status, e.updatedAt]; }),
        note: '共 ' + pending.length + ' 条待确认关系（含 AI 推测关系）｜这些关系在画布中以虚线呈现' });
  }
  function kgQuality() {
    var deg = {}; B.GRAPH.nodes.forEach(function (n) { deg[n.id] = 0; });
    B.GRAPH.edges.forEach(function (e) { deg[e.from] = (deg[e.from] || 0) + 1; deg[e.to] = (deg[e.to] || 0) + 1; });
    var isolated = Object.keys(deg).filter(function (k) { return deg[k] === 0; });
    var noSrc = B.GRAPH.edges.filter(function (e) { return !e.src || !e.basis; });
    var pending = B.GRAPH.edges.filter(function (e) { return e.status !== '有效'; });
    var noSupMat = B.MATERIALS.filter(function (m) { return !m.suppliers.length; });
    var matNoSku = B.MATERIALS.filter(function (m) { return !B.SKUS.some(function (s) { return B.bomQty(s.code, m.code) > 0; }); });
    return U.table({ head: ['检查项', '结果', '说明', '状态'], rows: [
      ['孤立节点', isolated.length + ' 个', isolated.length ? isolated.slice(0, 6).join('/') + ' 未与任何对象建立关系' : '无孤立节点', isolated.length ? U.statusTag('预警') : U.statusTag('正常')],
      ['关系来源缺失', noSrc.length + ' 条', '每条关系都应具备数据来源与业务依据', noSrc.length ? U.statusTag('异常') : U.statusTag('正常')],
      ['待确认关系（含 AI 推测）', pending.length + ' 条', 'AI 推测关系需人工确认后才可作为业务事实', pending.length ? U.statusTag('待确认') : U.statusTag('正常')],
      ['材料未建立供应商关系', noSupMat.length + ' 项', noSupMat.length ? noSupMat.map(function (m) { return m.code; }).join('/') : '全部材料均有供应商关系', noSupMat.length ? U.statusTag('缺失') : U.statusTag('正常')],
      ['材料未被任何 BOM 使用', matNoSku.length + ' 项', matNoSku.length ? matNoSku.map(function (m) { return m.code; }).join('/') + '（旧款淘汰料，需人工标记停用）' : '无', matNoSku.length ? U.statusTag('已知') : U.statusTag('正常')],
      ['关系有效期过期', '0 条', '演示数据有效期至 2027-12-31（交易类关系为长期有效）', U.statusTag('正常')]
    ], raw: true, note: '图谱质量检查与「数据质量治理」联动：编码映射失败、关系缺失都会在此体现' });
  }
  function kgVersion() {
    var opts = B.SKUS.slice(0, 6).map(function (s) { return '<option value="sku|' + s.code + '">SKU ' + s.code + ' ' + s.name + '</option>'; })
      .concat(B.MATERIALS.slice(0, 8).map(function (m) { return '<option value="mat|' + m.code + '">材料 ' + m.code + ' ' + m.name + '</option>'; }))
      .concat(B.SUPPLIERS.map(function (s) { return '<option value="sup|' + s.code + '">供应商 ' + s.code + ' ' + s.name + '</option>'; })).join('');
    return U.table({ head: ['版本', '生效时间', '变更说明', '状态'], rows: [
      ['KG-V1.2', '2026-12-10 09:10', '关系补充来源类型（主数据/交易形成/规则推导/AI推测）、适用范围、有效期与更新时间', U.statusTag('当前生效')],
      ['KG-V1.1', '2026-12-02', '新增委外订单与缺料关系、库存地点关系', U.statusTag('历史')],
      ['KG-V1.0', '2026-11-20', '初版：SKU / 材料 / 供应商 / 工厂 / BOM / 采购订单实体与关系', U.statusTag('历史')]
    ], note: '后台治理能力（实体类型、关系类型、关系规则、数据来源、质量检查、有效期、版本）在本页以清单呈现；<b>前台不新增独立图谱页面，实际探索在「业务画像 → 关系网络」中完成</b>。' }) +
      '<div class="actions"><span class="ev-note">从任一对象进入其关系网络（图谱沿用上一版方案，未重做）：</span>' +
      '<select id="kg-pick" style="padding:6px 9px;border-radius:9px;border:1px solid var(--line-2)">' + opts + '</select>' +
      '<span class="btn primary sm" id="kg-open">打开关系网络</span></div>' +
      '<div class="tbl-cap">说明：知识图谱是后台业务知识基础设施，不等于前台关系图页面；业务建模中的「知识图谱」入口只负责实体/关系定义与治理视图，探索交互复用业务画像的关系网络。</div>';
  }
  U.register('kgov', {
    title: '知识图谱', crumb: 'AI采购与供应链策略平台 · 业务建模 · 知识图谱（治理视图）',
    tabs: KG_TABS,
    render: function (p, tab) {
      tab = tab || 'entities';
      var body = tab === 'entities' ? kgEntities() : tab === 'relations' ? kgRelations() : tab === 'quality' ? kgQuality() : kgVersion();
      return head('知识图谱', '本页只做<b>实体 / 关系定义与治理视图</b>与质量检查；图谱的探索交互沿用上一版方案（业务画像 →「关系网络」标签页），<b>不重复设计、不重建</b>。', [U.tag('业务建模', 'b'), DEMO]) +
        tabs(tab, KG_TABS) + body;
    },
    after: function (host, p, tab) {
      tab = tab || 'entities';
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('kgov', { tab: t.dataset.tab }); }; });
      var b = U.$('#kg-open', host);
      if (b) b.onclick = function () {
        var v = U.$('#kg-pick', host).value.split('|');
        U.openProfile(v[0], v[1]);
        setTimeout(function () {
          var t = U.$$('#drawerBody [data-dtab]').filter(function (x) { return x.dataset.dtab === 'graph'; })[0];
          if (t) { t.click(); U.toast('已切换到该对象的「关系网络」（图谱沿用上一版方案）'); }
        }, 260);
      };
    }
  });

  /* ============================ 4. 分析模型 ============================ */
  var AN_TABS = [{ id: 'catalog', label: '模型目录' }, { id: 'config', label: '模型配置' }, { id: 'test', label: '测试与验证' }, { id: 'publish', label: '发布与版本' }, { id: 'run', label: '模型运行' }];
  var AN_F = { cumA: 80, cumB: 95, xMax: 0.25, yMax: 0.5, split: 50, w: {}, last: null, note: '' };
  (function initAN() { var c = global.MODELS ? global.MODELS.config() : null; if (c) { AN_F.cumA = c.cumA; AN_F.cumB = c.cumB; AN_F.xMax = c.xMax; AN_F.yMax = c.yMax; AN_F.split = c.split; } })();
  var W_KEYS = ['材料采购金额占比', '替代料可用性与认证', '采购提前期', '供应商集中度', '关键材料供应风险', '供应商依赖程度'];
  function anCatalog() {
    var cat = Z.catalog();
    return '<div class="actions" style="margin-bottom:10px"><span class="btn primary sm" id="an-run-all">运行全部已发布模型</span>' +
      '<span class="ev-note">模型结果由统一 MOCK 数据实时计算；运行结果进入三类画像的「价值分类与采购组合定位」</span></div>' +
      U.table({ head: ['模型编码', '模型名称', '阶段', '适用对象', '模型说明', '当前版本', '模型状态', '最近运行时间', '最近运行结果'],
        rows: cat.map(function (m) { return [m.id, m.name, m.stage, m.obj, m.desc, m.version, m.status, m.last, m.result]; }),
        rowAttr: function (r) { return 'data-mi="' + r[0] + '"'; }, clickCol: 0,
        note: '共 ' + cat.length + ' 个模型：SKU / 材料 各 3 个（ABC · XYZ · 卡拉杰克），供应商 2 个（ABC · 卡拉杰克，不做 XYZ）' });
  }
  function anConfig() {
    return '<div class="grid c2">' +
      '<div class="card accent"><h3>ABC 模型配置（按对象区分口径）</h3>' +
      U.table({ head: ['分析对象', '价值口径', '统计周期', '统计范围'], rows: [
        ['SKU', '销售收入（年需求 × 成品单价）等可配置价值口径', '近 12 个月', '企业整体'],
        ['材料', '统计期消耗金额 = 消耗数量 × 当月单价', '近 12 个月', '企业整体'],
        ['供应商', '采购金额贡献（OEM 取代工金额）', '近 12 个月', '企业整体']
      ], cls: 'compact' }) +
      '<div class="filters" style="margin-top:10px"><label class="ob-k">A 类阈值(%)</label><input id="an-cumA" type="number" value="' + AN_F.cumA + '" style="width:90px">' +
      '<label class="ob-k">B 类阈值(%)</label><input id="an-cumB" type="number" value="' + AN_F.cumB + '" style="width:90px">' +
      '<span class="ev-note">累计贡献 ≤ A 阈值判 A；≤ B 阈值判 B；其余 C（阈值可配置，不写死）</span></div></div>' +
      '<div class="card"><h3>XYZ 模型配置（仅 SKU 与材料）</h3>' +
      '<div class="tbl-cap">CV = 需求标准差 / 需求平均值；X 稳定 / Y 中等波动 / Z 高波动或间歇性需求</div>' +
      U.table({ head: ['配置项', '取值', '说明'], rows: [
        ['需求统计周期', '材料：近 24 个月月度消耗；SKU：近 12 周需求', '可配置'],
        ['需求数据来源', '采购台账实际消耗 / 外部 FCST 与 OEM 确认', '外部输入仅作分析'],
        ['X 阈值（CV <）', String(AN_F.xMax), '可配置'],
        ['Y 阈值（CV <）', String(AN_F.yMax), '可配置'],
        ['零需求期间处理', '≥3 期降为 Y；≥6 期判 Z', '不因均值小而误判稳定'],
        ['间歇性需求处理', '零需求与尖峰单独标注', '保留业务解释'],
        ['异常值处理', '> 均值 + 2σ 单独标注，不单独判 Z', '避免一次性补单改变分类']
      ], cls: 'compact' }) +
      '<div class="filters" style="margin-top:10px"><label class="ob-k">X 阈值</label><input id="an-xMax" type="number" step="0.05" value="' + AN_F.xMax + '" style="width:90px">' +
      '<label class="ob-k">Y 阈值</label><input id="an-yMax" type="number" step="0.05" value="' + AN_F.yMax + '" style="width:90px"></div></div></div>' +
      '<div class="card" style="margin-top:14px"><h3>卡拉杰克模型配置</h3>' +
      U.table({ head: ['对象', '利润影响维度因素', '供应风险维度因素'], rows: [
        ['材料', '采购金额占比 / 成品成本占比 / 关联 SKU 重要度 / 缺料影响', '供应商数量 / 集中度 / LT / LT 波动 / 单源 / 替代料与认证 / 产能与外部风险'],
        ['SKU', '销售收入 / 利润贡献 / 关键材料成本占比 / 缺货影响 / 重点市场', '关键材料风险 / 单源程度 / LT / 替代难度 / 代工产能 / 委外交付波动'],
        ['供应商', '采购金额贡献 / 所供材料价值 / 关键 SKU 数 / 替换影响', '依赖程度 / 可替代性 / 财务风险 / 产能余量 / 交付及时率 / 质量 / 地域（OEM 另加委外履约）']
      ], cls: 'compact' }) +
      '<div class="tbl-cap">四象限：战略型（高利润影响 + 高供应风险）· 杠杆型（高 + 低）· 瓶颈型（低 + 高）· 常规型（低 + 低）｜<b>卡拉杰克不由 ABC+XYZ 标签机械映射，必须独立评价两个维度</b></div>' +
      '<div class="filters" style="margin-top:8px"><label class="ob-k">高低分界值</label><input id="an-split" type="number" value="' + AN_F.split + '" style="width:90px">' +
      '<span class="ev-note">≥ 分界值判为高</span></div>' +
      '<div class="mini-h">因素权重倍率（1 = 采用默认权重；调整后重新试运行可比较结果变化）</div>' +
      '<div class="filters">' + W_KEYS.map(function (k) {
        return '<label class="ob-k">' + U.esc(k) + '</label><input type="number" step="0.5" min="0" value="' + (AN_F.w[k] || 1) + '" data-w="' + U.esc(k) + '" style="width:74px">';
      }).join('') + '</div>' +
      '<div class="actions"><span class="btn primary sm" id="an-test">试运行（比较结果变化）</span><span class="btn ghost sm" id="an-reset">恢复默认参数</span>' +
      '<span class="btn ghost sm" id="an-publish2">发布为正式版本</span></div></div>';
  }
  function anTest() {
    if (!AN_F.last) return '<div class="tip">尚未试运行：请在「模型配置」中调整参数后点击「试运行」，这里会显示试运行前后的对比（<b>试运行结果不会覆盖正式分类</b>）。</div>';
    var r = AN_F.last, cnt = function (o) { return ['A', 'B', 'C', 'X', 'Y', 'Z', '战略型', '杠杆型', '瓶颈型', '常规型'].filter(function (k) { return o[k]; }).map(function (k) { return k + ' ' + o[k]; }).join(' · '); };
    return '<div class="tip">本次试运行参数：' + U.esc(JSON.stringify(r.cfg)) + '｜运行时间 ' + U.esc(r.at) + '｜<b>结果未发布，未覆盖正式分类</b></div>' +
      U.kpiRow([{ label: '发生变化的对象', value: r.changes.length, sub: '共 83 个对象' },
        { label: 'SKU 分类（前 → 后）', value: cnt(r.before) + ' → ' + cnt(r.after) },
        { label: '材料分类（前 → 后）', value: cnt(r.beforeMat) + ' → ' + cnt(r.afterMat) },
        { label: '供应商分类（前 → 后）', value: cnt(r.beforeSup) + ' → ' + cnt(r.afterSup) }]) +
      U.table({ head: ['对象类型', '编码', '名称', '变化'], rows: r.changes.slice(0, 14).map(function (c) { return [{ sku: 'SKU', mat: '材料', sup: '供应商' }[c.kind], c.id, c.name, c.moved]; }),
        note: '共 ' + r.changes.length + ' 个对象发生变化' + (r.changes.length > 14 ? '（此处显示前 14 个）' : '') + '｜边界对象：得分接近分界值的对象最易随参数变化而移动' });
  }
  function anPublish() {
    return U.table({ head: ['模型版本', '生效时间', '生效范围', '版本说明', '状态', '操作'], rows: Z.versions.map(function (v) {
      return [v.v, v.at, v.scope, v.note, v.status, v.status.indexOf('当前生效') >= 0 ? '—' : '<span class="btn sm ghost" data-rollback="' + v.v + '">回滚到该版本</span>'];
    }), raw: true, note: '已发布模型作为正式运行依据；模型调整不覆盖历史分类结果，历史结果保留对应模型版本与运行时间' }) +
      '<div class="filters"><input id="an-note" placeholder="版本说明（例如：卡拉杰克替代料权重 12% → 18%）" style="flex:1;min-width:260px" value="' + U.esc(AN_F.note) + '">' +
      '<span class="btn primary sm" id="an-publish">发布新版本</span><span class="ev-note">发布前建议先在「测试与验证」试运行</span></div>';
  }
  function anRun() {
    return '<div class="actions" style="margin-bottom:10px"><span class="btn primary sm" id="an-run">按正式版本运行</span>' +
      '<span class="ev-note">运行时使用：正式模型版本 + 当前数据范围；结果写入三类画像</span></div>' +
      U.table({ head: ['运行时间', '模型 / 范围', '模型版本', '数据范围', '运行状态', '成功对象', '失败对象', '结果生成情况'], rows: Z.runs.map(function (r) { return [r.at, r.model, r.version, r.scope, r.status, r.ok, r.fail, r.note]; }),
        note: '数据截止时间：2026-12-10 06:35（库存快照口径）｜运行结果可追溯到模型版本、运行记录与数据依据' });
  }
  U.register('analytics', {
    title: '分析模型', crumb: 'AI采购与供应链策略平台 · 业务建模 · 分析模型',
    tabs: AN_TABS,
    render: function (p, tab) {
      tab = tab || 'catalog';
      var body = tab === 'catalog' ? anCatalog() : tab === 'config' ? anConfig() : tab === 'test' ? anTest() : tab === 'publish' ? anPublish() : anRun();
      return head('分析模型', '职责：定义、配置、<b>测试</b>、发布与运行分析模型；必须体现模型从构建到运行的完整过程（不是只展示分类结果）。', [U.tag('业务建模', 'b'), DEMO]) +
        tabs(tab, AN_TABS) + body +
        '<div class="tbl-cap">与其他模块的分工：业务建模负责定义（数据 / 对象 / 关系 / 模型）；业务画像展示对象属性、指标、分类与风险；策略管理据此制定与审批策略；备料与执行落实采购动作；经营看板展示经营与执行表现。</div>';
    },
    after: function (host, p, tab) {
      tab = tab || 'catalog';
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('analytics', { tab: t.dataset.tab }); }; });
      var bind = function (id, key, num) { var el = U.$(id, host); if (!el) return; el.onchange = function () { AN_F[key] = num ? parseFloat(el.value) : el.value; }; el.oninput = el.onchange; };
      bind('#an-cumA', 'cumA', 1); bind('#an-cumB', 'cumB', 1); bind('#an-xMax', 'xMax', 1); bind('#an-yMax', 'yMax', 1); bind('#an-split', 'split', 1); bind('#an-note', 'note', 0);
      U.$$('input[data-w]', host).forEach(function (el) { el.onchange = el.oninput = function () { AN_F.w[el.dataset.w] = parseFloat(el.value) || 1; }; });
      var runAll = U.$('#an-run-all', host);
      if (runAll) runAll.onclick = function () { var c = global.MODELS.config(); Z.runModel(c); U.toast('已运行全部已发布模型：结果已写入三类画像（演示）'); U.go('analytics', { tab: 'test' }); };
      var test = U.$('#an-test', host);
      if (test) test.onclick = function () {
        if (AN_F.cumA >= AN_F.cumB) { U.toast('A 类阈值必须小于 B 类阈值'); return; }
        AN_F.last = Z.runModel({ cumA: AN_F.cumA, cumB: AN_F.cumB, xMax: AN_F.xMax, yMax: AN_F.yMax, split: AN_F.split, W_OVERRIDE: AN_F.w });
        U.toast('试运行完成：' + AN_F.last.changes.length + ' 个对象的分类/评分发生变化（未发布）');
        U.go('analytics', { tab: 'test' });
      };
      var reset = U.$('#an-reset', host);
      if (reset) reset.onclick = function () { AN_F.cumA = 80; AN_F.cumB = 95; AN_F.xMax = 0.25; AN_F.yMax = 0.5; AN_F.split = 50; AN_F.w = {}; global.MODELS.setConfig({ cumA: 80, cumB: 95, xMax: 0.25, yMax: 0.5, split: 50, resetWeights: true }); U.toast('已恢复默认模型参数'); U.paintView(); };
      var pub = U.$('#an-publish', host); var pub2 = U.$('#an-publish2', host);
      var doPub = function () { var v = Z.publish(AN_F.note); U.toast('已发布新版本 ' + v + '（原型模拟，不写入真实系统）'); U.go('analytics', { tab: 'publish' }); };
      if (pub) pub.onclick = doPub; if (pub2) pub2.onclick = doPub;
      U.$$('[data-rollback]', host).forEach(function (b) { b.onclick = function () { Z.rollback(b.dataset.rollback); U.toast('已回滚到 ' + b.dataset.rollback + '（原型模拟）'); U.paintView(); }; });
      var run = U.$('#an-run', host);
      if (run) run.onclick = function () {
        var v = (Z.versions.filter(function (x) { return x.status.indexOf('当前生效') >= 0; })[0] || { v: '—' }).v;
        Z.runs.unshift({ at: Z.now(), model: 'MD-01…MD-08（按正式版本）', version: v, scope: 'SKU 21 · 材料 50 · 供应商 12', status: '成功', ok: 83, fail: 0, note: '由用户在「模型运行」中触发；结果进入三类画像' });
        U.toast('已按正式版本 ' + v + ' 运行完成（演示）'); U.paintView();
      };
    }
  });
})(window);
