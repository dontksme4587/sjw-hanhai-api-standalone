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

  function run(kind, silent) {
    var s = st(kind), items = buildItems(kind);
    s.batch = { kind: kind, runAt: now(), version: cfgVersion(), scope: KINDS[kind].scope,
      cutoff: '2026-12-10 06:35（库存快照口径）', period: KINDS[kind].family === 'kraljic' ? '近 12 个月台账 + 当前库存/在途' : '近 12 个月（材料为月度消耗、SKU 为周需求）',
      items: items, counts: countBy(items), abcCounts: countBy(items, 'abc'),
      unclassified: items.filter(function (i) { return i.label === '—'; }).map(function (i) { return i.id; }) };
    s.overrides = {}; s.confirmed = null;                    // 新批次 → 回到「待人工确认」
    s.history.unshift({ at: s.batch.runAt, action: '模型运行', by: '系统（演示）', note: '产生新的待确认批次；正式标签未被覆盖' });
    if (!silent) return s.batch;
  }
  function init() { Object.keys(KINDS).forEach(function (k) { if (!S[k]) { run(k, true); } }); }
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
      summary: { total: s.confirmed.total, adjust: s.confirmed.adjustCount, unclassified: (s.batch.unclassified || []).length, scope: s.batch.scope } };
    s.history.unshift({ at: s.frozen.at, action: '标签固化', by: ACTOR, note: '形成正式标签版本 ' + s.frozen.version + '（业务画像与策略模块可读取）' });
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
    var M = global.MODELS, cfg = M.config(), items = st(kind).batch.items.slice();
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
    var split = global.MODELS.config().split, items = st(kind).batch.items;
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
    var cfg = global.MODELS.config();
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

  /* ============================ 视图（覆盖「业务建模 → 分析模型」） ============================ */
  var TABS = [{ id: 'catalog', label: '模型目录' }, { id: 'config', label: '模型配置' }, { id: 'dist', label: '分布与分类' },
    { id: 'confirm', label: '确认与调整' }, { id: 'freeze', label: '固化与版本' }, { id: 'cross', label: '交叉分析' },
    { id: 'test', label: '测试与验证' }, { id: 'run', label: '模型运行' }];
  var SEL = 'matABC', CROSSDIR = 'abc2kr', SELIDS = {};
  function kindSel() {
    return '<div class="filters"><label class="ob-k">分析对象 / 模型</label><select id="ml-kind">' +
      Object.keys(KINDS).map(function (k) { return '<option value="' + k + '"' + (SEL === k ? ' selected' : '') + '>' + esc(KINDS[k].name) + '</option>'; }).join('') +
      '</select><span class="ev-note">' + esc(KINDS[SEL].scope) + '｜' + esc(KINDS[SEL].family === 'kraljic' ? '两维度独立评价（利润影响 / 供应风险）' : (KINDS[SEL].family === 'abc' ? '单维度价值贡献（供应商不做 XYZ）' : '两个独立指标：价值贡献 + 需求稳定性')) + '</span></div>';
  }
  function statusBar(kind) {
    var s = st(kind), b = s.batch;
    var adj = Object.keys(s.overrides).length;
    var chip = s.frozen ? U.tag('正式标签 ' + s.frozen.version + ' 已固化', 'ok') : (s.confirmed ? U.tag('已人工确认 · 待固化', 'warn') : U.tag('待人工确认', 'warn'));
    return '<div class="taskbar" style="margin-bottom:10px">' + U.tag(KINDS[kind].name, 'b') + chip +
      '<span class="ev-note">模型版本 ' + esc(b.version) + '｜本次运行 ' + esc(b.runAt) + '｜统计周期 ' + esc(b.period) + '｜数据截止 ' + esc(b.cutoff) + '</span>' +
      '<span class="spacer"></span><span class="ev-note">有效对象 ' + b.items.filter(function (i) { return i.label !== '—'; }).length + '｜未分类 ' + b.unclassified.length + '｜人工调整 ' + adj + '</span></div>';
  }
  function distTab(kind) {
    var k = KINDS[kind], s = st(kind), f = FILTER[kind];
    var body;
    if (k.family === 'kraljic') body = svgScatterKR(kind, 760, 360) + '<div class="mini-h">四象限统计（点击筛选）</div>' + '<div class="quadgrid">' + QUAD.map(function (q) {
      var n = s.batch.items.filter(function (i) { return i.suggested === q; }).length;
      return '<div class="cell q' + QUAD.indexOf(q) + (f === q ? ' on' : '') + '" data-ml="quad|' + kind + '|' + esc(q) + '">' + esc(q) + ' <b>' + n + '</b></div>';
    }).join('') + '</div>';
    else if (k.family === 'abc') body = chartPareto(kind, 760, 340) + '<div class="mini-h">ABC 分布（点击筛选）</div><div class="nine" style="grid-template-columns:repeat(3,1fr)">' + ABC.map(function (a) {
      var n = Object.keys(labels(kind, 'current')).filter(function (id) { return labels(kind, 'current')[id] === a; }).length;
      return '<div class="cell' + (f === a ? ' on' : '') + '" data-ml="abc|' + kind + '|' + a + '">' + a + ' 类 <b>' + n + '</b><div class="c-l">' + (n / Object.keys(labels(kind, 'current')).length * 100).toFixed(1) + '%</div></div>';
    }).join('') + '</div>';
    else {
      var mode = MODE[kind] || 'metric';
      body = '<div class="filters"><span class="btn sm ' + (mode === 'metric' ? 'primary' : 'ghost') + '" data-ml="mode|' + kind + '|metric">模式 A：指标分布</span>' +
        '<span class="btn sm ' + (mode === 'grid' ? 'primary' : 'ghost') + '" data-ml="mode|' + kind + '|grid">模式 B：分类分布（九宫格）</span>' +
        '<span class="ev-note">先看真实指标分布 → 再叠加分类边界与九宫格</span></div>' +
        (mode === 'metric' ? svgScatterABC(kind, 760, 360) : gridABC(kind));
    }
    var list = listTable(kind);
    return statusBar(kind) + kindSel() + body + '<div class="mini-h">对象清单' + (f ? '（筛选：' + esc(f) + '）' : '') + '</div>' + list;
  }
  function listTable(kind) {
    var k = KINDS[kind], s = st(kind), f = FILTER[kind];
    var cur = labels(kind, 'current');
    var rows = s.batch.items.filter(function (i) { return !f || cur[i.id] === f || (f.length <= 1 && i.metrics.abc === f); });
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
  function confirmTab(kind) {
    var s = st(kind), k = KINDS[kind], d = diff(kind);
    var adjIds = Object.keys(s.overrides);
    var labels4 = k.family === 'kraljic' ? QUAD : NINE;
    return statusBar(kind) + kindSel() +
      U.kpiRow([{ label: '待确认对象', value: s.batch.items.length, sub: '模型建议 ' + s.batch.runAt },
        { label: '人工调整', value: adjIds.length, sub: adjIds.slice(0, 4).join('/') || '暂无' },
        { label: '未分类对象', value: s.batch.unclassified.length, sub: s.batch.unclassified.slice(0, 4).join('/') || '无' },
        { label: '确认状态', value: s.confirmed ? '已确认' : '待人工确认', sub: s.confirmed ? s.confirmed.at + ' · ' + s.confirmed.by : '确认后才可固化' }]) +
      '<div class="card" style="margin-top:14px"><h3>人工确认与调整</h3>' +
      '<p class="hint">模型建议与人工确认分别保存：调整不会篡改模型原始计算结果（可在对象「依据」中同时看到两者）</p>' +
      '<div class="filters"><span class="btn primary sm" data-ml="confirm|' + kind + '|">确认全部（接受模型建议 + 已有调整）</span>' +
      '<span class="ev-note">单个调整：在下方清单点「调整」；批量调整：勾选后统一设置</span></div>' +
      '<div class="grid c2" style="margin-top:10px"><div><div class="mini-h">单个调整（需填写原因）</div>' +
      '<div class="filters"><select id="ml-obj">' + s.batch.items.slice(0, 60).map(function (i) { return '<option value="' + esc(i.id) + '">' + esc(i.id + ' ' + i.name + '（建议 ' + i.suggested + '）') + '</option>'; }).join('') + '</select>' +
      '<select id="ml-label">' + labels4.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>' +
      '<input id="ml-reason" placeholder="调整原因（必填）" style="flex:1;min-width:180px">' +
      '<span class="btn primary sm" data-ml="adjust|' + kind + '|single">提交调整</span></div></div>' +
      '<div><div class="mini-h">批量调整</div>' +
      '<div class="filters"><input id="ml-ids" placeholder="对象编码，逗号分隔（如 M001,M003）" style="flex:1;min-width:180px">' +
      '<select id="ml-label2">' + labels4.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>' +
      '<input id="ml-reason2" placeholder="批量调整原因（必填）" style="flex:1;min-width:160px">' +
      '<span class="btn sm primary" data-ml="adjust|' + kind + '|batch">批量提交</span></div>' +
      '<div class="tbl-cap">批量调整与单个调整一样，都会写入人工调整历史（操作者/时间/原因）</div></div></div></div>' +
      '<div class="card" style="margin-top:14px"><h3>查看差异（上一正式版本 ↔ 本次运行）</h3>' +
      '<p class="hint">上一正式版本：' + esc(d.base) + '｜本次：' + esc(d.cur) + '</p>' +
      U.table({ head: ['对象', '名称', '上一正式分类', '本次分类', '模型建议', '是否人工调整', '状态'],
        rows: d.rows.filter(function (r) { return r.status !== '保持不变' || r.adjusted; }).slice(0, 20).map(function (r) {
          return [r.id, r.name, r.prev, r.next, r.suggested, r.adjusted ? U.tag('已调整', 'warn') : '—', U.statusTag(r.status === '保持不变' ? '正常' : (r.status === '无法分类' ? '数据缺口' : '待确认'))];
        }), raw: true, note: '仅列出发生变化或有人工调整的对象；「分类发生变化」需人工确认后才会进入新的正式标签' }) +
      '<div class="tbl-cap">重新运行只会产生新的待确认批次，<b>不会覆盖已有正式标签</b>；差异表中的「上一正式分类」来自上一固化版本</div></div>';
  }
  function freezeTab(kind) {
    var s = st(kind);
    var labels4 = KINDS[kind].family === 'kraljic' ? QUAD : (KINDS[kind].family === 'abc' ? ABC : NINE);
    var cur = labels(kind, 'current');
    var counts = labels4.map(function (x) { return [x, Object.keys(cur).filter(function (id) { return cur[id] === x; }).length]; });
    var hist = s.history.slice(0, 12);
    return statusBar(kind) + kindSel() +
      '<div class="card accent"><h3>固化前确认摘要</h3>' +
      '<p class="hint">固化后形成正式标签版本，业务画像与策略模块才能读取；固化前请核对下列内容</p>' +
      U.kpiRow([{ label: '本次分类对象', value: s.batch.items.length }, { label: '人工调整', value: Object.keys(s.overrides).length },
        { label: '未分类对象', value: s.batch.unclassified.length }, { label: '当前状态', value: s.frozen ? '已固化' : (s.confirmed ? '已确认 · 待固化' : '待人工确认') }]) +
      U.table({ head: ['分类', '对象数量'], rows: counts, note: '影响范围：业务画像「价值分类与采购组合定位」、策略体系与策略主动备料（固化后才可读取）' }) +
      '<div class="actions"><span class="btn primary sm" data-ml="freeze|' + kind + '|">固化正式标签</span>' +
      '<span class="btn ghost sm" data-ml="unfreeze|' + kind + '|">撤销本次固化</span>' +
      '<span class="btn ghost sm" data-ml="rerun|' + kind + '|">重新运行模型</span>' +
      '<span class="ev-note">' + (s.frozen ? '当前正式版本 ' + esc(s.frozen.version) + '（' + esc(s.frozen.at) + '）' : '尚未固化：当前仅为模型建议/预览') + '</span></div></div>' +
      '<div class="grid c2" style="margin-top:14px"><div class="card"><h3>标签版本</h3>' +
      U.table({ head: ['标签版本', '固化时间', '基于模型版本', '人工调整', '状态'], rows: (s.frozen ? [[s.frozen.version, s.frozen.at, s.frozen.modelVersion, s.frozen.summary.adjust, U.tag('当前正式', 'ok')]] : []).concat(
        s.prevFrozen ? [[s.prevFrozen.version, s.prevFrozen.at, s.prevFrozen.modelVersion, s.prevFrozen.summary.adjust, U.tag('历史（已撤销或上一版）', '')]] : []),
        raw: true, note: '撤销固化不等于删除历史：历史版本与调整记录全部保留，可追溯任意时间点的分类状态' }) + '</div>' +
      '<div class="card"><h3>操作历史（模型运行 / 人工调整 / 确认 / 固化 / 撤销）</h3>' +
      U.table({ head: ['时间', '操作', '对象', '调整前 → 后', '原因 / 说明', '操作者'], rows: hist.map(function (h) {
        return [h.at, h.action, h.obj || '—', h.from ? (h.from + ' → ' + h.to) : '—', h.reason || h.note || '—', h.by];
      }), note: '共 ' + s.history.length + ' 条记录' }) + '</div></div>';
  }
  function crossTab() {
    var c = cross(CROSSDIR);
    return '<div class="filters"><span class="btn sm ' + (CROSSDIR === 'abc2kr' ? 'primary' : 'ghost') + '" data-ml="dir|abc2kr|">从 ABC+XYZ 看卡拉杰克</span>' +
      '<span class="btn sm ' + (CROSSDIR === 'kr2abc' ? 'primary' : 'ghost') + '" data-ml="dir|kr2abc|">从卡拉杰克看 ABC+XYZ</span>' +
      '<span class="ev-note">交叉分析只使用双方【已固化】的正式标签；未固化时明确标注为「模拟交叉分布」</span></div>' + crossMatrix(CROSSDIR);
  }
  function render(p, tab) {
    tab = tab || 'catalog';
    if (!S.matABC) init();
    var Z = global.BIZ;
    var body;
    if (tab === 'dist') body = distTab(SEL);
    else if (tab === 'confirm') body = confirmTab(SEL);
    else if (tab === 'freeze') body = freezeTab(SEL);
    else if (tab === 'cross') body = crossTab();
    else if (tab === 'catalog') body = catalogTab();
    else if (tab === 'config') body = configTab();
    else if (tab === 'test') body = testTab();
    else body = runTab();
    return '<div class="sec"><h2>分析模型</h2><span class="line"></span>' + U.tag('业务建模', 'b') + U.tag('演示数据 · 未接后端', 'demo') + '</div>' +
      '<div class="tabs">' + TABS.map(function (t) { return '<span class="tab' + (t.id === tab ? ' active' : '') + '" data-tab="' + t.id + '">' + esc(t.label) + '</span>'; }).join('') + '</div>' + body +
      '<div class="tbl-cap">状态说明：<b>模型计算结果</b>（待人工确认）→ <b>人工确认结果</b>（可调整、可撤销）→ <b>正式生效标签</b>（固化后供业务画像 / 策略 / 备料调用）。严禁模型运行后直接把结果当作正式标签。</div>';
  }
  function catalogTab() {
    var Z = global.BIZ, cat = Z.catalog();
    return '<div class="actions" style="margin-bottom:10px"><span class="btn primary sm" data-ml="runall|0|">运行全部模型</span>' +
      '<span class="ev-note">模型结果由统一 MOCK 数据实时计算，可在「分布与分类」查看真实点位分布</span></div>' +
      U.table({ head: ['模型编码', '模型名称', '阶段', '适用对象', '模型说明', '当前版本', '状态', '最近运行', '最近结果'],
        rows: cat.map(function (m) { var s = S[m.kindKey]; return [m.id, m.name, m.stage, m.obj, m.desc, m.version, m.status, m.last, m.result]; }),
        note: '共 ' + cat.length + ' 个模型：SKU / 材料 各 3 个（ABC · XYZ · 卡拉杰克），供应商 2 个（ABC · 卡拉杰克，不做 XYZ）' });
  }
  function configTab() {
    var M = global.MODELS, c = M.config();
    return '<div class="tip" style="margin-bottom:10px">模型定义与参数配置沿用上一版；调整参数后请到「测试与验证」试运行，再到「确认与调整」确认新的批次。</div>' +
      '<div class="grid c2"><div class="card accent"><h3>ABC 模型配置（按对象区分口径）</h3>' +
      U.table({ head: ['分析对象', '价值口径', '统计周期', '统计范围'], rows: [
        ['SKU', '销售收入（年需求 × 成品单价）', '近 12 个月', '企业整体'],
        ['材料', '统计期消耗金额 = 消耗数量 × 当月单价', '近 12 个月', '企业整体'],
        ['供应商', '采购金额贡献（OEM 取代工金额）', '近 12 个月', '企业整体']], cls: 'compact' }) +
      '<div class="filters" style="margin-top:10px"><label class="ob-k">A 类阈值(%)</label><input id="an-cumA" type="number" value="' + c.cumA + '" style="width:90px">' +
      '<label class="ob-k">B 类阈值(%)</label><input id="an-cumB" type="number" value="' + c.cumB + '" style="width:90px"></div></div>' +
      '<div class="card"><h3>XYZ 模型配置（仅 SKU 与材料）</h3>' +
      '<div class="tbl-cap">CV = 需求标准差 / 需求平均值；X 稳定 / Y 中等波动 / Z 高波动或间歇性需求</div>' +
      U.table({ head: ['配置项', '取值'], rows: [['需求统计周期', '材料：近 24 个月月度消耗；SKU：近 12 周需求'], ['X 阈值（CV <）', c.xMax], ['Y 阈值（CV <）', c.yMax],
        ['零需求期间', '≥3 期降为 Y；≥6 期判 Z'], ['间歇性/异常值', '零需求与尖峰单独标注，不单独判 Z']], cls: 'compact' }) +
      '<div class="filters" style="margin-top:10px"><label class="ob-k">X 阈值</label><input id="an-xMax" type="number" step="0.05" value="' + c.xMax + '" style="width:90px">' +
      '<label class="ob-k">Y 阈值</label><input id="an-yMax" type="number" step="0.05" value="' + c.yMax + '" style="width:90px"></div></div></div>' +
      '<div class="card" style="margin-top:14px"><h3>卡拉杰克模型配置</h3>' +
      U.table({ head: ['对象', '利润影响', '供应风险'], rows: [
        ['材料', '采购金额占比 / 成本占比 / 关联 SKU 重要度 / 缺料影响', '供应商数 / 集中度 / LT / 波动 / 单源 / 替代与认证 / 产能'],
        ['SKU', '销售收入 / 利润贡献 / 关键材料成本 / 缺货影响 / 重点市场', '关键材料风险 / 单源 / LT / 替代难度 / 代工产能 / 委外交付'],
        ['供应商', '采购金额 / 所供材料价值 / 关键 SKU / 替换影响', '依赖 / 可替代 / 财务 / 产能 / 交付 / 质量 / 地域（OEM 另加委外履约）']], cls: 'compact' }) +
      '<div class="filters" style="margin-top:8px"><label class="ob-k">高低分界值</label><input id="an-split" type="number" value="' + c.split + '" style="width:90px">' +
      '<span class="ev-note">≥ 分界值判为高；卡拉杰克不由 ABC+XYZ 标签机械映射</span></div>' +
      '<div class="mini-h">因素权重倍率（1 = 默认权重）</div><div class="filters">' +
      ['供应商集中度', '替代料可用性与认证', '采购提前期', '关键材料供应风险'].map(function (kk) {
        return '<label class="ob-k">' + esc(kk) + '</label><input type="number" step="0.5" min="0" value="' + ((c.W_OVERRIDE || {})[kk] || 1) + '" data-w="' + esc(kk) + '" style="width:74px">';
      }).join('') + '</div>' +
      '<div class="actions"><span class="btn primary sm" data-ml="rerun-sel|' + SEL + '|">按当前参数重新运行所选模型</span><span class="btn ghost sm" id="an-reset">恢复默认参数</span></div></div>';
  }
  function testTab() {
    var Z = global.BIZ, r = Z.state.lastRun[0];
    if (!r) return '<div class="tip">尚未试运行：在「模型配置」调整参数后点「试运行」，这里显示前后对比（<b>试运行结果不会覆盖正式标签</b>）。</div>';
    var cnt = function (o) { return Object.keys(o).filter(function (k) { return o[k] && k !== '—'; }).map(function (k) { return k + ' ' + o[k]; }).join(' · '); };
    return '<div class="tip">试运行参数：' + esc(JSON.stringify(r.cfg)) + '｜运行时间 ' + esc(r.at) + '｜结果未固化</div>' +
      U.kpiRow([{ label: '发生变化的对象', value: r.changes.length, sub: '共 83 个对象' },
        { label: 'SKU 分类（前 → 后）', value: cnt(r.before) + ' → ' + cnt(r.after) },
        { label: '材料分类（前 → 后）', value: cnt(r.beforeMat) + ' → ' + cnt(r.afterMat) },
        { label: '供应商分类（前 → 后）', value: cnt(r.beforeSup) + ' → ' + cnt(r.afterSup) }]) +
      U.table({ head: ['对象类型', '编码', '名称', '变化'], rows: r.changes.slice(0, 14).map(function (c) { return [{ sku: 'SKU', mat: '材料', sup: '供应商' }[c.kind], c.id, c.name, c.moved]; }),
        note: '共 ' + r.changes.length + ' 个对象变化' }) +
      '<div class="actions"><span class="btn primary sm" data-ml="rerun-sel|' + SEL + '|">按当前参数重新运行为新批次</span>' +
      '<span class="ev-note">试运行只比较参数差异；确认与固化在「确认与调整」「固化与版本」中完成</span></div>';
  }
  function runTab() {
    var Z = global.BIZ;
    return '<div class="actions" style="margin-bottom:10px"><span class="btn primary sm" data-ml="run|' + SEL + '|">按正式版本运行所选模型</span>' +
      '<span class="ev-note">运行使用：当前正式模型参数 + 数据截止 2026-12-10 06:35；结果进入「待人工确认」</span></div>' +
      U.table({ head: ['运行时间', '模型 / 范围', '模型版本', '数据范围', '状态', '成功对象', '失败对象', '结果生成情况'],
        rows: Z.runs.slice(0, 10).map(function (r) { return [r.at, r.model, r.version, r.scope, r.status, r.ok, r.fail, r.note]; }),
        note: '运行记录可追溯到模型版本、数据范围与运行时间；<b>正式标签只在固化后生效</b>' });
  }

  /* ============================ 交互 ============================ */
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
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mlop]');
    if (b && U.openProfile) U.openProfile('mat', b.dataset.mlop);
  });
  /* 抽屉内的动作（证据链 / 依据 / 撤销）—— 这些元素不在 #view 内，需要单独的委托 */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ml]'); if (!b) return;
    var db = U.$('#drawerBody');
    if (!db || !db.contains(b)) return;
    var a = b.dataset.ml.split('|'), act = a[0], kind = a[1], arg = a[2];
    if (act === 'ev') { evidence(kind, arg); return; }
    if (act === 'item') { itemDetail(kind, arg); return; }
    if (act === 'undo') { undoAdjust(kind, arg); U.toast('已撤销 ' + arg + ' 的人工调整（模型建议保持不变）'); U.paintView(); return; }
  });
  function after(host, p, tab) {
    tab = tab || 'catalog';
    U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('analytics', { tab: t.dataset.tab }); }; });
    var ks = U.$('#ml-kind', host);
    if (ks) ks.onchange = function () { SEL = ks.value; U.paintView(); };
    var M = global.MODELS;
    var bindCfg = function (id, fn) { var el = U.$(id, host); if (!el) return; el.onchange = el.oninput = function () { fn(parseFloat(el.value)); }; };
    if (tab === 'config') {
      bindCfg('#an-cumA', function (v) { M.setConfig({ cumA: v }); });
      bindCfg('#an-cumB', function (v) { M.setConfig({ cumB: v }); });
      bindCfg('#an-xMax', function (v) { M.setConfig({ xMax: v }); });
      bindCfg('#an-yMax', function (v) { M.setConfig({ yMax: v }); });
      bindCfg('#an-split', function (v) { M.setConfig({ split: v }); });
      U.$$('input[data-w]', host).forEach(function (el) { el.onchange = el.oninput = function () { var o = {}; o[el.dataset.w] = parseFloat(el.value) || 1; M.setConfig({ W_OVERRIDE: o }); }; });
      var rs = U.$('#an-reset', host);
      if (rs) rs.onclick = function () { M.setConfig({ cumA: 80, cumB: 95, xMax: 0.25, yMax: 0.5, split: 50, resetWeights: true }); U.toast('已恢复默认模型参数'); U.paintView(); };
    }
    host.onclick = function (e) {
      var b = e.target.closest('[data-ml]'); if (!b) return;
      var a = b.dataset.ml.split('|'), act = a[0], kind = a[1], arg = a[2], arg3 = a[3];
      if (act === 'item') { itemDetail(kind, arg); return; }
      if (act === 'ev') { evidence(kind, arg); return; }
      if (act === 'cell' || act === 'quad' || act === 'abc') { FILTER[kind] = (FILTER[kind] === arg ? '' : arg); U.paintView(); return; }
      if (act === 'mode') { MODE[kind] = arg; U.paintView(); return; }
      if (act === 'dir') { CROSSDIR = kind; U.paintView(); return; }
      if (act === 'cross') { crossCell(a[1], a[2], a[3]); return; }
      if (act === 'undo') { undoAdjust(kind, arg); U.toast('已撤销 ' + arg + ' 的人工调整（模型建议保持不变）'); U.paintView(); return; }
      if (act === 'confirm') {
        var cf = confirmAll(kind);
        U.toast('已确认 ' + cf.total + ' 个对象（含人工调整 ' + cf.adjustCount + ' 个）→ 可执行「固化正式标签」');
        U.paintView(); return;
      }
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
      if (act === 'freeze') {
        var f = freeze(kind);
        if (f.err) { U.toast(f.err); return; }
        U.toast('已固化为正式标签版本 ' + f.version + '（业务画像与策略模块可读取）'); U.paintView(); return;
      }
      if (act === 'unfreeze') {
        var v = unfreeze(kind);
        if (!v) { U.toast('当前没有已固化的标签版本'); return; }
        U.toast('已撤销固化 ' + v + '（历史记录保留，可追溯）'); U.paintView(); return;
      }
      if (act === 'rerun' || act === 'rerun-sel' || act === 'run' || act === 'runall') {
        var kinds = act === 'runall' ? Object.keys(KINDS) : [kind];
        kinds.forEach(function (kk) {
          run(kk);
          global.BIZ.runs.unshift({ at: now(), model: KINDS[kk].name + '（重新运行）', version: st(kk).batch.version, scope: KINDS[kk].scope,
            status: '成功 · 待人工确认', ok: st(kk).batch.items.length, fail: st(kk).batch.unclassified.length,
            note: '产生新的待确认批次；正式标签未被覆盖' });
        });
        U.toast(kinds.length > 1 ? ('已运行 ' + kinds.length + ' 个模型（产生待确认批次）') : (KINDS[kind].name + ' 已重新运行：产生待确认批次，正式标签未被覆盖'));
        U.paintView(); return;
      }
    };
  }
  /* 覆盖「业务建模 → 分析模型」的注册（model-lab.js 在 views-modeling.js 之后加载 → 后注册者生效） */
  U.register('analytics', {
    title: '分析模型', crumb: 'AI采购与供应链策略平台 · 业务建模 · 分析模型（分布 → 确认 → 固化 → 交叉）',
    tabs: TABS, render: render, after: after
  });
  global.MLAB.view = { render: render, after: after, TABS: TABS, itemDetail: itemDetail, evidence: evidence, cross: cross, crossMatrix: crossMatrix };
})(window);
