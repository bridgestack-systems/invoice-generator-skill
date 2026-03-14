# InvoicePro — Professional Invoice Generator

A clean, fully client-side invoice generator built with vanilla HTML, CSS, and JavaScript. No backend, no build step, no API keys — just open `index.html` and start creating invoices.

---

## Features

- **Invoice form** — company info, client info, invoice number (auto-generated), issue date, due date, currency, and payment terms
- **Dynamic line items** — add/remove rows with smooth animations; qty × rate auto-calculates the amount
- **Discount & tax** — percentage-based discount and tax with live calculation
- **PDF export** — professional A4 PDF via jsPDF + autoTable (downloaded instantly in-browser)
- **Save & load** — save named invoices to `localStorage`; load them back at any time
- **Auto-save draft** — from section and settings are auto-saved as you type
- **Live preview** — split-panel preview updates in real-time as you fill the form
- **Mobile responsive** — single-column layout on small screens

---

## Quick Start

1. Clone or download this repository.
2. Open `index.html` in any modern browser (Chrome, Firefox, Safari, Edge).
3. That's it — no install, no server needed.

```bash
# Optional: serve with a local dev server (avoids browser file:// restrictions)
npx serve .
# or
python3 -m http.server 8080
```

---

## File Structure

```
invoice-generator/
├── index.html      # App shell & layout
├── style.css       # All styles (CSS custom properties, responsive)
├── script.js       # All JS logic (state, calculations, PDF, localStorage)
├── .gitignore
└── README.md
```

---

## Usage

### Creating an invoice
1. Fill in **From** (your business) and **Bill To** (client) sections.
2. Set invoice number, issue date, and due date.
3. Add line items — type a description, quantity, and rate; the amount calculates automatically.
4. Optionally add a discount % and/or tax %.
5. Add payment instructions in the **Notes** field.

### Exporting PDF
Click **Export PDF** (header or bottom bar). The PDF is generated entirely in-browser and downloaded immediately.

### Saving invoices
Click **Save Draft** to save the current invoice. Retrieve it later via the **Saved** button in the header.

### Preview mode
Click **Preview** to open a live side-by-side preview that mirrors what the PDF will look like.

---

## Screenshot Description

The app has a two-column layout on desktop:
- **Left column**: stacked cards for "From", "Bill To", "Invoice Details", "Line Items", and totals/notes
- **Right column** (preview mode): a white A4-style invoice preview with your branding, client info, a dark-header table, and a blue gradient total

Color scheme: blues (`#2563eb`) for accents and totals, grays for structure, white card surfaces on a light gray background.

---

## Tech Stack

| Layer      | Technology                                      |
|------------|-------------------------------------------------|
| Markup     | Semantic HTML5                                  |
| Styling    | Pure CSS (custom properties, flexbox, grid)     |
| Logic      | Vanilla JavaScript (ES2020, no frameworks)      |
| PDF        | [jsPDF](https://github.com/parallax/jsPDF) + [jspdf-autotable](https://github.com/simonbengtsson/jsPDF-AutoTable) via CDN |
| Storage    | Browser `localStorage`                          |

---

## Browser Support

Chrome 90+, Firefox 88+, Safari 14+, Edge 90+. Requires JavaScript enabled.
