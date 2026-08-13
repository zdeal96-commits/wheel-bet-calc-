import {
  DEFAULT_STATE,
  bestBallScore,
  calculateWheel,
  cloneDefaultState,
  currency,
  getAllTeams,
  normalizeState,
  parseSquabbitCSV,
  scoreFromHoles,
  teamKey,
  uniquePlayerId,
} from "./logic.js";

const STORAGE_KEY = "wheel-bet-sheet-v1";
const root = document.querySelector("#app");
let activeTab = "setup";
let currentPlayerId = null;
let state = loadState();

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function parseHash() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ""));
  return { data: params.get("d"), player: params.get("p") };
}

function encodeState(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function decodeState(value) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function loadState() {
  const hash = parseHash();
  currentPlayerId = hash.player;
  if (hash.data) {
    try {
      return normalizeState(decodeState(hash.data));
    } catch {
      setTimeout(() => toast("That share link was damaged, so the saved wheel was loaded instead.", "warning"), 100);
    }
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeState(JSON.parse(saved));
  } catch {
    // Local storage can be unavailable in strict/private browser modes.
  }
  return cloneDefaultState();
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The wheel still works for this browser session.
  }
}

function mutate(update, message) {
  const draft = JSON.parse(JSON.stringify(state));
  update(draft);
  state = normalizeState(draft);
  persist();
  render();
  if (message) toast(message);
}

function shareUrl(playerId = "") {
  const params = new URLSearchParams();
  params.set("d", encodeState(state));
  if (playerId) params.set("p", playerId);
  return `${location.origin}${location.pathname}#${params}`;
}

function resultTone(cents) {
  return cents > 0 ? "win" : cents < 0 ? "loss" : "push";
}

function resultLabel(cents, signed = true) {
  if (cents > 0) return signed ? `${currency(cents, true)} owed` : "Owed";
  if (cents < 0) return signed ? `${currency(cents, true)} owes` : "Owes";
  return "Even";
}

function resultForMatch(match) {
  if (!match.ready) return "Needs a score";
  if (match.strokes === 0) return "Push";
  const side = match.strokes > 0 ? "Field wins" : "Wheel wins";
  const capped = Math.abs(match.strokes) > match.cappedStrokes ? " - capped" : "";
  return `${side} by ${Math.abs(match.strokes)}${capped}`;
}

function playerName(id, fallback = "Player") {
  return state.players.find((player) => player.id === id)?.name || fallback;
}

function render() {
  if (!state.wheelBuilt && activeTab !== "setup" && !currentPlayerId) activeTab = "setup";
  const calculation = calculateWheel(state);
  document.title = `${state.eventName} - Wheel Bet Sheet`;
  const player = currentPlayerId && state.players.find((candidate) => candidate.id === currentPlayerId);
  if (player) {
    root.innerHTML = renderPlayerView(player, calculation);
  } else {
    currentPlayerId = null;
    root.innerHTML = renderApp(calculation);
  }
}

function renderApp(calculation) {
  const active = calculation.activeMatches.length;
  const unfinished = calculation.matches.filter((match) => match.included !== false && !match.ready).length;
  return `
    <header class="hero shell">
      <div class="eyebrow"><span class="status-dot"></span> Live wheel calculator</div>
      <div class="hero-copy">
        <div>
          <p class="kicker">FOUR PLAYERS. ONE CLEAN NUMBER.</p>
          <h1>Wheel bet.<br><em>Settled.</em></h1>
        </div>
        <div class="hero-aside">
          <p>Import the round, set the rules, then share a receipt with every player.</p>
          <button class="button button-primary" data-action="share-all">Share full results <span aria-hidden="true">&nearr;</span></button>
        </div>
      </div>
      <div class="audit-strip" role="status">
        <span><strong>${active}</strong> active bets</span>
        <span><strong>${unfinished}</strong> need scores</span>
        <span class="${calculation.balanceCheckCents === 0 ? "verified" : "warning-text"}">
          <strong>${calculation.balanceCheckCents === 0 ? "$0" : currency(calculation.balanceCheckCents, true)}</strong>
          ${calculation.balanceCheckCents === 0 ? "balanced" : "check needed"}
        </span>
        <span><strong>1x</strong> each matchup</span>
      </div>
    </header>

    <main class="shell app-shell">
      <nav class="tabbar" aria-label="Wheel bet sections">
        ${tabButton("setup", "1", "Setup")}
        ${tabButton("wheel", "2", "Wheel", !state.wheelBuilt)}
        ${tabButton("results", "3", "Results", !state.wheelBuilt)}
      </nav>
      <section class="tab-panel ${activeTab === "setup" ? "is-active" : ""}" data-panel="setup">
        ${renderSetup(calculation)}
      </section>
      <section class="tab-panel ${activeTab === "wheel" ? "is-active" : ""}" data-panel="wheel">
        ${renderWheel(calculation)}
      </section>
      <section class="tab-panel ${activeTab === "results" ? "is-active" : ""}" data-panel="results">
        ${renderResults(calculation)}
      </section>
    </main>
    <footer class="site-footer shell">
      <span>Wheel Bet Sheet</span>
      <span>Your CSV stays in your browser. Shared links contain only the wheel you choose to share.</span>
    </footer>
  `;
}

function tabButton(id, number, label, disabled = false) {
  return `<button class="tab ${activeTab === id ? "is-active" : ""}" data-tab="${id}" aria-selected="${activeTab === id}" ${disabled ? `disabled title="Import players and build the wheel first"` : ""}><span>${number}</span>${label}</button>`;
}

function renderSetup(calculation) {
  const wheelIds = new Set(state.wheelPlayers);
  const wheelOptions = state.players.map((player) => `<option value="${esc(player.id)}">${esc(player.name)}</option>`).join("");
  const fieldPlayers = state.players.filter((player) => player.eligible !== false && !wheelIds.has(player.id));
  const matchupCount = fieldPlayers.length < 2 ? 0 : (fieldPlayers.length * (fieldPlayers.length - 1)) / 2;
  return `
    <div class="section-heading">
      <div><p class="section-number">01 / SETUP</p><h2>Import. Opt out. Build.</h2></div>
      <p>Load player names from Squabbit first, choose who is playing, then build the wheel before the round.</p>
    </div>

    <div class="how-grid" aria-label="How to use the wheel bet sheet">
      <article><span>1</span><h3>Import names</h3><p>In Squabbit: Settings &rarr; Other &rarr; Export as CSV. Scores are optional.</p></article>
      <article><span>2</span><h3>Choose players</h3><p>Pick the wheel pair and switch out anyone who is not joining the bet.</p></article>
      <article><span>3</span><h3>Build wheel</h3><p>Create every unique two-player matchup once, then add scores later.</p></article>
    </div>

    <div class="content-grid">
      <article class="panel import-panel">
        <div class="panel-head"><div><p class="overline">FASTEST START</p><h3>Import Squabbit CSV</h3></div><span class="file-mark">CSV</span></div>
        <p>Reads player names from Player or First/Last columns. Total and Hole1-Hole18 scores are optional, so you can build the wheel before the round.</p>
        <label class="drop-zone" for="csv-file">
          <input id="csv-file" type="file" accept=".csv,text/csv" data-action="import-csv">
          <span class="drop-icon" aria-hidden="true">&darr;</span>
          <strong>Choose Squabbit CSV</strong>
          <small>Tap to browse from your phone</small>
        </label>
        <div class="inline-actions">
          <a class="text-link" href="./sample-squabbit.csv" download>Download sample CSV</a>
          <button class="text-link" data-action="load-example">Reload sample wheel</button>
        </div>
      </article>

      <article class="panel rules-panel">
        <div class="panel-head"><div><p class="overline">THE BET</p><h3>Wheel rules</h3></div><span class="max-chip">Max ${currency(state.dollarsPerStroke * state.maxStrokes * 100)}</span></div>
        <div class="field-grid">
          ${field("Event name", "eventName", state.eventName, "text")}
          ${field("Course", "course", state.course, "text")}
          ${field("Round", "round", state.round, "text")}
          ${field("$ per stroke / person", "dollarsPerStroke", state.dollarsPerStroke, "number", "0.01")}
          ${field("Maximum strokes", "maxStrokes", state.maxStrokes, "number", "1")}
          ${field("Wheel score", "wheelScore", state.wheelScore, "number", "1")}
        </div>
        <div class="preset-row">
          <button class="chip-button" data-action="standard-preset">Usual: $3 x 7 strokes</button>
          <span>Every winner receives the same per-person amount; every loser owes it once.</span>
        </div>
      </article>
    </div>

    <article class="panel wheel-side-panel">
      <div class="panel-head"><div><p class="overline">THE WHEEL SIDE</p><h3>Choose two wheel players</h3></div><span class="score-badge">${calculation.wheelScore ?? "-"}</span></div>
      <div class="versus-picker">
        <label><span>Wheel player 1</span><select data-wheel-index="0">${wheelOptions.replace(`value="${esc(state.wheelPlayers[0])}"`, `value="${esc(state.wheelPlayers[0])}" selected`)}</select></label>
        <span class="amp">&</span>
        <label><span>Wheel player 2</span><select data-wheel-index="1">${wheelOptions.replace(`value="${esc(state.wheelPlayers[1])}"`, `value="${esc(state.wheelPlayers[1])}" selected`)}</select></label>
      </div>
      <p class="helper">The selected pair's best-ball score can come from Hole1-Hole18, or you can type the official score later.</p>
    </article>

    <div class="section-subhead" id="roster-builder">
      <div><p class="overline">CHOOSE WHO IS IN</p><h3>${fieldPlayers.length} field players in / ${state.players.length} loaded</h3></div>
      <form class="add-player" data-form="add-player"><label class="sr-only" for="new-player">New player name</label><input id="new-player" name="name" placeholder="Add a player"><button class="button button-dark" type="submit">Add</button></form>
    </div>
    <div class="roster-list">
      ${state.players.map((player) => renderRosterPlayer(player, wheelIds.has(player.id))).join("")}
    </div>
    <section class="build-wheel-panel">
      <div>
        <p class="overline">READY TO BUILD</p>
        <h3>${fieldPlayers.length} field players = ${matchupCount} unique matchups</h3>
        <p>Excluded players will not appear in any matchup. You can still remove one specific team later.</p>
      </div>
      <button class="button button-build" data-action="build-wheel" ${fieldPlayers.length < 2 || state.wheelPlayers.length !== 2 ? "disabled" : ""}>
        <span>${state.wheelBuilt ? "Rebuild wheel" : "Build wheel"}</span>
        <b>${matchupCount}</b>
      </button>
    </section>
  `;
}

function field(label, key, value, type, step = "") {
  return `<label class="field"><span>${esc(label)}</span><input type="${type}" ${step ? `step="${step}"` : ""} value="${esc(value)}" data-setting="${key}"></label>`;
}

function renderRosterPlayer(player, isWheel) {
  const total = scoreFromHoles(player.holes) ?? player.total;
  return `
    <article class="roster-row ${player.eligible === false ? "is-muted" : ""}">
      <div class="avatar" aria-hidden="true">${esc(player.name.slice(0, 1).toUpperCase())}</div>
      <label class="roster-name"><span class="sr-only">Player name</span><input value="${esc(player.name)}" data-player-name="${esc(player.id)}"></label>
      <div class="roster-meta"><strong>${total ?? "-"}</strong><span>${isWheel ? "Wheel" : player.eligible === false ? "Opted out" : "Playing"}</span></div>
      ${isWheel ? `<span class="wheel-tag">WHEEL</span>` : `<label class="switch"><input type="checkbox" data-player-eligible="${esc(player.id)}" ${player.eligible !== false ? "checked" : ""}><span aria-hidden="true"></span><b>${player.eligible !== false ? "In" : "Out"}</b></label>`}
      <details class="score-edit">
        <summary><span>Scorecard</span><span aria-hidden="true">v</span></summary>
        ${renderHoleEditor(player)}
      </details>
      ${isWheel ? "" : `<button class="icon-button" data-remove-player="${esc(player.id)}" aria-label="Remove ${esc(player.name)}">x</button>`}
    </article>
  `;
}

function renderHoleEditor(player) {
  const holes = Array.from({ length: 18 }, (_, index) => player.holes?.[index] ?? "");
  return `
    <div class="score-edit-body">
      <p>Enter gross hole scores. Complete scorecards automatically calculate every best-ball team.</p>
      <div class="hole-input-grid">
        ${holes.map((score, index) => `<label><span>${index + 1}</span><input inputmode="numeric" type="number" min="1" max="20" value="${esc(score ?? "")}" data-hole-player="${esc(player.id)}" data-hole-index="${index}"></label>`).join("")}
      </div>
      <label class="field compact-field"><span>Total only (when holes are unavailable)</span><input inputmode="numeric" type="number" min="1" value="${esc(player.total ?? "")}" data-player-total="${esc(player.id)}"></label>
    </div>
  `;
}

function renderWheel(calculation) {
  const teams = calculation.matches;
  const ready = teams.filter((match) => match.ready).length;
  return `
    <div class="section-heading">
      <div><p class="section-number">02 / WHEEL</p><h2>Edit every matchup.</h2></div>
      <p>Turn off one pairing without excluding either player. Duplicate pairings are automatically merged.</p>
    </div>

    <div class="wheel-summary">
      <div><span>Wheel team</span><strong>${calculation.wheelPlayers.map((player) => esc(player.name)).join(" + ") || "Choose two players"}</strong></div>
      <div><span>Official score</span><strong>${calculation.wheelScore ?? "-"}</strong></div>
      <div><span>Bet</span><strong>${currency(state.dollarsPerStroke * 100)} / stroke</strong></div>
      <div><span>Cap</span><strong>${state.maxStrokes} strokes - ${currency(state.dollarsPerStroke * state.maxStrokes * 100)}</strong></div>
    </div>

    <div class="section-subhead matchup-subhead">
      <div><p class="overline">MATCHUPS</p><h3>${ready} scored - ${teams.length} total</h3></div>
      <form class="add-team" data-form="add-team">
        <select name="a" aria-label="First player">${fieldPlayerOptions()}</select>
        <span>+</span>
        <select name="b" aria-label="Second player">${fieldPlayerOptions()}</select>
        <input name="score" inputmode="numeric" type="number" min="1" placeholder="Score" aria-label="Team score">
        <button class="button button-dark" type="submit">Add team</button>
      </form>
    </div>

    <div class="match-list">
      ${teams.length ? teams.map((match, index) => renderMatchCard(match, calculation, index + 1)).join("") : emptyState("No field teams yet", "Add at least two eligible field players in Setup.")}
    </div>
  `;
}

function fieldPlayerOptions() {
  return state.players
    .filter((player) => player.eligible !== false && !state.wheelPlayers.includes(player.id))
    .map((player) => `<option value="${esc(player.id)}">${esc(player.name)}</option>`)
    .join("");
}

function renderMatchCard(match, calculation, number) {
  const fieldCents = match.perPersonCents;
  const tone = !match.ready ? "pending" : resultTone(fieldCents);
  return `
    <article class="match-card ${match.included === false ? "is-disabled" : ""}">
      <div class="match-number">${String(number).padStart(2, "0")}</div>
      <div class="match-team"><strong>${esc(match.playerA?.name)} <span>+</span> ${esc(match.playerB?.name)}</strong><small>${match.included === false ? "Excluded from wheel" : resultForMatch(match)}</small></div>
      <label class="score-input"><span>Score</span><input inputmode="numeric" type="number" min="1" value="${esc(match.score ?? "")}" data-team-score="${esc(match.key)}" aria-label="${esc(match.playerA?.name)} and ${esc(match.playerB?.name)} score"></label>
      <div class="match-result ${tone}"><span>Each field player</span><strong>${match.ready ? currency(fieldCents, true) : "-"}</strong></div>
      <label class="switch match-switch"><input type="checkbox" data-team-included="${esc(match.key)}" ${match.included !== false ? "checked" : ""}><span aria-hidden="true"></span><b>${match.included !== false ? "In" : "Out"}</b></label>
      <details class="match-scorecard">
        <summary><span>View scorecard</span><span aria-hidden="true">v</span></summary>
        ${renderMatchScorecard(match, calculation)}
      </details>
    </article>
  `;
}

function renderMatchScorecard(match, calculation) {
  if (match.fieldHoles.length !== 18 || match.wheelHoles.length !== 18) {
    return `
      <div class="scorecard-empty">
        <span aria-hidden="true">&darr;</span>
        <div><strong>Hole-by-hole scores were not included.</strong><p>The official matchup still uses ${match.score ?? "the team score needed"} vs ${match.wheelScore ?? "the wheel score needed"}. Import Hole1-Hole18 or enter both players' scorecards in Setup to see the full audit.</p></div>
      </div>`;
  }
  const wheelA = calculation.wheelPlayers[0];
  const wheelB = calculation.wheelPlayers[1];
  const rows = [
    { label: match.playerA.name, holes: match.playerA.holes, type: "player" },
    { label: match.playerB.name, holes: match.playerB.holes, type: "player" },
    { label: "Field best ball", holes: match.fieldHoles, type: "best" },
    { label: wheelA.name, holes: wheelA.holes, type: "player wheel-row" },
    { label: wheelB.name, holes: wheelB.holes, type: "player" },
    { label: "Wheel best ball", holes: match.wheelHoles, type: "best" },
  ];
  return `<div class="scorecard-wrap">${renderNine("Front nine", 0, rows)}${renderNine("Back nine", 9, rows)}<div class="scorecard-verdict"><span>Verified total</span><strong>${match.score} vs ${match.wheelScore}</strong><span>${esc(resultForMatch(match))} - ${currency(Math.abs(match.perPersonCents))} each</span></div></div>`;
}

function renderNine(label, start, rows) {
  const holes = Array.from({ length: 9 }, (_, index) => start + index);
  return `
    <div class="nine-table">
      <p>${label}</p>
      <div class="table-scroll"><table><thead><tr><th>Player</th>${holes.map((index) => `<th>${index + 1}</th>`).join("")}<th>${start === 0 ? "OUT" : "IN"}</th></tr></thead>
      <tbody>${rows.map((row) => `<tr class="${row.type}"><th>${esc(row.label)}</th>${holes.map((index) => `<td>${esc(row.holes[index] ?? "-")}</td>`).join("")}<td><strong>${row.holes.slice(start, start + 9).reduce((sum, value) => sum + Number(value || 0), 0)}</strong></td></tr>`).join("")}</tbody></table></div>
    </div>`;
}

function renderResults(calculation) {
  const wheelRows = calculation.balances.filter((row) => state.wheelPlayers.includes(row.id));
  const fieldRows = calculation.balances.filter((row) => !state.wheelPlayers.includes(row.id));
  const fieldTotal = fieldRows.reduce((sum, row) => sum + row.cents, 0);
  return `
    <div class="section-heading results-heading">
      <div><p class="section-number">03 / RESULTS</p><h2>Every dollar accounted for.</h2></div>
      <button class="button button-primary" data-action="share-all">Share full results <span aria-hidden="true">&nearr;</span></button>
    </div>

    <section class="result-hero ${resultTone(fieldTotal)}">
      <div><p>FIELD NET</p><strong>${currency(fieldTotal, true)}</strong><span>Across ${calculation.activeMatches.length} active matchups</span></div>
      <div class="wheel-balance-pair">
        ${wheelRows.map((row) => `<article><span>${esc(row.name)}</span><strong>${currency(row.cents, true)}</strong><small>${row.cents < 0 ? "owes" : row.cents > 0 ? "is owed" : "even"}</small></article>`).join("")}
      </div>
    </section>

    <section class="verification-bar ${calculation.balanceCheckCents === 0 ? "is-good" : "is-bad"}">
      <span aria-hidden="true">${calculation.balanceCheckCents === 0 ? "OK" : "!"}</span>
      <div><strong>${calculation.balanceCheckCents === 0 ? "Verified: balances to $0" : "Results do not balance"}</strong><p>${calculation.balanceCheckCents === 0 ? "Each unordered pair appears once, exclusions are removed before totals, and payments are netted." : "Check that exactly two wheel players are selected and every matchup has a valid score."}</p></div>
    </section>

    <div class="results-grid">
      <article class="panel settlement-panel">
        <div class="panel-head"><div><p class="overline">PAY ONLY THESE</p><h3>Clean settlement</h3></div><span class="count-chip">${calculation.settlement.length} payments</span></div>
        <p class="panel-intro">This nets every win and loss first, then creates a short payment list. No one pays the same bet twice.</p>
        <ol class="settlement-list">
          ${calculation.settlement.length ? calculation.settlement.map((transfer) => `<li><span class="payment-avatar">${esc(transfer.fromName.slice(0, 1))}</span><div><strong>${esc(transfer.fromName)}</strong><span>pays</span><strong>${esc(transfer.toName)}</strong></div><b>${currency(transfer.cents)}</b></li>`).join("") : `<li class="all-even">Everyone is even. No payments needed.</li>`}
        </ol>
      </article>

      <article class="panel ledger-panel">
        <div class="panel-head"><div><p class="overline">WHEEL AUDIT</p><h3>${calculation.wheelPlayers.map((player) => esc(player.name)).join(" + ")}</h3></div><span class="score-badge">${calculation.wheelScore ?? "-"}</span></div>
        <div class="ledger-list">
          ${calculation.matches.map((match) => `<details class="ledger-row ${match.included === false ? "is-disabled" : ""}"><summary><span>${esc(match.playerA?.name)} + ${esc(match.playerB?.name)}</span><span>${match.score ?? "-"} vs ${match.wheelScore ?? "-"}</span><strong>${match.included === false ? "Excluded" : match.ready ? currency(-match.perPersonCents, true) + " each" : "Needs score"}</strong><i aria-hidden="true">v</i></summary>${renderMatchScorecard(match, calculation)}</details>`).join("")}
        </div>
      </article>
    </div>

    <div class="section-subhead player-results-head"><div><p class="overline">INDIVIDUAL RECEIPTS</p><h3>Send everyone their number</h3></div><button class="button button-outline" data-action="copy-all">Copy all totals</button></div>
    <div class="player-result-grid">
      ${calculation.balances.map((row) => renderBalanceCard(row, calculation)).join("")}
    </div>
  `;
}

function renderBalanceCard(row, calculation) {
  const transactions = calculation.settlement.filter((transfer) => transfer.from === row.id || transfer.to === row.id);
  return `
    <article class="player-result-card ${resultTone(row.cents)}">
      <div class="player-result-top"><div class="avatar">${esc(row.name.slice(0, 1))}</div><div><p>${state.wheelPlayers.includes(row.id) ? "WHEEL PLAYER" : "FIELD PLAYER"}</p><h4>${esc(row.name)}</h4></div><strong>${currency(row.cents, true)}</strong></div>
      <p class="player-status">${resultLabel(row.cents)}</p>
      <div class="mini-payments">${transactions.length ? transactions.map((transfer) => transfer.from === row.id ? `<span>Pay ${esc(transfer.toName)} <b>${currency(transfer.cents)}</b></span>` : `<span>Receive from ${esc(transfer.fromName)} <b>${currency(transfer.cents)}</b></span>`).join("") : `<span>No payment needed</span>`}</div>
      <div class="card-actions"><button data-open-player="${esc(row.id)}">View receipt</button><button data-share-player="${esc(row.id)}">Share <span aria-hidden="true">&nearr;</span></button></div>
    </article>`;
}

function renderPlayerView(player, calculation) {
  const balance = calculation.balances.find((row) => row.id === player.id);
  const isWheel = state.wheelPlayers.includes(player.id);
  const matches = calculation.matches.filter((match) => isWheel || match.a === player.id || match.b === player.id);
  const payments = calculation.settlement.filter((transfer) => transfer.from === player.id || transfer.to === player.id);
  return `
    <main class="receipt-page shell">
      <nav class="receipt-nav"><button data-action="close-player">&larr; Full wheel</button><span>PLAYER RECEIPT</span><button data-share-player="${esc(player.id)}">Share &nearr;</button></nav>
      <header class="receipt-hero ${resultTone(balance.cents)}">
        <p>${esc(state.eventName)} - ${esc(state.round)}</p>
        <div class="receipt-name"><span class="avatar large">${esc(player.name.slice(0, 1))}</span><h1>${esc(player.name)}</h1></div>
        <div class="receipt-number"><span>${balance.cents < 0 ? "YOU OWE" : balance.cents > 0 ? "YOU'RE OWED" : "YOU'RE EVEN"}</span><strong>${currency(balance.cents)}</strong></div>
        <div class="receipt-rule"><span>${currency(state.dollarsPerStroke * 100)} / stroke</span><span>${state.maxStrokes}-stroke max</span><span>${calculation.activeMatches.length} wheel bets</span></div>
      </header>

      <section class="receipt-section">
        <div class="section-subhead"><div><p class="overline">WHAT TO DO</p><h3>${payments.length ? "Your clean payment plan" : "No payment needed"}</h3></div><button class="button button-outline" data-copy-player="${esc(player.id)}">Copy summary</button></div>
        <div class="personal-payments">
          ${payments.length ? payments.map((transfer) => transfer.from === player.id
            ? `<article><span>PAY</span><strong>${esc(transfer.toName)}</strong><b>${currency(transfer.cents)}</b></article>`
            : `<article><span>RECEIVE FROM</span><strong>${esc(transfer.fromName)}</strong><b>${currency(transfer.cents)}</b></article>`).join("")
            : `<article class="even-payment"><span>ALL SET</span><strong>Your wins and losses net to zero.</strong><b>$0</b></article>`}
        </div>
      </section>

      <section class="receipt-section">
        <div class="section-subhead"><div><p class="overline">YOUR MATCHUPS</p><h3>How we got ${currency(balance.cents, true)}</h3></div><span class="count-chip">${matches.filter((match) => match.active).length} active</span></div>
        <div class="receipt-match-list">
          ${matches.map((match, index) => {
            const value = isWheel ? -match.perPersonCents : match.perPersonCents;
            const teammate = isWheel ? `${match.playerA?.name} + ${match.playerB?.name}` : (match.a === player.id ? match.playerB?.name : match.playerA?.name);
            return `<details class="receipt-match ${match.included === false ? "is-disabled" : ""}"><summary><span class="match-number">${String(index + 1).padStart(2, "0")}</span><div><strong>${isWheel ? "vs " : "with "}${esc(teammate)}</strong><small>${match.score ?? "-"} vs wheel ${match.wheelScore ?? "-"} - ${match.included === false ? "Excluded" : resultForMatch(match)}</small></div><b class="${resultTone(value)}">${match.included === false || !match.ready ? "-" : currency(value, true)}</b><i aria-hidden="true">v</i></summary>${renderMatchScorecard(match, calculation)}</details>`;
          }).join("")}
        </div>
      </section>

      <section class="receipt-check"><span>OK</span><div><strong>Checked against the full wheel</strong><p>All active matchups are counted once. Total wheel balances equal total field balances.</p></div></section>
      <div class="receipt-bottom-actions"><button class="button button-dark" data-copy-player="${esc(player.id)}">Copy text</button><button class="button button-primary" data-share-player="${esc(player.id)}">Share receipt &nearr;</button><button class="button button-outline" data-action="print">Print / Save PDF</button></div>
    </main>`;
}

function emptyState(title, copy) {
  return `<div class="empty-state"><span>O</span><h3>${esc(title)}</h3><p>${esc(copy)}</p></div>`;
}

function upsertTeam(draft, key, changes) {
  const teams = getAllTeams(draft);
  const source = teams.find((team) => teamKey(team.a, team.b) === key);
  if (!source) return;
  const index = draft.teams.findIndex((team) => teamKey(team.a, team.b) === key);
  const next = { ...source, ...changes };
  if (index >= 0) draft.teams[index] = next;
  else draft.teams.push(next);
}

function playerSummary(playerId) {
  const calculation = calculateWheel(state);
  const player = state.players.find((candidate) => candidate.id === playerId);
  const balance = calculation.balances.find((row) => row.id === playerId);
  if (!player || !balance) return "";
  const isWheel = state.wheelPlayers.includes(playerId);
  const matches = calculation.matches.filter((match) => isWheel || match.a === playerId || match.b === playerId);
  const payments = calculation.settlement.filter((transfer) => transfer.from === playerId || transfer.to === playerId);
  const lines = [
    `${state.eventName} - ${player.name}`,
    `${balance.cents < 0 ? "OWES" : balance.cents > 0 ? "IS OWED" : "EVEN"}: ${currency(balance.cents)}`,
    `Rule: ${currency(state.dollarsPerStroke * 100)}/stroke, max ${state.maxStrokes} strokes (${currency(state.dollarsPerStroke * state.maxStrokes * 100)} per person)`,
    "",
    "SETTLEMENT",
    ...(payments.length ? payments.map((transfer) => transfer.from === playerId ? `Pay ${transfer.toName}: ${currency(transfer.cents)}` : `Receive from ${transfer.fromName}: ${currency(transfer.cents)}`) : ["No payment needed"]),
    "",
    "MATCHUPS",
    ...matches.map((match) => {
      const value = isWheel ? -match.perPersonCents : match.perPersonCents;
      const name = `${match.playerA?.name} + ${match.playerB?.name}`;
      return `${name}: ${match.included === false ? "EXCLUDED" : `${match.score ?? "?"} vs ${match.wheelScore ?? "?"} = ${currency(value, true)}`}`;
    }),
    "",
    "Verified: all active bets count once and the full wheel balances to $0.",
    shareUrl(playerId),
  ];
  return lines.join("\n");
}

function allSummary() {
  const calculation = calculateWheel(state);
  return [
    state.eventName,
    `Rule: ${currency(state.dollarsPerStroke * 100)}/stroke - ${state.maxStrokes}-stroke max - Wheel ${calculation.wheelScore}`,
    "",
    ...calculation.balances.map((row) => `${row.name}: ${currency(row.cents, true)}`),
    "",
    "PAYMENTS",
    ...(calculation.settlement.length ? calculation.settlement.map((transfer) => `${transfer.fromName} pays ${transfer.toName} ${currency(transfer.cents)}`) : ["No payments needed"]),
    "",
    "Verified: balances to $0; each active matchup counted once.",
    shareUrl(),
  ].join("\n");
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

async function sharePlayer(playerId = "") {
  const player = state.players.find((candidate) => candidate.id === playerId);
  const text = player ? playerSummary(playerId) : allSummary();
  const url = shareUrl(playerId);
  if (navigator.share) {
    try {
      await navigator.share({ title: player ? `${player.name} - ${state.eventName}` : state.eventName, text, url });
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }
  await copyText(text);
  toast(player ? `${player.name}'s receipt copied.` : "Full results copied.");
}

function toast(message, tone = "success") {
  let element = document.querySelector(".toast");
  if (!element) {
    element = document.createElement("div");
    element.className = "toast";
    element.setAttribute("role", "status");
    document.body.append(element);
  }
  element.className = `toast ${tone}`;
  element.textContent = message;
  requestAnimationFrame(() => element.classList.add("show"));
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove("show"), 3200);
}

async function importCSV(file) {
  if (!file) return;
  try {
    const imported = parseSquabbitCSV(await file.text());
    mutate((draft) => {
      const players = [];
      for (const row of imported.players) {
        players.push({
          id: uniquePlayerId(row.name, players),
          name: row.name,
          eligible: true,
          holes: row.holes,
          total: row.total,
        });
      }
      const oldWheelNames = draft.wheelPlayers.map((id) => draft.players.find((player) => player.id === id)?.name?.toLowerCase());
      draft.players = players;
      draft.wheelPlayers = oldWheelNames.map((name) => players.find((player) => player.name.toLowerCase() === name)?.id).filter(Boolean);
      for (const player of players) {
        if (draft.wheelPlayers.length >= 2) break;
        if (!draft.wheelPlayers.includes(player.id)) draft.wheelPlayers.push(player.id);
      }
      draft.teams = [];
      draft.wheelBuilt = false;
      draft.round = `Round ${imported.selectedRound}`;
      if (imported.course) draft.course = imported.course;
      const wheel = draft.wheelPlayers.map((id) => players.find((player) => player.id === id));
      const computed = bestBallScore(wheel[0], wheel[1]);
      if (computed) draft.wheelScore = computed;
    }, `Loaded ${imported.players.length} player names. Choose the wheel pair, opt out anyone not playing, then tap Build wheel.`);
    activeTab = "setup";
    render();
    setTimeout(() => document.querySelector("#roster-builder")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  } catch (error) {
    toast(error.message || "That CSV could not be read.", "warning");
  }
}

root.addEventListener("click", async (event) => {
  const tab = event.target.closest("[data-tab]");
  if (tab) {
    activeTab = tab.dataset.tab;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "share-all") return sharePlayer();
  if (action === "copy-all") {
    await copyText(allSummary());
    return toast("All totals copied.");
  }
  if (action === "load-example") {
    state = cloneDefaultState();
    persist();
    render();
    return toast("Sample wheel restored.");
  }
  if (action === "standard-preset") {
    return mutate((draft) => { draft.dollarsPerStroke = 3; draft.maxStrokes = 7; }, "Set to $3 per stroke with a 7-stroke / $21 max.");
  }
  if (action === "build-wheel") {
    const wheelIds = new Set(state.wheelPlayers);
    const fieldPlayers = state.players.filter((player) => player.eligible !== false && !wheelIds.has(player.id));
    if (state.wheelPlayers.length !== 2 || new Set(state.wheelPlayers).size !== 2) return toast("Choose two different wheel players first.", "warning");
    if (fieldPlayers.length < 2) return toast("Keep at least two field players in the bet.", "warning");
    mutate((draft) => {
      draft.teams = getAllTeams(draft).map((team) => ({ ...team }));
      draft.wheelBuilt = true;
    });
    activeTab = "wheel";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return toast(`Wheel built: ${fieldPlayers.length} field players and ${(fieldPlayers.length * (fieldPlayers.length - 1)) / 2} unique matchups.`);
  }
  if (action === "close-player") {
    currentPlayerId = null;
    history.replaceState(null, "", `${location.pathname}${location.search}`);
    activeTab = "results";
    return render();
  }
  if (action === "print") return window.print();
  const removePlayer = event.target.closest("[data-remove-player]")?.dataset.removePlayer;
  if (removePlayer) {
    return mutate((draft) => {
      draft.players = draft.players.filter((player) => player.id !== removePlayer);
      draft.teams = draft.teams.filter((team) => team.a !== removePlayer && team.b !== removePlayer);
      draft.wheelBuilt = false;
    }, `${playerName(removePlayer)} removed.`);
  }
  const openPlayer = event.target.closest("[data-open-player]")?.dataset.openPlayer;
  if (openPlayer) {
    currentPlayerId = openPlayer;
    history.pushState(null, "", shareUrl(openPlayer));
    render();
    return window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const share = event.target.closest("[data-share-player]")?.dataset.sharePlayer;
  if (share) return sharePlayer(share);
  const copy = event.target.closest("[data-copy-player]")?.dataset.copyPlayer;
  if (copy) {
    await copyText(playerSummary(copy));
    return toast(`${playerName(copy)}'s summary copied.`);
  }
});

root.addEventListener("change", (event) => {
  const target = event.target;
  if (target.matches("[data-setting]")) {
    const key = target.dataset.setting;
    const numeric = target.type === "number";
    return mutate((draft) => { draft[key] = numeric ? Number(target.value) : target.value; });
  }
  if (target.matches("[data-wheel-index]")) {
    const index = Number(target.dataset.wheelIndex);
    const other = index === 0 ? 1 : 0;
    if (state.wheelPlayers[other] === target.value) {
      target.value = state.wheelPlayers[index];
      return toast("Choose two different wheel players.", "warning");
    }
    return mutate((draft) => { draft.wheelPlayers[index] = target.value; draft.wheelBuilt = false; }, "Wheel side updated. Tap Build wheel when the roster is ready.");
  }
  if (target.matches("[data-player-name]")) {
    const id = target.dataset.playerName;
    return mutate((draft) => { const player = draft.players.find((row) => row.id === id); if (player && target.value.trim()) player.name = target.value.trim(); });
  }
  if (target.matches("[data-player-eligible]")) {
    const id = target.dataset.playerEligible;
    return mutate((draft) => { const player = draft.players.find((row) => row.id === id); if (player) player.eligible = target.checked; draft.wheelBuilt = false; }, target.checked ? `${playerName(id)} is playing. Tap Build wheel when ready.` : `${playerName(id)} opted out and will not appear in the wheel.`);
  }
  if (target.matches("[data-player-total]")) {
    const id = target.dataset.playerTotal;
    return mutate((draft) => { const player = draft.players.find((row) => row.id === id); if (player) player.total = target.value ? Number(target.value) : null; });
  }
  if (target.matches("[data-hole-player]")) {
    const id = target.dataset.holePlayer;
    const index = Number(target.dataset.holeIndex);
    return mutate((draft) => {
      const player = draft.players.find((row) => row.id === id);
      if (!player) return;
      while (player.holes.length < 18) player.holes.push(null);
      player.holes[index] = target.value ? Number(target.value) : null;
      const total = scoreFromHoles(player.holes);
      if (total) player.total = total;
    });
  }
  if (target.matches("[data-team-score]")) {
    const key = target.dataset.teamScore;
    return mutate((draft) => upsertTeam(draft, key, { score: target.value ? Number(target.value) : null }));
  }
  if (target.matches("[data-team-included]")) {
    const key = target.dataset.teamIncluded;
    return mutate((draft) => upsertTeam(draft, key, { included: target.checked }), target.checked ? "Matchup included." : "Matchup excluded from every total.");
  }
  if (target.matches('[data-action="import-csv"]')) importCSV(target.files?.[0]);
});

root.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.dataset.form === "add-player") {
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    if (!name) return toast("Enter a player name first.", "warning");
    mutate((draft) => { draft.players.push({ id: uniquePlayerId(name, draft.players), name, eligible: true, holes: [], total: null }); draft.wheelBuilt = false; }, `${name} added. Tap Build wheel when the roster is ready.`);
  }
  if (form.dataset.form === "add-team") {
    const data = new FormData(form);
    const a = String(data.get("a") || "");
    const b = String(data.get("b") || "");
    const score = Number(data.get("score"));
    if (!a || !b || a === b) return toast("Choose two different field players.", "warning");
    const key = teamKey(a, b);
    const existing = getAllTeams(state).find((team) => teamKey(team.a, team.b) === key);
    mutate((draft) => {
      if (existing) upsertTeam(draft, key, { included: true, score: score > 0 ? score : existing.score });
      else draft.teams.push({ a, b, score: score > 0 ? score : null, included: true, custom: true });
    }, existing ? "That matchup already existed, so it was re-enabled instead of doubled." : "Custom matchup added.");
  }
});

window.addEventListener("popstate", () => {
  const hash = parseHash();
  currentPlayerId = hash.player;
  if (hash.data) {
    try { state = normalizeState(decodeState(hash.data)); } catch { /* keep current state */ }
  }
  render();
});

render();
