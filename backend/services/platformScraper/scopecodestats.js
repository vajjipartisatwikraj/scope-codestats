/**
 * Scope-CodeStats (internal platform)
 *
 * Unlike the external scrapers this one reads our own database: cohort progress
 * (UserCohort). The argument is a user id, not a username. The practice arena (a catalogue of
 * problems solved at any time, see services/practiceArena/) does not count here yet: its
 * submissions only store the marks they earned (models/PASubmission.js).
 *
 * Score and problem counts never decrease. They are the MAX of what the user's
 * active cohorts currently show and the lifetime value stored on the user's
 * scopecodestats Profile, so deleting a cohort does not take points away.
 */
const User = require("../../models/User");
const Profile = require("../../models/Profile");
const UserCohort = require("../../models/UserCohort");

/**
 * Score = total cohort score. (The consistency index is not part of it: the index is worked out from
 * how the total score changes, see services/weeklyActivity.)
 */
function calculateScopeCodestatsScore({ totalCohortScore = 0 }) {
  return Math.round(totalCohortScore);
}

async function fetchProfile(userId) {
  const [user, existing, userCohorts] = await Promise.all([
    User.findById(userId).select("email").lean(),
    Profile.findOne({ userId, platform: "scopecodestats" })
      .select("lifetimeScore lifetimeProblems")
      .lean(),
    UserCohort.find({
      user: userId,
      status: { $in: ["enrolled", "completed"] },
    })
      .select("status totalScore questionProgress")
      .lean(),
  ]);

  if (!user) throw new Error(`User ${userId} not found`);

  let totalCohortsCompleted = 0;
  let activeCohortScore = 0;
  let activeCohortProblems = 0;
  for (const cohort of userCohorts) {
    if (cohort.status === "completed") totalCohortsCompleted++;
    activeCohortScore += cohort.totalScore || 0;
    activeCohortProblems += (cohort.questionProgress || []).filter((q) => q.solved).length;
  }

  const totalCohortScore = Math.max(existing?.lifetimeScore || 0, activeCohortScore);
  const totalCohortProblemsSolved = Math.max(
    existing?.lifetimeProblems || 0,
    activeCohortProblems
  );

  return {
    username: user.email || String(userId),
    totalCohortsCompleted,
    totalCohortProblemsSolved,
    problemsSolved: totalCohortProblemsSolved,
    totalCohortScore,
    lifetimeScore: totalCohortScore,
    lifetimeProblems: totalCohortProblemsSolved,
    // The practice arena has no contests any more; the field stays at 0 for the profiles that carry it
    totalPracticeArenaContests: 0,
    score: calculateScopeCodestatsScore({ totalCohortScore }),
  };
}

module.exports = { fetchProfile, calculateScopeCodestatsScore };
