import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, CalendarDays, Eye, Layers, ListFilter, Plus, Search } from "lucide-react";
import AdminTable from "@/components/ui/AdminTable";
import Button from "@/components/ui/Button";
import FormCombobox from "@/components/ui/FormCombobox";
import FormInput from "@/components/ui/FormInput";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import { hasPermission, PERMISSIONS } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";
import { showConfirmation, showError, showSuccess } from "@/lib/alerts";
import { getReservations, transitionReservation } from "@/services/reservations.service";
import { getRoomTypes, roomError } from "@/services/rooms.service";
import useGuestData from "../guests/useGuestData";
import { formatDate } from "../guests/format";
import { LoadError, Status } from "./ReservationInfo";
import { money, statuses } from "./reservationOptions";
import { checkInError, useHotelToday } from "./stayDates";
import NewReservation from "./NewReservation";
import ReservationDrawer from "./ReservationDrawer";

const columns = [
    ["booking_reference", "Booking Reference"], ["full_name", "Guest Name"],
    ["room_number", "Room Number"], ["room_type_name", "Room Type"],
    ["arrival_date", "Arrival Date", formatDate], ["departure_date", "Departure Date", formatDate],
    ["total_nights", "Total Nights"], ["total_amount", "Total Amount", money],
    ["status", "Status", value => <Status value={value} />]
];
const cards = { total: { label: "Total Reservations", icon: CalendarDays, color: "bg-indigo-600" }, ...statuses };
const initial = { page: 1, page_size: 10, sort: "created_at", direction: "desc" };

export default function Reservations() {
    const today = useHotelToday();
    const { user } = useAuth();
    const can = permission => hasPermission(user.role, permission);
    const [query, setQuery] = useState(initial);
    const [creating, setCreating] = useState(false);
    const [drawer, setDrawer] = useState(null);
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const types = useGuestData(getRoomTypes, null);
    const options = types.data?.map(type => ({ value: type.id, label: type.name })) ?? [];
    const { data, loading, error, refresh } = useGuestData(getReservations, query, query.search ? 250 : 0);
    const { page, page_size, sort, direction } = query;
    const total = data?.total ?? 0;
    const pages = Math.max(1, Math.ceil(total / page_size));
    if (data && page > pages) setQuery({ ...query, page: pages });

    function filter({ target }) {
        setQuery({ ...query, page: 1, [target.name]: target.value });
    }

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

    function actions(row, footer = false) {
        const allowed = Object.entries(statuses).filter(([, item]) =>
            item.from === row.status && can(item.permission));
        const reason = allowed.some(([target]) => target === "checked_in") && checkInError(row, today);
        if (footer && !allowed.length) return null;
        return (
            <div className={`flex justify-end gap-2 ${footer ? "flex-wrap border-t py-4" : ""}`}>
                {!footer && <Button title="View Details" aria-label="View Details" variant="ghost"
                    className="size-9 bg-indigo-50 p-0 text-indigo-700 sm:p-0" iconLeft={<Eye size={16} />}
                    onClick={event => setDrawer({ row, trigger: event.currentTarget, revision: 0 })} />}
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

    const tableColumns = columns.map(([key, label, format]) => {
        const Icon = sort !== key ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
        return {
            accessor: key,
            header: <button className="flex items-center gap-1 whitespace-nowrap" onClick={() =>
                setQuery({ ...query, page: 1, sort: key, direction: sort === key && direction === "asc" ? "desc" : "asc" })}>
                {label}<Icon size={14} /></button>,
            cellClassName: "whitespace-nowrap tabular-nums",
            render: format ? row => format(row[key]) : undefined
        };
    });
    tableColumns.push({ id: "actions", header: "Actions", render: row => actions(row) });

    return (
        <div className="@container space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <PageHeader title="Reservations" description="Manage hotel reservations and guest stays."
                    centered={false} className="mb-0 sm:mb-0 md:mb-0"
                    titleClassName="text-2xl md:text-2xl lg:text-2xl font-semibold tracking-normal"
                    descriptionClassName="mt-1 sm:mt-1 text-sm sm:text-sm md:text-sm" />
                {can(PERMISSIONS.RESERVATION_CREATE) && <Button text="New Reservation" variant="primary"
                    iconLeft={<Plus size={16} />} className="h-10 rounded-xl tracking-normal sm:text-sm"
                    onClick={() => setCreating(true)} />}
            </div>
            <div className="grid gap-3 @xs:grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-5">
                {Object.entries(cards).map(([key, { label, icon, color }]) => (
                    <StatCard key={key} label={label} icon={icon} color={color} animate={false}
                        value={data?.summary[key] ?? "--"} className="p-4 [&>div]:gap-2" />
                ))}
            </div>
            <section className="rounded-xl border bg-card shadow-sm">
                <div className="grid gap-3 p-4 @lg:grid-cols-2 @3xl:grid-cols-4 @5xl:grid-cols-[1.6fr_repeat(4,minmax(0,1fr))] [&>*]:min-w-0 [&_input]:min-w-0 [&_input]:h-10">
                    <FormInput name="search" label="Search" icon={Search} placeholder="Reference, guest or room"
                        className="@lg:col-span-2 @3xl:col-span-4 @5xl:col-span-1"
                        value={query.search ?? ""} onChange={filter} maxLength={255} />
                    <FormCombobox name="status" label="Status" icon={ListFilter} placeholder="All statuses"
                        options={Object.entries(statuses).map(([value, item]) => ({ value, label: item.label }))}
                        searchable={false} value={query.status} onChange={filter} />
                    <FormCombobox name="room_type_id" label="Room Type" icon={Layers} placeholder="All types"
                        options={options} value={query.room_type_id} onChange={filter} />
                    {["arrival", "departure"].map(key => <FormInput key={key} type="date" icon={CalendarDays}
                        name={key + "_date"} label={key === "arrival" ? "Arrival Date" : "Departure Date"}
                        value={query[key + "_date"] ?? ""} onChange={filter} />)}
                </div>
                {types.error && <LoadError message={types.error} retry={types.refresh} />}
                {error ? <LoadError message={error} retry={refresh} /> :
                    <AdminTable ariaLabel="Reservations" columns={tableColumns} data={data?.reservations ?? []}
                        className="rounded-t-none border-0 border-t shadow-none [&_td]:py-2 [&_th]:py-3"
                        loading={loading} emptyMessage="No reservations found" page={page} totalPages={pages}
                        onPageChange={next => setQuery({ ...query, page: next })}
                        recordSummary={<div className="flex flex-wrap items-center gap-4">
                            <span>{total ? (page - 1) * page_size + 1 : 0}-{Math.min(page * page_size, total)} of {total} reservations</span>
                            <label>Rows per page <select className="rounded border p-1" value={page_size}
                                onChange={event => setQuery({ ...query, page: 1, page_size: Number(event.target.value) })}>
                                {[5, 10, 25, 50].map(size => <option key={size}>{size}</option>)}
                            </select></label>
                        </div>} />}
            </section>
            {creating && can(PERMISSIONS.RESERVATION_CREATE) && <NewReservation options={options} today={today}
                onClose={() => setCreating(false)} onSaved={record => {
                    setCreating(false);
                    setQuery({ ...initial, page_size });
                    showSuccess("Reservation confirmed. Booking reference " + record.booking_reference);
                }} />}
            {drawer && <ReservationDrawer {...drawer} busy={busy} onClose={() => setDrawer(null)}
                actions={actions} />}
        </div>
    );
}
