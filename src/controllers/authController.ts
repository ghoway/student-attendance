// src/controllers/authController.ts
import { Request, Response } from "express";
import { db } from "../services/database";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

export const login = async (req: Request, res: Response) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res
      .status(400)
      .json({ message: "Username dan password dibutuhkan." });
  }

  try {
    const [rows]: any = await db.query(
      "SELECT * FROM admins WHERE username = ?",
      [username]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: "Kredensial tidak valid." });
    }

    const admin = rows[0];
    const isPasswordMatch = await bcrypt.compare(password, admin.password);

    if (!isPasswordMatch) {
      return res.status(401).json({ message: "Kredensial tidak valid." });
    }

    // Buat token JWT
    const token = jwt.sign(
      { id: admin.id, username: admin.username },
      process.env.JWT_SECRET!,
      {
        expiresIn: "8h", // Token berlaku 8 jam
      }
    );

    res.json({ message: "Login berhasil!", token });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Terjadi kesalahan pada server." });
  }
};
