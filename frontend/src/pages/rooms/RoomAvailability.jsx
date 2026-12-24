import { useEffect, useRef, useState } from "react";
import { CalendarDays, CircleAlert, Inbox, Layers, Loader2, RotateCcw, Search } from "lucide-react";

import Button from "@/components/ui/Button";
import CardHeader from "@/components/ui/CardHeader";
import FormCombobox from "@/components/ui/FormCombobox";
import FormInput from "@/components/ui/FormInput";
import { getAvailability, roomError } from "@/services/rooms.service";
import RoomTable from "./RoomTable";

const emptyFilters = { arrival: "", departure: "", room_type_id: "" };
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

function ResultState({ icon: Icon, title, message, error = false, loading = false }) {
    return (
        <div
            role={error ? "alert" : "status"}
            className="flex flex-col items-center gap-2 border-t px-5 py-12 text-center text-sm"
        >
            <Icon
                aria-hidden="true"
                size={30}
                className={loading ? "motion-safe:animate-spin text-indigo-600"
                    : error ? "text-destructive" : "text-muted-foreground"}
            />
            <h3 className="font-semibold">{title}</h3>
            <p className="text-muted-foreground">{message}</p>
        </div>
    );
}

function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;

    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export default function RoomAvailability({ options }) {
    const [filters, setFilters] = useState(emptyFilters);
    const [results, setResults] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const request = useRef(null);

    useEffect(() => () => request.current?.abort(), []);

    function updateFilters(next) {
        request.current?.abort();
        request.current = null;
        setFilters(next);
        setResults(null);
        setError("");
        setLoading(false);
    }

    function changeFilter({ target }) {
        updateFilters({ ...filters, [target.name]: target.value });
    }

    async function search(event) {
        event.preventDefault();
        if (request.current) return;

        const { arrival, departure, room_type_id } = filters;
        if (!validDate(arrival) || !validDate(departure)) {
            setError("Enter valid arrival and departure dates.");
            return;
        }
        if (departure <= arrival) {
            setError("Departure must be after arrival.");
            return;
        }

        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        setError("");
        setResults(null);

        try {
            const params = { arrival, departure };
            if (room_type_id) params.room_type_id = room_type_id;

            const rooms = await getAvailability(params, controller.signal);
            if (!controller.signal.aborted) setResults(rooms);
        } catch (error) {
            if (!controller.signal.aborted) setError(roomError(error));
        } finally {
            if (request.current === controller) {
                request.current = null;
                setLoading(false);
            }
        }
    }

    const { arrival, departure } = filters;
    const nights = validDate(arrival) && validDate(departure) && departure > arrival
        ? (Date.parse(departure) - Date.parse(arrival)) / 86400000
        : 0;
    const duration = nights === 1 ? "1 night" : `${nights} nights`;
    const range = results && [
        dateFormat.format(Date.parse(arrival)),
        dateFormat.format(Date.parse(departure))
    ].join(" – ");

    let state;
    if (loading) {
        state = (
            <ResultState
                icon={Loader2}
                title="Checking availability"
                message="Looking for rooms for the selected dates."
                loading
            />
        );
    } else if (error) {
        state = (
            <ResultState
                icon={CircleAlert}
                title="Unable to check availability"
                message={error}
                error
            />
        );
    } else if (!results || !results.length) {
        state = (
            <ResultState
                icon={results ? Inbox : CalendarDays}
                title={results ? "No rooms available" : "Select your dates"}
                message={results
                    ? "Try different dates or another room type."
                    : "Enter arrival and departure dates, then search for available rooms."}
            />
        );
    }

    return (
        <div className="space-y-6">
            <form
                className="relative z-10 space-y-5 rounded-xl border bg-card p-5 shadow-sm"
                onSubmit={search}
                noValidate
            >
                <CardHeader
                    title="Search Availability"
                    subtitle="Choose the dates of the stay and optionally narrow the search by room type."
                    align="left"
                    gradient={false}
                    className="space-y-1"
                    titleClassName="text-lg md:text-lg lg:text-lg font-semibold tracking-normal"
                    subtitleClassName="normal-case tracking-normal font-normal"
                />
                <div className="grid gap-4 @2xl:grid-cols-3 [&_input]:h-10 [&_input]:min-w-0">
                    <FormInput
                        label="Arrival Date"
                        name="arrival"
                        type="date"
                        icon={CalendarDays}
                        value={filters.arrival}
                        onChange={changeFilter}
                        className="mb-0 min-w-0"
                        labelClassName="gap-2 [&_svg]:text-muted-foreground"
                        required
                    />
                    <FormInput
                        label="Departure Date"
                        name="departure"
                        type="date"
                        icon={CalendarDays}
                        value={filters.departure}
                        onChange={changeFilter}
                        className="mb-0 min-w-0"
                        labelClassName="gap-2 [&_svg]:text-muted-foreground"
                        required
                    />
                    <FormCombobox
                        label="Room Type"
                        icon={Layers}
                        name="room_type_id"
                        placeholder="All room types"
                        options={options}
                        value={filters.room_type_id}
                        onChange={changeFilter}
                        className="mb-0 min-w-0"
                        labelClassName="gap-2 [&_svg]:text-muted-foreground"
                    />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-medium" aria-live="polite">
                        {nights > 0 && duration}
                    </span>
                    <div className="ml-auto flex flex-wrap justify-end gap-3">
                        <Button
                            text="Reset"
                            iconLeft={<RotateCcw size={16} />}
                            className="h-10 rounded-xl tracking-normal sm:text-sm"
                            onClick={() => updateFilters(emptyFilters)}
                        />
                        <Button
                            type="submit"
                            variant="primary"
                            text="Search Availability"
                            className="h-10 rounded-xl tracking-normal sm:text-sm"
                            iconLeft={<Search size={16} />}
                            loading={loading}
                        />
                    </div>
                </div>
            </form>

            <RoomTable
                key={loading ? "loading" : "results"}
                label="Available Rooms"
                description={results && `${range} · ${duration}`}
                accessory={results && (
                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">
                        {results.length} available
                    </span>
                )}
                rows={results ?? []}
                state={state}
            />
        </div>
    );
}
