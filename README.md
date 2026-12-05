# NMRC Performance Benchmarks — Phase 6D (closure 1)

Independent, private benchmark project for **published** `next-mdx-remote-client@3.0.0-beta.0` and subsequent exact versions. This is measurement infrastructure, not an optimization. The original `src`, tests, Vitest 3.x, production dependencies, package exports, package.json, lockfile and CI configuration are not modified.

## Install and isolation

Extract `benchmarks/` next to (not inside) the NMRC repository. This avoids the repository's recursive ESLint and Prettier scans without changing their configuration. It can be renamed or moved; commands resolve the project root from their own location. Each of `react18`, `react19` and `rsc19` owns a manifest, lockfile and node_modules. No workspaces, symlinks, npm link or parent dependency resolution is intended. The root runner has no npm dependencies. Node/React 18 and Node/React 19 use the same copied implementation. Vite RSC uses an independent React 19 environment and versions from the validated consumer suite. The harness uses ESM JavaScript/JSX intentionally to avoid TypeScript compilation in the measurement pipeline.

Use the same recent Node 24 or 26 (supported by all selected tooling) and npm release for every run. Do not use the minimum NMRC production Node versions as a requirement for this dev tooling. On a fresh machine:

```sh
cd benchmarks
npm run selfcheck
npm run setup
npm run browser:install
npm run versions
npm run fixtures:check
```

`setup` uses `npm install --include=dev --engine-strict` for new environments and `npm ci --include=dev --engine-strict` after locks exist. Commit the three real lockfiles after installation. The three lockfiles were created on the local validation machine and are preserved unchanged by closure 1. The root has no dependencies or lockfile requirement. All direct dependencies are exact. Chromium is the only browser benchmark target.

## First run — smoke before full baseline

Do not start with `full`. Run these sequentially to isolate infrastructure issues:

```sh
npm run bench:node -- --profile smoke
npm run diagnostics -- --react 18
npm run diagnostics -- --react 19
npm run bench:browser -- --profile smoke
npm run bench:bundle -- --profile smoke
npm run bench:memory -- --profile smoke
```

`bench:node` includes B3.09/B3.10 Vite RSC build and HTTP response measurement for React 19. To isolate the Node groups use `npm run bench -- --group B1,B2 --profile smoke`. A smoke failure is a harness investigation, not proof of an NMRC defect. Report exact command, output and environment. `npm run diagnostics -- --dev --react 19` separately characterizes development/StrictMode; no development timings are compared with production timings.

Once smoke is verified, run the release baseline on the same machine, connected to power, with other CPU-intensive work closed:

```sh
npm run baseline -- --version 3.0.0-beta.0
```

The default baseline profile is `full` (100 samples, 10 warm-up samples, 5 independent worker processes/browser sessions; B6 is deterministic size measurement, one build per configuration). Full can be expensive, particularly large MDX compilation and 1000-update browser cases. `--profile standard` gives 20 samples / 3 warm-up / 2 runs; smoke gives 3 / 1 / 1 and reduced Markdown sizes. Each memory worker uses three rounds of 10/100/500 operations for smoke/standard/full, respectively. Run groups individually if necessary, retaining their report paths. There is no time estimate or claim that the full suite has already run.

## CLI

| Command | Purpose |
|---|---|
| `npm run selfcheck` | Dependency-free fixture/statistics/JS syntax/parity checks |
| `npm run setup` | Install or restore three isolated environments |
| `npm run versions` | Print installed framework and package versions |
| `npm run fixtures:check` | Verify canonical fixture checksums |
| `npm run diagnostics` | Production lifecycle characterization, both React versions |
| `npm run diagnostics -- --dev` | Separate development diagnostics including StrictMode |
| `npm run bench:node` | B1, B2, B3 (Node + actual Vite RSC HTTP) |
| `npm run bench:browser` | B4, B5 (includes B4.01 Node hydrate call) |
| `npm run bench:bundle` | B6 (raw/minified/gzip/brotli + module inventory) |
| `npm run bench:memory` | B7 (Node `--expose-gc` + Chromium CDP) |
| `npm run bench:all` | B1–B7, default standard |
| `npm run baseline -- --version 3.0.0-beta.0` | Full baseline, validates installed package version |
| `npm run update-nmrc -- 3.0.0-beta.1` | Install only an exact candidate in all three environments |
| `npm run compare -- BASELINE_RUN CANDIDATE_RUN` | Match timing, bundle and memory records |

Examples:

```sh
npm run bench -- --group B4 --profile standard --react 18
npm run bench -- --group B4 --case B4.04 --profile smoke --react 19
npm run bench -- --group B3 --case B3.09 --profile smoke --react 19
npm run diagnostics -- --react 19 --case D-lazy-ssr
```

Use `--react 18` or `--react 19`, `--group B1,B2`, `--profile smoke|standard|full`, optional `--case` and `--version`. Diagnostics run once per environment; their observations are not timing samples. An exact React 19-only case requested with React 18 may produce no records and fail clearly. Update requires an exact published version; it does not run `npm update`. Verify the lockfile diff, as a candidate may intentionally or inadvertently change production transitive dependencies. `npm run compare -- 3.0.0-beta.0 3.0.0-beta.1` selects each version's latest completed **full schema-v2 baseline** (not the most recent smoke or partial run). Use explicit report directories or `report.json` paths for matched group-specific runs. Both runs must have identical case keys, selected environments/groups/case, profile settings, fixture and harness hashes, batch sizes and sample/run counts. These protocol mismatches cannot be overridden. Machine/Node/npm, dependency graph or browser version differences require `--allow-env-diff` for exploratory comparison only. Candidate dependency changes can be intentional; inspect the lockfile diff before using that flag. Version selection does not use schema-v1 smoke reports. Negative duration percentage means faster. No automatic optimization verdict.

## Cases and what they measure

- **B1.01–B1.13** — prepare, frontmatter, isolated compile (fresh VFile prepared outside timing), public serialize, plugins, import/export options, vfileDataIntoScope, getFrontmatter, and four concurrent compilations. D-A5-A8 observes plugin initialization and scope reference semantics. D-A6 records compiled-source indicators across ESM options; indicators are not an AST proof. Invalid source is checked outside timing.
- **B2.01–B2.10** — runSync/runAsync, local ESM import, isolated construction and preconstructed execution, repeated identical/unique source, changing scope values/keys, parallel execution. Internal functions resolve from the installed distribution using the public serialize entry path; this is deliberately a white-box benchmark, not a new public export. The construction-only helper mirrors beta.0's construction parameters; it is a synthetic decomposition, not a production implementation or cache.
- **B3.01–B3.10** — evaluate sync/async, ESM, custom components, direct MDXRemote, HTML render, React 19 async JSX streaming, four concurrent requests, Vite RSC Flight/HTML HTTP response (with actual Client Component reference). The HTTP cases measure the complete body including framework/network overhead, not pure RSC CPU time. Imports are warmed; no cold module-loading claims.
- **B4.01–B4.12** — hydrate call; initial mount (lifecycle, JSX, Markdown); 10/100/1000 synchronously committed parent updates on lifecycle; also 10/100 on Markdown M (all profiles) and L (standard/full); child-local update; scope/frontmatter/components/source/context update; five instances. Browser counts execution/render/mount/unmount/commits, state and observed mutation records. Mutation records include harness DOM setup, not only NMRC; they are descriptive. Synchronous flushSync wall time includes render, commit and scheduling work; it is NOT a pure React render/commit decomposition or a production React Profiler metric. Re-render batches are total batch latency; reciprocal rate is batches/second, not individual updates/second.
- **B5.01–B5.11** — controlled idle initial mount, execution/mod observations before idle, native callback latency, controlled post-idle render, hydration of pre-rendered server HTML, time to successful interaction, five lazy instances, cancellation, source replacement before idle, post-idle scope update, forced fallback. Initial and controlled post-idle timings also cover Markdown M in smoke and M/L/XL in standard/full. Plain Markdown size cases do not use the scope-provided execution counter; lifecycle cases carry execution and mount observations. SSR timing ends at the initial layout commit, then verifies controlled idle mount and a successful single click outside the measured interval. Native timing is measured from scheduler registration to callback; synthetic controlled idle is for ordering only. Interactivity includes harness wait/poll and synthetic click, not field Web Vitals.
- **B6.01–B6.11** — React reference, separate public CSR API bundles, root vs /csr, serialize/rsc/utils Node-target bundles. React included/external variants, Vite minification on/off. Entrypoints keep actual functions live through a global export sink (no unused-import trick); browser reference also includes ReactDOM createRoot. Report sum of output bytes, gzip level 9 and Brotli quality 11 per output file, and module inventory/idle polyfill inclusion, experimental module inventory, and Rollup renderedLength contributions (not per-module compressed byte attribution). Node-target SSR bundling is a size experiment with builtins external, not a deployable server or runtime test. Bundler warnings are not hidden.
- **B7.01–B7.07** — isolated Node processes (except B7.05 Chromium mount/unmount via CDP), compilation, identical/unique execution, changing scope, multiple executions and request isolation. Browser memory uses explicit warm-up, exactly N mount/unmount cycles per round and clears harness-held props/closures before GC. Node reports a sampled observed maximum; Chromium reports a maximum of round endpoint observations, not a continuously sampled peak. Each round measures observed pre/post-GC memory, not continuous peak; unique sources are prepared outside the timed operations and retained as fixture input at baseline. No memory-leak conclusion from one sample. Memory instrumentation and assertions are outside latency benchmarks.

## Lifecycle characterization contract

`D1-D3` reports execution at module initialization via an MDX export calling a scoped tracker, render and mount/unmount counts from a stateful child, and actual child state after committed parent re-renders. Direct hydrate/hydrateLazy and their component wrappers are covered. D-S01–08, D-F01–05, components/context/source changes, execution and render errors, and controlled/native/fallback idle checkpoints are reported. `D-S01` uses plain Markdown without scope (cannot count a scope-provided tracker when scope is genuinely absent). A same-reference mutation and a new object with equivalent values are distinct cases. Direct hydrateLazy mod/error observations are captured at pre/post-idle checkpoints. SSR lazy markup is generated in Node by the actual installed component, then fed into `hydrateRoot` in Chromium. A controlled idle queue is installed before the browser bundle loads. The source-replacement diagnostic changes compiled-source identity, not its visible content. StrictMode development observations are separate. Render error handling uses an ErrorBoundary and execution error uses onError; compile errors are checked in B1. Assertions require healthy rendering and interactions, but do **not** require a particular beta.0 execution count or stale-value behavior. Phase 7 target invariants will be decided separately.

## Measurement and results

All canonical MDX files are checked against `fixtures-manifest.json` (UTF-8 bytes + SHA-256). Source families: Markdown XS/S/M/L/XL (256/2048/10240/51200/204800 bytes), JSX, frontmatter, ESM, plugins, lifecycle, errors. Fixtures are preloaded before measurement. Fast operations use fixed batches rather than adaptive recalibration; synthetic preconstructed execution uses a batch of 1000 to reduce timer overhead; same batch sizes in baseline and candidate. Batch output slots are allocated before timing, each output is verified afterward. Cold process/session startup, builds and installation are excluded from reported timing samples. Samples are milliseconds per operation or explicit batch. Per-run and pooled p50/p95, min/max and reciprocal rates are recorded; examine independent run medians and variation, not only pooled percentiles. Timing noise thresholds are guidance, not pass/fail gates. Browser performance.now resolution can be coarse for tiny cases; inspect raw samples. Case order remains fixed; do not subtract independent compile/serialize medians to estimate a substage. Timing samples include the documented harness overhead.

Results: `results/<nmrc-version>/<timestamp>-<pid>-<profile>/report.json` with manifest, per-worker files, raw samples, observations, environment details (including npm and Vite RSC plugin versions), dist/package-manifest/fixture/harness/lock hashes and dependency graph fingerprints. Schema v2 validates complete full baseline coverage (275 numeric case keys across all environments, including 44 bundle and 14 memory cases) and separates timing, bundle, memory and diagnostic terminal summaries. Memory summaries retain signed per-run and per-round deltas; use raw bytes in JSON and KiB in terminal. Failures retain a `status: failed` manifest and available partial worker files; never overwrite previous runs. Results are ignored by Git by default; archive accepted baseline reports separately or deliberately force-add curated reports. No result placeholders are represented as measurements.

## Phase 6D closure validation

The uploaded implementation-1 + diagnostics-fix1 reports demonstrate successful local B1–B7 smoke runs and 104 production diagnostic records (52 per React version) on Intel macOS x64, Node v24.22.3. Those reports are historical schema v1 data; do not mix them with schema v2 closure measurements. The previous diagnostic fix addressed SSR test readiness synchronization. No NMRC production files were changed.

Closure 1 changes only the independent benchmark harness: large browser fixtures, stronger readiness/interaction assertions, preconstructed timing batch, warm browser memory protocol and reporting, module attribution metadata, exact installed dependency checks and strict full baseline/comparison guards. Existing canonical fixture bytes and all three dependency locks are unchanged. A full baseline requires exact `--version`, both React versions and all groups; partial full runs are available through `bench -- --profile full` and explicit comparison paths, not the `baseline` shortcut. No results are overwritten.

Validate closure locally (no installation needed if the existing environments are unchanged):

```sh
npm run selfcheck
npm run fixtures:check
npm run diagnostics
npm run bench -- --group B1,B2,B3,B4,B5,B6,B7 --profile smoke
# Validate large browser cases, including L and XL (standard includes all):
npm run bench -- --group B5 --case B5.01 --profile standard
npm run bench -- --group B5 --case B5.04 --profile standard
npm run bench -- --group B4 --case B4.03 --profile standard
```

After local closure validation, freeze the harness and commit the three real lockfiles. Keep old smoke reports and preserve the accepted full baseline separately. The schema-v2 changes were statically checked and dependency-free selfchecks run; actual revised runtime tests require the local machine. Do not treat schema-v1 smoke timings as the accepted performance baseline. The full suite is potentially expensive; group-specific runs remain useful for targeted comparison. Exact Node 22.18.0 and 24.11.0 runtime validation was accepted but not run in Phase 5. Phase 5 consumer regression stays separate and required for Phase 7. Experimental hydrateAsync/MDXClientAsync remain excluded from explicit benchmark cases. No production source changes throughout Phase 6.
