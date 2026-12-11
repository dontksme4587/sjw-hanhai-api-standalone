/* ============================================================================
 * 视图 2 · 业务画像（SKU / 材料 / 供应商）
 * 画像 = 基础属性 + 关联关系 + 经营表现 + 风险；关联对象可跳转；局部关系图可展开。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, M = global.MOCK, MOD = global.MODELS;

  /* ---------- 通用小工具 ---------- */
  function kv(list) {
    return '<div class="grid c4">' + list.map(function (k) {
      return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div>' +
        '<div class="k-val" style="font-size:15px">' + (k[2] ? k[1] : U.esc(k[1])) + '</div></div>';
    }).join('') + '</div>';
  }
  function sec(title, body, evTitle, ev, trust) {
    return '<div class="ev-sec" style="border-left-color:var(--brand)"><div class="k">' + U.esc(title) +
      (ev ? ' <span class="ev-btn" data-pev="' + U.esc(title) + '">查看依据</span>' : '') + '</div><div class="v">' + body + '</div></div>';
  }
  function listItems(items) { return '<ul>' + items.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>'; }
  function bomStatusLabel(code) { var b = M.BOM_MAP[code]; if (!b) return '—'; return b.status === 'missing' ? '缺 BOM' : (b.status === 'partial' ? '未齐套' : b.version); }

  /* ---------- 采购提前期：端到端五阶段（实际 vs 标准，偏差/波动/瓶颈/准确性/逾期率区分） ---------- */
  function ltBlock(matCode) {
    var m = M.MAT_MAP[matCode], st = M.splitLT(m), names = ['内部采购处理（PR→PO）', '供应商准备与生产', '运输', '收货与 IQC', '入库上架'];
    var pos = M.POS.filter(function (p) { return p.item === matCode && p.actualDate; });
    var end2end = pos.length ? Math.round(pos.reduce(function (a, p) { return a + (Date.parse(p.actualDate) - Date.parse(p.orderDate)) / 86400000; }, 0) / pos.length) : null;
    var stdSum = st.filter(function (x) { return x !== null; }).reduce(function (a, x) { return a + x; }, 0);
    var rows = names.map(function (nm, i) {
      var std = st[i];
      var act = (end2end !== null && std !== null) ? Math.round(end2end * std / stdSum) : null;
      var dev = (act !== null && std !== null) ? act - std : null;
      var volatility = std === null ? '—' : (i === 1 ? '±' + Math.round(std * 0.12) + ' 天' : '±' + Math.round(std * 0.25) + ' 天');
      return [nm, std === null ? '未采集（数据缺失）' : std + ' 天', act === null ? '—' : act + ' 天', dev === null ? '—' : (dev > 0 ? '+' + dev : dev) + ' 天', volatility, dev !== null && dev > 0 ? '瓶颈' : ''];
    });
    var worst = rows.filter(function (r) { return r[5]; }).sort(function (a, b) { return 0; });
    var overdue = pos.length ? Math.round(pos.filter(function (p) { return p.lateDays > 0; }).length / pos.length * 100) : null;
    var acc = (end2end !== null && stdSum) ? Math.round((1 - Math.abs(end2end - stdSum) / stdSum) * 100) : null;
    return {
      html: U.table({ head: ['阶段', '标准周期', '实际周期（按订单实测折算）', '周期偏差', '历史波动', '判定'], rows: rows,
        note: '实际周期按该材料已交付订单的端到端实测天数、按各阶段标准占比折算；未采集阶段如实标注“数据缺失”' }) +
        '<div class="grid c3" style="margin-top:10px">' +
        '<div class="kpi"><div class="k-label">端到端标准周期</div><div class="k-val">' + m.ltTotal + '<small>天</small></div></div>' +
        '<div class="kpi"><div class="k-label">端到端实际周期（实测）</div><div class="k-val">' + (end2end === null ? '—' : end2end) + '<small>天</small></div></div>' +
        '<div class="kpi"><div class="k-label">提前期准确性</div><div class="k-val">' + (acc === null ? '—' : acc + '%') + '</div><div class="k-sub">提前期准确性 ≠ 交付逾期率</div></div></div>' +
        '<div class="tip" style="margin-top:8px">交付逾期率 ' + (overdue === null ? '暂无交付记录' : overdue + '%') + '（已交付 ' + pos.length + ' 笔中逾期 ' + (overdue === null ? 0 : Math.round(pos.length * overdue / 100)) + ' 笔）—— 与「提前期准确性」是两个不同指标：前者看承诺是否兑现，后者看周期估计准不准。</div>',
      ev: M.EV.EV('SAP 采购订单 + 收货记录（演示）', ['材料 ' + matCode + ' 标准提前期：' + m.ltTotal + ' 天（分阶段 ' + st.join(' / ') + '）',
        '已交付订单 ' + pos.length + ' 笔，实测端到端平均 ' + (end2end === null ? '无记录' : end2end + ' 天')],
        '材料 ' + matCode, '实际周期 = 实测端到端 × 阶段标准占比；偏差 = 实际 − 标准；准确性 = 1 − |偏差|/标准',
        '先取实测端到端，再分阶段折算，最后比较标准与偏差', '与材料画像展示的提前期一致（同一函数）')
    };
  }

  /* ---------- 材料画像 ---------- */
  function matDetail(code) {
    var m = M.MAT_MAP[code], g = M.gapOf(code, 8), c = M.invCost(code), alts = M.altOf(code);
    var usedBy = M.SKUS.filter(function (s) { return M.bomQty(s.code, code) > 0; });
    var pos = M.POS.filter(function (p) { return p.item === code; });
    var rel = M.RISKS.filter(function (r) { return r.object.indexOf(code) >= 0; });
    var lt = ltBlock(code);
    var invRows = [['非限制可用', c.avail + ' ' + m.unit], ['QI 质检中（不计入可用）', c.qi], ['冻结/不合格（不计入可用）', c.blocked], ['已分配', g.allocated], ['委外库存', M.invOf(code).outSource]];
    var secs = {
      'A 基础属性与分类': '<div class="grid c4">' + [['料号', code], ['名称', m.name], ['类别/单位', m.cat + ' · ' + m.unit], ['ABC/XYZ', m.abc + ' / ' + m.xyz],
        ['Kraljic', m.kraljic], ['长周期', m.longLead ? '是（LT ' + m.ltTotal + ' 天）' : '否'], ['单源/多源', m.single ? '单一来源（' + m.suppliers.join('/') + '）' : '多源（' + m.suppliers.join('/') + '）'], ['MOQ / MPQ', m.moq + ' / ' + m.mpq + ' ' + m.unit],
        ['替代料', m.subs.length ? m.subs.join('/') : '无替代料（如实为空）'], ['损耗率', (m.lossRate * 100).toFixed(2) + '%'], ['现价', m.priceCur + ' 元（基准 ' + m.price + '）'], ['数据来源', 'SAP 物料主数据（演示）']].map(function (k) {
        return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
      }).join('') + '</div>',
      'B 需求结构与关联关系': U.table({ head: ['使用该材料的 SKU', '产品线', '产品阶段', 'BOM 版本', '单台用量', '含损耗用量', 'BOM 状态'],
        rows: usedBy.map(function (s) { return [s.code + ' ' + s.name, s.line, s.stage, M.BOM_MAP[s.code].version || '—', M.bomQty(s.code, code), (M.bomQty(s.code, code) * (1 + m.lossRate)).toFixed(3), M.BOM_MAP[s.code].status === 'missing' ? '缺 BOM' : (M.BOM_MAP[s.code].status === 'partial' ? '未齐套' : '已发布')]; }),
        note: usedBy.length ? '共 ' + usedBy.length + ' 款 SKU 使用该材料（通用料）' : '未被任何现行 BOM 使用（旧款淘汰料）' }) +
        '<div class="tbl-cap">采购订单关系：' + pos.length + ' 笔（' + pos.map(function (p) { return p.po; }).slice(0, 6).join('/') + (pos.length > 6 ? ' …' : '') + '）｜库存地点：' + M.INVENTORY.filter(function (x) { return x.mat === code; }).map(function (x) { return x.factory; }).join('/') + '</div>',
      'C 采购特征与约束': listItems(['采购批量：MOQ ' + m.moq + ' ' + m.unit + '（单次约 ' + U.money(m.moq * m.priceCur) + ' 元），MPQ ' + m.mpq + '（需按包装倍数圆整）',
        '采购周期：端到端 ' + m.ltTotal + ' 天（最长阶段：' + ['内部处理', '供应商备产', '运输', '收货IQC', '入库上架'][['pr2po', 'prep', 'transport', 'iqc', 'putaway'].reduce(function (a, k) { return (m.lt5[k] || 0) > (m.lt5[a] || 0) ? k : a; }, 'pr2po') === 'pr2po' ? 0 : ['pr2po', 'prep', 'transport', 'iqc', 'putaway'].indexOf(['pr2po', 'prep', 'transport', 'iqc', 'putaway'].reduce(function (a, k) { return (m.lt5[k] || 0) > (m.lt5[a] || 0) ? k : a; }, 'pr2po'))] + '）',
        '来源结构：' + (m.single ? '单一来源（无二供，供应中断风险高）' : m.suppliers.map(function (sc, i) { return sc + ' ' + m.share[i] + '%'; }).join(' / ')),
        '替代能力：' + (m.subs.length ? m.subs.length + ' 条替代关系（认证状态见 F）' : '尚无替代料'),
        '采购限制：' + (m.lt5.iqc === null ? '收货与 IQC 阶段耗时未采集' : '无特殊限制')]),
      'D 采购提前期分析（五阶段）': lt.html,
      'E 库龄与库存成本': U.table({ head: ['项目', '数值'], rows: [['非限制可用', c.avail + ' ' + m.unit], ['库龄 <30 / 30–90 / 90–180 / >180 天', c.aging.a + ' / ' + c.aging.b + ' / ' + c.aging.c + ' / ' + c.aging.d],
        ['DOS（天）', c.dos], ['未来 6 个月需求', c.need6], ['库存资金占用', U.money(c.value) + ' 元'], ['月仓储成本（含租赁/作业/保管/管理）', Math.round(c.storeMonthly) + ' 元'],
        ['已发生损失（冻结/不合格）', Math.round(c.expired) + ' 元' + (c.blockNote ? '（' + c.blockNote + '）' : '')], ['未来潜在损失（跌价/报废）', Math.round(c.potential) + ' 元'],
        ['判定', c.judge], ['呆滞原因追溯', c.judgeWhy]] }) + '<div class="tbl-cap">库龄 ≠ 呆滞：判定同时看未来需求、DOS 与生命周期</div>',
      'F 替代料质量与成本': alts.length ? U.table({ head: ['替代料', '状态', '认证记录', '适用 SKU', '适用工厂', '单价差', '损耗差异', '认证成本', '切换成本', '主供应商'],
        rows: alts.map(function (a) { return [a.sub + ' ' + a.subName, a.status, a.certBy, a.skus.length ? a.skus.slice(0, 3).join('/') + ' 等 ' + a.skus.length + ' 款' : '—', a.factories.join('/') || '—', a.priceDiffPct + '%', a.lossDiff + ' pp', a.certCost === 0 ? '0（已认证）' : a.certCost + ' 元（演示假设）', a.switchCost + ' 元（演示假设）', a.subSupply]; }),
        note: '未认证替代料不得用于生产切换；认证成本/切换成本为演示假设值' }) : '<div class="tip">该材料暂无替代料（如实为空，不补造）</div>',
      'G 供应链风险': '<div class="grid c4">' + [['单源风险', m.single ? '高（单一来源）' : '低（' + m.suppliers.length + ' 家来源）'],
        ['供应商集中度', m.share[0] + '%（' + m.suppliers[0] + '）'], ['长采购周期', m.ltTotal + ' 天（' + (m.longLead ? '长周期' : '常规') + '）'],
        ['替代难度', m.subs.length ? (alts.filter(function (a) { return a.status === '已认证'; }).length ? '已有可切换替代料' : '有候选但未认证') : '无替代料，难度高'],
        ['8 周缺口（已确认需求口径）', (g.gap > 0 ? g.gap + ' ' + m.unit : '无缺口（现有供应可覆盖）')], ['8 周未确认需求', g.unconf + ' ' + m.unit],
        ['供应中断风险', m.single && m.longLead ? '高' : (m.single ? '中' : '低')], ['关联风险事件', rel.length ? rel.map(function (r) { return r.id + ' ' + r.type; }).join('；') : '无']].map(function (k) {
        return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
      }).join('') + '</div>'
    };
    return {
      title: '材料画像 · ' + code + ' ' + m.name, secs: secs,
      evidence: M.EV.matSupply(code, 8), trust: g.trust, graph: code,
      links: usedBy.map(function (s) { return { id: s.code, type: 'sku', label: s.code + ' ' + s.name }; }).concat(
        m.suppliers.map(function (sc) { return { id: sc, type: 'sup', label: sc + ' ' + M.SUP_MAP[sc].name }; }))
    };
  }

  /* ---------- SKU 画像 ---------- */
  function skuDetail(code) {
    var s = M.SKU_MAP[code], bom = M.BOM_MAP[code];
    var fc = M.fcstOf(code);
    var wos = M.woOf(code);
    var comps = (bom.comps || []);
    var matAgg = comps.map(function (c) { return { code: c.code, mat: M.MAT_MAP[c.code], qty: c.qty }; });
    var invAgg = matAgg.reduce(function (a, x) { var ic = M.invCost(x.code); a.value += ic.value * x.qty; a.store += ic.storeMonthly * x.qty; a.aged += ic.aging.d * x.qty; return a; }, { value: 0, store: 0, aged: 0 });
    var gapMats = matAgg.filter(function (x) { return M.gapOf(x.code, s.window).gap > 0; });
    var freezeChg = fc.filter(function (f) { return f.status === 'freeze_changed'; });
    var inserted = fc.filter(function (f) { return f.status === 'inserted'; });
    var cancelled = fc.filter(function (f) { return f.status === 'cancelled'; });
    var pending = fc.filter(function (f) { return f.oemQty === null; });
    var disc = fc.filter(function (f) { return f.status === 'discrepancy'; });
    var qtys = fc.map(function (f) { return f.qty; });
    var mean = qtys.reduce(function (a, b) { return a + b; }, 0) / (qtys.length || 1);
    var sd = Math.sqrt(qtys.reduce(function (a, q) { return a + Math.pow(q - mean, 2); }, 0) / (qtys.length || 1));
    var oem = M.oemStats(M.SUP_MAP[s.oem === 'F11' ? 'S11' : 'S12'].code);
    var secs = {
      'A 基础属性与分类': '<div class="grid c4">' + [['SKU', code], ['名称', s.name], ['产品线/系列', s.line + ' / ' + s.series], ['产品阶段/生命周期', s.stage + ' / ' + s.lifecycle],
        ['ABC / XYZ', s.abc + ' / ' + s.xyz], ['Kraljic', s.kraljic], ['代工厂 / 工厂', s.oem + ' ' + (M.FACTORIES.filter(function (f) { return f.code === s.oem; })[0] || {}).name], ['年需求（外部输入）', U.num(s.annual) + ' 台'],
        ['需求来源', s.demandSource], ['需求确定性分级', s.certainty], ['计划窗口', s.window + ' 周'], ['BOM 状态', bom.status === 'missing' ? '缺 BOM（不参与需求展开）' : (bom.status === 'partial' ? 'BOM 未齐套' : '已发布 ' + bom.version)]].map(function (k) {
        return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
      }).join('') + '</div>',
      'B 需求结构与关联关系': (bom.status === 'missing' ? '<div class="tip">该 SKU 的 BOM 尚未建立（外部数据缺失）：不参与材料需求展开，也不做任何推算。</div>' :
        U.table({ head: ['材料', '名称', '类别', '单台用量', '含损耗用量', '主供应商', 'Kraljic', '8周缺口(已确认口径)'],
          rows: matAgg.map(function (x) { var g = M.gapOf(x.code, s.window); return [x.code, x.mat.name, x.mat.cat, x.qty, (x.qty * (1 + x.mat.lossRate)).toFixed(3), x.mat.suppliers[0], x.mat.kraljic, g.gap > 0 ? g.gap + ' ' + x.mat.unit : '无缺口']; }),
          note: 'BOM 来自外部系统（OEM 文件反馈/品牌方 SAP），本平台不维护 BOM，也不建设 BOM 展开流程' })) +
        '<div class="tbl-cap">关联 SKU：' + M.SKUS.filter(function (x) { return x.series === s.series && x.code !== code; }).map(function (x) { return x.code; }).join('/') || '（同系列暂无其他 SKU）' + '</div>',
      'C 产品与生产能力模型': '<div class="grid c2"><div>' + sec('产品模型（来自外部 BOM/配置数据）',
        listItems(['产品结构：' + s.line + ' · ' + s.series, '组件构成：' + comps.length + ' 项材料（含 BOM 版本 ' + (bom.version || '未建立') + '）',
          '产品配置：由 OEM 反馈的产品配置拆分（本平台不维护配置管理）', '产品版本：' + (bom.version || '—') + '，生效 ' + (bom.effective || '—')]), '', null) + '</div>' +
        '<div>' + sec('工艺 / 资源 / 时间能力（来自代工厂关系，非 SKU 自身属性）',
          listItems(['工艺：' + (s.line === '游戏本' ? 'SMT 贴片 → 整机组装 → 老化测试 → 包装（制造复杂度：高，' + comps.length + ' 项物料）' :
            (s.line === '迷你主机' ? 'SMT 贴片 → 整机组装 → 烧录测试 → 包装（复杂度：中）' : (s.line === '外设' ? '贴片 → 组装 → 手感测试 → 包装（复杂度：中）' : '来料加工 → 组装 → 检验 → 包装（复杂度：低）'))) + '（演示口径，由 BOM 项数与产品类别推算）',
            '资源：代工厂 ' + oem.name + ' 月产能 ' + (oem.capacity === null ? '产能数据缺失' : U.num(oem.capacity) + ' 台') + '，委外订单已排 ' + U.num(oem.qty) + ' 台，利用率约 ' + (oem.capacity ? Math.round(oem.qty / oem.capacity / 3 * 100) + '%（按 3 个月排产折算）' : '—'),
            '时间：生产周期由委外订单计划（' + (wos[0] ? wos[0].planStart + ' → ' + wos[0].planEnd : '—') + '）体现；委外周期波动见 D 计划稳定性']), '', null) + '</div></div>',
      'D 需求与计划稳定性（外部数据分析）': U.table({ head: ['指标', '数值'],
        rows: [['计划变更次数（窗口内）', s.changeTimes + ' 次'], ['冻结后变更', freezeChg.length ? freezeChg.map(function (f) { return f.week + '（' + f.note + '）'; }).join('；') : '无'],
          ['临时插单', inserted.length ? inserted.map(function (f) { return f.week + '（' + f.note + '）'; }).join('；') : '无'],
          ['需求取消', cancelled.length ? cancelled.map(function (f) { return f.week + '（' + f.note + '）'; }).join('；') : '无'],
          ['需求波动（标准差/均值）', Math.round(sd) + ' / ' + Math.round(mean) + ' 台（变异系数 ' + (mean ? (sd / mean * 100).toFixed(1) : '—') + '%）'],
          ['计划兑现率（历史）', s.planFulfil + '%'], ['历史需求偏差', s.demandFf + '%'], ['计划稳定性', mean ? (sd / mean < 0.15 ? '稳定' : (sd / mean < 0.3 ? '一般' : '波动较大')) : '—'],
          ['OEM 未确认周次', pending.length + ' 周（' + pending.map(function (f) { return f.week; }).slice(0, 4).join('/') + (pending.length > 4 ? ' …' : '') + '）'],
          ['OEM 确认与 FCST 不一致', disc.length ? disc.map(function (f) { return f.week + '（确认 ' + f.oemQty + ' vs FCST ' + f.qty + '）'; }).join('；') : '无']],
        note: 'FCST 与生产计划仅为外部输入数据，本平台不建设计划模块' }),
      'E 委外全生命周期': wos.length ? U.table({ head: ['委外订单', '代工厂', '数量', '齐套率', '已发料', '生产消耗', '损耗率', '余料', '成品入库', '状态'],
        rows: wos.map(function (w) { return [w.wo, w.oem, U.num(w.qty), w.kitting + '%', U.num(w.qtyIssue), U.num(w.consumed), w.lossRate + '%', U.num(w.leftover), U.num(w.finished), w.status]; }),
        note: '委外环节：原材料供应计划 → 材料发料 → 委外库存 → 生产消耗/损耗 → 余料 → 成品入库 → 订单关闭（OEM 为生产执行主体，不引入寄售/VMI）' }) :
        '<div class="tip">该 SKU 当前窗口内无委外订单记录（暂无数据）</div>',
      'F 替代料质量与成本': (function () {
        var rows = matAgg.filter(function (x) { return x.mat.subs.length; }).map(function (x) {
          var a = M.altOf(x.code)[0];
          return [x.code, a.sub, a.status, a.priceDiffPct + '%', a.lossDiff + ' pp', a.certCost + ' 元（演示假设）', a.switchCost + ' 元（演示假设）', a.losRisk + ' 元'];
        });
        return rows.length ? U.table({ head: ['主料', '替代料', '认证状态', '价差', '损耗差异', '认证成本', '切换成本', '潜在缺料损失'], rows: rows, note: '切换成本与认证成本为演示假设值' }) : '<div class="tip">该 SKU 关键材料暂无替代料</div>';
      })(),
      'G 库龄与库存成本（按 BOM 用量分摊）': U.table({ head: ['项目', '数值'],
        rows: [['关联库存资金占用（按单台用量折算）', U.money(invAgg.value) + ' 元'], ['月仓储成本（折算）', Math.round(invAgg.store) + ' 元'],
          ['其中库龄 >180 天折算金额', U.money(invAgg.aged) + ' 元'], ['DOS（按物料加权）', Math.round(matAgg.reduce(function (a, x) { return a + M.invCost(x.code).dos * x.qty; }, 0) / Math.max(1, matAgg.reduce(function (a, x) { return a + x.qty; }, 0))) + ' 天'],
          ['库存可处置性', s.lifecycle === 'EOL收尾' ? '低（产品收尾，需评估处置）' : '中（按未来需求可逐步消耗）']],
        note: '库龄不等于呆滞：结合未来需求、DOS 与产品生命周期判断' }),
      'H 供应链风险': '<div class="grid c4">' + [['产品供应保障风险', gapMats.length ? '高（' + gapMats.length + ' 项关键材料存在缺口）' : '低（关键材料无缺口）'],
        ['代工厂依赖程度', '单一（' + s.oem + '）'], ['关键材料短缺影响', gapMats.length ? gapMats.slice(0, 3).map(function (x) { return x.code; }).join('/') + (gapMats.length > 3 ? ' …' : '') : '无'],
        ['替代难度', matAgg.filter(function (x) { return x.mat.single && !x.mat.subs.length; }).length + ' 项材料单源且无替代'],
        ['成品交付风险', wos.filter(function (w) { return w.status === '已逾期未完工' || w.status === '未齐套'; }).length ? '存在逾期/未齐套委外订单' : '正常'],
        ['供应链集中度', '材料集中度：' + (matAgg.filter(function (x) { return x.mat.single; }).length) + ' 项单源｜代工厂集中度：单一']].map(function (k) {
        return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
      }).join('') + '</div>'
    };
    return {
      title: 'SKU 画像 · ' + code + ' ' + s.name, secs: secs,
      evidence: M.EV.EV('外部输入：FCST / 生产计划 / BOM / 委外订单 + 本平台库存与采购数据（演示）',
        ['SKU ' + code + ' 年需求 ' + U.num(s.annual) + ' 台（外部 FCST 口径）', 'BOM ' + (bom.version || '未建立') + '，组件 ' + comps.length + ' 项',
          '委外订单 ' + wos.length + ' 笔，齐套率 ' + (wos.length ? wos.map(function (w) { return w.kitting + '%'; }).join('/') : '—')],
        'SKU ' + code + '，窗口 ' + s.window + ' 周', '材料需求 = SKU 周需求 × BOM 单台用量 × (1+损耗率)；风险以库存/在途/提前期实算',
        '先取外部计划口径，再叠加本平台库存与采购数据', '与材料画像、看板同源（同一 BOM 与库存函数）'),
      trust: bom.status === 'missing' ? '数据缺口' : (pending.length ? '降级' : '正常'),
      trustNote: bom.status === 'missing' ? '该 SKU 缺 BOM，材料需求无法展开' : (pending.length ? pending.length + ' 个周次 OEM 未确认，需求确定性降级' : ''),
      graph: code, links: []
    };
  }

  /* ---------- 供应商画像（区分 OEM 代工厂 与 材料供应商） ---------- */
  function supDetail(code) {
    var s = M.SUP_MAP[code], st = M.supStats(code);
    var rel = M.RISKS.filter(function (r) { return r.object.indexOf(code) >= 0; });
    var pos = M.POS.filter(function (p) { return p.supplier === code; });
    var secs;
    if (s.isOem) {
      var o = M.oemStats(code);
      var skus = M.SKUS.filter(function (x) { return x.oem === s.factory; });
      secs = {
        'A 基础属性与供应范围': '<div class="grid c4">' + [['供应商', code + ' ' + s.name], ['类型', s.type], ['服务工厂', s.factory + ' ' + (M.FACTORIES.filter(function (f) { return f.code === s.factory; })[0] || {}).name],
          ['地区', s.region], ['结算条件', s.terms], ['准入年份', s.since], ['生产 SKU', skus.length + ' 款（' + skus.slice(0, 4).map(function (x) { return x.code; }).join('/') + '…）'], ['供应范围', '整机委外组装与测试（' + skus.map(function (x) { return x.line; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('/') + '）']].map(function (k) {
          return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
        }).join('') + '</div>',
        'B 产品与生产能力（OEM 重点：产能 / 利用率 / 余量 / 周期）': U.table({ head: ['项目', '数值'],
          rows: [['月产能（报备）', o.capacity === null ? '产能数据缺失（未报备）' : U.num(o.capacity) + ' 台/月'], ['已排委外量（近 3 个月折算）', U.num(o.qty) + ' 台'],
            ['产能利用率（按 3 个月折算）', o.capacity ? Math.round(o.qty / o.capacity / 3 * 100) + '%' : '—'], ['产能余量', o.capacity ? U.num(Math.max(0, o.capacity * 3 - o.qty)) + ' 台' : '—'],
            ['生产周期', '由委外订单计划体现（' + (o.wos[0] ? o.wos[0].planStart + ' → ' + o.wos[0].planEnd : '—') + '）'],
            ['交付能力', '整机成品交付 ' + U.num(o.finished) + ' 台；未关闭订单 ' + o.open + ' 笔']],
          note: '产能为供应商报备口径；S07 类“产能数据缺失”不补造' }),
        'C 委外全生命周期表现': U.table({ head: ['委外订单', 'SKU', '数量', '齐套率', '已发料', '生产消耗', '损耗率', '余料', '成品入库', '状态'],
          rows: o.wos.map(function (w) { return [w.wo, w.sku, U.num(w.qty), w.kitting + '%', U.num(w.qtyIssue), U.num(w.consumed), w.lossRate + '%', U.num(w.leftover), U.num(w.finished), w.status]; }),
          note: '委外全生命周期 = 订单 → 齐套 → 发料 → 消耗 → 损耗 → 余料 → 成品入库 → 订单关闭' }) +
          '<div class="grid c3" style="margin-top:10px">' +
          '<div class="kpi"><div class="k-label">平均齐套率</div><div class="k-val">' + o.kitting + '<small>%</small></div></div>' +
          '<div class="kpi"><div class="k-label">平均损耗率</div><div class="k-val">' + o.loss + '<small>%</small></div><div class="k-sub">超出 5% 需追损失</div></div>' +
          '<div class="kpi"><div class="k-label">余料合计</div><div class="k-val">' + U.num(o.leftover) + '<small>件</small></div></div></div>',
        'D 替代料质量与成本': (function () {
          var rows = M.SKUS.filter(function (x) { return x.oem === s.factory; }).reduce(function (a, sk) {
            (M.BOM_MAP[sk.code].comps || []).forEach(function (c) { var al = M.altOf(c.code); al.forEach(function (x) { if (x.factories.indexOf(s.factory) >= 0) a.push([sk.code, x.main, x.sub, x.status, x.priceDiffPct + '%']); }); });
            return a;
          }, []);
          return rows.length ? U.table({ head: ['SKU', '主料', '替代料', '认证状态', '价差'], rows: rows, note: '仅用于该代工厂且已登记的替代关系' }) : '<div class="tip">暂无在本工厂登记的替代料（如实为空）</div>';
        })(),
        'E 需求与计划稳定性响应': U.table({ head: ['SKU', 'FCST 未确认周次', '确认不一致', '冻结后变更', '插单', '计划兑现率', '需求波动'],
          rows: skus.map(function (x) {
            var fc = M.fcstOf(x.code);
            var qtys = fc.map(function (f) { return f.qty; }), mean = qtys.reduce(function (a, b) { return a + b; }, 0) / (qtys.length || 1);
            var sd = Math.sqrt(qtys.reduce(function (a, q) { return a + Math.pow(q - mean, 2); }, 0) / (qtys.length || 1));
            return [x.code, fc.filter(function (f) { return f.oemQty === null; }).length + ' 周', fc.filter(function (f) { return f.status === 'discrepancy'; }).length + ' 次',
              fc.filter(function (f) { return f.status === 'freeze_changed'; }).length + ' 次', fc.filter(function (f) { return f.status === 'inserted'; }).length + ' 次',
              x.planFulfil + '%', (mean ? (sd / mean * 100).toFixed(1) : '—') + '%'];
          }), note: '确认及时性与插单应对由外部 FCST/OEM 确认数据体现' }),
        'F 采购提前期与交付': U.table({ head: ['项目', '数值'], rows: [['整机生产交付周期', '由委外订单计划体现（本平台不建设生产计划）'],
          ['订单交付记录', pos.length + ' 笔（该代工厂同时作为供应商承接少量材料直送）'], ['交付及时率（材料直送部分）', st.onTimeRate === null ? '暂无交付记录' : st.onTimeRate + '%']] }),
        'G 供应链风险': '<div class="grid c4">' + [['经营 / 产能风险', s.riskLevel + '（' + (s.gap || '无缺口记录') + '）'],
          ['财务风险', reqRisk(code)], ['地域风险', s.region + '（单一区域）'], ['外部环境风险', s.gap || '无']].map(function (k) {
          return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
        }).join('') + '</div>',
        'H 综合经营表现': '<div class="grid c4">' + [['代工金额（24 个月口径·演示假设）', U.money(o.amount) + ' 元'], ['质量合格率', s.qualityRate + '%'],
          ['平均齐套率', o.kitting + '%'], ['配合度', s.coop + ' / 5'], ['改善表现', o.notKitted + ' 笔未齐套 / ' + o.overdue + ' 笔逾期（待改善）'], ['数据来源', '委外订单 + 供应商主数据（演示）']].map(function (k) {
          return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
        }).join('') + '</div>' + '<div class="tip" style="margin-top:8px">供应商画像不单独设置库龄与库存成本项（库存影响在 SKU 与材料画像中体现）。</div>'
      };
    } else {
      var mats = M.MATERIALS.filter(function (m) { return m.suppliers.indexOf(code) >= 0; });
      var skusUsing = M.SKUS.filter(function (x) { return (M.BOM_MAP[x.code].comps || []).some(function (c) { return mats.some(function (m) { return m.code === c.code; }); }); });
      secs = {
        'A 基础属性与供应范围': '<div class="grid c4">' + [['供应商', code + ' ' + s.name], ['类型', s.type], ['地区', s.region], ['结算条件', s.terms],
          ['准入年份', s.since], ['供应材料', mats.length + ' 项（' + mats.slice(0, 4).map(function (m) { return m.code; }).join('/') + (mats.length > 4 ? '…' : '') + '）'],
          ['关联 SKU', skusUsing.length + ' 款'], ['供应范围', '材料直供（含直送代工厂与入库调拨两种交付路径）']].map(function (k) {
          return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
        }).join('') + '</div>',
        'B 产品与生产能力（材料供应商重点：供应范围 / 产能 / 供应周期）': U.table({ head: ['项目', '数值'],
          rows: [['月产能（报备）', s.capacity === null ? '产能数据缺失（未报备）' : U.num(s.capacity) + ' 件/月'],
            ['供应材料范围', mats.map(function (m) { return m.code + '(' + m.cat + ')'; }).join(' / ')],
            ['供应周期（端到端 LT 区间）', (mats.length ? Math.min.apply(null, mats.map(function (m) { return m.ltTotal; })) : 0) + ' ~ ' + (mats.length ? Math.max.apply(null, mats.map(function (m) { return m.ltTotal; })) : 0) + ' 天'],
            ['产能约束', s.capacity === null ? '未报备，无法确认产能余量（需人工确认）' : '单次采购量需与月产能匹配（ST-05 约束）'],
            ['四类能力（产品/工艺/资源/时间）', '由供应商关系体现：材料能力见材料画像 C，时间能力见材料画像 D（不重复维护）']],
          note: '供应商画像不重复材料与 SKU 的明细，只展示其作为供应方的能力与关联' }),
        'C 委外全生命周期表现': '<div class="tip">' + U.esc(s.name) + ' 为材料供应商，不承担委外生产（委外全生命周期表现仅对 OEM 代工厂展示）。</div>',
        'D 替代料质量与成本': (function () {
          var rows = mats.reduce(function (a, m) { M.altOf(m.code).forEach(function (x) { if (x.subSupply.indexOf(code) >= 0) a.push([m.code, m.name, x.main, x.sub, x.status, x.priceDiffPct + '%']); }); return a; }, []);
          return rows.length ? U.table({ head: ['关联料号', '名称', '主料', '替代料', '认证状态', '价差'], rows: rows }) : '<div class="tip">该供应商暂未承接替代料供应（如实为空）</div>';
        })(),
        'E 需求与计划稳定性响应': U.table({ head: ['项目', '数值'], rows: [['供应承诺兑现（准时到货）', st.delivered ? st.onTimeRate + '%（' + st.delivered + ' 笔已交付中 ' + (st.delivered - Math.round(st.delivered * (st.onTimeRate || 0) / 100)) + ' 笔逾期）' : '暂无交付记录'],
          ['确认及时性', pos.filter(function (p) { return p.unconfirmed; }).length ? pos.filter(function (p) { return p.unconfirmed; }).length + ' 笔订单尚未确认交期' : '全部订单已确认交期'],
          ['插单应对 / 需求变化适应', st.onTimeRate !== null && st.onTimeRate >= 95 ? '较强（交付稳定）' : '一般（存在逾期，插单需提前沟通）']] }),
        'F 采购提前期与交付': U.table({ head: ['料号', '名称', '标准 LT(天)', 'MOQ', '份额', '交付记录', '逾期笔数'],
          rows: mats.map(function (m) { var sp = M.supStats(code); var p = M.POS.filter(function (x) { return x.item === m.code && x.supplier === code; });
            if (!p.length) p = M.POS.filter(function (x) { return x.item === m.code; });
            return [m.code, m.name, m.ltTotal, m.moq, m.share[m.suppliers.indexOf(code)] + '%', p.length + ' 笔', p.filter(function (x) { return x.lateDays > 0; }).length + ' 笔']; }),
          note: '交付记录按订单逐笔比对承诺交期与实际交期得出' }),
        'G 供应链风险': '<div class="grid c4">' + [['经营风险', s.riskLevel], ['产能风险', s.capacity === null ? '高（产能未报备）' : (s.capacity < 200000 ? '中（产能偏紧）' : '低')],
          ['财务风险', reqRisk(code)], ['地域风险', s.region + '（' + (s.region === '东莞' || s.region === '深圳' ? '珠三角集中' : '单区域') + '）'],
          ['外部环境风险', s.gap || '无'], ['供应中断风险', mats.some(function (m) { return m.single; }) ? '高（含单源料号 ' + mats.filter(function (m) { return m.single; }).map(function (m) { return m.code; }).join('/') + '）' : '低']].map(function (k) {
          return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
        }).join('') + '</div>',
        'H 综合经营表现': '<div class="grid c4">' + [['采购金额（24 个月）', U.money(st.amount) + ' 元'], ['采购金额占比', st.share + '%'],
          ['质量合格率', st.quality + '%'], ['交付及时率', st.onTimeRate === null ? '暂无数据' : st.onTimeRate + '%'], ['配合度', st.coop + ' / 5'], ['改善表现', st.lateOrders + ' 笔逾期，' + (st.onTimeRate !== null && st.onTimeRate < 92 ? '已触发 ST-06 改善' : '表现达标')]].map(function (k) {
          return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>';
        }).join('') + '</div>'
      };
    }
    return {
      title: '供应商画像 · ' + code + ' ' + s.name, secs: secs,
      evidence: s.isOem ? M.EV.EV('委外生产订单 + 供应商主数据（演示）',
        ['代工厂 ' + code + '：委外订单 ' + M.oemStats(code).orders + ' 笔，平均齐套率 ' + M.oemStats(code).kitting + '%，平均损耗 ' + M.oemStats(code).loss + '%',
          '月产能 ' + (s.capacity === null ? '未报备' : s.capacity + ' 台') + '，交付记录 ' + pos.length + ' 笔'],
        '代工厂 ' + code, '齐套率 = Σ已发料/Σ订单量；损耗率 = Σ损耗/Σ发料；代工金额 = Σ数量 × 45 元/台（演示假设）',
        '先取订单明细，再汇总为画像指标；缺失项如实标注', '与委外订单、SKU 画像一致（同一数据源）') : M.EV.sup(code),
      trust: s.capacity === null || st.onTimeRate === null ? '降级' : '正常',
      trustNote: s.capacity === null ? '该供应商月产能数据缺失，产能利用率与余量无法计算（依据不足）' : (st.onTimeRate === null ? '该供应商暂无交付记录，交付表现无法评价' : ''),
      graph: code, links: []
    };
  }
  function reqRisk(code) {
    var mp = { S01: '中（进口代理，汇率敞口）', S02: '低', S03: '低', S04: '中（面板行业周期）', S05: '中', S06: '低', S07: '高（财务评估未通过）', S08: '中', S09: '中', S10: '中', S11: '低', S12: '中' };
    return mp[code] || '未评估（暂无数据）';
  }
  /* ---------- 打开对象画像（抽屉） ---------- */
  var CUR = { detail: null, code: null, kind: null };
  /* v0.6：多维雷达图（统一 10 分制 + 原始值 + 评分依据；实时读取已有指标结果与标签，不启动批量 JOB） */
  function radarPane(kind, code) {
    var E = global.ENG;
    if (!E || !E.RADAR || !E.RADAR[kind]) return '';
    var r = E.radar(kind, code);
    var rows = r.dims.map(function (d) {
      return [d.name, d.score + ' / 10',
        d.parts.map(function (p) { return p.name + ' ' + (p.raw === null ? '—（依据不足）' : U.num(p.raw, 2) + (p.unit === 'CV' || p.unit === '0/1' ? '' : p.unit)) + (p.w !== 1 ? '（权重 ' + p.w + '）' : ''); }).join('；'),
        d.parts.map(function (p) { return ({ up: '正向', down: '反向', band: '区间最优' })[p.dir] || '—'; }).join('/'),
        d.rule];
    });
    return '<div class="card" style="margin-bottom:12px"><h3>多维画像雷达（统一 10 分制） ' + U.tag('评分可追溯', 'b') +
      ' <span class="ev-btn" data-radarr="' + U.esc(kind) + '|' + U.esc(code) + '">评分规则与指标配置</span></h3>' +
      '<div class="eng-split">' +
      '<div>' + E.radarSvg(kind, code, 264) + '<div class="tbl-cap" style="text-align:center">综合 <b class="mono">' + r.overall + '</b> / 10（各维度等权平均）</div></div>' +
      '<div>' + U.table({ head: ['评价维度', '10 分制', '原始业务指标值', '评分方向', '评分规则'], rows: rows,
        note: '原始业务指标值同时保留（不只看分数）；评分由该指标在<b>同类型对象群体中的真实分布</b>与方向规则推导' }) + '</div></div>' +
      '<div class="tbl-cap">画像优先<b>实时读取已有指标结果与分类标签</b>组合展示，不为打开画像启动批量计算 JOB；不同指标可能为正向 / 反向 / 区间最优，评分规则可配置、可解释、可追溯。</div></div>';
  }
  function openDetail(kind, code) {
    var d = kind === 'sku' ? skuDetail(code) : (kind === 'mat' ? matDetail(code) : supDetail(code));
    CUR = { detail: d, code: code, kind: kind };
    var secEv = {};
    Object.keys(d.secs).forEach(function (k) { secEv[k] = d.evidence; });
    if (kind === 'mat') { secEv['E 库龄与库存成本'] = M.EV.inv(code); var lt = ltBlock(code); secEv['D 采购提前期分析（五阶段）'] = lt.ev; }
    var obj = M.MAT_MAP[code] || M.SKU_MAP[code] || M.SUP_MAP[code] || {};
    var typeLabel = kind === 'sku' ? (obj.line + ' · SKU') : (kind === 'mat' ? (obj.cat + ' · 材料') : (obj.isOem ? 'OEM代工厂' : '材料供应商'));
    var quick = kind === 'mat' ? ('缺口（8 周）<span class="ob-v">' + (M.gapOf(code, 8).gap > 0 ? U.num(M.gapOf(code, 8).gap) + ' ' + obj.unit : '无缺口') + '</span>｜LT <span class="ob-v">' + obj.ltTotal + ' 天</span>｜可用 <span class="ob-v">' + U.num(M.invCost(code).avail) + '</span>')
      : kind === 'sku' ? ('年需求 <span class="ob-v">' + U.num(obj.annual) + ' 台</span>｜BOM <span class="ob-v">' + (bomStatusLabel(code)) + '</span>｜代工厂 <span class="ob-v">' + (obj.oem || '—') + '</span>')
        : ('订单 <span class="ob-v">' + M.supStats(code).orders + ' 笔</span>｜交付及时率 <span class="ob-v">' + (M.supStats(code).onTimeRate === null ? '暂无数据' : M.supStats(code).onTimeRate + '%') + '</span>｜风险 <span class="ob-v">' + (obj.riskLevel || '—') + '</span>');
    var detailPane = '<div class="objbar"><div class="ob-main"><b>' + U.esc(code + ' ' + (obj.name || '')) + '</b><span>' + U.esc(typeLabel) + ' · 演示数据</span></div>' +
      '<div class="ob-side"><span class="ob-k">数据可信状态</span>' + U.trustTag(d.trust) +
      '<span class="ob-k">' + quick + '</span></div></div>' +
      radarPane(kind, code) +
      global.MVIEW.detailSection(kind, code) +
      Object.keys(d.secs).map(function (k) { return '<div class="ev-sec" data-sec="' + U.esc(k) + '"><div class="k">' + U.esc(k) + ' <span class="ev-btn" data-pev="' + U.esc(k) + '">查看依据</span></div><div class="v">' + d.secs[k] + '</div></div>'; }).join('') +
      '<div class="ev-sec"><div class="k">局部关系图（知识图谱） <span class="ev-btn" data-pev="关系">查看关系来源</span></div><div class="v">' + U.graph(code, 2) + '</div></div>';
    /* v0.2：画像内部新增「关系网络」标签页（以当前对象为中心；不新增导航层级） */
    var body = '<div class="tabs" id="dTabs"><span class="tab active" data-dtab="detail">画像详情</span>' +
      '<span class="tab" data-dtab="graph">关系网络</span>' +
      '<span class="ev-note">关系网络以本对象为中心，可跨 SKU / 材料 / 供应商 / 工厂探索、查看关系详情与图谱问答</span></div>' +
      '<div data-pane="detail">' + detailPane + '</div>' +
      '<div data-pane="graph" style="display:none"><div id="kgHost"></div></div>';
    d.secEv = secEv;
    U.drawer({ title: U.esc(d.title), tag: U.tag('业务画像', 'b') + ' ' + U.tag('演示数据', 'demo'), kind: 'profile', body: body });
    U.animatedBars(U.$('#drawerBody')); U.animatedFills(U.$('#drawerBody'));
  }

  var HOOKED = false;
  U.openProfile = function (kind, code) { openDetail(kind, code); };
  /* ⚠ 抽屉内的页签/证据按钮绑定必须在脚本加载时就完成：
     否则从「业务建模 → 打开关系网络」等非业务画像入口直接跳转时，页签点击无响应。 */
  function hook() {
    if (HOOKED) return; HOOKED = true;
    document.addEventListener('click', function (e) {
      /* 关系图节点与「打开完整画像」由 ui-core 统一处理（U.openNode / U.openProfile） */
      var dt = e.target.closest('[data-dtab]');
      if (dt && U.$('#drawerBody').contains(dt)) {
        var pane = dt.dataset.dtab;
        U.$$('#drawerBody [data-dtab]').forEach(function (x) { x.classList.toggle('active', x === dt); });
        U.$$('#drawerBody [data-pane]').forEach(function (p) { p.style.display = p.dataset.pane === pane ? '' : 'none'; });
        if (pane === 'graph' && global.GRAPH && CUR.code) {
          global.GRAPH.openInto(U.$('#kgHost'), CUR.code, { panel: 'off' });
        }
        return;
      }
      var pe = e.target.closest('[data-pev]');
      var ra = e.target.closest('[data-radarr]');
      if (ra) {
        var a = ra.dataset.radarr.split('|'), k = a[0], c = a[1], E = global.ENG;
        U.drawer({
          title: U.esc('评分规则与指标配置 · ' + c), tag: U.tag('画像评分', 'b'),
          body: U.table({ head: ['评价维度', '10 分制', '组成指标', '评分规则'], rows: E.radar(k, c).dims.map(function (d) {
            return [d.name, d.score + ' / 10',
              d.parts.map(function (p) { return p.id + ' ' + p.name + '（权重 ' + p.w + '）'; }).join('；'), d.rule];
          }), note: '指标定义、计算公式与数据依赖在「三引擎 → 指标引擎」维护；本页评分只是指标的消费方，不重复定义口径' }) +
            U.table({ head: ['评分依据明细', '方向 / 分布 / 公式'], rows: E.radar(k, c).dims.flatMap(function (d) {
              return d.parts.map(function (p) { return [p.id + ' ' + p.name + (p.inadequate ? '（依据不足，按中性 5 分）' : ''), p.basis]; });
            }), cls: 'compact', note: '任一评分都能回到「哪个指标、什么方向、在同类型对象中的分布区间、依据哪个公式」' })
        });
        return;
      }
      if (pe) {
        var key = pe.dataset.pev, d = CUR.detail;
        if (!d) return;
        if (key === '关系') { U.showEvidence('关系来源 · ' + CUR.code, M.EV.graphPath(CUR.code, '相关业务对象'), '正常', '', U.tag('知识图谱', 'b')); return; }
        var ev = (d.secEv && d.secEv[key]) || d.evidence;
        U.showEvidence(key + ' 的依据', ev, d.trust, d.trustNote);
        return;
      }
      var relBtn = e.target.closest('[data-rel]');
      if (relBtn) { var n2 = M.getNode(relBtn.dataset.rel); U.showEvidence('关系 · ' + relBtn.dataset.rel, M.EV.graphPath(CUR.code || '', relBtn.dataset.rel + ' ' + (n2.label || '')), '正常', '', U.tag('知识图谱', 'b')); }
    });
  }
  hook();

  /* ---------- 视图注册 ---------- */
  var FIL = { sku: { kw: '', line: '', kraljic: '', sort: 'annual', nine: '', quad: '', abc: '' },
    mat: { kw: '', cat: '', kraljic: '', risk: '', sort: 'gap', nine: '', quad: '', abc: '' },
    sup: { kw: '', type: '', risk: '', sort: 'amount', nine: '', quad: '', abc: '' } };
  /* 按第一阶段标签 / 四象限筛选（与列表、分布卡同源） */
  function passModel(kind, code, f) {
    var fk = MOD.of(kind, code);
    if (f.nine && fk.nine !== f.nine) return false;
    if (f.quad && fk.kraljic.quad !== f.quad) return false;
    if (f.abc && (!fk.abc || fk.abc.abc !== f.abc)) return false;
    return true;
  }
  function tabsHtml(tab) {
    return '<div class="tabs">' + U.viewDef('profile').tabs.map(function (t) {
      return '<span class="tab ' + (t.id === tab ? 'active' : '') + '" data-tab="' + t.id + '">' + U.esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  function clearBtn(f) {
    var on = (f.nine || f.quad || f.abc);
    return '<span class="btn ' + (on ? 'primary' : 'ghost') + ' sm" id="f-clearModel">' + (on ? '清除分类筛选（' + [f.nine, f.abc, f.quad].filter(Boolean).join(' / ') + '）' : '清除分类筛选') + '</span>' +
      '<span class="ev-note">分类筛选与上方分布卡联动</span>';
  }
  function renderSku() {
    var f = FIL.sku;
    var rows = M.SKUS.slice();
    if (f.kw) rows = rows.filter(function (s) { return (s.code + s.name + s.series).indexOf(f.kw) >= 0; });
    if (f.line) rows = rows.filter(function (s) { return s.line === f.line; });
    if (f.kraljic) rows = rows.filter(function (s) { return s.kraljic === f.kraljic; });
    rows = rows.filter(function (s) { return passModel('sku', s.code, f); });
    rows.sort(function (a, b) { return f.sort === 'annual' ? b.annual - a.annual : (f.sort === 'line' ? (a.line < b.line ? -1 : 1) : 0); });
    var body = U.table({
      head: ['SKU', '名称', '产品线', '阶段 / 生命周期', 'ABC', 'XYZ', '九宫格', '卡拉杰克', '价值/风险', '代工厂', '年需求(台)', 'BOM 状态', '关键材料缺口'],
      rows: rows.map(function (s) {
        var bom = M.BOM_MAP[s.code];
        var gaps = (bom.comps || []).filter(function (c) { return M.gapOf(c.code, s.window).gap > 0; });
        var mf = MOD.of('sku', s.code);
        return [s.code, s.name, s.line, s.stage + ' / ' + s.lifecycle, mf.abc ? mf.abc.abc : '—', mf.xyz ? mf.xyz.xyz : '—', mf.nine, mf.kraljic.quad,
          (mf.kraljic.value === null ? '依据不足' : mf.kraljic.value + ' / ' + mf.kraljic.risk), s.oem, U.num(s.annual),
          bom.status === 'missing' ? '缺 BOM' : (bom.status === 'partial' ? '未齐套' : bom.version), gaps.length + ' 项'];
      }),
      rowAttr: function (r) { return 'data-kind="sku" data-code="' + r[0] + '"'; },
      clickCol: 0,
      note: '共 ' + rows.length + ' 款 SKU｜ABC=销售收入贡献；XYZ=需求稳定性；九宫格=ABC+XYZ；卡拉杰克=第二阶段四象限（价值/风险为两阶段评分）'
    });
    return body;
  }
  function renderMat() {
    var f = FIL.mat;
    var rows = M.MATERIALS.slice();
    if (f.kw) rows = rows.filter(function (m) { return (m.code + m.name + m.cat).indexOf(f.kw) >= 0; });
    if (f.cat) rows = rows.filter(function (m) { return m.cat === f.cat; });
    if (f.kraljic) rows = rows.filter(function (m) { return m.kraljic === f.kraljic; });
    var cached = rows.map(function (m) { return { m: m, g: M.gapOf(m.code, 8), c: M.invCost(m.code), st: M.supStats(m.suppliers[0]) }; });
    cached = cached.filter(function (x) { return passModel('mat', x.m.code, f); });
    if (f.risk === '缺口') cached = cached.filter(function (x) { return x.g.gap > 0; });
    if (f.risk === '单源') cached = cached.filter(function (x) { return x.m.single; });
    if (f.risk === '呆滞') cached = cached.filter(function (x) { return x.c.judge.indexOf('呆滞') >= 0 || x.c.judge === '潜在积压'; });
    if (f.risk === '产能缺失') cached = cached.filter(function (x) { return x.m.suppliers.some(function (s) { return M.SUP_MAP[s].capacity === null; }); });
    cached.sort(function (a, b) { return f.sort === 'gap' ? b.g.gap - a.g.gap : (f.sort === 'lt' ? b.m.ltTotal - a.m.ltTotal : (f.sort === 'value' ? b.c.value - a.c.value : 0)); });
    return U.table({
      head: ['料号', '名称', '类别', 'ABC', 'XYZ', '九宫格', '卡拉杰克', '价值/风险', '来源', 'LT(天)', '可用', '8周缺口', '库存判定'],
      rows: cached.map(function (x) {
        var mf = MOD.of('mat', x.m.code);
        return [x.m.code, x.m.name, x.m.cat, mf.abc ? mf.abc.abc : '—', mf.xyz ? mf.xyz.xyz : '—', mf.nine, mf.kraljic.quad,
          (mf.kraljic.value === null ? '依据不足' : mf.kraljic.value + ' / ' + mf.kraljic.risk),
          x.m.single ? '单源(' + x.m.suppliers.join('/') + ')' : '多源(' + x.m.suppliers.join('/') + ')', x.m.ltTotal,
          U.num(x.c.avail), (x.g.gap > 0 ? U.num(x.g.gap) : '无缺口'), x.c.judge];
      }),
      rowAttr: function (r) { return 'data-kind="mat" data-code="' + r[0] + '"'; },
      clickCol: 0,
      note: '共 ' + cached.length + ' 项材料｜ABC=消耗金额贡献；XYZ=消耗波动；九宫格=ABC+XYZ；卡拉杰克=第二阶段四象限'
    });
  }
  function renderSup() {
    var f = FIL.sup;
    var rows = M.SUPPLIERS.slice();
    if (f.kw) rows = rows.filter(function (s) { return (s.code + s.name + s.type).indexOf(f.kw) >= 0; });
    if (f.type) rows = rows.filter(function (s) { return (f.type === 'OEM' ? s.isOem : !s.isOem); });
    if (f.risk) rows = rows.filter(function (s) { return s.riskLevel === f.risk; });
    var cached = rows.map(function (s) { return { s: s, st: M.supStats(s.code), o: s.isOem ? M.oemStats(s.code) : null }; });
    cached = cached.filter(function (x) { return passModel('sup', x.s.code, f); });
    cached.sort(function (a, b) { return f.sort === 'amount' ? (b.o ? b.o.amount : b.st.amount) - (a.o ? a.o.amount : a.st.amount) : (a.s.code < b.s.code ? -1 : 1); });
    return U.table({
      head: ['供应商', '类型', '地区', 'ABC', '卡拉杰克', '价值/风险', '供应范围', (f.type === 'OEM' ? '代工金额(演示)' : '采购金额(24个月)'), '金额占比', '交付及时率', '质量合格率', '风险等级', '能力缺口'],
      rows: cached.map(function (x) {
        var mf = MOD.of('sup', x.s.code);
        return [x.s.code + ' ' + x.s.name, x.s.type, x.s.region, mf.abc ? mf.abc.abc : '—', mf.kraljic.quad,
          (mf.kraljic.value === null ? '依据不足' : mf.kraljic.value + ' / ' + mf.kraljic.risk),
          x.s.isOem ? ('服务工厂 ' + x.s.factory + '，' + x.o.orders + ' 笔委外订单') : ('材料 ' + x.st.materials.length + ' 项'),
          U.money(x.o ? x.o.amount : x.st.amount) + ' 元', x.s.isOem ? '—（代工口径）' : x.st.share + '%',
          x.st.onTimeRate === null ? '暂无数据' : x.st.onTimeRate + '%', x.s.qualityRate + '%', x.s.riskLevel, x.s.capacity === null ? '月产能数据缺失' : ''];
      }),
      rowAttr: function (r) { return 'data-kind="sup" data-code="' + r[0].split(' ')[0] + '"'; },
      clickCol: 0,
      note: '共 ' + cached.length + ' 家供应商（含 2 家 OEM 代工厂）｜ABC=采购金额贡献（供应商不做 XYZ）；卡拉杰克=第二阶段四象限'
    });
  }
  U.register('profile', {
    title: '业务画像', crumb: 'AI采购与供应链策略平台 · 业务画像（SKU / 材料 / 供应商）',
    tabs: [{ id: 'sku', label: 'SKU 画像' }, { id: 'mat', label: '材料画像' }, { id: 'sup', label: '供应商画像' }],
    render: function (params, tab) {
      tab = tab || 'sku';
      if (tab === 'sku') {
        return U.pageHead({ title: 'SKU 画像', tags: [U.tag('产品与生产能力画像', 'b'), U.tag('演示数据', 'demo')],
          brief: 'SKU 的分类标签、核心指标与关键风险；点击行查看完整画像与依据。',
          longNote: '画像包含 A 基础属性 / B 需求结构与关联关系 / C 产品与生产能力模型 / D 需求与计划稳定性 / E 委外全生命周期 / F 替代料 / G 库龄与库存成本 / H 供应链风险；抽屉首屏提供「价值分类与采购组合定位」（两阶段模型）。<br><br><b>口径</b>：雷达图评分可追溯原始值与评分规则；不得把缺失数据当作零分，不得编造综合评分；指标单位与统计周期随详情保留。' }) +
          U.chain({ kind: 'rel', title: 'SKU 的业务关联（仅真实关系）', nodes: [
            { t: 'SKU', s: '当前视角', ico: '▦', cur: true },
            { t: 'BOM', s: '组成材料', ico: '⛬', to: { view: 'bizobj', tab: 'types' } },
            { t: '材料', s: '关键料 / 替代料', ico: '▤', to: { view: 'profile', tab: 'mat' } },
            { t: '代工厂 / 供应商', s: '委外生产', ico: '◧', to: { view: 'profile', tab: 'sup' } },
            { t: '分析模型标签', s: 'ABC+XYZ / 卡拉杰克', ico: '◆', to: { view: 'analytics', tab: 'result' } },
            { t: '适用策略', s: '共建策略', ico: '◎', to: { view: 'strategya', tab: 'assets' } }
          ], note: '关系指向：说明「它们有什么联系」，不代表必须执行下一步。' }) + tabsHtml(tab) +
          '<div class="filters"><input id="f-kw" placeholder="搜索 SKU / 名称 / 系列" value="' + U.esc(FIL.sku.kw) + '">' +
          '<select id="f-line"><option value="">全部产品线</option>' + ['游戏本', '外设', '迷你主机', '配件'].map(function (x) { return '<option ' + (FIL.sku.line === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<select id="f-kraljic"><option value="">全部 Kraljic</option>' + ['战略', '杠杆', '瓶颈', '常规'].map(function (x) { return '<option ' + (FIL.sku.kraljic === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<select id="f-sort"><option value="annual">按年需求降序</option><option value="line" ' + (FIL.sku.sort === 'line' ? 'selected' : '') + '>按产品线</option></select>' +
          clearBtn(FIL.sku) + '</div>' + global.MVIEW.distCard('sku', FIL.sku) +
          renderSku() + '<div class="tbl-cap">画像包含 A 基础属性 / B 需求结构与关联关系 / C 产品与生产能力模型 / D 需求与计划稳定性 / E 委外全生命周期 / F 替代料 / G 库龄与库存成本 / H 供应链风险，并在抽屉首屏提供「价值分类与采购组合定位」（两阶段模型）—— 点击行查看完整画像。</div>';
      }
      if (tab === 'mat') {
        return U.pageHead({ title: '材料画像', tags: [U.tag('材料供应与库存画像', 'b'), U.tag('演示数据', 'demo')],
          brief: '材料的分类标签、供应与库存关键指标、风险与替代可用性。',
          longNote: '画像包含 A 基础属性 / B 需求结构与关联关系 / C 采购特征与约束 / D 采购提前期五阶段 / E 库龄与库存成本 / F 替代料 / G 供应链风险；抽屉首屏提供「价值分类与采购组合定位」（ABC+XYZ → 卡拉杰克）。<br><br><b>口径</b>：不得把缺失数据当作零分，不得编造综合评分；指标单位与统计周期随详情保留。' }) +
          U.chain({ kind: 'rel', title: '材料的业务关联（仅真实关系）', nodes: [
            { t: '材料', s: '当前视角', ico: '▤', cur: true },
            { t: '供应商供货关系', s: '多源 / 单源', ico: '⇄', to: { view: 'profile', tab: 'sup' } },
            { t: 'BOM', s: '被哪些 SKU 使用', ico: '⛬', to: { view: 'bizobj', tab: 'types' } },
            { t: '库存地点', s: '库存归属与状态', ico: '▥' },
            { t: '分析模型标签', s: 'ABC / XYZ / 卡拉杰克', ico: '◆', to: { view: 'analytics', tab: 'result' } },
            { t: '适用策略', s: '共建策略（按物料生效）', ico: '◎', to: { view: 'strategya', tab: 'assets' } }
          ], note: '关系指向：这些关联已存在于业务数据中；<b>未把建议或可选操作画成必经步骤</b>。' }) + tabsHtml(tab) +
          '<div class="filters"><input id="f-kw" placeholder="搜索料号 / 名称 / 类别" value="' + U.esc(FIL.mat.kw) + '">' +
          '<select id="f-cat"><option value="">全部类别</option>' + M.MATERIALS.map(function (m) { return m.cat; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (x) { return '<option ' + (FIL.mat.cat === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<select id="f-kraljic"><option value="">全部 Kraljic</option>' + ['战略', '杠杆', '瓶颈', '常规'].map(function (x) { return '<option ' + (FIL.mat.kraljic === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<select id="f-risk"><option value="">全部</option>' + ['缺口', '单源', '呆滞', '产能缺失'].map(function (x) { return '<option ' + (FIL.mat.risk === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<select id="f-sort"><option value="gap">按缺口降序</option><option value="lt" ' + (FIL.mat.sort === 'lt' ? 'selected' : '') + '>按 LT 降序</option><option value="value" ' + (FIL.mat.sort === 'value' ? 'selected' : '') + '>按库存金额</option></select>' +
          clearBtn(FIL.mat) + '</div>' + global.MVIEW.distCard('mat', FIL.mat) +
          renderMat() + '<div class="tbl-cap">画像包含 A 基础属性 / B 需求结构与关联关系 / C 采购特征与约束 / D 采购提前期五阶段 / E 库龄与库存成本 / F 替代料 / G 供应链风险，并在抽屉首屏提供「价值分类与采购组合定位」（ABC+XYZ → 卡拉杰克）。</div>';
      }
      return U.pageHead({ title: '供应商画像', tags: [U.tag('供应履约与经营画像', 'b'), U.tag('演示数据', 'demo')],
        brief: '供应商的供应范围、履约表现、产能与风险等级。',
        longNote: '画像包含 A 基础与供应范围 / B 产品与生产能力 / C 委外全生命周期表现（仅 OEM）/ D 替代料 / E 计划稳定性响应 / F 提前期与交付 / G 供应链风险 / H 综合经营表现；抽屉首屏提供「价值分类与采购组合定位」（供应商仅 ABC → 卡拉杰克）。<br><br><b>数据来源</b>：交付及时率来自收货记录计算；产能为供应商报备值，<b>部分缺失时不按 100 处理</b>。' }) +
        U.chain({ kind: 'rel', title: '供应商的业务关联（仅真实关系）', nodes: [
          { t: '供应商', s: '当前视角', ico: '◧', cur: true },
          { t: '供货材料', s: '一料多供应商', ico: '▤', to: { view: 'profile', tab: 'mat' } },
          { t: '采购订单', s: '履约与交付', ico: '▩', to: { view: 'execution', tab: 'exe' } },
          { t: '委外订单', s: 'OEM 生产执行', ico: '◨', to: { view: 'execution', tab: 'prep' } },
          { t: '分析模型标签', s: 'ABC / 卡拉杰克', ico: '◆', to: { view: 'analytics', tab: 'result' } }
        ], note: '关系指向：仅 OEM 代工厂才有委外订单关联；材料供应商无此关联。' }) + tabsHtml('sup') +
        '<div class="filters"><input id="f-kw" placeholder="搜索供应商 / 名称 / 类型" value="' + U.esc(FIL.sup.kw) + '">' +
        '<select id="f-type"><option value="">全部类型</option><option value="OEM" ' + (FIL.sup.type === 'OEM' ? 'selected' : '') + '>仅 OEM 代工厂</option><option value="MAT" ' + (FIL.sup.type === 'MAT' ? 'selected' : '') + '>仅材料供应商</option></select>' +
        '<select id="f-risk"><option value="">全部风险等级</option>' + ['低', '中', '高'].map(function (x) { return '<option ' + (FIL.sup.risk === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
        '<select id="f-sort"><option value="amount">按金额降序</option><option value="code" ' + (FIL.sup.sort === 'code' ? 'selected' : '') + '>按编码</option></select>' +
        clearBtn(FIL.sup) + '</div>' + global.MVIEW.distCard('sup', FIL.sup) +
        renderSup() + '<div class="tbl-cap">画像包含 A 基础与供应范围 / B 产品与生产能力 / C 委外全生命周期表现（仅 OEM）/ D 替代料 / E 计划稳定性响应 / F 提前期与交付 / G 供应链风险 / H 综合经营表现，并在抽屉首屏提供「价值分类与采购组合定位」（供应商仅 ABC → 卡拉杰克）。</div>';
    },
    after: function (host, params, tab) {
      hook();
      tab = tab || 'sku';
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('profile', { tab: t.dataset.tab }); }; });
      var bind = function (id, key) { var el = U.$(id, host); if (!el) return; el.onchange = el.oninput = function () { FIL[tab][key] = el.value; U.paintView(); }; };
      bind('#f-kw', 'kw'); bind('#f-cat', 'cat'); bind('#f-line', 'line'); bind('#f-kraljic', 'kraljic'); bind('#f-risk', 'risk'); bind('#f-type', 'type'); bind('#f-sort', 'sort');
      /* 分类分布卡：点击九宫格 / 四象限 / ABC 格筛选清单（再次点击取消） */
      U.$$('.cell[data-nine],.cell[data-quad],.cell[data-abc]', host).forEach(function (c) {
        c.onclick = function () {
          var key = c.dataset.nine ? 'nine' : (c.dataset.quad ? 'quad' : 'abc');
          var val = c.dataset.nine || c.dataset.quad || c.dataset.abc;
          FIL[tab][key] = (FIL[tab][key] === val ? '' : val);
          U.paintView();
        };
      });
      var cl = U.$('#f-clearModel', host);
      if (cl) cl.onclick = function () { FIL[tab].nine = ''; FIL[tab].quad = ''; FIL[tab].abc = ''; U.paintView(); };
      global.MVIEW.hook();
      U.$$('tbody tr', host).forEach(function (tr) {
        tr.onclick = function () { openDetail(tr.dataset.kind, tr.dataset.code); };
      });
    }
  });
})(window);
