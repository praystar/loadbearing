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

- Sign up, log in, and change your name or password on your profile.
- Start a team and invite people with a link. A team sees only its own records.
- Record assumptions with an owner from the team, a confidence level, a warning sign and a review date.
- Record decisions, and link them to assumptions and to earlier decisions.
- Check an assumption: it still holds, or it broke. Every check is kept as history.
- See every decision a broken assumption affects, with the path to each one.
- See why a decision needs attention, even when the cause is several decisions away.
- See what is broken, what needs a review and which assumptions hold up the most.
- Search and filter both lists.
- Links that would make a decision depend on itself are refused, and so is deleting
  anything a decision still relies on.

| An assumption and what it affects | Decisions and their health |
|---|---|
| ![Assumption page](docs/screenshots/assumption.png) | ![Decision list](docs/screenshots/decisions.png) |

The team page, where the owner invites and removes people:

![Team page with four members and an invite link](docs/screenshots/team.png)

## Technologies

| Part | Built with |
|---|---|
| Frontend | React 19, React Router 8, Vite 8, plain CSS |
| API | Node.js, Express 5, Zod 4 |
| Database | MongoDB with Mongoose 9 |
| Login | Session cookies, with passwords hashed by Node's built-in scrypt |
| Tests | Node's test runner, Supertest, Vitest, Testing Library |
| CI | GitHub Actions |

## Architecture

```mermaid
flowchart LR
  ui[React pages] -->|/api| session[Login and team check] --> routes[Routes + Zod validation]
  routes --> controllers[Controllers] --> services[Services]
  services --> graph[Impact rules]
  services --> models[Mongoose models] --> db[(MongoDB)]
```

The impact rules are plain functions that know nothing about Express or MongoDB.
[The architecture notes](docs/ARCHITECTURE.md) explain the design, the API and its limits.

## Set up

You need:

- Node.js 22.22.2 or later in version 22, 24.15 or later in version 24, or 26 and above
- MongoDB running on `127.0.0.1:27017`

```
git clone https://github.com/praystar/loadbearing.git
cd loadbearing
npm run install:all
```

The defaults work with a local MongoDB. To change the port, database or timezone,
copy `server/.env.example` to `server/.env` and edit it.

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

## Test

```
npm test
```

The API tests need MongoDB. They use their own databases, named `loadbearing_test_*`,
and remove them afterwards. There are 83 API tests and 33 website tests.

### Bugs found and fixed

**The setup command edited project files.** `npm run install:all` added the project to its own dependencies in `server/package.json` and
`client/package.json`. The cause was running `npm install --prefix` from the root script. The script
now changes into each folder instead, and a clean install leaves those files unchanged.

**Two test runs at once broke each other.** They shared the same test databases, so each deleted the
other's data. Every run now has its own, and pairs of runs pass side by side.

**Resetting the example data did nothing.** `npm run seed -- --reset` lost its `--reset` option on the
way from the main folder to `server/`. The command now passes it on.

**Logging in sometimes failed during development.** The API restarted in the middle of a request because
`node --watch` also watched `node_modules`, and Windows reported a library file as changed. `npm run dev`
now watches only `server/src`.

**The risk list could show a decision under the wrong one.** When a broken assumption affected several
branches, the list mixed them by depth. Each decision now sits under the one that passes the risk to
it, and `client/tests/impactList.test.jsx` checks this.

**On a phone, removing someone hid their name.** The two confirmation buttons squeezed the name into a
column one letter wide. They now sit on their own line. This was found by using the page at phone width.

## Known limitations

- Email addresses are not verified, and a forgotten password cannot be reset.
- Login attempts are not limited, so the app needs rate limiting before it goes on the public internet.
- A person can be in one team at a time. The owner cannot leave or hand the team over.
- Everyone in a team can edit and delete all of its records.
- Two people saving at the same moment could get past the checks for loops and for records in use.
- Every request for records reads all of the team's, which suits a team's list but not a very large one.
- Nothing sends reminders. Overdue reviews only show in the app.
