# Deploying StayFinder

The live setup uses three free services:

```
Browser ──▶ Vercel (React build) ──/api/* rewrite──▶ Render (Express API) ──▶ MongoDB Atlas
            https://<project>.vercel.app             https://<service>.onrender.com
```

**Why the Vercel rewrite?** The browser only ever talks to the Vercel address. Vercel forwards `/api/*` to Render behind the scenes, so the login cookie is a normal **first-party** cookie for your Vercel domain. This is what lets `SameSite=Lax` and the CSRF checks work (see [ARCHITECTURE.md §5a](ARCHITECTURE.md)). It is the same idea as the Vite proxy you use in development.

> Do the steps in order. Each step ends with a check, so you know it worked before moving on.

---

## 0. Before you start

- Your code is on GitHub (a repository you own).
- `npm test` passes in `server/` and in `client/`.
- `server/.env` is **not** in the repository. Check this with `git ls-files | grep .env`: the output should show only the `.env.example` files.

## 1. MongoDB Atlas (the database)

1. Create a free **M0** cluster at https://cloud.mongodb.com.
2. **Database Access** → add a database user with a long generated password. Give it the "Read and write to any database" role.
3. **Network Access** → add `0.0.0.0/0` (allow from anywhere).
   *Why:* Render's free plan has no fixed IP address, so Atlas can't allow-list it. Your strong database password is what protects the data.
4. **Connect → Drivers** → copy the connection string. Put in your user and password, and add the database name `stayfinder` before the `?`:
   ```
   mongodb+srv://<user>:<password>@<cluster-host>/stayfinder?retryWrites=true&w=majority
   ```
   If the password has special characters such as `@` or `#`, they must be URL-encoded. A password with only letters and digits avoids this.
5. Fill the database **from your own computer**. Temporarily set `MONGODB_URI` in `server/.env` to the Atlas string and set `ADMIN_EMAIL`/`ADMIN_PASSWORD` to the admin account you want live. Then:
   ```bash
   cd server
   npm run db:check        # ✓ ping + write/read/delete
   npm run seed            # 20 clearly labelled demo listings
   npm run create-admin    # your real admin account
   ```

**Check:** in Atlas → Browse Collections you see `pgs` (20 documents) and `users` (1 admin).

## 2. Render (the API)

1. On https://render.com choose **New → Blueprint**, connect your GitHub repository, and select it. Render reads `render.yaml` from the repository root.
2. It asks for the values marked `sync: false`:
   - `MONGODB_URI`: the Atlas string from step 1.
   - `CLIENT_URL`: the address your site **will** have on Vercel, `https://<project-name>.vercel.app`. You choose the project name in step 3. Use `https://`, with no trailing slash.
3. `JWT_SECRET` is generated for you by Render (a long random value). `NODE_ENV=production` and `TRUST_PROXY=2` are already set.
4. Click **Apply** and wait for the deploy to finish.

**Check:** open `https://<service>.onrender.com/api/health`. You should see `"status":"ok","database":"connected"`.

If the deploy fails, open the service's **Logs**. The server explains itself, for example `Missing required environment variable: MONGODB_URI` or `In production every CLIENT_URL must start with https://`.

## 3. Point the frontend at your API

Edit `client/vercel.json` and replace `YOUR-RENDER-SERVICE` with your Render host:

```json
"destination": "https://stayfinder-api.onrender.com/api/:path*"
```

Commit and push. (If you forget, the Vercel build stops with a message telling you to do this.)

## 4. Vercel (the website)

1. On https://vercel.com choose **Add New → Project** and import the same repository.
2. Set **Root Directory** to `client`. Vercel detects Vite automatically: the build command is `npm run build` and the output folder is `dist`.
3. No environment variables are needed. The app calls `/api`, which the rewrite forwards to Render.
4. **Deploy**.

**Check:** the project's URL should match the `CLIENT_URL` you gave Render. If Vercel gave you a different address, update `CLIENT_URL` in Render (Environment tab) and redeploy the API.

## 5. Smoke test the live site

| Try this | Expected |
|---|---|
| Open the home page | Featured listings load (the first load can take ~50 s while Render's free plan wakes up, see below) |
| Filter by a locality, open a listing, refresh the page | The page and the filters survive the refresh |
| Sign up, save a favourite, log out and back in | The favourite is still there |
| DevTools → Application → Cookies | `sf_token` shows **HttpOnly ✓ Secure ✓ SameSite Lax** |
| Log in as the admin, add, edit and delete a listing | Each change shows up on the public pages |
| Open `/admin` as a normal user | "Admins only"; the admin API answers 403 |

You can also run the Postman collection against production: duplicate the environment, set `baseUrl` to `https://<project>.vercel.app/api`, and run it. It creates and then deletes one test listing and registers one test user.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| First request is very slow or shows the error screen | Render's free plan sleeps after 15 minutes without traffic and takes ~50 s to wake up. Click **Try again**. A paid plan or an uptime pinger avoids this |
| Saving or logging in gives **403 "Request origin is not allowed"** | `CLIENT_URL` on Render doesn't exactly match the address in your browser. Vercel *preview* deployments have different URLs; to use them, add them comma-separated: `https://a.vercel.app,https://b.vercel.app` |
| Logging in "works" but you're immediately logged out | The site was opened over `http://`, or through the Render URL directly. Always use the Vercel `https://` address |
| **429 Too many attempts** | The login rate limit: 10 attempts per 15 minutes per IP. Wait, or raise `AUTH_RATE_LIMIT` |
| Every visitor seems to share one rate limit | The proxy count is wrong for your setup. `TRUST_PROXY=2` is right for browser → Vercel → Render. If you call Render directly (no Vercel), use `1` |
| API 500 errors | Render → Logs shows the real error (users only ever see a generic message) |

## What could not be tested before handover

All of the following was tested locally, but **not** on real Vercel, Render or Atlas accounts. The development sandbox has no access to them.

- **Tested locally:** the production build was served with the exact headers from `vercel.json` (including the Content-Security-Policy), with `/api` forwarded to the API, and the full browser test suites passed. `render.yaml` uses Render's documented Blueprint fields.
- **Assumption 1:** Vercel forwards the browser's `Origin` header and `Set-Cookie` responses through the rewrite (it is documented to proxy requests).
- **Assumption 2:** Vercel sets `X-Forwarded-For` to the visitor's IP. This is what `TRUST_PROXY=2` relies on.

If the smoke test in step 5 passes, both assumptions hold.
