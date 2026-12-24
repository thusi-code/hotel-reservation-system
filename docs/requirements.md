# Hotel Reservation System — Requirements

## Scope

A staff-side web application for managing rooms, guests, reservations, arrivals, departures and occupancy reports. The system supports two roles: Receptionist and Manager. Access permissions are defined in [Role Permissions](permission-matrix.md).

The application uses React, Node.js with Express and PostgreSQL, and must run locally. Customer portals, separate Admin roles, payment integration, restaurant management, housekeeping and cloud deployment are outside the scope.

## Functional requirements

- **FR-01 — Staff access:** Allow staff to log in and log out, with access restricted according to the role permissions document.
- **FR-02 — Room types and rooms:** Allow the Manager to create and update room types and rooms. Maintain room number, room type, capacity, nightly rate and active status. Both roles can view these records.
- **FR-03 — Guests:** Allow the Receptionist to register and update guests, including name and synthetic contact details. Both roles can view guest details and reservation history.
- **FR-04 — Availability:** Allow staff to search available rooms by arrival and departure dates and filter by room type, subject to BR-01 and BR-02.
- **FR-05 — Reservations:** Allow the Receptionist to select a room, guest and dates, preview the number of nights, nightly rate and total amount, and confirm the booking. Apply BR-01 through BR-04.
- **FR-06 — Front-desk operations:** Support check-in, check-out and cancellation according to BR-05 and the role permissions document.
- **FR-07 — Reservation views:** Provide a reservation list and calendar with date and status filters, showing booking reference, room, guest, dates and status.
- **FR-08 — Occupancy:** Allow the Manager to view the booked room count for a selected date using BR-07.
- **FR-09 — Audit history:** Record reservation creation and each successful status change with the actor and timestamp. Allow the Manager to view the event history.

## Business rules

- **BR-01 — Dates:** Arrival and departure must be valid calendar dates, with departure strictly after arrival. Reject invalid, zero-night and reversed ranges before querying availability or creating a booking. Use half-open intervals `[arrival, departure)` and calculate nights as the difference between calendar dates, without timezone drift.
- **BR-02 — Availability:** Only active rooms are eligible for new bookings. For the same room, an existing non-cancelled reservation conflicts when `existing.arrival < requested.departure` and `existing.departure > requested.arrival`. Back-to-back stays are allowed. Cancelled reservations do not block availability.
- **BR-03 — Confirmation:** Recheck availability on the server at confirmation and create the reservation and its initial event atomically. Of two otherwise valid simultaneous conflicting requests, exactly one may succeed.
- **BR-04 — Pricing:** Snapshot the nightly rate on confirmation. Calculate the authoritative total on the server as `total nights × snapshot nightly rate`. Later room rate changes must not alter existing booking prices.
- **BR-05 — Reservation lifecycle:** A successful new booking starts as Confirmed. Only the following transitions are permitted:
  - Confirmed - Checked in (Receptionist)
  - Checked in - Checked out (Receptionist)
  - Confirmed - Cancelled (Manager)

  For this prototype, any Confirmed reservation is eligible for cancellation. Checked out and Cancelled are terminal states. Reject all other transitions with a clear error and preserve the existing state.
- **BR-06 — Event consistency:** Each successful status transition and its audit event must be saved together in one transaction. Failed or unauthorized operations must not leave partial changes.
- **BR-07 — Occupancy policy:** For a selected date `d`, count distinct rooms with a non-cancelled reservation satisfying `arrival <= d < departure`. Include Confirmed (including future bookings), Checked in and Checked out reservations. Exclude Cancelled reservations. Label the result **Booked room count**; it represents scheduled room usage, not actual physical occupancy.

## Non-functional requirements

- **NFR-01 — Security:** Hash passwords, protect API endpoints with server-side authentication and default-deny role authorization, and keep credentials and secrets out of version control. Return HTTP 401 for unauthenticated requests and 403 for insufficient permissions.
- **NFR-02 — Data integrity:** Enforce valid relationships and appropriate database constraints for room types, rooms, guests, reservations and reservation events. Preserve the booking and transaction invariants in the business rules under concurrent requests.
- **NFR-03 — Usability and error handling:** Provide clear staff workflows, visible booking details and understandable validation, conflict and invalid-transition messages. Frontend access controls must reflect server-side permissions.
- **NFR-04 — Maintainability and testability:** Keep frontend and backend code modular and support repeatable automated API tests.
- **NFR-05 — Reproducibility and privacy:** Support local setup, database migrations, seeding and demonstration reset. Use fictional data only.

## Data and demonstration requirements

- **DR-01:** Provide seed data with at least 8 rooms and 15 reservations, including cancelled bookings and date-boundary cases.
- **DR-02:** Include a non-cancelled booking for room 101 from January 10 to January 12, using a consistent year documented in the seed data.
- **DR-03:** Provide sample credentials for both roles and instructions to reset the demonstration environment. Make conflict, concurrency and invalid-transition scenarios reproducible.

## Acceptance criteria

The following checks are required before the system can be considered complete. Detailed test cases and actual results belong in `docs/testing/`.

- **AC-01 — Concurrency (BR-03, BR-06):** Submit two independent simultaneous requests for the same available room and dates. Exactly one succeeds; the rejected request leaves no partial reservation or event.
- **AC-02 — Date boundaries (BR-01, BR-02):** Against the room 101 seed booking, January 11–13 conflicts, January 12–14 is allowed (if otherwise available), and January 12–12 is invalid. Also reject reversed and invalid calendar dates before availability queries or booking creation.
- **AC-03 — Cancellation and transitions (BR-05, BR-06):** Cancel a confirmed booking as Manager and verify its dates become available. Reject cancellation after check-in or check-out, checkout before check-in and other invalid transitions without changing persisted state.
- **AC-04 — Occupancy and totals (BR-04, BR-07):** Compare a chosen-date booked room count against a manual seed-data calculation. Verify nights and booking totals, and confirm that later rate changes do not alter existing booking prices.
- **AC-05 — Authorization (FR-01, NFR-01):** Verify permitted and forbidden actions for both roles through the UI and API, including fabricated requests. Unauthorized operations must not modify stored data.
- **AC-06 — Core workflow (FR-02–FR-09):** Demonstrate room and guest setup, availability search and filtering, booking confirmation, check-in, check-out, reservation views, guest history and audit history. Verify the actor and timestamp for successful events.

For mutation tests, verify both the response and database state before and after the operation. Record test IDs, preconditions, inputs, expected and actual results, and pass/fail status. Provide automated test commands, explain manual-only checks, report failed or unfinished tests, and map requirements to test cases.

## References

- SE-07 Hospitality Room Reservation and Check-In, Candidate Task Brief, sections 2–10 and 12.
- Role Permissions-permission-matrix.md

The occupancy definition, cancellation eligibility, inactive-room restriction and detailed role allocations are prototype design decisions. The remaining submission deliverables and setup instructions are maintained in the README and supporting documentation.
