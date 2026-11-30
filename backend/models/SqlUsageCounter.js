const mongoose = require("mongoose");
/**
 * One counter of the SQL judge's daily limits (services/sqlJudge/usageLimits.js). The key says what is
 * counted and for which day, for example "2026-12-01:run:<userId>", so a new day starts at zero by
 * itself. A counter removes itself two days after its day has ended.
 */
const sqlUsageCounterSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false }
);
sqlUsageCounterSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model("SqlUsageCounter", sqlUsageCounterSchema);
