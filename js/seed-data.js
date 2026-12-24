// 輔英科技大學 高教深耕 × USR 整合管考平台 - 基準資料與示範資料 (Seed Data)
(function (global) {
  'use strict';

  function formatDateOffset(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  const TIER_META = {
    DEEP: {
      code: 'DEEP',
      label: '教育部 USR 深耕型',
      shortLabel: 'USR 深耕型',
      badgeClass: 'tier-deep',
      workflowRoute: ['承辦人/助理', '計畫主持人', 'USR 推動辦公室', '主計室', '研發長/校長']
    },
    SPROUT: {
      code: 'SPROUT',
      label: '教育部 USR 萌芽型',
      shortLabel: 'USR 萌芽型',
      badgeClass: 'tier-sprout',
      workflowRoute: ['承辦人/助理', '計畫主持人', 'USR 推動辦公室', '主計室', '研發長/校長']
    },
    HUB: {
      code: 'HUB',
      label: '校內 USR-HUB（高教深耕面向2）',
      shortLabel: '校內 USR-HUB',
      badgeClass: 'tier-hub',
      workflowRoute: ['承辦人/助理', '計畫主持人', 'USR 辦公室＋深耕管考組', '主計室', '研發長/校長']
    }
  };

  const SDG_LIST = [
    { id: 'SDG3', label: 'SDG 3 健康與福祉' },
    { id: 'SDG4', label: 'SDG 4 優質教育' },
    { id: 'SDG5', label: 'SDG 5 性別平權' },
    { id: 'SDG6', label: 'SDG 6 淨水及衛生' },
    { id: 'SDG10', label: 'SDG 10 減少不平等' },
    { id: 'SDG11', label: 'SDG 11 永續城鄉' },
    { id: 'SDG12', label: 'SDG 12 責任消費與生產' },
    { id: 'SDG15', label: 'SDG 15 保育陸域生態' },
    { id: 'SDG17', label: 'SDG 17 多元夥伴關係' }
  ];

  const BUDGET_CATALOG = [
    { code: 'ITEM_01', name: '講座鐘點費 (校外專家)', defaultUnit: '節', defaultPrice: 2000, maxPrice: 2000, personalIncome: true, category: 'CURRENT' },
    { code: 'ITEM_02', name: '講座鐘點費 (校內人員)', defaultUnit: '節', defaultPrice: 1000, maxPrice: 1000, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_03', name: '二代健保補充保費 (2.11%)', defaultUnit: '批', defaultPrice: 0, maxPrice: null, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_04', name: '專家出席費 / 諮詢費', defaultUnit: '場', defaultPrice: 2500, maxPrice: 2500, personalIncome: true, category: 'CURRENT' },
    { code: 'ITEM_05', name: '交通費 (差旅/專家/場域)', defaultUnit: '人次', defaultPrice: 300, maxPrice: null, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_06', name: '住宿費 (國內外差旅)', defaultUnit: '夜', defaultPrice: 2000, maxPrice: 3500, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_07', name: '膳食費 (午餐/便當/茶點)', defaultUnit: '份', defaultPrice: 100, maxPrice: 140, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_08', name: '印刷費 / 影印裝訂費', defaultUnit: '批', defaultPrice: 1500, maxPrice: null, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_09', name: '材料費 / 教學與場域耗材', defaultUnit: '批', defaultPrice: 3000, maxPrice: null, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_10', name: '工讀金 / 學生助理津貼', defaultUnit: '時', defaultPrice: 190, minPrice: 190, personalIncome: true, category: 'CURRENT' },
    { code: 'ITEM_11', name: '場域活動保險費 (公共意外/旅平)', defaultUnit: '人', defaultPrice: 80, maxPrice: null, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_12', name: '場地使用費 / 設備租借 / 社區協作費', defaultUnit: '場', defaultPrice: 5000, maxPrice: null, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_13', name: '業務雜支 (限非人事費 10% 內)', defaultUnit: '批', defaultPrice: 1000, maxPrice: null, personalIncome: false, category: 'CURRENT', isMisc: true },
    { code: 'ITEM_14', name: '儀器與場域設備購置 (資本門)', defaultUnit: '組', defaultPrice: 15000, maxPrice: null, personalIncome: false, category: 'CAPITAL' },
    { code: 'ITEM_15', name: '國際交流 / 移地實踐費', defaultUnit: '式', defaultPrice: 20000, maxPrice: null, personalIncome: false, category: 'CURRENT' },
    { code: 'ITEM_99', name: '【其它（自訂項目）】', defaultUnit: '式', defaultPrice: 0, maxPrice: null, personalIncome: false, category: 'CURRENT' }
  ];

  function createInitialState() {
    return {
      version: '1.0',
      year: '115',
      institution: '輔英科技大學',
      milestones: [
        {
          id: 'MS-01',
          title: '教育部 USR 計畫期中進度檢核與經費查核',
          dueDate: formatDateOffset(18),
          appliesTo: ['DEEP', 'SPROUT'],
          owner: 'USR 推動辦公室'
        },
        {
          id: 'MS-02',
          title: '校內 USR-HUB 三案階段性成果評鑑（升格萌芽整備）',
          dueDate: formatDateOffset(26),
          appliesTo: ['HUB'],
          owner: '深耕管考組 / USR 辦公室'
        }
      ],
      projects: [
        {
          id: 'USR-DEEP-01',
          code: 'USR-115-D01',
          tier: 'DEEP',
          name: '大寮與林園高齡友善健康照護深耕計畫',
          year: '115',
          department: '護理學院 / 高齡全程照顧人才培育中心',
          piName: '範例人員 教授',
          coordinator: '範例人員',
          coordinatorEmail: 'user@example.com',
          fundingSource: '教育部 USR 深耕補助款 ＋ 校內配合款',
          sproutLink: null,
          grantBudget: 3200000,
          matchBudget: 640000,
          currentBudget: 3240000,
          capitalBudget: 600000,
          fieldSites: ['大寮區社區據點', '林園區長照聯盟', '小港區衛生所'],
          sdgs: ['SDG3', 'SDG11', 'SDG17'],
          targetStudents: 420,
          targetCommunity: 850,
          expectedExecThreshold: 55
        },
        {
          id: 'USR-SPROUT-01',
          code: 'USR-115-S01',
          tier: 'SPROUT',
          name: '鳳山大寮青銀共學與智慧照護萌芽計畫',
          year: '115',
          department: '醫學與健康學院 / 資訊管理系',
          piName: '範例人員 副教授',
          coordinator: '範例人員',
          coordinatorEmail: 'user@example.com',
          fundingSource: '教育部 USR 萌芽補助款 ＋ 校內配合款',
          sproutLink: null,
          grantBudget: 1500000,
          matchBudget: 300000,
          currentBudget: 1650000,
          capitalBudget: 150000,
          fieldSites: ['鳳山區青銀共學基地', '大寮區日照中心'],
          sdgs: ['SDG3', 'SDG4', 'SDG10'],
          targetStudents: 240,
          targetCommunity: 450,
          expectedExecThreshold: 50
        },
        {
          id: 'USR-HUB-01',
          code: 'HUB-115-001',
          tier: 'HUB',
          name: '高屏溪流域環境監測與食農永續實踐計畫',
          year: '115',
          department: '環境與生命學院 / 環境工程與科學系',
          piName: '範例人員 教授',
          coordinator: '範例人員',
          coordinatorEmail: 'user@example.com',
          fundingSource: '高教深耕「面向2：善盡社會責任」',
          sproutLink: '面向2 善盡社會責任 → 分項2-1 校內 USR-HUB 種子培育',
          grantBudget: 350000,
          matchBudget: 0,
          currentBudget: 350000,
          capitalBudget: 0,
          fieldSites: ['大寮區農會', '高屏溪沿岸社區'],
          sdgs: ['SDG6', 'SDG12', 'SDG15'],
          targetStudents: 110,
          targetCommunity: 180,
          expectedExecThreshold: 50
        },
        {
          id: 'USR-HUB-02',
          code: 'HUB-115-002',
          tier: 'HUB',
          name: '社區婦幼健康促進與早期療育支持網絡',
          year: '115',
          department: '人文與管理學院 / 幼兒保育暨產業系',
          piName: '範例人員 副教授',
          coordinator: '範例人員',
          coordinatorEmail: 'user@example.com',
          fundingSource: '高教深耕「面向2：善盡社會責任」',
          sproutLink: '面向2 善盡社會責任 → 分項2-1 校內 USR-HUB 種子培育',
          grantBudget: 320000,
          matchBudget: 0,
          currentBudget: 320000,
          capitalBudget: 0,
          fieldSites: ['林園區親子館', '大寮公共托嬰中心'],
          sdgs: ['SDG3', 'SDG5', 'SDG10'],
          targetStudents: 95,
          targetCommunity: 200,
          expectedExecThreshold: 50
        },
        {
          id: 'USR-HUB-03',
          code: 'HUB-115-003',
          tier: 'HUB',
          name: '偏鄉長照數位素養與口腔保健巡迴服務',
          year: '115',
          department: '護理學院 / 口腔衛生學系',
          piName: '範例人員 助理教授',
          coordinator: '範例人員',
          coordinatorEmail: 'user@example.com',
          fundingSource: '高教深耕「面向2：善盡社會責任」',
          sproutLink: '面向2 善盡社會責任 → 分項2-1 校內 USR-HUB 種子培育',
          grantBudget: 280000,
          matchBudget: 0,
          currentBudget: 280000,
          capitalBudget: 0,
          fieldSites: ['美濃區衛生所', '六龜區長照站'],
          sdgs: ['SDG3', 'SDG4', 'SDG11'],
          targetStudents: 80,
          targetCommunity: 160,
          expectedExecThreshold: 50
        }
      ],
      tasks: [
        {
          id: 'TASK-001',
          projectId: 'USR-DEEP-01',
          wbsCode: '1-1',
          title: '大寮區高齡健康檢測與跨專業肌力促進工作坊（系列6場）',
          owner: '範例人員',
          ownerEmail: 'user@example.com',
          dueDate: formatDateOffset(-4),
          progress: 65,
          status: 'IN_PROGRESS',
          kpiTarget: '完成 6 場次社區檢測、服務長者 220 人次',
          deliverable: '場域健康資料庫、活動紀錄與問卷分析'
        },
        {
          id: 'TASK-002',
          projectId: 'USR-DEEP-01',
          wbsCode: '1-2',
          title: '林園高齡友善據點智慧量測設備建置（資本門採購）',
          owner: '範例人員',
          ownerEmail: 'user@example.com',
          dueDate: formatDateOffset(12),
          progress: 80,
          status: 'IN_PROGRESS',
          kpiTarget: '完成 3 處據點智慧血壓與體組成量測站建置',
          deliverable: '驗收單、財產清冊、據點操作手冊'
        },
        {
          id: 'TASK-003',
          projectId: 'USR-DEEP-01',
          wbsCode: '2-1',
          title: '台日高齡照護國際線上 SIG 交流論壇',
          owner: '範例人員',
          ownerEmail: 'user@example.com',
          dueDate: formatDateOffset(-25),
          progress: 100,
          status: 'COMPLETED',
          kpiTarget: '跨國產官學參與 150 人次、簽署 1 份合作備忘錄',
          deliverable: '論壇議程、國際交流報告、影音紀錄'
        },
        {
          id: 'TASK-004',
          projectId: 'USR-SPROUT-01',
          wbsCode: '1-1',
          title: '青銀共學 AI 智慧生活微學分課程與實作營',
          owner: '範例人員',
          ownerEmail: 'user@example.com',
          dueDate: formatDateOffset(5),
          progress: 45,
          status: 'IN_PROGRESS',
          kpiTarget: '培訓學生志工 60 人、服務社區長者 120 人次',
          deliverable: '教材手冊、學生實作成果影片'
        },
        {
          id: 'TASK-005',
          projectId: 'USR-SPROUT-01',
          wbsCode: '1-2',
          title: '鳳山日照中心認知輔助互動系統場域測試',
          owner: '範例人員',
          ownerEmail: 'user@example.com',
          dueDate: formatDateOffset(35),
          progress: 30,
          status: 'IN_PROGRESS',
          kpiTarget: '完成 2 處日照場域導入與滿意度評估 >= 88%',
          deliverable: '場域測試報告與修正紀錄'
        },
        {
          id: 'TASK-006',
          projectId: 'USR-HUB-01',
          wbsCode: 'H1-1',
          title: '高屏溪水質採樣與大寮紅豆食農教育體驗營',
          owner: '範例人員',
          ownerEmail: 'user@example.com',
          dueDate: formatDateOffset(-10),
          progress: 100,
          status: 'COMPLETED',
          kpiTarget: '完成 12 點水質檢驗、辦理 2 場社區食農工作坊',
          deliverable: '水質監測地圖、社區回饋報告'
        },
        {
          id: 'TASK-007',
          projectId: 'USR-HUB-02',
          wbsCode: 'H2-1',
          title: '林園親子早期療育篩檢宣導與教具製作坊',
          owner: '範例人員',
          ownerEmail: 'user@example.com',
          dueDate: formatDateOffset(6),
          progress: 50,
          status: 'IN_PROGRESS',
          kpiTarget: '親子參與 90 人次、產出早療居家教具 30 套',
          deliverable: '教具清冊、衛教手冊與回饋問卷'
        },
        {
          id: 'TASK-008',
          projectId: 'USR-HUB-03',
          wbsCode: 'H3-1',
          title: '美濃六龜偏鄉長者口腔保健巡迴義診與數位衛教',
          owner: '範例人員',
          ownerEmail: 'user@example.com',
          dueDate: formatDateOffset(-8),
          progress: 40,
          status: 'IN_PROGRESS',
          kpiTarget: '完成 4 場偏鄉巡迴服務、衛教長者 120 人次',
          deliverable: '口腔健檢統計表與巡迴成果冊'
        }
      ],
      activities: [
        {
          id: 'ACT-115-U001',
          mode: 'USR',
          projectId: 'USR-DEEP-01',
          taskId: 'TASK-003',
          title: '台日高齡照護國際 SIG 交流論壇暨場域參訪',
          category: 'EXHIBITION',
          department: '護理學院 / 高齡中心',
          applicant: '範例人員',
          applicantEmail: 'user@example.com',
          startDate: formatDateOffset(-35),
          endDate: formatDateOffset(-34),
          location: '輔英國際會議廳 ＋ 線上同步',
          expectedPeople: 160,
          fundingBucket: 'GRANT',
          expenseType: 'CURRENT',
          requestedBudget: 485000,
          approvalStatus: 'APPROVED',
          approvalStage: '終審核定完成',
          budgetItems: [
            { code: 'ITEM_01', name: '講座鐘點費 (校外專家)', customName: '', unitPrice: 2000, qty: 16, unit: '節', subtotal: 32000, note: '台日專家專題演講與座談' },
            { code: 'ITEM_03', name: '二代健保補充保費 (2.11%)', customName: '', unitPrice: 675, qty: 1, unit: '批', subtotal: 675, note: '32,000 × 2.11%' },
            { code: 'ITEM_15', name: '國際交流 / 移地實踐費', customName: '', unitPrice: 380000, qty: 1, unit: '式', subtotal: 380000, note: '同步口譯設備、日方學者接待與場地直播' },
            { code: 'ITEM_07', name: '膳食費 (午餐/便當/茶點)', customName: '', unitPrice: 120, qty: 160, unit: '份', subtotal: 19200, note: '與會人員午餐與茶點' },
            { code: 'ITEM_08', name: '印刷費 / 影印裝訂費', customName: '', unitPrice: 53125, qty: 1, unit: '批', subtotal: 53125, note: '中英日手冊、背板海報與議程' }
          ],
          reimbursement: {
            status: 'VERIFIED',
            actualAmount: 452000,
            returnedBalance: 33000,
            settledDate: formatDateOffset(-18),
            voucherNo: 'FY-VCH-1150412',
            note: '實際報到人數與印刷批價節省 33,000 元，結餘已自動回流深耕計畫可用餘額。'
          },
          outcome: {
            submitted: true,
            submittedDate: formatDateOffset(-24),
            actualStudents: 78,
            actualCommunity: 84,
            actualPartners: 14,
            satisfactionRate: 94.5,
            sdgs: ['SDG3', 'SDG11', 'SDG17'],
            photoCount: 42,
            qualitativeSummary: '成功邀集日本九州長照機構與高雄大寮、林園在地據點交流，建立 3 項失智預防共作教案並簽署合作備忘錄。'
          }
        },
        {
          id: 'ACT-115-U002',
          mode: 'USR',
          projectId: 'USR-DEEP-01',
          taskId: 'TASK-002',
          title: '林園高齡友善據點智慧量測設備建置案（資本門）',
          category: 'OTHER',
          department: '護理學院 / 高齡中心',
          applicant: '範例人員',
          applicantEmail: 'user@example.com',
          startDate: formatDateOffset(-22),
          endDate: formatDateOffset(-19),
          location: '林園區三處社區關懷據點',
          expectedPeople: 90,
          fundingBucket: 'GRANT',
          expenseType: 'CAPITAL',
          requestedBudget: 560000,
          approvalStatus: 'APPROVED',
          approvalStage: '終審核定完成',
          budgetItems: [
            { code: 'ITEM_14', name: '儀器與場域設備購置 (資本門)', customName: '', unitPrice: 180000, qty: 3, unit: '組', subtotal: 540000, note: '智慧生理量測整合機台 3 組（含雲端傳輸）' },
            { code: 'ITEM_09', name: '材料費 / 教學與場域耗材', customName: '', unitPrice: 20000, qty: 1, unit: '批', subtotal: 20000, note: '據點安裝配件與檢測試紙' }
          ],
          reimbursement: {
            status: 'VERIFIED',
            actualAmount: 548000,
            returnedBalance: 12000,
            settledDate: formatDateOffset(-6),
            voucherNo: 'FY-VCH-1150508',
            note: '公開議價節省 12,000 元回流資本門餘額。'
          },
          outcome: {
            submitted: true,
            submittedDate: formatDateOffset(-10),
            actualStudents: 25,
            actualCommunity: 112,
            actualPartners: 6,
            satisfactionRate: 92.0,
            sdgs: ['SDG3', 'SDG11'],
            photoCount: 28,
            qualitativeSummary: '完成林園 3 處據點智慧量測站佈建與志工訓練，首月即累計 112 位長者建檔追蹤血壓與肌少症風險。'
          }
        },
        {
          id: 'ACT-115-U003',
          mode: 'USR',
          projectId: 'USR-DEEP-01',
          taskId: 'TASK-001',
          title: '大寮社區長者防跌肌力實作與健康檢測營',
          category: 'WORKSHOP',
          department: '護理學院 / 高齡中心',
          applicant: '範例人員',
          applicantEmail: 'user@example.com',
          startDate: formatDateOffset(-17),
          endDate: formatDateOffset(-16),
          location: '大寮區昭明社區活動中心',
          expectedPeople: 120,
          fundingBucket: 'MATCH',
          expenseType: 'CURRENT',
          requestedBudget: 186000,
          approvalStatus: 'APPROVED',
          approvalStage: '終審核定完成',
          budgetItems: [
            { code: 'ITEM_01', name: '講座鐘點費 (校外專家)', customName: '', unitPrice: 2000, qty: 12, unit: '節', subtotal: 24000, note: '物理治療師與營養師現場指導' },
            { code: 'ITEM_03', name: '二代健保補充保費 (2.11%)', customName: '', unitPrice: 506, qty: 1, unit: '批', subtotal: 506, note: '24,000 × 2.11%' },
            { code: 'ITEM_09', name: '材料費 / 教學與場域耗材', customName: '', unitPrice: 120000, qty: 1, unit: '批', subtotal: 120000, note: '彈力帶、防滑健康教材與居家運動包 120 組' },
            { code: 'ITEM_07', name: '膳食費 (午餐/便當/茶點)', customName: '', unitPrice: 100, qty: 120, unit: '份', subtotal: 12000, note: '健康餐盒 120 份' },
            { code: 'ITEM_11', name: '場域活動保險費 (公共意外/旅平)', customName: '', unitPrice: 80, qty: 120, unit: '人', subtotal: 9600, note: '社區場域保險' },
            { code: 'ITEM_12', name: '場地使用費 / 設備租借 / 社區協作費', customName: '', unitPrice: 19894, qty: 1, unit: '場', subtotal: 19894, note: '社區場地協作與音響租借' }
          ],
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
            sdgs: ['SDG3', 'SDG11'],
            photoCount: 0,
            qualitativeSummary: ''
          }
        },
        {
          id: 'ACT-115-U004',
          mode: 'USR',
          projectId: 'USR-SPROUT-01',
          taskId: 'TASK-004',
          title: '鳳山青銀共學智慧手機防詐與健康 APP 工作坊',
          category: 'WORKSHOP',
          department: '資訊管理系',
          applicant: '範例人員',
          applicantEmail: 'user@example.com',
          startDate: formatDateOffset(-20),
          endDate: formatDateOffset(-19),
          location: '鳳山區五甲社區學習中心',
          expectedPeople: 85,
          fundingBucket: 'GRANT',
          expenseType: 'CURRENT',
          requestedBudget: 245000,
          approvalStatus: 'APPROVED',
          approvalStage: '終審核定完成',
          budgetItems: [
            { code: 'ITEM_01', name: '講座鐘點費 (校外專家)', customName: '', unitPrice: 2000, qty: 10, unit: '節', subtotal: 20000, note: '業界講師與資安顧問' },
            { code: 'ITEM_03', name: '二代健保補充保費 (2.11%)', customName: '', unitPrice: 422, qty: 1, unit: '批', subtotal: 422, note: '20,000 × 2.11%' },
            { code: 'ITEM_10', name: '工讀金 / 學生助理津貼', customName: '', unitPrice: 190, qty: 160, unit: '時', subtotal: 30400, note: '學生助教一對一陪伴長者實作' },
            { code: 'ITEM_09', name: '材料費 / 教學與場域耗材', customName: '', unitPrice: 175678, qty: 1, unit: '批', subtotal: 175678, note: '教學平板配件、放大字體圖解講義與實作套件' },
            { code: 'ITEM_07', name: '膳食費 (午餐/便當/茶點)', customName: '', unitPrice: 100, qty: 85, unit: '份', subtotal: 8500, note: '工作坊便當' },
            { code: 'ITEM_13', name: '業務雜支 (限非人事費 10% 內)', customName: '', unitPrice: 10000, qty: 1, unit: '批', subtotal: 10000, note: '文具茶水等雜支' }
          ],
          reimbursement: {
            status: 'VERIFIED',
            actualAmount: 231000,
            returnedBalance: 14000,
            settledDate: formatDateOffset(-7),
            voucherNo: 'FY-VCH-1150501',
            note: '實支 231,000 元，結餘 14,000 元回流萌芽計畫。'
          },
          outcome: {
            submitted: true,
            submittedDate: formatDateOffset(-11),
            actualStudents: 38,
            actualCommunity: 54,
            actualPartners: 4,
            satisfactionRate: 91.2,
            sdgs: ['SDG3', 'SDG4', 'SDG10'],
            photoCount: 31,
            qualitativeSummary: '資管系學生以一對二方式引導長者操作健康存摺與防詐辨識，長者數位焦慮顯著下降，課後問卷滿意度達 91.2%。'
          }
        },
        {
          id: 'ACT-115-U005',
          mode: 'USR',
          projectId: 'USR-HUB-01',
          taskId: 'TASK-006',
          title: '高屏溪水質公民科學採樣與大寮食農市集體驗',
          category: 'VISIT',
          department: '環境工程與科學系',
          applicant: '範例人員',
          applicantEmail: 'user@example.com',
          startDate: formatDateOffset(-18),
          endDate: formatDateOffset(-17),
          location: '大寮區溪寮農田與高屏溪流域',
          expectedPeople: 95,
          fundingBucket: 'SPROUT_DIM2',
          expenseType: 'CURRENT',
          requestedBudget: 168000,
          approvalStatus: 'APPROVED',
          approvalStage: '終審核定完成',
          budgetItems: [
            { code: 'ITEM_09', name: '材料費 / 教學與場域耗材', customName: '', unitPrice: 118000, qty: 1, unit: '批', subtotal: 118000, note: '快篩水質檢測試劑盒與食農實作材料' },
            { code: 'ITEM_05', name: '交通費 (差旅/專家/場域)', customName: '', unitPrice: 28000, qty: 1, unit: '批', subtotal: 28000, note: '場域接駁遊覽車' },
            { code: 'ITEM_11', name: '場域活動保險費 (公共意外/旅平)', customName: '', unitPrice: 80, qty: 95, unit: '人', subtotal: 7600, note: '師生與民眾場域平安險' },
            { code: 'ITEM_07', name: '膳食費 (午餐/便當/茶點)', customName: '', unitPrice: 120, qty: 95, unit: '份', subtotal: 11400, note: '在地紅豆風味餐盒' },
            { code: 'ITEM_08', name: '印刷費 / 影印裝訂費', customName: '', unitPrice: 3000, qty: 1, unit: '批', subtotal: 3000, note: '水質採樣學習手冊' }
          ],
          reimbursement: {
            status: 'VERIFIED',
            actualAmount: 162500,
            returnedBalance: 5500,
            settledDate: formatDateOffset(-4),
            voucherNo: 'FY-VCH-1150515',
            note: '由高教深耕面向2核銷結案，結餘 5,500 元回流 USR-HUB 計畫一。'
          },
          outcome: {
            submitted: true,
            submittedDate: formatDateOffset(-9),
            actualStudents: 46,
            actualCommunity: 58,
            actualPartners: 5,
            satisfactionRate: 95.0,
            sdgs: ['SDG6', 'SDG12', 'SDG15'],
            photoCount: 36,
            qualitativeSummary: '完成高屏溪 12 處流域水質採樣並繪製社區水環境地圖，結合大寮在地小農推廣減碳紅豆料理。'
          }
        },
        {
          id: 'ACT-115-U006',
          mode: 'USR',
          projectId: 'USR-HUB-02',
          taskId: 'TASK-007',
          title: '林園親子早期療育繪本共讀與手作教具工作坊',
          category: 'WORKSHOP',
          department: '幼兒保育暨產業系',
          applicant: '範例人員',
          applicantEmail: 'user@example.com',
          startDate: formatDateOffset(-11),
          endDate: formatDateOffset(-11),
          location: '林園區親子館',
          expectedPeople: 70,
          fundingBucket: 'SPROUT_DIM2',
          expenseType: 'CURRENT',
          requestedBudget: 124000,
          approvalStatus: 'APPROVED',
          approvalStage: '終審核定完成',
          budgetItems: [
            { code: 'ITEM_01', name: '講座鐘點費 (校外專家)', customName: '', unitPrice: 2000, qty: 6, unit: '節', subtotal: 12000, note: '職能治療師專題引導' },
            { code: 'ITEM_03', name: '二代健保補充保費 (2.11%)', customName: '', unitPrice: 253, qty: 1, unit: '批', subtotal: 253, note: '12,000 × 2.11%' },
            { code: 'ITEM_09', name: '材料費 / 教學與場域耗材', customName: '', unitPrice: 96747, qty: 1, unit: '批', subtotal: 96747, note: '早療感覺統合教具與繪本包 30 套' },
            { code: 'ITEM_07', name: '膳食費 (午餐/便當/茶點)', customName: '', unitPrice: 100, qty: 70, unit: '份', subtotal: 7000, note: '親子健康點心與便當' },
            { code: 'ITEM_08', name: '印刷費 / 影印裝訂費', customName: '', unitPrice: 8000, qty: 1, unit: '批', subtotal: 8000, note: '早療居家引導手冊' }
          ],
          reimbursement: {
            status: 'VERIFIED',
            actualAmount: 118500,
            returnedBalance: 5500,
            settledDate: formatDateOffset(-2),
            voucherNo: 'FY-VCH-1150518',
            note: '已核銷完成。'
          },
          outcome: {
            submitted: false,
            submittedDate: '',
            actualStudents: 0,
            actualCommunity: 0,
            actualPartners: 0,
            satisfactionRate: 0,
            sdgs: ['SDG3', 'SDG5', 'SDG10'],
            photoCount: 0,
            qualitativeSummary: ''
          }
        },
        {
          id: 'ACT-115-U007',
          mode: 'USR',
          projectId: 'USR-HUB-03',
          taskId: 'TASK-008',
          title: '美濃偏鄉長者口腔保健巡迴義診第一梯次',
          category: 'VISIT',
          department: '口腔衛生學系',
          applicant: '範例人員',
          applicantEmail: 'user@example.com',
          startDate: formatDateOffset(-23),
          endDate: formatDateOffset(-22),
          location: '美濃區中壇長照站',
          expectedPeople: 65,
          fundingBucket: 'SPROUT_DIM2',
          expenseType: 'CURRENT',
          requestedBudget: 76000,
          approvalStatus: 'APPROVED',
          approvalStage: '終審核定完成',
          budgetItems: [
            { code: 'ITEM_09', name: '材料費 / 教學與場域耗材', customName: '', unitPrice: 48000, qty: 1, unit: '批', subtotal: 48000, note: '長者口腔保健衛教包、牙間刷與假牙清潔組' },
            { code: 'ITEM_05', name: '交通費 (差旅/專家/場域)', customName: '', unitPrice: 15000, qty: 1, unit: '批', subtotal: 15000, note: '偏鄉巡迴租車費' },
            { code: 'ITEM_07', name: '膳食費 (午餐/便當/茶點)', customName: '', unitPrice: 100, qty: 65, unit: '份', subtotal: 6500, note: '志工與現場人員便當' },
            { code: 'ITEM_11', name: '場域活動保險費 (公共意外/旅平)', customName: '', unitPrice: 100, qty: 65, unit: '人', subtotal: 6500, note: '偏鄉出隊保險' }
          ],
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
            sdgs: ['SDG3', 'SDG4', 'SDG11'],
            photoCount: 0,
            qualitativeSummary: ''
          }
        }
      ],
      dismissedAlerts: []
    };
  }

  global.FYSeedData = {
    TIER_META,
    SDG_LIST,
    BUDGET_CATALOG,
    createInitialState,
    formatDateOffset
  };
})(window);
