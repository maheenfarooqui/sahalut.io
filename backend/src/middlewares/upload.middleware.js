import multer from "multer";
import { DOCUMENT_TYPES } from "../config/catalog.js";

const MB = 1024 * 1024;

function rejectFile(cb, message) {
  const err = new Error(message);
  err.status = 400;
  cb(err);
}

// Product/post images
const upload = multer({
  storage: multer.memoryStorage(), // disk par save nahi hota, seedha cloud storage jata hai
  limits: { fileSize: 5 * MB },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) return cb(null, true);
    rejectFile(cb, "Only image files are allowed");
  },
});

// Provider documents: images ya PDF, har file max 5 MB
const DOC_MIME = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export const uploadDocuments = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * MB, files: Object.keys(DOCUMENT_TYPES).length },
  fileFilter: (req, file, cb) => {
    if (DOC_MIME.includes(file.mimetype)) return cb(null, true);
    rejectFile(cb, `${file.fieldname}: only JPG, PNG, WEBP or PDF allowed`);
  },
}).fields(Object.keys(DOCUMENT_TYPES).map((name) => ({ name, maxCount: 1 })));

export default upload;
