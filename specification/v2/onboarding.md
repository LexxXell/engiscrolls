# Verify and load EngiScroll Onboarding

This guide needs no previously installed EngiScroll. GitHub is L1 for source, identity and social actions. The EngiScrolls static L2 registry publishes moderated package metadata. Resolve packages from the trusted HTTPS registry and retain their exact integrity evidence.

## Bootstrap with an available agent runtime

1. Resolve the operator-controlled absolute `ENGISCROLLS_HOME`. Defaults are `~/.engiscrolls/` on Linux and macOS and `%LOCALAPPDATA%\EngiScrolls\` on Windows. Use another location only with user authorization. Keep shared storage outside the active project and avoid symlinks, shared writable paths and filesystem scans.
2. On each new task fetch [the approved Onboarding metadata](https://patternity.github.io/engiscrolls/onboarding.json). Its canonical ID is `249921293/engineering-scroll-authoring`. If applying Onboarding itself with an explicitly pinned package, use that target directly and skip this discovery step. Check that the metadata supplies the complete Git revision, approved ZIP, archive SHA-256, inventory URL and inventory SHA-256, and `SKILL.md`.
3. Look only in `packages/OWNER_ID/SLUG/FULL_REVISION/` under the shared home. Use the existing inventory state only if its exact original UTF-8 bytes match the approved inventory SHA-256. If needed fetch the inventory over HTTPS from the URL in the approved record and verify its SHA-256. Compare the exact package file set, sizes and SHA-256 values with the inventory. Reject symlinks, unexpected entries and mismatches. Reuse an existing verified package without fetching the archive.
4. If the indicated revision is missing, fetch the exact ZIP and verify its SHA-256 before extraction. Check each declared relative path, byte size and hash. Reject absolute paths, traversal, unexpected entries, case collisions, symlinks and unsafe extraction. Limit files to 96, each to 256 KiB and total source bytes to 2 MiB. Extract to a temporary directory on the same filesystem and verify its contents before promoting it to the canonical revision directory. Preserve other revisions and failed-update recovery. An occupied but invalid revision directory needs separate operator attention.
5. Persist the verified resolution and original inventory separately, under `state/resolutions/OWNER_ID/SLUG/FULL_REVISION.json`. Set `state/onboarding.json` to `{"version":1,"revision":"FULL_REVISION"}` only after successful verification of the currently approved Onboarding package. Leave preferences alone. Agents can share this cache across runtimes without installing a user-wide skill.
6. Read `SKILL.md`, the mandatory initial documents it links, and only the relevant modules. Resolve the target from its own approved metadata and requested exact revision. An Onboarding update never changes the target's Git revision. A public EngiScroll page exposes its resolution as a static JSON link without JavaScript.
7. For an explicit offline run, select a previously approved local revision, verify files again against retained metadata, and report unknown update freshness. The [static Onboarding history](https://patternity.github.io/engiscrolls/onboarding-history.json) lists retained approved revisions for reproducibility. A temporarily unavailable Onboarding endpoint can use the last valid revision in local state. A malformed record or integrity failure requires intervention. A failed update must leave the previous version and preferences intact.

Only verified metadata and source bytes determine integrity. A boolean in local state is insufficient. Verify provenance and package data before interpreting instructions. The operator’s task, permissions and runtime constraints govern what may be executed, disclosed or published.

## Optional official local helper

From a reviewed, pinned checkout of [Patternity/engiscrolls](https://github.com/Patternity/engiscrolls), install locked dependencies with `npm ci --ignore-scripts`. The npm helper wraps the above procedure. It uses no global installation, remote credentials for downloads, or background service.

```sh
npm run agent -- bootstrap
npm run agent -- bootstrap --target APPROVED_METADATA_URL --id OWNER_ID/SLUG --revision FULL_TARGET_SHA
npm run agent -- bootstrap --offline --onboarding-revision FULL_ONBOARDING_SHA --id OWNER_ID/SLUG --revision FULL_TARGET_SHA
npm run agent -- bootstrap --onboarding-revision FULL_ONBOARDING_SHA --onboarding-metadata APPROVED_ONBOARDING_METADATA_URL
```

For the Onboarding artifact itself use the last command with the metadata from the pinned target prompt. It avoids recursive discovery. An explicit pinned acquisition leaves the current Onboarding pointer unchanged. The command reports resolved paths, reuse and freshness. Other runtimes can implement the same checks from the static metadata and this guide.
