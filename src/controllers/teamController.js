import Team from "../models/Team.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";

// Generate a player session token
const generateToken = (player, team) => {
  return jwt.sign(
    {
      playerId: player.playerId,
      teamId: team._id.toString(),
      role: player.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
};

// CREATE TEAM
export const createTeam = async (req, res) => {
  try {
    const { teamName, password, nickname } = req.body;

    if (!teamName || !password || !nickname) {
      return res.status(400).json({
        success: false,
        message: "Team name, password and nickname are required.",
      });
    }

    const name = teamName.trim().toLowerCase();
    const cleanNickname = nickname.trim();

    if (name.length < 3 || name.length > 24) {
      return res.status(400).json({
        success: false,
        message: "Team name must be 3-24 characters.",
      });
    }

    if (password.length < 6 || password.length > 72) {
      return res.status(400).json({
        success: false,
        message: "Password must be 6-72 characters.",
      });
    }

    if (cleanNickname.length < 2 || cleanNickname.length > 16) {
      return res.status(400).json({
        success: false,
        message: "Nickname must be 2-16 characters.",
      });
    }

    const existingTeam = await Team.findOne({ name });

    if (existingTeam) {
      return res.status(409).json({
        success: false,
        message: "Team name is already taken.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const playerId = randomUUID();

    const team = await Team.create({
      name,
      passwordHash,
      members: [
        {
          playerId,
          nickname: cleanNickname,
          role: "LEADER",
        },
      ],
    });

    const player = team.members[0];
    const token = generateToken(player, team);

    return res.status(201).json({
      success: true,
      message: "Team created successfully!",
      token,
      team: {
        id: team._id,
        name: team.name,
        members: team.members,
        maxPlayers: team.maxPlayers,
        status: team.status,
      },
      player: {
        playerId,
        nickname: cleanNickname,
        role: "LEADER",
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Team name is already taken.",
      });
    }

    console.error("Create team error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// JOIN TEAM
export const joinTeam = async (req, res) => {
  try {
    const { teamName, password, nickname } = req.body;

    if (!teamName || !password || !nickname) {
      return res.status(400).json({
        success: false,
        message: "Team name, password and nickname are required.",
      });
    }

    const name = teamName.trim().toLowerCase();
    const cleanNickname = nickname.trim();

    if (cleanNickname.length < 2 || cleanNickname.length > 16) {
      return res.status(400).json({
        success: false,
        message: "Nickname must be 2-16 characters.",
      });
    }

    const team = await Team.findOne({ name }).select("+passwordHash");

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found.",
      });
    }

    if (team.status !== "WAITING") {
      return res.status(403).json({
        success: false,
        message: "This team is already in a match.",
      });
    }

    const passwordMatches = await bcrypt.compare(password, team.passwordHash);

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Incorrect team password.",
      });
    }

    const nicknameExists = team.members.some(
      (member) => member.nickname.toLowerCase() === cleanNickname.toLowerCase(),
    );

    if (nicknameExists) {
      return res.status(409).json({
        success: false,
        message: "This nickname is already used in the team.",
      });
    }

    const player = {
      playerId: randomUUID(),
      nickname: cleanNickname,
      role: "MEMBER",
    };

    // Atomically add player only if team still has space.
    const updatedTeam = await Team.findOneAndUpdate(
      {
        _id: team._id,
        status: "WAITING",
        $expr: {
          $lt: [{ $size: "$members" }, "$maxPlayers"],
        },
      },
      {
        $push: { members: player },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!updatedTeam) {
      return res.status(409).json({
        success: false,
        message: "Team is full or no longer accepting players.",
      });
    }

    const token = generateToken(player, updatedTeam);

    return res.status(200).json({
      success: true,
      message: "Joined team successfully!",
      token,
      team: {
        id: updatedTeam._id,
        name: updatedTeam.name,
        members: updatedTeam.members,
        maxPlayers: updatedTeam.maxPlayers,
        status: updatedTeam.status,
      },
      player,
    });
  } catch (error) {
    console.error("Join team error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

export const getMyTeam = async (req, res) => {
  try {
    const team = req.team;

    return res.status(200).json({
      success: true,
      team: {
        id: team._id,
        name: team.name,
        members: team.members,
        maxPlayers: team.maxPlayers,
        status: team.status,
        createdAt: team.createdAt,
      },
      currentPlayer: req.player,
    });
  } catch (error) {
    console.error("Get team error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch team details.",
    });
  }
};

// LEAVE TEAM
export const leaveTeam = async (req, res) => {
  try {
    const team = req.team;
    const playerId = req.player.playerId;

    if (team.status === "IN_MATCH") {
      return res.status(403).json({
        success: false,
        message: "You cannot leave while a match is running.",
      });
    }

    const memberIndex = team.members.findIndex(
      (member) => member.playerId === playerId,
    );

    if (memberIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Player is not in this team.",
      });
    }

    const wasLeader = team.members[memberIndex].role === "LEADER";

    // Remove player
    team.members.splice(memberIndex, 1);

    if (team.members.length === 0) {
      await Team.deleteOne({ _id: team._id });

      return res.status(200).json({
        success: true,
        message: "Team deleted because no members remain.",
        teamDeleted: true,
      });
    }

    // Transfer leadership
    if (wasLeader) {
      team.members[0].role = "LEADER";
    }

    await team.save();

    return res.status(200).json({
      success: true,
      message: wasLeader
        ? "You left the team. Leadership has been transferred."
        : "You left the team successfully.",
      teamDeleted: false,
      remainingMembers: team.members,
    });
  } catch (error) {
    console.error("Leave team error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to leave team.",
    });
  }
};
