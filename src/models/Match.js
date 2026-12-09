
import mongoose from "mongoose";

const registeredTeamSchema = new mongoose.Schema({
  teamId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Team",
    required: true,
  },

  teamName: {
    type: String,
    required: true,
  },

  baseIndex: {
    type: Number,
    default: null,
  },

  basePosition: {
    type: [Number],
    default: [],
  },
});

const matchSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ["WAITING", "LIVE", "COMPLETED"],
      default: "WAITING",
    },

    teams: {
      type: [registeredTeamSchema],
      default: [],
    },

    maxTeams: {
      type: Number,
      default: 30,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    endedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const Match = mongoose.model("Match", matchSchema);

export default Match;
