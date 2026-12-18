# SocietyDesk

[![CI](https://github.com/DARSHAN13302/societydesk/actions/workflows/ci.yml/badge.svg)](https://github.com/DARSHAN13302/societydesk/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A secure, AI-assisted management platform for apartment societies (RWAs): complaints, notices, dues records,
documents and a document-grounded assistant, built as a full stack case study in secure software engineering.

> **Status: v0.1.x, early development.** Authentication, role-based access, audit logging and CI are implemented.
> Complaints, notices, dues, web app and AI assistant are on the roadmap. Do not store real resident data yet.

## Why this exists
Many societies run on WhatsApp groups and paper registers: complaints get buried, there is no audit trail, and personal
data is shared informally. SocietyDesk aims to give committees and residents one trustworthy, auditable place to work.

## What works today (v0.1.x)
- Invite-code registration with committee approval, login with account lockout, logout, role checks (resident, staff, committee, treasurer, admin)
- Tenant isolation (a committee can only see and approve users of its own society)
- Audit log of sensitive actions, security headers, rate limiting, structured logging
- Automated tests with a real PostgreSQL database; GitHub Actions CI runs lint, type-check, tests and the API build
- Dependabot checks npm dependencies in `apps/api` and GitHub Actions used by workflows

## Quickstart (local development)
Requirements: Git, Node.js 20+, Docker.

```bash
git clone https://github.com/DARSHAN13302/societydesk.git
cd societydesk
docker compose up -d
docker compose exec db createdb -U societydesk societydesk_test
cd apps/api
npm install
cp .env.example .env               # Windows: copy .env.example .env ; then set SESSION_SECRET to 32+ random characters
npx prisma migrate deploy          # creates the tables in the development database
DATABASE_URL=postgresql://societydesk:societydesk@localhost:5432/societydesk_test npx prisma migrate deploy
                                   # PowerShell: $env:DATABASE_URL="postgresql://societydesk:societydesk@localhost:5432/societydesk_test"; npx prisma migrate deploy
npm test                           # runs the test suite against the test database (set the same DATABASE_URL if needed)
npm run dev                        # http://localhost:3000/health
```

The API lockfile is bootstrapped by CI when it is missing: CI generates it, installs from it with `npm ci`, runs the full verification suite, and commits the tested lockfile from a separate main-branch job. After that first successful bootstrap, use `npm ci` for reproducible local installs.

## Architecture (summary)
Modular monolith (Node.js, Express, TypeScript) with PostgreSQL (pgvector planned for the assistant), Redis sessions, a Next.js
web app (planned), edge protection through Cloudflare, and observability through logs, metrics and alerts. See `docs/`.

## Documentation
Requirements report, design document, test plan, phase reports and the research protocol are in [`docs/`](docs/).

## Security
Please read [`SECURITY.md`](SECURITY.md) and report vulnerabilities privately. Security testing must only target systems you own
or are explicitly authorised to test.

## Contributing
See [`CONTRIBUTING.md`](CONTRIBUTING.md). Be kind: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

## Citing
See [`CITATION.cff`](CITATION.cff).

## License
[MIT](LICENSE)
