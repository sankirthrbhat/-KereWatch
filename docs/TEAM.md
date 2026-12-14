# KereWatch · CIA3 team plan

Use this as a working plan for five students. The project files are a starting point. Each person should review, improve and test their own part before claiming it. Record only work the team actually did.

| Project record | Fill in as the team works |
| --- | --- |
| Shared GitHub repository | |
| GitHub project board | |
| First working day and submission deadline | |
| Public HTTPS site | |
| Tested release commit | |
| Short demo recording | |

## Five owners

Choose one person per row. These are project responsibilities. Citizen, officer and admin are permissions inside the app.

| Team role | Student name | GitHub handle | Examples of work to commit |
| --- | --- | --- | --- |
| Scrum Master | | | Sprint goals, decisions, blockers, reviews and submission index |
| Pre-Development Lead | | | Local evidence, alternative products, user stories, permissions and data model |
| Front-End Developer | | | React forms, navigation, feedback, responsive layout and accessibility fixes |
| Back-End Developer | | | Express routes, validation, session handling, MongoDB indexes and transition rules |
| Tester/Deployer | | | Automated tests, defect reproductions, release configuration, deployment and test report |

## Three planned sprints

Each sprint lasts four working days. Map D01–D12 to real dates when the team meets. Use the [task board](board.csv) for individual owners, dependencies and acceptance criteria.

| Sprint | Window | Goal and work | Review demonstration |
| --- | --- | --- | --- |
| 1 · Research and access | D01–D04 | Research lake stewardship in Bengaluru, agree on user roles and the case model, reproduce setup, check login and review the dashboard. | From a clean checkout, open the dashboard, register a citizen, sign out and show a rejected privileged request. Explain where the server checks permissions. |
| 2 · Observe and coordinate | D05–D08 | Connect report submission, photo validation, search, duplicate suggestions, support and officer assignment. | File a report at a named lake, find it by searching, use a second citizen to support the same case and have an admin assign it. Refresh and verify that the changes persisted. |
| 3 · Resolve and release | D09–D12 | Verify officer updates, reopening, mobile usability and errors. Test the release, deploy and rehearse. | On the public site, show an assigned officer starting work and resolving a report with a note. Reopen as the reporting citizen with a reason. Show the history, the relevant test and the release commit. |

**Daily rhythm.** Start with a ten-minute check-in. Each person names a board item, today's goal and any blocker. Record an owner for each blocker. Update the board and worklog before leaving. On D04, D08 and D12, demonstrate the review scenario and record the outcome, unfinished work and one change for the next cycle. Keep failed cases open.

## One board and one repository

1. Create one shared repository and invite all five contributors. Commit the starter files once, identify their origin in the initial commit or README, and keep local environment files, dependencies and database files out of Git.
2. Fill the roster. In [board.csv](board.csv), replace each empty `Assignee` with the matching GitHub login without the @ sign. Keep the task IDs stable. The initial statuses describe the plan. No tasks have been marked complete.
3. Create GitHub issues from the CSV by hand or use the optional importer below. Add the issues to a single GitHub Project with a board view grouped by status. Use columns **Backlog → Ready → In progress → Review → Done**. Move a task to Ready when dependencies are complete. If it stalls, add a blocker comment and link the dependency.
4. Use the GitHub board for day-to-day status once imported. Copy the issue URLs into the CSV and update its status and evidence links at sprint review so a downloaded submission also tells the story.

<details>
<summary>Optional PowerShell import into GitHub Issues</summary>

Run this from the project root after signing in with the GitHub CLI and checking the repository shown by `gh repo view`. It creates one issue per missing task and writes the returned links to the CSV. Run it once from a single team member's checkout. A row with an issue URL is skipped. If a run stops, check the repository for an already-created issue and fill its URL before retrying. The team still needs to add the issues to the project board.

```powershell
$path = 'docs/board.csv'
$tasks = Import-Csv -LiteralPath $path
if ($tasks | Where-Object { -not $_.Assignee }) {
    throw 'Fill in the GitHub login for every task first.'
}
foreach ($task in $tasks) {
    if ($task.IssueURL) { continue }
    $title = "[$($task.ID)] $($task.Title)"
    $body = @(
        "Sprint $($task.Sprint) · $($task.Window) · $($task.Role)"
        "Dependencies — $($task.DependsOn)"
        "Acceptance criteria"
        $task.Acceptance
    ) -join "`n`n"
    $link = gh issue create --title $title --body $body --assignee $task.Assignee
    if ($LASTEXITCODE -ne 0 -or -not $link) { throw "Check $($task.ID) before retrying." }
    $task.IssueURL = $link.Trim()
    $tasks | Export-Csv -LiteralPath $path -NoTypeInformation -Encoding UTF8
}
```
</details>

### Working on a task

Each member uses their own GitHub account and a Git author email linked to that account. Start from the current default branch. For example, when working on KW-09 with a branch named `main`, use the following commands.

```sh
git switch main
git pull --ff-only
git switch -c kw-09-report-form
```

Make a focused change, run the relevant checks and inspect `git status`. Stage only the intended files. Review the staged diff with `git diff --cached`, then commit and push the branch. Open a pull request linking the **actual GitHub issue number**. Include the behavior changed, how it was tested and any remaining risk. Ask a teammate to review it. Preserve each contributor's authorship when merging.

**Definition of done.** A peer can reproduce the acceptance check, the change is reviewed and merged, applicable tests pass, and the issue and daily log link to the evidence. For documentation, the reviewer checks the sources and follows the instructions. Reopen an issue if the check fails.

## Individual daily worklog

[daily-worklog.csv](daily-worklog.csv) provides one row per role per working day. Each student owns their rows. Fill in the date in YYYY-MM-DD form, name, task ID, concrete work, observed result, commit or pull request, blocker and next action. A design review can link to a reviewed document or issue comment. Record an absence or a day without progress honestly. Keep passwords, private details and sensitive images out of this file.

## Prepare for the individual viva

Everyone should trace one report from a React action through the HTTP request, server-side permission check and MongoDB write, then show how a refresh loads the saved result. Swap roles for a rehearsal and ask each member a different follow-up.

| Role | Question to answer with evidence |
| --- | --- |
| Scrum Master | Which dependency affected the schedule, how did the team respond, and where is the decision recorded? |
| Pre-Development Lead | How does supporting an existing report help residents who see the same problem? Which local source and design decision support this choice? |
| Front-End Developer | What happens to the form and error message if the server rejects a photo or the login expires? |
| Back-End Developer | Where does the server prevent an unrelated officer from resolving a case? How is a stale update handled? |
| Tester/Deployer | Which test exercises an unauthorized action? How can you identify and restore the last working release? |

Before submitting, open the public link in a private browser window, verify the demo workflow with fictional observations, and check that the repository, board, test report, daily log and recording are accessible to the assessor. Review Git history together to confirm that all five students' contributions are visible.
