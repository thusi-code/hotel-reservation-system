# Hotel Reservation and Check-In System API

## 1. API Overview

The staff application exposes **27 explicit method/path pairs**. This source review counts each [Express registration](../backend/src/app.js) once, including the three report paths generated in a loop. Automatic HEAD/OPTIONS handling, browser downloads and query variants add no operations. Examples are independent, fictional and illustrative.

The [route handlers](../backend/src/routes) enforce access and validate requests with [shared validators](../backend/src/validation.js). [Services](../backend/src/services) query PostgreSQL. See the [requirements](requirements.md), [permissions](permission-matrix.md) and [database design](database-design.md) for project decisions.

## 2. Base URL and Content Types

The local default is `http://localhost:5000/api`. The server port is configurable through `PORT`. Paths below include `/api`. When using the [Axios client](../frontend/src/services/api.js), set `VITE_API_URL` to the base URL and append only the portion after `/api`.

Axios sends credentials and uses a 10-second timeout. The [authentication service](../frontend/src/services/auth.service.js) reads `data.user` from the response body. The [rooms service](../frontend/src/services/rooms.service.js) loads rooms and types in parallel, sends availability filters as query parameters and reads mutation messages. Inventory filtering and pagination in the Manager UI operate on complete collections.

Use `application/json` for request bodies. All documented responses are JSON, including report batches. No route streams a file. [Frontend services](../frontend/src/services) call the dashboard and calendar through the reservation service and fetch booking details and events separately. The report UI uses range reports. Health and standalone occupancy are registered independently of UI usage.

## 3. Authentication and Session Management

- Login sets an `access_token` cookie containing a signed JWT. Its lifetime is one hour. The cookie uses `HttpOnly`, `SameSite=Strict`, `Path=/api` and `Secure` in production. The response body does not contain the token.
- Protected requests verify the token, expiry and revocation status, then reload the staff account. The current database role determines permissions. A missing account or invalid staff role fails authentication.
- Credentialed CORS allows the configured frontend origin. **Every POST and PATCH requires an `Origin` header exactly matching `FRONTEND_ORIGIN`**, including login and logout. Missing or mismatched origins produce 403 when checked. Login and logout check origin first. Room, guest and reservation writes check authentication and role first, then origin.
- All listed paths except health set `Cache-Control: no-store`. The frontend clears user state on a 401 outside login. The [session service](../backend/src/services/auth.js) verifies HS256, subject, staff role, token ID and issue/expiry times. There is no refresh endpoint.

## 4. Role-Based Authorization

| Access designation | Requirements |
|---|---|
| Public | No session required |
| Staff | Valid session for `manager` or `receptionist` |
| Manager | Valid session with current database role `manager` |
| Receptionist | Valid session with current database role `receptionist` |

The [middleware](../backend/src/middleware/auth.js) checks explicit role lists. Managers cannot perform Receptionist-only operations. Both roles may cancel confirmed bookings. Only Managers may read reports. Revenue and reservation reports extend the occupancy operations explicitly listed in the permission matrix.

## 5. API Endpoint Summary

| Module | Request | Access | Purpose |
|---|---|---|---|
| Health | `GET /api/health` | Public | Liveness |
| Authentication | `POST /api/auth/login` | Public | Start session |
| Authentication | `GET /api/auth/me` | Staff | Current account |
| Authentication | `POST /api/auth/logout` | Staff | End session |
| Room types | `GET /api/room-types` | Staff | List types |
| Room types | `POST /api/room-types` | Manager | Create type |
| Room types | `PATCH /api/room-types/:id` | Manager | Edit type |
| Rooms | `GET /api/rooms` | Staff | List inventory |
| Rooms | `POST /api/rooms` | Manager | Create room |
| Rooms | `PATCH /api/rooms/:id` | Manager | Edit room |
| Availability | `GET /api/rooms/availability` | Staff | Find open rooms |
| Guests | `GET /api/guests` | Staff | Search guests |
| Guests | `GET /api/guests/:id` | Staff | Guest profile |
| Guests | `POST /api/guests` | Receptionist | Register guest |
| Guests | `PATCH /api/guests/:id` | Receptionist | Edit guest |
| Guests | `GET /api/guests/:id/reservations` | Staff | Booking history |
| Reservations | `GET /api/reservations` | Staff | Search bookings |
| Reservations | `GET /api/reservations/:id` | Staff | Booking details |
| Reservations | `GET /api/reservations/:id/events` | Staff | Audit history |
| Reservations | `POST /api/reservations` | Receptionist | Confirm booking |
| Reservations | `POST /api/reservations/:id/transition` | Staff | Cancel, or Receptionist check-in/out |
| Calendar | `GET /api/reservations/calendar` | Staff | Stays overlapping a window |
| Dashboard | `GET /api/dashboard` | Staff | Role-specific overview |
| Occupancy | `GET /api/occupancy` | Manager | Booked room count |
| Reports | `GET /api/reports/occupancy` | Manager | Room nights |
| Reports | `GET /api/reports/revenue` | Manager | Estimated revenue |
| Reports | `GET /api/reports/reservations` | Manager | Bookings by creation date |

## 6. Detailed API Endpoint Documentation

Use the method and path shown as the example request line unless a concrete URL follows. Add the session cookie for Staff, Manager and Receptionist requests and the origin from section 3 for every write. Only listed parameters apply. `:id` denotes the named resource's positive integer ID. GET and logout take no body. Unless specified, there is no query, paging or selectable sort. Auth, health, dashboard, type reads and inventory/reservation writes ignore unused query keys. Guest routes and filtered reads reject unsupported keys.

**Shared responses for every entry** include the 500 example in section 7 on unexpected failure, 401 for every protected operation and 403 for restricted roles or a failed write origin check. Operation-specific codes and example messages below use the same error envelope. Successful empty collections use `[]`.

### Health check — GET `/api/health`

Public. No parameters or body. Returns **200** when the handler responds. The server checks the database at startup, but this endpoint does not check live database connectivity.

```json
{
  "success": true,
  "message": "Hotel Reservation API is running"
}
```

### Authentication APIs

#### AUTH-01 — Staff login

**POST `/api/auth/login` · Public · Trusted origin required**

Authenticates a staff account and sets the session cookie. The JSON body is limited to 8 KiB. The password value below is a placeholder.

```json
{
  "username": "sample_manager",
  "password": "<redacted>"
}
```

| Required field | Validation |
|---|---|
| `username` | String, trimmed, nonblank, at most 50 characters, no NUL. Lookup uses the stored username without case folding. |
| `password` | Nonempty string of at most 72 UTF-8 bytes. Whitespace is preserved. The browser and server enforce the byte limit. New hashes, seed accounts and dummy comparisons use bcrypt cost 12. Existing hashes retain their original cost. |

**200 OK**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": 1,
      "full_name": "Hotel Manager",
      "username": "sample_manager",
      "role": "manager"
    }
  }
}
```

**Errors:** 400 for invalid fields or malformed or oversized JSON. Parser failures return `Validation failed` without field details. Missing fields produce the following response.

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "username": "Username is required",
    "password": "Password is required"
  }
}
```

Invalid credentials return 401 with `Invalid username or password`. The in-memory limiter allows 10 attempts per IP in 15 minutes and discounts successful requests after completion. Excess attempts return 429 with `Too many login attempts. Please try again later.`

#### AUTH-02 — Get the current user

**GET `/api/auth/me` · Staff**

Restores the signed-in user's profile. No parameters. Invalid sessions return the shared 401 response.

**200 OK**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "full_name": "Hotel Manager",
      "username": "sample_manager",
      "role": "manager"
    }
  }
}
```

#### AUTH-03 — Log out

**POST `/api/auth/logout` · Staff · Trusted origin required**

No parameters. Clears the cookie and revokes the current token ID until expiry. An invalid session returns 401 after the origin check. Revocations are held in memory, so they are lost on restart and are not shared across server instances.

**200 OK**

```json
{
  "success": true,
  "message": "Logout successful"
}
```

### Room Type APIs

**Room and room type writes**

- Send a nonempty JSON object containing only the listed writable fields. Unknown keys, arrays, empty bodies and malformed JSON return 400. The server generates `id`. The joined `room_type_name` is read-only.
- PATCH accepts any nonempty subset of the writable fields. Omitted fields retain their values. A supplied field follows the same validation as on creation. Only `description` accepts `null`.
- Path IDs and query IDs use decimal digits from `1` through `2147483647`, without signs, whitespace or leading zeros. Body IDs must be JSON integers.
- Room numbers and type names are trimmed before length checks and storage. The database enforces uniqueness separately for each field. The API does not fold case for uniqueness. Text fields reject NUL characters.



#### TYPE-01 — List room types

**GET `/api/room-types` · Staff**

Returns all types ordered by name. No filters or path parameters. Only shared errors apply.

**200 OK**

```json
{
  "success": true,
  "data": {
    "roomTypes": [
      {
        "id": 2,
        "name": "Deluxe",
        "description": "Includes a seating area."
      }
    ]
  }
}
```

#### TYPE-02 — Create a room type

**POST `/api/room-types` · Manager**

Creates a category for individual rooms. Capacity, pricing and active status belong to rooms.

| Field | Required | Validation |
|---|---|---|
| `name` | Yes | Unique, nonblank string of at most 50 characters |
| `description` | No | String or `null`. Omission stores `null`. The API preserves supplied whitespace. |

**Request body**

```json
{
  "name": "Deluxe",
  "description": "Includes a seating area."
}
```

**201 Created**

```json
{
  "success": true,
  "message": "Room type created successfully.",
  "data": {
    "roomType": {
      "id": 2,
      "name": "Deluxe",
      "description": "Includes a seating area."
    }
  }
}
```

**Errors:** 400 for invalid fields or body. Duplicate names return 409 with `Room type name already exists.`

#### TYPE-03 — Update a room type

**PATCH `/api/room-types/:id` · Manager**

Path `id` identifies the room type. Supply `name`, `description` or both using TYPE-02 validation. Rename a type to update its displayed name in subsequent joined room results. Send `null` to clear the description.

**Request body for `/api/room-types/2`**

```json
{
  "description": null
}
```

**200 OK**

```json
{
  "success": true,
  "message": "Room type updated successfully.",
  "data": {
    "roomType": {
      "id": 2,
      "name": "Deluxe",
      "description": null
    }
  }
}
```

**Errors:** 400 for an invalid ID or body, 404 with `Room type not found.` and 409 for a duplicate name.

### Room APIs

#### ROOM-01 — List and filter rooms

**GET `/api/rooms` · Staff**

Returns active and inactive rooms ordered by room number as text. Each record includes the name of its linked room type. The PostgreSQL decimal rate is returned as a JSON string.

| Optional query parameter | Behavior |
|---|---|
| `search` | Up to 255 Unicode code points before trimming. Case-insensitive literal substring of the room number. Empty text matches all. NUL is rejected. |
| `room_type_id` | Positive ID matching the room's type. An unknown valid ID returns an empty list. |
| `is_active` | Exact lowercase `true` or `false`. Omit to include both statuses. |

Filters are combined. For example, `GET /api/rooms?search=20&room_type_id=2&is_active=true` can return the following result.

**200 OK**

```json
{
  "success": true,
  "data": {
    "rooms": [
      {
        "id": 8,
        "room_number": "208",
        "room_type_id": 2,
        "room_type_name": "Deluxe",
        "capacity": 2,
        "nightly_rate": "125.00",
        "is_active": true
      }
    ]
  }
}
```

**Errors:** 400 for invalid, repeated or unsupported query parameters, including server-side pagination parameters. For example, `Unsupported query parameter.`

#### ROOM-02 — Create a room

**POST `/api/rooms` · Manager**

Creates one room linked to an existing room type.

| Field | Required | Validation |
|---|---|---|
| `room_number` | Yes | Unique, nonblank string of at most 10 characters |
| `room_type_id` | Yes | JSON integer from 1 to 2147483647 referencing an existing type |
| `capacity` | Yes | JSON integer from 1 to 2147483647 |
| `nightly_rate` | Yes | JSON number or decimal string. Its string representation must have 1–8 whole digits and optionally a decimal point followed by 1–2 digits. Range 0.01–99999999.99, compatible with `NUMERIC(10,2)`. |
| `is_active` | No | JSON boolean, defaults to `true`. Quoted booleans are invalid in a body. |

**Request body**

```json
{
  "room_number": "208",
  "room_type_id": 2,
  "capacity": 2,
  "nightly_rate": "125.00"
}
```

**201 Created**

```json
{
  "success": true,
  "message": "Room created successfully.",
  "data": {
    "room": {
      "id": 8,
      "room_number": "208",
      "room_type_id": 2,
      "room_type_name": "Deluxe",
      "capacity": 2,
      "nightly_rate": "125.00",
      "is_active": true
    }
  }
}
```

**Errors:** 400 for invalid input, including `Room type does not exist.` for a missing reference. A duplicate number returns 409.

```json
{
  "success": false,
  "message": "Room number already exists."
}
```

#### ROOM-03 — Update room details, rate or active status

**PATCH `/api/rooms/:id` · Manager**

Path `id` identifies the room. Supply one or more ROOM-02 fields. Use `is_active: false` to deactivate or `is_active: true` to reactivate. The room remains in the inventory either way.

**Request body for `/api/rooms/8`**

```json
{
  "nightly_rate": "135.00",
  "is_active": false
}
```

**200 OK**

```json
{
  "success": true,
  "message": "Room updated successfully.",
  "data": {
    "room": {
      "id": 8,
      "room_number": "208",
      "room_type_id": 2,
      "room_type_name": "Deluxe",
      "capacity": 2,
      "nightly_rate": "135.00",
      "is_active": false
    }
  }
}
```

**Errors:** 400 for invalid ID, body or type reference, 404 with `Room not found.` and 409 for a duplicate room number.

**Reservation impact:** The update modifies only the room and acquires a PostgreSQL row lock. Deactivation excludes the room from subsequent availability searches without cancelling or editing existing reservations. Rate changes leave saved reservation rates and totals intact because totals use the reservation's own snapshot.

### Room Availability API

#### AVAIL-01 — Find available rooms

**GET `/api/rooms/availability` · Staff**

Returns matching active rooms ordered by room number. This read does not hold a room, create a reservation or guarantee availability at a later time.

| Query parameter | Required | Validation |
|---|---|---|
| `arrival` | Yes | Real calendar date in exact `YYYY-MM-DD` format, year 0001–9999 |
| `departure` | Yes | Same format, strictly later than arrival |
| `room_type_id` | No | Positive ID. An unknown valid ID yields no matches. |

Dates are validated using UTC calendar values before the availability query. The API compares date-only values and rejects arrivals before today in `Asia/Colombo` with 400 `Arrival date cannot be earlier than today.`

**Example request** — `GET /api/rooms/availability?arrival=2027-01-12&departure=2027-01-14&room_type_id=2`

**200 OK**

```json
{
  "success": true,
  "data": {
    "rooms": [
      {
        "id": 8,
        "room_number": "208",
        "room_type_id": 2,
        "room_type_name": "Deluxe",
        "capacity": 2,
        "nightly_rate": "125.00",
        "is_active": true
      }
    ]
  }
}
```

**200 OK with no matches**

```json
{
  "success": true,
  "data": {
    "rooms": []
  }
}
```

**Overlap rules**

- A stay includes arrival and excludes departure, written `[arrival, departure)`.
- A reservation for the same room conflicts when its arrival is **before** the requested departure and its departure is **after** the requested arrival.
- `confirmed`, `checked_in` and `checked_out` reservations block overlaps. `cancelled` reservations do not.
- A January 10–12 stay conflicts with January 11–13. A January 12–14 stay can follow it immediately if the room is active and has no other conflict.

**Errors:** 400 for missing or invalid dates, zero-night or reversed stays, an invalid type ID, repeated parameters or unsupported keys. Missing or malformed dates return `Enter valid arrival and departure dates in YYYY-MM-DD format.` Equal or reversed dates return the following response.

```json
{
  "success": false,
  "message": "Departure date must be later than the arrival date."
}
```

### Guests

All five operations require the staff session cookie. POST and PATCH also require the trusted Origin and JSON content type described in sections 2–3. Authorization uses the current staff role from PostgreSQL. There is no guest deletion operation.

| Method and path | Access | Success |
|---|---|---|
| GET `/api/guests` | Staff | 200 |
| GET `/api/guests/:id` | Staff | 200 |
| POST `/api/guests` | Receptionist | 201 |
| PATCH `/api/guests/:id` | Receptionist | 200 |
| GET `/api/guests/:id/reservations` | Staff | 200 |

Use decimal path IDs from 1 through 2147483647 without signs or leading zeros. Only the list accepts query parameters. All examples are fictional and independent.

#### List and search

`GET /api/guests?search=demo`

Optional `search` is a single trimmed string of up to 255 characters. Empty or absent returns all guests. Matching uses literal substrings of full name, nationality or email (case-insensitive), stored phone text or document number (uppercase comparison ignoring whitespace and hyphens). Results are newest registration first, then highest ID. The API returns the full array. No matches returns an empty array.

```json
{
  "success": true,
  "data": {
    "guests": [
      {
        "id": 9,
        "full_name": "Demo Guest",
        "phone": "+1 202 555 0100",
        "email": null,
        "identity_type": "passport",
        "identity_number": "****0009",
        "nationality": null,
        "created_at": "2026-12-02T09:00:00.000Z"
      }
    ]
  }
}
```

#### Guest details

Returns the full document number and address to either staff role. The example uses a synthetic passport. `bookingEligible` checks mandatory fields only. Receptionist detail responses also include `data.guest.version`, an opaque string derived from PostgreSQL `xmin`.

`GET /api/guests/9`

```json
{
  "success": true,
  "data": {
    "guest": {
      "id": 9,
      "full_name": "Demo Guest",
      "phone": "+1 202 555 0100",
      "email": null,
      "identity_type": "passport",
      "identity_number": "DEMO-0009",
      "nationality": null,
      "address": null,
      "updated_at": "2026-12-02T09:00:00.000Z",
      "created_at": "2026-12-02T09:00:00.000Z"
    },
    "bookingEligible": true
  }
}
```

#### Writable fields

Send a nonempty object containing only these keys. Strings are trimmed and reject NUL. Shared phone numbers and emails are allowed. PostgreSQL generates the ID and registration time.

| Field | POST | Validation |
|---|---|---|
| `full_name` | Required | Nonblank Unicode text, up to 100 characters |
| `phone` | Required | Up to 20 characters with at least one digit, optional leading plus, spaces, parentheses, dots and hyphens |
| `email` | Optional | Up to 255 characters with a local part, one @ and a dotted domain, without whitespace. Null or blank clears it. Omitted on creation defaults to null. |
| `identity_type` | Required | Lowercased to `nic` or `passport` |
| `identity_number` | Required | Uppercased, 1–50 characters. NIC requires nine digits plus V or X, or twelve digits. Passport accepts Unicode letters and numbers in groups separated by single spaces or hyphens. |
| `nationality` | Optional | Up to 100 characters |
| `address` | Optional | Up to 500 Unicode code points after trimming for new or changed values. Unchanged longer addresses are preserved. |

Optional fields accept null or blank as null. List, history and write responses mask the document as `****` plus its last four characters if longer than four. Only detail reads show full values. See section 8 for duplicate handling.

#### Register

`POST /api/guests`

```json
{
  "full_name": "Demo Guest",
  "phone": "+1 202 555 0100",
  "identity_type": "passport",
  "identity_number": "DEMO-0009"
}
```

**201**

```json
{
  "success": true,
  "message": "Guest registered successfully.",
  "data": {
    "guest": {
      "id": 9,
      "full_name": "Demo Guest",
      "phone": "+1 202 555 0100",
      "email": null,
      "identity_type": "passport",
      "identity_number": "****0009",
      "nationality": null,
      "updated_at": "2026-12-02T09:00:00.000Z",
      "created_at": "2026-12-02T09:00:00.000Z"
    }
  }
}
```

#### Update

`PATCH /api/guests/9`

Supply any nonempty subset of writable fields. Omitted fields retain their values. Changes affect only the guest row.

```json
{
  "email": "demo@example.invalid"
}
```

**200**

```json
{
  "success": true,
  "message": "Guest updated successfully.",
  "data": {
    "guest": {
      "id": 9,
      "full_name": "Demo Guest",
      "phone": "+1 202 555 0100",
      "email": "demo@example.invalid",
      "identity_type": "passport",
      "identity_number": "****0009",
      "nationality": null,
      "updated_at": "2026-12-02T09:00:00.000Z",
      "created_at": "2026-12-02T09:00:00.000Z"
    }
  }
}
```

#### Booking history

`GET /api/guests/9/reservations`

Returns a masked guest summary and all stays, including inactive rooms and cancellations. Sort order is descending arrival date then descending reservation ID. Status is one of `confirmed`, `checked_in`, `checked_out` or `cancelled`. Room numbers and type names come from the current room records. Dates are calendar dates. Nights, rate snapshot and total are stored reservation values. Decimal amounts are JSON strings. Existing guests without bookings receive **200** with `reservations: []`.

```json
{
  "success": true,
  "data": {
    "guest": {
      "id": 9,
      "full_name": "Demo Guest",
      "phone": "+1 202 555 0100",
      "email": null,
      "identity_type": "passport",
      "identity_number": "****0009",
      "nationality": null,
      "created_at": "2026-12-02T09:00:00.000Z"
    },
    "reservations": [
      {
        "booking_reference": "BK-1234567890ABCDEF1234",
        "room_number": "104",
        "room_type_name": "Deluxe",
        "arrival_date": "2027-01-10",
        "departure_date": "2027-01-12",
        "total_nights": 2,
        "nightly_rate_snapshot": "110.00",
        "total_amount": "220.00",
        "status": "cancelled"
      }
    ]
  }
}
```

#### Guest errors

| HTTP | Example response | Cause |
|---|---|---|
| 400 | `{"success":false,"message":"Invalid guest ID."}` | Invalid ID. Invalid fields, JSON or query parameters also return 400 with a validation message. |
| 401 | `{"success":false,"message":"Authentication required"}` | Missing or expired session |
| 403 | `{"success":false,"message":"Forbidden"}` | Manager write or untrusted write origin |
| 404 | `{"success":false,"message":"Guest not found."}` | Valid missing ID on details, history or update |
| 500 | `{"success":false,"message":"Internal server error"}` | Unexpected server failure |
| 409 | `{"success":false,"message":"Guest details changed. Reopen the guest and try again."}` | Concurrent change during PATCH. Both writes can also warn about duplicate documents. |

### Reservations and calendar

All reservation IDs use the path ID rules above. Invalid IDs return 400 `Invalid reservation ID.` Missing bookings on detail, events or transition return 404 `Reservation not found.` Filters accept one string per key. Unknown or repeated keys fail validation.

| Optional parameter | Meaning |
|---|---|
| `search` | Up to 255 JS string units without NUL. Trimmed, literal case-insensitive substring of booking reference, guest name or room number. Blank disables search. |
| `status` | One of `confirmed`, `checked_in`, `checked_out`, `cancelled`. Omit for all. |
| `room_type_id` | Positive ID of the current room type. Unknown IDs match no bookings on list/calendar. |
| `sort` | `created_at` (default), `booking_reference`, `full_name`, `room_number`, `room_type_name`, `arrival_date`, `departure_date`, `total_nights`, `total_amount` or `status` |
| `direction` | `desc` (default) or `asc`. Ties use descending reservation ID. |
| `page`, `page_size` | Positive decimal IDs, default 1 and 10 respectively. Maximum size 100. |

#### GET `/api/reservations` · Staff

All table filters apply together. Optional `arrival_date` and `departure_date` are independent exact calendar dates, with no range ordering check. `total` counts filtered rows before paging. `summary` covers all bookings. Three concurrent queries can observe different commits. List rows omit contact and identity fields.

`GET /api/reservations?status=confirmed&sort=arrival_date&direction=asc&page=1&page_size=10` → 200

```json
{"success":true,"data":{
  "reservations":[{"id":42,"booking_reference":"BK-1234567890ABCDEF1234","status":"confirmed","full_name":"Demo Guest","room_number":"208","arrival_date":"2027-01-10","departure_date":"2027-01-12","guest_id":9,"room_id":8,"created_at":"2027-01-05T09:00:00.000Z","total_nights":2,"nightly_rate_snapshot":"125.00","total_amount":"250.00","room_type_id":2,"room_type_name":"Deluxe","bookingEligible":true}],
  "total":1,"summary":{"total":2,"confirmed":1,"checked_in":0,"checked_out":0,"cancelled":1}
}}
```

400 `Invalid reservation filter or pagination parameter.`

#### GET `/api/reservations/calendar` · Staff

Requires valid `arrival_date < departure_date`. Only `search`, `status` and `room_type_id` are optional. Returns all stays overlapping the half-open window, including cancellations unless filtered, ordered by arrival then ID ascending. Historical dates are allowed.

`GET /api/reservations/calendar?arrival_date=2027-01-11&departure_date=2027-01-15` → 200

```json
{"success":true,"data":{"reservations":[{"id":42,"booking_reference":"BK-1234567890ABCDEF1234","status":"confirmed","full_name":"Demo Guest","room_number":"208","arrival_date":"2027-01-10","departure_date":"2027-01-12"}]}}
```

400 `Invalid calendar range or reservation filter.`

#### GET `/api/reservations/:id` · Staff

Fetches one booking with current room capacity and full guest information. Treat this response as sensitive. ID errors apply.

`GET /api/reservations/42` → 200

```json
{"success":true,"data":{"reservation":{
  "id":42,"booking_reference":"BK-1234567890ABCDEF1234","status":"confirmed",
  "full_name":"Demo Guest","room_number":"208","arrival_date":"2027-01-10","departure_date":"2027-01-12",
  "guest_id":9,"room_id":8,"created_at":"2027-01-05T09:00:00.000Z","total_nights":2,
  "nightly_rate_snapshot":"125.00","total_amount":"250.00","room_type_id":2,"room_type_name":"Deluxe",
  "capacity":2,"phone":"+1 202 555 0100","email":null,"identity_type":"passport",
  "identity_number":"DEMO-0009","nationality":null,"address":null,"bookingEligible":true
}}}
```

#### GET `/api/reservations/:id/events` · Staff

Read-only history in increasing event ID order. An existing booking with no events returns an empty array. ID errors apply.

`GET /api/reservations/42/events` → 200

```json
{"success":true,"data":{"events":[{"id":61,"actor_id":3,"from_status":null,"to_status":"confirmed","occurred_at":"2027-01-05T09:00:00.000Z","actor_name":"Demo Clerk"}]}}
```

#### POST `/api/reservations` · Receptionist

Confirms immediately. Send exactly four fields. `guest_id` and `room_id` are positive JSON integers referencing an eligible guest and an available active room. `arrival_date` and `departure_date` follow the availability rules. No client price, actor, reference or status is accepted.

```json
{"guest_id":9,"room_id":8,"arrival_date":"2027-01-10","departure_date":"2027-01-12"}
```

201 Created

```json
{"success":true,"data":{"reservation":{"id":42,"booking_reference":"BK-1234567890ABCDEF1234","status":"confirmed","nightly_rate_snapshot":"125.00","total_nights":2,"total_amount":"250.00"}}}
```

400 `Provide a valid guest, room and stay dates.`, date or eligibility errors, or `The stay exceeds the supported booking amount.` Missing references return 404 `Guest not found.` or `Room not found.` An inactive room, overlap or exclusion conflict returns 409 `Room no longer available. Select another room.`

#### POST `/api/reservations/:id/transition` · Staff, subject to target

`POST /api/reservations/42/transition` with exactly one JSON key, `{"status":"checked_in"}`, during the stay → 200

```json
{"success":true,"data":{"reservation":{"id":42,"booking_reference":"BK-1234567890ABCDEF1234","status":"checked_in"}}}
```

| Current | Target string | Access and conditions |
|---|---|---|
| `confirmed` | `checked_in` | Receptionist, eligible guest, arrival ≤ hotel today < departure |
| `checked_in` | `checked_out` | Receptionist, eligible guest. No departure-day restriction. |
| `confirmed` | `cancelled` | Either role. No date cutoff or renewed identity check. |

ID errors apply. Invalid body or target returns 400 `Provide a valid target status.` A Manager requesting check-in/out receives 403 `Only receptionists can check guests in or out.` Guest rechecks can return 404 `Guest not found.` or 400 `Update the guest profile with valid contact and identity information first.` Wrong current state returns 409 `This action is unavailable for the current reservation status.` Date failures return 409 `Check-in is not available before the reservation arrival date.` or `The reservation stay period has ended. Check-in is no longer available.`

### GET `/api/dashboard` · Staff

No inputs. Returns today's hotel date and role-specific data. Shared errors only. Example Manager response, 200.

```json
{"success":true,"data":{
  "today":"2027-01-07","rooms":{"types":1,"total":2,"active":2,"inactive":0},
  "reservations":{"total":0,"confirmed":0,"checked_in":0,"checked_out":0,"cancelled":0,"upcoming":0,"guests":0,"arrivals":0,"departures":0},
  "upcoming":[],"activity":[],"scheduled":[],
  "trend":[{"day":"2027-01-01","booked":0},{"day":"2027-01-02","booked":0},{"day":"2027-01-03","booked":0},{"day":"2027-01-04","booked":0},{"day":"2027-01-05","booked":0},{"day":"2027-01-06","booked":0},{"day":"2027-01-07","booked":0}]
}}
```

- Status totals span all dates. `guests` counts distinct checked-in guests. Arrivals and departures exclude cancellations. `scheduled` contains today's arrivals or departures in calendar format ordered by room number then ID.
- `upcoming` lists at most five future confirmed arrivals by arrival then ID, using calendar fields except departure. `activity` contains the five latest events by timestamp then ID descending, with `id`, `booking_reference`, `room_number`, `to_status`, `occurred_at` and `actor_name`.
- Managers receive seven daily booked counts ending today. Receptionists receive `schedule` (seven chronological objects such as `{"day":"2027-01-07","arrivals":0,"departures":0}` excluding cancellations) and `available` (active available room count for tonight) in place of `trend`. Their scheduled rows add `bookingEligible`. Dashboard queries run concurrently.

### GET `/api/occupancy` · Manager

Exactly one query key, `date`, is required. Accepts any valid calendar date. Returns the distinct booked room count defined in section 8.

`GET /api/occupancy?date=2027-01-10` → 200

```json
{"success":true,"data":{"date":"2027-01-10","booked_room_count":1}}
```

400 `Provide a valid occupancy date.`

### Reports and exports

Each Manager report requires `start` and `end` as inclusive calendar dates, ordered and spanning 1–366 days. Optional `room_type_id` is a positive decimal ID. Invalid ranges, repeated keys, unsupported or invalid filters return 400 `Use valid report filters and a range of up to 366 days.` A valid but missing type returns 400 `Unknown room type.` These errors apply to all three examples and CSV batches.

Each [report query](../backend/src/services/reports.js) uses one PostgreSQL statement. `filters` echoes the effective selection, with a supplied type ID as a string or null when absent. `room_type` is the selected name or null. Missing `records` and `breakdown` become empty arrays. Trends are chronological and type breakdowns alphabetical.

#### GET `/api/reports/occupancy` · Manager

Range filters only. `rooms` counts current inventory including inactive rooms. `booked` sums daily distinct booked rooms, `unbooked` is remaining room nights and `rate` is booked room nights as a percentage of inventory × days, rounded to two decimals or zero when capacity is zero. Breakdown counts distinct room/date pairs. Only single-day queries include stay records ordered by room number.

`GET /api/reports/occupancy?start=2027-01-10&end=2027-01-10&room_type_id=2` → 200

```json
{"success":true,"data":{
  "filters":{"start":"2027-01-10","end":"2027-01-10","room_type_id":"2"},"room_type":"Deluxe",
  "summary":{"rooms":2,"booked":1,"unbooked":1,"rate":50},
  "breakdown":[{"name":"Deluxe","booked":1}],
  "trend":[{"day":"2027-01-10","rooms":2,"booked":1,"unbooked":1,"rate":50}],
  "records":[{"booking_reference":"BK-1234567890ABCDEF1234","room_number":"208","room_type_name":"Deluxe","full_name":"Demo Guest","arrival_date":"2027-01-10","departure_date":"2027-01-12","status":"confirmed"}]
}}
```

#### GET `/api/reports/revenue` · Manager

Range filters only. Multiply nights inside the range by each snapshot rate. Cancelled amounts appear separately and contribute neither nights nor estimated revenue. Average is estimated revenue per included night, zero for no nights. Buckets are Daily through 31 days, Weekly for 32–120 and Monthly thereafter, clipped at range boundaries.

`GET /api/reports/revenue?start=2027-01-10&end=2027-01-10` → 200

```json
{"success":true,"data":{
  "filters":{"start":"2027-01-10","end":"2027-01-10","room_type_id":null},"room_type":null,
  "summary":{"overall":1,"name":null,"nights":1,"confirmed":"125.00","checked_in":"0","checked_out":"0","estimated":"125.00","cancelled":"0","average":"125.00"},
  "breakdown":[{"overall":0,"name":"Deluxe","nights":1,"confirmed":"125.00","checked_in":"0","checked_out":"0","estimated":"125.00","cancelled":"0","average":"125.00"}],
  "trend":[{"day":"2027-01-10","estimated":"125.00"}],"interval_label":"Daily","records":[]
}}
```

#### GET `/api/reports/reservations` · Manager

Selects bookings **created** within the range in Asia/Colombo. Accepts all optional parameters in the reservation filter table, plus `nightly_rate_snapshot` as a sort key and optional `batch=csv`. Search and status narrow `total` and `records`. Summary, daily trend and revision cover the entire date/type selection. Summary `rate` is the cancellation percentage rounded to two decimals, zero for an empty selection. Revision is an opaque aggregate string or null for no bookings.

`GET /api/reports/reservations?start=2027-01-05&end=2027-01-05&status=confirmed` → 200

```json
{"success":true,"data":{
  "filters":{"start":"2027-01-05","end":"2027-01-05","room_type_id":null,"status":"confirmed","sort":"created_at","direction":"desc","page":1,"page_size":10},
  "room_type":null,"total":1,"revision":"578213490361","breakdown":[],
  "records":[{"id":42,"booking_reference":"BK-1234567890ABCDEF1234","full_name":"Demo Guest","room_number":"208","room_type_name":"Deluxe","arrival_date":"2027-01-10","departure_date":"2027-01-12","total_nights":2,"nightly_rate_snapshot":"125.00","total_amount":"250.00","status":"confirmed","created_at":"2027-01-05T09:00:00+00:00","created_date":"2027-01-05"}],
  "trend":[{"day":"2027-01-05","total":1,"cancelled":0}],
  "summary":{"total":1,"confirmed":1,"checked_in":0,"checked_out":0,"cancelled":0,"rate":0}
}}
```

**Download behavior.** `GET /api/reports/reservations?start=2027-01-05&end=2027-01-05&batch=csv&page=1` returns 200 JSON with the same structure excluding `summary` and `trend`. Effective page size is 1,000 even if a valid smaller size is supplied. Omit `page_size` or respect its ordinary validation limit. `batch` is absent from returned filters.

The [browser exporter](../frontend/src/pages/reports/reportExport.js) reuses complete results or fetches batches, checks counts and revision for changes, and creates a UTF-8 BOM CSV Blob (`text/csv;charset=utf-8`, `.csv`). Occupancy and estimated revenue use local PDF generation (`.pdf`). No HTTP attachment, PDF or CSV endpoint exists.

## 7. HTTP Status Codes and Error Handling

Successful reads, login, logout, updates and transitions return 200. Resource creation returns 201. A quoted error message in section 6 supplies the exact `message` in this shared format.

| HTTP | Example JSON | Meaning |
|---|---|---|
| 400 | `{"success":false,"message":"Validation failed"}` | Invalid input or JSON parser failure, including an oversized parsed body |
| 401 | `{"success":false,"message":"Authentication required"}` | Missing or invalid session. Login uses a separate credentials message. |
| 403 | `{"success":false,"message":"Forbidden"}` | Insufficient role or untrusted write origin |
| 404 | `{"success":false,"message":"Reservation not found."}` | Valid ID with no matching record |
| 409 | `{"success":false,"message":"Room no longer available. Select another room."}` | Conflict with inventory, uniqueness, guest data or current state |
| 429 | `{"success":false,"message":"Too many login attempts. Please try again later."}` | Login limiter |
| 500 | `{"success":false,"message":"Internal server error"}` | Unexpected failure before headers are sent |

Login and guest validation can add field errors, e.g. `{"success":false,"message":"Validation failed","errors":{"identity_type":"Select NIC or Passport."}}`. Parser errors omit field details. Unmatched requests reaching the `/api` fallback return HTTP 404 with `{"success":false,"message":"API route not found."}`. Earlier authentication or validation middleware can reject a request first. If headers have already been sent the error handler ends the response.

## 8. Validation and Business Rules

- **Dates and availability.** Calendar dates must round-trip as `YYYY-MM-DD`, years 0001–9999. Availability and creation reject past arrivals using Asia/Colombo. The half-open overlap rule in AVAIL-01 also governs confirmation. A cancelled stay releases dates subject to active status and other bookings. Early checkout leaves the original interval in place.
- **Guest protection.** Both staff roles can read full documents on guest and reservation detail only. Never log them or use real identities in examples. Search can match normalized documents even though results are masked. Guest PATCH merges and validates the stored row and checks `xmin` again at write time. Send the detail version in `X-Guest-Version` on PATCH and any confirmation retry. A mismatch returns HTTP 409 with `Guest details changed. Reopen the guest and try again.` Clients omitting the header retain protection only against changes during the request.
- **Duplicate warning.** A transaction-scoped advisory lock serializes writes by identity type and normalized document number. A separate lookup after locking sees the preceding commit and excludes the edited guest. The check and save share one transaction. No global uniqueness constraint applies. A match returns 409 `{"success":false,"code":"POSSIBLE_DUPLICATE_IDENTITY","message":"Another guest has matching document details. Review before saving."}`. After review, repeat with `X-Confirm-Duplicate-Identity: true`.
- **Concurrent confirmation.** The [reservation service](../backend/src/services/reservations.js) validates the guest under `FOR SHARE`, locks the room `FOR UPDATE`, rechecks active status and conflicting stays, then revalidates dates after waiting. A concurrent room update conflicts with this lock. The [GiST exclusion constraint](../database/migrations/001_initial_schema.sql) prevents two overlapping non-cancelled bookings for one room from committing. SQLSTATE `23P01` maps to 409.
- **Pricing.** The [UI preview](../frontend/src/pages/reservations/NewReservation.jsx) estimates cost locally. Confirmation generates a `BK-` reference with 20 uppercase hexadecimal characters and snapshots the locked room rate. PostgreSQL generates `total_nights = departure_date - arrival_date` and `total_amount = total_nights × nightly_rate_snapshot` using date and numeric arithmetic. Later rate changes preserve booked prices. Numeric overflow (`22003`) maps to 400.
- **Lifecycle and audit.** Transitions lock the reservation before checking its current status. Checked-out and cancelled states are terminal. No booking edit/delete or manual event writes exist. Creation and each transition run in a transaction with one event containing the authenticated actor ID, previous status (null at creation), resulting status and database timestamp. Failure rolls back both changes and releases the client. Permission failures precede mutation. Room and guest saves use individual SQL writes.
- **Booked room count.** Count distinct room IDs with `arrival_date <= date < departure_date` and status other than `cancelled`. Future confirmed, checked-in and checked-out stays count on covered dates even for inactive rooms. This measures scheduled use. Two adjacent stays in one room count once on the changeover date, for the incoming stay only.

## 9. Assessment API Compliance Matrix

This matrix compares the recorded SE-07 contracts with the implemented routes and [finalized requirements](requirements.md). The original brief is not bundled with this repository. Exact Match refers to the listed method, normalized path, named inputs and capability. Express `:id` represents `{id}`. Access extensions are identified separately. No runtime acceptance or concurrency tests were performed for this review.

| Required contract | Implemented route | Inputs and roles | Status | Business rules and differences |
|---|---|---|---|---|
| `GET /rooms/availability?arrival=&departure=` | `GET /api/rooms/availability` | Staff. Required query `arrival`, `departure`, optional `room_type_id` | Exact Match | Active rooms, valid positive stays, non-cancelled overlaps excluded, adjacent dates allowed. Past arrivals rejected. |
| `POST /reservations` | `POST /api/reservations` | Receptionist. Body `guest_id`, `room_id`, `arrival_date`, `departure_date` | Exact Match | Recheck, lock, snapshot, generated costs and atomic confirmation/event. Valid guest identity and arrival today or later required. |
| `POST /reservations/{id}/transition` | `POST /api/reservations/:id/transition` | Reservation ID and body `status`. Receptionist check-in/out, both roles cancel | Exact Match | Enforces order, records actor/time and rejects cancellation after check-in. Adds Receptionist cancellation and stay-window check-in. |
| `GET /occupancy?date=` | `GET /api/occupancy` | Manager. Required query `date` | Exact Match | Distinct booked rooms, departure excluded, future confirmed stays included. |
| `GET /guests/{id}/reservations` | `GET /api/guests/:id/reservations` | Staff. Guest ID only | Exact Match | Full booking history including cancellations, masked guest summary. |

**Review findings.** No required route is missing. The [permission matrix](permission-matrix.md) explicitly permits both Managers and Receptionists to cancel confirmed reservations. Mandatory identity and shared audit access are documented project extensions. For the [January boundary demonstration](../README.md#booking-boundaries), use the rolling example once the fixed dates are past. Earlier arrivals fail validation before overlap is evaluated.
