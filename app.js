/**
 * VektorBiz VN v2.0 — Client Engine
 * B2B Tax Lookup, VietQR A4 Quote Studio, B2B Legal Service Contract & Acceptance Minutes Studio,
 * Batch Tax Lookup & CSV Export, Personal VietQR Standee, Checksummed Pro License Verification.
 */

const PARTY_B_STORAGE_KEY = 'vektorbiz_party_b_profile_v2';
const PRO_KEY_STORAGE_KEY = 'vektorbiz_pro_key_v2';
const INTAKE_BIZ_RECEIPT_ENDPOINT = 'https://api.ecosy.pro/v1/intake/biz-receipt';

const state = {
  isPro: false,
  currentTab: 'tax',
  currentPlan: 'month',
  currentPlanAmount: 49000,
  orderCode: 'VBZ' + Math.floor(1000 + Math.random() * 9000),
  lastReceiptTicketId: '',
  submittingReceipt: false,
  contractMode: 'service',
  contractQrModeManuallySet: false,
  banksList: [],
  cachedTaxData: null,
  batchResults: []
};

const DEFAULT_BANKS = [
  { code: 'MB', name: 'MBBank - Ngân hàng Quân Đội' },
  { code: 'VCB', name: 'Vietcombank - Ngân hàng Ngoại thương VN' },
  { code: 'CTG', name: 'VietinBank - Ngân hàng Công thương VN' },
  { code: 'TCB', name: 'Techcombank - Ngân hàng Kỹ thương VN' },
  { code: 'BIDV', name: 'BIDV - Ngân hàng Đầu tư và Phát triển VN' },
  { code: 'ACB', name: 'ACB - Ngân hàng Á Châu' },
  { code: 'VPB', name: 'VPBank - Ngân hàng Việt Nam Thịnh Vượng' },
  { code: 'TPB', name: 'TPBank - Ngân hàng Tiên Phong' },
  { code: 'STB', name: 'Sacombank - Ngân hàng Sài Gòn Thương Tín' },
  { code: 'HDB', name: 'HDBank - Ngân hàng Phát triển TP.HCM' },
  { code: 'OCB', name: 'OCB - Ngân hàng Phương Đông' },
  { code: 'VBA', name: 'Agribank - Ngân hàng Nông nghiệp & PTNT' },
  { code: 'MSB', name: 'MSB - Ngân hàng Hàng Hải' },
  { code: 'VIB', name: 'VIB - Ngân hàng Quốc tế' },
  { code: 'SHB', name: 'SHB - Ngân hàng Sài Gòn - Hà Nội' },
  { code: 'LPB', name: 'LPBank - Ngân hàng Lộc Phát VN' },
  { code: 'SEAB', name: 'SeABank - Ngân hàng Đông Nam Á' },
  { code: 'VAB', name: 'VietABank - Ngân hàng Việt Á' },
  { code: 'BAB', name: 'BacABank - Ngân hàng Bắc Á' },
  { code: 'BVB', name: 'BVBank - Ngân hàng Bản Việt' },
  { code: 'NAB', name: 'Nam A Bank - Ngân hàng Nam Á' },
  { code: 'KLB', name: 'KienlongBank - Ngân hàng Kiên Long' },
  { code: 'PGB', name: 'PGBank - Ngân hàng Thịnh vượng và Phát triển' },
  { code: 'VIETBANK', name: 'Vietbank - Ngân hàng Việt Nam Thương Tín' },
  { code: 'CAKE', name: 'Cake by VPBank' },
  { code: 'TIMO', name: 'Timo by BVBank' },
  { code: 'VTLMONEY', name: 'Viettel Money' },
  { code: 'VNPTMONEY', name: 'VNPT Money' }
];

// ============================================================
// PURE DOMAIN LOGIC (TESTABLE IN NODE & BROWSER)
// ============================================================

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatVnd(amount) {
  const safe = Math.round(Number(amount) || 0);
  return safe.toLocaleString('vi-VN') + ' đ';
}

function computeProKeyChecksum(body) {
  const cleanBody = String(body || '').trim().toUpperCase();
  const salt = 'VBZ-2026-PRO-MB0363936912-S9';
  const input = `${salt}:${cleanBody}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((c + i * 31) & 0xff), 0x85ebca6b) >>> 0;
  }
  const mixed = ((h1 ^ (h2 >>> 13)) ^ (h1 >>> 16)) >>> 0;
  return (mixed & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

function verifyProKey(rawKey) {
  if (typeof rawKey !== 'string') return false;
  const normalized = rawKey.trim().toUpperCase();
  const match = /^VBZ-PRO-([A-Z0-9]{4})-([0-9A-F]{4})$/.exec(normalized);
  if (!match) return false;
  const body = match[1];
  const providedChecksum = match[2];
  return providedChecksum === computeProKeyChecksum(body);
}

function numberToVietnameseWords(rawNumber) {
  const number = Math.round(Number(rawNumber));
  if (!Number.isFinite(number) || number < 0) return 'Số tiền không hợp lệ.';
  if (number === 0) return 'Không đồng chẵn.';

  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const scales = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

  function readThreeDigits(group, isLeading) {
    const h = Math.floor(group / 100);
    const t = Math.floor((group % 100) / 10);
    const u = group % 10;
    const parts = [];

    if (h > 0 || !isLeading) {
      parts.push(`${digits[h]} trăm`);
    }

    if (t > 1) {
      parts.push(`${digits[t]} mươi`);
      if (u === 1) parts.push('mốt');
      else if (u === 5) parts.push('lăm');
      else if (u > 0) parts.push(digits[u]);
    } else if (t === 1) {
      parts.push('mười');
      if (u === 5) parts.push('lăm');
      else if (u > 0) parts.push(digits[u]);
    } else if (u > 0) {
      if (h > 0 || !isLeading) parts.push('lẻ');
      parts.push(digits[u]);
    }

    return parts.join(' ');
  }

  let numStr = String(number);
  const groups = [];
  while (numStr.length > 0) {
    const end = numStr.length;
    const start = Math.max(0, end - 3);
    groups.unshift(parseInt(numStr.slice(start, end), 10));
    numStr = numStr.slice(0, start);
  }

  const chunks = [];
  const totalGroups = groups.length;
  for (let i = 0; i < totalGroups; i++) {
    const g = groups[i];
    if (g > 0) {
      const isLeading = chunks.length === 0;
      const text = readThreeDigits(g, isLeading);
      const scale = scales[totalGroups - 1 - i] || '';
      chunks.push(scale ? `${text} ${scale}` : text);
    }
  }

  const joined = chunks.join(' ').trim();
  if (!joined) return 'Không đồng chẵn.';
  return joined.charAt(0).toUpperCase() + joined.slice(1) + ' đồng chẵn.';
}

function calculateInstallments(grandTotal, scheduleType, depositPercent) {
  const total = Math.max(0, Math.round(Number(grandTotal) || 0));
  if (String(scheduleType) === '1') {
    return {
      schedule: 1,
      depositPct: 100,
      finalPct: 0,
      depositAmount: total,
      finalAmount: 0
    };
  }
  const pct = Math.min(99, Math.max(1, Math.round(Number(depositPercent) || 50)));
  const depositAmount = Math.round((total * pct) / 100);
  const finalAmount = total - depositAmount;
  return {
    schedule: 2,
    depositPct: pct,
    finalPct: 100 - pct,
    depositAmount,
    finalAmount
  };
}

function buildContractPaymentMemo(qrMode, contractCode) {
  const cleanCode = String(contractCode || 'HD2026').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16) || 'HD2026';
  if (qrMode === 'deposit') return `TAM UNG ${cleanCode}`;
  if (qrMode === 'final') return `TAT TOAN ${cleanCode}`;
  return `THANH TOAN ${cleanCode}`;
}

function formatIsoDateVN(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

// ============================================================
// BROWSER INITIALIZATION
// ============================================================
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    initProStatus();
    initBankSelectors();
    initQuoteDefaults();
    initContractStudio();
    updateLiveQR();
    initQuickQr();
    fetchLiveBanks();
    handleInitialHash();
  });
}

function resolveHashRoute(rawHash) {
  const clean = String(rawHash || '').replace(/^#/, '').trim().toLowerCase();
  if (clean === 'acceptance' || clean === 'bien-ban-nghiem-thu') {
    return { tab: 'contract', contractMode: 'acceptance' };
  }
  const validTabs = ['tax', 'quote', 'contract', 'batch', 'quickqr'];
  if (validTabs.includes(clean)) {
    return { tab: clean, contractMode: clean === 'contract' ? 'service' : null };
  }
  return { tab: null, contractMode: null };
}

function handleInitialHash() {
  const route = resolveHashRoute(window.location.hash);
  if (route.tab) {
    switchTab(route.tab);
    if (route.tab === 'contract' && route.contractMode) {
      setContractMode(route.contractMode);
    }
  }
  if (typeof window !== 'undefined' && window.location && window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const mst = (params.get('mst') || '').replace(/[^0-9-]/g, '').trim();
    if (mst.length >= 10) {
      switchTab('tax');
      const input = document.getElementById('taxInput');
      if (input) {
        input.value = mst;
        lookupTaxCode();
      }
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const route = resolveHashRoute(window.location.hash);
    if (route.tab) {
      switchTab(route.tab);
      if (route.tab === 'contract' && route.contractMode) {
        setContractMode(route.contractMode);
      }
    }
  });
}

// ============================================================
// TOAST, CLIPBOARD, NAVIGATION & PRINT ISOLATION
// ============================================================
function getToastIconSvg(type) {
  if (type === 'success') {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>';
  }
  if (type === 'error') {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
  }
  return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span class="toast-icon" aria-hidden="true">${getToastIconSvg(type)}</span><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 3200);
}

function copyText(text, label = 'nội dung') {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`Đã sao chép ${label}.`, 'success');
    }).catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}

function fallbackCopy(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast(`Đã sao chép ${label}.`, 'success');
}

function switchTab(tabId) {
  state.currentTab = tabId;
  document.body.dataset.activeTab = tabId;
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-content').forEach(panel => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });

  if (tabId === 'quickqr') {
    generateQuickQr();
  } else if (tabId === 'contract') {
    recalcContract();
  }
}

function printActiveDocument(target) {
  document.body.dataset.printTarget = target;
  window.print();
  setTimeout(() => {
    delete document.body.dataset.printTarget;
  }, 500);
}

// ============================================================
// PRO LICENSE MANAGEMENT (CHECKSUM-VERIFIED, NO BACKDOOR)
// ============================================================
function applyProUiActive() {
  state.isPro = true;
  document.body.classList.add('is-pro');
  const proBtn = document.getElementById('btnOpenProModal');
  if (proBtn) {
    proBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg><span>Đã Kích Hoạt Pro</span>';
    proBtn.classList.add('active-pro');
  }
}

function initProStatus() {
  const storedKey = localStorage.getItem(PRO_KEY_STORAGE_KEY);
  if (storedKey && verifyProKey(storedKey)) {
    applyProUiActive();
  } else {
    localStorage.removeItem('vektorbiz_pro_status');
    localStorage.removeItem(PRO_KEY_STORAGE_KEY);
  }
}

function openProModal() {
  const modal = document.getElementById('proModal');
  if (modal) {
    modal.classList.add('open');
    updateProModalContent();
  }
}

function closeProModal() {
  const modal = document.getElementById('proModal');
  if (modal) modal.classList.remove('open');
}

function selectPlan(planType, amount) {
  state.currentPlan = planType;
  state.currentPlanAmount = amount;
  document.getElementById('planMonth')?.classList.toggle('active', planType === 'month');
  document.getElementById('planLife')?.classList.toggle('active', planType === 'life');
  updateProModalContent();
}

function buildProReceiptTemplate(orderCode, planType, amount) {
  const planName = planType === 'life' ? 'VektorBiz Pro Trọn Đời' : 'VektorBiz Pro 30 Ngày';
  const memo = `VEKTORBIZ PRO ${orderCode}`;
  return [
    'XÁC NHẬN THANH TOÁN VEKTORBIZ VN PRO',
    `- Mã đơn / Nội dung CK: ${memo}`,
    `- Gói dịch vụ: ${planName}`,
    `- Số tiền đã chuyển: ${formatVnd(amount)}`,
    '- Tài khoản nhận: MBBank 0363936912',
    '- Email nhận Pro Key: (điền email của bạn nếu khác email gửi)',
    '',
    'Đính kèm ảnh chụp biên lai chuyển khoản để được cấp Pro Key ngay.'
  ].join('\n');
}

function buildProReceiptMailto(orderCode, planType, amount) {
  const planName = planType === 'life' ? 'Gói Trọn Đời' : 'Gói 30 Ngày';
  const memo = `VEKTORBIZ PRO ${orderCode}`;
  const subject = `[VektorBiz Pro] Xác nhận thanh toán ${memo} (${planName} - ${formatVnd(amount)})`;
  const body = buildProReceiptTemplate(orderCode, planType, amount);
  return `mailto:support@ecosy.pro?cc=lehongduc.08082002@gmail.com&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function buildBizReceiptPayload(orderCode, planType, amountVnd, customerContact, transferRef, website) {
  return {
    orderCode: String(orderCode || '').trim().toUpperCase(),
    plan: planType === 'life' ? 'life' : 'month',
    amountVnd: planType === 'life' ? 99000 : Number(amountVnd) === 99000 ? 99000 : 49000,
    customerContact: String(customerContact || '').trim(),
    transferRef: String(transferRef || '').trim(),
    website: String(website || '')
  };
}

function clearReceiptSubmitError() {
  const errBox = document.getElementById('receiptSubmitError');
  if (errBox) {
    errBox.style.display = 'none';
    errBox.innerText = '';
  }
}

function copyReceiptTicketId() {
  if (!state.lastReceiptTicketId) return;
  copyText(state.lastReceiptTicketId, 'mã theo dõi thanh toán');
}

async function submitBizReceipt() {
  if (state.submittingReceipt) return;
  const contactInput = document.getElementById('receiptContactInput');
  const refInput = document.getElementById('receiptTransferRefInput');
  const trapInput = document.getElementById('receiptWebsiteTrap');
  const errBox = document.getElementById('receiptSubmitError');
  const successBox = document.getElementById('receiptSubmitSuccess');
  const btn = document.getElementById('btnSubmitBizReceipt');
  const btnText = document.getElementById('btnSubmitBizReceiptText');

  const contact = (contactInput?.value || '').trim();
  const transferRef = (refInput?.value || '').trim();
  const trap = trapInput?.value || '';

  clearReceiptSubmitError();

  if (contact.length < 3) {
    if (errBox) {
      errBox.innerText = 'Vui lòng nhập số Zalo hoặc Email nhận Pro Key (tối thiểu 3 ký tự).';
      errBox.style.display = 'block';
    }
    contactInput?.focus();
    return;
  }

  state.submittingReceipt = true;
  if (btn) btn.disabled = true;
  if (btnText) btnText.innerText = 'Đang gửi xác nhận...';

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 15000) : null;

  try {
    const payload = buildBizReceiptPayload(
      state.orderCode,
      state.currentPlan,
      state.currentPlanAmount,
      contact,
      transferRef,
      trap
    );

    const res = await fetch(INTAKE_BIZ_RECEIPT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok || !json.ticketId) {
      throw new Error(json.error || `Cổng xác nhận trả lỗi HTTP ${res.status}. Vui lòng thử lại.`);
    }

    state.lastReceiptTicketId = json.ticketId;
    const ticketEl = document.getElementById('receiptSuccessTicket');
    const contactEl = document.getElementById('receiptSuccessContact');
    if (ticketEl) ticketEl.innerText = json.ticketId;
    if (contactEl) contactEl.innerText = contact;
    if (successBox) successBox.style.display = 'block';
    showToast(`Đã gửi xác nhận thanh toán (${json.ticketId}).`, 'success');
  } catch (err) {
    const msg =
      err && err.name === 'AbortError'
        ? 'Kết nối quá thời gian chờ (15 giây). Vui lòng thử lại hoặc sao chép mẫu xác nhận bên dưới.'
        : (err && err.message) || 'Không thể kết nối cổng xác nhận. Vui lòng thử lại hoặc dùng nút Email/Sao chép bên dưới.';
    if (errBox) {
      errBox.innerText = msg;
      errBox.style.display = 'block';
    }
    showToast('Gửi xác nhận chưa thành công. Vui lòng thử lại.', 'error');
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    state.submittingReceipt = false;
    if (btn) btn.disabled = false;
    if (btnText) btnText.innerText = 'Gửi xác nhận thanh toán';
  }
}

function updateProModalContent() {
  const qrImg = document.getElementById('proModalQr');
  const payAmountText = document.getElementById('payAmountText');
  const payMemoText = document.getElementById('payMemoText');
  const emailBtn = document.getElementById('btnSendReceiptEmail');

  const memo = `VEKTORBIZ PRO ${state.orderCode}`;
  if (payAmountText) payAmountText.innerText = formatVnd(state.currentPlanAmount);
  if (payMemoText) payMemoText.innerText = memo;

  const qrUrl = `https://img.vietqr.io/image/MB-0363936912-compact2.png?amount=${state.currentPlanAmount}&addInfo=${encodeURIComponent(memo)}`;
  if (qrImg) qrImg.src = qrUrl;

  if (emailBtn) {
    emailBtn.href = buildProReceiptMailto(state.orderCode, state.currentPlan, state.currentPlanAmount);
  }
}

function copyReceiptTemplate() {
  const template = buildProReceiptTemplate(state.orderCode, state.currentPlan, state.currentPlanAmount);
  copyText(template, 'mẫu xác nhận biên lai chuyển khoản');
}

function copyAmount() {
  copyText(String(state.currentPlanAmount), `số tiền ${formatVnd(state.currentPlanAmount)}`);
}

function copyPayMemo() {
  copyText(`VEKTORBIZ PRO ${state.orderCode}`, 'nội dung chuyển khoản');
}

function activateProKey() {
  const keyInput = document.getElementById('proKeyInput');
  const rawKey = keyInput ? keyInput.value.trim().toUpperCase() : '';

  if (!rawKey) {
    showToast('Vui lòng nhập mã kích hoạt Pro Key theo định dạng VBZ-PRO-XXXX-CCCC.', 'error');
    return;
  }

  if (verifyProKey(rawKey)) {
    localStorage.setItem(PRO_KEY_STORAGE_KEY, rawKey);
    applyProUiActive();
    showToast('Kích hoạt VektorBiz Pro thành công. Đã mở khóa toàn bộ tính năng.', 'success');
    closeProModal();
  } else {
    showToast('Mã Pro Key không hợp lệ hoặc sai chữ ký xác thực. Vui lòng kiểm tra lại.', 'error');
  }
}

// ============================================================
// TAB 1: BUSINESS TAX CODE LOOKUP + 1-CLICK BRIDGES
// ============================================================
async function lookupTaxCode(code) {
  const input = document.getElementById('taxInput');
  const taxId = (code || (input ? input.value : '')).trim();

  if (!taxId) {
    showToast('Vui lòng nhập Mã số thuế cần tra cứu.', 'error');
    return;
  }

  const emptyBox = document.getElementById('taxEmpty');
  const loading = document.getElementById('taxLoading');
  const resultBox = document.getElementById('taxResult');
  const errorBox = document.getElementById('taxError');
  const errorDetail = document.getElementById('taxErrorDetail');
  const btn = document.getElementById('btnSearchTax');

  if (emptyBox) emptyBox.style.display = 'none';
  if (loading) loading.style.display = 'block';
  if (resultBox) resultBox.style.display = 'none';
  if (errorBox) errorBox.style.display = 'none';
  if (btn) btn.disabled = true;

  try {
    const res = await fetch(`https://api.vietqr.io/v2/business/${encodeURIComponent(taxId)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' }
    });
    const json = await res.json();

    if (loading) loading.style.display = 'none';
    if (btn) btn.disabled = false;

    if (json.code === '00' && json.data) {
      const d = json.data;
      state.cachedTaxData = d;

      document.getElementById('resName').innerText = d.name || 'Không xác định';
      document.getElementById('resTaxId').innerText = d.id || taxId;

      const rowInt = document.getElementById('rowIntName');
      const valInt = document.getElementById('resIntName');
      if (d.internationalName) {
        valInt.innerText = d.internationalName;
        rowInt.style.display = 'flex';
      } else {
        rowInt.style.display = 'none';
      }

      const rowShort = document.getElementById('rowShortName');
      const valShort = document.getElementById('resShortName');
      if (d.shortName) {
        valShort.innerText = d.shortName;
        rowShort.style.display = 'flex';
      } else {
        rowShort.style.display = 'none';
      }

      document.getElementById('resAddress').innerText = d.address || 'Không có địa chỉ công bố';
      document.getElementById('resStatus').innerText = d.status || 'NNT đang hoạt động';

      resultBox.style.display = 'block';
      showToast('Đã tra cứu thành công dữ liệu từ CSDL Cục Thuế.', 'success');
    } else {
      if (errorDetail) {
        errorDetail.innerText = `Không tìm thấy mã số thuế "${taxId}" trong CSDL Cục Thuế. Vui lòng kiểm tra lại 10 hoặc 13 chữ số.`;
      }
      if (errorBox) errorBox.style.display = 'flex';
      showToast('Không tìm thấy doanh nghiệp với mã số thuế này.', 'error');
    }
  } catch (err) {
    if (loading) loading.style.display = 'none';
    if (btn) btn.disabled = false;
    if (errorDetail) {
      errorDetail.innerText = `Lỗi kết nối cổng api.vietqr.io (${err.message}). Vui lòng thử lại.`;
    }
    if (errorBox) errorBox.style.display = 'flex';
    showToast('Không thể kết nối CSDL Cục Thuế. Hãy thử lại.', 'error');
  }
}

function quickLookup(taxId) {
  const input = document.getElementById('taxInput');
  if (input) input.value = taxId;
  lookupTaxCode(taxId);
}

function copyVatFormat() {
  if (!state.cachedTaxData) return;
  const d = state.cachedTaxData;
  const text = `Tên đơn vị: ${d.name}\nMã số thuế: ${d.id}\nĐịa chỉ: ${d.address}`;
  copyText(text, 'thông tin xuất Hóa đơn VAT');
}

function applyToBuyer() {
  if (!state.cachedTaxData) return;
  const d = state.cachedTaxData;
  document.getElementById('buyerName').value = d.name || '';
  document.getElementById('buyerTax').value = d.id || '';
  document.getElementById('buyerAddress').value = d.address || '';
  switchTab('quote');
  showToast('Đã chèn thông tin vào Bên Mua (Báo giá A4).', 'success');
}

function applyToSeller() {
  if (!state.cachedTaxData) return;
  const d = state.cachedTaxData;
  document.getElementById('sellerName').value = d.name || '';
  document.getElementById('sellerTax').value = d.id || '';
  document.getElementById('sellerAddress').value = d.address || '';
  switchTab('quote');
  showToast('Đã đặt làm Bên Bán (Báo giá A4).', 'success');
}

function applyToContractPartyA() {
  if (!state.cachedTaxData) return;
  const d = state.cachedTaxData;
  document.getElementById('partyAName').value = d.name || '';
  document.getElementById('partyATax').value = d.id || '';
  document.getElementById('partyAAddress').value = d.address || '';
  switchTab('contract');
  syncContractClauses();
  showToast('Đã chèn dữ liệu Cục Thuế vào Bên A (Hợp đồng B2B).', 'success');
}

function applyToContractPartyB() {
  if (!state.cachedTaxData) return;
  const d = state.cachedTaxData;
  document.getElementById('partyBName').value = d.name || '';
  document.getElementById('partyBTax').value = d.id || '';
  document.getElementById('partyBAddress').value = d.address || '';
  switchTab('contract');
  recalcContract();
  showToast('Đã chèn dữ liệu Cục Thuế vào Bên B (Hợp đồng B2B).', 'success');
}

// ============================================================
// BANK SELECTORS (QUOTE + CONTRACT PARTY B + QUICK QR)
// ============================================================
function populateSelectWithBanks(selectEl, banks, selectedCode) {
  if (!selectEl) return;
  const current = selectedCode || selectEl.value || 'MB';
  selectEl.innerHTML = '';
  banks.forEach(b => {
    const opt = document.createElement('option');
    opt.value = b.code;
    opt.innerText = b.shortName ? `${b.shortName} - ${b.name}` : b.name;
    if (b.code === current) opt.selected = true;
    selectEl.appendChild(opt);
  });
}

function initBankSelectors() {
  populateSelectWithBanks(document.getElementById('sellerBank'), DEFAULT_BANKS, 'MB');
  populateSelectWithBanks(document.getElementById('partyBBank'), DEFAULT_BANKS, 'MB');
  populateSelectWithBanks(document.getElementById('quickBank'), DEFAULT_BANKS, 'MB');
}

async function fetchLiveBanks() {
  try {
    const res = await fetch('https://api.vietqr.io/v2/banks');
    const json = await res.json();
    if (json.data && Array.isArray(json.data) && json.data.length > 0) {
      state.banksList = json.data;
      populateSelectWithBanks(document.getElementById('sellerBank'), json.data);
      populateSelectWithBanks(document.getElementById('partyBBank'), json.data);
      populateSelectWithBanks(document.getElementById('quickBank'), json.data);
      updateContractQr();
      generateQuickQr();
    }
  } catch (e) {
    // Fallback list already active
  }
}

// ============================================================
// TAB 2: STUDIO BÁO GIÁ & VIETQR A4
// ============================================================
function initQuoteDefaults() {
  const today = new Date().toISOString().split('T')[0];
  const dateEl = document.getElementById('quoteDate');
  if (dateEl) dateEl.innerText = today;

  const randCode = 'VBZ-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
  const codeEl = document.getElementById('quoteCode');
  if (codeEl) codeEl.innerText = randCode;

  const memoEl = document.getElementById('paymentMemo');
  if (memoEl) memoEl.value = 'TT BAO GIA ' + randCode.replace(/[^A-Z0-9]/g, '');

  recalcInvoice();
}

function resetQuote() {
  initQuoteDefaults();
  showToast('Đã làm mới số phiếu và ngày lập báo giá.', 'info');
}

function addItemRow() {
  const tbody = document.getElementById('itemsBody');
  const rowCount = tbody.querySelectorAll('tr').length + 1;
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td class="text-center font-semibold tabular-nums">${rowCount}</td>
    <td><input type="text" value="Hạng mục dịch vụ bổ sung ${rowCount}" oninput="recalcInvoice()"></td>
    <td><input type="text" value="Gói" class="text-center" oninput="recalcInvoice()"></td>
    <td><input type="number" value="1" min="1" class="text-center tabular-nums" oninput="recalcInvoice()"></td>
    <td><input type="number" value="100000" step="1000" class="text-right mono-input tabular-nums" oninput="recalcInvoice()"></td>
    <td class="text-right font-bold tabular-nums item-total">100.000 đ</td>
    <td class="no-print text-center"><button type="button" class="btn-del-row" onclick="deleteRow(this)" title="Xóa dòng" aria-label="Xóa dòng"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button></td>
  `;
  tbody.appendChild(tr);
  recalcInvoice();
}

function deleteRow(btn) {
  const row = btn.closest('tr');
  const tbody = document.getElementById('itemsBody');
  if (tbody.querySelectorAll('tr').length <= 1) {
    showToast('Báo giá cần có ít nhất 1 dòng hạng mục.', 'error');
    return;
  }
  row.remove();
  tbody.querySelectorAll('tr').forEach((r, idx) => {
    r.querySelector('td').innerText = idx + 1;
  });
  recalcInvoice();
}

function recalcInvoice() {
  const tbody = document.getElementById('itemsBody');
  if (!tbody) return;
  let subtotal = 0;

  tbody.querySelectorAll('tr').forEach(row => {
    const inputs = row.querySelectorAll('input');
    const qty = Math.max(0, Number(inputs[2]?.value) || 0);
    const price = Math.max(0, Math.round(Number(inputs[3]?.value) || 0));
    const rowTotal = Math.round(qty * price);
    subtotal += rowTotal;

    const totalCell = row.querySelector('.item-total');
    if (totalCell) totalCell.innerText = formatVnd(rowTotal);
  });

  const vatRate = Number(document.getElementById('vatRate')?.value) || 0;
  const vatAmount = Math.round((subtotal * vatRate) / 100);
  const grandTotal = subtotal + vatAmount;

  document.getElementById('subTotalText').innerText = formatVnd(subtotal);
  document.getElementById('vatAmountText').innerText = formatVnd(vatAmount);
  document.getElementById('grandTotalText').innerText = formatVnd(grandTotal);
  document.getElementById('amountInWords').innerText = numberToVietnameseWords(grandTotal);

  updateLiveQR(grandTotal);
}

function updateLiveQR(forcedAmount) {
  const bankEl = document.getElementById('sellerBank');
  if (!bankEl) return;
  const bank = bankEl.value || 'MB';
  const account = (document.getElementById('sellerAccount').value || '').trim();
  const accName = (document.getElementById('sellerAccName').value || '').trim();
  const memo = (document.getElementById('paymentMemo').value || 'THANH TOAN').trim();

  let amount = forcedAmount;
  if (amount === undefined) {
    const totalText = document.getElementById('grandTotalText').innerText.replace(/\D/g, '');
    amount = parseInt(totalText, 10) || 0;
  }

  const qrUrl = `https://img.vietqr.io/image/${bank}-${account}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(memo)}&accountName=${encodeURIComponent(accName)}`;
  const imgEl = document.getElementById('liveQrImg');
  if (imgEl) imgEl.src = qrUrl;

  const metaBank = document.getElementById('metaBank');
  if (metaBank) metaBank.innerText = `${bank} (${account})`;
  const metaAcc = document.getElementById('metaAccName');
  if (metaAcc) metaAcc.innerText = accName;
  const metaAmt = document.getElementById('metaAmount');
  if (metaAmt) metaAmt.innerText = formatVnd(amount);
}

// ============================================================
// TAB 3: STUDIO HỢP ĐỒNG DỊCH VỤ & BIÊN BẢN NGHIỆM THU B2B
// ============================================================
function initContractStudio() {
  const todayIso = new Date().toISOString().split('T')[0];
  const cDate = document.getElementById('contractDate');
  const aDate = document.getElementById('acceptanceDate');
  if (cDate && !cDate.value) cDate.value = todayIso;
  if (aDate && !aDate.value) aDate.value = todayIso;

  const codeEl = document.getElementById('contractCode');
  if (codeEl) {
    codeEl.value = `HD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  loadSavedPartyBProfile();
  recalcContract();
}

function setContractMode(mode) {
  state.contractMode = mode === 'acceptance' ? 'acceptance' : 'service';
  const sheet = document.getElementById('contractSheet');
  if (sheet) {
    sheet.classList.toggle('mode-service', state.contractMode === 'service');
    sheet.classList.toggle('mode-acceptance', state.contractMode === 'acceptance');
  }
  document.getElementById('btnModeService')?.classList.toggle('active', state.contractMode === 'service');
  document.getElementById('btnModeAcceptance')?.classList.toggle('active', state.contractMode === 'acceptance');

  if (!state.contractQrModeManuallySet) {
    const qrSelect = document.getElementById('contractQrMode');
    const sched = document.getElementById('contractSchedule')?.value || '2';
    if (qrSelect) {
      if (state.contractMode === 'acceptance') {
        qrSelect.value = sched === '2' ? 'final' : 'full';
      } else {
        qrSelect.value = sched === '2' ? 'deposit' : 'full';
      }
    }
  }
  recalcContract();
}

function addContractItemRow(itemData) {
  const tbody = document.getElementById('contractItemsBody');
  if (!tbody) return;
  const rowCount = tbody.querySelectorAll('tr').length + 1;
  const desc = itemData?.desc || `Hạng mục dịch vụ & bàn giao số ${rowCount}`;
  const unit = itemData?.unit || 'Gói';
  const qty = itemData?.qty ?? 1;
  const price = itemData?.price ?? 5000000;
  const rowTotal = Math.round(qty * price);

  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td class="text-center font-semibold tabular-nums">${rowCount}</td>
    <td><input type="text" value="${escapeHtml(desc)}" oninput="recalcContract()"></td>
    <td><input type="text" value="${escapeHtml(unit)}" class="text-center" oninput="recalcContract()"></td>
    <td><input type="number" value="${qty}" min="1" class="text-center tabular-nums" oninput="recalcContract()"></td>
    <td><input type="number" value="${price}" step="100000" class="text-right mono-input tabular-nums" oninput="recalcContract()"></td>
    <td class="text-right font-bold tabular-nums contract-item-total">${formatVnd(rowTotal)}</td>
    <td class="no-print text-center"><button type="button" class="btn-del-row" onclick="deleteContractItemRow(this)" title="Xóa dòng" aria-label="Xóa dòng"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button></td>
  `;
  tbody.appendChild(tr);
  recalcContract();
}

function deleteContractItemRow(btn) {
  const tbody = document.getElementById('contractItemsBody');
  if (!tbody || tbody.querySelectorAll('tr').length <= 1) {
    showToast('Hợp đồng cần có ít nhất 1 hạng mục bàn giao.', 'error');
    return;
  }
  btn.closest('tr').remove();
  tbody.querySelectorAll('tr').forEach((r, idx) => {
    r.querySelector('td').innerText = idx + 1;
  });
  recalcContract();
}

function getContractTotals() {
  const tbody = document.getElementById('contractItemsBody');
  let subtotal = 0;
  if (tbody) {
    tbody.querySelectorAll('tr').forEach(row => {
      const inputs = row.querySelectorAll('input');
      const qty = Math.max(0, Number(inputs[2]?.value) || 0);
      const price = Math.max(0, Math.round(Number(inputs[3]?.value) || 0));
      const rowTotal = Math.round(qty * price);
      subtotal += rowTotal;
      const cell = row.querySelector('.contract-item-total');
      if (cell) cell.innerText = formatVnd(rowTotal);
    });
  }
  const vatRate = Number(document.getElementById('contractVatRate')?.value) || 0;
  const vatAmount = Math.round((subtotal * vatRate) / 100);
  const grandTotal = subtotal + vatAmount;
  const scheduleType = document.getElementById('contractSchedule')?.value || '2';
  const depositPctInput = document.getElementById('contractDepositPct')?.value || 50;
  const installments = calculateInstallments(grandTotal, scheduleType, depositPctInput);

  return { subtotal, vatRate, vatAmount, grandTotal, installments };
}

function recalcContract(fromQrSelect = false) {
  if (fromQrSelect) state.contractQrModeManuallySet = true;

  const scheduleEl = document.getElementById('contractSchedule');
  const depositWrap = document.getElementById('contractDepositPctWrap');
  const isTwoTranches = (scheduleEl?.value || '2') === '2';
  if (depositWrap) {
    depositWrap.style.opacity = isTwoTranches ? '1' : '0.45';
    const inp = document.getElementById('contractDepositPct');
    if (inp) inp.disabled = !isTwoTranches;
  }

  const totals = getContractTotals();
  const { subtotal, vatAmount, grandTotal, installments } = totals;

  const subEl = document.getElementById('contractSubTotal');
  const vatEl = document.getElementById('contractVatAmount');
  const grandEl = document.getElementById('contractGrandTotal');
  const wordsEl = document.getElementById('contractAmountWords');

  if (subEl) subEl.innerText = formatVnd(subtotal);
  if (vatEl) vatEl.innerText = formatVnd(vatAmount);
  if (grandEl) grandEl.innerText = formatVnd(grandTotal);
  if (wordsEl) wordsEl.innerText = numberToVietnameseWords(grandTotal);

  const summaryBox = document.getElementById('contractScheduleSummary');
  if (summaryBox) {
    if (installments.schedule === 1) {
      summaryBox.innerHTML = `
        <div class="tranche-heading">Lịch thanh toán (1 đợt duy nhất)</div>
        <div class="tranche-card highlight">
          <div class="tranche-row">
            <span class="tranche-label">Thanh toán 100% giá trị</span>
            <span class="tranche-amount tabular-nums">${formatVnd(grandTotal)}</span>
          </div>
          <div class="tranche-words">${escapeHtml(numberToVietnameseWords(grandTotal))}</div>
        </div>
      `;
    } else {
      const isAcc = state.contractMode === 'acceptance';
      summaryBox.innerHTML = `
        <div class="tranche-heading">Lịch thanh toán 2 đợt (Tạm ứng &amp; Tất toán)</div>
        <div class="tranche-card ${!isAcc ? 'highlight' : ''}">
          <div class="tranche-row">
            <span class="tranche-label">${isAcc ? `Đã tạm ứng Đợt 1 (${installments.depositPct}%)` : `Đợt 1 — Tạm ứng (${installments.depositPct}%)`}</span>
            <span class="tranche-amount tabular-nums">${formatVnd(installments.depositAmount)}</span>
          </div>
          <div class="tranche-words">${escapeHtml(numberToVietnameseWords(installments.depositAmount))}</div>
        </div>
        <div class="tranche-card ${isAcc ? 'highlight' : ''}">
          <div class="tranche-row">
            <span class="tranche-label">${isAcc ? `Còn lại phải tất toán (${installments.finalPct}%)` : `Đợt 2 — Tất toán (${installments.finalPct}%)`}</span>
            <span class="tranche-amount tabular-nums">${formatVnd(installments.finalAmount)}</span>
          </div>
          <div class="tranche-words">${escapeHtml(numberToVietnameseWords(installments.finalAmount))}</div>
        </div>
      `;
    }
  }

  syncContractClauses(totals);
  updateContractQr(totals);
}

function syncContractClauses(precomputedTotals) {
  const totals = precomputedTotals || getContractTotals();
  const { grandTotal, vatRate, installments } = totals;
  const code = (document.getElementById('contractCode')?.value || 'HD-2026-0001').trim();
  const cDate = document.getElementById('contractDate')?.value || '';
  const durationDays = Math.max(1, parseInt(document.getElementById('contractDurationDays')?.value, 10) || 15);
  const reviewDays = Math.max(1, parseInt(document.getElementById('contractReviewDays')?.value, 10) || 5);

  const bankSelect = document.getElementById('partyBBank');
  const bankLabel = bankSelect?.options[bankSelect.selectedIndex]?.text || (bankSelect?.value || 'MB');
  const accNum = (document.getElementById('partyBAccount')?.value || '').trim();
  const accName = (document.getElementById('partyBAccName')?.value || '').trim();

  const accCodeEl = document.getElementById('acceptanceCode');
  const refCodeEl = document.getElementById('refContractCode');
  const refCodeInlineEl = document.getElementById('accRefCodeInline');
  const refDateEl = document.getElementById('refContractDate');
  if (accCodeEl) accCodeEl.innerText = `BBNT-${code}`;
  if (refCodeEl) refCodeEl.innerText = code;
  if (refCodeInlineEl) refCodeInlineEl.innerText = code;
  if (refDateEl) refDateEl.innerText = formatIsoDateVN(cDate);

  const durEl = document.getElementById('clauseDurationText');
  const revEl = document.getElementById('clauseReviewText');
  if (durEl) durEl.innerText = `${String(durationDays).padStart(2, '0')} ngày làm việc`;
  if (revEl) revEl.innerText = `${String(reviewDays).padStart(2, '0')} ngày làm việc`;

  const vatNote = vatRate > 0 ? `đã bao gồm thuế GTGT ${vatRate}%` : 'không chịu thuế / thuế GTGT 0%';
  const paySumEl = document.getElementById('clausePaymentSummary');
  if (paySumEl) {
    paySumEl.innerHTML = `3.1. Tổng giá trị Hợp đồng (${escapeHtml(vatNote)}) là <strong>${escapeHtml(formatVnd(grandTotal))}</strong> (Bằng chữ: <em>${escapeHtml(numberToVietnameseWords(grandTotal))}</em>).`;
  }

  const instEl = document.getElementById('clauseInstallmentDetail');
  if (instEl) {
    if (installments.schedule === 1) {
      instEl.innerHTML = `3.2. Lịch thanh toán 01 đợt duy nhất: Bên A thanh toán 100% giá trị Hợp đồng (<strong>${escapeHtml(formatVnd(grandTotal))}</strong>) trong vòng 03 ngày làm việc sau khi hai bên ký Biên bản Nghiệm thu bàn giao.`;
    } else {
      instEl.innerHTML = `3.2. Lịch thanh toán chia làm 02 đợt: Đợt 1 tạm ứng <strong>${installments.depositPct}%</strong> (<strong>${escapeHtml(formatVnd(installments.depositAmount))}</strong>) trong vòng 03 ngày làm việc kể từ ngày ký Hợp đồng; Đợt 2 tất toán <strong>${installments.finalPct}%</strong> còn lại (<strong>${escapeHtml(formatVnd(installments.finalAmount))}</strong>) trong vòng 03 ngày làm việc sau khi ký Biên bản Nghiệm thu.`;
    }
  }

  const bankDetailEl = document.getElementById('clauseBankDetail');
  if (bankDetailEl) {
    bankDetailEl.innerHTML = `3.3. Hình thức thanh toán: Chuyển khoản ngân hàng hoặc quét mã VietQR NAPAS 247 đính kèm vào tài khoản Bên B tại <strong>${escapeHtml(bankLabel)}</strong>, số tài khoản <strong class="mono-text">${escapeHtml(accNum)}</strong>, chủ tài khoản <strong>${escapeHtml(accName)}</strong>.`;
  }

  // Acceptance Mode dynamic financial clauses
  const accFinEl = document.getElementById('accFinancialSummary');
  if (accFinEl) {
    accFinEl.innerHTML = `2.1. Tổng giá trị quyết toán Hợp đồng (${escapeHtml(vatNote)}): <strong>${escapeHtml(formatVnd(grandTotal))}</strong> (Bằng chữ: <em>${escapeHtml(numberToVietnameseWords(grandTotal))}</em>).`;
  }

  const accRemEl = document.getElementById('accRemainingSummary');
  if (accRemEl) {
    if (installments.schedule === 1) {
      accRemEl.innerHTML = `2.2. Số tiền Bên A đã tạm ứng: <strong>0 đ</strong>. Số tiền còn lại Bên A cần thanh toán 100% cho Bên B: <strong>${escapeHtml(formatVnd(grandTotal))}</strong> (Bằng chữ: <em>${escapeHtml(numberToVietnameseWords(grandTotal))}</em>).`;
    } else {
      accRemEl.innerHTML = `2.2. Số tiền Bên A đã tạm ứng Đợt 1 (${installments.depositPct}%): <strong>${escapeHtml(formatVnd(installments.depositAmount))}</strong>. Số tiền còn lại Bên A có nghĩa vụ tất toán cho Bên B (${installments.finalPct}%): <strong>${escapeHtml(formatVnd(installments.finalAmount))}</strong> (Bằng chữ: <em>${escapeHtml(numberToVietnameseWords(installments.finalAmount))}</em>).`;
    }
  }

  const accBankEl = document.getElementById('accBankSummary');
  if (accBankEl) {
    accBankEl.innerHTML = `2.3. Bên A chuyển khoản thanh toán số tiền tất toán vào tài khoản Bên B tại <strong>${escapeHtml(bankLabel)}</strong>, STK <strong class="mono-text">${escapeHtml(accNum)}</strong>, chủ TK <strong>${escapeHtml(accName)}</strong> (hoặc quét mã VietQR bên dưới).`;
  }

  // Update signature representative names
  const sigA = document.getElementById('sigPartyARep');
  const sigB = document.getElementById('sigPartyBRep');
  if (sigA) sigA.innerText = (document.getElementById('partyARep')?.value || '').trim();
  if (sigB) sigB.innerText = (document.getElementById('partyBRep')?.value || '').trim();

  updateContractQr(totals);
}

function updateContractQr(precomputedTotals) {
  const panel = document.getElementById('contractQrPanel');
  if (!panel) return;

  const qrMode = document.getElementById('contractQrMode')?.value || 'deposit';
  if (qrMode === 'none') {
    panel.style.display = 'none';
    return;
  }
  panel.style.display = 'grid';

  const totals = precomputedTotals || getContractTotals();
  const { grandTotal, installments } = totals;
  const code = (document.getElementById('contractCode')?.value || 'HD-2026-0001').trim();

  let amount = grandTotal;
  let badgeText = 'VIETQR THANH TOÁN TOÀN BỘ 100%';
  let effectiveMode = qrMode;

  if (qrMode === 'deposit') {
    amount = installments.schedule === 2 ? installments.depositAmount : grandTotal;
    badgeText = installments.schedule === 2
      ? `VIETQR THANH TOÁN ĐỢT 1 — TẠM ỨNG (${installments.depositPct}%)`
      : 'VIETQR THANH TOÁN 100% GIÁ TRỊ HỢP ĐỒNG';
    effectiveMode = installments.schedule === 2 ? 'deposit' : 'full';
  } else if (qrMode === 'final') {
    amount = installments.schedule === 2 ? installments.finalAmount : grandTotal;
    badgeText = installments.schedule === 2
      ? `VIETQR THANH TOÁN ĐỢT 2 — TẤT TOÁN (${installments.finalPct}%)`
      : 'VIETQR THANH TOÁN TẤT TOÁN 100%';
    effectiveMode = 'final';
  }

  const bankSelect = document.getElementById('partyBBank');
  const bankCode = bankSelect?.value || 'MB';
  const bankShort = (bankSelect?.options[bankSelect.selectedIndex]?.text || bankCode).split(' - ')[0];
  const account = (document.getElementById('partyBAccount')?.value || '').trim() || '0363936912';
  const accName = (document.getElementById('partyBAccName')?.value || '').trim();
  const memo = buildContractPaymentMemo(effectiveMode, code);

  let url = `https://img.vietqr.io/image/${bankCode}-${account}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(memo)}`;
  if (accName) url += `&accountName=${encodeURIComponent(accName)}`;

  const qrImg = document.getElementById('contractQrImg');
  if (qrImg) qrImg.src = url;

  const badgeEl = document.getElementById('contractQrBadge');
  const bankEl = document.getElementById('contractQrBank');
  const accEl = document.getElementById('contractQrAcc');
  const nameEl = document.getElementById('contractQrAccName');
  const amtEl = document.getElementById('contractQrAmount');
  const memoEl = document.getElementById('contractQrMemo');

  if (badgeEl) badgeEl.innerText = badgeText;
  if (bankEl) bankEl.innerText = bankShort;
  if (accEl) accEl.innerText = account;
  if (nameEl) nameEl.innerText = accName || 'Theo dữ liệu NAPAS 247';
  if (amtEl) amtEl.innerText = formatVnd(amount);
  if (memoEl) memoEl.innerText = memo;
}

// LocalStorage Party B Profile + Draft JSON Export/Import
function savePartyBProfile() {
  const profile = {
    name: document.getElementById('partyBName')?.value || '',
    tax: document.getElementById('partyBTax')?.value || '',
    phone: document.getElementById('partyBPhone')?.value || '',
    address: document.getElementById('partyBAddress')?.value || '',
    rep: document.getElementById('partyBRep')?.value || '',
    title: document.getElementById('partyBTitle')?.value || '',
    bank: document.getElementById('partyBBank')?.value || 'MB',
    account: document.getElementById('partyBAccount')?.value || '',
    accName: document.getElementById('partyBAccName')?.value || ''
  };
  localStorage.setItem(PARTY_B_STORAGE_KEY, JSON.stringify(profile));
  showToast('Đã lưu hồ sơ Bên B mặc định vào trình duyệt.', 'success');
}

function loadSavedPartyBProfile() {
  try {
    const raw = localStorage.getItem(PARTY_B_STORAGE_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (p.name) document.getElementById('partyBName').value = p.name;
    if (p.tax) document.getElementById('partyBTax').value = p.tax;
    if (p.phone) document.getElementById('partyBPhone').value = p.phone;
    if (p.address) document.getElementById('partyBAddress').value = p.address;
    if (p.rep) document.getElementById('partyBRep').value = p.rep;
    if (p.title) document.getElementById('partyBTitle').value = p.title;
    if (p.bank) document.getElementById('partyBBank').value = p.bank;
    if (p.account) document.getElementById('partyBAccount').value = p.account;
    if (p.accName) document.getElementById('partyBAccName').value = p.accName;
  } catch (e) {
    // Ignore corrupted storage
  }
}

function collectContractDraft() {
  const items = [];
  document.querySelectorAll('#contractItemsBody tr').forEach(row => {
    const inputs = row.querySelectorAll('input');
    items.push({
      desc: inputs[0]?.value || '',
      unit: inputs[1]?.value || 'Gói',
      qty: Number(inputs[2]?.value) || 1,
      price: Math.round(Number(inputs[3]?.value) || 0)
    });
  });

  return {
    schema: 'vektorbiz-contract-v2',
    exportedAt: new Date().toISOString(),
    mode: state.contractMode,
    contractCode: document.getElementById('contractCode')?.value || '',
    contractDate: document.getElementById('contractDate')?.value || '',
    acceptanceDate: document.getElementById('acceptanceDate')?.value || '',
    contractPlace: document.getElementById('contractPlace')?.value || '',
    schedule: document.getElementById('contractSchedule')?.value || '2',
    depositPct: Number(document.getElementById('contractDepositPct')?.value) || 50,
    qrMode: document.getElementById('contractQrMode')?.value || 'deposit',
    durationDays: Number(document.getElementById('contractDurationDays')?.value) || 15,
    reviewDays: Number(document.getElementById('contractReviewDays')?.value) || 5,
    vatRate: Number(document.getElementById('contractVatRate')?.value) || 0,
    partyA: {
      name: document.getElementById('partyAName')?.value || '',
      tax: document.getElementById('partyATax')?.value || '',
      phone: document.getElementById('partyAPhone')?.value || '',
      address: document.getElementById('partyAAddress')?.value || '',
      rep: document.getElementById('partyARep')?.value || '',
      title: document.getElementById('partyATitle')?.value || ''
    },
    partyB: {
      name: document.getElementById('partyBName')?.value || '',
      tax: document.getElementById('partyBTax')?.value || '',
      phone: document.getElementById('partyBPhone')?.value || '',
      address: document.getElementById('partyBAddress')?.value || '',
      rep: document.getElementById('partyBRep')?.value || '',
      title: document.getElementById('partyBTitle')?.value || '',
      bank: document.getElementById('partyBBank')?.value || 'MB',
      account: document.getElementById('partyBAccount')?.value || '',
      accName: document.getElementById('partyBAccName')?.value || ''
    },
    items
  };
}

function exportContractJson() {
  const draft = collectContractDraft();
  const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeCode = (draft.contractCode || 'HD-2026').replace(/[^A-Za-z0-9-_]/g, '');
  a.href = url;
  a.download = `VektorBiz_${safeCode}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Đã tải xuống file nháp ${safeCode}.json.`, 'success');
}

function triggerImportContractJson() {
  const input = document.getElementById('contractJsonInput');
  if (input) {
    input.value = '';
    input.click();
  }
}

function handleImportContractJson(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result || '{}'));
      if (data.contractCode) document.getElementById('contractCode').value = data.contractCode;
      if (data.contractDate) document.getElementById('contractDate').value = data.contractDate;
      if (data.acceptanceDate) document.getElementById('acceptanceDate').value = data.acceptanceDate;
      if (data.contractPlace) document.getElementById('contractPlace').value = data.contractPlace;
      if (data.schedule) document.getElementById('contractSchedule').value = String(data.schedule);
      if (data.depositPct !== undefined) document.getElementById('contractDepositPct').value = data.depositPct;
      if (data.qrMode) {
        document.getElementById('contractQrMode').value = data.qrMode;
        state.contractQrModeManuallySet = true;
      }
      if (data.durationDays) document.getElementById('contractDurationDays').value = data.durationDays;
      if (data.reviewDays) document.getElementById('contractReviewDays').value = data.reviewDays;
      if (data.vatRate !== undefined) document.getElementById('contractVatRate').value = String(data.vatRate);

      if (data.partyA) {
        document.getElementById('partyAName').value = data.partyA.name || '';
        document.getElementById('partyATax').value = data.partyA.tax || '';
        document.getElementById('partyAPhone').value = data.partyA.phone || '';
        document.getElementById('partyAAddress').value = data.partyA.address || '';
        document.getElementById('partyARep').value = data.partyA.rep || '';
        document.getElementById('partyATitle').value = data.partyA.title || '';
      }
      if (data.partyB) {
        document.getElementById('partyBName').value = data.partyB.name || '';
        document.getElementById('partyBTax').value = data.partyB.tax || '';
        document.getElementById('partyBPhone').value = data.partyB.phone || '';
        document.getElementById('partyBAddress').value = data.partyB.address || '';
        document.getElementById('partyBRep').value = data.partyB.rep || '';
        document.getElementById('partyBTitle').value = data.partyB.title || '';
        if (data.partyB.bank) document.getElementById('partyBBank').value = data.partyB.bank;
        document.getElementById('partyBAccount').value = data.partyB.account || '';
        document.getElementById('partyBAccName').value = data.partyB.accName || '';
      }
      if (Array.isArray(data.items) && data.items.length > 0) {
        const tbody = document.getElementById('contractItemsBody');
        tbody.innerHTML = '';
        data.items.forEach(item => addContractItemRow(item));
      }
      setContractMode(data.mode || 'service');
      recalcContract();
      showToast('Đã nạp thành công bản nháp Hợp đồng JSON.', 'success');
    } catch (err) {
      showToast('File JSON không hợp lệ hoặc bị hỏng.', 'error');
    }
  };
  reader.readAsText(file, 'utf-8');
}

// ============================================================
// TAB 4: BATCH TAX LOOKUP & CSV EXPORT
// ============================================================
async function runBatchLookup() {
  const rawInput = document.getElementById('batchInput').value.trim();
  if (!rawInput) {
    showToast('Vui lòng nhập danh sách Mã số thuế cần tra cứu.', 'error');
    return;
  }

  const lines = rawInput
    .split(/[\n,;]+/)
    .map(s => s.trim().replace(/[^0-9-]/g, ''))
    .filter(s => s.length >= 8);

  if (lines.length === 0) {
    showToast('Không tìm thấy Mã số thuế hợp lệ trong danh sách.', 'error');
    return;
  }

  if (lines.length > 3 && !state.isPro) {
    showToast(`Bản miễn phí hỗ trợ tối đa 3 MST/lần (bạn nhập ${lines.length} MST). Nâng cấp Pro để mở khóa 100 MST/lần.`, 'info');
    openProModal();
    return;
  }

  if (lines.length > 100) {
    showToast('Tối đa 100 MST cho mỗi đợt tra cứu để đảm bảo độ ổn định API.', 'error');
    return;
  }

  const btn = document.getElementById('btnRunBatch');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Đang truy vấn Cục Thuế...</span>';

  const tbody = document.getElementById('batchBody');
  tbody.innerHTML = '<tr><td colspan="5" class="empty-table-state">Đang truy vấn trực tiếp CSDL Cục Thuế...</td></tr>';

  state.batchResults = [];
  let successCount = 0;
  let failedCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const code = lines[i];
    try {
      const res = await fetch(`https://api.vietqr.io/v2/business/${encodeURIComponent(code)}`);
      const json = await res.json();
      if (json.code === '00' && json.data) {
        successCount++;
        state.batchResults.push({
          taxId: json.data.id || code,
          name: json.data.name || 'N/A',
          status: json.data.status || 'NNT đang hoạt động',
          address: json.data.address || 'N/A'
        });
      } else {
        failedCount++;
        state.batchResults.push({
          taxId: code,
          name: 'Không tìm thấy dữ liệu',
          status: 'Chưa có thông tin',
          address: 'N/A'
        });
      }
    } catch (e) {
      failedCount++;
      state.batchResults.push({
        taxId: code,
        name: 'Lỗi kết nối cổng API',
        status: 'Lỗi kết nối',
        address: e.message
      });
    }
  }

  tbody.innerHTML = '';
  state.batchResults.forEach((item, index) => {
    const isOk = item.status.toLowerCase().includes('hoạt động');
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="text-center tabular-nums">${index + 1}</td>
      <td class="mono-text font-bold tabular-nums">${escapeHtml(item.taxId)}</td>
      <td class="font-semibold">${escapeHtml(item.name)}</td>
      <td><span class="status-badge" style="background: ${isOk ? '#ecfdf5' : '#fef2f2'}; color: ${isOk ? '#065f46' : '#991b1b'};">${escapeHtml(item.status)}</span></td>
      <td style="font-size: 0.82rem; color: #475569;">${escapeHtml(item.address)}</td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById('batchStats').style.display = 'grid';
  document.getElementById('statTotal').innerText = lines.length;
  document.getElementById('statSuccess').innerText = successCount;
  document.getElementById('statFailed').innerText = failedCount;

  btn.disabled = false;
  btn.innerHTML = originalHtml;
  showToast(`Hoàn tất tra cứu ${lines.length} MST (${successCount} thành công).`, 'success');
}

function clearBatch() {
  document.getElementById('batchInput').value = '';
  document.getElementById('batchBody').innerHTML = '<tr><td colspan="5" class="empty-table-state">Chưa có dữ liệu tra cứu hàng loạt. Nhập danh sách MST phía trên và bấm "Bắt đầu tra cứu hàng loạt".</td></tr>';
  document.getElementById('batchStats').style.display = 'none';
  state.batchResults = [];
}

function exportBatchCSV() {
  if (!state.batchResults || state.batchResults.length === 0) {
    showToast('Chưa có kết quả để xuất file CSV.', 'error');
    return;
  }

  let csvContent = '\uFEFF';
  csvContent += '"STT","Mã số thuế","Tên Doanh Nghiệp","Trạng Thái","Địa Chỉ Trụ Sở"\n';

  state.batchResults.forEach((r, idx) => {
    const cleanTax = (r.taxId || '').replace(/"/g, '""');
    const cleanName = (r.name || '').replace(/"/g, '""');
    const cleanStatus = (r.status || '').replace(/"/g, '""');
    const cleanAddr = (r.address || '').replace(/"/g, '""');
    csvContent += `"${idx + 1}","${cleanTax}","${cleanName}","${cleanStatus}","${cleanAddr}"\n`;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `VektorBiz_TraCuuMST_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Đã xuất file CSV chuẩn Excel UTF-8 thành công.', 'success');
}

// ============================================================
// TAB 5: QUICK VIETQR GENERATOR & STANDEE
// ============================================================
function initQuickQr() {
  generateQuickQr();
}

function generateQuickQr() {
  const bankSelect = document.getElementById('quickBank');
  const accInput = document.getElementById('quickAccount');
  const nameInput = document.getElementById('quickAccName');
  const amountInput = document.getElementById('quickAmount');
  const templateSelect = document.getElementById('quickTemplate');
  const memoInput = document.getElementById('quickMemo');

  if (!bankSelect || !accInput) return;

  const bank = bankSelect.value || 'MB';
  const account = accInput.value.trim() || '0363936912';
  const accName = nameInput ? nameInput.value.trim().toUpperCase() : '';
  const amount = amountInput ? parseInt(amountInput.value, 10) : 0;
  const template = templateSelect ? templateSelect.value : 'compact2';
  const memo = memoInput ? memoInput.value.trim() : '';

  let url = `https://img.vietqr.io/image/${bank}-${account}-${template}.png`;
  const params = [];
  if (amount && !isNaN(amount) && amount > 0) params.push(`amount=${amount}`);
  if (memo) params.push(`addInfo=${encodeURIComponent(memo)}`);
  if (accName) params.push(`accountName=${encodeURIComponent(accName)}`);
  if (params.length > 0) url += '?' + params.join('&');

  const qrImg = document.getElementById('quickQrImg');
  if (qrImg) qrImg.src = url;

  const displayBank = document.getElementById('quickDisplayBank');
  if (displayBank) {
    const selectedText = bankSelect.options[bankSelect.selectedIndex]?.text || bank;
    displayBank.innerText = selectedText.split(' - ')[0] || bank;
  }

  const displayAcc = document.getElementById('quickDisplayAcc');
  if (displayAcc) displayAcc.innerText = account;

  const displayNameRow = document.getElementById('quickDisplayNameRow');
  const displayName = document.getElementById('quickDisplayName');
  if (displayNameRow && displayName) {
    displayNameRow.style.display = accName ? 'flex' : 'none';
    if (accName) displayName.innerText = accName;
  }

  const displayAmountRow = document.getElementById('quickDisplayAmountRow');
  const displayAmount = document.getElementById('quickDisplayAmount');
  if (displayAmountRow && displayAmount) {
    const hasAmt = amount && !isNaN(amount) && amount > 0;
    displayAmountRow.style.display = hasAmt ? 'flex' : 'none';
    if (hasAmt) displayAmount.innerText = formatVnd(amount);
  }

  const displayMemoRow = document.getElementById('quickDisplayMemoRow');
  const displayMemo = document.getElementById('quickDisplayMemo');
  if (displayMemoRow && displayMemo) {
    displayMemoRow.style.display = memo ? 'flex' : 'none';
    if (memo) displayMemo.innerText = memo;
  }
}

function setQuickAmount(val) {
  const amountInput = document.getElementById('quickAmount');
  if (amountInput) {
    amountInput.value = val > 0 ? val : '';
    generateQuickQr();
  }
}

function downloadQuickQrImage() {
  const img = document.getElementById('quickQrImg');
  if (!img || !img.src) return;
  const a = document.createElement('a');
  a.href = img.src;
  a.target = '_blank';
  const bank = document.getElementById('quickBank')?.value || 'MB';
  const acc = document.getElementById('quickAccount')?.value || '0363936912';
  a.download = `VietQR_${bank}_${acc}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast('Đang mở ảnh VietQR để tải xuống.', 'success');
}

function printQuickQrStandee() {
  const bank = escapeHtml(document.getElementById('quickDisplayBank')?.innerText || 'MBBank');
  const acc = escapeHtml(document.getElementById('quickDisplayAcc')?.innerText || '0363936912');
  const name = escapeHtml(document.getElementById('quickDisplayName')?.innerText || '');
  const amount = escapeHtml(document.getElementById('quickDisplayAmount')?.innerText || '');
  const memo = escapeHtml(document.getElementById('quickDisplayMemo')?.innerText || '');
  const qrSrc = escapeHtml(document.getElementById('quickQrImg')?.src || '');

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    showToast('Vui lòng cho phép mở cửa sổ mới để in bảng Standee QR.', 'error');
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8">
      <title>Bảng Quét Mã VietQR - ${bank} ${acc}</title>
      <style>
        @page { size: A4 portrait; margin: 20mm; }
        body { font-family: "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 90vh; margin: 0; padding: 20px; background: #fff; color: #0f172a; }
        .standee-card { width: 420px; max-width: 92%; border: 2px solid #0f172a; border-radius: 20px; padding: 28px; text-align: center; background: #ffffff; }
        .header-title { font-size: 20px; font-weight: 800; color: #2563eb; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
        .header-sub { font-size: 13px; color: #526075; margin-bottom: 18px; }
        .qr-frame { background: #fafaf8; border: 1.5px dashed #cbd5e1; border-radius: 14px; padding: 14px; display: inline-block; margin-bottom: 18px; }
        .qr-frame img { width: 270px; height: auto; display: block; }
        .info-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; text-align: left; font-size: 14px; }
        .info-table td { padding: 6px 4px; border-bottom: 1px solid #e2e8f0; }
        .info-table td.lbl { color: #526075; width: 40%; }
        .info-table td.val { font-weight: 700; color: #0f172a; text-align: right; font-variant-numeric: tabular-nums; }
        .info-table td.price { color: #059669; font-size: 16px; }
        .watermark { font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 8px; }
      </style>
    </head>
    <body>
      <div class="standee-card">
        <div class="header-title">QUÉT MÃ CHUYỂN KHOẢN 24/7</div>
        <div class="header-sub">Hỗ trợ tất cả ứng dụng Ngân hàng &amp; Ví điện tử (NAPAS 247)</div>
        <div class="qr-frame">
          <img src="${qrSrc}" alt="VietQR">
        </div>
        <table class="info-table">
          <tr><td class="lbl">Ngân hàng:</td><td class="val">${bank}</td></tr>
          <tr><td class="lbl">Số tài khoản:</td><td class="val" style="font-family: monospace;">${acc}</td></tr>
          ${name ? `<tr><td class="lbl">Chủ tài khoản:</td><td class="val">${name}</td></tr>` : ''}
          ${amount ? `<tr><td class="lbl">Số tiền:</td><td class="val price">${amount}</td></tr>` : ''}
          ${memo ? `<tr><td class="lbl">Nội dung CK:</td><td class="val" style="font-family: monospace;">${memo}</td></tr>` : ''}
        </table>
        <div class="watermark">
          Tạo miễn phí tại <strong>VektorBiz VN</strong> &bull; biz.ecosy.pro
        </div>
      </div>
      <script>
        window.onload = function() {
          setTimeout(function() { window.print(); }, 400);
        };
      <\/script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

function copyQuickQrLink() {
  const img = document.getElementById('quickQrImg');
  if (img && img.src) {
    copyText(img.src, 'link ảnh VietQR');
  }
}

// CommonJS export for automated Node.js unit tests (verify_vektorbiz.py)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    computeProKeyChecksum,
    verifyProKey,
    numberToVietnameseWords,
    calculateInstallments,
    buildContractPaymentMemo,
    buildProReceiptTemplate,
    buildProReceiptMailto,
    buildBizReceiptPayload,
    resolveHashRoute
  };
}
