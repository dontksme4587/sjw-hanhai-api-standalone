/* ============================================================================
 * v0.2 新增：关系网络（知识图谱收敛式集成视图）
 * 单入口视图：以某对象为中心 → 一跳/二跳关系 → 节点/关系详情 → 图谱问答 → 路径高亮 → 专注模式
 * ⚠ 未新增任何导航层级；本视图作为三类画像内部的「关系网络」标签页使用。
 * ⚠ 说明：本轮提示词提到的 SmartKG-lite 页面/代码未随附件提供，仓库内也检索不到（SmartKG / smartkg 0 命中），
 *    因此这里按提示词列出的能力清单（中心节点、节点/连线详情、布局切换、节点定位、图谱问答、对象搜索、
 *    路径高亮、专注模式）真实实现了一套收敛式关系网络视图；后续若提供 SmartKG-lite，可将其画布组件替换到
 *    GRAPH.canvas() 这一层（数据仍取 window.MOCK 的图谱接口）。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK;
  var TYPE_COLOR = { '供应商实体': '#e8f0ff', '材料实体': '#ffffff', '产品实体': '#ffffff', '采购实体': '#f3f7f5', '生产实体': '#f2f7f2', '业务结构实体': '#f6f7fb', '策略实体': '#f5f2ff', '风险实体': '#fdf2f2', '组织实体': '#f7f8fb' };
  var SRC_STYLE = { '主数据关系': '#2f63e0', '交易形成关系': '#12a37a', '规则推导关系': '#7b879c', 'AI推测关系': '#d97706' };
  var S = { center: null, history: [], layout: 'ring', hop: 1, panel: 'off', sel: null, qa: null, hl: { nodes: [], edges: [] }, kw: '', focus: false };

  /* ---------- 数据访问 ---------- */
  /* v0.10：图谱里新增「共建策略节点」（SA:SA-xxxx），下列取数函数统一兼容 */
  function saNode(id) {
    if (String(id).indexOf('SA:') !== 0) return null;
    var E = global.ENG; if (!E || !E.strategyNodes) return null;
    return E.strategyNodes().filter(function (n) { return n.id === id; })[0] || null;
  }
  function saEdgesOf(id) {
    var E = global.ENG; if (!E || !E.strategyEdges) return [];
    return E.strategyEdges().filter(function (e) { return e.from === id || e.to === id; });
  }
  function nodeType(id) { var s = saNode(id); return s ? s.type : B.getNode(id).type; }
  function fam(id) { return nodeType(id).split(' ')[0]; }
  function nodeLabel(id) { var s = saNode(id); if (s) return s.label || id; var n = B.getNode(id); return (n && n.label) || id; }
  function edgesOf(id) { return B.GRAPH.edges.concat(saEdgesOf(id)).filter(function (e) { return e.from === id || e.to === id; }); }
  function other(e, id) { return e.from === id ? e.to : e.from; }
  function buildSet(center, hop) {
    var nodes = {}, edges = [], q = [center];
    nodes[center] = 0;
    for (var d = 0; d < hop; d++) {
      var next = [];
      Object.keys(nodes).forEach(function (id) {
        if (nodes[id] !== d) return;
        edgesOf(id).forEach(function (e) {
          var o = other(e, id);
          if (!nodes.hasOwnProperty(o)) { nodes[o] = d + 1; next.push(o); }
        });
      });
      if (!next.length) break;
    }
    var ids = Object.keys(nodes);
    var pool = B.GRAPH.edges.concat((global.ENG && global.ENG.strategyEdges) ? global.ENG.strategyEdges() : []);
    edges = pool.filter(function (e) { return nodes.hasOwnProperty(e.from) && nodes.hasOwnProperty(e.to); });
    return { nodes: nodes, ids: ids, edges: edges };
  }
  function searchObjects(kw) {
    kw = (kw || '').trim().toUpperCase();
    if (!kw) return [];
    var out = [];
    B.MATERIALS.forEach(function (m) { if ((m.code + m.name).toUpperCase().indexOf(kw) >= 0) out.push({ id: m.code, kind: 'mat', name: m.name, sub: m.cat }); });
    B.SKUS.forEach(function (s) { if ((s.code + s.name + s.series).toUpperCase().indexOf(kw) >= 0) out.push({ id: s.code, kind: 'sku', name: s.name, sub: s.line }); });
    B.SUPPLIERS.forEach(function (s) { if ((s.code + s.name).toUpperCase().indexOf(kw) >= 0) out.push({ id: s.code, kind: 'sup', name: s.name, sub: s.type }); });
    B.FACTORIES.forEach(function (f) { if ((f.code + f.name).toUpperCase().indexOf(kw) >= 0) out.push({ id: f.code, kind: 'fac', name: f.name, sub: f.type }); });
    return out.slice(0, 12);
  }

  /* ---------- 布局 ---------- */
  function layoutPos(set, w, h) {
    var pos = {}, cx = w / 2, cy = h / 2;
    pos[S.center] = [cx, cy];
    var others = set.ids.filter(function (id) { return id !== S.center; });
    if (S.layout === 'type') {                       // 按实体族聚类
      var groups = {};
      others.forEach(function (id) { (groups[fam(id)] = groups[fam(id)] || []).push(id); });
      var keys = Object.keys(groups), R = Math.min(w, h) * 0.36;
      keys.forEach(function (k, gi) {
        var ga = (gi / keys.length) * Math.PI * 2 - Math.PI / 2;
        groups[k].forEach(function (id, i) {
          var a = ga + ((i / groups[k].length) * Math.PI * 2) / Math.max(1, keys.length) * 0.9 + 0.2;
          var rr = R * (0.75 + 0.25 * ((i % 3) / 3));
          pos[id] = [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
        });
      });
    } else if (S.layout === 'layer') {               // 分层：一跳内环、二跳外环
      [1, 2].forEach(function (d) {
        var ring = others.filter(function (id) { return set.nodes[id] === d; });
        if (!ring.length) return;
        var rr = d === 1 ? Math.min(w, h) * 0.30 : Math.min(w, h) * 0.45;
        ring.forEach(function (id, i) {
          var a = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
          pos[id] = [cx + Math.cos(a) * rr * 1.25, cy + Math.sin(a) * rr];
        });
      });
    } else {                                          // 环形
      others.forEach(function (id, i) {
        var a = (i / others.length) * Math.PI * 2 - Math.PI / 2;
        pos[id] = [cx + Math.cos(a) * w * 0.40, cy + Math.sin(a) * h * 0.38];
      });
    }
    return pos;
  }

  /* ---------- 画布 ---------- */
  function canvas(w, h) {
    var set = buildSet(S.center, S.hop), pos = layoutPos(set, w, h);
    S.lastSet = set; S.lastPos = pos;
    var deg = {};
    set.edges.forEach(function (e) { deg[e.from] = (deg[e.from] || 0) + 1; deg[e.to] = (deg[e.to] || 0) + 1; });
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="kg-canvas">';
    /* 连线（同一对节点可能有多条关系，做轻微偏移） */
    var pairSeen = {};
    set.edges.forEach(function (e, i) {
      var a = pos[e.from], b = pos[e.to]; if (!a || !b) return;
      var key = [e.from, e.to].sort().join('|');
      var k = pairSeen[key] = (pairSeen[key] || 0) + 1;
      var off = (k - 1) * 12;
      var mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.10 + off, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.10 - off;
      var hi = S.hl.edges.indexOf(i) >= 0, conf = e.status.indexOf('AI') >= 0 || e.status === '待确认';
      svg += '<path class="kg-edge" data-edge="' + i + '" d="M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + '"' +
        ' stroke="' + (SRC_STYLE[e.srcType] || '#7b879c') + '" stroke-width="' + (hi ? 3 : 1.4) + '"' + (conf ? ' stroke-dasharray="5 4"' : '') + (hi ? '' : ' opacity="' + (S.sel && S.sel.edge === i ? '1' : '.62') + '"') + '/>';
    });
    set.ids.forEach(function (id) {
      var p = pos[id]; if (!p) return;
      var core = id === S.center, r = core ? 24 : Math.min(20, 11 + (deg[id] || 1) * 0.8);
      var hi = S.hl.nodes.indexOf(id) >= 0, sel = S.sel && S.sel.node === id;
      svg += '<g class="kg-node' + (core ? ' core' : '') + (sel ? ' sel' : '') + '" data-node="' + U.esc(id) + '" transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')">' +
        (hi ? '<circle r="' + (r + 7) + '" fill="none" stroke="#d97706" stroke-width="2.5" opacity=".9"/>' : '') +
        '<circle r="' + r + '" fill="' + (TYPE_COLOR[fam(id)] || '#fff') + '" stroke="' + (core ? '#2563eb' : 'rgba(24,40,72,.22)') + '" stroke-width="' + (core ? 2.4 : 1.2) + '"/>' +
        '<text y="' + (r + 13) + '" text-anchor="middle" style="font-size:12px;' + (core ? 'font-weight:700' : '') + '">' + U.esc(id) + '</text></g>';
    });
    svg += '</svg>';
    return svg;
  }

  function panelHtml() {
    if (S.panel === 'off') return '';
    var h = '<aside class="kg-panel">';
    if (S.panel === 'node' && S.sel && S.sel.node) h += nodePanel(S.sel.node);
    else if (S.panel === 'edge' && S.sel && S.sel.edge !== null && S.lastSet && S.lastSet.edges[S.sel.edge]) h += edgePanel(S.sel.edge);
    else if (S.panel === 'qa') h += qaPanel();
    else h += '<div class="kg-empty">辅助面板<br><span class="ev-note">点击节点看对象详情 · 点击连线看关系详情 · 或在下方提问</span></div>';
    h += '<div class="kg-panel-foot"><input id="kg-ask" placeholder="图谱问答：例如「S07 产能下降会影响哪些材料和 SKU？」"><span class="btn sm primary" id="kg-ask-go">提问</span></div></aside>';
    return h;
  }
  function kvMini(list) { return '<div class="kg-kv">' + list.map(function (k) { return '<div><span class="ob-k">' + U.esc(k[0]) + '</span><b>' + U.esc(k[1]) + '</b></div>'; }).join('') + '</div>'; }
  function relRows(id, limit) {
    var rel = B.neighbors(id).slice(0, limit || 8);
    return U.table({ head: ['关系', '对象', '来源类型', '状态'], rows: rel.map(function (r) {
      return [r.rel, r.other + ' ' + nodeLabel(r.other), r.srcType, r.status];
    }), cls: 'compact', note: '共 ' + B.neighbors(id).length + ' 条直接关系' });
  }
  function nodePanel(id) {
    var sa = saNode(id);
    var t = nodeType(id), meta = (sa ? sa.meta : (B.getNode(id) || {}).meta) || {}, body = '';
    if (sa) {
      var sae = saEdgesOf(id);
      body = kvMini([['类型', '共建策略（策略资产）'], ['版本 / 状态', meta.version + ' / ' + meta.status], ['验证状态', meta.verify], ['业务域', meta.domains || '—'], ['生效范围', meta.objects + ' 个物料对象'], ['来源', meta.src]]) +
        '<div class="tbl-cap">策略 → 适用物料 关系 ' + sae.length + ' 条（策略停用后标记已失效）</div>' +
        '<div class="actions" style="margin-top:8px"><span class="btn primary sm" data-sanode="' + U.esc(String(id).slice(3)) + '">打开策略资产详情</span></div>';
    }
    else if (B.MAT_MAP[id]) { var m = B.MAT_MAP[id], g = B.gapOf(id, 8), c = B.invCost(id);
      body = kvMini([['类型', '材料 · ' + m.cat], ['Kraljic', m.kraljic], ['来源', m.single ? '单源 ' + m.suppliers.join('/') : '多源 ' + m.suppliers.join('/')], ['LT / MOQ', m.ltTotal + ' 天 / ' + m.moq], ['可用 / 8周缺口', U.num(c.avail) + ' / ' + (g.gap > 0 ? U.num(g.gap) + ' ' + m.unit : '无缺口')], ['库存判定', c.judge]]); }
    else if (B.SKU_MAP[id]) { var s = B.SKU_MAP[id]; body = kvMini([['类型', 'SKU · ' + s.line], ['阶段 / 生命周期', s.stage + ' / ' + s.lifecycle], ['年需求', U.num(s.annual) + ' 台'], ['代工厂', s.oem], ['BOM', B.BOM_MAP[id].status === 'missing' ? '缺 BOM' : B.BOM_MAP[id].version]]); }
    else if (B.SUP_MAP[id]) { var sp = B.SUP_MAP[id], st = B.supStats(id); body = kvMini([['类型', sp.type], ['地区 / 结算', sp.region + ' / ' + sp.terms], ['月产能', sp.capacity === null ? '未报备' : U.num(sp.capacity)], ['交付及时率', st.onTimeRate === null ? '暂无数据' : st.onTimeRate + '%'], ['风险等级', sp.riskLevel]]); }
    else if (id.indexOf('BOM:') === 0) { var b = B.BOM_MAP[id.slice(4)]; body = kvMini([['类型', 'BOM 结构'], ['版本 / 状态', (b.version || '未建立') + ' / ' + b.status], ['组件数', (b.comps || []).length]]); }
    else if (id.indexOf('PO:') === 0) { var p = B.POS.filter(function (x) { return 'PO:' + x.po === id; })[0]; if (p) body = kvMini([['类型', '采购订单'], ['料号 / 数量', p.item + ' / ' + U.num(p.qty)], ['金额', U.money(p.amount) + ' 元'], ['状态 / 逾期', p.status + ' / ' + (p.lateDays > 0 ? p.lateDays + ' 天' : '无')]]); }
    else if (id.indexOf('WO:') === 0) { var w = B.WOS.filter(function (x) { return 'WO:' + x.wo === id; })[0]; if (w) body = kvMini([['类型', '委外订单'], ['SKU / 代工厂', w.sku + ' / ' + w.oem], ['齐套率 / 损耗', w.kitting + '% / ' + w.lossRate + '%'], ['状态', w.status]]); }
    else if (id.indexOf('ST:') === 0) { var so = B.STRATEGIES.filter(function (x) { return 'ST:' + x.id === id; })[0]; if (so) body = kvMini([['类型', '正式策略'], ['类别 / 版本', so.type + ' / ' + so.version], ['状态', so.status], ['适用范围', so.scope]]); }
    else if (id.indexOf('RK:') === 0) { var rk = B.RISKS.filter(function (x) { return 'RK:' + x.id === id; })[0]; if (rk) body = kvMini([['类型', '风险事件（AI 推测）'], ['级别 / 状态', rk.level + ' / ' + rk.status], ['影响对象', rk.object]]); }
    else if (B.FACTORIES.filter(function (f) { return f.code === id; })[0]) { var f = B.FACTORIES.filter(function (x) { return x.code === id; })[0], inv = B.INVENTORY.filter(function (x) { return x.factory === id; }); body = kvMini([['类型', f.type], ['城市', f.city], ['本地库存记录', inv.length + ' 条']]); }
    else body = kvMini([['类型', t], ['属性', JSON.stringify(meta)]]);
    var isProfileObj = !!(B.MAT_MAP[id] || B.SKU_MAP[id] || B.SUP_MAP[id]);
    return '<div class="kg-panel-head"><b>' + U.esc(id + ' ' + nodeLabel(id)) + '</b><span class="tag b">' + U.esc(t) + '</span></div>' + body +
      '<div class="actions">' + (id !== S.center ? '<span class="btn sm primary" id="kg-center">设为中心</span>' : '<span class="btn sm ghost" id="kg-center" disabled>当前中心</span>') +
      (isProfileObj ? '<span class="btn sm ghost" id="kg-profile">打开完整画像</span>' : '') +
      '<span class="btn sm ghost" id="kg-expand2">切换二跳</span></div>' + relRows(id, 8);
  }
  function edgePanel(i) {
    var e = S.lastSet.edges[i];
    return '<div class="kg-panel-head"><b>关系详情</b><span class="tag ' + (e.srcType === 'AI推测关系' ? 'bad' : (e.srcType === '交易形成关系' ? 'ok' : 'b')) + '">' + U.esc(e.srcType) + '</span></div>' +
      U.table({ head: ['项', '内容'], rows: [
        ['关系类型', e.rel], ['起点', e.from + ' ' + nodeLabel(e.from)], ['终点', e.to + ' ' + nodeLabel(e.to)],
        ['适用范围', e.scope === '全局' ? '全局（不限工厂）' : '工厂 / 仓：' + e.scope], ['有效期', e.validFrom + ' → ' + (e.validTo || '长期有效')],
        ['关系状态', e.status], ['数据来源', e.src], ['最近更新时间', e.updatedAt], ['业务依据', e.basis]], cls: 'compact' }) +
      (e.srcType === 'AI推测关系' ? '<div class="tip">该关系为 AI 推测（经营状态识别），状态为「待确认」，不得与已确认的业务事实混用。</div>' : '') +
      '<div class="actions"><span class="btn sm ghost" id="kg-edge-ev">查看关系证据链</span><span class="btn sm ghost" id="kg-edge-swap">跳到 ' + U.esc(e.from) + '</span><span class="btn sm ghost" id="kg-edge-swap2">跳到 ' + U.esc(e.to) + '</span></div>';
  }
  /* ---------- 图谱问答（规则式；结论 + 路径 + 涉及对象 + 证据链） ---------- */
  function qaPanel() {
    var q = S.qa, h = '<div class="kg-panel-head"><b>图谱问答</b><span class="tag b">规则式</span></div>';
    if (!q) return h + '<div class="kg-empty">可以这样问：<br>· 某供应商产能下降会影响哪些材料和 SKU？<br>· 某材料有哪些替代料？替代后影响哪些产品？<br>· 哪些 SKU 依赖同一个供应商？<br>· 某关键材料供应中断，会沿哪些关系影响成品供应？</div>';
    h += '<div class="qa-q">' + U.esc(q.q) + '</div>';
    q.conclusions.forEach(function (c, i) {
      h += '<div class="concl"><div class="c-tag">' + U.esc(c.tag) + ' ' + U.trustTag(c.trust) + '</div><div class="c-text">' + U.esc(c.text) + '</div>' +
        '<span class="ev-btn" data-qaev="' + i + '">查看证据链</span></div>';
    });
    if (q.paths.length) h += '<div class="mini-h">关系路径（已在画布高亮）</div><ul>' + q.paths.map(function (p) { return '<li>' + U.esc(p) + '</li>'; }).join('') + '</ul>';
    if (q.objects.length) h += '<div class="mini-h">涉及业务对象</div>' + U.table({ head: ['对象', '名称', '类型', '分类'], rows: q.objects.map(function (o) { return [o.id, o.name, o.type, o.cls]; }), cls: 'compact' });
    h += '<div class="actions"><span class="btn sm ghost" id="kg-hl-clear">清除高亮</span><span class="btn sm ghost" id="kg-qa-reset">换个问题</span></div>';
    return h;
  }
  function matCls(id) {
    var f = global.MODELS ? global.MODELS.of('mat', id) : null;
    return f ? (f.nine + ' / ' + f.kraljic.quad) : '—';
  }
  function skuCls(id) {
    var f = global.MODELS ? global.MODELS.of('sku', id) : null;
    return f ? (f.nine + ' / ' + f.kraljic.quad) : '—';
  }
  function supCls(id) {
    var f = global.MODELS ? global.MODELS.of('sup', id) : null;
    return f ? (f.abc.abc + ' 类 / ' + f.kraljic.quad) : '—';
  }
  function findSup(text) {
    var m = text.toUpperCase().match(/S\d\d/);
    if (m) { var s = B.SUP_MAP[m[0]]; if (s) return m[0]; }
    var hit = B.SUPPLIERS.filter(function (x) { return text.indexOf(x.name.slice(0, 2)) >= 0 || text.indexOf(x.name) >= 0; })[0];
    return hit ? hit.code : null;
  }
  function findMat(text) {
    var m = text.toUpperCase().match(/M0\d\d/);
    if (m && B.MAT_MAP[m[0]]) return m[0];
    var hit = B.MATERIALS.filter(function (x) { return x.name && text.indexOf(x.name.slice(0, 4)) >= 0; })[0];
    return hit ? hit.code : null;
  }
  function skusUsingMat(matCode) { return B.SKUS.filter(function (s) { return B.bomQty(s.code, matCode) > 0; }); }
  function ask(text) {
    var t = (text || '').trim(), q = { q: t, conclusions: [], paths: [], objects: [], ev: [], hl: { nodes: [], edges: [] } };
    /* 先识别提问中的主对象：若不在当前画布，则自动以它为中心展开（保证路径与高亮可见） */
    var focus = null;
    if (/供应商|产能|中断|风险|共同|同一|集中/.test(t)) focus = findSup(t);
    if (!focus && /替代|材料|缺料|停产|料号/.test(t)) focus = findMat(t);
    if (focus && B.getNode(focus) && focus !== S.center) {
      S.history.push(S.center); S.center = focus; S.sel = null;
      S.hop = Math.max(S.hop, 3);            // 供应商→材料→BOM→SKU 需要三跳才能把 SKU 显示出来
      S.lastSet = buildSet(S.center, S.hop);
      if (S.lastSet.ids.length > 220) { S.hop = 2; S.lastSet = buildSet(S.center, S.hop); }
    } else if (focus) {
      S.hop = Math.max(S.hop, 2); S.lastSet = buildSet(S.center, S.hop);
    }
    var push = function (nodes, edges, path) {
      nodes.forEach(function (n) { if (q.hl.nodes.indexOf(n) < 0) q.hl.nodes.push(n); });
      edges.forEach(function (e) { if (q.hl.edges.indexOf(e) < 0) q.hl.edges.push(e); });
      if (path) q.paths.push(path);
    };
    var edgeIdx = function (a, b, relHint) {
      return S.lastSet.edges.map(function (e, i) { return { e: e, i: i }; }).filter(function (x) {
        var pair = (x.e.from === a && x.e.to === b) || (x.e.from === b && x.e.to === a);
        return pair && (!relHint || x.e.rel.indexOf(relHint) >= 0);
      }).map(function (x) { return x.i; });
    };
    /* ① 供应商供应风险影响 */
    if (/供应商|产能|中断|风险/.test(t) && findSup(t)) {
      var sup = findSup(t), st = B.supStats(sup);
      var matEdges = S.lastSet.edges.map(function (e, i) { return { e: e, i: i }; }).filter(function (x) { return x.e.from === sup && B.MAT_MAP[x.e.to]; });
      var mats = matEdges.map(function (x) { return x.e.to; });
      var skuSet = {}, gapMats = [];
      mats.forEach(function (mc) { var g = B.gapOf(mc, 8); skusUsingMat(mc).forEach(function (s) { skuSet[s.code] = s; }); if (g.gap > 0) gapMats.push(mc); });
      q.conclusions.push({ tag: '结论1 · 影响范围', trust: st.onTimeRate === null || B.SUP_MAP[sup].capacity === null ? '降级' : '正常',
        text: '沿图谱关系，' + sup + ' ' + B.SUP_MAP[sup].name + ' 直接供应 ' + mats.length + ' 项材料，关联 ' + Object.keys(skuSet).length + ' 款 SKU；其中 ' + gapMats.length + ' 项材料在现有库存与在途下仍有缺口。',
        ev: B.EV.EV('知识图谱关系 + 库存/在途/台账（演示）', ['供应商 ' + sup + '：' + mats.join('/'), '关联 SKU ' + Object.keys(skuSet).join('/'), '交付及时率 ' + (st.onTimeRate === null ? '暂无数据' : st.onTimeRate + '%') + '，产能 ' + (B.SUP_MAP[sup].capacity === null ? '未报备' : B.SUP_MAP[sup].capacity)],
          '中心对象 ' + S.center, '先沿图谱取供应商→材料→BOM→SKU 的关系路径，再用库存/在途/台账做确定性影响计算（图谱只证明关系，不直接判风险）', '逐跳展开并逐项计算缺口', '路径中的每个节点均可在画像中找到') });
      mats.forEach(function (mc) { push([mc], edgeIdx(sup, mc, '供应'), sup + ' → ' + mc + ' ' + B.MAT_MAP[mc].name + '（供应关系）'); });
      Object.keys(skuSet).forEach(function (sk) { var bom = 'BOM:' + sk; push([sk, bom], edgeIdx(bom, mats[0]), sk + ' ← BOM ← ' + mats.filter(function (mc) { return B.bomQty(sk, mc) > 0; }).join('/') + '（使用 BOM）'); });
      q.objects = mats.slice(0, 8).map(function (mc) { return { id: mc, name: B.MAT_MAP[mc].name, type: '材料', cls: matCls(mc) }; })
        .concat(Object.keys(skuSet).slice(0, 6).map(function (sk) { return { id: sk, name: B.SKU_MAP[sk].name, type: 'SKU', cls: skuCls(sk) }; }));
      push([sup], [], null);
    /* ② 替代料 */
    } else if (/替代/.test(t) && findMat(t)) {
      var mc2 = findMat(t), alts = B.altOf(mc2), used = skusUsingMat(mc2);
      q.conclusions.push({ tag: '结论1 · 替代料', trust: alts.length ? (alts.some(function (a) { return a.status === '已认证'; }) ? '正常' : '待确认') : '数据缺口',
        text: mc2 + ' ' + B.MAT_MAP[mc2].name + ' 共 ' + alts.length + ' 条替代关系：' + (alts.length ? alts.map(function (a) { return a.sub + '（' + a.status + '）'; }).join('、') : '暂无替代料'),
        ev: B.EV.EV('替代料主数据 + 质量认证记录（演示）', alts.map(function (a) { return a.main + '→' + a.sub + '：' + a.status + '（' + a.certBy + '）'; }), '材料 ' + mc2, '仅「已认证」且适用 SKU / 工厂明确时才可切换', '先查认证状态，再看价差与切换成本', '与材料画像 F 段一致') });
      q.conclusions.push({ tag: '结论2 · 影响产品', trust: '正常', text: '使用该材料的 SKU 共 ' + used.length + ' 款：' + used.slice(0, 6).map(function (s) { return s.code; }).join('/') + (used.length > 6 ? ' 等' : '') + '（切换需评估认证与试产成本）',
        ev: B.EV.EV('BOM 关系（演示）', used.map(function (s) { return s.code + ' 单台用量 ' + B.bomQty(s.code, mc2); }), '材料 ' + mc2, '按 BOM 关系反查使用方', '沿图谱 BOM 关系反查', '与 SKU 画像 B 段一致') });
      push([mc2].concat(alts.map(function (a) { return a.sub; })), alts.map(function (a) { return edgeIdx(mc2, a.sub, '替代')[0]; }).filter(function (x) { return x !== undefined; }));
      push(used.map(function (s) { return s.code; }), used.map(function (s) { return edgeIdx('BOM:' + s.code, mc2, '包含组件')[0]; }).filter(function (x) { return x !== undefined; }));
      used.forEach(function (s) { q.paths.push(mc2 + ' → BOM:' + s.code + ' → ' + s.code + ' ' + s.name); });
      q.objects = alts.map(function (a) { return { id: a.sub, name: a.subName, type: '替代料', cls: matCls(a.sub) }; });
    /* ③ 共同供应商 */
    } else if (/同一|共同|集中在|共同供应商/.test(t)) {
      var bySup = {};
      S.lastSet.edges.forEach(function (e, i) { if (B.MAT_MAP[e.to] && B.SUP_MAP[e.from]) { (bySup[e.from] = bySup[e.from] || []).push({ mat: e.to, i: i }); } });
      var multi = Object.keys(bySup).map(function (k) { return { sup: k, mats: bySup[k] }; }).filter(function (x) { return x.mats.length >= 2; }).sort(function (a, b) { return b.mats.length - a.mats.length; });
      if (multi.length) {
        var top = multi[0];
        q.conclusions.push({ tag: '结论1 · 供应集中', trust: '正常', text: '供应商 ' + top.sup + ' ' + B.SUP_MAP[top.sup].name + ' 同时供应 ' + top.mats.length + ' 项材料（' + top.mats.map(function (x) { return x.mat; }).join('/') + '），是本对象关系网中集中度最高的一家。',
          ev: B.EV.EV('采购台账 / 采购合同（演示）', top.mats.map(function (x) { return top.sup + ' → ' + x.mat + ' ' + B.MAT_MAP[x.mat].name; }), '中心对象 ' + S.center, '同一供应商供应多项材料即构成集中风险；是否构成实际风险需结合份额与库存计算', '按供应商聚合材料关系', '与供应商画像一致') });
        top.mats.forEach(function (x) { push([x.mat], [x.i], S.center + ' 关系网：' + top.sup + ' → ' + x.mat); });
        q.objects = top.mats.map(function (x) { return { id: x.mat, name: B.MAT_MAP[x.mat].name, type: '材料', cls: matCls(x.mat) }; });
      } else q.conclusions.push({ tag: '结论1 · 依据不足', trust: '数据缺口', text: '当前关系网中未发现「同时供应 ≥2 项材料」的供应商，无法得出集中结论。', ev: null });
    /* ④ 材料中断影响成品 */
    } else if (/中断|缺料|停产/.test(t) && findMat(t)) {
      var mc3 = findMat(t), used3 = skusUsingMat(mc3), g3 = B.gapOf(mc3, 8), oems = {};
      used3.forEach(function (s) { oems[s.oem] = 1; });
      q.conclusions.push({ tag: '结论1 · 成品影响', trust: '正常', text: mc3 + ' 供应中断将影响 ' + used3.length + ' 款 SKU（' + used3.slice(0, 6).map(function (s) { return s.code; }).join('/') + (used3.length > 6 ? ' 等' : '') + '）与 ' + Object.keys(oems).length + ' 个代工厂；当前 8 周缺口 ' + (g3.gap > 0 ? U.num(g3.gap) + ' ' + B.MAT_MAP[mc3].unit : '无（现有供应可覆盖）'),
        ev: B.EV.matSupply(mc3, 8) });
      used3.forEach(function (s) { push([s.code], edgeIdx('BOM:' + s.code, mc3, '包含组件'), mc3 + ' → BOM:' + s.code + ' → ' + s.code + ' → 代工厂 ' + s.oem); });
      Object.keys(oems).forEach(function (f) { push([f], [], null); });
      q.objects = used3.slice(0, 8).map(function (s) { return { id: s.code, name: s.name, type: 'SKU', cls: skuCls(s.code) }; });
    } else {
      q.conclusions.push({ tag: '结论1 · 依据不足', trust: '数据缺口', text: '未能从提问中识别到明确的业务对象或影响类型（可指明供应商编码 / 材料料号，或问「替代料」「共同供应商」「材料中断影响」）。按设计不臆测结论。', ev: B.EV.EV('意图解析（演示）', '原始提问：' + t, '—', '需要对象类型 + 对象编号 + 影响类型', '未满足必要条件时停止分析', '本次未产生业务结论') });
    }
    q.conclusions.forEach(function (c) { if (c.ev) q.ev.push(c.ev); });
    S.hl = q.hl; S.qa = q; S.panel = 'qa';
    return q;
  }

  /* ---------- 渲染与绑定 ---------- */
  var UID = 0;
  function render(w, h) {
    w = w || 980; h = h || 520;
    var set = buildSet(S.center, S.hop);
    var results = S.kw ? searchObjects(S.kw) : [];
    var html = '<div class="kg-wrap">' +
      '<div class="kg-tools">' +
      '<div class="kg-search"><input id="kg-kw" placeholder="全局对象搜索：编码或名称（SKU / 材料 / 供应商 / 工厂）" value="' + U.esc(S.kw) + '">' +
      (results.length ? '<div class="kg-results">' + results.map(function (r) { return '<span class="kg-res" data-go="' + U.esc(r.id) + '">' + U.esc(r.id + ' ' + r.name) + '<i>' + U.esc(r.sub) + '</i></span>'; }).join('') + '</div>' : '') + '</div>' +
      '<select id="kg-layout"><option value="ring"' + (S.layout === 'ring' ? ' selected' : '') + '>环形布局</option><option value="layer"' + (S.layout === 'layer' ? ' selected' : '') + '>分层布局（中心→一跳→二跳）</option><option value="type"' + (S.layout === 'type' ? ' selected' : '') + '>按实体族聚类</option></select>' +
      '<span class="btn sm ghost" id="kg-hop">' + (S.hop === 1 ? '展开二跳' : (S.hop === 2 ? '展开三跳' : '收起到一跳')) + '</span>' +
      '<span class="btn sm' + (S.history.length ? ' ghost' : ' ghost') + '" id="kg-back"' + (S.history.length ? '' : ' disabled') + '>← 返回上一个中心</span>' +
      '<span class="btn sm ghost" id="kg-panel-toggle">' + (S.panel === 'off' ? '展开辅助面板' : '收起辅助面板') + '</span>' +
      '<span class="btn sm primary" id="kg-focus">' + (S.focus ? '退出专注模式' : '专注模式') + '</span>' +
      '<span class="btn sm ghost" id="kg-reset">回到画像对象</span>' +
      '</div>' +
      '<div class="kg-body' + (S.panel === 'off' ? ' no-panel' : '') + '">' +
      '<div class="kg-stage">' + canvas(w, h) +
      '<div class="kg-legend"><span><i style="background:' + SRC_STYLE['主数据关系'] + '"></i>主数据关系</span><span><i style="background:' + SRC_STYLE['交易形成关系'] + '"></i>交易形成关系</span><span><i style="background:' + SRC_STYLE['规则推导关系'] + '"></i>规则推导关系</span><span><i style="background:' + SRC_STYLE['AI推测关系'] + '"></i>AI 推测（待确认）</span><span>中心：' + U.esc(S.center) + '｜节点 ' + set.ids.length + ' · 关系 ' + set.edges.length + '</span></div>' +
      '</div>' + panelHtml() + '</div></div>';
    return html;
  }
  function paint(host, w, h) {
    if (!host) return;
    host.innerHTML = render(w, h);
    if (!host.dataset.kgBound) {
      host.dataset.kgBound = '1';
      host.addEventListener('click', function (e) { onClick(host, e); });
      host.addEventListener('input', function (e) {
        if (e.target.id !== 'kg-kw') return;
        S.kw = e.target.value;
        var wrap = host.querySelector('.kg-search'), box = host.querySelector('.kg-results');
        if (!box && wrap) { wrap.insertAdjacentHTML('beforeend', '<div class="kg-results"></div>'); box = host.querySelector('.kg-results'); }
        if (box) box.innerHTML = searchObjects(S.kw).map(function (r) {
          return '<span class="kg-res" data-go="' + U.esc(r.id) + '">' + U.esc(r.id + ' ' + r.name) + '<i>' + U.esc(r.sub) + '</i></span>';
        }).join('');
      });
      host.addEventListener('change', function (e) { if (e.target.id === 'kg-layout') { S.layout = e.target.value; paint(host); } });
      host.addEventListener('keydown', function (e) {
        if (e.target.id === 'kg-kw' && e.key === 'Enter') { var res = searchObjects(S.kw); if (res.length) goto(host, res[0].id); }
        if (e.target.id === 'kg-ask' && e.key === 'Enter') { ask(e.target.value); paint(host); }
      });
    }
  }
  function goto(host, id) { S.history.push(S.center); S.center = id; S.sel = null; S.qa = null; S.hl = { nodes: [], edges: [] }; if (S.panel === 'edge') S.panel = 'off'; paint(host); }
  function onClick(host, e) {
    var n = e.target.closest('.kg-node');
    if (n) { S.sel = { node: n.dataset.node }; S.panel = 'node'; paint(host); return; }
    var ed = e.target.closest('.kg-edge');
    if (ed) { S.sel = { edge: +ed.dataset.edge }; S.panel = 'edge'; paint(host); return; }
    var res = e.target.closest('[data-go]');
    if (res) { goto(host, res.dataset.go); return; }
    var b = e.target.closest('#kg-center,#kg-profile,#kg-expand2,#kg-back,#kg-hop,#kg-panel-toggle,#kg-focus,#kg-reset,#kg-ask-go,#kg-hl-clear,#kg-qa-reset,#kg-edge-ev,#kg-edge-swap,#kg-edge-swap2');
    if (!b) return;
    var id = b.id;
    if (id === 'kg-center' && S.sel && S.sel.node) return goto(host, S.sel.node);
    if (id === 'kg-profile' && S.sel && S.sel.node) { if (U.openProfile) { var k = B.MAT_MAP[S.sel.node] ? 'mat' : (B.SKU_MAP[S.sel.node] ? 'sku' : 'sup'); U.openProfile(k, S.sel.node); } return; }
    if (id === 'kg-expand2') { S.hop = S.hop === 1 ? 2 : 1; paint(host); return; }
    if (id === 'kg-back') { if (S.history.length) { S.center = S.history.pop(); S.sel = null; S.qa = null; S.hl = { nodes: [], edges: [] }; paint(host); } return; }
    if (id === 'kg-hop') { S.hop = S.hop >= 3 ? 1 : S.hop + 1; paint(host); return; }
    if (id === 'kg-panel-toggle') { S.panel = S.panel === 'off' ? (S.sel ? (S.sel.edge !== undefined && S.sel.edge !== null ? 'edge' : 'node') : 'qa') : 'off'; paint(host); return; }
    if (id === 'kg-focus') { S.focus = !S.focus; var dr = U.$('#drawer'); if (dr) dr.classList.toggle('drawer-full', S.focus); paint(host, S.focus ? Math.max(1100, window.innerWidth - 120) : 980, S.focus ? Math.max(560, window.innerHeight - 260) : 520); return; }
    if (id === 'kg-reset') { S.center = S.rootCenter || S.center; S.history = []; S.sel = null; S.qa = null; S.hl = { nodes: [], edges: [] }; paint(host); return; }
    if (id === 'kg-ask-go') { var inp = host.querySelector('#kg-ask'); ask(inp ? inp.value : ''); paint(host); return; }
    if (id === 'kg-hl-clear' || id === 'kg-qa-reset') { S.hl = { nodes: [], edges: [] }; if (id === 'kg-qa-reset') { S.qa = null; } paint(host); return; }
    if (id === 'kg-edge-ev') { var ei = S.sel.edge, e2 = S.lastSet.edges[ei]; U.showEvidence('关系证据链 · ' + e2.from + ' → ' + e2.to, B.EV.EV('业务关系数据（演示）', ['关系：' + e2.rel + '（' + e2.from + ' → ' + e2.to + '）', '来源类型：' + e2.srcType + '｜状态：' + e2.status + '｜适用范围：' + e2.scope, '有效期 ' + e2.validFrom + ' → ' + (e2.validTo || '长期') + '｜更新 ' + e2.updatedAt], '关系 ' + e2.from + '→' + e2.to, '关系由业务数据/规则/AI 识别形成，四类来源分别标注；AI 推测关系标记「待确认」', '先取关系来源与时效，再回到业务数据核对', '该关系在对象画像与图谱中一致'), e2.status === '有效' ? '正常' : '待确认', e2.srcType === 'AI推测关系' ? 'AI 推测关系需人工确认后方可作为业务事实' : '', U.tag(e2.srcType, e2.srcType === 'AI推测关系' ? 'bad' : 'b')); return; }
    if (id === 'kg-edge-swap') return goto(host, S.lastSet.edges[S.sel.edge].from);
    if (id === 'kg-edge-swap2') return goto(host, S.lastSet.edges[S.sel.edge].to);
  }
  document.addEventListener('click', function (e) {
    var qb = e.target.closest('[data-qaev]'); if (!qb || !S.qa) return;
    var c = S.qa.conclusions[+qb.dataset.qaev]; if (c && c.ev) U.showEvidence(c.tag + ' 的依据', c.ev, c.trust, '', U.tag('图谱问答 · 证据链', 'b'));
  });

  global.GRAPH = {
    state: S,
    openInto: function (host, centerId, opts) {
      opts = opts || {};
      S.rootCenter = centerId; S.center = opts.keep ? S.center : centerId;
      if (!opts.keep) {
        S.history = []; S.sel = null; S.qa = null; S.hl = { nodes: [], edges: [] };
        S.panel = opts.panel || 'off';
        S.hop = opts.hop || 1;            // 从画像首次进入：默认一跳（避免带入上一次问答留下的跳数）
        S.layout = opts.layout || 'ring';
        S.kw = '';
      }
      S.lastSet = buildSet(S.center, S.hop);
      paint(host, opts.w, opts.h);
    },
    repaint: paint, ask: ask, search: searchObjects
  };
})(window);
