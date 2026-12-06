// Postman collection generator: node scripts/genPostman.mjs postman/Sahulat.postman_collection.json
import fs from "fs";

const out = process.argv[2];
const json = (o) => ({ mode: "raw", raw: JSON.stringify(o, null, 2), options: { raw: { language: "json" } } });
const bearer = (v) => ({ type: "bearer", bearer: [{ key: "token", value: `{{${v}}}`, type: "string" }] });
const noauth = { type: "noauth" };

function url(path, query = []) {
  const [p] = path.split("?");
  return {
    raw: `{{baseUrl}}${p}${query.length ? "?" + query.map((q) => `${q.key}=${q.value}`).join("&") : ""}`,
    host: ["{{baseUrl}}"],
    path: p.split("/").filter(Boolean),
    ...(query.length ? { query } : {}),
  };
}

function req(name, method, path, { auth = noauth, body, query, desc, test } = {}) {
  const headers = body?.mode === "raw" ? [{ key: "Content-Type", value: "application/json" }] : [];
  return {
    name,
    ...(test ? { event: [{ listen: "test", script: { type: "text/javascript", exec: test } }] } : {}),
    request: {
      method,
      auth,
      header: headers,
      ...(body ? { body } : {}),
      url: url(path, query || []),
      ...(desc ? { description: desc } : {}),
    },
  };
}

const saveToken = (varName) => [
  "const j = pm.response.json();",
  "pm.test('login ok', () => pm.response.to.have.status(200));",
  `if (j.token) { pm.collectionVariables.set('${varName}', j.token); console.log('${varName} saved, role =', j.user.role); }`,
];

const q = (key, value, disabled = false) => ({ key, value, ...(disabled ? { disabled: true } : {}) });

const idemPre = [
  "// Har nayi try ke liye naya key. 'Retry same key' request isi ko dobara bhejti hai.",
  "pm.collectionVariables.set('idempotencyKey', pm.variables.replaceIn('{{$guid}}'));",
];
const idemH = [{ key: "Idempotency-Key", value: "{{idempotencyKey}}" }];
function withHeaders(item, headers, pre) {
  item.request.header.push(...headers);
  if (pre) (item.event ||= []).push({ listen: "prerequest", script: { type: "text/javascript", exec: pre } });
  return item;
}
const collection = {
  info: {
    name: "Sahulat API (FemHack 2026)",
    description:
      "1) Collection Variables mein `seedPassword` = .env ka SEED_PASSWORD daalo (aur `adminInviteCode` = ADMIN_SIGNUP_CODE agar admin signup test karna ho).\n" +
      "2) `0. Auth > Login ...` teeno chalao: tokens khud save ho jate hain (adminToken, providerToken, customerToken).\n" +
      "3) Baqi requests apne role ka token khud use karti hain.\n" +
      "Demo order: 4 (provider list) -> 6 (create booking, provider Accept) -> 7 (pay, retry same key) -> 6 (On the way, In Progress, Completed) -> 7 (receipt) -> 9 (review) -> 8 (notifications) -> 10 (dashboard).\n" +
      "Socket.IO events Postman ke Socket.IO tab ya 'npm run demo' se dekh sakte ho (README dekho).",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  variable: [
    { key: "baseUrl", value: "http://localhost:3000/api" },
    { key: "seedPassword", value: "" },
    { key: "adminInviteCode", value: "" },
    { key: "adminToken", value: "" },
    { key: "providerToken", value: "" },
    { key: "customerToken", value: "" },
    { key: "newUserToken", value: "" },
    { key: "providerProfileId", value: "" },
    { key: "userId", value: "" },
    { key: "bookingId", value: "" },
    { key: "trackingNumber", value: "" },
    { key: "idempotencyKey", value: "" },
    { key: "notificationId", value: "" },
    { key: "bookingDate", value: "2026-12-09" },
  ],
  item: [
    {
      name: "0. Auth",
      item: [
        req("Login - Admin", "POST", "/users/login", {
          body: json({ email: "admin@sahulat.test", password: "{{seedPassword}}" }),
          test: saveToken("adminToken"),
        }),
        req("Login - Provider", "POST", "/users/login", {
          body: json({ email: "provider@sahulat.test", password: "{{seedPassword}}" }),
          test: saveToken("providerToken"),
        }),
        req("Login - Customer", "POST", "/users/login", {
          body: json({ email: "customer@sahulat.test", password: "{{seedPassword}}" }),
          test: saveToken("customerToken"),
        }),
        req("Me (customer)", "GET", "/users/me", { auth: bearer("customerToken") }),
        req("Logout", "POST", "/users/logout"),
      ],
    },
    {
      name: "1. Register (roles)",
      item: [
        req("Register - Customer", "POST", "/users/register", {
          body: json({ username: "test_customer_{{$randomInt}}", email: "c{{$randomInt}}@test.com", password: "secret123", role: "customer", phone: "03001234567", area: "DHA" }),
          test: saveToken("newUserToken"),
        }),
        req("Register - Provider", "POST", "/users/register", {
          body: json({ username: "test_provider_{{$randomInt}}", email: "p{{$randomInt}}@test.com", password: "secret123", role: "provider", area: "Clifton" }),
          test: saveToken("newUserToken"),
          desc: "Naya provider. Iske baad '2. Provider > Apply' newUserToken ke saath test kar sakte ho (auth tab mein token badal do).",
        }),
        req("Register - Admin WITH invite code (201)", "POST", "/users/register", {
          body: json({ username: "test_admin_{{$randomInt}}", email: "a{{$randomInt}}@test.com", password: "secret123", role: "admin", inviteCode: "{{adminInviteCode}}" }),
        }),
        req("Register - Admin WITHOUT code (expect 403)", "POST", "/users/register", {
          body: json({ username: "hacker_{{$randomInt}}", email: "h{{$randomInt}}@test.com", password: "secret123", role: "admin" }),
        }),
        req("Register - Invalid role (expect 400)", "POST", "/users/register", {
          body: json({ username: "x_{{$randomInt}}", email: "x{{$randomInt}}@test.com", password: "secret123", role: "superuser" }),
        }),
      ],
    },
    {
      name: "2. Provider (role = provider)",
      item: [
        req("Apply with documents", "POST", "/providers/apply", {
          auth: bearer("providerToken"),
          body: {
            mode: "formdata",
            formdata: [
              { key: "businessName", value: "Ali Plumbing Services", type: "text" },
              { key: "services", value: "S003,S002", type: "text", description: "Service codes (GET /providers/categories)" },
              { key: "areas", value: "Clifton,DHA", type: "text" },
              { key: "experienceYears", value: "5", type: "text" },
              { key: "hourlyRate", value: "1500", type: "text" },
              { key: "bio", value: "10 saal ka tajurba", type: "text" },
              { key: "cnicFront", type: "file", src: [], description: "JPG/PNG/WEBP/PDF - required" },
              { key: "cnicBack", type: "file", src: [], description: "required" },
              { key: "certificate", type: "file", src: [], description: "optional" },
            ],
          },
          test: [
            "const j = pm.response.json();",
            "if (j.profile) pm.collectionVariables.set('providerProfileId', j.profile._id);",
          ],
          desc: "Body > form-data mein teeno file fields par 'Select Files' karo. NOTE: seeded provider pehle se VERIFIED hai, isliye woh 409 dega. Fresh test ke liye '1. Register - Provider' se naya provider banao aur Auth tab mein {{newUserToken}} lagao.",
        }),
        req("My profile", "GET", "/providers/me", {
          auth: bearer("providerToken"),
          test: ["const j = pm.response.json();", "if (j.profile) pm.collectionVariables.set('providerProfileId', j.profile._id);"],
        }),
        req("Update my profile", "PATCH", "/providers/me", {
          auth: bearer("providerToken"),
          body: json({ hourlyRate: 1800, bio: "Updated bio", areas: ["Clifton", "DHA", "Saddar"] }),
        }),
        req("Customer tries to apply (expect 403)", "POST", "/providers/apply", {
          auth: bearer("customerToken"),
          body: { mode: "formdata", formdata: [{ key: "businessName", value: "x", type: "text" }, { key: "services", value: "S003", type: "text" }] },
        }),
      ],
    },
    {
      name: "3. Admin - Provider verification",
      item: [
        req("List applications", "GET", "/providers/admin/applications", {
          auth: bearer("adminToken"),
          query: [q("status", "pending"), q("service", "S003", true), q("q", "ali", true), q("page", "1")],
          test: ["const j = pm.response.json();", "if (j.applications?.length) pm.collectionVariables.set('providerProfileId', j.applications[0]._id);"],
        }),
        req("Get application (docs + history)", "GET", "/providers/admin/{{providerProfileId}}", { auth: bearer("adminToken") }),
        req("Verify provider", "PATCH", "/providers/admin/{{providerProfileId}}/verify", {
          auth: bearer("adminToken"),
          body: json({ note: "Documents OK" }),
        }),
        req("Reject provider", "PATCH", "/providers/admin/{{providerProfileId}}/reject", {
          auth: bearer("adminToken"),
          body: json({ reason: "CNIC photo is blurry" }),
        }),
        req("Provider tries to verify (expect 403)", "PATCH", "/providers/admin/{{providerProfileId}}/verify", { auth: bearer("providerToken") }),
      ],
    },
    {
      name: "4. Public - Verified providers (customer view)",
      item: [
        req("List verified providers", "GET", "/providers", {
          query: [q("service", "S003"), q("category", "Home Services", true), q("area", "DHA", true), q("q", "ali", true), q("sort", "rate", true), q("page", "1")],
          test: ["const j = pm.response.json();", "const ali = j.providers?.find(p => p.businessName === 'Ali Plumbing Services') || j.providers?.[0];", "if (ali) pm.collectionVariables.set('providerProfileId', ali._id);"],
        }),
        req("Get verified provider", "GET", "/providers/{{providerProfileId}}"),
        req("Categories", "GET", "/providers/categories"),
      ],
    },
    {
      name: "5. Admin - Users",
      item: [
        req("List users", "GET", "/users/admin/all", {
          auth: bearer("adminToken"),
          query: [q("role", "provider", true), q("q", "", true), q("page", "1")],
          test: ["const j = pm.response.json();", "const u = j.users?.find(x => x.role !== 'admin'); if (u) pm.collectionVariables.set('userId', u._id);"],
        }),
        req("Block user", "PATCH", "/users/admin/{{userId}}/status", { auth: bearer("adminToken"), body: json({ isActive: false }) }),
        req("Unblock user", "PATCH", "/users/admin/{{userId}}/status", { auth: bearer("adminToken"), body: json({ isActive: true }) }),
        req("Customer tries admin list (expect 403)", "GET", "/users/admin/all", { auth: bearer("customerToken") }),
        req("No token (expect 401)", "GET", "/users/admin/all"),
      ],
    },
    {
      name: "6. Bookings - lifecycle",
      item: [
        req("Create booking (customer)", "POST", "/bookings", {
          auth: bearer("customerToken"),
          body: json({ providerId: "{{providerProfileId}}", serviceCode: "S003", scheduledFor: "{{bookingDate}}", slot: "11:00", area: "DHA", address: "House 12, Phase 6", notes: "Kitchen sink leak" }),
          test: ["const j = pm.response.json();", "if (j.booking) { pm.collectionVariables.set('bookingId', j.booking._id); pm.collectionVariables.set('trackingNumber', j.booking.trackingNumber); }"],
          desc: "Pehle '4. Public > List verified providers' chalao (providerProfileId set hota hai = Ali Plumbing, jo S003/S002 aur DHA/Clifton serve karta hai). Har dafa naya slot ya bookingDate do, warna 409 (slot booked).",
        }),
        req("Same slot again (expect 409)", "POST", "/bookings", {
          auth: bearer("customerToken"),
          body: json({ providerId: "{{providerProfileId}}", serviceCode: "S003", scheduledFor: "{{bookingDate}}", slot: "11:00", area: "DHA" }),
        }),
        req("Provider tries to create (expect 403)", "POST", "/bookings", { auth: bearer("providerToken"), body: json({}) }),
        req("My bookings (customer)", "GET", "/bookings", { auth: bearer("customerToken"), query: [q("status", "Requested", true), q("page", "1")] }),
        req("My jobs (provider)", "GET", "/bookings", { auth: bearer("providerToken"), query: [q("status", "Requested"), q("sort", "scheduled", true)] }),
        req("All bookings (admin, filters)", "GET", "/bookings", {
          auth: bearer("adminToken"),
          query: [q("status", "Completed", true), q("category", "Health", true), q("service", "S003", true), q("area", "DHA", true), q("q", "SH-2026", true), q("from", "2026-01-01", true), q("to", "2026-12-31", true), q("page", "1"), q("limit", "20")],
        }),
        req("Booking detail (+ allowedNext)", "GET", "/bookings/{{bookingId}}", { auth: bearer("customerToken") }),
        req("Status history", "GET", "/bookings/{{bookingId}}/history", { auth: bearer("customerToken") }),
        req("Public track (no auth)", "GET", "/bookings/track/{{trackingNumber}}"),
        req("Customer tries Accept (expect 403)", "PATCH", "/bookings/{{bookingId}}/status", { auth: bearer("customerToken"), body: json({"status":"Accepted"}) }),
        req("1. Provider: Accept + quote", "PATCH", "/bookings/{{bookingId}}/status", { auth: bearer("providerToken"), body: json({"status":"Accepted","quotedPrice":1200}) }),
        req("2. Provider: On the way", "PATCH", "/bookings/{{bookingId}}/status", { auth: bearer("providerToken"), body: json({"status":"On the way"}) }),
        req("3. Provider: In Progress", "PATCH", "/bookings/{{bookingId}}/status", { auth: bearer("providerToken"), body: json({"status":"In Progress"}) }),
        req("4. Provider: Completed", "PATCH", "/bookings/{{bookingId}}/status", { auth: bearer("providerToken"), body: json({"status":"Completed","note":"Pipe replaced"}) }),
        req("Cancel (customer, Requested/Accepted only)", "PATCH", "/bookings/{{bookingId}}/status", { auth: bearer("customerToken"), body: json({"status":"Cancelled","reason":"Not at home"}) }),
        req("Cancel (admin, any active)", "PATCH", "/bookings/{{bookingId}}/status", { auth: bearer("adminToken"), body: json({"status":"Cancelled","reason":"Customer complaint"}) }),
      ],
    },
    {
      name: "7. Wallet & payments",
      item: [
        req("My wallet (balance + last 10)", "GET", "/wallet", { auth: bearer("customerToken") }),
        req("Wallet transactions", "GET", "/wallet/transactions", { auth: bearer("customerToken"), query: [q("type", "payment", true), q("page", "1")] }),
        withHeaders(req("Top up wallet (simulated)", "POST", "/wallet/topup", { auth: bearer("customerToken"), body: json({ amount: 5000 }) }), idemH, idemPre),
        withHeaders(req("Pay booking from wallet (new key)", "POST", "/payments/bookings/{{bookingId}}/pay", {
          auth: bearer("customerToken"),
          desc: "Provider ke Accept karne ke baad. Pre-request script naya Idempotency-Key banata hai.",
        }), idemH, idemPre),
        withHeaders(req("Retry SAME key (200 replayed, no double charge)", "POST", "/payments/bookings/{{bookingId}}/pay", { auth: bearer("customerToken") }), idemH),
        withHeaders(req("Pay again with a DIFFERENT key (expect 409)", "POST", "/payments/bookings/{{bookingId}}/pay", { auth: bearer("customerToken") }), [{ key: "Idempotency-Key", value: "{{$guid}}" }]),
        req("Receipt (with QR code)", "GET", "/payments/bookings/{{bookingId}}/receipt", { auth: bearer("customerToken") }),
        req("My payments (customer)", "GET", "/payments", { auth: bearer("customerToken") }),
        req("My earnings (provider)", "GET", "/payments", { auth: bearer("providerToken") }),
        req("All payments (admin, fraud flagged)", "GET", "/payments", { auth: bearer("adminToken"), query: [q("flagged", "true"), q("method", "JazzCash", true), q("status", "refunded", true)] }),
      ],
    },
    {
      name: "8. Notifications",
      item: [
        req("List (provider, unread)", "GET", "/notifications", {
          auth: bearer("providerToken"),
          query: [q("unread", "true"), q("page", "1")],
          test: ["const j = pm.response.json();", "if (j.notifications?.length) pm.collectionVariables.set('notificationId', j.notifications[0]._id);"],
        }),
        req("Unread count", "GET", "/notifications/unread-count", { auth: bearer("providerToken") }),
        req("Mark one as read", "PATCH", "/notifications/{{notificationId}}/read", { auth: bearer("providerToken") }),
        req("Mark all as read", "PATCH", "/notifications/read-all", { auth: bearer("providerToken") }),
        req("Customer tries provider's notification (expect 404)", "PATCH", "/notifications/{{notificationId}}/read", { auth: bearer("customerToken") }),
      ],
    },
    {
      name: "9. Reviews & availability (stretch)",
      item: [
        req("Review completed booking", "POST", "/bookings/{{bookingId}}/review", { auth: bearer("customerToken"), body: json({ rating: 5, comment: "Bohat acha kaam, time par aaye" }) }),
        req("Provider reviews (public)", "GET", "/providers/{{providerProfileId}}/reviews"),
        req("Provider availability (public)", "GET", "/providers/{{providerProfileId}}/availability", { query: [q("from", "{{bookingDate}}"), q("days", "7")] }),
        req("Set my availability (provider)", "PUT", "/providers/me/availability", {
          auth: bearer("providerToken"),
          body: json({ date: "{{bookingDate}}", slots: ["09:00", "11:00", "14:00"] }),
          desc: "NOTE: calendar set karne ke baad is provider ki bookings sirf inhi slots mein ban sakti hain.",
        }),
      ],
    },
    {
      name: "10. Admin dashboard & reports",
      item: [
        req("Dashboard (all)", "GET", "/admin/dashboard", { auth: bearer("adminToken") }),
        req("Dashboard (filtered)", "GET", "/admin/dashboard", { auth: bearer("adminToken"), query: [q("from", "2026-01-01"), q("to", "2026-12-31"), q("category", "Health"), q("area", "DHA"), q("service", "S007", true)] }),
        req("Export bookings CSV", "GET", "/admin/reports/bookings.csv", { auth: bearer("adminToken"), query: [q("status", "Completed", true), q("area", "DHA", true), q("from", "2026-11-01", true)] }),
        req("Export payments CSV", "GET", "/admin/reports/payments.csv", { auth: bearer("adminToken"), query: [q("flagged", "true", true), q("category", "Health", true)] }),
        req("Customer opens dashboard (expect 403)", "GET", "/admin/dashboard", { auth: bearer("customerToken") }),
      ],
    },
    { name: "Health", item: [req("Health", "GET", "/health")] },
  ],
};

fs.mkdirSync(out.replace(/[\\/][^\\/]+$/, ""), { recursive: true });
fs.writeFileSync(out, JSON.stringify(collection, null, 2));
console.log("written", out);
