# Governance

Patternity maintains the registry and the protected policy. Numeric GitHub identities establish authority. A record grants discovery and distribution under the author's chosen license. Authors retain ownership and describe observed evidence accurately.

## External contributions

A contribution from an external identity requires trusted validation, signed commits, namespace or repository delegation, and independent approval by an authorized maintainer on the exact head. New and updated scrolls pass the same checks. A maintainer checks scope, authorization, licensing, evidence and static screening. Changes to trusted code and registry records use separate PRs.

## Authorized maintainer self-publication

A listed maintainer may publish their own infrastructure PR, a Scroll they own in their personal GitHub namespace, or a first-party Patternity registration. Personal ownership must match the authenticated maintainer’s numeric GitHub ID. Delegation from another personal owner does not allow self-publication. Delegation and package validation still apply. Wait for the canonical trusted workflow to succeed on the exact head, then add a PR comment with exactly `EngiScrolls maintainer self-approval: FULL_HEAD_SHA`. The maintainer whose authenticated ID authored the PR and comment must merge it themselves. Use a standard GitHub merge commit. The website reports this as maintainer self-approval.

The repository uses a review-only ruleset with a bypass for the named maintainer limited to pull requests. The separate branch protection still requires a pull request, strict trusted status, signed commits and conversation resolution, and prevents deletion and force push. The publication workflow independently requires an authorized identity, the canonical successful run, immutable head-specific review or self-approval evidence, OpenPGP provenance and an exact merge tree. Direct updates beyond the pinned initial bootstrap commits fail publication. For new PRs, approval must predate the merge. A stale, edited or post-merge approval comment is invalid. If GitHub records a privileged merge of an external PR without proper independent review, publication fails and the previous Pages release remains active.

## PR #13 publication recovery

[PR #13](https://github.com/Patternity/engiscrolls/pull/13) merged at 16:17:36 UTC on December 14, 2026 without the required moderation evidence. The publication workflow correctly stopped. After checking the canonical run, exact merge tree, signatures, personal ownership and complete signed package, the same authorized maintainer recorded a [post-merge self-approval](https://github.com/Patternity/engiscrolls/pull/13#issuecomment-7711037175) at 19:20:33 UTC. This was the actual approval time.

The signed infrastructure change binds that one unedited comment, its author and timestamp to the exact PR, base, head, merge, namespace, manifest path, repository ID and source revision. Publication still checks trusted validation, the Git signatures, ownership and package integrity. The catalog labels the decision as **Maintainer self-approval**. Every later PR, including an update to LineCore LED Games, must use the normal pre-merge moderation procedure.

## Disputes and removals

Use a reviewed removal PR for material that is malicious, obsolete or no longer authorized. For a transfer, confirm current authorization privately, remove the old entry and submit a fresh one under the new stable identity. Publish a disposition without sensitive evidence. An administrator may suspend Pages during urgent incident response.
