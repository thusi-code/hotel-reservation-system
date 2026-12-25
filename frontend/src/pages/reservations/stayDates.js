import { useEffect, useState } from "react";
import { formatDate } from "../guests/format";

export const hotelZone = "Asia/Colombo";
const calendar = new Intl.DateTimeFormat("sv-SE", {
    timeZone: hotelZone, year: "numeric", month: "2-digit", day: "2-digit"
});

export function hotelToday() {
    return calendar.format(new Date());
}

export function useHotelToday() {
    const [today, setToday] = useState(hotelToday);
    useEffect(() => {
        const update = () => setToday(hotelToday());
        // Align updates to minute boundaries, including Colombo midnight.
        let timer;
        function schedule() {
            timer = setTimeout(() => {
                update();
                schedule();
            }, 60000 - Date.now() % 60000);
        }
        schedule();
        window.addEventListener("focus", update);
        return () => {
            clearTimeout(timer);
            window.removeEventListener("focus", update);
        };
    }, []);
    return today;
}

// UTC midnight is only a coordinate for arithmetic on calendar dates.
export function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function stayDates({ arrival, departure }, today = hotelToday()) {
    const errors = {};
    if (!validDate(arrival)) errors.arrival = arrival ? "Enter a valid arrival date." : "Arrival date is required.";
    else if (arrival < today) errors.arrival = "Arrival date cannot be earlier than today.";
    if (!validDate(departure)) errors.departure = departure ? "Enter a valid departure date." : "Departure date is required.";
    else if (departure <= (errors.arrival ? today : arrival)) {
        errors.departure = "Departure date must be later than the arrival date.";
    }
    const start = errors.arrival ? today : arrival;
    const day = 86400000;
    const minDeparture = start === "9999-12-31" ? start : new Date(Date.parse(start) + day).toISOString().slice(0, 10);
    const nights = errors.arrival || errors.departure ? 0 : (Date.parse(departure) - Date.parse(arrival)) / day;
    return { errors, minDeparture, nights };
}

export function checkInError(row, today = hotelToday()) {
    if (today < row.arrival_date) return "Check-in becomes available on " + formatDate(row.arrival_date) + ".";
    if (today >= row.departure_date) return "The reservation stay period has ended. Check-in is no longer available.";
    if (row.bookingEligible === false) return "Update the guest profile before check-in.";
    return "";
}
