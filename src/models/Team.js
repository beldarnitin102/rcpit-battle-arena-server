
import mongoose from "mongoose";

const teamMemberSchema = new mongoose.Schema({
  playerId: {
    type: String,
    required: true,
  },

  nickname: {
    type: String,
    required: true,
    trim: true,
  },

  role: {
    type: String,
    enum: ["LEADER", "MEMBER"],
    default: "MEMBER",
  },

  joinedAt: {
    type: Date,
    default: Date.now,
  },
});

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    members: {
      type: [teamMemberSchema],
      default: [],
    },

    maxPlayers: {
      type: Number,
      default: 4,
    },

    status: {
      type: String,
      enum: ["WAITING", "IN_MATCH"],
      default: "WAITING",
    },
  },
  {
    timestamps: true,
  }
);

const Team = mongoose.model("Team", teamSchema);

export default Team;
