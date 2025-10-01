// src/index.ts
import express from "express";
import dotenv from "dotenv";
import authRoutes from "./routes/authRoutes";
import studentRoutes from "./routes/studentRoutes";
import attendanceRoutes from "./routes/attendanceRoutes";
import { getDashboardStats } from "./controllers/dashboardController";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static("public"));

// hello world
app.get("/", (req, res) => {
  res.send("Hello, World!");
});

app.use("/api/auth", authRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/dashboard", getDashboardStats);
app.use;

app.listen(PORT, () => {
  console.log(`🚀 Server berjalan di http://localhost:${PORT}`);
});
