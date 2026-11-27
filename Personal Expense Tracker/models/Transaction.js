import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    type: String,
    amount: Number,
    category: String,
    date: Date,
    description: String,
  },
  { timestamps: true }
);

export default mongoose.model("Transaction", transactionSchema);
