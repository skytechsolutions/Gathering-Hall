# Chamkani Gathering Hall

Private booking and staff-management app for Chamkani Gathering Hall. Staff and admins use it to manage customers, hold and confirm hall dates, and review the booking calendar. The app is built with Next.js, TypeScript, and Supabase.

## What the app does

- Sign-in for Admin and Staff accounts; there is no public registration.
- Customer records with contact and referral details.
- Booking search, date availability, calendar, and upcoming-event views.
- Tentative date holds and admin-managed booking confirmation.
- Admin tools for staff accounts and monthly booking reports.
- Supabase Row Level Security (RLS) policies to enforce access at the database level as well as in the app.

## Roles and permissions

| Capability | Admin | Staff |
| --- | :---: | :---: |
| View dashboard, bookings, customers, and upcoming events | Yes | Yes |
| Add customers and create booking holds | Yes | Yes |
| Create a booking directly as confirmed | Yes | No |
| Confirm, reject, cancel, edit, or delete bookings | Yes | No |
| Manage accounts and view monthly reports | Yes | No |

Admins sign in with their email. Staff sign in with the username assigned by an admin. Staff can create tentative holds, but cannot modify saved bookings; an admin must take action on a hold.

## Booking workflow

1. Sign in and open **Bookings**. Add the customer first from **Customers**, or enter a new customer as part of creating a booking.
2. Choose **New Booking**:
   - A **Hold** is tentative. It needs a customer and one to three candidate date/shift pairs. Event details can be added later.
   - An **Admin** can instead create a **Confirmed** booking immediately by entering the date, shift, event type, and event requirements.
   - A **Staff** booking is always a Hold.
3. An admin opens the booking list and chooses **Confirm** to enter event details and confirm a hold, or **Reject** if it will not proceed.
4. Confirmed bookings can be cancelled by an admin. Admins can also edit or delete bookings.

Only one active booking (Hold or Confirmed) can occupy a date and shift at a time. If a customer has several candidate dates on hold, each date is a separate booking; confirm the selected one and reject the others.

## Requirements

- Node.js and npm
- A Supabase project with a PostgreSQL database
- Supabase project URL, anon/public key, and service-role key

## Local setup

1. Clone the repository and install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from the example:

   ```bash
   cp .env.example .env.local
   ```

   Set the values for your Supabase project:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   NEXT_PUBLIC_APP_NAME="Chamkani Gathering Hall"
   ```

   Keep `.env.local` private and never commit the service-role key. Environment files are ignored by Git.

3. In the Supabase SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql) once against a new database. It creates the tables, constraints, helper functions, RLS policies, and initial lookup values used by the app. Do not rerun it on a database where the schema is already installed.

4. Create the first Admin account. There is no public sign-up, so this one-time bootstrap is needed before anyone can use the admin panel:

   ```bash
   npm run create-admin -- --email admin@hall.com --name "Hall Manager" --password "choose-a-strong-password"
   ```

   The command also accepts an optional `--phone "..."` argument. It reads `.env.local` and requires `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Use a password of at least eight characters.

5. Start the development server and open [http://localhost:3000](http://localhost:3000):

   ```bash
   npm run dev
   ```

The Admin can sign in with the email used above, then create Admin and Staff accounts from **Account → Staff Management**. New users should be given their login details securely.

## Day-to-day app navigation

- **Dashboard** (`/dashboard`): search bookings by date, customer name, or phone; check a date's availability and browse the calendar.
- **Bookings** (`/bookings`): review saved bookings and, if Admin, take booking actions.
- **Customers** (`/customers`): add and review customer records.
- **Upcoming** (`/dashboard/upcoming`): see upcoming events and the month summary.
- **Reports** (`/reports`): Admin-only monthly booking totals and breakdowns by shift and event type.
- **Staff Management** (`/admin`): Admin-only account creation, staff activation, password reset, and account deletion.
- **Account** (`/account`): change your password or sign out; Admins can also reach staff management and reports here.

## Development commands

```bash
npm run dev       # Start the local development server
npm run lint      # Run ESLint
npm test          # Run the test suite once
npm run test:watch # Run tests in watch mode
npm run build     # Build the production app
npm run start     # Serve a production build locally
```

## Project layout

```text
src/
  app/                 Next.js pages and route handlers
  components/          Shared UI components
  lib/
    admin/             Admin account actions
    auth/              Sign-in, session, password, and permission logic
    booking/           Booking actions, availability, and rules
    customers/         Customer data actions
    supabase/          Supabase browser/server clients
  proxy.ts             Protected-route session check
scripts/
  create-admin.ts      One-time first Admin bootstrap
supabase/
  schema.sql           Database schema, RLS policies, and lookup values
```

## Deployment

Deploy as a Node.js Next.js app (for example, on Vercel). Configure the same four environment variables from `.env.example` in the hosting provider, including the server-only `SUPABASE_SERVICE_ROLE_KEY`. Apply the database schema to the target Supabase project and create an initial Admin for that environment before handoff.

For password recovery, configure the Supabase project's authentication URL settings so the deployed app's `/auth/confirm` callback and reset-password page are allowed. Keep the service-role key server-side; never expose it as a `NEXT_PUBLIC_` variable.

## Tests

Unit tests cover booking rules and access permissions. Run them with `npm test`.
