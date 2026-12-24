// 輔英科技大學 高教深耕 × USR 共用主計經費規則與防呆引擎 (BudgetEngine)
(function (global) {
  'use strict';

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

  function getCatalogMap() {
    const map = {};
    (global.FYSeedData.BUDGET_CATALOG || []).forEach(item => {
      map[item.code] = item;
    });
    return map;
  }

  function calculatePersonalIncomeBase(items) {
    const catalog = getCatalogMap();
    return items.reduce((sum, item) => {
      const def = catalog[item.code];
      if (def && def.personalIncome) {
        return sum + (Number(item.unitPrice) || 0) * (Number(item.qty) || 0);
      }
      return sum;
    }, 0);
  }

  function calculateSupplementInsurance(items) {
    const base = calculatePersonalIncomeBase(items);
    return {
      base,
      amount: Math.round(base * 0.0211)
    };
  }

  function validateBudgetItems(items, context = {}) {
    const catalog = getCatalogMap();
    const errors = [];
    const warnings = [];
    let total = 0;
    let miscTotal = 0;
    let personnelTotal = 0;
    let mealQtyTotal = 0;

    items.forEach((item, idx) => {
      const rowNo = idx + 1;
      const def = catalog[item.code] || {};
      const price = Number(item.unitPrice) || 0;
      const qty = Number(item.qty) || 0;
      const sub = price * qty;
      total += sub;

      if (item.code === 'ITEM_99' && (!item.customName || !item.customName.trim())) {
        errors.push(`第 ${rowNo} 項選擇「其它（自訂項目）」，請務必填寫自訂項目名稱！`);
      }
      if (item.code === 'ITEM_01' && price > 2000) {
        warnings.push(`第 ${rowNo} 項校外專家鐘點費單價 ${price.toLocaleString()} 元，超過標準上限 2,000 元/時，送審須檢附專案簽呈。`);
      }
      if (item.code === 'ITEM_04' && price > 2500) {
        warnings.push(`第 ${rowNo} 項專家出席費單價 ${price.toLocaleString()} 元，超過行政院標準上限 2,500 元/場。`);
      }
      if (item.code === 'ITEM_10' && price < 190) {
        errors.push(`第 ${rowNo} 項工讀金時薪 ${price} 元低於法定基本時薪 190 元，依勞基法不得送審！`);
      }
      if (item.code === 'ITEM_07') {
        mealQtyTotal += qty;
        if (price > 140) {
          warnings.push(`第 ${rowNo} 項膳食費單價 ${price} 元高於建議上限 140 元/份，請於備註說明。`);
        }
      }

      if (def.isMisc) miscTotal += sub;
      if (['ITEM_01', 'ITEM_02', 'ITEM_03', 'ITEM_04', 'ITEM_10'].includes(item.code)) {
        personnelTotal += sub;
      }
    });

    // 雜支比例防呆（非人事費之 10% 上限）
    const nonPersonnel = Math.max(0, total - personnelTotal - miscTotal);
    const miscLimit = Math.round(nonPersonnel * 0.1);
    const miscRatio = nonPersonnel > 0 ? Math.round((miscTotal / nonPersonnel) * 1000) / 10 : 0;
    if (miscTotal > 0 && miscTotal > miscLimit) {
      warnings.push(`業務雜支共 ${miscTotal.toLocaleString()} 元，已超過扣除人事費後業務費之 10% 上限（建議上限 ${miscLimit.toLocaleString()} 元）。`);
    }

    // 膳食份數與預估人次比對
    const expectedPeople = Number(context.expectedPeople) || 0;
    if (expectedPeople > 0 && mealQtyTotal > expectedPeople) {
      warnings.push(`膳食總份數（${mealQtyTotal} 份）高於預估參與總人次（${expectedPeople} 人次），請確認是否為多場次累計或調整數量。`);
    }

    // USR 計畫可用餘額檢查
    if (typeof context.projectRemaining === 'number' && total > context.projectRemaining) {
      errors.push(`本次申請金額 ${total.toLocaleString()} 元，已超過該計畫目前可用餘額（${context.projectRemaining.toLocaleString()} 元）！請先核銷結餘或調整預算。`);
    }

    const ins = calculateSupplementInsurance(items);
    const hasInsuranceRow = items.some(i => i.code === 'ITEM_03');
    if (ins.base > 0 && !hasInsuranceRow) {
      warnings.push(`偵測到個人勞務所得共 ${ins.base.toLocaleString()} 元，建議點擊「一鍵自動帶入補充保費 (2.11%)」約 ${ins.amount.toLocaleString()} 元。`);
    }

    return {
      errors,
      warnings,
      total,
      chineseUpper: numberToChineseUpper(total),
      miscTotal,
      miscLimit,
      miscRatio,
      insuranceRecommended: ins
    };
  }

  global.FYBudgetEngine = {
    numberToChineseUpper,
    calculatePersonalIncomeBase,
    calculateSupplementInsurance,
    validateBudgetItems
  };
})(window);
