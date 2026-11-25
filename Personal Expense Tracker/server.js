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

app.put("/api/test/:id", (req, res) => {
  res.json({ updatedId: req.params.id, received: req.body });
});

app.delete("/api/test/:id", (req, res) => {
  res.status(204).end();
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
