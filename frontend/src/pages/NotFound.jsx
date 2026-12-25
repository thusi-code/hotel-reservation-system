import { useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    ArrowRight,
    FileSearch,
    Hotel,
    Info,
    LayoutDashboard,
    LogIn,
} from "lucide-react";
import Button from "@/components/ui/Button";
import ModernCard from "@/components/ui/ModernCard";
import { isValidRole } from "@/config/permissions";
import useAuth from "@/hooks/useAuth";

export default function NotFound({ home, canGoBack }) {
    const navigate = useNavigate();
    const { user } = useAuth();
    const hasDashboard = isValidRole(user?.role);

    function returnHome() {
        navigate(home, { replace: true });
    }

    function goBack() {
        if (canGoBack()) {
            navigate(-1);
        } else {
            returnHome();
        }
    }

    return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gradient-to-br from-blue-100 via-slate-50 to-slate-100 px-4 py-8 text-center">
            <header className="flex items-center gap-3 text-left">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-700">
                    <Hotel size={24} aria-hidden="true" />
                </div>
                <div>
                    <p className="font-bold text-slate-800 sm:text-lg">Hotel Reservation System</p>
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
                    <FileSearch className="relative h-3/4 w-3/4 fill-white text-blue-600" strokeWidth={1.6} />
                </div>

                <p className="text-5xl font-bold tracking-tight text-blue-600 sm:text-6xl">404</p>
                <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Page Not Found</h1>
                <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-600">
                    The page you are looking for doesn't exist or may have been moved.
                </p>

                <div className="my-5 flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-left">
                    <Info size={20} className="shrink-0 text-slate-500" aria-hidden="true" />
                    <div>
                        <h2 className="text-sm font-semibold text-slate-800">Page Unavailable</h2>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                            {hasDashboard
                                ? "Please check the URL or return to your dashboard to continue."
                                : user
                                    ? "Please check the URL or return to the access denied page to log out."
                                    : "Please check the URL or return to the login page to continue."}
                        </p>
                    </div>
                </div>

                <div className="flex flex-col gap-3">
                    <Button
                        text={hasDashboard ? "Back to Dashboard" : user ? "Back to Access Denied" : "Back to Login"}
                        variant="primary"
                        rounded="xl"
                        fullWidth
                        hover={false}
                        iconLeft={hasDashboard ? <LayoutDashboard aria-hidden="true" /> : !user && <LogIn aria-hidden="true" />}
                        iconRight={<ArrowRight aria-hidden="true" />}
                        onClick={returnHome}
                        className="min-h-12 border-blue-700 from-blue-600 via-blue-600 to-blue-700 tracking-normal transition-colors hover:from-blue-700 hover:via-blue-700 hover:to-blue-800 focus:ring-blue-500"
                    />
                    <Button
                        text="Go Back"
                        variant="outline"
                        rounded="xl"
                        fullWidth
                        hover={false}
                        iconLeft={<ArrowLeft aria-hidden="true" />}
                        onClick={goBack}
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
