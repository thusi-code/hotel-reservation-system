import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AuthProvider from "@/context/AuthProvider";
import useAuth from "@/hooks/useAuth";
import { ROLES, isValidRole } from "@/config/permissions";
import Button from "@/components/ui/Button";
import ProtectedRoute from "@/routes/ProtectedRoute";
import Login from "@/pages/Login";
import StaffLanding from "@/pages/StaffLanding";

function StaffRoutes() {
    const { user, isInitializing, sessionError, restore } = useAuth();
    if (isInitializing) return <p role="status" className="p-6 text-center">Checking session…</p>;
    if (sessionError) return (
        <main className="p-6 text-center space-y-4">
            <p role="alert">{sessionError}</p>
            <Button text="Retry" onClick={restore} />
        </main>
    );

    const home = !user ? "/login" : isValidRole(user.role) ? `/${user.role}/dashboard` : "/403";
    return (
        <Routes>
            <Route path="/login" element={user ? <Navigate to={home} replace /> : <Login />} />
            {Object.values(ROLES).map(role => (
                <Route key={role} element={<ProtectedRoute roles={[role]} />}>
                    <Route path={`/${role}/dashboard`} element={<StaffLanding />} />
                </Route>
            ))}
            <Route path="/403" element={user ? <StaffLanding denied /> : <Navigate to="/login" replace />} />
            <Route path="*" element={<Navigate to={home} replace />} />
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
