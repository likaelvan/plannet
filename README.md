# Plannet

A local task planner for everyday tasks, projects, learning, and content ideas. Organize work into tabs, break tasks into subtasks, or turn a tab into an ordered schedule with an estimated finish time.

The original desktop version uses Python’s standard library, SQLite, and plain HTML, CSS, and JavaScript. It needs no third-party Python packages. The new account-based web/PWA version uses Supabase and project-local npm dependencies.

## Web and mobile app

An account-based PWA is being added alongside the local desktop version. It supports verified email signup, private profiles, offline drafts, and conflict-checked cloud sync. Follow [the web setup guide](docs/WEB_SETUP.md) to configure Supabase and build the installable website. A connected Supabase project and working email delivery are required for real signup; the unconfigured preview does not create accounts.

The Python instructions below apply to the original local-only version. The web build uses Node.js 22+ and project-local npm dependencies.

## Features

- **Custom tabs:** rename, recolor, reorder, and delete tabs. New planners start with Personal, Work, Learning, and Content.
- **Categories and subtasks:** collapsible groups, nested tasks, wrapped descriptions, and notes.
- **Task details:** deadline, duration in hours and minutes, progress, and a completion checkbox.
- **Deadline views:** green for due today, red for overdue, plus search, status filters, and summary counts.
- **Timed tabs:** choose a start date/time, create tasks directly, and drag six-dot handles to order them. See each time slot, total duration, and estimated finish date—even across multiple days.
- **Personalization:** a clock without seconds, a selectable time zone, and named greetings in English, Filipino, Japanese, Simplified Chinese, and Spanish.
- **Local persistence:** automatic SQLite saves, JSON exports, and a backup restore utility.

## Quick start

Requires **Python 3.10 or newer**. Create a project-local virtual environment; there are no packages to install.

### Windows

From the project folder:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe server.py --open
```

Alternatively, double-click **Start Plannet.bat**. The launcher creates `.venv` if needed, starts the server, and opens the app. `Start Plan-Net.bat` is a compatibility launcher for the previous name.

### macOS / Linux

```sh
python3 -m venv .venv
.venv/bin/python server.py --open
```

Open [http://127.0.0.1:8765](http://127.0.0.1:8765) if the browser does not open automatically. Keep the server running while using Plannet; press **Ctrl+C** in its terminal to stop it.

The Windows launcher is provided for convenience. The Python entry point is platform-independent; macOS and Linux UI behavior has not been manually verified.

## Using Plannet

### Regular tabs

1. Choose **New tab** and give it a name.
2. Add categories, then create tasks with **New task** or a category’s **＋ Task** control.
3. Click a task title to edit it. Use its plus button to add a subtask.
4. Use the pencil and trash icons in the tab header to edit or delete the tab. Hover for labels.

Completion is independent for each task and subtask. Completing a parent does not complete its children. Summary counts include both. Overview prioritizes due-today tasks, then overdue, upcoming, and undated tasks. Use **Show completed** to find finished items.

### Timed tabs

Enable **Timed tab** when creating or editing a tab. A clock icon identifies timed tabs.

1. Set a **Start date** and **Start time**.
2. Choose **New task** to create a task in the tab and append it to the schedule. You can also expand **Add an existing task** to reference work from another tab.
3. Give each task a **Duration** in hours and minutes.
4. Drag the six-dot handle to reorder. Keyboard users can focus the handle and press **Arrow Up** or **Arrow Down**.

The finish estimate updates from the ordered durations. Missing durations are flagged until the estimate can be completed. Dates are displayed when the schedule crosses midnight.

Schedules are consecutive planned time slots, not a running timer. Add breaks or sleep as tasks if needed. Completed tasks retain their planned slots. There is no automatic working-hours calendar, parallel-task scheduling, or daylight-saving transition adjustment; calculations use the selected zone’s local clock.

Durations are per task. Parent durations do not automatically include subtasks; adding both to a schedule counts both. Removing an item from a schedule keeps the original task available in **Overview**. Referenced tasks remain in their original tabs. Deleting a timed tab deletes tasks owned by it, but not tasks referenced from other tabs.

Turning **Timed tab** off keeps the tasks and saved schedule. Turning it back on restores the schedule. Older day plans are automatically converted into named timed tabs when loaded.

### Clock and greetings

Click the clock or **Add your name / Edit greeting** to set your name, time zone, and greeting language. Automatic language selection uses the selected time zone; you can override it with any of the five supported languages. This changes the greeting, not the entire interface language.

Due-today and overdue checks follow the selected time zone. Name, language, time zone, and collapsed-group preferences are saved in the browser; tasks and schedules are saved in SQLite. Different browsers, ports, or `localhost` versus `127.0.0.1` can have separate preferences.

## Data and backups

The default database is **`data/plan-net.sqlite3`**, created on first launch. Keep it when updating the source code. A fresh database includes a few example tasks.

Use **Backup** to download a JSON export containing tabs, categories, tasks, and schedules. Browser preferences are not part of that export.

To restore, stop the server and run:

```powershell
.\.venv\Scripts\python.exe restore_backup.py "C:\path\to\plannet-backup.json"
```

On macOS/Linux, use `.venv/bin/python` instead. Restore validates the export and preserves the previous database as `data/before-restore-<timestamp>.sqlite3` before replacing its contents. Restart the server afterward.

To use a separate database, set `PLAN_NET_DB` before launching:

```powershell
$env:PLAN_NET_DB = Join-Path $PWD 'data/demo.sqlite3'
.\.venv\Scripts\python.exe server.py --port 8766
```

If the project is in a cloud-synced folder, the database may be synced by that service. Stop the server before manually copying it, and avoid opening the same database on multiple computers at once.

## Local-use scope

Plannet binds to `127.0.0.1` and is intended for one user on one computer. It has no login system or multi-user access controls. Publishing the source repository does **not** host the app or publish your planner data. Do not expose the local server through a public tunnel as a hosted service.

Changes save automatically. Conflicting edits from another window are rejected rather than silently overwriting newer data. A failed save shows a message; keep the editor open and retry after resolving the connection or conflict.

There are no background notifications, reminders while closed, or cloud collaboration. Deleting a task, category, or tab requires confirmation and has no in-app undo; export a backup before large changes.

## Troubleshooting

- **Port already in use:** stop the other Plannet instance, or run `server.py --port 8766 --open` with your virtual-environment Python.
- **Changes not visible:** refresh the browser after editing frontend files. Restart the server after editing Python files.
- **Virtual environment no longer works:** recreate `.venv` using an installed Python version. Keep `data/` intact.
- **Different greeting/settings:** browser preferences are separate for each browser and local origin.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) for the source layout, checks, and contribution notes.

```powershell
.\.venv\Scripts\python.exe -m unittest -v
```

Tests use temporary databases. For frontend syntax checks, Node.js is optional:

```sh
node --check static/app.js
```

## License

No license has been selected yet. A public repository alone does not grant an open-source license.


### Repeats and appearance

New tasks start unfinished; complete them with the checkbox in the task list. In the task form, choose daily or weekly repeats and an interval (for example, every 2 weeks). Fixed schedules keep their calendar rhythm; after-completion schedules count from the day you finish. Weekly fixed repeats align the first deadline to the chosen weekday.

Completing or skipping a repeat keeps that occurrence in history and creates one next occurrence. Missed dates do not produce a backlog. Pause a repeat to stop generating successors. Reopening a completed occurrence does not generate a duplicate; use **Edit next occurrence** to change the next task. Subtasks remain independent, and new occurrences are not automatically added to an old timed schedule.

Use **Profile** for your name, greeting language, time zone, and appearance. The theme button cycles Light, Dark, and Sage; these preferences are saved on this device (scoped to your account in the web app). The prominent **+** beside the tabs adds a tab.

### Running timed tabs

Start begins the timeline at the current instant. Pause freezes schedule-overdue detection; Continue shifts the schedule by the paused duration. Unfinished tasks turn red after their planned finish. The timer persists across reloads. Calendar deadlines remain independent of pauses. Tasks can still be added, edited, removed, and reordered; this recalculates their planned times. Set every duration before starting.

Repeats also support months and years. Short months clamp to their last day; a fixed January 31 repeat returns to March 31 after February. A fixed February 29 yearly repeat returns to February 29 in leap years.

### Calendar

Open Calendar beside Overview to browse dated tasks across tabs. Select a day to edit or complete tasks, or use + Task to start a task on that date. Search, status, completed-task and tab filters apply to the calendar. Multi-day tasks appear on every occupied date; a midnight end does not occupy the following day. Dates follow each task's saved time zone. Undated tasks and timed-tab estimates remain in their own tabs. Repeats appear as occurrences are created, rather than projecting future copies.

### Flexible scheduling

Leave any task unscheduled, enter a duration alone, or choose a date with optional times. A blank end date means the same date. Choose a later end date for overnight or multi-day tasks. A time needs a date. An end time alone is a due time. A start alone has no automatic time deadline. Hours and minutes remain editable. When both times are set, editing the duration moves the end. Without a fixed end time, a duration is an estimate. Week view draws that estimate with a dashed edge. Use migration 007 before deploying the web update (see [web setup](docs/WEB_SETUP.md)).

Drag a task in Month, or use the grip on a task in the selected day's list. In Week, drop on a weekday to keep the time, or on the timeline to set a time. Drag the bottom edge of a block to set a fixed finish. The timeline snaps to 15 minutes. Review the old and new schedule, then confirm or cancel. Existing occurrences remain separate. A change to the current repeating task carries forward to future occurrences. Timed tabs keep their sequence and use the updated duration.

Timed rows have two distinct actions: the minus-circle removes a task from that schedule only; the trash icon deletes the task and its subtasks from the planner after confirmation. Tasks in the current tab that are no longer in its timeline appear under **Outside this schedule**, where they can be added back or deleted. Deleting a task removes it from every schedule as well as Overview and Calendar.

Task progress can be changed directly from its dropdown in the task list or Calendar day list. Complete also checks off the task and advances a repeat; choosing another progress value reopens it. Overdue is calculated separately and stays visible until the task is complete or its schedule changes. The task row has edit and delete icons; to create a subtask, edit its parent and choose **Save & add subtask**. This saves any parent edits before opening the new subtask form.

### Archived tabs

Use the archive-box icon beside a tab's edit/delete controls to archive a regular or timed tab. Completed timed schedules also offer an **Archive tab** shortcut. The archive-box button in the tab bar opens **Archived tabs**, where Restore brings a tab back. Tasks and schedule links are preserved, while archived tabs and their own tasks are excluded from active lists, Calendar, summary counts, and other active timelines. Tasks borrowed from another active tab remain active there. Archiving pauses a running timer; restoring leaves it paused until Continue. Archived data remains in backups, syncs with the account, and counts toward planner storage. No SQL migration is required.

### Pins

Use the pin icon in a tab header or task row to pin/unpin. Pins are also available in the edit forms. Pinned tabs appear first after Overview and Calendar, preserving their existing order within each group. Pinned tasks appear first in Overview, their category or sibling group, and Calendar day lists; subtasks stay under their parent. Search and completed-task filters still apply. Pins never reorder a timed sequence. Pins sync with the account, survive archive/restore and backups, and are inherited by the next repeating occurrence. Unpinning restores the normal sorting rules. No SQL migration is required.

Calendar has Month and Week views. Week shows Monday–Sunday with hourly slots; overlapping tasks share lanes and date-only tasks appear above the grid. On phones, select a weekday to see its full-width timeline. Click a task to edit or an empty hour to create one. Week navigation moves seven days, and Today returns to the current day. The day list is chronological in Week, regardless of pins. A start without a duration uses a 30-minute visual marker; very short tasks also get a minimum marker size. Multi-day tasks span each occupied day and midnight endings do not occupy the following day. Times retain each task's saved time zone (different zones are labeled), as in Month view. No SQL migration is needed.

Changing a task’s Tab also moves its subtasks and removes them from the former tab’s saved timeline (and the timed tab being edited, if different). Moving into a timed tab appends the moved tasks once. Other schedules that deliberately include the same task keep their links. Editing a title, date, status, or category without changing tabs leaves schedule membership unchanged.
