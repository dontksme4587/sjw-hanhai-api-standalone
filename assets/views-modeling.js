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
  /* v0.12：页面顶部 = 标题 + 一句话 + 主操作 + 「页面说明」入口；长说明收进抽屉（不在首屏铺开） */
  function head(title, brief, tags, longNote) {
    return U.pageHead({ title: title, brief: brief || '', tags: tags || [], longNote: longNote || '', moreId: 'ph-' + title });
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
      var dsAbn = Z.datasources.filter(function (d) { return d.status !== '正常'; }).length;
      var jobFail = ENG.dataJobs().filter(function (j) { return j.status === '失败'; }).length;
      var qOpen = Z.quality.filter(function (x) { return x.status === '待处理'; }).length;
      var stats = U.statBar([
        { label: '数据源', value: Z.datasources.length, sub: '异常 ' + dsAbn, tone: dsAbn ? 'warn' : '' },
        { label: '数据对象', value: Z.objects.length, sub: '含外部输入 FCST' },
        { label: '字段映射', value: Z.mappings.length, sub: '异常 3 · 未启用 1' },
        { label: '数据引擎 JOB', value: ENG.dataJobs().length, sub: '失败 ' + jobFail, tone: jobFail ? 'bad' : '' },
        { label: '待处理质量问题', value: qOpen, tone: qOpen ? 'warn' : 'ok' }]);
      return head('数据接入与治理', '数据是否可用、有哪些异常、需要处理什么——异常可就地查看受影响对象。', [U.tag('业务建模', 'b'), DEMO],
        '职责：数据接入前的基础配置、数据源管理与<b>数据质量治理闭环</b>（问题发现 → 治理事项 → 人工处理 → 结果复核）；<b>原型为模拟连接</b>，不触发真实作业。<br><br>' +
        '<b>信息分层</b>：首屏只保留接入健康、异常与待处理事项；数据源技术配置（连接标识 / 认证 / 限流 / 增量水位）、字段映射明细、质量规则按需展开或进入详情。<br><br>' +
        '<b>任务分工</b>：本模块只做接入前配置与质量治理；<b>数据同步任务已独立到「三引擎 → 数据引擎」</b>（JOB 列表、排程、监控、终止、日志、失败重试、数据版本）。<br><br>' +
        '<b>口径</b>：数量类指标由统一 MOCK 数据派生（材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 50 · 委外 14），与业务画像、图谱、看板保持一致。') +
        U.chain({ kind: 'rel', title: '数据实际流经的环节（真实依赖，不是强制流程）', nodes: [
          { t: '数据源', s: Z.datasources.length + ' 个', ico: '⛁', to: { view: 'datahub', tab: 'sources' } },
          { t: '数据对象', s: Z.objects.length + ' 个', ico: '▤' },
          { t: '字段映射', s: Z.mappings.length + ' 条', ico: '⇄', to: { view: 'datahub', tab: 'mapping' } },
          { t: '数据质量', s: qOpen + ' 项待处理', ico: '⚠', tone: qOpen ? 'warn' : '', to: { view: 'datahub', tab: 'quality' } },
          { t: '业务对象', s: '可用性', ico: '◇', to: { view: 'bizobj', tab: 'types' } },
          { t: '数据引擎', s: '取数与版本', ico: '▲', to: { view: 'dataengine', tab: 'jobs' } }
        ], note: '仅表达这些内容之间已存在的依赖；<b>未把可选操作画成必经步骤</b>。' }) +
        tabs(tab, DH_TABS) + stats + '<div style="margin-top:14px">' + body + '</div>' +
        U.noteList([
          '数量类指标由统一 MOCK 数据派生（材料 50 · SKU 21 · 供应商 12 · 工厂 4 · PO 50 · 委外 14），与业务画像、图谱、看板保持一致。',
          '数据同步任务已独立到「三引擎 → 数据引擎」（JOB 列表、排程、监控、终止、日志、失败重试、数据版本）。',
          '字段映射共 ' + Z.mappings.length + ' 条：有效 11 / 部分异常 3 / 未启用 1；异常项需业务确认后才能用于建模。',
          '质量问题共 ' + Z.quality.length + ' 项，其中待处理 ' + qOpen + ' 项；与「数据质量治理」页签计数一致。'
        ], { id: 'nt-datahub', brief: '口径与说明：数量派生 / 任务分工 / 映射与质量计数' });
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
  /* ---- v0.11：对象管理 = 平台标准对象库 + 我的业务对象（含自定义分组） ---- */
  var BO_F = { sel: 'OBJ-MAT', sub: 'std', dom: '', q: '', ttype: '', group: 'ALL' };
  var BO_HOOKED = false;
  function ot() { return global.OBJTPL; }
  function subTab(cur) {
    var list = [{ id: 'std', label: '标准对象库' }, { id: 'mine', label: '我的业务对象' }];
    return '<div class="tabs" style="margin:0">' + list.map(function (t) {
      return '<span class="tab ' + (t.id === cur ? 'active' : '') + '" data-bohub="sub" data-sub="' + t.id + '">' + U.esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  function boHub() {
    var T = ot(); if (!T) return '<div class="tip">模板库未加载（assets/object-templates.js）。</div>';
    var st = T.stat(), sub = BO_F.sub || 'std';
    var kpis = U.statBar([
      { label: '平台标准模板', value: st.tplTotal, sub: '实体 ' + st.tplByType['核心业务实体'] + ' / 结构 ' + st.tplByType['业务结构与关系'] + ' / 事务 ' + st.tplByType['业务事务'] + ' / 计划 ' + st.tplByType['业务计划'] },
      { label: '企业已启用对象', value: st.enabled, sub: '未启用 ' + st.notEnabled + ' 个模板' },
      { label: '企业自定义分组', value: st.groups, sub: '未分组 ' + st.ungrouped + ' 个' },
      { label: '待升级模板', value: st.newVersion, tone: st.newVersion ? 'warn' : 'ok', sub: st.newVersion ? '不自动覆盖' : '均最新' }]);
    return head('业务对象管理', '选择企业要管理的业务对象并组织分组；模板启用后仍需数据映射与实际建模。', [U.tag('业务建模', 'b'), DEMO],
      '选择企业需要管理的业务对象，建立统一业务语义。<br><b>平台模板 ≠ 企业对象</b>：启用模板只生成「未映射」的企业对象，实例要由数据映射与实际建模形成。<br>' +
      '<b>对象分组 ≠ 业务分类</b>：分组只影响目录组织方式；材料分类 / 供应商分类（实例分类）与分析模型标签（ABC / XYZ / 卡拉杰克）不在本页维护。') +
      '<div class="actions" style="margin-bottom:10px">' + subTab(sub) + '<span style="flex:1"></span>' +
      '<span class="btn ghost sm" data-bohub="reset">恢复初始演示态</span>' +
      '<span class="ev-note">操作会写入浏览器本地存储（localStorage），刷新后保留；可随时恢复。</span></div>' +
      kpis + '<div style="margin-top:14px">' + (sub === 'std' ? boStdLib() : boMyObjs()) + '</div>' +
      '<div class="tbl-cap">建模状态口径：未映射 / 映射中 / 待建模 / 已建模 / 数据异常 / 依赖未满足（依赖未满足由「依赖对象是否已启用」动态判定）｜对象分类（材料分类、供应商分类）与分析模型标签（ABC / XYZ / 卡拉杰克）<b>不在本次对象管理中维护</b>。</div>';
  }
  function chip(v, label, n) {
    return '<span data-bohub="ttype" data-ttype="' + U.esc(v) + '" class="tag ' + (BO_F.ttype === v ? 'b' : '') + '" style="cursor:pointer">' + U.esc(label) + ' ' + n + '</span>';
  }
  function domItem(v, label, n) {
    return '<div data-bohub="dom" data-dom="' + U.esc(v) + '" style="cursor:pointer;padding:7px 10px;border-radius:8px;margin-bottom:3px;display:flex;justify-content:space-between;font-size:13px;' +
      (BO_F.dom === v ? 'background:#eef3ff;color:#2558c9;font-weight:600' : 'color:#42506a') + '"><span>' + U.esc(label) + '</span><span style="color:#8b96a9;font-family:monospace">' + n + '</span></div>';
  }
  function boStdLib() {
    var T = ot();
    var dom = BO_F.dom, q = BO_F.q, tt = BO_F.ttype;
    var list = T.templates().filter(function (t) {
      if (dom && t.domain !== dom) return false;
      if (tt && t.type !== tt) return false;
      if (q) { var s = (t.name + t.code + t.def + t.scene + t.domain).toLowerCase(); if (s.indexOf(q.toLowerCase()) < 0) return false; }
      return true;
    });
    var dc = T.domainCounts();
    var total0 = T.templates().length;
    var left = '<div style="width:186px;flex:0 0 186px"><div class="ev-note" style="margin-bottom:6px">业务领域</div>' +
      domItem('', '全部领域', total0) + T.domains.map(function (d) { return domItem(d, d, dc[d]); }).join('') + '</div>';
    var chips = '<div class="filters" style="flex-wrap:wrap">' +
      '<input id="bo-q" placeholder="搜索对象名称、编码或业务含义" style="flex:1;min-width:240px" value="' + U.esc(q) + '">' +
      chip('', '全部', total0) + T.types.map(function (x) { return chip(x, x, T.typeCounts()[x]); }).join('') + '</div>';
    var rows = list.map(function (t) {
      var en = T.isEnabled(t.code), miss = T.depsMissing(t.code);
      return [
        '<span data-bohub="detail" data-tpl="' + t.code + '" style="cursor:pointer;color:#2558c9;font-weight:600">' + U.esc(t.name) + '</span>' + (t.notes ? ' ' + U.tag('结构关系', 'warn') : ''),
        U.esc(t.code), U.esc(t.type), U.esc(t.domain), t.attrs.length, t.relations.length, 'v' + t.version,
        en ? U.statusTag(T.objStatus(t.objCode)) : U.tag('未启用'),
        (miss.length ? '<span class="ev-note">缺 ' + miss.map(function (c) { return U.esc((T.tpl(c) || {}).name || c); }).join(' / ') + '</span>' : '—'),
        en ? '<span class="tag" style="opacity:.65">已启用</span>' : '<span class="btn primary sm" data-bohub="enable" data-tpl="' + t.code + '">启用</span>'
      ];
    });
    return '<div style="display:flex;gap:16px;align-items:flex-start">' + left + '<div style="flex:1;min-width:0">' + chips +
      U.table({ head: ['对象名称', '对象编码', '模板类型', '业务领域', '标准属性', '标准关系', '模板版本', '启用状态', '依赖未启用', '操作'], rows: rows, raw: true,
        note: '共 ' + T.tplTotal + ' 个平台标准模板｜当前筛选 ' + list.length + ' 个｜点击对象名称查看模板详情（标准属性 / 标准关系 / 依赖对象 / 版本变更）' }) +
      (list.length ? '' : '<div class="tip">未找到匹配的对象模板，请调整搜索关键字或筛选条件。</div>') + '</div></div>';
  }
  function gnav(key, gid, label, n, mgmt) {
    var active = (BO_F.group || 'ALL') === key;
    return '<div style="display:flex;align-items:center;gap:4px;margin-bottom:3px">' +
      '<div data-bohub="gsel" data-key="' + key + '"' + (gid !== null ? ' data-dropgid="' + gid + '"' : '') +
      ' style="flex:1;cursor:pointer;padding:7px 10px;border-radius:8px;font-size:13px;display:flex;justify-content:space-between;' +
      (active ? 'background:#eef3ff;color:#2558c9;font-weight:600' : 'color:#42506a') + '"><span>' + label + '</span><span style="color:#8b96a9;font-family:monospace">' + n + '</span></div>' +
      (mgmt ? '<span data-bohub="gup" data-gid="' + gid + '" title="上移" style="cursor:pointer;color:#9aa5b8">↑</span>' +
        '<span data-bohub="gdown" data-gid="' + gid + '" title="下移" style="cursor:pointer;color:#9aa5b8">↓</span>' +
        '<span data-bohub="grename" data-gid="' + gid + '" title="重命名" style="cursor:pointer;color:#9aa5b8">✎</span>' +
        '<span data-bohub="gdel" data-gid="' + gid + '" title="删除分组（不删除对象）" style="cursor:pointer;color:#d08787">✕</span>' : '') + '</div>';
  }
  function objCard(o) {
    var T = ot(), status = T.objStatus(o.code);
    var grp = o.group && T.group(o.group) ? T.group(o.group).name : '未分组';
    var menu = '<div data-menu="' + o.code + '" style="display:none;position:absolute;right:0;top:26px;background:#fff;border:1px solid #e6ebf3;border-radius:9px;box-shadow:0 10px 28px rgba(20,40,80,.13);z-index:9;min-width:158px;padding:5px">' +
      '<span data-bohub="detail" data-tpl="' + o.tpl + '" style="cursor:pointer;padding:5px 10px;display:block;font-size:12.5px">查看对象定义</span>' +
      '<span data-bohub="objdetail" data-obj="' + o.code + '" style="cursor:pointer;padding:5px 10px;display:block;font-size:12.5px">查看对象详情</span>' +
      '<span data-bohub="props" data-obj="' + o.code + '" style="cursor:pointer;padding:5px 10px;display:block;font-size:12.5px">管理属性</span>' +
      '<span data-bohub="rels" data-obj="' + o.code + '" style="cursor:pointer;padding:5px 10px;display:block;font-size:12.5px">管理关系</span>' +
      '<div style="border-top:1px dashed #e6ebf3;margin:4px 0"></div><div class="ev-note" style="padding:2px 10px">移动到…</div>' +
      T.groups().map(function (g) { return '<span data-bohub="move" data-obj="' + o.code + '" data-gid="' + g.id + '" style="cursor:pointer;padding:5px 10px;display:block;font-size:12.5px">' + U.esc(g.name) + '</span>'; }).join('') +
      (o.group ? '<span data-bohub="move" data-obj="' + o.code + '" data-gid="" style="cursor:pointer;padding:5px 10px;display:block;font-size:12.5px;color:#8b96a9">移出到未分组</span>' : '') + '</div>';
    return '<div class="card" draggable="true" data-dragobj="' + o.code + '" style="cursor:grab;padding:14px;margin:0">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">' +
      '<div><div style="font-weight:700;font-size:14px">' + U.esc(o.name) + (o.ext ? ' ' + U.tag('企业扩展', 'b') : '') + '</div>' +
      '<div class="ev-note" style="margin-top:2px">' + U.esc(o.code) + ' · 来自模板 ' + U.esc(o.tpl) + ' ' + U.esc(o.tplVersion) + '</div></div>' +
      '<div style="position:relative"><span class="btn sm ghost" data-bohub="menu" data-obj="' + o.code + '">更多 ⋯</span>' + menu + '</div></div>' +
      U.kpiRow([{ label: '实例数量', value: o.inst ? U.num(o.inst, 0) : '暂无实例', raw: true }, { label: '建模状态', value: U.statusTag(status), raw: true }]) +
      '<div class="tbl-cap" style="margin-top:6px">数据来源：' + U.esc(o.src) + '｜分组：' + U.esc(grp) + (T.upgradeAvailable(o.code) ? '｜<b style="color:#c07a1a">有新版本</b>' : '') + '</div></div>';
  }
  function boMyObjs() {
    var T = ot();
    var key = BO_F.group || 'ALL';
    var gs = T.groups();
    var nav = '<div style="width:228px;flex:0 0 228px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">' +
      '<b style="font-size:13px">我的分组</b><span class="btn primary sm" data-bohub="gnew">新建分组</span></div>' +
      gnav('ALL', null, '全部对象', T.enabledCount()) +
      gs.map(function (g) { return gnav(g.id, g.id, (g.icon || '◇') + ' ' + U.esc(g.name), T.groupCount(g.id), true); }).join('') +
      gnav('UNG', '', '未分组', T.objectsIn('').length) + '</div>';
    var objs = key === 'ALL' ? T.tenant() : key === 'UNG' ? T.objectsIn('') : T.objectsIn(key);
    var title = key === 'ALL' ? '全部业务对象' : key === 'UNG' ? '未分组' : (T.group(key) ? T.group(key).name : '未分组');
    var up = T.newVersionList();
    var cards = objs.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(292px,1fr));gap:14px">' + objs.map(objCard).join('') + '</div>'
      : '<div class="tip">该分组下暂无对象。可从「标准对象库」启用对象，或拖拽其他分组的对象到此分组。</div>';
    return '<div style="display:flex;gap:16px;align-items:flex-start">' + nav + '<div style="flex:1;min-width:0">' +
      '<div class="actions" style="margin-bottom:10px"><b style="font-size:14px">' + U.esc(title) + '</b><span class="ev-note">共 ' + objs.length + ' 个对象</span>' +
      '<span style="flex:1"></span><span class="btn ghost sm" data-bohub="sub" data-sub="std">去标准对象库添加</span></div>' +
      (up.length ? '<div class="tip" style="margin-bottom:10px">存在平台模板新版本：' + up.map(function (o) { return U.esc(o.name) + '（v' + o.tplVersion + ' → v' + T.versionState(o.code).latest + '）'; }).join('、') + '，企业确认后才应用，<b>不会自动覆盖</b>（企业扩展属性不受影响）。</div>' : '') +
      cards + '<div class="tbl-cap">提示：按住对象卡片可拖拽到左侧分组完成移动（松开后分组计数与列表立即更新）；也可用卡片右上角「更多 → 移动到…」完成同样操作。删除分组不会删除对象，对象会回到「未分组」。</div></div></div>';
  }
  function boStdDetail(code) {
    var T = ot(), t = T.tpl(code); if (!t) return;
    var en = T.isEnabled(code), miss = T.depsMissing(code);
    var at = U.table({ head: ['标准属性', '编码', '数据类型', '必填', '引入版本', '允许企业扩展', '业务说明'], cls: 'compact',
      rows: t.attrs.map(function (a) { return [a.name, a.code, a.type, a.required ? '是' : '否', 'v' + a.ver, a.ext ? '是' : '否', a.desc]; }) });
    var rel = U.table({ head: ['标准关系', '编码', '起点 → 终点', '说明'], cls: 'compact',
      rows: t.relations.map(function (r) { return [r.name, r.code, r.from + ' → ' + r.to, r.desc]; }) });
    var ch = T.changes(code);
    var chHtml = ch.length ? ch.map(function (c) {
      return '<div class="mini-h">v' + c.from + ' → v' + c.to + '（' + c.at + ' · ' + c.type + '）</div>' +
        U.table({ head: ['变更', '对象', '编码', '名称', '说明'], cls: 'compact', rows: c.items.map(function (i) { return [i.kind, i.target, i.code, i.name, i.note]; }) }) +
        '<div class="tbl-cap">' + U.esc(c.note) + '</div>';
    }).join('') : '<div class="tbl-cap">该模板暂无版本变更记录。</div>';
    var deps = (t.deps || []).length ? t.deps.map(function (d) { var dt = T.tpl(d), on = T.isEnabled(d); return U.esc((dt || {}).name || d) + '（' + (on ? '已启用' : '未启用') + '）'; }).join('、') : '无（基础对象）';
    var act = en
      ? '<span class="tag">该模板已启用为企业对象 ' + U.esc(t.objCode) + '</span> <span class="btn sm ghost" data-bohub="objdetail" data-obj="' + t.objCode + '">查看企业对象</span>'
      : '<span class="btn primary sm" data-bohub="enable" data-tpl="' + code + '">启用对象</span>' + (miss.length ? ' <span class="ev-note">启用时将提示同时启用依赖对象</span>' : '');
    U.drawer({
      title: '标准对象模板 · ' + t.name, tag: U.tag(t.code, 'b'),
      body: U.table({ head: ['项', '内容'], cls: 'compact', rows: [
        ['模板编码', t.code], ['模板名称', t.name], ['模板类型', t.type], ['所属业务领域', t.domain],
        ['业务定义', t.def], ['使用场景', t.scene], ['推荐业务主键', t.pk], ['标准唯一标识', t.uid],
        ['依赖对象', deps], ['推荐数据来源', t.sources], ['模板版本', 'v' + t.version], ['模板状态', t.status]
      ] }) +
      '<div class="mini-h">标准属性（' + t.attrs.length + '）</div>' + at +
      '<div class="mini-h">标准关系（' + t.relations.length + '）</div>' + rel +
      (t.notes ? '<div class="tip">' + U.esc(t.notes) + '</div>' : '') +
      '<div class="mini-h">模板版本与变更</div>' + chHtml +
      '<div class="actions" style="margin-top:12px">' + act + '</div>'
    });
  }
  function boObjDetail(code) {
    var T = ot(), o = T.obj(code); if (!o) return;
    var status = T.objStatus(o.code), std = T.stdAttrs(code), ext = T.customAttrs(code);
    var vs = T.versionState(code), deps = (T.tpl(o.tpl) || {}).deps || [];
    var miss = T.depsMissing(o.tpl);
    var depHtml = deps.length ? deps.map(function (d) { var on = T.isEnabled(d); return U.esc((T.tpl(d) || {}).name || d) + '（' + (on ? '已启用' : '未启用') + '）'; }).join('、') : '无';
    var tail = status === '已建模' ? '已建模：已形成实际对象实例（' + U.num(o.inst, 0) + ' 条，演示值）。'
      : status === '数据异常' ? '数据异常：请查看异常明细并处理数据接入 / 映射问题。'
        : status === '待建模' ? '待建模：数据映射已完成，请在「实际建模」中生成对象实例。'
          : status === '映射中' ? '映射中：正在配置数据源与字段映射。'
            : status === '未映射' ? '未映射：请先配置数据来源与字段映射。'
              : '依赖未满足：请先启用依赖对象。';
    var tailBtn = status === '依赖未满足' && miss.length
      ? '<span class="btn primary sm" data-bohub="enable" data-tpl="' + miss[0] + '">启用依赖对象：' + U.esc((T.tpl(miss[0]) || {}).name || miss[0]) + '</span>'
      : status === '数据异常' ? '<span class="btn ghost sm" data-bohub="props" data-obj="' + code + '">查看异常（演示）</span>'
        : status === '已建模' ? '<span class="btn sm ghost" data-bohub="props" data-obj="' + code + '">查看实例（演示）</span>'
          : '<span class="btn sm ghost" data-bohub="props" data-obj="' + code + '">配置数据映射（演示）</span>';
    U.drawer({
      title: '企业业务对象 · ' + o.name, tag: U.tag(o.code, 'b'),
      body: U.table({ head: ['项', '内容'], cls: 'compact', rows: [
        ['对象名称', o.name + (o.ext ? '（含企业扩展）' : '')], ['对象编码', o.code], ['来自模板', o.tpl + '（' + (T.tpl(o.tpl) || {}).type + '）'],
        ['当前分组', o.group ? T.groupName(o.group) : '未分组'], ['模板版本（企业基线）', 'v' + o.tplVersion + (vs.hasNew ? '（平台已发布 v' + vs.latest + '，待确认）' : '（最新）')],
        ['启用时间', o.enabledAt], ['建模状态', U.statusTag(status)], ['实例数量', o.inst ? U.num(o.inst, 0) : '暂无实例'],
        ['数据来源', o.src], ['最后更新时间', o.updatedAt], ['数据质量', o.quality], ['依赖对象状态', depHtml]
      ] }) +
      '<div class="mini-h">定义情况</div>' + U.kpiRow([
        { label: '平台标准属性', value: std.length }, { label: '企业扩展属性', value: ext.length },
        { label: '平台标准关系', value: T.stdRels(code).length }, { label: '企业扩展关系', value: T.customRels(code).length }]) +
      '<div class="actions" style="margin-top:12px">' +
      '<span class="btn ghost sm" data-bohub="props" data-obj="' + code + '">管理属性</span>' +
      '<span class="btn ghost sm" data-bohub="rels" data-obj="' + code + '">管理关系</span>' +
      (vs.hasNew ? '<span class="btn primary sm" data-bohub="upgrade" data-obj="' + code + '">查看模板新版本</span>' : '') +
      tailBtn + '</div>' +
      '<div class="tbl-cap">' + U.esc(tail) + '对象模板启用 ≠ 数据已接入：实例必须由数据映射与实际建模形成。</div>'
    });
  }
  function boProps() {
    var t = Z.objTypes.filter(function (x) { return x.code === BO_F.sel; })[0] || Z.objTypes[0];
    var T = ot();
    var o = T.obj(t.code);
    var opts = T.tenant().map(function (x) { return '<option value="' + x.code + '"' + (x.code === t.code ? ' selected' : '') + '>' + U.esc(x.name + '（' + x.code + '）') + '</option>'; }).join('');
    var bar = '<div class="filters" style="margin-bottom:10px"><label class="ob-k">业务对象</label><select id="bo-psel">' + opts + '</select>' +
      (o ? '<span class="ev-note">来自模板 ' + U.esc(o.tpl) + ' v' + U.esc(o.tplVersion) + '｜模板类型 ' + U.esc((T.tpl(o.tpl) || {}).type) + '</span>' : '') +
      '<span style="flex:1"></span><span class="btn primary sm" data-bohub="addattr" data-obj="' + t.code + '">新增企业扩展属性</span></div>';
    if (!o) return bar + '<div class="tip">该对象尚未启用为企业业务对象，请先在「对象类型管理 → 标准对象库」中启用对应模板。</div>';
    var std = T.stdAttrs(t.code), all = T.allStdAttrs(t.code), ext = T.customAttrs(t.code);
    var pending = all.length - std.length;
    var kpis = U.statBar([
      { label: '平台标准属性', value: std.length, sub: '只读（企业不可修改）' + (pending ? '；另有 ' + pending + ' 项待确认' : '') },
      { label: '企业扩展属性', value: ext.length, sub: '可新增 / 编辑 / 停用' },
      { label: '属性合计', value: std.length + ext.length },
      { label: '实例数量', value: o.inst ? U.num(o.inst, 0) : '暂无实例', raw: true }]);
    var rows = std.map(function (a) { return [a.name, a.code, a.type, a.required ? '是' : '否', U.tag('平台标准', 'b'), a.desc, '只读']; })
      .concat(ext.map(function (a) { return [a.name, a.code, a.type, a.required ? '是' : '否', U.tag('企业扩展', 'warn'), a.desc,
        '<span class="btn sm ghost" data-bohub="attrtoggle" data-obj="' + t.code + '" data-aid="' + a.id + '">' + (a.status === '启用' ? '停用' : '启用') + '</span>']; }));
    return bar + kpis + '<div style="margin-top:12px">' +
      U.table({ head: ['属性名称', '属性编码', '数据类型', '必填', '来源分类', '业务含义 / 说明', '操作'], rows: rows, raw: true,
        rowAttr: function (r, ri) { return ri < std.length ? 'data-prop="' + t.code + '|' + r[1] + '"' : ''; }, clickCol: 0,
        note: '平台标准属性由平台模板维护、只读；企业扩展属性独立存储，平台升级不会删除。共 ' + rows.length + ' 项（标准 ' + std.length + ' + 扩展 ' + ext.length + '）' }) + '</div>' +
      (pending ? '<div class="tip">平台模板新版本新增了 ' + pending + ' 项标准属性，企业尚未确认应用（在「对象类型管理 → 我的业务对象」中处理）。</div>' : '') +
      '<div class="tbl-cap">属性定义不等于复制 SAP 表结构：这里是「平台如何认识该业务对象」的语义定义｜点击平台标准属性行可查看数据来源关联。</div>';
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
    var T = ot();
    var rs = ENG.relStats();
    var inst = [];
    rs.forEach(function (r) { ENG.relInstances(r.id, 3).forEach(function (e) { inst.push([r.id + ' ' + r.name, e.from, e.rel, e.to, e.srcType, e.status, e.basis || e.src]); }); });
    var crels = (T && T.state().crels) ? T.state().crels.slice() : [];
    var depWarn = [];
    crels.forEach(function (r) {
      var miss = [];
      if (!T.obj(r.source)) miss.push(r.source);
      if (!T.obj(r.target)) miss.push(r.target);
      if (miss.length) depWarn.push(r.name + '（依赖对象未启用：' + miss.join(' / ') + '）');
    });
    return '<div class="tip" style="margin-bottom:10px">必须区分 <b>关系定义</b>（建模阶段维护：允许存在什么样的关系）与 <b>关系实例</b>（现实业务数据中实际存在的关系）。' +
      '关系定义在<b>业务建模</b>阶段维护；关系实例由<b>实际建模</b>与数据接入形成；知识图谱引擎负责把真实关系实例组织为可查询的图谱。' +
      '<b>BOM / 供货 / 替代等结构关系保留「关系语义」</b>，不简单化为一对多字段。</div>' +
      U.table({ head: ['关系定义', '起点 → 终点', '方向', '适用范围', '关系属性', '约束', '图谱实际实例', '来源分类', '来源类型', '操作'],
        rows: rs.map(function (r) {
          return [r.id + ' ' + r.name, r.from + ' → ' + r.to, r.dir, r.scope, r.props, r.constraint, r.graph,
            U.tag('平台标准', 'b'), r.srcKind, '<span class="btn sm ghost" data-brelrun="' + r.id + '">实例明细</span>'];
        }), raw: true,
        note: '共 ' + rs.length + ' 条平台标准关系定义（模板预置）｜实例数以图谱实际边数为准；不一致处见「知识图谱引擎 → 关系定义与实例」' }) +
      '<div class="mini-h">企业扩展关系（' + crels.length + ' 条）</div>' +
      (crels.length ? U.table({ head: ['关系编码', '关系名称', '起点 → 终点', '说明', '状态'],
        rows: crels.map(function (r) {
          var s = T.obj(r.source), t2 = T.obj(r.target);
          return [r.code, r.name, (s ? s.name : r.source) + ' → ' + (t2 ? t2.name : r.target), r.desc, r.status];
        }),
        note: '企业扩展关系由企业自行维护，独立于平台模板，模板升级不会删除；仅关联企业已启用对象' })
        : '<div class="tip">暂无企业扩展关系。</div>') +
      (depWarn.length ? '<div class="tip">依赖未满足：' + U.esc(depWarn.join('；')) + '</div>' : '') +
      '<div class="mini-h">关系实例抽样（每类前 3 条）</div>' +
      U.table({ head: ['关系定义', '起点', '关系', '终点', '来源类型', '状态', '业务依据'], rows: inst,
        note: '关系实例带来源类型、适用范围、有效期、状态与业务依据；AI 推测关系标「待确认」，不得与已确认事实混用' });
  }
  function boBuild() {
    var cur = ENG.bmState(), runs = ENG.bmRuns();
    var curRun = runs.filter(function (r) { return r.current; })[0] || {};
    var fail = runs.filter(function (r) { return r.status === '失败'; });
    return U.statBar([{ label: '当前有效模型', value: cur.current, sub: '基于数据版本 ' + (curRun.dataVer || '—') + '（数据截止 ' + (curRun.deadline || '—') + '）' },
      { label: '触发方式', value: cur.schedule, sub: '支持后台定时执行与手动触发' },
      { label: '建模历史', value: runs.length + ' 次', sub: '成功 ' + runs.filter(function (r) { return r.status === '成功'; }).length + ' · 失败 ' + fail.length },
      { label: '最近一次失败', value: fail.length ? fail[0].at : '无', tone: fail.length ? 'warn' : 'ok', sub: fail.length ? '未覆盖上一次有效模型' : '—' }]) +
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

  /* ---- v0.11：对象管理交互（document 级委托；同时覆盖 view / drawer / modal 三处容器） ---- */
  function doMove(code, gid) {
    var T = ot();
    var target = gid === 'UNG' ? '' : gid;
    var res = T.moveObject(code, target);
    if (res.err) { U.toast('移动失败：' + res.err); return; }
    U.toast('已移动「' + T.obj(code).name + '」→ ' + res.groupName + '（演示）');
    U.paintView();
  }
  function doEnable(tplCode, withDeps) {
    var T = ot();
    var res = T.enable(tplCode, { withDeps: withDeps });
    if (res.err) { U.toast(res.err); return; }
    if (res.needConfirm) {
      var t = T.tpl(tplCode);
      U.modal({ title: '启用对象 · ' + t.name, width: 'min(560px, 92vw)', body:
        '<div class="tip">' + U.esc(t.def) + '</div>' +
        '<div class="tbl-cap" style="margin-top:8px">该对象依赖：<b>' + U.esc(res.deps.join('、')) + '</b>，当前尚未启用。可同时启用依赖对象；若暂不启用，对象将显示「依赖未满足」，不能视为已完成建模。</div>' +
        '<div class="actions" style="margin-top:12px"><span class="btn primary sm" data-bohub="enable" data-tpl="' + tplCode + '" data-withdeps="1">同时启用依赖对象</span>' +
        '<span class="btn ghost sm" data-bohub="enable" data-tpl="' + tplCode + '" data-withdeps="0">暂不启用</span></div>' });
      return;
    }
    U.closeModal();
    U.toast('已启用「' + (res.ok || {}).name + '」→ 进入「我的业务对象」（' + (res.depsEnabled && res.depsEnabled.length ? '同时启用依赖：' + res.depsEnabled.join('、') : '未启用新依赖对象') + '）');
    U.paintView();
  }
  function groupNew() {
    U.modal({ title: '新建分组', width: 'min(480px, 92vw)', body:
      '<div class="filters" style="flex-direction:column;align-items:stretch;gap:8px">' +
      '<label class="ob-k">分组名称（必填）</label><input id="g-name" placeholder="例如：重点保障物料">' +
      '<label class="ob-k">分组说明（选填）</label><input id="g-desc" placeholder="用于说明该分组的用途">' +
      '<label class="ob-k">分组图标（可选）</label><input id="g-icon" placeholder="◇" style="width:90px">' +
      '</div><div class="actions" style="margin-top:12px"><span class="btn primary sm" data-bohub="gnewok">创建分组</span><span class="btn ghost sm" data-bohub="cancel">取消</span></div>' });
    setTimeout(function () { var e = U.$('#g-name'); if (e) e.focus(); }, 0);
  }
  function groupRename(gid) {
    var T = ot(), g = T.group(gid); if (!g) return;
    U.modal({ title: '重命名分组', width: 'min(480px, 92vw)', body:
      '<div class="filters" style="flex-direction:column;align-items:stretch;gap:8px"><label class="ob-k">分组名称</label>' +
      '<input id="gr-name" value="' + U.esc(g.name) + '"></div>' +
      '<div class="actions" style="margin-top:12px"><span class="btn primary sm" data-bohub="grenameok" data-gid="' + gid + '">保存</span><span class="btn ghost sm" data-bohub="cancel">取消</span></div>' });
    setTimeout(function () { var e = U.$('#gr-name'); if (e) { e.focus(); e.select(); } }, 0);
  }
  function groupDel(gid) {
    var T = ot(), g = T.group(gid); if (!g) return;
    U.modal({ title: '删除分组 · ' + g.name, width: 'min(520px, 92vw)', body:
      '<div class="tip">分组「' + U.esc(g.name) + '」下有 <b>' + T.groupCount(gid) + '</b> 个对象。删除分组<b>不会删除对象</b>，这些对象将移动到「未分组」。</div>' +
      '<div class="actions" style="margin-top:12px"><span class="btn primary sm" data-bohub="gdelok" data-gid="' + gid + '">确认删除分组</span><span class="btn ghost sm" data-bohub="cancel">取消</span></div>' });
  }
  function addAttr(code) {
    var T = ot(), o = T.obj(code); if (!o) { U.toast('请先启用该业务对象'); return; }
    U.modal({ title: '新增企业扩展属性 · ' + o.name, width: 'min(560px, 92vw)', body:
      '<div class="filters" style="flex-direction:column;align-items:stretch;gap:8px">' +
      '<label class="ob-k">属性名称（必填）</label><input id="ca-name" placeholder="例如：是否关键物料">' +
      '<label class="ob-k">属性编码（选填，默认自动生成）</label><input id="ca-code" placeholder="例如：key_material">' +
      '<label class="ob-k">数据类型</label><select id="ca-type"><option>字符</option><option>枚举</option><option>数量</option><option>布尔</option><option>比率</option><option>金额</option></select>' +
      '<label class="ob-k">是否必填</label><select id="ca-req"><option value="0">否</option><option value="1">是</option></select>' +
      '<label class="ob-k">业务说明</label><input id="ca-desc" placeholder="该扩展属性的业务含义">' +
      '</div><div class="actions" style="margin-top:12px"><span class="btn primary sm" data-bohub="addattrok" data-obj="' + code + '">创建扩展属性</span><span class="btn ghost sm" data-bohub="cancel">取消</span></div>' });
    setTimeout(function () { var e = U.$('#ca-name'); if (e) e.focus(); }, 0);
  }
  function upgradeView(code) {
    var T = ot(), o = T.obj(code); if (!o) return;
    var vs = T.versionState(code);
    if (!vs.hasNew) { U.toast('当前已是最新模板版本'); return; }
    var ch = vs.changes[0] || { items: [] };
    U.drawer({ title: '模板版本变更 · ' + o.name, tag: U.tag(o.tpl + ' v' + vs.current + ' → v' + vs.latest, 'warn'),
      body: '<div class="tip">平台发布新版本后<b>不会自动覆盖</b>企业当前定义。企业确认后才应用升级；<b>企业扩展属性不会被删除</b>。</div>' +
        U.table({ head: ['变更', '对象', '编码', '名称', '说明'], cls: 'compact',
          rows: ch.items.map(function (i) { return [i.kind, i.target, i.code, i.name, i.note]; }) }) +
        '<div class="tbl-cap">' + U.esc(ch.note || '') + '</div>' +
        '<div class="tbl-cap">企业当前标准属性 ' + T.stdAttrs(code).length + ' 项；升级后 ' + T.allStdAttrs(code).length + ' 项；企业扩展属性 ' + T.customAttrs(code).length + ' 项（保持不变）。</div>' +
        '<div class="actions" style="margin-top:12px"><span class="btn primary sm" data-bohub="upapply" data-obj="' + code + '">确认应用升级</span>' +
        '<span class="btn ghost sm" data-bohub="cancel">暂不升级</span></div>' });
  }
  function doUpgrade(code) {
    var T = ot();
    var res = T.applyUpgrade(code, true);
    if (res.err) { U.toast(res.err); return; }
    U.closeDrawer();
    U.toast('已应用模板升级：v' + res.from + ' → v' + res.to + '；企业扩展属性 ' + res.extKept + ' 项保持不变');
    U.paintView();
  }
  function doReset() {
    U.modal({ title: '恢复初始演示态', width: 'min(520px, 92vw)', body:
      '<div class="tip">将清除浏览器本地保存的「对象启用 / 自定义分组 / 企业扩展属性 / 模板升级」操作，恢复到平台初始演示状态。<b>不会</b>影响其他页面与既有数据。</div>' +
      '<div class="actions" style="margin-top:12px"><span class="btn primary sm" data-bohub="resetok">确认恢复</span><span class="btn ghost sm" data-bohub="cancel">取消</span></div>' });
  }
  function boHook() {
    if (BO_HOOKED) return; BO_HOOKED = true;
    function closeMenus() { U.$$('[data-menu]').forEach(function (m) { m.style.display = 'none'; }); }
    function inAny(el) {
      var v = U.$('#view'), d = U.$('#drawerBody'), m = U.$('#modalBody');
      return (v && v.contains(el)) || (d && d.contains(el)) || (m && m.contains(el));
    }
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-bohub]') : null;
      if (!el || !inAny(el)) { closeMenus(); return; }
      var T = ot(), act = el.dataset.bohub;
      closeMenus();
      switch (act) {
        case 'sub': BO_F.sub = el.dataset.sub; U.paintView(); break;
        case 'dom': BO_F.dom = el.dataset.dom; U.paintView(); break;
        case 'ttype': BO_F.ttype = BO_F.ttype === el.dataset.ttype ? '' : el.dataset.ttype; U.paintView(); break;
        case 'gsel': BO_F.group = el.dataset.key; U.paintView(); break;
        case 'menu': var m = U.$('[data-menu="' + el.dataset.obj + '"]'); if (m) m.style.display = m.style.display === 'block' ? 'none' : 'block'; break;
        case 'move': doMove(el.dataset.obj, el.dataset.gid); break;
        case 'detail': boStdDetail(el.dataset.tpl); break;
        case 'objdetail': boObjDetail(el.dataset.obj); break;
        case 'props': BO_F.sel = el.dataset.obj; U.closeDrawer(); U.closeModal(); U.go('bizobj', { tab: 'props' }); break;
        case 'rels': BO_F.sel = el.dataset.obj; U.closeDrawer(); U.closeModal(); U.go('bizobj', { tab: 'rel' }); break;
        case 'enable':
          if (el.dataset.withdeps === '0') { U.closeModal(); U.toast('已暂不启用（该对象将显示「依赖未满足」）'); break; }
          doEnable(el.dataset.tpl, el.dataset.withdeps === '1'); break;
        case 'gnew': groupNew(); break;
        case 'gnewok':
          var r1 = T.createGroup(U.$('#g-name') ? U.$('#g-name').value : '', U.$('#g-desc') ? U.$('#g-desc').value : '', U.$('#g-icon') ? U.$('#g-icon').value : '');
          if (r1.err) { U.toast(r1.err); break; }
          U.closeModal(); U.toast('已创建分组「' + r1.ok.name + '」'); U.paintView(); break;
        case 'grename': groupRename(el.dataset.gid); break;
        case 'grenameok':
          var r2 = T.renameGroup(el.dataset.gid, U.$('#gr-name') ? U.$('#gr-name').value : '');
          if (r2.err) { U.toast(r2.err); break; }
          U.closeModal(); U.toast('已重命名分组为「' + r2.ok.name + '」'); U.paintView(); break;
        case 'gdel': groupDel(el.dataset.gid); break;
        case 'gdelok':
          var r3 = T.removeGroup(el.dataset.gid);
          if (r3.err) { U.toast(r3.err); break; }
          U.closeModal(); U.toast('已删除分组，' + r3.moved + ' 个对象移入「未分组」（未删除对象）'); U.paintView(); break;
        case 'gup': case 'gdown':
          var r4 = T.moveGroup(el.dataset.gid, act === 'gup' ? 'up' : 'down');
          if (r4.err) { U.toast(r4.err); break; }
          U.toast('分组顺序已调整：' + r4.order.join(' → ')); U.paintView(); break;
        case 'addattr': addAttr(el.dataset.obj); break;
        case 'addattrok':
          var r5 = T.addCustomAttr(el.dataset.obj, {
            name: U.$('#ca-name') ? U.$('#ca-name').value : '', code: U.$('#ca-code') ? U.$('#ca-code').value : '',
            type: U.$('#ca-type') ? U.$('#ca-type').value : '字符', required: U.$('#ca-req') && U.$('#ca-req').value === '1',
            desc: U.$('#ca-desc') ? U.$('#ca-desc').value : ''
          });
          if (r5.err) { U.toast(r5.err); break; }
          U.closeModal(); U.toast('已新增企业扩展属性「' + r5.ok.name + '」（独立于平台标准属性）'); U.paintView(); break;
        case 'attrtoggle':
          var T2 = ot(), cur = (T2.customAttrs(el.dataset.obj).filter(function (a) { return a.id === el.dataset.aid; })[0] || {}).status;
          T2.setCustomAttrStatus(el.dataset.obj, el.dataset.aid, cur === '启用' ? '停用' : '启用');
          U.toast('已' + (cur === '启用' ? '停用' : '启用') + '该企业扩展属性'); U.paintView(); break;
        case 'upgrade': upgradeView(el.dataset.obj); break;
        case 'upapply': doUpgrade(el.dataset.obj); break;
        case 'reset': doReset(); break;
        case 'resetok': T.restore(); U.closeModal(); U.toast('已恢复初始演示态（对象启用 / 分组 / 扩展属性 / 模板升级）'); U.paintView(); break;
        case 'cancel': U.closeModal(); U.closeDrawer(); break;
      }
    });
    document.addEventListener('dragstart', function (e) {
      var el = e.target.closest ? e.target.closest('[data-dragobj]') : null; if (!el) return;
      try { e.dataTransfer.setData('text/plain', el.dataset.dragobj); e.dataTransfer.effectAllowed = 'move'; } catch (x) { }
      el.style.opacity = '.45';
    });
    document.addEventListener('dragend', function (e) {
      var el = e.target.closest ? e.target.closest('[data-dragobj]') : null; if (el) el.style.opacity = '';
      U.$$('[data-dropgid]').forEach(function (d) { d.style.outline = ''; });
    });
    document.addEventListener('dragover', function (e) {
      var d = e.target.closest ? e.target.closest('[data-dropgid]') : null; if (!d) return;
      e.preventDefault();
      d.style.outline = '2px dashed #2f63e0'; d.style.outlineOffset = '-2px';
    });
    document.addEventListener('dragleave', function (e) {
      var d = e.target.closest ? e.target.closest('[data-dropgid]') : null; if (d) d.style.outline = '';
    });
    document.addEventListener('drop', function (e) {
      var d = e.target.closest ? e.target.closest('[data-dropgid]') : null; if (!d) return;
      e.preventDefault(); d.style.outline = '';
      var code = e.dataTransfer.getData('text/plain'); if (!code) return;
      doMove(code, d.dataset.dropgid === '' ? 'UNG' : d.dataset.dropgid);
    });
  }

  U.register('bizobj', {
    title: '业务对象建模', crumb: 'AI采购与供应链策略平台 · 业务建模 · 业务对象建模',
    tabs: BO_TABS,
    render: function (p, tab) {
      tab = tab || 'types';
      var body = tab === 'types' ? boHub() : tab === 'props' ? boProps() : tab === 'sources' ? boSources()
        : tab === 'rel' ? boRel() : tab === 'validate' ? boValidate() : boBuild();
      return head('业务对象建模', '定义平台如何认识企业的业务对象；本页是「对象定义 → 数据映射 → 实际建模」的起点。', [U.tag('业务建模', 'b'), DEMO],
        '职责：定义平台如何认识企业中的业务对象——对象类型 / 属性 / 数据来源 / <b>对象关系定义</b> / 建模验证 / <b>实际建模</b>。<br><br>' +
        '<b>平台模板 ≠ 企业对象</b>：启用模板只生成「未映射」的企业对象，仍需数据映射与实际建模才会形成实例。<br>' +
        '<b>对象分组 ≠ 业务分类</b>：材料分类 / 供应商分类与 ABC / XYZ / 卡拉杰克标签不在本页维护。<br>' +
        '<b>关系不全做成普通对象</b>：BOM / 供货 / 替代保留关系语义；材料是统一的对象类型，原材料 / 组件 / 替代料不作为互斥类型，而由属性与关系（BOM / 替代）表达。') +
        U.chain({ kind: 'task', title: '对象建模任务链（当前步高亮，可点击进入）', nodes: [
          { t: '对象定义', s: '模板启用与分组', ico: '◇', cur: tab === 'types', to: { view: 'bizobj', tab: 'types' } },
          { t: '对象属性', s: '标准 + 企业扩展', ico: '≣', cur: tab === 'props', to: { view: 'bizobj', tab: 'props' } },
          { t: '数据来源', s: '字段来源关联', ico: '⛁', cur: tab === 'sources', to: { view: 'bizobj', tab: 'sources' } },
          { t: '对象关系', s: '定义与实例', ico: '⇄', cur: tab === 'rel', to: { view: 'bizobj', tab: 'rel' } },
          { t: '建模验证', s: '校验清单', ico: '✓', cur: tab === 'validate', to: { view: 'bizobj', tab: 'validate' } },
          { t: '实际建模', s: '形成实例', ico: '⚙', cur: tab === 'build', to: { view: 'bizobj', tab: 'build' } }
        ], note: '这是<b>任务衔接</b>（接下来可以做什么），不是对象之间的业务关系；<b>验证通过 ≠ 已完成实际建模</b>。' }) +
        tabs(tab, BO_TABS) + body +
        U.noteList([
          '衔接：对象与关系定义完成后 → ① 实际建模形成对象实例与<b>关系实例</b>；② 知识图谱引擎把对象、关系、指标组织成图谱；③ 分析模型必须<b>通过图谱</b>获取对象、指标与关系后再分析（见「分析与策略 → 分析模型」）。',
          '材料是统一的对象类型，原材料 / 组件 / 替代料不作为互斥类型，而由属性与关系（BOM / 替代）表达。',
          '建模验证通过不等于已完成实际建模；两者状态必须分开显示。'
        ], { id: 'nt-bizobj', brief: '口径与说明：建模衔接、对象类型口径、验证与建模的区别' });
    },
    after: function (host, p, tab) {
      tab = tab || 'types';
      boHook();
      U.$$('.tab', host).forEach(function (t) { if (t.dataset.bohub) return; t.onclick = function () { U.go('bizobj', { tab: t.dataset.tab }); }; });
      var q = U.$('#bo-q', host); if (q) { q.onchange = function () { BO_F.q = q.value; U.paintView(); }; q.onkeydown = function (e) { if (e.key === 'Enter') { BO_F.q = q.value; U.paintView(); } }; }
      var ps = U.$('#bo-psel', host); if (ps) ps.onchange = function () { BO_F.sel = ps.value; U.paintView(); };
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
          if (!t || !pr) { U.toast('该属性的数据来源关联暂未配置（演示数据中如实为空，不补造）'); return; }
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
      return head('分析模型', '模型从构建到运行：配置 → 试运行 → 发布 → 运行 → 结果进入业务画像。', [U.tag('业务建模', 'b'), DEMO],
        '职责：定义、配置、<b>测试</b>、发布与运行分析模型；必须体现模型从构建到运行的完整过程（不是只展示分类结果）。<br><br>' +
        '<b>与其他模块的分工</b>：业务建模负责定义（数据 / 对象 / 关系 / 模型）；业务画像展示对象属性、指标、分类与风险；策略管理据此制定与审批策略；备料与执行落实采购动作；经营看板展示经营与执行表现。<br><br>' +
        '<b>结果可信度</b>：试运行结果不覆盖正式分类；发布与运行都保留模型版本、数据范围与运行记录。') +
        U.chain({ kind: 'task', title: '模型任务链（当前步高亮）', nodes: [
          { t: '模型目录', ico: '▤', cur: tab === 'catalog', to: { view: 'analytics', tab: 'catalog' } },
          { t: '模型配置', ico: '⚙', cur: tab === 'config', to: { view: 'analytics', tab: 'config' } },
          { t: '测试与验证', ico: '✓', cur: tab === 'test', to: { view: 'analytics', tab: 'test' } },
          { t: '发布与版本', ico: '⤴', cur: tab === 'publish', to: { view: 'analytics', tab: 'publish' } },
          { t: '模型运行', ico: '▶', cur: tab === 'run', to: { view: 'analytics', tab: 'run' } },
          { t: '业务画像', s: '结果落位', ico: '▦', to: { view: 'profile', tab: 'mat' } }
        ], note: '任务衔接：每一步完成后可继续下一步；<b>试运行结果不覆盖已发布分类</b>。' }) +
        tabs(tab, AN_TABS) + body +
        U.noteList([
          '与其他模块的分工：业务建模负责定义（数据 / 对象 / 关系 / 模型）；业务画像展示对象属性、指标、分类与风险；策略管理据此制定与审批策略；备料与执行落实采购动作；经营看板展示经营与执行表现。',
          '已发布模型作为正式运行依据；模型调整不覆盖历史分类结果，历史结果保留对应模型版本与运行时间。'
        ], { id: 'nt-analytics', brief: '口径与说明：模块分工、模型版本与历史结果' });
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
