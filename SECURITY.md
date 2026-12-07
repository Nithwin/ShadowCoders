# Security Policy

## Supported Versions

The following versions receive security updates:

| Version | Supported |
| ------- | --------- |
| main branch | Yes |
| latest tagged release | Yes |
| older releases | No |

## Reporting a Vulnerability

Please do not disclose security vulnerabilities through public GitHub issues,
pull requests, or discussions.

Report vulnerabilities privately by using GitHub's
[Security Advisories](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)
feature for this repository.

Include:

- A description of the vulnerability and its impact
- Steps to reproduce or a proof of concept
- Affected endpoints, versions, or components
- Any suggested remediation

You can expect an acknowledgement within 72 hours and a status update within
seven days. Please give the maintainers reasonable time to address the issue
before any public disclosure.

## Security Notes for Deployments

- Always replace the default `JWT_SECRET` and seeded administrator credentials.
- Terminate TLS at a reverse proxy and set secure cookie flags in production.
- Restrict CORS with `CORS_ORIGINS`.
- Code execution runs in a constrained process; enable strong isolation
  (container or VM boundary) before exposing it to untrusted users.
- Keep dependencies current and monitor advisories for Go and npm packages.

## Scope

The following are in scope:

- Authentication and authorization flaws
- SQL injection or data exposure
- Remote code execution
- Cross-site scripting or request forgery
- Denial of service through API abuse

Out of scope:

- Findings that require physical access to a device
- Social engineering
- Vulnerabilities in third-party services
- Reports generated solely by automated scanners without a demonstrated impact
