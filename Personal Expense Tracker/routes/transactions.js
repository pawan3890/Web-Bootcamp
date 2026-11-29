import { Router } from "express";
import Transaction from "../models/Transaction.js";
import auth from "../middleware/auth.js";

const router = Router();
router.use(auth);

// temporary: the list still comes from here until it moves to MongoDB too
const transactions = [];

router.get("/", async (req, res) => {
  const transactions = await Transaction.find({ user: req.userId }).sort({ date: -1, createdAt: -1 });
  res.json(transactions);
});

router.post("/", async (req, res) => {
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

  const transaction = await Transaction.create({ user: req.userId, type, amount, category, date, description });

  res.status(201).json(transaction);
});

export default router;
