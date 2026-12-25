// 整合管考平台 V2.0 — 介面層
(function () {
  'use strict';
  const S = window.FYSeedData, St = window.FYStore, B = window.FYBudgetEngine, R = window.FYReminderEngine;
  const $ = (q, el) => (el || document).querySelector(q), $$ = (q, el) => [...(el || document).querySelectorAll(q)];

  const ui = { view: 'home', program: 'ALL', year: '116', role: 'OFFICE', tab: 'overview', projectId: 'ALL', cat: 'ALL', actStatus: 'ALL', alertSev: 'ALL', showSnoozed: false, taskStatus: 'ALL' };
  let form = null, formDirty = false;

  // ---------- 共用工具 ----------
  const esc = v => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nt = v => v === null || v === undefined ? '<span class="tbc">待確認</span>' : Number(v).toLocaleString();
  const compact = v => v >= 1e8 ? (v / 1e8).toFixed(2) + ' 億' : v >= 1e4 ? (v / 1e4).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' 萬' : Number(v).toLocaleString();
  const roc = d => d ? `${Number(d.slice(0, 4)) - 1911}/${d.slice(5, 7)}/${d.slice(8, 10)}` : '—';
  const escD = t => esc(String(t || '').replace(/\b20\d\d-\d\d-\d\d\b/g, roc));
  const ico = n => `<i class="fa-solid ${n}" aria-hidden="true"></i>`;
  const opts = (list, sel) => list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(l)}</option>`; }).join('');
  const btn = (act, label, icon, cls, data) => `<button type="button" class="btn ${cls || ''}" data-act="${act}" ${Object.entries(data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${icon ? ico(icon) + ' ' : ''}${esc(label)}</button>`;
  const demoTag = x => x.demo ? '<span class="tag demo">示範資料</span>' : '';
  const F = extra => ({ program: ui.program, year: ui.year, projectId: ui.projectId, ...extra });
  const proj = id => St.getProjectById(id);
  const typeTag = p => `<span class="tag ${S.TYPE_META[p.type].cls}">${S.TYPE_META[p.type].label}</span>`;
  const STATUS = { DRAFT: ['草稿', 'g'], PENDING: ['簽核中', 'b'], RETURNED: ['退回補正', 'r'], APPROVED: ['已核定', 'k'], CLOSED: ['已結案', 'd'], CANCELLED: ['已撤案', 'd'] };
  const RSTATUS = { NONE: ['未核銷', 'g'], SUBMITTED: ['待會計審核', 'b'], RETURNED: ['核銷退回', 'r'], VERIFIED: ['已核銷', 'k'] };
  const pill = ([l, c]) => `<span class="pill p-${c}">${l}</span>`;
  const LIGHT = { GREEN: ['正常', 'fa-circle-check', 'ok'], YELLOW: ['注意', 'fa-triangle-exclamation', 'warn'], RED: ['落後', 'fa-circle-exclamation', 'bad'], UNKNOWN: ['資料待補', 'fa-circle-question', 'unk'] };
  const light = k => { const [l, i, c] = LIGHT[k]; return `<span class="light ${c}">${ico(i)} ${l}</span>`; };
  const empty = t => `<div class="empty">${t}</div>`;

  function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = ''; }, bad ? 6000 : 3200); }
  function attempt(fn, okMsg) { try { const r = fn(); if (okMsg) toast(okMsg); return r === undefined ? true : r; } catch (e) { toast(e.message, true); return null; } }
  function download(name, text, type) {
    const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
    a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
  }

  // 對話框：onOk 回傳 false／null 時不關閉
  function dialog({ title, body, ok, okCls, onOk, wide }) {
    const d = $('#dlg'), f = $('#dlgForm');
    d.className = wide ? 'wide' : '';
    f.innerHTML = `<header><h2 id="dlgTitle">${esc(title)}</h2><button type="button" class="icon-btn" data-act="dlg-close" aria-label="關閉">${ico('fa-xmark')}</button></header><div class="dlg-body">${body}</div><footer class="no-print">${btn('dlg-close', ok ? '取消' : '關閉', '', 'ghost')}${ok ? `<button type="submit" class="btn ${okCls || 'primary'}">${esc(ok)}</button>` : ''}</footer>`;
    f.onsubmit = e => { e.preventDefault(); const data = Object.fromEntries(new FormData(f)); $$('[data-multi]', f).forEach(g => { data[g.dataset.multi] = $$('input:checked', g).map(i => i.value); }); const r = onOk ? onOk(data) : true; if (r !== false && r !== null) d.close(); };
    if (!d.open) d.showModal();
  }
  const fld = (label, input, cls) => `<label class="fld ${cls || ''}"><span>${label}</span>${input}</label>`;
  const inp = (name, val, attrs) => `<input name="${name}" value="${esc(val)}" ${attrs || ''}>`;
  const area = (name, val, rows, attrs) => `<textarea name="${name}" rows="${rows || 3}" ${attrs || ''}>${esc(val)}</textarea>`;
  const sdgBoxes = sel => `<fieldset class="checks" data-multi="sdgs"><legend>對應 SDGs</legend>${S.SDG_LIST.map(s => `<label><input type="checkbox" value="${s.id}"${(sel || []).includes(s.id) ? ' checked' : ''}> ${s.label}</label>`).join('')}</fieldset>`;

  // ---------- 首頁 ----------
  const CARDS = [
    { id: 'usr', cat: 'USR', color: 'gold', icon: 'fa-earth-asia', kind: '計畫管考', title: 'USR 計畫管考', pain: '深耕型、萌芽型、校務型與種子型各自管理，進度與經費難以同時掌握。', tags: ['6 個管考單元', '工作進度', '執行率燈號'], go: ['overview', 'USR'], doc: '呈現各案任務進度、經費三態與重要期限。種子型經費含於校務型 USR Hub，總計不重複加計。' },
    { id: 'hesp', cat: 'HESP', color: 'green', icon: 'fa-seedling', kind: '計畫管考', title: '高教深耕管考', pain: '子計畫經費與會議列管事項分散在試算表與紀錄中，追蹤費時。', tags: ['6 個子計畫', '列管案燈號', '動支與實支'], go: ['overview', 'HESP'], doc: '依子計畫呈現動支、實支與執行率，並追蹤每月管考會議列管案。' },
    { id: 'zf', cat: 'ZF', color: 'gold', icon: 'fa-building-columns', kind: '計畫管考', title: '整發經費管考', pain: '經資門比率、流用上限與年底付款期限需要逐項人工檢查。', tags: ['經資門比率', '流用檢核', '工程 10%'], go: ['overview', 'ZF'], doc: '檢核資本門與經常門比率。資本門不得流用至經常門；經常門流用至資本門以總經費 20% 為限。' },
    { id: 'apply', cat: 'COMMON', color: 'green', icon: 'fa-file-signature', kind: '共用流程', title: '活動與經費申請', pain: '送件後才發現單價、時薪或附件不符規定，造成退件。', tags: ['五大區塊', '自動檢核', '線上簽核'], go: ['apply', null], doc: '三類計畫共用一份申請表，送審前檢查年度時薪、餘額、經資門與必要附件。核定後才正式圈存。' },
    { id: 'reimb', cat: 'COMMON', color: 'gold', icon: 'fa-receipt', kind: '共用流程', title: '經費核銷', pain: '活動結束後忘記核銷，圈存金額占住額度。', tags: ['14 天催辦', '結餘回流', '超支阻擋'], go: ['reimb', null], doc: '實支不得超過核定金額，超出時須先完成變更申請。會計室審核後，結餘自動回到可用餘額。' },
    { id: 'outcomes', cat: 'COMMON', color: 'green', icon: 'fa-chart-column', kind: '共用流程', title: '成果彙整', pain: '年底才回頭找人次、問卷與照片，資料不完整。', tags: ['7 天填報', 'SDGs 統計', 'CSV 匯出'], go: ['outcomes', null], doc: '活動結束後填報人次、有效問卷、滿意度與改善事項，自動彙整供成果報告使用。' },
    { id: 'reminders', cat: 'COMMON', color: 'gold', icon: 'fa-bell', kind: '自動提醒', title: '提醒中心', pain: '承辦人不知道何時該處理，主管太晚才知道落後。', tags: ['自動升級', '信件草稿', 'LINE 文案'], go: ['reminders', null], doc: '每次開啟平台即重新計算提醒。逾期會依天數升級，資料更新後自動解除。' },
    { id: 'report', cat: 'COMMON', color: 'green', icon: 'fa-file-lines', kind: '管考會議', title: '管考會議報表', pain: '每次會議都要重新整理各計畫的數字與落後事項。', tags: ['一鍵彙整', '列印 PDF', '落後清單'], go: ['report', null], doc: '依年度與計畫別產生管考總表、逾期任務、列管案與待辦提醒，可直接列印。' }
  ];
  const CATS = [['ALL', '全部系統', 'fa-layer-group'], ['USR', 'USR 計畫', 'fa-earth-asia'], ['HESP', '高教深耕', 'fa-seedling'], ['ZF', '整發經費', 'fa-building-columns'], ['COMMON', '共用流程', 'fa-diagram-project'], ['FAV', '我的星號', 'fa-star']];

  function renderHome() {
    const fav = St.getState().favorites, all = R.alertsForRole({ program: 'ALL', year: 'ALL' }, ui.role);
    const catCount = c => c === 'ALL' ? CARDS.length : c === 'FAV' ? fav.length : CARDS.filter(x => x.cat === c).length;
    const cards = CARDS.filter(c => ui.cat === 'ALL' || (ui.cat === 'FAV' ? fav.includes(c.id) : c.cat === ui.cat));
    const today = S.formatDateOffset(0);
    const next = St.getMilestones({}).filter(m => !m.done && m.dueDate >= today).sort((a, b) => a.dueDate < b.dueDate ? -1 : 1).slice(0, 5);
    const sign = St.getActivities({}).filter(a => { const s = St.currentStage(a); return s && s.role === ui.role; }).length;
    const crit = all.filter(a => a.severity === 'CRITICAL').length;
    const left = St.daysBetween(today, '2027-01-01');
    $('#main').innerHTML = `
    <section class="hero">
      <div class="hero-main">
        <p class="hero-kicker">USR・HIGHER EDUCATION SPROUT・INSTITUTIONAL DEVELOPMENT</p>
        <h1><span>高教深耕・整發・USR</span><span>整合管考平台</span></h1>
        <p class="hero-sub">從申請、簽核、核銷到成果，同一處掌握進度，並在期限前提醒承辦人。</p>
        <p class="motto">智水育才・啟航未來・智慧共創・健康共好</p>
      </div>
      <div class="hero-side">
        <div class="hero-card"><span class="seal" aria-hidden="true">輔英<br>科大</span><b>輔英科技大學</b><small>研發與永續發展處</small></div>
        <div class="hero-card count"><small>${left > 0 ? '距 116 年度開始' : '116 年度執行中'}</small><strong>${left > 0 ? left : St.daysBetween('2027-01-01', today) + 1}</strong><small>${left > 0 ? '天' : '第幾天'}</small></div>
      </div>
    </section>
    <section class="todo" aria-label="目前待辦">
      <button data-act="tab" data-tab="approvals">${ico('fa-pen-nib')}<span>待我簽核</span><b>${sign}</b></button>
      <button data-act="tab" data-tab="reminders" data-sev="CRITICAL">${ico('fa-circle-exclamation')}<span>緊急提醒</span><b>${crit}</b></button>
      <button data-act="tab" data-tab="reminders" data-sev="ALL">${ico('fa-bell')}<span>全部提醒</span><b>${all.length}</b></button>
    </section>
    <div class="portal">
      <aside class="side">
        <section><h2>${ico('fa-folder-tree')} 系統分類</h2><nav>${CATS.map(([k, l, i]) => `<button class="${ui.cat === k ? 'on' : ''}" data-act="cat" data-cat="${k}">${ico(i)} ${l}<span class="cnt">${catCount(k)}</span></button>`).join('')}</nav></section>
        <section><h2>${ico('fa-calendar-day')} 近期重要期限</h2><ul class="news">${next.map(m => `<li><time>${roc(m.dueDate)}</time>${esc(m.title)}<small>${S.PROGRAMS[m.program].short}</small></li>`).join('')}</ul></section>
      </aside>
      <section class="panel">
        <div class="panel-head"><h2>${esc(CATS.find(c => c[0] === ui.cat)[1])}</h2><span>共 ${cards.length} 項</span></div>
        <div class="cards">${cards.map(c => `
          <article class="card ${c.color}">
            <button class="star ${fav.includes(c.id) ? 'on' : ''}" data-act="fav" data-id="${c.id}" aria-pressed="${fav.includes(c.id)}" aria-label="收藏 ${c.title}">${ico('fa-star')}</button>
            <div class="card-top"><span class="card-ico">${ico(c.icon)}</span><div><small>${c.kind}・V2.0</small><h3>${c.title}</h3></div></div>
            <p class="pain"><b>解決痛點</b>${c.pain}</p>
            <div class="tags">${c.tags.map(t => `<span>${t}</span>`).join('')}</div>
            <div class="card-act">${btn('card-doc', '說明', 'fa-circle-info', 'ghost', { id: c.id })}${btn('card-go', '進入系統', 'fa-arrow-up-right-from-square', 'primary', { id: c.id })}</div>
          </article>`).join('') || empty('尚未收藏任何系統。點選卡片右上角的星號即可加入。')}</div>
      </section>
    </div>`;
  }

  // ---------- 模組外框 ----------
  const TABS = [['overview', '總覽', 'fa-gauge-high'], ['tasks', '任務與列管', 'fa-list-check'], ['apply', '申請', 'fa-file-signature'], ['approvals', '簽核', 'fa-pen-nib'], ['reimb', '核銷', 'fa-receipt'], ['outcomes', '成果', 'fa-chart-column'], ['reminders', '提醒', 'fa-bell'], ['report', '會議報表', 'fa-file-lines']];
  const VIEWS = { overview: vOverview, tasks: vTasks, apply: vApply, approvals: vApprovals, reimb: vReimb, outcomes: vOutcomes, reminders: vReminders, report: vReport };

  function renderModule() {
    const ps = St.getProjects({ program: ui.program, year: ui.year });
    if (ui.projectId !== 'ALL' && !ps.some(p => p.id === ui.projectId)) ui.projectId = 'ALL';
    const alerts = R.alertsForRole({ program: ui.program, year: 'ALL' }, ui.role).length;
    const sign = St.getActivities(F()).filter(a => { const s = St.currentStage(a); return s && s.role === ui.role; }).length;
    $('#main').innerHTML = `
      <div class="mod-bar no-print">
        <div class="seg" role="group" aria-label="計畫別">${[['ALL', '全部計畫'], ...Object.values(S.PROGRAMS).map(p => [p.code, p.short])].map(([k, l]) => `<button class="${ui.program === k ? 'on' : ''}" aria-pressed="${ui.program === k}" data-act="program" data-program="${k}">${l}</button>`).join('')}</div>
        <label class="proj-filter">計畫 <select id="projSel"><option value="ALL">全部（${ps.length}）</option>${opts(ps.map(p => [p.id, `${ui.year === 'ALL' ? p.year + ' ' : ''}${p.short}`]), ui.projectId)}</select></label>
      </div>
      <nav class="tabs no-print" aria-label="功能">${TABS.map(([k, l, i]) => `<button class="${ui.tab === k ? 'on' : ''}" ${ui.tab === k ? 'aria-current="page"' : ''} data-act="tab" data-tab="${k}">${ico(i)} ${l}${k === 'reminders' && alerts ? `<span class="cnt">${alerts}</span>` : ''}${k === 'approvals' && sign ? `<span class="cnt">${sign}</span>` : ''}</button>`).join('')}</nav>
      <div class="view" id="view">${VIEWS[ui.tab]()}</div>`;
    const on = $('.tabs .on'); if (on && on.scrollIntoView) on.parentNode.scrollLeft = on.offsetLeft - 40;
    if (ui.tab === 'apply' && form) refreshBudget();
  }
  const head = (title, sub, actions) => `<div class="view-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="acts no-print">${actions || ''}</div></div>`;
  const scope = () => `${ui.year === 'ALL' ? '全部年度' : ui.year + ' 年度'}・${ui.projectId !== 'ALL' ? esc(proj(ui.projectId).short) : ui.program === 'ALL' ? '全部計畫' : S.PROGRAMS[ui.program].short}`;

  // ---------- 總覽 ----------
  function bar(m) {
    if (m.total === null) return '<div class="bar unknown"></div>';
    const parts = [['已核銷', m.expended, 's1'], ['圈存', m.encumbered, 's2'], ['申請中', m.applying, 's3']];
    const base = Math.max(m.total, m.expended + m.encumbered + m.applying);
    const label = parts.map(p => `${p[0]} ${p[1].toLocaleString()} 元`).join('，');
    return `<div class="bar" tabindex="0" role="img" aria-label="${label}" data-tip="${esc(parts.map(p => `${p[0]}：${p[1].toLocaleString()} 元`).join('\n') + `\n可用餘額：${m.remaining.toLocaleString()} 元`)}">${parts.filter(p => p[1] > 0).map(p => `<i class="${p[2]}" style="flex:0 0 ${p[1] / base * 100}%"></i>`).join('')}</div>`;
  }
  const LEGEND = '<div class="legend"><span><i class="s1"></i>已核銷</span><span><i class="s2"></i>圈存（已核定未核銷）</span><span><i class="s3"></i>申請中（尚未圈存）</span><span><i class="s0"></i>可用餘額</span></div>';

  function vOverview() {
    const pf = St.getPortfolio(F()), t = pf.totals;
    const alerts = R.alertsForRole(F(), ui.role);
    const ms = ui.projectId === 'ALL' ? St.getMilestones(F()).sort((a, b) => a.done - b.done || (a.dueDate < b.dueDate ? -1 : 1)).slice(0, 6) : [];
    const est = pf.metrics.some(m => m.project.budgetStatus === '暫估');
    const tile = (l, v, s) => `<div class="tile"><span>${l}</span><b title="${Number(v).toLocaleString()} 元">${compact(v)}</b><small>${s}</small></div>`;
    const zy = ui.year === 'ALL' ? '116' : ui.year;
    return head('管考總覽', scope(), btn('new-apply', '新增申請', 'fa-plus', 'primary') + btn('tab', '產生會議報表', 'fa-file-lines', 'ghost', { tab: 'report' })) +
      (est ? `<p class="note">${ico('fa-circle-info')} 標示「暫估」的金額尚未核定。取得核定函後，請按「編輯」更新。</p>` : '') +
      `<div class="tiles">${tile('經費總額', t.total, `${t.units} 個管考單元${t.unknown ? `，${t.unknown} 個金額待確認未計入` : ''}`)}${tile('已核銷', t.expended, `執行率 ${t.rate}%`)}${tile('圈存', t.encumbered, '已核定、未核銷')}${tile('申請中', t.applying, '核定後才圈存')}${tile('可用餘額', t.remaining, '總額－已核銷－圈存')}<div class="tile"><span>任務完成</span><b>${t.taskDone}／${t.taskCount}</b><small>${t.overdue ? `逾期 ${t.overdue} 項` : '無逾期'}</small></div></div>` +
      (['ALL', 'ZF'].includes(ui.program) && ui.projectId === 'ALL' ? zfPanel(zy) : '') +
      `<div class="cols"><section class="box"><div class="box-head"><h2>各計畫執行情形</h2></div>${LEGEND}<div class="plist">${pf.metrics.map(projRow).join('') || empty('此條件下沒有計畫。')}</div></section>
      <div class="stack"><section class="box"><div class="box-head"><h2>優先處理</h2>${btn('tab', '全部提醒', '', 'link', { tab: 'reminders' })}</div>${alerts.slice(0, 5).map(a => alertRow(a, true)).join('') || empty('目前沒有待處理提醒。')}</section>
      ${ms.length ? `<section class="box"><div class="box-head"><h2>重要期限</h2></div><ul class="ms">${ms.map(m => `<li class="${m.done ? 'done' : ''}"><label><input type="checkbox" data-ms="${m.id}"${m.done ? ' checked' : ''}><span><time>${roc(m.dueDate)}</time> ${esc(m.title)}<small>${esc(m.owner)}・${esc(m.basis)}</small></span></label></li>`).join('')}</ul></section>` : ''}</div></div>`;
  }
  function projRow(m) {
    const p = m.project;
    return `<article class="prow"><div class="prow-h"><div>${typeTag(p)}<span class="tag ${p.budgetStatus === '核定' ? '' : 'est'}">${p.year}・${p.budgetStatus}</span>${light(m.health)}</div><h3>${esc(p.name)}</h3><p>${esc(p.unit)}・${p.type === 'HUB' ? '主責主管' : '主持人'}：${esc(p.pi) || '<span class="tbc">待確認</span>'}</p></div>
      ${bar(m)}
      <dl><div><dt>總額</dt><dd>${nt(m.total)}</dd></div><div><dt>已核銷</dt><dd>${nt(m.expended)}</dd></div><div><dt>圈存</dt><dd>${nt(m.encumbered)}</dd></div><div><dt>可用餘額</dt><dd>${nt(m.remaining)}</dd></div><div><dt>執行率／查核點</dt><dd>${m.rate === null ? '—' : m.rate + '%'}／${m.expected}%</dd></div><div><dt>任務</dt><dd>${m.taskDone}／${m.taskCount}</dd></div></dl>
      <div class="prow-f"><small>${p.baseline ? `資料截至 ${roc(p.baseline.asOf)}。` : ''}${esc(p.note || '')}</small>${btn('edit-project', '編輯', 'fa-pen', 'link', { id: p.id })}</div></article>`;
  }
  function zfPanel(y) {
    const z = St.getZfRatio(y);
    if (!z.known) return `<section class="box zf"><h2>${y} 年度整發經資門比率</h2><p class="note">經常門或資本門金額待確認，無法檢核比率。</p></section>`;
    const pc = z.ratio * 100;
    return `<section class="box zf"><div class="box-head"><h2>${y} 年度整發經資門比率</h2>${z.issues.length ? light('RED') : light('GREEN')}</div>
      <div class="ratio" role="img" aria-label="資本門占 ${pc.toFixed(1)}%，允許範圍 50% 至 70%"><i class="allow"></i><i class="mark" style="left:${pc}%"></i><span style="left:50%">50%</span><span style="left:70%">70%</span></div>
      <p>資本門 <b>${pc.toFixed(1)}%</b>（${nt(z.capital)} 元），經常門 ${(100 - pc).toFixed(1)}%（${nt(z.current)} 元）。底色區段為允許範圍。</p>
      <p>${z.issues.map(esc).join(' ') || (z.needCommittee ? '比率已調整，須經專責小組審議並報部核定。' : '符合各占 50% 的分配原則。')} 工程經費 ${nt(z.engineering)} 元，上限 ${nt(Math.floor(z.total * .1))} 元。</p></section>`;
  }

  // ---------- 任務與列管案 ----------
  function vTasks() {
    const today = S.formatDateOffset(0);
    const st = t => t.progress >= 100 ? 'DONE' : t.dueDate < today ? 'OVERDUE' : 'OPEN';
    const list = St.getTasks(F()).filter(t => ui.taskStatus === 'ALL' || st(t) === ui.taskStatus).sort((a, b) => a.dueDate < b.dueDate ? -1 : 1);
    const cases = ui.projectId === 'ALL' ? St.getCases(F()).sort((a, b) => a.dueDate < b.dueDate ? -1 : 1) : [];
    const stLabel = { DONE: ['完成', 'k'], OVERDUE: ['逾期', 'r'], OPEN: ['進行中', 'b'] };
    return head('任務與列管案', scope(), btn('edit-task', '新增任務', 'fa-plus', 'primary') + btn('edit-case', '新增列管案', 'fa-flag', 'ghost')) +
      `<section class="box"><div class="box-head"><h2>工作任務</h2><label class="no-print">狀態 <select id="taskStatus">${opts([['ALL', '全部'], ['OVERDUE', '逾期'], ['OPEN', '進行中'], ['DONE', '完成']], ui.taskStatus)}</select></label></div>
      ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>任務</th><th>計畫</th><th>承辦人</th><th>期限</th><th>進度</th><th>狀態</th><th class="no-print">操作</th></tr></thead><tbody>${list.map(t => `<tr><td data-l="任務"><b>${esc(t.wbs)} ${esc(t.title)}</b> ${demoTag(t)}<small>指標：${esc(t.kpi) || '—'}；應交付：${esc(t.deliverable) || '—'}</small></td><td data-l="計畫">${t.projectId.slice(-3)} ${esc(proj(t.projectId).short)}</td><td data-l="承辦人">${esc(t.owner)}</td><td data-l="期限">${roc(t.dueDate)}</td><td data-l="進度"><div class="meter" aria-hidden="true"><i style="width:${t.progress}%"></i></div>${t.progress}%</td><td data-l="狀態">${pill(stLabel[st(t)])}</td><td class="no-print ra">${btn('edit-task', '更新', '', 'sm', { id: t.id })}${btn('apply-task', '提出申請', '', 'sm ghost', { id: t.id })}</td></tr>`).join('')}</tbody></table></div>` : empty('此條件下沒有任務。')}</section>
      ${ui.projectId === 'ALL' ? `<section class="box"><div class="box-head"><h2>管考會議列管案</h2></div>${cases.length ? `<div class="tw"><table class="rt"><thead><tr><th>編號</th><th>案由與決議</th><th>主責單位</th><th>期限</th><th>最新進度</th><th>燈號</th><th class="no-print">操作</th></tr></thead><tbody>${cases.map(c => `<tr><td data-l="編號">${esc(c.no)}<small>${S.PROGRAMS[c.program].short}</small></td><td data-l="案由"><b>${esc(c.subject)}</b> ${demoTag(c)}<small>${esc(c.resolution)}</small></td><td data-l="主責單位">${esc(c.owner)}</td><td data-l="期限">${roc(c.dueDate)}</td><td data-l="最新進度">${esc(c.progress) || '—'}</td><td data-l="燈號">${c.status === 'CLOSED' ? pill(['解除列管', 'd']) : light(c.light)}</td><td class="no-print ra">${btn('edit-case', '更新', '', 'sm', { id: c.id })}</td></tr>`).join('')}</tbody></table></div>` : empty('目前沒有列管案。')}</section>` : ''}`;
  }

  // ---------- 申請 ----------
  function blankForm(over) {
    const o = over || {};
    const p = o.projectId ? proj(o.projectId) : ui.projectId !== 'ALL' ? proj(ui.projectId) : St.getProjects({ program: ui.program, year: ui.year === 'ALL' ? '116' : ui.year })[0];
    return { id: '', projectId: p.id, taskId: '', applicant: '', phone: '', applicantEmail: '', bucket: 'GRANT', expenseType: p.type === 'CAPITAL' ? 'CAPITAL' : 'CURRENT', dimension: '', subItem: '', title: '', category: S.ACT_CATEGORIES[0], purpose: '', startDate: '', endDate: '', locationType: '校內實體', location: '', audience: [], expectedPeople: '', schedules: [], qualitative: '', kpis: [{ name: '', target: '', unit: '人次' }], sdgs: [...p.sdgs], questionnaire: true, satisfactionTarget: 85, items: [], attachments: {}, ...o };
  }
  function vApply() {
    if (form) return applyForm();
    const list = St.getActivities(F()).filter(a => ui.actStatus === 'ALL' || a.status === ui.actStatus);
    return head('活動與經費申請', scope(), btn('new-apply', '新增申請', 'fa-plus', 'primary')) +
      `<section class="box"><div class="box-head"><h2>申請案</h2><label>狀態 <select id="actStatus">${opts([['ALL', '全部'], ...Object.entries(STATUS).map(([k, v]) => [k, v[0]])], ui.actStatus)}</select></label></div>${actTable(list, a => btn('view-act', '檢視', '', 'sm ghost', { id: a.id }) + (['DRAFT', 'RETURNED'].includes(a.status) ? btn('edit-act', a.status === 'DRAFT' ? '繼續填寫' : '修正', '', 'sm', { id: a.id }) : ''))}</section>`;
  }
  function actTable(list, ops) {
    if (!list.length) return empty('此條件下沒有申請案。');
    return `<div class="tw"><table class="rt"><thead><tr><th>案號</th><th>活動名稱</th><th>計畫</th><th>期間</th><th class="n">金額（元）</th><th>狀態</th><th class="no-print">操作</th></tr></thead><tbody>${list.map(a => { const s = St.currentStage(a); return `<tr><td data-l="案號" class="mono">${a.id}</td><td data-l="活動"><b>${esc(a.title) || '（未命名）'}</b> ${demoTag(a)}${a.status === 'RETURNED' ? `<small class="badtxt">退回：${esc(a.returnReason)}</small>` : ''}${a.change && a.change.status === 'RETURNED' && a.status === 'APPROVED' ? `<small class="badtxt">變更案退回：${esc(a.change.returnReason)}</small>` : ''}</td><td data-l="計畫">${esc(proj(a.projectId).short)}</td><td data-l="期間">${roc(a.startDate)}${a.endDate !== a.startDate ? '–' + roc(a.endDate) : ''}</td><td data-l="金額" class="n">${a.amount.toLocaleString()}</td><td data-l="狀態">${pill(STATUS[a.status])}${s ? `<small>${a.status === 'APPROVED' ? '變更案待' : '待'}${esc(s.label)}</small>` : ''}</td><td class="no-print ra">${ops(a)}</td></tr>`; }).join('')}</tbody></table></div>`;
  }

  function applyForm() {
    const f = form, p = proj(f.projectId);
    const locked = !!f.id;
    const ps = St.getProjects({ program: locked ? p.program : 'ALL', year: p.year });
    const tasks = St.getState().tasks.filter(t => t.projectId === p.id);
    const dim = p.program === 'HESP' ? fld('深耕面向 *', `<select name="dimension">${opts([['', '請選擇'], ...S.HESP_DIMENSIONS], f.dimension)}</select>`) + fld('分項計畫／細部執行項目', inp('subItem', f.subItem))
      : p.program === 'ZF' ? fld('辦學特色 *', `<select name="dimension">${opts([['', '請選擇'], ...S.ZF_FEATURES], f.dimension)}</select>`) + fld('校務發展策略代號與優先序', inp('subItem', f.subItem, 'placeholder="例：1-2-3，優先序 5"')) : fld('對應分項工作', inp('subItem', f.subItem));
    const wd = d => d ? '日一二三四五六'[new Date(d + 'T00:00:00').getDay()] : '';
    const att = [['agenda', '活動議程表', '採購與工程案免附'], ['speaker', '校外講者資歷說明', '有校外講者時必附'], ['quote', '估價單', '含設備、工程或自訂項目時必附'], ['other', '其他文件', '選附']];
    return head(f.id ? `編輯申請 ${esc(f.id)}` : '新增申請', '＊為必填。送審前可隨時儲存草稿。請勿填寫身分證字號、手機、學生姓名或健康資料。', btn('form-cancel', '返回清單', 'fa-arrow-left', 'ghost') + btn('form-save', '儲存草稿', 'fa-floppy-disk', 'ghost') + btn('form-preview', '預覽', 'fa-eye', 'ghost') + btn('form-submit', '送出審查', 'fa-paper-plane', 'primary')) +
    `<div id="applyForm">
    ${f.returnReason ? `<p class="note bad">${ico('fa-rotate-left')} 退回原因：${esc(f.returnReason)}</p>` : ''}
    <section class="box"><h2>1　基本資訊與計畫歸屬</h2><div class="grid">
      ${fld('計畫 *', `<select name="projectId" data-rerender>${Object.values(S.PROGRAMS).map(pg => { const g = ps.filter(x => x.program === pg.code); return g.length ? `<optgroup label="${pg.name}">${opts(g.map(x => [x.id, `${x.year} ${x.name}`]), p.id)}</optgroup>` : ''; }).join('')}</select>`, 'w2')}
      ${fld('關聯工作任務', `<select name="taskId">${opts([['', '不指定'], ...tasks.map(t => [t.id, `${t.wbs} ${t.title}`])], f.taskId)}</select>`)}
      ${dim}
      ${fld('經費來源 *', `<select name="bucket" data-rerender>${opts([['GRANT', '補助款'], ['MATCH', '學校配合款／自籌款']], f.bucket)}</select>`)}
      ${fld('經費性質 *', `<select name="expenseType" data-rerender>${opts(p.type === 'CAPITAL' ? [['CAPITAL', '資本門']] : p.type === 'CURRENT' ? [['CURRENT', '經常門']] : [['CURRENT', '經常門'], ['CAPITAL', '資本門']], f.expenseType)}</select>`)}
      ${fld('申請人（職稱或代號）*', inp('applicant', f.applicant))}${fld('分機', inp('phone', f.phone))}${fld('電子郵件', inp('applicantEmail', f.applicantEmail, 'type="email"'))}
    </div><p class="avail" id="avail"></p></section>
    <section class="box"><h2>2　活動規劃</h2><div class="grid">
      ${fld('活動或採購名稱 *', inp('title', f.title, 'maxlength="100"'), 'w2')}${fld('類別 *', `<select name="category">${opts(S.ACT_CATEGORIES, f.category)}</select>`)}
      ${fld('開始日期 *', inp('startDate', f.startDate, 'type="date"'))}${fld('結束日期 *', inp('endDate', f.endDate, 'type="date"'))}${fld('預估參與人次', inp('expectedPeople', f.expectedPeople, 'type="number" min="0"'))}
      ${fld('地點型態', `<select name="locationType">${opts(['校內實體', '線上遠距', '校外場地'], f.locationType)}</select>`)}${fld('地點或會議連結', inp('location', f.location), 'w2')}
      ${fld('目的與內容 *', area('purpose', f.purpose, 3), 'w3')}
      <fieldset class="checks w3" data-multi="audience"><legend>參與對象</legend>${S.AUDIENCES.map(x => `<label><input type="checkbox" value="${x}"${f.audience.includes(x) ? ' checked' : ''}> ${x}</label>`).join('')}</fieldset></div>
      <div class="box-head"><h3>議程／場次</h3>${btn('sch-add', '新增場次', 'fa-plus', 'sm ghost')}</div>
      ${f.schedules.length ? `<div class="tw"><table class="edit" data-list="schedules"><thead><tr><th>日期</th><th>開始</th><th>結束</th><th>時數</th><th>主題</th><th>講者與單位</th><th>身分</th><th></th></tr></thead><tbody>${f.schedules.map((s, i) => `<tr data-i="${i}"><td><input data-k="date" type="date" value="${esc(s.date)}" aria-label="日期"><small>${s.date ? '週' + wd(s.date) : ''}</small></td><td><input data-k="start" type="time" value="${esc(s.start)}" aria-label="開始"></td><td><input data-k="end" type="time" value="${esc(s.end)}" aria-label="結束"></td><td class="hrs">${hours(s)}</td><td><input data-k="topic" value="${esc(s.topic)}" aria-label="主題"></td><td><input data-k="speaker" value="${esc(s.speaker)}" aria-label="講者"></td><td><select data-k="speakerType" aria-label="身分">${opts(['校內', '校外'], s.speakerType)}</select></td><td>${btn('sch-del', '刪除', '', 'sm link', { i })}</td></tr>`).join('')}</tbody></table></div>` : empty('尚未新增場次。')}</section>
    <section class="box"><h2>3　預期成效</h2><div class="grid">${fld('質化成效', area('qualitative', f.qualitative, 3, 'placeholder="每行一項"'), 'w3')}</div>
      <div class="box-head"><h3>量化指標</h3>${btn('kpi-add', '新增指標', 'fa-plus', 'sm ghost')}</div>
      <div class="tw"><table class="edit" data-list="kpis"><thead><tr><th>指標名稱</th><th>目標值</th><th>單位</th><th></th></tr></thead><tbody>${f.kpis.map((k, i) => `<tr data-i="${i}"><td><input data-k="name" value="${esc(k.name)}" aria-label="指標名稱"></td><td><input data-k="target" type="number" min="0" value="${esc(k.target)}" aria-label="目標值"></td><td><input data-k="unit" value="${esc(k.unit)}" aria-label="單位"></td><td>${btn('kpi-del', '刪除', '', 'sm link', { i })}</td></tr>`).join('')}</tbody></table></div>
      ${sdgBoxes(f.sdgs)}
      <label class="inline"><input type="checkbox" name="questionnaire"${f.questionnaire ? ' checked' : ''}> 活動後辦理滿意度問卷，目標 <input name="satisfactionTarget" type="number" min="0" max="100" value="${esc(f.satisfactionTarget)}" class="xs" aria-label="滿意度目標"> %</label></section>
    <section class="box"><div class="box-head"><h2>4　經費編列</h2><div>${btn('item-add', '新增項目', 'fa-plus', 'sm')}${btn('item-ins', '帶入補充保費', 'fa-bolt', 'sm ghost')}</div></div>
      ${f.items.length ? `<div class="tw"><table class="edit" data-list="items"><thead><tr><th>經費項目</th><th>單價</th><th>數量</th><th>單位</th><th class="n">小計</th><th>用途與計算說明</th><th></th></tr></thead><tbody>${f.items.map((it, i) => `<tr data-i="${i}"><td><select data-k="code" data-item aria-label="經費項目">${opts(S.BUDGET_CATALOG.map(c => [c.code, c.name]), it.code)}</select>${it.code === 'ITEM_99' ? `<input data-k="customName" maxlength="30" value="${esc(it.customName)}" placeholder="自訂項目名稱（必填）" aria-label="自訂項目名稱">` : ''}</td><td><input data-k="price" type="number" min="0" value="${esc(it.price)}" aria-label="單價"></td><td><input data-k="qty" type="number" min="0" value="${esc(it.qty)}" aria-label="數量"></td><td><input data-k="unit" value="${esc(it.unit)}" aria-label="單位"></td><td class="n sub">${(it.price * it.qty).toLocaleString()}</td><td><input data-k="note" value="${esc(it.note)}" aria-label="說明"></td><td>${btn('item-del', '刪除', '', 'sm link', { i })}</td></tr>`).join('')}</tbody></table></div>` : empty('尚未編列經費。')}
      <div class="sum"><span>合計</span><b id="sumNum"></b><span id="sumZh"></span></div><div id="checks" aria-live="polite"></div></section>
    <section class="box"><h2>5　附件與簽核</h2><p class="note">雛形只記錄檔名，不會上傳或保存檔案內容。檔名請勿含姓名或身分證字號。</p><div class="grid att">${att.map(([k, l, h]) => `<div class="fld"><span>${l}</span><input type="file" data-att="${k}" accept=".pdf,.docx,.jpg,.png,.zip" aria-label="${l}"><small>${f.attachments[k] ? `${ico('fa-paperclip')} ${esc(f.attachments[k])}` : h}</small></div>`).join('')}</div>
      <ol class="route"><li>申請人</li>${S.ROUTES[p.program].map(r => `<li>${esc(r.label)}</li>`).join('')}<li>核定並圈存</li></ol></section></div>`;
  }
  function hours(s) { if (!s.start || !s.end) return '—'; const m = t => t.split(':').reduce((h, x) => h * 60 + Number(x), 0), d = m(s.end) - m(s.start); return d > 0 ? Math.round(d / 6) / 10 : '時間有誤'; }
  function readForm() {
    const el = $('#applyForm'); if (!el || !form) return;
    $$('[name]', el).forEach(i => { form[i.name] = i.type === 'checkbox' ? i.checked : i.value; });
    $$('[data-multi]', el).forEach(g => { form[g.dataset.multi] = $$('input:checked', g).map(i => i.value); });
    $$('table[data-list]', el).forEach(t => { form[t.dataset.list] = $$('tbody tr', t).map((r, i) => { const o = { ...form[t.dataset.list][i] }; $$('[data-k]', r).forEach(c => { o[c.dataset.k] = ['price', 'qty'].includes(c.dataset.k) ? Number(c.value) || 0 : c.value; }); return o; }); });
  }
  function formErrors() {
    const p = proj(form.projectId), v = B.validateActivity(form);
    if (p.program !== 'USR' && !form.dimension) v.errors.unshift(`請選擇${p.program === 'HESP' ? '深耕面向' : '辦學特色'}。`);
    return v;
  }
  function refreshBudget(showAll) {
    const v = formErrors(), av = St.getAvailable(form.projectId, form.bucket, form.expenseType);
    $('#avail').innerHTML = `${form.bucket === 'GRANT' ? '補助款' : '配合款'}${form.expenseType === 'CAPITAL' ? '資本門' : '經常門'}可用餘額：<b>${av === null ? '核定金額待確認' : av.toLocaleString() + ' 元'}</b>`;
    $('#sumNum').textContent = `新臺幣 ${v.total.toLocaleString()} 元`; $('#sumZh').textContent = v.chineseUpper;
    $$('table[data-list=items] tbody tr').forEach((r, i) => { $('.sub', r).textContent = ((form.items[i].price || 0) * (form.items[i].qty || 0)).toLocaleString(); });
    $$('table[data-list=schedules] tbody tr').forEach((r, i) => { $('.hrs', r).textContent = hours(form.schedules[i]); });
    $('#checks').innerHTML = (v.errors.length ? `<details class="chk bad"${showAll ? ' open' : ''}><summary>${ico('fa-circle-xmark')} 送審前需完成 ${v.errors.length} 項</summary><ul>${v.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul></details>` : `<p class="chk ok">${ico('fa-circle-check')} 必要檢核已通過</p>`) + (v.warnings.length ? `<details class="chk warn" open><summary>${ico('fa-triangle-exclamation')} 請確認 ${v.warnings.length} 項</summary><ul>${v.warnings.map(e => `<li>${esc(e)}</li>`).join('')}</ul></details>` : '');
    return v;
  }
  const formData = () => ({ ...form, expectedPeople: Number(form.expectedPeople) || 0 });
  function rerender() { const y = window.scrollY; render(); window.scrollTo(0, y); }
  function saveForm() { readForm(); const a = attempt(() => St.saveDraft(formData())); if (a) { form = JSON.parse(JSON.stringify(a)); formDirty = false; } return a; }

  // ---------- 簽核 ----------
  function vApprovals() {
    const all = St.getActivities(F()).filter(a => St.currentStage(a));
    const mine = all.filter(a => St.currentStage(a).role === ui.role), rest = all.filter(a => St.currentStage(a).role !== ui.role);
    const waits = St.getActivities(F()).filter(a => a.reimbursement.status === 'SUBMITTED');
    return head('線上簽核', `${scope()}・目前角色：${S.ROLES[ui.role]}`) +
      `<section class="box"><h2>待我簽核（${mine.length}）</h2>${mine.length ? actTable(mine, a => btn('view-act', '檢視', '', 'sm ghost', { id: a.id }) + btn('approve', '核可', '', 'sm', { id: a.id }) + btn('return', '退回', '', 'sm danger', { id: a.id })) : empty('沒有待簽核案件。')}</section>
      ${ui.role === 'ACCOUNT' && waits.length ? `<p class="note">${ico('fa-receipt')} 另有 ${waits.length} 件核銷待審，請至「核銷」辦理。</p>` : ''}
      <section class="box"><h2>其他關卡簽核中（${rest.length}）</h2>${rest.length ? actTable(rest, a => btn('view-act', '檢視', '', 'sm ghost', { id: a.id })) : empty('沒有其他案件。')}</section>`;
  }
  function actDoc(a) {
    const p = proj(a.projectId), t = a.items.reduce((s, i) => s + i.price * i.qty, 0), row = (l, v) => `<tr><th>${l}</th><td>${v || '—'}</td></tr>`;
    return `<div class="doc"><h1>輔英科技大學 ${p.year} 年度活動／經費申請書</h1><p class="c">${S.PROGRAMS[p.program].name}・案號 ${a.id || '（未儲存）'}・內部資料</p>
      <table class="kv">${row('計畫', esc(p.name))}${row('經費', `${a.bucket === 'GRANT' ? '補助款' : '配合款'}・${a.expenseType === 'CAPITAL' ? '資本門' : '經常門'}`)}${row('面向／分項', esc([a.dimension, a.subItem].filter(Boolean).join('；')))}${row('申請人', esc([a.applicant, a.phone && '分機 ' + a.phone].filter(Boolean).join('，')))}${row('名稱', esc(a.title))}${row('類別', esc(a.category))}${row('期間與地點', `${roc(a.startDate)} 至 ${roc(a.endDate)}；${esc(a.location)}`)}${row('參與對象', `${esc((a.audience || []).join('、'))}；預估 ${a.expectedPeople || 0} 人次`)}${row('目的與內容', esc(a.purpose).replace(/\n/g, '<br>'))}${row('質化成效', esc(a.qualitative).replace(/\n/g, '<br>'))}${row('量化指標', (a.kpis || []).filter(k => k.name).map(k => `${esc(k.name)}：${esc(k.target)} ${esc(k.unit)}`).join('<br>'))}${row('SDGs', (a.sdgs || []).map(esc).join('、'))}${row('附件', Object.values(a.attachments || {}).map(esc).join('、'))}</table>
      ${(a.schedules || []).length ? `<h2>議程</h2><table class="grid-t"><tr><th>日期</th><th>時間</th><th>主題</th><th>講者</th></tr>${a.schedules.map(s => `<tr><td>${roc(s.date)}</td><td>${esc(s.start)}–${esc(s.end)}</td><td>${esc(s.topic)}</td><td>${esc(s.speaker)}（${esc(s.speakerType)}）</td></tr>`).join('')}</table>` : ''}
      <h2>經費明細</h2><table class="grid-t"><tr><th>項目</th><th>單價</th><th>數量</th><th>小計</th><th>說明</th></tr>${a.items.map(i => `<tr><td>${esc(i.customName || (B.catalog[i.code] || {}).name)}</td><td class="n">${Number(i.price).toLocaleString()}</td><td class="n">${i.qty} ${esc(i.unit)}</td><td class="n">${(i.price * i.qty).toLocaleString()}</td><td>${esc(i.note)}</td></tr>`).join('')}<tr><th colspan="3">合計</th><th class="n">${t.toLocaleString()}</th><th>${B.numberToChineseUpper(t)}</th></tr></table>
      ${a.originalAmount ? `<p>核定金額經變更為 ${a.amount.toLocaleString()} 元（原 ${a.originalAmount.toLocaleString()} 元）。</p>` : ''}</div>`;
  }
  function openAct(id) {
    const a = St.getActivityById(id), s = St.currentStage(a), ops = [];
    if (a.status === 'APPROVED' && a.reimbursement.status !== 'VERIFIED' && a.reimbursement.status !== 'SUBMITTED' && !s) ops.push(btn('change', '申請經費變更', 'fa-right-left', 'ghost', { id }));
    if (!['CLOSED', 'CANCELLED'].includes(a.status) && a.reimbursement.status !== 'VERIFIED') ops.push(btn('cancel-act', '撤案', 'fa-ban', 'danger', { id }));
    dialog({ wide: true, title: `${a.id} ${a.title}`, body: `<div class="no-print rowflex">${pill(STATUS[a.status])}${pill(RSTATUS[a.reimbursement.status])}${demoTag(a)}${s ? `<span>目前關卡：${esc(s.label)}</span>` : ''}${btn('print', '列印', 'fa-print', 'ghost sm')}${ops.join('')}</div>
      ${a.change ? `<p class="note">變更申請：${a.amount.toLocaleString()} → ${a.change.newAmount.toLocaleString()} 元，${{ PENDING: '簽核中', APPROVED: '已核定', RETURNED: '已退回' }[a.change.status]}。原因：${esc(a.change.reason)}</p>` : ''}
      ${actDoc(a)}<h3>辦理歷程</h3><ol class="hist">${a.history.map(h => `<li><time>${roc(h.at)}</time> ${esc(h.role)}：${esc(h.action)}${h.note ? `（${esc(h.note)}）` : ''}</li>`).join('') || '<li>尚無紀錄</li>'}</ol>` });
  }

  // ---------- 核銷 ----------
  function vReimb() {
    const list = St.getActivities(F()).filter(a => ['APPROVED', 'CLOSED'].includes(a.status)), today = S.formatDateOffset(0);
    return head('經費核銷', `${scope()}・活動結束後 ${S.RULES.reimbDays} 天內完成`) +
      `<section class="box">${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>案號</th><th>活動名稱</th><th>結束日</th><th class="n">核定（元）</th><th class="n">實支（元）</th><th class="n">結餘（元）</th><th>狀態</th><th class="no-print">操作</th></tr></thead><tbody>${list.map(a => {
        const r = a.reimbursement, d = St.daysBetween(a.endDate, today), has = ['SUBMITTED', 'VERIFIED'].includes(r.status);
        let ops = btn('view-act', '檢視', '', 'sm ghost', { id: a.id });
        if (a.status === 'APPROVED' && ['NONE', 'RETURNED'].includes(r.status)) ops += btn('reimb', '填寫核銷', '', 'sm', { id: a.id });
        if (r.status === 'SUBMITTED' && ui.role === 'ACCOUNT') ops += btn('verify', '審核通過', '', 'sm', { id: a.id }) + btn('verify-no', '退回', '', 'sm danger', { id: a.id });
        if (r.status === 'VERIFIED' && a.status === 'APPROVED') ops += a.outcome.submitted ? btn('close-act', '結案', '', 'sm', { id: a.id }) : '<small>待填成果</small>';
        return `<tr><td data-l="案號" class="mono">${a.id}</td><td data-l="活動"><b>${esc(a.title)}</b> ${demoTag(a)}${r.status === 'RETURNED' ? `<small class="badtxt">退回：${esc(r.returnReason)}</small>` : ''}</td><td data-l="結束日">${roc(a.endDate)}${!has && d >= S.RULES.reimbDays ? `<small class="badtxt">已結束 ${d} 天</small>` : ''}</td><td data-l="核定" class="n">${a.amount.toLocaleString()}</td><td data-l="實支" class="n">${has ? r.actualAmount.toLocaleString() : '—'}</td><td data-l="結餘" class="n">${has ? r.returnedBalance.toLocaleString() : '—'}</td><td data-l="狀態">${a.status === 'CLOSED' ? pill(STATUS.CLOSED) : pill(RSTATUS[r.status])}</td><td class="no-print ra">${ops}</td></tr>`;
      }).join('')}</tbody></table></div>` : empty('沒有已核定的案件。')}</section>`;
  }

  // ---------- 成果 ----------
  function vOutcomes() {
    const o = St.getOutcomeSummary(F()), list = St.getActivities(F()).filter(a => ['APPROVED', 'CLOSED'].includes(a.status));
    const sd = Object.entries(o.sdgs).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...sd.map(x => x[1]));
    const tile = (l, v, s) => `<div class="tile"><span>${l}</span><b>${v}</b><small>${s}</small></div>`;
    return head('成果彙整', `${scope()}・活動結束後 ${S.RULES.outcomeDays} 天內填報`, btn('csv', '匯出 CSV', 'fa-file-csv', 'ghost')) +
      `<div class="tiles">${tile('已填報', `${o.done}／${o.due}`, '應填報活動')}${tile('學生', o.students.toLocaleString(), '人次')}${tile('社區民眾', o.community.toLocaleString(), '人次')}${tile('合作單位', o.partners.toLocaleString(), '家次')}${tile('滿意度', o.satisfaction === null ? '—' : o.satisfaction + '%', `有效問卷 ${o.responses} 份`)}</div>
      <section class="box"><h2>成果對應 SDGs（活動數）</h2>${sd.length ? `<div class="hb">${sd.map(([k, n]) => `<div><span>${esc((S.SDG_LIST.find(s => s.id === k) || { label: k }).label)}</span><div><i style="width:${n / mx * 100}%"></i><b>${n}</b></div></div>`).join('')}</div>` : empty('填報成果後會顯示統計。')}</section>
      <section class="box"><h2>活動成果</h2>${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>案號</th><th>活動名稱</th><th>學生／社區／合作</th><th>滿意度</th><th>成果摘要</th><th>狀態</th><th class="no-print">操作</th></tr></thead><tbody>${list.map(a => { const x = a.outcome; return `<tr><td data-l="案號" class="mono">${a.id}</td><td data-l="活動"><b>${esc(a.title)}</b> ${demoTag(a)}</td><td data-l="人次">${x.submitted ? `${x.students}／${x.community}／${x.partners}` : '—'}</td><td data-l="滿意度">${x.submitted && x.responses ? `${x.satisfaction}%（${x.responses} 份）` : '—'}</td><td data-l="摘要">${esc(x.summary) || '—'}</td><td data-l="狀態">${x.submitted ? pill(['已填報', 'k']) : pill(['未填報', 'g'])}</td><td class="no-print ra">${a.status === 'APPROVED' ? btn('outcome', x.submitted ? '修改' : '填報', '', 'sm', { id: a.id }) : btn('view-act', '檢視', '', 'sm ghost', { id: a.id })}</td></tr>`; }).join('')}</tbody></table></div>` : empty('沒有已核定的活動。')}</section>`;
  }

  // ---------- 提醒 ----------
  const SEV = { CRITICAL: ['緊急', 'bad', 'fa-circle-exclamation'], WARNING: ['注意', 'warn', 'fa-triangle-exclamation'], INFO: ['一般', 'unk', 'fa-circle-info'] };
  function alertRow(a, mini) {
    const [l, c, i] = SEV[a.severity];
    return `<article class="al ${c}"><div class="al-i">${ico(i)}<span>${l}</span></div><div class="al-b"><h3>${escD(a.title)}</h3>${mini ? `<p>${a.year} ${esc(a.projectName)}・${esc(a.chain)}</p>` : `<p>${escD(a.detail)}</p><p class="meta"><span class="tag">${a.category}</span><span class="tag">${a.year}・${esc(a.projectName)}</span>${demoTag(a)}<span>通知：${esc(a.chain)}</span>${a.notifiedOn ? `<span>${roc(a.notifiedOn)} 已產生通知</span>` : ''}${a.snoozedUntil ? `<span>暫緩至 ${roc(a.snoozedUntil)}</span>` : ''}</p>`}</div>
      <div class="al-a no-print">${btn('alert-go', '前往處理', '', 'sm', { id: a.id })}${mini ? '' : btn('alert-mail', '通知草稿', '', 'sm ghost', { id: a.id }) + (a.snoozedUntil ? '' : btn('alert-snooze', '暫緩', '', 'sm link', { id: a.id, sev: a.severity }))}</div></article>`;
  }
  const remFilter = () => ({ program: ui.program, year: 'ALL', projectId: ui.projectId });
  function vReminders() {
    let list = R.evaluateAlerts(remFilter()).filter(a => a.audience.includes(ui.role));
    const hidden = list.filter(a => a.snoozedUntil).length;
    if (!ui.showSnoozed) list = list.filter(a => !a.snoozedUntil);
    if (ui.alertSev !== 'ALL') list = list.filter(a => a.severity === ui.alertSev);
    return head('提醒中心', `${S.ROLES[ui.role]}可見的提醒，包含所有年度。資料更新後，提醒會自動解除。`, hidden ? btn('snooze-toggle', ui.showSnoozed ? '隱藏暫緩事項' : `顯示暫緩事項（${hidden}）`, '', 'ghost') + btn('snooze-clear', '取消全部暫緩', '', 'ghost') : '') +
      `<section class="box"><div class="box-head"><h2>共 ${list.length} 則</h2><label>程度 <select id="alertSev">${opts([['ALL', '全部'], ['CRITICAL', '緊急'], ['WARNING', '注意'], ['INFO', '一般']], ui.alertSev)}</select></label></div>${list.map(a => alertRow(a)).join('') || empty('目前沒有需要處理的提醒。')}</section>`;
  }

  // ---------- 會議報表 ----------
  function vReport() {
    const pf = St.getPortfolio(F()), t = pf.totals, today = S.formatDateOffset(0), o = St.getOutcomeSummary(F());
    const od = St.getTasks(F()).filter(x => x.progress < 100 && x.dueDate < today), cs = ui.projectId === 'ALL' ? St.getCases(F()).filter(c => c.status === 'OPEN') : [];
    const al = R.evaluateAlerts(F()).filter(a => a.severity === 'CRITICAL' && !['任務進度', '管考列管案'].includes(a.category));
    const demo = St.getTasks(F()).some(x => x.demo) || St.getActivities(F()).some(x => x.demo) || cs.some(c => c.demo);
    return head('管考會議報表', scope(), btn('print', '列印／另存 PDF', 'fa-print', 'primary')) +
      `<section class="box doc report"><h1>輔英科技大學 計畫管考彙整表</h1><p class="c">${scope()}・製表日期 ${roc(today)}・內部資料，僅供管考使用</p>${demo ? '<p class="note">本表含示範資料，正式使用前請先清除。</p>' : ''}
      <h2>一、經費執行</h2><div class="tw"><table class="grid-t"><thead><tr><th>計畫</th><th>金額狀態</th><th>總額</th><th>已核銷</th><th>圈存</th><th>可用餘額</th><th>執行率</th><th>查核點</th><th>燈號</th></tr></thead><tbody>${pf.metrics.map(m => `<tr><td>${ui.year === 'ALL' ? m.project.year + ' ' : ''}${esc(m.project.name)}${m.project.parentId ? '（含於 USR Hub）' : ''}</td><td>${m.project.budgetStatus}</td><td class="n">${nt(m.total)}</td><td class="n">${nt(m.expended)}</td><td class="n">${nt(m.encumbered)}</td><td class="n">${nt(m.remaining)}</td><td class="n">${m.rate === null ? '—' : m.rate + '%'}</td><td class="n">${m.expected}%</td><td>${LIGHT[m.health][0]}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="2">合計（種子型不重複計）</th><th class="n">${nt(t.total)}</th><th class="n">${nt(t.expended)}</th><th class="n">${nt(t.encumbered)}</th><th class="n">${nt(t.remaining)}</th><th class="n">${t.rate}%</th><th colspan="2"></th></tr></tfoot></table></div>
      <h2>二、逾期任務（${od.length}）</h2>${od.length ? `<ul>${od.map(x => `<li>${esc(proj(x.projectId).short)}｜${esc(x.title)}｜${esc(x.owner)}｜期限 ${roc(x.dueDate)}｜進度 ${x.progress}%</li>`).join('')}</ul>` : '<p>無。</p>'}
      <h2>三、列管案（${cs.length}）</h2>${cs.length ? `<ul>${cs.map(c => `<li>【${LIGHT[c.light][0]}】${esc(c.no)} ${esc(c.subject)}｜${esc(c.owner)}｜期限 ${roc(c.dueDate)}｜${esc(c.progress)}</li>`).join('')}</ul>` : '<p>無。</p>'}
      <h2>四、其他緊急事項（${al.length}）</h2>${al.length ? `<ul>${al.map(a => `<li>${esc(a.title)}｜${esc(a.chain)}</li>`).join('')}</ul>` : '<p>無。</p>'}
      <h2>五、成果摘要</h2><p>應填報 ${o.due} 案，已填報 ${o.done} 案。學生 ${o.students} 人次、社區民眾 ${o.community} 人次、合作單位 ${o.partners} 家次；有效問卷 ${o.responses} 份${o.satisfaction === null ? '' : `，加權平均滿意度 ${o.satisfaction}%`}。</p>
      <p class="src">資料來源：${[...new Set(pf.metrics.map(m => m.project.source))].map(esc).join('；')}。查核點為校內暫定值。</p></section>`;
  }

  // ---------- 繪製 ----------
  function render() {
    $('#yearSel').innerHTML = opts([['116', '116 年度'], ['115', '115 年度（結案）'], ['ALL', '全部年度']], ui.year);
    $('#roleSel').innerHTML = opts(Object.entries(S.ROLES), ui.role);
    const n = R.alertsForRole({ program: 'ALL', year: 'ALL' }, ui.role).filter(a => a.severity === 'CRITICAL').length;
    $('#bellCount').textContent = n || ''; $('#bellCount').hidden = !n;
    hideTip();
    ui.view === 'home' ? renderHome() : renderModule();
  }
  function leaveForm(next) {
    if (!form || !formDirty) { form = null; next(); return; }
    dialog({ title: '尚未儲存', body: '<p>離開後，尚未儲存的內容會遺失。</p>', ok: '不儲存並離開', okCls: 'danger', onOk: () => { form = null; formDirty = false; next(); } });
  }
  function go(tab, program, projectId) { ui.view = 'module'; ui.tab = tab; if (program) ui.program = program; ui.projectId = projectId || (program ? 'ALL' : ui.projectId); render(); window.scrollTo(0, 0); }

  // ---------- 對話框內容 ----------
  function editTask(id) {
    const t = St.getState().tasks.find(x => x.id === id) || { projectId: ui.projectId !== 'ALL' ? ui.projectId : '', progress: 0 };
    const ps = St.getProjects({ program: ui.program, year: ui.year });
    if (t.projectId && !ps.some(p => p.id === t.projectId)) ps.unshift(proj(t.projectId));
    dialog({ title: id ? '更新任務' : '新增任務', ok: '儲存', body: `<div class="grid">${fld('計畫 *', `<select name="projectId">${opts([['', '請選擇'], ...ps.map(p => [p.id, `${p.year} ${p.short}`])], t.projectId)}</select>`)}${fld('工作編號', inp('wbs', t.wbs))}${fld('進度（%）', inp('progress', t.progress, 'type="number" min="0" max="100"'))}${fld('任務名稱 *', inp('title', t.title), 'w3')}${fld('承辦人（職稱或代號）*', inp('owner', t.owner))}${fld('電子郵件', inp('ownerEmail', t.ownerEmail, 'type="email"'))}${fld('期限 *', inp('dueDate', t.dueDate, 'type="date"'))}${fld('績效指標', inp('kpi', t.kpi), 'w3')}${fld('應交付資料', inp('deliverable', t.deliverable), 'w3')}</div>${id ? btn('del-task', '刪除此任務', 'fa-trash', 'link danger', { id }) : ''}`, onOk: d => attempt(() => St.saveTask({ ...d, progress: Number(d.progress), ...(id ? { id } : {}) }), '任務已儲存') });
  }
  function editCase(id) {
    const c = St.getCases({}).find(x => x.id === id) || { program: ui.program === 'ALL' ? 'HESP' : ui.program, year: ui.year === 'ALL' ? '116' : ui.year, light: 'YELLOW', status: 'OPEN' };
    dialog({ title: id ? '更新列管案' : '新增列管案', ok: '儲存', body: `<div class="grid">${fld('計畫別', `<select name="program">${opts(Object.values(S.PROGRAMS).map(p => [p.code, p.short]), c.program)}</select>`)}${fld('年度', `<select name="year">${opts(['116', '115'], c.year)}</select>`)}${fld('列管編號', inp('no', c.no))}${fld('案由 *', inp('subject', c.subject), 'w3')}${fld('決議事項', area('resolution', c.resolution, 2), 'w3')}${fld('主責單位 *', inp('owner', c.owner))}${fld('期限 *', inp('dueDate', c.dueDate, 'type="date"'))}${fld('燈號', `<select name="light">${opts([['GREEN', '綠燈：正常'], ['YELLOW', '黃燈：注意'], ['RED', '紅燈：落後']], c.light)}</select>`)}${fld('最新進度', area('progress', c.progress, 2), 'w3')}${fld('列管狀態', `<select name="status">${opts([['OPEN', '持續列管'], ['CLOSED', '解除列管']], c.status)}</select>`)}</div>`, onOk: d => attempt(() => St.saveCase({ ...d, ...(id ? { id } : {}) }), '列管案已儲存') });
  }
  function editProject(id) {
    const p = proj(id), v = x => x === null ? '' : x;
    dialog({ title: `編輯計畫：${p.short}`, ok: '儲存', body: `<div class="grid">${fld('計畫名稱', inp('name', p.name), 'w3')}${fld('主持人／主責主管（職稱）', inp('pi', p.pi))}${fld('承辦人（職稱或代號）', inp('coordinator', p.coordinator))}${fld('承辦人電子郵件', inp('coordinatorEmail', p.coordinatorEmail, 'type="email"'))}${fld('經常門補助', inp('current', v(p.current), 'type="number" min="0"'))}${fld('資本門補助', inp('capital', v(p.capital), 'type="number" min="0"'))}${fld('學校配合款', inp('match', v(p.match), 'type="number" min="0"'))}${p.type === 'DEEP' || p.type === 'SPROUT' ? fld('其中人事費', inp('personnel', p.personnel || '', 'type="number" min="0"')) : ''}${fld('金額狀態', `<select name="budgetStatus">${opts(['核定', '暫估', '待確認'], p.budgetStatus)}</select>`)}${fld('備註', area('note', p.note, 2), 'w3')}</div><p class="note">補助款總額會由經常門與資本門自動加總。資料來源：${esc(p.source)}</p>`,
      onOk: d => attempt(() => { const n = k => Math.max(0, Math.round(Number(d[k]) || 0)); const blank = d.current === ''; if (blank && p.grant !== null) throw new Error('請填寫經常門補助金額。'); St.updateProject(id, { name: d.name, pi: d.pi, coordinator: d.coordinator, coordinatorEmail: d.coordinatorEmail, match: n('match'), budgetStatus: d.budgetStatus, note: d.note, ...(d.personnel !== undefined ? { personnel: n('personnel') } : {}), ...(blank ? {} : { current: n('current'), capital: n('capital'), grant: n('current') + n('capital') }) }); }, '計畫資料已更新') });
  }
  function reimbDialog(id) {
    const a = St.getActivityById(id);
    dialog({ title: '填寫核銷', ok: '送出核銷', body: `<p><b>${esc(a.title)}</b><br>核定金額 ${a.amount.toLocaleString()} 元</p><div class="grid">${fld('實際支出（元）*', inp('actualAmount', a.reimbursement.actualAmount || '', 'type="number" min="0"'))}${fld('憑證／核銷單號 *', inp('voucherNo', a.reimbursement.voucherNo))}${fld('說明', area('note', a.reimbursement.note, 2), 'w3')}</div><p class="note">實支超過核定金額時，請先在案件內提出「經費變更」。</p>`, onOk: d => attempt(() => St.submitReimbursement(id, d), '核銷已送會計室') });
  }
  function outcomeDialog(id) {
    const a = St.getActivityById(id), o = a.outcome;
    dialog({ wide: true, title: '填報成果', ok: '儲存成果', body: `<p><b>${esc(a.title)}</b></p><div class="grid">${fld('學生人次', inp('students', o.students, 'type="number" min="0"'))}${fld('社區民眾人次', inp('community', o.community, 'type="number" min="0"'))}${fld('合作單位數', inp('partners', o.partners, 'type="number" min="0"'))}${fld('有效問卷份數', inp('responses', o.responses, 'type="number" min="0"'))}${fld('滿意度（%）', inp('satisfaction', o.satisfaction, 'type="number" min="0" max="100" step="0.1"'))}${fld('佐證照片張數', inp('photoCount', o.photoCount, 'type="number" min="0"'))}${fld('成果摘要 *（只寫彙總結果，不寫個人姓名或個案）', area('summary', o.summary, 3), 'w3')}${fld('檢討與改善', area('improvement', o.improvement, 2), 'w3')}</div>${sdgBoxes(o.submitted ? o.sdgs : a.sdgs)}`, onOk: d => attempt(() => St.submitOutcome(id, d), '成果已儲存') });
  }
  function mailDialog(id) {
    const a = R.evaluateAlerts({}).find(x => x.id === id); if (!a) return;
    const m = R.generateNotificationDraft(a, 'EMAIL'), l = R.generateNotificationDraft(a, 'LINE');
    dialog({ wide: true, title: '通知草稿', body: `<p class="note">系統不會自動寄出。請寄到校內信箱。草稿已遮蔽金額，請勿自行補上金額、姓名或名單。</p><div class="grid">${fld('收件人', inp('to', m.to, 'type="email" placeholder="尚未填寫電子郵件"'))}${fld('主旨', inp('subject', m.subject), 'w2')}${fld('信件內容', area('body', m.body, 11), 'w3')}${fld('LINE 文案', area('line', l, 6), 'w3')}</div><div class="rowflex">${btn('copy', '複製信件', 'fa-copy', '', { from: 'body', id })}${btn('copy', '複製 LINE 文案', 'fa-copy', 'ghost', { from: 'line', id })}${btn('mailto', '用郵件軟體開啟', 'fa-envelope', 'ghost', { id })}</div>` });
  }
  const askReason = (title, label, ok, fn) => dialog({ title, ok, okCls: 'danger', body: fld(label, area('reason', '', 3)), onOk: d => fn(d.reason) });

  // ---------- 事件 ----------
  const ACT = {
    home: () => leaveForm(() => { ui.view = 'home'; render(); window.scrollTo(0, 0); }),
    cat: d => { ui.cat = d.cat; render(); },
    fav: d => St.toggleFavorite(d.id),
    'card-doc': d => { const c = CARDS.find(x => x.id === d.id); dialog({ title: c.title, body: `<p>${c.doc}</p>` }); },
    'card-go': d => { const c = CARDS.find(x => x.id === d.id); go(c.go[0], c.go[1] || 'ALL'); },
    tab: d => leaveForm(() => { if (ui.view === 'home') { ui.program = 'ALL'; ui.projectId = 'ALL'; } if (d.sev) ui.alertSev = d.sev; go(d.tab); }),
    program: d => leaveForm(() => { ui.program = d.program; ui.projectId = 'ALL'; render(); }),
    'dlg-close': () => $('#dlg').close(),
    print: () => window.print(),
    export: () => download(`內部資料_整合管考平台備份_${S.formatDateOffset(0)}.json`, St.exportJSON(), 'application/json'),
    'clear-demo': () => dialog({ title: '清除示範資料', ok: '清除', okCls: 'danger', body: '<p>會刪除所有標示「示範資料」的任務、申請與列管案。計畫主檔、重要期限與您新增的資料會保留。</p>', onOk: () => { form = null; toast(`已清除 ${St.clearDemo()} 筆示範資料`); } }),
    reset: () => dialog({ title: '還原初始資料', ok: '全部還原', okCls: 'danger', body: '<p>目前瀏覽器內的所有資料都會刪除，包含您新增的申請與任務。建議先匯出備份。</p>', onOk: () => { form = null; St.resetToSeed(); toast('已還原初始資料'); } }),
    audit: () => dialog({ wide: true, title: '操作紀錄（最近 100 筆）', body: `<div class="tw"><table class="grid-t"><tr><th>時間</th><th>角色</th><th>動作</th><th>對象</th><th>說明</th></tr>${St.getState().auditLog.slice(0, 100).map(l => `<tr><td>${esc(new Date(l.at).toLocaleString('zh-TW'))}</td><td>${esc(l.role)}</td><td>${esc(l.action)}</td><td>${esc(l.target)}</td><td>${esc(l.detail)}</td></tr>`).join('')}</table></div>` }),
    'edit-project': d => editProject(d.id), 'edit-task': d => editTask(d.id), 'edit-case': d => editCase(d.id),
    'del-task': d => { $('#dlg').close(); dialog({ title: '刪除任務', ok: '刪除', okCls: 'danger', body: '<p>刪除後無法復原。</p>', onOk: () => St.deleteTask(d.id) }); },
    'new-apply': () => { form = blankForm(); formDirty = false; go('apply'); },
    'apply-task': d => { const t = St.getState().tasks.find(x => x.id === d.id); form = blankForm({ projectId: t.projectId, taskId: t.id, title: t.title, applicant: t.owner }); formDirty = false; go('apply'); },
    'edit-act': d => { form = JSON.parse(JSON.stringify(St.getActivityById(d.id))); form = { ...blankForm({ projectId: form.projectId }), ...form }; formDirty = false; go('apply'); },
    'form-cancel': () => { readForm(); leaveForm(render); },
    'form-save': () => { const a = saveForm(); if (a) { rerender(); toast(`草稿已儲存：${a.id}`); } },
    'form-preview': () => { readForm(); dialog({ wide: true, title: '申請書預覽', body: `<div class="no-print rowflex">${btn('print', '列印／另存 PDF', 'fa-print', 'ghost sm')}</div>${actDoc(form)}` }); },
    'form-submit': () => {
      readForm(); const v = refreshBudget(true);
      if (v.errors.length) { toast(`尚有 ${v.errors.length} 項未完成：${v.errors[0]}`, true); $('#checks').scrollIntoView({ block: 'center' }); return; }
      dialog({ title: '送出審查', ok: '確認送出', body: `<p>申請金額 <b>${v.total.toLocaleString()} 元</b>（${v.chineseUpper}）。</p><p>送出後不能修改，退回時才能更正。核定後才會正式圈存。</p>${v.warnings.length ? `<ul class="chk warn">${v.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}`, onOk: () => { const a = saveForm(); if (!a) return false; const ok = attempt(() => St.submitActivity(a.id), `已送審：${a.id}`); if (ok) { form = null; formDirty = false; render(); } return ok; } });
    },
    'sch-add': () => edit(() => form.schedules.push({ date: form.startDate, start: '', end: '', topic: '', speaker: '', speakerType: '校內' })), 'sch-del': d => edit(() => form.schedules.splice(d.i, 1)),
    'kpi-add': () => edit(() => form.kpis.push({ name: '', target: '', unit: '人次' })), 'kpi-del': d => edit(() => form.kpis.splice(d.i, 1)),
    'item-add': () => edit(() => { const c = B.catalog[form.expenseType === 'CAPITAL' ? 'ITEM_14' : 'ITEM_01']; form.items.push({ code: c.code, customName: '', price: B.defaultPrice(c.code, proj(form.projectId).year), qty: 1, unit: c.unit, note: '' }); }), 'item-del': d => edit(() => form.items.splice(d.i, 1)),
    'item-ins': () => edit(() => { const ins = B.calculateSupplementInsurance(form.items); form.items = form.items.filter(i => i.code !== 'ITEM_03'); if (!ins.amount) { toast('目前沒有須計算補充保費的項目', true); return; } form.items.push({ code: 'ITEM_03', customName: '', price: ins.amount, qty: 1, unit: '批', note: `${ins.base.toLocaleString()} 元 × 2.11%` }); }),
    'view-act': d => openAct(d.id),
    approve: d => { const a = St.getActivityById(d.id); dialog({ title: '核可案件', ok: '核可', body: `<p><b>${esc(a.title)}</b><br>${St.signTarget(a) === a ? `申請金額 ${a.amount.toLocaleString()} 元` : `變更金額 ${a.amount.toLocaleString()} → ${a.change.newAmount.toLocaleString()} 元`}</p>${fld('簽核意見（選填）', area('note', '', 2))}`, onOk: x => attempt(() => St.approve(d.id, x.note), '已核可') }); },
    return: d => askReason('退回案件', '退回原因 *', '退回', r => attempt(() => St.returnActivity(d.id, r), '已退回承辦人')),
    change: d => { const a = St.getActivityById(d.id); $('#dlg').close(); dialog({ title: '申請經費變更', ok: '送出變更', body: `<p>原核定 ${a.amount.toLocaleString()} 元。變更案須重新完成所有簽核關卡。</p><div class="grid">${fld('變更後金額 *', inp('n', '', 'type="number" min="1"'))}${fld('變更原因 *', area('r', '', 3), 'w3')}</div>`, onOk: x => attempt(() => St.requestChange(d.id, x.n, x.r), '變更申請已送出') }); },
    'cancel-act': d => { $('#dlg').close(); dialog({ title: '撤案', ok: '確認撤案', okCls: 'danger', body: '<p>撤案後會釋放圈存金額，且無法恢復。</p>', onOk: () => attempt(() => St.cancelActivity(d.id), '已撤案') }); },
    reimb: d => reimbDialog(d.id), outcome: d => outcomeDialog(d.id),
    verify: d => attempt(() => St.verifyReimbursement(d.id, true), '核銷完成，結餘已回流'),
    'verify-no': d => askReason('退回核銷', '退回原因 *', '退回', r => attempt(() => St.verifyReimbursement(d.id, false, r), '核銷已退回')),
    'close-act': d => attempt(() => St.closeActivity(d.id), '已結案'),
    'alert-go': d => { const a = R.evaluateAlerts({}).find(x => x.id === d.id); if (!a) return; ui.year = a.year; ui.program = a.program; ui.projectId = 'ALL'; ui.taskStatus = 'ALL'; ui.actStatus = 'ALL'; go(a.tab); if (/^TASK/.test(a.id)) editTask(a.targetId); else if (/^CASE/.test(a.id)) editCase(a.targetId); else if (/^(DATA|RULE)/.test(a.id)) editProject(a.targetId); else if (/^(SIGN|RET)/.test(a.id)) openAct(a.targetId); },
    'alert-mail': d => mailDialog(d.id),
    'alert-snooze': d => { const n = d.sev === 'CRITICAL' ? 3 : 7; St.snoozeAlert(d.id, n); toast(`已暫緩 ${n} 天，到期後若未處理會再次提醒`); },
    'snooze-toggle': () => { ui.showSnoozed = !ui.showSnoozed; render(); }, 'snooze-clear': () => St.restoreAlerts(),
    copy: d => { const el = $(`#dlgForm [name=${d.from}]`); const done = () => { St.markNotified(d.id); toast('已複製'); }; const old = () => { el.select(); document.execCommand('copy') ? done() : toast('無法自動複製，請手動選取內容', true); }; navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(el.value).then(done, old) : old(); },
    mailto: d => { const v = n => $(`#dlgForm [name=${n}]`).value; if (!v('to')) { toast('請先填寫收件人', true); return; } St.markNotified(d.id); window.location.href = `mailto:${encodeURIComponent(v('to'))}?subject=${encodeURIComponent(v('subject'))}&body=${encodeURIComponent(v('body'))}`; },
    csv: () => {
      const q = v => { let s = String(v === undefined || v === null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
      const rows = [['案號', '年度', '計畫別', '計畫', '活動名稱', '開始', '結束', '核定金額', '實支金額', '學生人次', '社區人次', '合作單位', '有效問卷', '滿意度', 'SDGs', '成果摘要', '改善事項', '示範資料']];
      St.getActivities(F()).filter(a => a.outcome.submitted).forEach(a => { const p = proj(a.projectId), o = a.outcome; rows.push([a.id, p.year, S.PROGRAMS[p.program].short, p.name, a.title, a.startDate, a.endDate, a.amount, a.reimbursement.status === 'VERIFIED' ? a.reimbursement.actualAmount : '', o.students, o.community, o.partners, o.responses, o.satisfaction, o.sdgs.join(' '), o.summary, o.improvement, a.demo ? '是' : '']); });
      if (rows.length === 1) { toast('目前沒有已填報的成果', true); return; }
      download(`內部資料_成果彙整_${ui.year}_${S.formatDateOffset(0)}.csv`, '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n'), 'text/csv');
    }
  };
  function edit(fn) { readForm(); fn(); formDirty = true; rerender(); }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    const m = $('.menu'); if (m.open && !e.target.closest('.menu summary')) m.open = false;
    if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset);
  });
  document.addEventListener('change', e => {
    const t = e.target, set = (k, v) => leaveOr(() => { ui[k] = v; render(); });
    function leaveOr(fn) { if (form && formDirty) { render(); leaveForm(fn); } else { form = null; fn(); } }
    if (t.id === 'yearSel') { const v = t.value; leaveOr(() => { ui.year = v; ui.projectId = 'ALL'; render(); }); return; }
    if (t.id === 'roleSel') { if (form) readForm(); ui.role = t.value; St.setRole(ui.role); render(); return; }
    if (t.id === 'projSel') { set('projectId', t.value); return; }
    if (['taskStatus', 'actStatus', 'alertSev'].includes(t.id)) { ui[t.id] = t.value; render(); return; }
    if (t.id === 'importFile') {
      const f = t.files[0]; t.value = ''; if (!f) return;
      f.text().then(x => dialog({ title: '匯入備份', ok: '匯入並覆蓋', okCls: 'danger', body: `<p>將以「${esc(f.name)}」覆蓋目前所有資料。建議先匯出現有備份。</p>`, onOk: () => { const r = attempt(() => St.importJSON(x), '匯入完成'); if (r) { form = null; formDirty = false; render(); } return r; } }));
      return;
    }
    if (t.dataset.ms) { St.setMilestoneDone(t.dataset.ms, t.checked); return; }
    if (form && t.closest('#applyForm')) {
      if (t.dataset.att) { const f = t.files[0]; if (f && f.size > 20 * 1048576) { toast('單一檔案上限 20 MB', true); t.value = ''; return; } readForm(); if (f) form.attachments[t.dataset.att] = f.name; formDirty = true; rerender(); return; }
      if (t.dataset.item !== undefined) { edit(() => { const i = Number(t.closest('tr').dataset.i), c = B.catalog[t.value]; Object.assign(form.items[i], { code: c.code, price: B.defaultPrice(c.code, proj(form.projectId).year), unit: c.unit, customName: '' }); }); return; }
      if (t.dataset.rerender !== undefined) { edit(() => { const p = proj(form.projectId); if (t.name === 'projectId') { form.taskId = ''; form.dimension = ''; form.sdgs = [...p.sdgs]; } if (p.type === 'CAPITAL') form.expenseType = 'CAPITAL'; if (p.type === 'CURRENT') form.expenseType = 'CURRENT'; }); return; }
      readForm(); formDirty = true; refreshBudget();
    }
  });
  document.addEventListener('input', e => { if (form && e.target.closest('#applyForm') && e.target.type !== 'file') { formDirty = true; if (e.target.closest('table[data-list=items]')) { readForm(); refreshBudget(); } } });
  window.addEventListener('beforeunload', e => { if (form && formDirty) e.preventDefault(); });

  // 經費條提示
  const tip = $('#tip');
  function hideTip() { tip.hidden = true; }
  function showTip(el) { tip.textContent = el.dataset.tip; tip.hidden = false; const r = el.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(r.left, innerWidth - tip.offsetWidth - 8)) + 'px'; tip.style.top = (r.top > tip.offsetHeight + 12 ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + 'px'; }
  ['mouseover', 'focusin'].forEach(ev => document.addEventListener(ev, e => { const el = e.target.closest && e.target.closest('[data-tip]'); el ? showTip(el) : hideTip(); }));
  window.addEventListener('scroll', hideTip, { passive: true });

  St.setRole(ui.role);
  // 填寫申請時不重繪，避免覆蓋輸入中的內容
  St.subscribe(() => { if (form && ui.tab === 'apply') { readForm(); rerender(); } else render(); });
  render();
})();
