import { Router } from "express";
import auth from "../middleware/auth.js";

const router = Router();
router.use(auth);

// temporary, will move to MongoDB
const transactions = [];
let nextId = 1;

router.get("/", (req, res) => {
  res.json(transactions);
});

router.post("/", (req, res) => {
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

export default router;
