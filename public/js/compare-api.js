(() => {
  const form = document.querySelector("[data-api-compare]");
  if (!form) return;
  const status = document.querySelector("[data-api-compare-status]");
  const normalize = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  async function fetchJson(url) {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    return response.json();
  }

  function summarize(name, fights) {
    const target = normalize(name);
    const relevant = fights.filter((fight) => normalize(fight.fighterA) === target || normalize(fight.fighterB) === target);
    return {
      titleBouts: relevant.length,
      wins: relevant.filter((fight) => normalize(fight.winner) === target && !["draw", "no-contest"].includes(fight.outcome)).length,
      losses: relevant.filter((fight) => fight.winner && normalize(fight.winner) !== target && !["draw", "no-contest"].includes(fight.outcome)).length,
      draws: relevant.filter((fight) => fight.outcome === "draw").length
    };
  }

  async function refreshComparison() {
    try {
      const cards = [...document.querySelectorAll("[data-champion-slug]")];
      const championPayload = await fetchJson("/api/champions");
      for (const card of cards) {
        const slug = card.dataset.championSlug;
        const champion = championPayload.data.find((item) => item.slug === slug);
        if (!champion) throw new Error(`Champion data not found for ${slug}`);
        const fightPayload = await fetchJson(`/api/fights?q=${encodeURIComponent(champion.name)}`);
        const stats = summarize(champion.name, fightPayload.data);
        for (const [key, value] of Object.entries({
          reigns: champion.reignCount ?? (champion.reigns || []).length,
          defenses: champion.titleDefenses ?? "—",
          wins: stats.wins, titleBouts: stats.titleBouts, losses: stats.losses, draws: stats.draws
        })) {
          const output = card.querySelector(`[data-live-stat="${key}"]`);
          if (output) output.textContent = String(value);
        }
      }
      if (status) status.textContent = "Comparison refreshed from the public archive API. Counts still depend on the completeness of the underlying historical records.";
    } catch (error) {
      if (status) status.textContent = `Live API refresh unavailable; showing the server-rendered values. ${error.message}`;
    }
  }

  form.addEventListener("submit", () => {
    if (status) status.textContent = "Loading the latest comparison from the archive API…";
  });
  if (document.querySelector("[data-champion-slug]")) refreshComparison();
})();
