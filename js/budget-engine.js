// 整合管考平台 V2.0 — 經費規則與防呆引擎（年度參數取自 FYSeedData，不在此寫死）
(function (global) {
  'use strict';
  const S = global.FYSeedData;
  const money = n => Number(n || 0).toLocaleString();

  function numberToChineseUpper(n) {
    const num = Math.round(Number(n) || 0);
    if (num === 0) return '零元整';
    const digits = ['零', '壹', '貳', '參', '肆', '伍', '陸', '柒', '捌', '玖'];
    const units = ['', '拾', '佰', '仟'];
    const bigUnits = ['', '萬', '億'];

    const numStr = String(num);
    const len = numStr.length;
    let result = '';
    let zeroFlag = false;

    for (let i = 0; i < len; i++) {
      const digit = parseInt(numStr[i], 10);
      const pos = len - 1 - i;
      const unitIdx = pos % 4;
      const bigUnitIdx = Math.floor(pos / 4);

      if (digit === 0) {
        zeroFlag = true;
      } else {
        if (zeroFlag) {
          result += '零';
          zeroFlag = false;
        }
        result += digits[digit] + units[unitIdx];
      }

      if (unitIdx === 0 && bigUnitIdx > 0) {
        const groupStart = Math.max(0, i - 3);
        const groupVal = parseInt(numStr.slice(groupStart, i + 1), 10);
        if (groupVal > 0) {
          result += bigUnits[bigUnitIdx];
        }
        zeroFlag = false;
      }
    }

    return result + '元整';
  }

  const catalog = {};
  S.BUDGET_CATALOG.forEach(i => { catalog[i.code] = i; });
  const subtotal = i => (Number(i.price) || 0) * (Number(i.qty) || 0);

  function defaultPrice(code, year) {
    const d = catalog[code];
    return !d ? 0 : d.price === 'WAGE' ? S.yearParams(year).hourlyWage : d.price;
  }

  // 補充保費（學校負擔部分）＝個人勞務所得合計 × 2.11%
  function calculateSupplementInsurance(items) {
    const base = items.reduce((s, i) => s + (catalog[i.code] && catalog[i.code].nhi ? subtotal(i) : 0), 0);
    return { base, amount: Math.round(base * S.RULES.nhiRate) };
  }

  /** 回傳 errors（不得送審）、warnings（可送審但須說明）與合計 */
  function validateBudgetItems(items, ctx) {
    ctx = ctx || {};
    const errors = [], warnings = [], R = S.RULES, yp = S.yearParams(ctx.year);
    let total = 0, misc = 0, personnel = 0, meals = 0, capital = 0, engineering = 0;
    if (!items.length) errors.push('請至少編列一項經費。');

    items.forEach((it, idx) => {
      const n = `第 ${idx + 1} 項`, d = catalog[it.code], price = Number(it.price) || 0, qty = Number(it.qty) || 0, sub = price * qty;
      if (!d) { errors.push(`${n}未選擇經費項目。`); return; }
      total += sub;
      if (price < 0 || qty < 0) errors.push(`${n}單價與數量不得為負數。`);
      else if (sub <= 0) errors.push(`${n}「${d.name}」金額為 0，請填寫單價與數量。`);
      if (!Number.isInteger(sub)) errors.push(`${n}小計須為整數元。`);
      if (d.custom && !(it.customName || '').trim()) errors.push(`${n}為自訂項目，請填寫項目名稱。`);
      if (d.custom && !(it.note || '').trim()) errors.push(`${n}為自訂項目，請說明計算依據。`);
      if (it.code === 'ITEM_10' && price < yp.hourlyWage) errors.push(`${n}工讀時薪 ${price} 元低於 ${ctx.year} 年基本工資時薪 ${yp.hourlyWage} 元。`);
      if (d.max && price > d.max) warnings.push(`${n}「${d.name}」單價 ${money(price)} 元，超過參考上限 ${money(d.max)} 元，請檢附簽呈或說明。`);
      if (d.nhi === 'PRO' && sub >= R.nhiProfessionalThreshold) warnings.push(`${n}若為單次給付同一人且達 ${money(R.nhiProfessionalThreshold)} 元，須另代扣受領人補充保費（個人負擔，不計入本表）。`);
      if (d.nhi === 'WAGE' && sub >= yp.monthlyWage) warnings.push(`${n}若為單次給付同一人且達基本工資 ${money(yp.monthlyWage)} 元，須另代扣受領人補充保費（個人負擔，不計入本表）。`);
      if (d.misc) misc += sub;
      if (d.personnel) personnel += sub;
      if (d.capital) capital += sub;
      if (d.engineering) engineering += sub;
      if (it.code === 'ITEM_07') meals += qty;
      if (ctx.program === 'ZF' && it.code === 'ITEM_02') warnings.push(`${n}：整發經常門不得支用校內人員出席費、工作費、審查費等酬勞，請確認本項性質。`);
      if (d.engineering && ctx.program !== 'ZF') errors.push(`${n}工程修繕僅適用整發資本門。`);
    });

    const miscLimit = Math.round(Math.max(0, total - personnel - misc) * R.miscRatio);
    if (misc > miscLimit) warnings.push(`雜支 ${money(misc)} 元，超過扣除人事費後業務費的 10%（${money(miscLimit)} 元）。`);
    if (ctx.expectedPeople > 0 && meals > ctx.expectedPeople) warnings.push(`膳食 ${meals} 份高於預估參與 ${ctx.expectedPeople} 人次，請確認。`);
    if (ctx.expenseType === 'CAPITAL' && capital !== total) errors.push('資本門申請只能編列資本門項目，請將其他項目分開申請。');
    if (ctx.expenseType === 'CURRENT' && capital > 0) errors.push('經常門申請不得編列資本門項目，請改列資本門或分開申請。');
    if (engineering > 0) warnings.push('工程經費須事前報教育部核定，且不得超過總獎勵補助經費 10%。');
    if (ctx.engineeringRoom !== undefined && engineering > ctx.engineeringRoom) errors.push(`工程經費超過 10% 上限，尚可編列 ${money(Math.max(0, ctx.engineeringRoom))} 元。`);
    if (ctx.available === null) warnings.push('此計畫的核定金額待確認，無法檢核餘額；補登金額前，會計室無法核可。');
    else if (ctx.available !== undefined && total > ctx.available) errors.push(`申請 ${money(total)} 元，超過可用餘額 ${money(ctx.available)} 元。`);

    const ins = calculateSupplementInsurance(items);
    const listed = items.filter(i => i.code === 'ITEM_03').reduce((s, i) => s + subtotal(i), 0);
    if (ins.base > 0 && listed !== ins.amount) warnings.push(`個人勞務所得 ${money(ins.base)} 元，補充保費應為 ${money(ins.amount)} 元，目前編列 ${money(listed)} 元。`);

    return { errors, warnings, total, chineseUpper: numberToChineseUpper(total), misc, miscLimit, insurance: ins };
  }

  /** 整件申請檢核：必填欄位、附件、經費 */
  function validateActivity(a) {
    const store = global.FYStore, p = store.getProjectById(a.projectId);
    if (!p) return { errors: ['請選擇計畫。'], warnings: [], total: 0, chineseUpper: '零元整', insurance: { base: 0, amount: 0 } };
    const errors = [];
    const need = (v, label) => { if (!String(v || '').trim()) errors.push(`請填寫${label}。`); };
    need(a.applicant, '申請人'); need(a.title, '活動名稱'); need(a.purpose, '目的與內容'); need(a.startDate, '開始日期'); need(a.endDate, '結束日期');
    if (a.startDate && a.endDate && a.endDate < a.startDate) errors.push('結束日期不得早於開始日期。');
    const y = String(Number(p.year) + 1911);
    if ((a.startDate && !a.startDate.startsWith(y)) || (a.endDate && !a.endDate.startsWith(y))) errors.push(`活動日期須在 ${p.year} 年度內。`);
    const purchase = S.PURCHASE_CATEGORIES.includes(a.category);
    const att = a.attachments || {};
    if (!purchase && !(Number(a.expectedPeople) > 0)) errors.push('請填寫預估參與人次。');
    if (!purchase && !att.agenda) errors.push('請附活動議程表。');
    if ((a.schedules || []).some(s => s.speakerType === '校外') && !att.speaker) errors.push('有校外講者，請附講者資歷說明。');
    if ((a.items || []).some(i => ['ITEM_14', 'ITEM_17', 'ITEM_99'].includes(i.code)) && !att.quote) errors.push('含設備、工程或自訂項目，請附估價單。');
    const ctx = { year: p.year, program: p.program, expenseType: a.expenseType, expectedPeople: Number(a.expectedPeople) || 0, available: store.getAvailable(a.projectId, a.bucket, a.expenseType) };
    if (p.program === 'ZF') { const z = store.getZfRatio(p.year); if (z.known) ctx.engineeringRoom = Math.floor(z.total * S.RULES.zfEngineeringMax) - z.engineering; }
    const v = validateBudgetItems(a.items || [], ctx);
    return { ...v, errors: [...errors, ...v.errors] };
  }

  /** 計畫層級規則：USR 配合款與人事費比例 */
  function checkProject(p) {
    const out = [], R = S.RULES;
    if (p.program === 'USR' && p.type !== 'SEED' && p.grant !== null && (p.match || 0) < p.grant * R.usrMatchRatio) out.push(`學校配合款低於核定補助 10%（至少 ${money(p.grant * R.usrMatchRatio)} 元）。`);
    const cap = R.usrPersonnelRatio[p.type];
    if (cap && p.personnel && p.personnel > p.grant * cap) out.push(`人事費超過補助款 ${cap * 100}%（以 ${money(p.grant * cap)} 元為原則）。`);
    return out;
  }

  global.FYBudgetEngine = { numberToChineseUpper, defaultPrice, calculateSupplementInsurance, validateBudgetItems, validateActivity, checkProject, catalog };
})(window);
