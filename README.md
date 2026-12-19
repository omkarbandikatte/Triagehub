# TriageHub

**An incident and issue tracker for small engineering teams, built on the MERN stack.**

Small teams often track bugs and production incidents in chat threads or spreadsheets. Work gets lost there: nobody knows who owns an issue, what state it's in, or how long it has been open. TriageHub gives each issue an owner, a priority and a status that follows a defined workflow, plus an activity history that records every change.

---

## Features

- **Accounts and roles.** Register and sign in with JWT authentication. The first account becomes the **admin** and every later account is a **member**. Passwords are hashed with bcrypt.
- **Projects.** Group tickets by project. Each project has a short key (`API`, `WEB`) and a member list that controls who can see it. The owner or an admin can edit or archive a project.
- **Tickets.** Each ticket has a title, description, priority, assignee, due date and tags. Tickets get readable references such as `API-12`. The numbers come from an atomic counter, so two tickets created at the same moment never share a number.
- **Status workflow.** Statuses form a small state machine (`open → in_progress → resolved → closed`, plus `blocked`, with reopen paths). The server rejects illegal moves, and the UI only offers the moves that are allowed.
- **Activity log.** Every change to status, priority, assignee, due date, title, description or tags is recorded with who made it and when.
- **Comments.** Members can discuss a ticket. A comment can be deleted by its author or an admin.
- **Two views: List and Board.** The list works like GitHub Issues: status and priority icons, labels, who opened it and when, assignee. The board works like Jira: drag a card to another status column. While you drag, columns the card isn't allowed to move to are dimmed and locked. The card moves straight away and moves back if the server rejects the change.
- **Command palette (`Ctrl+K`).** Search issues as you type, jump to any page or project board, or create an issue, all from the keyboard (arrow keys, Enter, Esc).
- **Keyboard shortcuts.** `C` files a new issue, `[` collapses or expands the sidebar, and `Ctrl+Enter` submits forms and comments.
- **Search, filter, sort, paginate.** Filter by project, several statuses, several priorities, or assignee ("me" or unassigned). Search by title or paste a reference like `API-12`. Sort by real severity (not alphabetically). Filters live in the URL, so any view can be bookmarked.
- **Dashboard.** Shows active tickets, tickets assigned to you, overdue tickets, mean time to resolve, breakdowns by status and priority, and recently updated tickets.
- **Access control.** Members only see projects they belong to. Another team's project returns `404`, so its existence isn't revealed. Only the reporter, the project owner or an admin can delete a ticket.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 6, Vite, Tailwind CSS v4, Geist + Geist Mono fonts (self-hosted via Fontsource) |
| UI components | [React Bits](https://reactbits.dev) (Aurora, ShinyText, SpotlightCard, CountUp), shadcn/ui-style primitives, lucide icons, `motion` animations, `@dnd-kit/core` drag and drop |
| Backend | Node.js, Express 4 |
| Database | MongoDB with Mongoose 8 |
| Validation | Zod (request and env validation) + Mongoose schema validation |
| Auth & security | JSON Web Tokens, bcryptjs, helmet, CORS allow-list, rate limiting on auth routes |
| Testing | Jest, Supertest, mongodb-memory-server |
| Tooling | npm workspaces, nodemon, concurrently, Docker Compose (local MongoDB) |

## Architecture

```
triagehub/
├── docker-compose.yml        # local MongoDB
├── package.json              # npm workspaces + root scripts
├── server/
│   ├── seed/seed.js          # demo data
│   ├── tests/                # Jest + Supertest API tests (in-memory MongoDB)
│   └── src/
│       ├── index.js          # starts DB connection + HTTP server, graceful shutdown
│       ├── app.js            # builds the Express app (imported by tests)
│       ├── config/           # env validation (zod), DB connection
│       ├── routes/           # URL → validation → controller
│       ├── validators/       # zod schemas for body/query/params
│       ├── middleware/       # auth, validate, notFound, errorHandler
│       ├── controllers/      # HTTP in/out only
│       ├── services/         # business rules: access control, workflow, counters
│       ├── models/           # Mongoose schemas + indexes
│       └── utils/            # ApiError, asyncHandler, constants (status machine)
└── client/
    └── src/
        ├── api/              # fetch wrapper + one function per endpoint
        ├── context/          # AuthContext (token, current user)
        ├── hooks/            # useApi (loading/error/race-safe), useDebounce
        ├── components/
        │   ├── ui/           # design system: Button, Input, Dialog, Badges, Avatar, Toast...
        │   ├── reactbits/    # components copied from React Bits (see Credits)
        │   ├── IssueBoard.jsx  # Kanban board with drag and drop
        │   └── IssueList.jsx   # GitHub-style issue rows
        ├── lib/utils.js      # cn() class merging, date helpers
        ├── pages/            # Dashboard, Projects, Tickets (list/board), TicketDetail, Login, Register
        └── styles/index.css  # Tailwind entry + design tokens
```

**Request flow:** `route → validate(zod) → authenticate → controller → service → model`. If anything throws, it goes to one `errorHandler`. That handler maps Mongoose validation errors, cast errors, duplicate keys and bad JSON to clean `4xx` responses, all with the same shape:

```json
{ "success": false, "error": { "message": "Validation failed", "details": [{ "field": "body.title", "message": "Title must be at least 5 characters" }] } }
```

Controllers stay thin. The rules live in `services/`: who may see what, which status changes are allowed, ticket numbering and the activity log. That keeps them in one place and easy to test.

### Data model

- **User**: name, email (unique), password hash (never returned), role
- **Project**: key (unique), name, description, owner, members[], `ticketCounter`, archived
- **Ticket**: project, number (unique per project), title, description, status, priority, `priorityRank`, reporter, assignee, tags, dueDate, resolvedAt, activity[]
- **Comment**: ticket, author, body

### API

All routes are under `/api`. Every route except `health`, `auth/register` and `auth/login` needs `Authorization: Bearer <token>`.

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness check |
| POST | `/auth/register` | Create account → `{ user, token }` |
| POST | `/auth/login` | Sign in → `{ user, token }` |
| GET | `/auth/me` | Current user |
| GET | `/users` | User directory (for member and assignee pickers) |
| GET | `/dashboard?project=` | Summary statistics |
| GET / POST | `/projects` | List (`page, limit, search, includeArchived`) / create |
| GET / PATCH | `/projects/:id` | Get / update (owner or admin) |
| GET / POST | `/tickets` | List (`project, status*, priority*, assignee, search, sort, page, limit`) / create |
| GET / PATCH / DELETE | `/tickets/:id` | Get (includes `allowedTransitions`) / update / delete |
| GET / POST | `/tickets/:id/comments` | List / add comments |
| DELETE | `/comments/:id` | Delete comment (author or admin) |

`*` = may be repeated, e.g. `?status=open&status=blocked`.

## Getting started

### Prerequisites

- Node.js **18.18+** (developed on Node 20)
- MongoDB. Use one of these:
  - **Docker:** `npm run db:up` starts MongoDB 7 on `localhost:27017`
  - **MongoDB Atlas:** a free cluster. Put its connection string in `MONGO_URI`
  - A local `mongod` install

### Installation

```bash
git clone https://github.com/omkarbandikatte/Triagehub.git
cd Triagehub
npm install                          # installs server + client (npm workspaces)
cp server/.env.example server/.env   # then edit if needed
```

`server/.env`:

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/triagehub` | Required |
| `JWT_SECRET` | — | Required, at least 16 characters. Use a long random string |
| `JWT_EXPIRES_IN` | `7d` | |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated list of allowed origins |

The server checks these on startup and exits with a clear message if any are missing or invalid.

### Run

```bash
npm run db:up    # (optional) start MongoDB in Docker
npm run seed     # (optional) load demo data; WIPES existing data
npm run dev      # API on http://localhost:5000, web app on http://localhost:5173
```

Open http://localhost:5173. With seeded data, sign in as:

| Email | Password | Role |
|---|---|---|
| admin@triagehub.dev | password123 | admin |
| priya@triagehub.dev | password123 | member (owns API project) |
| sam@triagehub.dev | password123 | member (owns WEB project) |

Without seed data, just register. The first account becomes admin.

### Production build

```bash
npm run build    # builds client/dist
npm start        # runs the API (serve client/dist with any static host)
```

## Testing

```bash
npm test
```

The API tests use **Jest + Supertest** against a throwaway **in-memory MongoDB**, so no database setup is needed. They cover:

- **Auth:** first user becomes admin, a role sent by the client is ignored, password hashing, duplicate email (409), login with the same error for an unknown email and a wrong password, rejection of missing, bad and revoked tokens
- **Projects:** member-only visibility, admins see everything, 404 for other teams' projects, owner/admin-only edits, the owner always stays a member, archive filter
- **Tickets:** sequential numbering, including **10 concurrent creates with no duplicate numbers**; validation; legal and illegal status transitions; `resolvedAt` set and cleared; activity log entries; unchanged values aren't logged; assignee must be a project member; priority sort is by severity; multi-value filters; search by reference; regex characters treated literally; pagination; delete permissions and comment cleanup
- **Comments:** empty comments rejected, outsiders blocked, author/admin-only delete
- **Dashboard:** counts limited to visible projects, overdue count, mean time to resolve, empty state
- **Errors:** JSON 404 for unknown routes, 400 for malformed JSON, 400 for malformed ids

## Screenshots

**Dashboard**: stat cards (React Bits SpotlightCard + CountUp), issues by status, active issues by priority
![Dashboard](docs/screenshots/dashboard.png)

**Board**: drag cards between status columns; columns the card can't move to are locked while dragging
![Board while dragging](docs/screenshots/board-drag.png)

**Issue list**: GitHub-style rows with status, priority, labels, due date and assignee
![Issue list](docs/screenshots/tickets.png)

**Issue detail**: timeline of description, comments and changes, with a properties panel and the allowed status moves
![Issue detail](docs/screenshots/ticket-detail.png)

**Command palette** (`Ctrl+K`): live issue search plus quick navigation
![Command palette](docs/screenshots/command-palette.png)

| Sign in (React Bits Aurora) | Projects | Collapsed sidebar (`[`) |
|---|---|---|
| ![Login](docs/screenshots/login.png) | ![Projects](docs/screenshots/projects.png) | ![Collapsed sidebar](docs/screenshots/sidebar-collapsed.png) |

### Design notes

- **Two themes in one screen.** The sidebar is dark and the workspace is light, modelled on Linear, Jira and GitHub Issues. Every colour is a CSS variable, and adding the `theme-dark` class to an element switches everything inside it to the dark values. That class is on the sidebar, the sign-in image panel, toasts and tooltips. No component needs its own dark version.
- **Typeface.** The UI uses [Geist](https://vercel.com/font), a font built for interfaces, and issue references like `API-12` use Geist Mono. Both are bundled with the app, so there are no requests to a font CDN.
- **Motion.** Pages fade in on navigation. The sidebar highlight, the List/Board switch and the selected palette row slide from one item to the next. List rows animate in one after another, cards lift slightly on hover, and buttons press in when clicked. The sidebar animates open and closed and remembers its state. All motion is turned off for users who have reduced motion enabled in their system settings.
- **Borders and depth.** White surfaces have thin borders and a very light shadow. Board columns are soft grey with white cards. Dialogs, the palette and the card you're dragging get a stronger shadow.
- **Status colours are checked for colour blindness, once per theme.** The light set was validated against white and the dark set against the dark panel. Both pass the colour-vision check and 3:1 contrast. In both, every pair of neighbouring statuses stays distinguishable for deuteranopia, protanopia and tritanopia. Each status also always shows an icon and a label, so colour is never the only signal.
- **Priority** uses Jira-style signal bars (1–3), plus a warning icon for critical.

## AI development experience (Code0)

> _Fill in this section from your own Code0 sessions. For each activity: what you asked Code0, how it helped, what **you** checked independently, and the outcome._

| # | Activity | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | _e.g. Understanding the existing codebase_ | | | |
| 2 | _e.g. Designing the ticket status state machine_ | | | |
| 3 | _e.g. Writing API tests_ | | | |
| 4 | _e.g. Debugging an issue_ | | | |
| 5 | _e.g. Refactoring / code review_ | | | |

## Design decisions

- **Status changes are enforced on the server.** The UI hides illegal moves, but the API is the real gatekeeper. A client sending `open → resolved` directly gets a `400` that lists the allowed moves.
- **Atomic ticket numbers.** `$inc` on `Project.ticketCounter` inside `findOneAndUpdate`, backed by a unique `{project, number}` index. Reading "max number + 1" would hand out duplicates under concurrency (there's a test for this).
- **`priorityRank`.** Sorting the priority string would give `critical < high < low < medium`. A numeric copy, set in a pre-validate hook, makes severity sorting correct and indexable.
- **404 instead of 403 for projects you can't see.** This avoids confirming that a private project id exists.
- **The user is re-read on every request.** A deleted account or a role change takes effect immediately instead of when the token expires.
- **Strict input handling.** Zod strips unknown fields, so clients can't set `reporter`, `number`, `resolvedAt` and so on. Search input is regex-escaped.

## Known limitations

- **No password reset or email verification.** Out of scope for this assessment.
- **JWT is stored in `localStorage`.** That's simple, but readable by any script running on the page. A production version would use httpOnly cookies with CSRF protection.
- **Tokens can't be revoked early.** Signing out clears the client. A stolen token stays valid until it expires (deleting the user does block it).
- **No real-time updates.** Other users' changes appear after a refresh. WebSockets or SSE would fix this.
- **No role-management UI.** To promote a user to admin, change `role` in the database.
- **Ticket deletion uses a transaction only on a replica set.** On a standalone MongoDB (e.g. the Docker setup) the comment and ticket deletes run in sequence without a transaction.
- **The search box is a case-insensitive substring match on titles.** That's fine at this scale. A large dataset would want MongoDB Atlas Search or a text index.
- **Frontend tests are not included.** Testing focuses on the API, where the business rules live. The UI was checked by hand, plus a headless-browser pass that screenshotted every screen.
- **The board loads up to 100 issues** (the API's maximum page size) and shows a notice when there are more. Narrowing the filters shows the rest.
- **The board doesn't save a manual order within a column.** Cards are sorted by priority (or the chosen sort), not by where you drop them.

## Credits

- UI components from **[React Bits](https://reactbits.dev)** by David Haz ([source](https://github.com/DavidHDev/react-bits), MIT + Commons Clause): `Aurora`, `ShinyText`, `SpotlightCard`, `CountUp`. They're copied into `client/src/components/reactbits/`, with a source note at the top of each file. Only `SpotlightCard` was changed: its built-in padding and corner radius were removed so each page can set its own.
- Icons: [lucide](https://lucide.dev). Drag and drop: [dnd-kit](https://dndkit.com).

## License

MIT
