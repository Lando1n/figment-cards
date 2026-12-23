---
name: release-ci
description: GitHub workflows, SHA pinning, Dependabot, releases, and required checks in this repo. Use for any .github/workflows change or release question.
---

# Release and CI in this repo

## Workflows at a glance

- `tests.yaml` runs on pushes and PRs to `main`: checkout, Node 22, `npm ci`, build, check that `dist/hass-cards.js` matches the build, then `npm run test:cards`.
- `hacs.yml` runs the HACS validation action on pushes and PRs with category `plugin`.

Required checks before any merge: `🧪 Tests` and `🏪 Validate HACS`. The assisting agent merges after they pass, one task per PR.

## Pinning policy

- Every third-party action is pinned to a full commit SHA with the version as a trailing comment, for example `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`.
- Dependabot updates pinned action SHAs and their comments together. Never switch to floating refs like `@main` or `@v7`.
- Pin `hacs/action` to a release SHA too; do not use `@main`.

## Runners

- `ubuntu-slim` for Node jobs such as tests.
- `ubuntu-latest` for Docker-based actions such as HACS validation.

## Dependabot

- Config lives in `.github/dependabot.yml`: weekly updates for `github-actions` and `npm`, max 5 open PRs each.
- The maintainer merges Dependabot PRs manually after required checks pass. There is deliberately no auto-merge workflow because auto-merging external updates concentrates supply-chain risk. Confirm with the user before adding one.

## Releases

There is no release workflow yet. HACS installs a plugin from the default branch when the repository has no releases. Once cards are ready for versioned releases, add a workflow that tags a release and attaches `dist/hass-cards.js` so HACS can install the tagged asset. Keep the asset filename `hass-cards.js` to match `hacs.json` and the repository name.
