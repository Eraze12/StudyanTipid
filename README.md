# StudyanTipid

Study hard. Spend smart. Stay tipid.

[Open StudyanTipid on Render](https://studyantipid.onrender.com) · [API health](https://studyantipid.onrender.com/api/health)

StudyanTipid helps students track allowances, expenses and weekly budgets in Philippine pesos. Register with email and password, record income or an expense, then review the dashboard. Transactions can be edited or deleted from the history. Each account has its own records and weekly spending limit.

Expenses can be classified as needs or wants within any existing category. Spending Insights shows spending since Monday, the average per elapsed calendar day, category totals, and a rule-based TipidTip. Earlier expenses without a classification appear as **Unclassified** until edited.

The React frontend uses relative Express REST endpoints. Express verifies Firebase ID tokens and uses Firebase Admin to read and write Cloud Firestore. Vite builds the frontend for the same Express process that serves the API.

## Run the production build locally

Install Node.js 26 LTS (includes npm) and Git. Complete the Firebase setup below. On Windows, open a new PowerShell terminal after installation. From the project root run

```powershell
npm.cmd ci --include=dev
npm.cmd run build
npm.cmd start
```

Open http://127.0.0.1:3000 and choose **New here? Create an account**. In a second terminal, run `Invoke-RestMethod http://127.0.0.1:3000/api/health`. Expect the status value `ok`. Use Ctrl+C in the server terminal to stop it.

For development, run `npm.cmd run dev:api` and `npm.cmd run dev` in separate terminals. Open the address Vite prints. Vite proxies relative API requests to Express on port 3000.

## Deploy to Render

1. Push the source and package-lock.json to the GitHub repository's main branch.
2. In the Render dashboard choose **New → Blueprint**, connect GitHub, select the repository, and review the single Free web service defined in render.yaml. Apply the blueprint.
3. For manual setup instead, choose **New → Web Service**, connect the repository, select **Node**, branch **main**, and **Free**. Leave the root directory empty. Set the build command to `npm ci --include=dev && npm run build`, start command to `npm start`, and health check path to `/api/health`.
4. Set the Firebase variables and secret file below. Wait for **Live**, open the assigned HTTPS URL, and open `/api/health` at the same domain. Expect `{"status":"ok"}`. Verify persistence using the demonstration steps below. If Firebase configuration is missing the page offers a connection retry.

Express serves the Vite output in dist and listens on the Render-assigned PORT on 0.0.0.0. Deep links load the frontend. Missing API routes return JSON with HTTP 404.

## Firebase configuration

1. Create a project in the Firebase console. Register a Web app in Project settings. Copy its `projectId` into `FIREBASE_PROJECT_ID` and its web `apiKey` into `FIREBASE_WEB_API_KEY`. Express exposes only the public browser configuration at `/api/firebase-config`.
2. Open **Authentication → Sign-in method** and enable Email/Password.
3. Open **Firestore Database → Create database**, choose the default Standard database in an appropriate region, and start in production mode. In its Rules tab confirm the rules deny direct client reads and writes. All database access goes through Express.
4. Under **Project settings → Service accounts → Firebase Admin SDK**, generate a key for the backend. Keep it in the ignored `secrets/service-account.json` locally. Run `Copy-Item .env.example .env`, set the two web configuration values, and uncomment `GOOGLE_APPLICATION_CREDENTIALS=./secrets/service-account.json`. Keep the private key out of chat, source code and Git.
5. In Render, open the service's **Environment → Secret Files** and add `service-account.json` with the downloaded JSON as its contents. Add the server environment variables `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/service-account.json`, `FIREBASE_PROJECT_ID` and `FIREBASE_WEB_API_KEY`. Save and deploy. Use the same Firebase project for all three settings.
6. In Firebase Authentication settings, add the service hostname to **Authorized domains** and add `localhost` or `127.0.0.1` if used for local development. Keep emulator environment variables unset on Render.

## Data and calculations

Express scopes data to the verified user's UID. Transactions are stored at `users/{uid}/transactions/{id}` and the weekly budget at `users/{uid}/settings/budget`. Firestore assigns transaction IDs and timestamps. Transaction dates are calendar dates in Philippine time. A budget repeats weekly from Monday, and a limit of zero clears the budget. The dashboard calculates all-time totals and category shares, today's spending, and spending since Monday from the signed-in user's records. Currency sums use integer centavos.

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| /api/health | GET | Check the web service |
| /api/firebase-config | GET | Public authentication configuration |
| /api/transactions | GET, POST | List or create a transaction |
| /api/transactions/:id | PUT, DELETE | Edit or delete an owned transaction |
| /api/settings | GET, PUT | Read or save the weekly budget and next allowance date |
| /api/savingsGoals | GET, POST | List or create savings goals |
| /api/savingsGoals/:id | PUT, DELETE | Edit or remove a goal |
| /api/savingsGoals/:id/contributions | POST | Allocate savings to an active goal |
| /api/upcomingExpenses | GET, POST | List or create planned payments |
| /api/upcomingExpenses/:id | PUT, DELETE | Edit an unpaid commitment or remove a plan |
| /api/upcomingExpenses/:id/pay | POST | Record a payment and its linked expense together |

Transactions, settings, goals and upcoming expenses require an `Authorization: Bearer <Firebase ID token>` header. Firestore keeps goals in `users/{uid}/savingsGoals` and commitments in `users/{uid}/upcomingExpenses`. Edits, contributions and payment requests include the record's current version.

## Planning an allowance

1. Under **My Budget**, set the next allowance date. Safe to spend subtracts the full expected amount of unpaid bills due by that date (including overdue bills) and the saved amount of active goals from the current balance. It divides the result by the days before allowance day and rounds down to a centavo. A shortfall displays a warning.
2. Use **Tipid Goals** to allocate savings. Contributions leave the transaction balance unchanged. A fully funded goal stays reserved until released or removed. If you use goal savings for an upcoming bill, release or reduce that allocation when assigning the money to the bill.
3. Use **Be Ready For** to track a bill and how much you have set aside. The set-aside is already part of the expected payment. **Mark as paid** records the expected amount as one expense dated today and releases the bill reservation. Edit the estimate first if the actual amount differs. Removing a paid plan keeps its financial history. Deleting its linked transaction reopens the plan if it still exists.

Run `node --test tests/finance.test.js` to check weekly boundaries, legacy classifications, reservation rules and daily estimates.

## Academic demonstration

1. Register a fresh test account. Add ₱1,000 income and a ₱125.50 expense dated today. The balance should be ₱874.50, with ₱125.50 in today's spending and the selected expense category.
2. Set a ₱500 weekly budget. The progress panel should show 25% used and ₱374.50 remaining.
3. Edit the expense to ₱150. Refresh and sign back in. The saved balance should be ₱850. Delete the expense and the balance should return to ₱1,000.
4. Sign in with a separate test account to confirm its history is empty. Repeat on mobile, and open the public link with the local development server stopped.

Free Render web services sleep after 15 idle minutes. The first request can take about a minute to wake the service. Open the site shortly before a demonstration. [Render free-plan details](https://render.com/docs/free)
