## ADDED Requirements

### Requirement: Sign-up, resend, sign-in and forgot-password requests pass a bot check first

The endpoints POST /api/v1/auth/signup, POST /api/v1/auth/signup/resend, POST /api/v1/auth/login and POST /api/v1/auth/password/forgot SHALL accept an optional captchaToken field and SHALL confirm it with Cloudflare Turnstile from the api function before doing anything else (NFR-AUTH-07). When captchaToken is missing, is rejected by Turnstile, or cannot be confirmed because Turnstile is unreachable or the secret is not configured, the endpoint SHALL return HTTP 400 with error code captcha_failed, SHALL NOT call Supabase Auth, SHALL NOT send any email, and SHALL NOT change the sign-in failure count used by the lockout (NFR-AUTH-03). When the token passes, each endpoint SHALL behave exactly as it does without the bot check. The bot check SHALL NOT use the Supabase Auth captcha setting, so that confirming the current password and the sign-in after a password reset keep working without a token. The verify-email, verify-reset-code and reset-password endpoints SHALL NOT require a bot check.

#### Scenario: AC-AUTH-21 a failed or missing bot check is rejected without email or lockout

- **WHEN** sign-up, resend, sign-in or forgot-password is called with all fields valid but with a captchaToken that Turnstile rejects or with no captchaToken
- **THEN** the response is HTTP 400 with error code captcha_failed and no email is sent

##### Example: each endpoint without a passing token

| Endpoint | captchaToken | Response | Email sent |
| --- | --- | --- | --- |
| POST /auth/signup | missing | 400 captcha_failed | none |
| POST /auth/signup/resend | rejected | 400 captcha_failed | none |
| POST /auth/login | rejected | 400 captcha_failed | — |
| POST /auth/password/forgot | missing | 400 captcha_failed | none |

#### Scenario: AC-AUTH-21 failed bot checks do not lock the account

- **WHEN** sign-in is called 5 times with a wrong password and a captchaToken that Turnstile rejects, and then with the correct password and a passing captchaToken
- **THEN** the first 5 calls return captcha_failed, the sign-in failure count does not increase, and the last call signs the user in instead of returning account_locked

#### Scenario: AC-AUTH-22 a passing bot check keeps the existing behavior

- **WHEN** sign-up, sign-in or forgot-password is called with all fields valid and a captchaToken that Turnstile accepts
- **THEN** sign-up creates the account and sends the verification email, sign-in sets the session cookies and returns the user, and forgot-password returns 204 and sends the code to a registered email
