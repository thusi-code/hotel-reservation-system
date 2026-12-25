import { BedDouble, CalendarDays, Coins, UserRound } from "lucide-react";
import { formatDate } from "../guests/format";
import { identityLabels } from "../guests/guestOptions";
import { money, statuses } from "./reservationOptions";

export function Status({ value }) {
    const { badge, label } = statuses[value];
    return <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${badge}`}>{label}</span>;
}

export function Section({ icon: Icon, title, fields, highlight }) {
    return (
        <section className="space-y-2 py-3">
            <h3 className="flex items-center gap-2 font-semibold"><Icon size={17} />{title}</h3>
            <dl className="grid gap-x-5 gap-y-2 text-sm sm:grid-cols-2">
                {Object.entries(fields).map(([label, value]) => (
                    <div key={label} className={label === highlight
                        ? "col-span-full flex flex-wrap items-center justify-between gap-2 rounded-lg bg-indigo-50 px-3 py-2 wrap-anywhere"
                        : "min-w-0 wrap-anywhere"}>
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd>{value || "\u2014"}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

export function GuestInfo({ guest, detailed }) {
    return <Section icon={UserRound} title="Guest Information" fields={{
        "Full name": guest.full_name, Phone: guest.phone,
        [identityLabels[guest.identity_type] || "Identity"]: guest.identity_number,
        ...((guest.email || detailed) && { Email: guest.email }), ...(detailed && { Nationality: guest.nationality, Address: guest.address })
    }} />;
}

export function ReservationInfo({ record: r, preview = false }) {
    const totalLabel = preview ? "Estimated total" : "Total amount";
    return (
        <div className="divide-y">
            <GuestInfo guest={r} detailed={!preview} />
            <Section icon={BedDouble} title="Room Information" fields={{
                "Room number": r.room_number, "Room type": r.room_type_name, Capacity: r.capacity
            }} />
            <Section icon={CalendarDays} title="Stay Information" fields={{
                Arrival: formatDate(r.arrival_date), Departure: formatDate(r.departure_date), "Total nights": r.total_nights
            }} />
            <Section icon={Coins} title="Pricing Information" highlight={totalLabel} fields={{
                [preview ? "Nightly rate" : "Nightly rate snapshot"]: money(r.nightly_rate_snapshot),
                Nights: r.total_nights,
                [totalLabel]: <strong className="text-lg text-indigo-700">{money(r.total_amount)}</strong>
            }} />
        </div>
    );
}

export function LoadError({ message, retry }) {
    return <div role="alert" className="p-4 text-sm text-destructive">{message}
        <button className="ml-3 underline" onClick={retry} type="button">Retry</button>
    </div>;
}
