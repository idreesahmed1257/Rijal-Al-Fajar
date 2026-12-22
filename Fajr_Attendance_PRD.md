# Product Requirements Document (PRD)
# Fajr Attendance — Mobile-First Attendance Management

**Document type:** Product Requirements Document  
**Version:** 1.0  
**Status:** Ready for implementation  
**Primary audience:** Gemini  / Engineering  
**Product type:** Private, mobile-first web application (installable PWA)  
**Initial scale:** 10–15 students and 2–3 administrators

---

## 1. Product Overview

Build a small, reliable, mobile-first attendance application for a local Fajr prayer children's attendance group.

The application must allow a small group of trusted administrators to manage one shared student list and record daily attendance. Any authenticated administrator must be able to mark or update attendance, regardless of whether the primary administrator is present.

This is intentionally **not** a school management system. Do not add classes, grades, subjects, fees, exams, parent portals, messaging, or unrelated modules.

The product should feel calm, respectful, polished, and subtly Islamic in visual identity. The experience must be optimized primarily for Android phones.

### Product goals

1. Make daily attendance possible in a few taps.
2. Keep student and attendance data synchronized for all administrators.
3. Make it easy to add and maintain a small student list.
4. Provide a clear weekly attendance overview and simple statistics.
5. Record which administrator created or last changed an attendance entry.
6. Deliver an excellent mobile UI/UX without unnecessary complexity.

### Success criteria

- An administrator can sign in and mark attendance for the whole group in under one minute.
- All administrators see the same latest data after refresh or navigation.
- A student has at most one attendance record per date.
- Weekly totals and percentages are calculated consistently from saved attendance records.
- The application is usable on common Android phone screen sizes without horizontal scrolling.

---

## 2. Users and Roles

### Administrator

There are initially 2–3 administrators. All authenticated administrators have the same operational permissions.

Administrators can:
- Sign in and sign out.
- View the dashboard.
- Add, edit, activate, and deactivate students.
- Mark a student Present or Absent for a date.
- Change an existing attendance status.
- View daily and weekly attendance.
- View basic statistics.
- See which administrator last marked or updated a record.

### Primary administrator / owner

The first administrator is the owner account. The owner has all administrator permissions and can additionally:
- Create another administrator account.
- View the list of administrators.
- Deactivate an administrator account.

Do not implement public self-registration. New administrator accounts must be created by the owner.

### Permissions

| Capability | Owner | Admin |
|---|---:|---:|
| View dashboard and reports | Yes | Yes |
| Add/edit students | Yes | Yes |
| Activate/deactivate students | Yes | Yes |
| Mark/update attendance | Yes | Yes |
| Create administrator accounts | Yes | No |
| Deactivate administrator accounts | Yes | No |

All application routes and API endpoints must enforce authentication and authorization on the server. Hiding UI controls is not sufficient security.

---

## 3. Scope

### In scope

- Secure administrator authentication.
- Student management.
- Daily attendance.
- Weekly attendance view.
- Basic dashboard statistics.
- Admin attribution and audit metadata.
- Responsive, mobile-first UI.
- Installable PWA support.
- MongoDB Atlas persistence.

### Out of scope

Do not build:
- Classes, sections, courses, subjects, grades, or exams.
- Fees, payments, donations, or accounting.
- Parent/student login.
- Parent notifications, SMS, WhatsApp, or email campaigns.
- Biometric attendance, QR scanning, GPS, or face recognition.
- Complex role hierarchies.
- Multi-organization or multi-mosque tenancy.
- Public student profiles.
- Offline attendance synchronization in the first version.
- Charts or analytics beyond the simple statistics specified here.

---

## 4. Core Functional Requirements

### 4.1 Authentication

- Provide a clean sign-in screen using email and password.
- No public sign-up page.
- Store passwords only as secure password hashes using a reputable password-hashing library such as Argon2id or bcrypt.
- Use secure, HTTP-only, same-site cookies for session/token storage.
- Never store authentication tokens in localStorage.
- Protect all private pages and API endpoints.
- Provide a sign-out action.
- Show clear validation and authentication error messages without exposing sensitive details.
- Include a secure initial owner setup process. Do not hardcode credentials in source code. Prefer a one-time setup command or protected setup flow that can only run when no owner exists.
- Admin accounts can be deactivated by the owner. Deactivated admins must not be able to sign in or continue using an existing session.

### 4.2 Student management

Each student must have:

| Field | Type | Required |
|---|---|---:|
| Name | String | Yes |
| Address | String | No |
| Active status | Boolean | Yes |
| Created at | Date | Yes |
| Updated at | Date | Yes |

Requirements:
- Display all active students in a simple list.
- Provide a prominent **Add Student** action.
- Add Student form must contain only Name and Address.
- Validate that the name is not empty and trim whitespace.
- Address is optional and should support a practical multi-line value.
- Allow editing a student's name and address.
- Allow deactivation instead of permanent deletion.
- Deactivated students should not appear in the default daily attendance list or be included in future attendance totals.
- Historical attendance for deactivated students must remain accessible in historical records.
- Show a confirmation before deactivating a student.
- Prevent accidental duplicate student creation where practical. At minimum, normalize and check exact matching names, but allow the owner/admin to proceed if two different students genuinely share a name.

### 4.3 Daily attendance

This is the most important feature and must receive the strongest UX focus.

Default behavior:
- Open the Attendance screen on today's date, using the configured application timezone.
- Show all active students in a compact, readable list.
- Each student row must show the student's name and a clear Present/Absent control.
- Attendance must be quick to mark with one tap per student.
- Make current status visually obvious.
- Provide a date selector to view or edit another date.
- Clearly label the selected date, especially when it is not today.

Attendance states:
- `present`
- `absent`
- `unmarked` (no attendance record exists yet)

Important behavior:
- Do not silently treat an unmarked student as absent in the UI or calculations.
- Provide a clear **Mark All Present** action for the selected date, with a confirmation or undo-friendly interaction.
- Do not provide a default Mark All Absent action; it increases the risk of accidental bulk changes.
- An admin can mark or change any student's attendance.
- If an attendance record already exists for a student and date, update that record rather than inserting another.
- Show a brief success/error feedback after saving.
- Avoid requiring a separate Save button for each student if status can be saved immediately and reliably.
- Prevent rapid repeated taps from producing duplicate requests or inconsistent UI.
- Use optimistic UI only if failure is handled by reverting the UI and displaying a clear error.
- Display an indicator when attendance is still being saved.
- Show a useful empty state if there are no active students.

Admin attribution:
- Store `createdBy` and `updatedBy` administrator IDs.
- Store `createdAt` and `updatedAt`.
- When an existing record is changed, update `updatedBy` and `updatedAt`.
- Display a small “Last updated by [admin name]” detail in the attendance record details or a compact secondary line. Do not clutter the main attendance list.

### 4.4 Weekly attendance

Provide a weekly view that is easy to understand on a phone.

Requirements:
- Default to the current week.
- Use a clearly defined week boundary: Monday through Sunday.
- Allow moving to the previous and next week.
- Show the date range at the top.
- Provide a compact summary for each active student:
  - Number of days Present.
  - Number of days Absent.
  - Number of days Unmarked.
  - Attendance percentage.
- Attendance percentage formula:
  `present / (present + absent) * 100`
- Unmarked days must not count as absent and must not be included in the percentage denominator.
- If there are no marked days, show `—` instead of 0%.
- The weekly screen must also provide a day-by-day view so an admin can inspect or update a specific date.
- Keep the mobile layout readable. Prefer a vertically stacked student summary with a compact seven-day indicator row over a wide desktop-style spreadsheet.
- On larger screens, a table layout may be used if it remains responsive.

### 4.5 Dashboard and basic statistics

The dashboard should answer three questions immediately:
1. How many active students are there?
2. How many are Present today?
3. How many are Absent or still Unmarked today?

Show:
- Total active students.
- Present today.
- Absent today.
- Unmarked today.
- Current week's overall attendance percentage, calculated from marked records only.

Do not show misleading percentages. Clearly distinguish absent from unmarked.

Provide a small weekly trend or simple day-by-day count if it can be presented cleanly. Do not add complex charts or analytics.

Dashboard actions:
- **Mark Today's Attendance** — opens today's attendance screen.
- **Add Student** — opens the add-student form.
- **View Weekly Report** — opens the weekly view.

---

## 5. Information Architecture and Navigation

Use a simple bottom navigation on mobile with four primary destinations:

1. **Home** — dashboard and today's summary.
2. **Attendance** — daily attendance marking.
3. **Students** — student list and student management.
4. **Weekly** — weekly attendance and statistics.

Admin management should be accessible from a profile/settings menu and should not occupy a primary bottom-navigation slot.

Suggested routes:
- `/login`
- `/dashboard`
- `/attendance`
- `/students`
- `/students/new`
- `/students/[id]/edit`
- `/weekly`
- `/settings/admins`

Redirect unauthenticated users to `/login`. Redirect authenticated users away from `/login` to `/dashboard`.

---

## 6. UI/UX and Visual Design

### 6.1 Design direction

Create a **modern, minimal Islamic visual theme**. It should feel appropriate for a mosque/community Fajr attendance initiative, not like a generic corporate dashboard and not like a decorative religious poster.

Visual qualities:
- Calm and welcoming.
- Clean and uncluttered.
- Premium but simple.
- High readability.
- Subtle Islamic visual identity.
- Strong touch-friendly controls.

Avoid:
- Excessive Islamic patterns.
- Large decorative mosque illustrations.
- Heavy gold gradients.
- Too many colors.
- Tiny text.
- Dense data tables on mobile.
- Overloaded dashboards.
- Unnecessary animations.

### 6.2 Suggested color palette

Use design tokens/CSS variables. Do not scatter raw color values throughout components.

| Token | Suggested color | Usage |
|---|---|---|
| Primary | Deep emerald `#14532D` | Primary buttons, selected navigation |
| Primary dark | `#0B3D2E` | Header accents, dark surfaces |
| Secondary | Sage `#A7BFA8` | Soft highlights |
| Background | Warm off-white `#F8F7F2` | Main app background |
| Surface | `#FFFFFF` | Cards and sheets |
| Text | Deep charcoal `#1F2933` | Main text |
| Muted text | `#667085` | Secondary text |
| Present | `#15803D` | Present status |
| Absent | `#DC2626` | Absent status |
| Unmarked | `#64748B` | Unmarked status |
| Accent | Muted gold `#C5A15A` | Very limited decorative accents |

Use color contrast that meets WCAG AA for normal text and controls. Do not communicate attendance status using color alone; include text and/or a clear icon.

### 6.3 Islamic visual identity

- Use subtle geometric patterning only in limited areas, such as the login hero or a small dashboard header detail.
- A restrained crescent/star or geometric motif may be used as a small brand accent.
- Avoid using Qur'anic verses or hadith as decorative filler.
- Use the product name **Fajr Attendance** by default. Keep the name easy to change from one central configuration.
- Use a clean, legible sans-serif font. Prefer a high-quality system font stack or a freely available font with excellent mobile readability.
- Icons should be consistent, simple, and recognizable. Use Lucide icons if using an icon library.

### 6.4 Mobile-first layout

Design for a 360px-wide Android viewport first.

Requirements:
- No horizontal scrolling at 320px, 360px, 390px, or 412px widths.
- Use a single-column layout on phones.
- Use a fixed or sticky bottom navigation that respects device safe-area insets.
- Keep primary actions within comfortable thumb reach.
- Touch targets should be at least 44x44 CSS pixels; aim for 48px.
- Use cards with restrained radius and subtle borders/shadows.
- Use consistent spacing based on a 4px/8px spacing scale.
- Use responsive typography with clear hierarchy.
- Forms must use mobile-friendly input sizes and labels.
- Do not rely on hover states.
- Ensure dialogs, menus, and date pickers work well on touch devices.
- Avoid full-page reloads during routine interactions.
- Support portrait orientation as the primary experience.

### 6.5 Daily attendance interaction design

The daily attendance screen should be optimized for speed.

Suggested row:
- Student name on the left.
- Present and Absent segmented controls or a two-state action on the right.
- Current selection is clearly highlighted.
- Optional small status icon.
- No large student profile cards.

Recommended interaction:
- Tapping Present saves Present.
- Tapping Absent saves Absent.
- Tapping the already selected state should not create another record or unnecessary update.
- If a status is changed, save the change and update the attribution metadata.
- Show a small saving indicator or toast.
- Keep the selected date visible while scrolling, if practical.

### 6.6 Dashboard layout

Suggested order:
1. Compact header with product name and admin profile menu.
2. Greeting such as “Assalamu Alaikum” (optional and configurable).
3. Today's date.
4. Four compact statistic cards: Total, Present, Absent, Unmarked.
5. A prominent “Mark Today's Attendance” button.
6. A small weekly summary card.
7. Recent attendance activity only if it can be shown without clutter.

Do not use oversized hero sections that push the primary attendance action below the fold.

### 6.7 Student management UX

- Show a clean list with student name and address preview.
- Use a clear Add Student button.
- Keep edit/deactivate actions in a simple overflow menu or detail screen.
- Use confirmation dialogs for destructive or status-changing actions.
- Empty state should explain how to add the first student and include an Add Student action.

### 6.8 Accessibility

- Use semantic HTML.
- Associate form labels with inputs.
- Ensure keyboard navigation works.
- Provide visible focus states.
- Use accessible names for icon-only buttons.
- Do not rely on color alone for Present/Absent.
- Maintain readable contrast.
- Respect reduced-motion preferences.

### 6.9 UI quality bar

Do not stop at a functional but visually generic CRUD interface. The finished app must have:
- Consistent design tokens.
- Polished loading, empty, success, and error states.
- Consistent buttons, inputs, cards, badges, dialogs, and navigation.
- Carefully tuned spacing and typography.
- No clipped content or awkward wrapping on mobile.
- Clear feedback for every important user action.

---

## 7. Technical Architecture

### 7.1 Stack

Use:
- Next.js with App Router.
- TypeScript in strict mode.
- Tailwind CSS.
- MongoDB Atlas.
- Mongoose.
- A secure authentication implementation using a maintained library or carefully implemented server-side sessions.
- Zod for request and form validation.
- Lucide icons.
- Vercel for deployment.
- PWA manifest and installability support.

Use current stable, mutually compatible package versions at implementation time. Avoid unnecessary dependencies.

### 7.2 Application architecture

- Use server components by default.
- Use client components only where interaction or browser APIs require them.
- Keep database access server-side.
- Keep business logic out of UI components.
- Create reusable data-access and service functions.
- Validate all inputs on the server even if client validation exists.
- Use a centralized MongoDB connection helper that safely reuses connections during development/hot reload.
- Do not expose database credentials or secrets to the browser.
- Do not create a separate backend service unless there is a clear technical requirement.

Suggested structure:

```text
src/
  app/
    (auth)/
      login/
    (app)/
      dashboard/
      attendance/
      students/
      weekly/
      settings/
    api/
      auth/
      students/
      attendance/
      admins/
  components/
    layout/
    navigation/
    dashboard/
    attendance/
    students/
    weekly/
    ui/
  lib/
    auth/
    db/
    validations/
    dates/
    utils/
  models/
    Admin.ts
    Student.ts
    Attendance.ts
  services/
    student.service.ts
    attendance.service.ts
    dashboard.service.ts
    admin.service.ts
  config/
    app.ts
```

The exact structure may be adjusted if a cleaner App Router architecture is used.

---

## 8. MongoDB Data Models

Use Mongoose schemas with timestamps where appropriate.

### 8.1 Student

```ts
{
  _id: ObjectId,
  name: string,
  normalizedName: string,
  address?: string,
  isActive: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### 8.2 Admin

```ts
{
  _id: ObjectId,
  name: string,
  email: string,
  normalizedEmail: string,
  passwordHash: string,
  role: "owner" | "admin",
  isActive: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

Email must be unique. Do not return `passwordHash` from API responses.

### 8.3 Attendance

```ts
{
  _id: ObjectId,
  studentId: ObjectId,
  dateKey: string,
  status: "present" | "absent",
  createdBy: ObjectId,
  updatedBy: ObjectId,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:
- Unique compound index on `{ studentId: 1, dateKey: 1 }`.
- Index on `{ dateKey: 1 }`.
- Index on `{ studentId: 1, dateKey: 1 }` if required by query plans; do not add redundant indexes without reason.

Use an upsert or an equivalent atomic operation for attendance marking. Handle duplicate-key races gracefully.

### 8.4 Date and timezone handling

- Configure one application timezone centrally.
- Initial timezone should be `Asia/Karachi`.
- Store timestamps as UTC dates.
- Store a separate `dateKey` in `YYYY-MM-DD` format, calculated in the configured application timezone.
- Never derive the attendance date using the server's local timezone.
- Use the same date utility functions throughout the app.
- Define week boundaries as Monday 00:00 through Sunday 23:59:59 in `Asia/Karachi`.
- Test date behavior around UTC/local date boundaries.

### 8.5 Deactivation and historical data

- Deactivate students instead of deleting them.
- Keep old attendance records.
- Weekly and daily current attendance screens should default to active students.
- Historical reporting may include deactivated students if the selected date falls within their active period or if historical attendance exists. Make this behavior clear in the UI.

---

## 9. API Requirements

Use authenticated server-side route handlers or server actions with equivalent validation and authorization.

Suggested endpoints:

### Authentication
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

### Students
- `GET /api/students`
- `POST /api/students`
- `GET /api/students/:id`
- `PATCH /api/students/:id`
- `PATCH /api/students/:id/deactivate`
- `PATCH /api/students/:id/activate`

### Attendance
- `GET /api/attendance?date=YYYY-MM-DD`
- `PUT /api/attendance`
- `POST /api/attendance/bulk-present`
- `GET /api/attendance/weekly?weekStart=YYYY-MM-DD`

### Admins
- `GET /api/admins`
- `POST /api/admins`
- `PATCH /api/admins/:id/deactivate`

Every endpoint must:
- Require a valid authenticated session, except login and the protected initial owner setup.
- Validate ObjectIds and request payloads.
- Return predictable JSON response shapes.
- Use appropriate HTTP status codes.
- Avoid leaking stack traces, secrets, or internal database errors.
- Enforce owner-only admin-management operations.
- Ensure attendance updates are atomic and idempotent where possible.

---

## 10. Attendance and Statistics Rules

These rules are mandatory. Use one shared calculation/service layer so dashboard and weekly screens cannot disagree.

### Daily counts

For a selected date and active students:
- `total = number of active students`
- `present = number with a present record`
- `absent = number with an absent record`
- `unmarked = total - present - absent`

Ensure counts cannot become negative and cannot exceed total.

### Weekly per-student counts

For the selected Monday–Sunday week:
- `presentDays = number of present records`
- `absentDays = number of absent records`
- `unmarkedDays = 7 - presentDays - absentDays`, adjusted if the student was not active for the full week.
- `attendancePercentage = presentDays / (presentDays + absentDays) * 100`
- If the denominator is zero, display `—`.

For group weekly attendance:
- `groupPercentage = total present records / (total present records + total absent records) * 100`
- Exclude unmarked records.
- If no records are marked, display `—`.

Round displayed percentages to the nearest whole number unless a more useful display is evident.

Do not count dates in the future as unmarked days in a weekly summary. For the current week, calculate expected days only through the current local date. For past weeks, use the full Monday–Sunday week, while respecting each student's active period.

---

## 11. PWA Requirements

- Provide a valid web app manifest.
- Provide app name and short name: `Fajr Attendance`.
- Provide suitable app icons in required sizes.
- Set a theme color consistent with the emerald palette.
- Support Add to Home Screen on supported Android browsers.
- Use a standalone display mode.
- Ensure the installed app opens to the authenticated application.
- Do not cache private API responses or sensitive attendance data in a way that can expose one admin's data on a shared device.
- Offline attendance submission is not required in v1. Clearly show a connection or save error if a request cannot reach the server.

---

## 12. Security and Privacy

Student names and addresses are private information.

Mandatory requirements:
- HTTPS in production.
- Secure password hashing.
- HTTP-only, secure production cookies with appropriate same-site settings.
- Server-side authorization on every protected operation.
- Rate-limit login attempts.
- Validate and sanitize input.
- Do not log passwords, session tokens, database URLs, or sensitive student information.
- Keep MongoDB Atlas network access and database user permissions appropriately restricted.
- Use environment variables for secrets.
- Provide a safe logout flow.
- Do not expose admin or student data through public endpoints.
- Do not add analytics trackers or third-party advertising scripts.
- Use generic authentication errors that do not reveal whether an email exists.

Environment variables:

```env
MONGODB_URI=
AUTH_SECRET=
APP_TIMEZONE=Asia/Karachi
OWNER_SETUP_SECRET=
```

Use the exact variable names consistently. `OWNER_SETUP_SECRET` should only be required if the chosen initial owner setup mechanism uses it. Never commit `.env` files.

---

## 13. Error, Loading, and Empty States

Implement polished states for:
- Initial page loading.
- Dashboard data loading.
- Attendance save in progress.
- Attendance save failure.
- No students added yet.
- No attendance marked for the selected date.
- No attendance data for the selected week.
- Invalid login.
- Expired session.
- Network unavailable.
- Student not found.
- Unauthorized action.
- Admin deactivated.

Errors should be understandable and actionable. Avoid raw exception messages.

---

## 14. Testing and Acceptance Criteria

### Authentication
- [ ] Owner can be created securely without hardcoded credentials.
- [ ] Owner can sign in and sign out.
- [ ] Admin can sign in and sign out.
- [ ] Unauthenticated users cannot access private pages or APIs.
- [ ] Admin cannot create or deactivate other admins.
- [ ] Deactivated admin cannot continue using the application.

### Students
- [ ] Admin can add a student with a name and optional address.
- [ ] Admin can edit student details.
- [ ] Admin can deactivate and reactivate a student.
- [ ] Deactivated students are excluded from today's active attendance list.
- [ ] Historical attendance remains intact.

### Daily attendance
- [ ] Today's date is selected by default in Asia/Karachi.
- [ ] All active students appear.
- [ ] Admin can mark Present.
- [ ] Admin can mark Absent.
- [ ] Admin can change an existing status.
- [ ] A second admin sees the saved status.
- [ ] Repeated requests do not create duplicate records.
- [ ] Mark All Present works correctly.
- [ ] Unmarked is visually distinct from Absent.
- [ ] Attribution identifies the admin who last updated a record.

### Weekly and statistics
- [ ] Week starts Monday and ends Sunday.
- [ ] Previous/next week navigation works.
- [ ] Present, absent, and unmarked counts are correct.
- [ ] Attendance percentages exclude unmarked days.
- [ ] Future dates are not counted as unmarked in the current week.
- [ ] Dashboard counts match the attendance records.
- [ ] Empty-data states are handled correctly.

### Mobile UI/UX
- [ ] No horizontal overflow at 320px, 360px, 390px, and 412px widths.
- [ ] Bottom navigation is usable and does not cover page content.
- [ ] All important controls have at least 44px touch targets.
- [ ] Attendance can be marked comfortably with one hand.
- [ ] Forms and dialogs are usable on Android.
- [ ] Loading, success, and error feedback are visible.
- [ ] Text and controls have accessible contrast.
- [ ] Layout works in both portrait and desktop widths.

### Production readiness
- [ ] Production build succeeds.
- [ ] No secrets are exposed in client bundles.
- [ ] API routes enforce server-side authentication and authorization.
- [ ] MongoDB indexes are created safely.
- [ ] Date calculations use Asia/Karachi consistently.
- [ ] PWA manifest and icons are valid.
- [ ] README documents setup, environment variables, owner creation, and deployment.

---

## 15. Implementation Plan for Gemini 

Implement the application in clear phases. Do not attempt to build everything in one unstructured pass.

### Phase 1 — Project foundation
- Inspect the existing repository before changing files.
- Preserve useful existing setup if present.
- Set up Next.js, TypeScript, Tailwind, linting, and the chosen UI primitives.
- Establish design tokens and the responsive app shell.
- Create the MongoDB connection helper and Mongoose models.
- Add `.env.example` without real credentials.

### Phase 2 — Authentication and admin access
- Implement secure owner initialization.
- Implement login/logout/session validation.
- Add owner-managed admin creation and deactivation.
- Protect application routes and APIs.

### Phase 3 — Student management
- Build student list, add, edit, activate, and deactivate flows.
- Implement server validation and empty states.

### Phase 4 — Daily attendance
- Build the mobile-first attendance screen.
- Implement Present/Absent marking and updates.
- Implement atomic upsert and unique index behavior.
- Add Mark All Present.
- Add admin attribution and save feedback.

### Phase 5 — Dashboard and weekly reporting
- Implement shared statistics calculations.
- Build dashboard cards and actions.
- Build Monday–Sunday weekly navigation and summaries.
- Test date and timezone boundaries.

### Phase 6 — PWA and polish
- Add manifest and icons.
- Refine mobile layouts and touch interactions.
- Add loading, empty, error, and success states.
- Check accessibility and responsive behavior.

### Phase 7 — Verification and deployment
- Run lint, type checks, tests, and production build.
- Fix all errors.
- Verify all acceptance criteria.
- Document deployment to Vercel and MongoDB Atlas configuration.
- Provide a concise implementation summary and any required setup steps.

---

## 16. Instructions to Gemini 
Treat this PRD as the source of truth.

Before implementation:
1. Inspect the repository and identify its current framework, package manager, and existing conventions.
2. Report any conflicts between the repository and this PRD.
3. Do not overwrite existing working code without a reason.
4. If the repository is empty, scaffold the project using the stack specified above.

During implementation:
- Build the complete working application, not just mockups or static screens.
- Connect all screens to MongoDB-backed functionality.
- Do not use mock data in production paths.
- Do not leave TODOs or placeholder buttons for required features.
- Do not add unnecessary features beyond this PRD.
- Keep components small, reusable, and maintainable.
- Avoid overengineering.
- Do not put explanatory comments in source code.
- Use clear naming and strict TypeScript types.
- Handle errors explicitly.
- Keep secrets server-side.
- Make mobile UI/UX the primary quality priority.

After implementation:
- Run all available checks and a production build.
- Fix issues rather than merely listing them.
- Test the core flows with multiple administrator accounts.
- Provide exact environment variables and commands needed to run locally.
- Explain how to initialize the owner account.
- Explain how to deploy the app.
- List any remaining limitations honestly.

**Final delivery expectation:** A polished, fully functional, secure, mobile-first Fajr attendance PWA connected to the user's existing MongoDB Atlas cluster, ready for deployment and use by 2–3 administrators.
