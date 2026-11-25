import express from "express";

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

  const transaction = { id: nextId, type, amount, category, date, description };
  nextId++;
  transactions.push(transaction);

  res.status(201).json(transaction);
});

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((err, req, res, next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status < 500 ? err.message : "Something went wrong" });
});

app.listen(3000, (err) => {
  if (err) throw err;
  console.log("Server running on http://localhost:3000");
});
