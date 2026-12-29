# Security scanning

The `Security scanning` workflow checks pull requests targeting `main`, pushes to `main`, and the default branch every Monday at 06:17 UTC. It can also be started manually after the workflow exists on the default branch. Standard GitHub-hosted Linux runners are free for this public repository.

## Checkov: ready without an account

`Checkov configuration scan` installs the pinned Checkov 3.4.11 CLI from a fully hashed wheel-only dependency lock and scans Dockerfile and GitHub Actions configuration using local open-source policies. No Prisma Cloud or Bridgecrew account, API key, or paid subscription is used. Downloading platform policies is disabled. Scanner findings appear in the workflow log, and any failed check fails the job. There is no soft-fail, blanket suppression, or initial baseline to hide findings.

This Checkov job is configuration scanning. A separate Grype job below scans built backend image packages for known vulnerabilities, and Sonar covers supported static application-code analysis. These checks do not provide Prisma Cloud's full platform or cloud/runtime posture monitoring.

To reproduce locally, in a separate virtual environment:

```sh
python -m pip install --only-binary :all: --require-hashes -r .github/requirements/checkov.txt
checkov --directory . --config-file .checkov.yml
```

The initial scan found a missing Docker HEALTHCHECK and missing explicit workflow token permissions. Those are fixed. The Docker health check uses the existing health endpoint and respects the deployment's `PORT` setting. GitHub Actions dependencies are pinned to verified full commit SHAs, and checkout does not persist repository credentials. Review scanner/dependency versions periodically; pinned versions do not update automatically.

## Built backend container vulnerability scan

The existing `Backend Docker Build` workflow builds the Linux AMD64 image from `paranoia-backend/Dockerfile` with `--pull`, then scans that local image with the free, open-source Grype scanner through a commit-pinned Anchore action. This inspects the packaged Wolfi OS and installed Python dependencies for known vulnerabilities, rather than just inspecting Dockerfile instructions. No Anchore account, Prisma subscription, registry upload, or third-party API secret is required.

- Runs on backend/workflow changes in PRs targeting `main` and pushes to `main`, plus every Monday at 06:43 UTC and manually once the workflow is on the default branch.
- Fails the existing `build-and-smoke-test` check for **high or critical** findings, including unfixed findings. Other severities remain visible in the report. Scanner errors also fail the job. No ignore list, baseline, VEX exception, or `only-fixed` filter has been added.
- Uploads the SARIF findings to **GitHub → Security and quality → Code scanning**, under the `backend-container` category. The upload runs even when vulnerabilities fail the scan. The upload action uses the built-in `GITHUB_TOKEN`; only this job receives `security-events: write`. PR-triggered code-scanning uploads are supported even when the workflow token is otherwise read-only, as on fork/Dependabot PRs. `pull_request_target` is not used.
- Retains the SARIF report and image inspection metadata in the Actions artifact `backend-container-scan` for seven days, including on a failed scan. A scanner failure before producing a report remains a failure and may leave only image metadata.
- Runs the packaged application's PostgreSQL tests and health smoke test only after the vulnerability scan and report steps succeed. The smoke test exercises the default shell-free command with a nondefault Railway-style `PORT`. Require `build-and-smoke-test` in branch protection to prevent merging a failing image.

If SARIF upload is rejected because code scanning is disabled, enable the public repository's code scanning/security analysis settings and rerun the job. Reports in Actions are still useful, but a failed upload is not silently ignored. Lower-severity findings can be triaged from the report without changing the high/critical failure threshold.

The scheduled job rebuilds from the digest-pinned Chainguard builder and installs current signed Wolfi runtime packages into an empty filesystem. Dependabot tracks the builder. Review the CPython version and source SHA-256 separately when Python publishes security updates. Both container tests use the disposable PostgreSQL service. The image omits SQLite, including the FTS5 code affected by CVE-2026-154739 and CVE-2026-154740. Local coverage still uses SQLite.

This job does **not** monitor or update an already-running Railway deployment. CI scans the image it builds from the repository; digest-pinned bases and hash-verified dependencies reduce drift, but Railway still builds its own artifact. Guaranteeing that Railway runs the exact scanned artifact would require publishing and deploying that final image by digest, which is not configured here. This scan also does not cover the frontend's npm dependencies, active API attacks, or cloud/runtime posture.

To reproduce locally after starting Docker/Colima and installing [Grype](https://oss.anchore.com/docs/installation/):

```sh
docker build --platform linux/amd64 --pull -t paranoia-backend ./paranoia-backend
grype docker:paranoia-backend --fail-on high
```

The [initial scan, remediation, and remaining lower-severity findings](CONTAINER_FINDINGS.md) are recorded separately. The remediated local image has no high/critical matches; a future red vulnerability gate requires reviewing new findings rather than disabling the check.

The pinned scan action currently bundles Grype v0.122.1. Its binary version stays pinned with the action while vulnerability advisories are updated by Grype. Review scanner updates regularly.

## SonarQube Cloud: secretless setup

This workflow uses GitHub OpenID Connect (OIDC), not a stored analysis secret. The Sonar authentication action exchanges the job's GitHub identity for an analysis credential scoped to the one project bound to this repository, valid for 30 minutes. Organization and project keys are discovered from that binding automatically. The credential is passed only to the scanner step; it is not exported to every later step. Only the Sonar job has `id-token: write`; Checkov and the other workflows remain read-only.

1. Sign in to [SonarQube Cloud](https://sonarcloud.io) with GitHub (or use [the US instance](https://sonarqube.us) or [the Australian instance](https://sonarqube.au) if that is where you want the project). Import `jonesconnor/paranoia` as a **public** project under a free eligible plan. Bind this GitHub repository to exactly one Sonar project covering both application directories; do not create separate Sonar projects for the frontend and backend.
2. As a Sonar organization admin, open **Administration → Organization settings → Analysis → Analysis method** and enable **secretless analysis for GitHub Actions**. This enables the GitHub-identity-to-project exchange; the repository must be correctly bound through Sonar's GitHub integration.
3. In the project's analysis setup, select **GitHub Actions** and the secretless option. Under the project's **Administration → Analysis Method**, disable **Automatic Analysis** if enabled. CI-based and automatic analysis must not both run for the same project. The organization's secretless authentication setting and the project's Automatic Analysis setting are separate controls.
4. For an EU project, no GitHub secrets or repository variables are required. For a US or Australian project, open [GitHub → Settings → Secrets and variables → Actions → Variables](https://github.com/jonesconnor/paranoia/settings/variables/actions) and add `SONAR_REGION` with value `us` or `au` respectively. The workflow defaults to `eu` when this variable is absent. No `SONAR_HOST_URL` is needed.
5. **Do not create a `SONAR_TOKEN` secret.** `SONAR_ORGANIZATION` and `SONAR_PROJECT_KEY` variables from the older token-based instructions are no longer read. If you already created a long-lived token, remove its GitHub secret and revoke the token in Sonar after verifying the first successful OIDC-based analysis.

If organization opt-in or repository binding is missing, authentication fails explicitly. There is no fallback to a long-lived token and no silent success without a scan. If the repository is accidentally bound to multiple Sonar projects, authentication fails rather than guessing; keep the single-project binding for this setup.

## First run and merge protection

1. Merge the workflow changes into `main` so push, scheduled and manual runs are available. PR checks can run before merge, but Sonar needs an initial `main` analysis as its comparison baseline. Avoid relying on a manual feature-branch run if your free plan only permits main-branch and PR analysis.
2. In GitHub's **Actions → Security scanning**, select **Run workflow**, choosing `main`, or let the merge's push trigger it.
3. Confirm `Checkov configuration scan` and `SonarQube analysis and quality gate` both complete. Read Checkov findings in Actions and Sonar findings in the linked Sonar project. The Sonar scanner waits up to five minutes for the quality gate and fails if the gate fails; uploading a report alone is not treated as a passing result.
4. After both checks have appeared, configure a GitHub branch ruleset/protection for `main` to require these two checks before merging. A failed Action does not itself prevent someone merging without a repository rule. Require the existing application verification job as well if that is your policy.

The scanner analyzes Python, TypeScript/JavaScript, CSS and workflow source supported by the service, excludes generated/dependency/public-asset directories, and classifies the test directories separately. Before authenticating, the Sonar job runs backend tests with coverage.py and frontend security/UI tests with Vitest/V8. It requires both Cobertura XML and LCOV reports to exist, and the scanner imports them using the paths in `sonar-project.properties`. Generated coverage artifacts are not committed. Existing PostgreSQL integration checks remain in the application verification job; the coverage job uses isolated SQLite test databases. Sonar's chosen quality gate may flag insufficient coverage, bugs or maintainability issues as well as security findings. Review and fix those findings rather than weakening the gate just to turn it green. Marking security hotspots reviewed still requires a real review in Sonar's UI.

## Public-repository pull requests

Checkov runs without service secrets for all pull requests, including forks. Sonar analysis is intentionally skipped for fork pull requests because GitHub does not grant the required OIDC permission there. Dependabot-triggered runs are also skipped as a conservative policy. Those PRs are not covered by this Sonar job before merge; the subsequent trusted `main` push is scanned. A skipped job can satisfy GitHub required-check rules, so this is a deliberate coverage limitation, not identity verification of contributions. Review external changes accordingly.

The workflow uses `pull_request`, never `pull_request_target`, to avoid granting untrusted PR code elevated analysis access. Adding fork Sonar coverage later needs a separately reviewed design. Sonar receives the analyzed repository source and findings; no real passwords, user-submitted handoffs, or production database contents are involved in CI.

## References

- [SonarQube Cloud GitHub Actions setup](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/ci-based-analysis/github-actions-for-sonarcloud)
- [SonarQube Cloud secretless GitHub setup](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/ci-based-analysis/github-actions-for-sonarcloud/secretless-github)
- [SonarQube Cloud connection/region parameters](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/analysis-parameters/parameters-not-settable-in-ui)
- [Checkov documentation](https://www.checkov.io/)
- [Anchore container scan action](https://github.com/anchore/scan-action)
- [GitHub SARIF upload permissions](https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/resource-not-accessible)
- [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage)

## Dependency installation and coverage maintenance

CI installs Python distributions with `--only-binary :all:` and `--require-hashes` to reject source-build scripts and unverified distributions. Application versions are maintained in `paranoia-backend/requirements.in`; scanner and coverage inputs live in `.github/requirements/*.in`. Their generated `.txt` locks contain resolved versions and distribution hashes. Regenerate application/coverage locks with `uv pip compile --generate-hashes --only-binary :all: --python-version 3.15 --python-platform x86_64-unknown-linux-gnu INPUT.in -o OUTPUT.txt` and review dependency changes. Checkov remains isolated on Python 3.12, so use that version for its lock. The existing application lock's versions and hashes also validate the Python 3.15 wheels, as verified by both the container build and CI; its header records the original generation command. The Docker image consumes the same hashed application lock. npm uses `npm ci --ignore-scripts` and the committed lockfile, so package lifecycle hooks are not run during installation.

To reproduce coverage from the repository root after installing the application dependencies and `.github/requirements/coverage.txt` in a virtual environment:

```sh
PYTHONPATH=paranoia-backend paranoia-backend/.venv/bin/python -m coverage run --rcfile=paranoia-backend/.coveragerc -m pytest paranoia-backend/tests -q
paranoia-backend/.venv/bin/python -m coverage xml --rcfile=paranoia-backend/.coveragerc
cd paranoia-frontend
npm ci --ignore-scripts
npm run test:coverage
```

The reports include untouched legacy UI components as well as the new handoff code. Overall repository coverage can therefore be lower than coverage on the PR's new code; the Sonar quality gate evaluates the latter. Tests exercise actual encryption failure modes, API privacy/error handling, create/reveal/clear behavior, navigation races, browser security headers, and API concurrency/expiry. The 80% new-code coverage gate and A security-rating requirement are retained.
