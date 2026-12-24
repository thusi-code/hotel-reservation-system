
import { useState } from 'react';

import {
    Outlet,
    useLocation
} from 'react-router-dom';

import {
    Loader2,
    ShieldAlert
} from 'lucide-react';

import { cn } from '@/lib/utils';

import {
    isValidRole
} from '@/config/permissions';

import {
    getNavigationByRole
} from '@/config/navigation';

import Sidebar from './Sidebar';
import Topbar from './Topbar';

// ========================================
// PAGE TITLE HELPER
// ========================================

const getPageTitle = (pathname, role) => {

    const navigation = getNavigationByRole(role);

    const items = navigation.flatMap(
        group => group.items
    );

    // Match the most specific route first
    const matchedItem = [...items]
        .sort((a, b) => b.path.length - a.path.length)
        .find(item =>
            pathname === item.path ||
            pathname.startsWith(`${item.path}/`)
        );

    return matchedItem?.label || 'Hotel Reservation';
};

// ========================================
// APPLICATION LAYOUT
// ========================================

const AppLayout = ({
    children,
    user = null,
    loading = false,
    onLogout,
    title,
    className = '',
    contentClassName = ''
}) => {

    // ========================================
    // ROUTER
    // ========================================

    const location = useLocation();

    // ========================================
    // LAYOUT STATES
    // ========================================

    const [collapsed, setCollapsed] =
        useState(false);

    const [isMobileOpen, setIsMobileOpen] =
        useState(false);

    // ========================================
    // LOADING STATE
    // ========================================

    if (loading) {

        return (
            <div
                role="status"
                aria-live="polite"
                className={cn(
                    "min-h-dvh",
                    "flex items-center justify-center",
                    "p-4"
                )}
            >

                <div className="text-center">

                    <Loader2
                        aria-hidden="true"
                        className={cn(
                            "w-10 h-10 mx-auto",
                            "text-purple-600",
                            "motion-safe:animate-spin"
                        )}
                    />

                    <p className="mt-4 text-sm font-medium text-gray-600">
                        Loading application...
                    </p>

                </div>

            </div>
        );
    }

    // ========================================
    // INVALID USER GUARD
    // ========================================
    // Actual authentication and redirection
    // are handled by ProtectedRoute/AuthContext.

    if (!user || !isValidRole(user.role)) {

        return (
            <div className="min-h-dvh flex items-center justify-center p-4">

                <div className="text-center">

                    <ShieldAlert
                        size={48}
                        aria-hidden="true"
                        className="mx-auto text-red-500"
                    />

                    <h1 className="mt-4 text-lg font-semibold text-foreground">
                        Access Restricted
                    </h1>

                    <p className="mt-2 text-sm text-muted-foreground">
                        A valid staff account is required.
                    </p>

                </div>

            </div>
        );
    }

    // ========================================
    // CURRENT PAGE TITLE
    // ========================================

    const pageTitle =
        title || getPageTitle(
            location.pathname,
            user.role
        );

    // ========================================
    // APPLICATION UI
    // ========================================

    return (
        <div
            className={cn(
                "min-h-dvh w-full",
                "flex items-start",
                "text-foreground",
                className
            )}
        >

            {/* Sidebar */}
            <Sidebar
                role={user.role}
                collapsed={collapsed}
                isMobileOpen={isMobileOpen}
                setIsMobileOpen={setIsMobileOpen}
                onLogout={onLogout}
            />

            {/* Main Application Area */}
            <div
                className={cn(
                    "flex-1 min-w-0",
                    "min-h-dvh",
                    "flex flex-col"
                )}
            >

                {/* Topbar */}
                <Topbar
                    title={pageTitle}
                    user={user}
                    collapsed={collapsed}
                    setCollapsed={setCollapsed}
                    isMobileOpen={isMobileOpen}
                    setIsMobileOpen={setIsMobileOpen}
                    onLogout={onLogout}
                />

                {/* Main Page Content */}
                <main
                    id="main-content"
                    className={cn(
                        "flex-1 min-w-0 w-full",
                        "max-w-7xl mx-auto",
                        "p-4 md:p-6 lg:p-8",
                        contentClassName
                    )}
                >

                    {children ?? <Outlet />}

                </main>

            </div>

        </div>
    );
};

export default AppLayout;
