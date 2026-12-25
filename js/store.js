// 整合管考平台 V2.0 — 資料存取與統計（雛形使用 localStorage；正式版改接校內 API，函式名稱不變）
(function (global) {
  'use strict';

  const STORAGE_KEY = 'fy_integrated_control_v2'; // 與 V1 分開，不覆蓋舊資料
  const S = global.FYSeedData;
  const listeners = new Set();
  let state = null;
  let currentRole = 'OFFICE';

  const today = () => S.formatDateOffset(0);
  const num = v => Number(v) || 0;
  const round1 = v => Math.round(v * 10) / 10;

  // ---------- 讀寫 ----------
  function isValid(p) {
    return p && ['2.0', '2.1'].includes(p.version) && ['projects', 'tasks', 'activities', 'cases', 'milestones'].every(k => Array.isArray(p[k])) && p.projects.length > 0
      && p.counters && typeof p.counters === 'object';
  }
  // 2.0 舊資料含姓名：改回職稱，承辦人姓名清空後重新填代號
  function migrate(p) {
    if (p.version === '2.1') return p;
    const seed = {}; S.createInitialState().projects.forEach(x => { seed[x.id] = x; });
    p.projects.forEach(x => { x.pi = seed[x.id] ? seed[x.id].pi : ''; x.coordinator = ''; });
    p.version = '2.1';
    return p;
  }
  // 個資攔截：身分證／居留證號、手機、信箱不得寫入（信箱專用欄位除外）
  const EMAIL_FIELDS = ['applicantEmail', 'ownerEmail', 'coordinatorEmail'];
  const PII = [['身分證或居留證號', /(^|[^A-Za-z0-9])[A-Za-z][1289]\d{8}(?!\d)/], ['手機號碼', /(^|\D)(09\d{2}|\+?886[- ]?9\d{2})[- ]?\d{3}[- ]?\d{3}(?!\d)/], ['電子郵件', /[\w.+-]+@[\w-]+\.[\w.]+/]];
  function assertNoPII(v, key) {
    if (v && typeof v === 'object') { Object.keys(v).forEach(k => assertNoPII(v[k], Array.isArray(v) ? key : k)); return; }
    if (typeof v !== 'string' || key === 'id') return;
    const text = v.normalize('NFKC');
    PII.forEach(([label, re]) => { if (!(label === '電子郵件' && EMAIL_FIELDS.includes(key)) && re.test(text)) throw new Error(`內容含有${label}，請移除後再儲存。`); });
  }
  function getState() {
    if (state) return state;
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (isValid(p)) { const old = p.version !== '2.1'; state = migrate(p); if (old) save(false); return state; }
    } catch (e) { console.warn('無法讀取本機資料，改用初始資料', e); }
    state = S.createInitialState();
    save(false);
    return state;
  }
  function save(notify = true) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.error('儲存失敗', e); throw new Error('瀏覽器儲存空間無法寫入，資料未保存。請先匯出備份。'); }
    if (notify) listeners.forEach(fn => fn(state));
  }
  function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  function resetToSeed() { state = S.createInitialState(); save(); }
  function exportJSON() { return JSON.stringify(getState(), null, 2); }
  function importJSON(text) {
    const p = JSON.parse(text);
    if (!isValid(p)) throw new Error('檔案不是 V2 備份，或缺少必要欄位。');
    assertNoPII([p.tasks, p.activities, p.cases, p.projects]); state = migrate(p); log('匯入備份', '', ''); save();
  }
  function setRole(role) { currentRole = role; }
  function log(action, target, detail) {
    const s = getState();
    s.auditLog.unshift({ at: new Date().toISOString(), role: S.ROLES[currentRole] || currentRole, action, target, detail: detail || '' });
    if (s.auditLog.length > 500) s.auditLog.length = 500;
  }
  function clearDemo() {
    const s = getState();
    const n = ['tasks', 'activities', 'cases'].reduce((c, k) => c + s[k].filter(x => x.demo).length, 0);
    ['tasks', 'activities', 'cases'].forEach(k => { s[k] = s[k].filter(x => !x.demo); });
    log('清除示範資料', '', `${n} 筆`); save();
    return n;
  }

  // ---------- 計畫 ----------
  function match(p, f) {
    f = f || {};
    return (!f.program || f.program === 'ALL' || p.program === f.program)
      && (!f.year || f.year === 'ALL' || p.year === f.year)
      && (!f.projectId || f.projectId === 'ALL' || p.id === f.projectId);
  }
  const getProjects = f => getState().projects.filter(p => match(p, f));
  const getProjectById = id => getState().projects.find(p => p.id === id) || null;
  function updateProject(id, patch) {
    assertNoPII(patch);
    const p = getProjectById(id);
    if (!p) throw new Error('找不到計畫');
    const next = { ...p, ...patch };
    if (next.grant !== null && num(next.current) + num(next.capital) !== num(next.grant)) throw new Error('經常門＋資本門必須等於補助款。');
    Object.assign(p, patch); log('更新計畫', id, Object.keys(patch).join('、')); save();
    return p;
  }

  // ---------- 任務／列管案／期限 ----------
  function byProject(list, f) {
    const ids = new Set(getProjects(f).map(p => p.id));
    return list.filter(x => ids.has(x.projectId));
  }
  const getTasks = f => byProject(getState().tasks, f);
  function newId(prefix) { return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase(); }
  const clampPct = v => Math.max(0, Math.min(100, Math.round(num(v))));
  function saveTask(data) {
    assertNoPII(data);
    const s = getState();
    if (!data.title || !data.projectId || !data.dueDate || !data.owner) throw new Error('請填寫計畫、任務名稱、承辦人與期限。');
    let t = s.tasks.find(x => x.id === data.id);
    if (t) Object.assign(t, data); else { t = { ...data, id: newId('TASK') }; s.tasks.unshift(t); }
    t.progress = clampPct(t.progress);
    log(data.id ? '更新任務' : '新增任務', t.id, `${t.title}（${t.progress}%）`); save();
    return t;
  }
  function deleteTask(id) { const s = getState(); s.tasks = s.tasks.filter(t => t.id !== id); log('刪除任務', id, ''); save(); }

  const byProgramYear = (list, f) => list.filter(x => match({ program: x.program, year: x.year, id: 'ALL' }, { ...f, projectId: 'ALL' }));
  const getCases = f => byProgramYear(getState().cases, f);
  const getMilestones = f => byProgramYear(getState().milestones, f);
  function saveCase(data) {
    assertNoPII(data);
    const s = getState();
    if (!data.subject || !data.owner || !data.dueDate) throw new Error('請填寫案由、主責單位與期限。');
    let c = s.cases.find(x => x.id === data.id);
    if (c) Object.assign(c, data); else { c = { status: 'OPEN', ...data, id: newId('CASE') }; s.cases.unshift(c); }
    log(data.id ? '更新列管案' : '新增列管案', c.id, c.subject); save();
    return c;
  }
  function setMilestoneDone(id, done) {
    const m = getState().milestones.find(x => x.id === id);
    if (!m) return;
    m.done = done; log(done ? '完成期限事項' : '重啟期限事項', id, m.title); save();
  }

  // ---------- 活動：草稿與簽核狀態機 ----------
  const getActivities = f => byProject(getState().activities, f);
  const getActivityById = id => getState().activities.find(a => a.id === id) || null;
  function needAct(id) { const a = getActivityById(id); if (!a) throw new Error('找不到申請案'); return a; }
  function routeOf(a) { return S.ROUTES[getProjectById(a.projectId).program]; }
  function pushHist(a, action, note) { a.history.push({ at: today(), role: S.ROLES[currentRole], action, note: note || '' }); }

  function nextCaseNo(program, year) {
    const c = getState().counters, k = `${program}-${year}`;
    c[k] = (c[k] || 0) + 1;
    return `${k}-${String(c[k]).padStart(4, '0')}`;
  }
  const sumItems = items => (items || []).reduce((s, i) => s + num(i.price) * num(i.qty), 0);

  function saveDraft(data) {
    assertNoPII(data);
    const s = getState();
    const p = getProjectById(data.projectId);
    if (!p) throw new Error('請先選擇計畫。');
    let a = data.id ? getActivityById(data.id) : null;
    if (a && !['DRAFT', 'RETURNED'].includes(a.status)) throw new Error('案件已送審，不能直接修改。');
    const clean = { ...data }; ['status', 'history', 'reimbursement', 'outcome', 'change', 'stageIndex'].forEach(k => delete clean[k]);
    if (a) {
      const old = getProjectById(a.projectId);
      if (old.program !== p.program || old.year !== p.year) throw new Error('已有案號的申請不能改到其他計畫別或年度，請另開新案。');
      Object.assign(a, clean);
    } else {
      a = { ...clean, id: nextCaseNo(p.program, p.year), status: 'DRAFT', stageIndex: 0, history: [], reimbursement: S.NO_REIMB(), outcome: S.NO_OUTCOME(), change: null };
      s.activities.unshift(a);
    }
    a.amount = sumItems(a.items);
    log('儲存草稿', a.id, a.title || '（未命名）'); save();
    return a;
  }
  function submitActivity(id) {
    const a = needAct(id);
    if (!['DRAFT', 'RETURNED'].includes(a.status)) throw new Error('此案件目前不能送審。');
    const v = global.FYBudgetEngine.validateActivity(a);
    if (v.errors.length) throw new Error(v.errors[0]);
    const again = a.status === 'RETURNED';
    a.status = 'PENDING'; a.stageIndex = 0; a.stageSince = today(); a.returnReason = '';
    pushHist(a, again ? '修正後重新送審' : '送出審查'); log(again ? '重新送審' : '送審', id, a.title); save();
    return a;
  }
  // 變更申請與原申請共用同一條簽核路線
  function signTarget(a) { return a.change && a.change.status === 'PENDING' ? a.change : (a.status === 'PENDING' ? a : null); }
  function currentStage(a) { const t = signTarget(a); return t ? routeOf(a)[t.stageIndex] : null; }

  function assertBudget(a, amount, already) {
    const av = getAvailable(a.projectId, a.bucket, a.expenseType);
    if (av === null) throw new Error('此計畫的核定金額待確認，請先由計畫辦公室補登後再簽核。');
    if (amount - already > av) throw new Error(`可用餘額 ${av.toLocaleString()} 元，不足以支應 ${(amount - already).toLocaleString()} 元。`);
  }
  function approve(id, note) {
    assertNoPII(note);
    const a = needAct(id), t = signTarget(a), route = routeOf(a);
    if (!t) throw new Error('此案件不在簽核中。');
    const st = route[t.stageIndex];
    if (st.role !== currentRole) throw new Error(`目前關卡為「${st.label}」，請切換為「${S.ROLES[st.role]}」。`);
    const isChange = t !== a, last = t.stageIndex === route.length - 1;
    if (st.role === 'ACCOUNT' || last) assertBudget(a, isChange ? t.newAmount : a.amount, isChange ? a.amount : 0);
    t.stageIndex++; t.stageSince = today();
    pushHist(a, `${isChange ? '變更案' : ''}核可：${st.label}`, note);
    if (last) {
      t.status = 'APPROVED';
      if (isChange) { a.originalAmount = a.originalAmount || a.amount; a.amount = t.newAmount; }
      pushHist(a, isChange ? `變更核定，金額改為 ${a.amount.toLocaleString()} 元` : '核定，經費正式圈存');
    }
    log('核可', id, st.label); save();
    return a;
  }
  function returnActivity(id, reason) {
    assertNoPII(reason);
    const a = needAct(id), t = signTarget(a);
    if (!t) throw new Error('此案件不在簽核中。');
    const st = routeOf(a)[t.stageIndex];
    if (st.role !== currentRole) throw new Error(`目前關卡為「${st.label}」，請切換為「${S.ROLES[st.role]}」。`);
    if (!reason || !reason.trim()) throw new Error('請填寫退回原因。');
    t.status = 'RETURNED'; t.returnReason = reason; t.stageSince = today();
    pushHist(a, `${t !== a ? '變更案' : ''}退回：${st.label}`, reason); log('退回', id, reason); save();
    return a;
  }
  function requestChange(id, newAmount, reason) {
    assertNoPII(reason);
    const a = needAct(id);
    if (a.status !== 'APPROVED' || a.reimbursement.status === 'VERIFIED') throw new Error('僅已核定且尚未完成核銷的案件可申請變更。');
    if (a.change && a.change.status === 'PENDING') throw new Error('已有變更案在簽核中。');
    newAmount = Math.round(num(newAmount));
    if (newAmount <= 0 || newAmount === a.amount) throw new Error('請輸入與原核定不同的金額。');
    if (!reason || !reason.trim()) throw new Error('請填寫變更原因。');
    a.change = { status: 'PENDING', newAmount, reason, stageIndex: 0, stageSince: today() };
    pushHist(a, `申請變更金額 ${a.amount.toLocaleString()} → ${newAmount.toLocaleString()} 元`, reason); log('變更申請', id, reason); save();
  }
  function cancelActivity(id) {
    const a = needAct(id);
    if (['CLOSED', 'CANCELLED'].includes(a.status) || a.reimbursement.status === 'VERIFIED') throw new Error('此案件不能撤案。');
    a.status = 'CANCELLED'; a.change = null; pushHist(a, '撤案，釋放圈存'); log('撤案', id, a.title); save();
  }

  // ---------- 核銷／成果／結案 ----------
  function submitReimbursement(id, d) {
    assertNoPII(d);
    const a = needAct(id);
    if (a.status !== 'APPROVED') throw new Error('案件核定後才能核銷。');
    if (['SUBMITTED', 'VERIFIED'].includes(a.reimbursement.status)) throw new Error('核銷已送出。');
    if (a.change && a.change.status === 'PENDING') throw new Error('變更案簽核中，完成後才能核銷。');
    const actual = Math.round(num(d.actualAmount));
    if (d.actualAmount === '' || actual < 0) throw new Error('請輸入實際支出金額。');
    if (actual > a.amount) throw new Error(`實支超過核定 ${(actual - a.amount).toLocaleString()} 元，請先提出經費變更申請。`);
    if (!d.voucherNo || !d.voucherNo.trim()) throw new Error('請填寫憑證或核銷單號。');
    a.reimbursement = { status: 'SUBMITTED', actualAmount: actual, returnedBalance: a.amount - actual, voucherNo: d.voucherNo.trim(), submittedDate: today(), settledDate: '', note: d.note || '' };
    pushHist(a, `送出核銷 ${actual.toLocaleString()} 元`); log('送出核銷', id, `${actual}`); save();
  }
  function verifyReimbursement(id, ok, note) {
    assertNoPII(note);
    const a = needAct(id);
    if (currentRole !== 'ACCOUNT') throw new Error('核銷審核由會計室辦理，請切換角色。');
    if (a.reimbursement.status !== 'SUBMITTED') throw new Error('此案件沒有待審核銷。');
    if (!ok && (!note || !note.trim())) throw new Error('請填寫退回原因。');
    if (ok) { a.reimbursement.status = 'VERIFIED'; a.reimbursement.settledDate = today(); }
    else { a.reimbursement.status = 'RETURNED'; a.reimbursement.returnReason = note; }
    pushHist(a, ok ? `核銷完成，結餘 ${a.reimbursement.returnedBalance.toLocaleString()} 元回流` : '核銷退回', note); log(ok ? '核銷完成' : '核銷退回', id, note); save();
  }
  function submitOutcome(id, d) {
    assertNoPII(d);
    const a = needAct(id);
    if (a.status !== 'APPROVED') throw new Error('案件核定後才能填報成果。');
    if (!d.summary || !d.summary.trim()) throw new Error('請填寫成果摘要。');
    if (num(d.satisfaction) < 0 || num(d.satisfaction) > 100) throw new Error('滿意度須介於 0 至 100。');
    if (num(d.satisfaction) > 0 && num(d.responses) <= 0) throw new Error('填寫滿意度時，須同時填寫有效問卷份數。');
    const o = S.NO_OUTCOME();
    ['students', 'community', 'partners', 'satisfaction', 'responses', 'photoCount'].forEach(k => { o[k] = Math.max(0, num(d[k])); });
    Object.assign(o, { submitted: true, submittedDate: today(), sdgs: d.sdgs || [], summary: d.summary, improvement: d.improvement || '' });
    a.outcome = o; pushHist(a, '填報成果'); log('填報成果', id, a.title); save();
  }
  function closeActivity(id) {
    const a = needAct(id);
    if (currentRole !== 'OFFICE') throw new Error('結案由計畫辦公室／管考辦理，請切換角色。');
    if (a.status !== 'APPROVED' || a.reimbursement.status !== 'VERIFIED' || !a.outcome.submitted) throw new Error('核銷與成果都完成後才能結案。');
    a.status = 'CLOSED'; pushHist(a, '結案'); log('結案', id, a.title); save();
  }

  // ---------- 統計 ----------
  const childrenOf = id => getState().projects.filter(p => p.parentId === id);
  function spendOf(ids) {
    const r = { exp: { GRANT: 0, MATCH: 0, CAPITAL: 0 }, enc: { GRANT: 0, MATCH: 0, CAPITAL: 0 }, applying: 0, returned: 0 };
    const add = (o, a, v) => { o[a.bucket] += v; if (a.bucket === 'GRANT' && a.expenseType === 'CAPITAL') o.CAPITAL += v; };
    getState().activities.filter(a => ids.includes(a.projectId)).forEach(a => {
      if (a.status === 'PENDING') r.applying += a.amount;
      if (!['APPROVED', 'CLOSED'].includes(a.status)) return;
      if (a.change && a.change.status === 'PENDING') r.applying += Math.max(0, a.change.newAmount - a.amount);
      if (a.reimbursement.status === 'VERIFIED') { add(r.exp, a, a.reimbursement.actualAmount); r.returned += a.reimbursement.returnedBalance; }
      else add(r.enc, a, a.amount);
    });
    return r;
  }
  // 種子型經費含於校務型 USR Hub：母計畫統計包含子案
  function money(p) {
    const s = spendOf([p.id, ...childrenOf(p.id).map(c => c.id)]);
    const b = p.baseline || { grant: 0, match: 0, capital: 0, encGrant: 0, encMatch: 0 };
    s.exp.GRANT += b.grant; s.exp.MATCH += b.match; s.exp.CAPITAL += b.capital;
    s.enc.GRANT += num(b.encGrant); s.enc.MATCH += num(b.encMatch);
    if (p.type === 'CAPITAL') s.enc.CAPITAL += num(b.encGrant);
    return s;
  }
  function ownAvailable(p, bucket, expenseType) {
    if (p.grant === null) return null;
    const s = money(p);
    if (bucket === 'MATCH') return num(p.match) - s.exp.MATCH - s.enc.MATCH;
    const total = p.grant - s.exp.GRANT - s.enc.GRANT;
    const cap = p.capital - s.exp.CAPITAL - s.enc.CAPITAL;
    const byType = expenseType === 'CAPITAL' ? cap : p.current - (s.exp.GRANT - s.exp.CAPITAL) - (s.enc.GRANT - s.enc.CAPITAL);
    return Math.min(total, byType);
  }
  function getAvailable(projectId, bucket, expenseType) {
    const p = getProjectById(projectId);
    const own = ownAvailable(p, bucket, expenseType);
    if (own === null || !p.parentId) return own;
    return Math.min(own, ownAvailable(getProjectById(p.parentId), bucket, expenseType));
  }
  // 查核點依月底累計值線性內插
  function expectedRate(year, dateStr) {
    const start = `${Number(year) + 1911}-01-01`, end = `${Number(year) + 1911}-12-31`;
    if (dateStr < start) return 0;
    const cp = S.RULES.execCheckpoints;
    if (dateStr >= end) return cp[12];
    const [, m, d] = dateStr.split('-').map(Number);
    const pos = m - 1 + d / new Date(Number(year) + 1911, m, 0).getDate();
    const keys = Object.keys(cp).map(Number).sort((a, b) => a - b);
    const hi = keys.find(k => k >= pos), lo = keys.filter(k => k <= pos).pop();
    return round1(hi === lo ? cp[hi] : cp[lo] + (cp[hi] - cp[lo]) * (pos - lo) / (hi - lo));
  }
  function getProjectMetrics(id) {
    const p = getProjectById(id), s = money(p), t0 = today();
    const known = p.grant !== null;
    const total = known ? p.grant + num(p.match) : null;
    const expended = s.exp.GRANT + s.exp.MATCH, encumbered = s.enc.GRANT + s.enc.MATCH;
    const asOf = p.baseline ? p.baseline.asOf : t0;
    const expected = expectedRate(p.year, asOf);
    const rate = known && total ? round1(expended / total * 100) : null;
    const tasks = getState().tasks.filter(t => t.projectId === id);
    const overdue = tasks.filter(t => t.progress < 100 && t.dueDate < t0).length;
    const gap = rate === null ? 0 : round1(expected - rate);
    let health = 'GREEN';
    if (gap >= S.RULES.execRedGap) health = 'RED';
    else if (gap >= S.RULES.execYellowGap || overdue) health = 'YELLOW';
    if (tasks.some(t => t.progress < 100 && daysBetween(t.dueDate, t0) >= S.RULES.taskEscalateOfficeDays)) health = 'RED';
    if (!known && health === 'GREEN') health = 'UNKNOWN';
    return {
      project: p, total, expended, encumbered, applying: s.applying, returned: s.returned,
      remaining: known ? total - expended - encumbered : null, rate, committedRate: known && total ? round1((expended + encumbered) / total * 100) : null,
      expected, gap, asOf, taskCount: tasks.length, taskDone: tasks.filter(t => t.progress >= 100).length, overdue,
      taskProgress: tasks.length ? Math.round(tasks.reduce((n, t) => n + t.progress, 0) / tasks.length) : null, health
    };
  }
  function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }

  function getPortfolio(f) {
    const metrics = getProjects(f).map(p => getProjectMetrics(p.id));
    const t = { total: 0, expended: 0, encumbered: 0, applying: 0, remaining: 0, units: metrics.length, unknown: 0, taskCount: 0, taskDone: 0, overdue: 0 };
    const ids = new Set(metrics.map(m => m.project.id));
    metrics.forEach(m => {
      t.taskCount += m.taskCount; t.taskDone += m.taskDone; t.overdue += m.overdue;
      if (m.project.parentId && ids.has(m.project.parentId)) return; // 已含於母計畫，不重複加總
      if (m.total === null) { t.unknown++; return; }
      ['total', 'expended', 'encumbered', 'applying', 'remaining'].forEach(k => { t[k] += m[k]; });
    });
    t.rate = t.total ? round1(t.expended / t.total * 100) : 0;
    return { totals: t, metrics };
  }
  function getOutcomeSummary(f) {
    const r = { due: 0, done: 0, students: 0, community: 0, partners: 0, responses: 0, satisfaction: null, sdgs: {} };
    let w = 0;
    getActivities(f).filter(a => ['APPROVED', 'CLOSED'].includes(a.status)).forEach(a => {
      if (a.endDate < today() || a.outcome.submitted) r.due++;
      const o = a.outcome; if (!o.submitted) return;
      r.done++; r.students += o.students; r.community += o.community; r.partners += o.partners; r.responses += o.responses; w += o.satisfaction * o.responses;
      o.sdgs.forEach(k => { r.sdgs[k] = (r.sdgs[k] || 0) + 1; });
    });
    if (r.responses) r.satisfaction = round1(w / r.responses); // 以有效問卷份數加權
    return r;
  }
  function getZfRatio(year) {
    const ps = getProjects({ program: 'ZF', year });
    if (!ps.length || ps.some(p => p.grant === null)) return { known: false, year };
    const capital = ps.reduce((n, p) => n + num(p.capital), 0), current = ps.reduce((n, p) => n + num(p.current), 0), total = capital + current;
    const ratio = total ? capital / total : 0;
    const engineering = getState().activities.filter(a => ps.some(p => p.id === a.projectId) && !['DRAFT', 'RETURNED', 'CANCELLED'].includes(a.status) && a.bucket === 'GRANT')
      .reduce((n, a) => n + sumItems(a.items.filter(i => i.code === 'ITEM_17')), 0);
    const issues = [];
    if (ratio < S.RULES.zfCapitalMin - 1e-9) issues.push('資本門低於 50%：資本門不得流用至經常門。');
    if (ratio > S.RULES.zfCapitalMax + 1e-9) issues.push('資本門高於 70%：經常門流用至資本門以總經費 20% 為限。');
    const needCommittee = ratio > S.RULES.zfCapitalMin + 1e-9 && !issues.length;
    if (engineering > total * S.RULES.zfEngineeringMax) issues.push('工程經費超過總獎勵補助經費 10%。');
    return { known: true, year, capital, current, total, ratio, engineering, issues, needCommittee };
  }

  // ---------- 提醒狀態 ----------
  function snoozeAlert(id, days) { getState().snoozed[id] = S.formatDateOffset(days); log('暫緩提醒', id, `${days} 天`); save(); }
  function restoreAlerts() { getState().snoozed = {}; save(); }
  function markNotified(id) { getState().notified[id] = today(); log('產生通知草稿', id, ''); save(false); }
  function toggleFavorite(id) {
    const s = getState(); s.favorites = s.favorites.includes(id) ? s.favorites.filter(x => x !== id) : [...s.favorites, id]; save();
  }

  global.FYStore = {
    getState, subscribe, resetToSeed, exportJSON, importJSON, setRole, getRole: () => currentRole, clearDemo,
    getProjects, getProjectById, updateProject, getTasks, saveTask, deleteTask, getCases, saveCase, getMilestones, setMilestoneDone,
    getActivities, getActivityById, saveDraft, submitActivity, approve, returnActivity, requestChange, cancelActivity, currentStage, routeOf, signTarget,
    submitReimbursement, verifyReimbursement, submitOutcome, closeActivity,
    getAvailable, getProjectMetrics, getPortfolio, getOutcomeSummary, getZfRatio, expectedRate, daysBetween, sumItems,
    snoozeAlert, restoreAlerts, markNotified, toggleFavorite
  };
})(window);
