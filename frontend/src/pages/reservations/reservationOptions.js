import { CalendarCheck, CircleX, LogIn, LogOut } from "lucide-react";
import { PERMISSIONS } from "@/config/permissions";

export const statuses = {
    confirmed: { label: "Confirmed", icon: CalendarCheck, color: "bg-blue-600", badge: "bg-blue-50 text-blue-800",
        historyBadge: "bg-blue-50 text-blue-700" },
    checked_in: { label: "Checked In", icon: LogIn, color: "bg-emerald-600", badge: "bg-emerald-50 text-emerald-800",
        historyLabel: "Checked in", historyBadge: "bg-emerald-50 text-emerald-700",
        from: "confirmed", action: "Check In", permission: PERMISSIONS.CHECK_IN },
    checked_out: { label: "Checked Out", icon: LogOut, color: "bg-slate-500", badge: "bg-slate-100 text-slate-700",
        historyLabel: "Checked out", historyBadge: "bg-gray-100 text-gray-600",
        from: "checked_in", action: "Check Out", permission: PERMISSIONS.CHECK_OUT },
    cancelled: { label: "Cancelled", icon: CircleX, color: "bg-red-600", badge: "bg-red-50 text-red-800",
        historyBadge: "bg-red-50 text-red-600",
        from: "confirmed", action: "Cancel Reservation", permission: PERMISSIONS.RESERVATION_CANCEL }
};

const currency = new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" });
export const money = value => currency.format(value);
