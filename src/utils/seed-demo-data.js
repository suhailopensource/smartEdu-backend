/**
 * Demo dataset: 50 students, 15 courses, moderate diversity, realistic enrollments.
 *
 * Usage:
 *   node src/utils/seed-demo-data.js
 *   node src/utils/seed-demo-data.js --force   # remove previous demo seed (same tag) and re-insert
 *
 * Requires an admin account (run `npm run seed` first for admin@smartedu.com).
 */

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import 'dotenv/config';
import connectDB from '../config/database.js';
import Admin from '../models/admin.model.js';
import User from '../models/user.model.js';
import Course from '../models/course.model.js';

const DEMO_TAG = 'demo-v1';
const STUDENT_PASSWORD = 'Student@123';
const NUM_STUDENTS = 50;

/** Fixed order — student index i uses DOMAINS[i % DOMAINS.length] for spread (not huge variety, but clear buckets). */
const DOMAINS = ['Web Development', 'Data Science', 'Cloud & DevOps', 'Cybersecurity'];
const COLLEGES = [
  'State Institute of Tech',
  'National College of Engineering',
  'Regional Engineering College',
  'City Institute of Science',
];
const BRANCHES = ['CSE', 'IT', 'ECE', 'EEE'];
const CITIES = ['Bengaluru', 'Chennai', 'Hyderabad', 'Pune', 'Mumbai', 'Delhi', 'Kochi', 'Kolkata'];
const FIRST = ['Aarav', 'Vihaan', 'Aditya', 'Ananya', 'Diya', 'Ishaan', 'Kavya', 'Neha', 'Rahul', 'Sneha', 'Vikram', 'Meera', 'Arjun', 'Priya', 'Rohan', 'Sana', 'Karan', 'Pooja', 'Nikhil', 'Divya', 'Yash', 'Tanvi', 'Manish', 'Shruti', 'Harsh', 'Ira', 'Dev', 'Anika', 'Sameer', 'Riya'];
const LAST = ['Sharma', 'Verma', 'Patel', 'Nair', 'Reddy', 'Singh', 'Kapoor', 'Menon', 'Iyer', 'Das', 'Ghosh', 'Bose', 'Joshi', 'Kulkarni', 'Rao', 'Mehta', 'Choudhury', 'Banerjee', 'Pillai', 'Shah'];

const DOB = new Date('2002-06-15');

function buildDemoStudents(count) {
  const out = [];
  for (let i = 1; i <= count; i++) {
    const email = `student${String(i).padStart(2, '0')}.demo@smartedu.com`;
    const domain = DOMAINS[(i - 1) % DOMAINS.length];
    const college = COLLEGES[(i - 1) % COLLEGES.length];
    const branch = BRANCHES[(i - 1) % BRANCHES.length];
    const yr = String(1 + ((i - 1) % 4));
    const sem = String(1 + ((i - 1) % 8));
    const name = `${FIRST[(i - 1) % FIRST.length]} ${LAST[(i * 3) % LAST.length]}`;
    out.push({
      name,
      email,
      domain,
      branch,
      college,
      yearOfStudy: yr,
      semester: sem,
      location: CITIES[(i - 1) % CITIES.length],
      phoneNumber: `98${String(10000000 + i).slice(-8)}`,
    });
  }
  return out;
}

const DEMO_STUDENTS = buildDemoStudents(NUM_STUDENTS);

const DEMO_COURSES = [
  {
    title: 'Modern React & TypeScript',
    description: 'Component design, hooks, and production patterns for web apps teams ship to users daily.',
    domain: 'Web Development',
    courseUrl: 'https://example.com/courses/react-typescript',
    level: 'intermediate',
    typicalWeeks: 6,
    spotlightNote: 'Featured because teams consistently ship UIs faster after this track.',
    outcomes: ['Design reusable component APIs', 'Type-safe state and data fetching', 'Deploy with confidence'],
  },
  {
    title: 'Node.js APIs & Express',
    description: 'REST design, validation, auth basics, and structuring services that stay maintainable.',
    domain: 'Web Development',
    courseUrl: 'https://example.com/courses/node-express',
    level: 'intermediate',
    typicalWeeks: 5,
    spotlightNote: 'Pairs with the React course for full-stack clarity.',
    outcomes: ['Model routes and middleware cleanly', 'Handle errors predictably', 'Integrate JWT-style auth concepts'],
  },
  {
    title: 'Python for Data Analysis',
    description: 'NumPy, pandas, and visualization so you can turn spreadsheets into decisions.',
    domain: 'Data Science',
    courseUrl: 'https://example.com/courses/python-data',
    level: 'beginner',
    typicalWeeks: 4,
    spotlightNote: 'Most beginners here finish a portfolio notebook in under a month.',
    outcomes: ['Clean and reshape messy data', 'Plot trends stakeholders understand', 'Document reproducible steps'],
  },
  {
    title: 'Machine Learning Foundations',
    description: 'Supervised learning, evaluation metrics, and when *not* to use fancy models.',
    domain: 'Data Science',
    courseUrl: 'https://example.com/courses/ml-foundations',
    level: 'advanced',
    typicalWeeks: 8,
    spotlightNote: 'Completion rates stay high when students finish Python for Data Analysis first.',
    outcomes: ['Choose models for the problem', 'Avoid leakage in validation', 'Interpret metrics honestly'],
  },
  {
    title: 'Docker & Kubernetes Essentials',
    description: 'Containers, manifests, and rolling out services without losing sleep.',
    domain: 'Cloud & DevOps',
    courseUrl: 'https://example.com/courses/docker-k8s',
    level: 'intermediate',
    typicalWeeks: 6,
    spotlightNote: 'Top pick for Cloud students moving from scripts to clusters.',
    outcomes: ['Write Dockerfiles others can reuse', 'Read Kubernetes workloads', 'Debug failing pods systematically'],
  },
  {
    title: 'AWS Core Services Lab',
    description: 'IAM, VPC, EC2, S3, and billing guardrails — the real cloud interview topics.',
    domain: 'Cloud & DevOps',
    courseUrl: 'https://example.com/courses/aws-core',
    level: 'beginner',
    typicalWeeks: 5,
    spotlightNote: 'High completion: short weekly labs with clear exit criteria.',
    outcomes: ['Navigate IAM without over-permissioning', 'Network basics for simple apps', 'Estimate monthly cost surprises'],
  },
  {
    title: 'Security Engineering Basics',
    description: 'Threat modeling, OWASP Top 10, and secure coding habits for developers.',
    domain: 'Cybersecurity',
    courseUrl: 'https://example.com/courses/sec-basics',
    level: 'beginner',
    typicalWeeks: 4,
    spotlightNote: 'Recommended after one programming course so examples land.',
    outcomes: ['Prioritize fixes using risk', 'Spot common injection flaws', 'Bake reviews into PRs'],
  },
  {
    title: 'Ethical Hacking Workshop',
    description: 'Hands-on labs in a safe environment: recon, scanning, and responsible disclosure.',
    domain: 'Cybersecurity',
    courseUrl: 'https://example.com/courses/ethical-hacking',
    level: 'advanced',
    typicalWeeks: 7,
    spotlightNote: 'Smaller cohort — ranked by depth, not mass completions.',
    outcomes: ['Scope tests legally and clearly', 'Document findings for fixes', 'Communicate risk to non-experts'],
  },
  {
    title: 'UI/UX Fundamentals',
    description: 'User research, wireframes, and accessible interfaces — not just pretty screens.',
    domain: 'Web Development',
    courseUrl: 'https://example.com/courses/ui-ux',
    level: 'beginner',
    typicalWeeks: 3,
    spotlightNote: 'Great add-on for frontend devs explaining design choices to PMs.',
    outcomes: ['Run lightweight user tests', 'Build accessible forms', 'Hand off specs devs can build'],
  },
  {
    title: 'SQL & Databases',
    description: 'Relational modeling, joins, indexes, and why your query suddenly got slow.',
    domain: 'Data Science',
    courseUrl: 'https://example.com/courses/sql-db',
    level: 'beginner',
    typicalWeeks: 4,
    spotlightNote: 'Foundation for analytics and backend tracks.',
    outcomes: ['Normalize without over-engineering', 'Write joins that scale', 'Explain explain plans'],
  },
  {
    title: 'Git & Collaborative Development',
    description: 'Branching, reviews, and release discipline for teams that actually ship.',
    domain: 'Web Development',
    courseUrl: 'https://example.com/courses/git-collab',
    level: 'beginner',
    typicalWeeks: 2,
    spotlightNote: 'Fast win — boosts completion on every other technical course.',
    outcomes: ['Use branches without merge trauma', 'Review PRs constructively', 'Recover from bad merges'],
  },
  {
    title: 'Statistics for Engineers',
    description: 'Probability, distributions, and hypothesis tests without the hand-wavy math.',
    domain: 'Data Science',
    courseUrl: 'https://example.com/courses/stats-eng',
    level: 'intermediate',
    typicalWeeks: 5,
    spotlightNote: 'Supports ML Foundations — same notation and pacing.',
    outcomes: ['Pick the right test for the data', 'Interpret p-values carefully', 'Visualize uncertainty'],
  },
  {
    title: 'Observability & SRE Practices',
    description: 'Metrics, logs, traces, and incident response that reduce repeat outages.',
    domain: 'Cloud & DevOps',
    courseUrl: 'https://example.com/courses/sre-observability',
    level: 'advanced',
    typicalWeeks: 6,
    spotlightNote: 'For students who finished Docker/Kubernetes or AWS Core.',
    outcomes: ['Define SLOs teams agree on', 'Build dashboards that answer questions', 'Run blameless postmortems'],
  },
  {
    title: 'API Design & GraphQL',
    description: 'Schema design, resolvers, and versioning APIs that mobile and web clients can share.',
    domain: 'Web Development',
    courseUrl: 'https://example.com/courses/api-graphql',
    level: 'intermediate',
    typicalWeeks: 4,
    spotlightNote: 'Complements REST and React tracks without repeating basics.',
    outcomes: ['Model graphs for real products', 'N+1 awareness and fixes', 'Ship schema changes safely'],
  },
  {
    title: 'Deep Learning Introduction',
    description: 'Neural nets, training loops, and when deep models beat classical ML — at a practical pace.',
    domain: 'Data Science',
    courseUrl: 'https://example.com/courses/deep-learning-intro',
    level: 'intermediate',
    typicalWeeks: 6,
    spotlightNote: 'Best after Python + stats; keeps math tied to notebooks you can run.',
    outcomes: ['Build a simple classifier end-to-end', 'Tune without guessing', 'Know when to stop adding layers'],
  },
];

/** Deterministic unique indices (linear congruential stepping). */
function pickIndices(nTotal, want, seed) {
  if (want <= 0 || nTotal <= 0) return [];
  const set = new Set();
  let s = seed % 9973;
  while (set.size < want && set.size < nTotal) {
    s = (s * 1103515245 + 12345) % 2147483647;
    set.add(s % nTotal);
  }
  return [...set];
}

/**
 * Builds enrollments per course: mix of domain-aligned students + others, varied statuses.
 * @param {Array<{ _id: mongoose.Types.ObjectId, domain: string }>} usersMeta — same order as DEMO_STUDENTS
 */
function buildEnrollmentPlans(usersMeta) {
  const statusCycle = ['verified', 'completed', 'completed', 'enrolled', 'enrolled', 'sent', 'requested'];
  const plans = [];

  for (let ci = 0; ci < DEMO_COURSES.length; ci++) {
    const courseDomain = DEMO_COURSES[ci].domain;
    const matchIdx = usersMeta.map((u, i) => (u.domain === courseDomain ? i : -1)).filter((i) => i >= 0);
    const otherIdx = usersMeta.map((u, i) => (u.domain !== courseDomain ? i : -1)).filter((i) => i >= 0);

    const size = 7 + (ci * 2) % 9;
    const wantMatch = Math.min(matchIdx.length, Math.ceil(size * 0.55));
    const wantOther = Math.min(otherIdx.length, size - wantMatch);

    const chosen = new Set();
    const addFrom = (arr, take, baseSeed) => {
      if (!take || !arr.length) return;
      const picks = pickIndices(arr.length, Math.min(take, arr.length), baseSeed + ci * 17);
      picks.forEach((p) => chosen.add(arr[p]));
    };

    addFrom(matchIdx, wantMatch, 100 + ci);
    addFrom(otherIdx, wantOther, 300 + ci);

    let guard = 0;
    while (chosen.size < size && guard < NUM_STUDENTS) {
      const fill = (guard + ci * 3) % NUM_STUDENTS;
      chosen.add(fill);
      guard++;
    }

    const list = [...chosen].slice(0, size).sort((a, b) => a - b);
    const enrollments = list.map((studentIndex, k) => {
      const status = statusCycle[(ci + k) % statusCycle.length];
      const source = status === 'requested' ? 'request' : 'admin';
      return {
        user: usersMeta[studentIndex]._id,
        status,
        source,
      };
    });

    plans.push(enrollments);
  }

  return plans;
}

async function seedDemoData() {
  const force = process.argv.includes('--force');

  try {
    await connectDB();

    const admin = await Admin.findOne({ email: 'admin@smartedu.com' });
    if (!admin) {
      console.error('No admin found. Run `npm run seed` first to create admin@smartedu.com.');
      process.exit(1);
    }

    if (force) {
      const delCourses = await Course.deleteMany({ seedKey: DEMO_TAG });
      const delUsers = await User.deleteMany({ email: { $regex: /\.demo@smartedu\.com$/ } });
      console.log(`Removed ${delCourses.deletedCount} demo courses, ${delUsers.deletedCount} demo users (--force).`);
    } else {
      const existing = await Course.countDocuments({ seedKey: DEMO_TAG });
      if (existing > 0) {
        console.log('Demo data already present (seedKey match). Use --force to replace.');
        await mongoose.disconnect();
        return;
      }
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(STUDENT_PASSWORD, salt);

    const usersMeta = [];
    for (const s of DEMO_STUDENTS) {
      let user = await User.findOne({ email: s.email });
      if (!user) {
        user = await User.create({
          ...s,
          password: hashedPassword,
          dob: DOB,
        });
      }
      usersMeta.push({ _id: user._id, domain: s.domain });
    }
    console.log(`Ensured ${usersMeta.length} demo students (created missing ones).`);

    const plans = buildEnrollmentPlans(usersMeta);

    for (let i = 0; i < DEMO_COURSES.length; i++) {
      const spec = DEMO_COURSES[i];
      const enrollments = plans[i] || [];

      await Course.create({
        ...spec,
        seedKey: DEMO_TAG,
        sharedBy: admin._id,
        enrollments,
      });
      console.log(`Created course: ${spec.title} (${enrollments.length} enrollments)`);
    }

    console.log('\nDone. Demo login (any seeded student):');
    console.log(`  Email:    student01.demo@smartedu.com … student50.demo@smartedu.com`);
    console.log(`  Password: ${STUDENT_PASSWORD}`);
    console.log('\n50 students × 4 domains (rotating), 15 courses, mixed enrollments.');
  } catch (err) {
    console.error('Demo seed failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('Database connection closed.');
  }
}

seedDemoData();
