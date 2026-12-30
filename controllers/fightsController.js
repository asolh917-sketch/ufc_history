const archive = require("../services/archiveService");

exports.index = async (req, res, next) => {
  try {
    const filters = {
      q: req.query.q || "",
      division: req.query.division || "",
      titleType: req.query.type || "",
      year: req.query.year || ""
    };
    const fights = await archive.getFights(filters);
    const allFights = await archive.getFights();
    const years = [...new Set(allFights.map((fight) => new Date(fight.date).getFullYear()))].sort((a, b) => b - a);
    res.render("fights/index", {
      pageTitle: "Championship Fights",
      activePage: "fights",
      fights,
      divisions: archive.divisions,
      filters,
      years,
      totalFights: allFights.length
    });
  } catch (error) {
    next(error);
  }
};

exports.show = async (req, res, next) => {
  try {
    const fight = await archive.getFightBySlug(req.params.slug);
    if (!fight) return res.status(404).render("errors/404", { pageTitle: "Fight not found", activePage: "" });
    res.render("fights/show", { pageTitle: fight.event, activePage: "fights", fight });
  } catch (error) {
    next(error);
  }
};
