
# Role Permissions

## Shared Access

Both Receptionist and Manager can:

- Log in and log out
- View room types and rooms
- View guest details and booking history
- Search available rooms and filter by room type
- View booking costs
- View reservation details and calendar
- Filter reservations by date and status

## Receptionist

### Guest Management
- Register new guests
- Update guest information

### Reservations
- Create and confirm reservations
- Check in confirmed reservations
- Check out checked-in reservations

## Manager

### Room Types
- Create room types
- Update room types

### Rooms
- Create rooms
- Update room information
- Manage nightly rates
- Activate and deactivate rooms

### Reservations
- Cancel eligible confirmed reservations

### Reports
- View occupancy reports
- View reservation event history

## Access Restrictions

- Receptionists cannot cancel reservations or manage rooms.
- Managers cannot create reservations or perform check-in/check-out.
- Checked-in and checked-out reservations cannot be cancelled.
- All permissions must be validated on the server.
- Unauthenticated requests return HTTP 401.
- Requests without permission return HTTP 403.
- Invalid or unauthorized operations must not change stored data.
- Reservation status changes must record the actor and timestamp.
- Permissions not explicitly granted to a role are denied.
- Frontend access controls must reflect server-side permissions.
- Managers do not automatically inherit Receptionist permissions.