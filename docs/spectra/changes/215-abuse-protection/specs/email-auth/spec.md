## ADDED Requirements

### Requirement: Auth forms run a bot check before submitting (NFR-AUTH-07)

Registration step one, the login page, the forgot password page, and the 「重寄驗證信」 and 「重新發送」 buttons SHALL obtain a Cloudflare Turnstile result through the TurnstileWidget component and SHALL send it with the request. Most visitors SHALL NOT need to interact; the widget SHALL appear only when Turnstile asks for interaction. When no result is available at submission, or the API returns captcha_failed, the screen SHALL show 「請重新完成驗證」 and SHALL show the bot check again. After every request that used a result, the widget SHALL be reset so the next request gets a new result.

#### Scenario: AC-AUTH-21 a failed bot check asks the visitor to verify again

- **WHEN** the visitor on registration step one, the login page or the forgot password page, with all fields correctly filled, submits while the bot check has not passed or has no result
- **THEN** the screen shows 「請重新完成驗證」 and shows the bot check again, and no email is sent

#### Scenario: AC-AUTH-22 a passed bot check keeps the existing flow

- **WHEN** the visitor on registration step one, the login page or the forgot password page, with all fields correctly filled, submits after passing the bot check
- **THEN** registration sends the verification email, login enters the home page, and forgot password enters the code entry screen, the same as before the bot check was added
