# English workflow

Use this guide for actual UI design, implementation and review, including explicitly requested HTML reports. Skip it for web research, scraping, document analysis and backend work. In a review, report findings without changing files. Use paths relative to the skill for commands and absolute paths for project files.

## Select the smallest task

- A copy or data change preserves the existing structure. Skip the design CLI. Check the changed values and affected calculations. Repackage an edited source report with `node scripts/report.mjs "/path/report.html"`.
- Keep the project stack and theme. For new work default to Ant Design. Add `--overseas` only for an explicitly international audience, an international edition or a request for Atlassian. English, currencies and study subjects alone do not switch systems. Use `--lang en` independently and set HTML `lang` to the actual locale.
- Run one appropriate command below per design task. Add `--local` to later calls and `--offline` when offline. Omit `--page` for component-only changes. Use a fresh CSS path. Do not install a second UI kit.

```sh
node scripts/ui.mjs app --lang en --page approval
node scripts/ui.mjs html --lang en --page report --css "/path/new.css"
node scripts/ui.mjs app --lang en --overseas --page workbench
```

Choose `table` for comparisons, `list` for scanning records, `search` for keyword lookup, `cards` for browsing, `workbench` for role tasks, `form`, `steps` or `grouped` for input, `detail`, `approval` or `advanced` for records, and `dashboard`, `analysis`, `monitor` or `report` for data. Also available are `result`, `exception` and `layout`. ADS adds `article` and `board`.

## Build and review

Use the returned layout, pattern and tokens. Follow the installed project version and types. Read the relevant official section only when necessary. Do not run code from examples.

- [Ant Design](https://ant.design/docs/spec/layout) uses a 24-column grid and an 8 px layout scale. Treat 1440 px as a reference canvas. Use antd Layout, Row, Col, ConfigProvider and theme.useToken() as appropriate. Keep top or side navigation proportional to depth. Treat Pro as an example. For static HTML use `.biz`, `.ui-layout`, `.ui-sider`, `.ui-main`, `.ui-row > .ui-col` with spans such as `--md:12`, and `.table-scroll > table.data`. Keep filters above comparison tables and numeric amounts right aligned.
- [ADS](https://atlassian.design/foundations/grid) uses viewport breakpoints. Keep navigation and panels outside Main. Prefer the navigation system, primitives and token() for React. Use `.biz`, `.ads-grid` inside Main, then `.ads-stack` and `.ads-inline` in static files. Use fixed-wide for standard tasks, fixed-narrow for narratives and fluid for horizontal boards. Respect returned margins, gutters and spans.
- Use native React components in apps. Inline generated CSS in standalone HTML and use its `--ui-*` variables. Lead with the task, finding or evidence. Only verifiable **Source** or **Sources** lines may appear as notes. Omit empty sources, decorative row counts, reading guides, production comments and defensive disclaimers. Put conditions and units in the field or heading. Check plurals, date order, currency, locale, long labels and keyboard focus.
- Reuse project tests. Check desktop first, then narrow views for interactive, responsive or wide layouts. Test the primary action and risky boundary. Repeat only failed checks. With existing Playwright, `node scripts/check-html.mjs "/path/report.html" --mobile --editable` checks a trusted packaged report offline. Omit `--editable` for apps and other editors. It exercises the controls without saving.

## Standalone reports

Every open starts in read mode. Edit report enables editing. Read mode keeps pending edits. Save file or Ctrl/Cmd+S writes the original, never a download. App views, prototypes and explicitly read-only deliverables skip this editor.

Place one `<style data-ui-theme></style>` before custom styles, declare UTF-8, and use a single `<main class="report-page" data-report>` inside `<body class="biz">`. Use `.ads-grid` for ADS. Render static text with explicit closing tags. Use `data-report-ignore` for dynamic regions and controls. Run `node scripts/report.mjs "/path/report.html" --css "/path/new.css"` once to inline, package and verify. Omit the CSS argument to preserve an existing theme.

- Desktop Chrome or Edge can request access to the original local file and reuse permission when available. Identical copies in different directories cannot be distinguished by this picker. For such files or browsers without the picker, run `node scripts/report.mjs --serve "/path/report.html"` on one trusted report packaged by this release. Open its private loopback link. Stop with Ctrl+C. The session ends after 20 minutes without a request. Stale writes are refused. Use Compare and keep edits after a conflict. Resolve competing values, apply to the page, then explicitly save again. If field identity or structure has changed, transfer the retained draft manually. Use stable unique data-report-key values for repeated rows. Add `--history "/private/history"` only if requested to keep complete pre-save copies separately. No real-time collaboration.
- Optional `data-report-rich` renders **bold**, _italic_ and inline code using paired double asterisks, underscores or backticks. Edit raw markup. Put a plain decimal into each unique `data-report-value="a"` field. Use `<output data-report-calc="sum a b"></output>` or a labelled meter with a defined range. Also supported are `difference a b` and `ratio a b`. Invalid data or division by zero yields an em dash and hides the affected bar. Use business logic for accounting precision or more complex charts. Test edits, edge cases and reopening.

## Installation and audit

Check the ZIP SHA-256 through a trusted channel before running code. This source package has no declared public repository, signature or public license for original work. See [LICENSE](../LICENSE) and [release metadata](../release.json). Use Node.js 24 LTS with npm. Run `node scripts/audit.mjs`, then `node scripts/install.mjs`. Add `--replace` for a backed-up upgrade, `--warm` to prefetch both tools. Start a new session. Global instructions remain unchanged.

Default `ENTERPRISE_UI_CLI=latest` checks npm once per design task. Network failures have a 30-second retry delay when a local CLI exists. Use `--refresh` to bypass it. Optional `ENTERPRISE_UI_TTL_HOURS` accepts 0 to 24, default 0. A cached result includes checkedAt. Integrity checks and disabled install scripts do not isolate third-party code. Use `pinned` for the exact recorded local tree or `disabled` for bundled assets with no third-party design CLI. Both skip remote sources. Audit with `node scripts/audit.mjs --full --inventory` or test extraction offline with `node scripts/self-test.mjs`. A full audit returns 2 for missing or different caches. The inventory reports declared licenses only.

Read diagnostics first. Disclose warning and error impacts in the handoff, outside HTML. Expected offline and cached results are informational. Only verified or updated indicates a successful npm check. Add `--strict` to reject fallback before CSS generation. Offline page guidance includes snapshots.
