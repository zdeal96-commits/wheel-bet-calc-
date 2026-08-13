export const PLAYER_IDS = {
  wheelA: "wheel-a",
  wheelB: "wheel-b",
  playerC: "player-c",
  playerD: "player-d",
  playerE: "player-e",
  playerF: "player-f",
  playerG: "player-g",
  playerH: "player-h",
  playerI: "player-i",
  playerJ: "player-j",
  playerK: "player-k",
  playerL: "player-l",
};

export const DEFAULT_STATE = {
  version: 1,
  isSample: true,
  wheelBuilt: false,
  eventName: "Sample Saturday Wheel",
  course: "Pine Ridge (Demo)",
  round: "Round 1",
  dollarsPerStroke: 3,
  maxStrokes: 7,
  wheelScore: null,
  wheelPlayers: [PLAYER_IDS.wheelA, PLAYER_IDS.wheelB],
  players: [
    { id: PLAYER_IDS.wheelA, name: "Wheel Player A", eligible: true, holes: [4, 5, 3, 5, 4, 5, 4, 3, 5, 4, 4, 4, 5, 5, 4, 4, 4, 5], total: 77 },
    { id: PLAYER_IDS.wheelB, name: "Wheel Player B", eligible: true, holes: [5, 4, 4, 5, 5, 4, 5, 3, 5, 5, 4, 3, 6, 4, 5, 4, 3, 5], total: 79 },
    { id: PLAYER_IDS.playerC, name: "Player C", eligible: true, holes: [4, 4, 3, 5, 4, 4, 4, 3, 4, 4, 4, 3, 5, 4, 4, 4, 3, 5], total: 71 },
    { id: PLAYER_IDS.playerD, name: "Player D", eligible: true, holes: [4, 5, 3, 5, 4, 4, 5, 3, 5, 4, 4, 3, 5, 5, 4, 4, 3, 5], total: 75 },
    { id: PLAYER_IDS.playerE, name: "Player E", eligible: true, holes: [5, 4, 4, 5, 4, 5, 4, 3, 5, 4, 5, 3, 6, 4, 4, 5, 4, 4], total: 78 },
    { id: PLAYER_IDS.playerF, name: "Player F", eligible: true, holes: [5, 5, 3, 6, 4, 4, 5, 4, 5, 4, 4, 4, 5, 5, 5, 4, 3, 6], total: 81 },
    { id: PLAYER_IDS.playerG, name: "Player G", eligible: true, holes: [5, 4, 4, 6, 5, 5, 4, 3, 6, 5, 5, 3, 5, 4, 5, 5, 4, 5], total: 83 },
    { id: PLAYER_IDS.playerH, name: "Player H", eligible: true, holes: [5, 5, 4, 6, 5, 4, 5, 4, 6, 4, 5, 4, 6, 5, 5, 5, 3, 5], total: 86 },
    { id: PLAYER_IDS.playerI, name: "Player I", eligible: true, holes: [4, 4, 3, 5, 4, 5, 4, 3, 5, 4, 4, 3, 5, 4, 4, 5, 3, 5], total: 74 },
    { id: PLAYER_IDS.playerJ, name: "Player J", eligible: true, holes: [4, 5, 4, 5, 5, 4, 5, 3, 6, 4, 5, 3, 5, 5, 4, 5, 3, 5], total: 80 },
    { id: PLAYER_IDS.playerK, name: "Player K", eligible: true, holes: [5, 5, 3, 6, 4, 5, 5, 4, 5, 5, 4, 4, 6, 4, 5, 4, 4, 6], total: 84 },
    { id: PLAYER_IDS.playerL, name: "Player L", eligible: true, holes: [6, 5, 4, 6, 5, 5, 5, 4, 6, 5, 5, 4, 6, 5, 5, 5, 4, 5], total: 90 },
  ],
  teams: [
    { a: PLAYER_IDS.playerC, b: PLAYER_IDS.playerE, score: null, included: false },
  ],
};

export function cloneDefaultState() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

export function slugify(value) {
  const base = String(value || "player")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "player";
  return base;
}

export function uniquePlayerId(name, players = []) {
  const base = slugify(name);
  const used = new Set(players.map((player) => player.id));
  if (!used.has(base)) return base;
  let index = 2;
  while (used.has(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}

export function teamKey(a, b) {
  return [String(a), String(b)].sort().join("__");
}

export function scoreFromHoles(holes) {
  if (!Array.isArray(holes) || holes.length < 18) return null;
  const scores = holes.slice(0, 18).map((value) => Number(value));
  if (scores.some((value) => !Number.isFinite(value) || value <= 0)) return null;
  return scores.reduce((sum, value) => sum + value, 0);
}

export function bestBallHoles(playerA, playerB) {
  if (!playerA || !playerB) return [];
  if (!Array.isArray(playerA.holes) || !Array.isArray(playerB.holes)) return [];
  if (playerA.holes.length < 18 || playerB.holes.length < 18) return [];
  const result = [];
  for (let index = 0; index < 18; index += 1) {
    const a = Number(playerA.holes[index]);
    const b = Number(playerB.holes[index]);
    if (!Number.isFinite(a) || a <= 0 || !Number.isFinite(b) || b <= 0) return [];
    result.push(Math.min(a, b));
  }
  return result;
}

export function bestBallScore(playerA, playerB) {
  const holes = bestBallHoles(playerA, playerB);
  return holes.length === 18 ? holes.reduce((sum, value) => sum + value, 0) : null;
}

export function normalizeState(raw) {
  const fallback = cloneDefaultState();
  if (!raw || typeof raw !== "object") return fallback;
  const players = Array.isArray(raw.players)
    ? raw.players
        .map((player, index) => ({
          id: String(player.id || uniquePlayerId(player.name || `Player ${index + 1}`, raw.players)),
          name: String(player.name || `Player ${index + 1}`).trim(),
          eligible: player.eligible !== false,
          holes: Array.isArray(player.holes)
            ? player.holes.slice(0, 18).map((value) => (value === "" || value == null ? null : Number(value)))
            : [],
          total: player.total == null || player.total === "" ? null : Number(player.total),
        }))
        .filter((player) => player.name)
    : fallback.players;

  const validIds = new Set(players.map((player) => player.id));
  const wheelPlayers = Array.isArray(raw.wheelPlayers)
    ? [...new Set(raw.wheelPlayers.map(String).filter((id) => validIds.has(id)))].slice(0, 2)
    : [];
  while (wheelPlayers.length < 2) {
    const next = players.find((player) => !wheelPlayers.includes(player.id));
    if (!next) break;
    wheelPlayers.push(next.id);
  }

  const seen = new Set();
  const teams = (Array.isArray(raw.teams) ? raw.teams : [])
    .map((team) => ({
      a: String(team.a || ""),
      b: String(team.b || ""),
      score: team.score == null || team.score === "" ? null : Number(team.score),
      included: team.included !== false,
      custom: team.custom === true,
    }))
    .filter((team) => {
      if (!validIds.has(team.a) || !validIds.has(team.b) || team.a === team.b) return false;
      const key = teamKey(team.a, team.b);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  return {
    version: 1,
    isSample: raw.isSample === true,
    wheelBuilt: raw.wheelBuilt === true,
    eventName: String(raw.eventName || fallback.eventName),
    course: String(raw.course || ""),
    round: String(raw.round || "Round 1"),
    dollarsPerStroke: Math.max(0, Number(raw.dollarsPerStroke ?? fallback.dollarsPerStroke) || 0),
    maxStrokes: Math.max(0, Math.round(Number(raw.maxStrokes ?? fallback.maxStrokes) || 0)),
    wheelScore: null,
    wheelPlayers,
    players,
    teams,
  };
}

function packHoles(holes) {
  return Array.from({ length: 18 }, (_, index) => {
    const value = Number(holes?.[index]);
    return Number.isFinite(value) && value > 0 && value <= 35 ? value.toString(36) : "_";
  }).join("");
}

function unpackHoles(value) {
  if (typeof value !== "string") return [];
  return [...value.slice(0, 18)].map((character) => {
    if (character === "_") return null;
    const score = Number.parseInt(character, 36);
    return Number.isFinite(score) && score > 0 ? score : null;
  });
}

export function packShareState(stateInput) {
  const state = normalizeState(stateInput);
  return {
    q: 2,
    s: state.isSample ? 1 : 0,
    b: state.wheelBuilt ? 1 : 0,
    e: state.eventName,
    c: state.course,
    r: state.round,
    d: state.dollarsPerStroke,
    m: state.maxStrokes,
    w: state.wheelPlayers,
    p: state.players.map((player) => [
      player.id,
      player.name,
      player.eligible === false ? 0 : 1,
      packHoles(player.holes),
      player.total,
    ]),
    x: state.teams
      .filter((team) => team.included === false || team.custom === true)
      .map((team) => [team.a, team.b, team.included === false ? 0 : 1, team.custom === true ? 1 : 0]),
  };
}

export function unpackShareState(payload) {
  if (!payload || payload.q !== 2 || !Array.isArray(payload.p)) return payload;
  return {
    version: 1,
    isSample: payload.s === 1,
    wheelBuilt: payload.b === 1,
    eventName: payload.e,
    course: payload.c,
    round: payload.r,
    dollarsPerStroke: payload.d,
    maxStrokes: payload.m,
    wheelScore: null,
    wheelPlayers: Array.isArray(payload.w) ? payload.w : [],
    players: payload.p.map((player) => ({
      id: String(player?.[0] || ""),
      name: String(player?.[1] || ""),
      eligible: player?.[2] !== 0,
      holes: unpackHoles(player?.[3]),
      total: player?.[4] == null ? null : Number(player[4]),
    })),
    teams: (Array.isArray(payload.x) ? payload.x : []).map((team) => ({
      a: String(team?.[0] || ""),
      b: String(team?.[1] || ""),
      score: null,
      included: team?.[2] !== 0,
      custom: team?.[3] === 1,
    })),
  };
}

export function getPlayerMap(state) {
  return new Map(state.players.map((player) => [player.id, player]));
}

export function getAllTeams(state) {
  const wheelIds = new Set(state.wheelPlayers);
  const field = state.players.filter((player) => player.eligible !== false && !wheelIds.has(player.id));
  const saved = new Map((state.teams || []).map((team) => [teamKey(team.a, team.b), { ...team }]));
  const teams = [];
  for (let first = 0; first < field.length; first += 1) {
    for (let second = first + 1; second < field.length; second += 1) {
      const a = field[first].id;
      const b = field[second].id;
      const stored = saved.get(teamKey(a, b));
      teams.push(stored || { a, b, score: null, included: true, custom: false });
    }
  }
  for (const team of saved.values()) {
    if (!teams.some((candidate) => teamKey(candidate.a, candidate.b) === teamKey(team.a, team.b))) {
      const a = state.players.find((player) => player.id === team.a);
      const b = state.players.find((player) => player.id === team.b);
      if (team.custom && a?.eligible !== false && b?.eligible !== false && !wheelIds.has(team.a) && !wheelIds.has(team.b)) {
        teams.push(team);
      }
    }
  }
  return teams;
}

export function calculateWheel(stateInput) {
  const state = normalizeState(stateInput);
  const players = getPlayerMap(state);
  const wheelA = players.get(state.wheelPlayers[0]);
  const wheelB = players.get(state.wheelPlayers[1]);
  const wheelScore = bestBallScore(wheelA, wheelB);
  const matches = getAllTeams(state).map((team) => {
    const playerA = players.get(team.a);
    const playerB = players.get(team.b);
    const computedScore = bestBallScore(playerA, playerB);
    const score = computedScore;
    const waitingOn = [wheelA, wheelB, playerA, playerB]
      .filter((player) => player && scoreFromHoles(player.holes) == null)
      .filter((player, index, list) => list.findIndex((candidate) => candidate.id === player.id) === index);
    const ready = Number.isFinite(score) && Number.isFinite(wheelScore);
    const strokes = ready ? Number(wheelScore) - Number(score) : 0;
    const cappedStrokes = Math.min(Math.abs(strokes), state.maxStrokes);
    const perPersonCents = ready ? Math.round(Math.sign(strokes) * cappedStrokes * state.dollarsPerStroke * 100) : 0;
    return {
      ...team,
      key: teamKey(team.a, team.b),
      playerA,
      playerB,
      score,
      computedScore,
      waitingOn,
      wheelScore,
      strokes,
      cappedStrokes,
      perPersonCents,
      ready,
      active: team.included !== false && ready,
      fieldHoles: bestBallHoles(playerA, playerB),
      wheelHoles: bestBallHoles(wheelA, wheelB),
    };
  });

  const balances = new Map(state.players.map((player) => [player.id, 0]));
  for (const match of matches) {
    if (!match.active) continue;
    balances.set(match.a, (balances.get(match.a) || 0) + match.perPersonCents);
    balances.set(match.b, (balances.get(match.b) || 0) + match.perPersonCents);
    for (const wheelId of state.wheelPlayers) {
      balances.set(wheelId, (balances.get(wheelId) || 0) - match.perPersonCents);
    }
  }

  const balanceRows = state.players.map((player) => ({
    ...player,
    cents: balances.get(player.id) || 0,
  }));
  const settlement = settleBalances(balanceRows);
  const balanceCheckCents = balanceRows.reduce((sum, row) => sum + row.cents, 0);
  const relevantIds = new Set([
    ...state.wheelPlayers,
    ...state.players.filter((player) => player.eligible !== false).map((player) => player.id),
  ]);
  const unfinishedPlayers = state.players.filter((player) => relevantIds.has(player.id) && scoreFromHoles(player.holes) == null);
  return {
    state,
    matches,
    activeMatches: matches.filter((match) => match.active),
    balances: balanceRows,
    settlement,
    balanceCheckCents,
    wheelScore,
    wheelPlayers: [wheelA, wheelB].filter(Boolean),
    unfinishedPlayers,
  };
}

export function mergeSquabbitPlayers(existingPlayers, incomingRows) {
  const players = (Array.isArray(existingPlayers) ? existingPlayers : []).map((player) => ({
    ...player,
    holes: Array.isArray(player.holes) ? [...player.holes] : [],
  }));
  const byName = new Map(players.map((player) => [player.name.trim().toLowerCase(), player]));
  let added = 0;
  let updated = 0;
  let newlyCompleted = 0;

  for (const row of Array.isArray(incomingRows) ? incomingRows : []) {
    const name = String(row.name || "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    let player = byName.get(key);
    const wasComplete = player ? scoreFromHoles(player.holes) != null : false;
    if (!player) {
      player = { id: uniquePlayerId(name, players), name, eligible: true, holes: [], total: null };
      players.push(player);
      byName.set(key, player);
      added += 1;
    } else {
      updated += 1;
    }

    if (Array.isArray(row.holes) && row.holes.length) {
      const merged = Array.from({ length: 18 }, (_, index) => {
        const incoming = row.holes[index];
        if (incoming != null && Number.isFinite(Number(incoming)) && Number(incoming) > 0) return Number(incoming);
        const current = player.holes?.[index];
        return current != null && Number.isFinite(Number(current)) && Number(current) > 0 ? Number(current) : null;
      });
      player.holes = merged;
    }
    const completedTotal = scoreFromHoles(player.holes);
    player.total = completedTotal ?? (row.total != null && Number.isFinite(Number(row.total)) ? Number(row.total) : player.total);
    if (!wasComplete && completedTotal != null) newlyCompleted += 1;
  }

  return { players, added, updated, newlyCompleted };
}

export function settleBalances(balanceRows) {
  const creditors = balanceRows
    .filter((row) => row.cents > 0)
    .map((row) => ({ ...row, remaining: row.cents }))
    .sort((a, b) => b.remaining - a.remaining || a.name.localeCompare(b.name));
  const debtors = balanceRows
    .filter((row) => row.cents < 0)
    .map((row) => ({ ...row, remaining: -row.cents }))
    .sort((a, b) => b.remaining - a.remaining || a.name.localeCompare(b.name));
  const transfers = [];
  let creditorIndex = 0;
  let debtorIndex = 0;
  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];
    const cents = Math.min(creditor.remaining, debtor.remaining);
    if (cents > 0) {
      transfers.push({ from: debtor.id, fromName: debtor.name, to: creditor.id, toName: creditor.name, cents });
      creditor.remaining -= cents;
      debtor.remaining -= cents;
    }
    if (creditor.remaining === 0) creditorIndex += 1;
    if (debtor.remaining === 0) debtorIndex += 1;
  }
  return transfers;
}

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const input = String(text || "").replace(/^\uFEFF/, "");
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field.trim());
      field = "";
    } else if (char === "\n") {
      row.push(field.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }
  row.push(field.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function canonicalHeader(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findColumn(headers, candidates) {
  const normalized = headers.map(canonicalHeader);
  for (const candidate of candidates) {
    const index = normalized.indexOf(canonicalHeader(candidate));
    if (index >= 0) return index;
  }
  return -1;
}

export function parseSquabbitCSV(text) {
  const data = parseCSV(text);
  if (data.length < 2) throw new Error("The CSV needs a header row and at least one player row.");
  const headers = data[0];
  const firstIndex = findColumn(headers, ["First", "First name"]);
  const lastIndex = findColumn(headers, ["Last", "Last name"]);
  const nameIndex = findColumn(headers, ["Player", "Player name", "Name", "Golfer"]);
  if (nameIndex < 0 && firstIndex < 0) {
    throw new Error("I could not find a Player/Name column or the Squabbit First and Last columns.");
  }
  const roundIndex = findColumn(headers, ["Round", "Round number"]);
  const courseIndex = findColumn(headers, ["Course", "Course name"]);
  const dateIndex = findColumn(headers, ["Date", "Round date"]);
  const totalIndex = findColumn(headers, ["Total", "Total score", "Gross", "Gross score", "Score"]);
  const holeIndexes = Array.from({ length: 18 }, (_, index) =>
    findColumn(headers, [`Hole${index + 1}`, `Hole ${index + 1}`, `H${index + 1}`]),
  );
  const hasHoleColumns = holeIndexes.some((index) => index >= 0);
  const rows = data.slice(1).map((cells, index) => {
    const first = firstIndex >= 0 ? cells[firstIndex] || "" : "";
    const last = lastIndex >= 0 ? cells[lastIndex] || "" : "";
    const name = (nameIndex >= 0 ? cells[nameIndex] : `${first} ${last}`).trim();
    const holes = holeIndexes.map((column) => {
      if (column < 0 || cells[column] === "") return null;
      const value = Number(cells[column]);
      return Number.isFinite(value) && value > 0 ? value : null;
    });
    const completeHoles = holes.every((value) => value != null);
    const providedTotal = totalIndex >= 0 && cells[totalIndex] !== "" ? Number(cells[totalIndex]) : null;
    return {
      sourceRow: index + 2,
      name,
      round: roundIndex >= 0 ? String(cells[roundIndex] || "1") : "1",
      course: courseIndex >= 0 ? String(cells[courseIndex] || "") : "",
      date: dateIndex >= 0 ? String(cells[dateIndex] || "") : "",
      holes: hasHoleColumns ? holes : [],
      total: completeHoles ? holes.reduce((sum, value) => sum + value, 0) : Number.isFinite(providedTotal) ? providedTotal : null,
    };
  }).filter((row) => row.name);
  if (!rows.length) throw new Error("No player rows with names were found.");

  const rounds = [...new Set(rows.map((row) => row.round))].sort((a, b) => Number(a) - Number(b));
  const selectedRound = rounds.at(-1);
  const selected = rows.filter((row) => row.round === selectedRound);
  const deduped = new Map();
  for (const row of selected) {
    const key = row.name.toLowerCase();
    const progress = row.holes.filter((value) => value != null).length;
    const savedProgress = deduped.get(key)?.holes?.filter((value) => value != null).length ?? -1;
    if (!deduped.has(key) || progress > savedProgress) deduped.set(key, row);
  }
  return {
    players: [...deduped.values()],
    selectedRound,
    availableRounds: rounds,
    course: selected.find((row) => row.course)?.course || "",
    date: selected.find((row) => row.date)?.date || "",
  };
}

export function currency(cents, signed = false) {
  const value = Math.abs(Number(cents) || 0) / 100;
  const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: value % 1 ? 2 : 0 }).format(value);
  if (!signed || cents === 0) return amount;
  return cents > 0 ? `+${amount}` : `-${amount}`;
}
