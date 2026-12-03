# SkyMap Ontario · Project handbook

> Engineering checkpoint · 2026-12-03. Not a live status monitor. Existing release files and README remain authoritative.

## Product and current state

Ontario point weather, radar, forecasts and visit planning.

**Documented version:** 40.0.2

**Evidence:** Forecast intelligence run succeeded Dec 3. A later build-and-deploy run failed at the existing source validation gate: an Ontario Central Time visit did not preserve 4 PM local time. Android packaging and deployment were skipped. [Failed run](https://github.com/rbt4/skymapontario/actions/runs/47126663919).

[Workflow history](https://github.com/rbt4/skymapontario/actions/runs/47065125307) · [Repository](https://github.com/rbt4/skymapontario)

## Source and operations

- [`README.md`](README.md)
- [`BUILD_RECOVERY.md`](BUILD_RECOVERY.md)
- [`app/`](app/)
- [`android/`](android/)
- [`verification/`](verification/)
- [`version.json`](version.json)

## Next milestone

Verify release version and APK checksum; test missing precipitation and late forecast sources. Public signing key does not establish exclusive publisher identity.

## Release acceptance criteria

- [ ] Confirm source version, build and distribution identity agree.
- [ ] Confirm relevant CI completed for the exact release commit.
- [ ] Test the real supported user flow, including errors and recovery.
- [ ] Check privacy, data continuity, update integrity and rollback.
- [ ] Update user-facing release notes and documentation; record verification evidence.

## Maintenance policy

Keep product documentation in this repository. Do not replace working code to simplify presentation. Separate verified results from proposed features; avoid silent version changes and preserve historical commits. Use the existing release process for product changes.
