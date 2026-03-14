/* =========================================================
   InvoicePro — script.js
   Professional invoice generator functionality
   ========================================================= */

'use strict';

// ---- State ----
const state = {
  lineItems: [],
  nextItemId: 1,
  autosaveTimer: null,
  previewOpen: false,
};

// ---- Currency symbols ----
const SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: '$', AUD: '$' };

// ---- DOM refs ----
const $ = id => document.getElementById(id);
const lineItemsBody    = $('line-items-body');
const subtotalDisplay  = $('subtotal-display');
const taxAmountDisplay = $('tax-amount');
const discountAmountDisplay = $('discount-amount');
const totalDisplay     = $('total-display');
const invoicePreview   = $('invoice-preview');
const appMain          = document.querySelector('.app-main');
const previewPanel     = $('preview-panel');
const formPanel        = $('form-panel');

// =========================================================
// INIT
// =========================================================
document.addEventListener('DOMContentLoaded', () => {
  setTodayDates();
  generateInvoiceNumber();
  addLineItem('Website Design', 1, 1200);
  addLineItem('SEO Optimization', 3, 350);
  addLineItem('Monthly Maintenance', 1, 150);
  loadDraft();
  bindEvents();
  scheduleAutosave();
  recalculate();
});

// =========================================================
// DATE HELPERS
// =========================================================
function toDateInputValue(d) {
  return d.toISOString().split('T')[0];
}

function setTodayDates() {
  const today = new Date();
  const due   = new Date();
  due.setDate(due.getDate() + 30);
  $('invoice-date').value = toDateInputValue(today);
  $('due-date').value     = toDateInputValue(due);
}

// =========================================================
// INVOICE NUMBER
// =========================================================
function generateInvoiceNumber() {
  const stored = localStorage.getItem('inv_counter') || '0';
  const next   = (parseInt(stored, 10) + 1).toString().padStart(4, '0');
  $('invoice-number').value = `INV-${next}`;
}

function incrementInvoiceCounter() {
  const current = ($('invoice-number').value.match(/\d+$/) || ['0'])[0];
  const next = (parseInt(current, 10) + 1).toString().padStart(4, '0');
  localStorage.setItem('inv_counter', next);
}

// =========================================================
// LINE ITEMS
// =========================================================
function addLineItem(desc = '', qty = 1, rate = 0) {
  const id = state.nextItemId++;
  state.lineItems.push({ id, desc, qty, rate });

  const tr = document.createElement('tr');
  tr.className = 'line-item-row';
  tr.dataset.id = id;
  tr.innerHTML = `
    <td>
      <input type="text" class="col-desc-input" placeholder="Item description"
             value="${escHtml(desc)}" data-field="desc" data-id="${id}" />
    </td>
    <td>
      <input type="number" class="col-qty-input" min="0" step="any"
             value="${qty}" data-field="qty" data-id="${id}" />
    </td>
    <td>
      <input type="number" class="col-rate-input" min="0" step="0.01"
             value="${rate > 0 ? rate : ''}" placeholder="0.00" data-field="rate" data-id="${id}" />
    </td>
    <td><span class="amount-display" id="amt-${id}">${formatMoney(qty * rate)}</span></td>
    <td>
      <button class="btn btn-danger btn-remove-item" data-id="${id}" title="Remove row">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>
        </svg>
      </button>
    </td>`;
  lineItemsBody.appendChild(tr);

  // bind row inputs
  tr.querySelectorAll('input[data-field]').forEach(inp => {
    inp.addEventListener('input', onLineItemInput);
    inp.addEventListener('change', onLineItemInput);
  });
  tr.querySelector('.btn-remove-item').addEventListener('click', removeLineItem);
}

function removeLineItem(e) {
  const id  = parseInt(e.currentTarget.dataset.id);
  const row = lineItemsBody.querySelector(`tr[data-id="${id}"]`);
  if (!row) return;
  row.classList.add('removing');
  setTimeout(() => {
    state.lineItems = state.lineItems.filter(i => i.id !== id);
    row.remove();
    recalculate();
    triggerAutosave();
  }, 200);
}

function onLineItemInput(e) {
  const { id, field } = e.target.dataset;
  const item = state.lineItems.find(i => i.id === parseInt(id));
  if (!item) return;

  const val = e.target.value;
  if (field === 'desc') { item.desc = val; }
  else if (field === 'qty')  { item.qty  = parseFloat(val) || 0; }
  else if (field === 'rate') { item.rate = parseFloat(val) || 0; }

  const amt = item.qty * item.rate;
  const amtSpan = $(`amt-${id}`);
  if (amtSpan) amtSpan.textContent = formatMoney(amt);

  recalculate();
  triggerAutosave();
}

// =========================================================
// CALCULATIONS
// =========================================================
function getSymbol() {
  return SYMBOLS[$('currency').value] || '$';
}

function formatMoney(n) {
  const sym = getSymbol();
  return sym + parseFloat(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function recalculate() {
  const subtotal  = state.lineItems.reduce((s, i) => s + (i.qty * i.rate), 0);
  const discPct   = parseFloat($('discount').value) || 0;
  const taxPct    = parseFloat($('tax-rate').value) || 0;
  const discAmt   = subtotal * discPct / 100;
  const taxAmt    = (subtotal - discAmt) * taxPct / 100;
  const total     = subtotal - discAmt + taxAmt;

  subtotalDisplay.textContent        = formatMoney(subtotal);
  discountAmountDisplay.textContent  = `-${formatMoney(discAmt)}`;
  taxAmountDisplay.textContent       = formatMoney(taxAmt);
  totalDisplay.textContent           = formatMoney(total);

  // Update all row amount displays in case currency changed
  state.lineItems.forEach(i => {
    const el = $(`amt-${i.id}`);
    if (el) el.textContent = formatMoney(i.qty * i.rate);
  });

  if (state.previewOpen) updatePreview();
}

// =========================================================
// COLLECT FORM DATA
// =========================================================
function collectData() {
  return {
    from: {
      company: $('from-company').value.trim(),
      address: $('from-address').value.trim(),
      city:    $('from-city').value.trim(),
      state:   $('from-state').value.trim(),
      zip:     $('from-zip').value.trim(),
      email:   $('from-email').value.trim(),
      phone:   $('from-phone').value.trim(),
    },
    to: {
      company: $('to-company').value.trim(),
      address: $('to-address').value.trim(),
      city:    $('to-city').value.trim(),
      state:   $('to-state').value.trim(),
      zip:     $('to-zip').value.trim(),
      email:   $('to-email').value.trim(),
      phone:   $('to-phone').value.trim(),
    },
    invoiceNumber: $('invoice-number').value.trim(),
    invoiceDate:   $('invoice-date').value,
    dueDate:       $('due-date').value,
    currency:      $('currency').value,
    paymentTerms:  $('payment-terms').value,
    notes:         $('notes').value.trim(),
    taxRate:       parseFloat($('tax-rate').value) || 0,
    discountRate:  parseFloat($('discount').value) || 0,
    lineItems:     state.lineItems.map(i => ({ ...i })),
  };
}

// =========================================================
// FORM VALIDATION
// =========================================================
function validate(data) {
  let valid = true;
  const errors = {
    'from-company': '',
    'to-company':   '',
    'invoice-number': '',
  };
  if (!data.from.company) { errors['from-company'] = 'Company name is required.'; valid = false; }
  if (!data.to.company)   { errors['to-company']   = 'Client name is required.'; valid = false; }
  if (!data.invoiceNumber){ errors['invoice-number'] = 'Invoice number is required.'; valid = false; }

  // clear all errors first
  document.querySelectorAll('.field-error').forEach(e => { e.textContent = ''; });
  document.querySelectorAll('input.invalid').forEach(e => e.classList.remove('invalid'));

  if (!valid) {
    Object.entries(errors).forEach(([field, msg]) => {
      const errEl = $(`err-${field}`);
      const inp   = $(field);
      if (msg && errEl) errEl.textContent = msg;
      if (msg && inp) inp.classList.add('invalid');
    });
    toast('Please fill in the required fields.', 'error');
  }
  return valid;
}

// =========================================================
// PREVIEW
// =========================================================
function togglePreview() {
  state.previewOpen = !state.previewOpen;
  if (state.previewOpen) {
    previewPanel.classList.add('visible');
    appMain.classList.add('preview-open');
    updatePreview();
  } else {
    previewPanel.classList.remove('visible');
    appMain.classList.remove('preview-open');
  }
}

function updatePreview() {
  const d = collectData();
  const subtotal = d.lineItems.reduce((s, i) => s + (i.qty * i.rate), 0);
  const discAmt  = subtotal * d.discountRate / 100;
  const taxAmt   = (subtotal - discAmt) * d.taxRate / 100;
  const total    = subtotal - discAmt + taxAmt;
  const sym      = SYMBOLS[d.currency] || '$';
  const fmt      = n => sym + parseFloat(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const fromAddr = [d.from.address, [d.from.city, d.from.state, d.from.zip].filter(Boolean).join(', ')].filter(Boolean).join('\n');
  const toAddr   = [d.to.address, [d.to.city, d.to.state, d.to.zip].filter(Boolean).join(', ')].filter(Boolean).join('\n');

  invoicePreview.innerHTML = `
    <div class="preview-top">
      <div class="preview-from">
        <div class="preview-company-name">${escHtml(d.from.company || 'Your Company')}</div>
        <div class="preview-address">${escHtml(fromAddr).replace(/\n/g,'<br/>')}
          ${d.from.email ? `<br/>${escHtml(d.from.email)}` : ''}
          ${d.from.phone ? `<br/>${escHtml(d.from.phone)}` : ''}
        </div>
      </div>
      <div class="preview-invoice-meta">
        <div class="preview-invoice-label">INVOICE</div>
        <table class="preview-meta-table">
          <tr><td>Invoice #</td><td>${escHtml(d.invoiceNumber || '—')}</td></tr>
          <tr><td>Date</td><td>${formatDate(d.invoiceDate)}</td></tr>
          <tr><td>Due</td><td>${formatDate(d.dueDate)}</td></tr>
          <tr><td>Terms</td><td>${escHtml(d.paymentTerms)}</td></tr>
        </table>
      </div>
    </div>
    <div class="preview-divider"></div>
    <div class="preview-bill-to">
      <div class="preview-bill-to-label">Bill To</div>
      <div class="preview-client-name">${escHtml(d.to.company || 'Client Name')}</div>
      <div class="preview-address">${escHtml(toAddr).replace(/\n/g,'<br/>')}
        ${d.to.email ? `<br/>${escHtml(d.to.email)}` : ''}
        ${d.to.phone ? `<br/>${escHtml(d.to.phone)}` : ''}
      </div>
    </div>
    <table class="preview-items">
      <thead>
        <tr>
          <th>Description</th>
          <th>Qty</th>
          <th>Rate</th>
          <th>Amount</th>
        </tr>
      </thead>
      <tbody>
        ${d.lineItems.length
          ? d.lineItems.map(i => `
            <tr>
              <td>${escHtml(i.desc || '—')}</td>
              <td style="text-align:right">${i.qty}</td>
              <td style="text-align:right">${fmt(i.rate)}</td>
              <td style="text-align:right">${fmt(i.qty * i.rate)}</td>
            </tr>`).join('')
          : '<tr><td colspan="4" style="text-align:center;color:#9ca3af;padding:20px">No line items</td></tr>'
        }
      </tbody>
      <tfoot>
        <tr><td colspan="3" class="foot-label">Subtotal</td><td class="foot-value">${fmt(subtotal)}</td></tr>
        ${d.discountRate > 0 ? `<tr><td colspan="3" class="foot-label">Discount (${d.discountRate}%)</td><td class="foot-value">-${fmt(discAmt)}</td></tr>` : ''}
        ${d.taxRate > 0 ? `<tr><td colspan="3" class="foot-label">Tax (${d.taxRate}%)</td><td class="foot-value">${fmt(taxAmt)}</td></tr>` : ''}
        <tr class="total-row-foot"><td colspan="3" class="total-label">TOTAL</td><td class="total-value">${fmt(total)}</td></tr>
      </tfoot>
    </table>
    ${d.notes ? `
    <div class="preview-notes">
      <div class="preview-notes-label">Notes</div>
      <div class="preview-notes-text">${escHtml(d.notes)}</div>
    </div>` : ''}
  `;
}

function formatDate(s) {
  if (!s) return '—';
  const [y, m, d] = s.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[parseInt(m)-1]} ${parseInt(d)}, ${y}`;
}

// =========================================================
// PDF GENERATION
// =========================================================
async function generatePDF() {
  const data = collectData();
  if (!validate(data)) return;

  // Show loading state
  const btns = [$('btn-generate-pdf'), $('btn-generate-pdf-bottom')];
  btns.forEach(b => {
    b.disabled = true;
    b.innerHTML = `<span class="spinner"></span> Generating…`;
  });

  // Small delay for UX
  await new Promise(r => setTimeout(r, 300));

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();  // 595
    const MARGIN = 48;
    const sym = SYMBOLS[data.currency] || '$';
    const fmt = n => sym + parseFloat(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

    // ---- Colors ----
    const BLUE   = [37, 99, 235];
    const DARK   = [17, 24, 39];
    const GRAY   = [107, 114, 128];
    const LGRAY  = [229, 231, 235];
    const WHITE  = [255, 255, 255];

    let y = MARGIN;

    // ---- Header band ----
    doc.setFillColor(...BLUE);
    doc.rect(0, 0, W, 8, 'F');

    // ---- FROM (left) ----
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(...DARK);
    doc.text(data.from.company || 'Your Company', MARGIN, y + 24);
    y += 30;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...GRAY);
    const fromLines = [
      data.from.address,
      [data.from.city, data.from.state, data.from.zip].filter(Boolean).join(', '),
      data.from.email,
      data.from.phone,
    ].filter(Boolean);
    fromLines.forEach(line => { doc.text(line, MARGIN, y + 10); y += 13; });

    // ---- INVOICE label (right) ----
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(32);
    doc.setTextColor(...BLUE);
    doc.text('INVOICE', W - MARGIN, 72, { align: 'right' });

    // ---- Invoice meta (right) ----
    const metaRows = [
      ['Invoice #', data.invoiceNumber || '—'],
      ['Date',      formatDate(data.invoiceDate)],
      ['Due Date',  formatDate(data.dueDate)],
      ['Terms',     data.paymentTerms],
    ];
    let metaY = 90;
    metaRows.forEach(([label, value]) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...GRAY);
      doc.text(label, W - MARGIN - 140, metaY);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...DARK);
      doc.text(value, W - MARGIN, metaY, { align: 'right' });
      metaY += 14;
    });

    // ---- Divider ----
    y = Math.max(y, metaY) + 16;
    doc.setFillColor(...BLUE);
    doc.rect(MARGIN, y, W - MARGIN * 2, 3, 'F');
    doc.setFillColor(219, 234, 254);
    doc.rect(MARGIN + (W - MARGIN*2) * 0.4, y, (W - MARGIN * 2) * 0.6, 3, 'F');
    y += 20;

    // ---- BILL TO ----
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text('BILL TO', MARGIN, y);
    y += 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...DARK);
    doc.text(data.to.company || '—', MARGIN, y);
    y += 13;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...GRAY);
    const toLines = [
      data.to.address,
      [data.to.city, data.to.state, data.to.zip].filter(Boolean).join(', '),
      data.to.email,
      data.to.phone,
    ].filter(Boolean);
    toLines.forEach(line => { doc.text(line, MARGIN, y); y += 12; });

    y += 16;

    // ---- Line items table ----
    const subtotal = data.lineItems.reduce((s, i) => s + i.qty * i.rate, 0);
    const discAmt  = subtotal * data.discountRate / 100;
    const taxAmt   = (subtotal - discAmt) * data.taxRate / 100;
    const total    = subtotal - discAmt + taxAmt;

    const tableBody = data.lineItems.map(i => [
      i.desc || '—',
      String(i.qty),
      fmt(i.rate),
      fmt(i.qty * i.rate),
    ]);

    const footRows = [];
    footRows.push([{ content: 'Subtotal', colSpan: 3, styles: { halign: 'right', textColor: GRAY, fontStyle: 'normal' } }, fmt(subtotal)]);
    if (data.discountRate > 0) {
      footRows.push([{ content: `Discount (${data.discountRate}%)`, colSpan: 3, styles: { halign: 'right', textColor: GRAY, fontStyle: 'normal' } }, `-${fmt(discAmt)}`]);
    }
    if (data.taxRate > 0) {
      footRows.push([{ content: `Tax (${data.taxRate}%)`, colSpan: 3, styles: { halign: 'right', textColor: GRAY, fontStyle: 'normal' } }, fmt(taxAmt)]);
    }
    footRows.push([{ content: 'TOTAL', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fontSize: 11, textColor: DARK } }, { content: fmt(total), styles: { fontStyle: 'bold', fontSize: 11, textColor: BLUE } }]);

    doc.autoTable({
      startY: y,
      margin: { left: MARGIN, right: MARGIN },
      head: [['Description', 'Qty', 'Rate', 'Amount']],
      body: tableBody,
      foot: footRows,
      theme: 'striped',
      headStyles: {
        fillColor: DARK,
        textColor: WHITE,
        fontStyle: 'bold',
        fontSize: 8,
      },
      bodyStyles: { fontSize: 9, textColor: DARK },
      footStyles: { fillColor: [249, 250, 251], textColor: DARK, fontSize: 9 },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { halign: 'right', cellWidth: 50 },
        2: { halign: 'right', cellWidth: 80 },
        3: { halign: 'right', cellWidth: 80 },
      },
      alternateRowStyles: { fillColor: [249, 250, 251] },
    });

    y = doc.lastAutoTable.finalY + 20;

    // ---- Notes ----
    if (data.notes) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...GRAY);
      doc.text('NOTES', MARGIN, y);
      y += 10;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(75, 85, 99);
      const noteLines = doc.splitTextToSize(data.notes, W - MARGIN * 2);
      doc.text(noteLines, MARGIN, y);
      y += noteLines.length * 12 + 16;
    }

    // ---- Footer ----
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(7);
      doc.setTextColor(...GRAY);
      doc.text(`Generated by InvoicePro  ·  Page ${i} of ${pageCount}`, W / 2, doc.internal.pageSize.getHeight() - 20, { align: 'center' });
    }

    doc.save(`Invoice-${data.invoiceNumber || 'draft'}.pdf`);
    incrementInvoiceCounter();
    toast('PDF downloaded successfully!', 'success');
  } catch (err) {
    console.error(err);
    toast('Failed to generate PDF. Please try again.', 'error');
  } finally {
    btns.forEach(b => {
      b.disabled = false;
      b.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Export PDF`;
    });
    $('pdf-btn-text') && ($('pdf-btn-text').textContent = 'Export PDF');
  }
}

// =========================================================
// SAVE / LOAD (localStorage)
// =========================================================
const DRAFT_KEY    = 'invpro_draft';
const INVOICES_KEY = 'invpro_saved';

function collectForStorage() {
  return {
    ...collectData(),
    _savedAt: Date.now(),
  };
}

function applyData(d) {
  // From
  $('from-company').value = d.from?.company || '';
  $('from-address').value = d.from?.address || '';
  $('from-city').value    = d.from?.city    || '';
  $('from-state').value   = d.from?.state   || '';
  $('from-zip').value     = d.from?.zip     || '';
  $('from-email').value   = d.from?.email   || '';
  $('from-phone').value   = d.from?.phone   || '';
  // To
  $('to-company').value   = d.to?.company   || '';
  $('to-address').value   = d.to?.address   || '';
  $('to-city').value      = d.to?.city      || '';
  $('to-state').value     = d.to?.state     || '';
  $('to-zip').value       = d.to?.zip       || '';
  $('to-email').value     = d.to?.email     || '';
  $('to-phone').value     = d.to?.phone     || '';
  // Invoice
  $('invoice-number').value = d.invoiceNumber || '';
  $('invoice-date').value   = d.invoiceDate   || '';
  $('due-date').value       = d.dueDate       || '';
  $('currency').value       = d.currency      || 'USD';
  $('payment-terms').value  = d.paymentTerms  || 'Net 30';
  $('notes').value          = d.notes         || '';
  $('tax-rate').value       = d.taxRate       || 0;
  $('discount').value       = d.discountRate  || 0;

  // Line items
  lineItemsBody.innerHTML = '';
  state.lineItems = [];
  state.nextItemId = 1;
  (d.lineItems || []).forEach(i => addLineItem(i.desc, i.qty, i.rate));
  recalculate();
}

function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(collectForStorage()));
    toast('Draft saved.', 'success');
  } catch {
    toast('Could not save draft.', 'error');
  }
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    // Only restore From section and settings from draft to avoid overwriting the sample items
    $('from-company').value = d.from?.company || '';
    $('from-address').value = d.from?.address || '';
    $('from-city').value    = d.from?.city    || '';
    $('from-state').value   = d.from?.state   || '';
    $('from-zip').value     = d.from?.zip     || '';
    $('from-email').value   = d.from?.email   || '';
    $('from-phone').value   = d.from?.phone   || '';
    $('currency').value     = d.currency      || 'USD';
  } catch { /* ignore */ }
}

function saveInvoice() {
  const data = collectData();
  if (!validate(data)) return;

  try {
    const list = getSavedInvoices();
    const existing = list.findIndex(i => i.invoiceNumber === data.invoiceNumber);
    const entry = { ...data, _savedAt: Date.now() };
    if (existing >= 0) list[existing] = entry;
    else list.unshift(entry);
    localStorage.setItem(INVOICES_KEY, JSON.stringify(list));
    toast(`Invoice ${data.invoiceNumber} saved!`, 'success');
    incrementInvoiceCounter();
  } catch {
    toast('Could not save invoice.', 'error');
  }
}

function getSavedInvoices() {
  try {
    return JSON.parse(localStorage.getItem(INVOICES_KEY) || '[]');
  } catch { return []; }
}

function openSavedModal() {
  const list  = getSavedInvoices();
  const modal = $('modal-saved');
  const body  = $('saved-invoices-list');
  const backdrop = $('modal-backdrop');

  if (!list.length) {
    body.innerHTML = '<div class="empty-state">No saved invoices yet.<br/>Fill in the form and click <strong>Save Draft</strong>.</div>';
  } else {
    body.innerHTML = list.map(inv => `
      <div class="saved-invoice-item" data-number="${escHtml(inv.invoiceNumber)}">
        <div class="saved-invoice-info">
          <strong>${escHtml(inv.invoiceNumber)} — ${escHtml(inv.to?.company || 'Unknown Client')}</strong>
          <span>${formatDate(inv.invoiceDate)} · ${formatMoney2(inv)} · ${escHtml(inv.currency || 'USD')}</span>
        </div>
        <div class="saved-invoice-actions">
          <button class="btn btn-secondary btn-sm btn-load-inv" data-number="${escHtml(inv.invoiceNumber)}">Load</button>
          <button class="btn btn-ghost btn-sm btn-del-inv" data-number="${escHtml(inv.invoiceNumber)}">Delete</button>
        </div>
      </div>`).join('');

    body.querySelectorAll('.btn-load-inv').forEach(b => b.addEventListener('click', e => {
      const num = e.currentTarget.dataset.number;
      const inv = getSavedInvoices().find(i => i.invoiceNumber === num);
      if (inv) { applyData(inv); closeModal(); toast(`Loaded invoice ${num}`, 'info'); }
    }));
    body.querySelectorAll('.btn-del-inv').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const num = e.currentTarget.dataset.number;
      const list = getSavedInvoices().filter(i => i.invoiceNumber !== num);
      localStorage.setItem(INVOICES_KEY, JSON.stringify(list));
      toast(`Deleted ${num}`, 'info');
      openSavedModal();
    }));
  }

  modal.hidden    = false;
  backdrop.hidden = false;
}

function formatMoney2(inv) {
  const sym = SYMBOLS[inv.currency] || '$';
  const items = inv.lineItems || [];
  const sub  = items.reduce((s, i) => s + (i.qty * i.rate), 0);
  const disc = sub * (inv.discountRate || 0) / 100;
  const tax  = (sub - disc) * (inv.taxRate || 0) / 100;
  return sym + (sub - disc + tax).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function closeModal() {
  $('modal-saved').hidden    = true;
  $('modal-backdrop').hidden = true;
}

function newInvoice() {
  if (!confirm('Start a new invoice? Unsaved changes will be lost.')) return;
  lineItemsBody.innerHTML = '';
  state.lineItems = [];
  state.nextItemId = 1;

  ['from-company','from-address','from-city','from-state','from-zip','from-email','from-phone',
   'to-company','to-address','to-city','to-state','to-zip','to-email','to-phone',
   'notes'].forEach(id => { $(id).value = ''; });
  $('currency').value = 'USD';
  $('payment-terms').value = 'Net 30';
  $('tax-rate').value = 0;
  $('discount').value = 0;

  setTodayDates();
  generateInvoiceNumber();
  addLineItem();
  recalculate();
  toast('New invoice created.', 'info');
}

// =========================================================
// AUTOSAVE
// =========================================================
function triggerAutosave() {
  clearTimeout(state.autosaveTimer);
  state.autosaveTimer = setTimeout(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(collectForStorage()));
  }, 1500);
}

function scheduleAutosave() {
  // Bind all form inputs for autosave
  document.querySelectorAll('input, select, textarea').forEach(el => {
    el.addEventListener('input', triggerAutosave);
    el.addEventListener('change', triggerAutosave);
  });
}

// =========================================================
// TOAST
// =========================================================
function toast(msg, type = 'info') {
  const icons = {
    success: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>',
    error:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    info:    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
  };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = (icons[type] || '') + escHtml(msg);
  $('toast-container').appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 220);
  }, 3000);
}

// =========================================================
// EVENTS
// =========================================================
function bindEvents() {
  $('btn-add-item').addEventListener('click', () => { addLineItem(); recalculate(); });
  $('btn-generate-pdf').addEventListener('click', generatePDF);
  $('btn-generate-pdf-bottom').addEventListener('click', generatePDF);
  $('btn-preview').addEventListener('click', togglePreview);
  $('btn-close-preview').addEventListener('click', togglePreview);
  $('btn-save-draft').addEventListener('click', saveInvoice);   // save = save to named invoices
  $('btn-saved-invoices').addEventListener('click', openSavedModal);
  $('btn-new-invoice').addEventListener('click', newInvoice);
  $('btn-close-modal').addEventListener('click', closeModal);
  $('modal-backdrop').addEventListener('click', closeModal);
  $('btn-regen-number').addEventListener('click', generateInvoiceNumber);
  $('tax-rate').addEventListener('input', recalculate);
  $('discount').addEventListener('input', recalculate);
  $('currency').addEventListener('change', recalculate);

  // Update preview in real-time when visible
  document.querySelectorAll('input, select, textarea').forEach(el => {
    el.addEventListener('input',  () => { if (state.previewOpen) updatePreview(); });
    el.addEventListener('change', () => { if (state.previewOpen) updatePreview(); });
  });
}

// =========================================================
// UTILITY
// =========================================================
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
