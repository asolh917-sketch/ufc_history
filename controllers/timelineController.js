const archive = require("../services/archiveService");

exports.index = async (req, res, next) => {
  try {
    const fights = await archive.getFights();
    const grouped = fights.reduce((result, fight) => {
      const year = new Date(fight.date).getFullYear();
      result[year] = result[year] || [];
      result[year].push(fight);
      return result;
    }, {});
    const years = Object.keys(grouped).sort((a, b) => Number(b) - Number(a));
    res.render("timeline", { pageTitle: "Title History Timeline", activePage: "timeline", grouped, years });
  } catch (error) {
    next(error);
  }
};
