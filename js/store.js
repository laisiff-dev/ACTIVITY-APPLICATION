// 輔英科技大學 高教深耕 × USR 整合管考平台 - 統一資料存取與統計引擎 (DataStore)
// Phase 1 使用 localStorage 持久化，預留抽象層以便 Phase 2 無痛切換至校內後端 API / 資料庫
(function (global) {
  'use strict';

  const STORAGE_KEY = 'fy_usr_sprout_platform_v1';
  let state = null;
  const listeners = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          state = parsed;
          return state;
        }
      }
    } catch (err) {
      console.warn('無法讀取本機儲存資料，將載入預設示範資料：', err);
    }
    state = global.FYSeedData.createInitialState();
    saveState(false);
    return state;
  }

  function saveState(notify = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('儲存資料失敗：', err);
    }
    if (notify) {
      listeners.forEach(fn => {
        try { fn(state); } catch (e) { console.error(e); }
      });
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    if (!state) loadState();
    return state;
  }

  function resetToSeed() {
    state = global.FYSeedData.createInitialState();
    saveState(true);
    return state;
  }

  function exportJSON() {
    return JSON.stringify(getState(), null, 2);
  }

  function importJSON(jsonString) {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !Array.isArray(parsed.projects) || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.activities)) {
      throw new Error('匯入的 JSON 檔案格式不正確（缺少 projects / tasks / activities 欄位）');
    }
    state = parsed;
    saveState(true);
    return state;
  }

  // --- Projects ---
  function getProjects(tierFilter = 'ALL') {
    const projects = getState().projects;
    if (!tierFilter || tierFilter === 'ALL') return projects;
    return projects.filter(p => p.tier === tierFilter);
  }

  function getProjectById(id) {
    return getState().projects.find(p => p.id === id) || null;
  }

  function updateProject(id, patch) {
    const proj = getProjectById(id);
    if (!proj) return null;
    Object.assign(proj, patch);
    saveState(true);
    return proj;
  }

  // --- Tasks (WBS) ---
  function getTasks(projectId = 'ALL') {
    const tasks = getState().tasks;
    if (!projectId || projectId === 'ALL') return tasks;
    return tasks.filter(t => t.projectId === projectId);
  }

  function addTask(taskData) {
    const s = getState();
    const newTask = {
      id: 'TASK-' + String(Date.now()).slice(-6),
      projectId: taskData.projectId,
      wbsCode: taskData.wbsCode || 'W-' + (s.tasks.length + 1),
      title: taskData.title,
      owner: taskData.owner,
      ownerEmail: taskData.ownerEmail || '',
      dueDate: taskData.dueDate,
      progress: Number(taskData.progress) || 0,
      status: Number(taskData.progress) >= 100 ? 'COMPLETED' : (Number(taskData.progress) > 0 ? 'IN_PROGRESS' : 'NOT_STARTED'),
      kpiTarget: taskData.kpiTarget || '',
      deliverable: taskData.deliverable || ''
    };
    s.tasks.unshift(newTask);
    saveState(true);
    return newTask;
  }

  function updateTask(id, patch) {
    const s = getState();
    const task = s.tasks.find(t => t.id === id);
    if (!task) return null;
    Object.assign(task, patch);
    if (typeof task.progress === 'number') {
      task.progress = Math.max(0, Math.min(100, task.progress));
      if (task.progress >= 100) task.status = 'COMPLETED';
      else if (task.progress > 0) task.status = 'IN_PROGRESS';
      else task.status = 'NOT_STARTED';
    }
    saveState(true);
    return task;
  }

  function deleteTask(id) {
    const s = getState();
    s.tasks = s.tasks.filter(t => t.id !== id);
    saveState(true);
  }

  // --- Activities ---
  function getActivities(projectId = 'ALL') {
    const acts = getState().activities;
    if (!projectId || projectId === 'ALL') return acts;
    return acts.filter(a => a.projectId === projectId);
  }

  function getActivityById(id) {
    return getState().activities.find(a => a.id === id) || null;
  }

  function addActivity(actData) {
    const s = getState();
    const seq = String(s.activities.length + 1).padStart(3, '0');
    const newAct = {
      id: `ACT-${s.year}-U${seq}`,
      mode: actData.mode || 'USR',
      projectId: actData.projectId || null,
      taskId: actData.taskId || null,
      title: actData.title,
      category: actData.category || 'WORKSHOP',
      department: actData.department || '',
      applicant: actData.applicant || '',
      applicantEmail: actData.applicantEmail || '',
      startDate: actData.startDate || global.FYSeedData.formatDateOffset(7),
      endDate: actData.endDate || global.FYSeedData.formatDateOffset(7),
      location: actData.location || '',
      expectedPeople: Number(actData.expectedPeople) || 0,
      fundingBucket: actData.fundingBucket || 'GRANT',
      expenseType: actData.expenseType || 'CURRENT',
      requestedBudget: Number(actData.requestedBudget) || 0,
      approvalStatus: actData.approvalStatus || 'APPROVED',
      approvalStage: actData.approvalStage || '終審核定完成（已圈存預算）',
      budgetItems: actData.budgetItems || [],
      reimbursement: {
        status: 'PENDING',
        actualAmount: 0,
        returnedBalance: 0,
        settledDate: '',
        voucherNo: '',
        note: ''
      },
      outcome: {
        submitted: false,
        submittedDate: '',
        actualStudents: 0,
        actualCommunity: 0,
        actualPartners: 0,
        satisfactionRate: 0,
        sdgs: actData.sdgs || [],
        photoCount: 0,
        qualitativeSummary: ''
      }
    };
    s.activities.unshift(newAct);
    saveState(true);
    return newAct;
  }

  function submitReimbursement(activityId, data) {
    const act = getActivityById(activityId);
    if (!act) return null;
    const actualAmount = Math.max(0, Number(data.actualAmount) || 0);
    const returnedBalance = act.requestedBudget - actualAmount;
    act.reimbursement = {
      status: 'VERIFIED',
      actualAmount,
      returnedBalance,
      settledDate: data.settledDate || global.FYSeedData.formatDateOffset(0),
      voucherNo: data.voucherNo || `FY-VCH-${Date.now().toString().slice(-6)}`,
      note: data.note || ''
    };
    saveState(true);
    return act;
  }

  function submitOutcome(activityId, data) {
    const act = getActivityById(activityId);
    if (!act) return null;
    act.outcome = {
      submitted: true,
      submittedDate: global.FYSeedData.formatDateOffset(0),
      actualStudents: Number(data.actualStudents) || 0,
      actualCommunity: Number(data.actualCommunity) || 0,
      actualPartners: Number(data.actualPartners) || 0,
      satisfactionRate: Number(data.satisfactionRate) || 0,
      sdgs: Array.isArray(data.sdgs) ? data.sdgs : [],
      photoCount: Number(data.photoCount) || 0,
      qualitativeSummary: data.qualitativeSummary || ''
    };
    saveState(true);
    return act;
  }

  // --- Computed Metrics ---
  function getProjectMetrics(projectId) {
    const proj = getProjectById(projectId);
    if (!proj) return null;

    const totalBudget = (Number(proj.grantBudget) || 0) + (Number(proj.matchBudget) || 0);
    const acts = getActivities(projectId).filter(a => a.approvalStatus !== 'REJECTED' && a.approvalStatus !== 'DRAFT');
    const tasks = getTasks(projectId);

    let encumbered = 0;
    let expended = 0;
    let returnedTotal = 0;
    let grantSpent = 0;
    let matchSpent = 0;
    let capitalSpent = 0;

    let actualStudents = 0;
    let actualCommunity = 0;
    let actualPartners = 0;
    let satSum = 0;
    let satCount = 0;
    let outcomesDone = 0;
    const sdgCounts = {};

    acts.forEach(a => {
      if (a.reimbursement && a.reimbursement.status === 'VERIFIED') {
        const amt = Number(a.reimbursement.actualAmount) || 0;
        expended += amt;
        returnedTotal += Math.max(0, Number(a.reimbursement.returnedBalance) || 0);
        if (a.fundingBucket === 'MATCH') matchSpent += amt;
        else grantSpent += amt;
        if (a.expenseType === 'CAPITAL') capitalSpent += amt;
      } else {
        encumbered += Number(a.requestedBudget) || 0;
      }

      if (a.outcome && a.outcome.submitted) {
        outcomesDone++;
        actualStudents += Number(a.outcome.actualStudents) || 0;
        actualCommunity += Number(a.outcome.actualCommunity) || 0;
        actualPartners += Number(a.outcome.actualPartners) || 0;
        if (a.outcome.satisfactionRate > 0) {
          satSum += Number(a.outcome.satisfactionRate);
          satCount++;
        }
        (a.outcome.sdgs || []).forEach(tag => {
          sdgCounts[tag] = (sdgCounts[tag] || 0) + 1;
        });
      }
    });

    const remaining = totalBudget - encumbered - expended;
    const executionRate = totalBudget > 0 ? Math.round((expended / totalBudget) * 1000) / 10 : 0;
    const committedRate = totalBudget > 0 ? Math.round(((expended + encumbered) / totalBudget) * 1000) / 10 : 0;

    const todayStr = global.FYSeedData.formatDateOffset(0);
    let completedTasks = 0;
    let delayedTasks = 0;
    let progressSum = 0;

    tasks.forEach(t => {
      progressSum += Number(t.progress) || 0;
      if (t.progress >= 100 || t.status === 'COMPLETED') {
        completedTasks++;
      } else if (t.dueDate && t.dueDate < todayStr) {
        delayedTasks++;
      }
    });

    const avgTaskProgress = tasks.length > 0 ? Math.round(progressSum / tasks.length) : 0;
    const avgSatisfaction = satCount > 0 ? Math.round((satSum / satCount) * 10) / 10 : 0;

    // 燈號判定
    let health = 'GREEN';
    if (delayedTasks > 0 || executionRate < (proj.expectedExecThreshold - 15)) {
      health = 'RED';
    } else if (executionRate < proj.expectedExecThreshold) {
      health = 'YELLOW';
    }

    return {
      project: proj,
      totalBudget,
      encumbered,
      expended,
      returnedTotal,
      remaining,
      executionRate,
      committedRate,
      grantSpent,
      matchSpent,
      capitalSpent,
      activityCount: acts.length,
      taskCount: tasks.length,
      completedTasks,
      delayedTasks,
      avgTaskProgress,
      outcomesDone,
      actualStudents,
      actualCommunity,
      actualPartners,
      avgSatisfaction,
      sdgCounts,
      health
    };
  }

  function getPortfolioSummary(projectFilterId = 'ALL') {
    const projects = projectFilterId === 'ALL'
      ? getProjects()
      : getProjects().filter(p => p.id === projectFilterId);

    const metricsList = projects.map(p => getProjectMetrics(p.id));
    const totals = {
      projectCount: projects.length,
      totalBudget: 0,
      encumbered: 0,
      expended: 0,
      returnedTotal: 0,
      remaining: 0,
      taskCount: 0,
      completedTasks: 0,
      delayedTasks: 0,
      activityCount: 0,
      outcomesDone: 0,
      actualStudents: 0,
      actualCommunity: 0,
      actualPartners: 0,
      sdgCounts: {},
      sproutDim2Budget: 0,
      sproutDim2Expended: 0
    };

    let progressWeighted = 0;
    let satSum = 0;
    let satProjects = 0;

    metricsList.forEach(m => {
      totals.totalBudget += m.totalBudget;
      totals.encumbered += m.encumbered;
      totals.expended += m.expended;
      totals.returnedTotal += m.returnedTotal;
      totals.remaining += m.remaining;
      totals.taskCount += m.taskCount;
      totals.completedTasks += m.completedTasks;
      totals.delayedTasks += m.delayedTasks;
      totals.activityCount += m.activityCount;
      totals.outcomesDone += m.outcomesDone;
      totals.actualStudents += m.actualStudents;
      totals.actualCommunity += m.actualCommunity;
      totals.actualPartners += m.actualPartners;
      progressWeighted += m.avgTaskProgress;
      if (m.avgSatisfaction > 0) {
        satSum += m.avgSatisfaction;
        satProjects++;
      }
      Object.keys(m.sdgCounts).forEach(k => {
        totals.sdgCounts[k] = (totals.sdgCounts[k] || 0) + m.sdgCounts[k];
      });
      if (m.project.tier === 'HUB') {
        totals.sproutDim2Budget += m.totalBudget;
        totals.sproutDim2Expended += m.expended;
      }
    });

    totals.executionRate = totals.totalBudget > 0 ? Math.round((totals.expended / totals.totalBudget) * 1000) / 10 : 0;
    totals.committedRate = totals.totalBudget > 0 ? Math.round(((totals.expended + totals.encumbered) / totals.totalBudget) * 1000) / 10 : 0;
    totals.avgTaskProgress = metricsList.length > 0 ? Math.round(progressWeighted / metricsList.length) : 0;
    totals.avgSatisfaction = satProjects > 0 ? Math.round((satSum / satProjects) * 10) / 10 : 0;

    return { totals, metricsList };
  }

  function dismissAlert(alertId) {
    const s = getState();
    if (!s.dismissedAlerts) s.dismissedAlerts = [];
    if (!s.dismissedAlerts.includes(alertId)) {
      s.dismissedAlerts.push(alertId);
      saveState(true);
    }
  }

  function clearDismissedAlerts() {
    const s = getState();
    s.dismissedAlerts = [];
    saveState(true);
  }

  global.FYStore = {
    loadState,
    getState,
    subscribe,
    resetToSeed,
    exportJSON,
    importJSON,
    getProjects,
    getProjectById,
    updateProject,
    getTasks,
    addTask,
    updateTask,
    deleteTask,
    getActivities,
    getActivityById,
    addActivity,
    submitReimbursement,
    submitOutcome,
    getProjectMetrics,
    getPortfolioSummary,
    dismissAlert,
    clearDismissedAlerts
  };
})(window);
