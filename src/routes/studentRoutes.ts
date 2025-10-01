// src/routes/studentRoutes.ts
import { Router } from "express";
import {
  createStudent,
  getAllStudents,
  getStudentAndQR,
  updateStudent,
  deleteStudent,
} from "../controllers/studentController";
import { protect } from "../middleware/authMiddleware"; // <-- 1. IMPORT MIDDLEWARE

const router = Router();

// 2. Tambahkan 'protect' sebagai argumen sebelum fungsi controller
// Sekarang semua route ini dilindungi.
router.post("/", protect, createStudent);
router.get("/", protect, getAllStudents);
router.get("/:id", protect, getStudentAndQR);
router.put("/:id", protect, updateStudent);
router.delete("/:id", protect, deleteStudent);

export default router;
