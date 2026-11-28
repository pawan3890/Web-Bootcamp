import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";

const app = express();
app.use(express.json());

// temporary, will move to MongoDB
const transactions = [];
let nextId = 1;

app.get("/", (req, res) => {
  res.send("Expense Tracker server is running");
});

app.get("/api/transactions", (req, res) => {
  res.json(transactions);
});

app.post("/api/transactions", (req, res) => {
  const { type, amount, category, date, description } = req.body ?? {};

  if (type !== "income" && type !== "expense") {
    return res.status(400).json({ message: "Type must be income or expense" });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ message: "Amount must be a number more than 0" });
  }
  if (typeof category !== "string" || category.trim() === "") {
    return res.status(400).json({ message: "Category is required" });
  }
  if (typeof date !== "string" || isNaN(Date.parse(date))) {
    return res.status(400).json({ message: "Valid date is required" });
  }

  const transaction = { id: nextId, type, amount, category, date, description };
  nextId++;
  transactions.push(transaction);

  res.status(201).json(transaction);
});

app.use("/api/auth", authRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((err, req, res, next) => {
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
