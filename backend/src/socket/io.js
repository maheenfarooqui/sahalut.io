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

// room ek string ya array ho sakta hai. Array par Socket.IO har socket ko sirf EK dafa bhejta hai
// (customer booking room aur apne room dono mein ho to bhi duplicate nahi).
export function emitTo(room, event, payload) {
  io?.to(room).emit(event, payload);
}
