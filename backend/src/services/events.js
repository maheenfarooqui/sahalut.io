import { EventEmitter } from "events";

// App ke andar ka event bus. Controllers yahan event emit karte hain,
// eventHandlers.js inhein sun kar notifications save + Socket.IO se live bhejta hai.
// Is tarah booking/payment code socket code par depend nahi karta.
export const appEvents = new EventEmitter();
appEvents.setMaxListeners(50);

export const EVENTS = Object.freeze({
  BOOKING_CREATED: "booking:created",
  BOOKING_STATUS_CHANGED: "booking:status",
  PROVIDER_REVIEWED: "provider:reviewed",
  PAYMENT_SUCCEEDED: "payment:succeeded",
  PAYMENT_REFUNDED: "payment:refunded",
});
