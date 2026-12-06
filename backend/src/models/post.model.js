import mongoose from "mongoose";

// Yeh simple CRUD ka reference model hai. Hackathon mein isi ko copy karke naya resource banao.
const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    desc: { type: String, required: true, trim: true },
    image: { type: String, default: "" },
    imageId: { type: String, default: "" },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
  },
  { timestamps: true }
);

const postModel = mongoose.models.posts || mongoose.model("posts", postSchema);
export default postModel;
