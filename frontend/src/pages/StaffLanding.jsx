import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "@/components/ui/Button";
import { isValidRole, ROLES } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";
import { requestMessage } from "@/services/api";

export default function StaffLanding({ denied = false }) {
    const { user, logout, isLoggingOut } = useAuth();
    const [error, setError] = useState("");

    async function signOut() {
        setError("");
        try {
            await logout();
        } catch (err) {
            setError(requestMessage(err));
        }
    }

    return (
        <main className="min-h-screen grid place-items-center bg-slate-50 p-6">
            <section className="space-y-4 text-center">
                <h1 className="text-2xl font-bold text-slate-800">
                    {denied ? "Access denied" : user.role === ROLES.MANAGER ? "Manager" : "Receptionist"}
                </h1>
                {denied ? (
                    isValidRole(user.role) && <Link className="block text-blue-700 underline" to="/dashboard">Return to your page</Link>
                ) : <p>Signed in as {user.full_name}</p>}
                {error && <p role="alert" className="text-red-700">{error}</p>}
                <Button text="Log out" onClick={signOut} loading={isLoggingOut} />
            </section>
        </main>
    );
}
