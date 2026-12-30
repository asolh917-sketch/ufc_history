const archive = require("../services/archiveService");

exports.index = async (req, res, next) => {
  try {
    const [champions, fights, divisions, stats] = await Promise.all([
      archive.getChampions(), archive.getFights(), archive.getDivisionData(), archive.getStatistics()
    ]);
    const currentChampions = champions.filter((champion) => champion.current);
    const latestFights = fights.slice(0, 6);
    const featuredChampions = ["anderson-silva-middleweight", "georges-st-pierre-welterweight", "demetrious-johnson-flyweight", "stipe-miocic-heavyweight"];
    const featured = champions.filter((champion) => featuredChampions.includes(champion.slug));
    res.render("index", {
      pageTitle: "UFC Champions History", activePage: "home", currentChampions,
      latestFights, divisions, featured,
      stats: { championCount: champions.length, fightCount: fights.length, divisionCount: divisions.length, verifiedFightCount: stats.verifiedFightCount, needsReviewCount: stats.needsReviewCount }
    });
  } catch (error) { next(error); }
};
