import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import 'dotenv/config';
import connectDB from '../config/database.js';
import Admin from '../models/admin.model.js';
import User from '../models/user.model.js';
import Course from '../models/course.model.js';
import Assignment from '../models/assignment.model.js';
import Event from '../models/event.model.js';
import Subscription from '../models/subscription.model.js';
import MlRunMetadata from '../models/mlRunMetadata.model.js';
import Template from '../models/template.model.js';
import College from '../models/college.model.js';
import Branch from '../models/branch.model.js';
import DomainModel from '../models/domain.model.js';
import Semester from '../models/semester.model.js';
import YearOfStudy from '../models/yearOfStudy.model.js';

const ADMIN = {
    email: 'admin@smartedu.com',
    password: 'admin@1234',
    name: 'Administrator',
};

const USER_PASSWORD = 'password@123';

/**
 * IT Department batch (2022–2026) — names and emails from the official student list PDF.
 * Register numbers are kept in comments on each row for traceability.
 *
 * Dummy but consistent fields (explainable):
 * - college: single placeholder institution for the cohort
 * - yearOfStudy / semester: final-year spread (year 4, semesters 6–8) so the app still has variety
 * - location: Indian cities, rotated
 * - phoneNumber: synthetic 10-digit numbers (9000000001…) — not wired to the sheet’s phones
 * - dob: 2004–2006 staggered — typical age for this cohort
 *
 * PDF quirks normalized:
 * - Roll 220018601048 → 220081601048 (typo in source)
 * - Student 035: name line incomplete in PDF; email jabirthariq@gmail.com → display name "Ismail Jabir"
 * - Mohamed Akram: email mohamedakr265@gmail.com (PDF line break artifact removed)
 */
const IT_COLLEGE = 'Crescent Institute of Science and Technology';

// 8 domains — spread across students so k-means / recommendations still have per-cluster mass.
const DOMAINS = [
    'Computer Science',
    'Data Science',
    'Artificial Intelligence',
    'Web Development',
    'Mobile Development',
    'Cybersecurity',
    'Design',
    'DevOps',
];

const LOCATIONS = ['Chennai', 'Mumbai', 'Bangalore', 'Hyderabad', 'Pune', 'Delhi', 'Vellore', 'Coimbatore', 'Madurai', 'Trichy'];

function pick(arr, i) {
    return arr[i % arr.length];
}

/** @type {{ name: string; email: string; register: string }[]} */
const IT_BATCH_STUDENTS = [
    { name: 'Aamina Fathima', email: 'aaminaalhira2@gmail.com', register: '220081601001' },
    { name: 'Abdur Raoof AR', email: 'abdurraoofar@gmail.com', register: '220081601002' },
    { name: 'V. Abirama Varshini', email: 'abivarshh@gmail.com', register: '220081601003' },
    { name: 'Abirami M', email: 'cutieabi69@gmail.com', register: '220081601004' },
    { name: 'Afshan Zehera', email: 'afshanzehera2512@gmail.com', register: '220081601005' },
    { name: 'Sac Ahamed Abdeen', email: 'abdeenahamed0@gmail.com', register: '220081601006' },
    { name: 'S. Anish Kumar', email: '220081601007@crescent.education', register: '220081601007' },
    { name: 'Ashwin N', email: 'ashwinnk2312@gmail.com', register: '220081601008' },
    { name: 'Ashwini S', email: 'sashwini21042004@gmail.com', register: '220081601009' },
    { name: 'S. Asin Fathima', email: 'asinf5877@gmail.com', register: '220081601010' },
    { name: 'Avanthika A', email: 'helloitsavanthika@gmail.com', register: '220081601011' },
    { name: 'Badhurudeen Sait M', email: 'www.ssshakil@gmail.com', register: '220081601012' },
    { name: 'Emamdeen S', email: 'emamdeen2004@gmail.com', register: '220081601013' },
    { name: 'Farhat Nausheen', email: 'farhat8124@gmail.com', register: '220081601014' },
    { name: 'S. Gautham Rishab', email: 'kumar.sureshr@gmail.com', register: '220081601015' },
    { name: 'S. Gowtham', email: 'gowthamselvam2579@gmail.com', register: '220081601016' },
    { name: 'Gunalini R', email: 'gunaliniraj@gmail.com', register: '220081601017' },
    { name: 'Harini G', email: 'harinig875@gmail.com', register: '220081601018' },
    { name: 'M. Harish Hasan', email: 'hasanzayn52@gmail.com', register: '220081601019' },
    { name: 'Hishaam Ahamed M', email: 'hishaamahamed04@gmail.com', register: '220081601020' },
    { name: 'Hishamudin Hussain', email: 'hishamudinhussain@gmail.com', register: '220081601021' },
    { name: 'M. Ismail Thoufeeq', email: 'ismailthoufeeq1@gmail.com', register: '220081601022' },
    { name: 'Izhaan Waseem M', email: '220081601023@crescent.education', register: '220081601023' },
    { name: 'A. Jani Arafath', email: 'ajaniarafath@gmail.com', register: '220081601024' },
    { name: 'Jerlin Sibiyal A', email: 'jerlinsibiyal34@gmail.com', register: '220081601025' },
    { name: 'Khalid Sultan', email: 'khalidsultan635@gmail.com', register: '220081601026' },
    { name: 'A. Logesh', email: 'logeshdark7@gmail.com', register: '220081601027' },
    { name: 'Manta Nasreen', email: 'nazreen.2914@gmail.com', register: '220081601028' },
    { name: 'S. Mohammed Abdul Azeez', email: 'mohammedazeez797@gmail.com', register: '220081601029' },
    { name: 'Mohamed Akram S', email: 'mohamedakr265@gmail.com', register: '220081601030' },
    { name: 'Mohamed Faiz', email: 'mohamedmohideen078@gmail.com', register: '220081601031' },
    { name: 'S. Mohamed Fazhululla', email: '220081601032@crescent.education', register: '220081601032' },
    { name: 'A. Mohamed Fazil', email: '220081601033@crescent.education', register: '220081601033' },
    { name: 'Mohamed Ismail Faizal M', email: 'mohamedismailfaizal@gmail.com', register: '220081601034' },
    { name: 'Ismail Jabir', email: 'jabirthariq@gmail.com', register: '220081601035' },
    { name: 'Mohamed Jaseen M', email: 'jaseen132219@gmail.com', register: '220081601036' },
    { name: 'Mohamed Jasim', email: 'jasimbro25@gmail.com', register: '220081601037' },
    { name: 'Mohamed Muhsin', email: 'momuhsinn@gmail.com', register: '220081601038' },
    { name: 'Mohamed Nafin A', email: 'mohamednafin88@gmail.com', register: '220081601039' },
    { name: 'Mohamed Nihal', email: 'nihalrajeeb10@gmail.com', register: '220081601040' },
    { name: 'R. Mohamed Ridhwan', email: 'ridhwankar@gmail.com', register: '220081601041' },
    { name: 'N. Mohamed Sathik', email: 'mdsathik108@gmail.com', register: '220081601042' },
    { name: 'Mohammad Haris Yousuf', email: 'harisyusuf2505@gmail.com', register: '220081601043' },
    { name: 'Mohammed Hizbullah MY', email: 'mohammedhizbullah124@gmail.com', register: '220081601044' },
    { name: 'Mohammed Imthiyas', email: 'iqbalimthiyas.tncs@gmail.com', register: '220081601045' },
    { name: 'Mohammed Omar Rahman', email: 'omarrahman05908@gmail.com', register: '220081601046' },
    { name: 'S. Mohammed Saifuddeen', email: 'mohd.saifuddeen28@gmail.com', register: '220081601047' },
    { name: 'Muhammad Hamthan', email: 'muhammadhamthan660@gmail.com', register: '220081601048' },
    { name: 'Muhammad H M', email: 'muhammadhktm18@gmail.com', register: '220081601049' },
    { name: 'Murshitha Parveen M', email: 'murshithaparveenm@gmail.com', register: '220081601050' },
    { name: 'Mushfiq Ahmad', email: 'mushfiq914@gmail.com', register: '220081601051' },
    { name: 'Nadeem Ismail', email: 'nadeemismail412@gmail.com', register: '220081601052' },
    { name: 'Niyajudeen N', email: 'niyajudeen47@gmail.com', register: '220081601053' },
    { name: 'M. T. Noorul Afreen', email: '220081601054@crescent.education', register: '220081601054' },
    { name: 'Premnath R', email: 'premy001594@gmail.com', register: '220081601055' },
    { name: 'Reema Sheiak', email: 'reemasheaik@gmail.com', register: '220081601056' },
    { name: 'Rilah Z', email: 'rilahzaheer@gmail.com', register: '220081601057' },
    { name: 'Rishika Rai', email: 'rishikarai.709@gmail.com', register: '220081601058' },
    { name: 'V. Sanjay', email: 'vasu.sanjay11@gmail.com', register: '220081601059' },
    { name: 'Shahul Hameed Assaf MM', email: 'assafsha003@gmail.com', register: '220081601060' },
    { name: 'J. R. Shrinivas', email: '220081601061@crescent.education', register: '220081601061' },
    { name: 'S. A. Siddique', email: 'shaiksiddique3006@gmail.com', register: '220081601062' },
    { name: 'P. J. Sumaiya Fazaria', email: 'pjfazaria@gmail.com', register: '220081601063' },
    { name: 'Swathi A', email: 'swathialagudevan@gmail.com', register: '220081601064' },
    { name: 'Swetha K', email: 'swethzz06@gmail.com', register: '220081601065' },
    { name: 'Syed Suhail Ahmed', email: 'suhailcollegemail@gmail.com', register: '220081601066' },
    { name: 'Tanzina Reshfiya T F', email: 'rehanaparveen598@gmail.com', register: '220081601067' },
    { name: 'Umar Farook Rizwan H', email: 'umarnawzir@gmail.com', register: '220081601068' },
    { name: 'Valai Mohammed Nabhan', email: '220081601069@crescent.education', register: '220081601069' },
];

const USERS = IT_BATCH_STUDENTS.map((row, i) => {
    const yearOfStudy = '4';
    const semester = String(6 + (i % 3));
    const dobYear = 2004 + (i % 3);
    const dobMonth = String(1 + (i % 12)).padStart(2, '0');
    const dobDay = String(1 + (i % 28)).padStart(2, '0');
    return {
        name: row.name,
        email: row.email.toLowerCase(),
        domain: pick(DOMAINS, i),
        branch: 'IT',
        college: IT_COLLEGE,
        yearOfStudy,
        semester,
        location: pick(LOCATIONS, i),
        phoneNumber: String(9000000001 + i),
        dob: `${dobYear}-${dobMonth}-${dobDay}`,
    };
});

// 24 courses across 8 domains (3 per domain). Each has a courseType (separates
// type cluster), a level (b/i/a), and `prereqs` referencing earlier course
// titles in this list — resolved to ObjectIds after Course.insertMany.
const COURSES = [
    // Computer Science — DSA & OS are foundations; System Design builds on both.
    { title: 'Data Structures & Algorithms in C++',  domain: 'Computer Science',        courseType: 'video',    level: 'beginner',     prereqs: [],                                                                              description: 'Master arrays, linked lists, trees, graphs, dynamic programming and classic interview problems.', courseUrl: 'https://www.coursera.org/learn/algorithms-part1' },
    { title: 'Operating Systems Fundamentals',       domain: 'Computer Science',        courseType: 'reading',  level: 'beginner',     prereqs: [],                                                                              description: 'Processes, threads, scheduling, memory management, and filesystems.',                                courseUrl: 'https://ocw.mit.edu/courses/6-828' },
    { title: 'System Design Primer',                 domain: 'Computer Science',        courseType: 'project',  level: 'intermediate', prereqs: ['Data Structures & Algorithms in C++', 'Operating Systems Fundamentals'],      description: 'Scalable systems, caching, sharding, queues, and real-world architecture patterns.',               courseUrl: 'https://github.com/donnemartin/system-design-primer' },

    // Data Science — Python + Stats lead into ML.
    { title: 'Python for Data Analysis',             domain: 'Data Science',            courseType: 'video',    level: 'beginner',     prereqs: [],                                                                              description: 'Hands-on Pandas, NumPy, EDA and data-wrangling patterns with realistic datasets.',                  courseUrl: 'https://wesmckinney.com/book/' },
    { title: 'Statistics for Data Science',          domain: 'Data Science',            courseType: 'reading',  level: 'beginner',     prereqs: [],                                                                              description: 'Probability, hypothesis testing, regression and Bayesian thinking for data scientists.',            courseUrl: 'https://www.khanacademy.org/math/statistics-probability' },
    { title: 'Machine Learning by Andrew Ng',        domain: 'Data Science',            courseType: 'mixed',    level: 'intermediate', prereqs: ['Python for Data Analysis', 'Statistics for Data Science'],                    description: 'The classic Coursera ML course — regression, classification, and neural networks from scratch.',   courseUrl: 'https://www.coursera.org/learn/machine-learning' },

    // AI — all build on classical ML.
    { title: 'Deep Learning Specialisation',         domain: 'Artificial Intelligence', courseType: 'video',    level: 'advanced',     prereqs: ['Machine Learning by Andrew Ng'],                                              description: 'CNNs, RNNs, transformers, and sequence models through five hands-on courses.',                     courseUrl: 'https://www.deeplearning.ai' },
    { title: 'LLMs and Prompt Engineering',          domain: 'Artificial Intelligence', courseType: 'workshop', level: 'advanced',     prereqs: ['Machine Learning by Andrew Ng'],                                              description: 'Practical techniques for working effectively with large language models and RAG.',                 courseUrl: 'https://www.deeplearning.ai/short-courses' },
    { title: 'Reinforcement Learning Foundations',   domain: 'Artificial Intelligence', courseType: 'project',  level: 'advanced',     prereqs: ['Machine Learning by Andrew Ng'],                                              description: 'Markov decision processes, Q-learning, and policy gradients with simulated environments.',          courseUrl: 'https://spinningup.openai.com' },

    // Web Dev — React leads into MERN; TS is a parallel intermediate track.
    { title: 'Modern React Patterns',                domain: 'Web Development',         courseType: 'video',    level: 'beginner',     prereqs: [],                                                                              description: 'Hooks, context, suspense, and performance tuning for production-grade React apps.',                 courseUrl: 'https://react.dev/learn' },
    { title: 'TypeScript for JavaScript Devs',       domain: 'Web Development',         courseType: 'reading',  level: 'intermediate', prereqs: ['Modern React Patterns'],                                                       description: 'Strong typing, generics, narrowing, and adopting TypeScript in an existing JS codebase.',           courseUrl: 'https://www.typescriptlang.org/docs' },
    { title: 'Full-Stack Web Development with MERN', domain: 'Web Development',         courseType: 'project',  level: 'intermediate', prereqs: ['Modern React Patterns'],                                                       description: 'Build and deploy real apps with MongoDB, Express, React, and Node end-to-end.',                    courseUrl: 'https://www.theodinproject.com' },

    // Mobile — Flutter & Kotlin are foundations; React Native builds on Modern React.
    { title: 'Flutter Essentials',                   domain: 'Mobile Development',      courseType: 'video',    level: 'beginner',     prereqs: [],                                                                              description: 'Build beautiful cross-platform native apps using Flutter and Dart.',                                 courseUrl: 'https://docs.flutter.dev' },
    { title: 'Android Kotlin Fundamentals',          domain: 'Mobile Development',      courseType: 'mixed',    level: 'beginner',     prereqs: [],                                                                              description: 'Modern Android development with Kotlin, Jetpack, and material design.',                              courseUrl: 'https://developer.android.com/courses' },
    { title: 'React Native for iOS and Android',     domain: 'Mobile Development',      courseType: 'project',  level: 'intermediate', prereqs: ['Modern React Patterns'],                                                       description: 'Cross-platform mobile development with React Native, covering navigation, state, and native modules.', courseUrl: 'https://reactnative.dev/docs/getting-started' },

    // Cybersec — OffSec & NetSec are entry; Cloud Security needs network basics.
    { title: 'Offensive Security Basics',            domain: 'Cybersecurity',           courseType: 'workshop', level: 'beginner',     prereqs: [],                                                                              description: 'Ethical hacking, web exploitation, privilege escalation, and CTF fundamentals.',                    courseUrl: 'https://tryhackme.com' },
    { title: 'Network Security Fundamentals',        domain: 'Cybersecurity',           courseType: 'reading',  level: 'beginner',     prereqs: [],                                                                              description: 'TLS, VPNs, firewalls, IDS/IPS, and secure network architecture.',                                   courseUrl: 'https://www.cisco.com/learn' },
    { title: 'Cloud Security Essentials',            domain: 'Cybersecurity',           courseType: 'mixed',    level: 'intermediate', prereqs: ['Network Security Fundamentals'],                                              description: 'IAM, KMS, network segmentation, and threat modelling for AWS/GCP/Azure.',                           courseUrl: 'https://aws.amazon.com/security/security-learning' },

    // Design — UI/UX + Figma are foundations; Design Systems is the capstone.
    { title: 'UI/UX Design Principles',              domain: 'Design',                  courseType: 'reading',  level: 'beginner',     prereqs: [],                                                                              description: 'Typography, layout, color theory, and building coherent design systems.',                           courseUrl: 'https://www.refactoringui.com' },
    { title: 'Figma for Product Designers',          domain: 'Design',                  courseType: 'workshop', level: 'beginner',     prereqs: [],                                                                              description: 'Prototyping, component libraries, auto-layout, and design handoff in Figma.',                       courseUrl: 'https://www.figma.com/community' },
    { title: 'Design Systems at Scale',              domain: 'Design',                  courseType: 'project',  level: 'advanced',     prereqs: ['UI/UX Design Principles', 'Figma for Product Designers'],                     description: 'Tokens, theming, accessibility, and shipping a multi-brand design system.',                          courseUrl: 'https://www.designsystems.com' },

    // DevOps — containers are entry; CI/CD parallel; Observability needs containers.
    { title: 'Docker & Kubernetes for Developers',   domain: 'DevOps',                  courseType: 'workshop', level: 'intermediate', prereqs: [],                                                                              description: 'Containerise apps, orchestrate with Kubernetes, and run them in production.',                       courseUrl: 'https://kubernetes.io/docs/tutorials' },
    { title: 'CI/CD with GitHub Actions',            domain: 'DevOps',                  courseType: 'project',  level: 'intermediate', prereqs: [],                                                                              description: 'Pipelines, environments, secrets, matrix builds, and deploy gates.',                                courseUrl: 'https://docs.github.com/actions' },
    { title: 'Observability with Prometheus',        domain: 'DevOps',                  courseType: 'mixed',    level: 'advanced',     prereqs: ['Docker & Kubernetes for Developers'],                                          description: 'Metrics, alerts, dashboards, and SLO-driven monitoring for distributed systems.',                   courseUrl: 'https://prometheus.io/docs/introduction/overview' },
];

// Status weighting for synthetic enrollments. Most students stay strongly within
// their declared domain (so clusters and taste vectors emerge), with a few
// cross-domain explorations. Completion-heavy so prereq + next-step boosts fire.
const STATUS_POOL_INDOMAIN = ['verified', 'completed', 'completed', 'completed', 'enrolled', 'sent', 'requested'];
const STATUS_POOL_CROSS    = ['completed', 'enrolled', 'sent', 'requested'];

function buildEnrollments() {
    const enrollments = [];
    const coursesByDomain = new Map();
    COURSES.forEach((c, i) => {
        const list = coursesByDomain.get(c.domain) || [];
        list.push(i);
        coursesByDomain.set(c.domain, list);
    });

    // For each user, take their domain's beginner course(s) (likely completed),
    // plus an intermediate/advanced one (likely in-progress) so they have
    // foundations and a clear "next step" to recommend.
    USERS.forEach((u, ui) => {
        const inDomain = coursesByDomain.get(u.domain) || [];
        const beginners = inDomain.filter(i => COURSES[i].level === 'beginner');
        const advanced = inDomain.filter(i => COURSES[i].level !== 'beginner');

        // 1-2 beginner courses, biased to completed/verified
        const begCount = Math.min(beginners.length, 1 + (ui % 2));
        for (let k = 0; k < begCount; k++) {
            const ci = beginners[(ui + k) % beginners.length];
            // First slot is almost always a completion; later slots vary.
            const status = k === 0
                ? (ui % 3 === 0 ? 'verified' : 'completed')
                : STATUS_POOL_INDOMAIN[(ui + k) % STATUS_POOL_INDOMAIN.length];
            enrollments.push([ci, ui, status]);
        }

        // 0-1 advanced/intermediate course (often still in progress — gives the
        // recommender room to suggest the *other* advanced courses as next steps)
        if (advanced.length && ui % 4 !== 0) {
            const ci = advanced[ui % advanced.length];
            const status = STATUS_POOL_INDOMAIN[(ui + 5) % STATUS_POOL_INDOMAIN.length];
            enrollments.push([ci, ui, status]);
        }

        // 0-1 cross-domain enrollment for variety
        if (ui % 3 !== 0) {
            const otherDomains = DOMAINS.filter(d => d !== u.domain);
            const otherDomain = otherDomains[ui % otherDomains.length];
            const others = coursesByDomain.get(otherDomain) || [];
            if (others.length) {
                const ci = others[ui % others.length];
                const status = STATUS_POOL_CROSS[ui % STATUS_POOL_CROSS.length];
                enrollments.push([ci, ui, status]);
            }
        }
    });

    // Boost a few "popular" courses so completion counts vary meaningfully.
    const popularBoosts = [0, 5, 9, 15, 21]; // DSA, ML, MERN, OffSec, Docker
    for (const ci of popularBoosts) {
        for (let extra = 0; extra < 4; extra++) {
            const ui = (ci * 7 + extra * 11) % USERS.length;
            const exists = enrollments.find(([c, u]) => c === ci && u === ui);
            if (!exists) enrollments.push([ci, ui, extra % 2 === 0 ? 'completed' : 'enrolled']);
        }
    }

    // Dedupe (course, user) pairs, last write wins
    const dedupe = new Map();
    for (const [ci, ui, st] of enrollments) {
        dedupe.set(`${ci}-${ui}`, [ci, ui, st]);
    }
    return [...dedupe.values()];
}

const ENROLLMENTS = buildEnrollments();

// Metadata catalogues. Codes are stable so re-seeds remain idempotent if you
// later switch this script to upsert.
const COLLEGE_SEED = [
    { name: 'IIT Madras', code: 'IITM' },
    { name: 'IIT Bombay', code: 'IITB' },
    { name: 'NIT Trichy', code: 'NITT' },
    { name: 'BITS Pilani', code: 'BITSP' },
    { name: 'VIT Vellore', code: 'VITV' },
    { name: 'SRM Chennai', code: 'SRMC' },
    { name: 'Anna University', code: 'AU' },
    { name: 'IIIT Hyderabad', code: 'IIITH' },
    { name: 'NID Ahmedabad', code: 'NIDA' },
    { name: 'PES Bangalore', code: 'PESB' },
];

const BRANCH_SEED = [
    { name: 'Computer Science & Engineering', code: 'CSE' },
    { name: 'Information Technology', code: 'IT' },
    { name: 'Electronics & Communication', code: 'ECE' },
    { name: 'Electrical & Electronics', code: 'EEE' },
    { name: 'Mechanical Engineering', code: 'MECH' },
    { name: 'Civil Engineering', code: 'CIVIL' },
    { name: 'Design', code: 'DSGN' },
    { name: 'Artificial Intelligence & ML', code: 'AIML' },
];

const DOMAIN_SEED = [
    { name: 'Computer Science', code: 'CS' },
    { name: 'Data Science', code: 'DS' },
    { name: 'Artificial Intelligence', code: 'AI' },
    { name: 'Web Development', code: 'WEB' },
    { name: 'Mobile Development', code: 'MOB' },
    { name: 'Cybersecurity', code: 'SEC' },
    { name: 'Design', code: 'DSN' },
    { name: 'DevOps', code: 'DEVOPS' },
];

const SEMESTER_SEED = Array.from({ length: 8 }, (_, i) => ({
    semesterNumber: i + 1,
    name: `Semester ${i + 1}`,
    code: `SEM${i + 1}`,
}));

const YEAR_SEED = [1, 2, 3, 4].map((year) => ({ year }));

// Event catalogue. Each event has an `attendeeIndices` list of (userIdx, status)
// pairs that get resolved against userDocs after insertion. A small `proof` flag
// fakes an uploaded image URL so admins can practise verifying.
const EVENT_SEED = [
    {
        title: 'Smart India Hackathon 2026',
        description: 'Nationwide 36-hour hackathon — solve problem statements posted by ministries and PSUs. Top teams advance to the grand finale.',
        eventType: 'hackathon',
        eventUrl: 'https://www.sih.gov.in',
        eventPicture: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800&q=80',
        attendeeIndices: [
            [0, 'verified'], [3, 'verified'], [6, 'attended'],
            [9, 'attended'], [12, 'suggested'], [15, 'suggested'],
            [18, 'suggested'], [21, 'suggested'],
        ],
    },
    {
        title: 'AI for Good Symposium',
        description: 'A two-day symposium on responsible AI, alignment, and applied ML for social impact. Speakers from leading research labs.',
        eventType: 'symposium',
        eventUrl: 'https://aiforgood.itu.int',
        eventPicture: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800&q=80',
        attendeeIndices: [
            [2, 'verified'], [5, 'verified'], [10, 'attended'],
            [14, 'suggested'], [22, 'suggested'], [30, 'suggested'],
        ],
    },
    {
        title: 'Cloud Native Webinar Series',
        description: 'Three-part webinar covering Kubernetes operators, service mesh, and progressive delivery with Argo.',
        eventType: 'webinar',
        eventUrl: 'https://kccncna.com',
        eventPicture: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&q=80',
        attendeeIndices: [
            [21, 'attended'], [22, 'attended'], [23, 'verified'],
            [4, 'suggested'], [16, 'suggested'],
        ],
    },
    {
        title: 'DroidCon India',
        description: 'The biggest Android developer conference in India — sessions on Jetpack Compose, KMP, and on-device ML.',
        eventType: 'conference',
        eventUrl: 'https://in.droidcon.com',
        eventPicture: 'https://images.unsplash.com/photo-1607252650355-f7fd0460ccdb?w=800&q=80',
        attendeeIndices: [
            [12, 'verified'], [13, 'attended'], [14, 'attended'],
            [27, 'suggested'], [35, 'suggested'],
        ],
    },
    {
        title: 'OWASP Web Security Workshop',
        description: 'Hands-on workshop covering the OWASP Top 10 with live exploits and remediations on a vulnerable practice app.',
        eventType: 'workshop',
        eventUrl: 'https://owasp.org/events',
        eventPicture: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800&q=80',
        attendeeIndices: [
            [15, 'verified'], [16, 'attended'], [17, 'attended'],
            [25, 'suggested'], [33, 'suggested'], [41, 'suggested'],
        ],
    },
    {
        title: 'Design Systems Meetup',
        description: 'Monthly meetup for product designers — talks on tokens, theming, and shipping cross-platform design systems.',
        eventType: 'meetup',
        eventUrl: 'https://www.meetup.com/design-systems',
        eventPicture: 'https://images.unsplash.com/photo-1559028012-481c04fa702d?w=800&q=80',
        attendeeIndices: [
            [18, 'verified'], [19, 'attended'], [20, 'suggested'],
            [42, 'suggested'],
        ],
    },
    {
        title: 'Devfest Bangalore 2026',
        description: 'Google Developer Groups annual event — tracks on Web, Cloud, AI/ML and Android with workshops and codelabs.',
        eventType: 'conference',
        eventUrl: 'https://devfest.withgoogle.com',
        eventPicture: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&q=80',
        attendeeIndices: [
            [9, 'attended'], [10, 'attended'], [11, 'suggested'],
            [24, 'suggested'], [37, 'suggested'], [44, 'suggested'],
        ],
    },
    {
        title: 'Kaggle Days Chennai',
        description: 'A full day of competitive ML — workshops in the morning, an in-person Kaggle competition in the afternoon.',
        eventType: 'workshop',
        eventUrl: 'https://kaggle.com/kaggledays',
        eventPicture: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80',
        attendeeIndices: [
            [3, 'verified'], [4, 'attended'], [5, 'attended'],
            [29, 'suggested'], [38, 'suggested'],
        ],
    },
];

const TEMPLATE_SEED = [
    {
        title: 'Build a REST API',
        description: 'Implement a Node/Express REST API with at least 5 endpoints, validation, and a Postman collection. Submit a GitHub link with a clear README.',
    },
    {
        title: 'Single-page React App',
        description: 'Build a small React app with routing, a public list view, and a detail view powered by a public API. Deploy and submit the live URL.',
    },
    {
        title: 'Data Analysis Notebook',
        description: 'Pick a public dataset, perform EDA in a Jupyter notebook, document insights, and submit the .ipynb plus a 1-page summary.',
    },
    {
        title: 'CTF Writeup',
        description: 'Pick any web/crypto challenge from a public CTF, solve it, and submit a writeup explaining the vulnerability and your exploit.',
    },
    {
        title: 'UI Redesign Case Study',
        description: 'Pick a real product, identify 3 UX problems, propose redesigns in Figma, and submit the prototype + a short case study.',
    },
];

// Direct (non-template) assignments to seed. `daysFromNow` lets us craft a mix
// of overdue, upcoming, and far-future deadlines so the dashboard shows variety.
const DIRECT_ASSIGNMENT_SEED = [
    {
        title: 'DSA: Implement an LRU Cache',
        description: 'Implement an O(1) LRU cache (get/put) and submit a GitHub link with unit tests and a complexity analysis in the README.',
        daysFromNow: 7,
        userIdx: 0,
    },
    {
        title: 'Pandas EDA on Titanic dataset',
        description: 'Perform an EDA on the Titanic dataset, document at least 5 insights with charts, and submit your notebook as a link.',
        daysFromNow: 5,
        userIdx: 3,
    },
    {
        title: 'React Todo App with Persistence',
        description: 'Build a React Todo with localStorage persistence, filtering and a clear keyboard-only flow. Deploy and submit the URL.',
        daysFromNow: 3,
        userIdx: 9,
        submission: {
            linkUrl: 'https://github.com/demo/react-todo',
            deployedUrl: 'https://react-todo.demo.app',
            notes: 'Implemented filters, keyboard nav and 100% lighthouse a11y.',
        },
        status: 'submitted',
    },
    {
        title: 'Flutter Counter App with Hive',
        description: 'Extend the Flutter counter to persist state with Hive across app restarts and write at least 3 widget tests.',
        daysFromNow: -2,
        userIdx: 12,
        submission: {
            linkUrl: 'https://github.com/demo/flutter-counter-hive',
            notes: 'All widget tests pass; coverage report in /coverage.',
        },
        status: 'graded',
        grade: 'A',
        feedback: 'Clean architecture, great tests. Consider extracting the Hive box init into a service for the next one.',
    },
    {
        title: 'OffSec: Solve OverTheWire Bandit (1-10)',
        description: 'Solve OverTheWire Bandit levels 1-10 and submit a writeup explaining each level\'s exploit. Include screenshots of the cleared levels.',
        daysFromNow: 10,
        userIdx: 15,
    },
    {
        title: 'Figma: Mobile Banking App',
        description: 'Design 8 screens of a mobile banking app in Figma — onboarding, dashboard, transfer, settings. Submit a public Figma link.',
        daysFromNow: 14,
        userIdx: 18,
        submission: {
            linkUrl: 'https://www.figma.com/file/demo/mobile-banking',
            notes: 'Screens follow the new design system with accessibility tokens.',
        },
        status: 'submitted',
    },
    {
        title: 'Dockerize a Node App',
        description: 'Take any Node service, write a multi-stage Dockerfile, push to a registry, and submit the image link plus run instructions.',
        daysFromNow: 8,
        userIdx: 21,
    },
    {
        title: 'GitHub Actions: CI for a JS repo',
        description: 'Set up a GitHub Actions workflow that lints, tests, and uploads coverage on every PR. Submit a public repo link.',
        daysFromNow: -1,
        userIdx: 22,
        status: 'pending',
    },
];

// Pairs of (templateIdx, userIdx, daysFromNow) — templates "issued" to students.
const TEMPLATE_ASSIGNMENT_SEED = [
    [0, 6, 12], [0, 30, 12], [0, 38, 12],
    [1, 9, 10], [1, 24, 10], [1, 37, 10], [1, 44, 10],
    [2, 3, 14], [2, 22, 14], [2, 29, 14],
    [3, 15, 21], [3, 25, 21], [3, 33, 21], [3, 41, 21],
    [4, 18, 9], [4, 19, 9], [4, 42, 9],
];

const reset = async () => {
    await connectDB();

    console.log('Clearing demo collections…');
    await Promise.all([
        User.deleteMany({}),
        Course.deleteMany({}),
        Assignment.deleteMany({}),
        Event.deleteMany({}),
        Subscription.deleteMany({}),
        MlRunMetadata.deleteMany({}),
        Template.deleteMany({}),
        College.deleteMany({}),
        Branch.deleteMany({}),
        DomainModel.deleteMany({}),
        Semester.deleteMany({}),
        YearOfStudy.deleteMany({}),
    ]);

    console.log('Ensuring admin…');
    await Admin.deleteMany({ email: ADMIN.email });
    const adminHash = await bcrypt.hash(ADMIN.password, 10);
    const admin = await Admin.create({ name: ADMIN.name, email: ADMIN.email, password: adminHash });

    console.log(`Creating ${USERS.length} users…`);
    const userHash = await bcrypt.hash(USER_PASSWORD, 10);
    const userDocs = await User.insertMany(
        USERS.map((u) => ({ ...u, password: userHash, dob: new Date(u.dob) }))
    );

    console.log(`Creating ${COURSES.length} courses…`);
    const courseDocs = await Course.insertMany(
        COURSES.map(({ prereqs, ...c }) => ({ ...c, sharedBy: admin._id, enrollments: [] }))
    );

    // Resolve prereq titles → ObjectIds and persist on each course.
    const idByTitle = new Map(courseDocs.map(c => [c.title, c._id]));
    const prereqOps = COURSES.map((seed, i) => {
        const ids = (seed.prereqs || [])
            .map(t => idByTitle.get(t))
            .filter(Boolean);
        return ids.length > 0
            ? { updateOne: { filter: { _id: courseDocs[i]._id }, update: { $set: { prerequisites: ids } } } }
            : null;
    }).filter(Boolean);
    if (prereqOps.length) await Course.bulkWrite(prereqOps);
    console.log(`Linked prerequisites for ${prereqOps.length} courses.`);

    console.log(`Applying ${ENROLLMENTS.length} enrollments…`);
    const byCourse = new Map();
    for (const [ci, ui, status] of ENROLLMENTS) {
        const course = courseDocs[ci];
        const user = userDocs[ui];
        if (!course || !user) continue;
        const list = byCourse.get(String(course._id)) || [];
        list.push({
            user: user._id,
            status,
            source: status === 'requested' ? 'request' : 'admin',
            recievedAt: new Date(),
        });
        byCourse.set(String(course._id), list);
    }
    await Promise.all(
        courseDocs.map((c) => {
            const enrollments = byCourse.get(String(c._id)) || [];
            return Course.updateOne({ _id: c._id }, { $set: { enrollments } });
        })
    );

    const completed = ENROLLMENTS.filter(([, , s]) => s === 'completed' || s === 'verified').length;
    const requests = ENROLLMENTS.filter(([, , s]) => s === 'requested').length;

    console.log('Seeding metadata catalogues…');
    const [collegeDocs, branchDocs, domainDocs, semesterDocs, yearDocs] = await Promise.all([
        College.insertMany(COLLEGE_SEED),
        Branch.insertMany(BRANCH_SEED),
        DomainModel.insertMany(DOMAIN_SEED),
        Semester.insertMany(SEMESTER_SEED),
        YearOfStudy.insertMany(YEAR_SEED),
    ]);

    console.log(`Creating ${EVENT_SEED.length} events with attendees…`);
    const eventDocs = await Event.insertMany(
        EVENT_SEED.map(({ attendeeIndices, ...ev }) => ({
            ...ev,
            suggestedBy: admin._id,
            attendees: attendeeIndices.map(([ui, status]) => {
                const att = { user: userDocs[ui]._id, status };
                if (status === 'attended' || status === 'verified') {
                    att.attendanceProofUrl = `https://ik.imagekit.io/demo/proofs/event_${ui}.jpg`;
                }
                return att;
            }),
        })),
    );

    console.log(`Creating ${TEMPLATE_SEED.length} assignment templates…`);
    const templateDocs = await Template.insertMany(
        TEMPLATE_SEED.map((t) => ({ ...t, createdBy: admin._id })),
    );

    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    const assignmentPayloads = [];
    for (const a of DIRECT_ASSIGNMENT_SEED) {
        const payload = {
            title: a.title,
            description: a.description,
            dueDate: new Date(now + a.daysFromNow * day),
            createdBy: admin._id,
            assignedTo: userDocs[a.userIdx]._id,
            status: a.status || 'pending',
            submissions: [],
        };
        if (a.submission) {
            payload.submissions = [{
                ...a.submission,
                assignmentPictures: a.submission.assignmentPictures || [],
                submittedAt: new Date(),
            }];
        }
        if (a.grade) payload.grade = a.grade;
        if (a.feedback) payload.feedback = a.feedback;
        assignmentPayloads.push(payload);
    }
    for (const [ti, ui, days] of TEMPLATE_ASSIGNMENT_SEED) {
        const tpl = TEMPLATE_SEED[ti];
        assignmentPayloads.push({
            title: tpl.title,
            description: tpl.description,
            dueDate: new Date(now + days * day),
            createdBy: admin._id,
            assignedTo: userDocs[ui]._id,
            status: 'pending',
            submissions: [],
        });
    }
    const assignmentDocs = await Assignment.insertMany(assignmentPayloads);

    console.log('');
    console.log('Seed complete.');
    console.log(`  Admin:       ${ADMIN.email} / ${ADMIN.password}`);
    console.log(`  Users:       ${userDocs.length}  (password: ${USER_PASSWORD})`);
    console.log(`  Courses:     ${courseDocs.length}`);
    console.log(`  Enrollments: ${ENROLLMENTS.length}  (${completed} completed/verified, ${requests} pending requests)`);
    console.log(`  Events:      ${eventDocs.length}`);
    console.log(`  Templates:   ${templateDocs.length}`);
    console.log(`  Assignments: ${assignmentDocs.length}`);
    console.log(`  Metadata:    ${collegeDocs.length} colleges · ${branchDocs.length} branches · ${domainDocs.length} domains · ${semesterDocs.length} semesters · ${yearDocs.length} years`);
    console.log('');
    console.log('Next: run `npm run ml:train` to populate cluster + recommendation fields.');
};

reset()
    .catch((err) => {
        console.error('Seed failed:', err);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
        console.log('Database connection closed.');
    });
