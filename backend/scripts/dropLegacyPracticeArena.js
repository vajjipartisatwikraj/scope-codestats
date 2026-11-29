/**
 * One-time cleanup for the move of the practice arena to S3.
 *
 * The old practice arena kept its questions (`paquestions`), its tests (`patests`) and the answers to
 * them (`pasubmissions`) in the database. The new one keeps the problems in S3 and only the students'
 * submissions in the database, in the same `pasubmissions` collection but with another shape, so the
 * old documents have to go. This drops all three collections. It cannot be undone.
 *
 *   node scripts/dropLegacyPracticeArena.js          shows what would be dropped (nothing changes)
 *   node scripts/dropLegacyPracticeArena.js --yes    drops them
 *
 * It uses MONGODB_URI of backend/.env, so it works on whatever database that points to. Run it once
 * per environment, and run it BEFORE the new backend starts handling submissions.
 */
require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const mongoose = require("mongoose");

const COLLECTIONS = ["paquestions", "patests", "pasubmissions"];

async function main() {
  const confirmed = process.argv.includes("--yes");
  let uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set in backend/.env");
  if (uri.includes("localhost")) uri = uri.replace(/localhost/g, "127.0.0.1");
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  console.log(`Database: ${mongoose.connection.name} on ${mongoose.connection.host}`);

  const existing = new Set((await db.listCollections().toArray()).map((entry) => entry.name));
  for (const name of COLLECTIONS) {
    if (!existing.has(name)) {
      console.log(`  ${name}: not there`);
      continue;
    }
    const count = await db.collection(name).countDocuments();
    if (!confirmed) {
      console.log(`  ${name}: ${count} documents (would be dropped)`);
      continue;
    }
    await db.collection(name).drop();
    console.log(`  ${name}: ${count} documents dropped`);
  }
  if (!confirmed) console.log("\nNothing was changed. Run again with --yes to drop them.");
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
