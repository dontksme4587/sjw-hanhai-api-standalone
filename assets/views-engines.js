/* ============================================================================
 * v0.6 新增：三引擎前台（数据引擎 / 指标引擎 / 知识图谱引擎）
 *   —— 严格体现三级递进：数据引擎 → 指标引擎 → 知识图谱引擎；
 *      遍历入口在业务建模，应用层在分析模型与策略。
 * ⚠ 全部为演示数据与模拟运行；页面明确标注哪些是模拟状态。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, B = global.MOCK, Z = global.BIZ, ENG = global.ENG;

  function tabs(tab, list) {
    return '<div class="tabs">' + list.map(function (t) {
      return '<span class="tab ' + (t.id === tab ? 'active' : '') + '" data-tab="' + t.id + '">' + U.esc(t.label) + '</span>';
    }).join('') + '</div>';
  }
  /* v0.12：页面顶部 = 标题 + 一句话 + 主操作 + 「页面说明」入口；长说明收进抽屉 */
  function head(title, brief, tags, longNote) {
    return U.pageHead({ title: title, brief: brief || '', tags: tags || [], longNote: longNote || '', moreId: 'ph-' + title });
  }
  var DEMO = U.tag('演示数据 · 未连接真实 SAP', 'demo');
  var SIM = U.tag('原型模拟运行', 'warn');

  /* ---------------- 三引擎递进状态条（三个引擎页面与 AI 工作空间共用） ---------------- */
  function strip(tab) {
    var st = ENG.stageStatus();
    var cls = function (s) {
      return s.indexOf('正常') >= 0 || s === '就绪' || s === '可用' ? 'ok' : (s.indexOf('异常') >= 0 ? 'bad' : 'warn');
    };
    return '<div class="eng-strip">' + st.map(function (s, i) {
      var clickable = tab === true;
      return (i ? '<div class="eng-arrow">→</div>' : '') +
        '<div class="eng-stage ' + cls(s.state) + (clickable ? ' clickable' : '') + '"' +
        (clickable ? ' data-enggo="' + s.view + '|' + s.tab + '"' : '') + ' title="' + U.esc(s.detail) + '">' +
        '<div class="es-no">' + U.esc(s.no) + '</div><div class="es-name">' + U.esc(s.name) + '</div>' +
        '<div class="es-state">' + U.statusTag(s.state) + '</div><div class="es-detail">' + U.esc(s.detail) + '</div></div>';
    }).join('') + '</div>' +
      '<div class="tbl-cap">三引擎为<b>严格递进</b>关系：数据引擎完成并产生有效数据版本 → 指标引擎才能计算 → 知识图谱引擎才能构建/更新 → 分析模型与策略才可基于<b>已构建且有效</b>的图谱开展分析。上游未就绪时下游必须标记阻塞，不得冒充有效结果。</div>';
  }

  /* ============================ 1. 数据引擎 ============================ */
  var DE_TABS = [{ id: 'jobs', label: '任务列表与分类' }, { id: 'monitor', label: '运行监控' }, { id: 'versions', label: '数据版本' }, { id: 'logs', label: '执行日志' }];
  var DE_F = { dom: '' };

  function deJobs() {
    var dom = DE_F.dom;
    var rows = ENG.dataJobs().filter(function (j) { return !dom || j.domain === dom; });
    var doms = ENG.dataJobs().map(function (j) { return j.domain; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var byDom = {};
    ENG.dataJobs().forEach(function (j) { byDom[j.domain] = (byDom[j.domain] || 0) + 1; });
    return '<div class="filters"><select id="de-dom"><option value="">全部数据域</option>' +
      doms.map(function (d) { return '<option ' + (dom === d ? 'selected' : '') + '>' + U.esc(d) + '（' + byDom[d] + '）</option>'; }).join('') +
      '</select><span class="ev-note">数据域：' + doms.map(function (d) { return d + ' ' + byDom[d]; }).join(' · ') + '｜JOB 需能追溯到数据源、业务对象与数据范围</span></div>' +
      U.table({ head: ['任务编码', '任务名称', '数据域', '业务对象', '数据源', '方式', '排程', '最近执行', '状态', '产出数据版本', '操作'],
        rows: rows.map(function (j) {
          return [j.id, j.name, j.domain, j.obj.join(' / '), j.source, j.mode, j.schedule, j.last,
            U.statusTag(j.status), j.ver || '—',
            '<span class="btn sm ghost" data-djob="' + j.id + '">日志</span>' +
            (j.status === '失败' ? ' <span class="btn sm primary" data-dretry="' + j.id + '">失败重试</span>' :
              ' <span class="btn sm primary" data-drun="' + j.id + '">手动发起</span>') +
            (j.status === '执行中' ? ' <span class="btn sm ghost" data-dstop="' + j.id + '">终止</span>' : '') +
            ' <span class="btn sm ghost" data-dsch="' + j.id + '">排程开关</span>'];
        }), raw: true,
        note: '共 ' + rows.length + ' 个 JOB（' + ENG.dataJobs().length + ' 个）｜「手动发起 / 失败重试 / 终止 / 排程开关」为原型模拟，不触发真实作业' });
  }
  function deMonitor() {
    var js = ENG.dataJobs();
    var ok = js.filter(function (j) { return j.status === '成功'; }).length;
    var bad = js.filter(function (j) { return j.status === '失败'; }).length;
    var other = js.length - ok - bad;
    return U.statBar([{ label: 'JOB 总数', value: js.length, sub: '数据域 ' + js.map(function (j) { return j.domain; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).length + ' 个' },
      { label: '成功', value: ok, sub: '最近执行均在今日' },
      { label: '失败', value: bad, tone: bad ? 'bad' : 'ok', sub: bad ? js.filter(function (j) { return j.status === '失败'; }).map(function (j) { return j.id; }).join('/') : '无' },
      { label: '其他', value: other, sub: '执行中 / 已终止' }]) +
      U.donut({ series: [{ name: '成功', value: ok }, { name: '失败', value: bad }, { name: '其他', value: other }], unit: '个', note: 'JOB 状态分布（原型模拟）' }) +
      '<div class="mini-h">运行失败与下游影响</div>' +
      U.table({ head: ['任务', '状态', '失败原因', '重试', '影响的下游', '最近成功时间', '操作'],
        rows: js.filter(function (j) { return j.status === '失败'; }).map(function (j) {
          return [j.id + ' ' + j.name, U.statusTag(j.status), j.err || j.note, (j.retry || 0) + ' 次',
            j.impact || '—', j.lastOK, '<span class="btn sm primary" data-dretry="' + j.id + '">失败重试</span>'];
        }), raw: true, note: '失败任务必须显示失败环节、原因及受影响的下游模块；下游不得使用该域数据冒充有效结果' });
  }
  function deVersions() {
    return U.table({ head: ['数据版本', '生成时间', '批次类型', '是否完整', '状态', '覆盖范围', '产出 JOB', '说明'],
      rows: ENG.dataVersions().map(function (v) {
        return [v.v, v.at, v.kind, v.complete ? '完整' : '不完整', U.statusTag(v.complete ? '正常' : '预警'), v.scope, v.jobs.join(' / '), v.note];
      }), raw: true, note: '数据引擎的输出是供后续业务处理使用的<b>实际数据及其版本信息</b>；不完整批次不得替换最近完整有效版本' }) +
      '<div class="mini-h">影响传导</div>' +
      U.table({ head: ['批次', '缺失域', '受影响的下游任务', '当前处理'], rows: [
        ['DATA-2026-12-11-A', '业务单据 · 委外订单', 'JOB-M02（材料类指标计算）→ JOB-K02（图谱增量更新）→ 材料卡拉杰克分析', '标记「部分有效 · 未生效」，等待委外域补齐后重算'],
        ['DATA-2026-12-11-B（补齐后）', '—', '由重试产生，可重新触发指标与图谱', '用户触发：失败重试 → 指标重算 → 图谱增量更新']
      ], note: '下游任务不能使用未完成、失败或过期的上游结果冒充有效结果' });
  }
  function deLogs() {
    return U.statBar([
      { label: '今日执行记录', value: ENG.dataRecords().filter(function (r) { return r.at.indexOf('2026-12-11') === 0; }).length, sub: '含 1 次失败' },
      { label: '成功', value: ENG.dataRecords().filter(function (r) { return r.status === '成功'; }).length },
      { label: '失败/终止', value: ENG.dataRecords().filter(function (r) { return r.status !== '成功'; }).length, tone: 'warn' },
      { label: '失败重试', value: ENG.dataJobs().some(function (j) { return j.id === 'JOB-D04' && !j.err && j.status === '成功'; }) ? '已补齐' : '待处理', sub: '委外订单域' }]) +
      U.table({ head: ['执行时间', '任务', '状态', '影响行数', '异常原因', '说明'],
        rows: ENG.dataRecords().map(function (r) { return [r.at, r.job, U.statusTag(r.status), r.rows, r.err || '—', r.note]; }), raw: true,
        note: '执行日志按时间倒序；异常原因与影响范围必须写明' });
  }
  U.register('dataengine', {
    title: '数据引擎', crumb: 'AI采购与供应链策略平台 · 三引擎 · 数据引擎（一级推进）',
    tabs: DE_TABS,
    render: function (p, tab) {
      tab = tab || 'jobs';
      var body = tab === 'jobs' ? deJobs() : tab === 'monitor' ? deMonitor() : tab === 'versions' ? deVersions() : deLogs();
      return head('数据引擎', '统一管理所有数据接入与处理 JOB；输出可供下游使用的实际数据及其版本。', [U.tag('三引擎', 'b'), U.tag('一级推进', 'b'), DEMO, SIM],
        '职责：<b>统一管理平台所有数据接入与数据处理 JOB</b>（从「数据接入与治理」中独立出来）。输出＝可供后续业务处理使用的<b>实际数据及其版本</b>。<br><br>' +
        '<b>严格递进</b>：数据引擎完成并产生有效数据版本 → 指标引擎才能计算 → 知识图谱引擎才能构建 / 更新 → 分析模型与策略才可基于<b>已构建且有效</b>的图谱开展分析。上游未就绪时下游必须标记阻塞，不得冒充有效结果。<br><br>' +
        '<b>信息分层</b>：首屏保留 JOB 状态、失败项与最近运行；连接配置、增量水位、限流、执行日志按需展开。') +
        tabs(tab, DE_TABS) + body;
    },
    after: function (host, p, tab) {
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('dataengine', { tab: t.dataset.tab }); }; });
      var sel = U.$('#de-dom', host); if (sel) sel.onchange = function () { DE_F.dom = sel.value; U.paintView(); };
      U.$$('[data-enggo]', host).forEach(function (b) { b.onclick = function () { var a = b.dataset.enggo.split('|'); U.go(a[0], { tab: a[1] }); }; });
      U.$$('[data-drun]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var j = ENG.runDataJob(b.dataset.drun); U.toast('已模拟发起 ' + j.id + '：' + j.status); U.paintView(); }; });
      U.$$('[data-dretry]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var j = ENG.retryDataJob(b.dataset.dretry);
          U.toast('失败重试成功：' + j.id + ' 委外订单域已补齐 → 产生完整批次 ' + ENG.dataLive() + '。请到「指标引擎 → 计算 JOB」重新计算 JOB-M02');
          U.paintView();
        };
      });
      U.$$('[data-dstop]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); ENG.stopDataJob(b.dataset.dstop); U.toast('已终止该任务（演示）'); U.paintView(); }; });
      U.$$('[data-dsch]', host).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var j = ENG.toggleSchedule(b.dataset.dsch); U.toast('排程状态：' + j.schedule); U.paintView(); }; });
      U.$$('[data-djob]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var j = ENG.dataJobs().filter(function (x) { return x.id === b.dataset.djob; })[0];
          var recs = ENG.dataRecords().filter(function (r) { return r.job === j.id; });
          U.drawer({ title: U.esc('任务执行记录 · ' + j.id), tag: U.statusTag(j.status), body: U.table({ head: ['执行时间', '状态', '影响行数', '异常原因', '说明'], rows: recs.map(function (r) { return [r.at, r.status, r.rows, r.err || '—', r.note]; }), note: '数据源 ' + j.source + '｜业务对象 ' + j.obj.join(' / ') + '｜方式 ' + j.mode + '｜排程 ' + j.schedule }) });
        };
      });
    }
  });

  /* ============================ 2. 指标引擎 ============================ */
  var ME_TABS = [{ id: 'catalog', label: '指标目录' }, { id: 'define', label: '指标定义与依赖' }, { id: 'rels', label: '指标关系' }, { id: 'jobs', label: '计算 JOB' }, { id: 'versions', label: '结果与版本' }];
  var ME_F = { cat: '', obj: '' };

  function meCatalog() {
    var list = ENG.metrics();
    if (ME_F.cat) list = list.filter(function (m) { return m.cat === ME_F.cat; });
    if (ME_F.obj) list = list.filter(function (m) { return m.objs.indexOf(ME_F.obj) >= 0; });
    var cats = ENG.metrics().map(function (m) { return m.cat; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var byObj = { sup: 0, mat: 0, sku: 0 };
    ENG.metrics().forEach(function (m) { byObj[m.objs[0]]++; });
    return '<div class="filters"><select id="me-cat"><option value="">全部分类</option>' + cats.map(function (c) { return '<option ' + (ME_F.cat === c ? 'selected' : '') + '>' + U.esc(c) + '</option>'; }).join('') + '</select>' +
      '<span class="btn sm ' + (ME_F.obj === '' ? 'primary' : 'ghost') + '" data-meobj="">全部对象</span>' +
      '<span class="btn sm ' + (ME_F.obj === 'sup' ? 'primary' : 'ghost') + '" data-meobj="sup">供应商 ' + byObj.sup + '</span>' +
      '<span class="btn sm ' + (ME_F.obj === 'mat' ? 'primary' : 'ghost') + '" data-meobj="mat">材料 ' + byObj.mat + '</span>' +
      '<span class="btn sm ' + (ME_F.obj === 'sku' ? 'primary' : 'ghost') + '" data-meobj="sku">SKU ' + byObj.sku + '</span>' +
      '<span class="ev-note">共 ' + ENG.metrics().length + ' 项指标｜分类 ' + cats.length + ' 类</span></div>' +
      U.table({ head: ['指标编码', '指标名称', '分类', '适用对象', '单位', '计算方向', '数据依赖', '指标依赖', '状态', '操作'],
        rows: list.map(function (m) {
          var v = ENG.metricValue(m.id, ENG.objsOfKind(m.objs[0])[0]);
          return [m.id, m.name, m.cat, m.objs.map(function (o) { return ({ sup: '供应商', mat: '材料', sku: 'SKU' })[o]; }).join(' / '), m.unit,
            m.dir === 'up' ? '正向（越大越好）' : m.dir === 'down' ? '反向（越小越好）' : '区间最优 ' + JSON.stringify(m.band),
            m.dep.data.join(' / '), m.dep.metrics.length ? m.dep.metrics.join(' / ') : '—',
            ENG.metricReady(m.id) ? U.statusTag('正常') : U.statusTag('阻塞'),
            '<span class="btn sm ghost" data-mval="' + m.id + '">指标值</span>'];
        }), raw: true,
        note: '指标 = 基于已建模业务对象及属性，将原始业务数据转换为可计算、可复用的量化结果；可被分析模型、画像与策略复用' });
  }
  function meDefine() {
    return '<div class="tip" style="margin-bottom:10px">指标定义包含：编码 / 业务含义 / 计算公式 / 适用对象 / 数据依赖 / 指标依赖 / 计算方向。点击「指标值」可看到该指标在全部对象上的实际取值与分布范围（评分依据来自真实分布，不凭空给分）。</div>' +
      ENG.metrics().map(function (m) {
        return '<div class="card" style="margin-bottom:10px"><h3>' + U.esc(m.id + ' · ' + m.name) + ' ' + U.tag(m.cat) + ' ' + U.esc(m.unit) +
          (ENG.metricReady(m.id) ? '' : ' ' + U.statusTag('阻塞')) + '</h3>' +
          '<div class="tbl-cap">业务含义：' + U.esc(m.meaning) + '</div>' +
          '<div class="tbl-cap">计算公式：<span class="mono">' + U.esc(m.formula) + '</span></div>' +
          '<div class="tbl-cap">数据依赖：' + U.esc(m.dep.data.join(' · ')) + '｜指标依赖：' + U.esc(m.dep.metrics.join(' · ') || '无') +
          '｜来源：' + U.esc(m.src) + '</div>' +
          '<div class="tbl-cap">' + ENG.metrics().filter(function (x) { return m.dep.metrics.indexOf(x.id) >= 0; }).map(function (x) {
            return '依赖指标 ' + x.id + ' ' + x.name + '（' + x.unit + '）';
          }).join('；') + '</div></div>';
      }).join('');
  }
  function meRels() {
    var types = ENG.MET_TYPES;
    var byType = {};
    ENG.metricRels().forEach(function (r) { byType[r.type] = (byType[r.type] || 0) + 1; });
    return U.statBar(types.map(function (t) { return { label: t, value: byType[t] || 0, sub: '语义独立，不得混用' }; })) +
      '<div class="tip" style="margin-bottom:10px">⚠ 指标之间的关系<b>不能全部视为计算依赖</b>：计算依赖 / 业务关联 / 数学关系 / 影响关系必须分别标注语义与来源依据；<b>相关性不等于因果</b>。</div>' +
      U.table({ head: ['关系编码', '关系语义', '起点指标', '终点指标', '业务依据', '来源', '状态', '操作'],
        rows: ENG.metricRels().map(function (r) {
          var f = ENG.metricOf(r.from), t = ENG.metricOf(r.to);
          return [r.id, U.tag(r.type, r.type === '计算依赖关系' ? 'b' : ''), (f ? f.id + ' ' + f.name : r.from), (t ? t.id + ' ' + t.name : r.to),
            r.basis, r.src, r.status === '有效' ? U.statusTag('正常') : U.statusTag('待确认'),
            '<span class="btn sm ghost" data-mrel="' + r.id + '">详情</span>'];
        }), raw: true,
        note: '共 ' + ENG.metricRels().length + ' 条指标关系｜AI 推测关系必须标注「待确认」，不得与已确认业务事实混用（原型内可通过人工确认更新状态）' });
  }
  function meJobs() {
    return U.table({ head: ['任务编码', '任务名称', '适用对象', '指标数量', '数据依赖', '指标依赖', '排程', '最近执行', '状态', '产出指标版本', '操作'],
      rows: ENG.metricJobs().map(function (j) {
        return [j.id, j.name, j.obj, j.metrics.length, j.dep.data.join(' / '), j.dep.metrics.join(' / ') || '—', j.schedule, j.last,
          U.statusTag(j.status), j.ver || '—',
          '<span class="btn sm ghost" data-mjob="' + j.id + '">日志</span>' +
          (j.blocked && j.blocked.length ? ' <span class="btn sm primary" data-mrun="' + j.id + '">重新计算</span> <span class="btn sm ghost" data-mfix="1">按依赖顺序补齐</span>' : '')];
      }), raw: true,
      note: '不是所有指标都必须无条件定时计算：按指标定义、依赖关系与实际业务需求安排（本页排程为原型模拟）' }) +
      '<div class="mini-h">阻塞明细</div>' +
      U.table({ head: ['任务', '未就绪指标', '上游原因', '补齐路径', '影响'], rows: ENG.metricJobs().filter(function (j) { return j.blocked && j.blocked.length; }).map(function (j) {
        return [j.id, j.blocked.join(' / '), '数据引擎 JOB-D04（委外订单同步）失败 → 数据域缺失', '① 数据引擎失败重试 → ② 本任务重新计算 → ③ 图谱增量更新', j.note];
      }), note: '未就绪指标不对外提供数值（对外值为 null），也不进入图谱指标节点' });
  }
  function meVersions() {
    var live = ENG.metricVersions().filter(function (v) { return v.status.indexOf('当前有效') >= 0; })[0] || ENG.metricVersions()[0];
    return U.statBar([{ label: '当前指标版本', value: live.v }, { label: '依据数据版本', value: live.basedOn },
      { label: '就绪指标', value: live.ready + ' / 22', tone: live.blocked.length ? 'warn' : 'ok', sub: live.blocked.length ? '未就绪 ' + live.blocked.join('/') : '全部就绪' },
      { label: '历史版本', value: ENG.metricVersions().length - 1 }]) +
      U.table({ head: ['指标版本', '生成时间', '依据数据版本', '覆盖范围', '就绪', '未就绪', '状态', '说明'],
        rows: ENG.metricVersions().map(function (v) { return [v.v, v.at, v.basedOn, v.scope, v.ready + ' / 22', v.blocked.length ? v.blocked.join('/') : '—', U.statusTag(v.status.indexOf('当前有效') >= 0 ? '正常' : '历史'), v.note]; }),
        raw: true, note: '指标结果与版本成对保存，供模型与画像追溯「这个数字是什么时候、基于哪批数据算出来的」' }) +
      '<div class="mini-h">计算记录</div>' +
      U.table({ head: ['执行时间', '任务', '状态', '说明'], rows: ENG.metricRecords().map(function (r) { return [r.at, r.job, U.statusTag(r.status), r.note]; }), raw: true });
  }
  U.register('metricengine', {
    title: '指标引擎', crumb: 'AI采购与供应链策略平台 · 三引擎 · 指标引擎（二级推进）',
    tabs: ME_TABS,
    render: function (p, tab) {
      tab = tab || 'catalog';
      var ready = ENG.metrics().filter(function (m) { return ENG.metricReady(m.id); }).length;
      var body = tab === 'catalog' ? meCatalog() : tab === 'define' ? meDefine() : tab === 'rels' ? meRels() : tab === 'jobs' ? meJobs() : meVersions();
      return head('指标引擎', '把业务对象与属性转换为可计算、可复用的指标（' + ENG.metrics().length + ' 项，就绪 ' + ready + ' 项）。', [U.tag('三引擎', 'b'), U.tag('二级推进', 'b'), DEMO, SIM],
        '职责：基于<b>已建模的业务对象及其属性</b>，把原始业务数据转换为可计算、可复用的业务指标。<b>上游数据未就绪时，对应指标保持「未就绪」</b>，不参与图谱构建。<br><br>' +
        '<b>语义要求</b>：指标之间的关系不能全部视为计算依赖——计算依赖 / 业务关联 / 数学关系 / 影响关系必须分别标注语义与来源依据，<b>相关性不等于因果</b>。<br><br>' +
        '<b>信息分层</b>：首屏保留指标目录、就绪状态与关键依赖异常；指标公式、计算过程、完整依赖与版本进入详情。') +
        tabs(tab, ME_TABS) + body;
    },
    after: function (host, p, tab) {
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('metricengine', { tab: t.dataset.tab }); }; });
      var sel = U.$('#me-cat', host); if (sel) sel.onchange = function () { ME_F.cat = sel.value; U.paintView(); };
      U.$$('[data-meobj]', host).forEach(function (b) { b.onclick = function () { ME_F.obj = b.dataset.meobj; U.paintView(); }; });
      U.$$('[data-enggo]', host).forEach(function (b) { b.onclick = function () { var a = b.dataset.enggo.split('|'); U.go(a[0], { tab: a[1] }); }; });
      U.$$('[data-mval]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var m = ENG.metricOf(b.dataset.mval), kind = m.objs[0], codes = ENG.objsOfKind(kind);
          var rg = ENG.metricRange(m.id);
          U.drawer({
            title: U.esc('指标值 · ' + m.id + ' ' + m.name), tag: ENG.metricReady(m.id) ? U.tag('正常') : U.tag('阻塞'),
            body: '<div class="tbl-cap">业务含义：' + U.esc(m.meaning) + '</div>' +
              '<div class="tbl-cap">计算公式：<span class="mono">' + U.esc(m.formula) + '</span>｜单位 ' + U.esc(m.unit) + '｜方向 ' + U.esc(m.dir === 'up' ? '正向' : m.dir === 'down' ? '反向' : '区间最优') + '</div>' +
              U.table({ head: ['对象', '名称', '指标值(' + m.unit + ')', '10 分制评分', '评分依据'], rows: codes.map(function (c) {
                var s = ENG.scoreOf(m.id, c);
                return [c, (kind === 'sup' ? B.SUP_MAP[c].name : kind === 'sku' ? B.SKU_MAP[c].name : B.MAT_MAP[c].name),
                  s.raw === null ? '—（依据不足）' : U.num(s.raw, 2), s.score, s.basis];
              }), note: '分布范围：' + U.num(rg.lo, 2) + ' ~ ' + U.num(rg.hi, 2) + '（n=' + rg.n + '）｜评分由该分布与方向规则推导，非人工赋值' })
          });
        };
      });
      U.$$('[data-mrel]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var r = ENG.metricRels().filter(function (x) { return x.id === b.dataset.mrel; })[0];
          var f = ENG.metricOf(r.from), t = ENG.metricOf(r.to);
          U.drawer({ title: U.esc('指标关系 · ' + r.id), tag: U.tag(r.type, r.type === '计算依赖关系' ? 'b' : r.status !== '有效' ? 'warn' : ''), body: U.table({ head: ['项', '内容'], rows: [
            ['关系语义', r.type], ['起点指标', f ? f.id + ' ' + f.name + '（' + f.unit + '）' : r.from], ['终点指标', t ? t.id + ' ' + t.name : r.to],
            ['业务依据', r.basis], ['来源', r.src], ['状态', r.status], ['说明', r.confirm || '可作为已确认的业务依据使用']
          ], note: '指标关系语义必须独立标注；AI 推测关系不得作为业务事实' }) });
        };
      });
      U.$$('[data-mrun]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var j = ENG.runMetricJob(b.dataset.mrun);
          U.toast(j.blocked && j.blocked.length ? '上游仍未就绪：' + j.blocked.join('/') + ' → 请先在数据引擎「失败重试」委外订单域' :
            '已重新计算 ' + j.id + '：指标全部就绪 → 产生 ' + ENG.metricVersions()[0].v + '。请到「知识图谱引擎」执行增量更新');
          U.paintView();
        };
      });
      U.$$('[data-mfix]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          if (!ENG.dataComplete()) ENG.retryDataJob('JOB-D04');
          ENG.runMetricJob('JOB-M02');
          ENG.runGraphJob('JOB-K02');
          U.toast('已按依赖顺序补齐：数据引擎失败重试 → 指标重算 → 图谱增量更新 → 当前图谱 ' + ENG.currentGraph().v +
            '（指标节点 ' + ENG.currentGraph().metricReady + '/22）→ 材料卡拉杰克分析已解锁');
          U.paintView();
        };
      });
      U.$$('[data-mjob]', host).forEach(function (b) {
        b.onclick = function (e) { e.stopPropagation(); var j = ENG.metricJobs().filter(function (x) { return x.id === b.dataset.mjob; })[0];
          U.drawer({ title: U.esc('计算记录 · ' + j.id), tag: U.statusTag(j.status), body: U.table({ head: ['执行时间', '任务', '状态', '说明'], rows: ENG.metricRecords().filter(function (r) { return r.job === j.id; }).map(function (r) { return [r.at, r.job, r.status, r.note]; }), note: j.note }) }); };
      });
    }
  });

  /* ============================ 3. 知识图谱引擎 ============================ */
  /* v0.14：新增「实例准备」页签——承接原「业务对象建模 → 实际建模」的职能（实例与关系生成），与图谱构建分两步 */
  var KG_TABS = [{ id: 'prep', label: '实例准备（原实际建模）' }, { id: 'build', label: '图谱构建任务' }, { id: 'nodes', label: '节点构成' }, { id: 'rels', label: '关系定义与实例' }, { id: 'viz', label: '图谱可视化与查询' }, { id: 'checks', label: '构建检查' }, { id: 'verlog', label: '版本与日志' }];
  var KG_F = { pick: 'mat|M001', sel: null, edge: null, src: '', pend: false, kw: '', _t: null };

  function kgBuild() {
    var gm = ENG.graphModel();
    return U.statBar([{ label: '当前图谱版本', value: ENG.currentGraph().v, sub: ENG.currentGraph().status, tone: 'ok' },
      { label: '指标节点就绪', value: gm.totals.readyMetricNodes + ' / ' + gm.totals.metricNodes, tone: ENG.currentGraph().metricMissing.length ? 'warn' : 'ok', sub: ENG.currentGraph().metricMissing.length ? '缺 ' + ENG.currentGraph().metricMissing.join('/') : '全部就绪' },
      { label: '对象节点 / 关系', value: gm.totals.objNodes + ' / ' + gm.totals.objEdges, sub: '实例层' },
      { label: '构建方式', value: '全量 / 增量 / 定期校验', sub: '见下方任务列表' }]) +
      U.table({ head: ['任务编码', '构建方式', '排程', '最近执行', '状态', '产出图谱版本', '说明', '操作'],
        rows: ENG.graphJobs().map(function (j) {
          return [j.id, j.mode, j.schedule, j.last, U.statusTag(j.status), j.ver || '—', j.note,
            '<span class="btn sm ghost" data-kjob="' + j.id + '">日志</span> <span class="btn sm primary" data-krun="' + j.id + '">模拟运行</span>'];
        }), raw: true,
        note: '图谱构建必须通过「构建检查」；<b>上游未就绪时不得产生新版本</b>，失败不覆盖上一次有效图谱' }) +
      '<div class="mini-h">构建前置条件（三引擎依赖）</div>' +
      U.table({ head: ['前置输入', '来源', '当前状态'], rows: [
        ['对象定义 / 对象属性 / 关系定义', '业务对象建模（建模阶段维护）', '7 条关系定义 · 6 类对象类型'],
        ['实际对象数据 / 关系实例', '实际建模（' + ENG.bmState().current + '）', '当前有效模型基于 ' + ENG.bmRuns().filter(function (r) { return r.current; }).map(function (r) { return r.dataVer + '（' + r.deadline + '）'; }).join('；') + '；2026-12-11 定时建模失败（上游数据未完整生效，未覆盖上次有效模型）'],
        ['指标定义 / 指标结果 / 指标关系', '指标引擎（' + ENG.metricVersions()[0].v + '）', '就绪 ' + (22 - ENG.metricJobs().filter(function (j) { return j.blocked && j.blocked.length; }).reduce(function (a, j) { return a + j.blocked.length; }, 0)) + ' / 22']
      ], note: '知识图谱引擎的构建输入同时来自业务建模、数据引擎与实际建模、指标引擎；任一必要依赖缺失即标记缺失或未就绪' });
  }
  function kgNodes() {
    var gm = ENG.graphModel();
    var objType = {};
    gm.objNodes.forEach(function (n) { objType[n.type] = (objType[n.type] || 0) + 1; });
    return U.statBar([{ label: '类型层节点', value: gm.totals.typeNodes + gm.totals.metricNodes + gm.totals.strategyNodes, sub: '对象类型 ' + gm.totals.typeNodes + ' + 指标 ' + gm.totals.metricNodes + ' + 策略 ' + gm.totals.strategyNodes },
      { label: '实例层对象节点', value: gm.totals.objNodes, sub: '含 ' + Object.keys(objType).length + ' 种实体类型' },
      { label: '类型层边', value: gm.totals.typeEdges, sub: '指标归属 + 指标关系' },
      { label: '实例层关系', value: gm.totals.objEdges + gm.totals.strategyEdges, sub: '实际建模 ' + gm.totals.objEdges + ' + 策略适用 ' + gm.totals.strategyEdges }]) +
      '<div class="mini-h">类型层 · 业务对象类型</div>' +
      U.table({ head: ['类型节点', '名称', '实例数量'], rows: gm.typeNodes.map(function (n) { return [n.id, n.name, n.inst]; }), note: '对象类型来自「业务对象建模」，图谱只组织不重复定义' }) +
      '<div class="mini-h">类型层 · 指标节点（' + gm.totals.readyMetricNodes + ' / ' + gm.totals.metricNodes + ' 就绪）</div>' +
      U.table({ head: ['指标节点', '名称', '归属对象类型', '单位', '状态'], rows: gm.metricNodes.map(function (n) {
        return [n.id, n.name, n.belong, n.unit, n.ready ? U.statusTag('正常') : U.statusTag('缺失')];
      }), raw: true, note: '未就绪指标<b>不进入图谱</b>：图谱不能凭空生成指标节点（没有真实计算结果的内容标记为缺失）' }) +
      '<div class="mini-h">策略层 · 共建策略节点（' + gm.totals.strategyNodes + ' 个）</div>' +
      (gm.strategyNodes.length ? U.table({ head: ['策略节点', '名称', '版本', '策略状态', '验证状态', '生效范围'],
        rows: gm.strategyNodes.map(function (n) { return [n.id, n.label, n.meta.version, n.meta.status, n.meta.verify, n.meta.objects + ' 个对象']; }),
        note: '策略节点由「策略共建」形成；策略停用后其「策略 → 适用物料」关系标记「已失效」' })
        : '<div class="tbl-cap">尚无共建策略资产：在「策略共建」保存并发布策略后，执行「策略节点增量更新」（JOB-K04）即写入图谱（v0.10）。</div>') +
      '<div class="mini-h">实例层 · 实体类型分布</div>' +
      U.table({ head: ['实体类型', '节点数量'], rows: Object.keys(objType).sort(function (a, b) { return objType[b] - objType[a]; }).map(function (k) { return [k, objType[k]]; }) });
  }
  function kgRels() {
    var rs = ENG.relStats();
    return '<div class="tip" style="margin-bottom:10px">必须区分<b>关系定义</b>（建模阶段维护：允许存在什么样的关系）与<b>关系实例</b>（现实数据中实际存在的关系，由实际建模形成）。图谱只组织真实关系实例。</div>' +
      U.table({ head: ['关系定义', '关系名称', '起点 → 终点', '方向', '关系属性', '约束', '定义预期实例', '图谱实际实例', '一致性', '来源类型', '操作'],
        rows: rs.map(function (r) {
          return [r.id, r.name, r.from + ' → ' + r.to, r.dir, r.props, r.constraint, r.expect, r.graph,
            r.consistent ? U.statusTag('正常') : (r.expect === 0 ? U.statusTag('缺失') : U.statusTag('待确认')),
            r.srcKind, '<span class="btn sm ghost" data-krel="' + r.id + '">实例明细</span>'];
        }), raw: true,
        note: '共 ' + rs.length + ' 条关系定义｜定义预期与图谱实际不一致处已在明细中说明原因（不补造）' }) +
      '<div class="mini-h">差异说明</div>' +
      U.table({ head: ['关系定义', '差异', '原因说明'], rows: rs.filter(function (r) { return !r.consistent || r.missing; }).map(function (r) {
        return [r.id + ' ' + r.name, r.expect + ' → ' + r.graph, r.missing || r.gapNote || '—'];
      }), note: '差异必须如实说明：客户主数据未接入（RLD-04）、交易明细按代表性节点展开（RLD-06）' });
  }
  function kgViz() {
    var gm = ENG.graphModel();
    var p = KG_F.pick.split('|'), kind = p[0], code = p[1];
    var opts = ['mat|M001', 'mat|M003', 'sku|NB-A16', 'sup|S01', 'sup|S07'].map(function (x) {
      var k = x.split('|')[0], c = x.split('|')[1];
      var nm = k === 'mat' ? B.MAT_MAP[c].name : k === 'sku' ? B.SKU_MAP[c].name : B.SUP_MAP[c].name;
      return '<option value="' + x + '"' + (x === KG_F.pick ? ' selected' : '') + '>' + U.esc(({ mat: '材料', sku: 'SKU', sup: '供应商' })[k] + ' ' + c + ' ' + nm) + '</option>';
    }).join('');
    var objRels = B.GRAPH.edges.filter(function (e) { return e.from === code || e.to === code; });
    var objNode = B.GRAPH.nodes.filter(function (n) { return n.id === code; })[0] || {};
    var kindObj = kind === 'sup' ? 'sup' : kind;
    var myMetrics = ENG.metrics().filter(function (m) { return m.objs.indexOf(kindObj) >= 0; });
    /* 可视化：类型层（对象类型 + 指标节点）与实例层（对象实例 + 关系实例）示意 */
    var W = 780, H = 300, cxx = 90, cyy = H / 2;
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" style="max-width:100%">';
    svg += '<rect x="8" y="16" width="150" height="' + (H - 32) + '" rx="10" fill="rgba(47,99,224,.05)" stroke="rgba(47,99,224,.22)"/>';
    svg += '<text x="83" y="34" text-anchor="middle" font-size="11" fill="#2f63e0">类型层（定义）</text>';
    gm.typeNodes.slice(0, 3).forEach(function (n, i) { svg += '<circle cx="' + (44 + (i % 2) * 78) + '" cy="' + (64 + i * 28) + '" r="9" fill="#2f63e0" opacity=".85"/><text x="' + (44 + (i % 2) * 78) + '" y="' + (67 + i * 28) + '" text-anchor="middle" font-size="8" fill="#fff">型</text>'; });
    gm.metricNodes.slice(0, 6).forEach(function (n, i) {
      svg += '<circle cx="' + (44 + (i % 2) * 78) + '" cy="' + (148 + Math.floor(i / 2) * 26) + '" r="8" fill="' + (n.ready ? '#6f9dfb' : '#c02626') + '" opacity=".9"/><text x="' + (44 + (i % 2) * 78) + '" y="' + (151 + Math.floor(i / 2) * 26) + '" text-anchor="middle" font-size="7" fill="#fff">指</text>';
    });
    svg += '<text x="83" y="' + (H - 22) + '" text-anchor="middle" font-size="10" fill="#5b6b8c">对象类型 6 · 指标 22（就绪 ' + gm.totals.readyMetricNodes + '）</text>';
    svg += '<line x1="158" y1="' + cyy + '" x2="300" y2="' + cyy + '" stroke="#8e9bb0" stroke-dasharray="4 4"/>';
    svg += '<text x="229" y="' + (cyy - 8) + '" text-anchor="middle" font-size="10" fill="#5b6b8c">构建 / 更新</text>';
    svg += '<rect x="300" y="16" width="470" height="' + (H - 32) + '" rx="10" fill="rgba(18,163,122,.05)" stroke="rgba(18,163,122,.20)"/>';
    svg += '<text x="535" y="34" text-anchor="middle" font-size="11" fill="#0f8f6c">实例层（业务对象 + 关系实例）</text>';
    var ang = objRels.length || 1, R = 92, ox = 535, oy = 168;
    svg += '<circle cx="' + ox + '" cy="' + oy + '" r="15" fill="#0f8f6c"/><text x="' + ox + '" y="' + (oy + 4) + '" text-anchor="middle" font-size="9" fill="#fff">' + U.esc(code) + '</text>';
    objRels.slice(0, 12).forEach(function (e, i) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / Math.min(12, ang);
      var x2 = ox + Math.cos(a) * R, y2 = oy + Math.sin(a) * R;
      svg += '<line x1="' + ox + '" y1="' + oy + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + (e.status === '有效' ? 'rgba(15,143,108,.55)' : 'rgba(192,38,38,.5)') + '"' + (e.status === '有效' ? '' : ' stroke-dasharray="3 3"') + '/>';
      svg += '<circle cx="' + x2.toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="6" fill="' + (e.status === '有效' ? '#12a37a' : '#c02626') + '" opacity=".9"/>';
      svg += '<text x="' + x2.toFixed(1) + '" y="' + (y2 - 9).toFixed(1) + '" text-anchor="middle" font-size="7" fill="#5b6b8c">' + U.esc(e.rel.replace(/[（(].*?[)）]/g, '').slice(0, 8)) + '</text>';
    });
    svg += '<text x="535" y="' + (H - 22) + '" text-anchor="middle" font-size="10" fill="#5b6b8c">当前展示 ' + code + ' 的 ' + objRels.length + ' 条关系实例（虚线＝待确认）</text>';
    svg += '</svg>';
    return '<div class="filters"><label class="ob-k">对象查询</label><select id="kg-pick">' + opts + '</select>' +
      '<span class="ev-note">图谱可查询：对象节点 / 关系实例 / 指标节点 / 指标关联关系；节点与关系均带来源与依据</span></div>' +
      svg +
      '<div class="grid c2" style="margin-top:12px">' +
      '<div><div class="mini-h">对象节点 · ' + U.esc(code) + '</div>' + U.table({ head: ['项', '内容'], rows: [
        ['节点', code + ' ' + ({ mat: B.MAT_MAP[code] ? B.MAT_MAP[code].name : code, sku: B.SKU_MAP[code] ? B.SKU_MAP[code].name : code, sup: B.SUP_MAP[code] ? B.SUP_MAP[code].name : code })[kind]],
        ['实体类型', objNode.type || '—'], ['关系实例数', objRels.length],
        ['其中待确认', objRels.filter(function (e) { return e.status !== '有效'; }).length],
        ['来源类型', U.esc((function () { var t = {}; objRels.forEach(function (e) { t[e.srcType] = (t[e.srcType] || 0) + 1; }); return Object.keys(t).map(function (k) { return k + ' ' + t[k]; }).join(' · '); })())]
      ], cls: 'compact' }) + '</div>' +
      '<div><div class="mini-h">关系实例明细（通过图谱获取）</div>' + U.table({ head: ['关系', '方向', '对端节点', '来源类型', '依据', '状态'], rows: objRels.slice(0, 14).map(function (e) {
        var other = e.from === code ? e.to : e.from;
        return [e.rel, e.from === code ? '→' : '←', other, e.srcType, e.basis || e.src, e.status];
      }), note: '共 ' + objRels.length + ' 条｜图谱不是装饰性连线，而是可查询、可追溯的业务知识结构' }) + '</div></div>' +
      '<div class="mini-h">指标节点与取值（模型分析必须通过图谱获取）</div>' +
      U.table({ head: ['指标节点', '名称', '归属对象类型', '当前值', '单位', '状态'],
        rows: myMetrics.map(function (m) {
          var v = ENG.metricValue(m.id, code);
          return [m.id, m.name, m.objs.map(function (o) { return ({ sup: '供应商', mat: '材料', sku: 'SKU' })[o]; }).join('/'), v === null ? '—（' + (ENG.metricReady(m.id) ? '该对象无值' : '指标未就绪') + '）' : U.num(v, 2), m.unit, ENG.metricReady(m.id) ? U.statusTag('正常') : U.statusTag('缺失')];
        }), raw: true, note: '模型只能通过图谱获得这些指标节点及其关系，不能绕过图谱直接读取指标' }) +
      '<div class="mini-h">适用策略节点（v0.10）</div>' +
      (function () {
        var se = ENG.strategyEdges().filter(function (e) { return e.to === code; });
        var nodes = ENG.strategyNodes();
        return se.length ? U.table({ head: ['策略节点', '策略名称', '关系', '状态', '来源'], rows: se.map(function (e) {
          var n = nodes.filter(function (x) { return x.id === e.from; })[0] || { label: '', meta: {} };
          return [e.from, n.label, e.rel, e.status, e.src];
        }), note: '共 ' + se.length + ' 个共建策略覆盖该对象；策略停用后关系自动标记「已失效」' })
          : '<div class="tbl-cap">该对象暂无适用的共建策略（可在「策略共建」中形成并发布）。</div>';
      })();
  }
  /* ============ v0.13：图谱可视化与查询 —— 交互式实例层画布（节点聚焦 / 图例 / 筛选 / 联动） ============ */
  var KG_SRC_C = { '主数据关系': '#2563eb', '交易形成关系': '#0f8f6c', '规则推导关系': '#8e7cc3', 'AI推测关系': '#c02626' };
  function kgvName(id) {
    if (B.MAT_MAP[id]) return B.MAT_MAP[id].name;
    if (B.SKU_MAP[id]) return B.SKU_MAP[id].name;
    if (B.SUP_MAP[id]) return B.SUP_MAP[id].name;
    var n = B.GRAPH.nodes.filter(function (x) { return x.id === id; })[0];
    return n ? (n.label || id) : '';
  }
  function kgvType(id) {
    if (B.MAT_MAP[id]) return '材料';
    if (B.SKU_MAP[id]) return 'SKU';
    if (B.SUP_MAP[id]) return '供应商';
    var n = B.GRAPH.nodes.filter(function (x) { return x.id === id; })[0];
    return n ? (n.type || '对象') : '对象';
  }
  function kgvEdges(id) { return B.GRAPH.edges.filter(function (e) { return e.from === id || e.to === id; }); }
  function kgViz2() {
    var gm = ENG.graphModel();
    var p = (KG_F.pick || 'mat|M001').split('|'), kind = p[0], code = p[1];
    var opts = ['mat|M001', 'mat|M003', 'sku|NB-A16', 'sup|S01', 'sup|S07'].map(function (x) {
      var k = x.split('|')[0], c = x.split('|')[1];
      return '<option value="' + x + '"' + (x === KG_F.pick ? ' selected' : '') + '>' + U.esc(({ mat: '材料', sku: 'SKU', sup: '供应商' })[k] + ' ' + c + ' ' + kgvName(c)) + '</option>';
    }).join('');
    var selId = KG_F.sel || code, isReset = !KG_F.sel;
    var all = kgvEdges(selId);
    var srcF = KG_F.src || '', pend = !!KG_F.pend;
    var rels = all.filter(function (e) {
      if (srcF && e.srcType !== srcF) return false;
      if (pend && e.status === '有效') return false;
      return true;
    });
    var srcStat = {}; all.forEach(function (e) { srcStat[e.srcType] = (srcStat[e.srcType] || 0) + 1; });
    var pendN = all.filter(function (e) { return e.status !== '有效'; }).length;

    /* 画布：中心＝当前聚焦节点，外围＝其关系对端（最多 14 个） */
    var W = 900, H = 330, cx = W / 2, cy = H / 2 + 4, R = 116;
    var pos = {}; pos[selId] = [cx, cy];
    var show = rels.slice(0, 14);
    show.forEach(function (e, i) {
      var other = e.from === selId ? e.to : e.from;
      if (pos[other]) return;
      var a = -Math.PI / 2 + i * 2 * Math.PI / Math.max(1, Math.min(14, show.length));
      pos[other] = [cx + Math.cos(a) * R, cy + Math.sin(a) * R];
    });
    var nb = {}; all.forEach(function (e) { nb[e.from === selId ? e.to : e.from] = 1; });
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="kgv-canvas" preserveAspectRatio="xMidYMid meet">';
    show.forEach(function (e, i) {
      var a = pos[selId], b = pos[e.from === selId ? e.to : e.from]; if (!a || !b) return;
      var conf = e.status !== '有效', isSelEdge = KG_F.edge === i;
      svg += '<line class="kgv-edge" data-kgv-edge="' + i + '" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) +
        '" stroke="' + (KG_SRC_C[e.srcType] || '#8e9bb0') + '" stroke-width="' + (isSelEdge ? 3.2 : 1.6) + '" stroke-linecap="round"' +
        (conf ? ' stroke-dasharray="5 4"' : '') + ' opacity="' + (isSelEdge ? 1 : (KG_F.edge === null ? .85 : .35)) + '">' +
        '<title>' + U.esc(e.from + ' → ' + e.to + '｜' + e.rel + '｜' + e.srcType + '｜' + e.status + '｜依据：' + (e.basis || e.src)) + '</title></line>';
    });
    Object.keys(pos).forEach(function (id) {
      var q = pos[id], isSel = id === selId, linked = !!nb[id], r = isSel ? 21 : 13;
      svg += '<g class="kgv-node' + (isSel ? ' sel' : '') + '" data-kgv-node="' + U.esc(id) + '"' + (isSel || linked ? '' : ' opacity=".3"') +
        ' transform="translate(' + q[0].toFixed(1) + ',' + q[1].toFixed(1) + ')">' +
        '<circle r="' + r + '" fill="' + (isSel ? '#e8f0ff' : '#fff') + '" stroke="' + (isSel ? '#2563eb' : '#9fb0c9') + '" stroke-width="' + (isSel ? 2.6 : 1.2) + '"/>' +
        '<text class="kgv-lb' + (isSel ? ' sel' : '') + '" y="' + (r + 15) + '" text-anchor="middle">' + U.esc(id) + '</text>' +
        '<title>' + U.esc(id + ' ' + kgvName(id) + '｜' + kgvType(id) + '｜关系实例 ' + kgvEdges(id).length + ' 条') + '</title></g>';
    });
    svg += '</svg>';

    var legend = '<div class="kgv-legend"><div class="lg-t">关系来源</div>' +
      Object.keys(KG_SRC_C).map(function (k) { return '<div class="lg-r"><i style="background:' + KG_SRC_C[k] + '"></i>' + U.esc(k) + '</div>'; }).join('') +
      '<div class="lg-t">线型</div><div class="lg-r"><i class="lg-solid"></i>实线＝已确认</div><div class="lg-r"><i class="lg-dash"></i>虚线＝待确认</div></div>';

    var bar = '<div class="filters" style="flex-wrap:wrap"><label class="ob-k">对象查询</label><select id="kg-pick" data-kgv-pick>' + opts + '</select>' +
      '<label class="ob-k">来源类型</label><select data-kgv-src>' +
      ['', '主数据关系', '交易形成关系', '规则推导关系', 'AI推测关系'].map(function (x) { return '<option value="' + x + '"' + (srcF === x ? ' selected' : '') + '>' + (x || '全部') + '</option>'; }).join('') + '</select>' +
      '<select data-kgv-pend><option value="0"' + (pend ? '' : ' selected') + '>状态：全部</option><option value="1"' + (pend ? ' selected' : '') + '>仅看待确认</option></select>' +
      '<span class="btn sm ghost" data-kgv-reset>重置视角（回到 ' + U.esc(code) + '）</span>' +
      '<span class="ev-note">点击节点＝聚焦该节点（其余淡化）｜点击连线＝查看关系｜图例在画布右上角</span></div>';

    var kw = (KG_F.kw || '').toUpperCase();
    var rows = rels.filter(function (e) {
      if (!kw) return true;
      var other = e.from === selId ? e.to : e.from;
      return ((other + ' ' + kgvName(other)) + (e.basis || '') + (e.src || '') + e.rel).toUpperCase().indexOf(kw) >= 0;
    });
    var detail = '<div class="grid c2" style="margin-top:12px">' +
      '<div><div class="mini-h">对象节点 · ' + U.esc(selId) + (isReset ? '（中心）' : '（已聚焦）') + '</div>' +
      U.table({ head: ['项', '内容'], cls: 'compact', rows: [
        ['节点', selId + ' ' + (kgvName(selId) || '')], ['实体类型', kgvType(selId)],
        ['关系实例数', all.length], ['其中待确认', pendN],
        ['来源类型统计', Object.keys(srcStat).map(function (k) { return k + ' ' + srcStat[k]; }).join(' · ') || '—']
      ] }) +
      (B.MAT_MAP[selId] || B.SKU_MAP[selId] || B.SUP_MAP[selId]
        ? '<div class="actions"><span class="btn sm ghost" data-kgv-drawer="' + U.esc(selId) + '">打开对象画像</span></div>' : '') +
      '</div><div><div class="mini-h">关系实例明细（通过图谱获取）<span class="ev-note" style="margin-left:8px">共 ' + rels.length + ' 条' + (srcF || pend || kw ? '（已筛选）' : '') + '</span></div>' +
      '<div class="filters" style="margin-bottom:6px"><input data-kgv-kw placeholder="搜索对端节点编号 / 依据 / 关系" value="' + U.esc(KG_F.kw || '') + '" style="flex:1;min-width:180px">' +
      '<select data-kgv-termsrc><option value="">来源类型：全部</option>' + Object.keys(KG_SRC_C).map(function (k) { return '<option value="' + k + '"' + (srcF === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select>' +
      '<select data-kgv-termstate><option value="0">状态：全部</option><option value="1"' + (pend ? ' selected' : '') + '>仅待确认</option></select></div>' +
      U.table({ head: ['关系', '方向', '对端节点', '来源类型', '依据', '状态'],
        rows: rows.slice(0, 14).map(function (e) {
          var other = e.from === selId ? e.to : e.from;
          var basis = String(e.basis || e.src || '');
          return [e.rel, e.from === selId ? '→' : '←',
            '<span class="ev-btn" data-kgv-jump="' + U.esc(other) + '">' + U.esc(other) + ' ' + U.esc(kgvName(other)) + '</span>',
            e.srcType,
            '<span title="' + U.esc(basis) + '">' + U.esc(basis.slice(0, 26)) + (basis.length > 26 ? '…' : '') + '</span>',
            e.status];
        }), raw: true, note: '共 ' + rels.length + ' 条｜对端节点可点击聚焦；「依据」列悬停看全文；图谱是可查询、可追溯的业务知识结构' }) +
      '</div></div>';

    return bar + '<div class="kgv-stage">' + svg + legend + '</div>' +
      '<div class="tbl-cap">实例层（业务对象 + 关系实例）：当前中心 <b>' + U.esc(selId) + '</b>，展示 ' + show.length + ' 条关系实例' + (srcF || pend ? '（已筛选）' : '') + '；虚线＝待确认，不得与已确认事实混用。</div>' +
      detail +
      '<div class="mini-h">指标节点与取值（模型分析必须通过图谱获取）</div>' +
      U.table({ head: ['指标节点', '名称', '归属对象类型', '当前值', '单位', '状态'],
        rows: ENG.metrics().filter(function (m) { return m.objs.indexOf(kind === 'sup' ? 'sup' : kind) >= 0; }).map(function (m) {
          var v = ENG.metricValue(m.id, code);
          return [m.id, m.name, m.objs.map(function (o) { return ({ sup: '供应商', mat: '材料', sku: 'SKU' })[o]; }).join('/'),
            v === null ? '—（' + (ENG.metricReady(m.id) ? '该对象无值' : '指标未就绪') + '）' : U.num(v, 2), m.unit,
            ENG.metricReady(m.id) ? U.statusTag('正常') : U.statusTag('缺失')];
        }), raw: true, note: '模型只能通过图谱获得这些指标节点及其关系，不能绕过图谱直接读取指标' }) +
      '<div class="mini-h">适用策略节点</div>' +
      (function () {
        var se = ENG.strategyEdges().filter(function (e) { return e.to === code; });
        var nodes = ENG.strategyNodes();
        return se.length ? U.table({ head: ['策略节点', '策略名称', '关系', '状态', '来源'], rows: se.map(function (e) {
          var n = nodes.filter(function (x) { return x.id === e.from; })[0] || { label: '', meta: {} };
          return [e.from, n.label, e.rel, e.status, e.src];
        }), note: '共 ' + se.length + ' 个共建策略覆盖该对象；策略停用后关系自动标记「已失效」' })
          : '<div class="tbl-cap">该对象暂无适用的共建策略（可在「策略共建」中形成并发布）。</div>';
      })();
  }

  /* v0.13：图谱可视化页交互（document 级委托；状态存 KG_F，重绘走 U.paintView） */
  (function () {
    function hit(e, s) { var el = e.target.closest ? e.target.closest(s) : null; var v = U.$('#view'); return (el && v && v.contains(el)) ? el : null; }
    document.addEventListener('click', function (e) {
      var el;
      if ((el = hit(e, '[data-kgv-node]'))) { KG_F.sel = el.dataset.kgvNode; KG_F.edge = null; U.paintView(); return; }
      if ((el = hit(e, '[data-kgv-edge]'))) { KG_F.edge = +el.dataset.kgvEdge; U.paintView(); return; }
      if ((el = hit(e, '[data-kgv-reset]'))) { KG_F.sel = null; KG_F.edge = null; U.paintView(); return; }
      if ((el = hit(e, '[data-kgv-jump]'))) { KG_F.sel = el.dataset.kgvJump; KG_F.edge = null; U.paintView(); return; }
      if ((el = hit(e, '[data-kgv-drawer]'))) {
        var id = el.dataset.kgvDrawer;
        if (U.openProfile) U.openProfile(B.MAT_MAP[id] ? 'mat' : (B.SKU_MAP[id] ? 'sku' : 'sup'), id); else U.toast('该对象暂无画像入口');
        return;
      }
    });
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.hasAttribute) return;
      var v = U.$('#view'); if (!(v && v.contains(t))) return;
      if (t.hasAttribute('data-kgv-pick')) { KG_F.pick = t.value; KG_F.sel = null; KG_F.edge = null; U.paintView(); }
      else if (t.hasAttribute('data-kgv-src') || t.hasAttribute('data-kgv-termsrc')) { KG_F.src = t.value; U.paintView(); }
      else if (t.hasAttribute('data-kgv-pend') || t.hasAttribute('data-kgv-termstate')) { KG_F.pend = t.value === '1'; U.paintView(); }
    });
    document.addEventListener('input', function (e) {
      var t = e.target; if (!t || !t.hasAttribute || !t.hasAttribute('data-kgv-kw')) return;
      var v = U.$('#view'); if (!(v && v.contains(t))) return;
      KG_F.kw = t.value;
      clearTimeout(KG_F._t);
      KG_F._t = setTimeout(function () {
        U.paintView();
        var el = U.$('[data-kgv-kw]'); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (x) { } }
      }, 340);
    });
  })();

  /* v0.14：实例准备（原「业务对象建模 → 实际建模」的职能迁移落点） */
  function kgPrep() {
    var cur = ENG.bmState(), runs = ENG.bmRuns();
    var curRun = runs.filter(function (r) { return r.current; })[0] || {};
    var fail = runs.filter(function (r) { return r.status === '失败'; });
    return U.statBar([
      { label: '当前有效实例集', value: cur.current, sub: '基于数据版本 ' + (curRun.dataVer || '—') + '（数据截止 ' + (curRun.deadline || '—') + '）' },
      { label: '触发方式', value: cur.schedule, sub: '支持后台定时执行与手动触发' },
      { label: '准备历史', value: runs.length + ' 次', sub: '成功 ' + runs.filter(function (r) { return r.status === '成功'; }).length + ' · 失败 ' + fail.length },
      { label: '最近一次失败', value: fail.length ? fail[0].at : '无', tone: fail.length ? 'warn' : 'ok', sub: fail.length ? '未覆盖上一次有效实例集' : '—' }
    ]) +
      '<div class="tip">本页是<b>原「业务对象建模 → 实际建模」</b>的职能迁移落点：依据<b>已发布业务模型</b>与真实数据，<b>识别实际对象并生成实例</b>、<b>识别对象关系并生成关系实例</b>，为图谱构建提供输入。<b>它与「图谱构建」是两步，不合并为一个不可追溯的动作。</b></div>' +
      '<div class="actions" style="margin:10px 0"><span class="btn primary sm" data-bmbuild="1">手动执行实例准备</span>' +
      '<span class="btn sm ghost" data-bm-model>查看业务模型管理</span>' +
      '<span class="ev-note">记录：模型版本 / 数据来源 / 数据截止 / 构建批次 / 对象与关系数量 / 成功失败 / 异常与日志</span></div>' +
      U.table({ head: ['准备时间', '触发方式', '依据模型', '对象范围', '关系实例', '数据来源', '数据版本', '数据截止', '状态', '操作'],
        rows: runs.map(function (r, i) {
          return [r.at, r.mode, 'BM-PUR-01 V1.2 等 3 个模型', r.objs, r.rels, r.source, r.dataVer, r.deadline,
            r.status === '成功' ? U.statusTag(r.current ? '正常' : '已完成') : U.statusTag('失败'),
            '<span class="btn sm ghost" data-bmrun="' + i + '">详情</span>'];
        }), raw: true, note: '⚠ <b>模型已发布 ≠ 实例已生成 ≠ 图谱已构建</b>；失败不覆盖上一次有效实例集，历史记录全部保留' }) +
      '<div class="mini-h">与业务模型管理的接口（输入）</div>' +
      U.table({ head: ['输入项', '说明'], cls: 'compact', rows: [
        ['模型编码 / 版本', 'BM-PUR-01 V1.2 · BM-PLAN-01 V1.0 · BM-PROD-01 V0.3（记录所用模型版本以便追溯）'],
        ['对象类型引用', '仅使用已启用对象；缺失时记为异常并跳过，<b>不自行造对象</b>'],
        ['关系定义', '按关系定义识别实际关系；关系对象走两跳（如供应商 → 供货关系 → 材料）'],
        ['跨模型关联', '共享对象不重复生成实例；跨模型关系按关联定义生成']
      ] });
  }
  /* v0.14：实例准备页的交互（document 级委托） */
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-bmbuild],[data-bmrun],[data-bm-model]') : null;
    if (!b) return;
    var v = U.$('#view'); if (!(v && v.contains(b))) return;
    if (b.hasAttribute('data-bm-model')) { U.go('bizmodel', { tab: 'catalog' }); return; }
    if (b.hasAttribute('data-bmbuild')) {
      var r = ENG.runBuild('手动');
      U.toast(r.err ? ('实例准备失败：' + r.err) : ('实例准备成功 → 当前有效实例集 ' + r.ok + '（基于 ' + ENG.dataLive() + '）'));
      U.paintView(); return;
    }
    var idx = parseInt(b.getAttribute('data-bmrun'), 10), rr = ENG.bmRuns()[idx];
    if (!rr) return;
    U.drawer({ title: U.esc('实例准备记录 · ' + rr.at), tag: U.tag(rr.status, rr.status === '成功' ? 'ok' : 'bad'),
      body: U.table({ head: ['项', '内容'], cls: 'compact', rows: [
        ['触发方式', rr.mode], ['依据模型', 'BM-PUR-01 V1.2 等 3 个已发布模型'], ['对象范围', rr.objs], ['关系实例', rr.rels],
        ['数据来源', rr.source], ['数据版本', rr.dataVer], ['数据截止', rr.deadline], ['状态', rr.status], ['失败原因', rr.err || '—']
      ] }) });
  });

  function kgChecks() {
    var c = ENG.graphChecks();
    return '<div class="actions" style="margin-bottom:10px"><span class="btn primary sm" data-krun="JOB-K03">模拟校验</span>' +
      '<span class="ev-note">校验图谱与最新数据、指标结果是否一致；发现不一致时标记待处理，不自动覆盖已确认结果</span></div>' +
      U.table({ head: ['检查项', '结果', '状态', '定位 / 处理'], rows: c.map(function (x) { return [x.item, x.result, U.statusTag(x.state), x.locate]; }), raw: true,
        note: '通过 ' + c.filter(function (x) { return x.state === '通过'; }).length + ' 项 · 告警 ' + c.filter(function (x) { return x.state === '预警'; }).length + ' 项 · 待处理 ' + c.filter(function (x) { return x.state === '待处理'; }).length + ' 项 · 未通过 ' + c.filter(function (x) { return x.state === '未通过'; }).length + ' 项' }) +
      '<div class="mini-h">异常情况处置（必须体现上游失败对下游的阻断）</div>' +
      U.table({ head: ['异常场景', '系统行为', '当前状态'], rows: [
        ['数据接入失败', 'JOB-D04 失败 → 委外域数据缺失 → 数据版本标记「部分有效 · 未生效」', '已发生（可重试）'],
        ['指标计算失败', 'JOB-M02 部分成功 → MET-MGP 标记未就绪，对外值 = null，不进入图谱指标节点', '已发生（可重算）'],
        ['图谱构建失败', 'JOB-K02 初次尝试被中止 → 不产生新版本；KG-V1.3 标记「部分就绪」', '已发生（可增量更新）'],
        ['模型使用未就绪图谱', '依赖门直接拦截：材料卡拉杰克不可运行，并给出补齐路径', '已发生（可补齐）'],
        ['图谱更新后历史追溯', '已固化标签、历史模型结果仍指向固化时记录的图谱 / 指标 / 数据版本', '始终成立']
      ], note: '以上均为原型内真实状态推导（非人工文案）' });
  }
  function kgVerLog() {
    return U.table({ head: ['图谱版本', '生成时间', '依据数据版本', '依据指标版本', '依据模型', '覆盖范围', '指标节点', '状态', '说明'],
      rows: ENG.graphVersions().map(function (v) { return [v.v, v.at, v.basedOn.data, v.basedOn.metric, v.basedOn.model, v.scope, v.metricReady + ' / 22', U.statusTag(v.status.indexOf('当前有效') >= 0 ? '正常' : '历史'), v.note]; }),
      raw: true, note: '每次图谱构建成功后产生可识别的图谱版本；模型运行必须绑定实际使用的图谱版本' }) +
      '<div class="mini-h">图谱更新日志</div>' +
      U.table({ head: ['时间', '任务', '状态', '说明'], rows: ENG.graphRecords().map(function (r) { return [r.at, r.job, U.statusTag(r.status), r.note]; }), raw: true }) +
      '<div class="mini-h">向前追溯（图谱节点 → 业务对象 / 指标 → 定义 → 原始数据）</div>' +
      U.table({ head: ['层次', '内容', '版本', '说明'], rows: ENG.trace({ subject: '（以当前图谱为例）' }).map(function (r) { return [r.layer, r.item, r.ver, r.note]; }), note: '追溯链路：策略建议 → 模型分析结果 → 图谱版本 → 指标结果及版本 → 数据版本 → 数据来源' });
  }
  U.register('kgengine', {
    title: '知识图谱引擎', crumb: 'AI采购与供应链策略平台 · 三引擎 · 知识图谱引擎（三级推进）',
    tabs: KG_TABS,
    render: function (p, tab) {
      tab = tab || 'build';
      var g = ENG.currentGraph();
      var body = tab === 'prep' ? kgPrep() : tab === 'build' ? kgBuild() : tab === 'nodes' ? kgNodes() : tab === 'rels' ? kgRels() : tab === 'viz' ? kgViz2() : tab === 'checks' ? kgChecks() : kgVerLog();
      return head('知识图谱引擎', '把业务对象、对象关系与指标组织成统一知识网络（当前 ' + g.v + ' · ' + g.status + '）。', [U.tag('三引擎', 'b'), U.tag('三级推进', 'b'), DEMO, SIM],
        '职责：把<b>业务对象、对象关系、指标及指标关系</b>组织成统一的业务知识网络。图谱管理与可视化属于本引擎内部功能，<b>不额外建设重复的独立入口</b>。<br><br>' +
        '<b>关系语义</b>：对象关系 / 指标计算依赖 / 业务关联 / 数学关系 / 影响关系必须分别标注；<b>不得把相关性自动表达为因果关系</b>。<br><br>' +
        '<b>信息分层</b>：首屏保留当前图谱版本、构建状态与节点 / 关系计数；节点明细、关系明细、版本记录与构建日志进入二级详情。') +
        tabs(tab, KG_TABS) + body;
    },
    after: function (host, p, tab) {
      U.$$('.tab', host).forEach(function (t) { t.onclick = function () { U.go('kgengine', { tab: t.dataset.tab }); }; });
      var sel = U.$('#kg-pick', host); if (sel) sel.onchange = function () { KG_F.pick = sel.value; U.paintView(); };
      U.$$('[data-enggo]', host).forEach(function (b) { b.onclick = function () { var a = b.dataset.enggo.split('|'); U.go(a[0], { tab: a[1] }); }; });
      U.$$('[data-krun]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var j = ENG.runGraphJob(b.dataset.krun);
          U.toast(j.status === '部分成功' ? '图谱构建被上游阻断：指标 ' + ENG.metricJobs().filter(function (x) { return x.blocked && x.blocked.length; }).map(function (x) { return x.blocked.join('/'); }).join('') + ' 未就绪 → 未产生新版本' :
            '已模拟运行 ' + j.id + '：' + j.status + '｜当前图谱 ' + ENG.currentGraph().v);
          U.paintView();
        };
      });
      U.$$('[data-krel]', host).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var r = ENG.relStats().filter(function (x) { return x.id === b.dataset.krel; })[0];
          var inst = ENG.relInstances(r.id, 20);
          U.drawer({ title: U.esc('关系实例 · ' + r.id + ' ' + r.name), tag: U.statusTag(r.consistent ? '正常' : (r.expect === 0 ? '缺失' : '待确认')),
            body: U.table({ head: ['起点', '终点', '关系', '来源类型', '适用范围', '有效期', '状态', '业务依据'], rows: inst.map(function (e) { return [e.from, e.to, e.rel, e.srcType, e.scope, e.validFrom + ' ~ ' + (e.validTo || '长期'), e.status, e.basis || e.src]; }),
              note: (r.missing || r.gapNote || '') + '｜定义预期 ' + r.expect + ' 条 · 图谱实际 ' + r.graph + ' 条 · 展示前 20 条' }) });
        };
      });
      U.$$('[data-kjob]', host).forEach(function (b) {
        b.onclick = function (e) { e.stopPropagation(); var j = ENG.graphJobs().filter(function (x) { return x.id === b.dataset.kjob; })[0];
          U.drawer({ title: U.esc('图谱任务日志 · ' + j.id), tag: U.statusTag(j.status), body: U.table({ head: ['时间', '任务', '状态', '说明'], rows: ENG.graphRecords().filter(function (r) { return r.job === j.id; }).map(function (r) { return [r.at, r.job, r.status, r.note]; }), note: j.note }) }); };
      });
    }
  });

  global.ENGV = { strip: strip };
})(window);
