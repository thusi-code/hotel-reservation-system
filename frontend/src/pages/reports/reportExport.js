import { getReport } from "@/services/reports.service";
import { hotelZone } from "../reservations/stayDates";
import { statuses, money } from "../reservations/reservationOptions";

function csvCell(value) {
    const text = String(value ?? "");
    const safe = /^[\s\u200B]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
}

async function exportCsv(model, data, signal) {
    const chunks = ["\uFEFF", model.columns.map(([, label]) => csvCell(label)).join(",") + "\r\n"];
    let count = 0;
    let page = 1;
    while (count < data.total) {
        const batch = data.total === data.records.length ? data : await getReport({
            kind: "reservations", ...data.filters, batch: "csv", page
        }, signal);
        if (batch.total !== data.total || batch.revision !== data.revision || !batch.records.length ||
            count + batch.records.length > data.total) {
            throw new DOMException("Reservations changed during export. The report is refreshing. Please export again.", "ReportChanged");
        }
        chunks.push(batch.records.map(row => model.columns.map(([key]) => {
            if (["total_nights", "nightly_rate_snapshot", "total_amount"].includes(key)) return row[key];
            return csvCell(key === "status" ? statuses[row.status].label : row[key]);
        }).join(",") + "\r\n").join(""));
        count += batch.records.length;
        page++;
    }
    if (signal.aborted) return;
    const url = URL.createObjectURL(new Blob(chunks, { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    try {
        link.href = url;
        link.download = model.filename + ".csv";
        document.body.appendChild(link);
        link.click();
    } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
}

function drawDonut(doc, points, y) {
    const total = points.reduce((sum, item) => sum + item.value, 0);
    let angle = -Math.PI / 2;
    const x = 105;
    for (const item of points) {
        const arc = 2 * Math.PI * item.value / total;
        const steps = Math.ceil(arc * 32);
        doc.setFillColor(item.fill);
        for (let i = 0; i < steps; i++) {
            const next = angle + arc / steps;
            doc.triangle(x, y, x + 19 * Math.cos(angle), y + 19 * Math.sin(angle),
                x + 19 * Math.cos(next), y + 19 * Math.sin(next), "F");
            angle = next;
        }
    }
    doc.setFillColor("#ffffff").circle(x, y, 11, "F");
}

function drawTrend(doc, chart, y) {
    const { points, color, type, currency } = chart;
    const peak = Math.max(...points.map(p => p.value));
    const step = 144 / points.length;
    const axis = y + 35;
    doc.setFontSize(8).setTextColor("#475569");
    for (let i = 0; i <= 2; i++) {
        const level = peak * i / 2;
        const label = currency ? money(level) : Number(level.toFixed(2)).toString();
        doc.text(label, 46, axis - i * 16 + 1, { align: "right" });
        doc.setDrawColor("#e2e8f0").line(49, axis - i * 16, 193, axis - i * 16);
    }
    doc.setDrawColor(color).setFillColor(color).setLineWidth(0.55);
    let previous;
    points.forEach(({ label, value }, i) => {
        const x = 49 + step * (i + 0.5);
        const top = axis - 32 * value / peak;
        if (type === "bar") {
            const width = Math.min(12, step * 0.75);
            doc.rect(x - width / 2, top, width, axis - top, "F");
        } else if (previous) doc.line(...previous, x, top);
        if (!i || i === points.length - 1 || (i % Math.ceil(points.length / 6) === 0 && i < points.length - points.length / 7 - 1)) {
            doc.text(label.slice(5), x, axis + 5, { align: "center" });
        }
        previous = [x, top];
    });
    doc.setLineWidth(0.2);
}

async function exportPdf(model, manager, signal) {
    const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
    if (signal.aborted) return;
    const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
    const generated = new Date().toLocaleString("en-GB", { timeZone: hotelZone });
    let y = 24;
    function space(height) {
        if (y + height <= 278) return;
        doc.addPage();
        y = 24;
    }
    function heading(title) {
        doc.setFont("helvetica", "bold").setFontSize(12).setTextColor("#38247a").text(title, 14, y);
        doc.setFont("helvetica", "normal");
        y += 5;
    }
    function paragraph(text) {
        doc.setFontSize(9).setTextColor("#334155");
        const lines = doc.splitTextToSize(text, 180);
        space(lines.length * 4 + 4);
        doc.text(lines, 14, y);
        y += lines.length * 4 + 3;
    }
    function table(head, body, options = {}) {
        autoTable(doc, {
            head: [head], body, startY: y, showHead: "everyPage", rowPageBreak: "avoid",
            margin: { top: 23, bottom: 19, left: 14, right: 14 },
            styles: { fontSize: 8, cellPadding: 2, overflow: "linebreak" },
            headStyles: { fillColor: "#5135a1" }, alternateRowStyles: { fillColor: "#f5f3ff" }, ...options
        });
        y = doc.lastAutoTable.finalY + 9;
    }
    heading(model.title);
    paragraph(model.period + "  |  " + model.room);
    paragraph("Generated " + generated + " (Asia/Colombo)  |  Manager " + manager);
    table(["Summary", "Value"], model.metrics.map(([key, label, format = String]) => [label, format(model.summary[key])]));
    paragraph(model.policy);
    for (const chart of model.charts) {
        const { points, title, type, currency } = chart;
        space(type === "donut" ? 77 : 59);
        heading(title);
        if (!points.some(p => p.value)) {
            paragraph("No activity for this selection.");
        } else if (type === "donut") {
            drawDonut(doc, points, y + 20);
            y += 43;
            table(["", "Category", currency ? "Revenue (LKR)" : "Count"],
                points.map(p => ["", p.label, currency ? money(p.value) : p.value]), {
                    columnStyles: { 0: { cellWidth: 6 } },
                    didParseCell: cell => {
                        if (cell.section === "body" && !cell.column.index) cell.cell.styles.fillColor = points[cell.row.index].fill;
                    }
                });
        } else if (type === "horizontal") {
            const peak = points.reduce((max, p) => Math.max(max, p.value), 0);
            table(["Room type", "Booked", "Distribution"], points.map(p => [p.label, p.value, ""]), {
                columnStyles: { 2: { cellWidth: 82 } },
                didDrawCell: ({ section, column, row, cell }) => {
                    if (section === "body" && column.index === 2) doc.setFillColor(chart.color)
                        .rect(cell.x + 2, cell.y + 2, 78 * points[row.index].value / peak, 3, "F");
                }
            });
        } else {
            drawTrend(doc, chart, y);
            y += 51;
        }
    }
    space(32);
    heading("Report details");
    if (model.rows.length) table(model.columns.map(([, label]) => label),
        model.rows.map(row => model.columns.map(([key, , format = String]) => format(row[key]))));
    else paragraph("No matching records.");
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFillColor("#38247a").rect(0, 0, 210, 15, "F");
        doc.setTextColor("#ffffff").setFontSize(10).text("Hotel Reservation   /   " + model.title, 14, 10);
        doc.setFontSize(8).setTextColor("#64748b").text(model.period, 14, 287);
        doc.text("Page " + i + " of " + pages, 196, 287, { align: "right" });
    }
    doc.save(model.filename + ".pdf");
}

export function exportReport(kind, model, data, manager, signal) {
    return kind === "reservations" ? exportCsv(model, data, signal) : exportPdf(model, manager, signal);
}
