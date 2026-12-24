import { Navigate, Outlet } from "react-router-dom";
import { isValidRole } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";

export default function ProtectedRoute({ roles }) {
    const { user, isInitializing } = useAuth();
    if (isInitializing) return null;
    if (!user) return <Navigate to="/login" replace />;
    if (!isValidRole(user.role) || !roles.includes(user.role)) {
        return <Navigate to="/403" replace />;
    }
    return <Outlet />;
}
