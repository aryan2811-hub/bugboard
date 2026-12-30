// Seed script: creates demo accounts and clearly-labelled SAMPLE data
// so the app can be presented without manual setup.
//
//   npm run seed
//
// It is idempotent (safe to run again): it first deletes the previous
// demo users, the two sample projects, and their bugs/comments/activity,
// then recreates everything fresh. Real user data is never touched.
//
// Demo logins (password for all: Demo@123):
//   admin@bugboard.demo / developer@bugboard.demo / tester@bugboard.demo

const User = require('./models/User');
const Project = require('./models/Project');
const Bug = require('./models/Bug');
const Comment = require('./models/Comment');
const ActivityLog = require('./models/ActivityLog');
const { nextBugKey } = require('./models/Counter');

const DEMO_PASSWORD = 'Demo@123';
const SAMPLE_PROJECT_NAMES = ['E-Commerce Storefront (Sample)', 'Mobile Banking App (Sample)'];

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function createDemoUser(name, email, role) {
  const user = new User({ name, email, role, isDemo: true });
  await user.setPassword(DEMO_PASSWORD);
  await user.save();
  return user;
}

async function seedDemoData() {
  // --- Clean previous demo data (idempotent re-runs) ---
  const oldProjects = await Project.find({ name: { $in: SAMPLE_PROJECT_NAMES } }).select('_id');
  const oldProjectIds = oldProjects.map((p) => p._id);
  const oldBugs = await Bug.find({ project: { $in: oldProjectIds } }).select('_id');
  await Comment.deleteMany({ bug: { $in: oldBugs.map((b) => b._id) } });
  await ActivityLog.deleteMany({ project: { $in: oldProjectIds } });
  await Bug.deleteMany({ project: { $in: oldProjectIds } });
  await Project.deleteMany({ _id: { $in: oldProjectIds } });
  await User.deleteMany({
    email: { $in: ['admin@bugboard.demo', 'developer@bugboard.demo', 'tester@bugboard.demo'] },
  });

  // --- Demo users, one per role ---
  const admin = await createDemoUser('Demo Admin', 'admin@bugboard.demo', 'admin');
  const developer = await createDemoUser('Demo Developer', 'developer@bugboard.demo', 'developer');
  const tester = await createDemoUser('Demo Tester', 'tester@bugboard.demo', 'tester');
  const everyone = [admin._id, developer._id, tester._id];

  // --- Two sample projects; all demo users are members of both ---
  const storefront = await Project.create({
    name: SAMPLE_PROJECT_NAMES[0],
    description: 'Sample project: online store with cart, checkout and payments.',
    repositoryUrl: 'https://github.com/example/ecommerce-storefront',
    owner: admin._id,
    members: everyone,
  });
  const banking = await Project.create({
    name: SAMPLE_PROJECT_NAMES[1],
    description: 'Sample project: mobile banking app for transfers and statements.',
    repositoryUrl: 'https://github.com/example/mobile-banking',
    owner: admin._id,
    members: everyone,
  });

  // --- Twelve sample bugs across statuses and severities ---
  // Fields: title, project, severity, priority, status, reporter, assignee,
  // due in days (negative = overdue), plus optional fix proof / code context.
  const sampleBugs = [
    { title: 'Checkout button does nothing on Safari', project: storefront, severity: 'critical', priority: 'urgent', status: 'open', reporter: tester, assignee: developer, due: -2, labels: ['checkout', 'safari'], file: 'src/checkout/CheckoutButton.jsx', error: 'TypeError: payment.submit is not a function' },
    { title: 'Cart total does not update after removing an item', project: storefront, severity: 'high', priority: 'high', status: 'in_progress', reporter: tester, assignee: developer, due: 2, labels: ['cart'], file: 'src/cart/cartReducer.js', error: '' },
    { title: 'Product images load slowly on the home page', project: storefront, severity: 'medium', priority: 'medium', status: 'open', reporter: admin, assignee: developer, due: 6, labels: ['performance'], file: 'src/home/ProductGrid.jsx', error: '' },
    { title: 'Coupon code SAVE10 applies twice', project: storefront, severity: 'high', priority: 'high', status: 'resolved', reporter: tester, assignee: developer, due: -1, labels: ['checkout', 'coupon'], file: 'src/checkout/coupons.js', error: '', fixSummary: 'Added a guard so an already-applied coupon cannot be applied again.', fixCommitUrl: 'https://github.com/example/ecommerce-storefront/commit/a1b2c3d' },
    { title: 'Password reset email link expires too quickly', project: storefront, severity: 'medium', priority: 'low', status: 'verified', reporter: tester, assignee: developer, due: -5, labels: ['auth', 'email'], file: 'src/auth/resetPassword.js', error: '', fixSummary: 'Increased reset token expiry from 5 to 60 minutes.', fixCommitUrl: 'https://github.com/example/ecommerce-storefront/commit/e4f5g6h' },
    { title: 'Search returns no results for capital letters', project: storefront, severity: 'low', priority: 'low', status: 'open', reporter: tester, assignee: null, due: 9, labels: ['search'], file: 'src/search/searchApi.js', error: '' },
    { title: 'App crashes when opening transaction history', project: banking, severity: 'critical', priority: 'urgent', status: 'in_progress', reporter: tester, assignee: developer, due: -1, labels: ['crash', 'history'], file: 'src/screens/HistoryScreen.js', error: 'NullPointerException: account.balance is null' },
    { title: 'Balance shows old value after a transfer', project: banking, severity: 'critical', priority: 'high', status: 'open', reporter: admin, assignee: developer, due: 1, labels: ['transfer', 'balance'], file: 'src/transfer/transferService.js', error: '' },
    { title: 'OTP screen timer counts down too fast', project: banking, severity: 'medium', priority: 'medium', status: 'resolved', reporter: tester, assignee: developer, due: 3, labels: ['otp', 'auth'], file: 'src/auth/OtpScreen.js', error: '', fixSummary: 'Fixed interval cleanup so only one timer runs at a time.', fixCommitUrl: 'https://github.com/example/mobile-banking/commit/i7j8k9l' },
    { title: 'Statement PDF download fails for last year', project: banking, severity: 'high', priority: 'medium', status: 'in_progress', reporter: tester, assignee: admin, due: 4, labels: ['pdf', 'statement'], file: 'src/statements/pdfExport.js', error: 'Error: range too large for single export' },
    { title: 'Dark mode text is unreadable on settings page', project: banking, severity: 'low', priority: 'low', status: 'resolved', reporter: tester, assignee: developer, due: 5, labels: ['ui', 'dark-mode'], file: 'src/screens/SettingsScreen.js', error: '', fixSummary: 'Used theme text colour instead of a hard-coded dark grey.', fixCommitUrl: 'https://github.com/example/mobile-banking/commit/m1n2o3p' },
    { title: 'Login with fingerprint loops back to PIN screen', project: banking, severity: 'high', priority: 'high', status: 'verified', reporter: tester, assignee: developer, due: -3, labels: ['auth', 'biometric'], file: 'src/auth/biometricLogin.js', error: '', fixSummary: 'Stored the biometric session flag before navigating to home.', fixCommitUrl: 'https://github.com/example/mobile-banking/commit/q4r5s6t' },
  ];

  const createdBugs = [];
  for (const [index, sample] of sampleBugs.entries()) {
    const createdAt = daysFromNow(-(index + 2)); // spread over past two weeks
    const isResolved = sample.status === 'resolved' || sample.status === 'verified';
    const bug = await Bug.create({
      bugKey: await nextBugKey(),
      title: sample.title,
      description: `Sample bug: ${sample.title}. Reported during demo testing.`,
      stepsToReproduce: '1. Open the app. 2. Follow the flow in the title. 3. Observe the result.',
      expectedResult: 'The feature works correctly.',
      actualResult: sample.title + '.',
      severity: sample.severity,
      priority: sample.priority,
      status: sample.status,
      reporter: sample.reporter._id,
      assignee: sample.assignee ? sample.assignee._id : null,
      project: sample.project._id,
      labels: sample.labels,
      dueDate: daysFromNow(sample.due),
      codeContext: {
        repositoryUrl: sample.project.repositoryUrl,
        affectedFile: sample.file,
        branch: 'main',
        errorLog: sample.error,
      },
      fixSummary: sample.fixSummary || '',
      fixCommitUrl: sample.fixCommitUrl || '',
      resolvedBy: isResolved ? developer._id : null,
      // Resolved about two days after being reported (realistic average).
      resolvedAt: isResolved ? new Date(createdAt.getTime() + 2 * 24 * 60 * 60 * 1000) : null,
      createdAt,
      updatedAt: createdAt,
    });
    createdBugs.push(bug);

    await ActivityLog.create({
      project: sample.project._id,
      bug: bug._id,
      actor: sample.reporter._id,
      action: 'bug_created',
      message: `${sample.reporter.name} created ${bug.bugKey}: ${bug.title}`,
      createdAt,
      updatedAt: createdAt,
    });
    if (sample.status !== 'open') {
      await ActivityLog.create({
        project: sample.project._id,
        bug: bug._id,
        actor: developer._id,
        action: 'status_changed',
        message: `${developer.name} moved ${bug.bugKey} to ${sample.status}`,
        createdAt: daysFromNow(-1),
        updatedAt: daysFromNow(-1),
      });
    }
  }

  // A few sample comments so bug detail pages are not empty.
  await Comment.create([
    { bug: createdBugs[0]._id, author: tester._id, text: 'Reproduced on Safari 17. Chrome works fine.' },
    { bug: createdBugs[0]._id, author: developer._id, text: 'Looks like the payment SDK needs a polyfill. Investigating.' },
    { bug: createdBugs[3]._id, author: developer._id, text: 'Fix is pushed, please verify with the SAVE10 coupon.' },
    { bug: createdBugs[6]._id, author: tester._id, text: 'Crash happens only for accounts with no transactions yet.' },
  ]);

  return { admin, developer, tester, projects: [storefront, banking], bugs: createdBugs };
}

// Run directly with `npm run seed`; tests import seedDemoData() instead.
if (require.main === module) {
  require('dotenv').config();
  const mongoose = require('mongoose');
  const connectDb = require('./config/db');
  connectDb()
    .then(seedDemoData)
    .then(async ({ projects, bugs }) => {
      console.log(`Seed complete: 3 demo users, ${projects.length} sample projects, ${bugs.length} sample bugs.`);
      console.log('Demo logins: admin@bugboard.demo / developer@bugboard.demo / tester@bugboard.demo (password Demo@123)');
      await mongoose.disconnect();
    })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exit(1);
    });
}

module.exports = { seedDemoData, DEMO_PASSWORD, SAMPLE_PROJECT_NAMES };
