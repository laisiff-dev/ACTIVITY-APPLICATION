// 輔英科技大學 USR 管考平台 - 自動化提醒與異常升級引擎 (ReminderEngine)
(function (global) {
  'use strict';

  function daysBetween(dateStrA, dateStrB) {
    if (!dateStrA || !dateStrB) return 0;
    const a = new Date(dateStrA + 'T00:00:00');
    const b = new Date(dateStrB + 'T00:00:00');
    return Math.round((b - a) / (1000 * 60 * 60 * 24));
  }

  function evaluateAlerts(projectFilterId = 'ALL') {
    const store = global.FYStore;
    const state = store.getState();
    const todayStr = global.FYSeedData.formatDateOffset(0);
    const dismissed = new Set(state.dismissedAlerts || []);
    const alerts = [];

    const projects = projectFilterId === 'ALL'
      ? store.getProjects()
      : store.getProjects().filter(p => p.id === projectFilterId);

    const projMap = {};
    projects.forEach(p => { projMap[p.id] = p; });

    // 1. 任務到期預警 & 任務逾期升級
    store.getTasks(projectFilterId).forEach(task => {
      if (task.progress >= 100 || task.status === 'COMPLETED') return;
      const proj = projMap[task.projectId];
      if (!proj) return;

      const daysLeft = daysBetween(todayStr, task.dueDate);
      if (daysLeft < 0) {
        const overdueDays = Math.abs(daysLeft);
        let escalation = '承辦人';
        if (overdueDays >= 7) escalation = `${task.owner} → 升級通知 ${proj.piName} ＋ USR 推動辦公室`;
        else if (overdueDays >= 3) escalation = `${task.owner} → 升級通知 ${proj.piName}`;

        alerts.push({
          id: `AL-TASK-OVERDUE-${task.id}`,
          severity: 'CRITICAL',
          category: '任務逾期',
          projectId: proj.id,
          projectName: proj.name,
          tier: proj.tier,
          targetId: task.id,
          targetTab: 'tasks',
          owner: task.owner,
          ownerEmail: task.ownerEmail || proj.coordinatorEmail,
          escalation,
          title: `【逾期 ${overdueDays} 天】${task.wbsCode} ${task.title}`,
          detail: `原定完成日 ${task.dueDate}，目前進度僅 ${task.progress}%。請立即更新執行進度或說明展延原因。`,
          daysMetric: -overdueDays
        });
      } else if (daysLeft <= 14 && task.progress < 80) {
        alerts.push({
          id: `AL-TASK-SOON-${task.id}`,
          severity: daysLeft <= 3 ? 'CRITICAL' : 'WARNING',
          category: '任務即期',
          projectId: proj.id,
          projectName: proj.name,
          tier: proj.tier,
          targetId: task.id,
          targetTab: 'tasks',
          owner: task.owner,
          ownerEmail: task.ownerEmail || proj.coordinatorEmail,
          escalation: `第一線提醒：${task.owner}`,
          title: `【倒數 ${daysLeft} 天】${task.wbsCode} ${task.title}`,
          detail: `截止日為 ${task.dueDate}，目前進度 ${task.progress}%，建議提前檢視交付物（${task.deliverable || '佐證資料'}）。`,
          daysMetric: daysLeft
        });
      }
    });

    // 2. 活動結束後：成果催繳 (+7 天) & 經費核銷催辦 (+14 天)
    store.getActivities(projectFilterId).forEach(act => {
      if (act.approvalStatus !== 'APPROVED') return;
      const proj = projMap[act.projectId];
      if (!proj) return;

      const daysAfterEnd = daysBetween(act.endDate, todayStr);
      if (daysAfterEnd <= 0) return;

      // 成果未繳
      if (!act.outcome || !act.outcome.submitted) {
        if (daysAfterEnd >= 7) {
          const isSevere = daysAfterEnd >= 14;
          alerts.push({
            id: `AL-OUTCOME-${act.id}`,
            severity: isSevere ? 'CRITICAL' : 'WARNING',
            category: '成果催繳',
            projectId: proj.id,
            projectName: proj.name,
            tier: proj.tier,
            targetId: act.id,
            targetTab: 'outcomes',
            owner: act.applicant,
            ownerEmail: act.applicantEmail || proj.coordinatorEmail,
            escalation: isSevere ? `${act.applicant} → 升級通知 ${proj.piName}` : `第一線提醒：${act.applicant}`,
            title: `【成果缺繳 ${daysAfterEnd} 天】${act.title}`,
            detail: `活動已於 ${act.endDate} 結束，請儘速回填實到人次、問卷滿意度、SDGs 標籤與質化紀實。`,
            daysMetric: -daysAfterEnd
          });
        }
      }

      // 經費未核銷
      if (!act.reimbursement || act.reimbursement.status !== 'VERIFIED') {
        if (daysAfterEnd >= 14) {
          const isSevere = daysAfterEnd >= 21;
          alerts.push({
            id: `AL-REIMB-${act.id}`,
            severity: 'CRITICAL',
            category: '核銷催辦',
            projectId: proj.id,
            projectName: proj.name,
            tier: proj.tier,
            targetId: act.id,
            targetTab: 'reimbursement',
            owner: act.applicant,
            ownerEmail: act.applicantEmail || proj.coordinatorEmail,
            escalation: isSevere ? `${act.applicant} → 升級通知 ${proj.piName} ＋ USR 辦公室` : `${act.applicant} ＋ 計畫助理`,
            title: `【逾期未核銷 ${daysAfterEnd} 天】${act.title}（圈存 NT$ ${Number(act.requestedBudget).toLocaleString()}）`,
            detail: `活動於 ${act.endDate} 結束，已逾 14 天尚未完成核銷入帳，圈存金額尚未釋放結餘，影響計畫實支執行率。`,
            daysMetric: -daysAfterEnd
          });
        }
      }
    });

    // 3. 計畫經費執行率預警
    projects.forEach(proj => {
      const m = store.getProjectMetrics(proj.id);
      if (m.executionRate < proj.expectedExecThreshold) {
        const gap = Math.round((proj.expectedExecThreshold - m.executionRate) * 10) / 10;
        const neededAmount = Math.round(m.totalBudget * (proj.expectedExecThreshold / 100) - m.expended);
        alerts.push({
          id: `AL-EXEC-${proj.id}`,
          severity: gap >= 15 ? 'CRITICAL' : 'WARNING',
          category: '執行率預警',
          projectId: proj.id,
          projectName: proj.name,
          tier: proj.tier,
          targetId: proj.id,
          targetTab: 'dashboard',
          owner: proj.coordinator,
          ownerEmail: proj.coordinatorEmail,
          escalation: `${proj.coordinator} ＋ ${proj.piName} ＋ USR 推動辦公室`,
          title: `【經費執行率落後】${proj.name}（實支 ${m.executionRate}% / 目標 ${proj.expectedExecThreshold}%）`,
          detail: `目前實支 ${m.expended.toLocaleString()} 元（另有圈存 ${m.encumbered.toLocaleString()} 元待核銷），距離階段目標尚缺約 ${Math.max(0, neededAmount).toLocaleString()} 元，請加速核銷與活動排程。`,
          daysMetric: -gap
        });
      }
    });

    // 4. 報部 / 校內評鑑里程碑倒數
    (state.milestones || []).forEach(ms => {
      const daysLeft = daysBetween(todayStr, ms.dueDate);
      if (daysLeft >= 0 && daysLeft <= 30) {
        const matchTier = projects.some(p => ms.appliesTo.includes(p.tier));
        if (matchTier) {
          alerts.push({
            id: `AL-MS-${ms.id}`,
            severity: daysLeft <= 10 ? 'WARNING' : 'INFO',
            category: '管考里程碑',
            projectId: 'ALL',
            projectName: ms.appliesTo.includes('HUB') ? '校內 USR-HUB 三案' : '教育部 USR 深耕與萌芽案',
            tier: ms.appliesTo[0],
            targetId: ms.id,
            targetTab: 'outcomes',
            owner: ms.owner,
            ownerEmail: 'user@example.com',
            escalation: '全體對應計畫主持人與承辦人',
            title: `【考評倒數 ${daysLeft} 天】${ms.title}`,
            detail: `預定檢核日期 ${ms.dueDate}。請於「成果彙整與報表中心」確認各案核銷與佐證照片已補齊。`,
            daysMetric: daysLeft
          });
        }
      }
    });

    // 排序：CRITICAL -> WARNING -> INFO
    const rank = { CRITICAL: 0, WARNING: 1, INFO: 2 };
    alerts.sort((a, b) => rank[a.severity] - rank[b.severity] || a.daysMetric - b.daysMetric);

    return alerts.map(a => ({
      ...a,
      isDismissed: dismissed.has(a.id)
    }));
  }

  function generateNotificationDraft(alert, channel = 'EMAIL') {
    if (channel === 'LINE') {
      return [
        `🔔【輔英科大 USR 管考系統自動提醒】`,
        `📌 提醒類別：${alert.category}`,
        `📁 所屬計畫：${alert.projectName}`,
        `⚠️ 事項內容：${alert.title}`,
        `📝 說明：${alert.detail}`,
        `👤 通知／升級對象：${alert.escalation}`,
        `👉 請登入「輔英高教深耕 × USR 整合管考平台」儘速處理，謝謝！`
      ].join('\n');
    }

    return {
      to: alert.ownerEmail || 'user@example.com',
      subject: `[輔英科大 USR 管考自動提醒] ${alert.category} - ${alert.title}`,
      body: [
        `${alert.owner} 您好：`,
        ``,
        `本信件由「輔英科技大學 高教深耕 × USR 整合管考平台」自動發送。`,
        `系統偵測到您負責之計畫項目需儘速處理：`,
        ``,
        `■ 所屬計畫：${alert.projectName}`,
        `■ 提醒類別：${alert.category}`,
        `■ 事項摘要：${alert.title}`,
        `■ 詳細說明：${alert.detail}`,
        `■ 追蹤層級：${alert.escalation}`,
        ``,
        `請儘速登入管考平台更新任務進度、補齊成果資料或送出經費核銷單。`,
        `若已完成辦理，請忽略此提醒或於系統內標記結案。`,
        ``,
        `輔英科技大學 USR 推動辦公室 / 計畫管考組 敬上`
      ].join('\n')
    };
  }

  global.FYReminderEngine = {
    evaluateAlerts,
    generateNotificationDraft,
    daysBetween
  };
})(window);
