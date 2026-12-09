
import express from "express";
import http from "http";
import cors from "cors";
import dotenv from "dotenv";
import { Server } from "socket.io";

import connectDatabase from "./config/database.js";
import teamRoutes from "./routes/teamRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import { registerGameSockets } from "./sockets/gameSocket.js";

dotenv.config();

const app = express();
const httpServer = http.createServer(app);

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    methods: ["GET", "POST"],
  })
);

app.use(express.json());

// API routes
app.use("/api/teams", teamRoutes);
app.use("/api/matches", matchRoutes);

// Health check
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "RCPIT Battle Arena Server is running!",
  });
});

// Socket.IO server
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL,
    methods: ["GET", "POST"],
  },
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
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
