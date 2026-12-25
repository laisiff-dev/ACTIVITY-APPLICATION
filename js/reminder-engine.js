// 整合管考平台 V2.0 — 自動提醒與升級引擎。提醒由資料即時計算，事項處理完成後自動消失。
(function (global) {
  'use strict';
  const S = global.FYSeedData, R = S.RULES;
  const money = n => Number(n || 0).toLocaleString();

  // level 0 承辦人；1 加主持人／單位主管；2 再加計畫辦公室與終審主管
  const AUDIENCE = [['STAFF'], ['STAFF', 'PI', 'HEAD'], ['STAFF', 'PI', 'HEAD', 'CHIEF']];

  function evaluateAlerts(filter) {
    const store = global.FYStore, st = store.getState(), today = S.formatDateOffset(0), days = store.daysBetween;
    const out = [];
    const piName = p => p.pi || `${p.unit}主管`;
    const office = p => S.PROGRAMS[p.program].office;
    function chain(p, owner, level) { return [owner, level >= 1 && piName(p), level >= 2 && office(p)].filter(Boolean).join(' → '); }
    function add(p, a, level) {
      out.push({ program: p.program, year: p.year, projectName: p.short, projectFullName: p.name, level, audience: [...new Set([...(AUDIENCE[level] || []), 'OFFICE', ...(a.roles || [])])], ...a });
    }

    store.getTasks(filter).forEach(t => {
      if (t.progress >= 100) return;
      const p = store.getProjectById(t.projectId), left = days(today, t.dueDate);
      const base = { tab: 'tasks', targetId: t.id, owner: t.owner, email: t.ownerEmail, days: left, category: '任務進度', demo: t.demo };
      if (left < 0) {
        const od = -left, lv = od >= R.taskEscalateOfficeDays ? 2 : od >= R.taskEscalatePiDays ? 1 : 0;
        add(p, { ...base, id: `TASK-OD-${t.id}`, severity: 'CRITICAL', title: `任務逾期 ${od} 天：${t.title}`, detail: `期限 ${t.dueDate}，目前進度 ${t.progress}%。請更新進度或說明展延原因。`, chain: chain(p, t.owner, lv) }, lv);
      } else if (left <= R.taskSoonDays && t.progress < 80) {
        add(p, { ...base, id: `TASK-SOON-${t.id}`, severity: 'WARNING', title: `任務 ${left} 天後到期：${t.title}`, detail: `期限 ${t.dueDate}，目前進度 ${t.progress}%。應交付：${t.deliverable || '佐證資料'}。`, chain: chain(p, t.owner, 0) }, 0);
      }
    });

    store.getActivities(filter).forEach(a => {
      const p = store.getProjectById(a.projectId);
      const base = { targetId: a.id, owner: a.applicant, email: a.applicantEmail, demo: a.demo };
      const t = store.signTarget(a);
      if (t) {
        const stage = store.currentStage(a), w = days(t.stageSince || today, today);
        if (w >= R.signWaitDays) add(p, { ...base, id: `SIGN-${a.id}-${t.stageIndex}`, tab: 'approvals', owner: stage.label, email: '', category: '簽核逾時', roles: [stage.role], severity: w >= R.signEscalateDays ? 'CRITICAL' : 'WARNING', days: -w, title: `待「${stage.label}」簽核 ${w} 天：${a.title}`, detail: `案號 ${a.id}，金額 ${money(t === a ? a.amount : t.newAmount)} 元。`, chain: w >= R.signEscalateDays ? `${stage.label} → ${office(p)}` : stage.label }, w >= R.signEscalateDays ? 2 : 0);
      }
      const ret = a.status === 'RETURNED' ? a : (a.change && a.change.status === 'RETURNED' && a.status === 'APPROVED' && a.reimbursement.status === 'NONE' ? a.change : null);
      if (ret) { const w = days(ret.stageSince || today, today); if (w >= R.signWaitDays) add(p, { ...base, id: `RET-${a.id}`, tab: 'apply', category: '退回待補正', severity: 'WARNING', days: -w, title: `退回 ${w} 天未補正：${a.title}`, detail: `退回原因：${ret.returnReason}`, chain: a.applicant }, 0); }
      if (a.status !== 'APPROVED') return;

      const after = days(a.endDate, today);
      if (!a.outcome.submitted && after >= R.outcomeDays) {
        const lv = after >= R.reimbEscalateDays ? 2 : after >= R.outcomeEscalateDays ? 1 : 0;
        add(p, { ...base, id: `OUT-${a.id}`, tab: 'outcomes', category: '成果催繳', severity: lv ? 'CRITICAL' : 'WARNING', days: -after, title: `活動結束 ${after} 天未填成果：${a.title}`, detail: `活動於 ${a.endDate} 結束，請填報人次、問卷、照片與成果摘要。`, chain: chain(p, a.applicant, lv) }, lv);
      }
      const rs = a.reimbursement.status;
      if (rs === 'SUBMITTED') {
        const w = days(a.reimbursement.submittedDate, today);
        if (w >= R.signWaitDays) add(p, { ...base, id: `RVER-${a.id}`, tab: 'reimb', owner: '會計室', email: '', roles: ['ACCOUNT'], category: '核銷待審', severity: 'WARNING', days: -w, title: `核銷待會計室審核 ${w} 天：${a.title}`, detail: `憑證 ${a.reimbursement.voucherNo}，實支 ${money(a.reimbursement.actualAmount)} 元。`, chain: '會計室' }, 0);
      } else if (rs !== 'VERIFIED' && after >= R.reimbDays) {
        const lv = after >= R.reimbEscalateDays ? 2 : 0;
        add(p, { ...base, id: `REIM-${a.id}`, tab: 'reimb', roles: ['ACCOUNT'], category: '核銷催辦', severity: 'CRITICAL', days: -after, title: `活動結束 ${after} 天未完成核銷：${a.title}`, detail: `圈存 ${money(a.amount)} 元尚未核銷${rs === 'RETURNED' ? `；前次退回：${a.reimbursement.returnReason}` : ''}。`, chain: chain(p, a.applicant, lv) }, lv);
      }
    });

    store.getProjects(filter).forEach(p => {
      const m = store.getProjectMetrics(p.id);
      const base = { tab: 'overview', targetId: p.id, owner: p.coordinator || p.unit, email: p.coordinatorEmail || '' };
      if (m.gap >= R.execYellowGap && m.expected > 0) {
        const red = m.gap >= R.execRedGap;
        add(p, { ...base, id: `EXEC-${p.id}`, roles: ['ACCOUNT'], category: '執行率落後', severity: red ? 'CRITICAL' : 'WARNING', days: 0, title: `實支率 ${m.rate}%，低於查核點 ${m.expected}%：${p.short}`, detail: `資料截至 ${m.asOf}。另有圈存 ${money(m.encumbered)} 元待核銷。`, chain: chain(p, p.coordinator || p.unit, red ? 2 : 1) }, red ? 2 : 1);
      }
      if (p.grant === null) add(p, { ...base, id: `DATA-${p.id}`, roles: ['ACCOUNT'], category: '資料待補', severity: 'INFO', days: 0, title: `核定金額待確認：${p.name}`, detail: p.note || '請補登核定金額。', chain: office(p) }, 0);
      global.FYBudgetEngine.checkProject(p).forEach((msg, i) => add(p, { ...base, id: `RULE-${p.id}-${i}`, category: '經費規則', severity: 'WARNING', days: 0, title: `${p.short}：${msg}`, detail: '依第四期 USR 徵件須知檢核。', chain: chain(p, p.coordinator || p.unit, 1) }, 1));
    });

    const wide = !filter || !filter.projectId || filter.projectId === 'ALL';
    if (wide) {
      store.getMilestones(filter).forEach(ms => {
        if (ms.done) return;
        const left = days(today, ms.dueDate); if (left > R.milestoneSoonDays) return;
        const pseudo = { program: ms.program, year: ms.year, short: S.PROGRAMS[ms.program].short, name: S.PROGRAMS[ms.program].name };
        const lv = left < 0 ? 2 : 1;
        add(pseudo, { id: `MS-${ms.id}`, tab: 'overview', targetId: ms.id, owner: ms.owner, email: '', roles: ['ACCOUNT'], category: '重要期限', severity: left < 0 || left <= 7 ? 'CRITICAL' : left <= 14 ? 'WARNING' : 'INFO', days: left, title: left < 0 ? `期限已過 ${-left} 天：${ms.title}` : `${left} 天後到期：${ms.title}`, detail: `期限 ${ms.dueDate}。依據：${ms.basis}。`, chain: ms.owner }, lv);
      });
      store.getCases(filter).forEach(c => {
        if (c.status !== 'OPEN') return;
        const left = days(today, c.dueDate);
        if (!(left < 0 || c.light === 'RED' || left <= 7)) return;
        const pseudo = { program: c.program, year: c.year, short: S.PROGRAMS[c.program].short, name: S.PROGRAMS[c.program].name };
        const lv = left <= -R.taskEscalateOfficeDays ? 2 : left < 0 ? 1 : 0;
        add(pseudo, { id: `CASE-${c.id}`, tab: 'tasks', targetId: c.id, owner: c.owner, email: '', category: '管考列管案', severity: left < 0 || c.light === 'RED' ? 'CRITICAL' : 'WARNING', days: left, title: `${left < 0 ? `列管案逾期 ${-left} 天` : `列管案 ${left} 天後到期`}：${c.subject}`, detail: `${c.resolution} 最新進度：${c.progress || '未填'}`, chain: lv === 2 ? `${c.owner} → 副校長` : c.owner, demo: c.demo }, lv);
      });
      ['115', '116'].concat(st.projects.map(p => p.year)).filter((y, i, l) => l.indexOf(y) === i).forEach(y => {
        if (filter && filter.year && filter.year !== 'ALL' && filter.year !== y) return;
        if (filter && filter.program && !['ALL', 'ZF'].includes(filter.program)) return;
        const z = store.getZfRatio(y);
        if (z.known) z.issues.forEach((msg, i) => add({ program: 'ZF', year: y, short: '整發經費', name: '整體發展獎勵補助經費' }, { id: `ZF-${y}-${i}`, tab: 'overview', targetId: '', owner: '會計室', email: '', roles: ['ACCOUNT'], category: '經資門比率', severity: 'CRITICAL', days: 0, title: msg, detail: `資本門 ${money(z.capital)} 元、經常門 ${money(z.current)} 元，資本門占 ${(z.ratio * 100).toFixed(1)}%。`, chain: '會計室 → 秘書處' }, 2));
      });
    }

    const rank = { CRITICAL: 0, WARNING: 1, INFO: 2 };
    return out.map(a => ({ ...a, snoozedUntil: st.snoozed[a.id] > today ? st.snoozed[a.id] : null, notifiedOn: st.notified[a.id] || null }))
      .sort((a, b) => rank[a.severity] - rank[b.severity] || a.days - b.days);
  }

  /** 依目前角色取得未暫緩的提醒 */
  function alertsForRole(filter, role) { return evaluateAlerts(filter).filter(a => !a.snoozedUntil && a.audience.includes(role)); }

  function generateNotificationDraft(a, channel) {
    // 外送訊息只放必要資訊：金額一律遮蔽，LINE 不含計畫名稱、事由與人員
    if (channel === 'LINE') return [`【輔英科大管考提醒】${a.category}`, `案件代碼：${a.targetId || a.id}`, '請至整合管考平台查看內容並處理，謝謝。'].join('\n');
    const mask = t => t.replace(/[\d,]+ 元/g, '（金額請至平台查看）');
    return {
      to: a.email || '',
      subject: `[管考提醒] ${a.category}（${a.targetId || a.id}）`,
      body: [`${a.owner} 您好：`, '', `以下事項需要您處理：`, '', `事項：${a.title}`, `計畫：${a.projectFullName}（${a.year} 年度）`, `說明：${mask(a.detail)}`, `通知對象：${a.chain}`, '', '請至「高教深耕・整發・USR 整合管考平台」更新資料。更新完成後，此提醒會自動解除。', '', `輔英科技大學 ${S.PROGRAMS[a.program].office} 敬上`].join('\n')
    };
  }

  global.FYReminderEngine = { evaluateAlerts, alertsForRole, generateNotificationDraft };
})(window);
