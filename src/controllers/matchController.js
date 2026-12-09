import Match from "../models/Match.js";
import Team from "../models/Team.js";

// 30 campus base locations (same coordinates as frontend)
const baseLocations = [
  [-70, 0, -70],
  [-55, 0, -70],
  [-40, 0, -70],
  [-25, 0, -70],
  [-10, 0, -70],
  [10, 0, -70],
  [25, 0, -70],
  [40, 0, -70],
  [55, 0, -70],
  [70, 0, -70],

  [-70, 0, 70],
  [-55, 0, 70],
  [-40, 0, 70],
  [-25, 0, 70],
  [-10, 0, 70],
  [10, 0, 70],
  [25, 0, 70],
  [40, 0, 70],
  [55, 0, 70],
  [70, 0, 70],

  [-70, 0, -50],
  [-70, 0, -30],
  [-70, 0, -10],
  [-70, 0, 10],
  [-70, 0, 30],

  [70, 0, -50],
  [70, 0, -30],
  [70, 0, -10],
  [70, 0, 10],
  [70, 0, 30],
];

// Organizer key validation
const isOrganizer = (req) => {
  const providedKey = req.headers["x-organizer-key"];
  const organizerKey = process.env.ORGANIZER_KEY;

  return Boolean(organizerKey && providedKey && providedKey === organizerKey);
};

// CREATE MATCH - Organizer only
export const createMatch = async (req, res) => {
  try {
    if (!isOrganizer(req)) {
      return res.status(403).json({
        success: false,
        message: "Organizer access required.",
      });
    }

    const { name } = req.body;

    if (!name || name.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: "Match name must contain at least 3 characters.",
      });
    }

    const activeMatch = await Match.findOne({
      status: { $in: ["WAITING", "LIVE"] },
    });

    if (activeMatch) {
      return res.status(409).json({
        success: false,
        message: "Another match is already active.",
      });
    }

    const match = await Match.create({
      name: name.trim(),
    });

    return res.status(201).json({
      success: true,
      message: "Match created successfully!",
      match,
    });
  } catch (error) {
    console.error("Create match error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create match.",
    });
  }
};

// REGISTER TEAM - Team leader only
export const registerTeam = async (req, res) => {
  try {
    const { matchId } = req.params;
    const team = req.team;

    if (req.player.role !== "LEADER") {
      return res.status(403).json({
        success: false,
        message: "Only the team leader can register the team.",
      });
    }

    const match = await Match.findById(matchId);

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found.",
      });
    }

    if (match.status !== "WAITING") {
      return res.status(400).json({
        success: false,
        message: "This match is not accepting registrations.",
      });
    }

    if (team.status !== "WAITING") {
      return res.status(400).json({
        success: false,
        message: "Your team is not available.",
      });
    }

    const alreadyRegistered = await Match.findOne({
      "teams.teamId": team._id,
      status: { $in: ["WAITING", "LIVE"] },
    });

    if (alreadyRegistered) {
      return res.status(409).json({
        success: false,
        message: "Your team is already registered in an active match.",
      });
    }

    if (match.teams.length >= match.maxTeams) {
      return res.status(409).json({
        success: false,
        message: "This match already has 30 teams.",
      });
    }

    match.teams.push({
      teamId: team._id,
      teamName: team.name,
    });

    await match.save();

    return res.status(200).json({
      success: true,
      message: "Team registered successfully!",
      registeredTeams: match.teams.length,
      maxTeams: match.maxTeams,
    });
  } catch (error) {
    console.error("Register team error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to register team.",
    });
  }
};

// START MATCH AND ALLOCATE BASES - Organizer only
export const startMatch = async (req, res) => {
  try {
    if (!isOrganizer(req)) {
      return res.status(403).json({
        success: false,
        message: "Organizer access required.",
      });
    }

    const match = await Match.findById(req.params.matchId);

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Match not found.",
      });
    }

    if (match.status !== "WAITING") {
      return res.status(400).json({
        success: false,
        message: "This match cannot be started.",
      });
    }

    if (match.teams.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one team must register.",
      });
    }

    // Randomize the 30 available base locations
    const shuffledBases = [...baseLocations];

    for (let i = shuffledBases.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));

      [shuffledBases[i], shuffledBases[j]] = [
        shuffledBases[j],
        shuffledBases[i],
      ];
    }

    // Assign one unique base to every registered team
    match.teams.forEach((team, index) => {
      team.baseIndex = index;
      team.basePosition = shuffledBases[index];
    });

    match.status = "LIVE";
    match.startedAt = new Date();

    await match.save();

    // Mark registered teams as participating in a match
    const teamIds = match.teams.map((item) => item.teamId);

    await Team.updateMany(
      { _id: { $in: teamIds } },
      { $set: { status: "IN_MATCH" } },
    );

    return res.status(200).json({
      success: true,
      message: "Match started and team bases allocated!",
      matchId: match._id,
      status: match.status,
      teams: match.teams,
    });
  } catch (error) {
    console.error("Start match error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to start match.",
    });
  }
};
