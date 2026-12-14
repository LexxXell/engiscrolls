# Governance

Patternity maintains the registry and the protected policy. Numeric GitHub identities establish authority. A record grants discovery and distribution under the author's chosen license. Authors retain ownership and describe observed evidence accurately.

## External contributions

A contribution from an external identity requires trusted validation, signed commits, namespace or repository delegation, and independent approval by an authorized maintainer on the exact head. New and updated scrolls pass the same checks. A maintainer checks scope, authorization, licensing, evidence and static screening. Changes to trusted code and registry records use separate PRs.

## Authorized maintainer self-publication

A listed maintainer may publish their own infrastructure PR or first-party Patternity registration. Delegation and package validation still apply. Wait for the canonical trusted workflow to succeed on the exact head, then add a PR comment with exactly `EngiScrolls maintainer self-approval: FULL_HEAD_SHA`. The maintainer whose authenticated ID authored the PR and comment must merge it themselves. Use a standard GitHub merge commit. The website reports this as maintainer self-approval.

The repository uses a review-only ruleset with a bypass for the named maintainer limited to pull requests. The separate branch protection still requires a pull request, strict trusted status, signed commits and conversation resolution, and prevents deletion and force push. The publication workflow independently requires an authorized identity, the canonical successful run, immutable head-specific review or self-approval evidence, OpenPGP provenance and an exact merge tree. Direct updates beyond the pinned initial bootstrap commits fail publication. A stale or edited approval comment is invalid. If GitHub records a privileged merge of an external PR without proper independent review, publication fails and the previous Pages release remains active.

## Disputes and removals

Use a reviewed removal PR for material that is malicious, obsolete or no longer authorized. For a transfer, confirm current authorization privately, remove the old entry and submit a fresh one under the new stable identity. Publish a disposition without sensitive evidence. An administrator may suspend Pages during urgent incident response.
