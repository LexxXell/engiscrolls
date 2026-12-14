# EngiScrolls

A curated registry of reusable engineering knowledge for AI agents. A project of [Patternity](https://github.com/Patternity).

[Public catalog](https://patternity.github.io/engiscrolls/) · [Engineering Scroll specification](specification/README.md) · [Contributing](CONTRIBUTING.md)

Authors maintain standalone Markdown and JSON in their own repositories. EngiScrolls reviews independent registry records that pin a repository identity and a full signed commit SHA. GitHub Actions validates approved revisions and packages a static React site for GitHub Pages.

Choose a scroll, review its scope and limitations, and copy or download its Markdown into your agent environment. Supply your own inputs and authorize operations separately.

With Node.js 20.19 or newer, run `npm ci --ignore-scripts`, `npm run catalog`, and `npm run dev`. Run `npm test` and `npm run build` before proposing platform changes. Network-backed validation uses `GITHUB_TOKEN` when available.

The platform, specification and templates are MIT-licensed. Authors retain ownership and choose licenses that permit the registry to display and distribute approved content. See [governance](GOVERNANCE.md) and [security](SECURITY.md).
