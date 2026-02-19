import { Router } from "express";
import { answerQuestion, getAvailableDomains } from "../ragLogic.js";

const router = Router();

router.get("/domains", async (_req, res) => {
  try {
    const domains = await getAvailableDomains();
    return res.json({ domains });
  } catch (error) {
    return res.status(500).json({
      error: "Failed to load domains.",
      details: error.message,
    });
  }
});

router.post("/ask", async (req, res) => {
  try {
    const { question, domain } = req.body;
    if (!question || typeof question !== "string") {
      return res.status(400).json({ error: "Question is required." });
    }

    const result = await answerQuestion(question, domain);
    return res.json(result);
  } catch (error) {
    return res.status(500).json({
      error: "Failed to generate answer.",
      details: error.message,
    });
  }
});

export default router;
