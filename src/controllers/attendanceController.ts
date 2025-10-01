// src/controllers/attendanceController.ts
import { Request, Response } from "express";
import { db } from "../services/database";

export const scanAttendance = async (req: Request, res: Response) => {
  const { qrCodeData } = req.body;
  if (!qrCodeData) {
    return res.status(400).json({ message: "QR Code data is required." });
  }

  try {
    const [studentRows]: any = await db.query(
      "SELECT id, name FROM students WHERE qr_code_data = ?",
      [qrCodeData]
    );
    if (studentRows.length === 0) {
      return res
        .status(404)
        .json({ message: "Siswa tidak ditemukan. QR Code tidak valid." });
    }
    const student = studentRows[0];

    const [attendanceRows]: any = await db.query(
      "SELECT * FROM attendances WHERE student_id = ? AND attendance_date = CURDATE()",
      [student.id]
    );

    if (
      attendanceRows.length > 0 &&
      attendanceRows[0].check_out_time === null
    ) {
      return res.status(200).json({
        action: "confirm_checkout",
        message: `${student.name} sudah check-in. Lakukan checkout?`,
        studentId: student.id,
      });
    }

    if (
      attendanceRows.length > 0 &&
      attendanceRows[0].check_out_time !== null
    ) {
      return res
        .status(200)
        .json({
          message: `${student.name} sudah check-in dan check-out hari ini.`,
        });
    }

    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    const currentDayName = days[new Date().getDay()];
    const currentTime = new Date();

    const [settingsRows]: any = await db.query(
      "SELECT check_in_time FROM attendance_settings WHERE day_of_week = ?",
      [currentDayName]
    );

    let status = "Present";
    if (settingsRows.length > 0) {
      const checkInTimeSetting = settingsRows[0].check_in_time;
      const [hours, minutes, seconds] = checkInTimeSetting.split(":");
      const checkInDeadline = new Date();
      checkInDeadline.setHours(
        parseInt(hours),
        parseInt(minutes),
        parseInt(seconds),
        0
      );

      if (currentTime > checkInDeadline) {
        status = "Late";
      }
    }

    await db.query(
      "INSERT INTO attendances (student_id, check_in_time, status, attendance_date) VALUES (?, ?, ?, CURDATE())",
      [student.id, currentTime, status]
    );

    const statusText = status === "Present" ? "Hadir" : "Terlambat";
    res
      .status(201)
      .json({
        message: `${student.name} berhasil check-in. Status: ${statusText}`,
      });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Terjadi kesalahan pada server." });
  }
};

export const checkout = async (req: Request, res: Response) => {
  const { studentId } = req.body;
  if (!studentId) {
    return res.status(400).json({ message: "Student ID is required." });
  }
  try {
    const [result]: any = await db.query(
      "UPDATE attendances SET check_out_time = ? WHERE student_id = ? AND attendance_date = CURDATE() AND check_out_time IS NULL",
      [new Date(), studentId]
    );
    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ message: "Tidak ada data check-in yang bisa di-update." });
    }
    res.status(200).json({ message: "Checkout berhasil dicatat." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Terjadi kesalahan pada server." });
  }
};

export const manualAttendance = async (req: Request, res: Response) => {
  const { studentId, status, action } = req.body; // 'action' bisa 'checkin' atau 'checkout'
  const validStatuses = ["Present", "Late", "Absent", "Sick", "Permission"];

  if (!studentId || !status || !action) {
    return res
      .status(400)
      .json({ message: "Student ID, status, and action are required." });
  }
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: "Invalid status provided." });
  }

  try {
    const [studentRows]: any = await db.query(
      "SELECT name FROM students WHERE id = ?",
      [studentId]
    );
    if (studentRows.length === 0) {
      return res.status(404).json({ message: "Siswa tidak ditemukan." });
    }
    const studentName = studentRows[0].name;

    const [attendanceRows]: any = await db.query(
      "SELECT * FROM attendances WHERE student_id = ? AND attendance_date = CURDATE()",
      [studentId]
    );

    if (action === "checkin") {
      if (attendanceRows.length > 0) {
        return res
          .status(409)
          .json({
            message: `${studentName} sudah memiliki catatan absensi hari ini.`,
          });
      }

      if (status === "Present" || status === "Late") {
        await db.query(
          "INSERT INTO attendances (student_id, check_in_time, status, attendance_date) VALUES (?, ?, ?, CURDATE())",
          [studentId, new Date(), status]
        );
      } else {
        // Absent, Sick, Permission
        await db.query(
          "INSERT INTO attendances (student_id, status, attendance_date) VALUES (?, ?, CURDATE())",
          [studentId, status]
        );
      }
      res
        .status(201)
        .json({
          message: `Check-in manual (${status}) berhasil dicatat untuk: ${studentName}`,
        });
    } else if (action === "checkout") {
      if (
        attendanceRows.length === 0 ||
        attendanceRows[0].check_out_time !== null
      ) {
        return res
          .status(404)
          .json({
            message: `Tidak ada data check-in untuk ${studentName} yang bisa di-checkout.`,
          });
      }
      await db.query(
        "UPDATE attendances SET check_out_time = ? WHERE student_id = ? AND attendance_date = CURDATE() AND check_out_time IS NULL",
        [new Date(), studentId]
      );
      res
        .status(200)
        .json({
          message: `Checkout manual berhasil dicatat untuk: ${studentName}`,
        });
    } else {
      return res.status(400).json({ message: "Invalid action." });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Terjadi kesalahan pada server." });
  }
};
