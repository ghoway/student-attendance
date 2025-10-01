// src/middleware/authMiddleware.ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

// Menambahkan properti 'admin' ke tipe Request dari Express
declare global {
  namespace Express {
    interface Request {
      admin?: any;
    }
  }
}

export const protect = (req: Request, res: Response, next: NextFunction) => {
  let token;

  // 1. Cek apakah header Authorization ada dan berformat 'Bearer <token>'
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      // 2. Ambil token dari header
      token = req.headers.authorization.split(" ")[1];

      // 3. Verifikasi token menggunakan secret key kita
      const decoded = jwt.verify(token, process.env.JWT_SECRET!);

      // 4. (Opsional tapi sangat berguna) Simpan data admin ke object request
      // Ini akan berguna jika kita ingin tahu admin mana yang melakukan aksi
      req.admin = decoded;

      // 5. Token valid, lanjutkan ke controller berikutnya
      next();
    } catch (error) {
      console.error(error);
      return res
        .status(401)
        .json({ message: "Akses ditolak, token tidak valid." });
    }
  }

  if (!token) {
    return res.status(401).json({ message: "Akses ditolak, tidak ada token." });
  }
};
