require("dotenv").config();

const path = require("path");
const http = require("http");
const express = require("express");
const layouts = require("express-ejs-layouts");
const cookieParser = require("cookie-parser");
const session = require("express-session");
const flash = require("connect-flash");
const passport = require("passport");
const helmet = require("helmet");
const methodOverride = require("method-override");
const { Server } = require("socket.io");
const MongoStore = require("connect-mongo");
const { rateLimit } = require("express-rate-limit");
const mongoose = require("mongoose");
const { connectDatabase } = require("./config/database");
const Admin = require("./models/Admin");
const User = require("./models/User");
const Message = require("./models/Message");
const router = require("./router");
const errorsController = require("./controllers/errorsController");
const csrfProtection = require("./middleware/csrfProtection");

const app = express();
const isProduction = process.env.NODE_ENV === "production";
const port = process.env.NODE_ENV === "test" ? 3001 : (process.env.PORT || 3000);
if (isProduction) app.set("trust proxy", 1);

// Lesson 10: EJS templates and one shared layout for consistent navigation/footer.
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");
app.use(layouts);
app.set("layout", "layout");

// Security headers and form/body parsing. Remote images are allowed for credited portraits.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      connectSrc: ["'self'", "https://en.wikipedia.org", "https://commons.wikimedia.org", "https://upload.wikimedia.org", "wss:"]
    }
  }
}));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(express.json({ limit: "1mb" }));
// Lesson 20: use the method-override convention so browser forms can submit PUT and DELETE.
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname, "public")));
app.use(cookieParser(process.env.COOKIE_SECRET || process.env.SESSION_SECRET || "local-cookie-secret-for-development-only"));

// Lessons 22–24: sessions, flash messages, Passport local authentication.
const sessionOptions = {
  name: "titlearchive.sid",
  secret: process.env.SESSION_SECRET || "development-only-session-secret-not-for-deploy",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: isProduction, maxAge: 1000 * 60 * 60 * 8 }
};
if (isProduction && process.env.MONGODB_URI) {
  sessionOptions.store = MongoStore.create({ mongoUrl: process.env.MONGODB_URI, collectionName: "sessions", ttl: 60 * 60 * 8 });
}
const sessionMiddleware = session(sessionOptions);
app.use(sessionMiddleware);
app.use(flash());
// Lessons 22–25: separate Passport strategies for administrators and fan accounts.
passport.use("admin-local", Admin.createStrategy());
passport.use("fan-local", User.createStrategy());
passport.serializeUser((account, done) => {
  const modelName = account.constructor && account.constructor.modelName;
  const accountType = modelName === "Admin" ? "admin" : modelName === "User" ? "fan" : null;
  if (!accountType) return done(new Error("Unknown account type."));
  return done(null, { accountType, id: account._id.toString() });
});
passport.deserializeUser(async (serialized, done) => {
  try {
    if (!serialized || !serialized.id || !["admin", "fan"].includes(serialized.accountType)) {
      return done(null, false);
    }
    const Model = serialized.accountType === "admin" ? Admin : User;
    const account = await Model.findById(serialized.id);
    if (!account) return done(null, false);
    if (serialized.accountType === "admin" && account.active === false) return done(null, false);
    if (serialized.accountType === "fan" && account.status !== "active") return done(null, false);
    account.accountType = serialized.accountType;
    return done(null, account);
  } catch (error) {
    return done(error);
  }
});
app.use(passport.initialize());
app.use(passport.session());
app.use((req, res, next) => {
  const modelName = req.user && req.user.constructor ? req.user.constructor.modelName : null;
  req.accountType = modelName === "Admin" ? "admin" : modelName === "User" ? "fan" : null;
  next();
});
app.use(csrfProtection);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Too many sign-in attempts. Please wait before trying again."
});
app.locals.loginLimiter = loginLimiter;
app.locals.sessionMiddleware = sessionMiddleware;

app.use((req, res, next) => {
  res.locals.siteName = "THE TITLE ARCHIVE";
  res.locals.currentYear = new Date().getFullYear();
  res.locals.loggedIn = Boolean(req.isAuthenticated && req.isAuthenticated());
  res.locals.currentAdmin = req.accountType === "admin" ? req.user : null;
  res.locals.currentFan = req.accountType === "fan" ? req.user : null;
  res.locals.currentAccount = req.user || null;
  res.locals.activePage = res.locals.activePage || "";
  res.locals.flashMessages = {
    success: req.flash("success"),
    error: req.flash("error"),
    info: req.flash("info")
  };
  res.locals.archiveSnapshot = "22 DECEMBER 2026";
  next();
});

app.use("/", router);
// Lesson 11: 404 handling is deliberately after normal routes; then the error handler.
app.use(errorsController.pageNotFoundError);
app.use(errorsController.internalServerError);

const server = http.createServer(app);
const io = new Server(server, { serveClient: true });
const chatRooms = new Set([
  "general", "champions", "fight-night", "heavyweight", "light-heavyweight",
  "middleweight", "welterweight", "lightweight", "featherweight", "bantamweight", "flyweight"
]);

// Reuse the exact browser session for Socket.IO, then reload the account from MongoDB.
io.use((socket, next) => sessionMiddleware(socket.request, {}, next));
io.use(async (socket, next) => {
  try {
    const stored = socket.request.session?.passport?.user;
    if (!stored) return next(new Error("Sign in to join the UFC community."));

    const accountType = typeof stored === "string"
      ? "admin"
      : (stored.accountType || (stored.kind === "admin" ? "admin" : stored.kind === "fan" ? "fan" : null));
    const accountId = typeof stored === "string" ? stored : stored.id;
    if (!accountType || !accountId || !["admin", "fan"].includes(accountType)) {
      return next(new Error("Your sign-in session is not valid. Please sign in again."));
    }

    const Model = accountType === "admin" ? Admin : User;
    const account = await Model.findById(accountId)
      .select("username displayName role active status")
      .lean();
    if (!account) return next(new Error("This account could not be found. Please sign in again."));
    if (accountType === "admin" && account.active === false) return next(new Error("This administrator account is inactive."));
    if (accountType === "fan" && account.status !== "active") return next(new Error("This fan account is not active."));

    socket.data.account = {
      id: String(account._id),
      username: account.username,
      displayName: account.displayName || account.username,
      accountType
    };
    next();
  } catch (error) {
    console.error("Socket authentication failed:", error);
    next(new Error("Could not verify your account. Please reconnect."));
  }
});

io.on("connection", (socket) => {
  const account = socket.data.account;
  socket.join(`account:${account.id}`);
  if (account.accountType === "admin") socket.join("community-admin-notifications");

  socket.on("chat:join", async (requestedRoom) => {
    const room = String(requestedRoom || "general");
    if (!chatRooms.has(room)) return socket.emit("chat:error", "That community room does not exist.");

    if (socket.data.communityRoom) socket.leave(`community:${socket.data.communityRoom}`);
    socket.data.communityRoom = room;
    socket.join(`community:${room}`);

    try {
      const history = await Message.find({ room })
        .sort({ createdAt: -1 })
        .limit(60)
        .lean();
      socket.emit("chat:history", { room, messages: history.reverse().map((message) => ({
        room,
        senderName: message.senderName || message.adminUsername || "Archive member",
        senderRole: message.senderRole || (message.adminUsername ? "admin" : "fan"),
        content: message.content,
        createdAt: message.createdAt
      })) });
    } catch (error) {
      console.error("Community chat history load failed:", error);
      socket.emit("chat:error", "Room history could not be loaded. Check the server console.");
    }
  });

  socket.on("chat:message", async (payload) => {
    const room = String(payload && payload.room || "");
    const content = String(payload && payload.content || "").trim();
    if (!chatRooms.has(room) || socket.data.communityRoom !== room || !socket.rooms.has(`community:${room}`)) {
      return socket.emit("chat:error", "Choose a community room before sending a message.");
    }
    if (!content) return;
    if (content.length > 500) return socket.emit("chat:error", "Messages can contain up to 500 characters.");

    const now = Date.now();
    if (socket.data.lastCommunityMessageAt && now - socket.data.lastCommunityMessageAt < 650) {
      return socket.emit("chat:error", "Please wait a moment before sending another message.");
    }
    socket.data.lastCommunityMessageAt = now;

    try {
      if (mongoose.connection.readyState !== 1) throw new Error("MongoDB is not connected.");
      const message = await Message.create({
        room,
        senderId: account.id,
        senderName: account.displayName,
        senderRole: account.accountType,
        content
      });
      const safeMessage = {
        room,
        senderName: message.senderName,
        senderRole: message.senderRole,
        content: message.content,
        createdAt: message.createdAt
      };
      io.to(`community:${room}`).emit("chat:message", safeMessage);
      if (account.accountType !== "admin") io.to("community-admin-notifications").emit("community:notification", safeMessage);
    } catch (error) {
      console.error("Community chat message save failed:", error);
      socket.emit("chat:error", "Message could not be saved. Check that MongoDB is running and see the VS Code terminal for details.");
    }
  });

  // The private administrator lounge is a separate room and separate event channel.
  socket.on("archive:join", async () => {
    if (account.accountType !== "admin") return socket.emit("archive:error", "The archive lounge is for administrators only.");
    socket.join("archive-lounge");
    try {
      const history = await Message.find({ room: "archive-lounge" }).sort({ createdAt: -1 }).limit(50).lean();
      socket.emit("archive:history", history.reverse().map((message) => ({
        senderName: message.senderName || message.adminUsername || "Archive administrator",
        content: message.content,
        createdAt: message.createdAt
      })));
    } catch (error) {
      console.error("Archive lounge history load failed:", error);
      socket.emit("archive:error", "Archive lounge history could not be loaded.");
    }
  });

  socket.on("archive:message", async (rawContent) => {
    if (account.accountType !== "admin" || !socket.rooms.has("archive-lounge")) {
      return socket.emit("archive:error", "Sign in as an administrator to use the archive lounge.");
    }
    const content = String(rawContent || "").trim();
    if (!content) return;
    if (content.length > 500) return socket.emit("archive:error", "Messages can contain up to 500 characters.");
    try {
      if (mongoose.connection.readyState !== 1) throw new Error("MongoDB is not connected.");
      const message = await Message.create({
        room: "archive-lounge",
        senderId: account.id,
        senderName: account.displayName,
        senderRole: "admin",
        adminUsername: account.username,
        content
      });
      io.to("archive-lounge").emit("archive:message", {
        senderName: message.senderName,
        content: message.content,
        createdAt: message.createdAt
      });
    } catch (error) {
      console.error("Archive lounge message save failed:", error);
      socket.emit("archive:error", "Message could not be saved. Check MongoDB and the VS Code terminal.");
    }
  });
});
app.locals.io = io;

async function startServer() {
  if (isProduction && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) {
    throw new Error("Production requires SESSION_SECRET with at least 32 characters. Set it in the hosting environment before starting the app.");
  }
  if (isProduction && !process.env.MONGODB_URI) {
    throw new Error("Production requires MONGODB_URI so admin authentication, sessions, and archive editing use persistent storage.");
  }
  const connected = await connectDatabase();
  app.locals.databaseConnected = connected;
  server.listen(port, () => {
    console.log(`UFC Champions History is running at http://localhost:${port}`);
    if (!connected) console.log("MongoDB is not connected: public pages use the included JSON archive. Admin editing/chat require MongoDB.");
  });
}

if (require.main === module) startServer().catch((error) => {
  console.error(`Application startup failed: ${error.stack || error.message}`);
  process.exitCode = 1;
});

module.exports = app;
module.exports.server = server;
module.exports.io = io;
module.exports.startServer = startServer;
