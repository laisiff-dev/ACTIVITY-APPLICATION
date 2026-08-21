// 高教深耕計畫活動系統 線上申請模版邏輯控制

document.addEventListener('DOMContentLoaded', () => {
  initBudgetTableLogic();
  initScheduleTableLogic();
  initModalAndToast();
  recalculateBudgetTotal();
});

// --- 1. 經費表格與動態邏輯 ---
function initBudgetTableLogic() {
  const tbody = document.getElementById('budgetTbody');
  const btnAdd = document.getElementById('btnAddBudgetItem');
  const btnAutoInsurance = document.getElementById('btnAutoInsurance');
  const btnRecalc = document.getElementById('btnRecalcBudget');

  // 下拉與輸入欄位動態事件監聽
  tbody.addEventListener('change', (e) => {
    if (e.target.classList.contains('budget-select')) {
      handleItemSelectChange(e.target);
    }
    if (e.target.classList.contains('b-price') || e.target.classList.contains('b-qty')) {
      updateRowSubtotal(e.target.closest('tr'));
    }
  });

  tbody.addEventListener('input', (e) => {
    if (e.target.classList.contains('b-price') || e.target.classList.contains('b-qty')) {
      updateRowSubtotal(e.target.closest('tr'));
    }
  });

  // 刪除按鈕事件
  tbody.addEventListener('click', (e) => {
    const btnDel = e.target.closest('.btn-del-budget');
    if (btnDel) {
      const row = btnDel.closest('tr');
      if (tbody.querySelectorAll('tr').length > 1) {
        row.remove();
        reindexRows();
        recalculateBudgetTotal();
      } else {
        showToast('經費表格至少需保留一筆項目！', true);
      }
    }
  });

  // 新增經費項目
  btnAdd.addEventListener('click', () => {
    const newRow = document.createElement('tr');
    newRow.setAttribute('data-item-code', 'ITEM_01');
    newRow.innerHTML = `
      <td class="text-center row-idx">0</td>
      <td>
        <select class="form-control form-control-sm budget-select">
          <option value="ITEM_01" selected>講座鐘點費 (校外專家)</option>
          <option value="ITEM_02">講座鐘點費 (校內人員)</option>
          <option value="ITEM_03">二代健保補充保費 (2.11%)</option>
          <option value="ITEM_04">專家出席費 / 諮詢費</option>
          <option value="ITEM_05">交通費 (差旅/專家)</option>
          <option value="ITEM_07">膳食費 (午餐/便當)</option>
          <option value="ITEM_08">印刷費 / 影印裝訂費</option>
          <option value="ITEM_09">材料費 / 教學耗材費</option>
          <option value="ITEM_10">工讀金 / 學生助理津貼</option>
          <option value="ITEM_99">【其它（自訂項目）】</option>
        </select>
      </td>
      <td>
        <input type="text" class="form-control form-control-sm custom-name-input disabled-input" placeholder="(選「其它」時高亮必填)" disabled>
      </td>
      <td><input type="number" class="form-control form-control-sm b-price" value="1000"></td>
      <td><input type="number" class="form-control form-control-sm b-qty" value="1"></td>
      <td>
        <select class="form-control form-control-sm b-unit">
          <option value="節">節</option>
          <option value="時">時</option>
          <option value="人">人</option>
          <option value="批">批</option>
          <option value="份">份</option>
        </select>
      </td>
      <td class="text-right b-subtotal font-weight-bold">1,000</td>
      <td><input type="text" class="form-control form-control-sm b-note" value="請填寫用途說明"></td>
      <td class="text-center">
        <button class="btn-icon btn-danger btn-del-budget"><i class="fa-solid fa-trash"></i></button>
      </td>
    `;
    tbody.appendChild(newRow);
    reindexRows();
    recalculateBudgetTotal();
  });

  // 一鍵自動帶入補充保費 (2.11%)
  btnAutoInsurance.addEventListener('click', () => {
    let personalTotal = 0;
    const rows = tbody.querySelectorAll('tr');

    rows.forEach(row => {
      const code = row.querySelector('.budget-select').value;
      // 個人所得類：外聘鐘點費 (ITEM_01)、專家出席費 (ITEM_04)、工讀金 (ITEM_10)
      if (['ITEM_01', 'ITEM_04', 'ITEM_10'].includes(code)) {
        const price = parseFloat(row.querySelector('.b-price').value) || 0;
        const qty = parseFloat(row.querySelector('.b-qty').value) || 0;
        personalTotal += (price * qty);
      }
    });

    if (personalTotal === 0) {
      showToast('未偵測到外聘鐘點費或個人勞務所得項目，預設補充保費為 0 元。', true);
      return;
    }

    const insuranceAmount = Math.round(personalTotal * 0.0211);

    // 檢查表格中是否已存在 ITEM_03
    let insuranceRow = Array.from(rows).find(r => r.querySelector('.budget-select').value === 'ITEM_03');
    if (insuranceRow) {
      insuranceRow.querySelector('.b-price').value = insuranceAmount;
      insuranceRow.querySelector('.b-qty').value = 1;
      insuranceRow.querySelector('.b-note').value = `依個人勞務所得 $${personalTotal.toLocaleString()} × 2.11% 一鍵試算`;
      updateRowSubtotal(insuranceRow);
    } else {
      // 自動新增補充保費列
      const newRow = document.createElement('tr');
      newRow.setAttribute('data-item-code', 'ITEM_03');
      newRow.innerHTML = `
        <td class="text-center row-idx">0</td>
        <td>
          <select class="form-control form-control-sm budget-select">
            <option value="ITEM_03" selected>二代健保補充保費 (2.11%)</option>
          </select>
        </td>
        <td>
          <input type="text" class="form-control form-control-sm custom-name-input disabled-input" placeholder="(選「其它」時高亮必填)" disabled>
        </td>
        <td><input type="number" class="form-control form-control-sm b-price" value="${insuranceAmount}"></td>
        <td><input type="number" class="form-control form-control-sm b-qty" value="1"></td>
        <td><input type="text" class="form-control form-control-sm b-unit-text" value="批" readonly></td>
        <td class="text-right b-subtotal font-weight-bold">${insuranceAmount.toLocaleString()}</td>
        <td><input type="text" class="form-control form-control-sm b-note" value="依個人勞務所得 $${personalTotal.toLocaleString()} × 2.11% 系統一鍵自動帶入"></td>
        <td class="text-center">
          <button class="btn-icon btn-danger btn-del-budget"><i class="fa-solid fa-trash"></i></button>
        </td>
      `;
      tbody.appendChild(newRow);
      reindexRows();
    }
    recalculateBudgetTotal();
    showToast(`⚡ 已成功自動帶入二代健保補充保費 $${insuranceAmount} 元 (基數 $${personalTotal.toLocaleString()} × 2.11%)`);
  });

  btnRecalc.addEventListener('click', () => {
    recalculateBudgetTotal();
    showToast('已重新計算經費總額與國字大寫轉換！');
  });
}

// 經費下拉切換動態邏輯（包含選「其它」的動態高亮機制）
function handleItemSelectChange(selectElem) {
  const row = selectElem.closest('tr');
  const customInput = row.querySelector('.custom-name-input');
  const selectedCode = selectElem.value;
  const priceInput = row.querySelector('.b-price');

  row.setAttribute('data-item-code', selectedCode);

  if (selectedCode === 'ITEM_99') {
    // 選取「其它（自訂項目）」
    row.classList.add('highlight-row');
    customInput.disabled = false;
    customInput.classList.remove('disabled-input');
    customInput.classList.add('custom-active');
    customInput.focus();
    row.querySelector('.b-note').placeholder = '請務必詳述支出必要性、單價估算基準及與計畫指標之關聯';
    showToast('💡 已切換至「其它（自訂項目）」，請於高亮欄位填寫自訂名稱與用途說明。');
  } else {
    // 選取標準下拉
    row.classList.remove('highlight-row');
    customInput.disabled = true;
    customInput.classList.add('disabled-input');
    customInput.classList.remove('custom-active');
    customInput.value = '';

    // 防呆單價建議
    if (selectedCode === 'ITEM_01') priceInput.value = 2000;
    else if (selectedCode === 'ITEM_02') priceInput.value = 1000;
    else if (selectedCode === 'ITEM_07') priceInput.value = 100;
  }
  updateRowSubtotal(row);
}

// 更新單列小計
function updateRowSubtotal(row) {
  const price = parseFloat(row.querySelector('.b-price').value) || 0;
  const qty = parseFloat(row.querySelector('.b-qty').value) || 0;
  const subtotal = price * qty;

  const subtotalTd = row.querySelector('.b-subtotal');
  subtotalTd.textContent = subtotal.toLocaleString();
  recalculateBudgetTotal();
}

// 重新排列項次號碼
function reindexRows() {
  const rows = document.querySelectorAll('#budgetTbody tr');
  rows.forEach((row, index) => {
    row.querySelector('.row-idx').textContent = index + 1;
  });
}

// 彙整經費總額與轉換中文大寫
function recalculateBudgetTotal() {
  let total = 0;
  const rows = document.querySelectorAll('#budgetTbody tr');

  rows.forEach(row => {
    const price = parseFloat(row.querySelector('.b-price').value) || 0;
    const qty = parseFloat(row.querySelector('.b-qty').value) || 0;
    total += (price * qty);
  });

  document.getElementById('valTotalNumber').textContent = total.toLocaleString();
  const chineseCap = numberToChineseUpper(total);
  document.getElementById('lblChineseCapital').textContent = chineseCap;
}

// 金額轉中文大寫演算法
function numberToChineseUpper(n) {
  if (n === 0) return '零元整';
  const digits = ['零', '壹', '貳', '參', '肆', '伍', '陸', '柒', '捌', '玖'];
  const units = ['', '拾', '佰', '仟'];
  const bigUnits = ['', '萬', '億'];

  let str = '';
  let numStr = n.toString();
  let len = numStr.length;

  for (let i = 0; i < len; i++) {
    let digit = parseInt(numStr[i]);
    let pos = len - 1 - i;
    let unitIdx = pos % 4;
    let bigUnitIdx = Math.floor(pos / 4);

    if (digit !== 0) {
      str += digits[digit] + units[unitIdx];
    } else {
      if (str.length > 0 && !str.endsWith('零') && unitIdx !== 0) {
        str += '零';
      }
    }

    if (unitIdx === 0 && bigUnitIdx > 0) {
      if (str.endsWith('零')) str = str.slice(0, -1);
      str += bigUnits[bigUnitIdx];
    }
  }

  if (str.endsWith('零')) str = str.slice(0, -1);
  return str + '元整';
}

// --- 2. 活動議程動態表格邏輯 ---
function initScheduleTableLogic() {
  const table = document.getElementById('scheduleTable');
  const btnAdd = document.getElementById('btnAddSchedule');

  btnAdd.addEventListener('click', () => {
    const tbody = table.querySelector('tbody');
    const rowCount = tbody.querySelectorAll('tr').length + 1;
    const newTr = document.createElement('tr');

    newTr.innerHTML = `
      <td class="text-center">${rowCount}</td>
      <td><input type="date" class="form-control form-control-sm" value="2026-05-29"></td>
      <td class="text-center weekday-cell">週五</td>
      <td><input type="text" class="form-control form-control-sm" value="14:00~16:00"></td>
      <td><input type="number" class="form-control form-control-sm schedule-hours" value="2.0" step="0.5"></td>
      <td><input type="text" class="form-control form-control-sm" value="請輸入研習主題"></td>
      <td><input type="text" class="form-control form-control-sm" value="講師姓名"></td>
      <td>
        <select class="form-control form-control-sm">
          <option value="INSIDE">校內</option>
          <option value="OUTSIDE">校外</option>
        </select>
      </td>
      <td><input type="text" class="form-control form-control-sm" value="B313教室"></td>
      <td class="text-center">
        <button class="btn-icon btn-danger btn-del-row"><i class="fa-solid fa-trash"></i></button>
      </td>
    `;
    tbody.appendChild(newTr);
    showToast('已新增一筆活動場次/議程。');
  });

  table.addEventListener('click', (e) => {
    const btnDel = e.target.closest('.btn-del-row');
    if (btnDel) {
      const tr = btnDel.closest('tr');
      const tbody = table.querySelector('tbody');
      if (tbody.querySelectorAll('tr').length > 1) {
        tr.remove();
        // Re-index
        tbody.querySelectorAll('tr').forEach((r, idx) => {
          r.querySelector('td').textContent = idx + 1;
        });
      } else {
        showToast('活動議程至少需保留一場次！', true);
      }
    }
  });
}

// --- 3. 預覽 Modal 與 Toast 提示 ---
function initModalAndToast() {
  const btnPreview = document.getElementById('btnPreview');
  const btnSubmit = document.getElementById('btnSubmit');
  const btnDraft = document.getElementById('btnDraft');
  const modal = document.getElementById('modalPreview');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const btnPrintModal = document.getElementById('btnPrintModal');
  const btnConfirmSubmitModal = document.getElementById('btnConfirmSubmitModal');

  // 暫存草稿
  btnDraft.addEventListener('click', () => {
    document.getElementById('draftBadge').innerHTML = '<i class="fa-solid fa-check"></i> 草稿：已暫存 (DRAFT-115-0519)';
    document.getElementById('draftBadge').style.color = '#34d399';
    document.getElementById('draftBadge').style.borderColor = 'rgba(52, 211, 153, 0.4)';
    showToast('💾 系統已成功暫存當前草稿！發送流水號：DRAFT-115-0519');
  });

  // 預覽計畫書
  btnPreview.addEventListener('click', () => {
    generatePreviewContent();
    modal.classList.add('active');
  });

  btnCloseModal.addEventListener('click', () => {
    modal.classList.remove('active');
  });

  btnPrintModal.addEventListener('click', () => {
    window.print();
  });

  btnSubmit.addEventListener('click', () => {
    // 檢查防呆：是否有「其它」欄位未填
    const emptyCustomInput = Array.from(document.querySelectorAll('.custom-active')).find(i => !i.value.trim());
    if (emptyCustomInput) {
      showToast('⚠️ 經費項目包含「其它（自訂項目）」，請輸入自訂項目名稱！', true);
      emptyCustomInput.focus();
      return;
    }

    generatePreviewContent();
    modal.classList.add('active');
  });

  btnConfirmSubmitModal.addEventListener('click', () => {
    modal.classList.remove('active');
    showToast('🚀 正式送出審查成功！系統案號：ACT-115-0088，已發送線上會簽通知至單位主管。');
  });
}

// 動態產生計畫書套印檔
function generatePreviewContent() {
  const actTitle = document.getElementById('actTitle').value;
  const applicant = document.getElementById('applicantName').value;
  const dept = document.getElementById('organizerDept').options[document.getElementById('organizerDept').selectedIndex].text;
  const totalAmount = document.getElementById('valTotalNumber').textContent;
  const chineseCap = document.getElementById('lblChineseCapital').textContent;

  let budgetRowsHtml = '';
  document.querySelectorAll('#budgetTbody tr').forEach((row, idx) => {
    const code = row.querySelector('.budget-select').value;
    let name = row.querySelector('.budget-select').options[row.querySelector('.budget-select').selectedIndex].text;
    if (code === 'ITEM_99') {
      name = `【其它】` + (row.querySelector('.custom-name-input').value || '未填寫');
    }
    const price = row.querySelector('.b-price').value;
    const qty = row.querySelector('.b-qty').value;
    const subtotal = row.querySelector('.b-subtotal').textContent;
    const note = row.querySelector('.b-note').value;

    budgetRowsHtml += `
      <tr>
        <td style="text-align:center; border:1px solid #ccc; padding:6px;">${idx + 1}</td>
        <td style="border:1px solid #ccc; padding:6px;">${name}</td>
        <td style="text-align:right; border:1px solid #ccc; padding:6px;">$${price}</td>
        <td style="text-align:center; border:1px solid #ccc; padding:6px;">${qty}</td>
        <td style="text-align:right; border:1px solid #ccc; padding:6px;">$${subtotal}</td>
        <td style="border:1px solid #ccc; padding:6px; font-size:12px;">${note}</td>
      </tr>
    `;
  });

  const previewBody = document.getElementById('modalPreviewBody');
  previewBody.innerHTML = `
    <div style="font-family:'Noto Sans TC', sans-serif; line-height:1.8;">
      <h2 style="text-align:center; margin-bottom:4px; color:#1e293b;">教育部高等教育深耕計畫 活動申請計畫書</h2>
      <p style="text-align:center; color:#64748b; font-size:14px; margin-bottom:20px;">校內線上管理系統標準套印格式</p>
      
      <table style="width:100%; border-collapse:collapse; margin-bottom:20px; font-size:14px;">
        <tr>
          <td style="background:#f1f5f9; padding:8px; border:1px solid #ccc; font-weight:bold; width:15%;">活動主題</td>
          <td style="padding:8px; border:1px solid #ccc;" colspan="3">${actTitle}</td>
        </tr>
        <tr>
          <td style="background:#f1f5f9; padding:8px; border:1px solid #ccc; font-weight:bold;">主辦單位</td>
          <td style="padding:8px; border:1px solid #ccc; width:35%;">${dept}</td>
          <td style="background:#f1f5f9; padding:8px; border:1px solid #ccc; font-weight:bold; width:15%;">申請窗口</td>
          <td style="padding:8px; border:1px solid #ccc;">${applicant}</td>
        </tr>
        <tr>
          <td style="background:#f1f5f9; padding:8px; border:1px solid #ccc; font-weight:bold;">歸屬計畫</td>
          <td style="padding:8px; border:1px solid #ccc;" colspan="3">子計畫1：教師教學革新 產業實務增能 ➔ 1-1.1.A：提供教師創新教學研習活動</td>
        </tr>
      </table>

      <h4 style="margin-bottom:8px; color:#2563eb;">經費預算編列明細表</h4>
      <table style="width:100%; border-collapse:collapse; margin-bottom:12px; font-size:13px;">
        <thead>
          <tr style="background:#e2e8f0;">
            <th style="border:1px solid #ccc; padding:6px; width:40px;">項次</th>
            <th style="border:1px solid #ccc; padding:6px;">經費項目</th>
            <th style="border:1px solid #ccc; padding:6px; width:90px;">單價</th>
            <th style="border:1px solid #ccc; padding:6px; width:50px;">數量</th>
            <th style="border:1px solid #ccc; padding:6px; width:90px;">小計</th>
            <th style="border:1px solid #ccc; padding:6px;">說明與依據</th>
          </tr>
        </thead>
        <tbody>
          ${budgetRowsHtml}
        </tbody>
      </table>

      <div style="background:#fef3c7; border:1px solid #fde047; padding:12px; border-radius:6px; text-align:right; font-weight:bold; font-size:15px; color:#92400e;">
        合計申請金額：新臺幣 $${totalAmount} 元整 （大寫：${chineseCap}）
      </div>
    </div>
  `;
}

// Toast 提示訊息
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
  setTimeout(() => {
    toast.classList.remove('show');
  }, 4000);
}
