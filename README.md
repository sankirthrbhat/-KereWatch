# KereWatch

**A MERN project for reporting and following up on problems at eight Bengaluru lakes.** A walker can check whether an issue has been reported, support an existing sighting or submit a new one. An admin assigns an officer. The officer documents the work, and the original reporter can reopen the case if the problem remains.

KereWatch is an independent student prototype. It does not send reports to a government agency. The local sample incidents and accounts are fictional. Lake paintings and stock category thumbnails are generated illustrations. Only photos added by a reporter appear as evidence in the detail view.

[Project design](docs/DESIGN.md) · [Sprint board](docs/board.csv) · [Test report](docs/TEST-REPORT.md) · [Deployment guide](docs/DEPLOY.md)

![KereWatch dashboard showing sample reports across eight Bengaluru lakes](docs/dashboard.jpg)

## Run the local demo

Use 64-bit Node.js 24 with npm on a current operating system. The tested machine ran Windows x64 with Node 24.21.0. [Download Node.js](https://nodejs.org/). Clone this repository or extract the ZIP fully to a writable folder.

**Windows shortcut** — Double-click `Start-KereWatch.cmd` inside the extracted KereWatch folder. Leave the terminal open. Once startup completes, visit [http://127.0.0.1:4000](http://127.0.0.1:4000).

**Terminal** — Open a terminal in the folder containing `package.json`. Run these commands in order.

```sh
npm ci --include=dev
npm run demo
```

If PowerShell blocks npm scripts, use `npm.cmd` in place of `npm`. No global packages, cloud database, API keys or .env file are required for the local demo.

The first run needs internet for the dependencies and the official MongoDB 8.0.19 binary. The database download on Windows x64 was about 756 MiB. Allow time for download, verification and extraction. The package caches the binary. The demo runs a real MongoDB process on loopback and keeps data in `.data/` across restarts. Press Ctrl+C to stop. Use only fictional observations on this local instance.

## Try the three roles

Select **Sign in**, then use a demo role button. Select your initials to switch. You can also register a new citizen with your own test email. Registration always creates a citizen.

| Local role | Email | Password | First action |
| --- | --- | --- | --- |
| Citizen | citizen@kere.test | LakeDemo!2026 | Select Report an issue |
| Admin | admin@kere.test | LakeDemo!2026 | Go to Assignments |
| Field officer | officer@kere.test | LakeDemo!2026 | Check My tasks as Arjun Kumar |
| Second field officer | neha@kere.test | LakeDemo!2026 | Check assignment isolation as Neha Prasad |

1. As **Citizen**, choose Ulsoor Lake and Waste dumping. Enter a short title, a nearby landmark and a description of at least ten characters. Photo is optional. If a suggestion matches, open it and support that report instead.
2. As **Admin**, open the new report and assign Arjun Kumar.
3. As **Field officer**, open the task, add a note and select **Start work**. Describe the outcome and select **Mark resolved**.
4. Return to the original **Citizen** account. Open **My reports** and check the timeline. Enter a reason and select **Reopen report**. The case returns to the assignment queue with its history intact.

## Developer commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local MongoDB, Express and Vite with hot reload. Open http://127.0.0.1:5173. |
| `npm run lint` | Check server, client, scripts and tests with ESLint. |
| `npm test` | Run the API suite against a separate disposable MongoDB instance. |
| `npm run build` | Compile the React app into dist/. |
| `npm start` | Start the Express service with your own MONGODB_URI. Build first. |
| `npm run staff -- officer` | Create a staff user on the explicitly configured database. The other accepted role is admin. |

## Where to look

- **[Project design](docs/DESIGN.md)** covers the Bangalore problem, local evidence, existing solutions, permissions, MERN architecture, data model and scope.
- **[Team plan](docs/TEAM.md)** includes three sprints, five roles, a GitHub workflow and individual viva prompts. Fill in the [20-task board](docs/board.csv) and [daily worklog](docs/daily-worklog.csv) with real names, dates and evidence.
- **[Test report](docs/TEST-REPORT.md)** records local verification and what remains to test.
- **[Deployment and API](docs/DEPLOY.md)** covers Atlas, hosting, account provisioning and endpoint permissions.
- **[Demo guide](docs/DEMO.md)** provides a short presentation script. Open `docs/KereWatch-demo.mp4` in the extracted ZIP for a captioned walkthrough.

## Common setup problems

- **Port in use** — Stop a previous demo before restarting. For a different demo port in PowerShell run `$env:KERE_DEMO_PORT='4100'` followed by `npm.cmd run demo`. The dev interface also needs port 5173.
- **Download blocked** — Check access to registry.npmjs.org and fastdl.mongodb.org. If you already have a compatible MongoDB 8.0.19 server executable, set `MONGOMS_SYSTEM_BINARY` to its full path before running the demo. Alternatively use your own MongoDB with the setup in DEPLOY.md.
- **Native module errors** — Confirm the Node version with `node -v`. Run `npm ci --include=dev` on the target computer. Keep optional packages enabled for Sharp and Vite.
- **Fresh demo needed** — Stop the server, rename `.data` to an unused backup folder and restart. Your previous records remain in the backup. Do not share that folder.
- **No sample data on a hosted site** — Production starts empty. Create staff accounts from a trusted terminal and register a citizen. Never reuse the demo passwords.

This package includes source, a dependency lockfile, original UI assets and assessment templates. It excludes installed dependencies, runtime databases and real credentials. The team must review and understand the code, follow its course rules for disclosing assistance and record its own contributions.
