// Live demo + end-to-end test: ek booking Requested se Completed tak, live socket updates ke saath.
// Usage: server chalao (npm run dev), phir doosre terminal mein:  npm run demo
// Optional: API_URL=http://localhost:3000 npm run demo
import "../src/config/env.js";
import crypto from "crypto";
import { io } from "socket.io-client";

const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 3000}`;
const API = `${BASE}/api`;
const PW = process.env.SEED_PASSWORD;

let passed = 0;
let failed = 0;
function check(name, cond, detail = "") {
  if (cond) { passed++; console.log(`  \x1b[32m✔\x1b[0m ${name}`); }
  else { failed++; console.log(`  \x1b[31m✘ ${name}\x1b[0m ${detail}`); }
}
const step = (t) => console.log(`\n\x1b[36m▶ ${t}\x1b[0m`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, { token, body, headers = {} } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get("content-type") || "";
  const data = type.includes("json") ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

async function login(email) {
  const r = await call("POST", "/users/login", { body: { email, password: PW } });
  if (!r.data.token) throw new Error(`Login failed for ${email}: ${r.data.message}`);
  return r.data.token;
}

// Socket connect + saare events record karo
function connect(token, label) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, { auth: { token }, transports: ["websocket"], reconnection: false });
    socket.events = [];
    socket.onAny((event, payload) => {
      socket.events.push({ event, payload });
      if (["job:new", "booking:status", "booking:payment"].includes(event)) {
        console.log(`     \x1b[90m[socket → ${label}] ${event} ${payload.status || payload.paymentStatus || ""} ${payload.trackingNumber || ""}\x1b[0m`);
      }
    });
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", reject);
  });
}
const got = (socket, event, pred = () => true) => socket.events.some((e) => e.event === event && pred(e.payload));
const waitFor = async (socket, event, pred, ms = 3000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (got(socket, event, pred)) return true; await sleep(50); }
  return false;
};

async function main() {
  if (!PW) throw new Error("SEED_PASSWORD .env mein chahiye");
  console.log(`Sahulat demo flow against ${API}`);

  step("Login (3 roles) + JWT sockets");
  const [A, P, C, C2] = await Promise.all([
    login("admin@sahulat.test"),
    login("provider@sahulat.test"),
    login("customer@sahulat.test"),
    login("areeba.memon1@example.pk"),
  ]);
  const noAuth = await connect(null, "x").then(() => false).catch((e) => e.message);
  check("socket without token is rejected", typeof noAuth === "string" && noAuth.includes("Unauthorized"), noAuth);
  const badAuth = await connect("abc.def.ghi", "x").then(() => false).catch((e) => e.message);
  check("socket with invalid token is rejected", typeof badAuth === "string", badAuth);
  const [sC, sP, sA, sC2] = await Promise.all([connect(C, "customer"), connect(P, "provider"), connect(A, "admin"), connect(C2, "customer2")]);
  await sleep(300);
  check("connected event carries unread count", got(sC, "connected", (p) => typeof p.unreadCount === "number"));

  step("Customer books a verified provider");
  const providers = await call("GET", "/providers?q=Ali%20Plumbing");
  const providerId = providers.data.providers?.[0]?._id;
  check("verified provider found (Verified badge)", providers.data.providers?.[0]?.isVerified === true);

  const date = new Date(Date.now() + 5 * 36e5 + 2 * 864e5).toISOString().slice(0, 10);
  const book = async (token, slotStart = 8) => {
    for (let h = slotStart; h < 22; h++) {
      const slot = `${String(h).padStart(2, "0")}:${crypto.randomInt(0, 6)}0`;
      const r = await call("POST", "/bookings", { token, body: { providerId, serviceCode: "S003", scheduledFor: date, slot, area: "DHA", address: "House 12, Phase 6", notes: "Demo booking" } });
      if (r.status === 201) return r.data.booking;
      if (r.status !== 409) throw new Error(r.data.message);
    }
    throw new Error("No free slot found");
  };
  const booking = await book(C);
  console.log(`     booking ${booking.trackingNumber} (${booking.status}) ${date} ${booking.slot}`);
  check("tracking number format SH-YYYY-NNNN", /^SH-\d{4}-\d{4,}$/.test(booking.trackingNumber));
  check("provider got live new-job alert", await waitFor(sP, "job:new", (p) => p.trackingNumber === booking.trackingNumber));
  check("provider got stored notification (live)", await waitFor(sP, "notification:new", (p) => p.notification.data?.trackingNumber === booking.trackingNumber));
  check("admin room got booking event", await waitFor(sA, "admin:booking", (p) => p.booking.trackingNumber === booking.trackingNumber));

  const sub = await new Promise((r) => sC.emit("booking:subscribe", { bookingId: booking._id }, r));
  check("customer can subscribe to own booking room", sub.ok === true);
  const sub2 = await new Promise((r) => sC2.emit("booking:subscribe", { bookingId: booking._id }, r));
  check("other customer cannot subscribe (ownership)", sub2.ok === false && sub2.message === "Forbidden");

  step("Payment before acceptance is blocked");
  const early = await call("POST", `/payments/bookings/${booking._id}/pay`, { token: C, headers: { "Idempotency-Key": crypto.randomUUID() } });
  check("pay before accept -> 409", early.status === 409, early.data.message);
  const noKey = await call("POST", `/payments/bookings/${booking._id}/pay`, { token: C });
  check("pay without Idempotency-Key -> 400", noKey.status === 400);

  step("Provider accepts with final quote");
  const acc = await call("PATCH", `/bookings/${booking._id}/status`, { token: P, body: { status: "Accepted", quotedPrice: 1500 } });
  check("accepted, quote 1500", acc.data.booking?.status === "Accepted" && acc.data.booking.quotedPrice === 1500, acc.data.message);
  check("customer saw live 'Accepted'", await waitFor(sC, "booking:status", (p) => p._id === booking._id && p.status === "Accepted"));

  step("Wallet payment with idempotency");
  const before = (await call("GET", "/wallet", { token: C })).data.wallet.balance;
  const key = crypto.randomUUID();
  const pay1 = await call("POST", `/payments/bookings/${booking._id}/pay`, { token: C, headers: { "Idempotency-Key": key } });
  check("first pay -> 201", pay1.status === 201, pay1.data.message);
  const pay2 = await call("POST", `/payments/bookings/${booking._id}/pay`, { token: C, headers: { "Idempotency-Key": key } });
  check("retry same key -> 200 replayed, same receipt", pay2.status === 200 && pay2.data.replayed && pay2.data.payment.receiptNumber === pay1.data.payment.receiptNumber);
  const pay3 = await call("POST", `/payments/bookings/${booking._id}/pay`, { token: C, headers: { "Idempotency-Key": crypto.randomUUID() } });
  check("different key on paid booking -> 409 (no double charge)", pay3.status === 409, pay3.data.message);
  const after = (await call("GET", "/wallet", { token: C })).data.wallet.balance;
  check(`wallet charged exactly once (${before} -> ${after})`, before - after === 1500);
  check("customer + provider notified of payment", await waitFor(sP, "notification:new", (p) => p.notification.type === "payment"));

  step("Race: 5 parallel pays with the SAME key on a new booking");
  const b2 = await book(C, 14);
  await call("PATCH", `/bookings/${b2._id}/status`, { token: P, body: { status: "Accepted", quotedPrice: 1000 } });
  const w0 = (await call("GET", "/wallet", { token: C })).data.wallet.balance;
  const raceKey = crypto.randomUUID();
  const race = await Promise.all(Array.from({ length: 5 }, () => call("POST", `/payments/bookings/${b2._id}/pay`, { token: C, headers: { "Idempotency-Key": raceKey } })));
  const codes = race.map((r) => r.status).sort();
  const w1 = (await call("GET", "/wallet", { token: C })).data.wallet.balance;
  check(`exactly one 201, rest 200 replayed [${codes}]`, codes.filter((c) => c === 201).length === 1 && codes.filter((c) => c === 200).length === 4);
  check(`wallet debited once (${w0} -> ${w1})`, w0 - w1 === 1000);
  check("all responses share one receipt", new Set(race.map((r) => r.data.payment?.receiptNumber)).size === 1);

  step("Insufficient balance");
  const b3 = await book(C2, 9);
  await call("PATCH", `/bookings/${b3._id}/status`, { token: P, body: { status: "Accepted" } });
  const poor = await call("POST", `/payments/bookings/${b3._id}/pay`, { token: C2, headers: { "Idempotency-Key": crypto.randomUUID() } });
  check("empty wallet -> 402", poor.status === 402, poor.data.message);
  const foreign = await call("POST", `/payments/bookings/${booking._id}/pay`, { token: C2, headers: { "Idempotency-Key": crypto.randomUUID() } });
  check("paying someone else's booking -> 403/409", [403, 409].includes(foreign.status));

  step("Provider drives job to completion (live)");
  for (const s of ["On the way", "In Progress", "Completed"]) {
    const r = await call("PATCH", `/bookings/${booking._id}/status`, { token: P, body: { status: s } });
    check(`provider -> ${s}`, r.data.booking?.status === s, r.data.message);
    check(`customer saw live '${s}'`, await waitFor(sC, "booking:status", (p) => p._id === booking._id && p.status === s));
  }
  const hist = await call("GET", `/bookings/${booking._id}/history`, { token: C });
  check("history has 5 steps in order", hist.data.history.map((h) => h.status).join(">") === "Requested>Accepted>On the way>In Progress>Completed");

  step("Receipt + public tracking (QR)");
  const rc = await call("GET", `/payments/bookings/${booking._id}/receipt`, { token: C });
  check("receipt with RC number and QR code", /^RC-\d{4}-\d{4,}$/.test(rc.data.receipt?.receiptNumber) && rc.data.receipt.qrCode.startsWith("data:image/png;base64,"));
  const rcOther = await call("GET", `/payments/bookings/${booking._id}/receipt`, { token: C2 });
  check("other customer cannot read receipt", rcOther.status === 403);
  const track = await call("GET", `/bookings/track/${booking.trackingNumber}`);
  check("public tracking hides personal data", track.data.status === "Completed" && !JSON.stringify(track.data).includes("customer@sahulat.test") && track.data.quotedPrice === undefined);

  step("Review + rating aggregation");
  const rv = await call("POST", `/bookings/${booking._id}/review`, { token: C, body: { rating: 5, comment: "Bohat acha kaam, time par aaye" } });
  check("review created, provider rating recomputed", rv.status === 201 && rv.data.provider.ratingCount >= 1, rv.data.message);
  const rv2 = await call("POST", `/bookings/${booking._id}/review`, { token: C, body: { rating: 1 } });
  check("second review on same booking -> 409", rv2.status === 409);
  const rv3 = await call("POST", `/bookings/${b2._id}/review`, { token: C, body: { rating: 4 } });
  check("review on non-completed booking -> 409", rv3.status === 409);

  step("Cancel a PAID booking -> automatic wallet refund");
  const wBefore = (await call("GET", "/wallet", { token: C })).data.wallet.balance;
  const cancel = await call("PATCH", `/bookings/${b2._id}/status`, { token: C, body: { status: "Cancelled", reason: "Plans changed" } });
  check("customer cancelled accepted booking", cancel.data.booking?.status === "Cancelled", cancel.data.message);
  await waitFor(sC, "notification:new", (p) => p.notification.type === "refund");
  const wAfter = (await call("GET", "/wallet", { token: C })).data.wallet.balance;
  check(`refund credited (${wBefore} -> ${wAfter})`, wAfter - wBefore === 1000);
  const rc2 = await call("GET", `/payments/bookings/${b2._id}/receipt`, { token: C });
  check("receipt now shows refunded", rc2.data.receipt?.status === "refunded");
  await call("PATCH", `/bookings/${b3._id}/status`, { token: C2, body: { status: "Cancelled", reason: "Demo cleanup" } });

  step("Notifications: unread count + mark as read");
  const n1 = await call("GET", "/notifications?unread=true", { token: P });
  check(`provider has unread notifications (${n1.data.unreadCount})`, n1.data.unreadCount > 0);
  const first = n1.data.notifications[0];
  const mr = await call("PATCH", `/notifications/${first._id}/read`, { token: P });
  check("mark one read -> count decreases", mr.data.unreadCount === n1.data.unreadCount - 1);
  const steal = await call("PATCH", `/notifications/${first._id}/read`, { token: C2 });
  check("cannot mark someone else's notification -> 404", steal.status === 404);
  const all = await call("PATCH", "/notifications/read-all", { token: P });
  check("read-all -> 0 unread", all.data.unreadCount === 0 && (await call("GET", "/notifications/unread-count", { token: P })).data.unreadCount === 0);
  check("live unread count pushed to provider socket", await waitFor(sP, "notification:count", (p) => p.unreadCount === 0));

  step("Admin dashboard + CSV export");
  const dash = await call("GET", "/admin/dashboard", { token: A });
  const d = dash.data;
  check(`bookings total ${d.bookings?.total}, revenue PKR ${d.revenue?.total}`, d.bookings?.total > 8000 && d.revenue?.total > 0);
  check("by status / category / area present", Object.keys(d.bookings.byStatus).length >= 5 && Object.keys(d.bookings.byCategory).length === 4 && Object.keys(d.bookings.byArea).length >= 12);
  check(`fraud flagged: ${d.revenue.flaggedFraud.count}`, d.revenue.flaggedFraud.count === 59);
  const dashF = await call("GET", "/admin/dashboard?category=Health&area=DHA&from=2026-01-01&to=2026-12-31", { token: A });
  check(`filtered dashboard (Health, DHA, 2026): ${dashF.data.bookings?.total} bookings`, dashF.data.bookings?.total > 0 && dashF.data.bookings.total < d.bookings.total);
  check("customer cannot open dashboard -> 403", (await call("GET", "/admin/dashboard", { token: C })).status === 403);
  const csv = await call("GET", "/admin/reports/bookings.csv?status=Completed&area=DHA", { token: A });
  const lines = String(csv.data).trim().split("\n");
  check(`bookings CSV (${lines.length - 1} rows)`, csv.headers.get("content-type").includes("text/csv") && lines[0].includes("tracking_number") && lines.length > 10);

  step("Availability calendar (slot conflicts prevented)");
  const p1 = await call("GET", "/providers?service=S004&limit=50");
  const withCal = [];
  for (const pr of p1.data.providers) {
    const av = await call("GET", `/providers/${pr._id}/availability?from=${new Date(Date.now() + 5 * 36e5 + 864e5).toISOString().slice(0, 10)}&days=7`);
    if (av.data.hasCalendar) { withCal.push({ pr, av: av.data }); break; }
  }
  check("imported provider has a calendar", withCal.length === 1);
  if (withCal.length) {
    const { pr, av } = withCal[0];
    const freeDay = av.days.find((x) => x.date > new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10) && x.slots.some((s) => !s.booked));
    const area = pr.areas[0];
    const off = await call("POST", "/bookings", { token: C, body: { providerId: pr._id, serviceCode: "S004", scheduledFor: freeDay.date, slot: "23:30", area } });
    check("slot outside calendar -> 409 with available slots", off.status === 409 && Array.isArray(off.data.availableSlots), off.data.message);
    const slot = freeDay.slots.find((s) => !s.booked).slot;
    // Do customers ek hi waqt ek hi slot: ek jeetta hai, doosre ko 409 + options
    const body = { providerId: pr._id, serviceCode: "S004", scheduledFor: freeDay.date, slot, area };
    const [r1, r2] = await Promise.all([call("POST", "/bookings", { token: C, body }), call("POST", "/bookings", { token: C2, body })]);
    const [ok, lost] = r1.status === 201 ? [r1, r2] : [r2, r1];
    const [winTok, loseTok, loseSock] = r1.status === 201 ? [C, C2, sC2] : [C2, C, sC];
    check(`same slot, 2 customers at once -> 201 + 409 [${r1.status}, ${r2.status}]`, ok.status === 201 && lost.status === 409, lost.data.message);
    check("409 says SLOT_UNAVAILABLE and offers waitlist", lost.data.code === "SLOT_UNAVAILABLE" && lost.data.canWaitlist === true);
    check("409 availableSlots excludes the taken slot", Array.isArray(lost.data.availableSlots) && !lost.data.availableSlots.includes(slot));
    check(
      `409 alternatives: ${lost.data.alternatives?.length} other provider(s), same area first, then best rated`,
      Array.isArray(lost.data.alternatives) &&
        lost.data.alternatives.every((a, i, arr) => {
          const prev = arr[i - 1];
          if (String(a._id) === String(pr._id)) return false;
          if (!prev) return true;
          if (prev.sameArea !== a.sameArea) return prev.sameArea && !a.sameArea; // area wale pehle
          return prev.ratingAvg >= a.ratingAvg;
        })
    );
    const av2 = await call("GET", `/providers/${pr._id}/availability?from=${freeDay.date}&days=1`);
    check("slot now shows booked:true", av2.data.days[0].slots.find((s) => s.slot === slot)?.booked === true);

    const wl = await call("POST", "/bookings/waitlist", { token: loseTok, body });
    check("loser joins waitlist -> 201", wl.status === 201, wl.data.message);
    if (ok.data.booking) await call("PATCH", `/bookings/${ok.data.booking._id}/status`, { token: winTok, body: { status: "Cancelled", reason: "Demo cleanup" } });
    check("waitlisted customer notified when slot opens", await waitFor(loseSock, "notification:new", (p) => p.notification.type === "slot_open" && p.notification.data?.slot === slot));
  }

  [sC, sP, sA, sC2].forEach((s) => s.close());
  console.log(`\n${failed ? "\x1b[31m" : "\x1b[32m"}${passed} passed, ${failed} failed\x1b[0m`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((err) => {
  console.error("Demo crashed:", err);
  process.exit(1);
});
