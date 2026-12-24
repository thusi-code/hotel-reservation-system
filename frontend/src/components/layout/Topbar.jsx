
import {
    useState,
    useRef,
    useEffect,
    useId
} from 'react';

import {
    Menu,
    PanelLeftClose,
    PanelLeftOpen,
    User,
    LogOut,
    ChevronDown,
    Loader2
} from 'lucide-react';

import { isAlertOpen } from '@/lib/alerts';
import useLogout from './useLogout';
import { cn } from '@/lib/utils';
import { ROLES } from '@/config/permissions';

// ========================================
// ROLE LABELS
// ========================================

const ROLE_LABELS = {
    [ROLES.RECEPTIONIST]: 'Receptionist',
    [ROLES.MANAGER]: 'Manager'
};

// ========================================
// TOPBAR COMPONENT
// ========================================

const Topbar = ({
    title = 'Dashboard',
    user = {},
    collapsed = false,
    setCollapsed,
    isMobileOpen = false,
    setIsMobileOpen,
    onLogout,
    confirmLogout = true,
    className = ''
}) => {

    // ========================================
    // STATE AND REFERENCES
    // ========================================

    const [showProfileMenu, setShowProfileMenu] =
        useState(false);

    const profileRef = useRef(null);
    const profileButtonRef = useRef(null);

    const profileMenuId = useId();

    // ========================================
    // USER INFORMATION
    // ========================================

    const name = user?.full_name ?? user?.name;
    const userName =
        typeof name === 'string' && name.trim()
            ? name.trim()
            : 'Staff User';

    const userEmail =
        typeof user?.email === 'string'
            ? user.email
            : '';

    const roleLabel =
        ROLE_LABELS[user?.role] || 'Staff';

    const userInitial =
        userName.charAt(0).toUpperCase();

    // ========================================
    // PROFILE DROPDOWN BEHAVIOUR
    // ========================================

    useEffect(() => {

        if (!showProfileMenu) return;

        // Close when clicking outside
        const handleClickOutside = (event) => {
            if (isAlertOpen()) return;

            if (
                profileRef.current &&
                !profileRef.current.contains(event.target)
            ) {
                setShowProfileMenu(false);
            }
        };

        // Close with Escape key
        const handleKeyDown = (event) => {
            if (isAlertOpen()) return;

            if (event.key === 'Escape') {

                setShowProfileMenu(false);

                profileButtonRef.current?.focus();
            }
        };

        document.addEventListener(
            'pointerdown',
            handleClickOutside
        );

        document.addEventListener(
            'keydown',
            handleKeyDown
        );

        return () => {

            document.removeEventListener(
                'pointerdown',
                handleClickOutside
            );

            document.removeEventListener(
                'keydown',
                handleKeyDown
            );
        };

    }, [showProfileMenu]);

    // ========================================
    // LOGOUT HANDLER
    // ========================================

    const { handleLogout, isLoggingOut, logoutError } = useLogout(
        onLogout,
        confirmLogout,
        () => setShowProfileMenu(false)
    );

    // ========================================
    // COMPONENT UI
    // ========================================

    return (
        <header
            className={cn(
                "sticky top-0 z-20",
                "bg-white/80 backdrop-blur-md",
                "border-b border-gray-200/80",
                "px-4 md:px-8 py-3.5",
                "flex items-center justify-between",
                "gap-4 shadow-xs",
                className
            )}
        >

            {/* LEFT SECTION */}
            <div className="flex items-center gap-3 min-w-0">

                {/* Mobile Sidebar Toggle */}
                <button
                    type="button"
                    disabled={!setIsMobileOpen}
                    onClick={() => setIsMobileOpen?.(true)}
                    aria-label="Open sidebar"
                    aria-expanded={isMobileOpen}
                    aria-controls={
                        isMobileOpen
                            ? 'mobile-sidebar'
                            : undefined
                    }
                    className={cn(
                        "lg:hidden shrink-0 p-2",
                        "text-gray-600",
                        "hover:text-purple-600",
                        "hover:bg-purple-50",
                        "rounded-xl transition-colors",
                        "focus-visible:outline-none",
                        "focus-visible:ring-2",
                        "focus-visible:ring-indigo-500"
                    )}
                >
                    <Menu
                        size={22}
                        aria-hidden="true"
                    />
                </button>

                {/* Desktop Sidebar Toggle */}
                <button
                    type="button"
                    disabled={!setCollapsed}
                    onClick={() =>
                        setCollapsed?.(!collapsed)
                    }
                    aria-label={
                        collapsed
                            ? 'Expand sidebar'
                            : 'Collapse sidebar'
                    }
                    title={
                        collapsed
                            ? 'Expand sidebar'
                            : 'Collapse sidebar'
                    }
                    className={cn(
                        "hidden lg:flex shrink-0",
                        "items-center justify-center",
                        "p-2 rounded-xl",
                        "text-gray-600",
                        "hover:text-purple-600",
                        "hover:bg-purple-50",
                        "transition-colors duration-200",
                        "focus-visible:outline-none",
                        "focus-visible:ring-2",
                        "focus-visible:ring-indigo-500"
                    )}
                >
                    {collapsed ? (
                        <PanelLeftOpen
                            size={22}
                            aria-hidden="true"
                        />
                    ) : (
                        <PanelLeftClose
                            size={22}
                            aria-hidden="true"
                        />
                    )}
                </button>

                {/* Vertical Divider */}
                <div
                    aria-hidden="true"
                    className="hidden sm:block h-6 w-px bg-gray-200"
                />

                {/* Current Page Title */}
                <div className="min-w-0">

                    <p
                        className={cn(
                            "text-sm sm:text-base md:text-lg",
                            "font-semibold text-gray-800",
                            "truncate"
                        )}
                    >
                        {title}
                    </p>

                </div>

            </div>

            {/* RIGHT SECTION */}
            <div className="flex items-center gap-3 shrink-0">

                {/* User Profile Dropdown */}
                <div
                    ref={profileRef}
                    onBlur={(event) => {
                        if (isAlertOpen() || isLoggingOut) return;
                        if (
                            !event.currentTarget.contains(
                                event.relatedTarget
                            )
                        ) {
                            setShowProfileMenu(false);
                        }
                    }}
                    className="relative"
                >

                    {/* Profile Trigger */}
                    <button
                        ref={profileButtonRef}
                        type="button"
                        onClick={() =>
                            setShowProfileMenu(
                                previous => !previous
                            )
                        }
                        aria-label={`${userName}, ${roleLabel}, profile options`}
                        aria-expanded={showProfileMenu}
                        aria-controls={
                            showProfileMenu
                                ? profileMenuId
                                : undefined
                        }
                        className={cn(
                            "flex items-center gap-2.5",
                            "p-1.5 sm:pl-2.5",
                            "rounded-2xl",
                            "border border-gray-200/60",
                            "hover:bg-gray-100/80",
                            "transition-colors",
                            "focus-visible:outline-none",
                            "focus-visible:ring-2",
                            "focus-visible:ring-indigo-500",

                            showProfileMenu && "bg-purple-50"
                        )}
                    >

                        {/* Profile Avatar */}
                        <div
                            aria-hidden="true"
                            className={cn(
                                "w-8 h-8 shrink-0 rounded-xl",
                                "bg-gradient-to-tr",
                                "from-purple-600 to-pink-500",
                                "text-white",
                                "flex items-center justify-center",
                                "font-bold text-sm shadow-xs"
                            )}
                        >
                            {userInitial}
                        </div>

                        {/* Staff Name and Role */}
                        <div className="hidden md:block text-left max-w-40">

                            <p
                                className={cn(
                                    "text-xs font-bold",
                                    "text-gray-800",
                                    "leading-tight truncate"
                                )}
                            >
                                {userName}
                            </p>

                            <p
                                className={cn(
                                    "mt-0.5 text-[10px]",
                                    "text-purple-600",
                                    "font-semibold leading-tight"
                                )}
                            >
                                {roleLabel}
                            </p>

                        </div>

                        {/* Dropdown Arrow */}
                        <ChevronDown
                            size={14}
                            aria-hidden="true"
                            className={cn(
                                "text-gray-400",
                                "motion-safe:transition-transform",
                                "duration-200",

                                showProfileMenu && "rotate-180"
                            )}
                        />

                    </button>

                    {/* Profile Dropdown Content */}
                    {showProfileMenu && (

                        <div
                            id={profileMenuId}
                            className={cn(
                                "absolute right-0 mt-2",
                                "w-64 max-w-[calc(100vw-2rem)]",
                                "bg-white rounded-2xl",
                                "shadow-2xl border border-gray-100",
                                "py-2 z-40"
                            )}
                        >

                            {/* Staff Information */}
                            <div className="px-4 py-3 border-b border-gray-100">

                                <div className="flex items-center gap-3">

                                    <div
                                        className={cn(
                                            "w-10 h-10 shrink-0",
                                            "rounded-xl",
                                            "bg-purple-50",
                                            "text-purple-600",
                                            "flex items-center justify-center"
                                        )}
                                    >
                                        <User
                                            size={20}
                                            aria-hidden="true"
                                        />
                                    </div>

                                    <div className="min-w-0 flex-1">

                                        <p className="text-sm font-semibold text-gray-900 break-words">
                                            {userName}
                                        </p>

                                        {userEmail && (
                                            <p className="mt-0.5 text-xs text-gray-500 break-all">
                                                {userEmail}
                                            </p>
                                        )}

                                        <span
                                            className={cn(
                                                "inline-block mt-1",
                                                "text-[10px] font-semibold",
                                                "bg-purple-50",
                                                "text-purple-700",
                                                "px-2 py-0.5 rounded-full"
                                            )}
                                        >
                                            {roleLabel}
                                        </span>

                                    </div>

                                </div>

                            </div>

                            {/* Logout Error */}
                            {logoutError && (
                                <p
                                    role="alert"
                                    className="px-4 py-2 text-xs text-red-600"
                                >
                                    {logoutError}
                                </p>
                            )}

                            {/* Logout Action */}
                            <div className="p-1.5">

                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    disabled={
                                        isLoggingOut ||
                                        typeof onLogout !== 'function'
                                    }
                                    className={cn(
                                        "w-full flex items-center gap-2.5",
                                        "px-3 py-2.5 rounded-xl",
                                        "text-xs font-medium",
                                        "text-red-600 hover:bg-red-50",
                                        "transition-colors",
                                        "disabled:opacity-50",
                                        "disabled:cursor-not-allowed",
                                        "focus-visible:outline-none",
                                        "focus-visible:ring-2",
                                        "focus-visible:ring-red-400"
                                    )}
                                >

                                    {isLoggingOut ? (
                                        <Loader2
                                            size={16}
                                            aria-hidden="true"
                                            className="motion-safe:animate-spin"
                                        />
                                    ) : (
                                        <LogOut
                                            size={16}
                                            aria-hidden="true"
                                        />
                                    )}

                                    <span>
                                        {isLoggingOut
                                            ? 'Logging out...'
                                            : 'Log Out'}
                                    </span>

                                </button>

                            </div>

                        </div>

                    )}

                </div>

            </div>

        </header>
    );
};

export default Topbar;
