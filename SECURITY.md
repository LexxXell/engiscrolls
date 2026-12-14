# Security

Use [private vulnerability reporting](https://github.com/Patternity/engiscrolls/security/advisories/new) for exploitable flaws, malicious content, and sensitive evidence. Use public issues for ordinary product defects.

Scrolls are hostile data until reviewed and remain subject to the operator's authorization. Checks validate provenance, format and scope signals. Reviewers assess engineering and security context. Hashes and signatures establish integrity and provenance. Runtime behavior, safety and hardware compatibility require separate evidence.

The trusted base workflow reads objects from the exact PR head without checking out or executing any of its files. The workflow token can record a status but has read-only content permissions. Git arguments come from validated IDs and static values. The workflow never receives AI provider secrets. Source retrieval is bounded and limited to GitHub API requests. Markdown raw HTML and images are suppressed and links are constrained to HTTPS. Scroll text stays inert until an operator deliberately gives it to an agent.

The production build independently verifies main history, exact merged PR heads, approvals for those heads, source identity and content. Unavailable revisions, invalid signatures and unexpected source changes fail publication and preserve the last successful Pages release. Report urgent removals privately so maintainers can coordinate mitigation, including temporary suspension of Pages if a replacement deployment is blocked.

## Complete package handling

The validator walks every Git tree under the approved package root and recomputes tree and blob identifiers. Its UTF-8, size, mode, path, archive and opaque-payload checks operate on data only. Safe SVG assets use a strict XML element and attribute allowlist. The browser only requests approved package SVGs. ZIP and inventory checksums give operators an independent integrity check. Scripts and source remain inert and can be inspected before any authorized execution.

Moderation evidence distinguishes independent approval from an attributable personal or first-party maintainer self-approval. The publication job checks the canonical workflow run and exact PR head independently. Static screening looks for risk indicators. AI review remains advisory and is not performed by the default deployment.
