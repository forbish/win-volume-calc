# Development

## Local workflow

Use [Node.js 24](.node-version), npm and Python 3. Run these commands from the repository root. No dependency installation or build is required for the site.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Serve `dist/` at [localhost](http://127.0.0.1:8080/). |
| `npm run check` | Check the syntax of `dist/app.mjs` and run the Node.js tests. |
| `node scripts/Build-Preview.mjs` | Generate `build/preview/preview.html` for a separate offline review. |
| `npm run pages` | Validate the site file list and stage a copy in `build/pages/`. |

For a different staging path, run `bash scripts/Build-Pages.sh OUTPUT_DIRECTORY`. Use an empty destination and keep only one staged copy. Staging rejects symlinks and missing or unexpected files.

## Browser checks

Start the local server and make an external Playwright installation available via `NODE_PATH`. Pass only installed browsers to the test script.

```sh
node scripts/Browser-Check.cjs chromium chrome edge firefox webkit
```

Set `<BROWSER>_BIN` (for example, `FIREFOX_BIN`) to override an executable path. Set `AXE_PATH` to the path of `axe.min.js` to include accessibility scans in both themes.

The suite checks operation and allocation choices, keyboard focus, clipboard handling, themes, forced colours and layouts from 320 to 1280 CSS pixels, including doubled text at 320 px.

## Windows lab

Review the [measurements](docs/measurements.md) and complete [local setup](docs/agents/issue-tracker.md#local-setup) before writing to `.scratch/`. Lab scripts and plans in `.scratch/windows-lab/` are local to the original checkout.

Disk tests require explicit approval. Run them in an isolated VM with one disposable dynamic VHDX at a time. Verify detachment and deletion before the next test. Keep credentials outside the repository and raw logs out of Git and Pages.

## Delivery

[Verify calculator](.github/workflows/verify.yml) runs on pull requests to `main` and manual dispatch. It checks the vendored workflow with Contractor, runs the tests and validates the site.

To publish, run the workflow on protected `main` with **Deploy the verified site to GitHub Pages** selected. The reusable workflow checks the branch tip and deploys the verified commit’s `dist/`. Pages must use GitHub Actions and restrict the `github-pages` environment to protected `main`.

[Contractor](.github/contractor.json5) manages `deploy-static-pages.yml` as an exact copy from repo-template. Update the revision and checksum together, then run Contractor with `--root . --check`. [Renovate](.github/renovate.json5) maintains the caller and excludes the vendored copy. Routine updates run weekly and security updates can run at any time. Only GlassKitPreset minor and patch PRs merge automatically after checks pass.

Renovate reads GlassKitPreset releases from `cdn.json`. Keep the exact `style-src-elem` URL last in the policy and the stylesheet link immediately after it. One match updates both URLs and the SHA-384 digest. CI checks jsDelivr against the immutable release. For v1 it uses the verified archive. From v2 the pinned verifier checks the standalone CSS asset size and SHA-256 without downloading the archive.
