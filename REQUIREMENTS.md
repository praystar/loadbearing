# LabSlot: requirements checklist

Tracks every requirement in the Frigga Cloud Software Developer Intern task.
A box is ticked only once the item has been done **and** checked.

## Problem and scope

Shared lab equipment is often booked over chat or on paper, so two people turn up
for the same machine. LabSlot shows each item's free hours and makes
double-booking impossible at the database level.

**Workflows**

1. Add, edit, search, filter and retire equipment.
2. Open an item, pick a date, see free and taken hours, and book.
3. Review bookings, filter them and cancel one, which frees its hours.
4. See today's load and the most-used equipment on a dashboard.

**Booking rules**

| Rule | Value |
|---|---|
| Opening hours | 08:00 to 20:00, in one-hour slots |
| Longest booking | 4 hours |
| How far ahead | 30 days |
| Not allowed | Past hours, equipment in maintenance, retired equipment |

## 1. Application development

- [ ] Practical problem identified
- [ ] Core features and workflows defined
- [ ] React frontend
- [ ] Node.js and Express API
- [ ] MongoDB storage
- [ ] Validation and error handling
- [ ] Functional and easy to use

## 2. Code quality

- [ ] Structured, maintainable architecture
- [ ] Clean code with consistent conventions
- [ ] API handling and database integration
- [ ] Common errors handled

## 3. Testing and debugging

- [ ] Major workflows tested
- [ ] Bugs found and fixed
- [ ] API responses and database operations validated
- [ ] Known limitations documented

## 4. Code0 (must be done by the author, inside VS Code)

- [ ] A supported agent CLI installed and signed in
- [ ] Code0 installed and signed in, repository indexed
- [ ] 3 to 5 real activities completed and logged in `docs/CODE0_LOG.md`
- [ ] Each entry says how it helped, what was verified and the outcome

## 5. GitHub and README

- [ ] Public GitHub repository
- [ ] Project name and description
- [ ] Features and functionality
- [ ] Technologies used
- [ ] Application architecture
- [ ] Setup and installation instructions
- [ ] Instructions to run the application
- [ ] Screenshots or short demonstration
- [ ] AI development experience (how Code0 was used)
- [ ] 3 to 5 specific Code0 tasks

## 6. Submission

- [ ] Fresh clone installs, tests and runs
- [ ] Author can explain every component (see `docs/ARCHITECTURE.md`)
- [ ] Submission address confirmed with Frigga Cloud
- [ ] Repository link sent within 72 hours of the email
