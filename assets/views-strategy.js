/* ============================================================================
 * 视图 3 · 策略管理（策略体系 / 策略参数 / 策略优化与审批）
 * ⚠ 正式策略与候选策略严格区分；候选策略未经人工审批不得替换正式策略；
 *   已有 PR/PO 不因策略更新被静默修改。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, M = global.MOCK, SLAB = global.SLAB;
  var FIL = { sys: { type: '', kw: '' }, par: { kw: '', cat: '', nat: '' } };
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
      var nat = SLAB.paramNature(p), sug = SLAB.paramSuggest(p), logs = SLAB.paramLogs(p.id);
      var pst = SLAB.paramState(p.id), ch = SLAB.paramChangeOf(p.id);
      var pbody = U.table({ head: ['项', '内容'], rows: [['参数编号', p.id], ['参数名称', p.name],
        ['参数性质', nat.nature + (nat.sure ? '' : '（待业务确认）')], ['性质判定依据', nat.why],
        ['适用对象', p.obj], ['适用范围', p.scope], ['当前值', p.value],
        ['建议 / 审批状态', (ch && ch.state === '待审批') ? ('业务参数变更待审批（新值 ' + ch.value + '，依据：' + ch.source + '）') : pst.state + (sug ? '（建议值 ' + sug.value + ' 来自 ' + sug.from + '）' : '')],
        ['AI 建议值', sug ? (sug.value + '　来自 ' + sug.from + '（' + sug.state + '）') : '—'],
        ['计算依据', p.basis], ['数据来源', p.src], ['生效时间', p.effective], ['版本', p.version], ['数据缺口', p.gap || '无']] }) +
        (p.gap ? '<div class="tip" style="margin-top:10px">该参数存在数据缺口：' + U.esc(p.gap) + '（依据不足，相关结论按降级处理）</div>' : '') +
        /* v0.10：策略参数走「确认/驳回」；业务参数只能走「变更申请 → 人工审批」 */
        (nat.nature === '策略参数'
          ? (sug ? '<div class="actions" style="margin-top:10px"><input id="sa-p-reason" placeholder="确认原因（必填）" style="flex:1;min-width:180px">' +
            '<span class="btn primary sm" data-paramok="' + U.esc(p.id) + '">确认建议值并生效（' + U.esc(sug.value) + '）</span>' +
            '<span class="btn sm ghost" data-paramrej="' + U.esc(p.id) + '">驳回建议</span>' +
            '<span class="ev-note">确认后该策略参数生效；来源策略停用则自动失效</span></div>'
            : '<div class="tip" style="margin-top:10px">当前没有可确认的建议值（来源策略需为「已确认 / 已发布」，草案与已停用的策略不产生建议）。</div>')
          : '<div class="mini-h">业务参数变更申请（不接受 AI 覆盖）</div>' +
          (ch && ch.state === '待审批'
            ? '<div class="actions"><span class="btn primary sm" data-pcdec="' + U.esc(p.id) + '|1">批准变更（→ ' + U.esc(ch.value) + '）</span>' +
              '<span class="btn sm ghost" data-pcdec="' + U.esc(p.id) + '|0">驳回变更</span><span class="ev-note">依据来源：' + U.esc(ch.source) + '｜原因：' + U.esc(ch.reason) + '</span></div>'
            : '<div class="filters"><input id="pc-value" placeholder="变更后的值（必填）" style="flex:1;min-width:150px">' +
              '<input id="pc-src" placeholder="依据来源（合同 / 主数据 / 业务约定，必填）" style="flex:1;min-width:190px">' +
              '<input id="pc-reason" placeholder="变更原因（必填）" style="flex:1;min-width:150px">' +
              '<span class="btn primary sm" data-pchange="' + U.esc(p.id) + '">发起变更申请</span></div>' +
              '<div class="tbl-cap">业务参数是业务事实或约束：AI 只能提出建议，<b>不得自行覆盖</b>；变更必须由人工发起、填写依据来源并审批（原型内不写回主数据）。</div>')) +
        (logs.length ? '<div class="mini-h">修改 / 审批记录</div>' + U.table({ head: ['时间', '动作', '值', '来源 / 依据', '原因', '操作人'], rows: logs.map(function (l) { return [l.at, l.action, l.value, l.from || '—', l.reason, l.by || '—']; }) }) : '') +
        '<div class="ev-sec" style="margin-top:12px"><div class="k">依据（证据链）</div><div class="v">' + U.renderEvidence(M.EV.EV('策略参数库（演示）',
          ['参数 ' + p.id + '：' + p.name + ' = ' + p.value, '适用对象：' + p.obj + '｜范围：' + p.scope, '生效 ' + p.effective + '，版本 ' + p.version],
          p.scope, ['参数值来源：' + p.basis, '数据来源：' + p.src], '参数按适用对象与范围生效；不同 SKU / 材料 / 供应商 / 工厂可使用不同参数',
          '安全库存为库存目标，不叠加为需求；与备料计算同源（同一函数）'), p.gap ? '降级' : '正常', p.gap || '') + '</div></div>';
      U.drawer({ title: U.esc('参数详情 · ' + p.id + ' ' + p.name), tag: U.tag(nat.nature, nat.nature === '业务参数' ? 'b' : '') + ' ' + (p.gap ? U.tag('数据缺口', 'warn') : ''), kind: 'strategy', body: pbody });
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
      /* v0.10：参数详情抽屉里的动作必须走「抽屉内事件委托」（按钮不在 #view 作用域内） */
      var pb = e.target.closest('[data-paramok],[data-paramrej],[data-pchange],[data-pcdec]');
      if (pb) {
        var db = U.$('#drawerBody');
        if (!db || !db.contains(pb)) return;
        var gv = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
        if (pb.dataset.paramok) {
          var p1 = M.PARAMS.filter(function (x) { return x.id === pb.dataset.paramok; })[0];
          var rsn = gv('sa-p-reason');
          if (!rsn) { U.toast('请填写确认原因（参数确认必须留痕）'); return; }
          var r1 = SLAB.paramApprove(p1.id, rsn);
          if (r1 && r1.err) { U.toast(r1.err); return; }
          U.toast('策略参数已确认生效：' + p1.id + ' → ' + r1.value + '（原型内 Mock，不写入 SAP 主数据）');
          U.closeDrawer(); U.paintView(); return;
        }
        if (pb.dataset.paramrej) {
          var p2 = M.PARAMS.filter(function (x) { return x.id === pb.dataset.paramrej; })[0];
          SLAB.paramReject(p2.id, '人工驳回（原型模拟）');
          U.toast('已驳回建议值：' + p2.id + '（留痕，参数保持当前值）');
          U.closeDrawer(); U.paintView(); return;
        }
        if (pb.dataset.pchange) {
          var pid = pb.dataset.pchange;
          var r2 = SLAB.paramChangeApply(pid, gv('pc-value'), gv('pc-src'), gv('pc-reason'));
          if (r2 && r2.err) { U.toast(r2.err); return; }
          U.toast('已发起业务参数变更申请：' + pid + ' → ' + r2.value + '（待人工审批）');
          U.closeDrawer(); U.paintView(); return;
        }
        if (pb.dataset.pcdec) {
          var a2 = pb.dataset.pcdec.split('|');
          SLAB.paramChangeDecide(a2[0], a2[1] === '1', '人工' + (a2[1] === '1' ? '批准' : '驳回') + '（原型模拟）');
          U.toast('业务参数变更已' + (a2[1] === '1' ? '批准' : '驳回') + '：' + a2[0] + '（原型内不改写主数据，仅留痕）');
          U.closeDrawer(); U.paintView(); return;
        }
      }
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
    /* v0.16：原「策略优化与审批」并入「策略验证与优化」（strategyverify）；本视图只保留 策略体系 / 业务参数与策略参数。
     * 原 optPane() 逻辑保留未挂载（避免删除既有候选策略数据与展示能力），但导航与页签不再暴露「审批」概念。 */
    tabs: [{ id: 'sys', label: '策略体系' }, { id: 'par', label: '业务参数与策略参数' }],
    render: function (params, tab) {
      tab = tab || 'sys'; hook();
      if (tab === 'sys') {
        var f = FIL.sys, rows = M.STRATEGIES.slice();
        if (f.type) rows = rows.filter(function (s) { return s.type === f.type; });
        if (f.kw) rows = rows.filter(function (s) { return (s.id + s.name + s.scope).indexOf(f.kw) >= 0; });
        return U.pageHead({ title: '策略体系', tags: [U.tag('七类策略 · 正式策略', 'b'), U.tag('演示数据', 'demo')],
          brief: '七类正式策略全景：按类型筛选，查看详情与依据链。',
          longNote: '策略体系展示正式生效的策略；每条策略的适用范围、参数、依据链与版本在其详情中。<br><br><b>信息分层</b>：列表只保留判断所需字段（编号 / 名称 / 类型 / 范围 / 状态），全部参数与证据进入详情。' }) + tabsHtml(tab) +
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
        if (g.nat) list = list.filter(function (p) { return SLAB.paramNature(p).nature === g.nat; });
        var natS = SLAB.paramNatureStats();
        var withSug = M.PARAMS.filter(function (p) { return !!SLAB.paramSuggest(p); }).length;
        var ps = SLAB.paramStats();
        return U.pageHead({ title: '业务参数与策略参数', tags: [U.tag('按对象/范围生效 · 不同对象参数可不同', 'b'), U.tag('演示数据', 'demo')],
          brief: '参数规模、待确认建议与生效状态；业务参数不接受 AI 覆盖。',
          longNote: '参数按对象 / 范围生效，不同对象参数可不同。<br><br><b>硬约束</b>：业务参数<b>不接受 AI 覆盖</b>，只能发起变更申请（必填依据来源）→ 人工审批；策略参数可在人工确认后生效；来源策略停用后其建议自动失效。<br><br><b>信息分层</b>：首屏保留参数规模与待确认项；口径与阈值、审批记录进入抽屉。' }) + tabsHtml(tab) +
          U.statBar([{ label: '参数总数', value: natS.total, sub: '业务 ' + natS.biz + ' · 策略 ' + natS.strat + ' · 待确认归属 ' + natS.unsure },
            { label: '待确认建议', value: ps.pending, sub: '策略资产带来的建议值（确认后才生效）' },
            { label: '已生效', value: ps.active, sub: '策略参数已人工确认' },
            { label: '待审批 / 已失效', value: ps.awaiting + ' / ' + ps.expired, sub: '业务参数变更申请 / 来源策略停用导致失效' }]) +
          '<div class="actions" style="margin:10px 0"><span class="btn sm ghost" id="slab-rules">查看口径与阈值</span>' +
          '<span class="ev-note">口径集中定义，避免同一含义多处不同数值；正式取值由后台配置</span></div>' +
          '<div class="tip" style="margin:12px 0">两类参数分开管理：<b>业务参数</b>是业务事实或约束（来自主数据 / 合同 / 业务约定），<b>AI 不得自行修改</b>；<b>策略参数</b>由分析或策略建议形成，<b>必须经过验证与确认</b>才可生效。安全库存是<b>库存目标</b>，不叠加为需求。</div>' +
          '<div class="filters"><input id="f-kw" placeholder="搜索参数名 / 适用对象" value="' + U.esc(g.kw) + '">' +
          '<select id="f-cat"><option value="">全部范围</option>' + ['材料', '供应商', '计划', '采购', '需求', '供应', '库存'].map(function (x) { return '<option ' + (g.cat === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<select id="f-nat"><option value="">全部性质</option>' + ['业务参数', '策略参数'].map(function (x) { return '<option ' + (g.nat === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<span class="ev-note">共 ' + list.length + ' 项参数（自动初判性质，未匹配规则的一律标「待业务确认」）</span></div>' +
          U.table({ head: ['参数编号', '参数名称', '参数性质', '建议 / 审批状态', '当前值', 'AI 建议值', '适用范围', '计算依据', '数据来源', '生效时间', '版本'],
            rows: list.map(function (p) {
              var nat = SLAB.paramNature(p), sug = SLAB.paramSuggest(p);
              var st = SLAB.paramState(p.id).state, ch = SLAB.paramChangeOf(p.id);
              var stTag = st.indexOf('已批准') >= 0 ? U.statusTag('正常') : st.indexOf('已失效') >= 0 ? U.statusTag('异常') : st.indexOf('已驳回') >= 0 ? U.tag(st, 'bad') : (sug ? U.tag('待确认建议', 'warn') : U.tag('未确认', ''));
              if (ch && ch.state === '待审批') stTag = U.tag('业务参数变更待审批', 'warn');
              return [p.id, p.name, nat.nature + (nat.sure ? '' : U.tag('待确认', 'warn')), (ch && ch.state === '待审批') ? stTag : stTag, p.value,
                sug ? sug.value + '（' + sug.from + '）' : '—', p.scope, p.basis, p.src, p.effective, p.version];
            }), raw: true,
            rowAttr: function (r) { return 'data-code="' + r[0] + '" data-kind="par"'; }, clickCol: 0,
            note: '点击行查看参数详情（性质判定依据 / 建议值 / 确认动作 / 证据链）；参数修改必须留痕，AI 建议不自动覆盖业务参数' });
      }
      /* 策略优化与审批 */
      var flow = ['数据获取', '数据建模与画像', '经营状态监测', '策略触发条件检测', '问题诊断', '候选策略生成', '模拟测算与效果评估', '人工审批', '正式策略发布', '效果验证'];
      var cands = M.CANDIDATES;
      return U.pageHead({ title: '策略优化与审批', tags: [U.tag('候选策略未经审批不得生效', 'warn'), U.tag('演示数据', 'demo')],
        brief: '闭环流程与候选策略审批：候选策略未经人工审批不得生效。',
        longNote: '闭环流程（后台持续运行，不依赖用户提问）：数据获取 → 数据建模与画像 → 经营状态监测 → 策略触发条件检测 → 问题诊断 → 候选策略生成 → 模拟测算与效果评估 → 人工审批 → 正式策略发布 → 效果验证。<br><br><b>触发方式</b>：定期监测 / 业务事件 / 阈值 / 供应链风险 / 需求变化 / 执行偏差。<br><br><b>信息分层</b>：首屏保留流程状态与候选策略清单；测算过程、评估依据与审批记录进入详情。' }) + tabsHtml(tab) +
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
      var nt = U.$('#f-nat', host); if (nt) nt.onchange = function () { FIL[tab].nat = nt.value; U.paintView(); };
      if (cl) cl.onclick = function () { FIL[tab] = { type: '', kw: '', cat: '', nat: '' }; U.paintView(); };
      var rb = U.$('#slab-rules', host);
      if (rb) rb.onclick = function () {
        var R = SLAB.RULES;
        U.drawer({ title: '口径与阈值（集中定义 · 演示默认值）', tag: U.tag('可配置', 'b'),
          body: U.table({ head: ['项', '值', '说明'], rows: [
            ['加急采购可补救门槛', '≤' + R.ltFixableDays + ' 天', '缺料材料采购提前期在此范围内才判定为「可补救」'],
            ['安全库存覆盖目标上限', R.safetyCapDays + ' 天', '且不低于当前值，避免过度囤积'],
            ['安全库存压力系数上限', String(R.safetyStressCap), '需求波动 CV 与缺口频率的加权上限'],
            ['齐套异常判定', '<' + R.kittingBad + '%', '委外订单齐套率低于此值计为异常'],
            ['齐套预警阈值', '<' + R.kittingWarn + '%', '开工前 7 天触发预警'],
            ['呆滞处置审批门槛', '≥' + R.staleApprovalWan + ' 万元', '单笔达门槛走评审'],
            ['提前采购窗口', '提前期 × ' + (R.earlyWindowPct * 100) + '%', '长周期材料的提前启动比例'],
            ['MOQ 合理性口径', '未来 ' + R.moqNeedMonths + ' 个月需求', 'MOQ 大于该需求才判定为偏高'],
            ['呆滞回测期', R.staleSimMonths + ' 个月', '分层处置模拟期'],
            ['需求类回测周数', R.verifyWeeks + ' 周', '安全库存等需求类验证口径']
          ], cls: 'compact', note: '以上为原型演示默认值（集中定义，避免同一含义多处不同数值）；正式取值应由后台配置服务管理' }) });
      };
      U.$$('.card[data-type]', host).forEach(function (c) { c.onclick = function () { FIL.sys.type = c.dataset.type; U.paintView(); }; });
      stratClick(host);
    }
  });
  /* v0.9：供其它模块（如策略主动备料）点开正式策略详情 */
  global.STRATVIEW = { openStrategy: openStrategy };
})(window);
