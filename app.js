// 輔英科技大學 高教深耕 × USR 整合管考平台 - 主控制器 (App Controller)
(function (global) {
  'use strict';

  const Store = global.FYStore;
  const Seed = global.FYSeedData;
  const BudgetEngine = global.FYBudgetEngine;
  const ReminderEngine = global.FYReminderEngine;

  const uiState = {
    mode: 'USR',          // 'USR' | 'SPROUT'
    activeTab: 'dashboard',
    projectFilter: 'ALL',
    taskOwnerFilter: 'ALL',
    taskStatusFilter: 'ALL',
    reimbStatusFilter: 'ALL',
    reminderOwnerFilter: 'ALL',
    reminderSeverityFilter: 'ALL'
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(n) {
    return 'NT$ ' + Math.round(Number(n) || 0).toLocaleString();
  }

  function fmtNum(n) {
    return Math.round(Number(n) || 0).toLocaleString();
  }

  function getWeekdayZh(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return '—';
    return ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][d.getDay()];
  }

  function fundingBucketLabel(code) {
    if (code === 'MATCH') return '校內配合款';
    if (code === 'SPROUT_DIM2') return '深耕面向2(HUB)';
    return '教育部補助款';
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  }

  function showToast(msg, isError = false) {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMsg');
    const toastIcon = toast.querySelector('.toast-icon');
    toastMsg.textContent = msg;
    if (isError) {
      toastIcon.className = 'fa-solid fa-circle-exclamation toast-icon';
      toastIcon.style.color = '#ef4444';
    } else {
      toastIcon.className = 'fa-solid fa-circle-check toast-icon';
      toastIcon.style.color = '#10b981';
    }
    toast.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.remove('show'), 4200);
  }

  // =========================================================================
  // Initialization
  // =========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    Store.loadState();
    initNavigation();
    initGlobalActions();
    initApplyForm();
    initModals();
    initSdgSelectors();
    seedDefaultApplyFormRows();

    Store.subscribe(() => renderAll());
    renderAll();
  });

  function initNavigation() {
    // Mode Switcher
    document.getElementById('btnModeUSR').addEventListener('click', () => switchMode('USR'));
    document.getElementById('btnModeSPROUT').addEventListener('click', () => switchMode('SPROUT'));

    // USR Tabs
    document.getElementById('usrTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      switchTab(btn.dataset.tab);
    });

    // Global Project Filter
    document.getElementById('globalProjectFilter').addEventListener('change', (e) => {
      uiState.projectFilter = e.target.value;
      renderAll();
    });

    // Quick Reminder Bell
    document.getElementById('btnQuickReminders').addEventListener('click', () => {
      switchMode('USR');
      switchTab('reminders');
    });

    // Dashboard Shortcuts
    document.getElementById('btnDashNewActivity').addEventListener('click', () => {
      switchMode('USR');
      switchTab('apply');
    });
    document.getElementById('btnDashOpenReport').addEventListener('click', openSummaryReportModal);
    document.getElementById('btnViewAllAlerts').addEventListener('click', () => switchTab('reminders'));

    // Filter controls
    document.getElementById('taskOwnerFilter').addEventListener('change', (e) => {
      uiState.taskOwnerFilter = e.target.value;
      renderTasksView();
    });
    document.getElementById('taskStatusFilter').addEventListener('change', (e) => {
      uiState.taskStatusFilter = e.target.value;
      renderTasksView();
    });
    document.getElementById('reimbStatusFilter').addEventListener('change', (e) => {
      uiState.reimbStatusFilter = e.target.value;
      renderReimbursementView();
    });
    document.getElementById('reminderOwnerFilter').addEventListener('change', (e) => {
      uiState.reminderOwnerFilter = e.target.value;
      renderRemindersView();
    });
    document.getElementById('reminderSeverityFilter').addEventListener('change', (e) => {
      uiState.reminderSeverityFilter = e.target.value;
      renderRemindersView();
    });
    document.getElementById('btnRestoreAlerts').addEventListener('click', () => {
      Store.clearDismissedAlerts();
      showToast('已恢復顯示所有系統自動提醒！');
    });
  }

  function switchMode(mode) {
    uiState.mode = mode;
    document.getElementById('btnModeUSR').classList.toggle('active', mode === 'USR');
    document.getElementById('btnModeSPROUT').classList.toggle('active', mode === 'SPROUT');
    document.getElementById('usrSubnav').style.display = mode === 'USR' ? '' : 'none';

    if (mode === 'SPROUT') {
      showPane('apply');
      configureApplyModeUI('SPROUT');
    } else {
      showPane(uiState.activeTab);
      configureApplyModeUI('USR');
    }
    renderAll();
  }

  function switchTab(tabName) {
    uiState.activeTab = tabName;
    document.querySelectorAll('#usrTabs .tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    showPane(tabName);
    if (tabName === 'apply') {
      configureApplyModeUI(uiState.mode);
      updateApplyBalanceAndWorkflow();
      recalculateBudget();
    }
  }

  function showPane(name) {
    document.querySelectorAll('.view-pane').forEach(p => {
      p.classList.toggle('active', p.id === `view-${name}`);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function configureApplyModeUI(mode) {
    const isUsr = mode === 'USR';
    document.getElementById('usrProjectFields').style.display = isUsr ? '' : 'none';
    document.getElementById('sproutProjectFields').style.display = isUsr ? 'none' : '';
    document.getElementById('applyViewTitle').innerHTML = isUsr
      ? '<i class="fa-solid fa-file-signature"></i> USR 活動與經費線上申請（共用主計防呆引擎）'
      : '<i class="fa-solid fa-layer-group"></i> 高教深耕計畫活動線上申請與經費編列系統';
    document.getElementById('applyViewSubtitle').textContent = isUsr
      ? '關聯 USR 5 案與工作任務，送審核定後自動圈存計畫可用餘額，並於活動結束自動啟動 T+7 成果／T+14 核銷提醒'
      : '高等教育深耕計畫四大面向架構 ‧ 與 USR 共用主計法規與二代健保防呆引擎';
    document.getElementById('section1Title').innerHTML = isUsr
      ? '<i class="fa-solid fa-sitemap"></i> 區塊 1：USR 計畫歸屬、WBS 任務與經費款源分帳'
      : '<i class="fa-solid fa-sitemap"></i> 區塊 1：基本資訊與高教深耕四大面向架構連動';
    updateApplyBalanceAndWorkflow();
  }

  function initGlobalActions() {
    // Export JSON Backup
    document.getElementById('btnExportData').addEventListener('click', () => {
      const json = Store.exportJSON();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `輔英USR管考平台備份_${Seed.formatDateOffset(0)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('已匯出完整平台 JSON 備份檔！');
    });

    // Import JSON Backup
    document.getElementById('inputImportData').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          Store.importJSON(reader.result);
          showToast('成功匯入 JSON 備份資料！所有管考進度與經費已更新。');
        } catch (err) {
          showToast('匯入失敗：' + err.message, true);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Reset Seed
    document.getElementById('btnResetSeed').addEventListener('click', () => {
      if (confirm('確定要重設為 115 年度輔英科大 USR 五案示範資料嗎？目前本機異動將會被覆蓋。')) {
        Store.resetToSeed();
        showToast('已重設為 115 年度五案示範資料。');
      }
    });

    // Export Outcomes CSV
    document.getElementById('btnExportCsv').addEventListener('click', exportOutcomesCsv);
    document.getElementById('btnPrintSummaryReport').addEventListener('click', openSummaryReportModal);
    document.getElementById('btnPrintSummaryConfirm').addEventListener('click', () => window.print());
  }

  // =========================================================================
  // Master Render
  // =========================================================================
  function renderAll() {
    populateGlobalFilter();
    updateAlertBadges();
    renderDashboard();
    renderTasksView();
    populateApplyProjectSelects();
    renderReimbursementView();
    renderOutcomesView();
    renderRemindersView();
  }

  function populateGlobalFilter() {
    const sel = document.getElementById('globalProjectFilter');
    const projects = Store.getProjects();
    const prev = uiState.projectFilter;
    let html = '<option value="ALL">全校 USR 五案總覽（1深耕・1萌芽・3 HUB）</option>';
    projects.forEach(p => {
      const tier = Seed.TIER_META[p.tier].shortLabel;
      html += `<option value="${esc(p.id)}">[${esc(tier)}] ${esc(p.name)}</option>`;
    });
    sel.innerHTML = html;
    sel.value = prev;
  }

  function updateAlertBadges() {
    const alerts = ReminderEngine.evaluateAlerts('ALL').filter(a => !a.isDismissed);
    const activeCount = alerts.filter(a => a.severity === 'CRITICAL' || a.severity === 'WARNING').length;
    document.getElementById('navAlertCount').textContent = activeCount;
    document.getElementById('tabAlertCount').textContent = activeCount;
  }

  // =========================================================================
  // View 1: Dashboard
  // =========================================================================
  function renderDashboard() {
    const { totals, metricsList } = Store.getPortfolioSummary(uiState.projectFilter);
    const alerts = ReminderEngine.evaluateAlerts(uiState.projectFilter).filter(a => !a.isDismissed);
    const criticalCount = alerts.filter(a => a.severity === 'CRITICAL').length;

    // 1. KPI Cards
    document.getElementById('dashboardKpiCards').innerHTML = `
      <div class="kpi-stat-card">
        <div class="kpi-stat-top"><span>核定總預算 (${totals.projectCount} 案)</span><i class="fa-solid fa-sack-dollar" style="color:#2563eb;"></i></div>
        <div class="kpi-stat-value">${fmtMoney(totals.totalBudget)}</div>
        <div class="kpi-stat-sub">
          <span>可用餘額：<strong>${fmtMoney(totals.remaining)}</strong></span>
          <span class="text-success">結餘回流：+${fmtMoney(totals.returnedTotal)}</span>
        </div>
      </div>
      <div class="kpi-stat-card accent-emerald">
        <div class="kpi-stat-top"><span>經費實支執行率 / 圈存率</span><i class="fa-solid fa-chart-line" style="color:#10b981;"></i></div>
        <div class="kpi-stat-value">${totals.executionRate}% <small style="font-size:0.9rem;color:#64748b;">(含圈存 ${totals.committedRate}%)</small></div>
        <div class="kpi-stat-sub">
          <span>實支：${fmtMoney(totals.expended)}</span>
          <span>圈存待核銷：${fmtMoney(totals.encumbered)}</span>
        </div>
      </div>
      <div class="kpi-stat-card accent-amber">
        <div class="kpi-stat-top"><span>WBS 工作任務總進度</span><i class="fa-solid fa-list-check" style="color:#f59e0b;"></i></div>
        <div class="kpi-stat-value">${totals.avgTaskProgress}%</div>
        <div class="kpi-stat-sub">
          <span>完成 ${totals.completedTasks} / ${totals.taskCount} 項</span>
          <span class="${totals.delayedTasks > 0 ? 'text-danger font-weight-bold' : 'text-success'}">逾期：${totals.delayedTasks} 項</span>
        </div>
      </div>
      <div class="kpi-stat-card accent-violet">
        <div class="kpi-stat-top"><span>累計實踐人次 / 滿意度</span><i class="fa-solid fa-users" style="color:#7c3aed;"></i></div>
        <div class="kpi-stat-value">${fmtNum(totals.actualStudents + totals.actualCommunity)} 人次</div>
        <div class="kpi-stat-sub">
          <span>學生 ${fmtNum(totals.actualStudents)} ｜ 社區 ${fmtNum(totals.actualCommunity)}</span>
          <span>均滿意度：<strong>${totals.avgSatisfaction || '—'}%</strong></span>
        </div>
      </div>
    `;

    // 2. SPROUT Dim 2 Integration Banner
    const hubOnly = Store.getPortfolioSummary('ALL').metricsList.filter(m => m.project.tier === 'HUB');
    const hubTotal = hubOnly.reduce((s, m) => s + m.totalBudget, 0);
    const hubExp = hubOnly.reduce((s, m) => s + m.expended, 0);
    const hubEnc = hubOnly.reduce((s, m) => s + m.encumbered, 0);
    const hubRate = hubTotal > 0 ? Math.round((hubExp / hubTotal) * 1000) / 10 : 0;

    document.getElementById('sproutDim2Banner').innerHTML = `
      <div>
        <strong><i class="fa-solid fa-link" style="color:#2563eb;"></i> 高教深耕 × USR 整合帳務自動勾稽（避免一案兩填）：</strong>
        校內 <strong>USR-HUB 三案</strong> 經費由高教深耕「面向 2：善盡社會責任」支應，合計核定 <strong>${fmtMoney(hubTotal)}</strong>，目前實支 <strong>${fmtMoney(hubExp)} (${hubRate}%)</strong>、圈存 <strong>${fmtMoney(hubEnc)}</strong>，核銷紀錄與成果數據已同步歸戶高教深耕報部統計。
      </div>
      <span class="badge badge-info"><i class="fa-solid fa-shield-halved"></i> 主計規則共用中</span>
    `;

    // 3. Portfolio Project Cards
    const grid = document.getElementById('projectPortfolioGrid');
    grid.innerHTML = metricsList.map(m => {
      const p = m.project;
      const tier = Seed.TIER_META[p.tier];
      const expPct = Math.min(100, m.executionRate);
      const encPct = Math.min(100 - expPct, m.totalBudget > 0 ? Math.round((m.encumbered / m.totalBudget) * 1000) / 10 : 0);
      const healthLabel = m.health === 'GREEN' ? '🟢 進度正常' : (m.health === 'YELLOW' ? '🟡 執行率注意' : '🔴 異常預警');

      return `
        <div class="project-card">
          <div class="project-card-head">
            <div>
              <span class="tier-badge ${tier.badgeClass}"><i class="fa-solid fa-bookmark"></i> ${esc(tier.label)}</span>
              <div class="project-title">${esc(p.name)}</div>
            </div>
            <span class="health-pill health-${m.health}">${healthLabel}</span>
          </div>
          <div class="project-meta">
            <span><i class="fa-solid fa-user-tie"></i> 主持人：${esc(p.piName)}</span>
            <span><i class="fa-solid fa-user-check"></i> 承辦人：${esc(p.coordinator)}</span>
            <span><i class="fa-solid fa-location-dot"></i> 場域：${esc((p.fieldSites || []).join('、'))}</span>
          </div>
          <div>
            <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:4px;">
              <span>經費實支執行率 <strong>${m.executionRate}%</strong>（階段目標 ${p.expectedExecThreshold}%）</span>
              <span class="text-muted">含圈存 ${m.committedRate}%</span>
            </div>
            <div class="stacked-bar-wrap">
              <div class="bar-expended" style="width:${expPct}%;" title="實支 ${fmtMoney(m.expended)}"></div>
              <div class="bar-encumbered" style="width:${encPct}%;" title="圈存 ${fmtMoney(m.encumbered)}"></div>
            </div>
          </div>
          <div class="budget-mini-grid">
            <div><span class="text-muted">核定總額</span><strong>${fmtMoney(m.totalBudget)}</strong><small class="text-muted">${p.matchBudget > 0 ? `補助${fmtNum(p.grantBudget/10000)}萬+配合${fmtNum(p.matchBudget/10000)}萬` : '深耕面向2'}</small></div>
            <div><span class="text-muted">已核銷 / 圈存</span><strong class="text-success">${fmtMoney(m.expended)}</strong><small style="color:#b45309;">圈存 ${fmtMoney(m.encumbered)}</small></div>
            <div><span class="text-muted">可用餘額</span><strong style="color:#2563eb;">${fmtMoney(m.remaining)}</strong><small class="text-muted">任務均進度 ${m.avgTaskProgress}%</small></div>
          </div>
          <div class="project-card-foot">
            <div style="font-size:0.78rem; color:#475569;">
              ${(p.sdgs || []).map(s => `<span class="sdg-tag">${esc(s)}</span>`).join('')}
            </div>
            <div class="btn-group">
              <button class="btn btn-outline-dark btn-sm btn-edit-project" data-project-id="${esc(p.id)}"><i class="fa-solid fa-pen"></i> 編輯計畫</button>
              <button class="btn btn-outline-dark btn-sm btn-jump-tasks" data-project-id="${esc(p.id)}"><i class="fa-solid fa-list-check"></i> 任務(${m.taskCount})</button>
              <button class="btn btn-primary btn-sm btn-jump-apply" data-project-id="${esc(p.id)}"><i class="fa-solid fa-plus"></i> 申請活動</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Bind project card buttons
    grid.querySelectorAll('.btn-edit-project').forEach(btn => {
      btn.addEventListener('click', () => openEditProjectModal(btn.dataset.projectId));
    });
    grid.querySelectorAll('.btn-jump-tasks').forEach(btn => {
      btn.addEventListener('click', () => {
        uiState.projectFilter = btn.dataset.projectId;
        populateGlobalFilter();
        switchTab('tasks');
        renderTasksView();
      });
    });
    grid.querySelectorAll('.btn-jump-apply').forEach(btn => {
      btn.addEventListener('click', () => {
        launchActivityForProject(btn.dataset.projectId, null);
      });
    });

    // 4. Urgent Alerts Preview (Top 5)
    const alertContainer = document.getElementById('dashboardAlertList');
    if (alerts.length === 0) {
      alertContainer.innerHTML = `<div class="alert alert-success m-0"><i class="fa-solid fa-circle-check alert-icon"></i><div>目前所有檢視範圍內之任務、核銷與成果皆如期達標，無異常預警！</div></div>`;
    } else {
      alertContainer.innerHTML = alerts.slice(0, 5).map(a => renderReminderCardHtml(a, true)).join('');
      bindReminderCardEvents(alertContainer);
    }
  }

  // =========================================================================
  // View 2: Work Tasks (WBS)
  // =========================================================================
  function renderTasksView() {
    const allTasks = Store.getTasks(uiState.projectFilter);
    const projects = Store.getProjects();
    const projMap = {};
    projects.forEach(p => { projMap[p.id] = p; });

    // Populate owner filter
    const ownerSel = document.getElementById('taskOwnerFilter');
    const owners = Array.from(new Set(Store.getTasks('ALL').map(t => t.owner).filter(Boolean)));
    ownerSel.innerHTML = '<option value="ALL">全部承辦人</option>' + owners.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join('');
    ownerSel.value = uiState.taskOwnerFilter;

    const todayStr = Seed.formatDateOffset(0);
    const filtered = allTasks.filter(t => {
      if (uiState.taskOwnerFilter !== 'ALL' && t.owner !== uiState.taskOwnerFilter) return false;
      const isDelayed = t.progress < 100 && t.dueDate < todayStr;
      if (uiState.taskStatusFilter === 'DELAYED' && !isDelayed) return false;
      if (uiState.taskStatusFilter === 'COMPLETED' && t.progress < 100) return false;
      if (uiState.taskStatusFilter === 'IN_PROGRESS' && (t.progress >= 100 || isDelayed)) return false;
      return true;
    });

    const tbody = document.getElementById('tasksTbody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding:28px;">查無符合篩選條件的工作任務</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(t => {
      const proj = projMap[t.projectId] || { name: t.projectId, tier: 'HUB' };
      const tier = Seed.TIER_META[proj.tier];
      const daysLeft = ReminderEngine.daysBetween(todayStr, t.dueDate);
      let dueBadge = '';
      if (t.progress >= 100) {
        dueBadge = `<span class="health-pill health-GREEN">已完成</span>`;
      } else if (daysLeft < 0) {
        dueBadge = `<span class="health-pill health-RED">逾期 ${Math.abs(daysLeft)} 天</span>`;
      } else if (daysLeft <= 14) {
        dueBadge = `<span class="health-pill health-YELLOW">倒數 ${daysLeft} 天</span>`;
      } else {
        dueBadge = `<span class="badge badge-info">尚餘 ${daysLeft} 天</span>`;
      }

      return `
        <tr>
          <td>
            <span class="tier-badge ${tier.badgeClass}">${esc(tier.shortLabel)}</span>
            <div style="font-size:0.8rem; font-weight:600; margin-top:4px;">${esc(proj.name)}</div>
          </td>
          <td class="text-center font-weight-bold">${esc(t.wbsCode)}</td>
          <td>
            <div class="font-weight-bold">${esc(t.title)}</div>
            <div style="font-size:0.78rem; color:#64748b; margin-top:2px;">
              <i class="fa-solid fa-bullseye"></i> ${esc(t.kpiTarget || '—')} ｜ <i class="fa-solid fa-folder-open"></i> ${esc(t.deliverable || '—')}
            </div>
          </td>
          <td>
            <strong>${esc(t.owner)}</strong>
            <div style="font-size:0.74rem; color:#64748b;">${esc(t.ownerEmail || '')}</div>
          </td>
          <td>
            <div>${esc(t.dueDate)}</div>
            <div class="mt-1">${dueBadge}</div>
          </td>
          <td>
            <div class="progress-slider-wrap">
              <input type="range" min="0" max="100" step="5" value="${t.progress}" class="task-progress-slider" data-task-id="${esc(t.id)}">
              <span class="progress-pct">${t.progress}%</span>
            </div>
          </td>
          <td>
            <div class="btn-group">
              <button class="btn btn-primary btn-sm btn-task-apply" data-project-id="${esc(t.projectId)}" data-task-id="${esc(t.id)}" title="由此任務直接發起活動與經費申請">
                <i class="fa-solid fa-file-signature"></i> 申請活動
              </button>
              <button class="btn-icon btn-danger btn-del-task" data-task-id="${esc(t.id)}" title="刪除任務">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.task-progress-slider').forEach(slider => {
      slider.addEventListener('input', (e) => {
        e.target.nextElementSibling.textContent = e.target.value + '%';
      });
      slider.addEventListener('change', (e) => {
        const val = Number(e.target.value);
        Store.updateTask(e.target.dataset.taskId, { progress: val });
        showToast(`已更新任務進度為 ${val}%（系統已自動重算儀表板與提醒狀態）`);
      });
    });

    tbody.querySelectorAll('.btn-task-apply').forEach(btn => {
      btn.addEventListener('click', () => {
        launchActivityForProject(btn.dataset.projectId, btn.dataset.taskId);
      });
    });

    tbody.querySelectorAll('.btn-del-task').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm('確定要刪除此工作任務嗎？')) {
          Store.deleteTask(btn.dataset.taskId);
          showToast('已刪除工作任務。');
        }
      });
    });
  }

  function launchActivityForProject(projectId, taskId) {
    switchMode('USR');
    switchTab('apply');
    const projSel = document.getElementById('applyUsrProject');
    if (projectId) {
      projSel.value = projectId;
      populateApplyTaskSelect(projectId);
    }
    if (taskId) {
      document.getElementById('applyUsrTask').value = taskId;
      const task = Store.getTasks(projectId).find(t => t.id === taskId);
      if (task) {
        document.getElementById('actTitle').value = task.title;
        document.getElementById('applicantName').value = task.owner;
        document.getElementById('applicantEmail').value = task.ownerEmail || '';
      }
    }
    const proj = Store.getProjectById(projectId);
    if (proj) {
      const deptSel = document.getElementById('organizerDept');
      if (Array.from(deptSel.options).some(o => o.value === proj.department)) {
        deptSel.value = proj.department;
      }
      document.getElementById('applyFundingBucket').value = proj.tier === 'HUB' ? 'SPROUT_DIM2' : 'GRANT';
      if (!taskId) {
        document.getElementById('applicantName').value = proj.coordinator;
        document.getElementById('applicantEmail').value = proj.coordinatorEmail;
      }
    }
    updateApplyBalanceAndWorkflow();
    recalculateBudget();
    showToast('已自動帶入對應 USR 計畫與任務資料，請繼續填寫活動與經費明細。');
  }

  // =========================================================================
  // View 3: Shared Activity & Budget Application Form
  // =========================================================================
  function initSdgSelectors() {
    const html = Seed.SDG_LIST.map(s => `
      <label class="sdg-chip-label">
        <input type="checkbox" value="${esc(s.id)}"> ${esc(s.label)}
      </label>
    `).join('');
    document.getElementById('applySdgCheckboxes').innerHTML = html;
    document.getElementById('outcomeSdgCheckboxes').innerHTML = html;

    // Default check SDG3 & SDG11 on apply form
    document.querySelectorAll('#applySdgCheckboxes input').forEach(cb => {
      if (['SDG3', 'SDG11'].includes(cb.value)) cb.checked = true;
    });
  }

  function populateApplyProjectSelects() {
    const projects = Store.getProjects();
    const projSel = document.getElementById('applyUsrProject');
    const prevProj = projSel.value || (uiState.projectFilter !== 'ALL' ? uiState.projectFilter : projects[0].id);

    projSel.innerHTML = projects.map(p => {
      const tier = Seed.TIER_META[p.tier].shortLabel;
      return `<option value="${esc(p.id)}">[${esc(tier)}] ${esc(p.name)}</option>`;
    }).join('');
    projSel.value = projects.some(p => p.id === prevProj) ? prevProj : projects[0].id;

    populateApplyTaskSelect(projSel.value);
    updateApplyBalanceAndWorkflow();
    recalculateBudget();
  }

  function populateApplyTaskSelect(projectId) {
    const tasks = Store.getTasks(projectId);
    const taskSel = document.getElementById('applyUsrTask');
    if (tasks.length === 0) {
      taskSel.innerHTML = '<option value="">（本計畫尚無 WBS 任務，可先直接申請）</option>';
    } else {
      taskSel.innerHTML = tasks.map(t => `<option value="${esc(t.id)}">[${esc(t.wbsCode)}] ${esc(t.title)} (${t.progress}%)</option>`).join('');
    }
  }

  function updateApplyBalanceAndWorkflow() {
    const wfContainer = document.getElementById('dynamicWorkflowSteps');
    const applicant = document.getElementById('applicantName').value || '填表承辦人';

    if (uiState.mode === 'SPROUT') {
      const route = ['填表申請人', '單位主管', '高教深耕管考組', '主計室', '研發長/校長'];
      wfContainer.innerHTML = renderWorkflowStepsHtml(route, applicant);
      return;
    }

    const projId = document.getElementById('applyUsrProject').value;
    const m = Store.getProjectMetrics(projId);
    if (!m) return;

    const p = m.project;
    const tier = Seed.TIER_META[p.tier];
    document.getElementById('applyProjectBalanceStrip').innerHTML = `
      <span><i class="fa-solid fa-wallet"></i> 核定預算：<strong>${fmtMoney(m.totalBudget)}</strong></span>
      <span>已實支：<strong>${fmtMoney(m.expended)}</strong></span>
      <span>圈存中：<strong>${fmtMoney(m.encumbered)}</strong></span>
      <span style="color:${m.remaining < 50000 ? '#dc2626' : '#059669'};">目前可用餘額：<strong>${fmtMoney(m.remaining)}</strong></span>
      <span>${p.sproutLink ? `<i class="fa-solid fa-link"></i> ${esc(p.sproutLink)}` : `款源：${esc(p.fundingSource)}`}</span>
    `;

    wfContainer.innerHTML = renderWorkflowStepsHtml(tier.workflowRoute, applicant);
  }

  function renderWorkflowStepsHtml(route, applicantName) {
    return route.map((step, idx) => {
      const cls = idx === 0 ? 'completed' : (idx === 1 ? 'current' : '');
      const icon = idx === 0 ? 'fa-circle-check' : (idx === 1 ? 'fa-circle-play' : 'fa-circle');
      const sub = idx === 0 ? `${esc(applicantName)} (填報中)` : (idx === 1 ? '待簽核' : '系統自動派案');
      const arrow = idx < route.length - 1 ? '<div class="wf-arrow"><i class="fa-solid fa-angle-right"></i></div>' : '';
      return `
        <div class="wf-step ${cls}">
          <i class="fa-solid ${icon}"></i>
          <span>${idx + 1}. ${esc(step)}</span>
          <small>${sub}</small>
        </div>
        ${arrow}
      `;
    }).join('');
  }

  function initApplyForm() {
    // Default dates
    const startInput = document.getElementById('actStartDate');
    const endInput = document.getElementById('actEndDate');
    startInput.value = Seed.formatDateOffset(7);
    endInput.value = Seed.formatDateOffset(7);
    const schedDate = document.querySelector('#scheduleTable .sched-date');
    if (schedDate) {
      schedDate.value = Seed.formatDateOffset(7);
      schedDate.closest('tr').querySelector('.weekday-cell').textContent = getWeekdayZh(schedDate.value);
    }

    // USR Project change
    document.getElementById('applyUsrProject').addEventListener('change', (e) => {
      const proj = Store.getProjectById(e.target.value);
      populateApplyTaskSelect(e.target.value);
      if (proj) {
        document.getElementById('applyFundingBucket').value = proj.tier === 'HUB' ? 'SPROUT_DIM2' : 'GRANT';
        document.getElementById('applicantName').value = proj.coordinator;
        document.getElementById('applicantEmail').value = proj.coordinatorEmail;
      }
      updateApplyBalanceAndWorkflow();
      recalculateBudget();
    });

    // SPROUT Dimension Radio highlight
    document.getElementById('sproutDimensionGroup').addEventListener('change', (e) => {
      document.querySelectorAll('#sproutDimensionGroup .radio-label').forEach(lbl => {
        lbl.classList.toggle('active', lbl.querySelector('input').checked);
      });
    });

    document.getElementById('expectedPeople').addEventListener('input', recalculateBudget);
    document.getElementById('applicantName').addEventListener('input', updateApplyBalanceAndWorkflow);

    // Schedule table events
    const schedTable = document.getElementById('scheduleTable');
    document.getElementById('btnAddSchedule').addEventListener('click', () => {
      const tbody = schedTable.querySelector('tbody');
      const idx = tbody.querySelectorAll('tr').length + 1;
      const defaultDate = document.getElementById('actStartDate').value || Seed.formatDateOffset(7);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="text-center">${idx}</td>
        <td><input type="date" class="form-control form-control-sm sched-date" value="${esc(defaultDate)}"></td>
        <td class="text-center weekday-cell">${getWeekdayZh(defaultDate)}</td>
        <td><input type="text" class="form-control form-control-sm" value="13:30~16:30"></td>
        <td><input type="number" class="form-control form-control-sm schedule-hours" value="3.0" step="0.5"></td>
        <td><input type="text" class="form-control form-control-sm" value="場域共作實踐單元"></td>
        <td><input type="text" class="form-control form-control-sm" value="講師姓名"></td>
        <td><select class="form-control form-control-sm"><option value="INSIDE">校內</option><option value="OUTSIDE" selected>校外</option></select></td>
        <td><input type="text" class="form-control form-control-sm" value="場域據點"></td>
        <td class="text-center"><button class="btn-icon btn-danger btn-del-row" type="button"><i class="fa-solid fa-trash"></i></button></td>
      `;
      tbody.appendChild(tr);
      showToast('已新增活動場次／議程列。');
    });

    schedTable.addEventListener('change', (e) => {
      if (e.target.classList.contains('sched-date')) {
        e.target.closest('tr').querySelector('.weekday-cell').textContent = getWeekdayZh(e.target.value);
      }
    });

    schedTable.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-del-row');
      if (!btn) return;
      const tbody = schedTable.querySelector('tbody');
      if (tbody.querySelectorAll('tr').length <= 1) {
        showToast('活動議程至少需保留一場次！', true);
        return;
      }
      btn.closest('tr').remove();
      tbody.querySelectorAll('tr').forEach((r, i) => { r.querySelector('td').textContent = i + 1; });
    });

    // Budget Table Events
    const budgetTbody = document.getElementById('budgetTbody');
    document.getElementById('btnAddBudgetItem').addEventListener('click', () => {
      addBudgetRow({ code: 'ITEM_01', customName: '', unitPrice: 2000, qty: 2, unit: '節', note: '請填寫用途與計算依據' });
      recalculateBudget();
    });

    document.getElementById('btnAutoInsurance').addEventListener('click', autoInsertInsuranceRow);
    document.getElementById('btnRecalcBudget').addEventListener('click', () => {
      recalculateBudget();
      showToast('已完成經費總額重算與主計法規檢核！');
    });

    budgetTbody.addEventListener('change', (e) => {
      if (e.target.classList.contains('budget-select')) {
        handleBudgetSelectChange(e.target);
      }
      if (e.target.classList.contains('b-price') || e.target.classList.contains('b-qty') || e.target.classList.contains('custom-name-input')) {
        recalculateBudget();
      }
    });

    budgetTbody.addEventListener('input', (e) => {
      if (e.target.classList.contains('b-price') || e.target.classList.contains('b-qty') || e.target.classList.contains('custom-name-input')) {
        recalculateBudget();
      }
    });

    budgetTbody.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-del-budget');
      if (!btn) return;
      if (budgetTbody.querySelectorAll('tr').length <= 1) {
        showToast('經費明細表至少需保留一筆項目！', true);
        return;
      }
      btn.closest('tr').remove();
      reindexBudgetRows();
      recalculateBudget();
    });

    // File input feedback
    document.getElementById('fileAgenda').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const kb = Math.round(f.size / 1024);
      document.getElementById('uploadedFileList').innerHTML =
        `<span class="file-tag"><i class="fa-solid fa-paperclip"></i> ${esc(f.name)} (${kb} KB)</span>`;
      showToast(`已附加檔案：${f.name}`);
    });

    // Draft / Preview / Submit
    document.getElementById('btnDraft').addEventListener('click', () => {
      const code = `DRAFT-115-${String(Date.now()).slice(-4)}`;
      const badge = document.getElementById('draftBadge');
      badge.innerHTML = `<i class="fa-solid fa-check"></i> 草稿：已暫存 (${code})`;
      badge.style.color = '#059669';
      badge.style.borderColor = '#6ee7b7';
      badge.style.background = '#ecfdf5';
      showToast(`已暫存申請草稿，編號：${code}`);
    });

    document.getElementById('btnPreview').addEventListener('click', () => {
      buildApplicationPreview();
      openModal('modalPreview');
    });

    document.getElementById('btnSubmit').addEventListener('click', () => {
      const validation = runBudgetValidation();
      if (validation.errors.length > 0) {
        showToast('無法送審：' + validation.errors[0], true);
        document.getElementById('budgetValidationBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (!document.getElementById('actTitle').value.trim()) {
        showToast('請填寫活動主題／名稱！', true);
        return;
      }
      buildApplicationPreview();
      openModal('modalPreview');
    });

    document.getElementById('btnPrintModal').addEventListener('click', () => window.print());
    document.getElementById('btnConfirmSubmitModal').addEventListener('click', confirmSubmitActivity);
  }

  function buildBudgetOptionsHtml(selectedCode) {
    return Seed.BUDGET_CATALOG.map(item =>
      `<option value="${esc(item.code)}" ${item.code === selectedCode ? 'selected' : ''}>${esc(item.name)}</option>`
    ).join('');
  }

  function addBudgetRow(item) {
    const tbody = document.getElementById('budgetTbody');
    const isCustom = item.code === 'ITEM_99';
    const sub = (Number(item.unitPrice) || 0) * (Number(item.qty) || 0);
    const tr = document.createElement('tr');
    tr.setAttribute('data-item-code', item.code);
    if (isCustom) tr.classList.add('highlight-row');
    tr.innerHTML = `
      <td class="text-center row-idx">0</td>
      <td><select class="form-control form-control-sm budget-select">${buildBudgetOptionsHtml(item.code)}</select></td>
      <td><input type="text" class="form-control form-control-sm custom-name-input ${isCustom ? 'custom-active' : 'disabled-input'}" value="${esc(item.customName || '')}" placeholder="(選「其它」時高亮必填)" ${isCustom ? '' : 'disabled'}></td>
      <td><input type="number" class="form-control form-control-sm b-price" value="${Number(item.unitPrice) || 0}" min="0"></td>
      <td><input type="number" class="form-control form-control-sm b-qty" value="${Number(item.qty) || 1}" min="1"></td>
      <td><input type="text" class="form-control form-control-sm b-unit" value="${esc(item.unit || '批')}"></td>
      <td class="text-right b-subtotal font-weight-bold">${sub.toLocaleString()}</td>
      <td><input type="text" class="form-control form-control-sm b-note" value="${esc(item.note || '')}"></td>
      <td class="text-center"><button class="btn-icon btn-danger btn-del-budget" type="button"><i class="fa-solid fa-trash"></i></button></td>
    `;
    tbody.appendChild(tr);
    reindexBudgetRows();
  }

  function seedDefaultApplyFormRows() {
    document.getElementById('budgetTbody').innerHTML = '';
    addBudgetRow({ code: 'ITEM_01', customName: '', unitPrice: 2000, qty: 3, unit: '節', note: '外聘物理治療師實作指導（3小時）' });
    addBudgetRow({ code: 'ITEM_03', customName: '', unitPrice: 127, qty: 1, unit: '批', note: '個人勞務所得 $6,000 × 2.11%' });
    addBudgetRow({ code: 'ITEM_07', customName: '', unitPrice: 100, qty: 80, unit: '份', note: '長者與師生健康餐盒 80 份' });
    addBudgetRow({ code: 'ITEM_11', customName: '', unitPrice: 80, qty: 80, unit: '人', note: '社區場域活動公共意外與平安險' });
    addBudgetRow({ code: 'ITEM_09', customName: '', unitPrice: 15000, qty: 1, unit: '批', note: '彈力帶、防跌教具與衛教手冊耗材' });
    recalculateBudget();
  }

  function handleBudgetSelectChange(selectEl) {
    const row = selectEl.closest('tr');
    const code = selectEl.value;
    const def = Seed.BUDGET_CATALOG.find(i => i.code === code);
    const customInput = row.querySelector('.custom-name-input');
    const priceInput = row.querySelector('.b-price');
    const unitInput = row.querySelector('.b-unit');
    const noteInput = row.querySelector('.b-note');

    row.setAttribute('data-item-code', code);
    if (code === 'ITEM_99') {
      row.classList.add('highlight-row');
      customInput.disabled = false;
      customInput.classList.remove('disabled-input');
      customInput.classList.add('custom-active');
      customInput.focus();
      noteInput.placeholder = '請務必詳述支出必要性、單價估算基準及與計畫指標之關聯';
      showToast('已切換至「其它（自訂項目）」，請於紅框欄位填寫項目名稱與依據。');
    } else {
      row.classList.remove('highlight-row');
      customInput.disabled = true;
      customInput.classList.add('disabled-input');
      customInput.classList.remove('custom-active');
      customInput.value = '';
      if (def) {
        if (def.defaultPrice > 0) priceInput.value = def.defaultPrice;
        if (def.defaultUnit) unitInput.value = def.defaultUnit;
      }
    }
    recalculateBudget();
  }

  function reindexBudgetRows() {
    document.querySelectorAll('#budgetTbody tr').forEach((r, idx) => {
      r.querySelector('.row-idx').textContent = idx + 1;
    });
  }

  function collectBudgetItems() {
    const items = [];
    document.querySelectorAll('#budgetTbody tr').forEach(row => {
      const sel = row.querySelector('.budget-select');
      const code = sel.value;
      const name = sel.options[sel.selectedIndex].text;
      const customName = row.querySelector('.custom-name-input').value.trim();
      const unitPrice = parseFloat(row.querySelector('.b-price').value) || 0;
      const qty = parseFloat(row.querySelector('.b-qty').value) || 0;
      const unit = row.querySelector('.b-unit').value.trim() || '批';
      const note = row.querySelector('.b-note').value.trim();
      const subtotal = unitPrice * qty;
      row.querySelector('.b-subtotal').textContent = subtotal.toLocaleString();
      items.push({ code, name, customName, unitPrice, qty, unit, subtotal, note });
    });
    return items;
  }

  function runBudgetValidation() {
    const items = collectBudgetItems();
    const expectedPeople = Number(document.getElementById('expectedPeople').value) || 0;
    const context = { expectedPeople };

    if (uiState.mode === 'USR') {
      const projId = document.getElementById('applyUsrProject').value;
      const m = Store.getProjectMetrics(projId);
      if (m) context.projectRemaining = m.remaining;
    }

    return { items, ...BudgetEngine.validateBudgetItems(items, context) };
  }

  function recalculateBudget() {
    const res = runBudgetValidation();
    document.getElementById('valTotalNumber').textContent = res.total.toLocaleString();
    document.getElementById('lblChineseCapital').textContent = res.chineseUpper;
    document.getElementById('budgetMetaInfo').innerHTML = `
      <div>個人勞務所得基數：${fmtMoney(res.insuranceRecommended.base)}（建議補充保費 ${fmtMoney(res.insuranceRecommended.amount)}）</div>
      <div>業務雜支占比：${res.miscRatio}%（建議上限 10% ＝ ${fmtMoney(res.miscLimit)}）</div>
    `;

    const box = document.getElementById('budgetValidationBox');
    let html = '';
    if (res.errors.length > 0) {
      html += `<div class="alert alert-danger"><i class="fa-solid fa-circle-xmark alert-icon"></i><div><strong>主計防呆阻斷錯誤（請修正後始得送審）：</strong><ul class="alert-list">${res.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div></div>`;
    }
    if (res.warnings.length > 0) {
      html += `<div class="alert alert-warning"><i class="fa-solid fa-triangle-exclamation alert-icon"></i><div><strong>主計規範提示與提醒：</strong><ul class="alert-list">${res.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div></div>`;
    }
    if (res.errors.length === 0 && res.warnings.length === 0) {
      html = `<div class="alert alert-success"><i class="fa-solid fa-shield-check alert-icon"></i><div><strong>主計法規與預算餘額自動檢核通過！</strong> 無超支、無漏填自訂項目，且符合鐘點費／工讀時薪／雜支比例規範。</div></div>`;
    }
    box.innerHTML = html;
  }

  function autoInsertInsuranceRow() {
    const items = collectBudgetItems();
    const ins = BudgetEngine.calculateSupplementInsurance(items);
    if (ins.base === 0) {
      showToast('未偵測到校外鐘點費、專家出席費或工讀金等個人勞務項目，補充保費為 0 元。', true);
      return;
    }
    const existingRow = Array.from(document.querySelectorAll('#budgetTbody tr'))
      .find(r => r.querySelector('.budget-select').value === 'ITEM_03');
    if (existingRow) {
      existingRow.querySelector('.b-price').value = ins.amount;
      existingRow.querySelector('.b-qty').value = 1;
      existingRow.querySelector('.b-note').value = `依個人勞務所得 $${ins.base.toLocaleString()} × 2.11% 系統一鍵重算`;
    } else {
      addBudgetRow({
        code: 'ITEM_03',
        customName: '',
        unitPrice: ins.amount,
        qty: 1,
        unit: '批',
        note: `依個人勞務所得 $${ins.base.toLocaleString()} × 2.11% 系統一鍵帶入`
      });
    }
    recalculateBudget();
    showToast(`已自動帶入二代健保補充保費 ${ins.amount.toLocaleString()} 元（基數 ${ins.base.toLocaleString()} × 2.11%）`);
  }

  function buildApplicationPreview() {
    const res = runBudgetValidation();
    const isUsr = uiState.mode === 'USR';
    const title = document.getElementById('actTitle').value;
    const dept = document.getElementById('organizerDept').value;
    const applicant = document.getElementById('applicantName').value;
    const startDate = document.getElementById('actStartDate').value;
    const endDate = document.getElementById('actEndDate').value;
    const location = document.getElementById('actLocation').value;

    let planDesc = '';
    if (isUsr) {
      const proj = Store.getProjectById(document.getElementById('applyUsrProject').value);
      const bucket = fundingBucketLabel(document.getElementById('applyFundingBucket').value);
      const expType = document.getElementById('applyExpenseType').value === 'CAPITAL' ? '資本門' : '經常門';
      planDesc = proj ? `[${Seed.TIER_META[proj.tier].label}] ${proj.name}（${bucket} / ${expType}）` : 'USR 計畫';
    } else {
      const subSel = document.getElementById('subProject');
      const itemSel = document.getElementById('detailItem');
      planDesc = `高教深耕：${subSel.options[subSel.selectedIndex].text} ➔ ${itemSel.options[itemSel.selectedIndex].text}`;
    }

    const rowsHtml = res.items.map((item, idx) => {
      const displayName = item.code === 'ITEM_99' ? `【其它】${item.customName || '未填寫'}` : item.name;
      return `
        <tr>
          <td style="text-align:center; border:1px solid #cbd5e1; padding:6px;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1; padding:6px;">${esc(displayName)}</td>
          <td style="text-align:right; border:1px solid #cbd5e1; padding:6px;">${item.unitPrice.toLocaleString()}</td>
          <td style="text-align:center; border:1px solid #cbd5e1; padding:6px;">${item.qty} ${esc(item.unit)}</td>
          <td style="text-align:right; border:1px solid #cbd5e1; padding:6px; font-weight:bold;">${item.subtotal.toLocaleString()}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; font-size:12px;">${esc(item.note)}</td>
        </tr>
      `;
    }).join('');

    document.getElementById('modalPreviewBody').innerHTML = `
      <div style="line-height:1.75;">
        <h2 style="text-align:center; color:#0f172a; margin-bottom:2px;">輔英科技大學 ${isUsr ? 'USR 計畫' : '高教深耕計畫'} 活動與經費申請書</h2>
        <p style="text-align:center; color:#64748b; font-size:13px; margin-bottom:16px;">115 年度校內整合管考平台標準套印格式</p>
        <table style="width:100%; border-collapse:collapse; margin-bottom:16px; font-size:13.5px;">
          <tr>
            <td style="background:#f1f5f9; border:1px solid #cbd5e1; padding:7px; font-weight:bold; width:16%;">活動主題</td>
            <td style="border:1px solid #cbd5e1; padding:7px;" colspan="3">${esc(title)}</td>
          </tr>
          <tr>
            <td style="background:#f1f5f9; border:1px solid #cbd5e1; padding:7px; font-weight:bold;">歸屬計畫</td>
            <td style="border:1px solid #cbd5e1; padding:7px;" colspan="3">${esc(planDesc)}</td>
          </tr>
          <tr>
            <td style="background:#f1f5f9; border:1px solid #cbd5e1; padding:7px; font-weight:bold;">主辦單位</td>
            <td style="border:1px solid #cbd5e1; padding:7px; width:34%;">${esc(dept)}</td>
            <td style="background:#f1f5f9; border:1px solid #cbd5e1; padding:7px; font-weight:bold; width:16%;">聯絡承辦人</td>
            <td style="border:1px solid #cbd5e1; padding:7px;">${esc(applicant)}</td>
          </tr>
          <tr>
            <td style="background:#f1f5f9; border:1px solid #cbd5e1; padding:7px; font-weight:bold;">辦理期程</td>
            <td style="border:1px solid #cbd5e1; padding:7px;">${esc(startDate)} ~ ${esc(endDate)}</td>
            <td style="background:#f1f5f9; border:1px solid #cbd5e1; padding:7px; font-weight:bold;">辦理地點</td>
            <td style="border:1px solid #cbd5e1; padding:7px;">${esc(location)}</td>
          </tr>
        </table>
        <h4 style="color:#1d4ed8; margin-bottom:6px;">經費預算編列明細表</h4>
        <table style="width:100%; border-collapse:collapse; margin-bottom:12px; font-size:13px;">
          <thead>
            <tr style="background:#e2e8f0;">
              <th style="border:1px solid #cbd5e1; padding:6px; width:40px;">項次</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">經費項目</th>
              <th style="border:1px solid #cbd5e1; padding:6px; width:85px;">單價</th>
              <th style="border:1px solid #cbd5e1; padding:6px; width:75px;">數量</th>
              <th style="border:1px solid #cbd5e1; padding:6px; width:90px;">小計</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">用途與依據</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div style="background:#fef3c7; border:1px solid #f59e0b; padding:10px 14px; border-radius:6px; text-align:right; font-weight:bold; color:#92400e;">
          合計申請金額：新臺幣 ${res.total.toLocaleString()} 元整（大寫：${res.chineseUpper}）
        </div>
      </div>
    `;
  }

  function confirmSubmitActivity() {
    const res = runBudgetValidation();
    if (res.errors.length > 0) {
      closeModal('modalPreview');
      showToast('送審攔截：' + res.errors[0], true);
      return;
    }

    const sdgs = Array.from(document.querySelectorAll('#applySdgCheckboxes input:checked')).map(cb => cb.value);

    if (uiState.mode === 'USR') {
      const created = Store.addActivity({
        mode: 'USR',
        projectId: document.getElementById('applyUsrProject').value,
        taskId: document.getElementById('applyUsrTask').value || null,
        title: document.getElementById('actTitle').value.trim(),
        category: document.getElementById('actCategory').value,
        department: document.getElementById('organizerDept').value,
        applicant: document.getElementById('applicantName').value.trim(),
        applicantEmail: document.getElementById('applicantEmail').value.trim(),
        startDate: document.getElementById('actStartDate').value,
        endDate: document.getElementById('actEndDate').value,
        location: document.getElementById('actLocation').value.trim(),
        expectedPeople: Number(document.getElementById('expectedPeople').value) || 0,
        fundingBucket: document.getElementById('applyFundingBucket').value,
        expenseType: document.getElementById('applyExpenseType').value,
        requestedBudget: res.total,
        approvalStatus: 'APPROVED',
        approvalStage: '核定完成（預算已自動圈存）',
        budgetItems: res.items,
        sdgs
      });
      closeModal('modalPreview');
      showToast(`送審核定成功！案號 ${created.id}，已自動圈存預算 ${fmtMoney(res.total)} 並排入核銷與成果管考追蹤！`);
      switchTab('reimbursement');
    } else {
      closeModal('modalPreview');
      showToast(`高教深耕活動申請已正式送出審查！合計 ${fmtMoney(res.total)}，已派送至單位主管簽核。`);
    }
  }

  // =========================================================================
  // View 4: Reimbursement & Settlement
  // =========================================================================
  function renderReimbursementView() {
    const allActs = Store.getActivities(uiState.projectFilter).filter(a => a.approvalStatus === 'APPROVED');
    const projects = Store.getProjects();
    const projMap = {};
    projects.forEach(p => { projMap[p.id] = p; });

    const todayStr = Seed.formatDateOffset(0);
    let pendingAmt = 0;
    let verifiedAmt = 0;
    let returnedAmt = 0;
    let overdueCount = 0;

    allActs.forEach(a => {
      if (a.reimbursement && a.reimbursement.status === 'VERIFIED') {
        verifiedAmt += Number(a.reimbursement.actualAmount) || 0;
        returnedAmt += Math.max(0, Number(a.reimbursement.returnedBalance) || 0);
      } else {
        pendingAmt += Number(a.requestedBudget) || 0;
        if (ReminderEngine.daysBetween(a.endDate, todayStr) >= 14) overdueCount++;
      }
    });

    document.getElementById('reimbSummaryCards').innerHTML = `
      <div class="kpi-stat-card accent-amber">
        <div class="kpi-stat-top"><span>圈存待核銷總額</span><i class="fa-solid fa-hourglass-half" style="color:#f59e0b;"></i></div>
        <div class="kpi-stat-value">${fmtMoney(pendingAmt)}</div>
        <div class="kpi-stat-sub"><span>完成核銷後即計入實支執行率</span></div>
      </div>
      <div class="kpi-stat-card accent-emerald">
        <div class="kpi-stat-top"><span>已核銷實支入帳總額</span><i class="fa-solid fa-circle-check" style="color:#10b981;"></i></div>
        <div class="kpi-stat-value">${fmtMoney(verifiedAmt)}</div>
        <div class="kpi-stat-sub"><span>主計憑證已入帳案件合計</span></div>
      </div>
      <div class="kpi-stat-card">
        <div class="kpi-stat-top"><span>結餘自動回流總額</span><i class="fa-solid fa-arrows-rotate" style="color:#2563eb;"></i></div>
        <div class="kpi-stat-value" style="color:#2563eb;">+${fmtMoney(returnedAmt)}</div>
        <div class="kpi-stat-sub"><span>已自動釋放回各案可用餘額</span></div>
      </div>
      <div class="kpi-stat-card accent-rose">
        <div class="kpi-stat-top"><span>逾 T+14 未核銷紅燈案件</span><i class="fa-solid fa-bell" style="color:#ef4444;"></i></div>
        <div class="kpi-stat-value ${overdueCount > 0 ? 'text-danger' : 'text-success'}">${overdueCount} 件</div>
        <div class="kpi-stat-sub"><span>系統自動推送承辦人催辦通知</span></div>
      </div>
    `;

    const filtered = allActs.filter(a => {
      const isDone = a.reimbursement && a.reimbursement.status === 'VERIFIED';
      if (uiState.reimbStatusFilter === 'PENDING' && isDone) return false;
      if (uiState.reimbStatusFilter === 'VERIFIED' && !isDone) return false;
      return true;
    });

    const tbody = document.getElementById('reimbTbody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted" style="padding:28px;">目前無符合條件之核銷案件</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(a => {
      const proj = projMap[a.projectId] || { name: a.projectId, tier: 'HUB' };
      const tier = Seed.TIER_META[proj.tier];
      const isDone = a.reimbursement && a.reimbursement.status === 'VERIFIED';
      const daysAfter = ReminderEngine.daysBetween(a.endDate, todayStr);

      let statusHtml = '';
      if (isDone) {
        statusHtml = `<span class="health-pill health-GREEN">✅ 已核銷</span><div style="font-size:0.72rem; color:#64748b; margin-top:3px;">${esc(a.reimbursement.voucherNo)}</div>`;
      } else if (daysAfter >= 14) {
        statusHtml = `<span class="health-pill health-RED">🔴 逾期 ${daysAfter} 天</span>`;
      } else {
        statusHtml = `<span class="health-pill health-YELLOW">⏳ 待核銷</span>`;
      }

      return `
        <tr>
          <td>
            <strong>${esc(a.id)}</strong>
            <div style="font-size:0.74rem; color:#64748b;">${fundingBucketLabel(a.fundingBucket)} · ${a.expenseType === 'CAPITAL' ? '資本門' : '經常門'}</div>
          </td>
          <td>
            <span class="tier-badge ${tier.badgeClass}">${esc(tier.shortLabel)}</span>
            <div style="font-size:0.78rem; font-weight:600; margin-top:3px;">${esc(proj.name)}</div>
          </td>
          <td>
            <div class="font-weight-bold">${esc(a.title)}</div>
            <div style="font-size:0.78rem; color:#64748b;">承辦人：${esc(a.applicant)} ｜ ${esc(a.department)}</div>
          </td>
          <td class="text-center">${esc(a.endDate)}</td>
          <td class="text-right font-weight-bold">${fmtMoney(a.requestedBudget)}</td>
          <td class="text-right font-weight-bold ${isDone ? 'text-success' : 'text-muted'}">${isDone ? fmtMoney(a.reimbursement.actualAmount) : '—'}</td>
          <td class="text-right font-weight-bold" style="color:#2563eb;">${isDone ? '+' + fmtMoney(a.reimbursement.returnedBalance) : '—'}</td>
          <td class="text-center">${statusHtml}</td>
          <td class="text-center">
            <button class="btn ${isDone ? 'btn-outline-dark' : 'btn-primary'} btn-sm btn-open-reimb" data-act-id="${esc(a.id)}">
              <i class="fa-solid fa-receipt"></i> ${isDone ? '檢視/修正' : '辦理核銷'}
            </button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.btn-open-reimb').forEach(btn => {
      btn.addEventListener('click', () => openReimburseModal(btn.dataset.actId));
    });
  }

  // =========================================================================
  // View 5: Outcomes & Reporting
  // =========================================================================
  function renderOutcomesView() {
    const { totals } = Store.getPortfolioSummary(uiState.projectFilter);
    const acts = Store.getActivities(uiState.projectFilter).filter(a => a.approvalStatus === 'APPROVED');
    const projects = Store.getProjects();
    const projMap = {};
    projects.forEach(p => { projMap[p.id] = p; });

    document.getElementById('outcomeSummaryCards').innerHTML = `
      <div class="kpi-stat-card">
        <div class="kpi-stat-top"><span>已彙整成果活動場次</span><i class="fa-solid fa-calendar-check" style="color:#2563eb;"></i></div>
        <div class="kpi-stat-value">${totals.outcomesDone} / ${totals.activityCount} 場</div>
        <div class="kpi-stat-sub"><span>尚有 ${Math.max(0, totals.activityCount - totals.outcomesDone)} 場待補填成果</span></div>
      </div>
      <div class="kpi-stat-card accent-emerald">
        <div class="kpi-stat-top"><span>累計校內師生實踐人次</span><i class="fa-solid fa-user-graduate" style="color:#10b981;"></i></div>
        <div class="kpi-stat-value">${fmtNum(totals.actualStudents)} 人次</div>
        <div class="kpi-stat-sub"><span>跨院系場域課程與志工參與</span></div>
      </div>
      <div class="kpi-stat-card accent-violet">
        <div class="kpi-stat-top"><span>累計服務社區民眾人次</span><i class="fa-solid fa-people-group" style="color:#7c3aed;"></i></div>
        <div class="kpi-stat-value">${fmtNum(totals.actualCommunity)} 人次</div>
        <div class="kpi-stat-sub"><span>合作場域／機構數：${fmtNum(totals.actualPartners)} 處</span></div>
      </div>
      <div class="kpi-stat-card accent-amber">
        <div class="kpi-stat-top"><span>活動回饋平均滿意度</span><i class="fa-solid fa-star" style="color:#f59e0b;"></i></div>
        <div class="kpi-stat-value">${totals.avgSatisfaction || '—'}%</div>
        <div class="kpi-stat-sub"><span>校內管考基準門檻：85.0%</span></div>
      </div>
    `;

    // SDGs Distribution Bars
    const sdgContainer = document.getElementById('sdgBarsContainer');
    const maxSdg = Math.max(1, ...Object.values(totals.sdgCounts));
    sdgContainer.innerHTML = Seed.SDG_LIST.map(s => {
      const count = totals.sdgCounts[s.id] || 0;
      const pct = Math.round((count / maxSdg) * 100);
      return `
        <div class="sdg-bar-item">
          <div style="display:flex; justify-content:space-between;">
            <span><strong>${esc(s.label)}</strong></span>
            <span>${count} 場次貢獻</span>
          </div>
          <div class="sdg-bar-track"><div class="sdg-bar-fill" style="width:${pct}%;"></div></div>
        </div>
      `;
    }).join('');

    const tbody = document.getElementById('outcomesTbody');
    const todayStr = Seed.formatDateOffset(0);
    tbody.innerHTML = acts.map(a => {
      const proj = projMap[a.projectId] || { name: a.projectId, tier: 'HUB' };
      const tier = Seed.TIER_META[proj.tier];
      const o = a.outcome || { submitted: false };
      const daysAfter = ReminderEngine.daysBetween(a.endDate, todayStr);

      return `
        <tr>
          <td>
            <span class="tier-badge ${tier.badgeClass}">${esc(tier.shortLabel)}</span>
            <div style="font-size:0.78rem; font-weight:600; margin-top:3px;">${esc(proj.name)}</div>
          </td>
          <td>
            <div class="font-weight-bold">${esc(a.title)}</div>
            <div style="font-size:0.78rem; color:#64748b;">日期：${esc(a.endDate)} ｜ 承辦人：${esc(a.applicant)}</div>
          </td>
          <td class="text-center font-weight-bold">${o.submitted ? fmtNum(o.actualStudents) : '—'}</td>
          <td class="text-center font-weight-bold">${o.submitted ? fmtNum(o.actualCommunity) : '—'}</td>
          <td class="text-center">${o.submitted ? `<strong class="text-success">${o.satisfactionRate}%</strong>` : '—'}</td>
          <td>${(o.sdgs || []).map(s => `<span class="sdg-tag">${esc(s)}</span>`).join('') || '—'}</td>
          <td style="font-size:0.8rem;">
            ${o.submitted
              ? `${esc(o.qualitativeSummary)} <span class="text-muted">(照片 ${o.photoCount || 0} 張)</span>`
              : `<span class="health-pill ${daysAfter >= 7 ? 'health-RED' : 'health-YELLOW'}">${daysAfter >= 7 ? `🔴 活動結束 ${daysAfter} 天未繳成果` : '⏳ 尚未填報成果'}</span>`
            }
          </td>
          <td class="text-center">
            <button class="btn ${o.submitted ? 'btn-outline-dark' : 'btn-primary'} btn-sm btn-open-outcome" data-act-id="${esc(a.id)}">
              <i class="fa-solid fa-pen-to-square"></i> ${o.submitted ? '編輯成果' : '填報成果'}
            </button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.btn-open-outcome').forEach(btn => {
      btn.addEventListener('click', () => openOutcomeModal(btn.dataset.actId));
    });
  }

  function exportOutcomesCsv() {
    const acts = Store.getActivities(uiState.projectFilter);
    const projMap = {};
    Store.getProjects().forEach(p => { projMap[p.id] = p; });

    const headers = ['案號', '計畫層級', '計畫名稱', '活動名稱', '承辦人', '結束日期', '核定金額', '核銷實支', '結餘回流', '核銷狀態', '成果已繳', '實到學生人次', '實到社區人次', '滿意度%', 'SDGs', '質化摘要'];
    const rows = acts.map(a => {
      const p = projMap[a.projectId] || {};
      const r = a.reimbursement || {};
      const o = a.outcome || {};
      return [
        a.id,
        p.tier ? Seed.TIER_META[p.tier].shortLabel : '',
        p.name || '',
        a.title,
        a.applicant,
        a.endDate,
        a.requestedBudget,
        r.status === 'VERIFIED' ? r.actualAmount : 0,
        r.status === 'VERIFIED' ? r.returnedBalance : 0,
        r.status === 'VERIFIED' ? '已核銷' : '待核銷',
        o.submitted ? '是' : '否',
        o.actualStudents || 0,
        o.actualCommunity || 0,
        o.satisfactionRate || '',
        (o.sdgs || []).join(';'),
        (o.qualitativeSummary || '').replace(/\n/g, ' ')
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });

    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `輔英USR五案管考成果彙整_${Seed.formatDateOffset(0)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已匯出 USR 管考與成果彙整 CSV 試算表！');
  }

  function openSummaryReportModal() {
    const { totals, metricsList } = Store.getPortfolioSummary('ALL');
    const alerts = ReminderEngine.evaluateAlerts('ALL').filter(a => !a.isDismissed && a.severity === 'CRITICAL');

    const projRows = metricsList.map(m => {
      const p = m.project;
      const tier = Seed.TIER_META[p.tier].shortLabel;
      return `
        <tr>
          <td style="border:1px solid #cbd5e1; padding:6px;">${esc(tier)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">${esc(p.name)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px;">${esc(p.piName)} / ${esc(p.coordinator)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:right;">${fmtNum(m.totalBudget)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:right;">${fmtNum(m.expended)} (${m.executionRate}%)</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:right;">${fmtNum(m.encumbered)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:right;">${fmtNum(m.remaining)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${m.avgTaskProgress}%</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${fmtNum(m.actualStudents + m.actualCommunity)}</td>
        </tr>
      `;
    }).join('');

    document.getElementById('modalReportPrintBody').innerHTML = `
      <div style="line-height:1.7;">
        <h2 style="text-align:center; color:#0f172a; margin-bottom:2px;">輔英科技大學 115 年度 USR 五案管考與經費執行彙整表</h2>
        <p style="text-align:center; color:#64748b; font-size:13px; margin-bottom:16px;">製表日期：${Seed.formatDateOffset(0)} ｜ 涵蓋教育部 USR 深耕 1 案、萌芽 1 案、校內 USR-HUB 3 案</p>

        <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:16px; font-size:13px;">
          <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px; border-radius:6px;"><strong>五案總預算</strong><div style="font-size:16px; color:#1d4ed8;">${fmtMoney(totals.totalBudget)}</div></div>
          <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px; border-radius:6px;"><strong>總實支執行率</strong><div style="font-size:16px; color:#059669;">${totals.executionRate}% (${fmtMoney(totals.expended)})</div></div>
          <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px; border-radius:6px;"><strong>總圈存待核銷</strong><div style="font-size:16px; color:#d97706;">${fmtMoney(totals.encumbered)}</div></div>
          <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px; border-radius:6px;"><strong>累計實踐人次</strong><div style="font-size:16px; color:#7c3aed;">${fmtNum(totals.actualStudents + totals.actualCommunity)} 人次</div></div>
        </div>

        <h4 style="color:#1e293b; margin-bottom:6px;">一、各計畫經費執行與任務進度總表（單位：新臺幣元）</h4>
        <table style="width:100%; border-collapse:collapse; font-size:12.5px; margin-bottom:16px;">
          <thead>
            <tr style="background:#e2e8f0;">
              <th style="border:1px solid #cbd5e1; padding:6px;">層級</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">計畫名稱</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">主持人 / 承辦人</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">核定總額</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">已核銷實支</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">圈存中</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">可用餘額</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">任務均進度</th>
              <th style="border:1px solid #cbd5e1; padding:6px;">實踐人次</th>
            </tr>
          </thead>
          <tbody>${projRows}</tbody>
        </table>

        <h4 style="color:#991b1b; margin-bottom:6px;">二、管考重點追蹤與逾期／異常項目（共 ${alerts.length} 件緊急項目）</h4>
        ${alerts.length === 0
          ? '<p style="color:#059669; font-size:13px;">目前無緊急逾期或嚴重落後項目。</p>'
          : `<ul style="font-size:12.5px; margin-left:18px;">${alerts.map(a => `<li><strong>${esc(a.title)}</strong>（${esc(a.projectName)}｜${esc(a.escalation)}）</li>`).join('')}</ul>`
        }
      </div>
    `;
    openModal('modalReportPrint');
  }

  // =========================================================================
  // View 6: Automated Reminders Center
  // =========================================================================
  function renderRemindersView() {
    const allAlerts = ReminderEngine.evaluateAlerts(uiState.projectFilter);
    const activeAlerts = allAlerts.filter(a => !a.isDismissed);

    // Populate owner filter
    const ownerSel = document.getElementById('reminderOwnerFilter');
    const owners = Array.from(new Set(ReminderEngine.evaluateAlerts('ALL').map(a => a.owner).filter(Boolean)));
    ownerSel.innerHTML = '<option value="ALL">全部承辦人（管考辦公室全景）</option>' + owners.map(o => `<option value="${esc(o)}">${esc(o)} 的待辦提醒</option>`).join('');
    ownerSel.value = uiState.reminderOwnerFilter;

    const filtered = activeAlerts.filter(a => {
      if (uiState.reminderOwnerFilter !== 'ALL' && a.owner !== uiState.reminderOwnerFilter) return false;
      if (uiState.reminderSeverityFilter !== 'ALL' && a.severity !== uiState.reminderSeverityFilter) return false;
      return true;
    });

    const container = document.getElementById('remindersListContainer');
    if (filtered.length === 0) {
      container.innerHTML = `<div class="alert alert-success"><i class="fa-solid fa-circle-check alert-icon"></i><div>目前篩選條件下沒有未處理的系統提醒！</div></div>`;
      return;
    }

    container.innerHTML = filtered.map(a => renderReminderCardHtml(a, false)).join('');
    bindReminderCardEvents(container);
  }

  function renderReminderCardHtml(a, compact = false) {
    const sevBadge = a.severity === 'CRITICAL'
      ? '<span class="health-pill health-RED">🔴 緊急紅燈</span>'
      : (a.severity === 'WARNING' ? '<span class="health-pill health-YELLOW">🟡 預警黃燈</span>' : '<span class="badge badge-info">🔵 考評資訊</span>');

    return `
      <div class="reminder-card sev-${a.severity}">
        <div class="reminder-content">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            ${sevBadge}
            <span class="badge badge-info">${esc(a.category)}</span>
            <span style="font-size:0.8rem; color:#475569; font-weight:600;">${esc(a.projectName)}</span>
          </div>
          <div class="reminder-title">${esc(a.title)}</div>
          <div class="reminder-detail">${esc(a.detail)}</div>
          <div class="reminder-meta">
            <span><i class="fa-solid fa-user"></i> 主責承辦人：<strong>${esc(a.owner)}</strong></span>
            <span><i class="fa-solid fa-sitemap"></i> 自動升級路徑：${esc(a.escalation)}</span>
          </div>
        </div>
        <div class="reminder-actions">
          <button class="btn btn-primary btn-sm btn-alert-go" data-tab="${esc(a.targetTab)}" data-proj="${esc(a.projectId)}">
            <i class="fa-solid fa-arrow-up-right-from-square"></i> 前往處理
          </button>
          <button class="btn btn-outline-dark btn-sm btn-alert-email" data-alert-id="${esc(a.id)}">
            <i class="fa-solid fa-envelope"></i> Email 提醒
          </button>
          <button class="btn btn-success btn-sm btn-alert-line" data-alert-id="${esc(a.id)}">
            <i class="fa-solid fa-comment-dots"></i> LINE 催辦
          </button>
          ${compact ? '' : `<button class="btn-icon btn-outline-dark btn-alert-dismiss" data-alert-id="${esc(a.id)}" title="暫時忽略此提醒"><i class="fa-solid fa-check"></i></button>`}
        </div>
      </div>
    `;
  }

  function bindReminderCardEvents(container) {
    const allAlerts = ReminderEngine.evaluateAlerts('ALL');
    const findAlert = id => allAlerts.find(x => x.id === id);

    container.querySelectorAll('.btn-alert-go').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.proj && btn.dataset.proj !== 'ALL') {
          uiState.projectFilter = btn.dataset.proj;
          populateGlobalFilter();
        }
        switchTab(btn.dataset.tab);
      });
    });

    container.querySelectorAll('.btn-alert-email').forEach(btn => {
      btn.addEventListener('click', () => {
        const alert = findAlert(btn.dataset.alertId);
        if (!alert) return;
        const draft = ReminderEngine.generateNotificationDraft(alert, 'EMAIL');
        document.getElementById('draftModalTitle').innerHTML = '<i class="fa-solid fa-envelope"></i> Email 自動催辦信預覽';
        const meta = document.getElementById('draftEmailMeta');
        meta.style.display = '';
        meta.innerHTML = `<div><strong>收件人：</strong>${esc(draft.to)}</div><div><strong>主旨：</strong>${esc(draft.subject)}</div>`;
        document.getElementById('draftTextContent').value = draft.body;
        const mailtoBtn = document.getElementById('btnOpenMailto');
        mailtoBtn.style.display = '';
        mailtoBtn.href = `mailto:${encodeURIComponent(draft.to)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
        openModal('modalReminderDraft');
      });
    });

    container.querySelectorAll('.btn-alert-line').forEach(btn => {
      btn.addEventListener('click', () => {
        const alert = findAlert(btn.dataset.alertId);
        if (!alert) return;
        const text = ReminderEngine.generateNotificationDraft(alert, 'LINE');
        document.getElementById('draftModalTitle').innerHTML = '<i class="fa-solid fa-comment-dots"></i> LINE 群組／承辦人催辦文案';
        document.getElementById('draftEmailMeta').style.display = 'none';
        document.getElementById('btnOpenMailto').style.display = 'none';
        document.getElementById('draftTextContent').value = text;
        openModal('modalReminderDraft');
      });
    });

    container.querySelectorAll('.btn-alert-dismiss').forEach(btn => {
      btn.addEventListener('click', () => {
        Store.dismissAlert(btn.dataset.alertId);
        showToast('已暫時標記為已讀忽略（可點擊右上角隨時恢復顯示）。');
      });
    });
  }

  // =========================================================================
  // Modals Binding & Logic
  // =========================================================================
  function initModals() {
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    // Edit Project Save
    document.getElementById('btnSaveProject').addEventListener('click', () => {
      const id = document.getElementById('editProjId').value;
      const name = document.getElementById('editProjName').value.trim();
      if (!name) { showToast('請輸入計畫名稱！', true); return; }
      Store.updateProject(id, {
        name,
        piName: document.getElementById('editProjPI').value.trim(),
        coordinator: document.getElementById('editProjCoord').value.trim(),
        coordinatorEmail: document.getElementById('editProjEmail').value.trim(),
        grantBudget: Number(document.getElementById('editProjGrant').value) || 0,
        matchBudget: Number(document.getElementById('editProjMatch').value) || 0,
        currentBudget: Number(document.getElementById('editProjCurrent').value) || 0,
        capitalBudget: Number(document.getElementById('editProjCapital').value) || 0,
        expectedExecThreshold: Number(document.getElementById('editProjThreshold').value) || 50
      });
      closeModal('modalEditProject');
      showToast('已更新計畫名稱、承辦人與預算設定！');
    });

    // Add Task Modal
    document.getElementById('btnOpenAddTask').addEventListener('click', () => {
      const projects = Store.getProjects();
      const sel = document.getElementById('newTaskProject');
      sel.innerHTML = projects.map(p => `<option value="${esc(p.id)}">[${esc(Seed.TIER_META[p.tier].shortLabel)}] ${esc(p.name)}</option>`).join('');
      if (uiState.projectFilter !== 'ALL') sel.value = uiState.projectFilter;
      const proj = Store.getProjectById(sel.value);
      document.getElementById('newTaskCode').value = '';
      document.getElementById('newTaskTitle').value = '';
      document.getElementById('newTaskDue').value = Seed.formatDateOffset(21);
      document.getElementById('newTaskOwner').value = proj ? proj.coordinator : '';
      document.getElementById('newTaskEmail').value = proj ? proj.coordinatorEmail : '';
      document.getElementById('newTaskKpi').value = '';
      document.getElementById('newTaskDeliverable').value = '';
      openModal('modalAddTask');
    });

    document.getElementById('newTaskProject').addEventListener('change', (e) => {
      const proj = Store.getProjectById(e.target.value);
      if (proj) {
        document.getElementById('newTaskOwner').value = proj.coordinator;
        document.getElementById('newTaskEmail').value = proj.coordinatorEmail || '';
      }
    });

    document.getElementById('btnSaveNewTask').addEventListener('click', () => {
      const title = document.getElementById('newTaskTitle').value.trim();
      const owner = document.getElementById('newTaskOwner').value.trim();
      const dueDate = document.getElementById('newTaskDue').value;
      if (!title || !owner || !dueDate) {
        showToast('請填寫工作名稱、承辦人與預計完成日！', true);
        return;
      }
      Store.addTask({
        projectId: document.getElementById('newTaskProject').value,
        wbsCode: document.getElementById('newTaskCode').value.trim() || 'W-NEW',
        title,
        owner,
        ownerEmail: document.getElementById('newTaskEmail').value.trim(),
        dueDate,
        progress: 0,
        kpiTarget: document.getElementById('newTaskKpi').value.trim(),
        deliverable: document.getElementById('newTaskDeliverable').value.trim()
      });
      closeModal('modalAddTask');
      showToast('已成功新增 WBS 工作任務並納入自動提醒追蹤！');
    });

    // Reimbursement Modal live return balance preview
    document.getElementById('reimbActualAmount').addEventListener('input', updateReimbPreview);
    document.getElementById('btnConfirmReimburse').addEventListener('click', () => {
      const actId = document.getElementById('reimbActId').value;
      const act = Store.getActivityById(actId);
      const actualAmount = Number(document.getElementById('reimbActualAmount').value);
      if (isNaN(actualAmount) || actualAmount < 0) {
        showToast('請輸入正確的實支核銷金額！', true);
        return;
      }
      if (actualAmount > act.requestedBudget) {
        showToast(`實支核銷金額 (${fmtMoney(actualAmount)}) 不得超過原核定圈存額 (${fmtMoney(act.requestedBudget)})！`, true);
        return;
      }
      const returned = act.requestedBudget - actualAmount;
      Store.submitReimbursement(actId, {
        actualAmount,
        voucherNo: document.getElementById('reimbVoucherNo').value.trim(),
        settledDate: document.getElementById('reimbSettledDate').value,
        note: document.getElementById('reimbNote').value.trim()
      });
      closeModal('modalReimburse');
      showToast(`核銷入帳完成！實支 ${fmtMoney(actualAmount)}，結餘 ${fmtMoney(returned)} 已自動回流該計畫可用餘額。`);
    });

    // Outcome Modal Save
    document.getElementById('btnConfirmOutcome').addEventListener('click', () => {
      const actId = document.getElementById('outcomeActId').value;
      const summary = document.getElementById('outSummary').value.trim();
      if (!summary) {
        showToast('請填寫質化實踐成果與場域影響力紀實！', true);
        return;
      }
      const sdgs = Array.from(document.querySelectorAll('#outcomeSdgCheckboxes input:checked')).map(cb => cb.value);
      Store.submitOutcome(actId, {
        actualStudents: Number(document.getElementById('outStudents').value) || 0,
        actualCommunity: Number(document.getElementById('outCommunity').value) || 0,
        actualPartners: Number(document.getElementById('outPartners').value) || 0,
        satisfactionRate: Number(document.getElementById('outSatisfaction').value) || 0,
        photoCount: Number(document.getElementById('outPhotos').value) || 0,
        sdgs,
        qualitativeSummary: summary
      });
      closeModal('modalOutcome');
      showToast('活動成果已儲存並自動彙整至五案 KPI 與 SDGs 總表！');
    });

    // Copy Notification Draft
    document.getElementById('btnCopyDraft').addEventListener('click', () => {
      const ta = document.getElementById('draftTextContent');
      ta.select();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(() => showToast('已複製催辦提醒文案至剪貼簿！'));
      } else {
        document.execCommand('copy');
        showToast('已複製催辦提醒文案至剪貼簿！');
      }
    });
  }

  function openEditProjectModal(projectId) {
    const p = Store.getProjectById(projectId);
    if (!p) return;
    document.getElementById('editProjId').value = p.id;
    document.getElementById('editProjName').value = p.name;
    document.getElementById('editProjPI').value = p.piName;
    document.getElementById('editProjCoord').value = p.coordinator;
    document.getElementById('editProjEmail').value = p.coordinatorEmail || '';
    document.getElementById('editProjGrant').value = p.grantBudget;
    document.getElementById('editProjMatch').value = p.matchBudget;
    document.getElementById('editProjCurrent').value = p.currentBudget;
    document.getElementById('editProjCapital').value = p.capitalBudget;
    document.getElementById('editProjThreshold').value = p.expectedExecThreshold;
    openModal('modalEditProject');
  }

  function openReimburseModal(actId) {
    const act = Store.getActivityById(actId);
    if (!act) return;
    const proj = Store.getProjectById(act.projectId);
    document.getElementById('reimbActId').value = act.id;
    document.getElementById('reimbModalSummary').innerHTML = `
      <div><strong>案號與活動：</strong>${esc(act.id)} － ${esc(act.title)}</div>
      <div><strong>歸屬計畫：</strong>${proj ? esc(proj.name) : ''}（${fundingBucketLabel(act.fundingBucket)}）</div>
      <div><strong>原核定圈存金額：</strong><strong style="color:#1d4ed8;">${fmtMoney(act.requestedBudget)}</strong></div>
    `;
    const r = act.reimbursement || {};
    document.getElementById('reimbActualAmount').value = r.status === 'VERIFIED' ? r.actualAmount : act.requestedBudget;
    document.getElementById('reimbVoucherNo').value = r.voucherNo || `FY-VCH-115${String(Date.now()).slice(-4)}`;
    document.getElementById('reimbSettledDate').value = r.settledDate || Seed.formatDateOffset(0);
    document.getElementById('reimbNote').value = r.note || '';
    updateReimbPreview();
    openModal('modalReimburse');
  }

  function updateReimbPreview() {
    const act = Store.getActivityById(document.getElementById('reimbActId').value);
    if (!act) return;
    const actual = Number(document.getElementById('reimbActualAmount').value) || 0;
    const diff = act.requestedBudget - actual;
    const preview = document.getElementById('reimbReturnPreview');
    if (diff < 0) {
      preview.value = `⚠️ 超支 ${fmtMoney(Math.abs(diff))}（不得逾核定額）`;
      preview.style.color = '#dc2626';
    } else {
      preview.value = `+${fmtMoney(diff)}（自動回流計畫餘額）`;
      preview.style.color = '#059669';
    }
  }

  function openOutcomeModal(actId) {
    const act = Store.getActivityById(actId);
    if (!act) return;
    const proj = Store.getProjectById(act.projectId);
    document.getElementById('outcomeActId').value = act.id;
    document.getElementById('outcomeModalSummary').innerHTML = `
      <div><strong>活動名稱：</strong>${esc(act.title)}</div>
      <div><strong>歸屬計畫：</strong>${proj ? esc(proj.name) : ''} ｜ 執行日：${esc(act.endDate)}</div>
    `;
    const o = act.outcome || {};
    document.getElementById('outStudents').value = o.actualStudents || Math.round((act.expectedPeople || 40) * 0.4);
    document.getElementById('outCommunity').value = o.actualCommunity || Math.round((act.expectedPeople || 40) * 0.6);
    document.getElementById('outPartners').value = o.actualPartners || 3;
    document.getElementById('outSatisfaction').value = o.satisfactionRate || 92.5;
    document.getElementById('outPhotos').value = o.photoCount || 20;
    document.getElementById('outSummary').value = o.qualitativeSummary || '';

    const selectedSdgs = new Set(o.sdgs && o.sdgs.length > 0 ? o.sdgs : (proj ? proj.sdgs : []));
    document.querySelectorAll('#outcomeSdgCheckboxes input').forEach(cb => {
      cb.checked = selectedSdgs.has(cb.value);
    });
    openModal('modalOutcome');
  }

})(window);
