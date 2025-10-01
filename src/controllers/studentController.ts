// src/controllers/studentController.ts
import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import QRCode from "qrcode";
import { db } from "../services/database";

// Tipe sederhana untuk hasil query database
type Student = {
  id: number;
  name: string;
  student_id_number: string;
  qr_code_data: string;
};

// CREATE a new student
export const createStudent = async (req: Request, res: Response) => {
  const { name, student_id_number } = req.body;
  if (!name || !student_id_number) {
    return res
      .status(400)
      .json({ message: "Nama dan Nomor Induk Siswa dibutuhkan." });
  }

  const qrCodeData = uuidv4(); // Generate ID unik untuk QR Code

  try {
    const query =
      "INSERT INTO students (name, student_id_number, qr_code_data) VALUES (?, ?, ?)";
    const [result]: any = await db.query(query, [
      name,
      student_id_number,
      qrCodeData,
    ]);

    // Kirim kembali data siswa yang baru dibuat beserta ID-nya
    res.status(201).json({
      message: "Siswa berhasil ditambahkan!",
      studentId: result.insertId,
      qrCodeData: qrCodeData,
    });
  } catch (error: any) {
    // Tangani jika nomor induk sudah ada (error duplicate entry)
    if (error.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ message: "Nomor Induk Siswa sudah terdaftar." });
    }
    res.status(500).json({ message: "Terjadi kesalahan pada server.", error });
  }
};

// READ all students
export const getAllStudents = async (req: Request, res: Response) => {
  try {
    const query =
      "SELECT id, name, student_id_number FROM students ORDER BY name ASC";
    const [rows] = await db.query(query);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Terjadi kesalahan pada server.", error });
  }
};

// GET a single student and their QR Code
export const getStudentAndQR = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const query = "SELECT * FROM students WHERE id = ?";
    const [rows]: any = await db.query(query, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ message: "Siswa tidak ditemukan." });
    }
    const student: Student = rows[0];

    // Generate QR Code image dari data yang tersimpan
    const qrCodeImage = await QRCode.toDataURL(student.qr_code_data);

    res.json({ student, qrCodeImage });
  } catch (error) {
    res.status(500).json({ message: "Terjadi kesalahan pada server.", error });
  }
};

// UPDATE a student
export const updateStudent = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, student_id_number } = req.body;
  if (!name || !student_id_number) {
    return res
      .status(400)
      .json({ message: "Nama dan Nomor Induk Siswa dibutuhkan." });
  }
  try {
    const query =
      "UPDATE students SET name = ?, student_id_number = ? WHERE id = ?";
    const [result]: any = await db.query(query, [name, student_id_number, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Siswa tidak ditemukan." });
    }
    res.json({ message: "Data siswa berhasil diperbarui." });
  } catch (error: any) {
    if (error.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ message: "Nomor Induk Siswa sudah terdaftar." });
    }
    res.status(500).json({ message: "Terjadi kesalahan pada server.", error });
  }
};

// DELETE a student
export const deleteStudent = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const query = "DELETE FROM students WHERE id = ?";
    const [result]: any = await db.query(query, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Siswa tidak ditemukan." });
    }
    res.status(200).json({ message: "Siswa berhasil dihapus." });
  } catch (error) {
    res.status(500).json({ message: "Terjadi kesalahan pada server.", error });
  }
};
