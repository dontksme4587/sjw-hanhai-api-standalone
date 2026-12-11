/* ============================================================================
 * 通用交互层：导航 / 路由 / 抽屉 / 证据链 / 图表 / 表格 / 提示
 * ⚠ 全平台只有一条取数路径：window.MOCK（mock-data.js）。本文件不做任何业务取数。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = {};
  var VIEWS = {};                 // 视图注册表

  U.$ = function (sel, root) { return (root || document).querySelector(sel); };
  U.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  U.esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  U.num = function (n, d) { if (n === null || n === undefined || isNaN(n)) return '—'; return Number(n).toLocaleString('zh-CN', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  U.money = function (n) { if (n === null || n === undefined || isNaN(n)) return '—'; var a = Math.abs(n); if (a >= 1e8) return (n / 1e8).toFixed(2) + ' 亿'; if (a >= 1e4) return (n / 1e4).toFixed(1) + ' 万'; return U.num(n, 0); };
  U.pct = function (n, d) { return n === null || n === undefined || isNaN(n) ? '—' : n + '%'; };
  U.tag = function (text, cls) { return '<span class="tag ' + (cls || '') + '">' + U.esc(text) + '</span>'; };
  U.trustTag = function (t) { return '<span class="trust ' + U.esc(t) + '"><span class="dot"></span>' + U.esc(t) + '</span>'; };
  U.statusTag = function (s) {
    var ok = ['正常', '已完成', '已完工', '已关闭', '已转PO', '已批准', '正式', '已认证', 'oem_confirmed', 'released', '依据充分'];
    var warn = ['预警', '降级', '潜在积压', '部分到货', '执行中', '待确认', '待审批', '认证中', '改善中', 'READY_FOR_CONFIRMATION', 'RUNNING', 'pending_confirm', 'discrepancy', '长库龄但有未来需求（非呆滞）'];
    var bad = ['异常', '高风险呆滞', '已逾期', '逾期', '已逾期未完工', '失败', '已取消', '不合格', '数据缺口', '阻塞', 'BLOCKED', 'FAILED', '未认证', '未齐套', '已驳回', 'freeze_changed', 'cancelled', 'inserted', 'missing', 'partial'];
    var cls = ok.indexOf(s) >= 0 ? 'ok' : (bad.indexOf(s) >= 0 ? 'bad' : (warn.indexOf(s) >= 0 ? 'warn' : ''));
    return U.tag(s, cls);
  };
  U.kindTag = function (k) { return k === '策略' ? U.tag(k, 'b') : U.tag(k); };

  /* ---------------- 表格 ---------------- */
  U.table = function (spec) {
    var head = spec.head || [], rows = spec.rows || [];
    if (!rows.length) return '<div class="tbl-wrap"><div class="tbl-cap">暂无数据（演示数据中该项如实为空，不补造）</div></div>';
    var html = '<div class="tbl-wrap"><table class="tbl' + (spec.cls ? ' ' + spec.cls : '') + '"><thead><tr>';
    head.forEach(function (h) { html += '<th>' + U.esc(h) + '</th>'; });
    html += '</tr></thead><tbody>';
    rows.forEach(function (r, ri) {
      html += '<tr' + (spec.rowAttr ? ' ' + spec.rowAttr(r, ri) : '') + '>';
      r.forEach(function (c, ci) {
        var s = String(c);
        var numCls = /^[\d,.\-]+(亿|万|%)?/.test(s.replace(/<[^>]+>/g, '')) ? ' num' : '';
        var isEnglishOrChineseWord = false;
        html += '<td class="' + (spec.clickCol === ci && spec.onRow ? 'clickable' : '') + numCls + '"' +
          (spec.clickCol === ci && spec.onRow ? ' data-row="' + ri + '"' : '') + '>' + (spec.raw ? c : U.esc(c)) + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    if (spec.clickCol !== undefined) html += '<div class="tbl-cap">点击表格行可查看该对象的业务画像与证据链</div>';
    if (spec.note) html += '<div class="tbl-cap">' + U.esc(spec.note) + '</div>';
    return html;
  };

  /* ---------------- KPI ---------------- */
  U.kpiRow = function (list) {
    return '<div class="grid c4">' + list.map(function (k) {
      return '<div class="kpi"><div class="k-label">' + U.esc(k.label) + '</div>' +
        '<div class="k-val">' + (k.raw ? k.value : U.esc(k.value)) + (k.unit ? '<small>' + U.esc(k.unit) + '</small>' : '') + '</div>' +
        (k.sub ? '<div class="k-sub">' + U.esc(k.sub) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  };

  /* ---------------- 图表 ---------------- */
  var PALETTE = ['#2f63e0', '#6f9dfb', '#a9c4f7', '#5b6b8c', '#8e9bb0'];
  U.palette = PALETTE;
  U.barChart = function (spec) {
    var labels = spec.labels || [], series = spec.series || [], unit = spec.unit || '';
    var max = 0;
    series.forEach(function (s) { s.data.forEach(function (v) { if (v > max) max = v; }); });
    if (!max) max = 1;
    var html = '<div class="chart"><div class="bars">';
    labels.forEach(function (lb, i) {
      var v = series[0].data[i];
      var h = Math.max(2, Math.round((v / max) * 150));
      html += '<div class="b" title="' + U.esc(lb + '：' + U.num(v, 1) + unit) + '" data-label="' + U.esc(lb) + '" data-v="' + v + '">' +
        '<div class="bv">' + U.num(v, 0) + '</div><div class="bar" data-h="' + h + '"></div><div class="bl">' + U.esc(lb) + '</div></div>';
    });
    html += '</div></div><div class="tbl-cap">' + U.esc(spec.note || ('单位：' + unit + '；点击柱体可下钻明细（演示数据）')) + '</div>';
    return html;
  };
  U.animatedBars = function (root) {
    var els = U.$$('.bar', root);
    if (!els.length) return;
    els.forEach(function (b, i) { b.style.transitionDelay = (i * 22) + 'ms'; });
    requestAnimationFrame(function () { els.forEach(function (b) { b.style.height = b.dataset.h + 'px'; }); });
  };

  U.donut = function (spec) {
    var series = spec.series || [], total = series.reduce(function (a, s) { return a + s.value; }, 0) || 1;
    var start = -90, r = 62, cx = 75, cy = 75, sw = 26;
    var svg = '<svg viewBox="0 0 150 150" width="150" height="150">';
    series.forEach(function (s, i) {
      var frac = s.value / total, ang = frac * 360, dash = (ang / 360) * 2 * Math.PI * r;
      var circ = 2 * Math.PI * r;
      svg += '<circle class="arc" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + PALETTE[i % PALETTE.length] + '" ' +
        'stroke-width="' + sw + '" stroke-dasharray="0 ' + circ + '" data-dash="' + dash.toFixed(1) + ' ' + circ.toFixed(1) + '" ' +
        'transform="rotate(' + start + ' ' + cx + ' ' + cy + ')" opacity=".92"></circle>';
      start += ang;
    });
    svg += '<text x="75" y="72" text-anchor="middle" font-size="19" font-weight="700" fill="#1b2432" class="mono" data-total="' + Math.round(total * 10) / 10 + '">0</text>';
    svg += '<text x="75" y="90" text-anchor="middle" font-size="11" fill="#7b879c">' + U.esc(spec.unit || '') + '</text></svg>';
    var legend = series.map(function (s, i) {
      return '<div class="lg"><i class="sw" style="background:' + PALETTE[i % PALETTE.length] + '"></i>' +
        U.esc(s.name) + '<b style="margin-left:auto" class="mono">' + U.num(s.value, 1) + ' ' + U.esc(spec.unit || '') + '</b>' +
        '<span class="muted" style="width:52px;text-align:right;color:var(--ink-3)">' + (s.value / total * 100).toFixed(1) + '%</span></div>';
    }).join('');
    return '<div class="donut">' + svg + '<div class="legend">' + legend + '</div></div>' + (spec.note ? '<div class="tbl-cap">' + U.esc(spec.note) + '</div>' : '');
  };
  U.animatedDonut = function (root) {
    var arcs = U.$$('.arc', root), totals = U.$$('[data-total]', root);
    if (arcs.length) {
      arcs.forEach(function (c, i) { c.style.transition = 'stroke-dasharray 900ms cubic-bezier(.16,1,.3,1)'; c.style.transitionDelay = (i * 80) + 'ms'; });
      requestAnimationFrame(function () { arcs.forEach(function (c) { c.setAttribute('stroke-dasharray', c.dataset.dash); }); });
    }
    totals.forEach(function (t) {
      var target = parseFloat(t.dataset.total), t0 = performance.now();
      function step(now) { var p = Math.min(1, (now - t0) / 1000); t.textContent = (target * p).toFixed(1); if (p < 1) requestAnimationFrame(step); }
      requestAnimationFrame(step);
    });
  };

  U.lines = function (spec) {
    var labels = spec.labels || [], series = spec.series || [];
    var w = 720, h = 170, pad = 26;
    var all = series.reduce(function (a, s) { return a.concat(s.data); }, []);
    var min = Math.min.apply(null, all), max = Math.max.apply(null, all);
    if (min === max) max = min + 1;
    var x = function (i) { return pad + (i / Math.max(1, labels.length - 1)) * (w - pad * 2); };
    var y = function (v) { return h - pad - ((v - min) / (max - min)) * (h - pad * 2); };
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="lines" preserveAspectRatio="none">';
    [0, 0.5, 1].forEach(function (g) { svg += '<line x1="' + pad + '" x2="' + (w - pad) + '" y1="' + (pad + g * (h - pad * 2)) + '" y2="' + (pad + g * (h - pad * 2)) + '" stroke="rgba(24,40,72,.08)"/>'; });
    series.forEach(function (s, si) {
      var d = s.data.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
      svg += '<path d="' + d + '" fill="none" stroke="' + PALETTE[si % PALETTE.length] + '" stroke-width="2" stroke-linejoin="round"/>';
    });
    var ticks = labels.map(function (lb, i) { return i % Math.ceil(labels.length / 6) === 0 ? U.esc(lb) : ''; });
    svg += '</svg><div style="display:flex;gap:14px;flex-wrap:wrap">' + series.map(function (s, si) {
      return '<div class="lg" style="font-size:12px"><i class="sw" style="background:' + PALETTE[si % PALETTE.length] + '"></i>' + U.esc(s.name) + '</div>';
    }).join('') + '</div>';
    return '<div class="chart">' + svg + '</div><div class="tbl-cap">' + U.esc(spec.note || '口径与明细一致（同一数据源）') + '</div>';
  };

  U.hbars = function (rows, unit) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.value; }).concat([1]));
    return rows.map(function (r) {
      return '<div class="hbar"><div class="hn" title="' + U.esc(r.name) + '">' + U.esc(r.name) + '</div>' +
        '<div class="track"><div class="fill" data-w="' + Math.round(r.value / max * 100) + '"></div></div>' +
        '<div class="hv">' + U.num(r.value, r.d || 0) + U.esc(unit || '') + '</div></div>';
    }).join('');
  };
  U.animatedFills = function (root) {
    var els = U.$$('.fill', root);
    if (!els.length) return;
    els.forEach(function (f, i) { f.style.transitionDelay = (i * 26) + 'ms'; });
    requestAnimationFrame(function () { els.forEach(function (f) { f.style.width = f.dataset.w + '%'; }); });
  };

  /* ---------------- 局部关系图（以某对象为中心，一层关系） ---------------- */
  /* 关系类型优先级：供应商 > 材料 > 产品 > 策略 > 风险 > 生产 > 采购 > 结构 > 组织 > 库存 */
  var REL_PRIO = { '供应商实体': 1, '材料实体': 2, '产品实体': 3, '策略实体': 4, '风险实体': 5, '生产实体': 6, '采购实体': 7, '业务结构实体': 8, '组织实体': 9, '库存实体': 10 };
  var GRAPH_MAX = 14;   // 一层最多展示 14 个节点（超过的分层展开/见下方关系清单）
  U.graph = function (centerId) {
    var B = global.MOCK;
    var center = B.getNode(centerId) || { id: centerId, type: '策略实体 · 共建策略', label: '' };
    var byId = {};
    /* ⚠ neighbors() 返回的是 { dir, other, rel, src }，不是 from/to */
    B.neighbors(centerId).forEach(function (e) {
      var other = e.other;
      if (!other || other === centerId) return;
      if (!byId[other]) { var n = B.getNode(other); var fam = n.type.split(' ')[0] || '其他实体'; byId[other] = { id: other, node: n, type: fam, raw: fam, rel: e.rel, src: e.src }; }
    });
    Object.keys(byId).forEach(function (k) {
      byId[k].more = B.neighbors(k).filter(function (e2) { return e2.other !== centerId; }).length;
    });
    var items = Object.keys(byId).map(function (k) { return byId[k]; })
      .sort(function (a, b) { return (REL_PRIO[a.raw] || 20) - (REL_PRIO[b.raw] || 20) || a.id.localeCompare(b.id); });
    // 按容器实际宽度自适应（窄侧栏里避免文字被缩放得看不清）
    var host = U.$('#drawer').classList.contains('show') ? U.$('#drawer') : U.$('#view');
    var cw = Math.round((host ? host.getBoundingClientRect().width : 620) - 46);
    if (!cw || cw < 260) cw = 560;
    var MAXN = cw < 520 ? 9 : GRAPH_MAX;
    var shown = items.slice(0, MAXN), rest = items.length - shown.length;
    var w = cw, h = Math.max(240, Math.round(cw * 0.66));
    var cx = w / 2, cy = h / 2 - 2, rx = Math.round(w * 0.385), ry = Math.round(h * 0.345);
    var pos = {};
    shown.forEach(function (it, i) {
      var ang = (i / Math.max(1, shown.length)) * Math.PI * 2 - Math.PI / 2 + (shown.length > 8 ? 0.06 : 0);
      pos[it.id] = [cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry];
    });
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '">';
    shown.forEach(function (it) {
      var p = pos[it.id];
      var mx = (cx + p[0]) / 2 + (p[1] - cy) * 0.10, my = (cy + p[1]) / 2 - (p[0] - cx) * 0.10;
      svg += '<path class="gedge" data-to="' + U.esc(it.id) + '" d="M' + cx + ' ' + cy + ' Q' + mx.toFixed(0) + ' ' + my.toFixed(0) + ' ' + p[0].toFixed(0) + ' ' + p[1].toFixed(0) + '"/>';
    });
    // 中心节点
    svg += '<g class="gnode core" data-node="' + U.esc(centerId) + '" data-type="' + U.esc(center.type.split(' ')[0]) + '" transform="translate(' + cx + ',' + cy + ')">' +
      '<circle r="24" style="fill:#eef4ff"/>' +
      '<text y="41" text-anchor="middle" style="font-weight:700;font-size:13px">' + U.esc(centerId) + '</text>' +
      '<text y="56" text-anchor="middle" style="font-size:11px;fill:#7b879c">' + U.esc(center.type.slice(0, 16)) + '</text></g>';
    shown.forEach(function (it) {
      var p = pos[it.id], r = 15;
      var fill = ({ '供应商实体': '#eef4ff', '材料实体': '#ffffff', '产品实体': '#ffffff', '采购实体': '#f6f7fb', '生产实体': '#f2f7f2', '策略实体': '#f5f2ff', '风险实体': '#fdf2f2', '组织实体': '#f7f8fb' })[it.type] || '#fff';
      svg += '<g class="gnode" data-node="' + U.esc(it.id) + '" data-type="' + U.esc(it.type) + '" transform="translate(' + p[0].toFixed(0) + ',' + p[1].toFixed(0) + ')">' +
        '<circle r="' + r + '" style="fill:' + fill + '"/>' +
        '<text y="' + (r + 13) + '" text-anchor="middle" style="font-size:12px">' + U.esc(it.id.replace('BOM:', 'BOM ').replace('WO:', 'WO ').replace('PO:', 'PO ').replace('ST:', 'ST ').replace('RK:', 'RK ')) + '</text>' +
        (it.more ? '<circle cx="' + (r - 3) + '" cy="-' + (r - 3) + '" r="8" style="fill:#e8f0ff;stroke:rgba(37,99,235,.35)"/>' +
          '<text x="' + (r - 3) + '" y="-' + (r - 6) + '" text-anchor="middle" style="font-size:9px;fill:#1d4ed8;font-weight:700">+' + (it.more > 99 ? '99' : it.more) + '</text>' : '') + '</g>';
    });
    svg += '</svg>';
    // 关系类型筛选（点击标签隐藏/显示该类型，不重绘）
    var types = {};
    shown.forEach(function (it) { types[it.type] = (types[it.type] || 0) + 1; });
    var tools = '<div class="gtools">' + Object.keys(types).sort(function (a, b) { return (REL_PRIO[a] || 20) - (REL_PRIO[b] || 20); })
      .map(function (t) { return '<span class="gf" data-gf="' + U.esc(t) + '">' + U.esc(t.replace('实体', '')) + ' ' + types[t] + '</span>'; }).join('') +
      '<span class="tbl-cap" style="margin:0">点击标签可按关系类型显示/隐藏节点；点节点可重新以该对象为中心展开</span></div>';
    var relHtml = shown.slice(0, 10).map(function (it) {
      return '<div class="lg" style="font-size:12px;align-items:flex-start"><i class="sw" style="background:' + PALETTE[1] + ';margin-top:5px"></i>' +
        '<div><b>' + U.esc(it.rel) + '</b> → ' + U.esc(it.id + ' ' + (it.node.label || '')) +
        '<div style="color:var(--ink-3)">关系来源：' + U.esc(it.src || '演示数据') + '｜可信状态：正常</div>' +
        '<span class="ev-btn" data-rel="' + U.esc(it.id) + '">查看关系证据</span></div></div>';
    }).join('');
    return '<div class="gwrap"><div class="graph">' + svg +
      '<div class="glegend">以 ' + U.esc(centerId) + ' 为中心｜共 ' + items.length + ' 个直接关联对象' + (rest ? '（图中展示优先级最高的 ' + shown.length + ' 个，另有 ' + rest + ' 个见下方清单与对象详情）' : '') + '</div></div>' +
      tools + '</div><div style="margin-top:8px">' + relHtml + '</div>' +
      '<div class="tbl-cap">关系均由业务数据派生（供应商报价/合同、BOM 文件、采购订单、库存快照、策略库、识别结果），不是装饰性关系图</div>';
  };

  /* ---------------- 证据链 / 抽屉 ---------------- */
  U.renderEvidence = function (secs, trust, note) {
    if (!secs || !secs.length) return '<div class="tip">该结果暂无证据链（依据不足）</div>';
    var html = '';
    if (trust) html += '<div style="margin-bottom:10px">数据可信状态：' + U.trustTag(trust) + (note ? ' <span class="ev-note">' + U.esc(note) + '</span>' : '') + '</div>';
    secs.forEach(function (s) {
      html += '<div class="ev-sec"><div class="k">' + U.esc(s.k) + '</div><div class="v">';
      var v = s.v;
      if (Array.isArray(v)) {
        if (v.length && typeof v[0] === 'object' && !Array.isArray(v[0]) && v[0].head) {
          html += U.table({ head: v[0].head, rows: v[0].rows });
        } else {
          html += '<ul>' + v.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
        }
      } else if (typeof v === 'object' && v.head) {
        html += U.table({ head: v.head, rows: v.rows });
      } else {
        html += U.esc(v);
      }
      html += '</div></div>';
    });
    return html;
  };
  U.drawer = function (opts) {
    var mask = U.$('#drawerMask'), dr = U.$('#drawer');
    U.$('#drawerTitle').innerHTML = opts.title;
    U.$('#drawerTag').innerHTML = opts.tag || '';
    U.$('#drawerBody').innerHTML = opts.body;
    mask.classList.add('show'); dr.classList.add('show');
    dr.dataset.kind = opts.kind || '';
  };
  U.closeDrawer = function () {
    U.$('#drawerMask').classList.remove('show');
    U.$('#drawer').classList.remove('show');
    U.$('#drawer').classList.remove('drawer-full');   // 关闭抽屉时退出专注模式
  };

  /* 关系图类型筛选（点击标签隐藏/显示该类型节点与连线，不重绘页面） */
  document.addEventListener('click', function (e) {
    var c = e.target.closest('.gf'); if (!c) return;
    var wrap = c.closest('.gwrap') || c.closest('.graph'); if (!wrap) return;
    var g = wrap.querySelector('.graph') || wrap; if (!g) return;
    c.classList.toggle('off');
    var hide = c.classList.contains('off');
    var ids = [];
    U.$$('.gnode[data-type="' + c.dataset.gf + '"]', g).forEach(function (n) { ids.push(n.dataset.node); n.style.opacity = hide ? '.25' : '1'; });
    U.$$('path.gedge[data-to]', g).forEach(function (p) { if (ids.indexOf(p.dataset.to) >= 0) p.style.opacity = hide ? '.15' : '1'; });
  });

  /* 关系图节点与「打开完整画像」统一入口（视图注册 U.openProfile 后自动生效） */
  document.addEventListener('click', function (e) {
    var op = e.target.closest('[data-openprofile]');
    if (op) { var p2 = op.dataset.openprofile.split('|'); if (U.openProfile) U.openProfile(p2[0], p2[1]); else U.openNode(p2[1]); return; }
    var sn = e.target.closest('[data-sanode]');
    if (sn) { if (global.STRATASSET) global.STRATASSET.openAsset(sn.dataset.sanode); else U.toast('策略资产模块未就绪'); return; }
    var g = e.target.closest('.gnode');
    if (g && g.dataset.node) U.openNode(g.dataset.node);
  });
  U.showEvidence = function (title, secs, trust, note, tag) {
    U.drawer({ title: U.esc(title), tag: tag || U.tag('证据链 · 演示数据', 'b'), kind: 'evidence', body: U.renderEvidence(secs, trust, note) + '<div class="tbl-cap">本证据链指向的数据均为【演示数据】，未连接真实 SAP / 采购 / 仓储 / 供应商系统。</div>' });
  };

  /* 点击关系图节点 → 打开该对象的真实详情（BOM / 策略 / 风险 / 采购订单 / 委外 / 工厂 等） */
  U.openNode = function (id) {
    var Mk = global.MOCK, n = Mk.getNode(id);
    /* v0.10：共建策略节点（SA:SA-xxxx）不在 MOCK 图谱里，单独处理 */
    if (!n && String(id).indexOf('SA:') === 0) {
      var sid = String(id).slice(3);
      var sa = (global.SLAB && global.SLAB.assetOf) ? global.SLAB.assetOf(sid) : null;
      var KV2 = function (list) { return '<div class="grid c4">' + list.map(function (k) { return '<div class="kpi"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val">' + U.esc(k[1]) + '</div></div>'; }).join('') + '</div>'; };
      var se = (global.ENG && global.ENG.strategyEdges) ? global.ENG.strategyEdges().filter(function (e) { return e.from === id; }) : [];
      U.drawer({ title: U.esc('策略节点 · ' + id), tag: U.tag('策略实体 · 共建策略', 'b'),
        body: (sa ? KV2([['策略编号', sa.id], ['版本 / 状态', sa.version + ' / ' + sa.status], ['验证状态', sa.verifyState], ['生效范围', (sa.objects || []).length + ' 个物料对象']]) +
          '<div class="ev-sec"><div class="k">策略目标</div><div class="v">' + U.esc(sa.goal || '—') + '</div></div>' +
          '<div class="ev-sec"><div class="k">关系（策略 → 适用物料）</div><div class="v">' + U.table({ head: ['关系', '方向', '对象', '来源类型', '状态'],
            rows: se.slice(0, 12).map(function (e) { return [e.rel, '→', e.to, e.srcType, e.status]; }),
            note: '共 ' + se.length + ' 条；策略停用后关系标记「已失效」' }) + '</div></div>' +
          '<div class="actions" style="margin-top:10px"><span class="btn primary sm" data-sanode="' + U.esc(sid) + '">打开策略资产详情</span></div>'
          : '<div class="tip">未找到该策略资产</div>') });
      return;
    }
    var title = id + (n.label ? ' ' + n.label : ''), tag = U.tag(n.type, 'b'), body = '', ev = null, trust = '正常', note = '';
    var KV = function (list) { return '<div class="grid c4">' + list.map(function (k) { return '<div class="kpi" style="border-top-color:var(--line-2)"><div class="k-label">' + U.esc(k[0]) + '</div><div class="k-val" style="font-size:14px">' + U.esc(k[1]) + '</div></div>'; }).join('') + '</div>'; };
    if (Mk.MAT_MAP[id]) {
      var m = Mk.MAT_MAP[id], g = Mk.gapOf(id, 8), c = Mk.invCost(id);
      body = KV([['类别/单位', m.cat + ' / ' + m.unit], ['Kraljic', m.kraljic], ['端到端 LT', m.ltTotal + ' 天'], ['MOQ/MPQ', m.moq + '/' + m.mpq],
        ['来源', m.single ? '单源 ' + m.suppliers.join('/') : '多源 ' + m.suppliers.join('/')], ['非限制可用', U.num(c.avail)], ['8 周缺口', g.gap > 0 ? U.num(g.gap) + ' ' + m.unit : '无缺口'], ['库存判定', c.judge]]) +
        '<div class="actions"><span class="btn sm primary" data-openprofile="mat|' + U.esc(id) + '">打开完整材料画像</span></div>';
      ev = Mk.EV.matSupply(id, 8); trust = g.trust;
    } else if (Mk.SKU_MAP[id]) {
      var s = Mk.SKU_MAP[id], b0 = Mk.BOM_MAP[id];
      body = KV([['产品线/系列', s.line + ' / ' + s.series], ['阶段/生命周期', s.stage + ' / ' + s.lifecycle], ['ABC/XYZ', s.abc + '/' + s.xyz], ['Kraljic', s.kraljic],
        ['代工厂', s.oem], ['年需求', U.num(s.annual) + ' 台'], ['BOM', b0.status === 'missing' ? '缺 BOM' : (b0.status === 'partial' ? '未齐套' : b0.version)], ['计划窗口', s.window + ' 周']]) +
        '<div class="actions"><span class="btn sm primary" data-openprofile="sku|' + U.esc(id) + '">打开完整 SKU 画像</span></div>';
      ev = Mk.EV.EV('外部 FCST / BOM + 本平台库存与采购数据（演示）', ['SKU ' + id + ' 年需求 ' + U.num(s.annual) + ' 台', 'BOM ' + (b0.version || '未建立')], 'SKU ' + id, '材料需求 = SKU 需求 × BOM 用量 × (1+损耗)', '先取外部计划口径，再叠加库存与在途', '与 SKU 画像一致');
    } else if (Mk.SUP_MAP[id]) {
      var sp = Mk.SUP_MAP[id], st2 = Mk.supStats(id);
      body = KV([['类型', sp.type], ['地区', sp.region], ['结算', sp.terms], ['准入', String(sp.since)],
        ['产能', sp.capacity === null ? '产能数据缺失' : U.num(sp.capacity) + '/月'], ['质量合格率', sp.qualityRate + '%'], ['交付及时率', st2.onTimeRate === null ? '暂无数据' : st2.onTimeRate + '%'], ['风险等级', sp.riskLevel]]) +
        (sp.isOem ? '<div class="tbl-cap">OEM 代工厂：委外订单 ' + Mk.oemStats(id).orders + ' 笔，平均齐套率 ' + Mk.oemStats(id).kitting + '%，平均损耗 ' + Mk.oemStats(id).loss + '%</div>' : '') +
        '<div class="actions"><span class="btn sm primary" data-openprofile="sup|' + U.esc(id) + '">打开完整供应商画像</span></div>';
      ev = sp.isOem ? Mk.EV.EV('委外生产订单 + 供应商主数据（演示）', ['代工厂 ' + id + '：委外订单 ' + Mk.oemStats(id).orders + ' 笔'], '代工厂 ' + id, '齐套率 = Σ已发料/Σ订单量', '先取订单明细再汇总', '与 SKU 画像 E 段一致') : Mk.EV.sup(id);
      trust = sp.capacity === null ? '降级' : '正常'; note = sp.capacity === null ? '该供应商月产能未报备' : '';
    } else if (id.indexOf('BOM:') === 0) {
      var sku = id.slice(4), b = Mk.BOM_MAP[sku];
      body = KV([['所属 SKU', sku], ['BOM 版本', b.version || '未建立'], ['组件数', String((b.comps || []).length)], ['状态', b.status]]) +
        U.table({ head: ['材料', '名称', '单台用量', '含损耗用量', '主供应商', 'Kraljic'], rows: (b.comps || []).map(function (c2) { var mm = Mk.MAT_MAP[c2.code]; return [c2.code, mm.name, c2.qty, (c2.qty * (1 + mm.lossRate)).toFixed(3), mm.suppliers[0], mm.kraljic]; }), note: 'BOM 来自外部系统（OEM 文件反馈 / 品牌方 SAP），本平台不维护 BOM' }) +
        '<div class="actions"><span class="btn sm ghost" data-openprofile="sku|' + U.esc(sku) + '">打开该 SKU 画像</span></div>';
      ev = Mk.EV.EV('外部 BOM 文件反馈（演示）', ['BOM ' + (b.version || '未建立') + '，组件 ' + ((b.comps || []).length) + ' 项', '生效 ' + (b.effective || '—') + '，来源 ' + (b.source || '演示')], 'BOM:' + sku, '材料需求 = SKU 需求 × 单台用量 × (1+损耗率)', '先取 BOM 明细，再与库存/在途比对', '与 SKU 画像 B 段一致'); tag = U.tag('业务结构实体 · BOM', 'b');
    } else if (id.indexOf('ST:') === 0) {
      var stid = id.slice(3), sObj = Mk.STRATEGIES.filter(function (x) { return x.id === stid; })[0];
      if (sObj) {
        body = KV([['策略编号', sObj.id], ['类别', sObj.type], ['版本/状态', sObj.version + ' / ' + sObj.status], ['审批', sObj.approvedBy]]) + U.table({ head: ['项', '内容'], rows: [['适用范围', sObj.scope], ['策略目标', sObj.goal], ['触发条件', sObj.trigger], ['业务规则', sObj.rules], ['执行动作', sObj.actions], ['效果评价', sObj.kpi]] });
        ev = Mk.EV.EV('策略库（演示）', ['策略 ' + sObj.id + '：' + sObj.name + '（' + sObj.version + '，' + sObj.status + '）'], '正式策略 ' + sObj.id, '策略按适用范围命中；候选策略未经审批不得生效', '先匹配范围再判触发条件', '策略建议中的对象均可在画像中找到，与策略管理页一致'); tag = U.tag('策略实体 · ' + sObj.type, 'b');
      }
    } else if (id.indexOf('RK:') === 0) {
      var rk = Mk.RISKS.filter(function (x) { return 'RK:' + x.id === id; })[0];
      if (rk) {
        body = KV([['风险级别', rk.level], ['类型', rk.type], ['状态', rk.status], ['来源', rk.src]]) + U.table({ head: ['项', '内容'], rows: [['影响对象', rk.object], ['关系路径', rk.path.join(' → ')], ['原因', rk.cause], ['影响', rk.impact], ['建议', rk.suggestion]] });
        ev = Mk.EV.EV('经营状态识别（演示）', ['风险 ' + rk.id + '：' + rk.object, '路径：' + rk.path.join(' → ')], '风险 ' + rk.id, '风险由规则触发；图谱只证明关系存在，风险结论需结合库存/需求/提前期实算', '先取关系路径，再取业务数据计算影响', '与 AI 主动提醒、策略优化页一致'); tag = U.tag('风险实体 · ' + rk.type, 'b'); trust = '正常';
      }
    } else if (id.indexOf('PO:') === 0) {
      var p = Mk.POS.filter(function (x) { return 'PO:' + x.po === id; })[0];
      if (p) {
        body = KV([['订单', p.po], ['料号', p.item], ['供应商', p.supplier + ' ' + p.supplierName], ['收货地点', p.factory + '（' + p.path + '）'],
          ['数量', U.num(p.qty)], ['单价', p.price + ' 元'], ['金额', U.money(p.amount) + ' 元'], ['状态', p.status]]) +
          U.table({ head: ['项', '内容'], rows: [['下单日期', p.orderDate], ['承诺交期', p.promisedDate], ['实际到货', p.actualDate || '未交付'], ['已收货', U.num(p.receivedQty)], ['未交货', U.num(p.qty - p.receivedQty)], ['逾期', p.lateDays > 0 ? p.lateDays + ' 天' : '无'], ['备注', p.note || '—']] });
        ev = Mk.EV.EV('SAP 采购订单（演示）', ['PO ' + p.po + '：料号 ' + p.item + '、数量 ' + p.qty + '、单价 ' + p.price + '、金额 ' + Math.round(p.amount) + ' 元', '承诺 ' + p.promisedDate + '，实际 ' + (p.actualDate || '未交付') + '，逾期 ' + p.lateDays + ' 天'], '采购订单 ' + p.po, '金额 = 数量 × 单价；逾期 = 实际到货 − 承诺交期', '逐笔读取订单与收货记录', '与采购执行页、供应商画像交付指标同源'); tag = U.tag('采购实体 · PO', 'b');
      }
    } else if (id.indexOf('WO:') === 0) {
      var w = Mk.WOS.filter(function (x) { return 'WO:' + x.wo === id; })[0];
      if (w) {
        body = KV([['委外订单', w.wo], ['SKU', w.sku + ' ' + w.skuName], ['代工厂', w.oem], ['状态', w.status],
          ['数量', U.num(w.qty)], ['齐套率', w.kitting + '%'], ['损耗率', w.lossRate + '%'], ['缺口材料', w.shortage || '无']]) +
          U.table({ head: ['项', '内容'], rows: [['计划', w.planStart + ' → ' + w.planEnd], ['已发料', U.num(w.qtyIssue)], ['生产消耗', U.num(w.consumed)], ['余料', U.num(w.leftover)], ['成品入库', U.num(w.finished)]] });
        ev = Mk.EV.EV('委外生产订单（演示）', ['订单 ' + w.wo + '：SKU ' + w.sku + '、代工厂 ' + w.oem + '、数量 ' + w.qty + '、齐套率 ' + w.kitting + '%'], '委外订单 ' + w.wo, '齐套率 = 已发料 / 订单量；损耗率 = 损耗 / 发料', '先取委外订单明细，再看齐套与损耗', '与 SKU 画像 E 段、供应商画像 C 段一致'); tag = U.tag('生产实体 · 委外订单', 'b'); trust = w.kitting < 95 ? '降级' : '正常'; note = w.kitting < 95 ? '该订单齐套率低于 95%（ST-07 触发线）' : '';
      }
    } else if (Mk.FACTORIES.filter(function (f) { return f.code === id; })[0]) {
      var f = Mk.FACTORIES.filter(function (x) { return x.code === id; })[0];
      var invRows = Mk.INVENTORY.filter(function (x) { return x.factory === id; });
      var poRows = Mk.POS.filter(function (x) { return x.factory === id; });
      body = KV([['名称', f.name], ['类型', f.type], ['城市', f.city], ['在此地库存记录', invRows.length + ' 条'],
        ['收货订单', poRows.length + ' 笔'], ['库存金额', U.money(invRows.reduce(function (a, r) { return a + r.avail * Mk.MAT_MAP[r.mat].priceCur; }, 0)) + ' 元'], ['已下单金额', U.money(poRows.reduce(function (a, r) { return a + r.amount; }, 0)) + ' 元'], ['来源', '组织实体（演示）']]) +
        U.table({ head: ['材料', '可用', 'QI', '冻结/不合格', '库龄判定'], rows: invRows.slice(0, 12).map(function (r) { var c2 = Mk.invCost(r.mat); return [r.mat + ' ' + Mk.MAT_MAP[r.mat].name, U.num(r.avail), U.num(r.qi), U.num(r.blocked), c2.judge]; }) });
      ev = Mk.EV.EV('SAP 库存快照 + 采购订单（演示）', [f.code + ' ' + f.name + '（' + f.type + '）', '库存记录 ' + invRows.length + ' 条，收货订单 ' + poRows.length + ' 笔'], '工厂/仓 ' + id, '库存金额 = 非限制可用 × 现价；直送与调拨按收货地点区分', '先取该地点的库存与订单，再汇总', '与材料画像库存、采购执行页一致'); tag = U.tag(f.type === 'OEM代工厂' ? '生产实体 · 代工厂' : '组织实体 · 仓库', 'b');
    }
    if (!body) { body = KV([['对象', id], ['类型', n.type], ['属性', JSON.stringify(n.meta || {})]]); ev = Mk.EV.EV('知识图谱（由业务主数据派生 · 演示）', '节点 ' + id + '：' + n.type + '｜属性 ' + JSON.stringify(n.meta || {}), '对象 ' + id, '图谱节点与属性来自业务主数据', '按关系类型展开局部图', '节点可在业务画像中找到'); }
    var bodyHtml = body + (ev ? '<div class="ev-sec" style="margin-top:12px"><div class="k">依据（证据链）</div><div class="v">' + U.renderEvidence(ev, trust, note) + '</div></div>' : '');
    U.drawer({ title: U.esc(title), tag: tag + ' ' + U.tag('演示数据', 'demo'), kind: 'node', body: bodyHtml });
  };

  U.toast = function (msg) {
    var t = U.$('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(U._tt); U._tt = setTimeout(function () { t.classList.remove('show'); }, 2400);
  };

  /* ---------------- 弹窗（v0.2：平台流程总览） ---------------- */
  U.modal = function (opts) {
    var m = U.$('#modal'); if (!m) return;
    U.$('#modalTitle').innerHTML = opts.title || '';
    U.$('#modalBody').innerHTML = opts.body || '';
    m.style.width = opts.width || 'min(760px, 92vw)';
    m.classList.add('show'); U.$('#modalMask').classList.add('show');
  };
  U.closeModal = function () { var m = U.$('#modal'); if (m) m.classList.remove('show'); U.$('#modalMask').classList.remove('show'); };
  /* 平台五阶段流程总览（左上角「!」入口） */
  U.flowOverview = function () {
    var stages = [
      ['01', '认识业务对象', '业务数据接入与治理、SKU / 材料 / 供应商画像', '画像 · 数据治理'],
      ['02', '理解业务关系，识别对象价值', '知识图谱、ABC+XYZ / ABC 分类、卡拉杰克模型、业务标签', '图谱 · 分类模型'],
      ['03', '形成并优化策略', '策略体系、策略参数、AI 分析优化、人工审批', '策略管理'],
      ['04', '主动备料与采购执行', '策略主动备料、采购建议、采购执行、供应协同', '备料与执行'],
      ['05', '反馈验证，持续进化', '执行结果反馈、策略效果验证、持续优化', '反馈 · 验证']
    ];
    return '<div class="flow">' +
      '<div class="flow-node start">开始 · 业务数据进入平台</div>' +
      stages.map(function (s, i) {
        return '<div class="flow-row"><div class="flow-no">' + s[0] + '</div>' +
          '<div class="flow-card"><div class="flow-t">' + U.esc(s[1]) + '</div><div class="flow-d">' + U.esc(s[2]) + '</div>' +
          '<div class="flow-tag">' + U.esc(s[3]) + '</div></div></div>' +
          (i < stages.length - 1 ? '<div class="flow-arrow">↓</div>' : '');
      }).join('') +
      '<div class="flow-node end">结束 · 进入持续运营</div>' +
      '<div class="flow-loop">05 执行反馈 → 03 策略优化，形成持续循环</div>' +
      '<div class="tbl-cap">本页为平台流程说明（演示）：本原型覆盖 01–05 的前台能力；计划类数据（FCST / 生产计划 / BOM）仅作外部输入，平台不建设计划模块。</div>' +
      '</div>';
  };

  /* ---------------- 视图注册与路由 ---------------- */
  U.register = function (id, def) { VIEWS[id] = def; };
  U.viewDef = function (id) { return VIEWS[id]; };
  U.go = function (id, params) {
    var def = VIEWS[id]; if (!def) { U.toast('该入口尚未实现'); return; }
    var state = U.state;
    state.view = id; state.params = params || {};
    // 子页签记忆
    if (def.tabs && def.tabs.length && !state.tab[id]) state.tab[id] = def.tabs[0].id;
    if (params && params.tab) state.tab[id] = params.tab;
    try { localStorage.setItem('psp_state', JSON.stringify({ view: id, tab: state.tab })); } catch (e) { }
    U.paintNav();
    U.paintView();
  };
  U.paintNav = function () {
    U.$$('.nav-item').forEach(function (n) {
      var hit = n.dataset.view === U.state.view && (!n.dataset.tab || n.dataset.tab === U.state.tab[U.state.view]);
      n.classList.toggle('active', !!hit);
    });
  };
  U.paintView = function () {
    var def = VIEWS[U.state.view];
    U.$('#viewTitle').textContent = def.title;
    U.$('#crumb').textContent = def.crumb || ('AI采购与供应链策略平台 · ' + def.title);
    var host = U.$('#view');
    host.innerHTML = '<div class="view-grid">' + def.render(U.state.params, U.state.tab[U.state.view]) + '</div>';
    host.scrollTop = 0;
    if (def.after) def.after(host, U.state.params, U.state.tab[U.state.view]);
    U.animatedBars(host); U.animatedDonut(host); U.animatedFills(host);
  };
  U.state = { view: 'ai', tab: {}, params: {}, session: null };

  /* ==========================================================================
   * v0.12 新增：信息分层通用组件（信息不丢失，只改展示优先级）
   *   statBar  轻量统计行（替代大 KPI 卡；只有异常才着色）
   *   chain    横向指向（kind='rel' 业务关系 / kind='task' 任务衔接，语义严格区分）
   *   block    二级区块（可选折叠；L4 技术性信息默认收起）
   *   pageHead 页面顶部（标题 + 一句话 + 主操作 + 「页面说明」入口）
   *   noteList 多条口径收敛为一条 + 「查看全部口径」
   * ========================================================================*/
  U._notes = {};
  var BLK_SEQ = 0;

  U.statBar = function (list) {
    return '<div class="stat-bar">' + (list || []).map(function (it) {
      return '<div class="sb' + (it.tone ? ' sb-' + it.tone : '') + '">' +
        '<span class="sb-v">' + (it.raw ? it.value : U.esc(it.value)) + '</span>' +
        '<span class="sb-l">' + U.esc(it.label) + '</span>' +
        (it.sub ? '<span class="sb-s">' + U.esc(it.sub) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  };

  /* v0.15：横向指引默认关闭——它与紧随其后的页签在视觉上重复、显得繁乱（用户要求去掉）。
   * 需要恢复时把 U.CHAIN_OFF 置为 false 即可（组件与各页面调用保留，不删代码）。 */
  U.CHAIN_OFF = true;
  U.chain = function (spec) {
    if (U.CHAIN_OFF !== false) return '';
    spec = spec || {};
    var kind = spec.kind === 'task' ? 'task' : 'rel';
    var nodes = spec.nodes || [];
    var head = '<div class="chain-head"><span class="chain-kind chain-kind-' + kind + '">' +
      (kind === 'task' ? '任务衔接' : '业务关系') + '</span>' +
      (spec.title ? '<span class="chain-title">' + U.esc(spec.title) + '</span>' : '') + '</div>';
    var body = nodes.map(function (n, i) {
      if (!n) return '';
      var cls = 'cn' + (n.tone ? ' cn-' + n.tone : '') + (n.cur ? ' cn-cur' : '');
      var to = n.to ? ' data-chain-to=\'' + U.esc(JSON.stringify(n.to)) + '\'' : '';
      var node = '<span class="' + cls + '"' + to + (n.tip ? ' title="' + U.esc(n.tip) + '"' : '') + '>' +
        (kind === 'task' ? '<i class="cn-no">' + (i + 1) + '</i>' : '') +
        (n.ico ? '<i class="cn-ico">' + U.esc(n.ico) + '</i>' : '') +
        '<b class="cn-t">' + U.esc(n.t) + '</b>' +
        (n.s ? '<em class="cn-s">' + U.esc(n.s) + '</em>' : '') + '</span>';
      var link = i < nodes.length - 1 ? '<span class="chain-link">' + (kind === 'task' ? '›' : '→') + '</span>' : '';
      return node + link;
    }).join('');
    return '<div class="chain chain-' + kind + '">' + head + '<div class="chain-body">' + body + '</div>' +
      (spec.note ? '<div class="tbl-cap">' + spec.note + '</div>' : '') + '</div>';
  };

  U.block = function (spec) {
    spec = spec || {};
    var id = spec.id || ('bk' + (++BLK_SEQ));
    var collapsed = !!spec.collapse && !spec.open;
    return '<div class="block' + (collapsed ? ' collapsed' : '') + '" data-block="' + id + '">' +
      '<div class="block-head">' +
      (spec.collapse ? '<span class="block-caret" data-block-toggle="' + id + '" title="展开 / 收起">▾</span>' : '') +
      '<b class="block-t">' + U.esc(spec.title) + '</b>' +
      (spec.note ? '<span class="block-note">' + U.esc(spec.note) + '</span>' : '') +
      '<span class="spacer"></span>' + (spec.right || '') + '</div>' +
      '<div class="block-body">' + spec.body + '</div></div>';
  };

  U.pageHead = function (spec) {
    spec = spec || {};
    var id = spec.moreId || ('ph-' + String(spec.title || '').replace(/[^\w\u4e00-\u9fa5]/g, ''));
    if (spec.longNote) U._notes[id] = spec.longNote;
    var h = '<div class="sec"><h2>' + U.esc(spec.title) + '</h2><span class="line"></span>' + ((spec.tags || []).join(''));
    h += '<span class="spacer"></span>' + (spec.actions || '') + '</div>';
    if (spec.brief || spec.longNote) {
      h += '<div class="ph-row"><span class="ph-brief">' + (spec.brief || '') + '</span>';
      if (spec.longNote) h += '<span class="btn sm ghost" data-page-note="' + U.esc(id) + '">页面说明</span>';
      h += '</div>';
    }
    return h;
  };

  U.noteList = function (arr, opts) {
    opts = opts || {};
    var id = opts.id || ('nt' + (++BLK_SEQ));
    U._notes[id] = (arr || []).map(function (t) { return '<div class="tip" style="margin:6px 0">' + t + '</div>'; }).join('');
    return '<div class="note-line"><span>' + U.esc(opts.brief || ('口径与说明 ' + (arr || []).length + ' 项')) + '</span>' +
      '<span class="btn sm ghost" data-note-more="' + id + '">查看全部口径</span></div>';
  };

  /* 通用事件委托：页面说明 / 口径 / 区块折叠 / 横向指向跳转（view 与 drawer 内均可用） */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-page-note],[data-block-toggle],[data-note-more],[data-chain-to]') : null;
    if (!el) return;
    var vEl = U.$('#view'), dEl = U.$('#drawerBody'), mEl = U.$('#modalBody');
    if (!((vEl && vEl.contains(el)) || (dEl && dEl.contains(el)) || (mEl && mEl.contains(el)))) return;
    if (el.dataset.pageNote) {
      U.modal({ title: '页面说明', width: 'min(700px, 92vw)', body: '<div class="tip" style="line-height:1.8">' + (U._notes[el.dataset.pageNote] || '（暂无说明）') + '</div>' });
      return;
    }
    if (el.dataset.noteMore) {
      U.modal({ title: '口径与说明', width: 'min(700px, 92vw)', body: (U._notes[el.dataset.noteMore] || '（暂无说明）') });
      return;
    }
    if (el.dataset.blockToggle) {
      var b = U.$('[data-block="' + el.dataset.blockToggle + '"]');
      if (b) b.classList.toggle('collapsed');
      return;
    }
    if (el.dataset.chainTo) {
      var spec = null;
      try { spec = JSON.parse(el.dataset.chainTo); } catch (x) { spec = null; }
      if (!spec) { U.toast('该关联暂不可跳转（未配置入口）'); return; }
      if (spec.unavailable) { U.toast('暂不可用：' + (spec.why || '目标功能未就绪')); return; }
      U.closeDrawer(); U.closeModal();
      var p = {};
      if (spec.tab) p.tab = spec.tab;
      if (spec.code) p.code = spec.code;
      U.go(spec.view, p);
      return;
    }
  });

  global.U = U;
})(window);
