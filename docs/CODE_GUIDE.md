# BugBoard Code Guide — har file, simple shabdon me

Ye guide Aryan ke liye hai: poora code samajhne aur presentation me bolkar samjhane ke liye.
Ek line me project: **Tester bug report karta hai, Developer fix karke proof deta hai,
Tester verify karta hai, tab bug close hota hai.**

---

## 1. Poora system ek nazar me

```
Browser (React, Vercel par)
   │  REST API request + JWT token
   ▼
Express backend (Vercel Serverless Function par)  ── pehle token check, phir role check,
   │                             phir validation, phir workflow rules
   │  Mongoose queries
   ▼
MongoDB Atlas ── users, projects, bugs, comments, activityLogs, counters
```

Teen hisse yaad rakho: **Frontend sirf dikhata hai, Backend rules chalata hai,
Database data sambhalta hai.** Asli suraksha hamesha backend me hai, kyunki frontend
ko koi bhi bypass kar sakta hai.

---

## 2. Backend files (`server/src/`)

### Entry aur config
- **`index.js`** — server start karta hai. Pehle database se connect, phir port par listen.
  Agar DB connect nahi hua to server start hi nahi hoga (aadha-adhoora server chalana galat hai).
- **`app.js`** — Express app banata hai: helmet (security headers), CORS (sirf allowed
  frontend origin), JSON body parsing, saare routes, aur aakhir me error handler.
  Ye file alag isliye hai taaki tests bina real server chalaye app ko test kar sakein.
- **`config/db.js`** — Mongoose se MongoDB connect karta hai, `MONGODB_URI` env se leta hai.
- **`api/index.js` (repo root)** — Vercel serverless entry point. Wahi Express app
  chalata hai jo local server chalata hai, aur MongoDB connection ko cache karta hai
  taaki har request par naya connection na bane.
- **`routes/admin.js`** — ek baar production demo data seed karne ke liye protected
  endpoint. Ye sirf tab kaam karta hai jab `SEED_SECRET` env set ho; seed ke baad
  secret hata kar redeploy karne par route 404 deta hai.

### Models (`models/`) — database ki shape
- **`User.js`** — name, email, password (bcrypt hash, kabhi plain text nahi), role
  (admin/developer/tester), isDemo flag. Password field par `select: false` hai,
  matlab normal queries me password hash bahar hi nahi aata.
- **`Project.js`** — name, description, repositoryUrl, owner, members (User ke references).
- **`Bug.js`** — sabse bada model: bugKey, title, description, stepsToReproduce,
  expectedResult, actualResult, severity, priority, status, reporter, assignee, project,
  labels, dueDate, codeContext (repositoryUrl, affectedFile, branch, errorLog),
  fixSummary, fixCommitUrl, resolvedBy, resolvedAt.
- **`Comment.js`** — bug par comment: bug reference, author, text.
- **`ActivityLog.js`** — har important event ka record: kisne, kya kiya, kab.
  Yahi dashboard ki "recent activity" aur bug ki history banata hai.
- **`Counter.js`** — BUG-101, BUG-102 jaise number dene ke liye. Ek document me count
  rakhta hai aur atomic `$inc` se badhata hai, taaki do bugs ek saath banein to bhi
  number duplicate na ho. Global counter rakha hai (per-project nahi) kyunki simple hai
  aur bolne me aasan: "har bug ka ek unique number hai."

### Middleware (`middleware/`) — darwaze ke guard
- **`auth.js`** — `requireAuth`: request ke `Authorization: Bearer <token>` se JWT verify
  karta hai aur user ko `req.user` me daal deta hai. Token galat/expire hai to 401.
  `signToken` login par token banata hai (7 din validity).
- **`errorHandler.js`** — poore app ka ek hi error handler. Controller `ApiError`
  phenkta hai, ye use `{ message }` JSON aur sahi HTTP status me badal deta hai.
  Mongoose validation aur duplicate-email jaise errors bhi yahin saaf message bante hain.

### Utils (`utils/`) — chhote, testable logic pieces
- **`workflow.js`** — project ka dil. Bug status ki state machine aur role rules:
  kaunsi transition allowed hai, Resolved ke liye fix proof chahiye, developer apna
  fix verify nahi kar sakta. Ye pure functions hain (database nahi chhoote), isliye
  inke unit tests aasani se likhe gaye.
- **`duplicate.js`** — duplicate bug pehchanna. Title ke keywords nikalo (the, is, on
  jaise stopwords hatao, halki stemming), phir do titles ke common keywords ka
  overlap napo. Overlap zyada hai to warning. Simple algorithm hai, AI nahi —
  presentation me ye confidently bol sakte ho.
- **`validators.js`** — har input ki manual checking: email format, password length,
  severity/priority ki allowed values, URL format. Manual isliye rakha taaki har
  rule tum khud explain kar sako.
- **`serializers.js`** — database document ko API response ki shape me badalta hai
  (id, reporter ka naam, `isOverdue` calculate karke). Frontend ko hamesha ek jaisi
  shape milti hai, andar ka structure badle to bhi API nahi toot ti.
- **`access.js`** — "kya ye user is project ka member hai?" wali checking.
  Bug/project data sirf members ko dikhta hai.
- **`activity.js`** — activity log entry banane ka helper, taaki har controller
  ek hi tareeke se history likhe.
- **`ApiError.js`** — status code ke saath error phenkne ki chhoti class.

### Controllers aur Routes
- **`routes/*.js`** — URL map: kaunsa URL kis controller ko jayega, aur kahan
  `requireAuth` ya rate-limit lagega. Auth routes par rate limit hai taaki koi
  password guess karne ki baar-baar koshish na kare.
- **`controllers/authController.js`** — register, login, demo login, me.
  Login me bcrypt se password compare hota hai; galat password par generic
  "invalid credentials" milta hai (ye nahi batate ki email galat hai ya password —
  security practice hai).
- **`controllers/projectController.js`** — project CRUD, members add/remove,
  project delete par uske bugs/comments/activity bhi saaf (cascade delete).
- **`controllers/bugController.js`** — bug list (search/filter/sort/pagination),
  create (duplicate check ke saath), detail, edit, status change (workflow.js ke
  rules se), comments.
- **`controllers/dashboardController.js`** — KPI numbers, severity/status breakdown,
  recent activity, my bugs, average resolution time. Sab sirf user ke projects ka data.

### Seed (`seed.js`)
Demo admin/developer/tester accounts, 2 sample projects, 12 sample bugs banata hai.
Fresh production database par pehla one-click demo login ise automatic chala deta hai;
baad ke demo logins existing data reuse karte hain, reseed nahi karte. Manual
`npm run seed` idempotent hai: dobara chalane par purana demo data pehle delete karke
fresh banata hai, taaki presentation se pehle ek command me saaf demo taiyaar ho jaye.
Sample data har jagah labelled hai — asli data hone ka jhootha daava kahin nahi.

---

## 3. Frontend files (`client/src/`)

- **`main.jsx` / `App.jsx`** — app ki shuruaat aur route map: `/login`, `/register`,
  `/` (dashboard), `/board`, `/my-bugs`, `/projects`, `/team`, `/activity`, 404 page.
- **`api/client.js`** — backend se baat karne ka ek hi darwaza. Har request me JWT
  token lagata hai; 401 aaye to logout kar deta hai. API URL `VITE_API_URL` env se
  aata hai, local me Vite proxy `/api` ko backend tak bhejta hai.
- **`context/AuthContext.jsx`** — logged-in user ki jaankari poori app me.
  Token localStorage me rehta hai; page refresh par `/auth/me` se dobara verify hota hai.
- **`context/ToastContext.jsx`** — success/error ke chhote popup messages.
- **`components/Layout.jsx`** — app ka frame: left sidebar, topbar (search Ctrl+K,
  New Bug button, user chip, logout), mobile par bottom navigation, demo banner.
- **`components/BugDrawer.jsx`** — bug par click karne se right side khulne wala panel:
  saari details, Code Context, comments, activity history, aur sirf wahi status
  buttons jo us stage par valid hain.
- **`components/BugFormModal.jsx`** — bug create/edit form. Duplicate warning (409)
  aaye to similar bugs ki list dikhata hai, "Create anyway" par confirm karke bhejta hai.
- **`components/FixProofModal.jsx`** — bug ko Resolved karte time fix summary aur
  commit link maangta hai. Bina proof ke aage nahi badhne deta (backend bhi rokta hai).
- **`components/Charts.jsx`** — severity bars aur status donut, plain CSS/SVG se.
  Chart library nahi use ki, taaki har line explain kar sako.
- **`components/ui.jsx`** — chhote shared pieces: SeverityPill, StatusPill, Avatar,
  Skeleton (loading), EmptyState, Modal, ConfirmDialog.
- **`pages/Dashboard.jsx`** — 4 KPI cards, charts, recent activity, my bugs.
- **`pages/Board.jsx`** — Kanban board: 4 columns, drag-and-drop (galat move par
  backend error toast aur card wapas), filters, card par status dropdown (mobile ke liye).
- **`pages/Projects.jsx`** — project cards, create/edit/delete, members manage.
- **`pages/MyBugs.jsx`, `Team.jsx`, `Activity.jsx`, `AuthPages.jsx`, `NotFound.jsx`** —
  naam se hi kaam samajh aata hai.
- **`utils/workflow.js`** — backend ke workflow rules ka frontend mirror: kaunse
  status buttons dikhane hain. Dhyaan do: ye sirf UI ke liye hai, asli rok backend lagata hai.
- **`utils/format.js`** — date, time-ago, initials jaise chhote helpers.
- **`index.css`** — poora design system: colour variables, cards, buttons, board,
  drawer, responsive rules, reduced-motion support. Ek file, plain CSS.

---

## 4. Teen request flows — ye bolna aana chahiye

**Login:** Form → `POST /auth/login` → backend email se user dhundhta hai →
bcrypt password compare → sahi hai to JWT token banakar bhejta hai →
frontend token localStorage me rakhta hai → har agli request me token jata hai →
backend `requireAuth` middleware token verify karke user pehchanta hai.

**Bug create:** Form submit → `POST /bugs` → backend pehle membership check
(kya tum is project ke member ho?) → validation → duplicate check (similar title
hai to 409 warning, frontend poochta hai "phir bhi banau?") → Counter se BUG number
→ bug save → activity log entry → response me bug, board par card dikh gaya.

**Status change (Resolved):** Developer card ko Resolved column me drag karta hai →
frontend Fix Proof modal kholta hai (summary + commit link) →
`PATCH /bugs/:id/status` → backend workflow rules check karta hai: transition valid
hai? role developer/admin hai? proof diya hai? → sab sahi to status badla,
resolvedAt/resolvedBy save, activity log entry → tester ko bug Resolved column me
dikhta hai → tester verify karta hai (developer khud verify kare to backend 403 dega).

---

## 5. Database relations

```
User ──< Project.members        (ek user kai projects me, ek project me kai users)
Project ──< Bug                 (ek project ke kai bugs)
User ──< Bug.reporter/assignee  (kisne report kiya, kisko assign hai)
Bug ──< Comment                 (ek bug par kai comments)
Bug/Project ──< ActivityLog     (har event ki history)
Counter                         (BUG number dene ke liye akela document)
```

MongoDB document database hai, isliye relations ObjectId references se bante hain
aur `populate` se jude hue naam laaye jaate hain. SQL hota to yehi tables aur
foreign keys hote — concept wahi hai, sirf storage ka tareeka alag hai.

---

## 6. Security — kya-kya aur kyun

- Password kabhi plain text nahi: **bcrypt hash** store hota hai.
- **JWT** token se pehchan; secret env variable me, code me kabhi nahi.
- Har rule **backend** par enforce hota hai — frontend bypass karne se kuch nahi milega.
- **Helmet** security headers, **CORS** sirf apne frontend ko allow karta hai.
- Auth routes par **rate limit** — password guessing slow ho jata hai.
- Sirf project **members** ko data dikhta hai; bahar wala user bug ka URL jaan le
  tab bhi 403 milega.
- `.env` files gitignored hain; repo me sirf `.env.example` placeholders hain.

---

## 7. Tests kaise kaam karte hain

`cd server && npm test` — 39 tests, 5 files:

- **`tests/workflow.test.js`** — state machine ke unit tests: valid/invalid
  transitions, fix proof rule, self-verify rok.
- **`tests/duplicate.test.js`** — duplicate detection ke unit tests.
- **`tests/demoSeed.test.js`** — fresh database par pehla demo login sample data
  banata hai, baad wala login wahi data reuse karta hai.
- **`tests/adminSeed.test.js`** — protected seed endpoint ke tests: secret na ho to
  404, galat secret par 403, sahi secret par demo data seed.
- **`tests/api.test.js`** — poori API ke integration tests. Asli Atlas ki jagah
  **mongodb-memory-server** test ke time ek temporary MongoDB chala deta hai,
  Supertest asli HTTP requests bhejta hai. Register/login, demo login, project,
  bug, duplicate warning, galat transition, proof ke bina resolve, developer ka
  self-verify, tester verify, search/filter, dashboard, non-member access —
  sab cover hai.

GitHub Actions har push par ye tests aur frontend build automatic chalata hai.
Yahi CI hai; Vercel auto-deploy CD hai.

---

## 8. Interview ke 15 likely questions — short model answers

1. **BugBoard kya hai?** "A bug-tracking web app where testers report bugs, developers
   fix them with mandatory proof (fix summary + commit link), and testers verify
   before closure. Built with React, Node, Express and MongoDB."
2. **WhatsApp par link bhejne se alag kya hai?** "Chat works for one bug. With a team
   and many bugs you need ownership, severity, status, due dates, duplicate checks,
   verification rules and history — that is what BugBoard manages."
3. **Jira/GitHub Issues pehle se hain, ye kyun banaya?** "Not to replace Jira. I built
   it for student teams with a simple custom workflow, and to learn auth, roles,
   database design, workflow rules, testing and deployment end to end."
4. **Workflow kaise enforce hota hai?** "Backend me ek state machine hai — allowed
   transitions ki list. Galat jump, jaise Open se seedha Verified, 400 error deta hai.
   Frontend sirf valid buttons dikhata hai, asli rok backend lagata hai."
5. **Developer apna bug close kyun nahi kar sakta?** "Separation of duties. Jisne fix
   kiya wahi verify kare to galti pakdi nahi jayegi. Isliye verify sirf tester/admin,
   aur resolvedBy se alag vyakti."
6. **Fix Proof kya hai?** "Resolved karne ke liye fix summary aur commit/PR link
   mandatory hai. Isse har fix ka proof aur history rehti hai — traceability."
7. **Duplicate kaise pehchante ho?** "Title ke keywords nikaal kar overlap napte hain,
   stopwords hata kar. Zyada overlap ho to warning milti hai, user confirm karke
   phir bhi bana sakta hai. Simple algorithm hai, AI nahi."
8. **BUG-101 number kaise banta hai?** "Ek Counter document atomic $inc se badhta hai,
   isliye parallel requests me bhi number duplicate nahi hota."
9. **Password kaise store hota hai?** "bcrypt hash. Login par compare hota hai.
   Database leak ho jaye tab bhi asli password nahi milta."
10. **JWT kya hai, session se alag kaise?** "Login par signed token milta hai, har
    request me bhejte hain. Server ko session store nahi karna padta; token ki
    signature hi proof hai. 7 din me expire hota hai."
11. **Role permission kahan check hoti hai?** "Backend middleware aur workflow rules
    me. Frontend button chhupa sakta hai, lekin asli permission backend deta hai."
12. **MongoDB kyun, SQL kyun nahi?** "Bug data document jaisa hai — nested codeContext,
    labels ki list. MongoDB me ye natural hai. Relations ObjectId references se bante
    hain, bilkul foreign key ke concept jaise."
13. **Overdue kaise calculate hota hai?** "dueDate beet gayi ho aur status Verified na
    ho to overdue. Ye serializer me calculate hota hai, database me store nahi —
    hamesha fresh rehta hai."
14. **Testing kaise ki?** "Jest + Supertest, 39 tests. In-memory MongoDB par asli API
    requests jaati hain. Workflow aur duplicate logic ke alag unit tests bhi hain.
    GitHub Actions har push par chalata hai."
15. **Deploy kahan hai, cost kya hai?** "Frontend aur Express API dono Vercel par
    hain — API ek serverless function ke roop me chalti hai — aur database MongoDB
    Atlas par hai. Dono free tier hain, total zero cost. Serverless function pehli
    request par cold start le sakta hai, isliye demo se pehle site ek baar khol lena
    achha rehta hai."

**Ek kamzori khud bata sakte ho (achha impression padta hai):** "Bug list ki sorting
abhi memory me hoti hai — demo scale par sahi hai, bade scale par database aggregation
par le jaunga. Refresh token aur password-reset flow abhi nahi hai."
