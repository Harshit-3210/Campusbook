# CampusBook — demonstration and video checklist

Suggested duration: 10–15 minutes. This is a walkthrough of the integrated project rather than a script claiming who authored code. Show the actual files and explain the parts you implemented. The assignment requires every student to explain their assigned view and insert form; clarify permission with the instructor if presenting alone.

## Before recording

- Start the backend and frontend (`npm run seed` once, then `npm run dev`). Open http://localhost:5173 and your Atlas Data Explorer.
- Prepare a future booking date, e.g. tomorrow, 09:00–10:00. Use a fresh database if needed. In the report, select a date range including this booking date.
- Do not show `.env`, your Atlas connection string, password or JWT secret in the recording. Avoid real student personal information; use demo records.

## Section 1 — Hatta: UC-01 / UC-02
View: Login screen and resulting student workspace. Insert: Registration form. Register a new test account, e.g. test-demo@its.ac.id with a unique demo NRP and a strong password. Sign in with it. Show the new record in `users` (passwordHash is not a plaintext password). Explain `Auth.jsx`, `POST /auth/register`, `POST /auth/login`, the `User` schema and bcrypt/JWT. Demo mode bypasses email confirmation intentionally.

## Section 2 — Calvin: UC-03 / UC-04
View: Search results and Profile & security. Insert: Save Search. Search for a Laboratory with capacity at least 20, save filters as "Lab search", and click the saved search. Edit the profile department and save. Show `savedsearches` and user profile fields in Atlas. Explain `Facilities.jsx`, `Account.jsx`, `GET /facilities` and `POST /saved-searches`. Saving searches is an additional insert feature beyond the read-only original search use case.

## Section 3 — Harshit: UC-05 / UC-06
View: Innovation Lab facility detail and weekly availability. Insert: Booking form. Choose a future free slot, fill in 10 attendees and purpose "Project discussion", submit. Open My bookings: Pending. Show the new `bookings` document and `notifications` record. Explain `Availability` and `BookingForm` in `Facilities.jsx`, `POST /bookings`, `bookingError` in `rules.js`, the Mongoose `Booking` schema and overlap query. Demonstrate an invalid attendee count or duplicate pending booking. Optionally sign in as lecturer to show weekly recurrence.

## Section 4 — Faiz: UC-07 / UC-08
View: My bookings and Approval queue. Insert: Re-book a previous request or save an approval/rejection decision (inserts audit log and notification). Sign out, sign in as facility@its.ac.id, open Approval queue, select the lab booking and approve. Sign in again as requester and verify Approved status; click Re-book and select a different future date before submission. Demonstrate that attempting to book the approved time is rejected. Explain `Bookings.jsx`, `PATCH /bookings/:id`, `POST /bookings/:id/cancel` and `POST /approvals/:id`. Show `auditlogentries` and `bookings` in Atlas.

## Section 5 — Vardaan: UC-09 / UC-10
View: Facility catalogue and user directory. Insert: Add Facility and Create Account. Sign in as facility administrator, add a facility with a name and capacity; block one free slot for maintenance. Sign in as admin@its.ac.id, create a test user with a unique demo NRP/email, assign facilities to a facility admin if desired, and view Audit log. Explain `Admin.jsx`, Facility/User schemas and role-based middleware. Show `facilities`, `blockedslots`, and `users` in Atlas.

## Section 6 — Raj: UC-11 / UC-12
View: Notification center and Usage Reports. Insert: Save report. As requester show approval notification and mark it read. Sign in as facility administrator, open Usage Reports, select the lab and dates covering the approved booking, click Generate report. Enter a name and save. Download PDF and Excel (requires at least one booking). Show `reports` and `notifications` in Atlas. Explain `Reports.jsx`, `Account.jsx`, the report aggregation function and notification scheduler in `server.js`. Saved reports are an additional insert feature. Show in-app notification delivery; email is queued unless SMTP is configured.

## Final checklist

- [ ] Register, sign in and verify role-specific navigation.
- [ ] Search facility and save search; reload to verify persistence.
- [ ] Submit pending booking and verify it appears in Atlas.
- [ ] Approve as facility administrator and verify requester notification.
- [ ] Try to create another booking that overlaps the approved booking (must fail).
- [ ] Create facility and blocked slot; verify slot appears as Booked.
- [ ] Create user and view audit log as system administrator.
- [ ] Generate report with booking date in range; save, reload and export PDF/Excel.
- [ ] Review video for accidental secret exposure.
- [ ] Upload to YouTube, set visibility to Unlisted, check link in private browser, and submit only once in Classroom.
