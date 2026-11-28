# Deploy Farm2Home with Netlify

Netlify will host the React/Vite website. The existing FastAPI API needs a Python server, so deploy it as a Railway Docker service. Netlify's server runtime is Node.js based and does not run this Python API. [Netlify server docs](https://docs.netlify.com/build/server/get-started/)

## 1. Push the project to GitHub

Commit and push the project changes to your existing public repository. Keep `backend/.env` out of GitHub; it is ignored by `.gitignore`.

## 2. Deploy the API on Railway

1. Create a Railway project from the GitHub repository.
2. Set the backend service's root directory to `backend`. Railway will use the existing `Dockerfile` there.
3. Add a PostgreSQL service and set the backend service's `DATABASE_URL` to the database service's connection string.
4. Add these backend variables:
   - `SECRET_KEY`: a new, long random secret.
   - `ADMIN_DEFAULT_PASSWORD`: a new administrator password.
   - `DEMO_SELLER_PASSWORD` and `DEMO_CONSUMER_PASSWORD`: new demo account passwords.
   - `USE_MOCK_PAYMENT`: `true` unless real Razorpay credentials are configured.
   - `UPLOAD_DIR`: `/app/uploads`.
5. Add a Railway volume mounted at `/app/uploads` so uploaded product images persist across deployments.
6. Set the service health check path to `/api/v1/health`, deploy, and copy the generated public API domain.

## 3. Deploy the frontend on Netlify

1. Import the same GitHub repository into Netlify.
2. The root `netlify.toml` sets the frontend base directory, `npm run build` command, `dist` publish directory, and React single-page-app fallback.
3. Add the Netlify environment variable `VITE_API_BASE_URL` with the Railway API domain plus `/api/v1`, for example `https://your-api.up.railway.app/api/v1`.
4. Deploy the Netlify site. After changing `VITE_API_BASE_URL`, trigger a new deploy because Vite embeds it during the build.

Netlify's Git integration automatically deploys new commits pushed to the connected branch. Railway can use the same GitHub repository for API redeploys.
