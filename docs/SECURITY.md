# StayFinder security review

What each risk is, how StayFinder handles it, and which automated test proves it. Server tests are in `server/tests/`, frontend tests in `client/src/utils/__tests__/`, and API checks in the Postman collection (`docs/postman/`).

## Protections in place

| Risk | Protection | Proven by |
|---|---|---|
| **Stolen login token (XSS)** | The JWT lives only in an `httpOnly` cookie: page JavaScript can't read it, and it is never in a response body | `api/auth.test.js` (cookie flags, no token in body); Postman "Register" |
| **CSRF** (another site making your browser act as you) | `SameSite=Lax` cookie + `verifyOrigin` (403 for foreign Origin/Referer on POST/PUT/PATCH/DELETE) + `requireJson` (415 for form posts) + strict CORS | `app.test.js` "CSRF and injection protections" |
| **Forged tokens** | HS256 signature with a secret of 32+ characters; the algorithm is pinned (no `alg:none`); the server **refuses to start** with a short secret or the `.env.example` placeholder | `api/auth.test.js` (tampered/expired tokens → 401); `config/env.test.js` |
| **Privilege escalation** | Admins are created **only** by `npm run create-admin`; `register` rejects unknown fields such as `role` (400); `protect` re-loads the user from the DB on every request, so a removed or demoted user loses access immediately | `api/auth.test.js`, `scripts/createAdmin.test.js` |
| **Admin actions by normal users** | Every admin route checks the role **on the server** (`authorize('admin')`): guest → 401, user → 403. Hiding buttons in React is only for convenience | `api/pgs.test.js`, `api/favourites-admin.test.js`; Postman folder 2 |
| **Password guessing** | `express-rate-limit`: 10 login/register attempts per 15 min per IP (429), plus a general API limit (600 per 15 min) | `api/auth.test.js` (rate limit), `app.test.js` (headers) |
| **Password storage** | bcrypt (cost 12); never returned by the API (`select: false` + `toJSON`); 8–72 characters (bcrypt ignores bytes after 72) | `models/user-favourite.test.js` |
| **Account probing at login** | Unknown email and wrong password give the same 401 message, and a dummy hash keeps the response time similar | `api/auth.test.js` |
| **NoSQL injection** | Bodies with keys starting with `$` or containing `.` → 400; express-validator checks every field's type; Express 5 doesn't build nested objects from query strings | `app.test.js`; Postman "NoSQL injection attempt" |
| **Mass assignment** | `allowFields` rejects unknown body fields; `source` can't change after creation | `api/pgs.test.js` |
| **Fake "verified" listings** | Demo listings can never be verified: blocked by a schema hook, an update hook, the admin controller and the UI (option disabled); the public `isVerified` flag is computed and is always false for demo listings | `models/pg.test.js`, `api/favourites-admin.test.js` |
| **Owner contact details leaking** | `contact` is `select: false` in the schema. It is shown to admins, to logged-in users only if `showContact` is on, and never to guests | `api/pgs.test.js`; Postman "Guests never see contact details" |
| **Open redirect after login** | `safeNext` only allows same-site paths (blocks `https://…`, `//…`, `/\…`, control characters) | `client/…/validation.test.js` |
| **Error messages leaking internals** | The central error handler returns a generic 500; details appear only in server logs (and in the response during development) | `app.test.js` |
| **Personal data cached by a CDN** | Every `/api` response has `Cache-Control: no-store` | `app.test.js`; Postman "Health check" |
| **Large-payload abuse** | JSON bodies are limited to 100 kb (413); `limit` is at most 50 and `ids` at most 50 | `app.test.js`, `api/pgs.test.js` |
| **Clickjacking, MIME sniffing, injected scripts** | API: `helmet` headers. Website: `vercel.json` sends CSP (`script-src 'self'`), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` | `app.test.js`; the browser suite passed with the CSP applied |
| **Secrets in Git** | `.env` is git-ignored; only `.env.example` with placeholders is committed; the Postman environment has an empty `adminPassword` (type *secret*) | Manual scan in Phase 5: no secrets in tracked files |
| **Vulnerable dependencies** | `npm audit`: 0 vulnerabilities in server production dependencies and in the client | Run `npm audit` again before each release |

## Fixed during the Phase 5 review

1. **The placeholder JWT secret was accepted.** `replace_with_a_long_random_string` is 33 characters, so it passed the length check. Anyone who copied `.env.example` unchanged would have used a public secret, and an attacker could have forged admin tokens with it. The server now refuses it.
2. **Production misconfiguration is caught at startup.** A non-`https://` `CLIENT_URL` in production now fails fast with a clear message; before, it would have caused silent login failures.
3. **Rate limiting behind two proxies.** Behind Vercel → Render, trusting only one proxy hop would have made every visitor look like the same Vercel IP, so they would all share one rate limit. The number of hops is now configurable (`TRUST_PROXY`, set to `2` in `render.yaml`).
4. **Added:** a general API rate limit and `Cache-Control: no-store` on every API response.
5. **Open-redirect hardening.** `/\evil.com` (which browsers treat as `//evil.com`) is now rejected.
6. **UI bug:** listings updated 360–364 days ago showed "0 years ago"; they now show "11 months ago".

## Known limitations (acceptable for this project, worth knowing)

- **Logging out doesn't revoke a token.** It deletes the cookie, but a copied token stays valid until it expires (7 days). A fix would be a `tokenVersion` field on the user, checked by `protect` and incremented on logout or password change.
- **Registration reveals whether an email exists** (409 "already exists"). This is common practice for usability; the rate limit stops bulk probing.
- **Rate-limit counters are kept in memory.** They reset when the server restarts and aren't shared between instances. A shared store such as Redis would be needed for multiple servers.
- **Atlas allows `0.0.0.0/0`** because Render's free plan has no fixed IP. The database password is the protection, so keep it long and random.
- **Listing photos are loaded from third-party hosts** (admin-entered URLs), which can see visitors' IP addresses. Uploading images to our own storage would avoid this.
- **No email verification or password reset.** Both would be next steps for a real launch.
