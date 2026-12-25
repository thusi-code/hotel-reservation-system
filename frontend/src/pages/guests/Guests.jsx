import { useLocation } from "react-router-dom";
import { useState } from "react";
import { Eye, History, Pencil, Plus } from "lucide-react";

import Button from "@/components/ui/Button";
import FilterBar from "@/components/ui/FilterBar";
import PageHeader from "@/components/ui/PageHeader";
import RecordTable from "@/components/ui/RecordTable";
import { hasPermission, PERMISSIONS } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";
import { showSuccess } from "@/lib/alerts";
import { getGuests } from "@/services/guests.service";
import GuestDrawer from "./GuestDrawer";
import GuestEditor from "./GuestEditor";
import GuestError from "./GuestError";
import { formatDate } from "./format";
import { identityLabels } from "./guestOptions";
import useGuestData from "./useGuestData";
import "./GuestDrawer.css";

const columns = [
    { header: "Guest ID", accessor: "id" },
    { header: "Full Name", accessor: "full_name", cellClassName: "min-w-40 wrap-anywhere font-medium" },
    { header: "Phone Number", accessor: "phone", cellClassName: "whitespace-nowrap" },
    {
        header: "Email Address",
        id: "email",
        cellClassName: "min-w-44 wrap-anywhere",
        render: guest => guest.email || "—"
    },
    {
        header: "Identity Type",
        id: "identity_type",
        render: guest => identityLabels[guest.identity_type]
    },
    {
        header: "Identity Number",
        accessor: "identity_number",
        cellClassName: "whitespace-nowrap tabular-nums"
    },
    {
        header: "Nationality",
        id: "nationality",
        cellClassName: "min-w-36 wrap-anywhere",
        render: guest => guest.nationality || "—"
    },
    {
        header: "Registered Date",
        id: "created_at",
        cellClassName: "whitespace-nowrap",
        render: guest => formatDate(guest.created_at)
    }
];

function Action({ label, icon, onClick }) {
    return (
        <Button
            title={label}
            aria-label={label}
            size="small"
            variant="ghost"
            className="h-9 w-9 rounded-lg p-0 sm:p-0 focus-visible:ring-offset-2
                bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            iconLeft={icon}
            onClick={onClick}
        />
    );
}

export default function Guests() {
    const { user } = useAuth();
    const canCreate = hasPermission(user.role, PERMISSIONS.GUEST_CREATE);
    const canEdit = hasPermission(user.role, PERMISSIONS.GUEST_UPDATE);
    const [search, setSearch] = useState("");
    const { state } = useLocation();
    const [panel, setPanel] = useState(() => canCreate && state?.registerGuest ? { mode: "add" } : null);
    const drawerOpen = panel?.mode === "overview" || panel?.mode === "history";
    const query = search.trim();
    const { data, loading, error, refresh } = useGuestData(getGuests, query, query ? 250 : 0);

    function close() {
        setPanel(null);
    }

    function saved(message) {
        if (!panel.guest) setSearch("");
        close();
        refresh();
        showSuccess(message);
    }

    function actions(guest) {
        return (
            <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                <Action
                    label="View Details"
                    icon={<Eye size={16} />}
                    onClick={event => setPanel({ mode: "overview", guest, trigger: event.currentTarget })}
                />
                {canEdit && (
                    <Action
                        label="Edit Guest"
                        icon={<Pencil size={16} />}
                        onClick={() => setPanel({ mode: "edit", guest })}
                    />
                )}
                <Action
                    label="View Booking History"
                    icon={<History size={16} />}
                    onClick={event => setPanel({ mode: "history", guest, trigger: event.currentTarget })}
                />
            </div>
        );
    }

    const actionColumn = {
        header: "Actions",
        id: "actions",
        className: "w-px text-right",
        render: actions
    };

    return (
        <div className="guests-content">
            <div
                inert={drawerOpen}
                className="guests-list @container p-4 md:p-6 lg:p-8"
            >
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <PageHeader
                        title="Guests"
                        description={canCreate
                            ? "Manage guest information and view booking history."
                            : "View guest information and booking history."}
                        centered={false}
                        className="mb-0 sm:mb-0 md:mb-0"
                        titleClassName="text-2xl md:text-2xl lg:text-2xl font-semibold tracking-normal"
                        descriptionClassName="mt-1 sm:mt-1 text-sm sm:text-sm md:text-sm"
                    />
                    {canCreate && (
                        <Button
                            text="Add Guest"
                            variant="primary"
                            className="h-10 rounded-xl tracking-normal sm:text-sm"
                            iconLeft={<Plus size={16} />}
                            onClick={() => setPanel({ mode: "add" })}
                        />
                    )}
                </div>
                <RecordTable
                    label="All Guests"
                    recordLabel="guest"
                    columns={[...columns, actionColumn]}
                    rows={data ?? []}
                    pageKey={query}
                    loading={loading}
                    state={error ? <GuestError message={error} retry={refresh} /> : null}
                    emptyMessage={query ? "No matching guests" : "No guests yet"}
                    emptySubMessage={query
                        ? "Try another name, phone number or email."
                        : "No guests have been registered."}
                >
                    <FilterBar
                        embedded
                        className="px-5 pb-5 [&_input]:h-10 [&_.grid]:@sm:grid-cols-[minmax(0,1fr)_auto]"
                        searchPlaceholder="Search by name, phone, email, identity number or nationality"
                        searchValue={search}
                        onSearchChange={setSearch}
                        onReset={() => setSearch("")}
                    />
                </RecordTable>
            </div>
            {((panel?.mode === "add" && canCreate) || (panel?.mode === "edit" && canEdit)) && (
                <GuestEditor guest={panel.guest} onClose={close} onSaved={saved} />
            )}
            {drawerOpen && (
                <GuestDrawer
                    guest={panel.guest}
                    trigger={panel.trigger}
                    mode={panel.mode}
                    onModeChange={mode => setPanel({ ...panel, mode })}
                    onClose={close}
                />
            )}
        </div>
    );
}
