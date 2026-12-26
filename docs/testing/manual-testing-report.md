# Manual Testing Report

## 1. Introduction

This report documents manual verification of the Reservations module of the Hotel Reservation and Check-in System. It complements the automated test suite by examining visible application behaviour, reservation workflows, role-specific controls and responsive layouts.

## 2. Testing Scope

The report covers reservation filtering, creation, overlapping booking prevention, lifecycle history, cancellation, role-based UI permissions and responsive design. Seven test cases are documented using eleven inline JPG screenshots.

## 3. Testing Environment

| Item | Details |
| --- | --- |
| Application | Hotel Reservation and Check-in System |
| Environment | Local development environment |
| User roles | Manager and Receptionist |
| Test method | Manual browser-based verification |
| Responsive testing | Browser Developer Tools device emulation |
| Test data | Working demonstration records, including added bookings, room 110 and an LKR 8,000.00 booking for room 101. These values differ from the fresh seed. |
| Evidence format | JPG screenshots |

## 4. Manual Test Cases

### RES-M01 — Reservation List and Filtering

**Test ID:** RES-M01

**Test Scenario:** Verify reservation list filtering using status, room type and arrival date.

**Test Type:** Manual Functional Testing

**Test Input:**

- Status: Confirmed
- Room Type: Standard
- Arrival Date: 2027-01-03
- Departure Date: Empty
- Search: Empty

**Expected Result:** The system should display only reservations matching the selected filter criteria.

**Actual Result:** The system displayed one matching reservation for Kasun Silva, Room 103, Standard room type, with arrival on 2027-01-03, departure on 2027-01-05, two nights, a total amount of LKR 200.00 and Confirmed status. **PASS.**

![Confirmed Standard room 103 matching the selected arrival date](evidence/reservations/RES-M01-01-filtered-list.jpg)

### RES-M02 — Reservation Creation

**Test ID:** RES-M02

**Test Scenario:** Verify successful reservation creation and confirmation by a Receptionist.

**Test Type:** Manual Functional Testing

**Test Input:**

- User Role: Receptionist
- Guest Name: Hana Mori
- Room Number: 101
- Room Type: Standard
- Arrival Date: 2026-12-27
- Departure Date: 2026-12-28
- Total Nights: 1
- Action: Confirm Reservation

**Expected Result:** The system should create a confirmed reservation, generate a booking reference, display a success message and update the reservation list and summary statistics.

**Actual Result:** The system confirmed the reservation and generated booking reference `BK-FBA4ED3312422973D597`. A success message was displayed. Total reservations increased from 17 to 18, and confirmed reservations increased from 8 to 9. The confirmation dialog establishes the booking outcome. The subsequent list in RES-M03 shows Hana Mori, Room 101, one night and LKR 8,000.00. **PASS.**

![Booking confirmation and updated reservation counts](evidence/reservations/RES-M02-02-booking-success.jpg)

### RES-M03 — Overlapping Booking Prevention

**Test ID:** RES-M03

**Test Scenario:** Verify that an already reserved room is excluded from the available room list when searching for overlapping stay dates.

**Test Type:** Manual Functional Testing

**Test Input:**

- Existing Guest: Hana Mori
- Existing Room Number: 101
- Room Type: Standard
- Existing Reservation Status: Confirmed
- Existing Arrival Date: 2026-12-27
- Existing Departure Date: 2026-12-28
- Requested Arrival Date: 2026-12-27
- Requested Departure Date: 2026-12-28
- Room Type Filter: All room types

**Expected Result:** The system should exclude Room 101 from the available room list because an existing confirmed reservation overlaps with the requested stay dates. Other available rooms should remain selectable.

**Actual Result:** Room 101 was excluded from the displayed available room list. Rooms 103, 104, 107 and 110 were displayed as available for the requested dates. **PASS.**

![Room 101 booking for 27 to 28 December 2026](evidence/reservations/RES-M03-01-existing-reservation.jpg)

![Available rooms 103, 104, 107 and 110 for the same dates](evidence/reservations/RES-M03-02-existing-reservation.jpg)

### RES-M04 — Reservation Lifecycle

**Test ID:** RES-M04

**Test Scenario:** Verify the displayed reservation lifecycle from Confirmed to Checked In and Checked Out, including reservation event history.

**Test Type:** Manual Functional Testing

**Test Input:**

- Booking Reference: DEMO-2027-103
- Room Number: 103
- Room Type: Standard
- Arrival Date: 2026-12-23
- Departure Date: 2026-12-26
- Total Nights: 3
- Nightly Rate: LKR 100.00
- Total Amount: LKR 300.00
- Recorded Staff Member: Receptionist 01

**Expected Result:** The reservation details should display the valid status sequence from Confirmed to Checked In and Checked Out. Each recorded event should identify the responsible staff member, date, time and status transition.

**Actual Result:** The reservation details displayed the final status as Checked Out. The event history displayed the following sequence:

- Reservation Created: Confirmed — Receptionist 01, 14 Dec 2026, 09:00.
- Checked In: Confirmed to Checked In — Receptionist 01, 23 Dec 2026, 14:00.
- Checked Out: Checked In to Checked Out — Receptionist 01, 26 Dec 2026, 10:00.

All three lifecycle events, staff details and timestamps were displayed. **PASS (status and event history verification).**

![Room 103 details and three recorded lifecycle events](evidence/reservations/RES-M04-01-reservation-lifecycle.jpg)

### RES-M05 — Reservation Cancellation

**Test ID:** RES-M05

**Test Scenario:** Verify that an existing confirmed reservation can be cancelled and that the reservation status and summary statistics are updated accordingly.

**Test Type:** Manual Functional Testing

**Test Input:**

- Booking Reference: BK-FBA4ED3312422973D597
- Guest Name: Hana Mori
- Room Number: 101
- Arrival Date: 2026-12-27
- Departure Date: 2026-12-28
- Initial Status: Confirmed
- Total Amount: LKR 8,000.00
- Action: Cancel Reservation

**Expected Result:** The system should cancel the confirmed reservation, update its status to Cancelled, display a success message and update the reservation summary statistics without removing the reservation from the list.

**Actual Result:** The system cancelled reservation `BK-FBA4ED3312422973D597` and displayed a success message. The reservation remained visible with Cancelled status. Confirmed reservations decreased from 9 to 8, cancelled reservations increased from 4 to 5, and total reservations remained unchanged at 18. **PASS.**

![Cancellation success and retained cancelled row](evidence/reservations/RES-M05-01-reservation-cancellation.jpg)

### RES-M06 — Role-Based Permissions

**Test ID:** RES-M06

**Test Scenario:** Verify that reservation actions are displayed according to the permissions assigned to the Manager and Receptionist roles.

**Test Type:** Manual Security and Functional Testing

**Test Input:**

- User Account 1: Receptionist 01
- User Account 2: Manager 01
- Module: Reservations
- Reservation Statuses: Confirmed, Checked In, Checked Out and Cancelled
- Actions: View Details, Check In, Check Out and Cancel

**Expected Result:**

- Receptionist should be able to view reservations, check in eligible confirmed reservations, check out checked-in reservations and cancel confirmed reservations.
- Manager should be able to view reservations and cancel confirmed reservations without access to check-in or check-out actions.
- Checked-out and cancelled reservations should provide only the View Details action.

**Actual Result:** The Receptionist interface displayed view, check-in, check-out and cancellation controls according to reservation status. The future confirmed reservation showed a disabled check-in control. The Manager interface displayed view and eligible cancellation controls without check-in or check-out controls. Both interfaces displayed only the view action for checked-out and cancelled reservations. **PASS (UI permission verification).**

![Receptionist actions by reservation status](evidence/reservations/RES-M06-01-receptionist-permissions.jpg)

![Manager view and cancellation controls](evidence/reservations/RES-M06-02-manager-permissions.jpg)

### RES-M07 — Responsive Design

**Test ID:** RES-M07

**Test Scenario:** Verify that the Reservations page adapts to different screen sizes and maintains a readable and usable layout across mobile, tablet and large-screen viewports.

**Test Type:** Manual UI and Responsive Testing

**Test Input:**

- User Role: Receptionist
- Module: Reservations
- Testing Tool: Browser Developer Tools — Device Emulation
- Mobile: Samsung Galaxy A55 — 360 × 800
- Tablet: iPad Mini — 768 × 1024
- Large Screen: Nest Hub Max — 1280 × 800

**Expected Result:** The Reservations page should adapt to different viewport sizes. Navigation, summary cards, search filters, reservation tables and action buttons should remain readable and accessible without unintended layout overflow or overlapping elements.

**Actual Result:** The page adapted to all three tested viewport sizes. The sidebar collapsed on mobile and tablet layouts, summary cards rearranged according to screen width, and search filters adjusted to the available space. The large-screen layout retained the full sidebar and horizontal summary cards. However, some summary card labels displayed awkward word wrapping on the 360px mobile viewport. **PARTIAL PASS — minor mobile layout issue identified.**

![Galaxy A55 emulation showing mid-word label wrapping](evidence/reservations/RES-M07-01-mobile.jpg)

![iPad Mini emulation with collapsed navigation](evidence/reservations/RES-M07-02-tablet.jpg)

![Nest Hub Max emulation with the full sidebar](evidence/reservations/RES-M07-03-large-screen.jpg)

## 5. Test Results Summary

| Test ID | Test Scenario | Result | Screenshots |
| --- | --- | --- | ---: |
| RES-M01 | Reservation List and Filtering | Pass | 1 |
| RES-M02 | Reservation Creation | Pass | 1 |
| RES-M03 | Overlapping Booking Prevention | Pass | 2 |
| RES-M04 | Reservation Lifecycle (displayed history) | Pass | 1 |
| RES-M05 | Reservation Cancellation | Pass | 1 |
| RES-M06 | Role-Based Permissions (UI) | Pass | 2 |
| RES-M07 | Responsive Design | Partial Pass | 3 |
| **Total** | | | **11** |

| Metric | Result |
| --- | ---: |
| Documented test cases | 7 |
| Passed | 6 |
| Partially passed | 1 |
| Failed | 0 |
| Full pass rate | 85.71% |

The pass rate is calculated as 6 fully passed cases divided by 7 documented cases. It does not represent overall system coverage or assessment marks.

## 6. Findings and Limitations

- **Mobile layout finding:** At 360px, summary card labels such as Reservations, Confirmed and Cancelled wrap within words. Improve label wrapping or card layout and retest this viewport. The issue remains open in this report.
- RES-M01 verifies the selected filters, not text search or the reservation details action.
- RES-M02 verifies visible confirmation and updated statistics; the booking preview and pricing calculation were not independently verified in that case.
- RES-M03 verifies exclusion of an overlapping room from the UI availability list, not a direct conflicting API submission or adjacent booking acceptance.
- RES-M04 verifies displayed lifecycle history, not independent execution of the check-in and check-out actions.
- RES-M05 verifies visible cancellation, not restored availability or independent database persistence.
- RES-M06 verifies displayed UI controls, not direct API authorization or every restricted operation.
- RES-M07 uses browser device emulation, not physical devices; interactive controls, modal behaviour and complete table navigation were not independently verified at every viewport.
- Invalid date validation, concurrent booking, adjacent bookings and other acceptance scenarios are not separately evidenced by this manual report. See the [automated acceptance mapping](testing-report.md#6-acceptance-criteria-and-requirement-coverage) for those checks.

The recorded dates describe the original session. To repeat the demonstration after those dates, use the [rolling booking example](../../README.md#booking-boundaries).

## 7. Conclusion

The documented manual checks demonstrated successful reservation filtering, creation, overlapping room exclusion, lifecycle history display, cancellation and role-specific UI controls. Six cases passed within their stated scope, while responsive design partially passed due to a minor mobile text-wrapping issue.

These findings complement the reported automated test suite results of 114 passed tests across eight suites. Automated results are separate from the seven manual cases and are documented in the [Automated Testing Report](testing-report.md). This manual report does not establish that every system requirement or acceptance scenario has been manually verified.
