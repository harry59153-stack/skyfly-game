const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 100;

app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (req, res) => {
  res.json({ ok: true, game: "SkyFly" });
});

let roundId = 1;
let multiplier = 1;
let phase = "waiting";
let crashAt = 2 + Math.random() * 5;
let history = [];
const players = new Map();

function getState() {
  return {
    roundId,
    multiplier,
    phase,
    online: players.size,
    history
  };
}

function sendLeaderboard() {
  const rows = [...players.values()]
    .map(p => ({ name: p.name, points: p.points }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 10);

  io.emit("leaderboard", rows);
}

function sendState() {
  io.emit("state", getState());
}

function startRound() {
  phase = "waiting";
  multiplier = 1;
  crashAt = 2 + Math.random() * 5;

  sendState();

  setTimeout(runRound, 5000);
}

function runRound() {
  phase = "flying";
  const started = Date.now();

  sendState();

  const timer = setInterval(() => {
    multiplier = Math.exp((Date.now() - started) / 1000 * 0.12);

    if (multiplier >= crashAt) {
      multiplier = crashAt;
      phase = "ended";

      history.unshift({ roundId, multiplier });
      history = history.slice(0, 10);

      sendState();
      clearInterval(timer);

      setTimeout(() => {
        roundId++;
        startRound();
      }, 3500);

      return;
    }

    sendState();
  }, 100);
}

io.on("connection", socket => {
  if (players.size >= MAX_PLAYERS) {
    socket.emit("full", { message: "सर्वर पर अभी जगह नहीं है।" });
    socket.disconnect(true);
    return;
  }

  const player = {
    name: "खिलाड़ी " + (players.size + 1),
    points: 1000,
    collectedRound: 0
  };

  players.set(socket.id, player);

  socket.emit("welcome", {
    points: player.points,
    state: getState()
  });

  sendState();
  sendLeaderboard();

  socket.on("collect", () => {
    if (phase !== "flying") return;
    if (player.collectedRound === roundId) return;

    const award = Math.floor(100 * multiplier);

    player.points += award;
    player.collectedRound = roundId;

    socket.emit("collected", {
      points: player.points,
      award
    });

    sendLeaderboard();
  });

  socket.on("disconnect", () => {
    players.delete(socket.id);
    sendState();
    sendLeaderboard();
  });
});

server.listen(PORT, () => {
  console.log("SkyFly server running on port " + PORT);
  startRound();
});
