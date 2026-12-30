(() => {
  const link = document.getElementById("community-nav-link");
  const badge = document.getElementById("community-unread");
  if (!link || !badge || typeof window.io !== "function") return;
  const onCommunityPage = window.location.pathname === "/community";
  const socket = window.io({ transports: ["websocket", "polling"] });
  socket.on("community:notification", () => {
    if (!onCommunityPage) badge.hidden = false;
  });
  link.addEventListener("click", () => { badge.hidden = true; });
})();
