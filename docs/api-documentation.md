# API Documentation — Hotel Reservation and Check-In System

## 1. Overview

This document defines the REST API contract for the staff-side hotel reservation system. This version covers authentication only. Additional modules will be documented as development progresses.

**Status:** Implemented. All 15 [basic API tests](testing.md) passed. Advanced security checks remain pending.

**Related documents:** [Requirements](requirements.md) (FR-01, NFR-01, DR-03), [Role Permissions](permission-matrix.md), and [Database Design](database-design.md).


| Property | Value |
|---|---|
| Local base URL | `http://localhost:5000/api` |
| Protocol | HTTP locally; HTTPS in production |
| Data format | JSON |
| Authentication | JWT in an HttpOnly cookie |
| Roles | `manager`, `receptionist` |

Successful responses contain `success: true` and, where applicable, `message` and `data`. Error responses contain `success: false` and `message`; field validation errors additionally contain an `errors` object. Authentication responses must use `Cache-Control: no-store`.

## 3. Authentication endpoints

| ID | Method | Path (relative to base URL) | Access |
|---|---|---|---|
| AUTH-01 | POST | `/auth/login` | Public |
| AUTH-02 | GET | `/auth/me` | Manager, Receptionist |
| AUTH-03 | POST | `/auth/logout` | Manager, Receptionist |

### AUTH-01 — Staff login

Authenticates staff using their username and password and establishes an authenticated session.

**Request:** `POST /api/auth/login`

**Content-Type:** `application/json`

```json
{
  "username": "manager01",
  "password": "ExamplePassword123!"
}
```

The credentials above are illustrative, not actual seed credentials.

| Field | Type | Required | Validation |
|---|---|---|---|
| username | String | Yes | Trim surrounding whitespace; non-blank; maximum 50 characters; case-sensitive lookup |
| password | String | Yes | Non-empty, maximum 72 UTF-8 bytes to prevent bcrypt truncation; preserve whitespace exactly |

Login accepts JSON up to 8 KiB. An overlong username or a username containing NUL returns `Invalid username`. An oversized password returns `Password exceeds 72 bytes`. Missing, empty or non-string fields use the required messages below. Malformed or oversized JSON returns 400 with `Validation failed`.

**Processing rules**

1. Validate the request on the server.
2. Retrieve the user from `users` using a parameterized query.
3. Verify the password against `password_hash` using bcrypt. Use comparable verification work for unknown usernames to reduce account enumeration through timing.
4. Generate a signed JWT using the stored user ID and role.
5. Set the authentication cookie and return only permitted user fields.

**Success — 200 OK**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": 1,
      "full_name": "Hotel Manager",
      "username": "manager01",
      "role": "manager"
    }
  }
}
```

The JWT is delivered through `Set-Cookie`, not the JSON body.

**Validation failure — 400 Bad Request**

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

**Invalid credentials — 401 Unauthorized**

```json
{
  "success": false,
  "message": "Invalid username or password"
}
```

| Status | Meaning |
|---|---|
| 200 | Authentication successful |
| 400 | Invalid request or field values |
| 401 | Invalid credentials |
| 403 | Untrusted request origin |
| 429 | Too many login attempts |
| 500 | Unexpected server error |

### AUTH-02 — Get current user

Retrieves the authenticated staff member's details and supports session restoration after a page refresh.

**Request:** `GET /api/auth/me`

**Authentication:** Valid authentication cookie. No request body or query parameters.

Verify the JWT and revocation status, then load the current user and role from the database. Reject tokens for users that no longer exist.

**Success — 200 OK**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "full_name": "Hotel Manager",
      "username": "manager01",
      "role": "manager"
    }
  }
}
```

**Failure — 401 Unauthorized**

```json
{
  "success": false,
  "message": "Authentication required"
}
```

| Status | Meaning |
|---|---|
| 200 | Current user retrieved |
| 401 | Missing, invalid, expired or revoked token, or missing user |
| 500 | Unexpected server error |

### AUTH-03 — Staff logout

Terminates the current authenticated session.

**Request:** `POST /api/auth/logout`

**Authentication:** Valid authentication cookie. No request body or query parameters.

Verify the token, revoke its unique token ID until expiration, and clear the authentication cookie using the matching cookie name, path and domain configuration. The frontend clears authenticated user state and navigates to the login page.

**Success — 200 OK**

```json
{
  "success": true,
  "message": "Logout successful"
}
```

**Failure — 401 Unauthorized**

```json
{
  "success": false,
  "message": "Authentication required"
}
```

| Status | Meaning |
|---|---|
| 200 | Session terminated |
| 401 | Missing or invalid authentication |
| 403 | Untrusted request origin |
| 500 | Unexpected server error |

## 4. Authentication and security rules

| Setting | Implementation |
|---|---|
| Password hashing | bcrypt, cost 12 for new hashes |
| JWT signing algorithm | HS256, explicitly restricted during verification |
| JWT claims | `sub` (user ID), `role`, `jti`, `iat`, `exp` |
| Token lifetime | 1 hour |
| Cookie name | `access_token` |
| Cookie attributes | HttpOnly, SameSite=Strict, Path=/api; Secure in HTTPS production; Max-Age=3600 seconds |
| Token revocation | In-memory denylist for the local prototype, with expired entries removed |
| Refresh tokens | Not included |

- Use the existing `users` table; do not expose password hashes or credentials in responses or logs.
- Create fictional staff accounts through a seed script; no public registration endpoint is required.
- Keep database credentials and JWT signing secrets outside version control.
- Allow 10 failed login attempts per IP per 15-minute window in memory. Successful requests are discounted after completion. Excess requests return 429.
- Restrict credentialed CORS to the configured frontend origin. Validate the Origin header against trusted origins on state-changing browser requests, including login and logout; reject missing or untrusted origins for these endpoints.
- Authenticate protected requests on the server and enforce default-deny authorization using the current database role and the permission matrix. Return 401 for unauthenticated requests and 403 for insufficient permissions.
- Use generic error messages for unexpected server failures; do not expose stack traces or database details.
- Registration, password reset, and staff account management are outside the current scope.

**Shared error examples**

`403 Forbidden`

```json
{"success": false, "message": "Forbidden"}
```

`429 Too Many Requests`

```json
{"success": false, "message": "Too many login attempts. Please try again later."}
```

`500 Internal Server Error`

```json
{"success": false, "message": "Internal server error"}
```

**Prototype limitation:** In-memory token revocation is lost on server restart and is not shared across multiple server instances. An unexpired revoked token may become valid again after a restart. Persistent revocation or server-side session storage is required for reliable production logout.

## 5. Frontend integration

- Submit username and password from the common login form to AUTH-01.
- Enable credentials on API requests (Axios `withCredentials: true`). Do not store JWTs in localStorage or sessionStorage.
- Use the returned role for navigation and UI permissions; backend authorization remains authoritative.
- Call AUTH-02 when restoring authentication state after a page refresh.
- Call AUTH-03 on logout; clear local user state after success or an unauthenticated response. Handle network/server failures without claiming server-side logout succeeded.
- Display field errors and general authentication errors, and prevent duplicate submissions while loading.

Frontend dashboard paths remain outside this module.

## 6. Verification checklist

| Scenario | Expected result |
|---|---|
| Valid credentials for either role | 200, correct user and cookie |
| Missing or invalid fields | 400 |
| Unknown username or incorrect password | 401, identical error message |
| Valid current-user request | 200, no sensitive fields |
| Missing, expired or tampered JWT | 401 |
| Valid user with insufficient permissions | 403 on a restricted API |
| Successful logout | 200, cookie cleared and token revoked |
| Reuse revoked token within the running server | 401 |
| Excessive login attempts | 429 |
| Untrusted origin on login or logout | 403 |
| Page refresh with valid session | Authentication restored |

See [test evidence](testing.md) for the executed subset. Browser integration and advanced security tests remain deferred.
