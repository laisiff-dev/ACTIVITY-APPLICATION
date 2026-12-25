// 輔英科技大學 高教深耕 × 整發 × USR 整合管考平台 V2.0 — 基準資料、規則參數與初始資料
// 不得在此檔寫入姓名、信箱、電話或核定金額。
(function (global) {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  function formatDateOffset(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return iso(d);
  }

  function currentRocYear() { return String(new Date().getFullYear() - 1911); }

  const PROGRAMS = {
    USR: { code: 'USR', name: 'USR 大學社會責任實踐計畫', short: 'USR 計畫', icon: 'fa-earth-asia', office: 'USR 辦公室' },
    HESP: { code: 'HESP', name: '高等教育深耕計畫（主冊）', short: '高教深耕', icon: 'fa-seedling', office: '校務研究與永續發展中心' },
    ZF: { code: 'ZF', name: '整體發展獎勵補助經費', short: '整發經費', icon: 'fa-building-columns', office: '秘書處' }
  };

  // 年度參數：每年更新一次，不得寫死在程式其他位置
  const YEAR_PARAMS = {
    115: { hourlyWage: 196, monthlyWage: 29500 },
    116: { hourlyWage: 205, monthlyWage: 30900 }
  };
  function yearParams(year) {
    const known = Object.keys(YEAR_PARAMS).sort();
    return YEAR_PARAMS[year] || YEAR_PARAMS[known[known.length - 1]];
  }

  const RULES = {
    nhiRate: 0.0211,
    nhiProfessionalThreshold: 20000, // 執行業務等所得單次給付
    miscRatio: 0.10,
    outcomeDays: 7,
    outcomeEscalateDays: 14,
    reimbDays: 14,
    reimbEscalateDays: 21,
    taskEscalatePiDays: 3,
    taskEscalateOfficeDays: 7,
    taskSoonDays: 14,
    signWaitDays: 3,
    signEscalateDays: 7,
    milestoneSoonDays: 30,
    usrMatchRatio: 0.10,
    usrPersonnelRatio: { SPROUT: 0.6, DEEP: 0.5 },
    zfCapitalMin: 0.5,       // 資本門不得流用至經常門
    zfCapitalMax: 0.7,       // 經常門流用至資本門，以總獎勵補助經費 20% 為限
    zfEngineeringMax: 0.10,
    // 校內暫定執行率查核點（月底累計 %），正式值待管考會議確認
    execCheckpoints: { 0: 0, 3: 15, 6: 45, 9: 70, 12: 95 },
    execYellowGap: 5,
    execRedGap: 15
  };

  const TYPE_META = {
    DEEP: { label: 'USR 深耕型', cls: 't-deep' },
    SPROUT: { label: 'USR 萌芽型', cls: 't-sprout' },
    HUB: { label: '校務型 USR Hub', cls: 't-hub' },
    SEED: { label: 'USR 種子型', cls: 't-seed' },
    SUB: { label: '深耕子計畫', cls: 't-sub' },
    CAPITAL: { label: '整發資本門', cls: 't-cap' },
    CURRENT: { label: '整發經常門', cls: 't-cur' }
  };

  const ROLES = {
    STAFF: '承辦人',
    PI: '計畫主持人',
    HEAD: '單位主管',
    OFFICE: '計畫辦公室／管考',
    ACCOUNT: '會計室',
    CHIEF: '終審（研發長／校長）'
  };

  // 簽核關卡（暫定；正式版依校內分層負責明細表設定）
  const ROUTES = {
    USR: [
      { role: 'PI', label: '計畫主持人' }, { role: 'OFFICE', label: 'USR 辦公室' },
      { role: 'ACCOUNT', label: '會計室' }, { role: 'CHIEF', label: '研發長／校長' }],
    HESP: [
      { role: 'HEAD', label: '單位主管' }, { role: 'OFFICE', label: '校務研究與永續發展中心' },
      { role: 'ACCOUNT', label: '會計室' }, { role: 'CHIEF', label: '研發長／校長' }],
    ZF: [
      { role: 'HEAD', label: '單位主管' }, { role: 'OFFICE', label: '總務處（資本門）／人事室（經常門）' },
      { role: 'ACCOUNT', label: '會計室' }, { role: 'CHIEF', label: '校長' }]
  };

  const HESP_DIMENSIONS = ['教學創新精進', '善盡社會責任', '產學合作連結', '提升高教公共性'];
  const ZF_FEATURES = ['創新教學全人教育', '智慧健康科技研發', '永續發展公益校園'];
  const ACT_CATEGORIES = ['專題講座／研習', '工作坊', '競賽參賽／培訓', '跨校／產學參訪', '成果展覽／發表會', '場域服務／社區活動', '設備／圖書採購', '工程修繕', '其它'];
  const PURCHASE_CATEGORIES = ['設備／圖書採購', '工程修繕'];
  const AUDIENCES = ['教師', '學生', '行政人員', '業界專家／校外人士', '社區民眾'];

  const SDG_NAMES = ['消除貧窮', '零飢餓', '良好健康與福祉', '優質教育', '性別平等', '淨水與衛生', '可負擔的潔淨能源', '合宜工作與經濟成長', '產業創新與基礎設施', '減少不平等', '永續城市與社區', '責任消費與生產', '氣候行動', '水下生物', '陸域生物', '和平正義與制度', '夥伴關係'];
  const SDG_LIST = SDG_NAMES.map((n, i) => ({ id: 'SDG' + (i + 1), label: `SDG ${i + 1} ${n}` }));

  // ITEM_01–13、99 沿用規格書 V1；14–17 為 V2 新增。nhi：PRO＝講演／諮詢、WAGE＝兼職薪資
  const BUDGET_CATALOG = [
    { code: 'ITEM_01', name: '講座鐘點費（校外專家）', unit: '節', price: 2000, max: 2000, nhi: 'PRO', personnel: true },
    { code: 'ITEM_02', name: '講座鐘點費（校內人員）', unit: '節', price: 1000, max: 1000, personnel: true },
    { code: 'ITEM_03', name: '二代健保補充保費（2.11%）', unit: '批', price: 0, personnel: true },
    { code: 'ITEM_04', name: '專家出席費／諮詢費', unit: '人次', price: 2500, max: 2500, nhi: 'PRO', personnel: true },
    { code: 'ITEM_05', name: '交通費（差旅／專家）', unit: '人次', price: 300 },
    { code: 'ITEM_06', name: '住宿費', unit: '夜', price: 2000 },
    { code: 'ITEM_07', name: '膳食費（便當／茶點）', unit: '份', price: 100, max: 140 },
    { code: 'ITEM_08', name: '印刷費／影印裝訂費', unit: '批', price: 1500 },
    { code: 'ITEM_09', name: '材料費／教學耗材費', unit: '批', price: 3000 },
    { code: 'ITEM_10', name: '工讀金／學生助理津貼', unit: '時', price: 'WAGE', nhi: 'WAGE', personnel: true },
    { code: 'ITEM_11', name: '競賽報名費／參賽補助', unit: '隊', price: 3000 },
    { code: 'ITEM_12', name: '場地使用費／設備租借', unit: '場', price: 5000 },
    { code: 'ITEM_13', name: '業務雜支（限非人事費 10% 內）', unit: '批', price: 1000, misc: true },
    { code: 'ITEM_14', name: '儀器設備／軟體購置（資本門）', unit: '組', price: 15000, capital: true },
    { code: 'ITEM_15', name: '國際交流／移地實踐費', unit: '式', price: 20000 },
    { code: 'ITEM_16', name: '場域活動保險費', unit: '人', price: 80 },
    { code: 'ITEM_17', name: '校舍工程修繕（資本門・整發）', unit: '式', price: 0, capital: true, engineering: true },
    { code: 'ITEM_99', name: '【其它（自訂項目）】', unit: '式', price: 0, custom: true }
  ];

  // ---------- 計畫主檔 ----------
  // 此檔不含姓名與金額。金額由 _internal/internal-data.js 提供；沒有該檔時顯示「待確認」。
  function projectList(year) {
    const internal = (global.FYInternal && global.FYInternal.projects) || {};
    const blank = { year, budgetStatus: '待確認', grant: null, match: 0, current: null, capital: null, baseline: null, coordinator: '', coordinatorEmail: '', source: '校內核定資料', note: '尚未載入或補登金額' };
    const U = (key, type, name, short, unit, pi, sites, sdgs, extra) => ({ ...blank, id: `USR-${key}-${year}`, program: 'USR', type, name, short, unit, pi, sites, sdgs, ...extra });
    const seed = { parentId: `USR-HUB-${year}` };
    const list = [
      U('DEEP', 'DEEP', '南高雄地區邁向環境永續發展計畫', '環生 USR', '環境與生命學院', '深耕型計畫主持人', ['大寮區', '林園區', '大發／和發／林園產業園區'], ['SDG4', 'SDG11', 'SDG13']),
      U('SPROUT', 'SPROUT', '琉連忘返 愛待琉鄉-在地安養精準健康促進人才培育計畫', '醫健 USR', '醫學與健康學院／老化及疾病預防研究中心', '萌芽型計畫主持人', ['屏東縣琉球鄉'], ['SDG3', 'SDG9', 'SDG11']),
      U('HUB', 'HUB', '大學社會責任納入中長程校務發展規劃（USR Hub）', '校務型 USR Hub', '研發與永續發展處 USR 辦公室', '研發與永續發展處主管', ['全校'], ['SDG4', 'SDG11', 'SDG17']),
      U('SEED1', 'SEED', '復能再起，動靈凍齡', '復能再起，動靈凍齡', '物理治療系', '種子型計畫主持人', [], ['SDG3', 'SDG4', 'SDG11'], seed),
      U('SEED2', 'SEED', '護理知能 學以致用', '護理知能 學以致用', '護理系', '種子型計畫主持人', [], ['SDG3', 'SDG11'], seed),
      U('SEED3', 'SEED', '童在課室中培養社會情緒力', '童在課室中培養社會情緒力', '幼兒保育暨產業系', '種子型計畫主持人', [], ['SDG4'], seed),
      ...[['（名稱待確認）', '教務處'], ['跨域創新學習 提升專業技能', '教務處'], ['鞏固學習基磐 厚實核心素養', '教務處'], ['健康智慧優勢 深化產學鏈結', '研發與永續發展處'], ['資料趨動卓越 永續校務治理', '研發與永續發展處'], ['全面關懷扶助 落實優質輔育', '學生事務處']]
        .map(([name, unit], i) => ({ ...blank, id: `HESP-S${i + 1}-${year}`, program: 'HESP', type: 'SUB', name: `子計畫${i + 1} ${name}`, short: `子計畫${i + 1}`, unit, pi: '', sites: [], sdgs: ['SDG4'] })),
      { ...blank, id: `ZF-CAP-${year}`, program: 'ZF', type: 'CAPITAL', name: `${year} 年度整體發展獎勵補助經費－資本門`, short: '整發資本門', unit: '總務處', pi: '', sites: ['全校'], sdgs: ['SDG4'] },
      { ...blank, id: `ZF-CUR-${year}`, program: 'ZF', type: 'CURRENT', name: `${year} 年度整體發展獎勵補助經費－經常門`, short: '整發經常門', unit: '人事室', pi: '', sites: ['全校'], sdgs: ['SDG4'] }
    ];
    return list.map(p => ({ ...p, ...(internal[p.id] || {}) }));
  }

  function createMilestones() {
    const list = [
      { id: 'MS-USR-115-END', program: 'USR', year: '115', title: '115 年度 USR 計畫執行期滿、經費結清', dueDate: '2026-12-31', owner: 'USR 辦公室', basis: '年度計畫期程' },
      { id: 'MS-HESP-115-END', program: 'HESP', year: '115', title: '115 年度深耕主冊經費核銷截止', dueDate: '2026-12-31', owner: '校務研究與永續發展中心', basis: '年度計畫期程' },
      { id: 'MS-ZF-115-END', program: 'ZF', year: '115', title: '115 年度整發經費核銷並付款完竣', dueDate: '2026-12-31', owner: '總務處／人事室／會計室', basis: '教育部整發要點' },
      { id: 'MS-USR-116-ANNUAL', program: 'USR', year: '116', title: '繳交前一年度 USR 年報／成效評估資料', dueDate: '2027-03-31', owner: 'USR 辦公室', basis: '第四期 USR 徵件須知' },
      { id: 'MS-USR-116-Q3', program: 'USR', year: '116', title: '上傳前三季成果報告並辦理進度與經費評核', dueDate: '2027-10-31', owner: 'USR 辦公室', basis: '第四期 USR 徵件須知' },
      { id: 'MS-USR-116-END', program: 'USR', year: '116', title: '第四期 USR 計畫期滿（114–116 年）', dueDate: '2027-12-31', owner: 'USR 辦公室', basis: '第四期 USR 徵件須知' },
      { id: 'MS-ZF-116-MID', program: 'ZF', year: '116', title: '整發期中管考：執行率與指標進度', dueDate: '2027-06-30', owner: '會計室／研發與永續發展處', basis: '校內規劃（待確認）' },
      { id: 'MS-ZF-116-PLAN', program: 'ZF', year: '116', title: '次年度整發支用計畫書報部', dueDate: '2027-11-30', owner: '秘書處', basis: '比照 115 年作業時程（待確認）' },
      { id: 'MS-ZF-116-END', program: 'ZF', year: '116', title: '116 年度整發經費核銷並付款完竣', dueDate: '2027-12-31', owner: '總務處／人事室／會計室', basis: '教育部整發要點' }
    ];
    for (let m = 1; m <= 12; m++) {
      list.push({ id: `MS-HESP-116-M${pad(m)}`, program: 'HESP', year: '116', title: `深耕 ${m} 月管考會議資料回報`, dueDate: `2027-${pad(m)}-10`, owner: '各子計畫主責單位', basis: '校內每月管考會議（日期暫定）' });
    }
    return list.map(m => ({ ...m, done: false }));
  }

  // ---------- 示範資料（demo:true，可一鍵清除） ----------
  const NO_REIMB = () => ({ status: 'NONE', actualAmount: 0, returnedBalance: 0, voucherNo: '', settledDate: '', note: '' });
  const NO_OUTCOME = () => ({ submitted: false, students: 0, community: 0, partners: 0, satisfaction: 0, responses: 0, sdgs: [], photoCount: 0, summary: '', improvement: '' });

  function createDemo() {
    const D = n => formatDateOffset(n);
    const T = (id, projectId, wbs, title, due, progress, kpi, deliverable) => ({ id, projectId, wbs, title, owner: '承辦人（示範）', ownerEmail: '', dueDate: D(due), progress, kpi, deliverable, demo: true });
    const tasks = [
      T('TASK-D01', 'USR-DEEP-116', '1-1', '116 年度分項工作與場域合作期程確認', -8, 60, '完成 18 處場域窗口確認', '場域窗口名冊、年度甘特圖'),
      T('TASK-D02', 'USR-DEEP-116', '1-2', '環境永續智慧科技學分學程 116 年開課規劃', 9, 40, '四大模組課程排定', '開課清單、課程大綱'),
      T('TASK-D03', 'USR-SPROUT-116', '1-1', '琉球鄉健康促進場域年度行程協調', 5, 55, '4 處固定場域行程確認', '行程表、合作單位回覆'),
      T('TASK-D04', 'USR-SPROUT-116', '2-1', '在地安養精準健康微學程招生說明', 30, 10, '說明會 1 場', '簽到表、問卷'),
      T('TASK-D05', 'USR-HUB-116', '1-1', '115 年 12 月 SROI 問卷資料清理與更新估算', -4, 70, '三團隊資料更新完成', '資料清理紀錄、估算表'),
      T('TASK-D06', 'USR-HUB-116', '1-2', '116 年種子型計畫延續意願與經費調查', 12, 20, '3 案回覆', '意願調查表'),
      T('TASK-D07', 'HESP-S2-116', '2-1', '116 年度證照輔導班開班需求彙整', 7, 35, '各系需求回收率 100%', '需求彙整表'),
      T('TASK-D08', 'HESP-S5-116', '5-1', '深耕指標線上填報面板需求確認', 20, 25, '指標欄位定案', '需求規格書'),
      T('TASK-D09', 'ZF-CAP-116', 'C-1', '116 年度教學設備規格與詢價資料彙整', -2, 50, '優先序前 20 項完成詢價', '規格書、估價單'),
      T('TASK-D10', 'USR-DEEP-115', 'E-1', '115 年度成果照片與簽到資料歸檔', -20, 100, '全數歸檔', '成果資料夾')
    ];
    const act = (o) => ({
      demo: true, applicant: '承辦人（示範）', applicantEmail: '', bucket: 'GRANT', expenseType: 'CURRENT', location: '', expectedPeople: 0,
      purpose: '示範資料，請以實際申請內容取代。', audience: ['學生'], schedules: [], kpis: [], qualitative: '', sdgs: [], attachments: {}, questionnaire: true, satisfactionTarget: 85,
      stageIndex: 0, history: [], reimbursement: NO_REIMB(), outcome: NO_OUTCOME(), change: null, taskId: '', ...o,
      amount: o.items.reduce((s, i) => s + i.price * i.qty, 0)
    });
    const I = (code, price, qty, unit, note) => ({ code, customName: '', price, qty, unit, note: note || '' });
    const hist = (n) => [{ at: D(n), role: '系統', action: '建立示範資料', note: '' }];
    const activities = [
      act({ id: 'USR-115-0001', projectId: 'USR-DEEP-115', title: '淨零校園探索工作坊（示範）', category: '工作坊', startDate: D(-24), endDate: D(-24), location: '大寮區', expectedPeople: 40, status: 'APPROVED', sdgs: ['SDG13'],
        items: [I('ITEM_01', 2000, 3, '節'), I('ITEM_07', 100, 40, '份'), I('ITEM_09', 6000, 1, '批')], history: hist(-40) }),
      act({ id: 'USR-115-0002', projectId: 'USR-SPROUT-115', title: '社區長者體適能檢測（示範）', category: '場域服務／社區活動', startDate: D(-16), endDate: D(-16), location: '屏東縣琉球鄉', expectedPeople: 60, status: 'APPROVED', sdgs: ['SDG3'],
        items: [I('ITEM_05', 600, 12, '人次'), I('ITEM_16', 80, 12, '人'), I('ITEM_09', 5000, 1, '批')], history: hist(-35),
        outcome: { submitted: true, submittedDate: D(-10), students: 12, community: 48, partners: 3, satisfaction: 91, responses: 42, sdgs: ['SDG3', 'SDG11'], photoCount: 8, summary: '示範：完成檢測並提供個別運動建議。', improvement: '示範：下次增加等候區座位。' } }),
      act({ id: 'HESP-115-0001', projectId: 'HESP-S3-115', title: '永續發展講座（示範）', category: '專題講座／研習', startDate: D(-30), endDate: D(-30), location: '校內', expectedPeople: 80, status: 'APPROVED', sdgs: ['SDG4'],
        items: [I('ITEM_01', 2000, 2, '節'), I('ITEM_03', 84, 1, '批')], history: hist(-45),
        reimbursement: { status: 'VERIFIED', actualAmount: 4084, returnedBalance: 0, voucherNo: 'DEMO-0001', settledDate: D(-18), note: '示範' },
        outcome: { submitted: true, submittedDate: D(-25), students: 76, community: 0, partners: 1, satisfaction: 88, responses: 61, sdgs: ['SDG4'], photoCount: 5, summary: '示範：學生完成反思單。', improvement: '示範：增加問答時間。' } }),
      act({ id: 'USR-116-0001', projectId: 'USR-HUB-116', title: 'USR 與 SROI 資料整理工作坊（示範）', category: '工作坊', startDate: '2027-01-20', endDate: '2027-01-20', location: '校內', expectedPeople: 30, status: 'PENDING', stageIndex: 1, stageSince: D(-5), sdgs: ['SDG17'],
        items: [I('ITEM_01', 2000, 3, '節'), I('ITEM_07', 100, 30, '份')], history: hist(-8) }),
      act({ id: 'ZF-116-0001', projectId: 'ZF-CAP-116', title: '教學用互動顯示器採購（示範）', category: '設備／圖書採購', expenseType: 'CAPITAL', startDate: '2027-03-01', endDate: '2027-05-31', location: '校內', status: 'RETURNED', stageSince: D(-4), returnReason: '示範：請補第二家估價單。', sdgs: ['SDG4'],
        items: [I('ITEM_14', 65000, 4, '組')], history: hist(-9) })
    ];
    const cases = [
      { id: 'CASE-D01', program: 'HESP', year: '116', no: '示範-01', subject: '各子計畫 116 年度經費配置表繳交', resolution: '各子計畫於期限前回傳配置表與執行月份。', owner: '各子計畫主責單位', dueDate: D(-3), light: 'RED', progress: '示範：尚有單位未回傳。', status: 'OPEN', demo: true },
      { id: 'CASE-D02', program: 'HESP', year: '116', no: '示範-02', subject: '落後指標改善措施追蹤', resolution: '逐項提出改善措施與完成日。', owner: '教務處', dueDate: D(14), light: 'YELLOW', progress: '示範：已提初稿。', status: 'OPEN', demo: true },
      { id: 'CASE-D03', program: 'USR', year: '116', no: '示範-03', subject: '兩案每月會議日期排定', resolution: '排定 116 年上半年會議。', owner: 'USR 辦公室', dueDate: D(10), light: 'GREEN', progress: '示範：已完成一半。', status: 'OPEN', demo: true }
    ];
    return { tasks, activities, cases };
  }

  function createInitialState() {
    const demo = createDemo();
    return {
      version: '2.1',
      projects: ['116', '115'].flatMap(y => projectList(y)),
      milestones: createMilestones(),
      tasks: demo.tasks,
      activities: demo.activities,
      cases: demo.cases,
      counters: { 'USR-115': 2, 'HESP-115': 1, 'USR-116': 1, 'ZF-116': 1 },
      snoozed: {},
      notified: {},
      favorites: ['usr', 'reminders'],
      auditLog: [{ at: new Date().toISOString(), role: '系統', action: '初始化', target: '', detail: '載入基準資料與示範資料' }]
    };
  }

  global.FYSeedData = {
    formatDateOffset, currentRocYear, PROGRAMS, YEAR_PARAMS, yearParams, RULES, TYPE_META, ROLES, ROUTES,
    HESP_DIMENSIONS, ZF_FEATURES, ACT_CATEGORIES, PURCHASE_CATEGORIES, AUDIENCES, SDG_LIST, BUDGET_CATALOG,
    NO_REIMB, NO_OUTCOME, createInitialState
  };
})(window);
