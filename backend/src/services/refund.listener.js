// Paid booking cancel ho to wallet mein khud refund (policy: refund original method mein)
import { appEvents, EVENTS } from "./events.js";
import { refundBooking } from "./wallet.service.js";
import { BOOKING_STATUS as S } from "../config/catalog.js";

appEvents.on(EVENTS.BOOKING_STATUS_CHANGED, ({ booking, to }) => {
  if (to !== S.CANCELLED || booking.paymentStatus !== "paid") return;
  refundBooking(booking._id).catch((err) => console.error("[refund]", err.message));
});
