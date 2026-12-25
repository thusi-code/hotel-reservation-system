// React Router imports
import { useNavigate, useSearchParams } from "react-router-dom";
// Icon imports
import {
    ChartColumn,
    BedDouble,
    CalendarCheck,
    CalendarDays,
    ChevronRight,
    DoorOpen,
    Layers,
    LogIn,
    LogOut,
    Plus,
    RefreshCw,
    Search,
    UserPlus,
    Users
} from "lucide-react";
// Chart component imports
import {
    BarChartComponent,
    LineChartComponent,
    PieChartComponent
} from "@/components/charts";

// Shared UI component imports
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import AdminTable from "@/components/ui/AdminTable";
import ModernCard from "@/components/ui/ModernCard";
import PageNavbar from "@/components/ui/PageNavbar";
import StatCard from "@/components/ui/StatCard";

// Authentication, permissions and API imports
import { ROLES } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";
import { getDashboard } from "@/services/reservations.service";

// Shared feature utilities and hooks
import { formatDate } from "./guests/format";
import useGuestData from "./guests/useGuestData";
import { reservationDistribution } from "./reports/reportModel";
import { LoadError, Status } from "./reservations/ReservationInfo";
import { statuses } from "./reservations/reservationOptions";
import {
    checkInError,
    hotelZone,
    useHotelToday
} from "./reservations/stayDates";
import useReservationActions from "./reservations/useReservationActions";

// Activity timestamp formatter
const timestamp = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: hotelZone
});

// Responsive grid layouts
const grid = "grid min-w-0 gap-4 @4xl:grid-cols-[minmax(0,13fr)_minmax(0,7fr)]";
const four = "grid gap-3 @md:grid-cols-2 @4xl:grid-cols-4";

// Shared card configuration
const panel = {
    padding: "small",
    rounded: "xl",
    hover: false,
    glow: false,
    shadow: "none",
    className: "min-w-0 [&>div]:h-full"
};

// Chart date formatter
const shortDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC"
});

// Dashboard statistics section
function Statistics({ data, manager }) {
    const { rooms, reservations, scheduled, today, trend } = data;

    // Pending check-in and check-out counts
    const pending = scheduled.filter(
        row =>
            row.status === "confirmed" &&
            row.arrival_date === today &&
            !checkInError(row, today)
    ).length;

    const leaving = scheduled.filter(
        row =>
            row.status === "checked_in" &&
            row.departure_date === today
    ).length;

    // Role-based statistic cards
    const cards = manager
        ? [
            [
                "Total Rooms",
                rooms.total,
                BedDouble,
                "bg-purple-600",
                `${rooms.types} room types`
            ],
            [
                "Booked Rooms",
                trend.at(-1).booked,
                CalendarCheck,
                "bg-blue-600",
                "Scheduled today"
            ],
            [
                "Active Rooms",
                rooms.active,
                DoorOpen,
                "bg-emerald-600",
                `${rooms.inactive} inactive rooms`
            ],
            [
                "Total Reservations",
                reservations.total,
                CalendarDays,
                "bg-indigo-600",
                "All-time reservations"
            ]
        ]
        : [
            [
                "Today's Arrivals",
                reservations.arrivals,
                LogIn,
                "bg-blue-600",
                `${pending} pending check-ins`
            ],
            [
                "Today's Departures",
                reservations.departures,
                LogOut,
                "bg-purple-600",
                `${leaving} pending check-outs`
            ],
            [
                "Checked-in Guests",
                reservations.guests,
                Users,
                "bg-emerald-600",
                "Currently staying"
            ],
            [
                "Available Rooms",
                data.available,
                BedDouble,
                "bg-indigo-600",
                "Today to tomorrow"
            ]
        ];

    return <section className={four}>
        {cards.map(([label, value, icon, color, text]) =>
            <StatCard
                key={label}
                {...{ label, value, icon, color, text }}
                animate={false}
                className="p-4 [&>div]:gap-2"
            />
        )}
    </section>;
}

// Dashboard overview and charts section
function Overview({ data, manager }) {
    const { points } = reservationDistribution(data.reservations);
    const week = manager ? data.trend : data.schedule;

    // Shared chart configuration
    const chart = {
        compact: true,
        height: 240,
        allowDecimals: false,
        leftAxisDomain: [0, "auto"],
        subtitle: `${formatDate(week[0].day)} to ${formatDate(data.today)}`,
        data: week.map(row => ({
            ...row,
            label: shortDate.format(new Date(row.day))
        }))
    };

    return <section className={grid}>
        {manager
            ? <LineChartComponent
                {...chart}
                title="Booked Room Trend"
                area={false}
                curve="linear"
                showLegend={false}
                lines={[
                    {
                        key: "booked",
                        name: "Booked Room Count",
                        color: "#4f46e5"
                    }
                ]}
            />
            : <BarChartComponent
                {...chart}
                title="Weekly Arrivals & Departures"
                xAxisKey="label"
                barSize="4%"
                bars={[
                    {
                        key: "arrivals",
                        name: "Arrivals",
                        color: "#2563eb"
                    },
                    {
                        key: "departures",
                        name: "Departures",
                        color: "#7c3aed"
                    }
                ]}
            />
        }

        <PieChartComponent
            compact
            title="Reservation Status"
            data={points}
            nameKey="label"
            colors={points.map(point => point.fill)}
            innerRadius="68%"
            outerRadius="98%"
            height={196}
            centerTotal
            isTotal={false}
            showLegend={false}
            emptyMessage="0 reservations"
            footer={
                <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    {points.map(({ label, value, fill }) =>
                        <li
                            key={label}
                            className="flex items-center gap-1.5"
                        >
                            <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: fill }}
                            />
                            {label} <strong className="ml-auto">{value}</strong>
                        </li>
                    )}
                </ul>
            }
        />
    </section>;
}

// Daily reservation operations section
function Operations({ data, actions, open, view }) {
    const [params] = useSearchParams();
    const { reservations, today, scheduled, upcoming } = data;

    // Reservation operation tabs
    const tabs = [
        {
            value: "arrivals",
            label: `Arrivals (${reservations.arrivals})`,
            target: "checked_in",
            date: "arrival_date"
        },
        {
            value: "departures",
            label: `Departures (${reservations.departures})`,
            target: "checked_out",
            date: "departure_date"
        },
        {
            value: "upcoming",
            label: `Upcoming (${reservations.upcoming})`,
            target: null,
            date: "arrival_date"
        }
    ];

    // Selected tab and reservation rows
    const { target, date } =
        tabs.find(tab => tab.value === params.get("tab")) ?? tabs[0];

    const rows = target
        ? scheduled.filter(row => row[date] === today).slice(0, 5)
        : upcoming;

    // Operations table columns
    const columns = [
        {
            header: "Guest",
            accessor: "full_name",
            cellClassName: "min-w-24 wrap-anywhere"
        },
        {
            header: "Room",
            accessor: "room_number"
        },
        {
            header: "Booking Reference",
            accessor: "booking_reference",
            render: row =>
                <Button
                    variant="ghost"
                    size="small"
                    border={false}
                    text={row.booking_reference}
                    className="p-0 text-indigo-700 tracking-normal hover:underline sm:p-0 sm:text-xs"
                    onClick={event => view(row, event.currentTarget)}
                />
        },
        {
            header: date === "departure_date" ? "Departure" : "Arrival",
            accessor: date,
            render: row => formatDate(row[date])
        },
        {
            header: "Status",
            accessor: "status",
            render: row => <Status value={row.status} />
        },
        {
            header: "Action",
            id: "actions",
            render: row => actions(row, false, target)
        }
    ];

    return <ModernCard {...panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Today's Operations</h2>

            <Button
                text="View All"
                variant="ghost"
                size="small"
                className="tracking-normal text-indigo-700"
                onClick={() => open(
                    "reservations",
                    target ? { [date]: today } : { upcoming: true }
                )}
            />
        </div>

        <PageNavbar
            items={tabs}
            className="my-2! border-0! p-0! shadow-none! [&_a]:px-3 [&_a]:py-2 [&_a]:text-xs"
        />

        <AdminTable
            ariaLabel="Today's Operations"
            columns={columns}
            data={rows}
            emptyMessage={
                target
                    ? "No scheduled reservations"
                    : "No upcoming confirmed reservations"
            }
            className="rounded-none border-0 shadow-none [&_table]:text-xs [&_td]:px-2 [&_td]:py-1.5
                [&_th]:px-2 [&_th]:py-2 [&_th]:tracking-normal [&_th]:text-xs [&_td_span]:text-xs"
        />
    </ModernCard>;
}

// Recent reservation activity section
function Activity({ events }) {
    return <ModernCard {...panel}>
        <h2 className="mb-3 font-semibold">Recent Activity</h2>

        {!events.length &&
            <p className="text-sm text-muted-foreground">No reservation events yet</p>
        }

        <ol className="ml-4 border-l">
            {events.map(event => {
                const { icon: Icon, badge, label } = statuses[event.to_status];

                return <li
                    key={event.id}
                    className="relative pb-3 pl-6 text-xs last:pb-0"
                >
                    <span
                        className={`absolute -left-4 grid size-8 place-items-center rounded-full ${badge}`}
                    >
                        <Icon size={15} />
                    </span>

                    <p className="font-medium">
                        {event.to_status === "confirmed" ? "Reservation created" : label}
                    </p>

                    <p className="my-0.5 wrap-anywhere">
                        {event.booking_reference} &middot; Room {event.room_number}
                    </p>

                    <p className="text-muted-foreground wrap-anywhere">
                        {event.actor_name} &middot; {timestamp.format(new Date(event.occurred_at))}
                    </p>
                </li>;
            })}
        </ol>
    </ModernCard>;
}

// Main dashboard component
export default function Dashboard() {
    // Authentication and role information
    const { user } = useAuth();
    const navigate = useNavigate();
    const manager = user.role === ROLES.MANAGER;
    const day = useHotelToday();

    // Dashboard data loading
    const { data, loading, error, refresh } = useGuestData(
        getDashboard,
        `${user.role}:${day}`
    );

    const today = data?.today ?? day;

    // Reservation actions and details
    const { actions, details, busy, view } = useReservationActions(
        today,
        refresh,
        manager
    );

    // Role-based navigation helper
    function open(path, state) {
        navigate(`/${user.role}/${path}`, { state });
    }

    // Shared availability shortcut
    const availability = [
        "Check Availability",
        Search,
        "rooms?tab=availability"
    ];

    // Role-based quick actions
    const shortcuts = manager
        ? [
            ["Manage Rooms", BedDouble, "rooms"],
            ["Manage Room Types", Layers, "rooms?tab=types"],
            availability,
            ["View Reports", ChartColumn, "reports"]
        ]
        : [
            ["New Reservation", Plus, "reservations", { newReservation: true }],
            ["Register Guest", UserPlus, "guests", { registerGuest: true }],
            availability,
            ["View Calendar", CalendarDays, "calendar"]
        ];

    // Dashboard layout
    return <div className="@container min-w-0 space-y-4">
        {/* Dashboard header */}
        <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <PageHeader
                title="Dashboard"
                centered={false}
                className="mb-0 sm:mb-0 md:mb-0"
                description={`Welcome, ${user.full_name}. ${manager
                    ? "Review room bookings and reservation activity."
                    : "Manage today's arrivals and departures."}`}
                titleClassName="text-2xl md:text-2xl lg:text-2xl font-semibold tracking-normal"
                descriptionClassName="mt-1 sm:mt-1 text-sm sm:text-sm md:text-sm"
            />

            <div className="flex flex-wrap items-center gap-3 text-sm">
                <time
                    dateTime={today}
                    className="flex items-center gap-2"
                >
                    <CalendarDays size={16} className="text-indigo-600" />{formatDate(today)}
                </time>

                <Button
                    text="Refresh"
                    size="small"
                    variant="outline"
                    disabled={loading || busy}
                    className="rounded-xl tracking-normal"
                    iconLeft={<RefreshCw size={16} />}
                    onClick={refresh}
                />
            </div>
        </header>

        {/* Loading state */}
        {loading && <p role="status">Loading dashboard...</p>}

        {/* Error state */}
        {error && <LoadError message={error} retry={refresh} />}

        {/* Dashboard statistics, charts and operations */}
        {data && <>
            <Statistics
                data={data}
                manager={manager}
            />

            <Overview
                data={data}
                manager={manager}
            />

            <section className={grid}>
                <Operations
                    data={data}
                    actions={actions}
                    open={open}
                    view={view}
                />

                <Activity events={data.activity} />
            </section>
        </>}

        {/* Quick actions section */}
        <section>
            <h2 className="mb-2 font-semibold">Quick Actions</h2>

            <div className={four}>
                {shortcuts.map(([label, Icon, path, state]) =>
                    <Button
                        key={label}
                        text={label}
                        size="small"
                        border
                        className="justify-start rounded-xl bg-card px-3 py-3 text-left text-sm tracking-normal shadow-sm
                            sm:px-3 sm:py-3 sm:text-sm [&>span:first-child]:size-8 [&>span:last-child]:ml-auto"
                        iconLeft={
                            <span className="grid size-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                                <Icon size={17} />
                            </span>
                        }
                        iconRight={
                            <ChevronRight
                                size={16}
                                className="text-muted-foreground"
                            />
                        }
                        onClick={() => open(path, state)}
                    />
                )}
            </div>
        </section>

        {/* Reservation details */}
        {details}
    </div>;
}