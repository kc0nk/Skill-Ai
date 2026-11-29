# Bug bounty finding template

## Title

State the vulnerable action or boundary and its consequence in one sentence.

## Summary

Describe the affected in-scope asset, the security control that failed, and the practical impact. Separate confirmed behavior from inference.

## Scope and prerequisites

- Program / in-scope asset:
- Affected endpoint or feature:
- Researcher-controlled account roles and test objects:
- Relevant program restrictions:

## Reproduction

1. Set up only the researcher-owned accounts and synthetic data required.
2. Perform the minimum steps needed to show the issue.
3. Record the sanitized expected and actual result.

Include only the relevant request/response fragments. Remove authorization headers, session cookies, personal data, and unrelated records.

## Impact

Explain who can do what, under which preconditions, and what data or business function is affected. Do not claim broader access than the evidence supports.

## Severity rationale

Use the program's current rubric first. Explain exploitability and confidentiality, integrity, and availability impact. Provide a numeric score only when the inputs and program expectations are clear.

## Suggested remediation

Name the control to enforce at the server-side trust boundary. Include a regression test that covers the affected route and a similar route, where appropriate.
