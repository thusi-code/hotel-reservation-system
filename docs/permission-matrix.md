# Role Permissions

## Shared Access

Both Receptionist and Manager can:

- Log in and log out
- View room types and rooms
- View room capacity, nightly rates and active status
- View guest details, contact information and identity information
- View guest booking history
- Search available rooms by arrival and departure dates
- Filter available rooms by room type
- View booking costs and pricing information
- View reservation lists and details
- View reservation calendar
- Search reservations by booking reference, guest name and room number
- Filter reservations by date and status
- Cancel eligible confirmed reservations
- View read-only reservation event history

## Receptionist

### Guest Management

- Register new guests
- Record mandatory guest identity information
- Update guest information
- Update guest contact and identity information

Mandatory guest information:

- Full name
- Phone number
- Identity type
- Identity number

Supported identity types:

- NIC
- Passport

Optional guest information:

- Email address
- Nationality
- Address

Guest registration and updates must comply with the guest identity validation rules defined in requirements.md and database-design.md.

### Reservations

- Create and confirm reservations
- Select registered guests with valid mandatory identity information
- Select available rooms and reservation dates
- Preview the number of nights, nightly rate and total booking amount
- Check in confirmed reservations
- Check out checked-in reservations

## Manager

### Room Types

- Create room types
- Update room types

### Rooms

- Create rooms
- Update room information
- Manage room capacity
- Manage nightly rates
- Activate and deactivate rooms

### Reports

- View occupancy reports
- View booked room counts for selected dates

## Reservation Status Permissions

| Operation | Current Status | Resulting Status | Receptionist | Manager |
|---|---|---|---|---|
| Create and confirm | None | Confirmed | Allowed | Denied |
| Check-in | Confirmed | Checked in | Allowed | Denied |
| Check-out | Checked in | Checked out | Allowed | Denied |
| Cancel | Confirmed | Cancelled | Allowed | Allowed |

All other reservation status transitions are prohibited.

Checked out and Cancelled are terminal states.

## Access Restrictions

### Guest Management

- Only Receptionists can register new guests.
- Only Receptionists can update guest information, including contact and identity details.
- Managers have read-only access to guest information.
- Full name, phone number, identity type and identity number are mandatory for every guest record.
- Identity type must be either NIC or Passport.
- Guest registration and updates must reject missing or invalid mandatory information.
- Reservation creation and confirmation require a guest record containing valid mandatory identity information.
- Check-in and check-out must use the existing valid guest identity record without requiring repeated identity entry.
- Cancellation must use the existing reservation and guest record without requiring additional identity entry.
- Guest identity information must be protected against unauthorized access and disclosure.
- Identity numbers must be masked in general list views where displayed.
- Full identity information may be displayed in authorized guest detail views when required for staff operations.
- Guest identity information must not be exposed through unauthorized API responses or application logs.

### Room Management

- Receptionists cannot create or update room types.
- Receptionists cannot create or update rooms.
- Receptionists cannot modify room capacity or nightly rates.
- Receptionists cannot activate or deactivate rooms.
- Both roles can view room information and search available rooms.
- Inactive rooms cannot receive new reservations.
- Room deactivation must not modify existing reservations or booking history.

### Reservations

- Managers cannot create or confirm reservations.
- Managers cannot perform check-in or check-out.
- Both Receptionists and Managers can cancel eligible confirmed reservations.
- Only confirmed reservations can be cancelled.
- Checked-in, checked-out and already cancelled reservations cannot be cancelled.
- Only confirmed reservations can be checked in.
- Only checked-in reservations can be checked out.
- Checked-out and cancelled reservations are terminal states.
- Neither role can perform unsupported reservation status transitions.
- Neither role can modify confirmed booking details, including the selected room, guest, arrival date, departure date and pricing snapshot.
- Neither role can delete reservation records.
- Successful cancellation must release the reserved dates, subject to room active status and other availability rules.

### Reports

- Only Managers can access occupancy reports.
- Receptionists cannot access occupancy reports.
- Shared access to reservation event history does not grant access to occupancy reports.

### Reservation Event History

- Both Receptionists and Managers can view reservation event history.
- Reservation event history is read-only for both roles.
- Neither role can manually create, modify or delete reservation audit events.
- Reservation creation and successful status changes must automatically record the authenticated actor, previous status, new status and timestamp.
- The initial reservation creation event must record no previous status and Confirmed as its new status.
- Reservation creation and its initial audit event must be saved atomically.
- Reservation status changes and their corresponding audit events must be saved atomically.
- Failed or unauthorized operations must not create audit events or modify stored reservation data.

### Authentication and Authorization

- All protected operations require an authenticated staff account.
- All permissions must be validated on the server.
- Unauthenticated requests return HTTP 401.
- Requests without the required permissions return HTTP 403.
- Invalid or unauthorized operations must not change stored data.
- Permissions not explicitly granted to a role are denied.
- Frontend access controls must reflect server-side permissions.
- Hiding frontend actions must not replace backend authorization.
- Managers do not automatically inherit Receptionist permissions.
- Shared permissions must be explicitly granted to both roles.

## Design Decisions

- The system supports only two staff roles: Receptionist and Manager.
- Both roles have explicitly defined shared and role-specific permissions.
- Cancellation permission is granted to both Receptionists and Managers to support practical hotel front-desk operations.
- Guests can request booking cancellations through Receptionists without directly contacting Managers.
- Cancellation is permitted only for confirmed reservations, regardless of the staff role.
- Both roles can view reservation event history to support operational transparency and staff coordination.
- Reservation event history is read-only and immutable.
- Guest identity information is mandatory to support guest identification and hotel front-desk operations.
- NIC and Passport are the supported identity document types.
- Full name, phone number, identity type and identity number are mandatory guest fields.
- Email address, nationality and address are optional guest fields.
- Guest identity information is recorded once and reused throughout reservation and front-desk operations.
- Only Receptionists can create or update guest identity information.
- Managers have read-only access to guest identity information.
- Only fictional guest contact and identity information is used in the prototype.
- Identity document images and automated identity verification are outside the current scope.
- Reservation editing, reservation deletion, payment processing, refunds and cancellation approval workflows are outside the current scope.
- Shared cancellation permission, shared reservation event history access and mandatory guest identity information are intentional prototype design decisions that extend the requirements described in the SE-07 assessment brief.

## References

- SE-07 Hospitality Room Reservation and Check-In — Candidate Task Brief.
- [Project Requirements](requirements.md)
- [Database Design](database-design.md)
