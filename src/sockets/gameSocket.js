import jwt from "jsonwebtoken";

import Team from "../models/Team.js";
import Match from "../models/Match.js";

import {
  addPlayer,
  updatePlayerInput,
  removePlayer,
  updateGamePositions,
  getMatchPlayers,
} from "../services/gameState.js";

export const registerGameSockets = (io) => {
  const activeMatches = new Set();

  // Authenticate every socket connection.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const matchId = socket.handshake.auth?.matchId;

      if (!token || !matchId) {
        return next(new Error("Token and match ID are required."));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const team = await Team.findById(decoded.teamId);

      if (!team || team.status !== "IN_MATCH") {
        return next(new Error("Team is not participating in a live match."));
      }

      const memberIndex = team.members.findIndex(
        (member) => member.playerId === decoded.playerId,
      );

      if (memberIndex === -1) {
        return next(new Error("Player is not a team member."));
      }

      const match = await Match.findOne({
        _id: matchId,
        status: "LIVE",
        "teams.teamId": team._id,
      });

      if (!match) {
        return next(
          new Error("Player's team is not registered in this live match."),
        );
      }

      const registeredTeam = match.teams.find(
        (item) => item.teamId.toString() === team._id.toString(),
      );

      if (!registeredTeam || registeredTeam.basePosition.length !== 3) {
        return next(new Error("Team base has not been allocated."));
      }

      socket.data.game = {
        matchId: match._id.toString(),
        playerId: team.members[memberIndex].playerId,
        nickname: team.members[memberIndex].nickname,
        teamId: team._id.toString(),
        teamName: team.name,
        memberIndex,
        basePosition: registeredTeam.basePosition,
      };

      next();
    } catch (error) {
      next(new Error("Authentication failed. Please reconnect."));
    }
  });

  // Handle authenticated players.
  io.on("connection", (socket) => {
    const player = socket.data.game;
    const room = `match:${player.matchId}`;

    socket.join(room);

    const { state, previousSocketId } = addPlayer(
      player.matchId,
      {
        ...player,
        socketId: socket.id,
      },
      player.basePosition,
    );

    // Disconnect an older connection belonging to this player.
    if (previousSocketId && previousSocketId !== socket.id) {
      io.sockets.sockets.get(previousSocketId)?.disconnect(true);
    }

    activeMatches.add(player.matchId);

    socket.emit("game:initial-state", {
      players: getMatchPlayers(player.matchId),
    });

    socket.to(room).emit("player:joined", {
      playerId: state.playerId,
      nickname: state.nickname,
      teamId: state.teamId,
      teamName: state.teamName,
      position: state.position,
      rotationY: state.rotationY,
    });

    console.log(`${player.nickname} joined match ${player.matchId}`);

    // Receive movement input, not a client-controlled position.
    socket.on("player:input", (input) => {
      if (!input || typeof input !== "object") return;

      updatePlayerInput(player.matchId, player.playerId, input);
    });

    socket.on("disconnect", () => {
      removePlayer(player.matchId, player.playerId, socket.id);

      socket.to(room).emit("player:left", {
        playerId: player.playerId,
      });

      console.log(`${player.nickname} disconnected`);
    });
  });

  // Server calculates movement at 20 updates per second.
  const TICK_RATE = 50;

  setInterval(() => {
    for (const matchId of activeMatches) {
      const players = updateGamePositions(matchId, TICK_RATE / 1000);

      if (players.length === 0) {
        activeMatches.delete(matchId);
        continue;
      }

      io.to(`match:${matchId}`).emit("game:state", {
        players,
      });
    }
  }, TICK_RATE);
};
