import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, BedDouble, CalendarDays, ChartColumn, Download,
    Layers, Loader2, Percent, RotateCcw, Wallet } from "lucide-react";
import AdminTable from "@/components/ui/AdminTable";
import Button from "@/components/ui/Button";
import FormCombobox from "@/components/ui/FormCombobox";
import FormInput from "@/components/ui/FormInput";
import PageHeader from "@/components/ui/PageHeader";
import PageNavbar from "@/components/ui/PageNavbar";
import ModernCard from "@/components/ui/ModernCard";
import InfoCard from "@/components/ui/InfoCard";
import FilterBar from "@/components/ui/FilterBar";
import RecordTable from "@/components/ui/RecordTable";
import StatCard from "@/components/ui/StatCard";
import useAuth from "@/hooks/useAuth";
import { showError } from "@/lib/alerts";
import { apiError } from "@/services/api";
import { getRoomTypes } from "@/services/rooms.service";
import { getReport } from "@/services/reports.service";
import useData from "@/hooks/useData";
import { LoadError, Status } from "../reservations/ReservationInfo";
import { statuses, money } from "../reservations/reservationOptions";
import { hotelToday } from "../reservations/stayDates";
import ReportCharts from "./ReportCharts";
import { periods, reportDates, reportModel } from "./reportModel";
import { exportReport } from "./reportExport";

const tabs = [
    { value: "occupancy", label: "Occupancy", icon: <BedDouble size={16} /> },
    { value: "revenue", label: "Revenue", icon: <Wallet size={16} /> },
    { value: "reservations", label: "Reservations", icon: <CalendarDays size={16} /> }
];
const initialTable = { page: 1, page_size: 10, sort: "created_at", direction: "desc", status: "", search: "" };

function defaults(kind) {
    return { period: kind === "occupancy" ? "Today" : "This Month", start: hotelToday(), end: hotelToday(), room_type_id: "" };
}

function Filters({ draft, setDraft, types, generate, reset, loading }) {
    const change = ({ target }) => setDraft({ ...draft, [target.name]: target.value });
    const range = draft.period === "Custom Date Range";
    return <ModernCard padding="small" rounded="xl" hover={false} glow={false} shadow="none"
        className="relative z-20 shadow-sm [&>div]:overflow-visible">
        <div className="flex flex-wrap items-end gap-3 [&>*]:mb-0 [&>*]:min-w-0 [&>*]:flex-[1_1_10rem] [&_input]:h-10 [&_input]:min-w-0">
            <FormCombobox label="Period" name="period" icon={CalendarDays} clearable={false} searchable={false}
                options={periods.map(label => ({ value: label, label }))} value={draft.period} onChange={change} />
            {(range || draft.period === "Specific Date") && <FormInput label={range ? "Start Date" : "Date"}
                name="start" type="date" icon={CalendarDays} value={draft.start} onChange={change} />}
            {range && <FormInput label="End Date" name="end" type="date" icon={CalendarDays}
                value={draft.end} onChange={change} />}
            <FormCombobox label="Room Type" name="room_type_id" icon={Layers} placeholder="All room types"
                options={types.data?.map(type => ({ value: type.id, label: type.name })) ?? []}
                value={draft.room_type_id} onChange={change} disabled={types.loading} />
            <div className="flex flex-wrap gap-2 basis-full! @lg:basis-auto! @lg:grow-0! [&>button]:grow [&>button]:whitespace-nowrap">
                <Button text="Generate Report" variant="primary" size="small" className="h-10 rounded-xl tracking-normal sm:text-sm"
                    iconLeft={<ChartColumn size={16} />} disabled={loading} onClick={generate} />
                <Button text="Reset Filters" variant="outline" size="small" className="h-10 rounded-xl tracking-normal sm:text-sm"
                    iconLeft={<RotateCcw size={16} />} disabled={loading} onClick={reset} />
            </div>
        </div>
        {types.error && <LoadError message={types.error} retry={types.refresh} />}
    </ModernCard>;
}

function Details({ model, query, change, loading, error, total, reservations }) {

    const { page, page_size, sort, direction } = query;
    const columns = model.columns.map(([key, label, format]) => {
        const field = key === "created_date" ? "created_at" : key;
        const Icon = sort !== field ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
        return {
            accessor: key, cellClassName: "whitespace-nowrap tabular-nums",
            header: reservations ? <Button variant="ghost" size="small" className="h-auto gap-1 whitespace-nowrap p-0 tracking-normal sm:p-0" text={label} iconRight={<Icon size={14} />}
                onClick={() => change({ page: 1, sort: field, direction: sort === field && direction === "asc" ? "desc" : "asc" })} /> : label,
            render: key === "status" ? row => <Status value={row.status} /> : format ? row => format(row[key]) : undefined
        };
    });
    if (!reservations) return <RecordTable label={model.title + " Details"} columns={columns}
        rows={model.rows} pageSize={15} pageKey={model.period + model.room} recordLabel="record"
        emptyMessage="No bookings for this selection" emptySubMessage="Choose a different date or room type." />;
    return <ModernCard rounded="xl" padding="small" glow={false} hover={false} shadow="none" className="min-w-0 shadow-sm">
        <h3 className="font-semibold">Reservation Details</h3>
        <FilterBar embedded className="my-4 [&>div>div]:flex [&>div>div]:flex-wrap [&_select]:h-10 [&_input]:h-10"
            searchValue={query.search} searchPlaceholder="Search reference, guest or room"
            onSearchChange={search => {
                if (search.length <= 255 && !search.includes("\0")) change({ search, page: 1 });
            }}
            filters={[{ label: "Reservation status", value: query.status,
                options: [{ value: "", label: "All statuses" },
                    ...Object.entries(statuses).map(([value, item]) => ({ value, label: item.label }))],
                onChange: status => {
                    if (!status || Object.hasOwn(statuses, status)) change({ status, page: 1 });
                } }]} />
        {!error && <AdminTable ariaLabel={model.title} data={loading ? [] : model.rows} columns={columns} loading={loading}
            className="shadow-none [&_th]:py-3 [&_td]:py-2" emptyMessage="No matching reservations"
            page={page} totalPages={Math.ceil(total / page_size)} onPageChange={next => change({ page: next })}
            recordSummary={!loading ? <label>{total} matching reservations · Rows per page{" "}
                <select className="rounded border p-1" value={page_size}
                    onChange={event => change({ page: 1, page_size: Number(event.target.value) })}>
                    {[5, 10, 25, 50].map(size => <option key={size}>{size}</option>)}
                </select></label> : undefined} />}
    </ModernCard>;
}

function ReportTab({ kind, types }) {
    const { user } = useAuth();
    const reservations = kind === "reservations";
    const [draft, setDraft] = useState(() => defaults(kind));
    const [range, setRange] = useState(() => reportDates(draft));
    const [table, setTable] = useState(initialTable);
    const [result, setResult] = useState(null);
    const [saving, setSaving] = useState(false);
    const download = useRef(null);
    const current = result?.range === range && result.table === table;
    const data = result?.range === range ? result.data : null;
    const model = useMemo(() => data && reportModel(kind, data), [kind, data]);
    const error = current && result.error;

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        const timer = setTimeout(async () => {
            try {
                const response = await getReport({ kind, ...range, ...(reservations ? table : {}) }, signal);
                if (signal.aborted) return;
                const pages = Math.max(1, Math.ceil(response.total / table.page_size));
                if (reservations && table.page > pages) {
                    setTable({ ...table, page: pages });
                    return;
                }
                setResult({ range, table, data: response });
            } catch (err) {
                if (!signal.aborted) setResult(old => ({ range, table, error: apiError(err),
                    data: old?.range === range ? old.data : null }));
            }
        }, table.search ? 280 : 0);
        return () => {
            clearTimeout(timer);
            controller.abort();
            download.current?.abort();
        };
    }, [kind, range, reservations, table]);

    function apply(reset = false) {
        const next = reset ? defaults(kind) : draft;
        const dates = reportDates(next);
        if (!dates) return showError("Choose valid dates in order, up to 366 days inclusive.");
        const id = next.room_type_id;
        if (id && (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647 ||
            !types.data?.some(type => String(type.id) === String(id)))) {
            return showError("Select a valid room type.");
        }
        if (reset) setDraft(next);
        setRange({ ...dates, room_type_id: id });
        setTable(initialTable);
    }

    async function save() {
        if (download.current || !current || !model || error) return;
        const controller = new AbortController();
        download.current = controller;
        setSaving(true);
        try {
            await exportReport(kind, model, data, user.full_name ?? user.name, controller.signal);
        } catch (err) {
            if (!controller.signal.aborted) {
                if (err.name === "ReportChanged") setTable({ ...table });
                await showError(err.message || "Unable to export this report.");
            }
        } finally {
            download.current = null;
            setSaving(false);
        }
    }

    return <>
        <Filters draft={draft} setDraft={setDraft} types={types} generate={() => apply()}
            reset={() => apply(true)} loading={!current} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-sm">
            <div aria-live="polite" className="text-sm font-medium">
                {model ? model.title + " · " + model.period + " · " + model.room : !current &&
                    <span className="flex gap-2"><Loader2 className="animate-spin" size={18} />Loading report…</span>}
            </div>
            <Button size="small" variant="primary" iconLeft={<Download size={16} />} loading={saving}
                text={reservations ? "Export CSV" : "Export PDF"} className="tracking-normal"
                disabled={!current || !model || Boolean(error)} onClick={save} />
        </div>
        {error && <LoadError message={error} retry={() => setTable({ ...table })} />}
        {model && <>
            <div className={model.metrics.length === 4
                ? "grid gap-3 @lg:grid-cols-2 @5xl:grid-cols-4" : "grid gap-3 @lg:grid-cols-2 @4xl:grid-cols-3"}>
                {model.metrics.map(([key, label, format]) => {
                    const status = statuses[key];
                    const icon = status?.icon ?? (format === money ? Wallet : key === "rate" ? Percent : BedDouble);
                    return <StatCard key={key} icon={icon} label={label} animate={false} decimals={format === money ? 2 : null}
                        color={status?.color ?? (key === "unbooked" ? "bg-teal-600" : "bg-violet-600")}
                        value={format ? format(model.summary[key]) : model.summary[key]}
                        className="min-w-0 p-4 [&>div]:gap-2 [&_p]:whitespace-normal [&_p]:break-words" />;
                })}
            </div>
            <ReportCharts charts={model.charts} />
            <Details model={model} query={table} change={patch => setTable({ ...table, ...patch })}
                total={data.total} loading={!current} error={error} reservations={reservations} />
            <InfoCard label="Calculation notes" align="left" glow={false} value={model.policy}
                className="[&>div]:shadow-sm" valueClassName="text-sm font-normal leading-relaxed" />
        </>}
    </>;
}

export default function Reports() {
    const [params] = useSearchParams();
    const kind = tabs.find(tab => tab.value === params.get("tab"))?.value ?? "occupancy";
    const types = useData(getRoomTypes, null);
    return <div className="@container min-w-0 space-y-5">
        <PageHeader title="Reports & Analytics" centered={false}
            description="Monitor hotel performance, room bookings and estimated revenue."
            className="mb-0 sm:mb-0 md:mb-0" titleClassName="text-2xl md:text-2xl lg:text-2xl font-semibold tracking-normal"
            descriptionClassName="mt-1 sm:mt-1 text-sm sm:text-sm md:text-sm" />
        <PageNavbar items={tabs} />
        <ReportTab key={kind} kind={kind} types={types} />
    </div>;
}
