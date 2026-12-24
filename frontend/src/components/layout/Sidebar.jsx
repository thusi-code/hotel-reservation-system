
import {
    useEffect,
    useRef
} from 'react';

import { Link } from 'react-router-dom';

import {
    Hotel,
    LogOut,
    X,
    Loader2
} from 'lucide-react';

import { isAlertOpen } from '@/lib/alerts';
import useLogout from './useLogout';
import { cn } from '@/lib/utils';

import { getNavigationByRole } from '@/config/navigation';
import { ROLES } from '@/config/permissions';

import SidebarItem from './SidebarItem';

// ========================================
// ROLE LABELS
// ========================================

const ROLE_LABELS = {
    [ROLES.RECEPTIONIST]: 'Receptionist',
    [ROLES.MANAGER]: 'Manager'
};

// ========================================
// SIDEBAR CONTENT
// ========================================

const SidebarContent = ({
    role,
    groups,
    collapsed = false,
    mobile = false,
    onClose,
    onLogout,
    isLoggingOut,
    logoutError
}) => {

    const roleLabel = ROLE_LABELS[role] || 'Staff';

    return (
        <div
            className={cn(
                "flex h-full min-h-0 flex-col",
                "bg-white/95 backdrop-blur-xl",
                "border-r border-gray-200/80",
                "shadow-sm"
            )}
        >

            {/* Brand Logo Header */}
            <div
                className={cn(
                    "flex items-center border-b border-gray-100",
                    "shrink-0",

                    collapsed
                        ? "justify-center px-2 py-5"
                        : "justify-between px-5 py-5"
                )}
            >
                <Link
                    to={`/${role}/dashboard`}
                    onClick={mobile ? onClose : undefined}
                    aria-label="Hotel Reservation Dashboard"
                    className="flex items-center gap-3 group min-w-0"
                >

                    {/* Hotel Logo */}
                    <div
                        className={cn(
                            "w-10 h-10 shrink-0 rounded-2xl",
                            "bg-gradient-to-tr",
                            "from-purple-700 via-indigo-700 to-pink-500",
                            "flex items-center justify-center",
                            "text-white shadow-md shadow-purple-500/20",
                            "motion-safe:group-hover:scale-105",
                            "transition-transform duration-300"
                        )}
                    >
                        <Hotel
                            size={22}
                            aria-hidden="true"
                            className="stroke-[2.2]"
                        />
                    </div>

                    {/* Brand Name and Role */}
                    {!collapsed && (
                        <div className="min-w-0">

                            <h2 className="text-base font-extrabold tracking-tight text-gray-900 leading-tight">
                                Hotel
                                <span
                                    className={cn(
                                        "bg-gradient-to-r",
                                        "from-purple-600 to-pink-600",
                                        "bg-clip-text text-transparent"
                                    )}
                                >
                                    Reservation
                                </span>
                            </h2>

                            <div className="flex items-center gap-1.5 mt-1">

                                <span
                                    className="text-[10px] font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded"
                                >
                                    {roleLabel}
                                </span>

                            </div>
                        </div>
                    )}

                </Link>

                {/* Close Mobile Drawer */}
                {mobile && (
                    <button
                        type="button"
                        aria-label="Close sidebar"
                        onClick={onClose}
                        className={cn(
                            "shrink-0 p-1.5 rounded-lg",
                            "text-gray-400 hover:text-gray-700",
                            "transition-colors",
                            "focus-visible:ring-2",
                            "focus-visible:ring-indigo-500"
                        )}
                    >
                        <X size={20} aria-hidden="true" />
                    </button>
                )}

            </div>

            {/* Navigation Groups */}
            <nav
                aria-label="Main navigation"
                className={cn(
                    "flex-1 min-h-0 overflow-y-auto py-4",
                    "space-y-5",

                    collapsed ? "px-2" : "px-3"
                )}
            >

                {groups.map((group, index) => (

                    <div
                        key={group.label}
                        className="space-y-1"
                    >

                        {/* Group Heading */}
                        {!collapsed ? (
                            <p
                                className={cn(
                                    "px-3.5 mb-2",
                                    "text-[11px] font-semibold",
                                    "uppercase tracking-wider",
                                    "text-gray-400"
                                )}
                            >
                                {group.label}
                            </p>
                        ) : (
                            index > 0 && (
                                <div className="mx-2 mb-3 border-t border-gray-200" />
                            )
                        )}

                        {/* Navigation Items */}
                        {group.items.map(item => (

                            <SidebarItem
                                key={item.path}
                                item={item}
                                collapsed={collapsed}
                                onClick={
                                    mobile ? onClose : undefined
                                }
                            />

                        ))}

                    </div>

                ))}

            </nav>

            {/* Logout Section */}
            <div
                className={cn(
                    "shrink-0 border-t border-gray-100",
                    "bg-gray-50/40",
                    collapsed ? "p-2" : "p-3"
                )}
            >

                {logoutError && (
                    <p
                        role="alert"
                        className={cn(
                            "mb-2 text-xs text-red-600",
                            collapsed && "sr-only"
                        )}
                    >
                        {logoutError}
                    </p>
                )}

                <button
                    type="button"
                    onClick={onLogout}
                    disabled={isLoggingOut || !onLogout}
                    aria-label="Log out"
                    title={collapsed ? 'Log out' : undefined}
                    className={cn(
                        "w-full flex items-center gap-2.5",
                        "rounded-xl text-sm font-medium",
                        "text-red-600 hover:bg-red-50",
                        "transition-colors duration-200",
                        "disabled:opacity-50",
                        "disabled:cursor-not-allowed",
                        "focus-visible:outline-none",
                        "focus-visible:ring-2",
                        "focus-visible:ring-red-400",

                        collapsed
                            ? "justify-center px-2 py-3"
                            : "px-3.5 py-2.5"
                    )}
                >
                    {isLoggingOut ? (
                        <Loader2
                            size={18}
                            className="motion-safe:animate-spin shrink-0"
                            aria-hidden="true"
                        />
                    ) : (
                        <LogOut
                            size={18}
                            className="shrink-0"
                            aria-hidden="true"
                        />
                    )}

                    {!collapsed && (
                        <span>
                            {isLoggingOut
                                ? 'Logging out...'
                                : 'Log Out'}
                        </span>
                    )}

                </button>

            </div>

        </div>
    );
};

// ========================================
// MAIN SIDEBAR
// ========================================

const Sidebar = ({
    role,
    collapsed = false,
    isMobileOpen = false,
    setIsMobileOpen,
    onLogout,
    confirmLogout = true
}) => {

    const drawerRef = useRef(null);

    // Get authorized navigation items
    const groups = getNavigationByRole(role);

    const closeMobileSidebar = () => {
        setIsMobileOpen?.(false);
    };

    // ========================================
    // LOGOUT HANDLER
    // ========================================

    const { handleLogout, isLoggingOut, logoutError } = useLogout(
        onLogout,
        confirmLogout,
        closeMobileSidebar
    );

    // ========================================
    // MOBILE DRAWER ACCESSIBILITY
    // ========================================

    useEffect(() => {

        if (!isMobileOpen) return;

        const previousFocus = document.activeElement;

        const previousOverflow =
            document.body.style.overflow;

        document.body.style.overflow = 'hidden';

        drawerRef.current
            ?.querySelector('button[aria-label="Close sidebar"]')
            ?.focus();

        const handleKeyDown = (event) => {
            if (isAlertOpen()) return;

            // Close drawer with Escape
            if (event.key === 'Escape') {

                event.preventDefault();

                setIsMobileOpen?.(false);

                return;
            }

            // Keep keyboard focus inside mobile drawer
            if (event.key !== 'Tab') return;

            const focusable = drawerRef.current
                ?.querySelectorAll(
                    'a[href], button:not([disabled]), [tabindex="0"]'
                );

            if (!focusable?.length) return;

            const first = focusable[0];

            const last =
                focusable[focusable.length - 1];

            if (!drawerRef.current.contains(document.activeElement)) {
                event.preventDefault();
                first.focus();
            }

            else if (
                event.shiftKey &&
                document.activeElement === first
            ) {
                event.preventDefault();
                last.focus();
            }

            else if (
                !event.shiftKey &&
                document.activeElement === last
            ) {
                event.preventDefault();
                first.focus();
            }
        };

        // Close mobile drawer on desktop resize
        const mediaQuery =
            window.matchMedia('(min-width: 1024px)');

        const handleResize = (event) => {

            if (event.matches) {
                setIsMobileOpen?.(false);
            }
        };

        document.addEventListener(
            'keydown',
            handleKeyDown
        );

        mediaQuery.addEventListener(
            'change',
            handleResize
        );

        if (mediaQuery.matches) {
            setIsMobileOpen?.(false);
        }

        return () => {

            document.body.style.overflow =
                previousOverflow;

            document.removeEventListener(
                'keydown',
                handleKeyDown
            );

            mediaQuery.removeEventListener(
                'change',
                handleResize
            );

            if (previousFocus?.isConnected) {
                previousFocus.focus();
            }
        };

    }, [isMobileOpen, setIsMobileOpen]);

    const contentProps = {
        role,
        groups,
        onLogout: onLogout ? handleLogout : undefined,
        isLoggingOut,
        logoutError
    };

    return (
        <>

            {/* Desktop Sidebar */}
            <aside
                className={cn(
                    "hidden lg:block",
                    "sticky top-0 z-30",
                    "h-dvh shrink-0",
                    "motion-safe:transition-[width]",
                    "duration-300",

                    collapsed ? "w-20" : "w-64"
                )}
            >
                <SidebarContent
                    {...contentProps}
                    collapsed={collapsed}
                />
            </aside>

            {/* Mobile Sidebar */}
            {isMobileOpen && (

                <div
                    className="fixed inset-0 z-50 lg:hidden"
                >

                    {/* Background Overlay */}
                    <div
                        aria-hidden="true"
                        onClick={closeMobileSidebar}
                        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                    />

                    {/* Mobile Drawer */}
                    <aside
                        ref={drawerRef}
                        id="mobile-sidebar"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Navigation menu"
                        className={cn(
                            "absolute inset-y-0 left-0",
                            "w-72 max-w-[85vw]",
                            "h-full shadow-2xl"
                        )}
                    >
                        <SidebarContent
                            {...contentProps}
                            mobile
                            collapsed={false}
                            onClose={closeMobileSidebar}
                        />
                    </aside>

                </div>

            )}

        </>
    );
};

export default Sidebar;
