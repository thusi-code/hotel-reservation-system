import RecordTable from "@/components/ui/RecordTable";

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

export default function RoomTable({ types = false, showStatus = false, actions, ...props }) {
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
        <RecordTable
            {...props}
            columns={columns}
            recordLabel={types ? "room type" : "room"}
        />
    );
}
