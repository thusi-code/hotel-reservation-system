import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    ArrowRight,
    Hotel,
    LayoutDashboard,
    LockKeyhole,
    LogOut,
    Shield,
    ShieldAlert,
} from "lucide-react";
import Button from "@/components/ui/Button";
import ModernCard from "@/components/ui/ModernCard";
import { isValidRole } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";
import { requestMessage } from "@/services/api";

export default function AccessDenied() {
    const navigate = useNavigate();
    const { user, logout, isLoggingOut } = useAuth();
    const [error, setError] = useState("");
    const role = user?.role;

    async function signOut() {
        if (isLoggingOut) return;

        setError("");
        try {
            await logout();
        } catch (err) {
            setError(requestMessage(err));
        }
    }

    return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gradient-to-br from-blue-100 via-slate-50 to-slate-100 px-4 py-8 text-center">
            <header className="flex items-center gap-3 text-left">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-700">
                    <Hotel size={24} aria-hidden="true" />
                </div>
                <div>
                    <p className="font-bold text-slate-800 sm:text-lg">Hotel Management</p>
                    <p className="text-xs text-slate-600 sm:text-sm">Staff Management Portal</p>
                </div>
            </header>

            <ModernCard
                className="w-full max-w-lg"
                padding="medium"
                glow={false}
                hover={false}
            >
                <div
                    aria-hidden="true"
                    className="relative mx-auto mb-4 grid h-32 w-32 place-items-center rounded-full bg-blue-50 sm:h-40 sm:w-40"
                >
                    <div className="absolute inset-3 rounded-full bg-blue-100" />
                    <span className="absolute -left-3 top-6 h-2 w-2 rounded-full bg-blue-200" />
                    <span className="absolute -right-4 bottom-7 h-3 w-3 rounded-full bg-blue-200" />
                    <Shield className="absolute h-5/6 w-5/6 fill-blue-500 text-blue-600" />
                    <LockKeyhole className="relative h-1/3 w-1/3 text-white" />
                </div>

                <p className="text-5xl font-bold tracking-tight text-blue-600 sm:text-6xl">403</p>
                <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Access Denied</h1>
                <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-600">
                    You don't have permission to access this page. Please return to your dashboard to continue.
                </p>

                <div className="my-5 flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-left">
                    <ShieldAlert size={20} className="shrink-0 text-slate-500" aria-hidden="true" />
                    <div>
                        <h2 className="text-sm font-semibold text-slate-800">Restricted Access</h2>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                            This page is restricted to authorized staff roles.
                        </p>
                    </div>
                </div>

                <div className="flex flex-col gap-3">
                    {isValidRole(role) && (
                        <Button
                            text="Back to Dashboard"
                            variant="primary"
                            rounded="xl"
                            fullWidth
                            hover={false}
                            disabled={isLoggingOut}
                            iconLeft={<LayoutDashboard aria-hidden="true" />}
                            iconRight={<ArrowRight aria-hidden="true" />}
                            onClick={() => navigate(`/${role}/dashboard`, { replace: true })}
                            className="min-h-12 border-blue-700 from-blue-600 via-blue-600 to-blue-700 tracking-normal transition-colors hover:from-blue-700 hover:via-blue-700 hover:to-blue-800 focus:ring-blue-500"
                        />
                    )}
                    {error && (
                        <p role="alert" className="break-words text-sm text-red-700">
                            {error}
                        </p>
                    )}
                    <Button
                        text="Log out"
                        variant="outline"
                        rounded="xl"
                        fullWidth
                        hover={false}
                        loading={isLoggingOut}
                        aria-label={isLoggingOut ? "Logging out" : "Log out"}
                        iconLeft={<LogOut aria-hidden="true" />}
                        onClick={signOut}
                        className="min-h-12 border-slate-300 tracking-normal text-slate-700 transition-colors hover:bg-slate-50 focus:ring-blue-500"
                    />
                </div>
            </ModernCard>

            <footer className="text-xs text-slate-500">
                Hotel Reservation &amp; Check-in System
            </footer>
        </main>
    );
}
