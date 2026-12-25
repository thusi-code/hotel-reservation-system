import { useLayoutEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { CalendarCheck, History } from "lucide-react";
import { getReservation } from "@/services/reservations.service";
import GuestDialog from "../guests/GuestDialog";
import useGuestData from "../guests/useGuestData";
import "../guests/GuestDrawer.css";
import { LoadError, ReservationInfo, Section, Status } from "./ReservationInfo";
import { hotelZone } from "./stayDates";
import { statuses } from "./reservationOptions";

const timestamp = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: hotelZone });

function Timeline({ events }) {
    return (
        <section className="border-t py-4">
            <h3 className="mb-4 flex items-center gap-2 font-semibold"><History size={17} />Reservation Event History</h3>
            <ol className="ml-3 border-l">
                {events.map(event => {
                    const { icon: Icon, label, badge } = statuses[event.to_status];
                    return (
                        <li key={event.id} className="relative pb-5 pl-6 text-sm last:pb-0">
                            <span className={`absolute -left-3.5 grid size-7 place-items-center rounded-full ${badge}`}>
                                <Icon size={15} />
                            </span>
                            <p className="font-medium">{event.from_status ? label : "Reservation created"}</p>
                            <p>{event.from_status && statuses[event.from_status].label + " to "}{label}</p>
                            <p className="text-xs text-muted-foreground">{event.actor_name} - {timestamp.format(new Date(event.occurred_at))}</p>
                        </li>
                    );
                })}
            </ol>
            {!events.length && <p>No events recorded.</p>}
        </section>
    );
}

function DrawerContent({ result, actions }) {
    const { data, loading, error, refresh } = result;
    if (loading) return <p className="py-5" role="status">Loading reservation...</p>;
    if (error) return <LoadError message={error} retry={refresh} />;
    return (
        <>
            <div tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain wrap-anywhere" style={{ flexShrink: 1 }}>
                <Section icon={CalendarCheck} title="Reservation Information" fields={{
                    "Booking reference": data.booking_reference, Status: <Status value={data.status} />,
                    Created: timestamp.format(new Date(data.created_at))
                }} />
                <div className="border-t"><ReservationInfo record={data} /></div>
                <Timeline events={data.events} />
            </div>
            {actions?.(data, true)}
        </>
    );
}

function loadDetails({ id }, signal) {
    return getReservation(id, signal);
}

export default function ReservationDrawer({ row, trigger, revision, busy, onClose, actions }) {
    const dialog = useRef(null);
    const request = useMemo(() => ({ id: row.id, revision }), [row.id, revision]);
    const result = useGuestData(loadDetails, request);
    useLayoutEffect(() => {
        const root = document.getElementById("root");
        const html = document.documentElement;
        const { overflow, scrollbarGutter } = html.style;
        const inert = root.inert;
        root.inert = true;
        if (window.innerWidth > html.clientWidth) html.style.scrollbarGutter = "stable";
        html.style.overflow = "hidden";
        return () => {
            root.inert = inert;
            html.style.overflow = overflow;
            html.style.scrollbarGutter = scrollbarGutter;
        };
    }, []);

    return createPortal(
        <div className="fixed inset-0 z-[100] [&_.guest-drawer]:sm:w-[min(36rem,100vw)]"
            onKeyDown={event => {
                if (event.key !== "Tab") return;
                const controls = dialog.current.querySelectorAll("button:not(:disabled), [tabindex='0']");
                const first = controls[0], last = controls[controls.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last?.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first?.focus();
                }
            }}>
            <GuestDialog drawer title="Reservation Details" dialogRef={dialog} returnFocus={trigger}
                subtitle={<span className="flex flex-wrap items-center gap-2 wrap-anywhere">{row.booking_reference}
                    {result.data && <Status value={result.data.status} />}</span>}
                onClose={() => { if (!busy) onClose(); }} saving={busy}>
                <DrawerContent result={result} actions={actions} />
            </GuestDialog>
        </div>, document.body
    );
}
