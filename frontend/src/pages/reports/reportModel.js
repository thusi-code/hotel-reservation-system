import { hotelToday, validDate } from "../reservations/stayDates";
import { money, statuses } from "../reservations/reservationOptions";
import { formatDate } from "../guests/format";

export const periods = ["Today", "Yesterday", "Specific Date", "This Week", "This Month",
    "Last Month", "This Year", "Custom Date Range"];

export function reportDates({ period, start, end }) {
    const today = hotelToday();
    const date = new Date(today);
    const iso = d => d.toISOString().slice(0, 10);
    const offset = days => iso(new Date(+date + days * 86400000));
    const month = (delta, day) => iso(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + delta, day)));
    const monday = -((date.getUTCDay() + 6) % 7);
    const year = today.slice(0, 4);
    const range = {
        Today: [today, today],
        Yesterday: [offset(-1), offset(-1)],
        "Specific Date": [start, start],
        "This Week": [offset(monday), offset(monday + 6)],
        "This Month": [month(0, 1), month(1, 0)],
        "Last Month": [month(-1, 1), month(0, 0)],
        "This Year": [year + "-01-01", year + "-12-31"],
        "Custom Date Range": [start, end]
    };
    if (!periods.includes(period)) return null;
    const [first, last] = range[period];
    if (!validDate(first) || !validDate(last) || first > last ||
        Date.parse(last) - Date.parse(first) > 365 * 86400000) return null;
    return { start: first, end: last };
}

const guestColumns = [
    ["booking_reference", "Booking Reference"], ["full_name", "Guest Name"],
    ["room_number", "Room Number"], ["room_type_name", "Room Type"],
    ["arrival_date", "Arrival Date", formatDate], ["departure_date", "Departure Date", formatDate]
];
const status = ["status", "Reservation Status", value => statuses[value].label];
const nights = ["total_nights", "Total Nights"];
export const reservationColumns = [...guestColumns, nights, ["nightly_rate_snapshot", "Nightly Rate Snapshot", money],
    ["total_amount", "Total Amount", money], status, ["created_date", "Created Date", formatDate]];
const percent = value => value + "%";
const rooms = ["rooms", "Total Rooms"];
const values = [
    ["estimated", "Estimated Room Revenue", money], ["checked_out", "Completed Stay Value", money],
    ["checked_in", "Checked-in Stay Value", money], ["confirmed", "Confirmed Booking Value", money]
];
const colors = ["#7c3aed", "#0d9488", "#2563eb", "#db2777", "#d97706", "#475569"];
const statusColors = ["#2563eb", "#059669", "#64748b", "#dc2626"];

function distribution(title, items, currency = false) {
    return { title, type: "donut", currency, points: items.map(([label, value], i) =>
        ({ label, value: Number(value), fill: colors[i % colors.length] })) };
}

function trend(title, data, field, type = "line", color = colors[0]) {
    return { title, type, color, currency: field === "estimated",
        points: data.map(row => ({ label: row.day, value: Number(row[field]) })) };
}

export function reportModel(kind, data) {
    const { filters, summary, breakdown, records, trend: daily } = data;
    const single = filters.start === filters.end;
    const period = single ? filters.start : filters.start + " to " + filters.end;
    const common = { period, room: data.room_type ?? "All room types",
        filename: kind + "-report-" + period.replace(" to ", "-to-"), summary };
    if (kind === "occupancy") {
        const unit = single ? "Rooms" : "Room Nights";
        return {
            ...common, title: "Occupancy Report",
            policy: "Booked rooms represent scheduled use, not physical occupancy. Unbooked rooms may be unavailable. " +
                "Non-cancelled stays include arrival and exclude departure. Historical rates and breakdowns use current classifications and inventory, including inactive rooms, because inventory snapshots are unavailable.",
            metrics: [rooms, ["booked", single ? "Booked Room Count" : "Booked Room Nights"],
                ["unbooked", "Unbooked " + unit], ["rate", single ? "Booked Room Rate" : "Average Booked Room Rate", percent]],
            charts: [
                distribution("Booked vs Unbooked · " + unit, [["Booked", summary.booked], ["Unbooked", summary.unbooked]]),
                { title: "Room Type Breakdown · Booked " + unit, type: "horizontal", color: colors[0],
                    points: breakdown.map(row => ({ label: row.name, value: row.booked })) },
                ...single ? [] : [trend("Occupancy Trend · Booked Room Rate (%)", daily, "rate")]
            ],
            columns: single ? [guestColumns[0], guestColumns[2], guestColumns[3], guestColumns[1], ...guestColumns.slice(4), status]
                : [["day", "Date", formatDate], rooms, ["booked", "Booked Rooms"], ["unbooked", "Unbooked Rooms"],
                    ["rate", "Booked Room Rate", percent]],
            rows: single ? records : daily
        };
    }
    if (kind === "revenue") return {
        ...common, title: "Revenue Report",
        policy: "Amounts in LKR reflect scheduled booking values, not collected payments. Only scheduled nights within the period count, at the original nightly rate and current status. Actual checkout times do not change these dates. Estimates and average rates exclude cancellations.",
        metrics: [...values, ["cancelled", "Cancelled Booking Value", money], ["average", "Average Booked Night Rate", money]],
        charts: [trend("Estimated Revenue Trend · " + data.interval_label + " (LKR)", daily, "estimated", "bar"),
            distribution("Revenue by Room Type", breakdown.map(row => [row.name, row.estimated]), true)],
        columns: [["name", "Room Type"], ["nights", "Booked Room Nights"], values[3], values[2], values[1], values[0]],
        rows: [...breakdown, { ...summary, name: "Overall total" }]
    };
    const entries = Object.entries(statuses);
    const chart = reservationDistribution(summary);
    return {
        ...common, title: "Reservations Report",
        policy: "Current statuses for bookings created during this period in hotel time. The cancelled trend uses booking creation dates, not cancellation event dates.",
        metrics: [["total", "Total Reservations"], ...entries.map(([key, item]) => [key, item.label]), ["rate", "Cancellation Rate", percent]],
        charts: [chart, trend("Reservation Creation Trend", daily, "total"),
            trend("Cancelled Bookings by Creation Date", daily, "cancelled", "line", statusColors[3])],
        columns: reservationColumns, rows: records
    };
}

export function reservationDistribution(summary) {
    const entries = Object.entries(statuses);
    const chart = distribution("Reservation Status Distribution", entries.map(([key, item]) => [item.label, summary[key]]));
    chart.points.forEach((item, i) => { item.fill = statusColors[i]; });
    return chart;
}
