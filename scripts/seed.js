require("dotenv").config();

const mongoose = require("mongoose");
const Champion = require("../models/Champion");
const Fight = require("../models/Fight");

const champions = require("../data/champions.json");
const fights = require("../data/fights.json");

const normalize = (value) =>
  String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

async function seedDatabase() {
  const uri =
    process.env.MONGODB_URI ||
    "mongodb://127.0.0.1:27017/ufc_history";

  const replaceExisting = process.argv.includes("--replace");
  const refreshExisting = process.argv.includes("--refresh");

  try {
    await mongoose.connect(uri);
    console.log("Connected to MongoDB for seeding.");

    if (replaceExisting) {
      console.warn(
        "--replace supplied: clearing Champion and Fight collections first."
      );

      await Promise.all([
        Champion.deleteMany({}),
        Fight.deleteMany({})
      ]);
    }

    // Insert champion profiles only when they do not already exist.
    // This preserves existing administrator edits.
    const championOperations = champions.map((champion) => ({
      updateOne: {
        filter: { slug: champion.slug },
        update: refreshExisting
          ? { $set: champion }
          : { $setOnInsert: champion },
        upsert: true
      }
    }));

    if (championOperations.length) {
      await Champion.bulkWrite(championOperations);
    }

    // Find champion profiles so title fights can reference them.
    const championDocs = await Champion.find({
      archived: { $ne: true }
    })
      .select("_id name")
      .lean();

    const profilesByName = new Map();

    championDocs.forEach((doc) => {
      const key = normalize(doc.name);

      if (!profilesByName.has(key)) {
        profilesByName.set(key, []);
      }

      profilesByName.get(key).push(doc._id);
    });

    // Associate each fight with matching champion profiles.
    const fightOperations = fights.map((fight) => {
      const linked = [fight.fighterA, fight.fighterB]
        .flatMap(
          (name) => profilesByName.get(normalize(name)) || []
        );

      // Remove championProfiles from the insert-only fields.
      // It is updated separately to avoid a MongoDB path conflict.
      const fightFields = { ...fight };
      delete fightFields.championProfiles;

      const update = refreshExisting
        ? {
            $set: {
              ...fightFields,
              championProfiles: linked
            }
          }
        : {
            $setOnInsert: fightFields,
            $set: {
              championProfiles: linked
            }
          };

      return {
        updateOne: {
          filter: { slug: fight.slug },
          update,
          upsert: true
        }
      };
    });

    if (fightOperations.length) {
      await Fight.bulkWrite(fightOperations);
    }

    const uniqueFighters = new Set(
      champions.map((champion) => normalize(champion.name))
    );

    const partialFights = fights.filter(
      (fight) => fight.dataStatus !== "verified"
    ).length;

    const unclassifiedFights = fights.filter(
      (fight) => fight.titleType === "unclassified"
    ).length;

    console.log(
      `Seed complete: ${champions.length} division-specific champion profiles ` +
      `(${uniqueFighters.size} distinct fighters) and ` +
      `${fights.length} title-fight records processed.`
    );

    console.log(
      `Data quality flags: ${partialFights} fight records are partial/needs-review; ` +
      `${unclassifiedFights} have an unclassified title status.`
    );

    console.log(
      "Fight documents were associated with matching champion profiles where available."
    );

    if (refreshExisting) {
      console.log(
        "--refresh supplied: existing records were updated from JSON. " +
        "This can overwrite manual MongoDB edits."
      );
    } else {
      console.log(
        "Existing records were preserved. Use --refresh to update from JSON " +
        "or --replace to clear and reseed."
      );
    }
  } catch (error) {
    console.error(`Seeding failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seedDatabase();