# Architecture

## Layers

| Layer | Folder | Job |
|---|---|---|
| Routes | `server/src/routes` | Match a URL, validate the input, call a controller |
| Middleware | `server/src/middleware` | Find who is signed in, check the input, turn errors into responses |
| Controllers | `server/src/controllers` | Turn a request into a service call and a status code |
| Services | `server/src/services` | Apply the rules that need the database |
| Domain | `server/src/domain` | Work out impact, health and loops from plain objects |
| Models | `server/src/models` | Describe what MongoDB stores |

In the client, `pages` are screens, `components` are shared pieces, `hooks` load data
and run forms, and `api.js` is the only file that calls the server. `hooks/useAccount.jsx`
holds who is signed in, and `components/Gates.jsx` decides which pages they can open.

## Data

A **user** has a name, email, password hash and one team, or none. A **team** has a name,
an owner and an invite code. A **session** links a hashed token to a user until it expires.

Every assumption and decision stores its `team` and the id of the person who owns it.

An **assumption** has a statement, owner, confidence, warning sign (`signpost`),
review date, status and a list of checks.

A **decision** has a title, reason (`choice`), owner, status, and two lists of ids:
`assumptions` it rests on, and earlier decisions it `dependsOn`.

Links are stored on the decision only. Storing them on both sides would mean two
places to update, and they could disagree.

## Accounts and teams

- **Passwords** are hashed with scrypt and a random salt. The hash is left out of every
  query unless it is asked for by name.
- **Logging in** creates a random token. The browser keeps it in a cookie that page scripts
  cannot read, and the database keeps only its hash. Sessions last 30 days.
- **Other sites** cannot make changes with someone's cookie, because it is `SameSite=Lax`.
- **Changing a password** ends every other session of that account.
- **Every search for records includes the team.** A record from another team gives the same
  404 as one that does not exist.
- **Invites** are links with a long random code. Anyone with the link can join. The owner can
  replace it, and removing someone replaces it automatically.
- **When someone leaves**, their records stay with the team under their name. The next person
  to edit one has to choose a current member as its owner.

## How impact is worked out

`findImpact` in `server/src/domain/graph.js`:

1. Start with the active decisions that rest directly on the assumption.
2. Add the active decisions that depend on those, then the ones that depend on them.
3. Skip any decision already found, and remember the path to each new one.

This is a breadth-first search, so the first path found to a decision is the shortest.
A superseded decision is no longer in force, so the search stops there.

From that come the two labels:

| Label | Values |
|---|---|
| Assumption state | `broken`; `overdue` once the review date has passed; otherwise `holding` |
| Decision health | `at-risk` if a broken assumption reaches it; `unverified` if an overdue one does; otherwise `sound` |

## Choices and their costs

| Choice | Why | Cost |
|---|---|---|
| Sessions in the database, not signed tokens (JWT) | Logging out or changing a password takes effect at once | One extra lookup on each request |
| Join by link, not by email | Needs no mail service | Whoever has the link can join, so it can be replaced |
| Work out health when reading, never store it | A stored label goes stale: an assumption becomes overdue overnight with no write | Each request reads all of the team's records |
| Search in JavaScript, not with MongoDB's `$graphLookup` | The rules can be tested without a database and the path is easy to keep | Suits hundreds of records, not hundreds of thousands |
| Review dates are `YYYY-MM-DD` text | A calendar day means the same in every timezone, and the text sorts by date | "Today" needs a configured timezone |
| Checks live inside the assumption | They are always read with it, and one update saves the check and the new status together | A very long history would make a large document |
| Validate in the browser and on the server | The browser gives quick feedback; the server is the one that protects the data | Two sets of rules to keep in step |
| A custom `useApi` hook, no data library | The app only needs to load, reload and cancel | No shared cache between pages |

## API

| Method and path | Does |
|---|---|
| `GET /api/health` | Says the API is up |
| `POST /api/account` | Signs up and logs in |
| `GET`, `PATCH /api/account` | Reads your account or changes your name |
| `PUT /api/account/password` | Changes your password |
| `POST`, `DELETE /api/session` | Logs in, logs out |
| `GET`, `POST /api/team` | Reads your team or starts one |
| `POST /api/team/join` | Joins a team with an invite code |
| `POST /api/team/invite` | Replaces the invite link (owner only) |
| `DELETE /api/team/members/:id` | Removes someone (owner only), or leaves the team |
| `GET /api/invites/:code` | Names the team an invite is for |
| `GET /api/overview` | Counts, broken assumptions with their impact, reviews due, biggest loads |
| `GET /api/assumptions?search=&state=` | Lists assumptions |
| `POST /api/assumptions` | Adds one |
| `GET`, `PUT`, `DELETE /api/assumptions/:id` | Reads, changes or deletes one |
| `POST /api/assumptions/:id/checks` | Records that it held or broke |
| `GET /api/assumptions/:id/impact` | Lists affected decisions with paths |
| `GET /api/decisions?search=&health=` | Lists decisions |
| `POST /api/decisions` | Adds one |
| `GET`, `PUT`, `DELETE /api/decisions/:id` | Reads, changes or deletes one |

Signing up, logging in, logging out, reading an invite and the health check are open to
everyone. The rest need a login, and the overview, assumptions and decisions also need a team.

Every error has the same shape:

```json
{ "error": { "code": "BAD_REQUEST", "message": "Some fields are invalid", "details": [{ "field": "title", "message": "Title is required" }] } }
```

| Code | Status | When |
|---|---|---|
| `BAD_REQUEST` | 400 | The input is invalid |
| `NOT_SIGNED_IN` | 401 | There is no session, or it has ended |
| `WRONG_LOGIN` | 401 | The email and password do not match |
| `NO_TEAM` | 403 | Using records before joining a team |
| `OWNER_ONLY` | 403 | Only the team owner can do this |
| `NOT_FOUND` | 404 | No such record or address |
| `EMAIL_TAKEN` | 409 | The email already has an account |
| `ALREADY_IN_TEAM` | 409 | Starting or joining a second team |
| `OWNER_CANNOT_LEAVE` | 409 | The owner tries to leave their team |
| `IN_USE` | 409 | Deleting something a decision relies on |
| `DEPENDENCY_LOOP` | 409 | A decision would depend on itself |
| `TOO_LARGE` | 413 | The request body is over 20 KB |
| `INTERNAL_ERROR` | 500 | Anything unexpected; details go to the server log only |

## Known limits

- **Login attempts are not limited.** Someone could keep guessing passwords. Add rate limiting
  before putting the app on the public internet.
- **Emails are not verified, and passwords cannot be reset.** Both need a mail service. Signing up
  also reveals whether an email already has an account.
- **One team per person.** The owner cannot leave or hand the team over, and all members can
  edit and delete every record.
- **Checks before a write are not locked.** Two people saving at the same moment could
  create a loop, or link to a record as it is deleted. The impact search skips decisions
  it has already seen, so a loop cannot hang it. A MongoDB transaction would close the gap.
- **All of a team's records are read on each request**, as explained above.
- **No reminders.** Overdue reviews appear on the overview; nothing is emailed.
