/**
 * Sign-in refresh, digit-only phone numbers, and the Recycle Bin for customers and staff.
 * Runs against a running backend and a LOCAL database; throwaway users are removed at the end.
 *
 *   PORT=5055 npm run dev                  (terminal 1)
 *   npx tsx tests/session-recyclebin.test.ts   (terminal 2)
 */
import "../src/config/env.js";
import { prisma } from "../src/config/prisma.js";

const BASE = process.env.TEST_BASE_URL || "http://localhost:5055/api";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || "")) {
  throw new Error("Refusing to run: DATABASE_URL is not a local database.");
}

const stamp = Date.now();
const email = `test-bin-${stamp}@example.test`;
const staffEmail = `test-bin-staff-${stamp}@example.test`;
const password = "TestPass123";

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra?: unknown) {
  if (ok) passed++;
  else failed++;
  console.log(`  ${ok ? "✓" : "✗"} ${name}`, !ok && extra !== undefined ? JSON.stringify(extra) : "");
}

async function call(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json: any = await res.json().catch(() => null);
  return { status: res.status, data: json?.data, message: json?.message as string | undefined, json };
}

async function main() {
  console.log("\n[1] Phone numbers cannot contain letters");
  const bad = await call("POST", "/auth/register", { name: "Bin Owner", email, phone: "03ab1234567", password });
  check("sign-up with letters is rejected", bad.status === 400, bad.json);
  const reg = await call("POST", "/auth/register", { name: "Bin Owner", email, phone: "0312-3456789", password });
  check("sign-up with digits and a dash works", reg.status === 201, reg.json);

  console.log("\n[2] Session refresh without cookies");
  const login = await call("POST", "/auth/login", { email, password });
  check("login returns a refresh token", Boolean(login.data?.refreshToken), login.json);
  const first = login.data.refreshToken as string;
  const refreshed = await call("POST", "/auth/refresh", { refreshToken: first });
  check("refresh works from the body alone", refreshed.status === 200 && Boolean(refreshed.data?.token), refreshed.json);
  check("refresh rotates the token", Boolean(refreshed.data?.refreshToken) && refreshed.data.refreshToken !== first);
  check("a used refresh token is refused", (await call("POST", "/auth/refresh", { refreshToken: first })).status === 401);
  const token = refreshed.data.token as string;
  check("the new access token works", (await call("GET", "/auth/me", undefined, token)).status === 200);

  const badProfile = await call("PUT", "/auth/profile", { phone: "abcdefghij" }, token);
  check("profile rejects letters in phone", badProfile.status === 400, badProfile.json);
  const goodProfile = await call("PUT", "/auth/profile", { name: "Bin Owner Two", phone: "+92 300 1234567" }, token);
  check("profile saves name and phone", goodProfile.data?.user?.name === "Bin Owner Two", goodProfile.json);

  console.log("\n[3] Booking delete and cancel rules");
  const hall = await call(
    "POST",
    "/halls",
    { name: "Bin Test Hall", city: "Peshawar", area: "City", address: "Test address 1", capacity: 100, priceWeekday: 0, priceWeekend: 0 },
    token
  );
  const hallId = hall.data?.hall?.id;
  check("hall created", Boolean(hallId), hall.json);

  const phone = `0311${String(stamp).slice(-7)}`;
  const book = (eventDate: string, advanceAmount: number) =>
    call(
      "POST",
      "/bookings",
      { hallId, customerName: "Bin Customer", customerPhone: phone, eventDate, totalAmount: 100000, advanceAmount, status: "CONFIRMED" },
      token
    );
  const badBooking = await call(
    "POST",
    "/bookings",
    { hallId, customerName: "Bin Customer", customerPhone: "phone123", eventDate: "2031-01-09", totalAmount: 1000 },
    token
  );
  check("booking rejects letters in phone", badBooking.status === 400, badBooking.json);
  const half = await book("2031-01-10", 50000);
  const full = await book("2031-01-11", 100000);
  const unpaid = await book("2031-01-12", 0);
  check("three bookings created", [half, full, unpaid].every((b) => b.status === 201), [half.json, full.json, unpaid.json]);
  const idOf = (r: any) => r.data?.booking?.id ?? r.data?.id;

  const list = async (query = "") => (await call("GET", `/customers${query}`, undefined, token)).data?.customers ?? [];
  const bin = async () => (await call("GET", "/bookings/recycle-bin", undefined, token)).data?.bookings ?? [];
  const remove = (r: any) => call("DELETE", `/bookings/${idOf(r)}`, undefined, token);
  const cancel = (r: any) => call("PATCH", `/bookings/${idOf(r)}/cancel`, { reason: "Test cancel", confirmed: true }, token);

  const customer = (await list())[0];
  check("customer is listed", customer?.name === "Bin Customer", customer);
  const ledgerDelete = await call("DELETE", `/customers/${customer.id}`, undefined, token);
  check("a customer ledger cannot be deleted", ledgerDelete.status === 404 && (await list()).length === 1, ledgerDelete.json);

  check("half paid booking cannot be deleted", (await remove(half)).status >= 400);
  check("fully paid booking cannot be deleted", (await remove(full)).status >= 400);
  check("fully paid booking cannot be cancelled", (await cancel(full)).status >= 400);
  check("live booking cannot be deleted forever", (await call("DELETE", `/bookings/${idOf(full)}/permanent`, undefined, token)).status >= 400);
  check("nothing reached the Recycle Bin", (await bin()).length === 0);

  check("unpaid booking can be deleted", (await remove(unpaid)).status === 200);
  check("half paid booking can be cancelled", (await cancel(half)).status === 200);
  check("cancelled booking can be deleted", (await remove(half)).status === 200);
  check("both deleted bookings are in the Recycle Bin", (await bin()).length === 2);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  check("customer shows for the day the booking was added", (await list(`?startDate=${today}&endDate=${today}`)).length === 1);
  check("customer is hidden on another day", (await list("?startDate=2020-01-01&endDate=2020-01-01")).length === 0);

  await call("DELETE", "/customers/cleanup/inactive", undefined, token);
  check("Refresh cleanup does not empty the Recycle Bin", (await bin()).length === 2);
  const [one, two] = await bin();
  const restored = await call("POST", `/bookings/${one.id}/restore`, undefined, token);
  check("a booking can be restored", restored.status === 200, restored.json);
  const purged = await call("DELETE", `/bookings/${two.id}/permanent`, undefined, token);
  check("a binned booking can be deleted forever", purged.status === 200, purged.json);
  check("the customer survives while another booking exists", (await list()).length === 1);

  console.log("\n[4] Deleted staff go to the Recycle Bin");
  const made = await call("POST", "/staff", { name: "Bin Staff", email: staffEmail, password, phone: "0300-0000001" }, token);
  const staffId = made.data?.staff?.id;
  check("staff created", Boolean(staffId), made.json);
  const badStaff = await call("POST", "/staff", { name: "Bad", email: `x-${staffEmail}`, password, phone: "abc" }, token);
  check("staff phone rejects letters", badStaff.status === 400, badStaff.json);

  const staffList = async () => (await call("GET", "/staff", undefined, token)).data?.staff ?? [];
  const staffBin = async () => (await call("GET", "/staff/recycle-bin", undefined, token)).data?.staff ?? [];
  check("staff delete succeeds", (await call("DELETE", `/staff/${staffId}`, undefined, token)).status === 200);
  check("staff leaves the list", (await staffList()).length === 0);
  check("staff is in the Recycle Bin", (await staffBin()).length === 1);
  check("deleted staff cannot sign in", (await call("POST", "/auth/login", { email: staffEmail, password })).status === 403);
  const again = await call("POST", "/staff", { name: "Bin Staff", email: staffEmail, password }, token);
  check("re-using the email explains the Recycle Bin", again.status === 409 && /Recycle Bin/.test(again.message ?? ""), again.json);
  check("restore succeeds", (await call("POST", `/staff/${staffId}/restore`, undefined, token)).status === 200);
  check("restored staff can sign in", (await call("POST", "/auth/login", { email: staffEmail, password })).status === 200);
  check("an active staff account cannot be purged", (await call("DELETE", `/staff/${staffId}/permanent`, undefined, token)).status === 404);
  await call("DELETE", `/staff/${staffId}`, undefined, token);
  check("delete forever works", (await call("DELETE", `/staff/${staffId}/permanent`, undefined, token)).status === 200);
  check("Recycle Bin is empty", (await staffBin()).length === 0);

  console.log("\n[5] Sign out ends the session");
  const last = (await call("POST", "/auth/login", { email, password })).data.refreshToken;
  await call("POST", "/auth/logout", { refreshToken: last });
  check("refresh after sign out is refused", (await call("POST", "/auth/refresh", { refreshToken: last })).status === 401);
}

async function cleanup() {
  const owner = await prisma.user.findUnique({ where: { email } });
  if (!owner) return;
  const where = { hall: { ownerId: owner.id } };
  await prisma.booking.deleteMany({ where });
  await prisma.customer.deleteMany({ where: { ownerId: owner.id } });
  await prisma.user.delete({ where: { id: owner.id } });
}

main()
  .catch((err) => {
    failed++;
    console.error(err);
  })
  .finally(async () => {
    await cleanup().catch((e) => console.error("cleanup:", e.message));
    await prisma.$disconnect();
    console.log(`\n${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  });
