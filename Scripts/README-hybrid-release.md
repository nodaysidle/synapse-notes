# Hybrid release flow

The APK is built locally. CI only creates the GitHub Release with generated notes when a version tag is pushed.

1. **Build the APK locally** (debug APK is fine if that is what you ship today).
2. **Tag and push** a version tag (`v*`), e.g. `git tag v0.5.0 && git push origin v0.5.0`.
3. **CI creates the release** (`.github/workflows/release-on-tag.yml`) with generated notes — no APK build in CI.
4. **Attach the APK** (and optional `mapping.txt` if present) with `Scripts/attach-release-asset.sh`:

   ```bash
   Scripts/attach-release-asset.sh v0.5.0 ./path/to/synapse-notes-debug.apk
   Scripts/attach-release-asset.sh v0.5.0 ./path/to/app-debug.apk ./path/to/mapping.txt
   ```

This automation never republishes or replaces an existing release; a new `v*` tag is required for a new one.

Hand-written notes for a version live in `docs/releases/`. To use them in place of the generated notes:

```bash
gh release edit v0.5.0 --notes-file docs/releases/v0.5.0.md
```
