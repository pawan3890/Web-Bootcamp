import express from "express";

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Expense Tracker server is running");
});

app.get("/api/test", (req, res) => {
  res.json({ message: "API is working" });
});

app.post("/api/test", (req, res) => {
  res.status(201).json({ received: req.body });
});

app.listen(3000, (err) => {
  if (err) throw err;
  console.log("Server running on http://localhost:3000");
});
