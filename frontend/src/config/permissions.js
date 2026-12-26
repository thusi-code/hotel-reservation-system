
export const ROLES = Object.freeze({
    RECEPTIONIST: 'receptionist',
    MANAGER: 'manager'
});

export const ROLE_LABELS = Object.freeze({
    [ROLES.RECEPTIONIST]: 'Receptionist',
    [ROLES.MANAGER]: 'Manager'
});

export const PERMISSIONS = Object.freeze({

    DASHBOARD_VIEW: 'dashboard:view',

    AVAILABILITY_SEARCH: 'availability:search',

    ROOM_VIEW: 'room:view',
    ROOM_CREATE: 'room:create',
    ROOM_UPDATE: 'room:update',

    ROOM_TYPE_VIEW: 'room_type:view',
    ROOM_TYPE_CREATE: 'room_type:create',
    ROOM_TYPE_UPDATE: 'room_type:update',

    GUEST_VIEW: 'guest:view',
    GUEST_CREATE: 'guest:create',
    GUEST_UPDATE: 'guest:update',

    RESERVATION_VIEW: 'reservation:view',
    RESERVATION_CREATE: 'reservation:create',
    RESERVATION_CANCEL: 'reservation:cancel',

    CALENDAR_VIEW: 'calendar:view',

    CHECK_IN: 'reservation:check_in',
    CHECK_OUT: 'reservation:check_out',

    OCCUPANCY_VIEW: 'occupancy:view',
    AUDIT_HISTORY_VIEW: 'audit_history:view'
});

// Permissions shared by both roles
const sharedPermissions = [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.AVAILABILITY_SEARCH,
    PERMISSIONS.ROOM_VIEW,
    PERMISSIONS.ROOM_TYPE_VIEW,
    PERMISSIONS.GUEST_VIEW,
    PERMISSIONS.RESERVATION_VIEW,
    PERMISSIONS.RESERVATION_CANCEL,
    PERMISSIONS.AUDIT_HISTORY_VIEW,
    PERMISSIONS.CALENDAR_VIEW
];

// Role-specific permissions
export const ROLE_PERMISSIONS = Object.freeze({

    [ROLES.RECEPTIONIST]: Object.freeze([
        ...sharedPermissions,

        PERMISSIONS.GUEST_CREATE,
        PERMISSIONS.GUEST_UPDATE,
        PERMISSIONS.RESERVATION_CREATE,
        PERMISSIONS.CHECK_IN,
        PERMISSIONS.CHECK_OUT
    ]),

    [ROLES.MANAGER]: Object.freeze([
        ...sharedPermissions,

        PERMISSIONS.ROOM_CREATE,
        PERMISSIONS.ROOM_UPDATE,
        PERMISSIONS.ROOM_TYPE_CREATE,
        PERMISSIONS.ROOM_TYPE_UPDATE,
        PERMISSIONS.OCCUPANCY_VIEW
    ])
});

// Check whether a role is valid
export const isValidRole = (role) => {
    return Object.values(ROLES).includes(role);
};

// Check a specific permission (default-deny)
export const hasPermission = (role, permission) => {

    if (!isValidRole(role)) return false;

    return ROLE_PERMISSIONS[role].includes(permission);
};
