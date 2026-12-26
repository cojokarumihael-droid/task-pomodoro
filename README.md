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

To select a task before starting, click **Choose a task**, pick a line, then click **Start**. The picker appears only when the current note has open tasks. It reads the note itself and skips query results from other files. Click the pinned title to return to the original note. Use the square stop button to end the session and clear the link. Your checkboxes stay unchanged.

Click **+5** in the expanded timer to extend a running or paused interval by five minutes. This leaves your preset and subsequent intervals unchanged.

## Settings

The gear opens settings. Click **Save** to apply changes.

- **Theme.** Choose Sprout (pixel art, default), Ink (elapsed time scale), Flip (split-flap digits) or Tide (moonlit mountains). Change themes without interrupting the countdown. Use play or pause in mini mode. Turn off **Animations** for a still view. The system reduced-motion preference also disables decorative motion.
- **Intervals.** Defaults are 25 minutes of focus, 5 minutes of rest and a 15-minute break after every fourth session. Changing the duration preserves an interval already in progress, including a paused one.
- **Presets.** Pick 25/5/15, 50/10/30 or 90/20/40 (focus, short break, long break). To save your own, edit the three fields, press **+**, then **Save**. Use the trash icon to remove a custom preset.
- **Auto mode.** Enable this checkbox under the interval lengths and click **Save**. Press **Start** once. Work and breaks will alternate until you stop the session. A manual pause always waits for **Resume**. Elapsed time includes sleep and time away from Obsidian. The default is manual mode.
- **Alerts.** Choose separate sounds for the end of focus and the end of either break. **Same sound** follows your focus choice. You can mute either alert, preview five built-in sounds or import one local file up to 5 MB. Alerts play for up to 15 seconds while Obsidian is open.
- **Language.** English is the default. Arabic, Chinese (Simplified), French, German, Hindi, Japanese, Portuguese, Russian and Spanish are also available.

## Privacy and storage

The plugin works offline and requires no account. It sends no analytics or network requests. It reads the active note to find tasks and never edits it. The current session, settings and any pinned task's original text, file path and line number are stored in the plugin's `data.json`. If you publish your vault, exclude this file.

For a custom alert, the file picker lets you select an audio file outside the vault. The plugin stores a copy in local IndexedDB on this device. Only its name and identifier go into the settings file. Import the sound again on other devices.

## Build and test

With Node.js 18 or later, run the following from the repository root. There are no npm dependencies.

```sh
npm ci
npm run build
npm test
```

This bundles the included `timer.wasm`, JavaScript modules and WAV files into `main.js`. To rebuild the timer from Rust source, install Rust with rustup and run:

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
