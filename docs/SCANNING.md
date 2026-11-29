# Security scanning

The `Security scanning` workflow checks pull requests targeting `main`, pushes to `main`, and the default branch every Monday at 06:17 UTC. It can also be started manually after the workflow exists on the default branch. Standard GitHub-hosted Linux runners are free for this public repository.

## Checkov: ready without an account

`Checkov configuration scan` installs the pinned Checkov 3.4.11 CLI and scans Dockerfile and GitHub Actions configuration using local open-source policies. No Prisma Cloud or Bridgecrew account, API key, or paid subscription is used. Downloading platform policies is disabled. Scanner findings appear in the workflow log, and any failed check fails the job. There is no soft-fail, blanket suppression, or initial baseline to hide findings.

This is configuration scanning, not Prisma Cloud's full platform, cloud/runtime posture monitoring, or package/container CVE scanning. Dependencies and application code require their own checks; the Sonar job below covers supported static application-code analysis.

To reproduce locally, in a separate virtual environment:

```sh
python -m pip install checkov==3.4.11
checkov --directory . --config-file .checkov.yml
```

The initial scan found a missing Docker HEALTHCHECK and missing explicit workflow token permissions. Those are fixed. The Docker health check uses the existing health endpoint and respects the deployment's `PORT` setting. GitHub Actions dependencies are pinned to verified full commit SHAs, and checkout does not persist repository credentials. Review scanner/dependency versions periodically; pinned versions do not update automatically.

## SonarQube Cloud: one-time account setup

1. Sign in to [SonarQube Cloud](https://sonarcloud.io) with GitHub (or use [the US instance](https://sonarqube.us) if that is where you want the project). Connect only the repository access you need. Import `jonesconnor/paranoia` as a **public** project under a free eligible plan. Treat the two application directories as one analysis project; do not enable Sonar's separate-project monorepo setup.
2. In the project's analysis setup, select **GitHub Actions**. Under **Administration → Analysis Method**, disable **Automatic Analysis** if it is enabled. CI-based and automatic analysis must not both run for the same project.
3. Copy the **organization key** and **project key** from Sonar's setup/project information. These are identifiers, not secrets; organization display names are not necessarily organization keys.
4. Generate an analysis token using Sonar's setup flow or account Security settings. Give it the narrowest available analysis permissions and a suitable expiration. Save it directly as the repository secret described below. Do not paste it into chat, commit it, or place it in an ordinary repository variable.
5. Open [GitHub → Settings → Secrets and variables → Actions](https://github.com/jonesconnor/paranoia/settings/secrets/actions) and configure:

| Kind | Name | Value |
| --- | --- | --- |
| Repository secret | `SONAR_TOKEN` | The Sonar analysis token |
| Repository variable | `SONAR_ORGANIZATION` | Your Sonar organization key |
| Repository variable | `SONAR_PROJECT_KEY` | Your Sonar project key |
| Optional repository variable | `SONAR_REGION` | `us` for the US instance; omit or leave empty for EU |

The variables are on the **Variables** tab beside **Secrets**. No `SONAR_HOST_URL` is required for this modern Cloud scanner. There is no need to give the workflow a personal GitHub token; the Sonar/GitHub integration handles PR decoration.

Until the required settings exist, the Sonar job deliberately fails with an actionable setup error. It does not silently skip analysis and report success. Token expiry, missing Execute Analysis permission, wrong region, or a project/organization mismatch will cause a real failure.

## First run and merge protection

1. Merge the workflow changes into `main` so push, scheduled and manual runs are available. PR checks can run before merge, but Sonar needs an initial `main` analysis as its comparison baseline. Avoid relying on a manual feature-branch run if your free plan only permits main-branch and PR analysis.
2. In GitHub's **Actions → Security scanning**, select **Run workflow**, choosing `main`, or let the merge's push trigger it.
3. Confirm `Checkov configuration scan` and `SonarQube analysis and quality gate` both complete. Read Checkov findings in Actions and Sonar findings in the linked Sonar project. The Sonar scanner waits up to five minutes for the quality gate and fails if the gate fails; uploading a report alone is not treated as a passing result.
4. After both checks have appeared, configure a GitHub branch ruleset/protection for `main` to require these two checks before merging. A failed Action does not itself prevent someone merging without a repository rule. Require the existing application verification job as well if that is your policy.

The scanner analyzes Python, TypeScript/JavaScript, CSS and workflow source supported by the service, excludes generated/dependency/public-asset directories, and classifies the test directories separately. No test coverage reports are generated/imported by this change. Sonar's chosen quality gate may flag insufficient coverage, bugs or maintainability issues as well as security findings. Review and fix those findings rather than weakening the gate just to turn it green. Marking security hotspots reviewed still requires a real review in Sonar's UI.

## Public-repository pull requests

Checkov runs without service secrets for all pull requests, including forks. Sonar analysis is intentionally skipped for fork pull requests and Dependabot-triggered runs because repository secrets are unavailable there. Those PRs are not covered by this Sonar job before merge; the subsequent trusted `main` push is scanned. A skipped job can satisfy GitHub required-check rules, so this is a deliberate coverage limitation, not identity verification of contributions. Review external changes accordingly.

The workflow uses `pull_request`, never `pull_request_target`, to avoid granting a token-bearing workflow elevated access to untrusted PR code. Adding fork Sonar coverage later needs a separately reviewed design. Sonar receives the analyzed repository source and findings; no real passwords, user-submitted handoffs, or production database contents are involved in CI.

## References

- [SonarQube Cloud GitHub Actions setup](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/ci-based-analysis/github-actions-for-sonarcloud)
- [SonarQube Cloud connection/region parameters](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/analysis-parameters/parameters-not-settable-in-ui)
- [Checkov documentation](https://www.checkov.io/)
- [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage)
