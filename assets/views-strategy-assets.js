/* ============================================================================
 * v0.7 新增：策略资产 + 策略验证（共建成策略的沉淀与复核）
 *   —— 复用 SLAB（共建数据层）与 ENG（版本 / 追溯链）；不新造证据链
 *   —— ST-01..16 作为「历史策略资产」保留，原「策略体系」页仍可打开（未删除）
 * ⚠ 全部为前端 Mock；页面标注「演示数据」。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK, ENG = global.ENG, S = global.SLAB;

  function tabs(tab, list) {
    return '<div class="tabs">' + list.map(function (t) {
      return '<span class="tab ' + (t.id === tab ? 'active' : '') + '" data-tab="' + t.id + '">' + U.esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  function demoTag() { return U.tag('演示数据 · 未接真实后端', 'demo'); }
  function vtag(s) {
    return s === '验证通过' ? U.statusTag('正常') : s === '验证未通过' ? U.statusTag('异常')
      : s === '待业务确认' ? U.statusTag('待确认') : s === '验证不充分' ? U.statusTag('预警') : U.tag(s || '未验证', '');
  }
  /* ST-01..16 → 历史策略资产（只读展示，不改原数据） */
  function legacyRows() {
    return B.STRATEGIES.map(function (s) {
      return { id: s.id, name: s.name, domains: [s.type.replace('策略', '')], form: '—', obj: s.scope,
        verify: '未验证（历史数据）', status: '已发布（历史）', version: s.version, at: s.effective, legacy: true, raw: s };
    });
  }
  function allAssets() {
    var mine = S.assets().map(function (a) {
      return { id: a.id, name: a.name, domains: a.domains.map(S.domainName), form: a.form === 'param' ? '参数型' : '管理型',
        obj: a.obj, verify: a.verifyState, status: a.status, version: a.version, at: a.at, legacy: false, raw: a };
    });
    return mine.concat(legacyRows());
  }
  var F = { kw: '', domain: '', form: '', verify: '', status: '' };
  function assetList() {
    var rows = allAssets();
    if (F.kw) rows = rows.filter(function (r) { return (r.id + r.name + r.obj).indexOf(F.kw) >= 0; });
    if (F.domain) rows = rows.filter(function (r) { return r.domains.join('/').indexOf(F.domain) >= 0; });
    if (F.form) rows = rows.filter(function (r) { return r.form === F.form; });
    if (F.verify) rows = rows.filter(function (r) { return r.verify.indexOf(F.verify) >= 0; });
    if (F.status) rows = rows.filter(function (r) { return r.status.indexOf(F.status) >= 0; });
    return rows;
  }
  function assetDetail(id) {
    var a = S.assets().filter(function (x) { return x.id === id; })[0];
    if (a) {
      var stCls = a.status.indexOf('已停用') >= 0 ? 'bad' : a.status.indexOf('已发布') >= 0 ? 'ok' : a.status.indexOf('草案') >= 0 ? 'warn' : 'b';
      return U.table({ head: ['项', '内容'], rows: [
        ['策略编号 / 名称', a.id + ' ' + a.name], ['来源', a.origin],
        ['业务域', a.domains.map(S.domainName).join(' / ')], ['策略形态', a.form === 'param' ? '参数型' : '管理型'],
        ['适用对象 / 范围', a.obj + '｜' + a.scope], ['策略目标', a.goal],
        ['关键参数', (a.params || []).map(function (p) { return p.name + '：' + p.cur + ' → ' + p.sug + ' ' + p.unit; }).join('；') || '（管理型，无单值参数）'],
        ['分析依据', a.basisText], ['验证方式', a.verifyWay], ['验证状态', a.verifyState + '（' + a.verifyId + '）'],
        ['风险 / 限制', (a.risk || []).join('；') + '｜' + a.limit],
        ['版本依据', '图谱 ' + a.versionsRef.graph + '｜指标 ' + a.versionsRef.metric + '｜数据 ' + a.versionsRef.data],
        ['生效范围', (a.objects || []).length + ' 个物料对象' + ((a.objects || []).length ? '（' + a.objects.slice(0, 6).join(' / ') + ((a.objects || []).length > 6 ? ' …' : '') + '）' : '') + '｜仅对上述对象与业务域生效'],
        ['当前版本 / 更新时间', a.version + '｜' + a.at], ['策略状态', U.tag(a.status, stCls)]
      ], cls: 'compact', note: '证据链可下钻到「数据来源 → 对象 → 指标 → 图谱 → 结论」；历史版本不覆盖。' }) +
        '<div class="mini-h">历史版本与变更记录</div>' +
        U.table({ head: ['版本', '时间', '改动内容'], rows: (a.versions || []).map(function (v) { return [v.v, v.at, v.change]; }) }) +
        '<div class="mini-h">状态流转与确认记录</div>' +
        U.table({ head: ['时间', '动作', '变更', '原因', '操作人'], rows: ((a.changeLog || []).length ? a.changeLog : [{ at: a.at, action: '创建资产', from: '—', to: a.status, reason: '由策略共建保存', by: '采购策略负责人（演示账号）' }]).map(function (c) { return [c.at, c.action, (c.from || '—') + ' → ' + (c.to || '—'), c.reason, c.by]; }),
          note: '策略状态：草案 → 已确认 → 已发布 → 已停用；停用需二次确认，变更全部留痕' }) +
        /* v0.10：生效范围可编辑 */
        '<div class="mini-h">生效范围（决定下游是否读到本策略）</div>' +
        '<div class="actions"><span class="btn sm ghost" data-saact="editobj|' + a.id + '">编辑生效范围</span>' +
        '<span class="ev-note">当前 ' + (a.objects || []).length + ' 个物料对象；变更后备料引用与参数建议立即按新范围生效</span></div>' +
        '<div id="sa-objbox" style="display:none;margin-top:8px">' +
        '<textarea id="sa-obj" style="width:100%;height:74px;border-radius:10px;border:1px solid var(--line-2);padding:8px">' + U.esc((a.objects || []).join(' ')) + '</textarea>' +
        '<div class="filters" style="margin-top:6px"><input id="sa-objs-reason" placeholder="调整原因（必填）" style="flex:1;min-width:180px">' +
        '<span class="btn primary sm" data-saact="saveobj|' + a.id + '">应用生效范围</span>' +
        '<span class="ev-note">按空格 / 逗号分隔物料编码；至少保留 1 个</span></div></div>' +
        /* v0.10：效果验证与回流 */
        '<div class="mini-h">效果验证（落地检查与回流）</div>' +
        (function () {
          var ef = S.effectCheck(a.id);
          if (!ef) return '';
          return '<div class="tbl-cap">效果状态：<b>' + U.esc(ef.state) + '</b>｜策略状态：' + U.esc(a.status) + '｜已确认生效的关键参数 ' + ef.landed + ' / ' + ef.total + '</div>' +
            (ef.rows.length ? U.table({ head: ['对象', '参数', '目标', '参数状态', '当前值', '落地判定'], rows: ef.rows, note: '落地判定 = 关键参数是否已在「业务参数与策略参数」中人工确认生效' }) : '') +
            '<div class="actions"><span class="btn sm ghost" data-saact="effect|' + a.id + '">重新检查落地情况</span>' +
            (ef.state.indexOf('未落地') >= 0 || ef.state.indexOf('部分落地') >= 0 ? '<span class="btn sm primary" data-saact="follow|' + a.id + '">生成优化任务（回流策略共建）</span>' : '<span class="ev-note">落地良好：可在下个周期复算实际效果</span>') +
            '</div><div class="tbl-cap">说明：原型的「实际效果」以<b>关键参数是否确认生效</b>为准（未接真实执行数据）；偏差分析以同一 MOCK 口径回算，不伪造执行结果。</div>';
        })() +
        '<div class="actions" style="margin-top:10px">' +
        '<span class="btn sm primary" data-saact="vr|' + a.verifyId + '">查看验证报告</span>' +
        '<span class="btn sm ghost" data-saact="ev|' + a.id + '">查看证据链</span>' +
        (a.status.indexOf('已发布') < 0 && a.status.indexOf('已停用') < 0 ? '<span class="btn sm ghost" data-saact="publish|' + a.id + '">发布策略</span>' : '') +
        '<span class="btn sm ghost" data-saact="newver|' + a.id + '">创建新版本</span>' +
        '<span class="btn sm ghost" data-saact="disable|' + a.id + '">停用策略</span></div>';
    }
    var st = B.STRATEGIES.filter(function (x) { return x.id === id; })[0];
    if (st) {
      return U.table({ head: ['项', '内容'], rows: [
        ['策略编号 / 名称', st.id + ' ' + st.name], ['来源', '历史策略资产（原型 v0.6 已有数据，未被改写）'],
        ['原始分类', st.type], ['适用范围', st.scope], ['策略目标', st.goal], ['决策依据', st.trigger],
        ['业务规则', st.rules], ['执行动作', st.actions], ['效果评价', st.kpi],
        ['版本 / 状态', st.version + '｜' + st.status], ['审批人 / 时间', st.approvedBy + '｜' + st.approvedAt],
        ['生效时间', st.effective], ['数据来源', st.src]
      ], cls: 'compact', note: '历史策略不参与「共建成策略」的验证流程；如需调整，请用「创建新版本」或在策略共建中重新讨论。' }) +
        '<div class="mini-h">版本与变更记录</div>' +
        U.table({ head: ['版本', '时间', '变更原因', '操作人'], rows: (st.history || []).map(function (h) { return [h.v, h.at, h.why, h.by]; }) }) +
        '<div class="actions" style="margin-top:10px"><span class="btn sm ghost" data-saact="legacy|' + st.id + '">打开原「策略体系」页</span></div>';
    }
    return '<div class="tip">未找到该策略</div>';
  }
  function openAsset(id) {
    U.drawer({ title: U.esc('策略详情 · ' + id), tag: U.tag('策略资产', 'b') + ' ' + demoTag(), kind: 'asset', body: assetDetail(id) });
  }

  /* 验证报告抽屉（策略验证页与策略资产页共用） */
  function openReport(r) {
    U.drawer({ title: U.esc('验证报告 · ' + r.id), tag: vtag(r.state), kind: 'vr',
      body: U.table({ head: ['项', '内容'], rows: [
        ['策略资产', (r.assetId || '—') + ' ' + r.name], ['策略版本', r.assetVersion], ['验证时间', r.at],
        ['验证方式', r.mode], ['验证范围', r.weeks + ' 周回测'], ['验证口径', r.method],
        ['数据版本', r.versions.data], ['指标版本', r.versions.metric], ['图谱版本', r.graph],
        ['仍需业务确认', (r.pending || []).join('；') || '无']
      ], cls: 'compact', note: '历史验证报告对应当时的策略版本与数据快照，不会被后续版本覆盖。' }) +
        U.table({ head: ['验证指标', '调整前', '调整后', '结论'], rows: r.rows || [] }) });
  }

  /* ⚠ 抽屉不在 #view 作用域内：动作必须用「抽屉内事件委托」（v0.9 修复 v0.7 的死按钮） */
  var HOOKED = false;
  function hook() {
    if (HOOKED) return; HOOKED = true;
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-saact]'); if (!b) return;
      var db = U.$('#drawerBody'); if (!db || !db.contains(b)) return;
      var a = b.dataset.saact.split('|'), act = a[0], arg = a[1];
      if (act === 'vr') {
        var r = S.reports().filter(function (x) { return x.id === arg; })[0];
        if (r) openReport(r);
        return;
      }
      if (act === 'ev') {
        var as = S.assetOf(arg);
        U.drawer({ title: U.esc('策略证据链 · ' + arg), tag: U.tag('证据链（复用三引擎追溯）', 'b'),
          body: U.table({ head: ['层次', '内容', '版本', '说明'], rows: ENG.trace({ subject: arg + ' ' + (as ? as.name : ''), subjectVer: as ? as.version : '',
            metrics: (as && as.form === 'param' && as.params[0]) ? [as.params[0].id.replace('-*', '')] : [],
            note: '策略依据可逐层追溯到数据来源；图谱更新后历史策略仍指向其固化时记录的版本' }).map(function (t) { return [t.layer, t.item, t.ver, t.note]; }) }) });
        return;
      }
      if (act === 'publish') {
        var p = S.setAssetStatus(arg, '已发布', '人工发布（原型模拟）');
        U.toast(p ? ('已发布策略 ' + arg + ' → 状态：' + p.status + '（下游业务 Agent 可读取）') : '未找到该策略');
        U.closeDrawer(); U.paintView(); openAsset(arg); return;
      }
      if (act === 'newver') {
        var n = S.newVersion(arg, '按需调整（原型模拟）');
        U.toast(n ? ('已创建新版本 ' + arg + ' → ' + n.version + '（状态：草案，历史版本保留）') : '未找到该策略');
        U.closeDrawer(); U.paintView(); openAsset(arg); return;
      }
      if (act === 'disable') {
        U.modal({ title: '确认停用策略', width: 'min(520px, 92vw)', body:
          '<div class="tip">停用后该策略将<b>不再作为下游读取来源</b>（参数建议值与备料引用都会排除它），历史版本与验证报告仍保留可查。</div>' +
          '<div class="actions" style="margin-top:10px"><span class="btn" id="sa-dno">取消</span><span class="btn primary" id="sa-dyes">确认停用</span></div>' });
        setTimeout(function () {
          var y = document.getElementById('sa-dyes'), no = document.getElementById('sa-dno');
          if (no) no.onclick = U.closeModal;
          if (y) y.onclick = function () {
            var d = S.setAssetStatus(arg, '已停用', '人工停用（二次确认）');
            U.closeModal(); U.closeDrawer(); U.paintView();
            U.toast(d ? ('已停用 ' + arg + '：下游引用将自动排除该策略') : '未找到该策略');
          };
        }, 30);
        return;
      }
      if (act === 'legacy') { U.go('strategy', { tab: 'sys' }); return; }
      /* v0.10：生效范围可编辑 */
      if (act === 'editobj') { var box = U.$('#sa-objbox'); if (box) box.style.display = box.style.display === 'none' ? '' : 'none'; return; }
      if (act === 'saveobj') {
        var ta = U.$('#sa-obj'), rs = U.$('#sa-objs-reason');
        var codes = String(ta ? ta.value : '').split(/[\s,，]+/).filter(Boolean);
        var reason = rs ? String(rs.value || '').trim() : '';
        if (!reason) { U.toast('请填写调整原因（生效范围变更必须留痕）'); return; }
        var rr = S.setAssetObjects(arg, codes, reason);
        if (rr && rr.err) { U.toast(rr.err); return; }
        U.toast('生效范围已更新：' + arg + ' → ' + rr.objects.length + ' 个对象（下游读取立即按新范围生效）');
        U.closeDrawer(); U.paintView(); openAsset(arg); return;
      }
      /* v0.10：效果验证与回流 */
      if (act === 'effect') {
        var ef = S.effectCheck(arg);
        U.toast('效果检查：' + (ef ? ef.state + '（' + ef.landed + '/' + ef.total + ' 个对象已落地）' : '无数据'));
        U.closeDrawer(); U.paintView(); openAsset(arg); return;
      }
      if (act === 'follow') {
        var fu = S.makeFollowUp(arg);
        U.toast('已生成优化任务 ' + (fu ? fu.id : '') + '：可在「策略验证 → 效果验证与优化」查看并带回策略共建');
        U.closeDrawer(); U.paintView(); openAsset(arg); return;
      }
    });
  }
  hook();

  /* ============================ 1. 策略资产 ============================ */
  var AS_TABS = [{ id: 'assets', label: '策略资产库' }, { id: 'legacy', label: '历史策略体系' }];
  function assetsPane() {
    var mine = S.assets(), legacy = legacyRows();
    var rows = assetList();
    var domains = [];
    rows.forEach(function (r) { r.domains.forEach(function (d) { if (domains.indexOf(d) < 0) domains.push(d); }); });
    return U.kpiRow([
      { label: '策略总数', value: rows.length, sub: '共建 ' + mine.length + ' · 历史 ' + legacy.length },
      { label: '已确认', value: allAssets().filter(function (r) { return r.status.indexOf('已确认') >= 0; }).length, sub: '由用户确认并沉淀' },
      { label: '待业务确认', value: allAssets().filter(function (r) { return r.verify.indexOf('待业务确认') >= 0; }).length, sub: '存在系统外事实待确认' },
      { label: '已停用', value: allAssets().filter(function (r) { return r.status.indexOf('已停用') >= 0; }).length }]) +
      '<div class="filters" style="margin-top:12px"><input id="sa-kw" placeholder="策略名称 / 编号 / 对象" value="' + U.esc(F.kw) + '">' +
      '<select id="sa-dom"><option value="">全部业务域</option>' + domains.map(function (d) { return '<option ' + (F.domain === d ? 'selected' : '') + '>' + U.esc(d) + '</option>'; }).join('') + '</select>' +
      '<select id="sa-form"><option value="">全部形态</option>' + ['参数型', '管理型', '—'].map(function (d) { return '<option ' + (F.form === d ? 'selected' : '') + '>' + d + '</option>'; }).join('') + '</select>' +
      '<select id="sa-ver"><option value="">全部验证状态</option>' + ['验证通过', '待业务确认', '验证不充分', '未验证（历史数据）'].map(function (d) { return '<option ' + (F.verify === d ? 'selected' : '') + '>' + d + '</option>'; }).join('') + '</select>' +
      '<select id="sa-st"><option value="">全部策略状态</option>' + ['已确认', '已发布（历史）', '已停用', '草案'].map(function (d) { return '<option ' + (F.status === d ? 'selected' : '') + '>' + d + '</option>'; }).join('') + '</select>' +
      '<span class="btn ghost sm" id="sa-clear">清除筛选</span>' +
      '<span class="ev-note">共 ' + rows.length + ' 条｜点击策略名称查看详情</span></div>' +
      U.table({ head: ['策略编号', '策略名称', '业务域', '策略形态', '适用对象', '验证状态', '策略状态', '当前版本', '更新时间'],
        rows: rows.map(function (r) {
          return [r.id, '<span class="ev-btn" data-saopen="' + r.id + '">' + U.esc(r.name) + '</span>', r.domains.join(' / '), r.form, r.obj,
            vtag(r.verify), r.status.indexOf('已停用') >= 0 ? U.tag(r.status, 'bad') : U.tag(r.status, r.status.indexOf('已确认') >= 0 ? 'ok' : ''), r.version, r.at];
        }), raw: true,
        note: '「历史策略资产」来自原型既有数据（ST-01..16），保留原编号与分类，未被改写，也不冒充共建成策略。' });
  }
  function legacyPane() {
    return '<div class="tip" style="margin-bottom:10px">原「策略体系」页（含筛选、详情抽屉、证据链）<b>未被删除</b>：本页下方为只读视图，亦可点「打开原页」进入完整交互页。' +
      '<div class="actions" style="margin-top:8px"><span class="btn primary sm" id="sa-gosys">打开原「策略体系」页</span>' +
      '<span class="btn ghost sm" id="sa-goopt">打开「策略优化与审批」页</span></div></div>' +
      U.table({ head: ['编号', '策略名称', '原始分类', '适用范围', '版本', '状态'], rows: B.STRATEGIES.map(function (s) {
        return [s.id, '<span class="ev-btn" data-saopen="' + s.id + '">' + U.esc(s.name) + '</span>', s.type, s.scope, s.version, s.status];
      }), raw: true, note: '共 ' + B.STRATEGIES.length + ' 条历史策略（原始分类：' + [...new Set(B.STRATEGIES.map(function (s) { return s.type; }))].join(' / ') + '）' });
  }
  U.register('strategya', {
    title: '策略资产', crumb: 'AI采购与供应链策略平台 · 策略 · 策略资产',
    tabs: AS_TABS,
    render: function (p, tab) {
      tab = tab || 'assets';
      var body = tab === 'assets' ? assetsPane() : legacyPane();
      return U.pageHead({ title: '策略资产', tags: [U.tag('用户与 AI 共建后沉淀', 'b'), demoTag()],
        brief: '共建策略与历史策略资产；列表只保留判断所需字段，参数与证据进入详情。',
        longNote: '<b>两类资产要分清</b>：① <b>共建策略（SA-xxxx）</b>——在「策略共建」中与 AI 共同形成、经验证并确认后沉淀，<b>可被参数与下游读取、可创建新版本 / 停用</b>；② <b>历史策略资产（ST-01..16）</b>——原型既有数据，<b>只读展示、保留原编号与分类</b>，不参与共建验证流程。策略资产不是预设目录。<br><br><b>信息分层</b>：适用对象明细、全部参数、证据清单与版本历史进入详情；筛选采用「常用筛选 + 高级筛选」。' }) +
        tabs(tab, AS_TABS) + body;
    },
    after: function (host, p, tab) {
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('strategya', { tab: t.dataset.tab }); }; });
      var kw = U.$('#sa-kw', host); if (kw) kw.oninput = function () { F.kw = kw.value; U.paintView(); };
      var dm = U.$('#sa-dom', host); if (dm) dm.onchange = function () { F.domain = dm.value; U.paintView(); };
      var fm = U.$('#sa-form', host); if (fm) fm.onchange = function () { F.form = fm.value; U.paintView(); };
      var vr = U.$('#sa-ver', host); if (vr) vr.onchange = function () { F.verify = vr.value; U.paintView(); };
      var st = U.$('#sa-st', host); if (st) st.onchange = function () { F.status = st.value; U.paintView(); };
      var cl = U.$('#sa-clear', host); if (cl) cl.onclick = function () { F = { kw: '', domain: '', form: '', verify: '', status: '' }; U.paintView(); };
      var g1 = U.$('#sa-gosys', host); if (g1) g1.onclick = function () { U.go('strategy', { tab: 'sys' }); };
      /* v0.17：原「策略优化与审批」已并入「策略验证与优化」，此处跳转改指该入口的「候选方案与升版」页签 */
      var g2 = U.$('#sa-goopt', host); if (g2) g2.onclick = function () { U.go('strategyverify', { tab: 'candid' }); };
      U.$$('[data-saopen]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); openAsset(b.dataset.saopen); }; });
    }
  });

  /* ============================ 2. 策略验证 ============================ */
  function verifyList() {
    var vr = S.reports();
    return U.kpiRow([
      { label: '验证报告', value: vr.length, sub: '共建成策略的验证记录' },
      { label: '验证通过', value: vr.filter(function (r) { return r.state === '验证通过'; }).length },
      { label: '待业务确认', value: vr.filter(function (r) { return r.state === '待业务确认'; }).length },
      { label: '验证不充分', value: vr.filter(function (r) { return r.state === '验证不充分'; }).length }]) +
      (vr.length ? U.table({ head: ['报告编号', '策略资产', '策略版本', '验证时间', '验证方式', '回测范围', '验证状态', '绑定版本', '操作'],
        rows: vr.map(function (r) {
          return [r.id, r.assetId + ' ' + r.name, r.assetVersion, r.at, r.mode, r.weeks + ' 周', vtag(r.state),
            '图谱 ' + r.graph + '｜指标 ' + r.versions.metric + '｜数据 ' + r.versions.data,
            '<span class="ev-btn" data-svr="' + r.id + '">查看报告</span>'];
        }), raw: true,
        note: '每次验证绑定具体策略版本与数据 / 指标 / 图谱版本；策略内容变化后，原验证结果不自动视为新版本的验证结果。' })
        : '<div class="card"><h3>尚无验证记录</h3><div class="tip">请在「策略共建」中提出业务问题 → 形成草案 → <b>执行验证</b> → 保存为策略资产，验证报告会自动出现在这里。</div></div>') +
      '<div class="mini-h">验证方式（原型规则式）</div>' +
      U.table({ head: ['方式', '适用条件', '本次状态'], rows: [
        ['A · AI 自动验证', '有足够历史数据且口径明确可回测（如安全库存覆盖模拟）', U.statusTag('已支持')],
        ['B · 业务人员验证', '相关事实无法从系统数据可靠获得（供应商未来产能 / 合同承诺 / 现场条件）', U.statusTag('待确认')],
        ['C · 混合验证', 'AI 先算可计算部分，业务人员确认外部事实', U.statusTag('已支持')]
      ], note: '不能因为数据不足就判定「验证失败」：数据不足一律记为「验证不充分」或「待业务确认」。' });
  }
  /* v0.10：效果验证与优化（策略发布后的落地检查与回流） */
  function effectPane() {
    var all = S.assets(), fu = S.followUps();
    var pub = all.filter(function (a) { return a.status.indexOf('已发布') >= 0; });
    var rows = all.map(function (a) {
      var ef = S.effectCheck(a.id);
      return [a.id, '<span class="ev-btn" data-saopen="' + a.id + '">' + U.esc(a.name) + '</span>', a.status, a.verifyState,
        ef ? ef.state : '—', ef && ef.total ? (ef.landed + ' / ' + ef.total) : '（管理型）', a.version, a.at];
    });
    return U.kpiRow([
      { label: '已发布策略', value: pub.length, sub: '作为下游读取来源' },
      { label: '落地良好', value: all.filter(function (a) { var e = S.effectCheck(a.id); return e && e.state.indexOf('全部落地') >= 0; }).length },
      { label: '未落地 / 部分落地', value: all.filter(function (a) { var e = S.effectCheck(a.id); return e && (e.state.indexOf('未落地') >= 0 || e.state.indexOf('部分落地') >= 0); }).length, sub: '关键参数尚未确认生效' },
      { label: '优化任务', value: fu.length, sub: '可带回策略共建' }]) +
      (rows.length ? U.table({ head: ['策略编号', '策略名称', '策略状态', '验证状态', '效果状态', '落地对象', '版本', '更新时间'], rows: rows, raw: true,
        note: '效果状态以「关键参数是否确认生效」为准（原型未接真实执行数据，偏差以同一 MOCK 口径回算）；点名称查看详情与回流操作' })
        : '<div class="card"><h3>尚无策略资产</h3><div class="tip">先在「策略共建」形成并保存策略 → 执行验证 → 发布；发布后这里显示落地检查结果。</div></div>') +
      '<div class="mini-h">优化任务（回流策略共建）</div>' +
      (fu.length ? U.table({ head: ['任务编号', '来源策略', '生成时间', '状态', '说明', '操作'], rows: fu.map(function (f) {
        return [f.id, f.assetId + ' ' + f.name, f.at, f.status, f.note, '<span class="btn sm primary" data-fu="' + f.id + '">带去策略共建</span>'];
      }), raw: true, note: '回流链路：效果未落地 → 生成优化任务 → 带问题回到策略共建 → 形成新版本草案 → 重新验证并发布' })
        : '<div class="tbl-cap">暂无优化任务：效果落地良好，或策略尚未发布。</div>');
  }
  U.register('strategyverify', {
    title: '策略验证', crumb: 'AI采购与供应链策略平台 · 策略 · 策略验证',
    tabs: [{ id: 'vr', label: '验证任务与报告' }, { id: 'effect', label: '效果验证与优化' }],
    render: function () {
      var tab = (arguments[1] || 'vr');
      return U.pageHead({ title: '策略验证', tags: [U.tag('验证绑定策略版本', 'b'), demoTag()],
        brief: '验证绑定策略版本；只有通过验证的策略才允许保存为正式策略资产。',
        longNote: '验证不是装饰模块：<b>只有通过验证（AI 自动 / 业务确认 / 混合）的策略才允许保存为正式策略资产</b>；验证状态区分「验证通过 / 未通过 / 不充分 / 待业务确认」。<br><br>' +
          '<b>四类验证必须分开</b>：策略合理性 / 数据充分性 / 模型可靠性 / 执行条件是否具备——<b>不能把数据不足显示为策略错误</b>。<br><br>' +
          '<b>信息分层</b>：首屏保留验证任务与结论；验证报告明细、依据数据版本与调整记录进入详情。' }) +
        tabs(tab, [{ id: 'vr', label: '验证任务与报告' }, { id: 'effect', label: '效果验证与优化' }]) +
        (tab === 'effect' ? effectPane() : verifyList());
    },
    after: function (host, p, tab) {
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('strategyverify', { tab: t.dataset.tab }); }; });
      U.$$('[data-fu]', host).forEach(function (b) {
        b.onclick = function () {
          var f = S.followUps().filter(function (x) { return x.id === b.dataset.fu; })[0];
          if (!f) return;
          U.go('strategylab', {});
          if (global.SLAB) global.SLAB.intake(f.question, {});
          U.toast('已把优化任务带入策略共建（' + f.id + '）：' + f.assetId);
        };
      });
      U.$$('[data-svr]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var r = S.reports().filter(function (x) { return x.id === b.dataset.svr; })[0];
          if (r) openReport(r);
        };
      });
    }
  });

  /* 供其它模块（如策略主动备料）点进策略资产 / 验证报告 */
  global.STRATASSET = { openAsset: openAsset, openReport: openReport };
})(window);
