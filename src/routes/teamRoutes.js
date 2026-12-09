
import express from "express";

import {
  createTeam,
  joinTeam,
  getMyTeam,
  leaveTeam,
} from "../controllers/teamController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Public routes
router.post("/create", createTeam);
router.post("/join", joinTeam);

// Protected routes
router.get("/me", authMiddleware, getMyTeam);
router.post("/leave", authMiddleware, leaveTeam);

export default router;
