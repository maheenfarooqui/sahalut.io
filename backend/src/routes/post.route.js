import express from "express";
import {
  listPosts,
  getPost,
  createPost,
  updatePost,
  deletePost,
} from "../controllers/post.controller.js";
import { verifyToken } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/upload.middleware.js";

const router = express.Router();

router.get("/", listPosts);
router.get("/feed", listPosts); // purana URL bhi chalta rahe
router.get("/:id", getPost);
router.post("/", verifyToken, upload.single("image"), createPost);
router.put("/:id", verifyToken, upload.single("image"), updatePost);
router.delete("/:id", verifyToken, deletePost);

export default router;
