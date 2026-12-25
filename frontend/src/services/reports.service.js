import api from "./api";

export async function getReport({ kind, ...query }, signal) {
    const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value != null && value !== ""));
    const { data } = await api.get("/reports/" + kind, { params, signal });
    return data.data;
}
