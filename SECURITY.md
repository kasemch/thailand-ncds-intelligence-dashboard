# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 1.0.x | ✅ |

## Reporting a vulnerability

Please report vulnerabilities privately with GitHub's **Security → Report a vulnerability** (private advisory) on this repository. Do not open a public issue. Include the steps to reproduce, the affected version and the impact. You should receive an acknowledgement within 7 days.

## Security model

* **No backend, no accounts, no telemetry.** All data stays in the user's browser (IndexedDB). Nothing is uploaded.
* **No secrets.** The application uses no API keys and no paid services. `scripts/fetch-worldbank.mjs` calls a public, keyless API and runs only when a person runs it.
* **Content Security Policy** (meta tag): `default-src 'self'`; `script-src 'self'` (no inline or eval scripts); `connect-src 'self'`; `object-src 'none'`; `form-action 'none'`; fonts only from Google Fonts.
* **Input validation.** Every external input (CSV, JSON, World Bank files, project files, IndexedDB contents, form entries) is validated with Zod schemas. Invalid rows are rejected and reported. Import files larger than 20 MB are refused.
* **Output encoding.** React escapes all rendered text, and there is no `dangerouslySetInnerHTML`. Evidence links are rendered only for `http(s)` URLs, with `rel="noopener noreferrer"`.
* **CSV formula injection (CWE-1236).** Exported text cells beginning with `= + - @ TAB CR` are prefixed with `'`.
* **Supply chain.** Dependencies are pinned in `package-lock.json`. CI runs `npm audit --omit=dev --audit-level=high`. GitHub Actions use least-privilege `permissions`.
* **Deployment** to GitHub Pages is manual (`workflow_dispatch`) and requires a human decision.

## Known limitations

* IndexedDB data is not encrypted at rest. Do not store personal or confidential health data in this tool: it is designed for aggregate public and synthetic data only.
* Google Fonts are loaded from `fonts.googleapis.com` / `fonts.gstatic.com`, which reveals the visitor's IP address to Google. Self-host the fonts if that is unacceptable; system fonts are used as a fallback.
