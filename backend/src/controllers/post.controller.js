import mongoose from "mongoose";
import postModel from "../models/post.model.js";
import { uploadFile, deleteFile } from "../services/storage.service.js";

// Reference CRUD: hackathon mein isi pattern ko copy karke naya resource banao.

export async function listPosts(req, res) {
  const posts = await postModel
    .find()
    .populate("author", "username avatar")
    .sort({ createdAt: -1 });
  res.status(200).json({ message: "post fetch", post: posts, posts });
}

export async function getPost(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid post ID" });
  }
  const post = await postModel.findById(req.params.id).populate("author", "username avatar");
  if (!post) return res.status(404).json({ message: "Post not found" });
  res.status(200).json({ post });
}

export async function createPost(req, res) {
  const { title, desc } = req.body;
  if (!title?.trim() || !desc?.trim()) {
    return res.status(400).json({ message: "title and desc are required" });
  }

  let image = "";
  let imageId = "";
  if (req.file) {
    const uploaded = await uploadFile(req.file.buffer, req.file.originalname, "posts");
    image = uploaded.url;
    imageId = uploaded.fileId;
  }

  const post = await postModel.create({
    title: title.trim(),
    desc: desc.trim(),
    image,
    imageId,
    author: req.user.id,
  });
  res.status(201).json({ message: "Post created successfully", post });
}

export async function updatePost(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid post ID" });
  }
  const post = await postModel.findById(req.params.id);
  if (!post) return res.status(404).json({ message: "Post not found" });

  // Sirf owner ya admin
  if (post.author.toString() !== req.user.id && req.user.role !== "admin") {
    return res.status(403).json({ message: "You can only edit your own posts" });
  }

  const { title, desc } = req.body;
  if (title !== undefined) post.title = title.trim();
  if (desc !== undefined) post.desc = desc.trim();

  let oldImageId = null;
  if (req.file) {
    const uploaded = await uploadFile(req.file.buffer, req.file.originalname, "posts");
    oldImageId = post.imageId;
    post.image = uploaded.url;
    post.imageId = uploaded.fileId;
  }

  await post.save();
  if (oldImageId) await deleteFile(oldImageId);
  res.status(200).json({ message: "Post updated successfully", post });
}

export async function deletePost(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid post ID" });
  }
  const post = await postModel.findById(req.params.id);
  if (!post) return res.status(404).json({ message: "Post not found" });

  if (post.author.toString() !== req.user.id && req.user.role !== "admin") {
    return res.status(403).json({ message: "You can only delete your own posts" });
  }

  await post.deleteOne();
  await deleteFile(post.imageId);
  res.status(200).json({ message: "Post deleted successfully", post });
}
