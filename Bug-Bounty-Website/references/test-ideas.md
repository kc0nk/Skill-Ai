# Focused web and API test ideas

Use these as questions for an authorized assessment, not as a scan list. Select a few hypotheses from the application's actual roles, data, and workflows. Confirm the program permits the chosen method first.

## Discovery and configuration

- Which routes, API versions, client-side routes, and documented entry points are intentionally exposed?
- Do redirects, host handling, CORS, cache behavior, cookie flags, or security headers create a concrete security impact?
- Are retired or duplicate API versions still reachable and do they enforce the same authorization rules?
- Can technology or error details be tied to a specific, current weakness? A version banner alone is not a vulnerability.

## Authentication and account recovery

- Are login, recovery, MFA, invitation, and session state transitions consistent with the program's expectations?
- Does a privilege or password change invalidate old sessions where expected?
- Can a researcher reproduce the issue using only accounts and recovery addresses they control?

## Authorization and object access

- For each important object, does the server check both the caller's role and ownership on every read and write path?
- Can two researcher-owned accounts demonstrate that changing an object reference exposes or changes the other controlled account's object?
- Are administrative or role-specific functions protected at the API handler as well as in the user interface?
- Can mass assignment or over-broad response fields expose or change a property the caller should not control?

## Input handling and browser behavior

- Does untrusted input reach a database, template, command, parser, or browser output without context-appropriate handling?
- Can a harmless unique marker establish a reflection or storage path without accessing another user or executing an unintended action?
- Do file names, paths, archive handling, or content-type checks cross a boundary? Use synthetic files and non-sensitive paths only.
- If browser script execution is relevant and permitted, use a harmless proof in a test account; do not read cookies, send data elsewhere, or trigger user actions.

## API and business logic

- Do pagination, filters, exports, and field selection honor the caller's authorization and data minimization rules?
- Do resource limits and sensitive workflows have controls appropriate to the program's permitted test rate?
- Can a test-only or reversible flow demonstrate a flaw in pricing, coupon, inventory, referral, or approval rules without creating a real transaction or affecting another user?
- Does the server safely validate responses and redirects from integrated services? For SSRF hypotheses, use only a researcher-controlled callback when explicitly allowed.

## Finding quality

- Is there a clear expected-versus-actual result?
- Does the evidence establish a security boundary violation, rather than a cosmetic difference or theoretical possibility?
- Can the same result be shown with less data, fewer requests, and a researcher-owned account?
- What fix addresses the root cause, and what neighboring routes should be reviewed for the same missing control?
