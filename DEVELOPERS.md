# Development

## Run locally

Use Node.js 24, npm and Python 3. From the repository root, run

```sh
npm run dev
```

Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Python serves `dist/` directly. No build or dependency installation is required. The offline HTML in `build/preview/` is a snapshot for local review only.

## Validation

Run `npm run check` for syntax checks and unit tests.

Run `npm run pages` with an empty `build/pages` destination, or use
`bash scripts/Build-Pages.sh OUTPUT_DIRECTORY`. The script validates the expected
files and rejects unexpected entries, symlinks and nonempty destinations.
Keep a single staged artifact. The reviewed source of truth is `dist/`.

Optional local browser checks use an external Playwright installation.
With the server running, make playwright resolvable through NODE_PATH and run
`node scripts/Browser-Check.cjs chromium chrome edge firefox webkit` with the installed browser names. Supply AXE_PATH
pointing to axe.min.js for accessibility checks. Browser executable paths
can be supplied as FIREFOX_BIN, WEBKIT_BIN or CHROMIUM_BIN.

Run `node scripts/Build-Preview.mjs` to refresh `build/preview/preview.html`. Test this
offline snapshot separately from the HTTP preview. The current browser
suite covers allocation selection, ReFS shrink exclusion, operation changes,
theme, simulated clipboard writes, keyboard focus, forced colours and responsive widths from 320 to 1280 CSS pixels. At 320 px it also checks reflow with the root text size doubled. With axe-core available it scans light and dark Create, Expand, Shrink and invalid input.

## Windows lab

See [measurement evidence](docs/measurements.md) for the Windows test methodology and results.
Before creating local lab files, follow the [local setup](docs/agents/issue-tracker.md#local-setup) for this clone.
Exploratory scripts and test plans live locally in `.scratch/windows-lab/` and are excluded from Git and Pages.
Run them from the project root only with explicit approval. Use one disposable dynamic VHDX at a time in the isolated VM, verify cleanup after each test and keep credentials outside the project.

## Delivery

[Verify calculator](.github/workflows/verify.yml) runs one job on pull requests
to main and on manual dispatch. It checks the Contractor digest, runs the tests and validates the static
site with the Node version in `.node-version`. Pushes alone trigger no workflow.

For publication, configure Pages to use GitHub Actions and restrict the
github-pages environment to protected main. Run Verify calculator manually
on main with **Deploy the verified site to GitHub Pages** selected. After
verification, the reusable workflow checks the branch tip and deploys only
the checked-in `dist/` directory at that commit.

[Contractor](.github/contractor.json5) owns the exact copy of
`deploy-static-pages.yml` from the repo-template library. Update the source
revision and checksum together and run Contractor with `--root . --check`.
[Renovate](.github/renovate.json5) excludes that file and maintains the
project-owned caller. Routine updates run weekly. Security updates can run
at any time. All updates require review.
