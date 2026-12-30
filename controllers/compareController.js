const archive = require("../services/archiveService");

exports.index = async (req, res, next) => {
  try {
    const champions = await archive.getChampions();
    let comparison = null;
    if (req.query.a && req.query.b) comparison = await archive.getChampionComparison(req.query.a, req.query.b);
    res.render("compare", { pageTitle: "Champion comparison", activePage: "compare", champions, comparison, selectedA: req.query.a || "", selectedB: req.query.b || "" });
  } catch (error) { next(error); }
};
