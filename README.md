# next-mdx-remote-client benchmarks

An independent benchmark suite for [next-mdx-remote-client](https://github.com/ipikuka/next-mdx-remote-client) (NMRC), covering compilation, runtime execution, server and client rendering, lazy hydration, bundle size, and memory retention with React 18 and React 19.

The suite measures exact published npm artifacts, not a local source checkout. It was used to evaluate the runtime and rendering improvements during the development of NMRC v3. It is not an npm package or a replacement for application compatibility tests.

## Getting started

Use a recent Node.js 24 or 26 release and npm. Keep the Node.js, npm, browser, and dependency versions consistent when comparing runs. The benchmark tooling has its own requirements, which may be stricter than NMRC's production requirements.

```sh
git clone https://github.com/talatkuyuk/next-mdx-remote-client-benchmarks.git
cd next-mdx-remote-client-benchmarks
npm run selfcheck
npm run setup
npm run browser:install
npm run versions
npm run fixtures:check
```

On Linux, if Chromium system dependencies are missing, install them with `npm --prefix react19 exec -- playwright install --with-deps chromium`. This may require administrator privileges.

### Isolated environments

| Directory | Purpose |
| --- | --- |
| `react18/` | React 18 Node.js and Chromium benchmarks |
| `react19/` | React 19 Node.js and Chromium benchmarks |
| `rsc19/` | React 19 Vite RSC HTTP benchmarks |
| `fixtures/` | Canonical MDX and Markdown inputs |
| `shared/`, `scripts/` | Measurement, reporting, and orchestration |
| `results/` | Local reports and raw samples (ignored by Git) |

Each React environment owns an exact dependency manifest, lockfile, and installation directory. There are no workspaces, symlinks, or local package links. The root runner has no dependencies. The React 18 and 19 workers use the same implementation, and the Vite RSC environment is independent. JavaScript/JSX is used to avoid TypeScript compilation in the measurement pipeline.

The initial checked-in environments pin NMRC `3.0.0`. `setup` restores each existing lockfile via `npm ci --include=dev --engine-strict`; if a lockfile is missing it uses `npm install --include=dev --engine-strict`. Preserve the three lockfiles. Chromium is the only browser benchmark target.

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
npm run baseline -- --version 3.0.0
```

The default baseline profile is `full` (100 samples, 10 warm-up samples, 5 independent worker processes/browser sessions; B6 is deterministic size measurement, one build per configuration). Full can be expensive, particularly large MDX compilation and 1000-update browser cases. `--profile standard` gives 20 samples / 3 warm-up / 2 runs; smoke gives 3 / 1 / 1 and reduced Markdown sizes. Each memory worker uses three rounds of 10/100/500 operations for smoke/standard/full, respectively. Run groups individually if necessary, retaining their report paths. Use the same profile for both versions.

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
| `npm run baseline -- --version 3.0.0` | Full baseline, validates installed package version |
| `npm run update-nmrc -- 3.0.0-rc.1` | Install only an exact candidate in all three environments |
| `npm run compare -- BASELINE_RUN CANDIDATE_RUN` | Match timing, bundle and memory records |

Examples:

```sh
npm run bench -- --group B4 --profile standard --react 18
npm run bench -- --group B4 --case B4.04 --profile smoke --react 19
npm run bench -- --group B3 --case B3.09 --profile smoke --react 19
npm run diagnostics -- --react 19 --case D-lazy-ssr
```

Use `--react 18` or `--react 19`, `--group B1,B2`, `--profile smoke|standard|full`, optional `--case` and `--version`. Diagnostics run once per environment; their observations are not timing samples. An exact React 19-only case requested with React 18 may produce no records and fail clearly. Update requires an exact published version; it does not run `npm update`. Verify the lockfile diff, as a candidate may intentionally or inadvertently change production transitive dependencies. `npm run compare -- 3.0.0-beta.0 3.0.0-rc.1` selects each version's latest completed **full schema-v2 baseline** (not the most recent smoke or partial run). Use explicit report directories or `report.json` paths for matched group-specific runs. Both runs must have identical case keys, selected environments/groups/case, profile settings, fixture and harness hashes, batch sizes and sample/run counts. These protocol mismatches cannot be overridden. Machine/Node/npm, dependency graph or browser version differences require `--allow-env-diff` for exploratory comparison only. Candidate dependency changes can be intentional; inspect the lockfile diff before using that flag. Version selection does not use schema-v1 smoke reports. Negative duration percentage means faster. No automatic optimization verdict.

## Comparing published versions

For example, to reproduce the v3 development comparison on your own machine:

```sh
npm run update-nmrc -- 3.0.0-beta.0
npm run versions
npm run baseline -- --version 3.0.0-beta.0

npm run update-nmrc -- 3.0.0-rc.1
npm run versions
npm run diagnostics
npm run baseline -- --version 3.0.0-rc.1

npm run compare -- 3.0.0-beta.0 3.0.0-rc.1
```

To restore the stable package, run `npm run update-nmrc -- 3.0.0`. Updating changes the three environment manifests and lockfiles; review the diffs. The dependency graph comparison must still pass before treating two runs as strictly comparable. Do not use `--allow-env-diff` to present exploratory measurements as controlled comparisons.

A complete full baseline requires all seven groups and both React versions. For a smaller matched experiment, use `npm run bench -- --group B1 --profile standard --version VERSION` for each installed version and pass the two resulting run directories explicitly to `compare`.

## Cases and what they measure

- **B1.01–B1.13** — prepare, frontmatter, isolated compile (fresh VFile prepared outside timing), public serialize, plugins, import/export options, vfileDataIntoScope, getFrontmatter, and four concurrent compilations. D-A5-A8 observes plugin initialization and scope reference semantics. D-A6 records compiled-source indicators across ESM options; indicators are not an AST proof. Invalid source is checked outside timing.
- **B2.01–B2.10** — runSync/runAsync, local ESM import, isolated construction and preconstructed execution, repeated identical/unique source, changing scope values/keys, parallel execution. Internal functions resolve from the installed distribution using the public serialize entry path; this is deliberately a white-box benchmark, not a new public export. The construction-only helper mirrors beta.0's construction parameters; it is a synthetic decomposition, not a production implementation or cache.
- **B3.01–B3.10** — evaluate sync/async, ESM, custom components, direct MDXRemote, HTML render, React 19 async JSX streaming, four concurrent requests, Vite RSC Flight/HTML HTTP response (with actual Client Component reference). The HTTP cases measure the complete body including framework/network overhead, not pure RSC CPU time. Imports are warmed; no cold module-loading claims.
- **B4.01–B4.12** — hydrate call; initial mount (lifecycle, JSX, Markdown); 10/100/1000 synchronously committed parent updates on lifecycle; also 10/100 on Markdown M (all profiles) and L (standard/full); child-local update; scope/frontmatter/components/source/context update; five instances. Browser counts execution/render/mount/unmount/commits, state and observed mutation records. Mutation records include harness DOM setup, not only NMRC; they are descriptive. Synchronous flushSync wall time includes render, commit and scheduling work; it is NOT a pure React render/commit decomposition or a production React Profiler metric. Re-render batches are total batch latency; reciprocal rate is batches/second, not individual updates/second.
- **B5.01–B5.11** — controlled idle initial mount, execution/mod observations before idle, native callback latency, controlled post-idle render, hydration of pre-rendered server HTML, time to successful interaction, five lazy instances, cancellation, source replacement before idle, post-idle scope update, forced fallback. Initial and controlled post-idle timings also cover Markdown M in smoke and M/L/XL in standard/full. Plain Markdown size cases do not use the scope-provided execution counter; lifecycle cases carry execution and mount observations. SSR timing ends at the initial layout commit, then verifies controlled idle mount and a successful single click outside the measured interval. Native timing is measured from scheduler registration to callback; synthetic controlled idle is for ordering only. Interactivity includes harness wait/poll and synthetic click, not field Web Vitals.
- **B6.01–B6.11** — React reference, separate public CSR API bundles, root vs /csr, serialize/rsc/utils Node-target bundles. React included/external variants, Vite minification on/off. Entrypoints keep actual functions live through a global export sink (no unused-import trick); browser reference also includes ReactDOM createRoot. Report sum of output bytes, gzip level 9 and Brotli quality 11 per output file, and module inventory/idle polyfill inclusion, experimental module inventory, and Rollup renderedLength contributions (not per-module compressed byte attribution). Node-target SSR bundling is a size experiment with builtins external, not a deployable server or runtime test. Bundler warnings are not hidden.
- **B7.01–B7.07** — isolated Node processes (except B7.05 Chromium mount/unmount via CDP), compilation, identical/unique execution, changing scope, multiple executions and request isolation. Browser memory uses explicit warm-up, exactly N mount/unmount cycles per round and clears harness-held props/closures before GC. Node reports a sampled observed maximum; Chromium reports a maximum of round endpoint observations, not a continuously sampled peak. Each round measures observed pre/post-GC memory, not continuous peak; unique sources are prepared outside the timed operations and retained as fixture input at baseline. No memory-leak conclusion from one sample. Memory instrumentation and assertions are outside latency benchmarks.

## Lifecycle characterization contract

`D1-D3` reports execution at module initialization via an MDX export calling a scoped tracker, render and mount/unmount counts from a stateful child, and actual child state after committed parent re-renders. Direct hydrate/hydrateLazy and their component wrappers are covered. D-S01–08, D-F01–05, components/context/source changes, execution and render errors, and controlled/native/fallback idle checkpoints are reported. `D-S01` uses plain Markdown without scope (cannot count a scope-provided tracker when scope is genuinely absent). A same-reference mutation and a new object with equivalent values are distinct cases. Direct hydrateLazy mod/error observations are captured at pre/post-idle checkpoints. SSR lazy markup is generated in Node by the actual installed component, then fed into `hydrateRoot` in Chromium. A controlled idle queue is installed before the browser bundle loads. The source-replacement diagnostic changes compiled-source identity, not its visible content. StrictMode development observations are separate. Render error handling uses an ErrorBoundary and execution error uses onError; compile errors are checked in B1. Assertions require healthy rendering and interactions, but do **not** require a particular beta.0 execution count or stale-value behavior. This makes the diagnostics useful for observing behavioral changes between versions without requiring older versions to exhibit the newer lifecycle.

## Measurement and results

All canonical MDX files are checked against `fixtures-manifest.json` (UTF-8 bytes + SHA-256). Source families: Markdown XS/S/M/L/XL (256/2048/10240/51200/204800 bytes), JSX, frontmatter, ESM, plugins, lifecycle, errors. Fixtures are preloaded before measurement. Fast operations use fixed batches rather than adaptive recalibration; synthetic preconstructed execution uses a batch of 1000 to reduce timer overhead; same batch sizes in baseline and candidate. Batch output slots are allocated before timing, each output is verified afterward. Cold process/session startup, builds and installation are excluded from reported timing samples. Samples are milliseconds per operation or explicit batch. Per-run and pooled p50/p95, min/max and reciprocal rates are recorded; examine independent run medians and variation, not only pooled percentiles. Timing noise thresholds are guidance, not pass/fail gates. Browser performance.now resolution can be coarse for tiny cases; inspect raw samples. Case order remains fixed; do not subtract independent compile/serialize medians to estimate a substage. Timing samples include the documented harness overhead.

Results: `results/<nmrc-version>/<timestamp>-<pid>-<profile>/report.json` with manifest, per-worker files, raw samples, observations, environment details (including npm and Vite RSC plugin versions), dist/package-manifest/fixture/harness/lock hashes and dependency graph fingerprints. Schema v2 validates complete full baseline coverage (275 numeric case keys across all environments, including 44 bundle and 14 memory cases) and separates timing, bundle, memory and diagnostic terminal summaries. Memory summaries retain signed per-run and per-round deltas; use raw bytes in JSON and KiB in terminal. Failures retain a `status: failed` manifest and available partial worker files; never overwrite previous runs. Results are ignored by Git by default; archive accepted baseline reports separately (for example as GitHub Release assets). Review reports for private paths or other sensitive data before sharing. No result placeholders are represented as measurements.

## Reference results: NMRC v3 development

Two complete schema-v2 full runs compared `3.0.0-beta.0` (before the runtime optimizations) and `3.0.0-rc.1`. Each includes 275 benchmark cases; the RC also has a separate set of 104 production lifecycle diagnostics. The full runs used macOS x64, an Intel Core i7-9750H, 16 GiB RAM, Node.js 24.22.3, npm 11.19.1, React 18.3.1 and 19.3.1, and Chromium 159. The comparison reported no environment or protocol warnings.

| Selected benchmark | Case | Reduction % |
| --- | --- | ---: |
| 1,000 unrelated parent re-renders | `B4.05` | 83.3% |
| 100 parent re-renders (10 KiB) | `B4.04` | 86.9% |
| 100 parent re-renders (50 KiB) | `B4.04` | 86.4% |
| Repeated sync execution (2 KiB) | `B2.01` | 97.1% |
| Repeated sync execution (10 KiB) | `B2.01` | 99.0% |
| Repeated sync execution (50 KiB) | `B2.01` | 99.7% |
| Execution with changing scope values | `B2.08` | 97.1% |
| Concurrent async execution | `B2.10` | 93.8% |

Reductions are the arithmetic mean of the two React environments' percentage reductions in median time, computed from unrounded results. These are selected microbenchmark and rendering scenarios, not an overall application speedup or a direct v2-to-v3 comparison. Repeated execution benefits apply when the compiled source fits the runtime cache and the cache is warm.

The runtime improvements have trade-offs. The unique-source execution case measured roughly 25% higher median time (about 34 microseconds extra per operation); retained heap after 1,500 unique-source operations increased from about 0.10 MiB to 0.75 MiB. The React-external gzip bundles grew by 235 bytes for `MDXClient` and 332 bytes for RSC. The 200 KiB Markdown fixture exceeded the runtime cache's estimated key budget, so it did not benefit from cache hits. The results do not establish a compilation speedup or prove the absence of memory leaks.

The source and fixture fingerprints of the two runs are identical:

- Harness SHA-256: `e0e78e9d6ea1601c80cc90788425101b4c752f837a3421b603a091099c2dba5a`
- Fixture manifest SHA-256: `81a829e3a129741ac3bbadd72383d9d7dc1d5b8a52e16128cac48e7ab88b077d`

Keep the measurement code and fixtures unchanged when reproducing these results. Documentation changes do not affect the harness hash; changes to measured source files or even unrelated files inside the hashed worker directories can invalidate comparisons. Keep generated and local-only files out of those directories. Do not mix schema-v1 reports with schema-v2 baselines.

## Contributing

Report the exact command, NMRC version, environment, and relevant output when investigating an issue. Run `npm run selfcheck` and `npm run fixtures:check` before submitting changes. Changes to timing boundaries, batching, fixture bytes, assertions, or dependency versions should be documented and measured against a fresh matched baseline. Automated selfchecks are not performance benchmarks.

Experimental `hydrateAsync` and `MDXClientAsync` are not included as explicit benchmark cases. This suite is not a complete public API compatibility matrix.

## License

[MPL-2.0](LICENSE), matching the license of next-mdx-remote-client.
