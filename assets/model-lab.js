/* ============================================================================
 * v0.4 新增：分析模型实验室（Model Lab）
 *   —— 真实指标分布图 → 分类边界 → 分类预览 → 人工确认/调整 → 标签固化 → 交叉分析
 * ⚠ 严格区分三种状态：模型计算结果 / 人工确认结果 / 正式生效标签
 * ⚠ 三条铁律：① 人工调整不篡改模型原始结果；② 重新运行不覆盖正式标签；
 *             ③ 交叉分析只使用双方【已固化】的正式标签（未固化则明确标注「模拟交叉分布」）
 * ⚠ 全部为演示数据与前端状态模拟（未接后端、未接真实算法）。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK;

  var KINDS = {
    skuABC: { key: 'sku', name: 'SKU ABC+XYZ', family: 'abcxyz', scope: '全部 SKU（21 个）', objWord: 'SKU' },
    matABC: { key: 'mat', name: '材料 ABC+XYZ', family: 'abcxyz', scope: '全部材料（50 个）', objWord: '材料' },
    supABC: { key: 'sup', name: '供应商 ABC', family: 'abc', scope: '全部供应商（12 个）', objWord: '供应商' },
    skuKR: { key: 'sku', name: 'SKU 卡拉杰克', family: 'kraljic', scope: '全部 SKU（21 个）', objWord: 'SKU' },
    matKR: { key: 'mat', name: '材料 卡拉杰克', family: 'kraljic', scope: '全部材料（50 个）', objWord: '材料' },
    supKR: { key: 'sup', name: '供应商 卡拉杰克', family: 'kraljic', scope: '全部供应商（12 个）', objWord: '供应商' }
  };
  var NINE = ['AX', 'AY', 'AZ', 'BX', 'BY', 'BZ', 'CX', 'CY', 'CZ'];
  var QUAD = ['战略型', '杠杆型', '瓶颈型', '常规型'];
  var ABC = ['A', 'B', 'C'];
  var S = {}, FILTER = {}, MODE = { skuABC: 'metric', matABC: 'metric' }, ACTOR = '采购计划员 李明（演示账号）';

  function now() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function st(kind) { if (!S[kind]) S[kind] = { batch: null, overrides: {}, confirmed: null, frozen: null, prevFrozen: null, history: [] }; return S[kind]; }
  function cfgVersion() { var c = global.MODELS.config(); return 'ABC ' + c.cumA + '/' + c.cumB + ' · XYZ ' + c.xMax + '/' + c.yMax + ' · KR 分界 ' + c.split; }

  /* ---------------- 批次构建（真实取自模型引擎） ---------------- */
  function buildItems(kind) {
    var M = global.MODELS, k = KINDS[kind];
    return M.listOf(k.key).map(function (x) {
      var f = M.of(k.key, x.code);
      var it = { id: x.code, name: x.name, suggested: f.nine, label: f.nine, metrics: {}, factorRows: null, gap: null };
      if (k.family === 'kraljic') {
        it.suggested = f.kraljic.quad; it.label = f.kraljic.quad;
        it.metrics = { value: f.kraljic.value, risk: f.kraljic.risk };
        it.factorRows = (f.kraljic.valueFactors || []).map(function (r) { return ['利润影响', r.name, r.weightUsed || r.weight, r.score, r.contrib]; })
          .concat((f.kraljic.riskFactors || []).map(function (r) { return ['供应风险', r.name, r.weightUsed || r.weight, r.score, r.contrib]; }));
        if (f.kraljic.value === null) { it.suggested = '—'; it.label = '—'; it.gap = f.kraljic.gap; }
      } else {
        it.metrics = { value: f.abc ? f.abc.amount : 0, cum: f.abc ? f.abc.cum : null, abc: f.abc ? f.abc.abc : '—',
          cv: f.xyz ? f.xyz.stats.cv : null, zero: f.xyz ? f.xyz.stats.zero : null, spike: f.xyz ? f.xyz.stats.spike : null, xyz: f.xyz ? f.xyz.xyz : '—' };
        it.suggested = f.nine; it.label = f.nine;
      }
      return it;
    });
  }
  function countBy(items, key) { var o = {}; items.forEach(function (i) { var v = key === 'abc' ? (i.metrics.abc || '—') : i.label; o[v] = (o[v] || 0) + 1; }); return o; }

  /* ---------- v0.5：三固定模型 / 六运行单元 / 平台默认参数（只读） / 运行级参数隔离 ---------- */
  var MODELS3 = [
    { id: 'abcxyz', name: 'ABC+XYZ', desc: '价值贡献（ABC）× 需求稳定性（XYZ）→ 九宫格', objs: ['sku', 'mat'] },
    { id: 'supabc', name: '供应商 ABC', desc: '按采购金额贡献分档（供应商不做 XYZ）', objs: ['sup'] },
    { id: 'kraljic', name: '卡拉杰克', desc: '利润影响 × 供应风险 → 四象限', objs: ['sku', 'mat', 'sup'] }
  ];
  var OBJLBL = { sku: 'SKU 分析', mat: '材料分析', sup: '供应商分析' };
  function kindOf(modelId, obj) { return obj + (modelId === 'kraljic' ? 'KR' : 'ABC'); }
  function modelOf(kind) { return kind.indexOf('KR') > 0 ? 'kraljic' : (kind.indexOf('sup') === 0 ? 'supabc' : 'abcxyz'); }
  var DEFAULTS = null, RUNS = [];
  function platformDefaults() { if (!DEFAULTS && global.MODELS) DEFAULTS = global.MODELS.config(); return DEFAULTS; }
  function flatOf(c) { return c ? { cumA: c.cumA, cumB: c.cumB, xMax: c.xMax, yMax: c.yMax, split: c.split, W_OVERRIDE: c.W_OVERRIDE || {} } : {}; }
  function mergeAdjust(base, adjust) {
    var f = flatOf(base);
    if (!adjust) return f;
    ['cumA', 'cumB', 'xMax', 'yMax', 'split'].forEach(function (k) {
      if (adjust[k] !== undefined && adjust[k] !== null && !isNaN(adjust[k])) f[k] = adjust[k];
    });
    if (adjust.W_OVERRIDE) f.W_OVERRIDE = Object.assign({}, f.W_OVERRIDE || {}, adjust.W_OVERRIDE);
    return f;
  }
  function restore(cfg) {
    var M = global.MODELS;
    M.setConfig({ cumA: cfg.cumA, cumB: cfg.cumB, xMax: cfg.xMax, yMax: cfg.yMax, split: cfg.split, resetWeights: true });
    if (cfg.W_OVERRIDE && Object.keys(cfg.W_OVERRIDE).length) M.setConfig({ W_OVERRIDE: cfg.W_OVERRIDE });
  }
  /* 运行：平台默认 + 临时调整 → 计算 → 复原默认（绝不污染全局默认与其他运行），并保存参数快照 */
  /* v0.6：分析模型必须以「已构建且有效」的知识图谱为分析基础（不得绕过图谱直接用指标） */
  function engVers() {
    var E = global.ENG;
    return E ? E.versions() : { data: '—', metric: '—', graph: '—', model: '—' };
  }
  function gateOf(kind) {
    var E = global.ENG;
    if (!E) return { ok: true, reasons: [], graph: '—', graphStatus: '（未接入三引擎）', needMetric: [], missingMetric: [], rels: [] };
    return E.gate(kind);
  }
  function run(kind, adjust) {
    var s = st(kind), M = global.MODELS, base = platformDefaults();
    var g = gateOf(kind);
    if (!g.ok) return { err: '图谱依赖门未通过 → 不允许运行：' + g.reasons.join('；'), kind: kind, gate: g };
    var use = mergeAdjust(base, adjust), items = null, err = null;
    try {
      if (adjust && Object.keys(adjust).length) M.setConfig(adjust);
      items = buildItems(kind);
    } catch (e) { err = String(e); } finally { restore(flatOf(base)); }
    if (err) return { err: err, kind: kind };
    var ev = engVers();
    s.batch = { kind: kind, runAt: now(), version: cfgVersion(), scope: KINDS[kind].scope,
      cutoff: '2026-12-10 06:35（库存快照口径）', period: KINDS[kind].family === 'kraljic' ? '近 12 个月台账 + 当前库存/在途' : '近 12 个月（材料为月度消耗、SKU 为周需求）',
      items: items, counts: countBy(items), abcCounts: countBy(items, 'abc'),
      cfgSnapshot: use, tempUsed: !!(adjust && Object.keys(adjust).length),
      graphVersion: g.graph, graphStatus: g.graphStatus, metricVersion: g.metricVersion, dataVersion: g.dataVersion, buildModel: ev.model,
      gateMetrics: g.needMetric, gateMissing: g.missingMetric, gateRels: g.rels,
      unclassified: items.filter(function (i) { return i.label === '—'; }).map(function (i) { return i.id; }) };
    s.overrides = {}; s.confirmed = null;                    // 新批次 → 回到「待人工确认」
    s.history.unshift({ at: s.batch.runAt, action: '模型运行', by: '系统（演示）',
      note: (s.batch.tempUsed ? '使用本次临时调整参数' : '使用平台默认参数') + '；产生新的待确认批次，正式标签未被覆盖' });
    RUNS.unshift({ at: s.batch.runAt, kind: kind, model: modelOf(kind), label: KINDS[kind].name + ' · ' + KINDS[kind].scope,
      params: use, tempUsed: s.batch.tempUsed, objects: items.length,
      graphVersion: g.graph, metricVersion: g.metricVersion, dataVersion: g.dataVersion,
      unclassified: s.batch.unclassified.length, status: '成功 · 待人工确认' });
    return s.batch;
  }
  /* v0.5：初始化不自动运行任何模型（按需运行） */
  function init() {
    Object.keys(KINDS).forEach(function (k) { if (!S[k]) S[k] = { batch: null, overrides: {}, confirmed: null, frozen: null, prevFrozen: null, history: [] }; });
    platformDefaults();
  }
  function ran(kind) { return !!(S[kind] && S[kind].batch); }
  function itemOf(kind, id) { var b = st(kind).batch; return b ? b.items.filter(function (i) { return i.id === id; })[0] : null; }
  /* 三层标签：suggested 模型建议 / current 确认结果（含人工调整）/ official 正式固化 */
  function labels(kind, layer) {
    var s = st(kind), out = {};
    if (layer === 'official') return s.frozen ? Object.assign({}, s.frozen.labels) : null;
    (s.batch ? s.batch.items : []).forEach(function (i) {
      var ov = s.overrides[i.id];
      out[i.id] = layer === 'suggested' ? i.suggested : (ov ? ov.label : (s.confirmed && s.confirmed.labels[i.id] ? s.confirmed.labels[i.id] : i.suggested));
    });
    return out;
  }
  function adjust(kind, id, label, reason) {
    var s = st(kind), it = itemOf(kind, id);
    if (!it || !label || label === it.suggested && !s.overrides[id]) { /* 允许改回建议值 */ }
    s.overrides[id] = { label: label, reason: reason || '（未填原因）', by: ACTOR, at: now(), from: it ? it.suggested : '—' };
    if (s.confirmed) s.confirmed.labels[id] = label;
    s.history.unshift({ at: now(), action: '人工调整', obj: id, from: it ? it.suggested : '—', to: label, reason: reason || '（未填原因）', by: ACTOR });
    return s.overrides[id];
  }
  function batchAdjust(kind, ids, label, reason) {
    ids.forEach(function (id) { adjust(kind, id, label, reason); });
    return ids.length;
  }
  function undoAdjust(kind, id) {
    var s = st(kind), ov = s.overrides[id];
    if (!ov) return null;
    delete s.overrides[id];
    if (s.confirmed) s.confirmed.labels[id] = (itemOf(kind, id) || {}).suggested;
    s.history.unshift({ at: now(), action: '撤销人工调整', obj: id, from: ov.label, to: (itemOf(kind, id) || {}).suggested, reason: '恢复模型建议', by: ACTOR });
    return ov;
  }
  function confirmAll(kind) {
    var s = st(kind);
    s.confirmed = { at: now(), by: ACTOR, version: s.batch.version, labels: labels(kind, 'current'),
      adjustCount: Object.keys(s.overrides).length, total: s.batch.items.length };
    s.history.unshift({ at: s.confirmed.at, action: '人工确认', by: ACTOR, note: '确认对象 ' + s.confirmed.total + ' 个（其中人工调整 ' + s.confirmed.adjustCount + ' 个）' });
    return s.confirmed;
  }
  function freeze(kind) {
    var s = st(kind);
    if (!s.confirmed) return { err: '请先完成「人工确认」，再将标签固化。' };
    s.prevFrozen = s.frozen;
    var counts = {}; Object.keys(s.confirmed.labels).forEach(function (id) { var v = s.confirmed.labels[id]; counts[v] = (counts[v] || 0) + 1; });
    s.frozen = { at: now(), by: ACTOR, version: 'LABEL-' + kind.toUpperCase() + '-' + (s.history.filter(function (h) { return h.action === '标签固化'; }).length + 1),
      modelVersion: s.batch.version, labels: Object.assign({}, s.confirmed.labels), counts: counts,
      graphVersion: s.batch.graphVersion, graphStatus: s.batch.graphStatus, metricVersion: s.batch.metricVersion,
      dataVersion: s.batch.dataVersion, buildModel: s.batch.buildModel, cfgSnapshot: s.batch.cfgSnapshot, runAt: s.batch.runAt,
      summary: { total: s.confirmed.total, adjust: s.confirmed.adjustCount, unclassified: (s.batch.unclassified || []).length, scope: s.batch.scope } };
    s.history.unshift({ at: s.frozen.at, action: '标签固化', by: ACTOR,
      note: '形成正式标签版本 ' + s.frozen.version + '（业务画像与策略模块可读取）｜所用图谱版本 ' + (s.frozen.graphVersion || '—') + ' · 指标版本 ' + (s.frozen.metricVersion || '—') + ' · 数据版本 ' + (s.frozen.dataVersion || '—') });
    return s.frozen;
  }
  function unfreeze(kind) {
    var s = st(kind);
    if (!s.frozen) return null;
    var v = s.frozen.version;
    s.prevFrozen = s.frozen; s.frozen = null;
    s.history.unshift({ at: now(), action: '撤销固化', by: ACTOR, note: '撤销标签版本 ' + v + '（历史记录保留，可追溯）' });
    return v;
  }
  function diff(kind) {
    var s = st(kind), base = s.prevFrozen,
      cur = s.confirmed ? s.confirmed.labels : labels(kind, 'current');
    if (!s.batch) return { rows: [], note: '尚无运行批次' };
    return {
      base: base ? base.version : '（无上一正式版本）',
      cur: s.confirmed ? ('本次确认结果（模型版本 ' + s.batch.version + '）') : ('本次模型建议（待确认，' + s.batch.version + '）'),
      rows: s.batch.items.map(function (i) {
        var prev = base ? base.labels[i.id] : null, next = cur[i.id];
        var st2 = !prev ? '新增对象' : (i.label === '—' ? '无法分类' : (prev === next ? '保持不变' : '分类发生变化'));
        return { id: i.id, name: i.name, prev: prev || '—', next: next || '—', suggested: i.suggested, adjusted: !!s.overrides[i.id], status: st2 };
      }).filter(function (r) { return true; })
    };
  }
  /* ---------------- 交叉分析（只使用双方【已固化】标签） ---------------- */
  function cross(dir) {
    dir = dir || 'abc2kr';
    var sa = st('matABC'), sb = st('matKR');
    var aF = !!sa.frozen, bF = !!sb.frozen;
    var A = aF ? sa.frozen.labels : labels('matABC', 'current');
    var B = bF ? sb.frozen.labels : labels('matKR', 'current');
    var m = {}, rows = dir === 'abc2kr' ? NINE : QUAD, cols = dir === 'abc2kr' ? QUAD : NINE;
    rows.forEach(function (r) { m[r] = {}; cols.forEach(function (c) { m[r][c] = []; }); });
    /* 只有「双方标签都落在矩阵行列内」的对象才进入统计 —— 保证矩阵合计 = 有效交集对象总数 */
    var ids = Object.keys(A).filter(function (id) {
      if (B[id] === undefined) return false;
      var a = dir === 'abc2kr' ? A[id] : B[id], b = dir === 'abc2kr' ? B[id] : A[id];
      return rows.indexOf(a) >= 0 && cols.indexOf(b) >= 0;
    });
    ids.forEach(function (id) {
      var a = dir === 'abc2kr' ? A[id] : B[id], b = dir === 'abc2kr' ? B[id] : A[id];
      m[a][b].push(id);
    });
    var unpaired = Object.keys(A).filter(function (id) { return ids.indexOf(id) < 0; });
    return { official: aF && bF, matrix: m, rows: rows, cols: cols, ids: ids, total: ids.length, unpaired: unpaired,
      note: (aF && bF) ? '双方均为【已固化正式标签】' : '⚠ 模拟交叉分布：' + (aF ? '' : '材料 ABC+XYZ 未固化；') + (bF ? '' : '材料卡拉杰克未固化；') + '结果仅供预览，不得作为正式业务结论' };
  }
  global.MLAB = { KINDS: KINDS, NINE: NINE, QUAD: QUAD, ABC: ABC, st: st, run: run, init: init, labels: labels, itemOf: itemOf,
    adjust: adjust, batchAdjust: batchAdjust, undoAdjust: undoAdjust, confirmAll: confirmAll, freeze: freeze, unfreeze: unfreeze, diff: diff, cross: cross,
    countBy: countBy, now: now, cfgVersion: cfgVersion, FILTER: FILTER, MODE: MODE, actor: ACTOR };
  /* ============================ 图表（纯 SVG，点位对应真实对象） ============================ */
  var COLOR = { A: '#2f63e0', B: '#12a37a', C: '#7b879c', X: '#2f63e0', Y: '#b26a00', Z: '#c02626',
    '战略型': '#c02626', '杠杆型': '#2f63e0', '瓶颈型': '#b26a00', '常规型': '#7b879c' };
  function esc(s) { return U.esc(s); }
  function svgScatterABC(kind, w, h) {
    if (!st(kind).batch) return '<div class="tip">该组合尚未运行：请到「运行分析」选择模型与对象后运行（本版按需运行，不在初始化时自动计算）。</div>';
    var M = global.MODELS, cfg = st(kind).batch.cfgSnapshot || M.config(), items = st(kind).batch.items.slice();
    var valid = items.filter(function (i) { return i.metrics.cv !== null && i.metrics.value > 0; });
    var total = valid.reduce(function (a, i) { return a + i.metrics.value; }, 0) || 1;
    var maxCv = Math.max(cfg.yMax + 0.1, Math.max.apply(null, valid.map(function (i) { return i.metrics.cv; })) * 1.05);
    var pad = 34, W = w - pad * 2, H = h - pad * 2;
    var X = function (cv) { return pad + Math.min(1, cv / maxCv) * W; };
    var Y = function (sh) { return pad + H - Math.min(1, Math.sqrt(sh / 30)) * H; };   // 价值占比做 √ 压缩，避免头部吃掉画面
    /* A / B 累计阈值在「价值占比」轴上的位置（按累计贡献找到临界对象） */
    var sorted = valid.slice().sort(function (a, b) { return b.metrics.value - a.metrics.value; });
    var acc = 0, lineA = null, lineB = null;
    sorted.forEach(function (i) { acc += i.metrics.value / total * 100; if (lineA === null && acc >= cfg.cumA) lineA = i.metrics.value / total * 100; if (lineB === null && acc >= cfg.cumB) lineB = i.metrics.value / total * 100; });
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="ml-svg">';
    svg += '<rect x="' + pad + '" y="' + pad + '" width="' + W + '" height="' + H + '" fill="#fbfcfe" stroke="rgba(24,40,72,.10)"/>';
    [0.25, 0.5, 0.75].forEach(function (f) { svg += '<line x1="' + (pad + W * f) + '" y1="' + pad + '" x2="' + (pad + W * f) + '" y2="' + (pad + H) + '" stroke="rgba(24,40,72,.06)"/>'; svg += '<line x1="' + pad + '" y1="' + (pad + H * f) + '" x2="' + (pad + W) + '" y2="' + (pad + H * f) + '" stroke="rgba(24,40,72,.06)"/>'; });
    /* XYZ 边界 */
    svg += '<line x1="' + X(cfg.xMax) + '" y1="' + pad + '" x2="' + X(cfg.xMax) + '" y2="' + (pad + H) + '" stroke="' + COLOR.X + '" stroke-dasharray="5 4" stroke-width="1.4"/>';
    svg += '<text x="' + (X(cfg.xMax) + 4) + '" y="' + (pad + 12) + '" font-size="11" fill="' + COLOR.X + '">X/Y 边界 CV ' + cfg.xMax + '</text>';
    svg += '<line x1="' + X(cfg.yMax) + '" y1="' + pad + '" x2="' + X(cfg.yMax) + '" y2="' + (pad + H) + '" stroke="' + COLOR.Y + '" stroke-dasharray="5 4" stroke-width="1.4"/>';
    svg += '<text x="' + (X(cfg.yMax) + 4) + '" y="' + (pad + 26) + '" font-size="11" fill="' + COLOR.Y + '">Y/Z 边界 CV ' + cfg.yMax + '</text>';
    /* ABC 边界（价值占比） */
    if (lineA !== null) { svg += '<line x1="' + pad + '" y1="' + Y(lineA) + '" x2="' + (pad + W) + '" y2="' + Y(lineA) + '" stroke="' + COLOR.A + '" stroke-dasharray="6 4" stroke-width="1.4"/>' + '<text x="' + (pad + 4) + '" y="' + (Y(lineA) - 4) + '" font-size="11" fill="' + COLOR.A + '">A/B 边界（累计 ' + cfg.cumA + '%）</text>'; }
    if (lineB !== null) { svg += '<line x1="' + pad + '" y1="' + Y(lineB) + '" x2="' + (pad + W) + '" y2="' + Y(lineB) + '" stroke="' + COLOR.B + '" stroke-dasharray="6 4" stroke-width="1.2"/>' + '<text x="' + (pad + 4) + '" y="' + (Y(lineB) - 4) + '" font-size="11" fill="' + COLOR.B + '">B/C 边界（累计 ' + cfg.cumB + '%）</text>'; }
    /* 点位 */
    valid.forEach(function (i) {
      var ov = st(kind).overrides[i.id], lbl = ov ? ov.label : i.suggested;
      var cls = i.metrics.abc;
      svg += '<circle class="ml-pt" data-ml="item|' + kind + '|' + esc(i.id) + '" cx="' + X(i.metrics.cv).toFixed(1) + '" cy="' + Y(i.metrics.value / total * 100).toFixed(1) + '" r="' + (ov ? 5.5 : 4.2) + '" fill="' + (COLOR[cls] || '#7b879c') + '" opacity=".82"' +
        (ov ? ' stroke="#d97706" stroke-width="1.6"' : '') + '><title>' + esc(i.id + ' ' + i.name + '｜价值贡献 ' + Math.round(i.metrics.value) + '（占比 ' + (i.metrics.value / total * 100).toFixed(2) + '%）｜CV ' + i.metrics.cv + '｜模型建议 ' + i.suggested + (ov ? '｜人工调整为 ' + ov.label : '')) + '</title></circle>';
    });
    svg += '<text x="' + (pad + W / 2) + '" y="' + (h - 6) + '" text-anchor="middle" font-size="11.5" fill="#7b879c">横轴：需求变异系数 CV（越小越稳定）</text>';
    svg += '<text x="10" y="' + (pad + H / 2) + '" font-size="11.5" fill="#7b879c" transform="rotate(-90 10 ' + (pad + H / 2) + ')" text-anchor="middle">纵轴：价值贡献占比（√ 压缩）</text>';
    svg += '</svg>';
    return svg + '<div class="tbl-cap">共 ' + items.length + ' 个' + KINDS[kind].objWord + '：参与分布 ' + valid.length + ' 个｜无有效需求未参与 XYZ ' + (items.length - valid.length) + ' 个｜点为真实对象，点击查看计算明细与分类依据</div>';
  }
  function gridABC(kind) {
    if (!st(kind).batch) return '<div class="tip">该组合尚未运行：请到「运行分析」选择模型与对象后运行。</div>';
    var cur = labels(kind, 'current'), sug = labels(kind, 'suggested'), s = st(kind);
    var html = '<div class="ninegrid">';
    ABC.forEach(function (a) {
      html += '<div class="nrow"><div class="nlab">' + a + '</div>' + ['X', 'Y', 'Z'].map(function (x) {
        var key = a + x, ids = Object.keys(cur).filter(function (id) { return cur[id] === key; });
        var sugN = Object.keys(sug).filter(function (id) { return sug[id] === key; }).length;
        var adj = ids.filter(function (id) { return s.overrides[id]; }).length;
        return '<div class="cell ml-cell' + (FILTER[kind] === key ? ' on' : '') + '" data-ml="cell|' + kind + '|' + key + '" title="' + key + '：' + ids.length + ' 个对象（模型建议 ' + sugN + (adj ? '，人工调整 ' + adj : '') + '）">' +
          '<div class="c-l">' + key + (adj ? ' · 调整 ' + adj : '') + '</div><div class="c-n">' + ids.length + '</div>' +
          '<div class="c-l">' + (ids.length ? Math.round(ids.length / Object.keys(cur).length * 100) + '%' : '0%') + '</div></div>';
      }).join('') + '</div>';
    });
    html += '</div>';
    return html + '<div class="tbl-cap">九宫格是<b>分类结果的表达</b>，不是运行后自动固化的标签：点击格子筛选对象清单；带「调整 N」的格子表示其中 N 个对象已被人工调整（点对点可查看原因）</div>';
  }
  function svgScatterKR(kind, w, h) {
    if (!st(kind).batch) return '<div class="tip">该组合尚未运行：请到「运行分析」选择模型与对象后运行。</div>';
    var split = (st(kind).batch.cfgSnapshot || {}).split || global.MODELS.config().split, items = st(kind).batch.items;
    var pad = 34, W = w - pad * 2, H = h - pad * 2;
    var X = function (r) { return pad + Math.min(1, r / 100) * W; }, Y = function (v) { return pad + H - Math.min(1, v / 100) * H; };
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="ml-svg">';
    svg += '<rect x="' + pad + '" y="' + pad + '" width="' + W + '" height="' + H + '" fill="#fbfcfe" stroke="rgba(24,40,72,.10)"/>';
    svg += '<line x1="' + X(split) + '" y1="' + pad + '" x2="' + X(split) + '" y2="' + (pad + H) + '" stroke="rgba(24,40,72,.22)" stroke-dasharray="6 4"/>';
    svg += '<line x1="' + pad + '" y1="' + Y(split) + '" x2="' + (pad + W) + '" y2="' + Y(split) + '" stroke="rgba(24,40,72,.22)" stroke-dasharray="6 4"/>';
    var q = { '战略型': [pad + W * 0.72, pad + 16], '杠杆型': [pad + W * 0.72, pad + H - 8], '瓶颈型': [pad + 8, pad + 16], '常规型': [pad + 8, pad + H - 8] };
    var qColors = { '战略型': 'rgba(192,38,38,.06)', '杠杆型': 'rgba(37,99,235,.07)', '瓶颈型': 'rgba(178,106,0,.07)', '常规型': 'rgba(91,102,124,.06)' };
    svg += '<rect x="' + X(split) + '" y="' + pad + '" width="' + (pad + W - X(split)) + '" height="' + (Y(split) - pad) + '" fill="' + qColors['战略型'] + '"/>';
    svg += '<rect x="' + X(split) + '" y="' + Y(split) + '" width="' + (pad + W - X(split)) + '" height="' + (pad + H - Y(split)) + '" fill="' + qColors['瓶颈型'] + '"/>';
    svg += '<rect x="' + pad + '" y="' + pad + '" width="' + (X(split) - pad) + '" height="' + (Y(split) - pad) + '" fill="' + qColors['杠杆型'] + '"/>';
    svg += '<rect x="' + pad + '" y="' + Y(split) + '" width="' + (X(split) - pad) + '" height="' + (pad + H - Y(split)) + '" fill="' + qColors['常规型'] + '"/>';
    QUAD.forEach(function (name) {
      var p = q[name], n = items.filter(function (i) { return i.suggested === name; }).length;
      svg += '<text x="' + p[0] + '" y="' + (p[1] + 12) + '" font-size="12" font-weight="700" fill="#46536b">' + name + ' ' + n + '</text>';
    });
    items.forEach(function (i) {
      if (i.metrics.value === null) return;
      var ov = st(kind).overrides[i.id];
      svg += '<circle class="ml-pt" data-ml="item|' + kind + '|' + esc(i.id) + '" cx="' + X(i.metrics.risk).toFixed(1) + '" cy="' + Y(i.metrics.value).toFixed(1) + '" r="' + (ov ? 5.5 : 4.2) + '" fill="' + (COLOR[i.suggested] || '#7b879c') + '" opacity=".85"' + (ov ? ' stroke="#d97706" stroke-width="1.6"' : '') +
        '><title>' + esc(i.id + ' ' + i.name + '｜利润影响 ' + i.metrics.value + '｜供应风险 ' + i.metrics.risk + '｜模型建议 ' + i.suggested + (ov ? '｜人工调整为 ' + ov.label : '')) + '</title></circle>';
    });
    svg += '<text x="' + (pad + W / 2) + '" y="' + (h - 6) + '" text-anchor="middle" font-size="11.5" fill="#7b879c">横轴：供应风险（低 → 高）</text>';
    svg += '<text x="10" y="' + (pad + H / 2) + '" font-size="11.5" fill="#7b879c" transform="rotate(-90 10 ' + (pad + H / 2) + ')" text-anchor="middle">纵轴：利润影响（低 → 高）</text>';
    svg += '</svg>';
    return svg + '<div class="tbl-cap">共 ' + items.length + ' 个' + KINDS[kind].objWord + '（其中 ' + items.filter(function (i) { return i.metrics.value === null; }).length + ' 个因数据缺口未定位）｜分界线为可配置的高低分界值 ' + split + '｜点击点位查看两个维度的得分构成</div>';
  }
  function chartPareto(kind, w, h) {
    if (!st(kind).batch) return '<div class="tip">该组合尚未运行：请到「运行分析」选择模型与对象后运行。</div>';
    var S0 = st(kind), items = S0.batch.items.slice().sort(function (a, b) { return b.metrics.value - a.metrics.value; });
    var total = items.reduce(function (a, i) { return a + i.metrics.value; }, 0) || 1;
    var pad = 34, W = w - pad * 2, H = h - pad * 2, bw = W / items.length * 0.62;
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="ml-svg">';
    svg += '<rect x="' + pad + '" y="' + pad + '" width="' + W + '" height="' + H + '" fill="#fbfcfe" stroke="rgba(24,40,72,.10)"/>';
    var acc = 0, pts = [];
    items.forEach(function (i, idx) {
      var sh = i.metrics.value / total * 100, x = pad + (idx + 0.5) / items.length * W, bh = Math.max(2, (i.metrics.value / items[0].metrics.value) * H * 0.86);
      acc += sh; pts.push([x, pad + H - (acc / 100) * H]);
      var ov = S0.overrides[i.id], abcLbl = i.metrics.abc;
      svg += '<rect class="ml-bar" data-ml="item|' + kind + '|' + esc(i.id) + '" x="' + (x - bw / 2).toFixed(1) + '" y="' + (pad + H - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" fill="' + (COLOR[abcLbl] || '#7b879c') + '" opacity=".82"' + (ov ? ' stroke="#d97706" stroke-width="1.4"' : '') +
        '><title>' + esc(i.id + ' ' + i.name + '｜采购金额 ' + Math.round(i.metrics.value) + ' 元｜贡献 ' + sh.toFixed(2) + '%｜累计 ' + acc.toFixed(2) + '%｜' + abcLbl + ' 类' + (ov ? '｜人工调整为 ' + ov.label : '')) + '</title></rect>';
      svg += '<text x="' + x.toFixed(1) + '" y="' + (pad + H + 14) + '" font-size="9" fill="#7b879c" transform="rotate(-52 ' + x.toFixed(1) + ' ' + (pad + H + 14) + ')" text-anchor="end">' + esc(i.id) + '</text>';
    });
    svg += '<polyline class="ml-line" points="' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '" fill="none" stroke="#1b2432" stroke-width="1.6" stroke-dasharray="4 3"/>';
    var cfg = S0.batch.cfgSnapshot || global.MODELS.config();
    [['A', cfg.cumA], ['B', cfg.cumB]].forEach(function (t) {
      svg += '<line x1="' + pad + '" y1="' + (pad + H - t[1] / 100 * H) + '" x2="' + (pad + W) + '" y2="' + (pad + H - t[1] / 100 * H) + '" stroke="' + COLOR[t[0]] + '" stroke-dasharray="6 4"/>' +
        '<text x="' + (pad + 4) + '" y="' + (pad + H - t[1] / 100 * H - 4) + '" font-size="11" fill="' + COLOR[t[0]] + '">' + t[0] + ' 类边界 累计 ' + t[1] + '%</text>';
    });
    svg += '<text x="' + (pad + W / 2) + '" y="' + (h - 4) + '" text-anchor="middle" font-size="11.5" fill="#7b879c">横轴：供应商（按采购金额降序）｜柱=采购金额｜虚线=累计贡献率</text>';
    svg += '</svg>';
    return svg + '<div class="tbl-cap">Pareto：柱状为该供应商采购金额（颜色=A/B/C 类），虚线为其累计贡献率；分界线读取当前模型配置（A ' + cfg.cumA + '% / B ' + cfg.cumB + '%）</div>';
  }
  function crossMatrix(dir) {
    var c = cross(dir);
    var html = '<div class="tbl-wrap"><table class="tbl ml-matrix"><thead><tr><th>' + (dir === 'abc2kr' ? 'ABC+XYZ ↓ / 卡拉杰克 →' : '卡拉杰克 ↓ / ABC+XYZ →') + '</th>' +
      c.cols.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '<th>合计</th></tr></thead><tbody>';
    c.rows.forEach(function (r) {
      var rowSum = 0;
      html += '<tr><td><b>' + esc(r) + '</b></td>' + c.cols.map(function (cc) {
        var ids = c.matrix[r][cc]; rowSum += ids.length;
        return '<td class="ml-x' + (ids.length ? ' has' : '') + '" data-ml="cross|' + dir + '|' + esc(r) + '|' + esc(cc) + '">' + (ids.length ? '<b>' + ids.length + '</b><i>' + (ids.length / (c.total || 1) * 100).toFixed(1) + '%</i>' : '0') + '</td>';
      }).join('') + '<td><b>' + rowSum + '</b></td></tr>';
    });
    html += '<tr><td><b>合计</b></td>' + c.cols.map(function (cc) { return '<td><b>' + c.rows.reduce(function (a, r) { return a + c.matrix[r][cc].length; }, 0) + '</b></td>'; }).join('') + '<td><b>' + c.total + '</b></td></tr>';
    html += '</tbody></table></div>';
    return '<div class="tip" style="margin-bottom:10px">' + esc(c.note) + '｜统计对象：' + esc('双方均完成分类的材料 ' + c.total + ' 个') + (c.unpaired.length ? '｜未配对/无法分类 ' + c.unpaired.length + ' 个：' + esc(c.unpaired.slice(0, 8).join('/')) : '') + '</div>' + html +
      '<div class="tbl-cap">交叉矩阵总数 ' + c.total + ' = 有效交集对象总数（未直接把两个模型的分类数量拼接推算）｜点击单元格查看对象清单，点对象进入材料画像</div>';
  }
  function itemDetail(kind, id) {
    var it = itemOf(kind, id); if (!it) return;
    var s = st(kind), ov = s.overrides[id], k = KINDS[kind];
    var M = global.MODELS, f = M.of(k.key, id);
    var rows = [['对象', id + ' ' + it.name], ['模型', k.name], ['模型版本', s.batch.version], ['运行批次时间', s.batch.runAt],
      ['统计周期', s.batch.period], ['数据截止时间', s.batch.cutoff],
      ['模型建议分类', it.suggested], ['人工确认分类', ov ? ov.label + '（人工调整）' : (s.confirmed ? s.confirmed.labels[id] : '—（尚未确认）')],
      ['人工调整原因', ov ? ov.reason + '｜' + ov.by + ' ' + ov.at : '—'],
      ['正式固化标签', s.frozen ? (s.frozen.labels[id] + '（' + s.frozen.version + '，' + s.frozen.at + '）') : '未固化（正式业务不可调用）']];
    if (k.family === 'kraljic') { rows.push(['利润影响得分', it.metrics.value === null ? '—' : it.metrics.value], ['供应风险得分', it.metrics.risk === null ? '—' : it.metrics.risk]); }
    else {
      rows.push(['价值贡献（原始值）', Math.round(it.metrics.value) + '（累计 ' + (it.metrics.cum || '—') + '%）'], ['ABC', it.metrics.abc],
        ['需求 CV', it.metrics.cv === null ? '无有效需求' : it.metrics.cv], ['XYZ', it.metrics.xyz], ['零需求期间 / 异常尖峰', (it.metrics.zero || 0) + ' 期 / ' + (it.metrics.spike || 0) + ' 期']);
    }
    var body = U.table({ head: ['项', '内容'], rows: rows, cls: 'compact' }) +
      (it.factorRows ? '<div class="mini-h">得分构成（因素 × 权重 × 得分 → 贡献）</div>' + U.table({ head: ['维度', '因素', '权重', '得分', '贡献'], rows: it.factorRows, cls: 'compact' }) : '') +
      (it.gap ? '<div class="tip">' + esc(it.gap) + '</div>' : '') +
      '<div class="actions"><span class="ev-btn" data-ml="ev|' + kind + '|' + esc(id) + '">查看证据链（六段）</span>' +
      (s.frozen ? '' : '<span class="ev-note">该对象分类尚未固化，不能作为正式业务标签使用</span>') + '</div>';
    U.drawer({ title: esc('分类依据 · ' + id + ' ' + it.name), tag: U.tag(k.name, 'b') + ' ' + (s.frozen ? U.tag('正式标签 ' + s.frozen.version, 'ok') : U.tag('待人工确认', 'warn')), body: body });
  }
  function evidence(kind, id) {
    var it = itemOf(kind, id), s = st(kind), k = KINDS[kind];
    var secs = [
      sec('数据来源', ['对象来源：' + (k.key === 'mat' ? 'SAP 物料主数据 + 采购台账 + 库存快照' : (k.key === 'sku' ? '外部产品主数据 + BOM + 外部 FCST/OEM 确认' : '供应商主数据 + 采购台账 + 采购订单')) + '（演示数据）']),
      sec('统计范围与时间', ['统计范围：' + s.batch.scope, '统计周期：' + s.batch.period, '数据截止：' + s.batch.cutoff]),
      sec('原始指标', k.family === 'kraljic' ? ['利润影响得分 ' + it.metrics.value + ' / 供应风险得分 ' + it.metrics.risk] : ['价值贡献 ' + Math.round(it.metrics.value) + '（累计 ' + it.metrics.cum + '%）', 'CV ' + it.metrics.cv + '，零需求 ' + (it.metrics.zero || 0) + ' 期，尖峰 ' + (it.metrics.spike || 0) + ' 期']),
      sec('计算规则与模型参数', [s.batch.version]),
      sec('中间计算结果', it.factorRows ? [B.EV.rows(['维度', '因素', '权重', '得分', '贡献'], it.factorRows)] : ['ABC 按累计贡献分档；XYZ 按 CV 阈值并叠加零需求/尖峰规则']),
      sec('结论与状态', ['模型建议：' + it.suggested + '｜人工确认：' + (s.confirmed ? s.confirmed.labels[id] : '—') + '｜正式标签：' + (s.frozen ? s.frozen.labels[id] + '（' + s.frozen.version + '）' : '未固化')])
    ];
    U.showEvidence('分类证据链 · ' + id, secs, s.frozen ? '正常' : '降级', s.frozen ? '' : '尚未固化：当前仅为模型建议/预览结果', U.tag(k.name, 'b'));
  }
  function sec(k, v) { return { k: k, v: v }; }

  /* ============================ v0.5 视图：三固定模型 → 六运行单元（按需运行） ============================ */
  var TABS = [{ id: 'catalog', label: '模型目录' }, { id: 'run', label: '运行分析' }, { id: 'result', label: '结果与分类' },
    { id: 'confirm', label: '确认与固化' }, { id: 'cross', label: '交叉分析' }, { id: 'runs', label: '运行记录' }];
  var SELM = { model: 'abcxyz', obj: 'mat' }, TEMP = {}, SHOWP = { run: false, def: false }, CROSSDIR = 'abc2kr';
  function cur() { return kindOf(SELM.model, SELM.obj); }
  function modelDef(id) { return MODELS3.filter(function (m) { return m.id === id; })[0]; }
  function statusChip(kind) {
    var s = st(kind);
    if (!s.batch) return U.tag('未运行', '');
    if (s.frozen) return U.tag('正式标签 ' + s.frozen.version, 'ok');
    if (s.confirmed) return U.tag('已确认 · 待固化', 'warn');
    return U.tag('待人工确认', 'warn');
  }
  function tabsHtml(tab) {
    return '<div class="tabs">' + TABS.map(function (t) {
      return '<span class="tab' + (t.id === tab ? ' active' : '') + '" data-tab="' + t.id + '">' + esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  function modelCards(compact) {
    return '<div class="grid c3">' + MODELS3.map(function (m) {
      var on = SELM.model === m.id;
      var ranCnt = m.objs.filter(function (o) { return ran(kindOf(m.id, o)); }).length;
      return '<div class="card ' + (on ? 'accent' : '') + '" data-ml="pickmodel|' + m.id + '|" style="cursor:pointer">' +
        '<h3>' + esc(m.name) + ' ' + U.tag('固定模型', 'b') + '</h3><p class="hint">' + esc(m.desc) + '</p>' +
        '<div class="tbl-cap">适用对象：' + m.objs.map(function (o) { return esc(OBJLBL[o]); }).join(' · ') + '</div>' +
        '<div class="tbl-cap">运行单元 ' + m.objs.length + ' 个｜已运行 ' + ranCnt + ' / ' + m.objs.length + '</div>' +
        (compact ? '' : '<div class="actions"><span class="btn sm ' + (on ? 'primary' : 'ghost') + '">' + (on ? '已选' : '选择该模型') + '</span></div>') +
        '</div>';
    }).join('') + '</div>';
  }
  function objPicker() {
    var m = modelDef(SELM.model);
    return '<div class="filters"><label class="ob-k">分析对象</label>' + m.objs.map(function (o) {
      var kind = kindOf(SELM.model, o), on = SELM.obj === o;
      return '<span class="btn sm ' + (on ? 'primary' : 'ghost') + '" data-ml="pickobj|' + o + '|">' + esc(OBJLBL[o]) + ' ' + statusChip(kind) + '</span>';
    }).join('') + '<span class="ev-note">当前运行单元：' + esc(KINDS[cur()].name + ' · ' + KINDS[cur()].scope) + '</span></div>';
  }
  function defaultTable(cfg) {
    return U.table({ head: ['参数', '平台默认值', '说明'], rows: [
      ['ABC：A 类累计阈值', cfg.cumA + '%', '材料 = 消耗金额、SKU = 销售收入、供应商 = 采购金额贡献'],
      ['ABC：B 类累计阈值', cfg.cumB + '%', '累计 ≤ A 判 A；≤ B 判 B；其余 C'],
      ['XYZ：X 阈值（CV <）', cfg.xMax, '仅 SKU 与材料；供应商不做 XYZ'],
      ['XYZ：Y 阈值（CV <）', cfg.yMax, '零需求 ≥3 期降 Y、≥6 期判 Z；异常尖峰单独标注'],
      ['卡拉杰克：高低分界值', cfg.split, '利润影响 ≥ 分界判高、供应风险 ≥ 分界判高'],
      ['卡拉杰克：因素权重倍率', '全部 1.0（默认）', '三类对象各自持有默认权重表：材料 / SKU / 供应商分别配置']
    ], cls: 'compact', note: '平台默认参数为只读基础配置；原型中由平台维护（正式落地由后台配置服务管理）' });
  }
  function catalogTab() {
    var cfg = platformDefaults();
    var all = [];
    MODELS3.forEach(function (m) { m.objs.forEach(function (o) { all.push({ m: m, o: o, kind: kindOf(m.id, o) }); }); });
    var rows = all.map(function (x) {
      var s = st(x.kind);
      var gt = gateOf(x.kind);
      return [x.m.name, OBJLBL[x.o], KINDS[x.kind].name, s.batch ? s.batch.runAt : '未运行',
        s.batch ? (s.batch.tempUsed ? '临时参数' : '平台默认参数') : '—',
        s.batch ? (s.batch.items.length - s.batch.unclassified.length) : '—',
        statusChip(x.kind), gt.ok ? U.statusTag('正常') : U.statusTag('阻塞'),
        '<span class="btn sm ghost" data-ml="enter|' + x.kind + '|">进入</span>'];
    });
    return '<div class="tip" style="margin-bottom:12px"><b>平台固定提供三个分析模型</b>：' +
      MODELS3.map(function (m) { return '<b>' + esc(m.name) + '</b>'; }).join(' · ') +
      '；每个模型按适用对象形成可独立运行、确认与固化的<b>运行单元（共 6 个）</b>。用户不需要创建/复制模型，也不需要管理参数模板。</div>' +
      modelCards() +
      '<div class="mini-h" style="margin-top:12px">模型 × 对象 → 运行单元（6 个）</div>' +
      U.table({ head: ['固定模型', '适用对象', '运行单元', '最近运行', '参数来源', '有效对象', '标签状态', '图谱依赖门', '操作'],
        rows: rows, raw: true,
        note: '共 6 个运行单元（× = 模型定义 3 个）；此处“运行单元”是具有独立运行记录与参数快照的执行体，不等于 6 个独立模型｜<b>图谱依赖门</b>：模型必须通过已构建且有效的图谱运行' }) +
      '<div class="mini-h" style="margin-top:12px">平台默认参数（只读）</div>' + defaultTable(cfg) +
      '<div class="tbl-cap">说明：供应商卡拉杰克<b>完整保留</b>（与供应商 ABC 相互独立，目的不同、结果独立存在）；三类卡拉杰克各自使用自身指标与权重。</div>';
  }
  /* v0.6：图谱依赖检查（模型执行前必须确认图谱已构建且有效，并通过图谱取得对象 / 指标 / 关系） */
  function gateCard(kind) {
    var g = gateOf(kind), E = global.ENG;
    if (!E) return '';
    var rows = g.needMetric.map(function (id) {
      var m = E.metricOf(id), miss = g.missingMetric.indexOf(id) >= 0;
      return [id, m ? m.name + '（' + m.unit + '）' : id, miss ? U.statusTag('缺失') : U.statusTag('正常'),
        miss ? '该指标未就绪 → 图谱不提供该指标节点，模型不得使用' : '图谱已含该指标节点，取值来自指标引擎'];
    });
    var relRows = g.rels.map(function (rid) {
      var r = E.relDefOf(rid);
      return [rid, r ? r.name + '（' + r.from + ' → ' + r.to + '）' : rid, U.statusTag('正常'), '关系定义已在业务建模中维护（' + (r ? r.graph : 0) + ' 条实例）'];
    });
    return '<div class="card' + (g.ok ? '' : ' accent') + '" style="margin-top:12px"><h3>⓪ 图谱依赖检查（模型必须以已构建的图谱为基础）</h3>' +
      U.statBar([{ label: '图谱版本', value: g.graph, sub: g.graphStatus, tone: g.ok ? 'ok' : 'warn' },
        { label: '指标版本', value: g.metricVersion, sub: '就绪 ' + (g.needMetric.length - g.missingMetric.length) + ' / ' + g.needMetric.length },
        { label: '数据版本', value: g.dataVersion, sub: '批次完整性' },
        { label: '实际建模', value: g.model, sub: '关系实例来源' },
        { label: '依赖检查', value: g.ok ? '通过' : '未通过', tone: g.ok ? 'ok' : 'bad', sub: g.ok ? '可执行分析' : '存在缺失项' }]) +
      U.table({ head: ['需要的指标节点', '名称 / 单位', '状态', '说明'], rows: rows, raw: true,
        note: '模型只能通过图谱获得这些指标节点；不要求每次分析重建整个图谱，但必须使用<b>已构建且有效</b>的图谱版本' }) +
      U.table({ head: ['需要的对象 / 关系定义', '内容', '状态', '说明'], rows: relRows, raw: true,
        note: '对象类型节点来自业务对象建模；关系定义必须存在于建模层' }) +
      (g.ok ? '<div class="actions"><span class="ev-note">✔ 依赖检查通过：可执行模型分析（通过图谱获取对象、指标与关系）</span></div>'
        : '<div class="actions"><span class="btn primary sm" data-ml="gatefix|' + kind + '|">按依赖顺序补齐上游</span><span class="ev-note">阻断原因：' + esc(g.reasons.join('｜')) + '</span></div>') +
      '<div class="tbl-cap">补齐顺序：<b>数据引擎失败重试 → 指标引擎重新计算 → 知识图谱引擎增量更新 → 模型运行</b>；任一环节未完成，模型不得运行。</div></div>';
  }
  function runTab() {
    var kind = cur(), k = KINDS[kind], base = platformDefaults(), g = gateOf(kind);
    var use = mergeAdjust(base, TEMP), adj = Object.keys(TEMP).length > 0;
    var s = st(kind);
    var paramPanel = '<div class="card" style="margin-top:12px"><h3>④ 调整本次分析参数（可选）</h3>' +
      '<p class="hint">临时调整<b>只作用于本次运行</b>：不修改平台默认参数，不影响其他对象/其他运行；运行结束后自动恢复默认。</p>' +
      '<div class="filters"><span class="btn sm ' + (SHOWP.run ? 'primary' : 'ghost') + '" data-ml="showp|run|">' + (SHOWP.run ? '收起参数调整' : '展开参数调整') + '</span>' +
      (adj ? '<span class="ev-note">当前已填写 ' + Object.keys(TEMP).length + ' 项临时参数</span><span class="btn sm ghost" data-ml="cleartemp|0|">清空临时调整</span>' : '<span class="ev-note">当前未做临时调整（将使用平台默认参数）</span>') + '</div>' +
      (SHOWP.run ? '<div class="grid c2" style="margin-top:10px">' +
        '<div><div class="mini-h">ABC / XYZ 阈值</div><div class="filters">' +
        [['cumA', 'A 类阈值(%)', base.cumA, 1], ['cumB', 'B 类阈值(%)', base.cumB, 1], ['xMax', 'X 阈值(CV<)', base.xMax, 0.05], ['yMax', 'Y 阈值(CV<)', base.yMax, 0.05]]
          .map(function (x) { return '<label class="ob-k">' + x[1] + '</label><input type="number" step="' + x[3] + '" id="tp-' + x[0] + '" value="' + (TEMP[x[0]] !== undefined ? TEMP[x[0]] : x[2]) + '" style="width:92px">'; }).join('') +
        '</div><div class="tbl-cap">平台默认：A ' + base.cumA + '% / B ' + base.cumB + '% / X ' + base.xMax + ' / Y ' + base.yMax + '</div></div>' +
        '<div><div class="mini-h">卡拉杰克</div><div class="filters"><label class="ob-k">高低分界值</label><input type="number" id="tp-split" value="' + (TEMP.split !== undefined ? TEMP.split : base.split) + '" style="width:92px"></div>' +
        '<div class="mini-h">因素权重倍率（1 = 默认）</div><div class="filters">' +
        ['供应商集中度', '替代料可用性与认证', '采购提前期', '关键材料供应风险'].map(function (w) {
          var v = (TEMP.W_OVERRIDE || {})[w] !== undefined ? TEMP.W_OVERRIDE[w] : 1;
          return '<label class="ob-k">' + esc(w) + '</label><input type="number" step="0.5" min="0" id="tw-' + esc(w) + '" value="' + v + '" style="width:78px">';
        }).join('') + '</div></div></div>' : '') + '</div>';
    var runBox = '<div class="card accent" style="margin-top:12px"><h3>⑤ 运行分析</h3>' +
      '<p class="hint">运行时使用：' + (adj ? '<b>平台默认 + 本次临时调整</b>' : '<b>平台默认参数</b>') + '｜数据截止 ' + '2026-12-10 06:35（库存快照口径）' + '</p>' +
      '<div class="tbl-cap">本次实际参数：A ' + use.cumA + '% / B ' + use.cumB + '%｜X ' + use.xMax + ' / Y ' + use.yMax + '｜卡拉杰克分界 ' + use.split +
      '｜权重倍率 ' + (Object.keys(use.W_OVERRIDE || {}).map(function (x) { return x + '×' + use.W_OVERRIDE[x]; }).join('、') || '默认') + '</div>' +
      '<div class="actions">' + (g.ok ? '<span class="btn primary" data-ml="run|' + kind + '|">运行分析（产生待确认结果）</span>'
        : '<span class="btn ghost" data-ml="gatefix|' + kind + '|">图谱依赖未通过 · 点此补齐上游</span>') +
      (s.batch ? ' <span class="btn ghost" data-ml="goto|result|">查看已有结果（' + esc(s.batch.runAt) + '）</span>' : ' <span class="ev-note">该运行单元尚未运行</span>') + '</div>' +
      '<div class="tbl-cap">运行与固化是两件事：运行只产生「模型建议（待人工确认）」；确认后才可固化正式标签。重新运行产生新批次，不覆盖正式标签。</div></div>';
    return '<div class="filters"><span class="ev-note">步骤：⓪ 图谱依赖检查 → ① 选择模型 → ② 选择对象 → ③ 查看默认参数 → ④ 临时调整（可选）→ ⑤ 运行 → 结果与分类 → 确认与固化</span></div>' +
      '<div class="mini-h">① 选择模型</div>' + modelCards(true) +
      '<div class="mini-h" style="margin-top:12px">② 选择分析对象（仅展示该模型支持的对象）</div>' + objPicker() +
      '<div class="card" style="margin-top:12px"><h3>③ 平台默认参数（只读）</h3>' +
      '<div class="filters"><span class="btn sm ' + (SHOWP.def ? 'primary' : 'ghost') + '" data-ml="showp|def|">' + (SHOWP.def ? '收起默认参数' : '查看默认参数') + '</span>' +
      '<span class="ev-note">默认加载，无需先配置即可运行</span></div>' + (SHOWP.def ? defaultTable(base) : '') + '</div>' +
      gateCard(kind) + paramPanel + runBox;
  }
  function resultTab() {
    var kind = cur(), k = KINDS[kind], s = st(kind);
    if (!s.batch) return '<div class="card"><h3>结果与分类</h3><p class="hint">该运行单元（' + esc(k.name) + ' · ' + esc(k.scope) + '）尚未运行。</p>' +
      '<div class="actions"><span class="btn primary" data-ml="goto|run|">去「运行分析」选择并运行</span></div>' +
      '<div class="tbl-cap">本版为按需运行：初始化不自动计算任何模型，未运行则不展示结果。</div></div>';
    var f = FILTER[kind], body;
    if (k.family === 'kraljic') body = svgScatterKR(kind, 760, 360) + '<div class="mini-h">四象限统计（点击筛选）</div><div class="quadgrid">' + QUAD.map(function (q) {
      var n = s.batch.items.filter(function (i) { return i.suggested === q; }).length;
      return '<div class="cell q' + QUAD.indexOf(q) + (f === q ? ' on' : '') + '" data-ml="quad|' + kind + '|' + esc(q) + '">' + esc(q) + ' <b>' + n + '</b></div>';
    }).join('') + '</div>';
    else if (k.family === 'abc') body = chartPareto(kind, 760, 340) + '<div class="mini-h">ABC 分布（点击筛选）</div><div class="nine" style="grid-template-columns:repeat(3,1fr)">' + ABC.map(function (a) {
      var cc = labels(kind, 'current'), n = Object.keys(cc).filter(function (id) { return cc[id] === a; }).length;
      return '<div class="cell' + (f === a ? ' on' : '') + '" data-ml="abc|' + kind + '|' + a + '">' + a + ' 类 <b>' + n + '</b></div>';
    }).join('') + '</div>';
    else {
      var mode = MODE[kind] || 'metric';
      body = '<div class="filters"><span class="btn sm ' + (mode === 'metric' ? 'primary' : 'ghost') + '" data-ml="mode|' + kind + '|metric">模式 A：指标分布</span>' +
        '<span class="btn sm ' + (mode === 'grid' ? 'primary' : 'ghost') + '" data-ml="mode|' + kind + '|grid">模式 B：分类分布（九宫格）</span>' +
        '<span class="ev-note">先看真实指标分布，再看边界与九宫格</span></div>' + (mode === 'metric' ? svgScatterABC(kind, 760, 360) : gridABC(kind));
    }
    return statusBar(kind) + body + '<div class="mini-h">对象清单' + (f ? '（筛选：' + esc(f) + '）' : '') + '</div>' + listTable(kind);
  }
  function statusBar(kind) {
    var s = st(kind), b = s.batch, adj = Object.keys(s.overrides).length;
    if (!b) return '<div class="taskbar">' + U.tag(KINDS[kind].name, 'b') + U.tag('未运行', '') + '<span class="ev-note">请到「运行分析」运行该运行单元</span></div>';
    return '<div class="taskbar" style="margin-bottom:10px">' + U.tag(KINDS[kind].name, 'b') + statusChip(kind) +
      '<span class="ev-note">本次运行 ' + esc(b.runAt) + '｜参数来源 ' + (b.tempUsed ? '<b>临时调整</b>' : '平台默认') + '｜模型版本 ' + esc(b.version) + '｜数据截止 ' + esc(b.cutoff) +
      (b.graphVersion ? '｜<b>图谱版本</b> ' + esc(b.graphVersion) + '（' + esc(b.graphStatus || '') + '）｜指标版本 ' + esc(b.metricVersion || '—') + '｜数据版本 ' + esc(b.dataVersion || '—') : '') + '</span>' +
      '<span class="spacer"></span><span class="ev-note">有效对象 ' + b.items.filter(function (i) { return i.label !== '—'; }).length + '｜未分类 ' + b.unclassified.length + '｜人工调整 ' + adj + '</span></div>';
  }
  function listTable(kind) {
    var k = KINDS[kind], s = st(kind), f = FILTER[kind];
    var curL = labels(kind, 'current');
    var rows = s.batch.items.filter(function (i) { return !f || curL[i.id] === f || (f.length <= 1 && i.metrics.abc === f); });
    return U.table({ head: ['对象', '名称', k.family === 'kraljic' ? '利润影响' : '价值贡献', k.family === 'kraljic' ? '供应风险' : 'CV', '模型建议', '人工确认', '正式标签', '操作'],
      rows: rows.map(function (i) {
        var ov = s.overrides[i.id];
        return [i.id, i.name,
          k.family === 'kraljic' ? (i.metrics.value === null ? '—' : i.metrics.value) : Math.round(i.metrics.value),
          k.family === 'kraljic' ? (i.metrics.risk === null ? '—' : i.metrics.risk) : (i.metrics.cv === null ? '—' : i.metrics.cv),
          i.suggested, ov ? ov.label + '（调整）' : (s.confirmed ? s.confirmed.labels[i.id] : '—'),
          s.frozen ? s.frozen.labels[i.id] : '未固化',
          '<span class="ev-btn" data-ml="item|' + kind + '|' + esc(i.id) + '">依据</span>' + (ov ? ' <span class="btn sm ghost" data-ml="undo|' + kind + '|' + esc(i.id) + '">撤销调整</span>' : '')];
      }), raw: true, note: '共 ' + rows.length + ' 个对象（点击「依据」查看计算明细与证据链；模型建议与人工确认分列保存，互不覆盖）' });
  }
  function confirmTab() {
    var kind = cur(), s = st(kind), k = KINDS[kind];
    if (!s.batch) return '<div class="card"><h3>确认与固化</h3><p class="hint">该运行单元尚未运行，暂无可确认的分类结果。</p>' +
      '<div class="actions"><span class="btn primary" data-ml="goto|run|">去「运行分析」</span></div></div>';
    var d = diff(kind), adjIds = Object.keys(s.overrides);
    var labels4 = k.family === 'kraljic' ? QUAD : (k.family === 'abc' ? ABC : NINE);
    var cur4 = labels(kind, 'current');
    var counts = labels4.map(function (x) { return [x, Object.keys(cur4).filter(function (id) { return cur4[id] === x; }).length]; });
    return statusBar(kind) +
      U.statBar([{ label: '待确认对象', value: s.batch.items.length, sub: s.batch.runAt + ' 运行' },
        { label: '人工调整', value: adjIds.length, sub: adjIds.slice(0, 3).join('/') || '暂无' },
        { label: '未分类对象', value: s.batch.unclassified.length, sub: s.batch.unclassified.slice(0, 3).join('/') || '无', tone: s.batch.unclassified.length ? 'warn' : '' },
        { label: '确认状态', value: s.confirmed ? '已确认' : '待人工确认', sub: s.confirmed ? s.confirmed.at + ' · ' + s.confirmed.by : '确认后才可固化', tone: s.confirmed ? 'ok' : '' }]) +
      '<div class="card" style="margin-top:14px"><h3>① 人工确认与调整</h3>' +
      '<p class="hint">模型建议与人工确认分别保存；调整不篡改模型原始计算结果（可在对象「依据」中同时看到）</p>' +
      '<div class="actions"><span class="btn primary sm" data-ml="confirm|' + kind + '|">确认全部（接受模型建议 + 已有调整）</span>' +
      '<span class="btn ghost sm" data-ml="goto|result|">返回结果分布</span></div>' +
      '<div class="grid c2" style="margin-top:10px"><div><div class="mini-h">单个调整（需填原因）</div>' +
      '<div class="filters"><select id="ml-obj">' + s.batch.items.slice(0, 80).map(function (i) { return '<option value="' + esc(i.id) + '">' + esc(i.id + ' ' + i.name + '（建议 ' + i.suggested + '）') + '</option>'; }).join('') + '</select>' +
      '<select id="ml-label">' + labels4.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>' +
      '<input id="ml-reason" placeholder="调整原因（必填）" style="flex:1;min-width:170px">' +
      '<span class="btn primary sm" data-ml="adjust|' + kind + '|single">提交调整</span></div></div>' +
      '<div><div class="mini-h">批量调整</div>' +
      '<div class="filters"><input id="ml-ids" placeholder="对象编码，逗号分隔" style="flex:1;min-width:170px">' +
      '<select id="ml-label2">' + labels4.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>' +
      '<input id="ml-reason2" placeholder="批量调整原因（必填）" style="flex:1;min-width:150px">' +
      '<span class="btn sm primary" data-ml="adjust|' + kind + '|batch">批量提交</span></div></div></div></div>' +
      '<div class="card" style="margin-top:14px"><h3>② 固化前摘要与正式标签</h3>' +
      '<p class="hint">固化后形成正式标签版本，业务画像与策略模块才能读取；固化必须保留<b>所用图谱版本 / 指标版本 / 数据版本</b>，图谱更新后历史标签不被悄悄改变</p>' +
      U.table({ head: ['固化依据', '内容'], rows: [
        ['模型名称与配置', KINDS[kind].name + '｜' + esc(s.batch.version) + '｜参数来源 ' + (s.batch.tempUsed ? '平台默认 + 本次临时调整' : '平台默认')],
        ['运行时间', esc(s.batch.runAt)],
        ['所用图谱版本', esc(s.batch.graphVersion || '—') + '（' + esc(s.batch.graphStatus || '—') + '）'],
        ['所用指标版本', esc(s.batch.metricVersion || '—') + '｜数据版本 ' + esc(s.batch.dataVersion || '—') + '｜实际建模 ' + esc(s.batch.buildModel || '—')],
        ['原始分析结果', '模型建议分类（与人工确认分列保存，详见「结果与分类」）'],
        ['人工调整记录', adjIds.length + ' 项（' + (adjIds.slice(0, 4).join('/') || '暂无') + '）｜原因逐条留痕'],
        ['最终标签结果', s.frozen ? esc(s.frozen.version) + '（已固化）' : '尚未固化']
      ], cls: 'compact', note: '标签固化保留完整追溯依据，供「分析与策略」及画像使用' }) +
      U.table({ head: ['分类', '对象数量'], rows: counts, note: '影响范围：业务画像「价值分类与采购组合定位」、策略体系与策略主动备料（固化后才可读取）' }) +
      '<div class="actions"><span class="btn primary sm" data-ml="freeze|' + kind + '|">固化正式标签</span>' +
      '<span class="btn ghost sm" data-ml="unfreeze|' + kind + '|">撤销本次固化</span>' +
      '<span class="btn ghost sm" data-ml="run|' + kind + '|">重新运行（产生新批次）</span>' +
      '<span class="ev-note">' + (s.frozen ? '当前正式版本 ' + esc(s.frozen.version) + '（' + esc(s.frozen.at) + '）' : '尚未固化：当前仅为模型建议/预览') + '</span></div></div>' +
      '<div class="grid c2" style="margin-top:14px"><div class="card"><h3>③ 重新运行的差异（上一正式 ↔ 本次）</h3>' +
      '<p class="hint">上一正式版本：' + esc(d.base) + '｜本次：' + esc(d.cur) + '</p>' +
      U.table({ head: ['对象', '名称', '上一正式', '本次', '模型建议', '人工调整', '状态'],
        rows: d.rows.filter(function (r) { return r.status !== '保持不变' || r.adjusted; }).slice(0, 18).map(function (r) {
          return [r.id, r.name, r.prev, r.next, r.suggested, r.adjusted ? U.tag('已调整', 'warn') : '—', U.statusTag(r.status === '保持不变' ? '正常' : (r.status === '无法分类' ? '数据缺口' : '待确认'))];
        }), raw: true, note: '重新运行不会自动覆盖正式标签；需人工重新确认后才会更新' }) + '</div>' +
      '<div class="card"><h3>④ 操作历史</h3>' + U.table({ head: ['时间', '操作', '对象', '调整前 → 后', '原因 / 说明', '操作者'],
        rows: s.history.slice(0, 12).map(function (h) { return [h.at, h.action, h.obj || '—', h.from ? (h.from + ' → ' + h.to) : '—', h.reason || h.note || '—', h.by]; }),
        note: '共 ' + s.history.length + ' 条；撤销固化不删除历史，可追溯任意时间点的分类状态' }) + '</div></div>';
  }
  function crossTab() {
    var na = !ran('matABC'), nb = !ran('matKR');
    if (na || nb) {
      return '<div class="card"><h3>材料 ABC+XYZ ↔ 材料卡拉杰克 交叉分析</h3>' +
        '<p class="hint">交叉分析只使用双方<b>正式固化</b>的标签，且需要先各自完成运行；当前尚未运行：' +
        esc([na ? '材料 ABC+XYZ' : '', nb ? '材料卡拉杰克' : ''].filter(Boolean).join('、')) + '。</p>' +
        '<div class="actions">' + (na ? '<span class="btn primary" data-ml="enter|matABC|">去运行「材料 ABC+XYZ」</span>' : '') +
        (nb ? '<span class="btn primary" data-ml="enter|matKR|">去运行「材料卡拉杰克」</span>' : '') + '</div>' +
        '<div class="tbl-cap">本版为按需运行：未运行的运行单元不展示交叉矩阵，避免全 0 矩阵被误读为业务结论。</div></div>';
    }
    return '<div class="filters"><span class="btn sm ' + (CROSSDIR === 'abc2kr' ? 'primary' : 'ghost') + '" data-ml="dir|abc2kr|">从 ABC+XYZ 看卡拉杰克</span>' +
      '<span class="btn sm ' + (CROSSDIR === 'kr2abc' ? 'primary' : 'ghost') + '" data-ml="dir|kr2abc|">从卡拉杰克看 ABC+XYZ</span>' +
      '<span class="ev-note">本次只保留材料 ABC+XYZ ↔ 材料卡拉杰克的交叉分析（不扩展 SKU / 供应商交叉）</span></div>' + crossMatrix(CROSSDIR) +
      '<div class="tbl-cap">两模型独立运行、独立确认；只有双方<b>正式固化</b>的标签才作为正式交叉依据，否则标注「模拟交叉分布」</div>';
  }
  function runsTab() {
    return U.table({ head: ['运行时间', '固定模型', '运行单元', '参数来源', '参数快照', '图谱 / 指标 / 数据版本', '有效对象', '未分类', '状态', '操作'],
      rows: RUNS.map(function (r, i) {
        var b = st(r.kind).batch && st(r.kind).batch.runAt === r.at ? st(r.kind).batch : null;
        return [r.at, esc(modelDef(r.model).name), esc(r.label), r.tempUsed ? U.tag('临时调整', 'warn') : '平台默认',
          'A ' + r.params.cumA + '%/B ' + r.params.cumB + '% · X ' + r.params.xMax + '/Y ' + r.params.yMax + ' · 分界 ' + r.params.split,
          r.graphVersion ? esc(r.graphVersion) + ' / ' + esc(r.metricVersion || '—') + ' / ' + esc(r.dataVersion || '—') : '—（v0.6 前无绑定）',
          r.objects - r.unclassified, r.unclassified, r.status, '<span class="ev-btn" data-ml="snap|' + i + '|">查看参数快照</span>'];
      }), raw: true,
      note: '每次运行独立记录并保存实际参数快照 + 所用图谱 / 指标 / 数据版本，便于结果复现与追溯；' + (RUNS.length ? '' : '尚无运行记录——本版按需运行，初始化不会自动计算。') }) +
      '<div class="tbl-cap">历史运行记录、参数快照与模型版本保留在此页，不占用主界面空间。</div>';
  }
  function render(p, tab) {
    tab = tab || 'catalog';
    var body = tab === 'catalog' ? catalogTab() : tab === 'run' ? runTab() : tab === 'result' ? resultTab()
      : tab === 'confirm' ? confirmTab() : tab === 'cross' ? crossTab() : runsTab();
    return U.pageHead({
      title: '分析模型',
      tags: [U.tag('业务建模', 'b'), U.tag('3 个固定模型 · 6 个运行单元', 'b'), U.tag('演示数据 · 未接后端', 'demo')],
      brief: '模型从构建到运行：目录 → 运行分析 → 结果分类 → 确认固化 → 交叉分析 → 运行记录。',
      longNote: '状态说明：<b>模型建议（待人工确认）</b> → <b>人工确认结果</b>（可调整、可撤销）→ <b>正式生效标签</b>（固化后供业务画像 / 策略 / 备料调用）；临时参数只作用于本次运行并随结果保存快照。<br><br>' +
        '<b>信息分层</b>：首屏保留当前任务、运行状态与需要人工确认的结果；数据版本 / 图谱版本 / 指标依赖 / 运行日志进入「运行依据」详情。<br><br>' +
        '<b>硬约束</b>：模型运行必须绑定<b>已构建且有效</b>的图谱版本；试运行结果不覆盖正式分类；模型建议与人工确认分别保存，调整不篡改模型原始计算结果。'
    }) +
      U.chain({ kind: 'task', title: '模型任务链（当前步高亮）', nodes: [
        { t: '模型目录', ico: '▤', cur: tab === 'catalog', to: { view: 'analytics', tab: 'catalog' } },
        { t: '运行分析', ico: '▶', cur: tab === 'run', to: { view: 'analytics', tab: 'run' } },
        { t: '结果与分类', ico: '▦', cur: tab === 'result', to: { view: 'analytics', tab: 'result' } },
        { t: '确认与固化', ico: '✓', cur: tab === 'confirm', to: { view: 'analytics', tab: 'confirm' } },
        { t: '交叉分析', ico: '⧉', cur: tab === 'cross', to: { view: 'analytics', tab: 'cross' } },
        { t: '运行记录', ico: '⏱', cur: tab === 'runs', to: { view: 'analytics', tab: 'runs' } },
        { t: '业务画像', s: '标签落位', ico: '▣', to: { view: 'profile', tab: 'mat' } }
      ], note: '这是<b>任务衔接</b>（接下来可以做什么），不是对象之间的业务关系；<b>建议 / 人工确认 / 固化</b>三态不可混用。' }) +
      tabsHtml(tab) + body;
  }

  /* ============================ 交互（事件委托，覆盖 #view 与抽屉） ============================ */
  function crossCell(dir, row, col) {
    var c = cross(dir), ids = (c.matrix[row] || {})[col] || [];
    if (!ids.length) { U.toast('该交叉单元没有对象'); return; }
    var M = global.MODELS;
    U.drawer({ title: esc('交叉明细 · ' + row + ' × ' + col), tag: U.tag(c.official ? '正式标签交叉' : '模拟交叉分布（未固化）', c.official ? 'ok' : 'warn'),
      body: U.table({ head: ['对象', '名称', 'ABC+XYZ', '卡拉杰克', '操作'], rows: ids.map(function (id) {
        var f = M.of('mat', id);
        return [id, M.nameOf('mat', id), f.nine, f.kraljic.quad, '<span class="ev-btn" data-mlop="' + esc(id) + '">打开材料画像</span>'];
      }), raw: true, note: '共 ' + ids.length + ' 个对象｜' + esc(c.note) }) });
  }
  function snapDetail(i) {
    var r = RUNS[i]; if (!r) return;
    U.drawer({ title: esc('参数快照 · ' + r.label), tag: U.tag(r.tempUsed ? '本次临时调整' : '平台默认参数', r.tempUsed ? 'warn' : 'ok'),
      body: U.table({ head: ['项', '值'], rows: [['运行时间', r.at], ['固定模型', modelDef(r.model).name], ['运行单元', r.label],
        ['参数来源', r.tempUsed ? '平台默认 + 本次临时调整' : '平台默认参数（未做临时调整）'],
        ['ABC A/B 阈值', r.params.cumA + '% / ' + r.params.cumB + '%'], ['XYZ X/Y 阈值', r.params.xMax + ' / ' + r.params.yMax],
        ['卡拉杰克高低分界', r.params.split], ['因素权重倍率', JSON.stringify(r.params.W_OVERRIDE || {}) + '（空 = 默认）'],
        ['所用图谱版本', (r.graphVersion || '—') + '（模型运行必须绑定图谱版本）'],
        ['所用指标 / 数据版本', (r.metricVersion || '—') + ' / ' + (r.dataVersion || '—')],
        ['对象数 / 未分类', r.objects + ' / ' + r.unclassified], ['状态', r.status]], cls: 'compact',
        note: '该快照为本次运行实际使用的参数，与结果一起保存，用于结果复现；<b>不反向修改平台默认参数</b>' }) });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mlop]');
    if (b && U.openProfile) U.openProfile('mat', b.dataset.mlop);
  });
  /* 抽屉内的动作需要单独委托（不在 #view 作用域内） */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ml]'); if (!b) return;
    var db = U.$('#drawerBody'); if (!db || !db.contains(b)) return;
    var a = b.dataset.ml.split('|'), act = a[0], kind = a[1], arg = a[2];
    if (act === 'ev') { evidence(kind, arg); return; }
    if (act === 'item') { itemDetail(kind, arg); return; }
    if (act === 'undo') { undoAdjust(kind, arg); U.toast('已撤销 ' + arg + ' 的人工调整（模型建议保持不变）'); U.paintView(); return; }
  });
  function after(host, p, tab) {
    tab = tab || 'catalog';
    U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('analytics', { tab: t.dataset.tab }); }; });
    /* 临时参数输入（只写 TEMP，绝不触碰平台默认配置） */
    if (tab === 'run') {
      var bind = function (id, key) { var el = U.$(id, host); if (!el) return; el.onchange = el.oninput = function () {
        var v = parseFloat(el.value);
        if (isNaN(v)) delete TEMP[key]; else TEMP[key] = v;
      }; };
      ['#tp-cumA:cumA', '#tp-cumB:cumB', '#tp-xMax:xMax', '#tp-yMax:yMax', '#tp-split:split'].forEach(function (x) {
        var parts = x.split(':'); bind(parts[0], parts[1]);
      });
      U.$$('input[id^="tw-"]', host).forEach(function (el) {
        el.onchange = el.oninput = function () {
          var w = el.id.slice(3), v = parseFloat(el.value);
          TEMP.W_OVERRIDE = TEMP.W_OVERRIDE || {};
          if (isNaN(v) || v === 1) delete TEMP.W_OVERRIDE[w]; else TEMP.W_OVERRIDE[w] = v;
          if (!Object.keys(TEMP.W_OVERRIDE).length) delete TEMP.W_OVERRIDE;
        };
      });
    }
    host.onclick = function (e) {
      var b = e.target.closest('[data-ml]'); if (!b) return;
      var a = b.dataset.ml.split('|'), act = a[0], k1 = a[1], arg = a[2], arg3 = a[3], kind = k1 || cur();
      if (act === 'pickmodel') { SELM.model = k1; if (modelDef(k1).objs.indexOf(SELM.obj) < 0) SELM.obj = modelDef(k1).objs[0]; TEMP = {}; U.paintView(); return; }
      if (act === 'pickobj') { SELM.obj = k1; TEMP = {}; U.paintView(); return; }
      if (act === 'showp') { SHOWP[k1] = !SHOWP[k1]; U.paintView(); return; }
      if (act === 'cleartemp') { TEMP = {}; U.toast('已清空本次临时调整'); U.paintView(); return; }
      if (act === 'enter') {
        var mk = modelOf(k1), ok = mk;
        SELM.model = ok; SELM.obj = (k1.indexOf('sup') === 0 ? 'sup' : (k1.indexOf('sku') === 0 ? 'sku' : 'mat'));
        U.go('analytics', { tab: ran(k1) ? 'result' : 'run' }); return;
      }
      if (act === 'goto') { U.go('analytics', { tab: k1 }); return; }
      if (act === 'gatefix') {
        var E = global.ENG;
        if (E) {
          if (!E.dataComplete()) E.retryDataJob('JOB-D04');
          E.runMetricJob('JOB-M02');
          E.runGraphJob('JOB-K02');
        }
        U.toast('已按依赖顺序补齐：数据引擎失败重试 → 指标引擎重新计算 → 知识图谱增量更新 → 当前图谱 ' + (E ? E.currentGraph().v : '—') + '（指标节点 ' + (E ? E.currentGraph().metricReady : '—') + '/22）→ 该模型已解锁');
        U.paintView(); return;
      }
      if (act === 'run') {
        if (TEMP.cumA !== undefined && TEMP.cumB !== undefined && TEMP.cumA >= TEMP.cumB) { U.toast('A 类阈值必须小于 B 类阈值'); return; }
        var useTemp = Object.keys(TEMP).length > 0;
        var batch = run(kind, useTemp ? JSON.parse(JSON.stringify(TEMP)) : null);
        if (batch && batch.err) { U.toast('运行失败：' + batch.err); return; }
        TEMP = {};                                    // 临时调整只作用于本次运行
        U.toast('已运行 ' + KINDS[kind].name + '（' + (useTemp ? '本次临时参数' : '平台默认参数') + '）：产生待确认结果，未覆盖正式标签');
        U.go('analytics', { tab: 'result' }); return;
      }
      if (act === 'snap') { snapDetail(parseInt(k1, 10)); return; }
      if (act === 'item') { itemDetail(kind, arg); return; }
      if (act === 'ev') { evidence(kind, arg); return; }
      if (act === 'cell' || act === 'quad' || act === 'abc') { FILTER[kind] = (FILTER[kind] === arg ? '' : arg); U.paintView(); return; }
      if (act === 'mode') { MODE[kind] = arg; U.paintView(); return; }
      if (act === 'dir') { CROSSDIR = k1; U.paintView(); return; }
      if (act === 'cross') { crossCell(kind, arg, arg3); return; }
      if (act === 'undo') { undoAdjust(kind, arg); U.toast('已撤销 ' + arg + ' 的人工调整（模型建议保持不变）'); U.paintView(); return; }
      if (act === 'confirm') { var cf = confirmAll(kind); U.toast('已确认 ' + cf.total + ' 个对象（含人工调整 ' + cf.adjustCount + ' 个）→ 可执行「固化正式标签」'); U.paintView(); return; }
      if (act === 'adjust') {
        if (arg === 'single') {
          var el1 = U.$('#ml-obj', host), el2 = U.$('#ml-label', host), el3 = U.$('#ml-reason', host);
          var id = el1 ? el1.value : null, lbl = el2 ? el2.value : null, rsn = el3 ? el3.value : '';
          if (!id) return;
          if (!rsn || !rsn.trim()) { U.toast('请填写调整原因（人工调整必须留痕）'); return; }
          adjust(kind, id, lbl, rsn.trim());
          U.toast('已调整 ' + id + ' → ' + lbl + '（原因已记录，模型原始建议保持不变）');
        } else {
          var e1 = U.$('#ml-ids', host), e2 = U.$('#ml-label2', host), e3 = U.$('#ml-reason2', host);
          var ids = ((e1 ? e1.value : '') || '').split(/[,，\s]+/).filter(Boolean);
          var lbl2 = e2 ? e2.value : null, rsn2 = e3 ? e3.value : '';
          if (!ids.length) { U.toast('请填写要调整的对象编码'); return; }
          if (!rsn2 || !rsn2.trim()) { U.toast('请填写批量调整原因'); return; }
          var known = ids.filter(function (x) { return !!itemOf(kind, x); });
          var n = batchAdjust(kind, known, lbl2, rsn2.trim());
          U.toast('批量调整 ' + n + ' 个对象 → ' + lbl2 + (known.length < ids.length ? '（' + (ids.length - known.length) + ' 个编码不存在已忽略）' : ''));
        }
        U.paintView(); return;
      }
      if (act === 'freeze') { var f = freeze(kind); if (f.err) { U.toast(f.err); return; } U.toast('已固化为正式标签版本 ' + f.version + '（业务画像与策略模块可读取）'); U.paintView(); return; }
      if (act === 'unfreeze') { var v = unfreeze(kind); if (!v) { U.toast('当前没有已固化的标签版本'); return; } U.toast('已撤销固化 ' + v + '（历史记录保留，可追溯）'); U.paintView(); return; }
    };
  }

  /* 覆盖「业务建模 → 分析模型」注册（model-lab.js 在 views-modeling.js 之后加载） */
  U.register('analytics', {
    title: '分析模型', crumb: 'AI采购与供应链策略平台 · 业务建模 · 分析模型（3 个固定模型 · 6 个运行单元）',
    tabs: TABS, render: render, after: after
  });
  global.MLAB = Object.assign(global.MLAB, {
    MODELS3: MODELS3, kindOf: kindOf, modelOf: modelOf, ran: ran, RUNS: RUNS, platformDefaults: platformDefaults,
    view: { render: render, after: after, TABS: TABS }
  });
})(window);
