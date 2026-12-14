# Contribute an Engineering Scroll

1. In a public author repository, prepare your own `SCROLL.md` and `scroll.json` using the [specification](specification/README.md). Include the license text and confirm its terms permit the registry to display and redistribute the approved Markdown. Provide evidence for claims and record what remains untested.
2. Register your existing public OpenPGP key on GitHub and ensure its signing identity meets GitHub's verification rules. Stage the source files and use `git -c gpg.format=openpgp commit -S`. Push and run `git rev-parse HEAD`. Check GitHub marks that exact commit verified.
3. Fork the registry. In your local clone, create a branch from current `main`. Use the website's submission assistant or the [registry schema](schemas/registry-entry.schema.json) to prepare `manifest/OWNER_ID/SLUG.json`. GitHub's API supplies both stable numeric IDs. Match the metadata slug and pin the full source SHA. Independent paths allow multiple scrolls in the same source repository.
4. Stage only your registry entry. Sign every commit in the pull request with your personal OpenPGP key using `git -c gpg.format=openpgp commit -S`. Push to your fork and open a PR against Patternity's `main`. The GitHub web editor uses GitHub's signing identity.
5. Explain the scope, license and supporting evidence. Address reviewer feedback with signed commits. A new head requires fresh maintainer approval. Update existing entries in place using a new signed source commit and increment the scroll version for a new release.
6. For an organization or representative, request a separate delegation review before contributing. Maintainers establish authority with an authenticated repository administrator and record scoped numeric IDs in the protected policy.

## First Patternity scroll

Prepare a standalone scroll in an existing public author repository once publication is authorized. Confirm the repository administrator consents, then open a maintainer-reviewed platform PR to add the Patternity owner ID, repository ID and authorized signing account ID to the delegation list. After it merges, sign and push the source revision, generate the manifest, and open a separate registry PR. Use another authorized maintainer to review the exact head. Describe actual evidence and leave untested results marked as such.
