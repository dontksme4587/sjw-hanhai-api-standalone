/* ============================================================================
 * 视图 1 · AI 工作空间（默认主入口）
 * 左对话 + 右产出物；AI 结果含结论/关键数据/依据/风险/后续动作/可信状态/证据链
 * ⚠ AI 为规则式（未接大模型）；所有产出物均可查看证据链。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var U = global.U, M = global.MOCK;
  var KEY = 'psp_ai_session';
  var S = { history: [], last: null };
  var OUT = { collapsed: true };   // v0.2：首页最右侧产出栏支持收放，默认收起
  function toggleOut(collapse) {
    OUT.collapsed = (collapse === undefined ? !OUT.collapsed : !!collapse);
    var out = U.$('#out'), rail = U.$('#outRail');
    if (out) out.classList.toggle('collapsed', OUT.collapsed);
    if (rail) rail.style.display = OUT.collapsed ? '' : 'none';
    /* 收起产出栏时，让中间对话区自动撑满（恢复时回到 42%） */
    var wrap = U.$('.ai-wrap');
    if (wrap) wrap.classList.toggle('out-off', OUT.collapsed);
  }

  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) { var o = JSON.parse(raw); S.history = o.history || []; S.last = o.last || null; } } catch (e) { }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ history: S.history.slice(-40), last: S.last })); } catch (e) { } }

  function statusTag(st) {
    var cls = st === 'SUCCEEDED' ? 'ok' : (st === 'FAILED' || st === 'BLOCKED' || st === 'CANCELLED' ? 'bad' : 'warn');
    return U.tag(M.TASK_STATES[st] + ' · ' + st, cls);
  }
  function trustNote(t) { return t.trustNote ? '<div class="ev-note">' + U.esc(t.trustNote) + '</div>' : ''; }

  /* ---------- 对话消息 ---------- */
  function msgUser(text) { return '<div class="msg user">' + U.esc(text) + '</div>'; }
  function msgThinking(text) {
    return '<div class="msg ai think"><div class="m-title"><span class="spark"></span>' + U.esc(text) + '</div>' +
      '<div style="color:var(--ink-3)">处理中，请稍后…</div></div>';
  }
  function msgTask(t) {
    var html = '<div class="msg ai"><div class="m-title">' + statusTag(t.status) + U.tag('AI决策助手 · ' + U.esc(t.role || ''), 'b') + '</div>';
    html += '<div style="font-weight:700;font-size:13.5px">' + U.esc(t.title) + '</div>';
    html += '<div style="margin:6px 0;color:var(--ink-2)">' + U.esc(t.reply.intro) + '</div>';
    html += '<div style="margin-top:6px">执行步骤：</div><div class="steps">' +
      (t.plan || []).map(function (s, i) { return '<span class="step ' + (i < (t.plan || []).length - (t.status === 'BLOCKED' ? 1 : 0) ? 'done' : '') + '">' + (i + 1) + '. ' + U.esc(s) + '</span>'; }).join('') + '</div>';
    (t.reply.conclusions || []).forEach(function (c, i) {
      html += '<div class="concl"><div class="c-tag">' + U.esc(c.tag || ('结论' + (i + 1))) + ' ' + U.trustTag(c.trust) + '</div>' +
        '<div class="c-text">' + U.esc(c.text) + '</div>' +
        '<span class="ev-btn" data-ev="concl" data-task="' + U.esc(t.id) + '" data-idx="' + i + '">查看证据链</span></div>';
    });
    if (t.trustNote) html += '<div class="ev-note">' + U.esc(t.trustNote) + '</div>';
    html += '<div style="margin-top:8px">数据可信状态：' + U.trustTag(t.trust) + '</div>';
    if (t.actions && t.actions.length) {
      html += '<div class="actions">' + t.actions.map(function (a, ai) {
        return '<span class="btn sm ' + (a.needConfirm ? 'primary' : 'ghost') + '" data-act="' + ai + '">' + U.esc(a.text) + (a.needConfirm ? '（需确认）' : '') + '</span>';
      }).join('') + '</div>';
    }
    html += '<div class="ev-note">数据来源：' + U.esc(t.src) + '</div></div>';
    return html;
  }
  function paintChat() {
    var log = U.$('#chatLog'); if (!log) return;
    log.innerHTML = S.history.map(function (h) { return h.type === 'user' ? msgUser(h.text) : msgTask(h.task); }).join('') ||
      '<div class="msg ai"><div class="m-title">' + U.tag('AI决策助手', 'b') + '</div>' +
      '<div>你好。这里是 AI 辅助分析决策工作空间：直接用自然语言提业务问题，我会组织画像、关系、库存、台账与正式策略来作答，并给出<b>结论 + 关键数据 + 依据 + 风险 + 行动建议</b>。</div>' +
      '<div style="margin-top:6px" class="ev-note">本平台不建设计划模块（FCST / 生产计划 / BOM 展开仅作为外部数据输入）；AI 为规则式，未接大模型。</div></div>';
    log.scrollTop = log.scrollHeight;
  }

  /* ---------- 右侧产出物 ---------- */
  function blockHtml(b, ti) {
    var h = '<div class="card accent"><h3>' + U.esc(b.title) + '</h3>';
    if (b.note) h += '<p class="hint">' + U.esc(b.note) + '</p>';
    if (b.type === 'table') h += U.table({ head: b.head, rows: b.rows, note: b.note, clickCol: 0, raw: false });
    else if (b.type === 'chart') {
      if (b.kind === 'bars') h += U.barChart({ labels: b.labels, series: b.series, unit: b.unit });
      else if (b.kind === 'donut') h += U.donut({ series: b.series, unit: b.unit });
      else if (b.kind === 'lines') h += U.lines({ labels: b.labels, series: b.series });
    } else if (b.type === 'graph') h += U.graph(b.center, b.depth);
    else if (b.type === 'list') {
      h += (b.items || []).map(function (it, i) {
        return '<div class="concl"><div class="c-text">' + U.esc(it.text) + '</div>' +
          (it.preset ? '<span class="ev-btn" data-preset="' + U.esc(it.preset) + '">' + U.esc(it.text) + '</span>' :
            '<span class="btn sm ' + (it.confirm ? 'primary' : 'ghost') + '" data-act="list-' + i + '">' + (it.confirm ? '提交人工确认' : '查看详情') + '</span>') +
          '</div>';
      }).join('');
    }
    if (b.evidence) h += '<div class="actions"><span class="ev-btn" data-ev="block" data-task="' + U.esc(ti) + '" data-title="' + U.esc(b.title) + '">查看本产出的证据链</span>' +
      '<span class="ev-note">' + U.esc((b.evidence[0] && b.evidence[0].v && String(b.evidence[0].v).slice(0, 60)) || '') + '…</span></div>';
    h += '</div>';
    return h;
  }
  function paintOut(t) {
    var out = U.$('#out'); if (!out) return;
    if (!t) { out.innerHTML = '<div class="out-empty"><div style="text-align:center"><div style="opacity:.7">右侧产出区</div><div class="ev-note">与 AI 对话后，这里按需生成图表、表格、清单与证据链（初次进入不加载业务数据）</div><div style="margin-top:10px"><span class="btn primary" data-alerts="1">查看 AI 主动提醒</span></div></div></div>'; return; }
    var h = '<div class="taskbar">' + statusTag(t.status) + '<b>' + U.esc(t.title) + '</b>' + U.tag(t.role || '', 'b') +
      '<span class="spacer"></span>' + U.trustTag(t.trust) + (t.trustNote ? '<span class="ev-note">' + U.esc(t.trustNote) + '</span>' : '') +
      '<span class="ev-btn" data-ev="task" data-task="' + U.esc(t.id) + '">查看任务证据链</span>' +
      '<span class="btn sm ghost" id="outCollapse">收起产出栏</span></div>';
    if (t.kpis && t.kpis.length) h += U.kpiRow(t.kpis);
    if (t.reply && t.reply.conclusions && t.reply.conclusions.length) {
      h += '<div class="card"><h3>分析结论（每一条都可单独查看证据链）</h3>' +
        t.reply.conclusions.map(function (c, i) {
          return '<div class="concl"><div class="c-tag">' + U.esc(c.tag || ('结论' + (i + 1))) + ' ' + U.trustTag(c.trust) + '</div>' +
            '<div class="c-text">' + U.esc(c.text) + '</div>' +
            '<span class="ev-btn" data-ev="concl" data-task="' + U.esc(t.id) + '" data-idx="' + i + '">查看证据链</span></div>';
        }).join('') +
        '<div class="tbl-cap">数据来源：' + U.esc(t.src) + '</div></div>';
    }
    (t.blocks || []).forEach(function (b) { h += blockHtml(b, t.id); });
    if (t.actions && t.actions.length) {
      h += '<div class="card"><h3>后续动作（AI 只准备动作，执行需人工确认）</h3><div class="actions">' +
        t.actions.map(function (a, i) { return '<span class="btn ' + (a.needConfirm ? 'primary' : 'ghost') + '" data-act="task-' + i + '">' + U.esc(a.text) + '</span>'; }).join('') + '</div>' +
        '<div class="tbl-cap">原型中这些操作均为模拟：不写入真实 SAP，不生成真实 PR/PO。</div></div>';
    }
    out.innerHTML = h;
  }

  /* ---------- 提交 ---------- */
  function submit(text, silent) {
    if (!text) return;
    S.history.push({ type: 'user', text: text });
    paintChat();
    var log = U.$('#chatLog');
    log.innerHTML += msgThinking('已理解请求，正在组织业务能力…');
    log.scrollTop = log.scrollHeight;
    var out = U.$('#out'); if (out) out.innerHTML = '<div class="out-empty"><div><span class="spark"></span> 正在执行：' + U.esc(text) + '</div></div>';
    setTimeout(function () {
      var task = M.AI.run(text);
      task.at = new Date().toLocaleTimeString('zh-CN', { hour12: false });
      S.last = task;
      S.history.push({ type: 'ai', task: task });
      save(); paintChat(); paintOut(task); toggleOut(false);   // 出结果后自动展开产出栏
    }, 760);
  }

  /* ---------- 视图注册 ---------- */
  U.register('ai', {
    title: 'AI 辅助分析决策', crumb: 'AI采购与供应链策略平台 · AI 辅助分析决策（默认入口）',
    render: function () {
      load();
      var presets = M.AI.presets();
      var alerts = M.alerts();
      return '' +
        '<div class="sec"><h2>AI 工作空间</h2><span class="line"></span>' +
        U.tag('对话 + 产出物', 'b') + U.tag('三引擎递进', 'b') + U.tag('演示数据 · 未连接真实 SAP', 'demo') + U.tag('AI 规则式（未接大模型）') + '</div>' +
        (global.ENGV ? global.ENGV.strip(true) : '') +
        '<div class="ai-wrap' + (OUT.collapsed ? ' out-off' : '') + '" style="height:calc(100vh - 176px)">' +
        '<div class="chat"><div class="chat-head">' + U.tag('AI决策助手', 'b') +
        '<span class="ev-note">这里是通用问答 / 态势与诊断（一次性回答）；要形成可沉淀的策略资产，请转「策略共建」</span>' +
        '<span class="spacer"></span><span class="btn sm ghost" id="aiToSlab" title="把当前问题带到策略共建工作空间（带上下文）">转入策略共建</span></div>' +
        '<div class="chat-log" id="chatLog"></div>' +
        '<div class="presets" id="presets">' + presets.map(function (p) {
          return '<span class="preset" data-preset="' + U.esc(p.id) + '">' + U.esc(p.label) + '</span>';
        }).join('') + '</div>' +
        '<div class="chat-input"><textarea id="ask" placeholder="例如：某材料供应商近期出现产能风险，会影响哪些材料和产品？（Enter 发送）"></textarea>' +
        '<span class="btn primary" id="send">发送</span></div></div>' +
        '<div class="out collapsed" id="out"></div>' +
        '<div class="out-rail" id="outRail" title="展开产出栏"><span class="r-ic">◀</span><span class="r-tx">产出物</span></div></div>' +
        '<div class="tip" style="margin-top:12px">AI 主动监测：当前 ' + alerts.length + ' 项需要人工关注（' +
        alerts.map(function (a) { return U.esc(a.level + '·' + a.type); }).join(' / ') + '）—— 点右侧「查看 AI 主动提醒」查看触发依据与证据链。</div>';
    },
    after: function () {
      paintChat(); paintOut(S.last); toggleOut(OUT.collapsed);
      var send = U.$('#send'), ask = U.$('#ask');
      if (send) send.onclick = function () { var v = ask.value.trim(); if (v) { ask.value = ''; submit(v); } };
      if (ask) ask.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); var v = ask.value.trim(); if (v) { ask.value = ''; submit(v); } } };
      U.$$('#presets .preset').forEach(function (p) { p.onclick = function () { submit(M.AI.presets().filter(function (x) { return x.id === p.dataset.preset; })[0].label); }; });
      var toSlab = U.$('#aiToSlab');
      if (toSlab) toSlab.onclick = function () {
        var q = '';
        for (var i = S.history.length - 1; i >= 0; i--) { if (S.history[i].type === 'user') { q = S.history[i].text; break; } }
        if (!q) { var ta = U.$('#ask'); q = ta ? String(ta.value || '').trim() : ''; }
        if (!q) { U.toast('先在左侧提出一个业务问题，再转入策略共建'); return; }
        U.go('strategylab', {});
        if (global.SLAB) global.SLAB.intake(q, {});
        U.toast('已把当前问题带入策略共建：' + q.slice(0, 22) + '…');
      };
      var host = U.$('#view');
      host.onclick = function (e) {
        if (e.target.closest('#outRail')) { toggleOut(false); return; }
        if (e.target.closest('#outCollapse')) { toggleOut(true); return; }
        var ev = e.target.closest('.ev-btn');
        if (ev) {
          if (ev.dataset.preset) { submit(M.AI.presets().filter(function (x) { return x.id === ev.dataset.preset; })[0].label); return; }
          var t = S.last; if (!t) return;
          if (ev.dataset.ev === 'concl') { var c = t.reply.conclusions[+ev.dataset.idx]; U.showEvidence(c.tag || '结论', c.evidence, c.trust, '', U.tag('结论 · 证据链', 'b')); }
          else if (ev.dataset.ev === 'block') {
            var b = (t.blocks || []).filter(function (x) { return x.title === ev.dataset.title; })[0];
            if (b && b.evidence) U.showEvidence(b.title, b.evidence, t.trust, b.note);
          } else if (ev.dataset.ev === 'task') { U.showEvidence('任务证据链 · ' + t.title, M.EV.EV('任务执行记录（演示）', '任务 ' + t.id + '（' + M.TASK_STATES[t.status] + '）执行步骤：' + (t.plan || []).join(' → '), '任务 ' + t.id, '任务状态流转：CREATED → PLANNING → RUNNING → ' + t.status, 'AI 组织业务能力并调用确定性计算；失败/阻塞时保留已有产出', '本任务产出物与证据链一一对应'), t.trust, t.trustNote); }
          else if (ev.dataset.rel) { U.openNode(ev.dataset.rel); }
          return;
        }
        var ac = e.target.closest('[data-act],[data-alerts],[data-preset]');
        var eg = e.target.closest('[data-enggo]');
        if (eg) { var a2 = eg.dataset.enggo.split('|'); U.go(a2[0], { tab: a2[1] }); return; }
        if (!ac) return;
        if (ac.dataset.preset) { submit(M.AI.presets().filter(function (x) { return x.id === ac.dataset.preset; })[0].label); return; }
        if (ac.dataset.alerts) { submit('最近有哪些材料存在供应风险？'); return; }
        if (ac.dataset.act) {
          U.toast('已在原型中模拟提交：' + ac.textContent.replace('（需确认）', '') + '（不写入真实 SAP，不生成真实 PR/PO）');
        }
      };
    }
  });
  U.aiReset = function () { S.history = []; S.last = null; save(); paintChat(); paintOut(null); };
})(window);
