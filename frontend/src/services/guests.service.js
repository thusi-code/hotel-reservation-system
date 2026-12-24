import api, { requestMessage } from "./api";

export async function getGuests(search, signal) {
    const { data } = await api.get("/guests", { params: { search }, signal });
    return data.data.guests;
}

export async function getGuest(id, signal) {
    const { data } = await api.get(`/guests/${id}`, { signal });
    return data.data;
}

export async function getGuestHistory(id, signal) {
    const { data } = await api.get(`/guests/${id}/reservations`, { signal });
    return data.data;
}

export async function saveGuest(values, id) {
    const { data } = id
        ? await api.patch(`/guests/${id}`, values)
        : await api.post("/guests", values);

    return data.message;
}

export function guestError(error) {
    const { status, data } = error.response ?? {};
    if ([400, 404].includes(status) && data?.message) return data.message;
    if (status === 401) return "Your session has expired. Please sign in again.";
    return requestMessage(error);
}
