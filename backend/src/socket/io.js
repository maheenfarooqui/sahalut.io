// Socket.IO instance ka holder. Server start par set hota hai.
// Vercel (serverless) par socket nahi chalta, tab io null rahega aur emit chup chaap skip hoga
// (notifications phir bhi DB mein save hoti hain).
let io = null;

export const setIO = (instance) => (io = instance);
export const getIO = () => io;

export const rooms = {
  user: (id) => `user:${id}`,
  role: (role) => `role:${role}`,
  booking: (id) => `booking:${id}`,
};

export function emitTo(room, event, payload) {
  io?.to(room).emit(event, payload);
}
