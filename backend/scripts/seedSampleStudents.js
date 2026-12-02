/**
 * Seed 10 realistic sample students into the database.
 *
 * Run from the backend/ folder:
 *   node scripts/seedSampleStudents.js
 *   node scripts/seedSampleStudents.js --dry-run   (shows what would be inserted, writes nothing)
 *
 * Each student gets:
 *   • A User document with full profile (name, roll number, gender, email, username, department,
 *     section, graduating year, mobile, education, skills, interests, about, LinkedIn, ranking info)
 *   • Profile documents for leetcode, codeforces, codechef and scopecodestats
 *   • A ScoreHistory entry for today's totals
 *
 * The script skips any student whose email or roll number already exists so it is safe to run twice.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Profile = require('../models/Profile');
const ScoreHistory = require('../models/ScoreHistory');

const DRY = process.argv.includes('--dry-run');

// ── Sample data ───────────────────────────────────────────────────────────────

const STUDENTS = [
  {
    name: 'Arjun Krishnaswamy',
    username: 'arjun.krishnaswamy',
    email: 'arjun.krishnaswamy@mlrit.ac.in',
    rollNumber: '21Q61A0501',
    gender: 'Male',
    department: 'CSE',
    section: 'A',
    graduatingYear: 2025,
    mobileNumber: '9876543210',
    about: 'Competitive programmer who enjoys graph problems and system design. Looking to join a top product company.',
    linkedinUrl: 'https://linkedin.com/in/arjun-krishnaswamy',
    interests: ['Competitive Programming', 'System Design', 'Open Source'],
    education: [
      { level: 'School', name: 'Kendriya Vidyalaya No. 1', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 91.4, stream: '' },
      { level: 'Intermediate', name: 'Narayana Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 96.2, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 8.9, stream: 'CSE' },
    ],
    skills: [
      { name: 'Languages', skills: ['C++', 'Java', 'Python', 'Go'] },
      { name: 'Technologies', skills: ['Spring Boot', 'Kafka', 'Redis', 'PostgreSQL'] },
    ],
    platforms: {
      leetcode: { username: 'arjun_kris', score: 2340, problemsSolved: 487, easyProblemsSolved: 180, mediumProblemsSolved: 243, hardProblemsSolved: 64, rating: 1872, contestsParticipated: 38 },
      codeforces: { username: 'arjun_kris', score: 1850, rating: 1706, maxRating: 1735, rank: 'Expert', contestsParticipated: 52 },
      codechef: { username: 'arjun_kris', score: 1620, rating: 1823, maxRating: 1823, rank: '4-star', contestsParticipated: 29 },
    },
    rankingInfo: { overallRank: 3, departmentRank: 2, percentile: 97.6 },
  },
  {
    name: 'Priya Venkataraman',
    username: 'priya.venkataraman',
    email: 'priya.venkataraman@mlrit.ac.in',
    rollNumber: '21Q61A0502',
    gender: 'Female',
    department: 'CSE',
    section: 'A',
    graduatingYear: 2025,
    mobileNumber: '9876543211',
    about: 'Full-stack developer with a love for clean UI and fast APIs. Active open-source contributor.',
    linkedinUrl: 'https://linkedin.com/in/priya-venkataraman',
    interests: ['Full Stack Development', 'UI/UX Design', 'Machine Learning'],
    education: [
      { level: 'School', name: 'Bhashyam High School', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 94.0, stream: '' },
      { level: 'Intermediate', name: 'Sri Chaitanya Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 97.8, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 9.2, stream: 'CSE' },
    ],
    skills: [
      { name: 'Languages', skills: ['JavaScript', 'TypeScript', 'Python'] },
      { name: 'Technologies', skills: ['React', 'Node.js', 'MongoDB', 'Docker'] },
    ],
    platforms: {
      leetcode: { username: 'priya_vr', score: 2100, problemsSolved: 412, easyProblemsSolved: 170, mediumProblemsSolved: 198, hardProblemsSolved: 44, rating: 1793, contestsParticipated: 31 },
      codeforces: { username: 'priya_vr', score: 1540, rating: 1572, maxRating: 1600, rank: 'Expert', contestsParticipated: 41 },
      codechef: { username: 'priya_vr', score: 1480, rating: 1680, maxRating: 1680, rank: '4-star', contestsParticipated: 22 },
    },
    rankingInfo: { overallRank: 7, departmentRank: 1, percentile: 95.1 },
  },
  {
    name: 'Rahul Subramaniam',
    username: 'rahul.subramaniam',
    email: 'rahul.subramaniam@mlrit.ac.in',
    rollNumber: '21Q61A0503',
    gender: 'Male',
    department: 'IT',
    section: 'B',
    graduatingYear: 2025,
    mobileNumber: '9876543212',
    about: 'Backend engineer interested in distributed systems and cloud-native architecture.',
    linkedinUrl: 'https://linkedin.com/in/rahul-subramaniam',
    interests: ['Cloud Computing', 'DevOps', 'Backend Development'],
    education: [
      { level: 'School', name: 'DPS Hyderabad', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 88.6, stream: '' },
      { level: 'Intermediate', name: 'Vignan Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 93.4, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 8.5, stream: 'IT' },
    ],
    skills: [
      { name: 'Languages', skills: ['Java', 'Python', 'Go', 'Shell'] },
      { name: 'Technologies', skills: ['AWS', 'Kubernetes', 'Terraform', 'Postgres'] },
    ],
    platforms: {
      leetcode: { username: 'rahul_sub', score: 1780, problemsSolved: 341, easyProblemsSolved: 148, mediumProblemsSolved: 162, hardProblemsSolved: 31, rating: 1654, contestsParticipated: 24 },
      codeforces: { username: 'rahul_sub', score: 1320, rating: 1459, maxRating: 1491, rank: 'Specialist', contestsParticipated: 33 },
      codechef: { username: 'rahul_sub', score: 1200, rating: 1540, maxRating: 1540, rank: '3-star', contestsParticipated: 18 },
    },
    rankingInfo: { overallRank: 14, departmentRank: 3, percentile: 90.3 },
  },
  {
    name: 'Sneha Iyer',
    username: 'sneha.iyer',
    email: 'sneha.iyer@mlrit.ac.in',
    rollNumber: '21Q61A0504',
    gender: 'Female',
    department: 'CSE',
    section: 'C',
    graduatingYear: 2025,
    mobileNumber: '9876543213',
    about: 'ML enthusiast with hands-on experience in NLP and computer vision projects.',
    linkedinUrl: 'https://linkedin.com/in/sneha-iyer-ml',
    interests: ['Machine Learning', 'NLP', 'Computer Vision', 'Research'],
    education: [
      { level: 'School', name: 'Johnson Grammar School', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 92.8, stream: '' },
      { level: 'Intermediate', name: 'Sri Chaitanya Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 95.0, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 9.0, stream: 'CSE' },
    ],
    skills: [
      { name: 'Languages', skills: ['Python', 'R', 'SQL'] },
      { name: 'Technologies', skills: ['TensorFlow', 'PyTorch', 'Scikit-learn', 'HuggingFace'] },
    ],
    platforms: {
      leetcode: { username: 'sneha_iyer', score: 1950, problemsSolved: 378, easyProblemsSolved: 162, mediumProblemsSolved: 185, hardProblemsSolved: 31, rating: 1721, contestsParticipated: 28 },
      codeforces: { username: 'sneha_iyer', score: 1180, rating: 1388, maxRating: 1420, rank: 'Specialist', contestsParticipated: 27 },
      codechef: { username: 'sneha_iyer', score: 1340, rating: 1620, maxRating: 1620, rank: '3-star', contestsParticipated: 16 },
    },
    rankingInfo: { overallRank: 10, departmentRank: 3, percentile: 93.4 },
  },
  {
    name: 'Kiran Babu Reddy',
    username: 'kiran.reddy',
    email: 'kiran.reddy@mlrit.ac.in',
    rollNumber: '21Q61A0505',
    gender: 'Male',
    department: 'ECE',
    section: 'A',
    graduatingYear: 2025,
    mobileNumber: '9876543214',
    about: 'Embedded systems and IoT developer with a strong foundation in C and hardware interfacing.',
    linkedinUrl: 'https://linkedin.com/in/kiran-babu-reddy',
    interests: ['Embedded Systems', 'IoT', 'VLSI', 'Robotics'],
    education: [
      { level: 'School', name: 'Silver Oaks High School', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 85.2, stream: '' },
      { level: 'Intermediate', name: 'Narayana Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 90.6, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 8.1, stream: 'ECE' },
    ],
    skills: [
      { name: 'Languages', skills: ['C', 'C++', 'Python', 'VHDL'] },
      { name: 'Technologies', skills: ['Arduino', 'Raspberry Pi', 'FreeRTOS', 'MATLAB'] },
    ],
    platforms: {
      leetcode: { username: 'kiran_brd', score: 1120, problemsSolved: 214, easyProblemsSolved: 110, mediumProblemsSolved: 92, hardProblemsSolved: 12, rating: 1430, contestsParticipated: 14 },
      codeforces: { username: 'kiran_brd', score: 820, rating: 1298, maxRating: 1310, rank: 'Specialist', contestsParticipated: 19 },
      codechef: { username: 'kiran_brd', score: 950, rating: 1420, maxRating: 1420, rank: '3-star', contestsParticipated: 11 },
    },
    rankingInfo: { overallRank: 28, departmentRank: 4, percentile: 81.4 },
  },
  {
    name: 'Divya Nair',
    username: 'divya.nair',
    email: 'divya.nair@mlrit.ac.in',
    rollNumber: '21Q61A0506',
    gender: 'Female',
    department: 'CSM',
    section: 'B',
    graduatingYear: 2025,
    mobileNumber: '9876543215',
    about: 'Data analyst and dashboard builder. Passionate about turning raw data into actionable insights.',
    linkedinUrl: 'https://linkedin.com/in/divya-nair-data',
    interests: ['Data Analytics', 'Business Intelligence', 'Data Visualisation'],
    education: [
      { level: 'School', name: 'Meridian High School', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 90.0, stream: '' },
      { level: 'Intermediate', name: 'Vignan Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 92.2, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 8.7, stream: 'CSM' },
    ],
    skills: [
      { name: 'Languages', skills: ['Python', 'SQL', 'R'] },
      { name: 'Technologies', skills: ['Power BI', 'Tableau', 'Pandas', 'Spark'] },
    ],
    platforms: {
      leetcode: { username: 'divya_nair', score: 1430, problemsSolved: 276, easyProblemsSolved: 128, mediumProblemsSolved: 128, hardProblemsSolved: 20, rating: 1548, contestsParticipated: 19 },
      codeforces: { username: 'divya_nair', score: 980, rating: 1352, maxRating: 1380, rank: 'Specialist', contestsParticipated: 22 },
      codechef: { username: 'divya_nair', score: 1080, rating: 1510, maxRating: 1510, rank: '3-star', contestsParticipated: 14 },
    },
    rankingInfo: { overallRank: 19, departmentRank: 2, percentile: 87.0 },
  },
  {
    name: 'Mohammed Farhan',
    username: 'farhan.shaikh',
    email: 'farhan.shaikh@mlrit.ac.in',
    rollNumber: '21Q61A0507',
    gender: 'Male',
    department: 'CSD',
    section: 'D',
    graduatingYear: 2025,
    mobileNumber: '9876543216',
    about: 'App developer focused on cross-platform mobile apps and real-time features.',
    linkedinUrl: 'https://linkedin.com/in/farhan-shaikh-dev',
    interests: ['Mobile Development', 'React Native', 'Firebase', 'WebRTC'],
    education: [
      { level: 'School', name: 'Al-Falah School', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 87.6, stream: '' },
      { level: 'Intermediate', name: 'Sri Chaitanya Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 91.0, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 8.3, stream: 'CSD' },
    ],
    skills: [
      { name: 'Languages', skills: ['JavaScript', 'TypeScript', 'Dart'] },
      { name: 'Technologies', skills: ['React Native', 'Flutter', 'Firebase', 'GraphQL'] },
    ],
    platforms: {
      leetcode: { username: 'farhan_sk', score: 1310, problemsSolved: 248, easyProblemsSolved: 118, mediumProblemsSolved: 115, hardProblemsSolved: 15, rating: 1510, contestsParticipated: 17 },
      codeforces: { username: 'farhan_sk', score: 740, rating: 1241, maxRating: 1260, rank: 'Specialist', contestsParticipated: 15 },
      codechef: { username: 'farhan_sk', score: 920, rating: 1385, maxRating: 1385, rank: '3-star', contestsParticipated: 10 },
    },
    rankingInfo: { overallRank: 24, departmentRank: 5, percentile: 84.1 },
  },
  {
    name: 'Ananya Sharma',
    username: 'ananya.sharma',
    email: 'ananya.sharma@mlrit.ac.in',
    rollNumber: '21Q61A0508',
    gender: 'Female',
    department: 'CSIT',
    section: 'E',
    graduatingYear: 2025,
    mobileNumber: '9876543217',
    about: 'Security researcher interested in ethical hacking and application hardening.',
    linkedinUrl: 'https://linkedin.com/in/ananya-sharma-sec',
    interests: ['Cybersecurity', 'Penetration Testing', 'CTF', 'Network Security'],
    education: [
      { level: 'School', name: 'Oakridge International School', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 93.6, stream: '' },
      { level: 'Intermediate', name: 'Narayana Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 94.4, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 8.8, stream: 'CSIT' },
    ],
    skills: [
      { name: 'Languages', skills: ['Python', 'Bash', 'C'] },
      { name: 'Technologies', skills: ['Burp Suite', 'Wireshark', 'Metasploit', 'Linux'] },
    ],
    platforms: {
      leetcode: { username: 'ananya_sh', score: 1640, problemsSolved: 310, easyProblemsSolved: 140, mediumProblemsSolved: 148, hardProblemsSolved: 22, rating: 1601, contestsParticipated: 21 },
      codeforces: { username: 'ananya_sh', score: 1120, rating: 1402, maxRating: 1430, rank: 'Specialist', contestsParticipated: 24 },
      codechef: { username: 'ananya_sh', score: 1150, rating: 1545, maxRating: 1545, rank: '3-star', contestsParticipated: 16 },
    },
    rankingInfo: { overallRank: 16, departmentRank: 1, percentile: 89.4 },
  },
  {
    name: 'Suresh Patel',
    username: 'suresh.patel',
    email: 'suresh.patel@mlrit.ac.in',
    rollNumber: '21Q61A0509',
    gender: 'Male',
    department: 'MECH',
    section: 'F',
    graduatingYear: 2025,
    mobileNumber: '9876543218',
    about: 'Mechanical engineer who crossed into programming. Interested in simulation software and CAD automation.',
    linkedinUrl: 'https://linkedin.com/in/suresh-patel-mech',
    interests: ['CAD Automation', 'Simulation', 'Python Scripting', 'FEA'],
    education: [
      { level: 'School', name: 'Gitanjali School', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 83.4, stream: '' },
      { level: 'Intermediate', name: 'Vignan Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 88.8, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 7.9, stream: 'MECH' },
    ],
    skills: [
      { name: 'Languages', skills: ['Python', 'MATLAB'] },
      { name: 'Technologies', skills: ['SolidWorks', 'ANSYS', 'AutoCAD', 'OpenFOAM'] },
    ],
    platforms: {
      leetcode: { username: 'suresh_pat', score: 680, problemsSolved: 132, easyProblemsSolved: 82, mediumProblemsSolved: 44, hardProblemsSolved: 6, rating: 1298, contestsParticipated: 8 },
      codeforces: { username: 'suresh_pat', score: 420, rating: 1104, maxRating: 1120, rank: 'Pupil', contestsParticipated: 10 },
      codechef: { username: 'suresh_pat', score: 580, rating: 1230, maxRating: 1230, rank: '2-star', contestsParticipated: 6 },
    },
    rankingInfo: { overallRank: 52, departmentRank: 7, percentile: 65.1 },
  },
  {
    name: 'Lakshmi Prasanna',
    username: 'lakshmi.prasanna',
    email: 'lakshmi.prasanna@mlrit.ac.in',
    rollNumber: '21Q61A0510',
    gender: 'Female',
    department: 'IT',
    section: 'G',
    graduatingYear: 2025,
    mobileNumber: '9876543219',
    about: 'Web developer and open-source contributor. Currently learning about WebAssembly and edge computing.',
    linkedinUrl: 'https://linkedin.com/in/lakshmi-prasanna-it',
    interests: ['Web Development', 'Open Source', 'WebAssembly', 'Edge Computing'],
    education: [
      { level: 'School', name: 'The Hyderabad Public School', startDate: '2015-06', endDate: '2019-04', scoreType: 'Percentage', score: 91.0, stream: '' },
      { level: 'Intermediate', name: 'Sri Chaitanya Junior College', startDate: '2019-06', endDate: '2021-04', scoreType: 'Percentage', score: 94.8, stream: 'MPC' },
      { level: 'Engineering', name: 'MLRIT', startDate: '2021-08', endDate: '2025-05', scoreType: 'CGPA', score: 8.6, stream: 'IT' },
    ],
    skills: [
      { name: 'Languages', skills: ['JavaScript', 'TypeScript', 'Rust', 'HTML', 'CSS'] },
      { name: 'Technologies', skills: ['Next.js', 'Tailwind CSS', 'Supabase', 'Cloudflare Workers'] },
    ],
    platforms: {
      leetcode: { username: 'lakshmi_pr', score: 1560, problemsSolved: 299, easyProblemsSolved: 134, mediumProblemsSolved: 142, hardProblemsSolved: 23, rating: 1584, contestsParticipated: 20 },
      codeforces: { username: 'lakshmi_pr', score: 1050, rating: 1368, maxRating: 1395, rank: 'Specialist', contestsParticipated: 21 },
      codechef: { username: 'lakshmi_pr', score: 1100, rating: 1520, maxRating: 1520, rank: '3-star', contestsParticipated: 13 },
    },
    rankingInfo: { overallRank: 21, departmentRank: 4, percentile: 85.9 },
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function totalScore(platforms) {
  return Object.values(platforms).reduce((sum, p) => sum + (p.score || 0), 0);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set in .env');
    process.exit(1);
  }
  if (!DRY) await mongoose.connect(process.env.MONGODB_URI);

  let inserted = 0;
  let skipped = 0;

  for (const student of STUDENTS) {
    const { platforms, rankingInfo, ...userFields } = student;

    if (!DRY) {
      const existing = await User.findOne({ $or: [{ email: userFields.email }, { rollNumber: userFields.rollNumber }] });
      if (existing) {
        console.log(`  skip  ${userFields.email} (already exists)`);
        skipped++;
        continue;
      }
    }

    if (DRY) {
      console.log(`  would insert  ${userFields.name} <${userFields.email}>`);
      const total = totalScore(platforms);
      console.log(`    platforms: ${Object.keys(platforms).join(', ')}  |  total score: ${total}`);
      continue;
    }

    const user = await User.create({
      ...userFields,
      userType: 'user',
      newUser: false,
      profileCompleted: true,
      signupIntent: 'student',
      rankingInfo: {
        ...rankingInfo,
        lastRankUpdate: new Date(),
        rankChange: 0,
        departmentRankChange: 0,
        totalUsers: 100,
        departmentUsers: 20,
      },
      lastActive: new Date(),
    });

    // Platform profiles (leetcode, codeforces, codechef)
    const platformDocs = Object.entries(platforms).map(([platform, stats]) => ({
      userId: user._id,
      platform,
      username: stats.username,
      score: stats.score || 0,
      problemsSolved: stats.problemsSolved || 0,
      easyProblemsSolved: stats.easyProblemsSolved || 0,
      mediumProblemsSolved: stats.mediumProblemsSolved || 0,
      hardProblemsSolved: stats.hardProblemsSolved || 0,
      rating: stats.rating || 0,
      maxRating: stats.maxRating || stats.rating || 0,
      rank: stats.rank || 'unrated',
      contestsParticipated: stats.contestsParticipated || 0,
      syncStatus: 'success',
      lastUpdated: new Date(),
    }));

    // scopecodestats (internal platform, no username needed → use roll number as placeholder)
    platformDocs.push({
      userId: user._id,
      platform: 'scopecodestats',
      username: user.rollNumber,
      score: 0,
      problemsSolved: 0,
      totalCohortScore: 0,
      lifetimeScore: 0,
      lifetimeProblems: 0,
      syncStatus: 'success',
      lastUpdated: new Date(),
    });

    await Profile.insertMany(platformDocs);

    // Score history entry for today
    const scores = {};
    Object.entries(platforms).forEach(([platform, stats]) => { scores[platform] = stats.score || 0; });
    scores.scopecodestats = 0;

    await ScoreHistory.create({
      userId: user._id,
      dateKey: today(),
      department: user.department,
      totalScore: totalScore(platforms),
      scores,
    });

    console.log(`  created  ${user.name} <${user.email}>`);
    inserted++;
  }

  if (!DRY) {
    console.log(`\nDone. Inserted ${inserted}, skipped ${skipped} (already existed).`);
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
