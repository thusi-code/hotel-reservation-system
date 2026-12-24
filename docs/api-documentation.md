# Hotel Reservation and Check-In System API

## 1. API Overview

The Express application registers **16 endpoints**. This reference describes the source code. Examples use fictional values and illustrate response shapes. They are not captured responses.

| Module | Registered operations | Count |
|---|---|---:|
| Health | Service status | 1 |
| Authentication | Login, current user, logout | 3 |
| Room types | List, create, update | 3 |
| Rooms | List, create, update | 3 |
| Availability | Search by stay dates and optional room type | 1 |
| Guests | List, search within list, details, create, update and booking history | 5 |

### Health check — GET `/api/health`

Public. No parameters or body. Returns **200** when the handler responds. The server checks the database at startup, but this endpoint does not check live database connectivity.

```json
{
  "success": true,
  "message": "Hotel Reservation API is running"
}
```

### Requirements coverage

Compared with the [requirements](requirements.md), [permission matrix](permission-matrix.md) and [database design](database-design.md):

- **Implemented:** Staff sessions (FR-01), room and type administration (FR-02), guests (FR-03) and availability search (FR-04). The registered room operations match the role matrix. There are no room or type deletion routes.
- **Missing from the API:** Booking preview and confirmation (FR-05), check-in, check-out and cancellation (FR-06), reservation lists, filters and calendar (FR-07), booked room counts (FR-08) and reservation event history (FR-09).
- **Limits of coverage:** The schema defines reservation constraints and generated totals. No registered booking workflow performs the confirmation-time availability check, rate snapshot, atomic booking and event creation, or lifecycle transitions. Concurrent confirmation behavior cannot be verified from the room routes. The health check is public despite the general endpoint protection language in NFR-01.

Source references include [route registration](../backend/src/app.js), [auth routes](../backend/src/routes/auth.js), [guest routes](../backend/src/routes/guests.js), [guest service](../backend/src/services/guests.js), [room routes](../backend/src/routes/rooms.js), [auth middleware](../backend/src/middleware/auth.js), [session service](../backend/src/services/auth.js), [room service](../backend/src/services/rooms.js) and the [schema migration](../database/migrations/001_initial_schema.sql).

## 2. Base URL

The local default is `http://localhost:5000/api`. The server port is configurable through `PORT`. Paths below include `/api`. When using the [Axios client](../frontend/src/services/api.js), set `VITE_API_URL` to the base URL and append only the portion after `/api`.

Axios sends credentials and uses a 10-second timeout. The [authentication service](../frontend/src/services/auth.service.js) reads `data.user` from the response body. The [rooms service](../frontend/src/services/rooms.service.js) loads rooms and types in parallel, sends availability filters as query parameters and reads mutation messages. Inventory filtering and pagination in the Manager UI operate on complete collections.

## 3. Authentication and Authorization

| Access designation | Requirements |
|---|---|
| Public | No session required |
| Staff | Valid session for `manager` or `receptionist` |
| Manager | Valid session with current database role `manager` |
| Receptionist | Valid session with current database role `receptionist` |

- Login sets an `access_token` cookie containing a signed JWT. Its lifetime is one hour. The cookie uses `HttpOnly`, `SameSite=Strict`, `Path=/api` and `Secure` in production. The response body does not contain the token.
- Protected requests verify the token, expiry and revocation status, then reload the staff account. The current database role determines permissions. A missing account or invalid staff role fails authentication.
- Credentialed CORS allows the configured frontend origin. **Every POST and PATCH requires an `Origin` header exactly matching `FRONTEND_ORIGIN`**, including login and logout. Missing or mismatched origins produce 403 when checked. Login and logout check origin first. Room and guest writes check authentication and role first, then origin.
- Authentication, room and guest endpoints set `Cache-Control: no-store`. The frontend clears its user state after a 401 outside login.

## 4. Common Request and Response Format

Use `Content-Type: application/json` for requests with bodies. Only the inputs described under each endpoint are needed. GET requests and logout need no body. Success responses contain `success: true` and may include `message` or `data`. List endpoints return arrays without pagination metadata. An empty result is a successful response.

Handled errors use this envelope. Login field errors also include `errors`.

```json
{
  "success": false,
  "message": "Authentication required"
}
```

### Room and room type writes

- Send a nonempty JSON object containing only the listed writable fields. Unknown keys, arrays, empty bodies and malformed JSON return 400. The server generates `id`. The joined `room_type_name` is read-only.
- PATCH accepts any nonempty subset of the writable fields. Omitted fields retain their values. A supplied field follows the same validation as on creation. Only `description` accepts `null`.
- Path IDs and query IDs use decimal digits from `1` through `2147483647`, without signs, whitespace or leading zeros. Body IDs must be JSON integers.
- Room numbers and type names are trimmed before length checks and storage. The database enforces uniqueness separately for each field. The API does not fold case for uniqueness. Text fields reject NUL characters.

## 5. HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | Successful read, update, login or logout |
| 201 | Room, room type or guest created |
| 400 | Invalid input, JSON parsing failure, unsupported query or invalid room type reference |
| 401 | `Authentication required` on protected routes, or invalid login credentials |
| 403 | `Forbidden` for insufficient role or failed origin check |
| 404 | Missing guest, room or room type for a valid ID |
| 409 | Duplicate room number or room type name |
| 429 | Login attempt limit exceeded |
| 500 | Unexpected failure handled as `Internal server error` |

The endpoint sections list operation-specific errors. **All protected endpoints** may return 401, **all writes** may return 403, and unexpected failures use the shared 500 response. The JSON 404 documented here applies to missing records. Unregistered URLs have no custom JSON handler.

## 6. Authentication APIs

### AUTH-01 — Staff login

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
| `password` | Nonempty string of at most 72 UTF-8 bytes. Whitespace is preserved. The server verifies the stored bcrypt hash. |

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

### AUTH-02 — Get the current user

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

### AUTH-03 — Log out

**POST `/api/auth/logout` · Staff · Trusted origin required**

No parameters. Clears the cookie and revokes the current token ID until expiry. An invalid session returns 401 after the origin check. Revocations are held in memory, so they are lost on restart and are not shared across server instances.

**200 OK**

```json
{
  "success": true,
  "message": "Logout successful"
}
```

## 7. Room Type APIs

### TYPE-01 — List room types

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

### TYPE-02 — Create a room type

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

### TYPE-03 — Update a room type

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

## 8. Room APIs

### ROOM-01 — List and filter rooms

**GET `/api/rooms` · Staff**

Returns active and inactive rooms ordered by room number as text. Each record includes the name of its linked room type. The PostgreSQL decimal rate is returned as a JSON string.

| Optional query parameter | Behavior |
|---|---|
| `search` | Trimmed, case-insensitive literal substring of the room number. Empty text matches all. NUL is rejected. |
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

**Errors:** 400 for invalid, repeated or unsupported query parameters, including server-side pagination parameters.

### ROOM-02 — Create a room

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

### ROOM-03 — Update room details, rate or active status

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

## 9. Room Availability API

### AVAIL-01 — Find available rooms

**GET `/api/rooms/availability` · Staff**

Returns matching active rooms ordered by room number. This read does not hold a room, create a reservation or guarantee availability at a later time.

| Query parameter | Required | Validation |
|---|---|---|
| `arrival` | Yes | Real calendar date in exact `YYYY-MM-DD` format, year 0001–9999 |
| `departure` | Yes | Same format, strictly later than arrival |
| `room_type_id` | No | Positive ID. An unknown valid ID yields no matches. |

Dates are validated using UTC calendar values before the availability query. The API compares date-only values and imposes no future-date restriction.

**Example request** — `GET /api/rooms/availability?arrival=2026-01-12&departure=2026-01-14&room_type_id=2`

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
  "message": "Departure must be after arrival."
}
```

## 10. Guests API

All five operations require the staff session cookie. POST and PATCH also require the trusted Origin and JSON content type described in sections 3–4. Authorization uses the current staff role from PostgreSQL. There is no guest deletion operation.

| Method and path | Access | Success |
|---|---|---|
| GET `/api/guests` | Staff | 200 |
| GET `/api/guests/:id` | Staff | 200 |
| POST `/api/guests` | Receptionist | 201 |
| PATCH `/api/guests/:id` | Receptionist | 200 |
| GET `/api/guests/:id/reservations` | Staff | 200 |

Use decimal path IDs from 1 through 2147483647 without signs or leading zeros. Only the list accepts query parameters. All examples are fictional and independent.

### List and search

`GET /api/guests?search=demo`

Optional `search` is a single trimmed string of up to 255 characters. Empty or absent returns all guests. Matching uses literal substrings of full name or email (case-insensitive) or the stored phone text. Results are newest registration first, then highest ID. The UI paginates this array in groups of five. No matches returns an empty array.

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
        "created_at": "2026-12-02T09:00:00.000Z"
      }
    ]
  }
}
```

### Guest details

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
      "created_at": "2026-12-02T09:00:00.000Z"
    }
  }
}
```

### Writable fields

Send a nonempty object containing only these keys. Strings are trimmed and reject NUL. Shared phone numbers and emails are allowed. PostgreSQL generates the ID and registration time.

| Field | POST | Validation |
|---|---|---|
| `full_name` | Required | Nonblank Unicode text, up to 100 characters |
| `phone` | Required | Up to 20 characters with at least one digit, optional leading plus, spaces, parentheses, dots and hyphens |
| `email` | Optional | Up to 255 characters with a local part, one @ and a dotted domain, without whitespace. Null or blank clears it. Omitted on creation defaults to null. |

### Register

`POST /api/guests`

```json
{
  "full_name": "Demo Guest",
  "phone": "+1 202 555 0100"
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
      "created_at": "2026-12-02T09:00:00.000Z"
    }
  }
}
```

### Update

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
      "created_at": "2026-12-02T09:00:00.000Z"
    }
  }
}
```

### Booking history

`GET /api/guests/9/reservations`

Returns guest details and all stays, including inactive rooms and cancellations. Sort order is descending arrival date then descending reservation ID. Status is one of `confirmed`, `checked_in`, `checked_out` or `cancelled`. Room numbers and type names come from the current room records. Dates are calendar dates. Nights, rate snapshot and total are stored reservation values. Decimal amounts are JSON strings. Existing guests without bookings receive **200** with `reservations: []`.

```json
{
  "success": true,
  "data": {
    "guest": {
      "id": 9,
      "full_name": "Demo Guest",
      "phone": "+1 202 555 0100",
      "email": null,
      "created_at": "2026-12-02T09:00:00.000Z"
    },
    "reservations": [
      {
        "booking_reference": "EXAMPLE-9",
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

### Guest errors

| HTTP | Example response | Cause |
|---|---|---|
| 400 | `{"success":false,"message":"Invalid guest ID."}` | Invalid ID. Invalid fields, JSON or query parameters also return 400 with a validation message. |
| 401 | `{"success":false,"message":"Authentication required"}` | Missing or expired session |
| 403 | `{"success":false,"message":"Forbidden"}` | Manager write or untrusted write origin |
| 404 | `{"success":false,"message":"Guest not found."}` | Valid missing ID on details, history or update |
| 500 | `{"success":false,"message":"Internal server error"}` | Unexpected server failure |
