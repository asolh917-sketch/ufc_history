const { expect } = require("chai");
const champions = require("../data/champions.json");
const fights = require("../data/fights.json");
const supplements = require("../data/supplemental-fights.json");
const { normalize: normalizePortraitName, titleMatchesName, licenseIsReusable } = require("../scripts/downloadPortraits");
const { countryFromDescription } = require("../scripts/importFighterProfiles");

const divisionNames = ["Heavyweight", "Light Heavyweight", "Middleweight", "Welterweight", "Lightweight", "Featherweight", "Bantamweight", "Flyweight"];

describe("The Title Archive — data rules", function () {
  it("contains only the eight men's divisional categories", function () {
    const divisions = [...new Set(champions.map((champion) => champion.division))].sort();
    expect(divisions).to.deep.equal([...divisionNames].sort());
    expect(champions.every((champion) => champion.name && champion.slug && champion.reigns)).to.equal(true);
  });

  it("has one current champion profile for each men's division in the seed", function () {
    const current = champions.filter((champion) => champion.current);
    expect(current).to.have.length(8);
    divisionNames.forEach((division) => {
      expect(current.filter((champion) => champion.division === division)).to.have.length(1);
    });
  });

  it("keeps title-fight records inside men's divisional championships only", function () {
    fights.forEach((fight) => {
      expect(divisionNames).to.include(fight.division);
      expect(`${fight.event} ${fight.titleType}`).not.to.match(/\bBMF\b|women/i);
      expect(fight.fighterA).to.be.a("string").and.not.equal("");
      expect(fight.fighterB).to.be.a("string").and.not.equal("");
      expect(fight.date).to.match(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  it("includes checked 2026 divisional title fights in the starter archive", function () {
    const bouts2026 = fights.filter((fight) => String(fight.date).startsWith("2026"));
    expect(bouts2026).to.have.length(12);
    expect(bouts2026.every((fight) => fight.dataStatus === "verified" && /^https:\/\/(www\.)?ufc\.com\//i.test(fight.sourceUrl))).to.equal(true);
  });

  it("contains manual edge-case records for a draw, a no-contest and title promotions", function () {
    const keys = supplements.map((fight) => `${fight.date}|${fight.division}|${fight.fighterA}|${fight.fighterB}`);
    expect(keys.length).to.be.at.least(4);
    expect(supplements.some((fight) => fight.outcome === "draw" && fight.titleType === "vacant")).to.equal(true);
    expect(supplements.some((fight) => fight.outcome === "no-contest")).to.equal(true);
  });

  it("normalizes names for a stable portrait manifest", function () {
    expect(normalizePortraitName("José Aldo")).to.equal("jose aldo");
    expect(titleMatchesName("File:José Aldo at UFC.jpg", "José Aldo")).to.equal(true);
  });

  it("accepts reusable image licenses and rejects copyright-only sources", function () {
    expect(licenseIsReusable({ LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0/" } })).to.equal(true);
    expect(licenseIsReusable({ LicenseShortName: { value: "All rights reserved" }, LicenseUrl: { value: "" } })).to.equal(false);
  });

  it("maps common Wikipedia demonyms to a country label", function () {
    expect(countryFromDescription("American mixed martial artist")).to.equal("United States");
    expect(countryFromDescription("Brazilian professional mixed martial artist")).to.equal("Brazil");
  });
});
