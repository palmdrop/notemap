# Notemap on the command line

Capture into your Notemap pool from a terminal or a hotkey, online or not. A capture is held in an
outbox on disk and the command is gone at once; `notemap drain --watch`, running as a user
service, sends what waits whenever the pool can be reached.

## Commands

```sh
notemap                                   # the capture box
notemap capture buy milk -t todo          # hold a capture and exit; prints its id
notemap capture -f ~/shot.png -t screenshot
notemap capture -c                        # the picture on the clipboard
echo "piped words" | notemap capture      # words from standard input
notemap capture -t route/todo -a route/todo.heading=Next call the dentist
notemap capture --wait …                  # wait up to 30s for the pool to have it
notemap drain [--watch]                   # send what waits; --watch until stopped
notemap outbox                            # what waits, and why the pool refused anything
notemap dismiss ID                        # let go of one operation
notemap tags                              # the tags the cache holds, most used first
notemap completion bash|zsh|fish
```

`-a TAG.FIELD=VALUE` gives a trigger tag's template what it asks for. Exit codes: `0` done, `1`
nothing was held, `2` used wrongly or not configured, `3` held but not sent.

## The capture box

`notemap` with no command opens it. It takes keys at once, before anything is read from the pool.

| Key | |
| --- | --- |
| `Ctrl+S` | capture, and close |
| `Esc`, `Ctrl+C` | leave, keeping the words and the tags for next time |
| `Tab`, `Shift+Tab` | the note, the tags, the fields a trigger tag asks for, the attachments |
| `Ctrl+F` | pick files with fzf (walking with fd where it is installed) |
| `Ctrl+O` | pick files in the system's dialog |
| `Ctrl+V` | attach the picture on the clipboard |

In the tags, `Enter` takes the highlighted suggestion (`↑`/`↓` to move) or a tag nothing offers;
`,` takes what was typed as it is; `Backspace` on nothing takes the last tag off. Pasting or dropping
paths anywhere attaches them; any other paste is text. On the attachments, `Backspace` removes one.

The tools it reaches for are looked for when used: `fzf` and `fd`; `zenity` or `kdialog` on Linux;
`wl-paste` on Wayland or `xclip` on X11; `osascript` on macOS.

## Configuration

`~/.config/notemap/cli.json` (or under `$XDG_CONFIG_HOME`):

```json
{ "url": "https://notemap.example.org", "tokenFile": "~/.config/notemap/token" }
```

`NOTEMAP_URL` and `NOTEMAP_TOKEN` are read first. Mint a token on the daemon's host with
`docker compose exec notemap notemap token mint --name laptop`; see `docs/running.md`. The store and the draft are kept in
`~/.local/share/notemap` (`~/Library/Application Support/notemap` on macOS), or `NOTEMAP_DATA`.

## A hotkey

The box wants a small floating terminal. On Hyprland (the rule syntax has moved between releases;
match yours):

```
bind = SUPER, N, exec, foot --app-id=notemap-capture notemap
windowrule = float, class:^(notemap-capture)$
windowrule = size 760 380, class:^(notemap-capture)$
```

On Sway:

```
bindsym $mod+n exec foot --app-id=notemap-capture notemap
for_window [app_id="notemap-capture"] floating enable, resize set 760 380
```

kitty and Ghostty name the window with `--class=notemap-capture`. A screenshot straight into the
pool:

```sh
grim -g "$(slurp)" - | wl-copy && notemap capture -c -t screenshot
```

## The drain as a service

The home-manager module in this repository's flake runs it for you. Without it:

```ini
# ~/.config/systemd/user/notemap-drain.service
[Unit]
Description=Send what Notemap captured while offline

[Service]
ExecStart=%h/.local/bin/notemap drain --watch
Restart=on-failure
RestartSec=5

[Install]
WantedBy=default.target
```

`systemctl --user enable --now notemap-drain`, and `journalctl --user -u notemap-drain` for what
it says.

## Developing

Part of the Notemap workspace: `pnpm install` at the root, then `pnpm dev` here runs it under Bun
(`pnpm dev capture …`). `pnpm build` compiles `dist/notemap` for this machine. `pnpm typecheck`
and `pnpm test` as in every package; the tests run under Node, and the box's drawing is the one
part they do not reach.
