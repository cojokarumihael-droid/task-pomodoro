# Task Pomodoro

A floating Pomodoro timer for Obsidian. Start a focus session with one click, or link it to an unchecked task in the current note. Switch notes while you work. The timer keeps counting down and the selected task stays pinned.

[Download the latest release](https://github.com/cojokarumihael-droid/task-pomodoro/releases/latest) · [Руководство на русском](README.ru.md)

![Ink, Flip, Sprout and Tide in full and compact modes](docs/themes.png)

## Install

Open [Task Pomodoro in the community directory](https://community.obsidian.md/plugins/task-pomodoro) and choose **Add to Obsidian**. You can also search for **Task Pomodoro** in **Settings → Community plugins → Browse**. Select **Install**, then **Enable**.

For manual installation, download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/cojokarumihael-droid/task-pomodoro/releases/latest). Place all three in `.obsidian/plugins/task-pomodoro/` inside your vault. Restart Obsidian and enable **Task Pomodoro**.

To update manually, replace the three plugin files and keep your existing `data.json`. Disable and re-enable the plugin to load the new version.

## Use the timer

Click **Start** to work without a task. Drag the header to move the timer. Minimize it to show only the countdown. Click the countdown or the timer icon in the ribbon to expand it.

To work on a specific task, open a note with a Markdown checklist.

```markdown
- [ ] Draft the introduction
- [ ] Review the figures
```

Hover over an open checklist item and click **▶** on the right to start immediately. In the editor you can also right-click the task or bind a shortcut to **Start timer for task under cursor**.

To select a task before starting, click **Choose a task**, pick a line, then click **Start**. The picker appears only when the current note has open tasks. It reads the note itself and skips query results from other files. Click the checkbox beside the pinned task to complete it in the source note. Click its title or arrow to jump to the note. Checking the task in the note also removes it from the timer. If a focus interval is already running or paused, it stays on the clock and counts toward that task when it finishes. Subsequent intervals run without a task. The stop button beside the countdown ends the session without checking the task.

When the Tasks plugin is active, Task Pomodoro uses its toggle API for completion dates and recurring tasks. If the task cannot be identified safely or the configured action would remove the original line, complete it in the note instead.

Click **+5** in the expanded timer to extend a running or paused interval by five minutes. This leaves your preset and subsequent intervals unchanged.

## Task planning in 1.9.0

Open **Task planning** under the timer. **Current note** reads the active checklist. **Today** looks across the vault on demand for open tasks in today's dated notes or tasks with a matching `[date:: YYYY-MM-DD]`, `[due:: …]`, `[scheduled:: …]`, 📅 or ⏳ date.

```markdown
- [ ] Read the chapter [duration:: 15:30] [pomo:: 3]
- [ ] Write the summary 🍅 2
```

- **Start focus** links all selected tasks to one session. The first selection sets the interval. Each linked task gets one completion, with the time split equally to the nearest second. The overall total increases by one. Progress groups tasks by note and title across all dates.
- **Add to queue** stores tasks in order. Move or remove entries before their turn. **Start next** takes the first task. Finishing focus picks the next queued task for the following interval. Checking off a task remains manual.
- Use **Intervals** to set each timer from 00:01 to 180:00 and choose 1–16 focus sessions per cycle. Presets store whole minutes. **Overtime** counts up after the alert until you click ✓. This replaces automatic switching. The recorded duration is capped at 24 hours.
- Stop focus after at least one second to save partial work, discard it or resume. Partial time appears in reports without a completion, heatmap credit or streak day.
- **Background sound** has ten offline loops and a separate local upload up to 5 MB. Preview, adjust volume or continue playback through breaks. It defaults to off.

## Settings

The gear opens settings. Click **Save** to apply changes.

- **Theme.** Choose Sprout (pixel art, default), Ink (elapsed time scale), Flip (split-flap digits) or Tide (moonlit mountains). Change themes without interrupting the countdown. Use play or pause in mini mode. Turn off **Animations** for a still view. The system reduced-motion preference also disables decorative motion.
- **Intervals.** Defaults are 25 minutes of focus, 5 minutes of rest and a 15-minute break after every fourth session. Changing the duration preserves an interval already in progress, including a paused one.
- **Presets.** Pick 25/5/15, 50/10/30 or 90/20/40 (focus, short break, long break). To save your own, edit the three fields, press **+**, then **Save**. Use the trash icon to remove a custom preset.
- **Auto mode.** Enable this checkbox under the interval lengths and click **Save**. Press **Start** once. Work and breaks will alternate until you stop the session. A manual pause always waits for **Resume**. Elapsed time includes sleep and time away from Obsidian. The default is manual mode.
- **Alerts.** Choose separate sounds for the end of focus and the end of either break. **Same sound** follows your focus choice. You can mute either alert, preview five built-in sounds or import one local file up to 5 MB. Alerts play for up to 15 seconds while Obsidian is open.
- **Language.** English is the default. Arabic, Chinese (Simplified), French, German, Hindi, Japanese, Portuguese, Russian and Spanish are also available.

## Statistics and daily notes

Click the chart beside the gear or run **Task Pomodoro: Statistics**. Switch between day, week (Monday–Sunday) and month. Use the date picker to browse older periods. The heatmap has its own calendar quarter arrows. Today resets both the report and the map. Selecting a specific date in the date picker also opens its quarter. Each square represents a local day. Darker red means more completed focus sessions relative to your daily goal (default 8). Select a day to see completion times, tasks and durations.

History starts with 1.8.0. Each finished focus interval counts once on the day it ends. Added minutes count. Pauses, breaks, resets and discarded intervals do not. After sleep, the timer catches up but only logs a focus interval that had actually started before the gap.

**Tasks** groups completed focus sessions by note and task title, showing the number of sessions and total focus time. **History** lists each session separately with its end time and duration, newest first. Checking a task in Markdown does not create a session.

Run **Task Pomodoro: Insert focus report** in a note or template. The live report appears in Reading view and Live Preview.

```pomodoro
period: day
```

- Use `day`, `week` or `month` to anchor the report to the note filename. The default format is `YYYY-MM-DD`. If no date matches, the report uses today. Set `date: note` on a separate line to require a dated filename.
- Use `date: 2026-12-26` for a fixed date or `date: today` for a rolling report. The shorthand `period: today` always shows today.
- In **Statistics and daily notes**, set the daily goal and filename format (e.g. `DD.MM.YYYY`). For optional property updates, enable **Write to properties** and choose a vault-relative folder. Subfolders are included. Only a single matching existing note is eligible. No notes are created.
- On save and after completing focus, the plugin writes the day's **totals** to `work-time` (minutes, optionally decimal hours) and `pomodoros`. Both names are customizable. Start with empty fields. If a field conflicts with an existing or manually edited value, both updates are skipped. Disabling writes leaves previous values in place.

**History** supports manual additions, edits and confirmed deletion. Use **Export CSV** for the selected period. The current and best streaks count consecutive local days with completed intervals.

**Log sessions to daily note** writes a managed block under a unique Markdown heading. Enter the heading without #. Enable heading creation only if desired. The one-line template supports `{start}`, `{end}`, `{duration}`, `{task}` and `{date}`. When the start time is unavailable it is estimated from the end and duration. Keep personal notes outside the two HTML markers. Manual changes inside the block stop further updates. Edits to history update affected days when logging is enabled.

## Privacy and storage

The plugin works offline and requires no account. It sends no analytics or network requests. It reads the active note and scans other notes on demand for Today. Automatic note edits are off by default. The plugin's `data.json` stores settings, the current session, any pinned task's original text, path and line, local history (completion time, duration, task title and path), the queue, generated journal blocks and property update records. If you publish your vault, exclude this file.

For a custom alert or background, the file picker lets you select an audio file outside the vault. The plugin stores a copy in local IndexedDB on this device. Only its name and identifier go into the settings file. Import the sound again on other devices.

## Build and test

With Node.js 18 or later, run the following from the repository root. There are no npm dependencies.

```sh
npm ci
npm run build
npm test
```

This bundles the included `timer.wasm`, JavaScript modules and WAV/MP3 files into `main.js`. To rebuild the timer from Rust source, install Rust with rustup and run:

```sh
rustup toolchain install 1.101.0 --profile minimal --target wasm32-unknown-unknown
rustup override set 1.101.0
npm run build:rust
npm test
```

GitHub Actions compares the rebuilt WebAssembly with the checked-in file byte for byte. Version tags trigger provenance attestations for all three release files. To check a downloaded file with the GitHub CLI, run `gh attestation verify main.js --repo cojokarumihael-droid/task-pomodoro`.

The tests use a simulated Obsidian API. Development testing focused on desktop Obsidian on Windows. Mobile behavior has not been verified.

## License

Plugin code is available under the [MIT License](LICENSE). The five bundled sound effects are from Kenney’s Interface Sounds pack under [CC0 1.0](sounds/CREDITS.md).
