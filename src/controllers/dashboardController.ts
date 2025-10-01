// src/controllers/dashboardController.ts
import { Request, Response } from "express";
import { db } from "../services/database";

export const getDashboardStats = async (req: Request, res: Response) => {
  try {
    const [
      totalStudentsResult,
      presentTodayResult,
      lateTodayResult,
      sickTodayResult,
      permissionTodayResult,
      allStudentsResult,
      attendanceTodayResult,
    ]: any = await Promise.all([
      db.query("SELECT COUNT(*) as count FROM students"),
      db.query(
        'SELECT COUNT(*) as count FROM attendances WHERE attendance_date = CURDATE() AND status = "Present"'
      ),
      db.query(
        'SELECT COUNT(*) as count FROM attendances WHERE attendance_date = CURDATE() AND status = "Late"'
      ),
      db.query(
        'SELECT COUNT(*) as count FROM attendances WHERE attendance_date = CURDATE() AND status = "Sick"'
      ),
      db.query(
        'SELECT COUNT(*) as count FROM attendances WHERE attendance_date = CURDATE() AND status = "Permission"'
      ),
      db.query("SELECT id, name FROM students ORDER BY name ASC"),
      db.query(
        "SELECT student_id, check_in_time, status FROM attendances WHERE attendance_date = CURDATE()"
      ),
    ]);

    // Perbaikan cara mengambil data dari hasil Promise.all
    const totalStudents = totalStudentsResult[0][0].count;
    const presentToday = presentTodayResult[0][0].count;
    const lateToday = lateTodayResult[0][0].count;
    const sickToday = sickTodayResult[0][0].count;
    const permissionToday = permissionTodayResult[0][0].count;

    // Tidak hadir = Total siswa - (hadir + terlambat + sakit + izin)
    const absentToday =
      totalStudents - (presentToday + lateToday + sickToday + permissionToday);

    const attendanceMap = new Map();
    // Perbaikan: Akses array hasil query dengan benar
    attendanceTodayResult[0].forEach((att: any) => {
      attendanceMap.set(att.student_id, {
        check_in_time: att.check_in_time,
        status: att.status,
      });
    });

    // Perbaikan: Akses array hasil query dengan benar
    const fullAttendanceList = allStudentsResult[0].map((student: any) => {
      const attendance = attendanceMap.get(student.id);
      return {
        name: student.name,
        check_in_time: attendance ? attendance.check_in_time : null,
        status: attendance ? attendance.status : "Absent", // Status default jika belum absen
      };
    });

    const stats = {
      totalStudents,
      presentToday,
      lateToday,
      sickToday,
      permissionToday,
      absentToday,
      attendanceLog: fullAttendanceList,
    };

    res.status(200).json(stats);
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    res.status(500).json({ message: "Gagal mengambil data dashboard." });
  }
};
