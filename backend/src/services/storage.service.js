import ImageKit from "@imagekit/nodejs";
import { env } from "../config/env.js";

let client;
function getClient() {
  if (!client) {
    if (!env.imagekit.privateKey) {
      throw new Error("IMAGEKIT_PRIVATE_KEY missing hai (.env check karo)");
    }
    client = new ImageKit({ privateKey: env.imagekit.privateKey });
  }
  return client;
}

function buildFolder(subfolder = "") {
  const parts = [env.imagekit.folder, subfolder]
    .filter(Boolean)
    .map((p) => p.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean);
  return "/" + parts.join("/");
}

/**
 * Image ImageKit par upload karta hai: <IMAGEKIT_FOLDER>/<subfolder>/file
 * Return: { url, fileId, filePath, ... }
 */
export async function uploadFile(buffer, originalName = "image.jpg", subfolder = "") {
  const safeName = originalName.replace(/[^\w.\-]/g, "_") || "image.jpg";

  return getClient().files.upload({
    file: buffer.toString("base64"),
    fileName: safeName,
    folder: buildFolder(subfolder),
    useUniqueFileName: true,
  });
}

export async function deleteFile(fileId) {
  if (!fileId) return;
  try {
    await getClient().files.delete(fileId);
  } catch (err) {
    console.warn("ImageKit delete failed:", err.message);
  }
}

export default uploadFile;
