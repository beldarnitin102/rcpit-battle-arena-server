
import express from "express";
import rateLimit from "express-rate-limit";

import {
  loginOrganizer,
  organizerAuthMiddleware,
} from "../controllers/organizerAuthController.js";

const router = express.Router();

const organizerLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Try again after 15 minutes.",
  },
});

router.post("/login", organizerLoginLimiter, loginOrganizer);

router.get("/verify", organizerAuthMiddleware, (req, res) => {
  res.json({
    success: true,
    message: "Organizer session is valid.",
    organizer: req.organizer,
  });
});

export default router;
