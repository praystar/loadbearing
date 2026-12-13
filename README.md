# Loadbearing

Loadbearing keeps track of the assumptions your technical decisions rest on. When
one stops being true, it shows every decision now at risk and how the risk got there.

![Overview with one broken assumption and the three decisions it puts at risk](docs/screenshots/overview.png)

## The problem

A team runs one API server because traffic is low. Because there is one server, they
keep sessions in memory. Because sessions are in memory, they store carts there too.
Then traffic grows. The first decision is clearly in doubt, but nothing in the cart
decision mentions traffic, so nobody thinks to reopen it.

Decision records store what was chosen. Loadbearing also stores what has to stay true.
[The research brief](docs/RESEARCH.md) covers the sources and the existing tools.

## Features

**Accounts and teams**

- Sign up, log in, and change your name or password on your profile.
- Start a team. A team sees only its own records.
- The owner invites people with a shared link, or by email: only the account with that address
  can use an email invitation, and it lasts a week. Pending invitations can be cancelled.
- When someone joins or leaves, the team page updates for everyone who has it open.

**Assumptions and decisions**

- Record assumptions with an owner, a confidence level, a warning sign and a review date.
- Record decisions, and link them to assumptions and to earlier decisions.
- Check an assumption: it still holds, or it broke. Every check is kept as history.
- Search and filter both lists.
- Links that would make a decision depend on itself are refused, and so is deleting
  anything a decision still relies on.

**Risk**

- See every decision a broken assumption affects, with the path to each one.
- See why a decision needs attention, even when the cause is several decisions away.
- See what is broken, what needs a review and which assumptions hold up the most.

**Workflows and repairs**

- Write a workflow, the steps that fix something, and link it to any assumption in the team.
- When that assumption breaks, the workflow becomes a repair checklist. Anyone in the team can
  tick steps off, and the decision page shows how far the repair has got.
- When a repair starts, the owners of the assumption and of the decisions at risk are emailed.
  An email that failed can be sent again.

**AI drafting**

- Describe a workflow in plain words and Google Gemini drafts its steps from the team's most
  similar workflows and assumptions. It shows what it drew on, and nothing is saved until you
  check the draft and save it.

| An assumption and what it affects | Decisions and their health |
|---|---|
| ![Assumption page](docs/screenshots/assumption.png) | ![Decision list](docs/screenshots/decisions.png) |

The team page, where the owner invites people by email or with a link:

![Team page with an email invitation waiting and the invite link below it](docs/screenshots/team.png)

## Technologies

| Part | Built with |
|---|---|
| Frontend | React 19, React Router 8, Vite 8, plain CSS |
| API | Node.js, Express 5, Zod 4 |
| Database | MongoDB with Mongoose 9 |
| Login | Session cookies, with passwords hashed by Node's built-in scrypt |
| AI drafting | Google Gemini through `@google/genai`, with the team's own records as context |
| Tests | Node's test runner, Supertest, Vitest, Testing Library |
| CI | GitHub Actions |

## Architecture

```mermaid
flowchart LR
  ui[React pages] -->|/api| session[Login and team check] --> routes[Routes + Zod validation]
  routes --> controllers[Controllers] --> services[Services]
  services --> rules[Impact rules]
  services --> draft[Workflow drafting] --> gemini[Gemini API]
  services --> models[Mongoose models] --> db[(MongoDB)]
```

The impact rules are plain functions that know nothing about Express or MongoDB.
[The architecture notes](docs/ARCHITECTURE.md) explain the design, the API and its limits.

## Set up

You need:

- Node.js 22.22.2+, 24.15+ or 26+
- MongoDB running on `127.0.0.1:27017`

```
git clone https://github.com/praystar/loadbearing.git
cd loadbearing
npm run install:all
```

The defaults work with a local MongoDB. To change the port, database or timezone,
copy `server/.env.example` to `server/.env` and edit it.

Email is off until `SMTP_HOST` is set in `server/.env`, with `SMTP_PORT`, `SMTP_SECURE`,
`SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` for your mail provider. `APP_URL` is the address
the links in emails point to. Without email, repairs still start, and each email is shown as
not sent with a "Send again" button.

The AI assistant is off until `GEMINI_API_KEY` is set in `server/.env`. Get a free key at
[Google AI Studio](https://aistudio.google.com/apikey). `GEMINI_MODEL` picks the model and
defaults to `gemini-3.5-flash-lite`. Without a key, the draft box says the assistant is off.

## Run

Load the example data (optional):

```
npm run seed
```

It creates a team of four and prints an email and password to log in with. It refuses to
run if the database already has anything in it. `npm run seed -- --reset` deletes every
account, team and record, then starts again.

Start the API and the website together:

```
npm run dev
```

Then open http://localhost:5173 and log in with the example account, or sign up and start
your own team.

To put it online, [the deploy guide](docs/DEPLOY.md) covers Vercel with MongoDB Atlas, step by
step, with every setting to fill in.

## Test

```
npm test
```

The API tests need MongoDB. They use their own databases, named `loadbearing_test_*`,
and remove them afterwards. GitHub Actions runs both sets on every push and pull request.
No test calls Gemini: the API tests hand the app a stand-in writer.

### Bugs found and fixed

- **The setup command edited project files.** `npm install --prefix` added the project to its own
  dependencies. The script now changes into each folder instead.
- **Two test runs at once broke each other.** They shared test databases. Every run now has its own.
- **Resetting the example data did nothing.** `--reset` was lost on the way to `server/`. It is now passed on.
- **Logging in sometimes failed during development.** `node --watch` restarted the API mid-request
  when Windows touched a library file. It now watches only `server/src`.
- **The risk list could show a decision under the wrong one.** Each decision now sits under the one
  that passes the risk to it, checked by `client/tests/impactList.test.jsx`.
- **On a phone, removing someone hid their name.** The confirmation buttons now sit on their own line.
- **Loading the example data crashed.** Only the owner's view of a team has the invite code, so the
  third person joined with none. The seed now always uses the owner's code, `--reset` also clears
  invitations, workflows and repairs, and `server/tests/seed.test.js` runs the real script.

## Scope of improvements

- Email addresses are not verified, and a forgotten password cannot be reset.
- Failed logins are counted in the server's memory. They reset when it restarts, and on Vercel each
  copy of the API counts its own.
- A person can be in one team at a time. The owner cannot leave or hand the team over.
- Everyone in a team can edit and delete all of its records.
- Two people saving at the same moment could get past the checks for loops and for records in use.
- Every request for records reads all of the team's, which suits a team's list but not a very large one.
- Nothing sends reminders. Overdue reviews only show in the app.
- Emails are sent while the check is being saved, so a slow mail server slows that request.
  There is no queue, and a failed email is only sent again when someone presses "Send again".
- Live team updates are kept in the API's memory, so they reach only people connected to the
  same server process.

## AI development experience

 AI tools were used:

- **An AI coding assistant** assisted in building the application, its tests and documents.
- **Code0**, the VS Code extension, was used to understand the code, extend the tests, add a feature
  and plan the latest features.
  It ran with GitHub Copilot as its AI provider.

Code0's work was checked separately each time, using the other assistant to compare its answers with the
source and to run the tests. Code0 was most useful for finding what the tests had missed.

### Tasks done with Code0

**1. Understand how risk spreads**

- **How it helped:** it traced how a broken assumption reaches decisions that never mention it, and
  listed every function involved. It also found that `decisionHealth` was tested across only one link.
- **What was verified:** the functions, line numbers and test cases it named match the code. Breaking
  the rule for longer chains in a separate copy still passed all 50 API tests, so the gap was real.
- **Outcome:** a missing test for the app's main rule, written in task 2.

**2. Test risk across longer chains**

- **How it helped:** it wrote a test in `server/tests/graph.test.js` with two chains of three
  decisions, one starting from a broken assumption and one from an overdue one.
- **What was verified:** the change was read line by line, and all 51 API tests passed. With the rule
  broken again in a separate copy, the new test fails, as it should.
- **Outcome:** the test was kept as written, and the gap is closed.

**3. Test the limit on request size**

- **How it helped:** it wrote the missing test for requests over the 20 KB limit, in
  `server/tests/overview.test.js`.
- **What was verified:** the test fails if the limit is raised or the error handling is removed. One
  full test run failed once while this was being checked. The new test was not the problem: 3,500
  oversized requests all got the right answer. The search did show that two test runs at once broke
  each other, which is fixed above.
- **Outcome:** the test was kept as written. All 52 API tests passed at that point.

**4. Show why a decision needs attention**

- **How it helped:** it planned and built the "Why it needs attention" section on the decision page,
  across the API and the website, with a test for each. It reused the paths the app already works out.
- **What was verified:** the change was read line by line and viewed at desktop and phone widths.
  Breaking the feature six ways in a separate copy made a test fail every time.
- **Outcome:** kept, with one correction made afterwards using the other assistant. The section also appeared
  on replaced decisions, where it said no broken assumption reached them even when one did. It is now
  hidden when there is nothing to show, and a new test covers that. All 53 API tests and 17 website
  tests passed at that point.

**5. Plan the latest features**

- **How it helped:** it planned the four latest features before they were built: repair workflows
  with their emails, live team updates, email invitations and AI workflow drafting. For each one it
  set out the parts to change across the API and the website, and the tests to write.
- **What was verified:** each plan was checked against the code before work started, and each
  feature was then built test-first with the other assistant and reviewed line by line.
- **Outcome:** all four features are merged. All 158 API tests and 52 website tests pass.
