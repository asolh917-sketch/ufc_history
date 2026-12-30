const mongoose = require("mongoose");
const User = require("../models/User");

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

exports.index = async (req, res, next) => {
  try {
    const filters = {
      q: String(req.query.q || "").trim(),
      status: String(req.query.status || "all")
    };
    const query = {};
    if (["active", "banned", "deleted"].includes(filters.status)) {
      query.status = filters.status;
    }
    if (filters.q) {
      const pattern = new RegExp(escapeRegex(filters.q), "i");
      query.$or = [
        { username: pattern },
        { displayName: pattern },
        { email: pattern }
      ];
    }

    const [fans, counts] = await Promise.all([
      User.find(query)
        .select("username displayName email status banReason createdAt bannedAt deletedAt")
        .sort({ createdAt: -1 })
        .limit(300)
        .lean(),
      User.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } }
      ])
    ]);
    const statusCounts = { active: 0, banned: 0, deleted: 0 };
    counts.forEach((entry) => {
      if (Object.prototype.hasOwnProperty.call(statusCounts, entry._id)) {
        statusCounts[entry._id] = entry.count;
      }
    });

    res.render("admin/users", {
      pageTitle: "Manage fan accounts",
      activePage: "admin",
      fans,
      filters,
      statusCounts
    });
  } catch (error) {
    next(error);
  }
};

exports.edit = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    const fan = await User.findById(req.params.id).select("username displayName email status banReason createdAt").lean();
    if (!fan) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    res.render("admin/user-form", {
      pageTitle: `Edit ${fan.username}`,
      activePage: "admin",
      fan
    });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    const fan = await User.findById(req.params.id);
    if (!fan) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });

    fan.displayName = String(req.body.displayName || "").trim();
    fan.email = String(req.body.email || "").trim().toLowerCase();
    await fan.save();

    req.flash("success", `Fan account @${fan.username} was updated.`);
    res.redirect("/admin/users");
  } catch (error) {
    if (error.code === 11000) {
      req.flash("error", "That email address is already used by another fan.");
      return res.redirect(`/admin/users/${req.params.id}/edit`);
    }
    next(error);
  }
};

exports.ban = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    const fan = await User.findById(req.params.id);
    if (!fan) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    if (fan.status === "deleted") {
      req.flash("error", "A deleted fan account cannot be banned. Restore it first.");
      return res.redirect("/admin/users");
    }

    fan.status = "banned";
    fan.bannedAt = new Date();
    fan.banReason = String(req.body.banReason || "Violation of community rules.").trim().slice(0, 500);
    await fan.save();
    req.app.locals.io?.in(`account:${fan._id}`).disconnectSockets(true);
    req.flash("success", `Fan @${fan.username} has been banned and can no longer sign in.`);
    res.redirect("/admin/users");
  } catch (error) {
    next(error);
  }
};

exports.unban = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    const fan = await User.findById(req.params.id);
    if (!fan) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    if (fan.status !== "banned") {
      req.flash("info", "This fan account is not currently banned.");
      return res.redirect("/admin/users");
    }
    fan.status = "active";
    fan.bannedAt = null;
    fan.banReason = "";
    await fan.save();
    req.flash("success", `Fan @${fan.username} has been unbanned.`);
    res.redirect("/admin/users");
  } catch (error) {
    next(error);
  }
};

// Deletion is a reversible soft delete: the account is disabled but its record is retained.
exports.remove = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    const fan = await User.findById(req.params.id);
    if (!fan) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    fan.status = "deleted";
    fan.deletedAt = new Date();
    fan.bannedAt = null;
    fan.banReason = "";
    await fan.save();
    req.app.locals.io?.in(`account:${fan._id}`).disconnectSockets(true);
    req.flash("success", `Fan @${fan.username} was deactivated. Its database record has been preserved.`);
    res.redirect("/admin/users");
  } catch (error) {
    next(error);
  }
};

exports.restore = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    const fan = await User.findById(req.params.id);
    if (!fan) return res.status(404).render("errors/404", { pageTitle: "Fan not found", activePage: "admin" });
    if (fan.status !== "deleted") {
      req.flash("info", "This fan account is not deleted.");
      return res.redirect("/admin/users");
    }
    fan.status = "active";
    fan.deletedAt = null;
    await fan.save();
    req.flash("success", `Fan @${fan.username} has been restored.`);
    res.redirect("/admin/users");
  } catch (error) {
    next(error);
  }
};
