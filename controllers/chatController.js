const ROOMS = [
  { id: "general", name: "General MMA", description: "General UFC and MMA discussions." },
  { id: "champions", name: "Champions", description: "Current and former titleholders." },
  { id: "fight-night", name: "Fight Night", description: "Upcoming cards and fight reactions." },
  { id: "heavyweight", name: "Heavyweight", description: "Heavyweight division discussions." },
  { id: "light-heavyweight", name: "Light Heavyweight", description: "Light heavyweight division discussions." },
  { id: "middleweight", name: "Middleweight", description: "Middleweight division discussions." },
  { id: "welterweight", name: "Welterweight", description: "Welterweight division discussions." },
  { id: "lightweight", name: "Lightweight", description: "Lightweight division discussions." },
  { id: "featherweight", name: "Featherweight", description: "Featherweight division discussions." },
  { id: "bantamweight", name: "Bantamweight", description: "Bantamweight division discussions." },
  { id: "flyweight", name: "Flyweight", description: "Flyweight division discussions." }
];

exports.rooms = ROOMS;

exports.community = (req, res) => {
  res.render("chat/community", {
    pageTitle: "UFC Fan Community",
    activePage: "community",
    rooms: ROOMS,
    chatDisplayName: req.user.displayName || req.user.username,
    chatRole: req.accountType === "admin" ? "Administrator" : "Fan"
  });
};

exports.index = (req, res) => {
  res.render("chat/index", {
    pageTitle: "Private archive lounge",
    activePage: "chat",
    chatDisplayName: req.user.displayName || req.user.username
  });
};
