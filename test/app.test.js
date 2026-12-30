process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "";

const { expect } = require("chai");
const chai = require("chai");
chai.use(require("chai-http"));
const app = require("../main");
const champions = require("../data/champions.json");
const fights = require("../data/fights.json");

describe("The Title Archive — public site and API", function () {
  it("renders the homepage", function (done) {
    chai.request(app).get("/").end((error, response) => {
      expect(error).to.equal(null);
      expect(response).to.have.status(200);
      expect(response.text).to.include("Every era.");
      done();
    });
  });

  it("renders the champion directory", function (done) {
    chai.request(app).get("/champions").end((error, response) => {
      expect(error).to.equal(null);
      expect(response).to.have.status(200);
      expect(response.text).to.include("Men's");
      done();
    });
  });

  it("returns champion data through the namespaced JSON API", function (done) {
    chai.request(app).get("/api/champions").end((error, response) => {
      expect(error).to.equal(null);
      expect(response).to.have.status(200);
      expect(response.body).to.have.property("data").that.is.an("array");
      expect(response.body.data.length).to.be.greaterThan(0);
      done();
    });
  });

  it("returns only men's divisional title fights, excluding BMF and women's bouts", function (done) {
    chai.request(app).get("/api/fights").end((error, response) => {
      expect(error).to.equal(null);
      expect(response).to.have.status(200);
      expect(response.body.data).to.be.an("array");
      response.body.data.forEach((fight) => {
        expect(fight.division).to.not.match(/women|strawweight/i);
        expect(`${fight.event} ${fight.titleType}`).to.not.match(/BMF/i);
      });
      done();
    });
  });

  it("returns a statistics summary", function (done) {
    chai.request(app).get("/api/statistics").end((error, response) => {
      expect(error).to.equal(null);
      expect(response).to.have.status(200);
      expect(response.body.divisionCount).to.equal(8);
      done();
    });
  });

  it("returns the expected starter data structure", function () {
    const divisions = [...new Set(champions.map((champion) => champion.division))];
    expect(divisions).to.have.length(8);
    expect(champions.every((champion) => champion.name && champion.reigns)).to.equal(true);
    expect(fights.every((fight) => fight.fighterA && fight.fighterB && fight.date)).to.equal(true);
  });

  it("returns a 404 page for an unknown route", function (done) {
    chai.request(app).get("/this-page-does-not-exist").end((error, response) => {
      expect(error).to.equal(null);
      expect(response).to.have.status(404);
      done();
    });
  });
});
