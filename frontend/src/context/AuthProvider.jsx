import { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext } from "@/hooks/useAuth";
import * as auth from "@/services/auth.service";
import api, { requestMessage } from "@/services/api";

export default function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [operation, setOperation] = useState("restore");
    const [sessionError, setSessionError] = useState("");
    const pending = useRef(false);

    const restore = useCallback(async () => {
        if (pending.current) return;
        pending.current = true;
        setOperation("restore");
        setSessionError("");
        try {
            setUser(await auth.getCurrentUser());
        } catch (error) {
            if (error.response?.status === 401) setUser(null);
            else setSessionError(requestMessage(error));
        } finally {
            pending.current = false;
            setOperation(null);
        }
    }, []);

    useEffect(() => {
        const interceptor = api.interceptors.response.use(undefined, error => {
            if (error.response?.status === 401 && error.config.url !== "/auth/login") {
                setUser(null);
            }
            return Promise.reject(error);
        });
        // Cancel the first scheduled check during Strict Mode's development remount.
        const start = setTimeout(restore, 0);
        return () => {
            clearTimeout(start);
            api.interceptors.response.eject(interceptor);
        };
    }, [restore]);

    useEffect(() => {
        if (!user || sessionError) return;
        window.addEventListener("focus", restore);
        return () => window.removeEventListener("focus", restore);
    }, [user, sessionError, restore]);

    async function login(credentials) {
        if (pending.current) return;
        pending.current = true;
        setOperation("login");
        try {
            const staff = await auth.login(credentials);
            setUser(staff);
            return staff;
        } finally {
            pending.current = false;
            setOperation(null);
        }
    }

    async function logout() {
        if (pending.current) return;
        pending.current = true;
        setOperation("logout");
        try {
            await auth.logout();
            setUser(null);
        } catch (error) {
            if (error.response?.status !== 401) throw error;
            setUser(null);
        } finally {
            pending.current = false;
            setOperation(null);
        }
    }

    return (
        <AuthContext.Provider value={{
            user, login, logout, restore, sessionError,
            isAuthenticated: Boolean(user),
            isInitializing: operation === "restore",
            isLoggingIn: operation === "login",
            isLoggingOut: operation === "logout"
        }}>
            {children}
        </AuthContext.Provider>
    );
}
