import "dotenv/config";
import path from "node:path";
import express from "express";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import transactionRoutes from "./routes/transactions.js";

const app = express();
app.use(express.json());
app.use(express.static(path.join(import.meta.dirname, "public")));

app.get("/", (req, res) => {
  res.send("Expense Tracker server is running");
});

app.use("/api/auth", authRoutes);
app.use("/api/transactions", transactionRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((err, req, res, next) => {
  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: "Email is already registered" });
  }
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status < 500 ? err.message : "Something went wrong" });
});

if (!process.env.MONGODB_CONNECTION_STRING) {
  console.error("MONGODB_CONNECTION_STRING is missing in .env");
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing in .env");
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_CONNECTION_STRING);
  console.log("Connected to MongoDB");
} catch (err) {
  console.error("Could not connect to MongoDB:", err.message);
  process.exit(1);
}

app.listen(3000, (err) => {
  if (err) throw err;
  console.log("Server running on http://localhost:3000");
});
