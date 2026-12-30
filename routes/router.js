const express = require("express");
const router = express.Router();
const homeController = require("../controllers/homeController");
const championsController = require("../controllers/championsController");
const fightsController = require("../controllers/fightsController");
const divisionsController = require("../controllers/divisionsController");
const timelineController = require("../controllers/timelineController");
const apiController = require("../controllers/apiController");
const authController = require("../controllers/authController");
const adminController = require("../controllers/adminController");
const fanAuthController = require("../controllers/fanAuthController");
const userManagementController = require("../controllers/userManagementController");
const statisticsController = require("../controllers/statisticsController");
const compareController = require("../controllers/compareController");
const requireAdmin = require("../middleware/requireAdmin");
const requireFan = require("../middleware/requireFan");
const requireChatAccount = require("../middleware/requireChatAccount");
const apiToken = require("../middleware/apiToken");
const chatController = require("../controllers/chatController");
const { body } = require("express-validator");
const validateInput = require("../middleware/validateInput");
const validateApiInput = require("../middleware/validateApiInput");
const divisionNames = ["Heavyweight", "Light Heavyweight", "Middleweight", "Welterweight", "Lightweight", "Featherweight", "Bantamweight", "Flyweight"];
const titleTypes = ["undisputed", "interim", "vacant", "unclassified"];
const outcomes = ["win", "draw", "no-contest", "unknown"];
const validateChampion = [
  body("name").trim().isLength({ min: 2, max: 100 }).withMessage("Enter a fighter name (2–100 characters)."),
  body("division").isIn(divisionNames).withMessage("Choose one of the eight men's divisions."),
  body("country").trim().isLength({ min: 2, max: 80 }).withMessage("Enter the fighter's country/representation."),
  body("titleWonDate").isISO8601().withMessage("Enter a valid championship date."),
  body("photoUrl").optional({ checkFalsy: true }).custom((value) => value.startsWith("/images/fighters/") || /^https:\/\//i.test(value)).withMessage("Portrait URL must be a secure URL or a local downloaded portrait path."),
  body("profileUrl").optional({ checkFalsy: true }).isURL().withMessage("Profile URL must be a valid URL."),
  body("ufcStatsUrl").optional({ checkFalsy: true }).isURL().withMessage("UFCStats URL must be a valid URL.")
];
const validateFight = [
  body("fighterA").trim().isLength({ min: 2, max: 100 }).withMessage("Enter fighter A's name."),
  body("fighterB").trim().isLength({ min: 2, max: 100 }).withMessage("Enter fighter B's name."),
  body("event").trim().isLength({ min: 2, max: 140 }).withMessage("Enter an event name."),
  body("date").isISO8601().withMessage("Enter a valid fight date."),
  body("division").isIn(divisionNames).withMessage("Choose one of the eight men's divisions."),
  body("titleType").isIn(titleTypes).withMessage("Choose a valid title type."),
  body("outcome").isIn(outcomes).withMessage("Choose a valid fight outcome."),
  body("sourceUrl").optional({ checkFalsy: true }).isURL().withMessage("Source URL must be a valid URL."),
  body("round").optional({ checkFalsy: true }).isInt({ min: 1, max: 5 }).withMessage("Round must be between 1 and 5."),
  body("time").optional({ checkFalsy: true }).matches(/^\d{1,2}:\d{2}$/).withMessage("Time must use M:SS or MM:SS format.")
];

// Public archive routes (Lessons 9–10, MVC + EJS).
router.get("/", homeController.index);
router.get("/champions", championsController.index);
router.get("/champions/:slug", championsController.show);
router.get("/fights", fightsController.index);
router.get("/fights/:slug", fightsController.show);
router.get("/divisions", divisionsController.index);
router.get("/divisions/:slug", divisionsController.show);
router.get("/timeline", timelineController.index);
router.get("/statistics", statisticsController.index);
router.get("/compare", compareController.index);

// Public fan account registration and sign-in (Passport + Mongoose).
const validateFanRegistration = [
  body("username").trim().matches(/^[A-Za-z0-9_]{3,24}$/).withMessage("Username must be 3–24 characters and use only letters, numbers or underscores."),
  body("displayName").trim().isLength({ min: 2, max: 50 }).withMessage("Display name must be 2–50 characters."),
  body("email").trim().isEmail().withMessage("Enter a valid email address."),
  body("password").isLength({ min: 10, max: 128 }).withMessage("Password must be at least 10 characters."),
  body("confirmPassword").custom((value, { req }) => value === req.body.password).withMessage("Passwords do not match.")
];
const validateFanProfile = [
  body("displayName").trim().isLength({ min: 2, max: 50 }).withMessage("Display name must be 2–50 characters."),
  body("email").trim().isEmail().withMessage("Enter a valid email address.")
];

router.get("/register", fanAuthController.registerPage);
router.post("/register", validateFanRegistration, validateInput, (req, res, next) => req.app.locals.loginLimiter(req, res, () => fanAuthController.register(req, res, next)));
router.get("/login", fanAuthController.loginPage);
router.post("/login", (req, res, next) => req.app.locals.loginLimiter(req, res, () => fanAuthController.login(req, res, next)));
router.get("/account", requireFan, fanAuthController.account);
router.put("/account", requireFan, validateFanProfile, validateInput, fanAuthController.updateAccount);
router.post("/logout", requireFan, fanAuthController.logout);

router.get("/community", requireChatAccount, chatController.community);

// Admin authentication, CRUD and protected private archive lounge (Lessons 18–25, 30–33).
router.get("/admin/login", authController.loginPage);
router.post("/admin/login", (req, res, next) => req.app.locals.loginLimiter(req, res, () => authController.login(req, res, next)));
router.post("/admin/logout", requireAdmin, authController.logout);
router.get("/admin", requireAdmin, adminController.dashboard);
router.get("/admin/champions", requireAdmin, adminController.champions);
router.get("/admin/champions/new", requireAdmin, adminController.newChampion);
router.post("/admin/champions", requireAdmin, validateChampion, validateInput, adminController.createChampion);
router.get("/admin/champions/:id/edit", requireAdmin, adminController.editChampion);
router.get("/admin/champions/:id", requireAdmin, (req, res) => res.redirect(`/admin/champions/${req.params.id}/edit`));
router.put("/admin/champions/:id", requireAdmin, validateChampion, validateInput, adminController.updateChampion);
router.post("/admin/champions/:id/update", requireAdmin, validateChampion, validateInput, adminController.updateChampion);
router.delete("/admin/champions/:id", requireAdmin, adminController.deleteChampion);
router.post("/admin/champions/:id/delete", requireAdmin, adminController.deleteChampion);
router.get("/admin/users", requireAdmin, userManagementController.index);
router.get("/admin/users/:id/edit", requireAdmin, userManagementController.edit);
router.get("/admin/users/:id", requireAdmin, (req, res) => res.redirect(`/admin/users/${req.params.id}/edit`));
router.put("/admin/users/:id", requireAdmin, validateFanProfile, validateInput, userManagementController.update);
router.post("/admin/users/:id/update", requireAdmin, validateFanProfile, validateInput, userManagementController.update);
router.post("/admin/users/:id/ban", requireAdmin, userManagementController.ban);
router.post("/admin/users/:id/unban", requireAdmin, userManagementController.unban);
router.delete("/admin/users/:id", requireAdmin, userManagementController.remove);
router.post("/admin/users/:id/delete", requireAdmin, userManagementController.remove);
router.post("/admin/users/:id/restore", requireAdmin, userManagementController.restore);
router.get("/admin/fights", requireAdmin, adminController.fights);
router.get("/admin/fights/new", requireAdmin, adminController.newFight);
router.post("/admin/fights", requireAdmin, validateFight, validateInput, adminController.createFight);
router.get("/admin/fights/:id/edit", requireAdmin, adminController.editFight);
router.get("/admin/fights/:id", requireAdmin, (req, res) => res.redirect(`/admin/fights/${req.params.id}/edit`));
router.put("/admin/fights/:id", requireAdmin, validateFight, validateInput, adminController.updateFight);
router.post("/admin/fights/:id/update", requireAdmin, validateFight, validateInput, adminController.updateFight);
router.delete("/admin/fights/:id", requireAdmin, adminController.deleteFight);
router.post("/admin/fights/:id/delete", requireAdmin, adminController.deleteFight);
router.get("/chat", requireAdmin, chatController.index);

// Public GET API (Lesson 26) and token-protected write endpoints (Lesson 28).
router.get("/api/champions", apiController.champions);
router.get("/api/fights", apiController.fights);
router.get("/api/divisions", apiController.divisions);
router.get("/api/statistics", apiController.statistics);
router.post("/api/champions", apiToken, validateChampion, validateApiInput, apiController.createChampion);
router.put("/api/champions/:id", apiToken, validateChampion, validateApiInput, apiController.updateChampion);
router.delete("/api/champions/:id", apiToken, apiController.deleteChampion);
router.post("/api/fights", apiToken, validateFight, validateApiInput, apiController.createFight);
router.put("/api/fights/:id", apiToken, validateFight, validateApiInput, apiController.updateFight);
router.delete("/api/fights/:id", apiToken, apiController.deleteFight);

module.exports = router;
