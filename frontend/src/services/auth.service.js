import api from "./api";

export async function login({ username, password }) {
    const { data } = await api.post("/auth/login", { username: username.trim(), password });
    return data.data.user;
}

export async function getCurrentUser() {
    const { data } = await api.get("/auth/me");
    return data.data.user;
}

export async function logout() {
    const { data } = await api.post("/auth/logout");
    if (data.success !== true) throw new Error("Logout was not confirmed");
}
