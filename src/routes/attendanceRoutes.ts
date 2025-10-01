// src/routes/attendanceRoutes.ts
import { Router } from "express";
import {
  scanAttendance,
  manualAttendance,
  checkout,
} from "../controllers/attendanceController";
import { protect } from "../middleware/authMiddleware";

const router = Router();

router.post("/scan", protect, scanAttendance);
router.post("/manual", protect, manualAttendance);
router.post("/checkout", protect, checkout); // <-- TAMBAHKAN INI

export default router;
