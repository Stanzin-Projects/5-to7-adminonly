import { jsPDF } from "jspdf";

export interface ReportTable {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: (string | number)[][];
  summary?: { label: string; value: string }[];
  footer?: string;
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function exportCSV(filename: string, table: ReportTable) {
  const escape = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines: string[] = [];
  lines.push(escape(table.title));
  if (table.subtitle) lines.push(escape(table.subtitle));
  lines.push("");
  lines.push(table.columns.map(escape).join(","));
  for (const row of table.rows) lines.push(row.map(escape).join(","));
  if (table.summary?.length) {
    lines.push("");
    for (const s of table.summary) lines.push(`${escape(s.label)},${escape(s.value)}`);
  }
  const csv = "\uFEFF" + lines.join("\r\n");
  downloadBlob(
    filename.endsWith(".csv") ? filename : `${filename}.csv`,
    new Blob([csv], { type: "text/csv;charset=utf-8;" })
  );
}

function truncate(doc: jsPDF, text: string, width: number): string {
  let t = String(text ?? "");
  if (doc.getTextWidth(t) <= width) return t;
  while (t.length > 1 && doc.getTextWidth(t + "…") > width) t = t.slice(0, -1);
  return t + "…";
}

export function exportPDF(filename: string, table: ReportTable, company = "5to7 India") {
  const landscape = table.columns.length > 6;
  const doc = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;
  const usable = pageW - margin * 2;

  const numeric = table.columns.map((_, i) =>
    table.rows.length > 0 &&
    table.rows.every((r) => {
      const v = r[i];
      return v === "" || typeof v === "number" || /^[-+]?[₹\d,.\s%hA-Za-z/]+$/.test(String(v));
    })
  );

  const weights = table.columns.map((c, i) => {
    const sample = table.rows.slice(0, 60).map((r) => String(r[i] ?? "").length);
    const maxLen = Math.max(c.length, ...sample, 6);
    return Math.min(34, Math.max(7, maxLen));
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => (w / totalWeight) * usable);

  const drawHead = (y: number) => {
    doc.setFillColor(247, 243, 236);
    doc.rect(margin, y, usable, 20, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(90, 82, 71);
    let x = margin;
    table.columns.forEach((c, i) => {
      const text = truncate(doc, c.toUpperCase(), widths[i] - 10);
      if (numeric[i]) doc.text(text, x + widths[i] - 6, y + 13, { align: "right" });
      else doc.text(text, x + 5, y + 13);
      x += widths[i];
    });
    doc.setDrawColor(214, 203, 187);
    doc.setLineWidth(0.6);
    doc.line(margin, y + 20, margin + usable, y + 20);
    return y + 20;
  };

  const pageHeader = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(163, 66, 29);
    doc.text(company.toUpperCase(), margin, margin + 6);
    doc.setTextColor(23, 19, 15);
    doc.setFontSize(16);
    doc.text(table.title, margin, margin + 28);
    let y = margin + 42;
    if (table.subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(110, 101, 89);
      doc.text(table.subtitle, margin, y);
      y += 13;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(140, 131, 119);
    doc.text(`Generated ${new Date().toLocaleString("en-IN")}`, margin, y);
    y += 14;

    if (table.summary?.length) {
      doc.setFontSize(8.5);
      let sx = margin;
      for (const s of table.summary) {
        const label = `${s.label}: `;
        const value = s.value;
        doc.setTextColor(120, 111, 99);
        const lw = doc.getTextWidth(label);
        doc.text(label, sx, y + 4);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(23, 19, 15);
        doc.text(value, sx + lw, y + 4);
        doc.setFont("helvetica", "normal");
        sx += lw + doc.getTextWidth(value) + 18;
      }
      y += 16;
    }
    return y + 6;
  };

  let y = pageHeader();
  y = drawHead(y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  for (let r = 0; r < table.rows.length; r++) {
    if (y > pageH - 54) {
      doc.addPage();
      y = pageHeader();
      y = drawHead(y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
    }
    if (r % 2 === 1) {
      doc.setFillColor(251, 248, 243);
      doc.rect(margin, y, usable, 17, "F");
    }
    doc.setTextColor(38, 32, 26);
    let x = margin;
    table.rows[r].forEach((cell, i) => {
      const text = truncate(doc, String(cell ?? ""), widths[i] - 10);
      if (numeric[i]) doc.text(text, x + widths[i] - 6, y + 12, { align: "right" });
      else doc.text(text, x + 5, y + 12);
      x += widths[i];
    });
    y += 17;
  }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(230, 221, 207);
    doc.setLineWidth(0.6);
    doc.line(margin, pageH - 34, pageW - margin, pageH - 34);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(150, 141, 129);
    doc.text(table.footer || "5to7 India — internal management report. Confidential.", margin, pageH - 22);
    doc.text(`Page ${p} of ${pages}`, pageW - margin, pageH - 22, { align: "right" });
  }

  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

export function exportJSON(filename: string, data: string) {
  downloadBlob(filename.endsWith(".json") ? filename : `${filename}.json`, new Blob([data], { type: "application/json" }));
}
