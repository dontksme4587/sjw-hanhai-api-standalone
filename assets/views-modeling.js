/* ============================================================================
 * v0.3 新增：业务建模（一级菜单，四个二级入口）
 *   数据接入与治理 / 业务对象建模 / 知识图谱（仅入口与治理视图，不重做图谱）/ 分析模型
 * ⚠ 全部为演示数据与模拟交互；不连接真实 SAP，不写入真实凭据。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK, Z = global.BIZ, ENG = global.ENG;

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
    { id: 'mapping', label: '字段映射' }, { id: 'quality', label: '数据质量治理' }];
  var DE_PTR = '<div class="tip" style="margin-bottom:10px">本模块只做<b>数据接入前的基础配置与质量治理</b>；<b>数据同步任务已独立到「三引擎 → 数据引擎」</b>（JOB 列表、排程、监控、终止、日志、失败重试、数据版本）。' +
    '<div class="actions" style="margin-top:8px"><span class="btn primary sm" data-heavy="1">前往 数据引擎 →</span></div></div>';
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
        : tab === 'mapping' ? dhMapping() : dhQuality();
      var kpis = U.kpiRow([
        { label: '数据源', value: Z.datasources.length, sub: '正常 ' + Z.datasources.filter(function (d) { return d.status === '正常'; }).length + ' · 预警/异常 ' + Z.datasources.filter(function (d) { return d.status !== '正常'; }).length },
        { label: '数据对象', value: Z.objects.length, sub: '含外部输入的 FCST（不建计划功能）' },
        { label: '字段映射', value: Z.mappings.length, sub: '部分异常 3 · 未启用 1' },
        { label: '数据引擎 JOB', value: ENG.dataJobs().length, sub: '已迁至数据引擎 · 失败 ' + ENG.dataJobs().filter(function (j) { return j.status === '失败'; }).length }]);
      return head('数据接入与治理', '职责：数据接入前的基础配置、数据源管理与<b>数据质量治理闭环</b>（问题发现 → 治理事项 → 人工处理 → 结果复核）；<b>原型为模拟连接</b>。', [U.tag('业务建模', 'b'), DEMO]) +
        DE_PTR + tabs(tab, DH_TABS) + kpis + '<div style="margin-top:14px">' + body + '</div>' +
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
      U.$$('[data-heavy]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); U.go('dataengine', { tab: 'jobs' }); }; });
      U.$$('[data-dqfix]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); Z.resolveQuality(b.dataset.dqfix); U.toast('已标记该质量问题为「已处理（演示）」'); U.paintView(); }; });
    }
  });

  /* ============================ 2. 业务对象建模 ============================ */
  var BO_TABS = [{ id: 'types', label: '对象类型管理' }, { id: 'props', label: '对象属性管理' }, { id: 'sources', label: '数据来源关联' },
    { id: 'rel', label: '对象关系定义' }, { id: 'validate', label: '建模验证' }, { id: 'build', label: '实际建模' }];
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
  function boRel() {
    var rs = ENG.relStats();
    var inst = [];
    rs.forEach(function (r) { ENG.relInstances(r.id, 3).forEach(function (e) { inst.push([r.id + ' ' + r.name, e.from, e.rel, e.to, e.srcType, e.status, e.basis || e.src]); }); });
    return '<div class="tip" style="margin-bottom:10px">必须区分 <b>关系定义</b>（建模阶段维护：允许存在什么样的关系）与 <b>关系实例</b>（现实业务数据中实际存在的关系）。' +
      '关系定义在<b>业务建模</b>阶段维护；关系实例由<b>实际建模</b>与数据接入形成；知识图谱引擎负责把真实关系实例组织为可查询的图谱。</div>' +
      U.table({ head: ['关系定义', '起点 → 终点', '方向', '适用范围', '关系属性', '约束', '图谱实际实例', '来源类型', '操作'],
        rows: rs.map(function (r) {
          return [r.id + ' ' + r.name, r.from + ' → ' + r.to, r.dir, r.scope, r.props, r.constraint, r.graph,
            r.srcKind, '<span class="btn sm ghost" data-brelrun="' + r.id + '">实例明细</span>'];
        }), raw: true,
        note: '共 ' + rs.length + ' 条关系定义｜实例数以图谱实际边数为准；不一致处见「知识图谱引擎 → 关系定义与实例」' }) +
      '<div class="mini-h">关系实例抽样（每类前 3 条）</div>' +
      U.table({ head: ['关系定义', '起点', '关系', '终点', '来源类型', '状态', '业务依据'], rows: inst,
        note: '关系实例带来源类型、适用范围、有效期、状态与业务依据；AI 推测关系标「待确认」，不得与已确认事实混用' });
  }
  function boBuild() {
    var cur = ENG.bmState(), runs = ENG.bmRuns();
    var curRun = runs.filter(function (r) { return r.current; })[0] || {};
    var fail = runs.filter(function (r) { return r.status === '失败'; });
    return U.kpiRow([{ label: '当前有效模型', value: cur.current, sub: '基于数据版本 ' + (curRun.dataVer || '—') + '（数据截止 ' + (curRun.deadline || '—') + '）' },
      { label: '触发方式', value: cur.schedule, sub: '支持后台定时执行与手动触发' },
      { label: '建模历史', value: runs.length + ' 次', sub: '成功 ' + runs.filter(function (r) { return r.status === '成功'; }).length + ' · 失败 ' + fail.length },
      { label: '最近一次失败', value: fail.length ? fail[0].at : '无', sub: fail.length ? '未覆盖上一次有效模型' : '—' }]) +
      '<div class="actions" style="margin-bottom:10px"><span class="btn primary sm" data-bmbuild="1">手动执行建模</span>' +
      '<span class="ev-note">实际建模：按已定义对象与关系执行建模，形成实际业务对象数据与关系实例，并记录建模时间 / 对象范围 / 数据来源 / 数据版本 / 数据截止时间</span></div>' +
      U.table({ head: ['建模时间', '触发方式', '对象范围', '关系实例', '数据来源', '数据版本', '数据截止', '状态', '操作'],
        rows: runs.map(function (r, i) {
          return [r.at, r.mode, r.objs, r.rels, r.source, r.dataVer, r.deadline, r.status === '成功' ? U.statusTag(r.current ? '正常' : '已完成') : U.statusTag('失败'),
            '<span class="btn sm ghost" data-bmrun="' + i + '">详情</span>'];
        }), raw: true,
        note: '⚠ <b>建模验证通过 ≠ 已完成实际建模</b>；定时重建失败时不得直接覆盖上一次有效模型，历史建模记录全部保留' });
  }
  function boValidate() {
    var c = ENG.bmChecks();
    return '<div class="actions" style="margin-bottom:10px"><span class="btn primary sm" id="boRun">重新校验</span>' +
      '<span class="btn ghost sm" data-gobuild="1">前往「实际建模」→</span>' +
      '<span class="ev-note">校验：启用属性 / 数据来源关联 / 源数据接入 / 实际数据获取 / 关系定义必要条件 / 影响建模的缺失项</span></div>' +
      U.table({ head: ['校验项', '结论', '状态', '定位 / 处理'], rows: c.map(function (x) { return [x.item, x.result, U.statusTag(x.state), x.locate]; }), raw: true,
        note: '通过 ' + c.filter(function (x) { return x.state === '通过'; }).length + ' 项 · 告警 ' + c.filter(function (x) { return x.state === '警告' || x.state === '预警'; }).length + ' 项 · 待处理 ' + c.filter(function (x) { return x.state === '待处理'; }).length + ' 项｜<b>验证通过不代表已完成实际建模</b>，两者状态必须分开（见「实际建模」）' }) +
      '<div class="mini-h">既有数据 / 对象校验（业务建模口径）</div>' +
      U.table({ head: ['校验项', '结论', '结果'], rows: Z.validate().map(function (x) { return [x[0], x[1], U.statusTag(x[2] === 'ok' ? '正常' : '预警')]; }), raw: true,
        note: '校验不通过项不影响其他对象使用；未启用属性会在分析结论中按「依据不足」处理' });
  }

  U.register('bizobj', {
    title: '业务对象建模', crumb: 'AI采购与供应链策略平台 · 业务建模 · 业务对象建模',
    tabs: BO_TABS,
    render: function (p, tab) {
      tab = tab || 'types';
      var body = tab === 'types' ? boTypes() : tab === 'props' ? boProps() : tab === 'sources' ? boSources()
        : tab === 'rel' ? boRel() : tab === 'validate' ? boValidate() : boBuild();
      return head('业务对象建模', '职责：定义平台如何认识企业中的业务对象——对象类型 / 属性 / 数据来源 / <b>对象关系定义</b> / 建模验证 / <b>实际建模</b>。', [U.tag('业务建模', 'b'), DEMO]) +
        tabs(tab, BO_TABS) + body +
        '<div class="tbl-cap">衔接：对象与关系定义完成后 → ① 实际建模形成对象实例与<b>关系实例</b>；② 知识图谱引擎把对象、关系、指标组织成图谱；③ 分析模型必须<b>通过图谱</b>获取对象、指标与关系后再分析（见「分析与策略 → 分析模型」）。材料是统一的对象类型，原材料 / 组件 / 替代料不作为互斥类型，而由属性与关系（BOM / 替代）表达。</div>';
    },
    after: function (host, p, tab) {
      tab = tab || 'types';
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('bizobj', { tab: t.dataset.tab }); }; });
      U.$$('.card[data-objtype]', host).forEach(function (c) { c.onclick = function () { BO_F.sel = c.dataset.objtype; U.go('bizobj', { tab: 'props' }); }; });
      var r = U.$('#boRun', host); if (r) r.onclick = function () { U.paintView(); U.toast('已重新校验业务对象建模（' + Z.validate().filter(function (c) { return c[2] === 'ok'; }).length + ' 项通过 / ' + Z.validate().filter(function (c) { return c[2] !== 'ok'; }).length + ' 项告警）'); };
      U.$$('[data-bmbuild]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var r = ENG.runBuild('手动');
          U.toast(r.err ? ('实际建模失败：' + r.err) : ('实际建模成功 → 当前有效模型 ' + r.ok + '（基于 ' + ENG.dataLive() + '）'));
          U.paintView();
        };
      });
      U.$$('[data-gobuild]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); U.go('bizobj', { tab: 'build' }); }; });
      U.$$('[data-bmrun]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var r = ENG.bmRuns()[parseInt(b.dataset.bmrun, 10)];
          drawerKV('建模记录 · ' + r.at, [['触发方式', r.mode], ['对象范围', r.objs], ['关系实例', r.rels], ['数据来源', r.source],
            ['数据版本', r.dataVer], ['数据截止时间', r.deadline], ['状态', r.status], ['失败原因', r.err || '—']],
            r.status === '失败' ? '建模失败不覆盖上一次有效模型（' + ENG.bmState().current + '）' : (r.current ? '当前有效模型' : '历史建模记录'), U.tag(r.status, r.status === '成功' ? 'ok' : 'bad'));
        };
      });
      U.$$('[data-brelrun]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var rs = ENG.relStats().filter(function (x) { return x.id === b.dataset.brelrun; })[0];
          var inst = ENG.relInstances(rs.id, 20);
          U.drawer({ title: U.esc('关系实例 · ' + rs.id + ' ' + rs.name), tag: U.tag('关系实例', 'b'),
            body: U.table({ head: ['起点', '终点', '关系', '来源类型', '有效期', '状态', '业务依据'], rows: inst.map(function (x) { return [x.from, x.to, x.rel, x.srcType, x.validFrom + ' ~ ' + (x.validTo || '长期'), x.status, x.basis || x.src]; }),
              note: rs.constraint + '｜定义预期 ' + rs.expect + ' 条 · 图谱实际 ' + rs.graph + ' 条' }) });
        };
      });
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
  /* ---- 3. 知识图谱：已收敛为「三引擎 → 知识图谱引擎」(views-engines.js)，此处不再单独保留重复入口 ---- */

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
