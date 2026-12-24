import { useState } from "react";

import PageHeader from "@/components/ui/PageHeader";
import AdminTable from "@/components/ui/AdminTable";

const rateFormat = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

const roomColumns = [
    { header: "Room Number", accessor: "room_number", cellClassName: "font-medium" },
    { header: "Room Type", accessor: "room_type_name", cellClassName: "wrap-anywhere" },
    { header: "Capacity", accessor: "capacity", className: "text-right tabular-nums" },
    {
        header: "Nightly Rate",
        accessor: "nightly_rate",
        className: "text-right tabular-nums",
        render: room => rateFormat.format(room.nightly_rate)
    }
];

const typeColumns = [
    {
        header: "Room Type Name",
        accessor: "name",
        className: "w-1/4",
        cellClassName: "wrap-anywhere font-medium"
    },
    {
        header: "Description",
        accessor: "description",
        cellClassName: "whitespace-pre-wrap wrap-anywhere"
    }
];

function renderStatus(room) {
    const color = room.is_active
        ? "bg-emerald-50 text-emerald-700"
        : "bg-gray-100 text-gray-600";

    return (
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${color}`}>
            {room.is_active ? "Active" : "Inactive"}
        </span>
    );
}

export default function RoomTable({
    rows,
    pageSize = 5,
    pageKey,
    description,
    accessory,
    children,
    state,
    types = false,
    showStatus = false,
    actions,
    loading,
    label,
    emptyMessage,
    emptySubMessage
}) {
    const [pagination, setPagination] = useState({ pageKey, page: 1 });
    if (pagination.pageKey !== pageKey) {
        setPagination({ pageKey, page: 1 });
    }

    const columns = types ? [...typeColumns] : [...roomColumns];

    if (showStatus) {
        columns.push({ header: "Status", id: "status", render: renderStatus });
    }

    if (actions) {
        columns.push({
            header: "Actions",
            id: "actions",
            className: "w-px text-right",
            render: actions
        });
    }

    return (
        <section className="@container min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-3 p-5">
                <PageHeader
                    as="h2"
                    title={label}
                    description={description}
                    centered={false}
                    className="mb-0 sm:mb-0 md:mb-0"
                    titleClassName="text-lg sm:text-lg md:text-lg lg:text-lg font-semibold tracking-normal"
                    descriptionClassName="mt-1 sm:mt-1 text-sm sm:text-sm md:text-sm"
                />
                {accessory}
            </header>
            {children}
            {state ?? (
                <AdminTable
                    className="rounded-none border-0 border-t shadow-none [&_th]:whitespace-nowrap
                        [&_table]:min-w-[34rem]
                        [&_th]:py-3 [&_td]:h-[52px] [&_td:not([colspan])]:py-2 [&_td]:align-middle"
                    ariaLabel={label}
                    columns={columns}
                    data={rows}
                    loading={loading}
                    emptyMessage={emptyMessage}
                    emptySubMessage={emptySubMessage}
                    page={pagination.page}
                    clientPageSize={pageSize}
                    recordLabel={types ? "room type" : "room"}
                    onPageChange={page => setPagination({ pageKey, page })}
                />
            )}
        </section>
    );
}
