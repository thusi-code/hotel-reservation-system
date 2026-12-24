import api, { requestMessage } from "./api";

export async function getInventory(signal) {
    const [rooms, types] = await Promise.all([
        api.get("/rooms", { signal }),
        api.get("/room-types", { signal })
    ]);

    return {
        rooms: rooms.data.data.rooms,
        types: types.data.data.roomTypes
    };
}

export async function getAvailability(params, signal) {
    const { data } = await api.get("/rooms/availability", { params, signal });
    return data.data.rooms;
}

export async function saveRoom(values, id) {
    const { data } = id
        ? await api.patch(`/rooms/${id}`, values)
        : await api.post("/rooms", values);

    return data.message;
}

export async function saveRoomType(values, id) {
    const { data } = id
        ? await api.patch(`/room-types/${id}`, values)
        : await api.post("/room-types", values);

    return data.message;
}

export function roomError(error) {
    const { status, data } = error.response || {};

    if (status === 401) return "Your session has expired. Please sign in again.";
    if ([400, 404, 409].includes(status) && data?.message) return data.message;

    return requestMessage(error);
}
