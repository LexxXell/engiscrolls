# Engineering Scroll 1.0.0

An Engineering Scroll is a self-contained, agent-facing Markdown document and adjacent versioned JSON metadata. Both can be used without a website or proprietary runtime. The specification and templates are available under the platform MIT license.

```text
author-repository/
  SCROLL.md
  scroll.json
  README.md
  LICENSE
```

A repository can contain several scrolls. Give each a stable slug and register both file paths. Metadata must include specification version, slug, title, summary, scroll SemVer, authors, categories, license identifier and scroll type. The [metadata schema](../schemas/scroll-metadata.schema.json) defines the optional compatibility, permission, deliverable and evidence fields.

SCROLL.md must use UTF-8 and include level-two Objective, Authorized scope, Methodology and Verification headings with substantive content. Implementation and configuration also require Acceptance criteria. Research may describe inconclusive outcomes, and research claims require a Known limitations section. Templates include further sections for agent-ready use. Use one stable objective, explicit boundaries, immutable supporting references when practical, and verification instructions with observable evidence. Declare whether work is experimental, established or unspecified. Use prerelease SemVer where appropriate.

Independent publication can use any compatible host. Registry publication requires an exact GitHub commit with a verified OpenPGP signature from an authorized account and a reviewed manifest PR. The reviewed revision stays pinned until a subsequent PR is accepted.

[Markdown template](SCROLL.template.md) · [Metadata template](scroll.template.json) · [Registry schema](../schemas/registry-entry.schema.json)
