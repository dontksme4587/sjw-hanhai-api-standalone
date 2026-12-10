/* ============================================================================
 * v0.1 新增视图模块：价值分类与采购组合定位（两阶段模型）
 * 第一阶段 ABC（+XYZ）→ 第二阶段 卡拉杰克四象限
 * 用在三类画像：SKU / 材料 / 供应商（供应商只做 ABC，不做 XYZ）
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK, M = global.MODELS;
  var QUADS = ['战略型', '杠杆型', '瓶颈型', '常规型'];

  /* ---------- 分布卡（列表页）：九宫格 + 四象限，可点击筛选 ---------- */
  function distCard(kind, filter) {
    var d = M.dist(kind);
    var html = '<div class="card"><h3>分类分布（第一阶段' + (kind === 'sup' ? ' ABC' : ' ABC+XYZ') + ' → 第二阶段 卡拉杰克四象限）</h3>' +
      '<p class="hint">点击任一格可筛选下方清单；本卡与清单、详情抽屉同源同口径</p>';
    if (kind === 'sup') {
      html += '<div class="nine" style="grid-template-columns:repeat(3,1fr)">' +
        ['A', 'B', 'C'].map(function (a) {
          return cell('ABC → ' + a + ' 类', d.abc[a] || 0, filter.abc === a, 'data-abc="' + a + '"');
        }).join('') + '</div>';
    } else {
      html += '<div class="ninegrid">' + ['A', 'B', 'C'].map(function (a) {
        return '<div class="nrow"><div class="nlab">' + a + ' 类</div>' + ['X', 'Y', 'Z'].map(function (x) {
          var n = d.nine[a + x] || 0;
          return cell(a + x, n, filter.nine === a + x, 'data-nine="' + a + x + '"', n ? '' : 'off');
        }).join('') + '</div>';
      }).join('') + '</div>';
    }
    html += '<div class="quadgrid" style="margin-top:10px">' + QUADS.map(function (q) {
      return cell(q, d.quad[q] || 0, filter.quad === q, 'data-quad="' + q + '"', 'q' + QUADS.indexOf(q));
    }).join('') + '</div>' +
      '<div class="tbl-cap">第一阶段共 ' + d.total + ' 个对象｜四象限分布：' + QUADS.map(function (q) { return q + ' ' + (d.quad[q] || 0); }).join(' · ') + '｜数据为演示数据，模型参数见「策略管理 → 策略参数」</div></div>';
    return html;
  }
  function cell(label, n, on, attr, extra) {
    return '<div class="cell ' + (on ? 'on' : '') + ' ' + (extra || '') + '" ' + attr + ' title="点击筛选：' + label + '（' + n + ' 个对象）">' +
      '<div class="c-l">' + label + '</div><div class="c-n">' + n + '</div></div>';
  }
  function nineGridMini(kind, code) {
    var f = M.of(kind, code), d = M.dist(kind), out = '<div class="ninegrid mini">';
    ['A', 'B', 'C'].forEach(function (a) {
      out += '<div class="nrow"><div class="nlab">' + a + '</div>' + ['X', 'Y', 'Z'].map(function (x) {
        var key = a + x, n = d.nine[key] || 0, hl = f.nine === key;
        return '<div class="cell ' + (hl ? 'hl' : '') + '" title="' + key + '：' + n + ' 个对象">' + key + ' <b>' + n + '</b></div>';
      }).join('') + '</div>';
    });
    return out + '</div>';
  }
  function abcGridMini(kind, code) {
    var f = M.of(kind, code), d = M.dist(kind), out = '<div class="nine" style="grid-template-columns:repeat(3,1fr)">';
    ['A', 'B', 'C'].forEach(function (a) {
      out += '<div class="cell ' + (f.abc && f.abc.abc === a ? 'hl' : '') + '" title="' + a + ' 类：' + (d.abc[a] || 0) + ' 个对象">' + a + ' 类 <b>' + (d.abc[a] || 0) + '</b></div>';
    });
    return out + '</div>';
  }
  function quadGridMini(kind, code) {
    var f = M.of(kind, code), d = M.dist(kind);
    return '<div class="quadgrid">' + QUADS.map(function (q, i) {
      return '<div class="cell q' + i + ' ' + (f.kraljic.quad === q ? 'hl' : '') + '" title="' + q + '：' + (d.quad[q] || 0) + ' 个对象">' + q + ' <b>' + (d.quad[q] || 0) + '</b></div>';
    }).join('') + '</div>';
  }

  /* ---------- 详情抽屉模块：两阶段分析 ---------- */
  function detailSection(kind, code) {
    var f = M.of(kind, code), kr = f.kraljic, ai = M.aiRead(kind, code), rel = M.related(kind, code), his = M.history(kind, code);
    var steps = ['① 第一阶段 ' + (kind === 'sup' ? 'ABC' : 'ABC+XYZ') + ' 分类', '② 第一层标签与依据', '③ 卡拉杰克评分（利润影响 / 供应风险）', '④ 四象限结论', '⑤ AI 综合解读'];
    var h = '<div class="ev-sec" style="border-left-color:var(--brand)"><div class="k">价值分类与采购组合定位（两阶段模型分析）' +
      ' <span class="ev-btn" data-mev="kraljic|' + kind + '|' + code + '">查看完整证据链</span></div><div class="v">' +
      '<div class="steps" style="margin-bottom:10px">' + steps.map(function (s, i) { return '<span class="step done">' + (i + 1) + '. ' + U.esc(s.replace(/^[①②③④⑤]\s*/, '')) + '</span>'; }).join('') + '</div>';
    /* ① 第一阶段 */
    h += '<div class="grid c2"><div><div class="mini-h">第一阶段：' + (kind === 'sup' ? 'ABC 分类' : 'ABC + XYZ 分类') + '</div>' +
      (kind === 'sup' ? abcGridMini(kind, code) : nineGridMini(kind, code)) +
      '<div class="tbl-cap">' + (kind === 'sup' ? '供应商只做 ABC（采购金额贡献），不做 XYZ 需求波动标签' : '九宫格：行=ABC（价值贡献），列=XYZ（需求稳定性）') + '</div></div>' +
      '<div><div class="mini-h">第二阶段：卡拉杰克四象限</div>' + quadGridMini(kind, code) +
      '<div class="tbl-cap">利润影响 ' + (kr.value === null ? '—' : kr.value + ' 分') + '｜供应风险 ' + (kr.risk === null ? '—' : kr.risk + ' 分') + '｜分界值 ' + M.split + '</div></div></div>';
    /* ② 标签与依据 */
    h += '<div class="mini-h" style="margin-top:10px">第一层标签与依据</div>' +
      U.table({ head: ['阶段', '结论', '依据', '证据'], rows: [
        ['ABC', f.abc ? f.abc.abc + ' 类' : '—', f.abc ? (M.cfg.abc.basis[kind] + '；累计贡献 ' + f.abc.cum + '%，排名 ' + f.abc.rank + '/' + M.listOf(kind).length) : '缺数据', '<span class="ev-btn" data-mev="abc|' + kind + '|' + code + '">查看证据链</span>'],
        ['XYZ', kind === 'sup' ? '不适用（供应商不做 XYZ）' : (f.xyz ? f.xyz.xyz + (f.xyz.xyz === '—' ? '' : ' 类') : '—'), kind === 'sup' ? '按设计要求，供应商仅做 ABC 分类' : (f.xyz ? f.xyz.why : '缺数据'), kind === 'sup' ? '—' : '<span class="ev-btn" data-mev="xyz|' + kind + '|' + code + '">查看证据链</span>']
      ], cls: 'compact', raw: true });
    /* ③ 评分 */
    if (kr.value === null) {
      h += '<div class="tip" style="margin-top:8px">' + U.esc(kr.gap || '缺少必要数据') + '</div>';
    } else {
      h += '<div class="mini-h" style="margin-top:10px">卡拉杰克评分明细（因素 × 权重 → 贡献）</div>' +
        U.table({ head: ['维度', '评价因素', '权重(%)', '得分', '贡献', '取值说明'], rows: kr.valueFactors.concat(kr.riskFactors).map(function (x) {
          return [(kr.valueFactors.indexOf(x) >= 0 ? '利润影响' : '供应风险'), x.name, x.weight, x.score, x.contrib, x.detail];
        }), cls: 'compact' });
      /* ④ 四象限结论 */
      h += '<div class="tip" style="margin-top:8px">结论：<b>' + U.esc(kr.quad) + '</b>（利润影响 ' + kr.value + ' / 供应风险 ' + kr.risk + '，分界值 ' + M.split + '）｜' +
        U.esc(M.cfg.kraljic.rules.quad[M.QUAD_KEY[kr.quad]]) + '。第一阶段标签 ' + U.esc(f.firstStageLabel) + ' 仅为输入之一，未直接映射象限。</div>';
    }
    /* ⑤ AI 解读 */
    h += '<div class="mini-h" style="margin-top:10px">AI 综合解读 <span class="ev-btn" data-mev="ai|' + kind + '|' + code + '">查看解读依据</span></div>' +
      '<ul>' + ai.text.map(function (t) { return '<li>' + U.esc(t) + '</li>'; }).join('') + '</ul>' +
      (ai.lack.length ? '<div class="tip">依据不足 / 待确认：' + U.esc(ai.lack.join('；')) + '</div>' : '');
    /* 关联对象分类 */
    if (rel.items.length) {
      h += '<div class="mini-h" style="margin-top:10px">关联对象及其分类（跨画像）</div>' +
        U.table({ head: ['对象', '名称', '关系', (kind === 'sup' ? 'ABC' : '九宫格'), '卡拉杰克'], rows: rel.items.map(function (it) {
          return [it.code, it.name, it.rel, it.nine, it.quad];
        }), note: '点击左侧节点可跳转对应画像（关系路径均有模拟数据支持）' });
    }
    if (rel.concentration) {
      h += '<div class="tip" style="margin-top:8px">供应集中风险：' + U.esc(rel.concentration.text) +
        '（关系路径：' + U.esc((kind === 'sku' ? code : rel.concentration.sup) + ' → ' + rel.concentration.mats.join('/') + ' → 供应商 ' + rel.concentration.sup) + '）</div>';
    }
    /* 历史 */
    h += '<div class="mini-h" style="margin-top:10px">分类历史与模型版本' +
      ' <span class="ev-btn" data-mev="kraljic|' + kind + '|' + code + '">查看当期参数与依据</span></div>' +
      U.table({ head: ['时间', '模型版本', '变更', '变更前', '变更后', '操作'], rows: his.map(function (x) { return [x.at, x.version, x.change, x.before, x.after, x.by]; }),
        note: '模型修改产生新版本；历史结果保留当时的参数版本、数据范围与计算时间（演示记录）' });
    h += '</div></div>';
    return h;
  }

  /* 证据链入口（一次注册） */
  var hooked = false;
  function hook() {
    if (hooked) return; hooked = true;
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mev]'); if (!b) return;
      var p = b.dataset.mev.split('|'), stage = p[0], kind = p[1], code = p[2];
      var f = M.of(kind, code), title = M.nameOf(kind, code);
      if (stage === 'abc') U.showEvidence('ABC 分类依据 · ' + code, M.evAbc(kind, code), '正常', '', U.tag('第一阶段 · ABC', 'b'));
      else if (stage === 'xyz') U.showEvidence('XYZ 分类依据 · ' + code, M.evXyz(kind, code), '正常', '', U.tag('第一阶段 · XYZ', 'b'));
      else if (stage === 'kraljic') U.showEvidence('卡拉杰克定位依据 · ' + code, M.evKraljic(kind, code), f.kraljic.value === null ? '数据缺口' : '正常', f.kraljic.gap || '', U.tag('第二阶段 · 卡拉杰克', 'b'));
      else if (stage === 'ai') {
        var ai = M.aiRead(kind, code), kr = f.kraljic;
        U.showEvidence('AI 解读依据 · ' + code, B.EV.EV('两阶段模型结果 + 业务经营数据（演示）',
          ['第一阶段标签 ' + f.firstStageLabel + '（' + (f.abc ? f.abc.cum + '% 累计贡献' : '—') + '）',
            '第二阶段：利润影响 ' + (kr.value === null ? '—' : kr.value) + '，供应风险 ' + (kr.risk === null ? '—' : kr.risk) + '，象限 ' + kr.quad,
            '驱动因素（贡献最大的 3 项）：' + (kr.drivers.length ? kr.drivers.map(function (d) { return d.name + '(' + d.contrib + ')'; }).join('、') : '—')],
          '对象 ' + code + ' ' + title, '解读由规则生成：先陈述第一阶段结论，再陈述第二阶段最大贡献因素，最后给出象限策略方向',
          'AI 只解释模型结果与业务数据，不替代人工判断；数据不足时明确标注', '每条解读对应上述依据；策略方向取自四象限定义'), f.kraljic.value === null ? '数据缺口' : (M.cfg.abc ? '正常' : '正常'), '', U.tag('AI 解读', 'b'));
      }
    });
  }
  global.MVIEW = { distCard: distCard, detailSection: detailSection, hook: hook };
})(window);
