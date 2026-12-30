const { expect } = require("chai");
const { parseHistory, mergeChampions, mergeFights, durationDaysFromText, dateAfterDays } = require("../scripts/importWikipediaHistory");
const cheerio = require("cheerio");
const { parseFightPage, extractTitleFightUrls, parseDate, mergeRecords, parseEventMetadata } = require("../scripts/importUfcStatsTitleFights");
const { parseUfcStatsProfile } = require("../scripts/importFighterProfiles");

describe("The Title Archive — history importers", function () {
  it("discovers a title win and a defence from a divisional lineage table", function () {
    const html = `
      <section><h3>Heavyweight Championship</h3>
        <table class="wikitable">
          <tr><th>No.</th><th>Name</th><th>Event</th><th>Date</th><th>Reign</th><th>Defenses</th></tr>
          <tr>
            <td>1</td><td><a href="/wiki/Test_Champion">Test Champion</a> def. <a href="/wiki/Test_Challenger">Test Challenger</a></td>
            <td><a href="/wiki/UFC_Test_100">UFC 100</a></td><td>Jan 1, 2001</td><td>100 days</td>
            <td><ul><li>1. def. <a href="/wiki/Second_Challenger">Second Challenger</a> at <a href="/wiki/UFC_Test_101">UFC 101</a> on Jun 1, 2001</li><li>NC. vs. <a href="/wiki/NC_Opponent">NC Opponent</a> at <a href="/wiki/UFC_Test_103">UFC 103</a> on Jul 1, 2001</li></ul></td>
          </tr>
          <tr>
            <td>2</td><td><a href="/wiki/Champion_Without_Def">Champion Without Def</a></td>
            <td><a href="/wiki/UFC_Test_102">UFC 102</a></td><td>Jan 1, 2002</td><td>50 days</td><td></td>
          </tr>
        </table>
      </section>`;
    const parsed = parseHistory(html);
    expect(parsed.fights).to.have.length(3);
    expect(parsed.fights.map((fight) => fight.date).sort()).to.deep.equal(["2001-01-01", "2001-06-01", "2001-07-01"]);
    expect(parsed.fights.every((fight) => fight.division === "Heavyweight" && fight.dataStatus === "partial")).to.equal(true);
    expect(parsed.fights.find((fight) => fight.date === "2001-07-01").outcome).to.equal("no-contest");
    expect(parsed.champions.map((profile) => profile.name)).to.include.members(["Test Champion", "Champion Without Def"]);
  });

  it("turns an interim-to-undisputed promotion into a reign record, not a fight", function () {
    const seed = [{
      slug: "sample-champion-heavyweight", name: "Sample Champion", division: "Heavyweight", country: "USA",
      titleWonDate: "2020-01-01", current: false, reigns: [{ number: 1, startDate: "2020-01-01", type: "interim", status: "ended" }]
    }];
    const merged = mergeChampions(seed, [], [{ name: "Sample Champion", division: "Heavyweight", date: "2020-06-01" }]);
    expect(merged.records[0].reigns.map((reign) => reign.type)).to.deep.equal(["interim", "undisputed"]);
    expect(merged.records[0].undisputedSince).to.equal("2020-06-01");
  });

  it("recognises the dedicated UFCStats title marker and imports bout details", function () {
    const html = `
      <html><body>
        <h2><a class="b-link" href="http://ufcstats.com/event-details/test">UFC Test 200</a></h2>
        <i class="b-fight-details__fight-title">Middleweight Title Bout</i>
        <div class="b-fight-details__persons">
          <div class="b-fight-details__person"><h3><a class="b-link b-link_style_black" href="http://ufcstats.com/fighter-details/aaa">Alpha Fighter</a></h3><i class="b-fight-details__person-status">W</i></div>
          <div class="b-fight-details__person"><h3><a class="b-link b-link_style_black" href="http://ufcstats.com/fighter-details/bbb">Beta Fighter</a></h3><i class="b-fight-details__person-status">L</i></div>
        </div>
        <i class="b-fight-details__text-item">Method: KO/TKO</i>
        <i class="b-fight-details__text-item">Round: 2</i>
        <i class="b-fight-details__text-item">Time: 1:30</i>
      </body></html>`;
    const fight = parseFightPage(html, "http://ufcstats.com/fight-details/example", { date: "2024-01-01", event: "UFC Test 200" });
    expect(fight).to.include({ fighterA: "Alpha Fighter", fighterB: "Beta Fighter", winner: "Alpha Fighter", division: "Middleweight", round: 2, time: "1:30", outcome: "win", titleType: "unclassified" });
    expect(fight.fighterAProfileUrl).to.include("fighter-details/aaa");
    expect(fight.dataStatus).to.equal("partial", "The title type is still unclassified until lineage data is joined.");
  });

  it("filters event-card rows to men's divisional title contests only", function () {
    const html = `
      <table>
        <tr class="b-fight-details__table-row" data-link="/fight-details/title-1"><td><i class="b-fight-details__fight-title">Heavyweight Title Bout</i></td></tr>
        <tr class="b-fight-details__table-row" data-link="/fight-details/ordinary"><td><i class="b-fight-details__fight-title">Heavyweight Bout</i></td></tr>
        <tr class="b-fight-details__table-row" data-link="/fight-details/women"><td><i class="b-fight-details__fight-title">Women's Flyweight Title Bout</i></td></tr>
        <tr class="b-fight-details__table-row" data-link="/fight-details/bmf"><td><i class="b-fight-details__fight-title">Lightweight BMF Title Bout</i></td></tr>
      </table>`;
    const $ = cheerio.load(html);
    const result = extractTitleFightUrls($, "http://ufcstats.com/event-details/test");
    expect(result.markerFound).to.equal(true);
    expect(result.titleRowsFound).to.equal(true);
    expect(result.urls).to.deep.equal(["http://ufcstats.com/fight-details/title-1"]);
  });

  it("reads the Date label rather than confusing the UFCStats event Name row for a date", function () {
    const html = `<ul class="b-list__box-list">
      <li class="b-list__box-list-item">Name: UFC Test 300</li>
      <li class="b-list__box-list-item">Date: June 14, 2026</li>
      <li class="b-list__box-list-item">Location: Las Vegas, Nevada</li>
    </ul><h2 class="b-content__title"><span class="b-content__title-highlight">UFC Test 300</span></h2>`;
    const $ = cheerio.load(html);
    expect(parseEventMetadata($)).to.deep.equal({ date: "2026-06-14", event: "UFC Test 300" });
  });

  it("parses UFCStats month dates with an abbreviated month period", function () {
    expect(parseDate("Aug. 26, 2017")).to.equal("2017-08-26");
  });

  it("extracts reign lengths including parenthetical plus-day totals", function () {
    expect(durationDaysFromText("623 days (1,113+ days)")).to.equal(623);
    expect(durationDaysFromText("1,113+ days")).to.equal(1113);
    expect(dateAfterDays("1997-02-07", 170)).to.equal("1997-07-27");
  });

  it("falls back to fight-detail links when historical event rows have no title-marker nodes", function () {
    const html = `<table><tr class="b-fight-details__table-row"><td><a href="/fight-details/title-check">Fight</a></td></tr></table>`;
    const $ = cheerio.load(html);
    const result = extractTitleFightUrls($, "http://ufcstats.com/event-details/test");
    expect(result.markerFound).to.equal(false);
    expect(result.urls).to.deep.equal(["http://ufcstats.com/fight-details/title-check"]);
  });

  it("does not invent an undisputed/interim/vacant classification from a generic UFCStats title label", function () {
    const html = `
      <html><body><i class="b-fight-details__fight-title">Lightweight Title Bout</i>
      <div class="b-fight-details__persons">
        <div class="b-fight-details__person"><h3><a class="b-link b-link_style_black" href="http://ufcstats.com/fighter-details/one">One Fighter</a></h3><i class="b-fight-details__person-status">W</i></div>
        <div class="b-fight-details__person"><h3><a class="b-link b-link_style_black" href="http://ufcstats.com/fighter-details/two">Two Fighter</a></h3><i class="b-fight-details__person-status">L</i></div>
      </div><i class="b-fight-details__text-item">Method: Decision - Unanimous</i></body></html>`;
    const fight = parseFightPage(html, "http://ufcstats.com/fight-details/classify", { date: "2024-03-01", event: "UFC Test" });
    expect(fight.titleType).to.equal("unclassified");
  });


  it("upgrades an unclassified UFCStats title record when the lineage source supplies the title type", function () {
    const existing = [{
      date: "2024-01-01", division: "Heavyweight", fighterA: "Alpha Fighter", fighterB: "Beta Fighter",
      titleType: "unclassified", method: "KO/TKO", round: 2, time: "1:30", winner: "Alpha Fighter",
      outcome: "win", dataStatus: "partial", sourceUrl: "http://ufcstats.com/fight-details/example"
    }];
    const lineage = [{
      date: "2024-01-01", division: "Heavyweight", fighterA: "Alpha Fighter", fighterB: "Beta Fighter",
      titleType: "interim", method: "Result detail not imported yet", round: null, time: "", winner: "Alpha Fighter",
      outcome: "win", dataStatus: "partial", sourceUrl: "https://en.wikipedia.org/wiki/List_of_UFC_champions"
    }];
    const merged = mergeFights(existing, lineage).records[0];
    expect(merged.titleType).to.equal("interim");
    expect(merged.method).to.equal("KO/TKO");
    expect(merged.dataStatus).to.equal("partial");
  });

  it("upgrades a fight only when detail fields and a known title type are both present", function () {
    const existing = [{
      date: "2024-01-01", division: "Heavyweight", fighterA: "Alpha Fighter", fighterB: "Beta Fighter",
      titleType: "interim", sourceUrl: "https://www.ufc.com/news/example", sourceLabel: "Official UFC result",
      method: "Result detail not yet verified", round: null, time: "", dataStatus: "partial", note: "Interim title context from lineage."
    }];
    const incoming = [{
      date: "2024-01-01", division: "Heavyweight", fighterA: "Alpha Fighter", fighterB: "Beta Fighter",
      titleType: "unclassified", winner: "Alpha Fighter", outcome: "win", method: "KO/TKO", round: 2, time: "1:30",
      sourceUrl: "http://ufcstats.com/fight-details/example", sourceLabel: "UFCStats", dataStatus: "partial"
    }];
    const merged = mergeRecords(existing, incoming).records[0];
    expect(merged.titleType).to.equal("interim");
    expect(merged.dataStatus).to.equal("verified");
    expect(merged.officialSourceUrl).to.equal("https://www.ufc.com/news/example");
    expect(merged.sourceUrl).to.equal("http://ufcstats.com/fight-details/example");
  });

  it("extracts UFCStats profile fields from their labelled list items", function () {
    const html = `<ul>
      <li class="b-list__box-list-item">Record: 20-4-0</li>
      <li class="b-list__box-list-item">Height: 5' 11"</li>
      <li class="b-list__box-list-item">Reach: 74"</li>
      <li class="b-list__box-list-item">STANCE: Orthodox</li>
      <li class="b-list__box-list-item">DOB: Jan 1, 1990</li>
    </ul>`;
    const profile = parseUfcStatsProfile(html);
    expect(profile).to.include({ ufcRecord: "20-4-0", height: `5' 11"`, reach: `74"`, stance: "Orthodox", dateOfBirth: "Jan 1, 1990" });
  });

  it("does not mistake Light Heavyweight tables for Heavyweight history", function () {
    const html = `
      <section><h3>Light Heavyweight Championship</h3>
        <table class="wikitable">
          <tr><th>No.</th><th>Name</th><th>Event</th><th>Date</th><th>Reign</th><th>Defenses</th></tr>
          <tr><td>1</td><td><a href="/wiki/Test_LHW">Test LHW</a> def. <a href="/wiki/Test_Opponent">Test Opponent</a></td><td><a href="/wiki/UFC_Test">UFC Test</a></td><td>Jan 1, 2001</td><td>100 days</td><td></td></tr>
        </table>
      </section>`;
    const parsed = parseHistory(html);
    expect(parsed.fights).to.have.length(1);
    expect(parsed.fights[0].division).to.equal("Light Heavyweight");
  });
  it("rejects BMF-only and women's title pages from the men's archive", function () {
    const bmf = `<html><body><h2 class="b-fight-details__fight-head">BMF Title Bout</h2><img src="/belt.png" alt="title belt"><p>Lightweight Title Bout</p></body></html>`;
    const women = `<html><body><h2 class="b-fight-details__fight-head">Women's Flyweight Title Bout</h2><img src="/belt.png" alt="title belt"><p>Flyweight Title Bout</p></body></html>`;
    const mixedWomen = `<html><body><h2 class="b-fight-details__fight-head">Women's Flyweight Title Bout</h2><i class="b-fight-details__fight-title">Flyweight Title Bout</i></body></html>`;
    expect(parseFightPage(bmf, "https://example.com/bmf")).to.equal(null);
    expect(parseFightPage(women, "https://example.com/women")).to.equal(null);
    expect(parseFightPage(mixedWomen, "https://example.com/women-title")).to.equal(null);
  });
});
