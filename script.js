const TEAMS = {
  france: {
    name: "France",
    flag: "🇫🇷",
    players: ["Mbappé", "Griezmann", "Tchouaméni", "Kolo Muani", "Barcola"]
  },
  spain: {
    name: "Spain",
    flag: "🇪🇸",
    players: ["Yamal", "Pedri", "Morata", "Williams", "Fabián"]
  },
  argentina: {
    name: "Argentina",
    flag: "🇦🇷",
    players: ["Messi", "Álvarez", "Mac Allister", "Di María", "Enzo"]
  },
  norway: {
    name: "Norway",
    flag: "🇳🇴",
    players: ["Haaland", "Ødegaard", "Sørloth", "Aarons", "Nusa"]
  }
};

const DIRECTIONS = ["left", "straight", "right"];
const MAX_ROUNDS = 5;

// ---------- GAME STATE ----------
// One object holding everything that changes during a match.
// Keeping ALL mutable state in one place makes the game easy to
// reason about and easy to reset for "Play Again".
let state = {
  userTeamKey: null,
  oppTeamKey: null,
  round: 1,          // current kick number
  userScore: 0,
  oppScore: 0,
  locked: false       // true while an animation is playing (ignore clicks)
};

// ---------- DOM REFERENCES ----------
// Cache elements once instead of querying the DOM every time.
const screens = {
  select: document.getElementById("screen-select"),
  game: document.getElementById("screen-game"),
  result: document.getElementById("screen-result")
};

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove("active"));
  screens[name].classList.add("active");
}

// ---------- SETUP: TEAM SELECT ----------
document.querySelectorAll(".team-card").forEach(card => {
  card.addEventListener("click", () => {
    const teamKey = card.dataset.team; // data-team="france" -> "france"
    startGame(teamKey);
  });
});

function startGame(teamKey) {
  state.userTeamKey = teamKey;
  // The rivalry rule: Argentina fans play France, everyone else plays Argentina
  state.oppTeamKey = teamKey === "argentina" ? "france" : "argentina";
  state.round = 1;
  state.userScore = 0;
  state.oppScore = 0;
  state.locked = false;

  resetPitch();
  setButtons(true); // buttons are disabled at the end of every game — re-enable for the new one
  renderTeams();
  renderRound();
  logLine("Pick your shot.");
  showScreen("game");
}

function renderTeams() {
  const user = TEAMS[state.userTeamKey];
  const opp = TEAMS[state.oppTeamKey];

  document.getElementById("user-flag").textContent = user.flag;
  document.getElementById("user-name").textContent = user.name;
  document.getElementById("opp-name").textContent = opp.name;
  document.getElementById("opp-flag").textContent = opp.flag;
}

function renderRound(activeSide = "user") {
  document.getElementById("score-display").textContent =
    `${state.userScore} — ${state.oppScore}`;

  const label = state.round > MAX_ROUNDS
    ? `SUDDEN DEATH ${state.round - MAX_ROUNDS}`
    : `KICK ${state.round} / ${MAX_ROUNDS}`;
  document.getElementById("round-label").textContent = label;

  // Only the side currently taking the kick gets highlighted —
  // never both at once.
  renderPlayerList("user-players", TEAMS[state.userTeamKey].players, state.round, activeSide === "user");
  renderPlayerList("opp-players", TEAMS[state.oppTeamKey].players, state.round, activeSide === "opp");
}

function renderPlayerList(elementId, players, round, isActive) {
  const container = document.getElementById(elementId);
  container.innerHTML = ""; // clear previous render
  players.forEach((name, i) => {
    const div = document.createElement("div");
    div.textContent = name;
    // Only highlight this player if it's their turn AND their side is active
    if (isActive && i === (round - 1) % players.length) div.classList.add("current");
    container.appendChild(div);
  });
}

// ---------- SHOOTING ----------
// The same three buttons serve two purposes depending on the moment:
// 1) choosing YOUR shot direction, or
// 2) guessing where the OPPONENT will shoot (so your keeper knows
//    which way to dive). `awaitingKeeperChoice` tracks which mode
//    we're in right now.
let awaitingKeeperChoice = false;
let keeperChoiceResolve = null;

document.querySelectorAll(".shot-btn[data-dir]").forEach(btn => {
  btn.addEventListener("click", () => {
    const dir = btn.dataset.dir;

    if (awaitingKeeperChoice) {
      awaitingKeeperChoice = false;
      setButtons(false);
      const resolve = keeperChoiceResolve;
      keeperChoiceResolve = null;
      resolve(dir); // hands the chosen direction back to the paused takeTurn()
      return;
    }

    if (state.locked) return; // ignore clicks mid-animation
    takeTurn(dir);
  });
});

// Returns a Promise that resolves with "left" | "straight" | "right"
// once the user clicks a button
function askKeeperChoice() {
  return new Promise(resolve => {
    awaitingKeeperChoice = true;
    keeperChoiceResolve = resolve;
    setButtons(true);
  });
}


function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function takeTurn(userDirection) {
  state.locked = true;
  setButtons(false);

  // ---------- YOUR KICK ----------
  logLine("You shoot...");
  const keeperDirection = randomDirection();
  const userScored = userDirection !== keeperDirection;

  showShot(userDirection, keeperDirection);
  await wait(650); // let the CSS transition play

  if (userScored) state.userScore++;
  logLine(userScored
    ? "GOAL! The keeper went the wrong way."
    : "SAVED! The keeper guessed right.");
  renderRound("user"); // still your shooter highlighted while the result sinks in

  await wait(900); // let the result breathe before moving on
  resetPitch();
  await wait(500);

  // ---------- OPPONENT'S KICK  ----------
  const oppName = TEAMS[state.oppTeamKey].name;
  renderRound("opp"); // highlight shifts to the opponent's shooter
  logLine(`${oppName} steps up... where do you send your keeper?`);

  const yourKeeperDirection = await askKeeperChoice();
  logLine(`Keeper dives ${yourKeeperDirection}...`);
  await wait(500); // brief pause so the choice reads before the kick resolves

  const oppDirection = randomDirection(); // where the opponent actually shoots
  const oppScored = oppDirection !== yourKeeperDirection;

  showShot(oppDirection, yourKeeperDirection);
  await wait(650);

  if (oppScored) state.oppScore++;
  logLine(oppScored ? `${oppName} scored.` : `${oppName} miss! Great read.`);

  state.round++;
  renderRound("opp"); // score/round update, still showing who just kicked

  await wait(900);
  resetPitch();

  // ---------- CHECK IF THE MATCH IS OVER ----------
  const outcome = checkGameOver();
  if (outcome) {
    await wait(500);
    endGame(outcome);
  } else {
    renderRound("user"); // highlight shifts to your next shooter
    setButtons(true);
    state.locked = false;
    logLine("Pick your shot.");
  }
}

function randomDirection() {
  return DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
}

function setButtons(enabled) {
  document.querySelectorAll(".shot-btn[data-dir]").forEach(b => b.disabled = !enabled);
}

function logLine(text) {
  document.getElementById("log-line").textContent = text;
}

// ---------- BALL / KEEPER VISUAL STATE ----------
function showShot(direction, keeperDirection) {
  const ball = document.getElementById("ball");
  const keeper = document.getElementById("keeper");

  ball.className = "ball kick-" + direction;
  keeper.className = "keeper " +
    (keeperDirection === "left" ? "dive-left" :
     keeperDirection === "right" ? "dive-right" : "");
}

function resetPitch() {
  document.getElementById("ball").className = "ball";
  document.getElementById("keeper").className = "keeper";
}

// ---------- GAME OVER CHECK ----------
// Rule: both sides take 5 penalties. If still tied after that, it's
// sudden death — one more kick each, repeated, until the scores differ.
// Every call to takeTurn() already resolves exactly one kick for BOTH
// sides (yours, then the opponent's) before this runs, so "one round"
// here always means "one kick each" — regulation or sudden death.
function checkGameOver() {
  const regulationRoundsDone = state.round > MAX_ROUNDS;
  if (!regulationRoundsDone) return null; // still inside the first 5 kicks

  if (state.userScore !== state.oppScore) {
    return state.userScore > state.oppScore ? "win" : "lose";
  }

  // Still tied even after (possibly) some sudden-death kicks -> not over,
  // takeTurn() will just call this again after the next kick each.
  return null;
}

function endGame(outcome) {
  const userTeam = TEAMS[state.userTeamKey];
  const oppTeam = TEAMS[state.oppTeamKey];
  const title = document.getElementById("result-title");
  const sub = document.getElementById("result-sub");
  const flagFill = document.getElementById("flag-fill");

  if (outcome === "win") {
    title.textContent = "YOU WIN";
    title.className = "result-title win";
    sub.textContent = `${userTeam.name} beat ${oppTeam.name} ${state.userScore} — ${state.oppScore}`;
    flagFill.textContent = (userTeam.flag + "  ").repeat(60);
  } else {
    title.textContent = "YOU LOSE";
    title.className = "result-title lose";
    sub.textContent = `${oppTeam.name} beat ${userTeam.name} ${state.oppScore} — ${state.userScore}`;
    flagFill.textContent = (oppTeam.flag + "  ").repeat(60);
  }

  showScreen("result");
}

document.getElementById("play-again").addEventListener("click", () => {
  showScreen("select");
});
