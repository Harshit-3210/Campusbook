# CampusBook — MERN Campus Facility Reservation System

Group 1 · Information Systems · Critical Design Review implementation

CampusBook is an integrated academic demonstration of all 12 use-case areas in the supplied CDR. It uses real MongoDB collections, not browser storage for application records. The browser stores only the authentication token. The UI has separate role-specific workspaces.

## 1. Run on your Mac / Windows

Prerequisites: Node.js 20.19+ or 22.12+ (Node 22 recommended), npm, and a MongoDB Atlas cluster (or a MongoDB replica set). MongoDB transactions require a replica set; a standalone local MongoDB server will not work for booking mutations.

1. Extract `CampusBook-MERN.zip` and open the `CampusBook` folder in VS Code.
2. Open the root terminal and install packages:

```bash
npm install
```

3. Open **`backend/.env`** (if your OS hides dotfiles, copy `backend/.env.example` to `backend/.env`). Replace only the example URI with your actual MongoDB Atlas URI, and replace the JWT secret with a long random secret. You can generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

```env
MONGODB_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/campusbook?retryWrites=true&w=majority
JWT_SECRET=YOUR_LONG_RANDOM_SECRET
PORT=8000
FRONTEND_URL=http://localhost:5173
DEMO_MODE=true
DEMO_PASSWORD=CampusDemo123!
```

In Atlas, create a Database Access user with read/write permissions to `campusbook`, and allow your current IP address under Network Access. Use a separate demo database, and URL-encode special characters in the database password. Do not commit `.env` to GitHub. `.gitignore` excludes it.

4. Insert the sample data and launch both servers from the project root:

```bash
npm run seed
npm run dev
```

5. Open http://localhost:5173. Backend health: http://localhost:8000/api/health. The first successful seed inserts four demo accounts and four facilities. It does not overwrite existing records or reset passwords. If using an existing database, choose a different database name in the URI for a clean demo.

For a production-style local build: `npm run build`, then `npm start`; open http://localhost:8000. Use HTTPS, a private JWT secret, a proper SMTP provider and deployment hardening for real use. Disable demo mode and avoid publishing demo credentials.

## 2. Demo accounts

All four initial accounts use the `DEMO_PASSWORD` value from `backend/.env` (default: `CampusDemo123!`).

| Role | Email |
|---|---|
| Student | student@its.ac.id |
| Lecturer | lecturer@its.ac.id |
| Facility Administrator | facility@its.ac.id |
| System Administrator | admin@its.ac.id |

The facility administrator owns the four seeded spaces. The system administrator can manage all spaces and users. Classroom A-201 and Discussion Room B have automatic approval; Innovation Lab and Seminar Hall require approval. These are invented sample facilities, not a claim about actual campus facilities.

## 3. CDR use cases and each member's assignment

The responsibility mapping follows the Contribution Table on page 66 of the uploaded CDR (PDF page position 66). The saved-search and saved-report forms are explicit extensions so that each member has an actual new database record to demonstrate, even where the assigned use case is normally read-only. The review form also inserts a decision audit entry and a notification; re-booking creates a new booking record.

| Member | CDR use cases | View page | Insert form | Collection |
|---|---|---|---|---|
| Hatta Sugandhi Pradjadisastra | UC-01, UC-02 | Login / role-specific workspace | Register account | users |
| Calvin Allen Garde | UC-03, UC-04 | Profile and facility search | Save search (extension) | savedsearches |
| Harshit Singh | UC-05, UC-06 | Facility details / weekly calendar | Submit booking request | bookings |
| Muhammad Faiz | UC-07, UC-08 | My bookings / approval queue | Re-book / review decision | bookings / auditlogentries / notifications |
| Vardaan Raj Soni | UC-09, UC-10 | Facility catalogue / user directory | Add facility / create account / block slot | facilities / users / blockedslots |
| Raj Shreewas | UC-11, UC-12 | Notification center / report dashboard | Save report snapshot (extension) | reports |

## 4. Code map

```text
CampusBook/
  backend/
    .env                 # Add Atlas connection string here
    .env.example         # Safe example for version control
    src/
      config.js          # Environment and MongoDB connection
      models.js          # Mongoose schemas and references
      rules.js           # Pure date, capacity, duration, overlap rules
      rules.test.js      # Node unit tests
      server.js          # Express routes, role checks, transactions, email and report jobs
      seed.js            # Inserts initial demo users and facilities
  frontend/
    src/
      main.jsx           # React Router, role-based sidebar and session handling
      Auth.jsx           # Hatta: login, registration, reset and verification
      Account.jsx        # Calvin: profile/security; Raj: notifications
      Facilities.jsx     # Calvin: search; Harshit: availability and booking form
      Bookings.jsx       # Faiz: booking history, edit, re-book, approval review
      Admin.jsx          # Vardaan: facilities, blocked slots, users and audit
      Reports.jsx        # Raj: report generation, charts, saved snapshots and export
      api.js             # Shared fetch helper, bearer token, date formatting
      ui.jsx             # Shared forms, tables, loading and feedback
      style.css          # Responsive styling
```

## 5. API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/forgot`, `POST /api/auth/reset`, `POST /api/auth/verify`, `POST /api/auth/resend`
- `GET /api/me`, `PATCH /api/me`, `POST /api/me/password`
- `GET /api/facilities`, `GET /api/facilities/:id?week=YYYY-MM-DD`, `GET/POST /api/saved-searches`
- `POST /api/bookings`, `GET /api/bookings/mine`, `PATCH /api/bookings/:id`, `POST /api/bookings/:id/cancel`
- `GET /api/approvals`, `POST /api/approvals/:id`
- `POST /api/facilities`, `PATCH /api/facilities/:id`, `GET/POST /api/blocks`, `DELETE /api/blocks/:id`
- `GET/POST /api/users`, `PATCH /api/users/:id`, `POST /api/users/:id/assign`, `GET /api/audit`
- `GET /api/notifications`, `PATCH /api/notifications/:id`, `POST /api/notifications/read-all`
- `POST /api/reports/generate`, `GET/POST /api/reports`, `GET /api/reports/:id/export/pdf` or `/xlsx`

Requests except authentication and health require a bearer token. Passwords are bcrypt hashes. Approval decisions and slot creation take a transactional write lock on their facility record before checking conflicts; MongoDB Atlas supports these transactions. Bookings, decision audit rows and in-app notifications are written together. Adjacent bookings are allowed, overlapping approved bookings or blocked slots are not. Every date/time uses campus WIB (Asia/Jakarta, UTC+7).

## 6. Recording guide — one integrated demo

Read `DEMO_GUIDE.md` for the suggested order, specific code to explain, and database checks. If you are doing the implementation alone, explain the actual work you performed; the assignment still explicitly says each member should demonstrate their part, so confirm with the instructor if one presenter is acceptable.

## 7. Email configuration and scope

Demo mode activates newly registered accounts immediately so the class demonstration can run without SMTP. Real email verification and password reset require `DEMO_MODE=false` and valid SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM in `.env`. Demo mode can return password reset links locally; never enable it in production. The notification worker checks every minute for reminders in the next hour and retries queued email notifications. With no SMTP configured, in-app notifications remain available and email is shown as Queued. Admin-created users must change their temporary password. Restrict all public registration to the configured `CAMPUS_DOMAINS`.

This is a coursework implementation covering the main UC-01–UC-12 flows, not a certified production implementation of every CDR alternate course. Some differences: weekly recurring requests skip conflicting dates at submission and report them afterward rather than an interactive preview; notifications link to the relevant booking list rather than directly opening a specific record; reports are saved before PDF/Excel export (the saved snapshot is exported); report utilization uses configured daily opening hours and blocked time, without academic holiday schedules or historical facility configuration; list filtering/pagination is simplified; photo and attachment storage is embedded in MongoDB for demo-sized files; no rate limiter or email retry for activation/reset messages, no full deployment security/performance testing. Demo facilities use illustrative placeholders unless you add images. SMTP setup and actual live Atlas connection must be tested locally.

## 8. Tests

```bash
npm test
```

The three dependency-free tests check overlapping and adjacent intervals, valid calendar dates/time, and booking capacity/duration/window. The delivered files were also syntax-checked (Node for backend; TypeScript JSX parser for frontend). The environment cannot resolve registry.npmjs.org and has no Atlas credentials: dependency installation, full frontend build and live integration tests could not be executed here. Follow the demo checklist locally before filming.
