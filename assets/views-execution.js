/* ============================================================================
 * 视图 4 · 备料与执行（策略主动备料 / 采购执行）
 * ⛔ 本平台不建设「生产需求驱动备料」：FCST / 生产计划 / BOM 仅作为外部数据输入。
 * ⚠ 采购建议 ≠ 采购订单；PR/PO 操作必须经人工确认（原型为模拟）。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, M = global.MOCK;
  var FIL = { prep: { scene: '', mat: '' }, exe: { st: '', kw: '' } };
  var PREP = null;
  function prep() { if (!PREP) PREP = M.prepAdvice({ weeks: 8 }); return PREP; }

  function tabsHtml(tab) {
    return '<div class="tabs">' + U.viewDef('execution').tabs.map(function (t) {
      return '<span class="tab ' + (t.id === tab ? 'active' : '') + '" data-tab="' + t.id + '">' + U.esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  function openAdvice(row) {
    var body = U.kpiRow([{ label: '建议对象', value: row.mat + ' ' + row.name }, { label: '建议动作', value: row.actions.join(' / '), sub: '建议时间：' + row.orderBy },
      { label: '建议数量', value: row.qtySug === null ? '依据不足' : U.num(row.qtySug) + ' ' + row.unit, sub: row.qtySug === null ? '缺失项：' + (row.lack || '提前期/产能数据缺失') : 'MOQ ' + row.moq + ' / MPQ ' + row.mpq + ' 圆整后' },
      { label: '适用供应商', value: row.supplier + ' ' + row.supplierName, sub: row.single ? '单一来源' : '多源' }]) +
      '<div class="ev-sec"><div class="k">触发原因（对应 ' + row.scenario.length + ' 类场景）</div><div class="v"><ul>' +
      row.triggers.map(function (t, i) { return '<li>[' + row.scenario[i] + '] ' + U.esc(M.SCENARIOS[row.scenario[i]]) + '：' + U.esc(t) + '</li>'; }).join('') + '</ul></div></div>' +
      '<div class="ev-sec"><div class="k">计算与约束</div><div class="v">' + U.table({ head: ['项', '数值'], rows: [['需求（未来 8 周已确认）', U.num(row.need) + ' ' + row.unit], ['可用（扣已分配）', U.num(row.usable)], ['安全库存目标', row.target], ['有效在途', U.num(row.effTransit)], ['缺口', U.num(row.gap) + ' ' + row.unit], ['库存判定', row.judge], ['DOS', row.dos + ' 天']] }) +
      '<div class="tbl-cap">安全库存为目标而非额外需求；缺口为负表示现有供应可覆盖</div></div></div>' +
      '<div class="ev-sec"><div class="k">相关策略与风险约束</div><div class="v"><ul>' +
      (function () {
        /* v0.9：策略引用升级为「id + 版本」，可点开；并列出适用的共建策略资产 */
        var refs = row.strategyRefs || [];
        var sa = (global.SLAB && global.SLAB.assetsFor) ? global.SLAB.assetsFor(row.mat) : [];
        var l1 = refs.length ? refs.map(function (r) {
          return '<span class="ev-btn" data-stref="' + U.esc(r.id) + '">' + U.esc(r.id + ' ' + r.name + '（' + r.version + '）') + '</span>';
        }).join(' ') : U.esc(row.strategyRef || '—');
        var l2 = sa.length ? sa.map(function (a) {
          return '<span class="ev-btn" data-saasset="' + U.esc(a.id) + '">' + U.esc(a.id + ' ' + a.name + '（' + a.version + ' · ' + a.verifyState + ' · ' + a.status + '）') + '</span>';
        }).join(' ') : '暂无（可在「策略共建」中形成并发布）';
        return '<li>相关正式策略：' + l1 + '</li>' +
          '<li>适用共建策略：' + l2 + '</li>' +
          '<li class="ev-note">历史文本引用（兼容保留）：' + U.esc(row.strategyRef || '—') + '</li>';
      })() +
      '<li>主供应商交付及时率：' + (row.onTime === null ? '暂无数据' : row.onTime + '%') + '</li>' +
      '<li>风险与约束：' + U.esc(row.trust === '正常' ? '数据充分，可按建议数量提交人工确认' : '依据不足（' + row.lack + '），仅给方向、不给伪精确数量') + '</li></ul></div></div>' +
      '<div class="ev-sec"><div class="k">后续动作</div><div class="v"><div class="actions"><span class="btn primary" data-confirm="' + U.esc(row.mat) + '">生成采购建议并提交人工确认</span><span class="btn ghost" data-reject="' + U.esc(row.mat) + '">暂缓</span></div></div></div>';
    U.drawer({ title: U.esc('主动备料建议 · ' + row.mat + ' ' + row.name), tag: U.tag('策略主动备料建议（未执行）', 'warn'), kind: 'advice', body: body });
  }
  var HOOKED = false;
  function hook() {
    if (HOOKED) return; HOOKED = true;
    document.addEventListener('click', function (e) {
      var cf = e.target.closest('[data-confirm]');
      if (cf) { U.toast('已模拟提交人工确认（' + cf.dataset.confirm + '）：原型不写入真实 SAP，采购建议 ≠ 采购订单'); return; }
      var rj = e.target.closest('[data-reject]');
      if (rj) { U.toast('已模拟置为「暂缓采购」（' + rj.dataset.reject + '）；后续进入库存处置评估'); return; }
      /* v0.9：从备料建议点进策略（正式策略 / 共建策略资产） */
      var sr = e.target.closest('[data-stref]');
      if (sr) {
        if (global.STRATVIEW) global.STRATVIEW.openStrategy(sr.dataset.stref, 'sys');
        else U.toast('策略模块未就绪');
        return;
      }
      var sa = e.target.closest('[data-saasset]');
      if (sa) {
        if (global.STRATASSET) global.STRATASSET.openAsset(sa.dataset.saasset);
        else U.toast('策略资产模块未就绪');
        return;
      }
      var ge = e.target.closest('[data-gev]');
      if (ge) {
        var code = ge.dataset.gev;
        U.showEvidence('执行跟踪证据 · ' + code, M.EV.EV('SAP 采购订单 + 收货记录 + 委外发料记录（演示）',
          ['单据 ' + code + '：' + ge.dataset.detail,
            '状态流转：策略建议 → 人工确认 → 采购需求 → PR → PO → 供应商确认 → 交付 → 到货'],
          '单据 ' + code, '执行偏差 = 实际 − 承诺；逾期 = 实际到货日晚于承诺交期', '逐笔比对承诺 / 实际交期与数量',
          '与采购执行表和供应商画像同源'), '正常', '', U.tag('执行反馈', 'b'));
      }
    });
  }

  U.register('execution', {
    title: '备料与执行', crumb: 'AI采购与供应链策略平台 · 备料与执行（策略主动备料 / 采购执行）',
    tabs: [{ id: 'prep', label: '策略主动备料' }, { id: 'exe', label: '采购执行' }],
    render: function (params, tab) {
      tab = tab || 'prep'; hook();
      var list = prep();
      if (tab === 'prep') {
        var f = FIL.prep, rows = list;
        if (f.scene) rows = rows.filter(function (r) { return r.scenario.indexOf(f.scene) >= 0; });
        if (f.mat) rows = rows.filter(function (r) { return r.mat === f.mat; });
        var sceneCnt = {}; list.forEach(function (r) { r.scenario.forEach(function (k) { sceneCnt[k] = (sceneCnt[k] || 0) + 1; }); });
        return U.pageHead({ title: '策略主动备料', tags: [U.tag('由经营数据 + 供应风险 + 正式策略驱动', 'b'), U.tag('演示数据', 'demo')],
          brief: '依据需求趋势、库存与在途、提前期波动、供应商风险与正式策略，识别需要提前行动的材料。',
          longNote: '主动备料<b>不是</b>把生产计划转换成物料需求，也<b>不是</b>计划模块的下游延伸：它依据长期需求趋势、历史消耗、有效库存、在途、采购承诺、提前期与波动、MOQ/MPQ、供应商产能与单源风险、安全库存目标与<b>正式策略</b>来识别需要提前行动的材料。<br><br><b>信息分层</b>：首屏保留场景命中与建议清单；计算依据、参数取值与证据链进入抽屉。' }) + tabsHtml(tab) +
          '<div class="grid c4" style="margin-bottom:14px">' + Object.keys(M.SCENARIOS).map(function (k) {
            var n = sceneCnt[k] || 0, active = (f.scene === k ? 'border-top-color:var(--brand)' : '');
            return '<div class="card ' + (active ? 'accent' : '') + '" data-scene="' + k + '" style="cursor:pointer;opacity:' + (n ? 1 : .55) + '"><h3 style="font-size:13px">' + k + ' · ' + U.esc(M.SCENARIOS[k]) + '</h3><p class="hint">命中 ' + n + ' 项材料' + (n ? ' · 点击筛选' : ' · 当前未命中') + '</p></div>';
          }).join('') + '</div>' +
          '<div class="filters"><span class="btn ghost sm" id="f-all">全部材料（' + list.length + '）</span>' +
          '<span class="ev-note">当前筛选：' + (f.scene || '全部') + ' / ' + (f.mat || '全部料号') + '｜共 ' + rows.length + ' 条建议</span>' +
          '<span class="btn primary sm" id="push">把建议推送至采购执行（人工确认后）</span></div>' +
          U.table({ head: ['料号', '名称', '建议动作', '触发场景', '需求量', '可用', '安全库存目标', '有效在途', '缺口', '建议数量', '建议时间', '主供应商', '依据充分性'],
            rows: rows.map(function (r) { return [r.mat, r.name, r.actions.join(' / '), r.scenario.join('+'), U.num(r.need) + ' ' + r.unit, U.num(r.usable), r.target, U.num(r.effTransit), U.num(r.gap) + ' ' + r.unit, r.qtySug === null ? '依据不足' : U.num(r.qtySug) + ' ' + r.unit, r.orderBy, r.supplier, r.trust === '正常' ? '依据充分' : '降级（' + r.lack + '）']; }),
            rowAttr: function (r) { return 'data-mat="' + r[0] + '"'; }, clickCol: 0,
            note: '每行可查看完整建议：建议对象 / 动作 / 数量 / 时间 / 供应商 / 触发原因 / 相关策略 / 风险与约束 / 证据链' }) +
          '<div class="grid c2" style="margin-top:14px">' +
          '<div class="card"><h3>触发场景覆盖情况</h3>' + U.hbars(Object.keys(M.SCENARIOS).map(function (k) { return { name: k + ' ' + M.SCENARIOS[k].slice(0, 12), value: sceneCnt[k] || 0 }; }), ' 项') + '</div>' +
          '<div class="card"><h3>依据不足（降级）项</h3>' + U.table({ head: ['料号', '缺失项', '相关触发场景'],
            rows: list.filter(function (r) { return r.trust !== '正常'; }).map(function (r) { return [r.mat, r.lack || '供应商产能数据缺失', r.scenario.join('+')]; }),
            note: '缺少必要数据时不给伪精确采购数量，只标记依据不足并说明缺失项' }) + '</div></div>';
      }
      /* 采购执行 */
      var exe = FIL.exe, advices = list.filter(function (r) { return r.qtySug !== null; });
      var prs = M.PRS.slice(), pos = M.POS.slice();
      if (exe.st) { prs = prs.filter(function (p) { return p.status === exe.st; }); pos = pos.filter(function (p) { return p.status === exe.st; }); }
      if (exe.kw) { prs = prs.filter(function (p) { return (p.pr + p.item + p.matName).indexOf(exe.kw) >= 0; }); pos = pos.filter(function (p) { return (p.po + p.item + p.supplier).indexOf(exe.kw) >= 0; }); }
      var statuses = M.PRS.map(function (p) { return p.status; }).concat(M.POS.map(function (p) { return p.status; })).filter(function (v, i, a) { return a.indexOf(v) === i; });
      return U.pageHead({ title: '采购执行', tags: [U.tag('建议 → 人工确认 → PR → PO → 交付 → 到货', 'b'), U.tag('演示数据', 'demo')],
        brief: '承接备料建议，跟踪 PR / PO / 交付 / 到货的执行链路。',
        longNote: '采购建议 ≠ 采购订单：AI 只准备建议与动作，<b>PR / PO 操作必须经授权与人工确认</b>（原型为模拟）。<br><br><b>信息分层</b>：首屏保留建议数量、PR / PO 状态与交付异常；单据字段明细与关联需求进入抽屉。' }) + tabsHtml(tab) +
        '<div class="card"><h3>执行链路（承接策略主动备料形成的采购建议）</h3><div class="steps" style="margin-top:8px">' +
        ['采购建议（' + advices.length + '）', '人工确认', '采购需求（物料 + 工厂 + 交期）', 'PR（' + M.PRS.length + '）', 'PO（' + M.POS.length + '）', '供应商确认', '交付', '到货'].map(function (s, i) { return '<span class="step done">' + (i + 1) + '. ' + U.esc(s) + '</span>'; }).join('') +
        '</div><div class="tbl-cap">采购建议 ≠ 采购订单：AI 只准备建议与动作，PR/PO 操作必须经授权与人工确认（原型为模拟）。</div></div>' +
        U.kpiRow([{ label: '采购建议（可给数量）', value: advices.length, sub: '缺口 ' + advices.filter(function (r) { return r.gap > 0; }).length + ' 项' },
          { label: 'PR', value: M.PRS.length, sub: '待审批 ' + M.PRS.filter(function (p) { return p.status === '待审批'; }).length + ' 笔' },
          { label: 'PO', value: M.POS.length, sub: '已逾期 ' + M.POS.filter(function (p) { return p.status === '已逾期'; }).length + ' · 待确认 ' + M.POS.filter(function (p) { return p.status === '待确认'; }).length },
          { label: '交付及时率', value: M.dashboard().delivery.onTimeRate, unit: '%', sub: '已交付 ' + M.POS.filter(function (p) { return p.actualDate; }).length + ' 笔' }]) +
        '<div class="filters" style="margin-top:14px"><input id="f-kw" placeholder="搜索单号 / 料号 / 供应商" value="' + U.esc(exe.kw) + '">' +
        '<select id="f-st"><option value="">全部状态</option>' + statuses.map(function (s) { return '<option ' + (exe.st === s ? 'selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
        '<span class="btn ghost sm" id="f-clear">清除</span></div>' +
        '<div class="grid c2">' +
        '<div class="card"><h3>采购建议来源（来自策略主动备料）</h3>' + U.table({ head: ['料号', '建议数量', '建议时间', '供应商', '来源', '对应正式策略', 'PR 状态'],
          rows: advices.slice(0, 12).map(function (r) { var pr = M.PRS.filter(function (p) { return p.item === r.mat; })[0];
            return [r.mat, U.num(r.qtySug), r.orderBy, r.supplier, '策略主动备料', r.strategyRef, pr ? pr.status : '尚未生成 PR']; }),
          note: '从建议可追溯到来源（策略主动备料）、业务对象、正式策略与计算数据' }) + '</div>' +
        '<div class="card"><h3>执行反馈（供应商确认 / 承诺 / 实际 / 偏差）</h3>' + U.table({ head: ['PO', '料号', '供应商', '数量', '承诺交期', '实际交期', '收货', '状态', '逾期', '偏差'],
          rows: M.POS.slice(0, 12).map(function (p) { return [p.po, p.item, p.supplier, U.num(p.qty), p.promisedDate, p.actualDate || '未交付', U.num(p.receivedQty), p.status,
            p.lateDays > 0 ? p.lateDays + ' 天' : '—', p.receivedQty >= p.qty ? '无偏差' : '未交货 ' + U.num(p.qty - p.receivedQty)]; }),
          rowAttr: function (r) { return 'data-gev="' + r[0] + '" data-detail="料号 ' + r[1] + '｜状态 ' + r[7] + '｜承诺 ' + r[4] + '｜实际 ' + r[5] + '｜逾期 ' + r[8] + '"'; }, clickCol: 0,
          note: '每笔可查看执行记录、调用结果与状态流转证据链' }) + '</div></div>' +
        '<div class="card" style="margin-top:14px"><h3>PR 跟踪</h3>' + U.table({ head: ['PR 编号', '料号', '名称', '数量', '需求日期', '状态', '来源', '创建人', '备注'],
          rows: prs.map(function (p) { return [p.pr, p.item, p.matName, U.num(p.qty), p.needDate, p.status, p.source, p.createdBy, p.note || '—']; }),
          note: 'PR 已转 PO 后不得与原 PR 同时计为两笔有效供应（避免重复计算）' }) + '</div>';
    },
    after: function (host, params, tab) {
      tab = tab || 'prep'; hook();
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('execution', { tab: t.dataset.tab }); }; });
      U.$$('.card[data-scene]', host).forEach(function (c) { c.onclick = function () { FIL.prep.scene = (FIL.prep.scene === c.dataset.scene ? '' : c.dataset.scene); U.paintView(); }; });
      var all = U.$('#f-all', host); if (all) all.onclick = function () { FIL.prep = { scene: '', mat: '' }; U.paintView(); };
      var push = U.$('#push', host); if (push) push.onclick = function () { U.toast('已模拟推送 ' + prep().filter(function (r) { return r.qtySug !== null; }).length + ' 条建议至采购执行：待人工确认后生成 PR（原型模拟）'); };
      U.$$('tbody tr', host).forEach(function (tr) {
        if (tr.dataset.mat) tr.onclick = function () { openAdvice(prep().filter(function (r) { return r.mat === tr.dataset.mat; })[0]); };
      });
      var kw = U.$('#f-kw', host), st = U.$('#f-st', host), cl = U.$('#f-clear', host);
      if (kw) { kw.oninput = function () { FIL.exe.kw = kw.value; U.paintView(); }; }
      if (st) st.onchange = function () { FIL.exe.st = st.value; U.paintView(); };
      if (cl) cl.onclick = function () { FIL.exe = { st: '', kw: '' }; U.paintView(); };
    }
  });
})(window);
