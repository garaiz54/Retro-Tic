// Lecture 7: Ethan Garaizar
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
app.use(express.static("public"));

// Local and Render configuration
const GAME_PASSWORD = process.env.GAME_PASSWORD || "secret123";
const PORT = Number(process.env.PORT) || 3000;

function newGame() {
  return { board: Array(9).fill(""), currentPlayer: "X", winner: null };
}

let gameState = newGame();
const players = { X: null, O: null };

function checkWinner(board) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }

  return board.every(cell => cell !== "") ? "draw" : null;
}

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function broadcastState() {
  const payload = JSON.stringify({ type: "state", gameState });

  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

// Broadcast spectator names and count
function broadcastSpectators() {
  const names = Array.from(wss.clients)
    .filter(client =>
      client.readyState === WebSocket.OPEN &&
      client.authenticated &&
      client.role === "spectator"
    )
    .map(client => client.playerName);

  wss.clients.forEach(client => {
    if (client.authenticated) {
      send(client, {
        type: "spectators",
        count: names.length,
        names
      });
    }
  });
}

wss.on("connection", ws => {
  ws.playerName = "";
  ws.role = "spectator";
  ws.authenticated = false;

  send(ws, { type: "state", gameState });

  ws.on("message", raw => {
    let data;

    try {
      data = JSON.parse(raw.toString());
    } catch {
      return send(ws, {
        type: "error",
        message: "Invalid message format"
      });
    }

    if (!data || typeof data !== "object") return;

    if (data.type === "login") {
      if (ws.authenticated) return;

      if (data.password !== GAME_PASSWORD) {
        send(ws, {
          type: "error",
          message: "Invalid password"
        });
        return;
      }

      const name = typeof data.name === "string"
        ? data.name.trim().slice(0, 24)
        : "";

      if (!name) {
        return send(ws, {
          type: "error",
          message: "Please enter a name"
        });
      }

      ws.playerName = name;
      ws.authenticated = true;

      if (!players.X) {
        players.X = ws;
        ws.role = "X";
      } else if (!players.O) {
        players.O = ws;
        ws.role = "O";
      } else {
        ws.role = "spectator";
      }

      send(ws, {
        type: "role",
        role: ws.role,
        name: ws.playerName
      });

      console.log(`${ws.playerName} joined as ${ws.role}`);

      broadcastSpectators();
      return;
    }

    if (!ws.authenticated) return;

    if (data.type === "place") {
      const index = data.index;

      if (ws.role !== "X" && ws.role !== "O") return;
      if (players[ws.role] !== ws) return;
      if (ws.role !== gameState.currentPlayer || gameState.winner) return;
      if (!Number.isInteger(index) || index < 0 || index > 8) return;
      if (gameState.board[index] !== "") return;

      gameState.board[index] = ws.role;
      gameState.winner = checkWinner(gameState.board);

      if (!gameState.winner) {
        gameState.currentPlayer =
          gameState.currentPlayer === "X" ? "O" : "X";
      }

      broadcastState();

    } else if (data.type === "reset") {

      if (
        (ws.role !== "X" && ws.role !== "O") ||
        players[ws.role] !== ws
      ) return;

      gameState = newGame();
      broadcastState();
    }
  });

  ws.on("close", () => {
    if (players.X === ws) players.X = null;
    if (players.O === ws) players.O = null;

    broadcastState();
    broadcastSpectators();
  });

  ws.on("error", error => {
    console.error("WebSocket error:", error.message);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
