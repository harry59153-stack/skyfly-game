const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 100;

let roundId = 1;
let multiplier = 1;
let roundState = 'waiting';
let players = 0;
let countdown = 5;
let crashAt = 2 + Math.random() * 5;

app.use(express.static('public'));

app.get('/health', (req, res) => {
  res.json({ ok: true, game: 'SkyFly' });
});

function snapshot() {
  return {
    roundId,
    multiplier: Number(multiplier.toFixed(2)),
    roundState,
    players,
    countdown
  };
}

function startRound() {
  roundState = 'waiting';
  multiplier = 1;
  countdown = 5;
  crashAt = 2 + Math.random() * 5;

  io.emit('round', snapshot());

  const timer = setInterval(() => {
    countdown--;
    io.emit('round', snapshot());

    if (countdown <= 0) {
      clearInterval(timer);
      runRound();
    }
  }, 1000);
}

function runRound() {
  roundState = 'running';
  const started = Date.now();

  const timer = setInterval(() => {
    multiplier = Math.exp((Date.now() - started) / 1000 * 0.12);

    if (multiplier >= crashAt) {
      multiplier = crashAt;
      roundState = 'crashed';
      io.emit('round', snapshot());
      clearInterval(timer);

      setTimeout(() => {
        roundId++;
        startRound();
      }, 3500);
      return;
    }

    io.emit('round', snapshot());
  }, 100);
}

io.on('connection', (socket) => {
  if (players >= MAX_PLAYERS) {
    socket.emit('server-full');
    socket.disconnect(true);
    return;
  }

  players++;
  io.emit('players', { players });
  socket.emit('round', snapshot());

  socket.on('disconnect', () => {
    players = Math.max(0, players - 1);
    io.emit('players', { players });
  });
});

server.listen(PORT, () => {
  console.log('SkyFly server listening on port ' + PORT);
  startRound();
});
