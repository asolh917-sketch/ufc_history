(() => {
  const form = document.getElementById("chat-form");
  const messages = document.getElementById("chat-messages");
  const input = document.getElementById("chat-input");
  const status = document.getElementById("chat-status");
  const error = document.getElementById("chat-error");
  const title = document.getElementById("chat-room-title");
  const count = document.getElementById("chat-char-count");
  const roomButtons = [...document.querySelectorAll("[data-room]")];
  if (!form || !messages || !input || !window.io) return;

  const socket = window.io({ transports: ["websocket", "polling"] });
  let activeRoom = "general";
  let joined = false;
  const roomNames = Object.fromEntries(roomButtons.map((button) => [
    button.dataset.room,
    button.querySelector("strong")?.textContent || button.dataset.room
  ]));

  function showEmpty(message) {
    const empty = document.createElement("p");
    empty.className = "chat-empty";
    empty.textContent = message;
    messages.replaceChildren(empty);
  }

  function addMessage(message) {
    if (!message || message.room !== activeRoom) return;
    const row = document.createElement("article");
    row.className = `chat-message${message.senderRole === "admin" ? " chat-message-admin" : ""}`;
    const meta = document.createElement("div");
    meta.className = "chat-message-meta";
    const who = document.createElement("strong");
    who.textContent = message.senderName || "Community member";
    if (message.senderRole === "admin") {
      const badge = document.createElement("span");
      badge.className = "chat-admin-badge";
      badge.textContent = "ADMIN";
      meta.append(who, badge);
    } else {
      meta.append(who);
    }
    const when = document.createElement("time");
    const date = new Date(message.createdAt || Date.now());
    when.dateTime = date.toISOString();
    when.textContent = date.toLocaleString();
    meta.append(when);
    const body = document.createElement("p");
    body.textContent = message.content || "";
    row.append(meta, body);
    if (messages.querySelector(".chat-empty")) messages.replaceChildren();
    messages.append(row);
    messages.scrollTop = messages.scrollHeight;
  }

  function joinRoom(room) {
    activeRoom = room;
    joined = false;
    title.textContent = (roomNames[room] || room).toUpperCase();
    roomButtons.forEach((button) => button.classList.toggle("active", button.dataset.room === room));
    showEmpty("Loading room messages…");
    if (socket.connected) socket.emit("chat:join", room);
  }

  socket.on("connect", () => {
    status.textContent = "CONNECTED";
    status.classList.add("is-connected");
    error.textContent = "";
    joinRoom(activeRoom);
  });
  socket.on("disconnect", () => {
    joined = false;
    status.textContent = "DISCONNECTED";
    status.classList.remove("is-connected");
  });
  socket.on("connect_error", (err) => {
    status.textContent = "SIGN-IN REQUIRED";
    error.textContent = err.message || "Could not connect to the community.";
  });
  socket.on("chat:history", (payload) => {
    if (!payload || payload.room !== activeRoom) return;
    joined = true;
    messages.replaceChildren();
    if (!payload.messages || !payload.messages.length) showEmpty("No messages here yet. Start the discussion.");
    (payload.messages || []).forEach(addMessage);
  });
  socket.on("chat:message", addMessage);
  socket.on("chat:error", (message) => { error.textContent = message; });
  roomButtons.forEach((button) => button.addEventListener("click", () => joinRoom(button.dataset.room)));
  input.addEventListener("input", () => { if (count) count.textContent = String(input.value.length); });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const content = input.value.trim();
    if (!content) return;
    if (!socket.connected || !joined) {
      error.textContent = "Please wait until this room is connected.";
      return;
    }
    socket.emit("chat:message", { room: activeRoom, content });
    input.value = "";
    if (count) count.textContent = "0";
    input.focus();
  });
})();
