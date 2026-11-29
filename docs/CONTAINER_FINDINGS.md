# Initial backend container findings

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

## Remediation work to follow

Review all 24 advisory IDs against Debian/upstream records and actual application use. Remove unnecessary runtime packages, assess a smaller supported runtime/base image, and apply available supported fixes. If an advisory is genuinely inapplicable, document the concrete reasoning and review it before adding any narrow VEX/ignore exception, with an owner and expiry. Do not enable `only-fixed` or blanket `wont-fix` suppression merely to turn the check green.

The GitHub Actions run retains SARIF and image identity metadata so subsequent scans can be inspected independently of this historical snapshot. CI scans newly built images; it does not certify the artifact already deployed on Railway.
