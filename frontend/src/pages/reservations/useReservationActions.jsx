import { useRef, useState } from "react";
import { Eye } from "lucide-react";
import Button from "@/components/ui/Button";
import { hasPermission } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";
import { showConfirmation, showError, showSuccess } from "@/lib/alerts";
import { transitionReservation } from "@/services/reservations.service";
import { roomError } from "@/services/rooms.service";
import { statuses } from "./reservationOptions";
import { checkInError } from "./stayDates";
import ReservationDrawer from "./ReservationDrawer";

export default function useReservationActions(today, refresh, readOnly = false) {
    const { user } = useAuth();
    const can = permission => hasPermission(user.role, permission);
    const [drawer, setDrawer] = useState(null);
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);

    function refreshReservation() {
        refresh();
        setDrawer(current => current && { ...current, revision: current.revision + 1 });
    }

    async function change(row, target) {
        if (pending.current || (target === "checked_in" && checkInError(row))) return;
        pending.current = true;
        setBusy(true);
        const { action, label } = statuses[target];
        const cancel = target === "cancelled";
        try {
            const confirmed = await showConfirmation({
                title: action + "?",
                message: `${row.booking_reference} - ${row.full_name}, room ${row.room_number}.` +
                    (cancel ? " This will release the reserved dates and cannot be undone." : ""),
                destructive: cancel, confirmButtonText: action, cancelButtonText: "Go Back"
            });
            if (!confirmed) return;
            const reason = target === "checked_in" && checkInError(row);
            if (reason) {
                await showError(reason);
                return;
            }
            await transitionReservation(row.id, target);
            refreshReservation();
            await showSuccess(`${row.booking_reference} - ${label}`);
        } catch (err) {
            refreshReservation();
            await showError(roomError(err));
        } finally {
            pending.current = false;
            setBusy(false);
        }
    }

    function view(row, trigger) {
        setDrawer({ row, trigger, revision: 0 });
    }

    function actions(row, footer = false, actionTarget) {
        const compact = actionTarget !== undefined;
        const allowed = Object.entries(statuses).filter(([target, item]) =>
            !readOnly && (!compact || (actionTarget === target && row.bookingEligible &&
                (target !== "checked_in" || !checkInError(row, today)))) &&
            item.from === row.status && can(item.permission));
        const reason = allowed.some(([target]) => target === "checked_in") && checkInError(row, today);
        if (footer && !allowed.length) return null;
        return (
            <div className={`flex justify-end gap-2 ${footer ? "flex-wrap border-t py-4" : ""}`}>
                {!footer && (!compact || !allowed.length) && <Button title="View Details" aria-label="View Details" variant="ghost"
                    className="size-9 bg-indigo-50 p-0 text-indigo-700 sm:p-0" iconLeft={<Eye size={16} />}
                    onClick={event => view(row, event.currentTarget)} />}
                {allowed.map(([target, { action, icon: Icon, badge }]) => (
                    target === "checked_in" && reason ? (
                        <span key={target} tabIndex={0} title={reason} aria-label={action + ". " + reason}
                            role="group" className="group relative inline-flex focus-visible:ring-2">
                            <Button disabled aria-label={action + ". " + reason} text={footer ? action : undefined}
                                size="small" variant="ghost" iconLeft={<Icon size={16} />}
                                className={footer ? "tracking-normal" : "size-9 p-0 sm:p-0"} />
                            <span role="tooltip" className="absolute bottom-full right-0 z-10 hidden w-48 rounded-lg
                                bg-slate-800 p-2 text-xs whitespace-normal text-white group-hover:block group-focus:block">
                                {reason}
                            </span>
                        </span>
                    ) : <Button key={target} title={action} aria-label={action} disabled={busy}
                        text={footer ? action : undefined} size="small" iconLeft={<Icon size={16} />}
                        variant={footer ? target === "cancelled" ? "danger" : "primary" : "ghost"}
                        className={footer ? "tracking-normal" : `size-9 p-0 sm:p-0 ${badge}`}
                        onClick={() => change(row, target)} />
                ))}
            </div>
        );
    }

    const details = drawer && <ReservationDrawer {...drawer} busy={busy} onClose={() => setDrawer(null)}
        actions={actions} />;
    return { actions, details, busy, view };
}
