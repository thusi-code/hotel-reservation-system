import api from "./api";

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

export async function saveGuest(values, guest, confirmed = false) {
    const headers = {};
    if (guest) headers["X-Guest-Version"] = guest.version;
    if (confirmed) headers["X-Confirm-Duplicate-Identity"] = "true";
    const config = { headers };
    const id = guest?.id;
    const { data } = id
        ? await api.patch(`/guests/${id}`, values, config)
        : await api.post("/guests", values, config);

    return data.message;
}
