const matches = new Map();

const SPAWN_OFFSETS = [
  [-2, 0, -2],
  [2, 0, -2],
  [-2, 0, 2],
  [2, 0, 2],
];

export const addPlayer = (matchId, player, basePosition) => {
  if (!matches.has(matchId)) {
    matches.set(matchId, new Map());
  }

  const matchPlayers = matches.get(matchId);

  // Remove any previous connection for this player.
  const existing = matchPlayers.get(player.playerId);

  const spawnIndex = Math.max(0, player.memberIndex % SPAWN_OFFSETS.length);

  const offset = SPAWN_OFFSETS[spawnIndex];

  const state = {
    playerId: player.playerId,
    nickname: player.nickname,
    teamId: player.teamId,
    teamName: player.teamName,

    position: [basePosition[0] + offset[0], 0, basePosition[2] + offset[2]],

    rotationY: 0,

    input: {
      forward: 0,
      right: 0,
      yaw: 0,
    },

    socketId: player.socketId,
  };

  matchPlayers.set(player.playerId, state);

  return {
    state,
    previousSocketId: existing?.socketId ?? null,
  };
};

export const updatePlayerInput = (matchId, playerId, input) => {
  const player = matches.get(matchId)?.get(playerId);

  if (!player) return;

  const forward = Number(input.forward);
  const right = Number(input.right);
  const yaw = Number(input.yaw);

  if (
    !Number.isFinite(forward) ||
    !Number.isFinite(right) ||
    !Number.isFinite(yaw)
  ) {
    return;
  }

  player.input.forward = Math.max(-1, Math.min(1, forward));
  player.input.right = Math.max(-1, Math.min(1, right));
  player.input.yaw = yaw;
};

export const removePlayer = (matchId, playerId, socketId) => {
  const matchPlayers = matches.get(matchId);

  if (!matchPlayers) return;

  const player = matchPlayers.get(playerId);

  // Do not remove a newer connection after a reconnect.
  if (player && player.socketId === socketId) {
    matchPlayers.delete(playerId);
  }

  if (matchPlayers.size === 0) {
    matches.delete(matchId);
  }
};

export const updateGamePositions = (matchId, deltaTime) => {
  const matchPlayers = matches.get(matchId);

  if (!matchPlayers) return [];

  const SPEED = 5;
  const MAP_LIMIT = 95;

  for (const player of matchPlayers.values()) {
    let { forward, right, yaw } = player.input;

    // Normalize diagonal movement.
    const length = Math.hypot(forward, right);

    if (length > 1) {
      forward /= length;
      right /= length;
    }

    const moveX = Math.sin(yaw) * forward + Math.cos(yaw) * right;

    const moveZ = Math.cos(yaw) * forward - Math.sin(yaw) * right;

    player.position[0] = Math.max(
      -MAP_LIMIT,
      Math.min(MAP_LIMIT, player.position[0] + moveX * SPEED * deltaTime),
    );

    player.position[2] = Math.max(
      -MAP_LIMIT,
      Math.min(MAP_LIMIT, player.position[2] + moveZ * SPEED * deltaTime),
    );

    player.rotationY = yaw;
  }

  return Array.from(matchPlayers.values()).map((player) => ({
    playerId: player.playerId,
    nickname: player.nickname,
    teamId: player.teamId,
    teamName: player.teamName,
    position: player.position,
    rotationY: player.rotationY,
  }));
};

export const getMatchPlayers = (matchId) => {
  const matchPlayers = matches.get(matchId);

  if (!matchPlayers) return [];

  return Array.from(matchPlayers.values()).map((player) => ({
    playerId: player.playerId,
    nickname: player.nickname,
    teamId: player.teamId,
    teamName: player.teamName,
    position: player.position,
    rotationY: player.rotationY,
  }));
};
