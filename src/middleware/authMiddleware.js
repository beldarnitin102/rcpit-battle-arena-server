
import jwt from "jsonwebtoken";
import Team from "../models/Team.js";

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token required.",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const team = await Team.findById(decoded.teamId);

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team no longer exists.",
      });
    }

    const member = team.members.find(
      (item) => item.playerId === decoded.playerId
    );

    if (!member) {
      return res.status(401).json({
        success: false,
        message: "You are no longer a member of this team.",
      });
    }

    req.team = team;
    req.player = {
      playerId: member.playerId,
      nickname: member.nickname,
      role: member.role,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired session token.",
    });
  }
};

export default authMiddleware;
