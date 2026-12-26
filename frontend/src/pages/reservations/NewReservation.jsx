import { useRef, useState } from "react";
import { CalendarDays, Check, Layers, Search, UserRound } from "lucide-react";
import Button from "@/components/ui/Button";
import FormCombobox from "@/components/ui/FormCombobox";
import FormInput from "@/components/ui/FormInput";
import { getGuest, getGuests } from "@/services/guests.service";
import { apiError } from "@/services/api";
import { getAvailability } from "@/services/rooms.service";
import { createReservation } from "@/services/reservations.service";
import { showError } from "@/lib/alerts";
import { stayDates } from "./stayDates";
import GuestDialog from "../guests/GuestDialog";
import useData from "@/hooks/useData";
import { formatDate } from "@/lib/format";
import { GuestInfo, LoadError, ReservationInfo } from "./ReservationInfo";
import { money } from "./reservationOptions";

const steps = ["Guest and Stay Details", "Select Available Room", "Review and Confirm"];

function GuestPicker({ guest, select, issue }) {
    const [search, setSearch] = useState("");
    const { data, loading, error, refresh } = useData(getGuests, search, search ? 250 : 0);
    const guests = data ?? [];
    const choices = guest && !search && !guests.some(item => item.id === guest.id) ? [guest, ...guests] : guests;
    return (
        <>
            <FormCombobox label="Registered guest" required error={issue} icon={UserRound} inlineOptions
                placeholder="Search by name, phone, email, identity or nationality"
                value={guest?.id} onSearchChange={setSearch}
                options={choices.map(item => ({ value: item.id, label: item.full_name + " - " + item.phone + " (#" + item.id + ")" }))}
                onChange={({ target }) => select(choices.find(item => item.id === target.value))} />
            {loading && <p role="status">Loading guests...</p>}
            {error && <LoadError message={error} retry={refresh} />}
            {guest && <div className="rounded-xl bg-slate-50 px-4"><GuestInfo guest={guest} /></div>}
        </>
    );
}

function loadRooms(params, signal) {
    return params ? getAvailability(params, signal) : [];
}

function RoomPicker({ params, options, selected, setRoom, filter, result }) {
    const { data, error, loading, refresh } = result;
    return (
        <>
            <FormCombobox icon={Layers} label="Room type" inlineOptions placeholder="All room types"
                options={options} value={params.room_type_id} onChange={({ target }) => filter(target.value)} />
            {loading && <p role="status">Finding available rooms...</p>}
            {error && <LoadError message={error} retry={refresh} />}
            {data?.length === 0 && <p role="status">No rooms available. Try another type or change your stay dates.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
                {data?.map(item => (
                    <label key={item.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4
                        ${selected === item ? "border-indigo-600 bg-indigo-50" : "hover:bg-slate-50"}`}>
                        <input type="radio" name="room" className="mt-1 accent-indigo-600"
                            checked={selected === item} onChange={() => setRoom(item)} />
                        <span className="min-w-0 wrap-anywhere">
                            <strong>Room {item.room_number}</strong>
                            <span className="block">{item.room_type_name} / Capacity {item.capacity}</span>
                            <span className="font-medium text-indigo-700">{money(item.nightly_rate)} per night</span>
                        </span>
                    </label>
                ))}
            </div>

        </>
    );
}

export default function NewReservation({ options, today, onClose, onSaved }) {
    const [step, setStep] = useState(0);
    const [guest, setGuest] = useState();
    const [params, setParams] = useState({ arrival: "", departure: "" });
    const [room, setRoom] = useState();
    const [busy, setBusy] = useState(false);
    const [attempted, setAttempted] = useState(false);
    const [guestError, setGuestError] = useState("");
    const dialog = useRef(null);
    const pending = useRef(false);
    const { arrival, departure } = params;
    const { errors, nights, minDeparture } = stayDates(params, today);
    const rooms = useData(loadRooms, step === 1 && nights ? params : null);
    const selected = rooms.data?.find(item => item.id === room?.id);
    if (step && !nights && !busy) setStep(0);
    const issue = guestError || (attempted && !guest ? "Select a registered guest." : "");

    function update(key, value) {
        setParams({ ...params, [key]: value || (key === "room_type_id" ? undefined : "") });
        setRoom(undefined);
    }

    async function submit(event) {
        event.preventDefault();
        if (pending.current) return;
        setAttempted(true);
        if (!guest || !stayDates(params).nights) {
            setStep(0);
            return;
        }
        if (step === 1 && !selected) return;
        if (step === 2 && !room?.id) return setStep(1);
        pending.current = true;
        setBusy(true);
        setGuestError("");
        try {
            if (step === 0) {
                const profile = await getGuest(guest.id);
                if (!profile.bookingEligible) {
                    setGuestError("Update the guest profile with valid name, phone and identity information first.");
                    setStep(0);
                    return;
                }
                const { full_name, phone, email, identity_type, identity_number } = profile.guest;
                const digits = Array.from(identity_number);
                setGuest({ id: guest.id, full_name, phone, email, identity_type,
                    identity_number: "****" + (digits.length > 4 ? digits.slice(-4).join("") : "") });
                setStep(1);
            } else if (step === 1) {
                const available = await getAvailability(params);
                const latest = available.find(item => item.id === selected.id);
                if (!latest) {
                    setRoom(undefined);
                    rooms.refresh();
                    dialog.current?.close();
                    await showError("Room no longer available. Select another room.");
                    dialog.current?.showModal();
                    return;
                }
                setRoom(latest);
                setStep(2);
            } else {
                const result = await createReservation({
                    guest_id: guest.id, room_id: room.id, arrival_date: arrival, departure_date: departure
                });
                dialog.current?.close();
                onSaved(result);
            }
        } catch (err) {
            if (err.response?.status === 409) {
                setRoom(undefined);
                setStep(1);
            }
            if (step === 0 && err.response?.status === 404) {
                setGuestError("Guest not found. Select another registered guest.");
                return;
            }
            if (!stayDates(params).nights) {
                setStep(0);
                return;
            }
            dialog.current?.close();
            await showError(apiError(err));
            dialog.current?.showModal();
        } finally {
            pending.current = false;
            setBusy(false);
        }
    }

    return (
        <GuestDialog compact dialogRef={dialog} title="New Reservation" onClose={onClose} saving={busy}>
            <ol className="grid shrink-0 grid-cols-3 gap-2 px-5 pt-3 text-xs font-medium" aria-label="Reservation progress">
                {steps.map((label, index) => (
                    <li key={label} aria-current={index === step ? "step" : undefined}
                        className={`flex min-w-0 items-start gap-1 border-t-2 pt-2 wrap-anywhere ${index === step ? "border-indigo-600 text-indigo-700" :
                            index < step ? "border-emerald-600 text-emerald-700" : "text-muted-foreground"}`}>
                        <span className="shrink-0">{index < step ? <Check size={14} /> : index + 1}</span>
                        <span className={index === step ? "" : "sr-only sm:not-sr-only"}>{label}</span>
                    </li>
                ))}
            </ol>
            <form noValidate className="flex min-h-0 flex-auto flex-col" onSubmit={submit}>
                <div key={step} tabIndex={0} aria-label={steps[step]} role="region" className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-5 py-3 text-sm">
                    <fieldset disabled={busy} className="min-w-0 space-y-4">
                        {step === 0 && <>
                            <GuestPicker guest={guest} issue={issue} select={value => { setGuest(value); setGuestError(""); }} />
                            <div className="grid gap-4 sm:grid-cols-2">
                                {["arrival", "departure"].map(key => (
                                    <FormInput key={key} type="date" required icon={CalendarDays}
                                        min={key === "arrival" ? today : minDeparture}
                                        error={attempted || params[key] ? errors[key] : undefined}
                                        className="min-w-0 mb-0" inputClassName="min-w-0"
                                        max="9999-12-31" value={params[key]}
                                        label={key === "arrival" ? "Arrival Date" : "Departure Date"}
                                        onChange={event => update(key, event.target.value)} />
                                ))}
                            </div>
                        </>}
                        {step === 1 && <>
                            <p className="font-medium">{formatDate(arrival)} - {formatDate(departure)} ({nights} nights)</p>
                            <RoomPicker params={params} options={options} selected={selected} setRoom={setRoom}
                                filter={value => update("room_type_id", value)}
                                result={rooms} />
                        </>}
                        {step === 2 && <ReservationInfo preview record={{
                            ...guest, ...room, arrival_date: arrival, departure_date: departure,
                            total_nights: nights, nightly_rate_snapshot: room.nightly_rate,
                            total_amount: Math.round(Number(room.nightly_rate) * 100) * nights / 100
                        }} />}
                    </fieldset>
                </div>
                <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-card px-5 py-3
                    [&_button]:min-h-10 [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:text-sm [&_button]:tracking-normal">
                    <Button variant="outline" text={step ? "Back" : "Cancel"} disabled={busy}
                        onClick={() => { if (step) setStep(step - 1); else onClose(); }} />
                    <Button key={step} type="submit" disabled={step === 1 && !selected} loading={busy} variant="primary"
                        className="ml-auto"
                        iconLeft={step === 0 ? <Search size={16} /> : step === 2 ? <Check size={16} /> : null}
                        text={step === 0 ? "Find Available Rooms" : step === 1 ? "Continue" : "Confirm Reservation"} />
                </footer>
            </form>
        </GuestDialog>
    );
}
