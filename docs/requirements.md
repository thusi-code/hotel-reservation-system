# Hotel Reservation System — Requirements

## Scope

A staff-side web application for managing rooms, guests, guest identity information, reservations, arrivals, departures, cancellations, reservation event history and occupancy reports.

The system supports two roles: Receptionist and Manager. Access permissions are defined in [Role Permissions](permission-matrix.md).

The application uses React, Node.js with Express and PostgreSQL, and must run locally.

Customer portals, separate Admin roles, payment integration, restaurant management, housekeeping, automated identity verification and cloud deployment are outside the scope.

## Functional requirements

- **FR-01 — Staff access:** Allow staff to log in and log out, with access restricted according to the role permissions document.

- **FR-02 — Room types and rooms:** Allow the Manager to create and update room types and rooms. Maintain room number, room type, capacity, nightly rate and active status. Allow the Manager to activate and deactivate rooms. Both roles can view these records.

- **FR-03 — Guests:** Allow the Receptionist to register and update guests, including personal, contact and identity information.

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

  Automatically maintain the guest creation and last-updated timestamps.

  Both Receptionists and Managers can view guest details, contact information, identity information and reservation history.

  Only Receptionists can register guests or modify guest information.

  Guest registration and updates must comply with BR-08.

- **FR-04 — Availability:** Allow both Receptionists and Managers to search available rooms by arrival and departure dates and filter by room type, subject to BR-01 and BR-02.

- **FR-05 — Reservations:** Allow the Receptionist to select a room, registered guest and dates, preview the number of nights, nightly rate and total amount, and confirm the booking.

  Reservation creation and confirmation require an existing guest record containing valid mandatory identity information.

  Apply BR-01 through BR-04 and BR-08.

  Both roles can view confirmed booking costs and pricing information.

- **FR-06 — Front-desk operations:** Allow the Receptionist to check in confirmed reservations and check out checked-in reservations.

  Allow both Receptionists and Managers to cancel eligible confirmed reservations.

  Check-in and check-out must use the existing valid guest identity record without requiring repeated identity entry.

  Cancellation must use the existing reservation and guest record without requiring additional identity entry or document verification.

  All operations must comply with BR-05, BR-06, BR-08 and the role permissions document.

- **FR-07 — Reservation views:** Allow both roles to view reservation lists, reservation details and the reservation calendar.

  Support searching by booking reference, guest name and room number, and filtering by date and status.

  Display booking reference, guest information, room information, arrival date, departure date, total nights, booking costs and reservation status.

  Guest identity information may be accessed through authorized detail views when required for staff operations.

  Identity numbers must be masked in general list views where displayed.

- **FR-08 — Occupancy:** Allow the Manager to view the booked room count for a selected date using BR-07.

- **FR-09 — Audit history:** Record reservation creation and each successful status change with the authenticated actor and timestamp.

  Allow both Receptionists and Managers to view reservation event history, including previous status, new status, staff identity and event timestamp.

  Event history must be read-only and immutable.

## Business rules

- **BR-01 — Dates:** Arrival and departure must be valid calendar dates, with departure strictly after arrival.

  Reject invalid, zero-night and reversed ranges before querying availability or creating a booking.

  Use half-open intervals `[arrival, departure)` and calculate nights as the difference between calendar dates, without timezone drift.

- **BR-02 — Availability:** Only active rooms are eligible for new bookings.

  For the same room, an existing non-cancelled reservation conflicts when `existing.arrival < requested.departure` and `existing.departure > requested.arrival`.

  Back-to-back stays are allowed.

  Cancelled reservations do not block availability.

  Room deactivation must not alter existing reservations or booking history.

- **BR-03 — Confirmation:** Recheck availability on the server at confirmation.

  Verify that the selected guest exists and contains valid mandatory guest identity information.

  Read the current room rate and verify that the selected room is active.

  Create the reservation and its initial audit event atomically.

  Of two otherwise valid simultaneous conflicting requests, exactly one may succeed.

  Generate a unique booking reference for every successful reservation.

  Reject confirmation if the selected guest, room, dates or mandatory guest information are invalid.

  Failed confirmations must not leave partial reservation records or audit events.

- **BR-04 — Pricing:** Snapshot the nightly rate on confirmation.

  Calculate the authoritative total on the server as `total nights × snapshot nightly rate`.

  Later room rate changes must not alter existing booking prices.

  Client-provided pricing values must not override server-calculated values.

- **BR-05 — Reservation lifecycle:** A successful new booking starts as Confirmed.

  Only the following transitions are permitted:

  - Confirmed → Checked in (Receptionist)
  - Checked in → Checked out (Receptionist)
  - Confirmed → Cancelled (Receptionist or Manager)

  For this prototype, any Confirmed reservation is eligible for cancellation by either authorized role.

  Checked-in, checked-out and cancelled reservations cannot be cancelled.

  Only confirmed reservations can be checked in, and only checked-in reservations can be checked out.

  Checked out and Cancelled are terminal states.

  Successful cancellation must release the reserved room dates for future availability searches and booking confirmations, subject to room active status and other availability rules.

  Confirmed reservation details, including the selected room, guest, arrival date, departure date and pricing snapshot, cannot be modified within the current scope.

  Reservation records cannot be deleted through application functionality.

  Updating a guest's personal, contact or identity information must not modify the reservation's selected guest ID, room, dates, pricing snapshot or status.

  Reject all invalid or unauthorized transitions with a clear error and preserve the existing reservation state.

- **BR-06 — Event consistency:** Reservation creation and its initial audit event must be saved together in one transaction.

  Each successful status transition and its corresponding audit event must also be saved together in one transaction.

  Record the following information for every successful reservation creation or status transition:

  - Reservation ID
  - Authenticated staff identity
  - Previous status
  - New status
  - Event timestamp

  The initial reservation creation event must have no previous status and must record Confirmed as its new status.

  The actor must be obtained from the authenticated staff identity and must not be accepted from client-provided values.

  Audit events must be immutable and must not be manually created, modified or deleted through application functionality.

  Both Receptionists and Managers have read-only access to reservation event history.

  Failed or unauthorized operations must not leave partial reservations, status changes or audit events.

  The current reservation status must remain consistent with its latest successful audit event.

- **BR-07 — Occupancy policy:** For a selected date `d`, count distinct rooms with a non-cancelled reservation satisfying `arrival <= d < departure`.

  Include Confirmed (including future bookings), Checked in and Checked out reservations.

  Exclude Cancelled reservations.

  Existing and historical reservations must be included regardless of the room's current active status.

  Label the result **Booked room count**; it represents scheduled room usage, not actual physical occupancy.

- **BR-08 — Guest identity and information:**

  Every guest record must contain valid mandatory personal, contact and identity information.

  Mandatory guest fields:

  - Full name
  - Phone number
  - Identity type
  - Identity number

  Supported identity type values:

  - `nic` — National Identity Card
  - `passport` — Passport

  Optional guest fields:

  - Email address
  - Nationality
  - Address

  Apply the following validation rules:

  - Mandatory fields must not be null, empty or whitespace-only.
  - Identity type must be one of the supported values.
  - Identity number must be stored as text rather than a numeric value.
  - NIC numbers must comply with the supported NIC format validation rules.
  - Passport numbers must support valid international document formats without imposing a single country's passport format.
  - Identity format validation does not constitute official document authentication.
  - Phone numbers must support local and international contact formats.
  - Email addresses must be validated when provided.
  - All values must comply with the database column types and length constraints.
  - Optional empty values may be normalized to NULL.
  - Potential duplicate identity records should be checked using the identity type and normalized identity number.
  - A matching identity number must not automatically be treated as proof that two guests are the same person.
  - Phone numbers and email addresses are not unique guest identifiers because guests may share contact information.

  Guest identity validation must be enforced on the server during guest registration and updates.

  Only Receptionists can register guests or update guest personal, contact and identity information.

  Managers have read-only access to guest information.

  Every guest must have valid mandatory identity information before reservation creation, confirmation, check-in or check-out.

  Guest identity information must be recorded once and reused throughout reservation and front-desk operations.

  Repeated identity entry is not required during reservation creation, confirmation, check-in, check-out or cancellation.

  Cancellation must not require additional identity verification or re-entry.

  Guest information updates must preserve all mandatory fields and must not remove or invalidate required identity information.

  Guest creation timestamps must remain unchanged after registration.

  The guest last-updated timestamp must be refreshed automatically after each successful guest information update.

  Failed or unauthorized guest operations must not modify stored guest information.

  Guest identity numbers must be protected from unauthorized access and disclosure.

  Only fictional guest contact and identity information may be used in the prototype.

## Non-functional requirements

- **NFR-01 — Security:** Hash passwords, protect API endpoints with server-side authentication and default-deny role authorization, and keep credentials and secrets out of version control.

  Return HTTP 401 for unauthenticated requests and HTTP 403 for insufficient permissions.

  Validate all guest registration, guest updates, identity information access, reservation creation, cancellation, check-in, check-out and audit history access permissions on the server.

  Managers do not automatically inherit Receptionist permissions.

  Shared permissions must be explicitly granted to both roles.

  Use parameterized database queries to prevent SQL injection.

  Protect guest personal, contact and identity information against unauthorized access and disclosure.

  Guest identity information must not be exposed through unauthorized API responses, application logs or error messages.

  General list responses must omit or mask full identity numbers where appropriate.

  Full identity information may be returned only through authorized detail operations when required for staff workflows.

  Frontend visibility restrictions must not replace server-side authorization.

- **NFR-02 — Data integrity:** Enforce valid relationships and appropriate database constraints for staff accounts, room types, rooms, guests, reservations and reservation events.

  Enforce mandatory guest fields using NOT NULL and appropriate non-blank constraints.

  Restrict guest identity types to supported values.

  Preserve valid guest information and maintain guest creation and last-updated timestamps.

  Prevent guest updates from invalidating mandatory identity information.

  Preserve the booking and transaction invariants in the business rules under concurrent requests.

  Prevent overlapping non-cancelled reservations, invalid status transitions, inconsistent audit records and partial database changes.

  Maintain consistency between reservation status and reservation event history.

  Preserve existing reservations, guest relationships and audit history when guest information or room information is updated.

  Database schema changes must be applied through controlled and repeatable migrations.

- **NFR-03 — Usability and error handling:** Provide clear staff workflows, visible booking details and understandable validation, booking conflict and invalid-transition messages.

  Clearly distinguish mandatory and optional guest form fields.

  Provide an identity type selection control supporting NIC and Passport.

  Provide appropriate identity number validation messages based on the selected identity type.

  Display understandable validation messages for invalid or missing guest information.

  Reuse existing guest information during reservation creation and front-desk operations.

  Frontend access controls must reflect server-side permissions.

  Display guest management actions according to the authenticated user's role.

  Display reservation actions according to the authenticated user's role and the current reservation status.

  Provide confirmation prompts before check-in, check-out and cancellation.

  Provide appropriate loading, empty, success and error states.

  Prevent duplicate submissions while an operation is in progress.

  Provide responsive and consistent interfaces across both staff roles.

  Mask identity numbers in general list views where displayed.

- **NFR-04 — Maintainability and testability:** Keep frontend and backend code modular and support repeatable automated API tests.

  Reuse shared components, API services, validation logic and business rules wherever appropriate.

  Avoid unnecessary duplication between Receptionist and Manager implementations.

  Centralize guest identity validation and reservation status transition rules.

  Maintain consistent coding conventions and keep project documentation synchronized with the actual implementation.

  Maintain the database design, ERD, migrations, seed data, API documentation and automated tests consistently with the finalized requirements.

- **NFR-05 — Reproducibility and privacy:** Support local setup, database migrations, seeding and demonstration reset.

  Use fictional data only.

  Guest names, phone numbers, email addresses, NIC numbers, passport numbers, nationalities and addresses used in demonstration data must be synthetic and must not identify real individuals.

  Do not use real identity documents or personal information in seed data, screenshots, automated tests or demonstration recordings.

  Protect guest identity information in API responses, logs, test evidence and documentation.

  Identity document images, document scanning and automated identity verification are outside the current scope.

## Data and demonstration requirements

- **DR-01:** Provide seed data with at least 8 rooms and 15 reservations, including cancelled bookings and date-boundary cases.

  Provide fictional guest records containing valid mandatory guest information.

  Every seeded guest must contain:

  - Full name
  - Phone number
  - Identity type
  - Identity number
  - Creation timestamp
  - Last-updated timestamp

  Include representative fictional NIC and Passport guest records.

  Optional guest information may include fictional email addresses, nationalities and addresses.

  Include guest records with optional fields omitted to demonstrate that optional information is not required.

  All seeded identity values must satisfy the application's validation rules without intentionally using real personal information.

  Existing fictional guest records must be safely backfilled with mandatory identity information before applying new NOT NULL constraints.

- **DR-02:** Include a non-cancelled booking for room 101 from January 10 to January 12, using a consistent year documented in the seed data.

  Preserve the room 101 date-boundary fixture when updating guest information, database migrations or seed data.

- **DR-03:** Provide sample credentials for both roles and instructions to reset the demonstration environment.

  Make the following scenarios reproducible:

  - Guest registration with NIC
  - Guest registration with Passport
  - Guest information updates
  - Missing mandatory guest information
  - Invalid guest identity information
  - Guest registration without optional fields
  - Room availability searches
  - Overlapping reservation conflicts
  - Concurrent reservation confirmation
  - Successful cancellation by Receptionist
  - Successful cancellation by Manager
  - Check-in and check-out
  - Role-based authorization
  - Invalid reservation transitions
  - Reservation event history
  - Occupancy reporting

  Database migrations and seed scripts must support repeatable execution without unintentionally duplicating demonstration records.

## Acceptance criteria

The following checks are required before the system can be considered complete.

Detailed test cases and actual results belong in `docs/testing/`.

- **AC-01 — Concurrency (BR-03, BR-06):** Submit two independent simultaneous requests for the same available room and dates.

  Exactly one succeeds; the rejected request leaves no partial reservation or event.

  Verify that the successful reservation contains the correct room, guest, dates, rate snapshot, generated totals and initial audit event.

- **AC-02 — Date boundaries (BR-01, BR-02):** Against the room 101 seed booking, January 11–13 conflicts, January 12–14 is allowed (if otherwise available), and January 12–12 is invalid.

  Also reject reversed and invalid calendar dates before availability queries or booking creation.

  Verify that inactive rooms cannot receive new reservations.

  Verify that room deactivation does not modify existing reservations or booking history.

- **AC-03 — Cancellation and transitions (FR-06, BR-05, BR-06, BR-08):**

  - Cancel an eligible confirmed reservation as Receptionist.
  - Cancel a separate eligible confirmed reservation as Manager.
  - Verify that each successful cancellation releases its reserved dates, subject to availability rules.
  - Verify that a successful cancellation records the authenticated actor, previous status, new status and timestamp.
  - Verify that a Receptionist can check in a confirmed reservation.
  - Verify that a Receptionist can check out a checked-in reservation.
  - Verify that existing guest identity information is reused during check-in and check-out.
  - Verify that cancellation does not require repeated identity entry or additional identity verification.
  - Reject cancellation of checked-in, checked-out and already cancelled reservations for both roles.
  - Reject checkout before check-in.
  - Reject repeated check-in and repeated check-out operations.
  - Reject all other invalid status transitions.
  - Reject unauthorized status transitions.
  - Verify that failed operations do not change the persisted reservation state or create audit events.
  - Verify that a failed audit event insertion rolls back its corresponding reservation creation or status transition.

- **AC-04 — Occupancy and totals (BR-04, BR-07):** Compare a chosen-date booked room count against a manual seed-data calculation.

  Verify nights and booking totals, and confirm that later room rate changes do not alter existing booking prices.

  Verify that cancelled reservations are excluded from booked room counts and that future confirmed reservations are included.

  Verify that checked-in and checked-out reservations are included when their dates satisfy the occupancy policy.

  Verify that the current active status of a room does not exclude its existing or historical non-cancelled reservations from the booked room count.

- **AC-05 — Authorization (FR-01, FR-03, FR-05, FR-06, FR-09, BR-08, NFR-01):** Verify permitted and forbidden actions for both roles through the UI and API, including fabricated requests.

  Verify that:

  - Both roles can log in and log out.
  - Both roles can view room types and rooms.
  - Both roles can view guest details and booking history.
  - Both roles can view authorized guest contact and identity information.
  - Both roles can view reservation lists, reservation details, calendars and booking costs.
  - Both roles can search available rooms.
  - Both roles can cancel eligible confirmed reservations.
  - Both roles can view read-only reservation event history.
  - Only Receptionists can register guests.
  - Only Receptionists can update guest information.
  - Only Receptionists can create or update guest identity information.
  - Only Receptionists can create and confirm reservations.
  - Only Receptionists can perform check-in and check-out.
  - Managers cannot modify guest personal, contact or identity information.
  - Managers cannot create reservations or perform check-in or check-out.
  - Only Managers can create and update room types and rooms.
  - Only Managers can manage room capacity, rates and active status.
  - Only Managers can access occupancy reports.
  - Receptionists cannot perform room administration operations.
  - Neither role can modify confirmed reservation details.
  - Neither role can delete reservation records.
  - Neither role can manually create, modify or delete reservation audit events.
  - Unauthenticated requests return HTTP 401.
  - Requests without the required role permission return HTTP 403.
  - Unauthorized operations do not modify stored data.
  - Unauthorized requests do not expose guest identity information.
  - Client-provided actor information cannot override the authenticated staff identity.

- **AC-06 — Core workflow (FR-02–FR-09, BR-08):** Demonstrate the complete hotel staff workflow, including:

  - Room type setup
  - Room setup
  - Guest registration with mandatory identity information
  - Guest information updates
  - Guest details and identity information views
  - Availability search and filtering
  - Registered guest selection
  - Room selection
  - Booking preview
  - Booking confirmation
  - Check-in
  - Check-out
  - Cancellation by Receptionist
  - Cancellation by Manager
  - Reservation lists
  - Reservation searching and filtering
  - Reservation details
  - Calendar views
  - Guest booking history
  - Reservation event history
  - Occupancy reporting

  Verify that guest management actions are displayed according to the authenticated staff role.

  Verify that reservation actions are displayed according to the current reservation status and authenticated staff role.

  Verify that both roles can access reservation event history and that the actor, previous status, new status and timestamp are correctly recorded for every successful reservation creation and status transition.

  Verify that updating guest information does not change existing reservation relationships, dates, prices, status or audit history.

- **AC-07 — Guest identity and information (FR-03, FR-05, FR-06, BR-08, NFR-01, NFR-02):**

  Verify that:

  - A Receptionist can register a guest using valid fictional NIC information.
  - A Receptionist can register a guest using valid fictional Passport information.
  - Guest registration requires full name, phone number, identity type and identity number.
  - Guest registration succeeds when optional email, nationality and address fields are omitted.
  - Guest registration rejects missing mandatory fields.
  - Guest registration rejects empty and whitespace-only mandatory values.
  - Guest registration rejects unsupported identity types.
  - Guest registration rejects identity numbers that fail the supported format validation rules.
  - Guest registration rejects invalid field lengths and data types.
  - Guest registration rejects invalid email addresses when provided.
  - Potential duplicate identity records are handled according to the defined duplicate-checking policy.
  - Guests can share phone numbers and email addresses without violating database uniqueness constraints.
  - A Receptionist can update valid guest personal, contact and identity information.
  - Guest updates cannot remove or invalidate mandatory information.
  - Managers cannot register guests or update guest identity information.
  - Both roles can view authorized guest details and identity information.
  - Reservation creation rejects nonexistent guests.
  - Reservation creation and confirmation require valid mandatory guest identity information.
  - Check-in and check-out reuse existing valid guest identity information.
  - Guest identity information does not need to be entered again during booking, check-in, check-out or cancellation.
  - Guest creation timestamps are generated automatically.
  - Guest last-updated timestamps are refreshed after successful updates.
  - Guest creation timestamps remain unchanged after updates.
  - Failed or unauthorized guest updates preserve the existing guest record.
  - Updating guest information preserves existing reservation relationships and reservation event history.
  - Identity numbers are masked in general list views where displayed.
  - General list API responses do not unnecessarily expose full identity numbers.
  - Guest identity information is not exposed through unauthorized API responses, application logs or error messages.
  - Existing fictional guest records are preserved during the guest identity migration.
  - All guest records satisfy mandatory identity constraints after migration.
  - Seed data and test fixtures contain fictional identity information only.

For mutation tests, verify both the response and database state before and after the operation.

Record test IDs, preconditions, inputs, expected and actual results, and pass/fail status.

Provide automated test commands, explain manual-only checks, report failed or unfinished tests, and map requirements to test cases.

## Design decisions and assumptions

- The system is designed exclusively for internal hotel staff.
- Receptionist and Manager are the only supported roles.
- Both roles have explicitly defined shared and role-specific permissions.
- Managers do not automatically inherit Receptionist permissions.
- Both Receptionists and Managers are explicitly authorized to cancel eligible confirmed reservations.
- Shared cancellation permission supports practical hotel front-desk operations, allowing Receptionists to process guest cancellation requests without requiring direct guest contact with a Manager.
- Both roles can view reservation event history to support operational transparency and staff coordination.
- Reservation event history is read-only and immutable.
- Cancellation is permitted only for confirmed reservations, regardless of the staff role.
- Guest identity information is mandatory to support guest identification and hotel front-desk operations.
- Full name, phone number, identity type and identity number are mandatory guest fields.
- NIC and Passport are the supported identity document types.
- Email address, nationality and address are optional guest fields.
- Guest identity information is stored in the guest record and reused throughout reservation and front-desk operations.
- Only Receptionists can register guests or update guest personal, contact and identity information.
- Managers have read-only access to guest information.
- Identity numbers are stored as text to preserve leading zeros and support alphanumeric document formats.
- Identity format validation is performed by the application without external identity verification services.
- Potential duplicate identity records are checked without assuming that passport numbers are globally unique across issuing countries.
- Global identity number uniqueness is not enforced because issuing country is not maintained as a separate mandatory field.
- Nationality must not be treated as a substitute for passport issuing country.
- Guest phone numbers and email addresses are not unique identifiers.
- Guest creation and last-updated timestamps are maintained automatically.
- Updating guest information does not create a new guest ID or modify existing reservation relationships.
- Guest details displayed in reservation history reflect the current linked guest record; separate historical identity snapshots are outside the current scope.
- Guest identity information is protected through authenticated access, role-based authorization and appropriate masking.
- Only fictional guest personal, contact and identity information is used in the prototype.
- A reservation represents one room and one primary guest.
- Room capacity is maintained as room metadata; guest-party size validation is outside the current scope.
- The system uses a single configured currency.
- Confirmed reservation details are immutable within the current scope.
- Inactive rooms cannot receive new reservations, but existing reservations and historical records are preserved.
- The booked room count represents scheduled room usage rather than actual physical occupancy.
- The database uses six relational tables containing 42 columns, including the updated ten-column guests table.
- Existing database records must be preserved through controlled schema migrations.
- The existing database does not need to be deleted or recreated to introduce mandatory guest identity information.
- Shared cancellation permission, shared reservation event history access and mandatory guest identity information are intentional prototype design decisions that extend the requirements and role allocation described in the SE-07 assessment brief.
- Additional reservation statuses, reservation editing, reservation deletion, payment processing, refunds and cancellation approval workflows are outside the current scope.
- Identity document images, document scanning, automated identity verification and external identity verification services are outside the current scope.

## References

- SE-07 Hospitality Room Reservation and Check-In, Candidate Task Brief, sections 2–10 and 12.
- [Role Permissions](permission-matrix.md)
- [Database Design](database-design.md)

The occupancy definition, cancellation eligibility, shared cancellation permission, shared audit history access, mandatory guest identity information, supported identity types, inactive-room restriction and detailed role allocations are prototype design decisions.

The remaining submission deliverables and setup instructions are maintained in the README and supporting documentation.