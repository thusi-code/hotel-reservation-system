import { useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import listPlugin from "@fullcalendar/list";
import { CalendarDays, ChevronLeft, ChevronRight, Layers, ListFilter, RotateCcw, Search } from "lucide-react";
import Button from "@/components/ui/Button";
import FormCombobox from "@/components/ui/FormCombobox";
import FormInput from "@/components/ui/FormInput";
import ModernCard from "@/components/ui/ModernCard";
import PageHeader from "@/components/ui/PageHeader";
import { getCalendarReservations } from "@/services/reservations.service";
import { getRoomTypes } from "@/services/rooms.service";
import useGuestData from "../guests/useGuestData";
import ReservationDrawer from "./ReservationDrawer";
import { LoadError, Status } from "./ReservationInfo";
import { statuses } from "./reservationOptions";
import { useHotelToday } from "./stayDates";
import "./ReservationCalendar.css";

const plugins = [dayGridPlugin, listPlugin];
const views = { dayGridMonth: "Month", dayGridWeek: "Week", listWeek: "List" };
const initial = { search: "", status: "", room_type_id: "" };
const statusOptions = Object.entries(statuses).map(([value, item]) => ({ value, label: item.label }));
const empty = "No reservations found for the selected dates and filters.";
const compact = "h-9 rounded-lg px-3 tracking-normal sm:px-3 sm:text-sm";

async function loadEvents(query, signal) {
    if (!query) return [];
    const { reservations } = await getCalendarReservations(query, signal);
    return reservations.map(({ id, arrival_date, departure_date, ...info }) => ({
        id: String(id), title: `Room ${info.room_number} · ${info.full_name}`,
        start: arrival_date, end: departure_date, allDay: true, extendedProps: info
    }));
}

function eventContent({ event, view }) {
    const { status, booking_reference } = event.extendedProps;
    const { icon: Icon, badge } = statuses[status];
    if (view.type === "listWeek") {
        return (
            <button type="button" className="flex w-full flex-wrap items-center gap-2 text-left">
                <span className="min-w-0 flex-auto wrap-anywhere font-medium">{event.title}</span>
                <span className="text-xs text-slate-600">{booking_reference}</span>
                <Status value={status} />
            </button>
        );
    }
    return (
        <div className={`stay flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium ${badge}
            ${status === "cancelled" ? "border border-dashed border-red-400" : ""}`}>
            <Icon size={13} aria-hidden className="shrink-0" />
            <span className="truncate">{event.title}</span>
            <span className="stay-reference ml-auto shrink-0 text-[11px]">{booking_reference}</span>
        </div>
    );
}

function labelEvent({ el, event }) {
    const { booking_reference, status } = event.extendedProps;
    el.title = `${event.title} · ${booking_reference} · ${statuses[status].label}`;
    el.setAttribute("aria-label", el.title);
}

function openMore({ jsEvent }) {
    const root = jsEvent.target.closest(".fc");
    requestAnimationFrame(() => root?.querySelector(".fc-popover .fc-event")?.focus());
    return "popover";
}

export default function ReservationCalendar() {
    const calendar = useRef(null);
    const today = useHotelToday();
    const [range, setRange] = useState(null);
    const [filters, setFilters] = useState(initial);
    const [date, setDate] = useState("");
    const [drawer, setDrawer] = useState(null);
    const types = useGuestData(getRoomTypes, null);
    const query = useMemo(() => range && ({
        ...filters, arrival_date: range.start, departure_date: range.end
    }), [range, filters]);
    const { data, loading, error, refresh } = useGuestData(loadEvents, query, filters.search ? 250 : 0);
    const active = range?.view ?? "dayGridMonth";

    function datesSet({ startStr, endStr, view }) {
        const start = startStr.slice(0, 10);
        const end = endStr.slice(0, 10);
        setRange(last => last?.start === start && last.end === end && last.view === view.type
            ? last : { start, end, view: view.type, title: view.title });
    }

    function filter({ target }) {
        setFilters(current => ({ ...current, [target.name]: target.value === "all" ? "" : target.value }));
    }

    function navigate(action) {
        setDate("");
        calendar.current.getApi()[action]();
    }

    return (
        <div className="reservation-calendar @container min-w-0 space-y-5">
            <PageHeader title="Reservation Calendar" description="View and track hotel reservations across different dates."
                centered={false} className="mb-0 sm:mb-0 md:mb-0"
                titleClassName="text-2xl md:text-2xl lg:text-2xl font-semibold tracking-normal"
                descriptionClassName="mt-1 sm:mt-1 text-sm sm:text-sm md:text-sm" />
            <section aria-label="Calendar filters" className="relative z-10 rounded-xl border bg-card p-4 shadow-sm">
                <div className="grid items-end gap-3 @lg:grid-cols-2 @4xl:grid-cols-4 @6xl:grid-cols-[2fr_1fr_1fr_1fr_auto] [&>*]:min-w-0 [&_input]:h-10 [&_input]:min-w-0">
                    <FormInput name="search" label="Search" icon={Search} maxLength={255}
                        className="@lg:col-span-2 @4xl:col-span-4 @6xl:col-span-1"
                        placeholder="Search booking reference, guest or room..." value={filters.search} onChange={filter} />
                    <FormCombobox name="room_type_id" label="Room Type" icon={Layers} placeholder="All Room Types"
                        options={[{ value: "all", label: "All Room Types" },
                            ...(types.data ?? []).map(type => ({ value: type.id, label: type.name }))]}
                        value={filters.room_type_id} onChange={filter} />
                    <FormCombobox name="status" label="Status" icon={ListFilter} placeholder="All Statuses"
                        options={[{ value: "all", label: "All Statuses" }, ...statusOptions]} searchable={false}
                        value={filters.status} onChange={filter} />
                    <FormInput name="date" label="Go to Date" icon={CalendarDays} type="date" value={date}
                        max="9999-12-31" onChange={({ target }) => {
                            setDate(target.value);
                            if (target.value && target.validity.valid) calendar.current.getApi().gotoDate(target.value);
                        }} />
                    <Button text="Reset Filters" variant="outline" iconLeft={<RotateCcw size={15} />}
                        className={`${compact} h-10`} onClick={() => { setFilters(initial); setDate(""); }} />
                </div>
                {types.error && <LoadError message={types.error} retry={types.refresh} />}
            </section>
            <ModernCard padding="small" rounded="xl" hover={false} glow={false} shadow="none" className="shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-1">
                        <Button aria-label="Previous" title="Previous" iconLeft={<ChevronLeft size={16} />}
                            variant="outline" className={compact} onClick={() => navigate("prev")} />
                        <Button text="Today" variant="outline" className={compact} onClick={() => navigate("today")} />
                        <Button aria-label="Next" title="Next" iconLeft={<ChevronRight size={16} />}
                            variant="outline" className={compact} onClick={() => navigate("next")} />
                    </div>
                    <h2 aria-live="polite" className="text-lg font-semibold">{range?.title}</h2>
                    <div className="flex flex-wrap gap-1">
                        {Object.entries(views).map(([key, label]) => (
                            <Button key={key} text={label} className={compact} aria-pressed={active === key}
                                variant={active === key ? "primary" : "ghost"}
                                onClick={() => calendar.current.getApi().changeView(key)} />
                        ))}
                    </div>
                </div>
                <ul aria-label="Reservation statuses" className="my-4 flex flex-wrap gap-2">
                    {Object.entries(statuses).map(([key, { label, icon: Icon, badge }]) => (
                        <li key={key} className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${badge}`}>
                            <Icon size={14} aria-hidden />{label}
                        </li>
                    ))}
                </ul>
                {error ? <LoadError message={error} retry={refresh} /> :
                    <p role="status" className="text-sm text-muted-foreground not-empty:pb-3">
                        {loading ? "Loading reservations..." : !data.length && active !== "listWeek" ? empty : ""}
                    </p>}
                <div className="overflow-x-auto" role="region" aria-label="Reservation calendar" tabIndex={0} aria-busy={loading}>
                    <div className={active === "listWeek" ? "" : "min-w-[840px]"}>
                        <FullCalendar ref={calendar} plugins={plugins} initialView="dayGridMonth"
                            initialDate={today} now={today} headerToolbar={false} height="auto"
                            datesSet={datesSet} events={data ?? []} eventContent={eventContent}
                            eventDidMount={labelEvent} eventInteractive displayEventTime={false}
                            eventDisplay="block" dayMaxEvents={active === "dayGridMonth" ? 3 : 10}
                            moreLinkClick={openMore} noEventsText={loading || error ? "" : empty}
                            editable={false} selectable={false} eventStartEditable={false}
                            eventDurationEditable={false} droppable={false}
                            eventClick={({ event, el }) => setDrawer({
                                row: { id: event.id, ...event.extendedProps }, trigger: el.querySelector("button") ?? el
                            })} />
                    </div>
                </div>
            </ModernCard>
            {drawer && <ReservationDrawer {...drawer} onClose={() => setDrawer(null)} />}
        </div>
    );
}
