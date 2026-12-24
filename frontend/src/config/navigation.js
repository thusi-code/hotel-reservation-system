
import {
    LayoutDashboard,
    Search,
    CalendarCheck,
    CalendarDays,
    LogIn,
    LogOut,
    Users,
    BedDouble,
    Layers,
    ChartColumn,
    History
} from 'lucide-react';

import {
    PERMISSIONS,
    hasPermission
} from './permissions';

export const NAVIGATION = [

    {
        label: 'Main',
        items: [
            {
                label: 'Dashboard',
                path: '/dashboard',
                icon: LayoutDashboard,
                permission: PERMISSIONS.DASHBOARD_VIEW
            }
        ]
    },

    {
        label: 'Operations',
        items: [
            {
                label: 'Availability',
                path: '/availability',
                icon: Search,
                permission: PERMISSIONS.AVAILABILITY_SEARCH
            },
            {
                label: 'Reservations',
                path: '/reservations',
                icon: CalendarCheck,
                permission: PERMISSIONS.RESERVATION_VIEW
            },
            {
                label: 'Calendar',
                path: '/calendar',
                icon: CalendarDays,
                permission: PERMISSIONS.CALENDAR_VIEW
            },
            {
                label: 'Check-in',
                path: '/check-in',
                icon: LogIn,
                permission: PERMISSIONS.CHECK_IN
            },
            {
                label: 'Check-out',
                path: '/check-out',
                icon: LogOut,
                permission: PERMISSIONS.CHECK_OUT
            }
        ]
    },

    {
        label: 'Management',
        items: [
            {
                label: 'Guests',
                path: '/guests',
                icon: Users,
                permission: PERMISSIONS.GUEST_VIEW
            },
            {
                label: 'Rooms',
                path: '/rooms',
                icon: BedDouble,
                permission: PERMISSIONS.ROOM_VIEW
            },
            {
                label: 'Room Types',
                path: '/room-types',
                icon: Layers,
                permission: PERMISSIONS.ROOM_TYPE_VIEW
            }
        ]
    },

    {
        label: 'Reports',
        items: [
            {
                label: 'Occupancy Report',
                path: '/reports/occupancy',
                icon: ChartColumn,
                permission: PERMISSIONS.OCCUPANCY_VIEW
            },
            {
                label: 'Reservation Event History',
                path: '/reports/reservation-events',
                icon: History,
                permission: PERMISSIONS.AUDIT_HISTORY_VIEW
            }
        ]
    }
];

// Return only authorized navigation items
export const getNavigationByRole = (role) => {

    return NAVIGATION
        .map(group => ({
            ...group,

            items: group.items.filter(item =>
                hasPermission(role, item.permission)
            )
        }))

        // Remove groups with no authorized items
        .filter(group => group.items.length > 0);
};
