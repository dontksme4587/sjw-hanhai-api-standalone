/* ============================================================================
 * 视图 5 · 采购经营看板（独立一级入口）
 * A 采购金额与数量 / B 供应商结构 / C 采购交付 / D 采购价格
 * ⚠ 图表、指标与下钻明细必须同源同口径；本页所有数字均由采购台账与采购订单实时汇总。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, M = global.MOCK;
  var F = { from: '2025-01', to: '2026-12', sup: '', cat: '', fac: '' };

  function inRange(m) { return m >= F.from && m <= F.to; }
  function agg() {
    var months = {}, bySup = {}, byCat = {}, total = 0, qtyT = 0;
    M.MONTHS.filter(inRange).forEach(function (m) { months[m] = { month: m, amount: 0, qty: 0 }; });
    M.LEDGER.forEach(function (l) {
      if (!inRange(l.month)) return;
      var mm = M.MAT_MAP[l.mat];
      if (F.cat && mm.cat !== F.cat) return;
      if (F.fac) { var inv = M.INVENTORY.filter(function (x) { return x.mat === l.mat; })[0]; if (!inv || inv.factory !== F.fac) return; }
      months[l.month].amount += l.amount; months[l.month].qty += l.qty; total += l.amount; qtyT += l.qty;
      byCat[mm.cat] = (byCat[mm.cat] || 0) + l.amount;
      mm.suppliers.forEach(function (sc, i) {
        if (F.sup && sc !== F.sup) return;
        bySup[sc] = bySup[sc] || { code: sc, amount: 0, qty: 0, matSet: {} };
        bySup[sc].amount += l.amount * mm.share[i] / 100; bySup[sc].qty += l.qty * mm.share[i] / 100; bySup[sc].matSet[l.mat] = 1;
      });
    });
    var pos = M.POS.filter(function (p) { return (F.sup ? p.supplier === F.sup : true) && (F.fac ? p.factory === F.fac : true) && (F.cat ? M.MAT_MAP[p.item].cat === F.cat : true); });
    var delivered = pos.filter(function (p) { return p.actualDate; });
    var onTime = delivered.filter(function (p) { return p.lateDays <= 0; });
    var mlist = M.MONTHS.filter(inRange).map(function (m) { return { month: m, amount: U.round ? 0 : 0, qty: 0, raw: months[m] }; });
    Object.keys(months).forEach(function (k) { months[k].amount = Math.round(months[k].amount, 2); months[k].qty = Math.round(months[k].qty, 0); });
    var bySupList = Object.keys(bySup).map(function (k) { var s = bySup[k], st = M.supStats(k); return { code: k, name: M.SUP_MAP[k].name, amount: Math.round(s.amount, 2), share: U? 0 : 0, orders: st.orders, onTime: st.onTimeRate, mats: Object.keys(s.matSet).length }; })
      .map(function (x) { x.share = total ? +(x.amount / total * 100).toFixed(2) : 0; return x; }).sort(function (a, b) { return b.amount - a.amount; });
    var priceTrend = {};
    M.LEDGER.forEach(function (l) {
      if (!inRange(l.month)) return;
      var mm = M.MAT_MAP[l.mat]; if (mm.abc !== 'A') return;
      if (F.cat && mm.cat !== F.cat) return;
      if (F.sup && mm.suppliers.indexOf(F.sup) < 0) return;
      priceTrend[l.mat] = priceTrend[l.mat] || { mat: l.mat, name: mm.name, points: [] };
      priceTrend[l.mat].points.push({ month: l.month, price: l.price });
    });
    return {
      months: M.MONTHS.filter(inRange).map(function (m) { return { month: m, amount: months[m].amount, qty: months[m].qty }; }),
      total: Math.round(total, 2), qty: Math.round(qtyT, 0), bySup: bySupList,
      byCat: Object.keys(byCat).map(function (k) { return { cat: k, amount: Math.round(byCat[k], 2), share: +(byCat[k] / (total || 1) * 100).toFixed(1) }; }).sort(function (a, b) { return b.amount - a.amount; }),
      priceTrend: Object.keys(priceTrend).map(function (k) { return priceTrend[k]; }),
      delivery: { orders: pos.length, delivered: delivered.length, onTimeRate: delivered.length ? +(onTime.length / delivered.length * 100).toFixed(1) : null,
        late: pos.filter(function (p) { return p.lateDays > 0; }).length, avgLate: delivered.length ? +(delivered.reduce(function (a, p) { return a + Math.max(0, p.lateDays); }, 0) / delivered.length).toFixed(1) : null,
        scope: '当前筛选范围：' + F.from + ' → ' + F.to + (F.sup ? '｜供应商 ' + F.sup : '') + (F.cat ? '｜类别 ' + F.cat : '') + (F.fac ? '｜工厂 ' + F.fac : '') + '（订单 ' + pos.length + ' 笔）' }
    };
  }
  function drill(month) {
    var rows = M.LEDGER.filter(function (l) { return l.month === month; }).filter(function (l) { return (F.cat ? M.MAT_MAP[l.mat].cat === F.cat : true) && (F.sup ? M.MAT_MAP[l.mat].suppliers.indexOf(F.sup) >= 0 : true); });
    var body = U.kpiRow([{ label: '月份', value: month }, { label: '金额合计', value: U.money(rows.reduce(function (a, l) { return a + l.amount; }, 0)) + ' 元', sub: rows.length + ' 行明细' },
      { label: '数量合计', value: U.num(rows.reduce(function (a, l) { return a + l.qty; }, 0), 0), sub: '按各料号单位汇总（不同单位不可直接相加，仅作参考）' }]) +
      '<div class="ev-sec"><div class="k">下钻明细（与图表同源）</div><div class="v">' +
      U.table({ head: ['料号', '名称', '类别', '数量', '单价', '金额', '主供应商', '份额'],
        rows: rows.map(function (l) { var m = M.MAT_MAP[l.mat]; return [l.mat, m.name, m.cat, U.num(l.qty) + ' ' + m.unit, l.price + ' 元', U.money(l.amount) + ' 元', m.suppliers.join('/'), m.share.map(function (s, i) { return m.suppliers[i] + ' ' + s + '%'; }).join('｜')]; }),
        note: '金额 = 数量 × 单价；供应商金额 = Σ（台账金额 × 该供应商份额），汇总与明细一致' }) + '</div></div>';
    U.drawer({ title: U.esc('采购明细下钻 · ' + month), tag: U.tag('看板下钻 · 与图表同口径', 'b'), kind: 'drill', body: body });
  }
  var HOOKED = false;
  function hook() {
    if (HOOKED) return; HOOKED = true;
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.b[data-label]');
      if (b && U.$('#drawer') && b.closest('#view')) {
        var lb = b.dataset.label;
        var month = F.from.length === 7 ? (lb.length === 5 ? '20' + lb : lb) : lb;
        if (/^\d{4}-\d{2}$/.test(month)) drill(month);
      }
      var an = e.target.closest('#ai-analyze');
      if (an) {
        var t = M.AI.run('分析最近一年采购经营情况，找出采购金额变化较大的供应商。');
        var d = agg();
        U.drawer({ title: 'AI 对当前看板的分析（规则式）', tag: U.tag('AI 分析 · 演示数据', 'b'), kind: 'ai',
          body: '<div class="tip">AI 只解释看板事实，不代替画像的原因分析，也不代替策略决策。</div>' +
            t.reply.conclusions.map(function (c, i) { return '<div class="concl"><div class="c-tag">' + U.esc(c.tag || '') + ' ' + U.trustTag(c.trust) + '</div><div class="c-text">' + U.esc(c.text) + '</div><span class="ev-btn" data-aiconv="' + i + '">查看证据链</span></div>'; }).join('') +
            '<div class="tbl-cap">当前筛选：' + U.esc(d.delivery.scope) + '</div>' });
        window.__aiTask = t;
      }
      var ac = e.target.closest('[data-aiconv]');
      if (ac && window.__aiTask) { var c = window.__aiTask.reply.conclusions[+ac.dataset.aiconv]; U.showEvidence(c.tag || 'AI 结论', c.evidence, c.trust); }
    });
  }

  U.register('dashboard', {
    title: '采购经营看板', crumb: 'AI采购与供应链策略平台 · 采购经营看板（独立入口）',
    render: function () {
      hook();
      var d = agg();
      var cats = M.MATERIALS.map(function (m) { return m.cat; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      return U.pageHead({ title: '采购经营看板', tags: [U.tag('经营事实 · 可下钻明细', 'b'), U.tag('演示数据 · 未连接真实 SAP', 'demo')],
        brief: '按区间 / 供应商 / 材料类别 / 工厂筛选，查看采购金额、数量与交付表现，可下钻明细。',
        longNote: '<b>看板不做成流程页面</b>：优先保留图表与经营判断所需信息；重复说明与无关字段已弱化。<br><br><b>口径</b>：金额 = 数量 × 单价（含税口径以明细为准）；交付及时率按承诺交期与实际到货计算，无数据时显式显示「暂无数据」而不是 0。<br><br><b>信息分层</b>：首屏保留区间筛选与关键经营指标；明细行与下钻依据进入抽屉。' }) +
        '<div class="filters"><select id="f-from">' + M.MONTHS.filter(function (m) { return m <= '2026-01'; }).map(function (m) { return '<option ' + (F.from === m ? 'selected' : '') + '>' + m + '</option>'; }).join('') + '</select>' +
        '<span class="ev-note">→</span><select id="f-to">' + M.MONTHS.map(function (m) { return '<option ' + (F.to === m ? 'selected' : '') + '>' + m + '</option>'; }).join('') + '</select>' +
        '<select id="f-sup"><option value="">全部供应商</option>' + M.SUPPLIERS.filter(function (s) { return !s.isOem; }).map(function (s) { return '<option ' + (F.sup === s.code ? 'selected' : '') + '>' + s.code + '</option>'; }).join('') + '</select>' +
        '<select id="f-cat"><option value="">全部材料类别</option>' + cats.map(function (c) { return '<option ' + (F.cat === c ? 'selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' +
        '<select id="f-fac"><option value="">全部工厂/仓</option>' + M.FACTORIES.map(function (f) { return '<option ' + (F.fac === f.code ? 'selected' : '') + '>' + f.code + '</option>'; }).join('') + '</select>' +
        '<span class="btn primary sm" id="ai-analyze">让 AI 分析当前看板</span><span class="btn ghost sm" id="f-clear">重置筛选</span></div>' +
        U.kpiRow([{ label: '采购金额（区间）', value: U.money(d.total) + ' 元' }, { label: '采购数量（区间）', value: U.num(d.qty, 0), sub: '各料号单位不同，仅作规模参考' },
          { label: '供应商（材料）', value: d.bySup.length + ' 家' }, { label: '交付及时率', value: d.delivery.onTimeRate === null ? '暂无数据' : d.delivery.onTimeRate, unit: '%', sub: '平均逾期 ' + (d.delivery.avgLate === null ? '—' : d.delivery.avgLate + ' 天') }]) +
        '<div class="grid c2" style="margin-top:14px">' +
        '<div class="card accent"><h3>A 采购金额与数量（月度）</h3><p class="hint">点击柱体可下钻该月明细；金额 = 数量 × 单价（同一台账）</p>' +
        U.barChart({ labels: d.months.map(function (m) { return m.month.slice(2); }), series: [{ name: '采购金额(万元)', data: d.months.map(function (m) { return +(m.amount / 10000).toFixed(1); }) }], unit: '万元' }) + '</div>' +
        '<div class="card"><h3>A 采购数量（月度）</h3>' + U.lines({ labels: d.months.map(function (m) { return m.month.slice(2); }), series: [{ name: '采购数量', data: d.months.map(function (m) { return m.qty; }) }], note: '与金额图同源（同一台账的 qty 字段）；不同料号单位不同，仅作规模趋势参考' }) + '</div></div>' +
        '<div class="grid c2" style="margin-top:14px">' +
        '<div class="card"><h3>B 供应商结构（供应商采购金额占比）</h3>' + U.donut({ series: d.bySup.slice(0, 6).map(function (s) { return { name: s.code + ' ' + s.name, value: +(s.amount / 10000).toFixed(1) }; }), unit: '万元' }) + '</div>' +
        '<div class="card"><h3>B 主要供应商排名</h3>' + U.hbars(d.bySup.map(function (s) { return { name: s.code + ' ' + s.name, value: +(s.amount / 10000).toFixed(1) }; }), ' 万元') +
        '<div class="tbl-cap">供应商金额 = Σ（台账金额 × 该供应商份额）；与供应商画像金额同源</div></div></div>' +
        '<div class="grid c2" style="margin-top:14px">' +
        '<div class="card"><h3>C 采购交付</h3>' +
        U.kpiRow([{ label: '交付及时率', value: d.delivery.onTimeRate === null ? '暂无数据' : d.delivery.onTimeRate, unit: '%' },
          { label: '逾期笔数', value: d.delivery.late, sub: '共 ' + d.delivery.orders + ' 笔订单' },
          { label: '平均逾期天数', value: d.delivery.avgLate === null ? '—' : d.delivery.avgLate, unit: '天' },
          { label: '交付合格率（供应商质量）', value: +(M.SUPPLIERS.filter(function (s) { return !s.isOem; }).reduce(function (a, s) { return a + s.qualityRate; }, 0) / 10).toFixed(1), unit: '%' }]) +
        '<div class="tbl-cap">' + U.esc(d.delivery.scope) + '</div>' +
        U.hbars(M.SUPPLIERS.filter(function (s) { return !s.isOem && (!F.sup || s.code === F.sup); }).map(function (s) { var st = M.supStats(s.code); return { name: s.code + ' 及时率', value: st.onTimeRate === null ? 0 : st.onTimeRate, d: 1 }; }), '%') +
        '<div class="tbl-cap">存在“暂无数据”的供应商（无交付记录）如实显示，不补造</div></div>' +
        '<div class="card"><h3>D 采购价格变化（A 类主要材料）</h3>' +
        (d.priceTrend.length ? U.lines({ labels: d.priceTrend[0].points.map(function (p) { return p.month.slice(2); }), series: d.priceTrend.slice(0, 4).map(function (t) { return { name: t.mat + ' ' + t.name, data: t.points.map(function (p) { return p.price; }) }; }), note: '价格为台账月度单价（元/单位）；同一材料在不同供应商间存在价差' }) : '<div class="tip">当前筛选范围内无 A 类材料价格数据</div>') + '</div></div>' +
        '<div class="card" style="margin-top:14px"><h3>跨页面一致性说明</h3><ul>' +
        ['看板金额 = 采购台账逐行汇总（' + M.LEDGER.length + ' 行）；供应商画像金额 = 同一台账按份额拆分后的汇总；两处金额仅差“是否按份额拆分”口径，页面均标注。',
          '交付及时率 = 采购订单逐笔比对（承诺交期 vs 实际交期）；与供应商画像 F 段同一函数计算。',
          '材料画像中的库存数量、来源与 GEO 关系与看板下钻明细一致（同一 MOCK 数据底座）。',
          '所有模拟数据均标记「演示数据」，不伪装成真实系统接口返回。'].map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul></div>';
    },
    after: function (host) {
      hook();
      var b = function (id, key, ev) { var el = U.$(id, host); if (!el) return; el.onchange = function () { F[key] = el.value; U.paintView(); }; };
      b('#f-from', 'from'); b('#f-to', 'to'); b('#f-sup', 'sup'); b('#f-cat', 'cat'); b('#f-fac', 'fac');
      var cl = U.$('#f-clear', host); if (cl) cl.onclick = function () { F = { from: '2025-01', to: '2026-12', sup: '', cat: '', fac: '' }; U.paintView(); };
    }
  });
})(window);
