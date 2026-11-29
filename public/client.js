// Lecture 7: Ethan Garaizar
const boardCanvas = document.getElementById("board");
const ctx = boardCanvas.getContext("2d");
const statusElement = document.getElementById("status");
const roleElement = document.getElementById("role");
const resetBtn = document.getElementById("resetBtn");
const joinBtn = document.getElementById("joinBtn");
const nameInput = document.getElementById("nameInput");
const passwordInput = document.getElementById("passwordInput");
const noticeElement = document.getElementById("notice");

const spectatorPanel = document.getElementById("spectatorPanel");
const spectatorCount = document.getElementById("spectatorCount");
const spectatorList = document.getElementById("spectatorList");

const CELL_SIZE = 200;
const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
const ws = new WebSocket(`${protocol}//${window.location.host}`);

let gameState = null;
let role = "spectator";
let authenticated = false;

function send(data) {
  if (ws.readyState !== WebSocket.OPEN) {
    noticeElement.textContent = "Not connected to the server. Refresh this page.";
    return;
  }

  ws.send(JSON.stringify(data));
}

function drawGrid() {
  ctx.clearRect(0, 0, 600, 600);
  ctx.strokeStyle = "#333";
  ctx.lineWidth = 5;

  for (let n = 1; n < 3; n++) {
    const p = n * CELL_SIZE;

    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 600);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(600, p);
    ctx.stroke();
  }
}

function drawX(x, y) {
  ctx.strokeStyle = "#d22";
  ctx.lineWidth = 10;
  ctx.beginPath();

  ctx.moveTo(x + 40, y + 40);
  ctx.lineTo(x + 160, y + 160);

  ctx.moveTo(x + 160, y + 40);
  ctx.lineTo(x + 40, y + 160);

  ctx.stroke();
}

function drawO(x, y) {
  ctx.strokeStyle = "#1767b4";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(x + 100, y + 100, 65, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBoard() {
  drawGrid();

  if (!gameState) return;

  gameState.board.forEach((value, index) => {
    const row = Math.floor(index / 3);
    const col = index % 3;
    const x = col * CELL_SIZE;
    const y = row * CELL_SIZE;

    if (value === "X") drawX(x, y);
    else if (value === "O") drawO(x, y);
  });

  if (gameState.winner === "draw") {
    statusElement.textContent = "Draw!";
  } else if (gameState.winner) {
    statusElement.textContent = `Winner: ${gameState.winner}`;
  } else {
    statusElement.textContent = `Turn: ${gameState.currentPlayer}`;
  }

  resetBtn.disabled =
    !authenticated ||
    !["X", "O"].includes(role) ||
    ws.readyState !== WebSocket.OPEN;
}

boardCanvas.addEventListener("click", event => {
  if (!gameState || !authenticated || !["X", "O"].includes(role)) return;

  if (role !== gameState.currentPlayer || gameState.winner) return;

  const rect = boardCanvas.getBoundingClientRect();

  const x = (event.clientX - rect.left) *
    boardCanvas.width / rect.width;

  const y = (event.clientY - rect.top) *
    boardCanvas.height / rect.height;

  const col = Math.floor(x / CELL_SIZE);
  const row = Math.floor(y / CELL_SIZE);

  if (col < 0 || col > 2 || row < 0 || row > 2) return;

  const index = row * 3 + col;

  send({ type: "place", index });
});

ws.onopen = () => {
  joinBtn.disabled = false;
  noticeElement.textContent = "";
};

ws.onmessage = event => {
  let data;

  try {
    data = JSON.parse(event.data);
  } catch {
    return;
  }

  if (data.type === "state") {
    gameState = data.gameState;
    drawBoard();

  } else if (data.type === "role") {
    role = data.role;
    authenticated = true;

    roleElement.textContent = `Logged in as ${data.name} (${role})`;

    document.getElementById("login").hidden = true;

    noticeElement.textContent =
      role === "spectator"
        ? "Both player spots are taken; you are a spectator."
        : "";

    drawBoard();

  } else if (data.type === "spectators") {

    spectatorPanel.hidden = false;
    spectatorCount.textContent = String(data.count);
    spectatorList.textContent = "";

    if (data.names.length === 0) {
      const item = document.createElement("li");

      item.className = "empty-spectators";
      item.textContent = "No spectators connected";

      spectatorList.appendChild(item);

    } else {
      data.names.forEach(name => {
        const item = document.createElement("li");

        item.textContent = name;

        spectatorList.appendChild(item);
      });
    }

  } else if (data.type === "error") {
    noticeElement.textContent = data.message;
    alert(data.message);
  }
};

ws.onclose = () => {
  statusElement.textContent =
    "Disconnected from server. Refresh to reconnect.";

  authenticated = false;

  spectatorPanel.hidden = true;
  spectatorCount.textContent = "0";
  spectatorList.textContent = "";

  joinBtn.disabled = true;
  resetBtn.disabled = true;
};

ws.onerror = () => {
  noticeElement.textContent = "WebSocket connection error.";
};

joinBtn.addEventListener("click", () => {
  send({
    type: "login",
    name: nameInput.value.trim(),
    password: passwordInput.value
  });
});

passwordInput.addEventListener("keydown", event => {
  if (event.key === "Enter") joinBtn.click();
});

resetBtn.addEventListener("click", () => {
  send({ type: "reset" });
});

joinBtn.disabled = true;

drawGrid();
