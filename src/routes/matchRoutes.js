
import express from "express";

import {
  createMatch,
  registerTeam,
  startMatch,
} from "../controllers/matchController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Organizer routes
router.post("/create", createMatch);
router.post("/:matchId/start", startMatch);

// Player routes
router.post("/:matchId/register", authMiddleware, registerTeam);

export default router;
