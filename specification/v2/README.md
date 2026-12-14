# EngiScroll 2.0.0

EngiScrolls publishes versioned specifications, indexes approved entries, validates integrity and provenance, moderates submissions, renders documentation and distributes immutable packages. Human operators and authorized agents do the engineering. EngiScroll Onboarding teaches agents how to package future knowledge. The registry has no authoring editor, executable scroll language or execution service.

## Package layout

Use a directory named for the manifest ID when installing as an Agent Skill. A Git repository may hold several packages, each with a separate root.

| Required file | Responsibility |
| --- | --- |
| scroll.json | Package manifest, version, authors, license and resource declarations |
| SKILL.md | Agent Skills entrypoint with concise routing and completion conditions |
| SCROLL.md | Engineering methodology, scope, verification, acceptance and limitations |
| AGENTS.md | Operating instructions for an agent handling the package |
| README.md | Human-facing description and canonical public page |
| LICENSE | Package redistribution terms and any applicable notices |
| requirements.json | Environment, tools, dependencies and capabilities the operator may authorize |

Optional files include CLAUDE.md, inputs.schema.json, Markdown references, SVG assets, text source, scripts, native manifests and lockfiles, templates, tests, and sanitized evidence. Keep installed dependencies, build output and local execution records outside the approved package root. Use . as the registry root only when the entire repository tree is a package.

## Versions and validation

The manifest declares schemaVersion 2.0.0 and the exact canonical $schema URL. Its version field is the scroll's own SemVer. The registry record independently uses schemaVersion 2 and identifies the package root and full Git SHA. Requirements and optional execution records have their own 1.0.0 contracts. Schema revisions get new immutable URLs. Existing versions keep their meanings and rendering behavior. The registry uses trusted local schemas and never retrieves an author-specified schema. Input schemas are inert documentation and checked against Draft 2020-12 without resolving external references.

- Manifest: https://patternity.github.io/engiscrolls/schemas/manifest/2.0.0/schema.json
- Registry: https://patternity.github.io/engiscrolls/schemas/registry/2/schema.json
- Requirements: https://patternity.github.io/engiscrolls/schemas/requirements/1.0.0/schema.json
- Execution: https://patternity.github.io/engiscrolls/schemas/execution/1.0.0/schema.json

Package paths use case-distinct ASCII names with letters or digits at the start of each segment, then letters, digits, dot, underscore or hyphen. Maximum path length is 180 characters and depth is eight segments. Reject trailing dots, Windows reserved device names, installed dependencies, hidden paths, path traversal and ambiguous normalization. Markdown may link from one package file to another using relative links resolved within the package root. Use explicit HTTPS for external links and package-local SVG for illustrations. All referenced local resources must be present.

Each package may have up to 96 files, 256 KiB per file and 2 MiB total. Files must be regular Git blobs with valid UTF-8. Symlinks, submodules, binaries, opaque encoded data, compiled outputs, nested archives and unexpected Git object types are forbidden. Source scripts are delivered as inert files. Include a dependency manifest and lockfile where appropriate, and specify the toolchain and external dependencies. Text heuristics catch common payload encodings and control characters but cannot mechanically detect all obfuscation. Maintainers still inspect the content and its licensing.

## Rendering and distribution

| Capability | Manifest 1.0.0 | Manifest 2.0.0 |
| --- | --- | --- |
| Canonical public document | SCROLL.md | README.md |
| Ordinary Markdown and fenced code | Yes | Yes |
| Tables and recognized code highlighting | No | Yes |
| Package-local SVG and cover | No | Yes |
| Raw HTML, scripts, custom CSS, frames, video and Mermaid rendering | Disabled | Disabled |

SVG is restricted to basic shapes, text and non-interactive presentation attributes. Script, external resources, style, events, animation and embedded markup are forbidden. The Pages build emits only validated SVG separately for rendering. The complete package ZIP is generated from verified file bytes at the approved revision. The archive has a SHA-256 checksum and a sorted inventory with a digest and byte size for every file. Its static URL includes the approved Git SHA and archive digest. Review scope and verify integrity before using the package. Registry approval and signatures do not establish engineering correctness or safety.

The legacy two-file specification and schema remain accessible. Existing legacy entries retain their original presentation.

## Agent use

For one-time use, select **Copy for Agent**, paste into your AI agent and describe your task. Select **Copy Link** to share the public EngiScroll URL instead. The link identifies the approved revision, package, checksum, inventory and skill entrypoint without JavaScript. An agent with the necessary permissions retrieves the approved ZIP, verifies its checksum and inventory, extracts it into an authorized location, checks the requirements and reads SKILL.md. If a capability is unavailable, the agent asks for the specific help it needs. **Download Package** is available for offline use. **View Source** opens the approved Git revision. Installation is optional and requires a deliberate operator choice. For a project skill, place the reviewed folder under .agents/skills/ on Codex or .claude/skills/ on Claude Code. Codex user-wide discovery uses ~/.agents/skills/ and Claude Code local personal discovery uses ~/.claude/skills/. Prefer project scope and consult vendor documentation for cloud or organization-managed settings. Other Agent Skills runtimes use their own discovery paths. A Claude project can reference @AGENTS.md in CLAUDE.md separately. Runtime-specific behavior should be described as verified only when actually tested.

- Agent Skills: https://agentskills.io/specification
- Codex: https://developers.openai.com/codex/skills
- Claude Code skills: https://code.claude.com/docs/en/skills
- Claude Code memory and imports: https://code.claude.com/docs/en/memory

## Community and agent permissions

Follow the [community and agent operations guide](community.md) for EngiScroll Feedback, project attribution and account-bound local permissions. Authenticated social actions belong to GitHub.

## Optional execution handoff

The operator may create .engiscroll/execution.json, inputs.json, PLAN.md, PROGRESS.md, HANDOFF.md and REPORT.md in the authorized workspace. Store execution state outside a package root. The optional schema records scroll identity, version, pinned revision, archive digest, status, milestones, evidence and time. HANDOFF.md records the objective, environment, decisions, changed files, actual results, unsuccessful approaches, remaining work, risks and the next action. Do not copy secrets or sensitive user data into these files. Do not commit them without authorization. A new agent can read the handoff, re-establish scope with the operator and continue without conversation history.
