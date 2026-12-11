/* ============================================================================
 * 视图 3 · 策略管理（策略体系 / 策略参数 / 策略优化与审批）
 * ⚠ 正式策略与候选策略严格区分；候选策略未经人工审批不得替换正式策略；
 *   已有 PR/PO 不因策略更新被静默修改。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, M = global.MOCK;
  var FIL = { sys: { type: '', kw: '' }, par: { kw: '', cat: '' } };
  var TYPES = ['需求保障策略', '采购策略', '库存策略', '供应商策略', '委外协同策略', '替代料策略', '成本与风险策略'];

  function tabsHtml(tab) {
    return '<div class="tabs">' + U.viewDef('strategy').tabs.map(function (t) {
      return '<span class="tab ' + (t.id === tab ? 'active' : '') + '" data-tab="' + t.id + '">' + U.esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  function stratClick(host) {
    U.$$('tbody tr', host).forEach(function (tr) {
      if (!tr.dataset.code) return;
      tr.onclick = function () { openStrategy(tr.dataset.code, tr.dataset.kind); };
    });
  }
  function openStrategy(id, kind) {
    if (kind === 'par') {
      var p = M.PARAMS.filter(function (x) { return x.id === id; })[0];
      if (!p) return;
      var pbody = U.table({ head: ['项', '内容'], rows: [['参数编号', p.id], ['参数名称', p.name], ['适用对象', p.obj], ['适用范围', p.scope],
        ['参数值', p.value], ['计算依据', p.basis], ['数据来源', p.src], ['生效时间', p.effective], ['版本', p.version], ['数据缺口', p.gap || '无']] }) +
        (p.gap ? '<div class="tip" style="margin-top:10px">该参数存在数据缺口：' + U.esc(p.gap) + '（依据不足，相关结论按降级处理）</div>' : '') +
        '<div class="ev-sec" style="margin-top:12px"><div class="k">依据（证据链）</div><div class="v">' + U.renderEvidence(M.EV.EV('策略参数库（演示）',
          ['参数 ' + p.id + '：' + p.name + ' = ' + p.value, '适用对象：' + p.obj + '｜范围：' + p.scope, '生效 ' + p.effective + '，版本 ' + p.version],
          p.scope, ['参数值来源：' + p.basis, '数据来源：' + p.src], '参数按适用对象与范围生效；不同 SKU / 材料 / 供应商 / 工厂可使用不同参数',
          '安全库存为库存目标，不叠加为需求；与备料计算同源（同一函数）'), p.gap ? '降级' : '正常', p.gap || '') + '</div></div>';
      U.drawer({ title: U.esc('策略参数 · ' + p.id + ' ' + p.name), tag: U.tag('策略参数', 'b') + ' ' + (p.gap ? U.tag('数据缺口', 'warn') : ''), kind: 'strategy', body: pbody });
      return;
    }
    if (kind === 'cand') {
      var c = M.CANDIDATES.filter(function (x) { return x.id === id; })[0];
      if (!c) return;
      var sim = { 'CD-01': null };
      var body = U.kpiRow([{ label: '候选策略', value: c.id + ' ' + c.name }, { label: '当前状态', value: c.status, sub: c.approver }]) +
        '<div class="ev-sec"><div class="k">问题与触发</div><div class="v"><ul><li>问题类型：' + U.esc(c.diagType) + '</li><li>触发方式：' + U.esc(c.trigger) + '</li><li>问题描述：' + U.esc(c.problem) + '</li><li>建议调整：' + U.esc(c.change) + '</li><li>提交：' + U.esc(c.submitter + ' · ' + c.submittedAt) + '</li></ul></div></div>' +
        '<div class="ev-sec"><div class="k">模拟测算 <span class="ev-btn" data-cev="' + U.esc(c.id) + '">查看测算依据与假设</span></div><div class="v">' +
        U.table({ head: ['指标', '调整前', '调整后', '差异'], rows: (c.id === 'CD-01' ? [['缺料物料数（未来 12 周）', '2 个', '1 个', '-1 个']] : [[c.sim[0].kpi, '—', '—', '（见 AI 场景三测算）']]) }) +
        '<div class="tbl-cap">缺失数据与假设条件必须在测算中标注，不得编造效果。</div></div></div>' +
        '<div class="ev-sec"><div class="k">审批动作（人工确认后才形成正式版本）</div><div class="v"><div class="actions">' +
        '<span class="btn primary" data-approve="' + U.esc(c.id) + '">提交审批（原型模拟）</span><span class="btn ghost">退回候选</span></div>' +
        '<div class="tbl-cap">候选 → 待审批 → 已批准 → 已发布；正式策略是业务执行唯一可调用版本。</div></div></div>';
      U.drawer({ title: U.esc('候选策略 · ' + c.id + ' ' + c.name), tag: U.tag('候选策略（未生效）', 'warn'), kind: 'strategy', body: body });
      return;
    }
    var s = M.STRATEGIES.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var scopes = (s.scope.match(/M0\d\d|S\d\d/g) || []);
    var body = U.kpiRow([{ label: '策略', value: s.id + ' ' + s.name }, { label: '版本 / 状态', value: s.version + ' · ' + s.status, sub: '生效：' + s.effective },
      { label: '审批人', value: s.approvedBy, sub: '审批时间 ' + s.approvedAt }, { label: '生效状态', value: s.status, sub: '正式策略（唯一可调用版本）' }]) +
      '<div class="ev-sec"><div class="k">策略定义 <span class="ev-btn" data-sev="' + U.esc(s.id) + '">查看依据</span></div><div class="v"><ul>' +
      ['类别：' + s.type, '适用范围：' + s.scope, '策略目标：' + s.goal, '决策依据：' + s.trigger,
        '业务规则：' + s.rules, '触发条件：' + s.trigger, '执行动作：' + s.actions, '效果评价：' + s.kpi].map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') +
      '</ul></div></div>' +
      (scopes.length ? '<div class="ev-sec"><div class="k">适用业务对象与关系</div><div class="v">' + U.graph(scopes[0], 1) + '</div></div>' : '') +
      (global.ENG ? '<div class="ev-sec"><div class="k">依据链（图谱 → 模型 → 指标 → 数据） <span class="ev-btn" data-stev="' + U.esc(s.id) + '">完整追溯</span></div><div class="v">' +
        U.table({ head: ['层次', '内容', '版本', '说明'], rows: global.ENG.trace({
        subject: s.id + ' ' + s.name, subjectVer: s.version,
          metrics: scopes.some(function (x) { return x.indexOf('M') === 0; }) ? ['MET-MAM', 'MET-MLT', 'MET-MSU', 'MET-MAL', 'MET-MGP'] :
            scopes.some(function (x) { return x.indexOf('S') === 0; }) ? ['MET-SPT', 'MET-SOT', 'MET-SQR', 'MET-SCN'] : [],
          note: '策略建议基于知识图谱中的业务对象、对象关系、指标及模型分析结果形成，可逐层追溯到数据来源'
        }).map(function (r) { return [r.layer, r.item, r.ver, r.note]; }), raw: true,
          note: '策略经由「图谱节点 / 关系 → 指标结果 → 数据版本 → 数据来源」可追溯；大语言模型只负责理解场景、组织证据与归纳，规则与阈值提供确定性依据' }) +
        '<div class="tbl-cap">策略不是直接根据几个孤立指标得出的：<b>基于图谱中的业务对象、对象关系、指标及指标关系，结合模型分析结果形成</b>。图谱更新后，历史策略与已确认标签仍指向其固化时记录的版本，不会被悄悄改变。</div></div></div>' : '') +
      '<div class="ev-sec"><div class="k">版本与变更记录</div><div class="v">' + U.table({ head: ['版本', '时间', '变更原因', '操作人'], rows: s.history.map(function (h) { return [h.v, h.at, h.why, h.by]; }) }) + '</div></div>';
    U.drawer({ title: U.esc('正式策略 · ' + s.id + ' ' + s.name), tag: U.tag('正式策略 ' + s.version, 'b'), kind: 'strategy', body: body });
  }

  var HOOKED = false;
  function hook() {
    if (HOOKED) return; HOOKED = true;
    document.addEventListener('click', function (e) {
      var sev = e.target.closest('[data-sev]');
      if (sev) { var s = M.STRATEGIES.filter(function (x) { return x.id === sev.dataset.sev; })[0];
        U.showEvidence('策略依据 · ' + s.id, M.EV.EV('策略库 + 触发数据（演示）', ['策略 ' + s.id + '：' + s.name + '（' + s.type + '，' + s.version + '，' + s.status + '）',
          '触发条件：' + s.trigger, '适用范围：' + s.scope, '规则：' + s.rules],
          '正式策略 ' + s.id, '策略参数与规则来自策略库；触发判断基于经营数据实时计算', '先匹配适用范围，再判定触发条件，命中才产生建议',
          '策略建议中的对象均可在业务画像中找到'), '正常', '', U.tag('策略体系', 'b')); return; }
      var cev = e.target.closest('[data-cev]');
      var stev = e.target.closest('[data-stev]');
      if (stev && global.ENG) {
        var s3 = M.STRATEGIES.filter(function (x) { return x.id === stev.dataset.stev; })[0];
        var sc = (s3.scope.match(/M0\d\d|S\d\d/g) || []);
        U.drawer({ title: U.esc('策略依据链 · ' + s3.id), tag: U.tag('版本追溯', 'b'),
          body: U.table({ head: ['层次', '内容', '版本', '说明'], rows: global.ENG.trace({ subject: s3.id + ' ' + s3.name, subjectVer: s3.version,
            metrics: sc.some(function (x) { return x.indexOf('M') === 0; }) ? ['MET-MAM', 'MET-MLT', 'MET-MSU', 'MET-MAL', 'MET-MGP'] : ['MET-SPT', 'MET-SOT', 'MET-SQR', 'MET-SCN'],
            note: '自上而下：策略 → 模型结果 → 图谱版本 → 指标结果及版本 → 数据版本 → 数据来源' }).map(function (r) { return [r.layer, r.item, r.ver, r.note]; }), raw: true }) +
            U.table({ head: ['涉及对象 / 关系', '内容'], rows: [
              ['适用范围对象', s3.scope],
              ['图谱关系实例', sc.map(function (x) { return x + ' → ' + (B.MAT_MAP[x] || B.SUP_MAP[x] || {}).name + '（' + M.neighbors(x).length + ' 条关系）'; }).join('；') || '—'],
              ['相关指标值', global.ENG.metrics().filter(function (m) { return (sc.some(function (x) { return x.indexOf('M') === 0; }) ? m.objs.indexOf('mat') >= 0 : m.objs.indexOf('sup') >= 0); }).slice(0, 6).map(function (m) {
                var code = sc[0]; var v = global.ENG.metricValue(m.id, code);
                return m.id + ' ' + m.name + '（' + (v === null ? '未就绪/无值' : v + m.unit) + '）';
              }).join('；')]
            ], cls: 'compact', note: '模型可以调用指标引擎的量化结果，但必须通过图谱确定分析对象、指标关联及业务上下文' }) });
        return;
      }
      if (cev) { var c = M.CANDIDATES.filter(function (x) { return x.id === cev.dataset.cev; })[0];
        U.showEvidence('模拟测算依据 · ' + c.id, M.EV.EV('策略参数 + 库存快照 + 需求外推（演示）',
          ['候选 ' + c.id + '：' + c.name, '调整内容：' + c.change,
            '假设条件：' + (c.sim ? (c.sim[0].kpi + '（演示测算）') : '—'),
            '数据缺口：' + (c.diagType === '基础数据或模型存在问题' ? '需求折算口径存在误判（见 CD-03）' : '无')],
          '候选策略 ' + c.id, '调整前后均按同一口径实算；假设条件单列；缺失数据不编造', '先算基线，再算候选参数下的结果',
          '测算是模拟值，不等于真实业务结果'), '降级', '测算含演示假设条件', U.tag('候选策略测算', 'b')); return; }
      var ap = e.target.closest('[data-approve]');
      if (ap) {
        var id2 = ap.dataset.approve;
        var cand = M.CANDIDATES.filter(function (x) { return x.id === id2; })[0];
        cand.status = '已批准（原型模拟）';
        U.toast('已在原型中模拟审批通过：' + id2 + '（不写入真实系统；正式策略需人工审批后发布）');
        U.paintView();
      }
    });
  }

  U.register('strategy', {
    title: '策略管理', crumb: 'AI采购与供应链策略平台 · 策略管理（体系 / 参数 / 优化与审批）',
    tabs: [{ id: 'sys', label: '策略体系' }, { id: 'par', label: '策略参数' }, { id: 'opt', label: '策略优化与审批' }],
    render: function (params, tab) {
      tab = tab || 'sys'; hook();
      if (tab === 'sys') {
        var f = FIL.sys, rows = M.STRATEGIES.slice();
        if (f.type) rows = rows.filter(function (s) { return s.type === f.type; });
        if (f.kw) rows = rows.filter(function (s) { return (s.id + s.name + s.scope).indexOf(f.kw) >= 0; });
        return '<div class="sec"><h2>策略体系</h2><span class="line"></span>' + U.tag('七类策略 · 正式策略', 'b') + U.tag('演示数据', 'demo') + '</div>' + tabsHtml(tab) +
          '<div class="grid c4" style="margin-bottom:14px">' + TYPES.map(function (t) {
            var n = M.STRATEGIES.filter(function (s) { return s.type === t; }).length;
            return '<div class="card accent" data-type="' + U.esc(t) + '" style="cursor:pointer"><h3>' + U.esc(t) + '</h3><p class="hint">' + n + ' 条正式策略 · 点击筛选</p></div>';
          }).join('') + '</div>' +
          '<div class="filters"><input id="f-kw" placeholder="搜索策略名称 / 适用范围" value="' + U.esc(f.kw) + '">' +
          '<select id="f-type"><option value="">全部类别</option>' + TYPES.map(function (t) { return '<option ' + (f.type === t ? 'selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
          '<span class="btn ghost sm" id="f-clear">清除筛选</span><span class="ev-note">共 ' + rows.length + ' 条（七类策略不在页面上重复堆叠，统一用列表 + 详情抽屉）</span></div>' +
          U.table({ head: ['编号', '策略名称', '类别', '适用范围', '触发条件', '执行动作', '效果评价', '版本', '状态'],
            rows: rows.map(function (s) { return [s.id, s.name, s.type, s.scope, s.trigger, s.actions, s.kpi, s.version, s.status]; }),
            rowAttr: function (r) { return 'data-code="' + r[0] + '" data-kind="sys"'; }, clickCol: 0,
            note: '点击行查看策略详情：定义 / 适用业务对象关系 / 版本与变更记录 / 证据链' }) +
          '<div class="tip" style="margin-top:12px">AI 可组合调用多项策略（例如「长周期物料提前备料」同时用到 ST-01 / ST-02 / ST-03 / ST-11）。</div>';
      }
      if (tab === 'par') {
        var g = FIL.par, list = M.PARAMS.slice();
        if (g.cat) list = list.filter(function (p) { return p.scope.indexOf(g.cat) >= 0; });
        if (g.kw) list = list.filter(function (p) { return (p.id + p.name + p.obj).indexOf(g.kw) >= 0; });
        return '<div class="sec"><h2>策略参数</h2><span class="line"></span>' + U.tag('按对象/范围生效 · 不同对象参数可不同', 'b') + U.tag('演示数据', 'demo') + '</div>' + tabsHtml(tab) +
          '<div class="tip" style="margin-bottom:12px">安全库存是<b>库存目标</b>，不是额外需求：只在库存位置低于目标时才触发补货；不同 SKU / 材料 / 供应商 / 工厂可使用不同参数。</div>' +
          '<div class="filters"><input id="f-kw" placeholder="搜索参数名 / 适用对象" value="' + U.esc(g.kw) + '">' +
          '<select id="f-cat"><option value="">全部范围</option>' + ['材料', '供应商', '计划', '采购', '需求', '供应', '库存'].map(function (x) { return '<option ' + (g.cat === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<span class="ev-note">共 ' + list.length + ' 项参数</span></div>' +
          U.table({ head: ['参数编号', '参数名称', '适用对象', '适用范围', '参数值', '计算依据', '数据来源', '生效时间', '版本', '数据缺口'],
            rows: list.map(function (p) { return [p.id, p.name, p.obj, p.scope, p.value, p.basis, p.src, p.effective, p.version, p.gap || '—']; }),
            rowAttr: function (r) { return 'data-code="' + r[0] + '" data-kind="par"'; }, clickCol: 0,
            note: '参数均支持适用对象 / 范围 / 依据 / 来源 / 生效时间 / 版本 / 历史变更；本页展示演示数据' });
      }
      /* 策略优化与审批 */
      var flow = ['数据获取', '数据建模与画像', '经营状态监测', '策略触发条件检测', '问题诊断', '候选策略生成', '模拟测算与效果评估', '人工审批', '正式策略发布', '效果验证'];
      var cands = M.CANDIDATES;
      return '<div class="sec"><h2>策略优化与审批</h2><span class="line"></span>' + U.tag('候选策略未经审批不得生效', 'warn') + U.tag('演示数据', 'demo') + '</div>' + tabsHtml(tab) +
        '<div class="card"><h3>闭环流程（后台持续运行，不依赖用户提问）</h3><div class="steps" style="margin-top:8px">' +
        flow.map(function (f, i) { return '<span class="step ' + (i <= 7 ? 'done' : '') + '">' + (i + 1) + '. ' + U.esc(f) + '</span>'; }).join('') + '</div>' +
        '<div class="tbl-cap">触发方式：定期监测 / 业务事件触发 / 阈值触发 / 供应风险触发 / 需求变化触发 / 执行偏差触发</div></div>' +
        '<div class="grid c4" style="margin:14px 0">' +
        U.kpiRow([{ label: '候选策略', value: cands.length + ' 条', sub: '待审批 ' + cands.filter(function (c) { return c.status === '待审批'; }).length + ' · 已批准 ' + cands.filter(function (c) { return c.status !== '待审批'; }).length },
          { label: '正式策略', value: M.STRATEGIES.length + ' 条', sub: '覆盖七类策略' },
          { label: '问题类型分布', value: cands.map(function (c) { return c.diagType; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).length + ' 类', sub: '策略不合理 / 执行偏离 / 数据问题' },
          { label: '已有 PR/PO', value: M.PRS.length + ' / ' + M.POS.length, sub: '不因策略更新被静默修改' }]).replace(/<div class="grid c4">/, '').replace(/<\/div>$/, '') + '</div>' +
        U.table({ head: ['候选编号', '名称', '类别', '基于正式策略', '触发方式', '问题类型', '问题描述', '建议调整', '状态', '提交人 / 时间'],
          rows: cands.map(function (c) { return [c.id, c.name, c.type, c.base, c.trigger, c.diagType, c.problem, c.change, c.status, c.submitter + ' · ' + c.submittedAt]; }),
          rowAttr: function (r) { return 'data-code="' + r[0] + '" data-kind="cand"'; }, clickCol: 0,
          note: '点击候选策略查看：问题诊断 / 模拟测算（含假设与缺口）/ 审批动作' }) +
        '<div class="grid c2" style="margin-top:14px">' +
        '<div class="card"><h3>效果验证（发布后持续跟踪）</h3>' + U.hbars(cands.filter(function (c) { return c.status.indexOf('已批准') >= 0; }).length ? [{ name: 'CD-04 释放围栏按 LT 分级（已批准）', value: 12 }, { name: 'CD-01 安全库存上调（待审批）', value: 0 }] : [{ name: '暂无已发布策略可验证', value: 0 }], '') +
        '<div class="tbl-cap">效果验证对比「策略目标 / 预计效果 / 实际效果 / 偏差 / 改善情况」，结果回流到策略优化流程</div></div>' +
        '<div class="card"><h3>版本管理</h3>' + U.table({ head: ['策略', '当前版本', '状态', '最近变更', '审批人'],
          rows: M.STRATEGIES.slice(0, 6).map(function (s) { return [s.id + ' ' + s.name, s.version, s.status, s.history[0].why + '（' + s.history[0].at + '）', s.approvedBy]; }),
          note: '候选策略 / 待审批 / 已批准 / 已发布 / 历史版本严格区分；正式策略是唯一可调用版本' }) + '</div></div>';
    },
    after: function (host, params, tab) {
      tab = tab || 'sys'; hook();
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('strategy', { tab: t.dataset.tab }); }; });
      var kw = U.$('#f-kw', host), ty = U.$('#f-type', host), ct = U.$('#f-cat', host), cl = U.$('#f-clear', host);
      if (kw) kw.oninput = function () { FIL[tab].kw = kw.value; U.paintView(); };
      if (ty) ty.onchange = function () { FIL[tab].type = ty.value; U.paintView(); };
      if (ct) ct.onchange = function () { FIL[tab].cat = ct.value; U.paintView(); };
      if (cl) cl.onclick = function () { FIL[tab] = { type: '', kw: '', cat: '' }; U.paintView(); };
      U.$$('.card[data-type]', host).forEach(function (c) { c.onclick = function () { FIL.sys.type = c.dataset.type; U.paintView(); }; });
      stratClick(host);
    }
  });
})(window);
