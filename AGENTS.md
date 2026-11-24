# Project rules — dsh-home-sync

Applies to this repository only. Release governance and cross-session coordination live outside it; this file records the commands, packaging boundaries and protections that are specific to this project.

## Commands

```powershell
npm run check          # syntax of lib/*.js plus README validation
npm run check:docs     # README UTF-8, language links, code fences
npm test               # full suite: node --test test/*.test.mjs
npm pack --pack-destination dist
```

Tests must not touch a real DSH home. They use temporary directories, synthetic files and local Git remotes; browser tests use a temporary Chrome or Edge profile and skip when no browser is found.

## Packaging boundary

`package.json` ships only the `files` allowlist: `lib`, `cordis.patch.yml`, `README.md`, `README.zh-CN.md`, `LICENSE`.

Excluded from the archive: `test/`, `scripts/`, `.gitignore`, `.gitattributes`, `.editorconfig`, this file, and everything `.gitignore` covers (`dist/`, `audit/`, the root review reports `DSH插件*.md`).

`prepack` runs `check:docs`; keep it enabled and never pack with `--ignore-scripts`. After packing, confirm the archive lists only the allowlisted files before treating it as a candidate.

## Data protection

- Never commit a real DSH home: no settings values, credentials, sessions, chat exports or personal paths.
- Public docs use placeholders such as `{{CHECKOUT_PATH}}` and `{{VERSION}}`; never a local directory from the machine that wrote them.
- Keep commit identity on the noreply address, and keep absolute paths, usernames and tokens out of README, tests and fixtures. Fixture addresses stay on reserved example domains.
- Credentials and sessions are excluded by the synchronization allowlist. Do not widen that list or relax the pre-push audit without a test that covers the change.

## Release and rollback

- The version lives in `package.json` and tags are `v<version>`; the README points at tags or npm and does not pin a version.
- A release candidate is the real `.tgz` produced by `npm pack`. Record its file list and SHA-256 before publishing; a dry run is not a candidate.
- Rollback: reinstall the previous verified npm version by exact version, then restart DSH web and check that the panel loads. Keep settings, history, backups and the synchronized Git repository in place. Do not republish an existing version.
- Unpublishing, history rewrites, tag changes and credential rotation need separate authorization.

## Documents

- [README.md](README.md), [README.zh-CN.md](README.zh-CN.md), [LICENSE](LICENSE), [package.json](package.json)
