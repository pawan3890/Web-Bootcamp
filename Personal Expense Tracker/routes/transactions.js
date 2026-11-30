import { Router } from "express";
import Transaction from "../models/Transaction.js";
import auth from "../middleware/auth.js";

const router = Router();
router.use(auth);

// returns an error message, or nothing when the data is fine
function checkTransaction({ type, amount, category, date }) {
  if (type !== "income" && type !== "expense") {
    return "Type must be income or expense";
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return "Amount must be a number more than 0";
  }
  if (typeof category !== "string" || category.trim() === "") {
    return "Category is required";
  }
  if (typeof date !== "string" || isNaN(Date.parse(date))) {
    return "Valid date is required";
  }
}

router.get("/", async (req, res) => {
  const transactions = await Transaction.find({ user: req.userId }).sort({ date: -1, createdAt: -1 });
  res.json(transactions);
});

router.post("/", async (req, res) => {
  const { type, amount, category, date, description } = req.body ?? {};

  const error = checkTransaction(req.body ?? {});
  if (error) {
    return res.status(400).json({ message: error });
  }

  const transaction = await Transaction.create({ user: req.userId, type, amount, category, date, description });

  res.status(201).json(transaction);
});

router.put("/:id", async (req, res) => {
  const { type, amount, category, date, description } = req.body ?? {};

  const error = checkTransaction(req.body ?? {});
  if (error) {
    return res.status(400).json({ message: error });
  }

  // only find it if it belongs to the logged-in user
  const transaction = await Transaction.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { type, amount, category, date, description },
    { returnDocument: "after", runValidators: true }
  );
  if (!transaction) {
    return res.status(404).json({ message: "Transaction not found" });
  }

  res.json(transaction);
});

router.delete("/:id", async (req, res) => {
  const result = await Transaction.deleteOne({ _id: req.params.id, user: req.userId });
  if (result.deletedCount === 0) {
    return res.status(404).json({ message: "Transaction not found" });
  }

  res.status(204).end();
});

export default router;
