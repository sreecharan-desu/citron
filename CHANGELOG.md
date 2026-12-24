# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- Viewer rename through `renameDocumentAction` now returns a forbidden result instead of throwing, and the document title stays unchanged. Owners and editors can still rename.

### Added
- Open-source project docs: contributing guide, security policy, code of conduct, and this changelog.
- README now covers install, local Postgres, configuration, run, and test commands without production secrets.

## [0.1.0] - 2026-11-03

First public application snapshot.

### Added
- Email/password accounts with signed HTTP-only session cookies.
- Create, rename, delete, and share documents with owner, editor, and viewer roles.
- TipTap editor with Markdown/plain-text upload, debounced autosave, and snapshot polling.
- Local setup against Postgres, synthetic demo users, Vitest coverage, and GitHub Actions CI.

### Fixed
- Redirect paths reject control characters.
- Concurrent content saves no longer silently overwrite: writes require `expectedUpdatedAt`, and a stale version returns `409`.
- Invalid TipTap JSON, including unknown nodes and documents nested past the depth limit, is rejected with `400`.
- Autosave no longer drops in-flight edits, and Markdown import keeps nested list items.

[Unreleased]: https://github.com/sreecharan-desu/citron/compare/f9cf374...HEAD
[0.1.0]: https://github.com/sreecharan-desu/citron/commit/f9cf374
