<p align="center">
  <img src="docs/readme/banner.png" alt="HTML report viewer: every HTML report in one place" width="100%">
</p>

<p align="center">
  <b>Find, read and share the HTML reports that your coding agents write.</b><br>
  One local web page for the report files in all your projects.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-3fb950?style=flat-square" alt="MIT license">
  <img src="https://img.shields.io/badge/python-3.11%2B-3776ab?style=flat-square&logo=python&logoColor=white" alt="Python 3.11 or newer">
  <img src="https://img.shields.io/badge/dependencies-none-8b949e?style=flat-square" alt="No dependencies">
  <img src="https://img.shields.io/badge/network-localhost%20only-58a6ff?style=flat-square" alt="Localhost only">
</p>

<p align="center">
  <img src="docs/readme/demo.webp" width="100%" alt="Open a report, search for plans, then show only mockups">
</p>

## Why

- **One list.** The viewer finds the HTML files under one folder and shows them newest first, with a type such as Report, Deck or Mockup.
- **Fast to find.** Search by title, description or path. Filter by type and age. Pin the reports that you need again.
- **Always current.** An open report reloads when its file changes on disk.
- **Safe to open.** Reports run in a sandboxed frame on a separate origin. They cannot read the viewer or its token.
- **Easy to share.** **Download report** saves one standalone HTML file with its styles, images, scripts and frames.
- **Small.** Python standard library only. No build step.

<table>
  <tr>
    <td align="center" valign="top" width="50%">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/reports-dark.png"><img src="docs/readme/reports-light.png" alt="Report list beside a verification report with a task board mockup"></picture>
      <br><b>Reports</b><br><sub>Newest first, then read</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/search-dark.png"><img src="docs/readme/search-light.png" alt="Search results with one pinned report at the top"></picture>
      <br><b>Search and pin</b><br><sub>Pinned reports stay first</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="50%">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/mockup-dark.png"><img src="docs/readme/mockup-light.png" alt="The type filter set to Mockup with an interaction mockup open"></picture>
      <br><b>Types</b><br><sub>Reports, decks, mockups, docs</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/phone-dark.png"><img src="docs/readme/phone-light.png" alt="The report list at phone width" width="260"></picture>
      <br><b>Phone</b><br><sub>Same list, phone layout</sub>
    </td>
  </tr>
</table>

## Quick start

You need Python 3.11 or newer. The background service also needs Linux and systemd.

```sh
git clone https://github.com/StefMVP/html-report-viewer.git
cd html-report-viewer
./scripts/report-viewer-service start --root ~/code
```

Open **http://localhost:8766**. The service continues after the terminal closes.
Use `stop`, `restart`, `status` or `logs` in place of `start`.

Without systemd, run it in the foreground:

```sh
python3 -m report_viewer --root ~/code
```

Choose a root that contains only files that you want the browser to read.

## Try it without setup

```sh
python3 tests/browser_fixture.py --demo
```

This serves nine fictional reports from a temporary folder. Open the `viewer` URL that it prints. Stop it with Ctrl+C.

## Compared with other tools

| Tool | Setup | Shows | Search | Listens on | Remote login |
| --- | --- | --- | --- | --- | --- |
| **HTML report viewer** | Clone, Python 3.11+ | HTML in all subfolders | Title, description, path | localhost | Tailscale login |
| [`python -m http.server`](https://docs.python.org/3/library/http.server.html) | None, in Python | One folder | No | All interfaces | No |
| [miniserve](https://github.com/svenstaro/miniserve) | One binary | One folder | By name | All interfaces | Password |

Use this viewer to find and read the reports from many projects. Use `http.server` or miniserve to share the files in one folder. miniserve also has file upload and TLS.

## Configure

```sh
python3 -m report_viewer --root ~/code --port 8766 --preview-port 8768
```

- `--root`: the folder to search for reports. The default is the current folder.
- `--port`: the viewer port. The default is 8766.
- `--preview-port`: the report preview port. It must differ from `--port`. The default is 8768.
- `--state-dir`: the folder for the token and `remote-access.json`. The default is `~/.local/state/report-viewer`.

`report-viewer-service` takes `--root`, `--port` and `--preview-port`, and keeps them on restart.

<details>
<summary><b>Find and hide pages</b></summary>

**Reports and pages** does not show **Code and tests**. That type includes test fixtures and templates. To move your own source pages there, put path patterns in `~/.config/report-viewer/code-patterns`:

```text
# One path pattern per line.
example-app/ui/*.html
toolbox/preview/*.html
```

To remove pages from the list, put patterns in `~/.config/report-viewer/ignore-patterns`. This also removes pinned matches.

- Both files can also be in `$XDG_CONFIG_HOME/report-viewer/`.
- A pattern matches the end of a path. `*` matches in one path part. Letter case has no effect.
- Empty lines and lines that start with `#` are ignored.
- Changes apply on the next refresh.

Discovery stays on the root filesystem and does not follow symlinks.

</details>

<details>
<summary><b>Report actions</b></summary>

- **Copy report** copies a Markdown link to the file path of the report.
- **Download report** saves standalone HTML. Live APIs and asset URLs that scripts make can still need their original sources.
- **Open** opens the report preview in a new tab.
- Links to internet sites open in a new tab. Links to absolute file paths in the root open in the preview.
- Filters and the open report are in the URL.
- On a phone, **Reports** goes back to the list and **•••** shows the report actions.

</details>

<details>
<summary><b>Phone access with Tailscale</b></summary>

Save `remote-access.json` in the state folder (default `~/.local/state/report-viewer`):

```json
{
  "viewer_origin": "https://device.example:8445",
  "preview_origin": "https://device.example:8446",
  "trusted_user": "owner@example.com"
}
```

Use your device name and Tailscale login. Restart the service, then run:

```sh
tailscale serve --bg --https=8445 http://127.0.0.1:8766
tailscale serve --bg --https=8446 http://127.0.0.1:8768
```

The two origins must be different.

</details>

<details>
<summary><b>Security</b></summary>

- The viewer and the preview listen on `127.0.0.1` only.
- The report list API needs a token that only the viewer page gets.
- Reports load from the preview port in a sandboxed frame, so a report cannot read the viewer.
- Hidden files and folders, `.git` and `node_modules` are never served. `.worktrees` is the one hidden folder that it shows.
- Remote access accepts only the `Tailscale-User-Login` in `trusted_user`.

</details>

## Develop

```sh
./scripts/check                          # Python and Node.js unit tests
./scripts/check-package                  # clean package install (needs uv)
python3 tests/browser_fixture.py --help  # browser checks
node scripts/readme-media.mjs            # README images (needs Playwright, ImageMagick, ffmpeg)
```

## License

[MIT](LICENSE). The bundled [es-module-lexer](report_viewer/vendor/NOTICE) has its
own [MIT license](report_viewer/vendor/LICENSE).
