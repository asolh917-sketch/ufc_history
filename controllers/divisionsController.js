const archive = require("../services/archiveService");

exports.index = async (req, res, next) => {
  try {
    const divisions = await archive.getDivisionData();
    res.render("divisions/index", { pageTitle: "Weight Divisions", activePage: "divisions", divisions });
  } catch (error) {
    next(error);
  }
};

exports.show = async (req, res, next) => {
  try {
    const divisions = await archive.getDivisionData();
    const division = divisions.find((item) => item.slug === req.params.slug);
    if (!division) return res.status(404).render("errors/404", { pageTitle: "Division not found", activePage: "" });
    const [champions, fights] = await Promise.all([
      archive.getChampions({ division: division.name }),
      archive.getFights({ division: division.name })
    ]);
    res.render("divisions/show", {
      pageTitle: division.name,
      activePage: "divisions",
      division,
      champions,
      fights
    });
  } catch (error) {
    next(error);
  }
};
