# Changelog
All notable changes follow [Keep a Changelog](https://keepachangelog.com) and Semantic Versioning.

## [0.1.1] - 2026-11-27
### Fixed
- Registration no longer leaks account existence through timing; duplicate registrations (including simultaneous ones) are handled safely
- Malformed JSON and oversized bodies return 4xx instead of 500
- Production refuses to start without a persistent session store
- Docker services bind to localhost only; seed script refuses to run in production
### Added
- Global API rate limit, structured logging (pino), Dockerfile, bootstrap script, deploy and backup workflows
- Repository documents: README, SECURITY, CONTRIBUTING, CODE_OF_CONDUCT, CITATION, issue templates

## [0.1.0] - 2026-11-27
### Added
- Invite-code registration with committee approval, login with lockout, logout, role-based access, audit log, CI skeleton
