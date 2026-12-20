// appEvents -> notifications (DB) + live socket events.
// Controllers sirf event emit karte hain; kis ko kya pohnchna hai yeh sab yahan hai.
import { appEvents, EVENTS } from "./events.js";
import { notify } from "./notification.service.js";
import slotWatchModel from "../models/slotWatch.model.js";
import { emitTo, rooms } from "../socket/io.js";
import { ROLES } from "../config/roles.js";
import { BOOKING_STATUS as S } from "../config/catalog.js";

const idOf = (v) => String(v?._id ?? v);

// Socket par bhejne ke liye chhota booking summary (poora document nahi)
function summary(booking) {
  return {
    _id: idOf(booking),
    trackingNumber: booking.trackingNumber,
    status: booking.status,
    service: booking.service?.name,
    area: booking.area,
    scheduledFor: booking.scheduledFor,
    slot: booking.slot,
    quotedPrice: booking.quotedPrice,
    paymentStatus: booking.paymentStatus,
    lastEvent: booking.statusHistory?.at(-1),
  };
}

// Listener ke andar error server ko crash na kare
const safe = (fn) => (payload) =>
  Promise.resolve(fn(payload)).catch((err) => console.error("[events]", err.message));

const STATUS_TEXT = {
  [S.ACCEPTED]: "accepted your booking",
  [S.ON_THE_WAY]: "is on the way",
  [S.IN_PROGRESS]: "has started the work",
  [S.COMPLETED]: "marked the job as completed",
  [S.CANCELLED]: "cancelled the booking",
};

appEvents.on(
  EVENTS.BOOKING_CREATED,
  safe(async ({ booking }) => {
    const data = { bookingId: booking._id, trackingNumber: booking.trackingNumber, status: booking.status };
    // Provider ko new-job alert (live + stored)
    emitTo(rooms.user(idOf(booking.provider)), "job:new", summary(booking));
    await notify(idOf(booking.provider), {
      type: "booking_created",
      title: "New job request",
      message: `${booking.service.name} in ${booking.area} on ${booking.scheduledFor.toISOString().slice(0, 10)} ${booking.slot}. Tracking ${booking.trackingNumber}`,
      data,
    });
    await notify(idOf(booking.customer), {
      type: "booking_created",
      title: "Booking requested",
      message: `Your booking ${booking.trackingNumber} was sent to the provider.`,
      data,
    });
    emitTo(rooms.role(ROLES.ADMIN), "admin:booking", { type: "created", booking: summary(booking) });
  })
);

appEvents.on(
  EVENTS.BOOKING_STATUS_CHANGED,
  safe(async ({ booking, from, to, by }) => {
    const payload = { ...summary(booking), from, to, by: { role: by.role, username: by.username } };
    const customerId = idOf(booking.customer);
    const providerId = idOf(booking.provider);

    // Live: booking room (jo tracking page khole baitha hai) + dono parties ke personal rooms
    emitTo([rooms.booking(idOf(booking)), rooms.user(customerId), rooms.user(providerId)], "booking:status", payload);
    emitTo(rooms.role(ROLES.ADMIN), "admin:booking", { type: "status", booking: payload });

    // Stored notification: jis ne change kiya usay nahi, doosri party(s) ko
    const data = { bookingId: booking._id, trackingNumber: booking.trackingNumber, status: to };
    const actor = by.role === ROLES.ADMIN ? "Sahulat support" : by.role === ROLES.PROVIDER ? "Your provider" : "The customer";
    const reason = to === S.CANCELLED && booking.cancelReason ? ` Reason: ${booking.cancelReason}` : "";
    const message = `${actor} ${STATUS_TEXT[to] || `changed status to ${to}`} (${booking.trackingNumber}).${reason}`;

    const targets = new Set([customerId, providerId]);
    if (by.role !== ROLES.ADMIN) targets.delete(by.id);
    for (const userId of targets) {
      await notify(userId, { type: "booking_status", title: `Booking ${to}`, message, data });
    }

    if (to === S.CANCELLED) await notifySlotWatchers(booking);
  })
);

// Cancel se slot khula: waitlist walon ko batao. Pehle aao pehle pao, booking unhein khud karni hai
// (slotKey unique index phir bhi double booking rokta hai).
async function notifySlotWatchers(booking) {
  if (!booking.slot || booking.scheduledFor <= new Date()) return;
  const date = new Date(booking.scheduledFor.getTime() + 5 * 36e5).toISOString().slice(0, 10); // Karachi date
  const slotKey = `${idOf(booking.provider)}|${date}|${booking.slot}`;
  const watchers = await slotWatchModel.find({ slotKey, notifiedAt: null }).lean();
  if (!watchers.length) return;
  await slotWatchModel.updateMany({ _id: { $in: watchers.map((w) => w._id) } }, { $set: { notifiedAt: new Date() } });

  const businessName = booking.providerProfile?.businessName || "Your provider";
  for (const w of watchers) {
    if (idOf(w.customer) === idOf(booking.customer)) continue;
    await notify(idOf(w.customer), {
      type: "slot_open",
      title: "Slot is open now",
      message: `${businessName} is free again on ${date} at ${booking.slot}. Book it before someone else does.`,
      data: { providerProfileId: w.providerProfile, serviceCode: w.serviceCode, date, slot: booking.slot },
    });
  }
}

appEvents.on(
  EVENTS.PROVIDER_REVIEWED,
  safe(async ({ profile }) => {
    const verified = profile.status === "verified";
    await notify(idOf(profile.user), {
      type: "provider_review",
      title: verified ? "You are verified!" : "Application rejected",
      message: verified
        ? "Your documents were approved. Customers can now see your Verified badge and book you."
        : `Your application was rejected. Reason: ${profile.rejectionReason}. You can re-apply with new documents.`,
    });
  })
);

appEvents.on(
  EVENTS.PAYMENT_SUCCEEDED,
  safe(async ({ payment, booking }) => {
    const data = { bookingId: booking._id, trackingNumber: booking.trackingNumber, status: booking.status };
    await notify(idOf(booking.customer), {
      type: "payment",
      title: "Payment successful",
      message: `PKR ${payment.amount} paid from your Sahulat Wallet for ${booking.trackingNumber}. Receipt ${payment.receiptNumber}.`,
      data,
    });
    await notify(idOf(booking.provider), {
      type: "payment",
      title: "Payment received",
      message: `Customer paid PKR ${payment.amount} for ${booking.trackingNumber}.`,
      data,
    });
    emitTo(rooms.booking(idOf(booking)), "booking:payment", { bookingId: idOf(booking), paymentStatus: "paid" });
  })
);

appEvents.on(
  EVENTS.PAYMENT_REFUNDED,
  safe(async ({ payment, booking }) => {
    await notify(idOf(booking.customer), {
      type: "refund",
      title: "Refund issued",
      message: `PKR ${payment.amount} refunded to your Sahulat Wallet for cancelled booking ${booking.trackingNumber}.`,
      data: { bookingId: booking._id, trackingNumber: booking.trackingNumber, status: booking.status },
    });
    emitTo(rooms.booking(idOf(booking)), "booking:payment", { bookingId: idOf(booking), paymentStatus: "refunded" });
  })
);
