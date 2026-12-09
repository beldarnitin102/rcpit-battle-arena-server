
import express from "express";
import http from "http";
import cors from "cors";
import dotenv from "dotenv";
import { Server } from "socket.io";

import connectDatabase from "./config/database.js";
import teamRoutes from "./routes/teamRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import { registerGameSockets } from "./sockets/gameSocket.js";
import organizerRoutes from "./routes/organizerRoutes.js";

dotenv.config();

const app = express();
const httpServer = http.createServer(app);

// CORS configuration
const allowedOrigins = (
  process.env.CLIENT_URLS || "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim());

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());

// API routes
app.use("/api/teams", teamRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/organizer", organizerRoutes);

// Health check
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "RCPIT Battle Arena Server is running!",
  });
});

// Socket.IO server
const io = new Server(httpServer, {
  cors: corsOptions,
});

// Register multiplayer socket handlers
registerGameSockets(io);

// Start server
const startServer = async () => {
  try {
    await connectDatabase();

    const PORT = process.env.PORT || 5000;

    httpServer.listen(PORT, () => {
      console.log(`Game server running on port ${PORT}`);
      console.log("Multiplayer socket system initialized!");
      console.log("Allowed frontend origins:", allowedOrigins);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
