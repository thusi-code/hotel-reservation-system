import { useId } from "react";
import {
    BedDouble,
    CalendarDays,
    Clock,
    Flag,
    Hash,
    History,
    IdCard,
    Loader2,
    Mail,
    MapPin,
    Phone,
    User
} from "lucide-react";

import Button from "@/components/ui/Button";
import { getGuest, getGuestHistory } from "@/services/guests.service";
import GuestDialog from "./GuestDialog";
import GuestError from "./GuestError";
import { formatDate } from "./format";
import { identityLabels } from "./guestOptions";
import useGuestData from "./useGuestData";

const amounts = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

const rates = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 2 });
const registeredDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

const updatedTime = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC"
});

const statuses = {
    confirmed: ["Confirmed", "bg-blue-50 text-blue-700"],
    checked_in: ["Checked in", "bg-emerald-50 text-emerald-700"],
    checked_out: ["Checked out", "bg-gray-100 text-gray-600"],
    cancelled: ["Cancelled", "bg-red-50 text-red-600"]
};

const tabs = [
    { value: "overview", label: "Overview", icon: User },
    { value: "history", label: "Booking History", icon: History }
];

function GuestSummary({ guest }) {
    const names = guest.full_name.trim().split(/\s+/);
    const first = Array.from(names[0])[0] ?? "";
    const last = names.length > 1 ? Array.from(names.at(-1))[0] : "";

    return (
        <div className="guest-summary flex shrink-0 items-center gap-3 py-4">
            <span aria-hidden="true" className="guest-avatar">
                {(first + last).toUpperCase()}
            </span>
            <div className="min-w-0">
                <h3
                    className="line-clamp-2 font-semibold leading-snug wrap-anywhere"
                    title={guest.full_name}
                >
                    {guest.full_name}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">Guest #{guest.id}</p>
            </div>
        </div>
    );
}

function ProfileTabs({ prefix, mode, onModeChange }) {
    function navigate(event) {
        const index = tabs.findIndex(tab => tab.value === mode);
        const targets = {
            ArrowLeft: (index + tabs.length - 1) % tabs.length,
            ArrowRight: (index + 1) % tabs.length,
            Home: 0,
            End: tabs.length - 1
        };
        const next = targets[event.key];
        if (next === undefined) return;

        event.preventDefault();
        event.currentTarget.children[next].focus();
        onModeChange(tabs[next].value);
    }

    return (
        <div
            role="tablist"
            aria-label="Guest profile"
            className="flex shrink-0 gap-1 border-b pb-3"
            onKeyDown={navigate}
        >
            {tabs.map(({ value, label, icon: Icon }) => {
                const active = mode === value;
                const style = active
                    ? "bg-purple-50 text-purple-600"
                    : "text-gray-600 hover:bg-purple-50 hover:text-purple-600";

                return (
                    <button
                        key={value}
                        type="button"
                        role="tab"
                        id={`${prefix}-${value}`}
                        aria-selected={active}
                        aria-controls={`${prefix}-panel`}
                        tabIndex={active ? 0 : -1}
                        onClick={() => onModeChange(value)}
                        className={`flex min-w-0 flex-auto cursor-pointer items-center justify-center
                            gap-1.5 rounded-full px-2 py-2.5 text-xs font-medium transition-colors
                            focus-visible:outline-2 focus-visible:outline-purple-600 sm:text-sm ${style}`}
                    >
                        <Icon size={16} className="shrink-0" aria-hidden="true" />
                        {label}
                    </button>
                );
            })}
        </div>
    );
}

function Field({ label, children }) {
    return (
        <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-sm font-medium wrap-anywhere">{children}</dd>
        </div>
    );
}

function InformationRow({ icon: Icon, label, children }) {
    return (
        <div className="guest-information-row">
            <span className="guest-information-icon" aria-hidden="true">
                <Icon size={18} />
            </span>
            <dl>
                <Field label={label}>{children}</Field>
            </dl>
        </div>
    );
}

function InformationSection({ title, children }) {
    return (
        <section>
            <h3 className="mb-2 font-semibold">{title}</h3>
            <div className="divide-y">{children}</div>
        </section>
    );
}

function GuestOverview({ guest }) {
    return (
        <div className="space-y-5">
            <InformationSection title="Personal Information">
                <InformationRow label="Full Name" icon={User}>
                    {guest.full_name}
                </InformationRow>
                <InformationRow label="Phone Number" icon={Phone}>
                    {guest.phone}
                </InformationRow>
                <InformationRow label="Email Address" icon={Mail}>
                    {guest.email || "Not provided"}
                </InformationRow>
            </InformationSection>
            <InformationSection title="Identity Information">
                <InformationRow label="Identity Type" icon={IdCard}>
                    {identityLabels[guest.identity_type]}
                </InformationRow>
                <InformationRow label="Identity Number" icon={Hash}>
                    {guest.identity_number}
                </InformationRow>
                <InformationRow label="Nationality" icon={Flag}>
                    {guest.nationality || "Not provided"}
                </InformationRow>
                <InformationRow label="Address" icon={MapPin}>
                    <span className="whitespace-pre-wrap">{guest.address || "Not provided"}</span>
                </InformationRow>
            </InformationSection>
            <InformationSection title="Record Information">
                <InformationRow label="Registered Date" icon={CalendarDays}>
                    {registeredDate.format(new Date(guest.created_at))}
                </InformationRow>
                <InformationRow label="Last Updated" icon={Clock}>
                    {updatedTime.format(new Date(guest.updated_at))} UTC
                </InformationRow>
            </InformationSection>
        </div>
    );
}

function Booking({ booking }) {
    const [label, color] = statuses[booking.status];

    return (
        <li className="guest-booking space-y-3 rounded-xl border bg-card p-3 md:p-4">
            <div className="flex items-start justify-between gap-2">
                <h4 className="min-w-0 text-sm font-semibold leading-6 wrap-anywhere">
                    <span className="sr-only">Booking reference </span>
                    {booking.booking_reference}
                </h4>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${color}`}>
                    {label}
                </span>
            </div>
            <div className="flex items-center gap-2 text-sm">
                <BedDouble size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                <p className="min-w-0 wrap-anywhere">
                    Room {booking.room_number} — {booking.room_type_name}
                </p>
            </div>
            <dl className="guest-booking-fields">
                <Field label="Arrival Date">{formatDate(booking.arrival_date)}</Field>
                <Field label="Departure Date">{formatDate(booking.departure_date)}</Field>
                <Field label="Total Nights">{booking.total_nights}</Field>
                <Field label="Nightly Rate">LKR {rates.format(booking.nightly_rate_snapshot)}</Field>
            </dl>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
                <span className="text-muted-foreground">Booking Total</span>
                <span className="ml-auto font-semibold text-purple-600 tabular-nums wrap-anywhere">
                    LKR {amounts.format(booking.total_amount)}
                </span>
            </div>
        </li>
    );
}

function Reservations({ bookings }) {
    return (
        <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Reservations</h3>
                <span className="text-sm text-muted-foreground tabular-nums">
                    {bookings.length} {bookings.length === 1 ? "booking" : "bookings"}
                </span>
            </div>
            {bookings.length ? (
                <ul className="space-y-4">
                    {bookings.map(booking => (
                        <Booking key={booking.booking_reference} booking={booking} />
                    ))}
                </ul>
            ) : (
                <div className="px-2 py-12 text-center">
                    <CalendarDays
                        size={32}
                        className="mx-auto mb-3 text-muted-foreground"
                        aria-hidden="true"
                    />
                    <h4 className="font-semibold">No Booking History</h4>
                    <p className="mt-1 text-sm text-muted-foreground">
                        This guest does not have any reservations yet.
                    </p>
                </div>
            )}
        </section>
    );
}

export default function GuestDrawer({ guest, mode, onModeChange, onClose, trigger }) {
    const prefix = useId();
    const history = mode === "history";
    const { data, error, loading, refresh } = useGuestData(
        history ? getGuestHistory : getGuest,
        guest.id
    );

    return (
        <GuestDialog
            title="Guest Profile"
            subtitle="View guest information and reservations."
            onClose={onClose}
            returnFocus={trigger}
            drawer
        >
            <GuestSummary guest={data?.guest ?? guest} />
            <ProfileTabs prefix={prefix} mode={mode} onModeChange={onModeChange} />
            <div
                key={mode}
                id={`${prefix}-panel`}
                role="tabpanel"
                aria-labelledby={`${prefix}-${mode}`}
                aria-busy={loading}
                tabIndex={0}
                className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain py-5
                    focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-purple-600"
            >
                {loading && (
                    <p role="status" className="py-8 text-center text-sm">
                        <Loader2 className="mx-auto mb-3 text-purple-600 motion-safe:animate-spin" />
                        {history ? "Loading booking history…" : "Loading guest information…"}
                    </p>
                )}
                {error && <GuestError message={error} retry={refresh} />}
                {data && (history
                    ? <Reservations bookings={data.reservations} />
                    : <GuestOverview guest={data.guest} />
                )}
            </div>
            <footer className="flex shrink-0 justify-end border-t py-3">
                <Button
                    text="Close"
                    variant="outline"
                    className="h-10 rounded-xl border-border text-foreground tracking-normal sm:text-sm"
                    onClick={onClose}
                />
            </footer>
        </GuestDialog>
    );
}
