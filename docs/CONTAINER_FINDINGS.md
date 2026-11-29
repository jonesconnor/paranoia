# Backend container findings and remediation

## Remediated image: 2026-11-29

The backend now uses the public Chainguard minimal Python runtime and matching development image, both pinned by digest in the Dockerfile. These contain Python 3.15.2. The application dependencies remain pinned to the same versions and install from hash-verified binary wheels. Build tools stay in the builder stage; pip is removed from the copied virtual environment. The runtime has no shell, runs as UID 65532, and starts Uvicorn through a Python entrypoint that honors Railway's `PORT` without enabling access logs.

The final local AMD64 image, `paranoia-backend:remediated`, scanned with Grype v0.122.1 and the same database as the original image:

| Severity | Original Debian image | Remediated image |
| --- | ---: | ---: |
| Critical | 0 | 0 |
| High | 82 | 0 |
| Medium | 79 | 3 |
| Low | 13 | 2 |
| Negligible | 55 | 1 |
| Unknown | 7 | 0 |

Counts represent package/advisory matches. The original 24 High advisory IDs no longer match the replacement image. This is a runtime/package replacement, not a scanner exclusion: no ignore list, VEX, baseline, severity adjustment, or unfixed-only filter is configured. Grype recognizes the replacement as Wolfi and scans its installed OS packages as well as the application wheels. Updated Alpine and Debian Bookworm candidates were also scanned and rejected because they retained High findings.

All 32 backend/startup tests pass in the final image. The workflow additionally runs PostgreSQL/concurrency tests using the packaged Python and wheels and exercises the default command on a nondefault port. The local HTTP test verifies the server runs as nonroot without a shell or pip. No deployment has been performed by these changes.

### Remaining findings

The scanner lists no fixed versions for these six remaining matches. They remain visible in SARIF; they are not declared harmless or suppressed. Review vendor updates weekly through the scheduled scan and grouped Docker Dependabot PRs. Both builder and runtime pins must remain on compatible Python releases. Do not move production to a prerelease Python merely to satisfy version matching.

| Advisory | Package | Installed version | Severity |
| --- | --- | --- | --- |
| [CVE-2026-121758](https://nvd.nist.gov/vuln/detail/CVE-2026-121758) | `glibc-2.44` | `2.44-r31` | Medium |
| [CVE-2026-124024](https://nvd.nist.gov/vuln/detail/CVE-2026-124024) | `glibc-2.44` | `2.44-r31` | Medium |
| [CVE-2026-115559](https://nvd.nist.gov/vuln/detail/CVE-2026-115559) | `python-3.15` | `3.15.2_git20261127-r0` | Medium |
| [CVE-2026-126765](https://nvd.nist.gov/vuln/detail/CVE-2026-126765) | `glibc-2.44` | `2.44-r31` | Low |
| [CVE-2026-16052](https://nvd.nist.gov/vuln/detail/CVE-2026-16052) | `python-3.15` | `3.15.2_git20261127-r0` | Low |
| [CVE-2026-19552](https://nvd.nist.gov/vuln/detail/CVE-2026-19552) | `python-3.15` | `3.15.2_git20261127-r0` | Negligible |

Sources: [Chainguard Python runtime and multistage build documentation](https://images.chainguard.dev/directory/image/python/overview), local Grype reports, and the historical Debian advisory links below. A passing high/critical gate does not mean the image contains no vulnerabilities.

## Historical initial scan

Snapshot: 2026-11-29. This records the initial local Grype v0.122.1 scan of the Linux AMD64 backend image built from the repository Dockerfile with a freshly pulled `python:3.12-slim` base. It is a triage record, not an assertion that every matching advisory is exploitable by the application. Findings change as images and advisory data change.

The scan completed and exited with status 2 because the configured `--fail-on high` threshold was reached. It reported **82 high-severity package/advisory matches across 24 distinct advisory IDs**, no critical matches, plus 79 medium, 13 low, 55 negligible, and 7 unknown-severity matches. Every high-severity match is on a Debian package and is marked `wont-fix` with no fixed version in this scan database. That scanner fix-state label does not establish exploitability or constitute vendor approval to ignore it.

The local scan was also repeated using the explicit Docker input ID `sha256:6ab221cb4ba498dd637de592502521cf1806fda2ed4179f9a9c559db132ec04e`, with the same finding counts. CI records the image identity from its own build and passes that immutable Docker ID to the scanner.

The image passed an actual server startup and HTTP health test under Colima. No vulnerability exclusions, severity reductions, `only-fixed` filtering, or baseline suppression have been applied. With this image and advisory data, the CI vulnerability gate is expected to fail.

## Examples requiring context

- [CVE-2026-124709](https://security-tracker.debian.org/tracker/CVE-2026-124709) concerns OpenSSL QUIC server stream state. Debian marks the affected trixie version vulnerable and the update postponed; the advisory describes low-severity resource exhaustion. The Grype match is high severity. Review whether the affected feature is present and used; do not interpret the package match alone as proof of an exploitable FastAPI endpoint.
- [CVE-2026-84243](https://security-tracker.debian.org/tracker/CVE-2026-84243) concerns glibc gettext behavior involving attacker-controlled environment/locale settings and crafted files. Debian marks it a minor issue for trixie. Review whether those preconditions can occur across this application’s trust boundaries.
- [CVE-2025-69720](https://security-tracker.debian.org/tracker/CVE-2025-69720) concerns the ncurses `infocmp` CLI tool; Debian classifies the stable-release issue as minor. Review executable presence and reachability rather than treating every ncurses library match as equivalent.

## High-severity matches

| Advisory | Matching Debian binary packages |
| --- | --- |
| [CVE-2025-69720](https://security-tracker.debian.org/tracker/CVE-2025-69720) | `libncursesw6`, `libtinfo6`, `ncurses-base`, `ncurses-bin` |
| [CVE-2026-102010](https://security-tracker.debian.org/tracker/CVE-2026-102010) | `gcc-14-base`, `libgcc-s1`, `libstdc++6` |
| [CVE-2026-107493](https://security-tracker.debian.org/tracker/CVE-2026-107493) | `libssl3t64`, `openssl`, `openssl-provider-legacy` |
| [CVE-2026-107494](https://security-tracker.debian.org/tracker/CVE-2026-107494) | `libssl3t64`, `openssl`, `openssl-provider-legacy` |
| [CVE-2026-107496](https://security-tracker.debian.org/tracker/CVE-2026-107496) | `libssl3t64`, `openssl`, `openssl-provider-legacy` |
| [CVE-2026-119373](https://security-tracker.debian.org/tracker/CVE-2026-119373) | `libsqlite3-0` |
| [CVE-2026-119374](https://security-tracker.debian.org/tracker/CVE-2026-119374) | `libsqlite3-0` |
| [CVE-2026-119379](https://security-tracker.debian.org/tracker/CVE-2026-119379) | `libsqlite3-0` |
| [CVE-2026-121482](https://security-tracker.debian.org/tracker/CVE-2026-121482) | `libssl3t64`, `openssl`, `openssl-provider-legacy` |
| [CVE-2026-124709](https://security-tracker.debian.org/tracker/CVE-2026-124709) | `libssl3t64`, `openssl`, `openssl-provider-legacy` |
| [CVE-2026-54369](https://security-tracker.debian.org/tracker/CVE-2026-54369) | `libacl1` |
| [CVE-2026-54370](https://security-tracker.debian.org/tracker/CVE-2026-54370) | `libacl1` |
| [CVE-2026-76642](https://security-tracker.debian.org/tracker/CVE-2026-76642) | `bsdutils`, `libblkid1`, `liblastlog2-2`, `libmount1`, `libsmartcols1`, `libuuid1`, `login`, `mount`, `util-linux` |
| [CVE-2026-78408](https://security-tracker.debian.org/tracker/CVE-2026-78408) | `bsdutils`, `libblkid1`, `liblastlog2-2`, `libmount1`, `libsmartcols1`, `libuuid1`, `login`, `mount`, `util-linux` |
| [CVE-2026-78409](https://security-tracker.debian.org/tracker/CVE-2026-78409) | `bsdutils`, `libblkid1`, `liblastlog2-2`, `libmount1`, `libsmartcols1`, `libuuid1`, `login`, `mount`, `util-linux` |
| [CVE-2026-78410](https://security-tracker.debian.org/tracker/CVE-2026-78410) | `bsdutils`, `libblkid1`, `liblastlog2-2`, `libmount1`, `libsmartcols1`, `libuuid1`, `login`, `mount`, `util-linux` |
| [CVE-2026-82560](https://security-tracker.debian.org/tracker/CVE-2026-82560) | `perl-base` |
| [CVE-2026-84243](https://security-tracker.debian.org/tracker/CVE-2026-84243) | `libc-bin`, `libc6` |
| [CVE-2026-84786](https://security-tracker.debian.org/tracker/CVE-2026-84786) | `libssl3t64`, `openssl`, `openssl-provider-legacy` |
| [CVE-2026-88823](https://security-tracker.debian.org/tracker/CVE-2026-88823) | `libssl3t64`, `openssl`, `openssl-provider-legacy` |
| [CVE-2026-9538](https://security-tracker.debian.org/tracker/CVE-2026-9538) | `perl-base` |
| [CVE-2026-95619](https://security-tracker.debian.org/tracker/CVE-2026-95619) | `gcc-14-base`, `libgcc-s1`, `libstdc++6` |
| [CVE-2026-95691](https://security-tracker.debian.org/tracker/CVE-2026-95691) | `libssl3t64`, `openssl`, `openssl-provider-legacy` |
| [CVE-2026-95692](https://security-tracker.debian.org/tracker/CVE-2026-95692) | `libssl3t64`, `openssl`, `openssl-provider-legacy` |

## Historical triage guidance

Review all 24 advisory IDs against Debian/upstream records and actual application use. Remove unnecessary runtime packages, assess a smaller supported runtime/base image, and apply available supported fixes. If an advisory is genuinely inapplicable, document the concrete reasoning and review it before adding any narrow VEX/ignore exception, with an owner and expiry. Do not enable `only-fixed` or blanket `wont-fix` suppression merely to turn the check green.

The GitHub Actions run retains SARIF and image identity metadata so subsequent scans can be inspected independently of this historical snapshot. CI scans newly built images; it does not certify the artifact already deployed on Railway.
