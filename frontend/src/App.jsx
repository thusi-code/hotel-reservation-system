
import { useState } from 'react';

import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from 'react-router-dom';

import {
    BedDouble,
    CalendarCheck,
    Users
} from 'lucide-react';

import AppLayout from '@/components/layout/AppLayout';

import PageHeader from '@/components/ui/PageHeader';
import ModernCard from '@/components/ui/ModernCard';
import StatCard from '@/components/ui/StatCard';
import Button from '@/components/ui/Button';

import {
    ROLES,
    hasPermission
} from '@/config/permissions';

import {
    NAVIGATION
} from '@/config/navigation';

// ========================================
// TEMPORARY TEST USERS
// ========================================

const TEST_USERS = {

    [ROLES.RECEPTIONIST]: {
        id: 1,
        name: 'Kumar',
        email: 'receptionist@example.com',
        role: ROLES.RECEPTIONIST
    },

    [ROLES.MANAGER]: {
        id: 2,
        name: 'Nimal',
        email: 'manager@example.com',
        role: ROLES.MANAGER
    }
};

// ========================================
// TEST DASHBOARD
// ========================================

const Dashboard = ({ user, onRoleChange }) => {

    return (
        <>

            <PageHeader
                title="Dashboard"
                description={`Welcome, ${user.name}`}
                centered={false}
            />

            {/* Temporary Role Switcher */}
            <ModernCard
                padding="small"
                glow={false}
                hover={false}
                className="mb-6"
            >

                <h2 className="mb-3 font-semibold">
                    Layout Role Testing
                </h2>

                <div className="flex flex-wrap gap-3">

                    <Button
                        size="small"
                        variant={
                            user.role === ROLES.RECEPTIONIST
                                ? 'primary'
                                : 'outline'
                        }
                        onClick={() =>
                            onRoleChange(ROLES.RECEPTIONIST)
                        }
                    >
                        Receptionist
                    </Button>

                    <Button
                        size="small"
                        variant={
                            user.role === ROLES.MANAGER
                                ? 'primary'
                                : 'outline'
                        }
                        onClick={() =>
                            onRoleChange(ROLES.MANAGER)
                        }
                    >
                        Manager
                    </Button>

                </div>

            </ModernCard>

            {/* Sample Dashboard Statistics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">

                <StatCard
                    icon={BedDouble}
                    label="Total Rooms"
                    value={8}
                    color="bg-purple-600"
                />

                <StatCard
                    icon={CalendarCheck}
                    label="Reservations"
                    value={15}
                    color="bg-indigo-600"
                />

                <StatCard
                    icon={Users}
                    label="Registered Guests"
                    value={12}
                    color="bg-green-600"
                />

            </div>

        </>
    );
};

// ========================================
// TEMPORARY PAGE
// ========================================

const TestPage = ({ title }) => {

    return (
        <>

            <PageHeader
                title={title}
                description={`${title} module`}
                centered={false}
            />

            <ModernCard
                padding="medium"
                hover={false}
                glow={false}
            >

                <p className="text-sm text-muted-foreground">
                    {title} module content will be
                    developed here.
                </p>

            </ModernCard>

        </>
    );
};

// ========================================
// ACCESS DENIED PAGE
// ========================================

const AccessDenied = () => (

    <PageHeader
        title="Access Restricted"
        description="You do not have permission to access this page."
        centered={false}
    />

);

// ========================================
// TEMPORARY LOGIN PAGE
// ========================================

const TestLogin = ({ onLogin }) => {

    return (
        <div className="min-h-dvh flex items-center justify-center p-4">

            <ModernCard
                padding="medium"
                hover={false}
                className="w-full max-w-md"
            >

                <PageHeader
                    title="Hotel Reservation"
                    description="Temporary layout testing"
                />

                <div className="space-y-3">

                    <Button
                        variant="primary"
                        fullWidth
                        onClick={() =>
                            onLogin(ROLES.RECEPTIONIST)
                        }
                    >
                        Continue as Receptionist
                    </Button>

                    <Button
                        variant="outline"
                        fullWidth
                        onClick={() =>
                            onLogin(ROLES.MANAGER)
                        }
                    >
                        Continue as Manager
                    </Button>

                </div>

            </ModernCard>

        </div>
    );
};

// ========================================
// MAIN TEST APPLICATION
// ========================================

function App() {

    const [user, setUser] = useState(
        TEST_USERS[ROLES.RECEPTIONIST]
    );

    const handleRoleChange = (role) => {

        setUser(TEST_USERS[role]);
    };

    const handleLogout = async () => {

        // Temporary test logout
        setUser(null);
    };

    const navigationItems = NAVIGATION.flatMap(
        group => group.items
    );

    return (
        <BrowserRouter>

            <Routes>

                {/* Temporary Login Page */}
                <Route
                    path="/login"
                    element={
                        user ? (
                            <Navigate
                                to="/dashboard"
                                replace
                            />
                        ) : (
                            <TestLogin
                                onLogin={handleRoleChange}
                            />
                        )
                    }
                />

                {/* Common Staff Layout */}
                <Route
                    element={
                        user ? (
                            <AppLayout
                                user={user}
                                onLogout={handleLogout}
                            />
                        ) : (
                            <Navigate
                                to="/login"
                                replace
                            />
                        )
                    }
                >

                    {/* Default Route */}
                    <Route
                        index
                        element={
                            <Navigate
                                to="/dashboard"
                                replace
                            />
                        }
                    />

                    {/* Dashboard */}
                    <Route
                        path="/dashboard"
                        element={
                            <Dashboard
                                user={user}
                                onRoleChange={handleRoleChange}
                            />
                        }
                    />

                    {/* Configured Module Routes */}
                    {navigationItems
                        .filter(
                            item => item.path !== '/dashboard'
                        )
                        .map(item => (

                            <Route
                                key={item.path}
                                path={item.path}
                                element={
                                    hasPermission(
                                        user?.role,
                                        item.permission
                                    ) ? (
                                        <TestPage
                                            title={item.label}
                                        />
                                    ) : (
                                        <AccessDenied />
                                    )
                                }
                            />

                        ))}

                    {/* Unknown Route */}
                    <Route
                        path="*"
                        element={
                            <Navigate
                                to="/dashboard"
                                replace
                            />
                        }
                    />

                </Route>

            </Routes>

        </BrowserRouter>
    );
}

export default App;
