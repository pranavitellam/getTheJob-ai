# GetTheJob AI

## Local development

Use Node 24 with npm. Run npm ci separately inside Backend and Frontend. In Backend, use .env.example as the template for .env. Keep the generated local JWT_SECRET private. Use a separate test database and a server-side GOOGLE_GENAI_API_KEY. Set CHROME_PATH to the installed Edge or Chrome executable on Windows. Run npm test for offline checks. Run npm run dev in both folders in separate terminals. Open http://localhost:5173. Leave VITE_API_URL blank locally for the Vite proxy. The API listens on port 3000 after MongoDB connects.

From Backend, run node smoke.mjs path/to/synthetic.pdf against the running local server with a fictional text PDF under 3 MB. This creates a test account and report, sends synthetic content to Gemini and consumes quota. It checks session creation, token revocation, login, upload, report persistence and PDF bytes. Check the browser separately for cookie retention after refresh.

## Atlas and Render

Use an Atlas database user scoped to the application database. Choose the database in the URI and allow the Render service outbound addresses in Atlas. Keep MONGO_URI in Render's secret settings. Use render.yaml for a new service or update the existing service with Backend as root, npm ci as build command, npm start as start command and /health as health check. Use NODE_ENV=production. Render supplies PORT. Preserve an existing strong JWT_SECRET to retain sessions. Set CLIENT_URL to https://get-the-job-api.vercel.app or the actual frontend origin. Separate additional trusted origins with commas. Configure GOOGLE_GENAI_API_KEY and optionally GEMINI_MODEL for an available structured-output model. Leave CHROME_PATH unset on Render.

Check Render logs for startup failures and MongoDB readiness before sending traffic. Compare the timestamp of the original failing registration with the old service logs. DNS errors, Atlas network access, database authentication and missing environment variables need different fixes. Do not paste full logs containing connection strings or request bodies.

## Vercel

Set Frontend as root, Vite as framework, npm ci as install command, npm run build as build command and dist as output. For direct API requests set VITE_API_URL to the HTTPS Render origin without /api and rebuild. Only this public URL belongs in the frontend. Deploy the frontend and API together because logout now uses POST.

For browsers blocking third-party cookies, prefer a same-origin proxy. Put a rewrite for /api/:path* to https://YOUR-RENDER-HOST/api/:path* before the existing SPA fallback in Frontend/vercel.json, replacing YOUR-RENDER-HOST with the actual host. Remove VITE_API_URL and rebuild. Verify /api/auth/get-me returns JSON, not index.html. Check register, refresh, login, report generation, direct report URL reload and download using synthetic data.

## Source history

This folder started from GitHub's main ZIP. Before committing, fetch origin and reconcile with origin/main in a separate clean checkout. Preserve remote changes. Never force-push this snapshot. Exclude .env files and generated debug artifacts. The upstream snapshot contains Backend/debug.html and Backend/fullpage.png. Review them for private data before publishing. Ignore rules do not remove files already tracked upstream.
