import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
    BedDouble,
    CalendarDays,
    CircleCheck,
    CircleOff,
    CircleAlert,
    Layers,
    Loader2,
    Pencil,
    Plus,
    Power
} from "lucide-react";

import Button from "@/components/ui/Button";
import FilterBar from "@/components/ui/FilterBar";
import PageHeader from "@/components/ui/PageHeader";
import PageNavbar from "@/components/ui/PageNavbar";
import StatCard from "@/components/ui/StatCard";
import { hasPermission, PERMISSIONS } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";
import { showConfirmation, showError, showSuccess } from "@/lib/alerts";
import RoomEditor from "@/pages/manager/RoomEditor";
import { apiError } from "@/services/api";
import { getInventory, saveRoom } from "@/services/rooms.service";
import RoomAvailability from "./RoomAvailability";
import RoomTable from "./RoomTable";

const tabs = [
    { label: "Rooms", value: "rooms", icon: <BedDouble size={18} /> },
    { label: "Room Types", value: "types", icon: <Layers size={18} /> },
    { label: "Availability", value: "availability", icon: <CalendarDays size={18} /> }
];

const emptyFilters = { search: "", type: "", status: "" };

function confirmStatus(room) {
    const action = room.is_active ? "Deactivate" : "Activate";

    return showConfirmation({
        title: `${action} room ${room.room_number}?`,
        message: room.is_active
            ? "Existing reservations will stay in place. New bookings will be disabled."
            : "This room will be eligible for new bookings.",
        confirmButtonText: action,
        destructive: room.is_active
    });
}

function RoomSummary({ rooms }) {
    const active = rooms.filter(room => room.is_active).length;

    return (
        <div className="mb-6 grid auto-rows-fr gap-4 @3xl:grid-cols-3">
            <StatCard icon={BedDouble} label="Total Rooms" value={rooms.length} />
            <StatCard
                icon={CircleCheck}
                label="Active Rooms"
                value={active}
                color="bg-emerald-600"
            />
            <StatCard
                icon={CircleOff}
                label="Inactive Rooms"
                value={rooms.length - active}
                color="bg-slate-500"
            />
        </div>
    );
}

export default function Rooms() {
    const { user } = useAuth();
    const role = user?.role;
    const [params] = useSearchParams();
    const tab = tabs.find(item => item.value === params.get("tab")) ?? tabs[0];
    const isType = tab.value === "types";
    const canUpdateRooms = hasPermission(role, PERMISSIONS.ROOM_UPDATE);
    const canUpdateTypes = hasPermission(role, PERMISSIONS.ROOM_TYPE_UPDATE);
    const canCreateRooms = hasPermission(role, PERMISSIONS.ROOM_CREATE);
    const canCreateTypes = hasPermission(role, PERMISSIONS.ROOM_TYPE_CREATE);
    const canCreate = isType ? canCreateTypes : canCreateRooms;
    const canManage = canCreateRooms || canUpdateRooms || canCreateTypes || canUpdateTypes;

    const [inventory, setInventory] = useState(null);
    const [error, setError] = useState("");
    const [revision, setRevision] = useState(0);
    const [filters, setFilters] = useState(emptyFilters);
    const [editor, setEditor] = useState(null);
    const [changing, setChanging] = useState(null);

    function canOpenEditor({ isType, record }) {
        if (isType) return record ? canUpdateTypes : canCreateTypes;
        return record ? canUpdateRooms : canCreateRooms;
    }

    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const data = await getInventory(controller.signal);
                if (!controller.signal.aborted) setInventory(data);
            } catch (error) {
                if (!controller.signal.aborted) setError(apiError(error));
                controller.abort();
            }
        }, 0);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [revision]);

    function refresh() {
        setError("");
        setInventory(null);
        setRevision(previous => previous + 1);
    }

    function saved(message) {
        setEditor(null);
        refresh();
        showSuccess(message);
    }

    async function toggleStatus(room) {
        if (!canUpdateRooms || changing) return;
        setChanging(room.id);

        try {
            if (!await confirmStatus(room)) return;
            await saveRoom({ is_active: !room.is_active }, room.id);
            saved(room.is_active
                ? "Room deactivated successfully."
                : "Room activated successfully."
            );
        } catch (error) {
            if (error.response?.status !== 401) showError(apiError(error));
        } finally {
            setChanging(null);
        }
    }

    const { rooms = [], types = [] } = inventory ?? {};

    function emptyRoomHint() {
        if (rooms.length) return undefined;
        if (!canCreateRooms) return "No rooms have been added yet.";
        if (!types.length) return "Create a room type in Room Types first.";
        return "Add a room to get started.";
    }

    const options = types.map(type => ({ label: type.name, value: type.id }));
    const search = filters.search.trim().toLowerCase();
    const filtered = rooms.filter(room =>
        room.room_number.toLowerCase().includes(search) &&
        (!filters.type || String(room.room_type_id) === filters.type) &&
        (!filters.status || String(room.is_active) === filters.status)
    );

    function actions(record) {
        const editLabel = isType ? "Edit Room Type" : "Edit Room";
        const statusLabel = record.is_active ? "Deactivate Room" : "Activate Room";
        const actionStyle = "h-9 w-9 rounded-lg p-0 sm:p-0 focus-visible:ring-offset-2";
        const statusStyle = record.is_active
            ? "bg-red-50 text-red-600 hover:bg-red-100 focus:ring-red-500"
            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 focus:ring-emerald-500";

        return (
            <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                <Button
                    title={editLabel}
                    aria-label={editLabel}
                    size="small"
                    variant="ghost"
                    className={`${actionStyle} bg-indigo-50 text-indigo-700 hover:bg-indigo-100`}
                    iconLeft={<Pencil size={16} aria-hidden="true" />}
                    disabled={Boolean(changing)}
                    onClick={() => setEditor({ record, isType })}
                />
                {!isType && (
                    <Button
                        title={statusLabel}
                        aria-label={statusLabel}
                        size="small"
                        variant="ghost"
                        iconLeft={<Power size={16} aria-hidden="true" />}
                        className={`${actionStyle} ${statusStyle}`}
                        loading={changing === record.id}
                        disabled={Boolean(changing)}
                        onClick={() => toggleStatus(record)}
                    />
                )}
            </div>
        );
    }

    const addButton = canCreate && (
        <Button
            text={isType ? "Add Room Type" : "Add Room"}
            variant="primary"
            className="h-10 rounded-xl tracking-normal sm:text-sm"
            iconLeft={<Plus size={16} />}
            disabled={Boolean(changing) || (!isType && !types.length)}
            onClick={() => setEditor({ isType })}
        />
    );

    function content() {
        if (error) {
            return (
                <div className="space-y-3 rounded-xl border bg-card px-5 py-12 text-center shadow-sm">
                    <CircleAlert className="mx-auto text-destructive" aria-hidden="true" />
                    <h2 className="font-semibold">Unable to load room details</h2>
                    <p role="alert" className="text-destructive">{error}</p>
                    <Button text="Retry" onClick={refresh} />
                </div>
            );
        }

        if (!inventory && tab.value === "availability") {
            return (
                <div role="status" className="rounded-xl border bg-card px-5 py-12 text-center shadow-sm">
                    <Loader2
                        aria-hidden="true"
                        className="mx-auto mb-3 text-indigo-600 motion-safe:animate-spin"
                    />
                    <h2 className="font-semibold">Preparing availability search</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Loading room types.</p>
                </div>
            );
        }
        if (!inventory) return <RoomTable label={tab.label} types={isType} rows={[]} loading />;
        if (tab.value === "availability") return <RoomAvailability options={options} />;

        if (isType) {
            return (
                <RoomTable
                    label="Room Types"
                    description={canUpdateTypes
                        ? "Manage the categories used to group rooms."
                        : "View room categories and their descriptions."}
                    accessory={addButton}
                    types
                    rows={types}
                    actions={canUpdateTypes ? actions : undefined}
                    emptyMessage="No room types yet"
                    emptySubMessage={canCreateTypes
                        ? "Add a room type to start setting up rooms."
                        : "Room types will appear here when they are added."}
                />
            );
        }

        return (
            <>
                <RoomSummary rooms={rooms} />
                <RoomTable
                    pageKey={JSON.stringify(filters)}
                    label="All Rooms"
                    description={canUpdateRooms
                        ? "Manage room details, nightly rates and active status."
                        : "View room details, nightly rates and active status."}
                    accessory={addButton}
                    rows={filtered}
                    showStatus
                    actions={canUpdateRooms ? actions : undefined}
                    emptyMessage={rooms.length ? "No matching rooms" : "No rooms yet"}
                    emptySubMessage={emptyRoomHint()}
                >
                    <FilterBar
                        embedded
                        className="px-5 pb-5 [&_input]:h-10 [&_select]:h-10 [&_select]:w-full
                            [&_select]:min-w-0 [&_select]:truncate"
                        searchPlaceholder="Search by room number"
                        searchValue={filters.search}
                        onSearchChange={search => setFilters({ ...filters, search: Array.from(search).slice(0, 255).join("") })}
                        onReset={() => setFilters(emptyFilters)}
                        filters={[
                            {
                                label: "Room type",
                                icon: <Layers size={16} />,
                                value: filters.type,
                                onChange: type => setFilters({ ...filters, type }),
                                options: [{ label: "All room types", value: "" }, ...options]
                            },
                            {
                                label: "Active status",
                                icon: <CircleCheck size={16} />,
                                value: filters.status,
                                onChange: status => setFilters({ ...filters, status }),
                                options: [
                                    { label: "All statuses", value: "" },
                                    { label: "Active", value: "true" },
                                    { label: "Inactive", value: "false" }
                                ]
                            }
                        ]}
                    />
                </RoomTable>
            </>
        );
    }

    return (
        <div className="@container min-w-0">
            <PageHeader
                title={canManage ? "Rooms Management" : "Rooms"}
                description={canManage
                    ? "Manage rooms, room types and room availability."
                    : "View rooms and room types, and check availability."}
                centered={false}
                className="mb-6 sm:mb-6 md:mb-6"
                titleClassName="text-2xl md:text-2xl lg:text-2xl font-semibold tracking-normal"
                descriptionClassName="mt-1 sm:mt-1 text-sm sm:text-sm md:text-sm"
            />
            <PageNavbar items={tabs} />
            {content()}
            {editor && canOpenEditor(editor) && (
                <RoomEditor
                    {...editor}
                    options={options}
                    onClose={() => setEditor(null)}
                    onSaved={saved}
                    confirmStatus={confirmStatus}
                />
            )}
        </div>
    );
}
