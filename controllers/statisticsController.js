const archive = require("../services/archiveService");

exports.index = async (req, res, next) => {
  try {
    const stats = await archive.getStatistics();
    res.render("statistics", { pageTitle: "Archive statistics", activePage: "statistics", stats });
  } catch (error) { next(error); }
};
