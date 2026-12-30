# Fajr Attendance

Private, mobile-first web application (installable PWA) for managing daily and weekly Fajr prayer attendance for a local children's group.

## Features

- **Public View-Only Access & Admin-Only Editing**: Anyone with the link (e.g., your WhatsApp group) can view `/dashboard`, `/attendance`, and `/weekly` in read-only mode (with `noindex` set and student home addresses hidden). Signing in as an administrator unlocks attendance marking, student management, and owner-only admin management.
- **Daily & Weekly PNG Export (WhatsApp Ready)**: One-tap **Share PNG** button on Daily and Weekly screens generates a crisp 1080px summary card (excluding private addresses) and uses Android's native share sheet (or downloads a PNG file on desktop).
- **Administrator Authentication**: Email/password sign-in with bcrypt password hashing, HTTP-only same-site signed cookies, login rate limiting, and owner-managed administrator accounts (no public self-registration).
- **Student Management**: Add, edit, deactivate, and reactivate students (name and optional address), with duplicate-name confirmation and historical attendance preservation.
- **One-Tap Daily Attendance**: Mobile-first Present/Absent segmented controls with immediate saving, optimistic UI with rollback on error, **Mark All Present**, date picker, and last-updated administrator attribution.
- **Add a New Child While Marking**: **Add Student** on the attendance sheet asks only for a name and optional address, then saves the child as Present for the selected date. If the name already exists, it offers to mark that child instead (reactivating them if needed).
- **Present or Absent, Nothing Else**: Once any student is marked on a day, everyone else counts as Absent for that day until an admin taps them. Days nobody was marked, and days before a student joined (first marked or added), are not counted. Future dates cannot be marked, and **Clear Day** undoes a day marked by mistake.
- **Monday–Sunday Weekly Reporting**: Weekly navigation, per-student Present/Absent counts, attendance percentage, and tappable day-by-day drilldown.
- **Monthly Report**: `/monthly` is an Excel-style sheet (address, name, every day, total) that swipes or drags sideways, with **Share PNG** for WhatsApp and a **CSV** download for Excel or Google Sheets. Students who never came that month are left out. Addresses are shown to signed-in admins only and are never in the image or the CSV.
- **Streaks**: A flame badge above each name on the daily and weekly screens, and beside it on the monthly sheet, shows how many days in a row the student has been Present (from 3 days up). The shared PNGs show it beside the name. An Absent day ends the streak; a day nobody was marked does not. When looking at an earlier day, week, or month, it shows the streak as it stood then.
- **Regulars First**: Reports list the students with the most Present days first. The marking sheet uses the 30 days before the open date, so it does not reorder while marking.
- **Dashboard Summary**: At-a-glance active student count, today's Present/Absent counts, current week attendance percentage, and quick actions.
- **Installable PWA**: Web app manifest, standalone Android display mode, emerald theme color, and app icons.

## Tech Stack

- Next.js (App Router) + TypeScript (strict mode)
- Tailwind CSS v4
- MongoDB Atlas + Mongoose
- Zod validation
- Lucide icons
- Vitest + `mongodb-memory-server`

## Environment Variables

Copy `.env.example` to `.env.local` and provide values for:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/fajr_attendance?retryWrites=true&w=majority
AUTH_SECRET=replace-with-at-least-32-character-random-secret
APP_TIMEZONE=Asia/Karachi
OWNER_SETUP_SECRET=replace-with-strong-one-time-setup-secret
```

- `MONGODB_URI`: MongoDB Atlas connection string.
- `AUTH_SECRET`: Random secret of at least 32 characters used to sign session cookies.
- `APP_TIMEZONE`: IANA timezone used for all daily and weekly boundaries (defaults to `Asia/Karachi`).
- `OWNER_SETUP_SECRET`: Optional secret enabling the one-time web owner setup flow when no owner account exists yet. Leave unset in production if you initialize the owner via CLI.

Never commit `.env` or `.env.local`.

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and fill in your MongoDB Atlas URI and `AUTH_SECRET`.

3. Initialize the primary administrator (owner) account:

   **Option A — CLI (recommended):**

   ```bash
   npm run setup-owner
   ```

   You will be prompted for the owner's full name, email, and password (minimum 8 characters). This command only succeeds when no owner account exists.

   **Option B — Protected Web Setup:**

   Set `OWNER_SETUP_SECRET` in `.env.local`, start the app, open `/login`, and complete the one-time owner initialization form using your setup secret. Remove `OWNER_SETUP_SECRET` afterward if desired.

4. Start the development server:

   ```bash
   npm run dev
   ```

   Open `http://localhost:4000`.

## Scripts & Verification

```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint check
npm test            # Unit & MongoDB integration tests (Vitest)
npm run build       # Production Next.js build
```

## MongoDB Atlas Configuration

1. Create a database user with `readWrite` permissions scoped to your `fajr_attendance` database only.
2. Configure Network Access in MongoDB Atlas to allow connections from your deployment environment.
3. Indexes (`{ studentId: 1, dateKey: 1 }` unique and `{ dateKey: 1 }` on `attendances`, `{ normalizedEmail: 1 }` unique on `admins`) are automatically ensured by Mongoose.

## Deploying to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket and import it into Vercel.
2. Add the environment variables in **Project Settings → Environment Variables**:
   - `MONGODB_URI`
   - `AUTH_SECRET`
   - `APP_TIMEZONE=Asia/Karachi`
   - `OWNER_SETUP_SECRET` (only if you plan to run the one-time web setup; remove or leave empty after initializing the owner)
3. Deploy the project. Vercel serves the app over HTTPS, automatically enabling secure HTTP-only cookies and Android **Add to Home Screen** PWA installation.
4. Once deployed, sign in as the owner and open **Profile Menu → Manage Administrators** (`/settings/admins`) to create accounts for the other 1–2 trusted administrators.
