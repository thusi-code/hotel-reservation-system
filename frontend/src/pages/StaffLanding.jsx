import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "@/components/ui/Button";
import { isValidRole } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";
import { requestMessage } from "@/services/api";

export default function StaffLanding() {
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
                    Access denied
                </h1>
                {isValidRole(user.role) && (
                    <Link
                        className="block text-blue-700 underline"
                        to={`/${user.role}/dashboard`}
                    >
                        Return to your dashboard
                    </Link>
                )}
                {error && <p role="alert" className="text-red-700">{error}</p>}
                <Button text="Log out" onClick={signOut} loading={isLoggingOut} />
            </section>
        </main>
    );
}
