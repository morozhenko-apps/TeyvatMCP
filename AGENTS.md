# TeyvatMCP engineering contract

## Start work

Fetch remote refs on every start or resume. Read this file, the [documentation index](docs/README.md),
relevant contracts, open issues and source at the same origin/dev revision.
Check the working tree and other worktrees. Create a dedicated task branch from verified
origin/dev. Reuse an existing branch only for its unfinished task. Preserve concurrent edits.
Keep code and documentation in separate commits. Write code, logs and documentation in English.

## Boundaries

One configured owner and game account per deployment. Keep provider adapters, normalized data, cache, credential handling and MCP transport separable. Only explicitly allowlisted reads; no game actions or arbitrary provider endpoints. No personal identifiers, production data, credentials,
machine paths, private deployment details or task diaries in the repository.
Use synthetic fixtures and stable error codes. Never log raw exceptions, bodies,
account identifiers, provider URLs, cookies or tokens. See [security policy](SECURITY.md).

## Delivery

Run focused tests during work and the full relevant suite at the final gate.
Add regression cases for behavior changes. Document intent and rollback before
changing architecture or persistence. Keep required checks intact. No manual CI
dispatch, repeated polling or external writes for routine validation.
Use PRs into dev. Never rewrite permanent branches or change protection settings.
An authorized merge into dev does not authorize promotion, tags or deployment.
Follow the [release contract](docs/RELEASE_CONTRACT.md). Keep this full file identical
on both branches at promotion. Report the exact revision, evidence, remaining risks and checks.

After an authorized merge fetch remote state and verify integration including squash merges.
Only clean up the task branch after checking its head, other worktrees, dependent work,
local changes and open PRs. Preserve any uncertain or unmerged ref. Never bulk-delete.

## Repository hygiene and publication rules

- AGENTS.md is the sole repository-wide agent instruction file. Do not create AGENT.md, another agent guide or duplicate handbook. Keep only enduring instructions and links here; no task progress, historical checkpoints, release receipts, test counts, commit lists, CI run IDs, consumed approvals or infrastructure inventories. Technical contracts, durable decisions, current open risks and minimal acceptance evidence belong in their canonical topic owners.

- Never generate full repository dumps, rolling snapshots or copies of ignored/local state for routine handoffs. Preserve necessary product fixtures, provenance and release evidence without copying raw agent work logs or creating a report per run.

- Keep provider metadata to necessary logical roles, required configuration variable names and concise acceptance outcomes. Do not duplicate account/project/resource/deployment identifiers, audience values, service identities, private topology, personal paths or credential custody details in docs, comments, examples, commits, ordinary logs, attachments or replies. Preserve required executable configuration without duplication. Use existing approved restricted custody for indispensable sensitive evidence; never request secret values or private identifiers in chat, create unapproved credentials or broaden permissions to bypass missing access.

- For operational telemetry and diagnostics, collect only the minimum necessary bounded, redacted event categories, status and aggregate evidence. Do not emit raw sensitive payloads, private identifiers, credentials or arbitrary provider/exception bodies in ordinary logs. Preserve authorized product data, necessary test evidence and required security audit controls; report actual redaction gaps rather than hiding failures.

These rules bind agents, contributors and automated processes. Preserve existing
engineering, Mode A/Mode B, architecture, testing and release requirements.

- One subject has one canonical document. Update its current contract and status
  in place. Do not add session journals, intermediate reports, CI/run histories,
  command transcripts or duplicate handoffs. Create a document only for a distinct
  durable contract, decision or necessary instruction. Consolidate/remove obsolete
  material after preserving decisions, open risks, necessary reproduction evidence
  and live links/anchors; do not move unnecessary content into archive folders.
- Issues are a product backlog: one concrete defect or missing capability, impact,
  safe reproduction, expected/actual behavior, acceptance and current status.
  Closed Issues retain the problem, concise result and material verification limits.
  PRs describe the resulting change and relevant validation. Update only when the
  result changes; close completed/obsolete operational work without hiding defects.
- Never publish agent prompts/transcripts, owner operational requests, unnecessary
  internal architecture discussions, raw terminal/diagnostic logs, repeated CI
  histories, exhaustive commit/build lists or private maintenance/release procedures
  in Issues, PRs, comments or other public material.
- Review code/comments/config, documentation, Wiki, Issues, PRs, Discussions,
  commit messages, release notes, CI logs/artifacts, screenshots and attachments.
  Exclude personal machine/user names and paths, private addresses/device IDs,
  private or unrelated projects, runner/server/storage topology, cloud resource
  and account identifiers, credential names/custody details without a necessary
  public integration purpose, secret values, PII, sensitive diagnostics and
  instructions for exploiting unfixed vulnerabilities. Do not remove required
  runtime configuration as a documentation cleanup.
- Preserve public product URLs, supported platforms, necessary setup/development
  instructions, authorship, licensing, useful contributions and upstream attribution.
  Store necessary sensitive audit/operational evidence only in an approved private
  security record or restricted storage. Never store secret values in Git, even
  private Git. Keep only the smallest useful reproducibility evidence.
- Before every commit or external update, inspect actual text, staged diff and
  attachments for exposure, duplication, stale/unverified claims and unnecessary
  infrastructure references. Stop spreading an actual exposure and notify the
  owner without quoting secret values; identify required revocation/rotation.
- Cleanup authority covers only verified owner-authored unnecessary material.
  Preserve third-party reports, useful discussion and contributions; obtain separate
  permission before deleting/rewriting them. Preserve necessary conclusions in
  their canonical owner before removing comments, and retain referenced Issue IDs.
- Check historical edits, Git history, old CI logs/artifacts and release notes
  separately. Editing or closing current records does not erase old revisions,
  clones, caches or notifications. Record inaccessible/remaining surfaces. Never
  force-push, rewrite shared history or delete releases/tags without separate
  authorization. Verify authorship and exact scope before any authorized deletion.
- Hygiene never weakens implementation, tests/coverage, reproducibility, risk
  analysis, known limitations, artifact integrity or release gates. Source checks,
  compilation, tests, advisory results and actual runtime acceptance are separate
  evidence; never report an unexecuted gate as passed.
- Audit every applicable dependency stack, including runtime, development, tests,
  build, packaging, deployment, CI and retained legacy tools. Use current advisories;
  distinguish version matches from reachable product impact. Record dependency
  paths, severity, fixed versions, upgrade risks and regression requirements in the
  private security record. Apply scoped compatible fixes, update affected lockfiles
  and re-audit; do not use blind upgrades, unjustified overrides or hidden findings.
- Review architecture-relevant source risks and CI least privilege, Action pinning,
  untrusted execution, secrets and artifact integrity. Do not add periodic workflows,
  external services or automatic checks without authorization; never disable required
  protections for a green result. Prefer controlled local review at least monthly,
  before release, after material dependency/CI/architecture/security changes and on
  relevant advisories. Review cadence does not authorize scheduled automation.
- Keep dated scope, checked revisions, tools/versions, confirmed findings, fixes,
  residuals, verification limits and next actions in the existing approved private
  security record. Do not publish detailed audit findings or add a report per run.
  Completion requires the applicable stable gates and explicit current/historical
  coverage; disclose missing evidence and known flaky checks separately.
