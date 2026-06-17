import express from "express";
import cors from "cors";
import { venuesRouter } from "./venues.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api", venuesRouter);

app.listen(PORT, () => {
  console.log(`H4J API running on port ${PORT}`);
});
