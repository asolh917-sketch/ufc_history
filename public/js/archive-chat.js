(() => {
  const form = document.getElementById("archive-chat-form");
  const input = document.getElementById("archive-chat-input");
  const messages = document.getElementById("archive-chat-messages");
  const status = document.getElementById("archive-chat-status");
  const error = document.getElementById("archive-chat-error");
  if (!form || !input || !messages || !window.io) return;
  const socket = window.io({ transports: ["websocket", "polling"] });

  function addMessage(message) {
    const row = document.createElement("article");
    row.className = "chat-message chat-message-admin";
    const meta = document.createElement("div");
    meta.className = "chat-message-meta";
    const who = document.createElement("strong");
    who.textContent = message.senderName || "Archive administrator";
    const when = document.createElement("time");
    const date = new Date(message.createdAt || Date.now());
    when.dateTime = date.toISOString();
    when.textContent = date.toLocaleString();
    meta.append(who, when);
    const body = document.createElement("p");
    body.textContent = message.content || "";
    row.append(meta, body);
    if (messages.querySelector(".chat-empty")) messages.replaceChildren();
    messages.append(row);
    messages.scrollTop = messages.scrollHeight;
  }

  socket.on("connect", () => {
    status.textContent = "CONNECTED";
    status.classList.add("is-connected");
    error.textContent = "";
    socket.emit("archive:join");
  });
  socket.on("disconnect", () => {
    status.textContent = "DISCONNECTED";
    status.classList.remove("is-connected");
  });
  socket.on("connect_error", (err) => {
    status.textContent = "SIGN-IN REQUIRED";
    error.textContent = err.message || "Administrator sign-in is required.";
  });
  socket.on("archive:history", (history) => {
    messages.replaceChildren();
    if (!history.length) {
      const empty = document.createElement("p");
      empty.className = "chat-empty";
      empty.textContent = "No private messages yet. Start the administrator discussion.";
      messages.append(empty);
    }
    history.forEach(addMessage);
  });
  socket.on("archive:message", addMessage);
  socket.on("archive:error", (message) => { error.textContent = message; });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const content = input.value.trim();
    if (!content) return;
    socket.emit("archive:message", content);
    input.value = "";
    input.focus();
  });
})();
