# StudyanTipid

Study hard. Spend smart. Stay tipid.

StudyanTipid is a student allowance and expense tracker for Philippine pesos. This initial deployment contains the React landing page and the Express health endpoint. The page checks the running API at the same origin.

## Run the production build locally

Install Node.js 26 LTS (includes npm) and Git. On Windows, open a new PowerShell terminal after installation. From the project root run

```powershell
npm.cmd ci --include=dev
npm.cmd run build
npm.cmd start
```

Open http://127.0.0.1:3000. The page should display **Connected to the API**. In a second terminal, run `Invoke-RestMethod http://127.0.0.1:3000/api/health`. Expect the status value `ok`. Use Ctrl+C in the server terminal to stop it.

For development, run `npm.cmd run dev:api` and `npm.cmd run dev` in separate terminals. Open the address Vite prints. Vite proxies relative API requests to Express on port 3000.

## Deploy the first version

1. Push the source and package-lock.json to the GitHub repository's main branch.
2. In the Render dashboard choose **New → Blueprint**, connect GitHub, select the repository, and review the single Free web service defined in render.yaml. Apply the blueprint.
3. For manual setup instead, choose **New → Web Service**, connect the repository, select **Node**, branch **main**, and **Free**. Leave the root directory empty. Set the build command to `npm ci --include=dev && npm run build`, start command to `npm start`, and health check path to `/api/health`.
4. Wait for **Live**, open the assigned HTTPS URL, and confirm the page connects. Open `/api/health` at the same domain and expect `{"status":"ok"}`. This checks the web process. Database connectivity needs its own test after Firebase setup.

Express serves the Vite output in dist and listens on the Render-assigned PORT on 0.0.0.0. Deep links load the frontend. Missing API routes return JSON with HTTP 404.

## Firebase setup for the next phase

1. Create a project in the Firebase console. Register a Web app in Project settings.
2. Open **Authentication → Sign-in method** and enable Email/Password.
3. Open **Firestore Database → Create database**, choose the default Standard database in an appropriate region, and start in production mode. Direct client reads and writes should stay denied.
4. Under **Project settings → Service accounts → Firebase Admin SDK**, generate a key for the backend. Keep it in the ignored secrets directory locally. Copy .env.example to .env and enable GOOGLE_APPLICATION_CREDENTIALS with the local file path.
5. On Render, use **Environment → Secret Files** to add service-account.json. Set the server variable GOOGLE_APPLICATION_CREDENTIALS to /etc/secrets/service-account.json. Never use a VITE_ prefix for an Admin credential.

The planned data flow is React → authenticated Express API → Firebase Admin → Firestore. Registration, transaction management, budgets and Firestore persistence are scheduled after the first deployment.

Free Render web services sleep after 15 idle minutes. The first request can take about a minute to wake the service. Open the site shortly before a demonstration. [Render free-plan details](https://render.com/docs/free)
