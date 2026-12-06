import mongoose from "mongoose";
import Contact from "../models/contact.model.js";

export const createContact = async (req, res) => {
  const { name, phone, email, message } = req.body;

  if (![name, phone, email, message].every((v) => typeof v === "string" && v.trim())) {
    return res.status(400).json({ success: false, message: "Please fill in all contact fields." });
  }

  const contact = await Contact.create({
    name: name.trim(),
    phone: phone.trim(),
    email: email.trim(),
    message: message.trim(),
    user: req.user?.id || null,
  });

  res.status(201).json({
    success: true,
    message: "Your query has been submitted successfully.",
    contact,
  });
};

// Admin: saare queries
export const getContacts = async (req, res) => {
  const contacts = await Contact.find().sort({ createdAt: -1 });
  res.status(200).json({ success: true, contacts });
};

// Admin: status badlo (NEW / CONTACTED / RESOLVED)
export const updateContactStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid contact ID" });
  }
  if (!["NEW", "CONTACTED", "RESOLVED"].includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  const contact = await Contact.findByIdAndUpdate(id, { status }, { new: true });
  if (!contact) return res.status(404).json({ message: "Contact not found" });

  res.status(200).json({ success: true, contact });
};
