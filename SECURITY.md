# Security Policy

## Supported Versions

Only the latest minor release line is supported with security fixes.

| Version | Supported |
| ------- | --------- |
| 0.1.x   | ✅        |
| < 0.1   | ❌        |

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security reports.**

Email `security@toplistbot.com` with:

- A description of the issue and the potential impact.
- Steps to reproduce (proof-of-concept code is very welcome).
- The affected version(s).
- Your suggested fix, if you have one.

You should receive an acknowledgement within 3 business days. We aim to
ship a patched release within 14 days of a confirmed critical report.

## Scope

In scope:

- Vulnerabilities in the `@scrappey/langchain` package code itself.
- Dependency vulnerabilities that are exploitable through this package's
  public API.

Out of scope (report to Scrappey directly at https://scrappey.com):

- Vulnerabilities in the Scrappey API service.
- Issues with pages that Scrappey scrapes on your behalf.

## Handling Credentials

This package never logs, persists, or transmits your Scrappey API key to
any destination other than `https://publisher.scrappey.com/api/v1` (or
the `apiUrl` you explicitly configure). The key is only ever held in
memory for the lifetime of a `ScrappeyLoader` instance.

**You are responsible for:**

- Keeping `SCRAPPEY_API_KEY` out of source control (the included
  `.gitignore` covers `.env*` files).
- Passing the key via environment variables or a secret manager, never
  by hardcoding it in committed code.
- Rotating your key if you suspect it has leaked.

If you spot the key being sent anywhere unexpected, treat it as a
vulnerability and follow the reporting process above.
