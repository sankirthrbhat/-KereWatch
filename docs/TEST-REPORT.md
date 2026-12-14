# Local test report · KereWatch 1.0.0

**14 December 2026** · Windows x64 · Node 24.21.0 · npm 12.2.2 · MongoDB 8.0.19 · Chrome 158.0.8127.109

## Results

| Check | Observed result |
| --- | --- |
| npm run lint | Passed. ESLint returned success. |
| npm run build | Passed. Vite produced HTML, CSS, JavaScript and a local font. |
| npm test | **18 passed, 0 failed, 0 skipped** on an isolated real MongoDB process. |
| npm audit | Zero known vulnerabilities reported for the installed lockfile at the time of review. |
| Browser walkthrough | Passed. Submission, file upload, assignment, start, resolution, reopening, session and search checks completed without browser console or page errors. |
| Layout check | Passed the horizontal overflow checks for the dashboard, reports, lake directory and new report dialog at 320, 375, 600, 768, 821, 976, 1024, 1280 and 1440 CSS pixels. |

## API coverage

Run `npm ci --include=dev` once, then `npm test` from the project root. The test suite in [test/api.test.js](../test/api.test.js) starts its own database and never uses MONGODB_URI. Its first run may require a database download.

| Cases | Expected result verified |
| --- | --- |
| 1–2 | Health and anonymous session work. A repeat seed preserves the same ordered sample records and covers all four workflow states. |
| 3–8 | Registration rejects role injection, short passwords and duplicate email addresses. Logout and expiry invalidate tokens. Production uses a Secure cookie and refuses demo data. Passwords and stored session identifiers are hashed. Failed logins are limited. |
| 9–12 | Writes require the app header, session and role. Invalid or extra fields fail. Reporter identity stays private in the feed. Concurrent support does not increase the count twice. |
| 13–15 | Only admins assign valid officers. Only the assigned officer can advance the case. Only the original citizen can reopen it. Competing changes yield one transition and one conflict. |
| 16–18 | Valid images become separate JPEGs without source EXIF. Oversized or invalid uploads fail without creating a report. Invalid and missing identifiers and photos return controlled errors. |

## Repeatable browser checks

The local browser checks used a fresh sample database. To repeat them manually, run `npm run demo`, open the local URL and follow these scenarios.

1. Open the directory. Verify eight lakes. Select Bellandur, search for a nonexistent landmark and clear the filters. Select a seven-day chart category and check the corresponding list.
2. As the citizen, begin a Foam report at Varthur. Open a similar sighting, add and remove support, close it, and confirm that the report form remains open.
3. Submit a distinct issue at Ulsoor with a small WebP file. Open My reports and refresh. Confirm the photo loads and the case is still open.
4. Use the admin account to assign Arjun Kumar. Switch to the field officer. Add start and resolution notes in order. Switch back to the citizen, reopen with a reason and confirm all five history entries remain.
5. Sign out. Register a new citizen on a phone-sized viewport. Sign out and sign in again using email and password. Check all primary screens for clipping.

## Outstanding verification

No public endpoint, shared GitHub history, hosted CI run, performance benchmark, accessibility certification, real resident trial or cross-browser compatibility result is claimed. Run the browser checks on the team's public deployment and record URL, commit, device, date, tester and defects before submission. Recheck dependency advisories after upgrades. These results apply to this build and test environment.
