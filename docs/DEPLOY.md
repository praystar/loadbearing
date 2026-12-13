# Deploying to Vercel

The site and the API go out together as one Vercel project:

- **The website** is built by Vite into `client/dist` and served as static files.
- **The API** runs as one Vercel Function, `api/index.js`, which wraps the same Express app used locally.
- **Same address:** the browser calls `/api/...` on the site's own address. Cookies work without any CORS setup.

`vercel.json` already holds the install command, the build command, the output folder and the routes. You only need a database and the settings below.

## 1. Make a MongoDB database in the cloud

Vercel cannot reach the MongoDB on your computer, so use MongoDB Atlas. Its free M0 tier is enough.

1. Sign in at [cloud.mongodb.com](https://cloud.mongodb.com) and create a free **M0** cluster.
2. **Database Access** → **Add New Database User**. Pick a username and a generated password, with the role **Read and write to any database**.
3. **Network Access** → **Add IP Address** → **Allow access from anywhere** (`0.0.0.0/0`). Vercel's addresses change, so a fixed list will not work.
4. **Database** → **Connect** → **Drivers**. Copy the connection string and add the database name `loadbearing` before the `?`:

   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/loadbearing?retryWrites=true&w=majority
   ```

   If the password has characters such as `@`, `:` or `/`, they must be URL-encoded. A generated password avoids this.

## 2. Import the project

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. **Add New** → **Project**, then **Import** the `loadbearing` repository.
3. Leave **Framework Preset** on **Other** and **Root Directory** on `./`. Leave the build and output settings alone: `vercel.json` sets them.
4. Open **Environment Variables** and add the ones below, before the first deploy.

## 3. Environment variables

| Name | Needed | Value |
|---|---|---|
| `MONGO_URI` | Yes | The Atlas connection string from step 1. |
| `APP_URL` | Yes | The site's address, such as `https://loadbearing.vercel.app`, with no trailing `/`. Links in emails point here. |
| `SMTP_HOST` | For email | The mail server, such as `smtp.gmail.com`. Without it, email stays off and the app says so on each repair. |
| `SMTP_PORT` | For email | `465` for Gmail, or `587` for most others. |
| `SMTP_SECURE` | For email | `true` with port 465, `false` with 587. |
| `SMTP_USER` | For email | The mail account's login, such as the Gmail address. |
| `SMTP_PASS` | For email | The account's app password, not its normal password. For Gmail, turn on 2-Step Verification, then make one under **Google Account → Security → App passwords**. |
| `MAIL_FROM` | Optional | Who emails come from, such as `Loadbearing <you@gmail.com>`. Gmail only sends as its own address. |
| `GEMINI_API_KEY` | For AI drafting | A key from [Google AI Studio](https://aistudio.google.com/apikey). Without it, the draft box on the Workflows page says the assistant is off. |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-3.5-flash-lite`. |
| `APP_TIMEZONE` | Optional | Defaults to `Asia/Kolkata`. Decides when "today" starts for review dates. |

Do **not** set these:

- `NODE_ENV`: Vercel sets it. Setting it to `production` yourself makes the install skip Vite, and the build fails.
- `PORT`: Vercel ignores it.
- `TRUST_PROXY`: the app detects Vercel and trusts its proxy, so each visitor's real address is what login limits count.

Mark `MONGO_URI` and `SMTP_PASS` as **Sensitive**, so nobody can read them back from the dashboard.

## 4. Deploy and check

1. Click **Deploy**. When it finishes, Vercel shows the site's address.
2. If that address is not the one you put in `APP_URL`, change `APP_URL`. Then **Deployments** → **⋯** → **Redeploy**: settings only apply to new deployments.
3. Open `https://YOUR-SITE/api/health`. It should show `{"status":"ok"}`.
4. Open the site, sign up, start a team, and add an assumption.
5. Optional sample data: run the seed from your computer against Atlas. It refuses to touch a database that already has data; `npm run seed -- --reset` wipes it first.

   ```powershell
   $env:MONGO_URI = "your Atlas string"; npm run seed; Remove-Item Env:MONGO_URI
   ```

Every push to `main` now deploys to production. Every other branch gets its own preview address.

## What behaves differently on Vercel

- **Live team updates are best effort.** Vercel may run several copies of the API. A join only reaches people connected to the same copy as the person joining. Connections also close after the function's time limit, and the browser reconnects by itself. A refresh always shows the true team.
- **Login limits are counted per copy** of the API, so an attacker spread across copies gets a few more tries. For a strict limit, keep the counts in a shared store such as Redis.
- **AI draft limits are counted per copy too**, so each person may get more than 20 drafts an hour when Vercel runs several copies. Set a spending cap on the Gemini key if cost matters.
- **Emails are sent during the request.** A slow mail server makes "It broke" slow to answer.
