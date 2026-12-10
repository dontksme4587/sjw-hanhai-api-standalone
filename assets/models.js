/* ============================================================================
 * 两阶段分类分析引擎（v0.1 新增）
 * 第一阶段：ABC（+XYZ，仅 SKU 与材料）—— 打第一层标签
 * 第二阶段：卡拉杰克（Kraljic）四象限 —— 独立评价「利润影响 / 供应风险」后定位
 * ⚠ 两阶段保持逻辑独立：ABC+XYZ 标签是第二阶段的输入之一，但**不直接决定象限**
 * ⚠ 全部基于 window.MOCK 的演示数据实时计算；模型参数见「策略管理 → 策略参数」
 * ==========================================================================*/
(function (global) {
  'use strict';
  var B = global.MOCK, round = B.round;

  var CFG = {
    version: { abc: 'ABC-V1.2', xyz: 'XYZ-V1.1', kraljic: 'KRALJIC-V2.0', effective: '2026-11-01' },
    abc: {
      period: '2026-01 → 2026-12（近 12 个月）', scope: '企业整体（可配置为工厂 / 采购组织 / 业务范围）',
      cumA: 80, cumB: 95,
      basis: { mat: '材料消耗金额 = Σ（月度实际消耗数量 × 当月单价）', sup: '供应商采购金额 = Σ（台账金额 × 该供应商份额）；OEM 代工厂取委外代工金额（24 个月口径，页内标注）', sku: 'SKU 销售收入 = 年需求数量 × 成品单价' }
    },
    xyz: {
      period: '材料：近 24 个月月度消耗；SKU：近 12 周需求（外部 FCST / OEM 确认）',
      xMax: 0.25, yMax: 0.50,
      rules: ['CV < 0.25 → X（稳定）', '0.25 ≤ CV < 0.50 → Y（一般）', 'CV ≥ 0.50 → Z（波动大）',
        '零需求期间 ≥3 期 → 至少降为 Y；≥6 期 → Z', '异常尖峰（> 均值 + 2σ）单独标注，不单独判 Z', '无有效需求（均值 0）→ 不参与 XYZ 分类（标记“无有效需求”）']
    },
    kraljic: {
      split: 50,
      note: '利润影响与供应风险各按评价因素加权（0–100）；≥50 判为高，否则为低；分界值与权重均可在策略参数中调整',
      w: {
        mat: {
          value: [['材料采购金额占比', 40, '近 12 个月消耗金额 / 全部材料消耗金额'], ['成品成本占比', 25, '单台用量 × 单价 / 关联 SKU 均价'], ['关联 SKU 重要程度', 20, '关联 SKU 的 ABC 加权'], ['缺料对生产交付影响', 15, '库存可供天数（DOS）越短影响越大']],
          risk: [['合格供应商数量', 20, '1 家=100 / 2 家=55 / ≥3 家=25'], ['供应商集中度', 15, '第一供应商份额'], ['采购提前期', 15, '端到端 LT / 140 天'], ['提前期波动（交付逾期）', 10, '关联供应商近 12 个月逾期率'], ['单一来源程度', 15, '单源=100 / 多源=20'], ['替代料可用性与认证', 15, '无替代=100 / 未认证=85 / 认证中=60 / 已认证=25'], ['供应商产能与外部风险', 10, '月产能未报备=80；产能偏紧=65；正常=35']]
        },
        sku: {
          value: [['销售收入贡献', 35, '年需求 × 成品单价 / 全部 SKU 收入'], ['利润贡献', 20, '（单价 − 材料成本）/ 单价'], ['关键材料成本占比', 20, 'Top3 材料成本 / 材料总成本'], ['缺货影响', 15, '收入贡献 + 生命周期（收尾期降低）'], ['重点市场/客户重要度', 10, 'SKU 的 ABC 等级作为辅助输入']],
          risk: [['关键材料供应风险', 35, '按材料成本加权的材料象限风险分'], ['关键材料单一来源程度', 20, '单源材料成本占比'], ['关键材料采购提前期', 15, '按成本加权的 LT'], ['替代难度', 10, '无已认证替代料的成本占比'], ['代工厂产能约束', 10, '产能未报备=80；利用率高=70；正常=40'], ['委外生产交付波动', 10, '齐套率 / 损耗率 / 逾期委外订单']]
        },
        sup: {
          value: [['采购金额贡献', 40, '近 12 个月采购金额占比（OEM 为代工金额）'], ['所供材料价值贡献', 20, '所供材料消耗金额占比'], ['服务关键 SKU 数量', 20, '关联 SKU 数及其 ABC'], ['替换对成本与业务的影响', 20, '单源材料占比 / 是否唯一代工厂']],
          risk: [['供应商依赖程度', 20, '本企业在该供应商上的份额（份额越高依赖越强）'], ['可替代性', 15, '所供单源材料数占比'], ['经营与财务风险', 15, '风险等级 低=25 / 中=55 / 高=90'], ['生产能力与产能余量', 15, '未报备=80；余量小=70；充足=35'], ['交付及时率', 15, '近 12 个月交付及时率（OEM 用齐套率折算）'], ['质量表现', 10, '质量合格率'], ['地域与外部环境风险', 10, '单区域/珠三角集中=55；多区域=30']]
        }
      }
    }
  };
  var RULES = CFG.kraljic.rules = { quad: { s: '战略型（高利润影响 + 高供应风险）→ 长期协同、产能保障、风险监控、替代方案', l: '杠杆型（高利润影响 + 低供应风险）→ 竞争议价、采购规模优化、成本控制', b: '瓶颈型（低利润影响 + 高供应风险）→ 保障供应、寻找替代来源、必要的风险缓冲', n: '常规型（低利润影响 + 低供应风险）→ 标准化采购、简化流程、降低管理成本' } };
  var QUAD = { s: '战略型', l: '杠杆型', b: '瓶颈型', n: '常规型' };
  var QUAD_KEY = { '战略型': 's', '杠杆型': 'l', '瓶颈型': 'b', '常规型': 'n' };

  /* ---------------- 基础统计 ---------------- */
  function stats(qty) {
    var n = qty.length || 1, mean = qty.reduce(function (a, b) { return a + b; }, 0) / n;
    var sd = Math.sqrt(qty.reduce(function (a, b) { return a + Math.pow(b - mean, 2); }, 0) / n);
    var cv = mean > 0 ? sd / mean : null;
    return { n: qty.length, mean: round(mean, 0), sd: round(sd, 0), cv: cv === null ? null : round(cv, 3),
      zero: qty.filter(function (v) { return v === 0; }).length,
      spike: mean > 0 ? qty.filter(function (v) { return v > mean + 2 * sd; }).length : 0 };
  }
  function abcAssign(list, total) {
    var acc = 0;
    list.forEach(function (r) {
      acc += r.amount; r.cum = round(acc / total * 100, 2); r.rank = list.indexOf(r) + 1;
      r.abc = r.cum <= CFG.abc.cumA ? 'A' : (r.cum <= CFG.abc.cumB ? 'B' : 'C');
    });
    // 兜底：累计到 80% 之前至少一个 A
    if (list.length && list[0].abc !== 'A') list[0].abc = 'A';
    return list;
  }
  function monthRange(k) { return B.MONTHS.slice(-k); }
  function ledger12(mat) { var ms = monthRange(12); return B.LEDGER.filter(function (l) { return l.mat === mat && ms.indexOf(l.month) >= 0; }); }
  function amount12(mat) { return ledger12(mat).reduce(function (a, l) { return a + l.amount; }, 0); }
  function supAmount12(code) {
    var ms = monthRange(12), sum = 0;
    B.LEDGER.forEach(function (l) {
      if (ms.indexOf(l.month) < 0) return;
      var m = B.MAT_MAP[l.mat], i = m.suppliers.indexOf(code);
      if (i >= 0) sum += l.amount * m.share[i] / 100;
    });
    return sum;
  }

  /* ---------------- 第一阶段：ABC / XYZ ---------------- */
  var CACHE = {};
  function abcTables() {
    if (CACHE.abc) return CACHE.abc;
    var mats = B.MATERIALS.map(function (m) { return { id: m.code, amount: round(amount12(m.code), 2) }; });
    var totMat = mats.reduce(function (a, x) { return a + x.amount; }, 0);
    abcAssign(mats.sort(function (a, b) { return b.amount - a.amount; }), totMat);
    var sups = B.SUPPLIERS.map(function (s) {
      var amt = s.isOem ? B.oemStats(s.code).amount : supAmount12(s.code);
      return { id: s.code, amount: round(amt, 2), isOem: s.isOem };
    });
    var totSup = sups.reduce(function (a, x) { return a + x.amount; }, 0);
    abcAssign(sups.sort(function (a, b) { return b.amount - a.amount; }), totSup);
    var skus = B.SKUS.map(function (s) { return { id: s.code, amount: s.rev }; });
    var totSku = skus.reduce(function (a, x) { return a + x.amount; }, 0);
    abcAssign(skus.sort(function (a, b) { return b.amount - a.amount; }), totSku);
    CACHE.abc = { mat: mats, sup: sups, sku: skus, totMat: totMat, totSup: totSup, totSku: totSku };
    return CACHE.abc;
  }
  function abcOf(kind, code) {
    var t = abcTables()[kind] || [];
    return t.filter(function (x) { return x.id === code; })[0] || null;
  }
  function xyzLabel(s) {
    if (s.cv === null) return { xyz: '—', why: '近 24 个月无有效消耗（均值 0），不参与 XYZ 分类' };
    var xyz = s.cv < CFG.xyz.xMax ? 'X' : (s.cv < CFG.xyz.yMax ? 'Y' : 'Z');
    var why = 'CV ' + s.cv + '（' + (xyz === 'X' ? '< 0.25' : xyz === 'Y' ? '0.25–0.50' : '≥ 0.50') + '）';
    if (s.zero >= 6) { xyz = 'Z'; why += '；零需求期间 ' + s.zero + ' 期（≥6 期强制 Z）'; }
    else if (s.zero >= 3 && xyz === 'X') { xyz = 'Y'; why += '；零需求期间 ' + s.zero + ' 期（≥3 期降为 Y）'; }
    else if (s.zero > 0) why += '；含零需求期间 ' + s.zero + ' 期';
    if (s.spike > 0) why += '；异常尖峰 ' + s.spike + ' 期';
    return { xyz: xyz, why: why };
  }
  function xyzOf(kind, code) {
    var key = 'xyz_' + kind + '_' + code;
    if (CACHE[key]) return CACHE[key];
    var s;
    if (kind === 'mat') {
      s = stats(B.LEDGER.filter(function (l) { return l.mat === code; }).map(function (l) { return l.qty; }));
    } else if (kind === 'sku') {
      var fc = B.fcstOf(code);
      s = stats(fc.map(function (f) { return f.qty; }));
      s.events = { freeze: fc.filter(function (f) { return f.status === 'freeze_changed'; }).length,
        insert: fc.filter(function (f) { return f.status === 'inserted'; }).length,
        cancel: fc.filter(function (f) { return f.status === 'cancelled'; }).length,
        pending: fc.filter(function (f) { return f.oemQty === null; }).length };
    } else { return null; }
    var l = xyzLabel(s);
    CACHE[key] = { stats: s, xyz: l.xyz, why: l.why, period: CFG.xyz.period };
    return CACHE[key];
  }

  global.MODELS = { cfg: CFG, stats: stats, abcTables: abcTables, abcOf: abcOf, xyzOf: xyzOf, QUAD: QUAD, QUAD_KEY: QUAD_KEY,
    _cache: CACHE, amount12: amount12, supAmount12: supAmount12, monthRange: monthRange };
})(window);

/* ============================================================================
 * 第二阶段：卡拉杰克（Kraljic）四象限 + 统一入口（同一文件内的第二部分）
 * ==========================================================================*/
(function (global) {
  'use strict';
  var M = global.MODELS, B = global.MOCK, round = B.round;
  var CFG = M.cfg, QUAD = M.QUAD, QUAD_KEY = M.QUAD_KEY, CACHE = M._cache, amount12 = M.amount12, supAmount12 = M.supAmount12, abcTables = M.abcTables, abcOf = M.abcOf;
  /* ---------------- v0.1 补充：SKU 成品单价与销售收入（由 BOM 成本反推，保证毛利为正、口径自洽） ---------------- */
  var MK = { '游戏本': [1.20, 1.34], '迷你主机': [1.24, 1.40], '外设': [1.70, 2.05], '配件': [1.45, 1.70] };
  B.SKUS.forEach(function (s, i) {
    var comps = (B.BOM_MAP[s.code].comps || []);
    var cost = comps.reduce(function (a, c) { var m = B.MAT_MAP[c.code]; return a + c.qty * (1 + m.lossRate) * m.priceCur; }, 0);
    var rng = MK[s.line] || [1.2, 1.4];
    var mk = rng[0] + (rng[1] - rng[0]) * (((i * 37) % 100) / 100);
    s.materialCost = round(cost, 2);
    s.price = comps.length ? Math.round(cost * mk) : null;      // 无 BOM 的 SKU 不给单价（依据不足）
    s.margin = s.price ? round((s.price - cost) / s.price * 100, 1) : null;
    s.rev = s.price ? s.annual * s.price : 0;
  });

  /* ---------------- 第二阶段：卡拉杰克（利润影响 / 供应风险） ---------------- */
  function sSum(list, f) { return list.reduce(function (a, x) { return a + f(x); }, 0); }
  function clamp(v, lo, hi) { return Math.max(lo === undefined ? 0 : lo, Math.min(hi === undefined ? 100 : hi, v)); }
  function weighted(factors) {
    var ov = CFG.W_OVERRIDE || {}, v = 0, tw = 0;
    factors.forEach(function (f) {
      var w = f.weight * (ov[f.name] === undefined ? 1 : ov[f.name]);
      f.weightUsed = round(w, 1);
      v += clamp(f.score) * w; tw += w;
    });
    return tw ? round(v / tw, 1) : 0;
  }
  function mkFactor(name, weight, score, detail) { return { name: name, weight: weight, score: round(clamp(score), 1), contrib: round(clamp(score) * weight / 100, 2), detail: detail }; }
  function supLateRate(m) {
    var rs = m.suppliers.map(function (sc) { var st = B.supStats(sc); return st.onTimeRate === null ? 92 : st.onTimeRate; });
    return round(100 - rs.reduce(function (a, b) { return a + b; }, 0) / rs.length, 1);
  }
  function matKraljic(code) {
    var key = 'kr_mat_' + code; if (CACHE[key]) return CACHE[key];
    var m = B.MAT_MAP[code], t = abcTables(), a12 = amount12(code);
    var share = t.totMat ? a12 / t.totMat * 100 : 0;
    var comps = B.SKUS.filter(function (s) { return B.bomQty(s.code, code) > 0; });
    var maxQty = comps.reduce(function (a, s) { return Math.max(a, B.bomQty(s.code, code)); }, 1);
    var avgSkuPrice = comps.length ? sSum(comps, function (s) { return s.price || 0; }) / comps.length : 0;
    var costScore = avgSkuPrice ? clamp(maxQty * m.priceCur / avgSkuPrice * 320) : 40;
    var skuImp = comps.length ? sSum(comps, function (s) { var a = abcOf('sku', s.code); return a ? (a.abc === 'A' ? 100 : a.abc === 'B' ? 65 : 35) : 35; }) / comps.length : 30;
    var dos = B.invCost(code).dos;
    var shortage = dos <= 3 ? 100 : dos <= 7 ? 80 : dos <= 14 ? 60 : dos <= 30 ? 40 : 20;
    var value = [
      mkFactor('材料采购金额占比', 40, Math.sqrt(share / 8) * 100, '近 12 个月消耗金额 ' + Math.round(a12) + ' 元，占全部材料 ' + round(share, 2) + '%（分值按 √ 压缩，避免仅头部少数料号占据高分）'),
      mkFactor('成品成本占比', 25, costScore, '单台最高用量 ' + maxQty + ' × 单价 ' + m.priceCur + ' 元 / 关联 SKU 均价 ' + Math.round(avgSkuPrice) + ' 元'),
      mkFactor('关联 SKU 重要程度', 20, skuImp, comps.length + ' 款 SKU 使用（按 SKU 的 ABC 加权）'),
      mkFactor('缺料对生产交付影响', 15, shortage, '库存可供天数 DOS ' + dos + ' 天')
    ];
    var supCnt = m.suppliers.length;
    var capNull = m.suppliers.filter(function (sc) { return B.SUP_MAP[sc].capacity === null; }).length;
    var alts = B.altOf(code);
    var commodity = (m.abc === 'C' && m.ltTotal < 40 && !m.longLead);   // 通用/标准件：单源与无替代料的实际风险显著低于专用件
    var altScore = alts.length === 0 ? (supCnt >= 2 ? 60 : (commodity ? 50 : 90))
      : (alts.some(function (a) { return a.status === '已认证'; }) ? 20 : (alts.some(function (a) { return a.status === '认证中'; }) ? 55 : 80));
    var ltVar = supLateRate(m);
    var risk = [
      mkFactor('合格供应商数量', 20, supCnt === 1 ? (m.longLead ? 95 : (commodity ? 45 : 75)) : (supCnt === 2 ? 45 : 20), supCnt + ' 家（' + m.suppliers.join('/') + '）' + (commodity ? '｜标准件，多源可随时开发' : '')),
      mkFactor('供应商集中度', 15, (m.share[0] - 50) / 50 * 100, '第一来源 ' + m.suppliers[0] + ' 份额 ' + m.share[0] + '%'),
      mkFactor('采购提前期', 15, (m.ltTotal - 30) / 110 * 100, '端到端 LT ' + m.ltTotal + ' 天' + (m.longLead ? '（长周期）' : '')),
      mkFactor('提前期波动（交付逾期）', 10, ltVar * 2, '关联供应商近 12 个月平均逾期率 ' + ltVar + '%'),
      mkFactor('单一来源程度', 15, m.single ? 100 : 20, m.single ? '单一来源' : '多源'),
      mkFactor('替代料可用性与认证', 15, altScore, alts.length ? alts.map(function (a) { return a.sub + '(' + a.status + ')'; }).join('、') : '无替代料'),
      mkFactor('供应商产能与外部风险', 10, capNull ? 100 : (B.SUP_MAP[m.suppliers[0]].capacity < 100000 ? 75 : 30), capNull ? '月产能未报备' : '月产能 ' + B.SUP_MAP[m.suppliers[0]].capacity)
    ];
    var v = weighted(value), r = weighted(risk);
    var quad = v >= CFG.kraljic.split && r >= CFG.kraljic.split ? QUAD.s : (v >= CFG.kraljic.split ? QUAD.l : (r >= CFG.kraljic.split ? QUAD.b : QUAD.n));
    CACHE[key] = { kind: 'mat', id: code, value: v, risk: r, quad: quad, valueFactors: value, riskFactors: risk,
      drivers: value.concat(risk).sort(function (x, y) { return y.contrib - x.contrib; }).slice(0, 3) };
    return CACHE[key];
  }
  function skuKraljic(code) {
    var key = 'kr_sku_' + code; if (CACHE[key]) return CACHE[key];
    var s = B.SKU_MAP[code], comps = (B.BOM_MAP[code].comps || []), t = abcTables();
    if (!comps.length) {
      CACHE[key] = { kind: 'sku', id: code, value: null, risk: null, quad: '—', valueFactors: [], riskFactors: [], drivers: [],
        gap: '该 SKU 缺 BOM（外部数据缺失）：无法计算材料成本、毛利与供应风险，按「数据缺口」处理，不做卡拉杰克定位' };
      return CACHE[key];
    }
    var cost = sSum(comps, function (c) { var m = B.MAT_MAP[c.code]; return c.qty * (1 + m.lossRate) * m.priceCur; });
    var rows = comps.map(function (c) { var m = B.MAT_MAP[c.code], v = c.qty * (1 + m.lossRate) * m.priceCur; return { code: c.code, m: m, cost: v, share: cost ? v / cost * 100 : 0 }; }).sort(function (a, b) { return b.cost - a.cost; });
    var top3 = rows.slice(0, 3).reduce(function (a, x) { return a + x.share; }, 0);
    var revShare = t.totSku ? (s.rev || 0) / t.totSku * 100 : 0;
    var abcS = abcOf('sku', code);
    var value = [
      mkFactor('销售收入贡献', 35, Math.sqrt(revShare / 12) * 100, '年需求 ' + s.annual + ' 台 × 单价 ' + (s.price || '—') + ' 元 = ' + Math.round((s.rev || 0) / 1e8 * 100) / 100 + ' 亿元，占全部 SKU ' + round(revShare, 2) + '%（分值按 √ 压缩）'),
      mkFactor('利润贡献', 20, s.margin === null ? 40 : s.margin * 3.6, s.margin === null ? '缺 BOM，无法计算材料成本与毛利' : '毛利 ' + s.margin + '%（材料成本 ' + Math.round(s.materialCost) + ' 元 / 单价 ' + s.price + ' 元）'),
      mkFactor('关键材料成本占比', 20, top3 * 0.9, 'Top3 材料占材料成本 ' + round(top3, 1) + '%（' + rows.slice(0, 3).map(function (x) { return x.code; }).join('/') + '）'),
      mkFactor('缺货影响', 15, (abcS ? (abcS.abc === 'A' ? 95 : abcS.abc === 'B' ? 65 : 35) : 40) * (s.lifecycle === 'EOL收尾' ? 0.5 : s.lifecycle === '衰退期' ? 0.8 : 1), '生命周期 ' + s.lifecycle + '，产品阶段 ' + s.stage + '，SKU ABC ' + (abcS ? abcS.abc : '—')),
      mkFactor('重点市场/客户重要度', 10, abcS ? (abcS.abc === 'A' ? 100 : abcS.abc === 'B' ? 60 : 30) : 35, 'SKU ABC 等级 ' + (abcS ? abcS.abc : '—') + '（辅助输入，不直接决定象限）')
    ];
    var riskMats = rows.slice(0, 5).map(function (x) { return matKraljic(x.code); });
    var riskAvg = rows.length ? round(sSum(rows.slice(0, 5), function (x) { return matKraljic(x.code).risk * x.share; }) / rows.slice(0, 5).reduce(function (a, x) { return a + x.share; }, 0), 1) : 40;
    var singleShare = rows.filter(function (x) { return x.m.single; }).reduce(function (a, x) { return a + x.share; }, 0);
    var ltAvg = rows.length ? sSum(rows, function (x) { return x.m.ltTotal * x.share; }) / 100 : 60;
    var noAltShare = rows.filter(function (x) { return !x.m.subs.length || !B.altOf(x.code).some(function (a) { return a.status === '已认证'; }); }).reduce(function (a, x) { return a + x.share; }, 0);
    var oemSup = B.SUP_MAP[s.oem === 'F11' ? 'S11' : 'S12'];
    var oem = B.oemStats(oemSup.code);
    var wos = B.woOf(code);
    var woScore = !wos.length ? 45 : clamp((wos.filter(function (w) { return w.kitting < 95; }).length * 30) + (wos.filter(function (w) { return w.status === '已逾期未完工'; }).length * 35) + (wos.filter(function (w) { return w.lossRate > 5; }).length * 20) + 15);
    var risk = [
      mkFactor('关键材料供应风险', 30, riskAvg, 'Top5 材料按成本加权的象限风险分：' + rows.slice(0, 5).map(function (x) { return x.code + '(' + matKraljic(x.code).risk + '/' + matKraljic(x.code).quad + ')'; }).join('、')),
      mkFactor('关键材料单一来源程度', 20, (singleShare - 35) / 45 * 100, '单源材料占材料成本 ' + round(singleShare, 1) + '%'),
      mkFactor('关键材料采购提前期', 15, (ltAvg - 40) / 90 * 100, '按成本加权 LT ' + round(ltAvg, 1) + ' 天'),
      mkFactor('替代难度', 12, (noAltShare - 40) / 60 * 100, '无已认证替代料的材料占成本 ' + round(noAltShare, 1) + '%'),
      mkFactor('代工厂产能约束', 11, oem.capacity === null ? 100 : (oem.capacity < 50000 ? 85 : 30), '代工厂 ' + oemSup.name + ' 月产能 ' + (oem.capacity === null ? '未报备' : oem.capacity)),
      mkFactor('委外生产交付波动', 12, woScore, wos.length ? wos.length + ' 笔委外订单：未齐套 ' + wos.filter(function (w) { return w.kitting < 95; }).length + ' · 逾期 ' + wos.filter(function (w) { return w.status === '已逾期未完工'; }).length + ' · 损耗>5% ' + wos.filter(function (w) { return w.lossRate > 5; }).length : '暂无可评价的委外订单')
    ];
    var v = weighted(value), r = weighted(risk);
    var quad = v >= CFG.kraljic.split && r >= CFG.kraljic.split ? QUAD.s : (v >= CFG.kraljic.split ? QUAD.l : (r >= CFG.kraljic.split ? QUAD.b : QUAD.n));
    CACHE[key] = { kind: 'sku', id: code, value: v, risk: r, quad: quad, valueFactors: value, riskFactors: risk, matRows: rows,
      drivers: value.concat(risk).sort(function (x, y) { return y.contrib - x.contrib; }).slice(0, 3) };
    return CACHE[key];
  }
  function supKraljic(code) {
    var key = 'kr_sup_' + code; if (CACHE[key]) return CACHE[key];
    var sp = B.SUP_MAP[code], t = abcTables(), st = B.supStats(code);
    var isOem = sp.isOem, oem = isOem ? B.oemStats(code) : null;
    var amount = isOem ? oem.amount : supAmount12(code);
    var share = t.totSup ? amount / t.totSup * 100 : 0;
    var mats = B.MATERIALS.filter(function (m) { return m.suppliers.indexOf(code) >= 0; });
    var matAmt = mats.reduce(function (a, m) { return a + amount12(m.code); }, 0);
    var matShare = t.totMat ? matAmt / t.totMat * 100 : 0;
    var skus = isOem ? B.SKUS.filter(function (s) { return s.oem === sp.factory; })
      : B.SKUS.filter(function (s) { return (B.BOM_MAP[s.code].comps || []).some(function (c) { return mats.some(function (m) { return m.code === c.code; }); }); });
    var keySkuScore = skus.length ? clamp(skus.length / 12 * 100) : 25;
    var singleMatShare = mats.length ? mats.filter(function (m) { return m.single; }).length / mats.length * 100 : 0;
    var replaceImpact = isOem ? 100 : clamp(singleMatShare + (mats.length <= 2 ? 25 : 0));
    var value = [
      mkFactor('采购金额贡献', 40, Math.sqrt(share / 15) * 100, (isOem ? '委外代工金额 ' : '近 12 个月采购金额 ') + Math.round(amount) + ' 元，占' + (isOem ? '全部供应商（含代工）' : '全部材料采购') + ' ' + round(share, 2) + '%（分值按 √ 压缩）'),
      mkFactor('所供材料价值贡献', 20, matShare / 45 * 100, isOem ? '代工厂不供材料（按代工金额折算）' : '所供 ' + mats.length + ' 项材料，占材料消耗金额 ' + round(matShare, 2) + '%'),
      mkFactor('服务关键 SKU 数量', 20, keySkuScore, '关联 ' + skus.length + ' 款 SKU'),
      mkFactor('替换对成本与业务的影响', 20, replaceImpact, isOem ? '唯一代工厂，替换涉及产能与认证周期' : '所供单源材料 ' + mats.filter(function (m) { return m.single; }).length + ' 项（占 ' + round(singleMatShare, 1) + '%）')
    ];
    var capScore = sp.capacity === null ? 80 : (sp.capacity < 100000 ? 70 : 35);
    var risk = [
      mkFactor('供应商依赖程度', 20, mats.length ? (round(sSum(mats, function (m) { var i = m.suppliers.indexOf(code); return i >= 0 ? m.share[i] : 0; }) / mats.length, 1) - 50) / 50 * 100 : 55, '本企业在该供应商上的平均份额（份额越高，切换成本与依赖越强）'),
      mkFactor('可替代性', 15, isOem ? 85 : singleMatShare, mats.length ? '所供 ' + mats.length + ' 项材料中单源 ' + mats.filter(function (m) { return m.single; }).length + ' 项' : '代工厂需重新认证与产能爬坡，可替代性低'),
      mkFactor('经营与财务风险', 15, sp.riskLevel === '高' ? 100 : (sp.riskLevel === '中' ? 55 : 20), '风险等级 ' + sp.riskLevel + (sp.gap ? '（' + sp.gap + '）' : '')),
      mkFactor('生产能力与产能余量', 15, capScore, sp.capacity === null ? '月产能未报备' : '月产能 ' + sp.capacity + '（' + (sp.capacity < 100000 ? '偏紧' : '充足') + '）'),
      mkFactor('交付及时率', 15, isOem ? (100 - oem.kitting) / 50 * 100 : (st.onTimeRate === null ? 55 : (100 - st.onTimeRate) / 50 * 100), isOem ? '平均齐套率 ' + oem.kitting + '%（折算为交付风险）' : (st.onTimeRate === null ? '暂无交付记录' : '交付及时率 ' + st.onTimeRate + '（' + st.delivered + ' 笔已交付）')),
      mkFactor('质量表现', 10, (100 - sp.qualityRate) / 10 * 100, '质量合格率 ' + sp.qualityRate + '%'),
      mkFactor('地域与外部环境风险', 10, ['深圳', '东莞'].indexOf(sp.region) >= 0 ? 55 : 30, '地区 ' + sp.region + (['深圳', '东莞'].indexOf(sp.region) >= 0 ? '（珠三角集中）' : '（单区域）'))
    ];
    if (isOem) risk.push(mkFactor('委外履约（齐套 / 逾期 / 损耗）', 12,
      clamp(oem.notKitted * 18 + oem.overdue * 30 + (oem.loss - 3) * 10),
      '未齐套 ' + oem.notKitted + ' 笔 · 逾期 ' + oem.overdue + ' 笔 · 平均损耗 ' + oem.loss + '%（代工厂承担生产执行，另加此评价因素）'));
    var v = weighted(value), r = weighted(risk);
    var quad = v >= CFG.kraljic.split && r >= CFG.kraljic.split ? QUAD.s : (v >= CFG.kraljic.split ? QUAD.l : (r >= CFG.kraljic.split ? QUAD.b : QUAD.n));
    CACHE[key] = { kind: 'sup', id: code, value: v, risk: r, quad: quad, valueFactors: value, riskFactors: risk,
      drivers: value.concat(risk).sort(function (x, y) { return y.contrib - x.contrib; }).slice(0, 3) };
    return CACHE[key];
  }
  function kraljicOf(kind, code) { return kind === 'mat' ? matKraljic(code) : (kind === 'sku' ? skuKraljic(code) : supKraljic(code)); }


  /* ---------------- 分布统计与下钻清单 ---------------- */
  function listOf(kind) { return kind === 'mat' ? B.MATERIALS : (kind === 'sku' ? B.SKUS : B.SUPPLIERS); }
  function nameOf(kind, code) { var o = kind === 'mat' ? B.MAT_MAP[code] : (kind === 'sku' ? B.SKU_MAP[code] : B.SUP_MAP[code]); return o ? o.name : code; }
  function dist(kind) {
    var nine = {}, quad = {}, abc = {}, xyz = {}, list = listOf(kind);
    list.forEach(function (x) {
      var f = M.of(kind, x.code);
      nine[f.nine] = (nine[f.nine] || 0) + 1;
      quad[f.kraljic.quad] = (quad[f.kraljic.quad] || 0) + 1;
      if (f.abc) abc[f.abc.abc] = (abc[f.abc.abc] || 0) + 1;
      if (f.xyz && f.xyz.xyz !== '—') xyz[f.xyz.xyz] = (xyz[f.xyz.xyz] || 0) + 1;
    });
    return { nine: nine, quad: quad, abc: abc, xyz: xyz, total: list.length };
  }
  function members(kind, filter) {
    return listOf(kind).map(function (x) { return M.of(kind, x.code); }).filter(function (f) {
      if (filter.nine && f.nine !== filter.nine) return false;
      if (filter.quad && f.kraljic.quad !== filter.quad) return false;
      if (filter.abc && (!f.abc || f.abc.abc !== filter.abc)) return false;
      if (filter.xyz && (!f.xyz || f.xyz.xyz !== filter.xyz)) return false;
      return true;
    });
  }

  /* ---------------- 跨画像关联（SKU ↔ 材料 ↔ 供应商 ↔ 工厂） ---------------- */
  function related(kind, code) {
    var items = [];
    if (kind === 'mat') {
      B.SKUS.filter(function (s) { return B.bomQty(s.code, code) > 0; }).forEach(function (s) {
        var f = M.of('sku', s.code); items.push({ kind: 'sku', code: s.code, name: s.name, rel: '使用该材料（单台用量 ' + B.bomQty(s.code, code) + '）', nine: f.nine, quad: f.kraljic.quad, abc: f.abc ? f.abc.abc : '—' });
      });
      B.MAT_MAP[code].suppliers.forEach(function (sc, i) {
        var f = M.of('sup', sc); items.push({ kind: 'sup', code: sc, name: B.SUP_MAP[sc].name, rel: '供应（份额 ' + B.MAT_MAP[code].share[i] + '%）', nine: f.nine, quad: f.kraljic.quad, abc: f.abc ? f.abc.abc : '—' });
      });
      B.INVENTORY.filter(function (x) { return x.mat === code; }).forEach(function (x) {
        items.push({ kind: 'fac', code: x.factory, name: (B.FACTORIES.filter(function (f) { return f.code === x.factory; })[0] || {}).name || x.factory, rel: '库存所在地（可用 ' + x.avail + '）', nine: '—', quad: '—', abc: '—' });
      });
    } else if (kind === 'sku') {
      var kr = skuKraljic(code);
      (kr.matRows || []).slice(0, 8).forEach(function (x) {
        var f = M.of('mat', x.code);
        items.push({ kind: 'mat', code: x.code, name: x.m.name, rel: '关键材料（占材料成本 ' + round(x.share, 1) + '%，单台 ' + B.bomQty(code, x.code) + '）', nine: f.nine, quad: f.kraljic.quad, abc: f.abc ? f.abc.abc : '—', risk: f.kraljic.risk, value: f.kraljic.value });
      });
      var s = B.SKU_MAP[code], oemCode = s.oem === 'F11' ? 'S11' : 'S12';
      var fo = M.of('sup', oemCode);
      items.push({ kind: 'sup', code: oemCode, name: B.SUP_MAP[oemCode].name, rel: '唯一代工厂', nine: fo.nine, quad: fo.kraljic.quad, abc: fo.abc ? fo.abc.abc : '—' });
    } else {
      var mats = B.MATERIALS.filter(function (m) { return m.suppliers.indexOf(code) >= 0; });
      mats.forEach(function (m) {
        var f = M.of('mat', m.code);
        var idx = m.suppliers.indexOf(code);
        items.push({ kind: 'mat', code: m.code, name: m.name, rel: '供应材料（份额 ' + (idx >= 0 ? m.share[idx] + '%' : '—') + '）', nine: f.nine, quad: f.kraljic.quad, abc: f.abc ? f.abc.abc : '—', risk: f.kraljic.risk });
      });
      var sp = B.SUP_MAP[code];
      (sp.isOem ? B.SKUS.filter(function (x) { return x.oem === sp.factory; })
        : B.SKUS.filter(function (x) { return (B.BOM_MAP[x.code].comps || []).some(function (c) { return mats.some(function (m) { return m.code === c.code; }); }); }))
        .slice(0, 8).forEach(function (x) {
          var f = M.of('sku', x.code);
          items.push({ kind: 'sku', code: x.code, name: x.name, rel: sp.isOem ? '该工厂生产' : '使用其供应材料', nine: f.nine, quad: f.kraljic.quad, abc: f.abc ? f.abc.abc : '—' });
        });
    }
    /* 供应集中风险：同一对象下是否有多项「战略型」由同一供应商供应 */
    var conc = null;
    if (kind === 'sku') {
      var rows = (skuKraljic(code).matRows || []);
      /* 找出「供应最多战略型材料」的供应商：用于识别供应集中风险 */
      var bySup = {};
      rows.filter(function (x) { return matKraljic(x.code).quad === '战略型'; })
        .forEach(function (x) { x.m.suppliers.forEach(function (sc) { bySup[sc] = (bySup[sc] || 0) + 1; }); });
      var top = Object.keys(bySup).sort(function (a, b) { return bySup[b] - bySup[a]; })[0];
      var strategic = rows.filter(function (x) { return matKraljic(x.code).quad === '战略型' && x.m.suppliers.indexOf(top) >= 0; });
      if (top && strategic.length >= 2) conc = { sup: top, mats: strategic.map(function (x) { return x.code; }),
        text: '该 SKU 的关键材料中有 ' + strategic.length + ' 项属「战略型」（' + strategic.map(function (x) { return x.code + ' ' + x.m.name; }).join('、') + '），且由同一供应商 ' + top + ' ' + B.SUP_MAP[top].name + ' 供应，存在供应集中风险' };
    }
    if (kind === 'mat' && B.MAT_MAP[code].single) {
      conc = { sup: B.MAT_MAP[code].suppliers[0], mats: [code], text: '该材料为单一来源（' + B.MAT_MAP[code].suppliers[0] + ' ' + B.SUP_MAP[B.MAT_MAP[code].suppliers[0]].name + '），供应中断将直接影响关联 SKU' };
    }
    return { items: items, concentration: conc };
  }

  /* ---------------- AI 综合解读（规则式；结论均可点开证据链） ---------------- */
  function aiRead(kind, code) {
    var f = M.of(kind, code), abc = f.abc, xyz = f.xyz, kr = f.kraljic;
    var who = { mat: '该材料', sku: '该 SKU', sup: '该供应商' }[kind];
    var out = [], lack = [];
    if (!abc) lack.push('缺少 ' + who + '的价值口径数据，无法完成第一阶段分类');
    else out.push('第一阶段：按' + (kind === 'sup' ? '采购金额贡献' : (kind === 'mat' ? '材料消耗金额' : '销售收入贡献')) +
      '，' + who + '为 ' + abc.abc + ' 类（累计贡献 ' + abc.cum + '%，排名 ' + abc.rank + '/' + listOf(kind).length + '）' +
      (kind !== 'sup' ? (xyz && xyz.xyz !== '—' ? '；需求稳定性为 ' + xyz.xyz + '（' + xyz.why + '）' : '；' + (xyz ? xyz.why : '')) : '（供应商不做 XYZ 分类）') + '。');
    if (!kr || kr.value === null) lack.push(kr && kr.gap ? kr.gap : '缺少利润影响/供应风险评价所需数据，第二阶段暂不做定位');
    else {
      var vD = kr.valueFactors.slice().sort(function (a, b) { return b.contrib - a.contrib; })[0];
      var rD = kr.riskFactors.slice().sort(function (a, b) { return b.contrib - a.contrib; })[0];
      out.push('第二阶段：利润影响 ' + kr.value + ' 分（' + (kr.value >= CFG.kraljic.split ? '高' : '低') + '）—— 主要由「' + vD.name + '」驱动（得分 ' + vD.score + ' × 权重 ' + vD.weight + '%）；供应风险 ' + kr.risk + ' 分（' + (kr.risk >= CFG.kraljic.split ? '高' : '低') + '）—— 主要由「' + rD.name + '」驱动（得分 ' + rD.score + ' × 权重 ' + rD.weight + '%）。');
      out.push('因此进入「' + kr.quad + '」；注意：第一阶段的 ' + f.firstStageLabel + ' 只是输入之一，' +
        (abc.abc === 'A' ? 'A 类' : '低价值') + '并不必然对应高供应风险，最终象限由利润影响与供应风险的独立评价决定。');
      out.push('建议方向：' + CFG.kraljic.rules.quad[QUAD_KEY[kr.quad]]);
    }
    return { text: out, lack: lack, strategy: kr && kr.value !== null ? CFG.kraljic.rules.quad[QUAD_KEY[kr.quad]] : '依据不足，暂不给出策略方向' };
  }

  /* ---------------- 证据链 ---------------- */
  function evAbc(kind, code) {
    var f = M.of(kind, code), abc = f.abc, list = listOf(kind);
    var basis = CFG.abc.basis[kind];
    var table = list.map(function (x) { var a = abcOf(kind, x.code); return { id: x.code, name: nameOf(kind, x.code), amount: a ? a.amount : 0, cum: a ? a.cum : 0, abc: a ? a.abc : '—' }; })
      .sort(function (a, b) { return a.cum - b.cum; }).slice(0, 12);
    return B.EV.EV('采购台账 / 库存快照 / 成品单价（演示数据）',
      ['对象：' + code + ' ' + nameOf(kind, code), '价值口径：' + basis, '统计周期：' + CFG.abc.period, '统计范围：' + CFG.abc.scope,
        '本对象金额 ' + Math.round(abc ? abc.amount : 0) + ' 元；累计贡献 ' + (abc ? abc.cum : '—') + '%；排名 ' + (abc ? abc.rank : '—') + '/' + list.length],
      '对象集合：' + list.length + ' 个' + (kind === 'mat' ? '材料' : kind === 'sku' ? ' SKU' : '供应商') + '｜范围：' + CFG.abc.scope,
      ['按价值贡献降序累计；累计 ≤ ' + CFG.abc.cumA + '% 判 A，≤ ' + CFG.abc.cumB + '% 判 B，其余判 C',
        '模型版本 ' + CFG.version.abc + '（生效 ' + CFG.version.effective + '）；异常数据处理与统计范围可在「策略参数」调整'],
      '先算每个对象的金额贡献，再按累计占比分档；分界值可配置，不允许全部对象落入同一档',
      B.EV.rows(['对象', '名称', '金额(元)', '累计贡献(%)', 'ABC'], table.map(function (r) { return [r.id, r.name, Math.round(r.amount), r.cum, r.abc]; })));
  }
  function evXyz(kind, code) {
    var f = M.of(kind, code), x = f.xyz;
    if (!x) return null;
    var s = x.stats;
    return B.EV.EV(kind === 'mat' ? '采购台账月度实际消耗（演示数据）' : '外部 FCST / OEM 确认的周需求（演示数据）',
      ['对象：' + code + ' ' + nameOf(kind, code), '期数 ' + s.n + '｜均值 ' + s.mean + '｜标准差 ' + s.sd + '｜CV ' + (s.cv === null ? '—' : s.cv),
        '零需求期间 ' + s.zero + ' 期｜异常尖峰 ' + s.spike + ' 期'],
      '统计周期：' + CFG.xyz.period,
      CFG.xyz.rules.concat(['模型版本 ' + CFG.version.xyz + '']),
      '先算均值/标准差与 CV，再叠加零需求期间与异常尖峰规则，避免仅凭 CV 机械分类',
      B.EV.rows(['项', '值'], [['CV', s.cv === null ? '—' : s.cv], ['零需求期间', s.zero + ' 期'], ['异常尖峰', s.spike + ' 期'], ['XYZ 结论', x.xyz], ['判定依据', x.why]]));
  }
  function evKraljic(kind, code) {
    var kr = kraljicOf(kind, code), f = M.of(kind, code);
    if (!kr || kr.value === null) return B.EV.EV('模型评价数据（演示数据）', kr && kr.gap ? kr.gap : '缺少必要数据', '对象 ' + code, '—', '数据不足，不做定位', '结论标记为「依据不足 / 待确认」');
    return B.EV.EV('第一层分类结果 + 业务经营数据（演示数据）',
      ['第一阶段标签：' + f.firstStageLabel + '（作为输入之一，不直接决定象限）',
        '利润影响 ' + kr.value + ' 分；供应风险 ' + kr.risk + ' 分；分界值 ' + CFG.kraljic.split + '（可在策略参数调整）',
        '评价因素：利润影响 ' + kr.valueFactors.length + ' 项、供应风险 ' + kr.riskFactors.length + ' 项'],
      '对象：' + code + ' ' + nameOf(kind, code) + '｜模型版本 ' + CFG.version.kraljic,
      ['各因素按评价标准折算 0–100 分，再按权重加权（缺项按 0 计入并降低可信度）',
        '利润影响 ≥' + CFG.kraljic.split + ' 判高，供应风险 ≥' + CFG.kraljic.split + ' 判高；两两组合得到四象限'],
      '先算第一阶段标签与各因素得分，再加权得到两个维度评分，最后用分界值定位象限（非标签查表）',
      [B.EV.rows(['维度', '因素', '权重(%)', '得分', '贡献'], kr.valueFactors.map(function (x) { return ['利润影响', x.name, x.weight, x.score, x.contrib]; })
        .concat(kr.riskFactors.map(function (x) { return ['供应风险', x.name, x.weight, x.score, x.contrib]; }))),
        B.EV.rows(['结论', '值'], [['利润影响', kr.value], ['供应风险', kr.risk], ['象限', kr.quad]])]);
  }

  /* ---------------- 模型参数（并入「策略管理 → 策略参数」） ---------------- */
  function modelParams() {
    var out = [];
    function push(id, name, obj, scope, value, basis, src, gap) {
      out.push({ id: id, name: name, obj: obj, scope: scope, value: value, basis: basis, src: src,
        effective: CFG.version.effective, version: CFG.version.abc.slice(-4), gap: gap || '' });
    }
    push('PA-ABC-01', 'ABC 统计周期', '全平台 · 分类模型', '模型 · ABC', CFG.abc.period, '按自然月取近 12 个月', '采购台账（演示）', '');
    push('PA-ABC-02', 'ABC 统计范围', '全平台 · 分类模型', '模型 · ABC', CFG.abc.scope, '可按工厂 / 采购组织 / 业务范围配置', '组织与主数据（演示）', '');
    push('PA-ABC-03', 'ABC 价值口径', '材料 / 供应商 / SKU', '模型 · ABC', '材料：消耗金额｜供应商：采购金额贡献｜SKU：销售收入',
      '三个对象的 ABC 统计对象不同，同名 A 类业务含义不同，不可混用', '采购台账 + 成品单价（演示）', '');
    push('PA-ABC-04', 'ABC 累计贡献分界', '全平台 · 分类模型', '模型 · ABC', 'A ≤ ' + CFG.abc.cumA + '%；B ≤ ' + CFG.abc.cumB + '%；其余 C', '按累计贡献分档', '模型参数（演示）', '');
    push('PA-ABC-05', 'ABC 异常数据处理', '全平台 · 分类模型', '模型 · ABC', '异常尖峰保留原值但单独标注；负值/空值不计入累计', '避免异常值改变分档', '数据质量规则（演示）', '待确认：正式异常值处理规则');
    push('PA-XYZ-01', 'XYZ 统计周期与数据口径', 'SKU / 材料', '模型 · XYZ', CFG.xyz.period, '材料取月度实际消耗，SKU 取周需求', '采购台账 + FCST（演示）', '');
    push('PA-XYZ-02', 'XYZ 的 CV 计算规则与分界', 'SKU / 材料', '模型 · XYZ', 'CV = 标准差 / 均值；X < ' + CFG.xyz.xMax + '；Y < ' + CFG.xyz.yMax + '；Z ≥ ' + CFG.xyz.yMax,
      '零需求期间与异常尖峰单独处理，不单凭 CV 判类', '模型参数（演示）', '');
    push('PA-XYZ-03', '零需求 / 间歇性 / 异常需求处理', 'SKU / 材料', '模型 · XYZ', '零需求 ≥3 期降为 Y；≥6 期判 Z；异常尖峰单独标注',
      '间歇性需求不得因均值小而误判为稳定', '模型参数（演示）', '待确认：零需求期间阈值');
    push('PA-KR-01', '卡拉杰克利润影响评价因素与权重', '材料 / SKU / 供应商', '模型 · 卡拉杰克',
      '材料：金额占比40/成本占比25/SKU重要度20/缺料影响15；SKU：收入35/利润20/关键材料20/缺货15/市场10；供应商：金额40/材料价值20/关键SKU20/替换影响20',
      '因素与权重按对象类型区分，可在本入口调整', '模型参数（演示）', '');
    push('PA-KR-02', '卡拉杰克供应风险评价因素与权重', '材料 / SKU / 供应商', '模型 · 卡拉杰克',
      '材料：供应商数20/集中度15/LT15/波动10/单源15/替代15/产能10；SKU：材料风险30/单源20/LT15/替代12/代工产能11/委外交付12；供应商：依赖20/可替代15/财务15/产能15/交付15/质量10/地域10（OEM 另加委外履约12）',
      '供应风险独立评价，不由 ABC+XYZ 标签推导', '模型参数（演示）', '');
    push('PA-KR-03', '卡拉杰克高低分界值', '材料 / SKU / 供应商', '模型 · 卡拉杰克', '≥ ' + CFG.kraljic.split + ' 判为高，否则为低',
      '分界值可配置；象限 = 利润影响 × 供应风险 两两组合', '模型参数（演示）', '待确认：分界值是否按对象类型分别设定');
    push('PA-KR-04', '卡拉杰克模型版本与生效范围', '材料 / SKU / 供应商', '模型 · 卡拉杰克', CFG.version.kraljic + '（生效 ' + CFG.version.effective + '，全对象）',
      '模型修改后产生新版本，历史分析结果保留当期参数版本与数据范围', '模型版本管理（演示）', '');
    return out;
  }
  if (B.PARAMS) { var mp = modelParams(); mp.forEach(function (p) { B.PARAMS.push(p); }); }

  /* ---------------- 分类历史（演示：模型版本变化会保留历史） ---------------- */
  function history(kind, code) {
    var keys = ['模型版本升级', '统计口径调整', '供应市场变化', '需求结构变化'];
    var seed = (code.charCodeAt(code.length - 1) + code.length) % 4;
    var out = [{ at: '2026-11-01', version: CFG.version.kraljic + ' / ' + CFG.version.abc, change: keys[seed],
      before: (M.of(kind, code).abc ? M.of(kind, code).abc.abc : '—') + '｜' + ['战略型', '杠杆型', '瓶颈型', '常规型'][seed], after: '当前结果', by: '系统重算（演示）' }];
    if (seed % 2 === 0) out.push({ at: '2026-09-30', version: 'ABC-V1.0 / KRALJIC-V1.4', change: '上期结果',
      before: '—', after: (M.of(kind, code).abc ? M.of(kind, code).abc.abc : '—'), by: '系统重算（演示）' });
    return out;
  }
  /* ---------------- 统一出口 ---------------- */
  M.kraljicOf = kraljicOf;
  M.dist = dist;
  M.members = members;
  M.related = related;
  M.aiRead = aiRead;
  M.evAbc = evAbc;
  M.evXyz = evXyz;
  M.evKraljic = evKraljic;
  M.history = history;
  M.listOf = listOf;
  M.nameOf = nameOf;
  M.split = CFG.kraljic.split;
  /* v0.3：模型参数可配置（分析模型页面试运行用）——修改后清缓存全部重算 */
  M.config = function () {
    return { cumA: CFG.abc.cumA, cumB: CFG.abc.cumB, xMax: CFG.xyz.xMax, yMax: CFG.xyz.yMax,
      split: CFG.kraljic.split, W_OVERRIDE: Object.assign({}, CFG.W_OVERRIDE || {}),
      weights: { matValue: CFG.kraljic.w.mat.value, matRisk: CFG.kraljic.w.mat.risk,
        skuValue: CFG.kraljic.w.sku.value, skuRisk: CFG.kraljic.w.sku.risk,
        supValue: CFG.kraljic.w.sup.value, supRisk: CFG.kraljic.w.sup.risk } };
  };
  M.setConfig = function (patch) {
    if (!patch) return M.config();
    if (patch.cumA !== undefined) CFG.abc.cumA = patch.cumA;
    if (patch.cumB !== undefined) CFG.abc.cumB = patch.cumB;
    if (patch.xMax !== undefined) CFG.xyz.xMax = patch.xMax;
    if (patch.yMax !== undefined) CFG.xyz.yMax = patch.yMax;
    if (patch.split !== undefined) CFG.kraljic.split = patch.split;
    if (patch.W_OVERRIDE) CFG.W_OVERRIDE = Object.assign({}, CFG.W_OVERRIDE || {}, patch.W_OVERRIDE);
    if (patch.resetWeights) CFG.W_OVERRIDE = {};
    Object.keys(CACHE).forEach(function (k) { delete CACHE[k]; });   // 清缓存 → 全部按新参数重算
    return M.config();
  };
  M.of = function (kind, code) {
    var abc = abcOf(kind, code), xyz = kind === 'sup' ? null : M.xyzOf(kind, code), kr = kraljicOf(kind, code);
    return { kind: kind, code: code, abc: abc, xyz: xyz,
      nine: (abc && xyz && xyz.xyz !== '—') ? (abc.abc + xyz.xyz) : (abc ? abc.abc : '—'),
      kraljic: kr, firstStageLabel: (abc ? abc.abc + (xyz && xyz.xyz !== '—' ? xyz.xyz : '') : '—') };
  };
})(window);
