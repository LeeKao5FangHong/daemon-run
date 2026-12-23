## MODIFIED Requirements

### Requirement: The verification link signs the user in and leads to character creation

The verify-email endpoint SHALL accept the token from the verification link, SHALL mark the email verified, SHALL sign the user in by setting the session cookies, and SHALL return the current user with hasProfile false so that the frontend shows the registration success screen (FR-AUTH-03, FR-AUTH-13, AC-AUTH-06). An expired or already used token SHALL return error code verification_link_invalid and set no cookie. The verification link SHALL point to the frontend and SHALL expire after 30 minutes. The verification link SHALL open the registration success page on the same frontend origin from which sign-up step one or the resend request was submitted, when that origin is one of the redirect URLs allowed by the Supabase Auth configuration; otherwise the link SHALL use the configured site URL. The verification email SHALL NOT contain the Supabase project domain.

#### Scenario: AC-AUTH-06 the verification link signs the user in

- **WHEN** the verify-email endpoint is called with the token from the verification email
- **THEN** the response sets the session cookies and returns the user with emailVerified true and hasProfile false

#### Scenario: AC-AUTH-06 the verification link returns to the frontend where sign-up was submitted

- **WHEN** sign-up step one or the resend request is submitted from a frontend origin
- **THEN** the verification email links to the registration success page on that origin when the origin is an allowed redirect URL, and on the configured site URL otherwise

##### Example: link base by request origin

| Request origin | Allowed redirect URL | Link opens |
| --- | --- | --- |
| https://daemon-run.vercel.app | yes | https://daemon-run.vercel.app/register/verified?token_hash=… |
| http://localhost:5173 | yes | http://localhost:5173/register/verified?token_hash=… |
| https://unknown.example.com | no | http://localhost:5173/register/verified?token_hash=… (site URL) |
| no Origin header | — | http://localhost:5173/register/verified?token_hash=… (site URL) |

#### Scenario: a used verification link is rejected

- **WHEN** the verify-email endpoint is called a second time with the same token
- **THEN** it returns error code verification_link_invalid and sets no session cookie

## ADDED Requirements

### Requirement: Authentication emails are sent from the project's own sending domain

The verification email, the resent verification email and the password reset code email SHALL be sent by Supabase Auth through the Resend SMTP service from the address noreply@daemon-run.app with the sender name "daemon run" (FR-AUTH-03, FR-AUTH-06, FR-AUTH-09). These emails SHALL reach any email address, not only members of the Supabase project, and SHALL arrive within 1 minute (NFR-AUTH-06). The sending domain SHALL publish SPF, DKIM and DMARC records (NFR-NOTI-03). The verification email SHALL use the template supabase/templates/confirmation.html and the password reset code email SHALL use supabase/templates/recovery.html, which shows the six-digit code. The Resend API key SHALL be supplied from the environment variable RESEND_API_KEY and SHALL NOT be stored in the repository.

#### Scenario: AC-AUTH-05 the verification email arrives within 1 minute

- **WHEN** sign-up step one is submitted with a valid nickname, email and password, using an email address that is not a member of the Supabase project
- **THEN** that inbox receives the verification email from noreply@daemon-run.app within 1 minute, and the email does not contain the Supabase project domain

#### Scenario: AC-AUTH-11 only a registered email receives the reset code email

- **WHEN** forgot password is submitted with a registered email, and separately with an unregistered email
- **THEN** only the registered inbox receives the email, and it shows the six-digit code with its 30-minute lifetime, single use and 3 wrong attempts limit

#### Scenario: AC-AUTH-17 an unverified user can resend the verification email from sign-in

- **WHEN** a registered but unverified user signs in with the correct password and then presses resend
- **THEN** sign-in is refused with error code email_not_verified, and the inbox receives a new verification email within 1 minute

#### Scenario: the sending domain passes SPF, DKIM and DMARC

- **WHEN** a verification email sent through Resend is inspected in the recipient's mailbox (for example Gmail "Show original")
- **THEN** SPF, DKIM and DMARC all report pass for daemon-run.app
