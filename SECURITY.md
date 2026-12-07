# Security and limitations

This repository describes a local development prototype, not a certified or audited secure service.

## Controls implemented in the development project

- File validation, supported-format allowlist, file size limits, signature checks and ClamAV scanning before extraction.
- Reject or fail closed on invalid documents and scanner unavailability. A positive malware detection test was not independently confirmed.
- Treat extracted content as untrusted; do not interpret it as system instructions.
- Restricted database worker role prototype, scoped worker functions and TLS certificate/hostname verification.

## Required before public use

- Real authentication, server-verified tenant ownership, authorization and rate limiting for all webhooks. Client-supplied user/session identifiers are not authentication.
- Validate least-privilege roles, RLS, grants and SECURITY DEFINER functions in a clean database.
- Rotate any previously exposed credentials; keep all keys and passwords in a secret store. Never commit raw exports, test payloads, private user data, notebook outputs or connection strings.
- Review workflow parameters and SQL bodies for hardcoded credentials, private identifiers, test documents and sensitive prompt examples. Removing credential references is not a complete audit.
- Add upload limits before buffering, parser isolation, antivirus freshness checks, positive malware detection validation, logging controls and data-retention/deletion policy.
- Review external processing by LLM, search, image and embedding providers before handling confidential documents.
- Do not publish the local n8n endpoints or ClamD socket directly to the internet.

If a secret is exposed, revoke or rotate it immediately; removal from the latest commit does not remove it from Git history.
