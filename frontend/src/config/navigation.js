import {
    BedDouble,
    CalendarCheck,
    CalendarDays,
    ChartColumn,
    LayoutDashboard,
    Users
} from 'lucide-react';

import { PERMISSIONS, hasPermission } from './permissions';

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
                label: 'Rooms',
                path: '/rooms',
                icon: BedDouble,
                permission: PERMISSIONS.ROOM_VIEW
            },
            {
                label: 'Guests',
                path: '/guests',
                icon: Users,
                permission: PERMISSIONS.GUEST_VIEW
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
            }
        ]
    },
    {
        label: 'Management',
        items: [
            {
                label: 'Reports',
                path: '/reports',
                icon: ChartColumn,
                permission: PERMISSIONS.OCCUPANCY_VIEW
            }
        ]
    }
];

export const getNavigationByRole = (role) => {
    return NAVIGATION
        .map(group => ({
            ...group,
            items: group.items
                .filter(item => hasPermission(role, item.permission))
                .map(item => ({
                    ...item,
                    path: `/${role}${item.path}`
                }))
        }))
        .filter(group => group.items.length > 0);
};
