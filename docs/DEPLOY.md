# Running KereWatch with a permanent database

The browser and API share one origin. Express serves the Vite build and handles /api requests. Use one Node web service, a dedicated MongoDB database and HTTPS for a public deployment. Hosting and database plans may have costs. Confirm the selected plan before creating resources.

## Private rehearsal

1. Create an empty database for testing. Copy `.env.example` to `.env` and set MONGODB_URI with an explicit database name. Set NODE_ENV to development and DEMO_MODE to false for a local HTTP rehearsal. The service then listens only on 127.0.0.1.
2. Run `npm ci --include=dev`, `npm run build` and `npm start`. With port 4000 open http://127.0.0.1:4000. Keep real secrets in .env outside version control.
3. In a second terminal in the project root, run the staff commands below. Register a separate citizen through the app. All three accounts should use different email addresses.

```sh
npm run staff -- admin
npm run staff -- officer
```

Enter a display name, email and a unique 10–128 character password. Field officer names appear publicly. The CLI will refuse existing email addresses. It reads the target URI from the process environment or the project .env file. Check the intended database before running it.

## Example public deployment with Render and Atlas

This repository includes a [Render Blueprint](../render.yaml). To use it, connect the repository in Render, create a Blueprint from the main branch and review the free Singapore web service. Enter the MongoDB connection string in Render's private MONGODB_URI field. Keep it out of Git and the browser bundle. Keep the database name in the path, for example `/kerewatch`. Finish the Atlas access-list and staff steps below. If you use the Blueprint, skip the manual creation of a second web service.

The Blueprint assumes Render's reverse proxy is the only trusted hop. Check that assumption before adding any external proxy. Find the service's outbound addresses in **Connect → Outbound** and allow those addresses in Atlas. If the first deploy failed while waiting for the IP list, redeploy once Atlas is configured.

1. Push the extracted project contents to the team's shared GitHub repository with package.json at the root. Keep .env, .data, node_modules, demo video and logs out of Git. Review the source and passing CI checks before publishing.
2. In [MongoDB Atlas](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/), create a dedicated database user with readWrite on the project database. Allow the web service's outbound IP addresses and, temporarily, your trusted setup machine. Use the Node driver connection string with a database name such as `/kerewatch` before the query parameters. Encode special characters in credentials.
3. In [Render Web Services](https://render.com/docs/web-services), connect the reviewed branch. Choose Node, use the project root and set the following values.

| Setting | Value |
| --- | --- |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check | `/api/health` |
| NODE_VERSION | `24.21.0` or a tested Node 24 patch |
| NODE_ENV | `production` |
| DEMO_MODE | `false` |
| MONGODB_URI | Store the dedicated Atlas URI as a service secret |
| PORT | Use the host-provided value |
| TRUST_PROXY_HOPS | Set only after checking the trusted proxy chain. Use 1 for exactly one trusted reverse proxy with no direct access. |

4. Provide that same URI privately to the local staff CLI. Create an admin and an officer. Remove the temporary setup IP from Atlas when finished. Exclude all demo accounts. Production refuses to start in demo mode or with a database containing seeded accounts.
5. Verify the HTTPS URL and /api/health, register a test citizen and complete a full report cycle. Check persistence after a restart. Try a second officer and confirm they cannot edit someone else's task. Record the actual URL, release commit and results in the submission record. Roll back to the last passing build if verification fails and check database compatibility before restoring any backup.

Use this as a class pilot with fictional, non-sensitive examples. Public posts and photos need a moderation and removal procedure before community rollout. Configure backups, privacy and retention rules, monitoring, and shared rate-limit storage before scaling beyond a single process. The current project does not provide email verification, password recovery or a live government integration.

## API at a glance

Requests use same-origin cookies. Every write requires JSON and the header `X-KereWatch: 1`. Errors have an `error` string. The server rejects cross-site writes. See the [OWASP guidance on custom request headers](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#employing-custom-request-headers-for-ajaxapi) and [scrypt password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt).

| Method and path | Access and input |
| --- | --- |
| GET /api/health | Public. Pings MongoDB. |
| GET /api/session | Current profile or null and the demo flag. |
| POST /api/register | Public. name, email, password. Creates a citizen session. |
| POST /api/login | Public. email, password. Rotates the session. |
| POST /api/logout | Empty JSON object. Revokes the session. |
| GET /api/reports | Public. Includes history, counts and flags specific to this viewer. |
| GET /api/reports/:id/photo | Public. JPEG if attached. |
| POST /api/reports | Citizen. lake, category, landmark, title, description and optional photo data URL. JPEG, PNG or WebP up to 2 MiB and 32 megapixels. |
| PUT /api/reports/:id/support | Other citizen, unresolved reports. Boolean supported. |
| GET /api/officers | Admin. Lists available officers. |
| PATCH /api/reports/:id/assign | Admin. officerId. Allowed while open or assigned. |
| PATCH /api/reports/:id/status | Assigned officer or original reporter. status and a 5–500 character note. See [case lifecycle](DESIGN.md). |

Responses use 400 for invalid data, 401 for missing login, 403 for insufficient permission or a rejected write header, 404 for missing resources, 409 for workflow conflicts, 413 for oversized requests and 429 for rate limits. The app limits failed authentication attempts to 12 per IP every 15 minutes and writes to 100 per IP every five minutes.
