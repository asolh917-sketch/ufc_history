const archive = require("../services/archiveService");

exports.index = async (req, res, next) => {
  try {
    const filters = {
      q: req.query.q || "",
      division: req.query.division || "",
      current: req.query.status === "current" ? true : req.query.status === "former" ? false : undefined
    };
    const champions = await archive.getChampions(filters);
    res.render("champions/index", {
      pageTitle: "Men's Champions",
      activePage: "champions",
      champions,
      divisions: archive.divisions,
      filters,
      totalChampions: (await archive.getChampions()).length
    });
  } catch (error) {
    next(error);
  }
};

exports.show = async (req, res, next) => {
  try {
    const champion = await archive.getChampionBySlug(req.params.slug);
    if (!champion) return res.status(404).render("errors/404", { pageTitle: "Champion not found", activePage: "" });
    const allFights = await archive.getFights();
    const normalize = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const target = normalize(champion.name);
    const titleFights = allFights.filter((fight) =>
      normalize(fight.fighterA) === target || normalize(fight.fighterB) === target || normalize(fight.winner) === target
    );
    const fightRecord = archive.getFightRecord(champion.name, allFights);
    res.render("champions/show", {
      pageTitle: champion.name,
      activePage: "champions",
      champion,
      titleFights,
      fightRecord,
      divisionInfo: archive.divisions.find((item) => item.name === champion.division)
    });
  } catch (error) {
    next(error);
  }
};
