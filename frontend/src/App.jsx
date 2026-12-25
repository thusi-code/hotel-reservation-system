import { useEffect, useRef } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";

import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import { getNavigationByRole } from "@/config/navigation";
import { ROLES, isValidRole } from "@/config/permissions";
import AuthProvider from "@/context/AuthProvider";
import useAuth from "@/hooks/useAuth";
import Dashboard from "@/pages/Dashboard";
import Login from "@/pages/Login";
import NotFound from "@/pages/NotFound";
import Rooms from "@/pages/rooms/Rooms";
import Reservations from "@/pages/reservations/Reservations";
import Reports from "@/pages/reports/Reports";
import ReservationCalendar from "@/pages/reservations/ReservationCalendar";
import Guests from "@/pages/guests/Guests";
import AccessDenied from "@/pages/AccessDenied";
import ProtectedRoute from "@/routes/ProtectedRoute";

const staffRoutes = Object.values(ROLES).map(role => ({
    role,
    pages: getNavigationByRole(role).flatMap(group => group.items)
}));

function StaffRoutes() {
    const { user, isInitializing, sessionError, restore, logout } = useAuth();
    const location = useLocation();
    const visitedPaths = useRef(new Map());

    useEffect(() => {
        const index = window.history.state?.idx;
        if (Number.isInteger(index)) {
            visitedPaths.current.set(index, location.pathname);
        }
    }, [location]);

    function canGoBack() {
        const previous = visitedPaths.current.get(window.history.state?.idx - 1);
        if (!previous) return false;
        if (!user) return previous === "/login";
        if (previous === "/403") return true;

        return staffRoutes.some(({ role, pages }) =>
            role === user.role && pages.some(({ path }) => path === previous)
        );
    }

    if (isInitializing) {
        return (
            <p role="status" className="p-6 text-center">
                Checking session…
            </p>
        );
    }

    if (sessionError) {
        return (
            <main className="p-6 text-center space-y-4">
                <p role="alert">{sessionError}</p>
                <Button text="Retry" onClick={restore} />
            </main>
        );
    }

    const home = !user
        ? "/login"
        : isValidRole(user.role) ? `/${user.role}/dashboard` : "/403";

    return (
        <Routes>
            <Route
                path="/login"
                element={user ? <Navigate to={home} replace /> : <Login />}
            />

            {staffRoutes.map(({ role, pages }) => (
                <Route
                    key={role}
                    path={`/${role}`}
                    element={<ProtectedRoute roles={[role]} />}
                >
                    <Route element={<AppLayout user={user} onLogout={logout} />}>
                        <Route index element={<Navigate to="dashboard" replace />} />
                        {pages.map(({ path }) => (
                            <Route
                                key={path}
                                path={path}
                                element={
                                    {
                                        [`/${role}/dashboard`]: <Dashboard />,
                                        [`/${role}/rooms`]: <Rooms />,
                                        [`/${role}/guests`]: <Guests />,
                                        [`/${role}/reservations`]: <Reservations />,
                                        "/manager/reports": <Reports />,
                                        [`/${role}/calendar`]: <ReservationCalendar />
                                    }[path]
                                }
                            />
                        ))}
                    </Route>
                </Route>
            ))}

            <Route
                path="/403"
                element={user ? <AccessDenied /> : <Navigate to="/login" replace />}
            />
            <Route path="/" element={<Navigate to={home} replace />} />
            <Route path="*" element={<NotFound home={home} canGoBack={canGoBack} />} />
        </Routes>
    );
}

export default function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <StaffRoutes />
            </AuthProvider>
        </BrowserRouter>
    );
}
