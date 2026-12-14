# KereWatch · Bengaluru lake reporting and follow-up

## The problem

Imagine two walkers spot rubbish beside the same footbridge at Jakkur Lake. One wants to report it. The other wants to know whether anyone is already working on it. A week later, someone marks the job complete, but the rubbish is still there. How can the walkers identify the same incident, see who took responsibility and challenge a premature closure?

KereWatch gives a community group one public record per reported incident. A resident can support an existing report, an admin can assign a field officer, and the original reporter can reopen the case. The design aims to reduce duplicate work while keeping separate incidents at the same lake visible.

## Local evidence and existing services

| Evidence | Design implication |
| --- | --- |
| [Associated Press reporting on Bengaluru’s lakes](https://apnews.com/article/3d5f548dda4176a9465efb3940104214) describes volunteers tackling weeds and litter at Doddajala Lake alongside work by local officials. | A cleanup can involve several people. Show a shared history with an owner and dated updates. |
| [BBMP’s 2024–25 performance report, section 54](https://data.opencity.in/dataset/9a3ed136-1251-4f2a-aec6-1d62034bef1d/resource/f30dcf51-1ddf-4958-be11-2863cd0f2604/download/ce4e3d02-882e-490b-8171-30371d93db3e.pdf) describes public volunteer inspections through Kere Mitra and complaints through Sahaya. | Official channels already exist. This independent student project explores how a community group can compare sightings and review completed work. It sends no complaints to government agencies. |
| [IISc’s Bangalore Lake Information System](https://wgbis.ces.iisc.ac.in/sdss/BLIS/about.html) documents water properties, habitat and biodiversity. | KereWatch counts observations. A report labelled “Sewage” records a resident’s concern and cannot establish a pollutant or measure water quality. |

## User stories and access

- **Resident.** I want to check nearby sightings before posting, so I can support the same incident or describe a different one.
- **Admin.** I want a queue of open and assigned cases so I can allocate work and correct assignments before work begins.
- **Field officer.** I want to see my active tasks and leave notes so residents can review what I found and what changed.

| Action | Visitor | Citizen | Officer | Admin |
| --- | --- | --- | --- | --- |
| View dashboard, lakes, reports, photos and history | Yes | Yes | Yes | Yes |
| Submit a report | — | Yes | — | — |
| Add or remove support | — | Another citizen’s active report | — | — |
| List officers and assign work | — | — | — | Open or assigned cases |
| Start and resolve work | — | — | Own assignments | — |
| Reopen with a reason | — | Own resolved reports | — | — |

Public registration creates citizens. A command-line tool provisions staff accounts. Express checks roles and ownership on the server.

## Case lifecycle

```mermaid
stateDiagram-v2
    [*] --> Open: Citizen submits
    Open --> Assigned: Admin selects officer
    Assigned --> Assigned: Admin changes officer
    Assigned --> InProgress: Assigned officer adds start note
    InProgress --> Resolved: Assigned officer records outcome
    Resolved --> Open: Reporter gives reason
```

Reopening clears the assignment and preserves the timeline. Each transition updates the report and appends a dated entry in one MongoDB operation. A revision check rejects overlapping changes with HTTP 409 when another write changes the workflow between the server’s read and update.

## How the MERN stack handles a report

1. **React** loads the session and reports. When a citizen selects a lake and category, `ReportForm.jsx` shows up to three unresolved matches. The citizen compares landmarks and decides whether to support or submit.
2. **Express** receives JSON at `POST /api/reports`. Middleware checks the write header, session and role. Zod validates the lake, category, title, landmark, description and optional image field.
3. **Node.js** runs Express, uses Sharp to re-encode accepted images as JPEGs without original metadata, and calls MongoDB through the native driver.
4. **MongoDB** saves the report. Express returns a filtered record, and React updates the dashboard and opens the timeline. A refresh retrieves persisted data through `GET /api/reports`. Photos load separately.

| Collection | Data and relationships |
| --- | --- |
| `users` | Name, unique normalized email, salted scrypt password hash and role. |
| `sessions` | Hashed token, user reference and 24-hour expiry. The browser holds the token in an HttpOnly, SameSite=Strict cookie with Secure enabled in production. |
| `reports` | Incident fields, optional photo, author reference, supporter IDs, officer ID and name, status, revision, timestamps and history. Set operations prevent repeated support by one account. |

## Scope and assumptions to validate

The pilot covers eight lakes. Demo incidents are fictional. Reports, images, notes and assigned officer names are public. Reporter and supporter IDs are withheld. Public use would require a moderation and removal process. The browser currently filters the full report list, so larger deployments would need server-side filtering and pagination.

Ask residents to distinguish two incidents in the same category at different gates. Measure mistaken matches and duplicate submissions. Ask field volunteers to locate each incident using only its landmark and photo. These are proposed checks. No interviews or impact measurements are claimed.
