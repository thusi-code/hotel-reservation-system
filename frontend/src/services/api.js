import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    withCredentials: true,
    timeout: 10000
});

export function requestMessage(error) {
    switch (error.response?.status) {
        case 400: return "Check the information you entered.";
        case 401: return "Invalid username or password";
        case 403: return "This request is not allowed.";
        case 429: return "Too many login attempts. Please try again later.";
        default: return error.request && !error.response
            ? "Unable to connect to the server. Please try again."
            : "The server could not complete your request. Please try again.";
    }
}

export function apiError(error) {
    const { status, data } = error.response ?? {};
    if (status === 401) return "Your session has expired. Please sign in again.";
    if ([400, 404, 409].includes(status) && data?.message) return data.message;
    return requestMessage(error);
}

export default api;
