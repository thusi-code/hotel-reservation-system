import api from "./api";

async function fetchReservations(path, query, signal) {
    const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ""));
    const { data } = await api.get(path, { params, signal });
    return data.data;
}

export function getDashboard(_, signal) {
    return fetchReservations("/dashboard", {}, signal);
}

export function getReservations(query, signal) {
    return fetchReservations("/reservations", query, signal);
}

export function getCalendarReservations(query, signal) {
    return fetchReservations("/reservations/calendar", query, signal);
}

export async function getReservation(id, signal) {
    const path = `/reservations/${id}`;
    const [detail, history] = await Promise.all([
        api.get(path, { signal }),
        api.get(path + "/events", { signal })
    ]);
    return { ...detail.data.data.reservation, events: history.data.data.events };
}

export async function createReservation(values) {
    const { data } = await api.post("/reservations", values);
    return data.data.reservation;
}

export async function transitionReservation(id, status) {
    const { data } = await api.post(`/reservations/${id}/transition`, { status });
    return data.data.reservation;
}
