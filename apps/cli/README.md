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
notemap capture -e -t idea                # write it in $EDITOR
notemap capture --wait …                  # wait up to 30s for the pool to have it
notemap drain [--watch]                   # send what waits; --watch until stopped
notemap outbox                            # what waits, and why the pool refused anything
notemap dismiss ID                        # let go of one operation
notemap tags [--by name]                  # the tags the cache holds, by frecency or by name
notemap completion bash|zsh|fish
```

`-a TAG.FIELD=VALUE` gives a trigger tag's template what it asks for. Exit codes: `0` done, `1`
nothing was held, `2` used wrongly or not configured, `3` held but not sent.

## The capture box

`notemap` with no command opens it. It takes keys at once, before anything is read from the pool.

| Key | |
| --- | --- |
| `Ctrl+S` | capture, and close |
| `Esc`, `Ctrl+C` | leave, keeping the words, the tags and the attachments for next time |
| `Tab`, `Shift+Tab` | the note, the tags, the fields a trigger tag asks for, the attachments |
| `Ctrl+E` | write the note in `$EDITOR` |
| `Ctrl+F` | pick files with fzf (walking with fd where it is installed) |
| `Ctrl+O` | pick files in the picker: the system's dialog, or ranger, yazi, lf or nnn |
| `Ctrl+V`, `Ctrl+Shift+V` | paste the clipboard: a picture or files attach, words go where the focus is |
| `Ctrl+D` twice | clear the note, the tags and the attachments, and the draft with them |

In the tags, `Enter` takes the highlighted suggestion (`↑`/`↓` or `Ctrl+P`/`Ctrl+N` to move) or a
tag nothing offers;
`,` takes what was typed as it is; `Backspace` on nothing takes the last tag off. Pasting or dropping
paths anywhere attaches them; any other paste is text. On the attachments, `Backspace` removes one.

An attachment is kept in the draft as the path it came from, and one moved or deleted by the next
launch is dropped, with a word about it. A clipboard picture is written beside the draft until it is
captured or removed.

The tools it reaches for are looked for when used: `fzf` and `fd`; `zenity` or `kdialog` on Linux;
`wl-paste` on Wayland or `xclip` on X11; `osascript` on macOS; the file manager `picker` names; and
`$VISUAL`, `$EDITOR` or `vi`. On Wayland without `wl-paste`, `xclip` reads the clipboard through
XWayland.

The box says, as it opens, when the pool has refused a capture. `notemap outbox` says why, and
`notemap dismiss ID` lets it go.

## Installing with Nix

The flake builds `notemap` for x86_64-linux, aarch64-linux and aarch64-darwin, with completions for
bash, zsh and fish.

```sh
nix run github:palmdrop/notemap -- --help
nix profile install github:palmdrop/notemap
```

Add the flake as an input and import its home-manager module:

```nix
{
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    home-manager.url = "github:nix-community/home-manager";
    notemap = {
      url = "github:palmdrop/notemap";
      inputs.nixpkgs.follows = "nixpkgs";
      inputs.home-manager.follows = "home-manager";
    };
  };

  outputs = { nixpkgs, home-manager, notemap, ... }: {
    homeConfigurations.me = home-manager.lib.homeManagerConfiguration {
      pkgs = nixpkgs.legacyPackages.x86_64-linux;
      modules = [ notemap.homeManagerModules.default ./home.nix ];
    };
  };
}
```

Then, in `home.nix`:

```nix
{ config, ... }:
{
  programs.notemap = {
    enable = true;
    url = "https://notemap.example.org";
    # A path read when a command runs. A string, never a Nix path literal,
    # or the token is copied into the world-readable store.
    tokenFile = config.sops.secrets.notemap-token.path; # or config.age.secrets.…
    picker = "ranger"; # what Ctrl+O opens; the dialog where unset
  };
}
```

This installs `notemap`, writes `~/.config/notemap/cli.json`, and runs `notemap drain --watch`: a
systemd user service, `notemap-drain`, on Linux, and a launchd agent on macOS logging to
`~/Library/Logs/notemap-drain.log`. It restarts when the config changes.
`programs.notemap.drain.enable = false` leaves the sending to `notemap drain`.

## Configuration

`~/.config/notemap/cli.json` (or under `$XDG_CONFIG_HOME`):

```json
{
  "url": "https://notemap.example.org",
  "tokenFile": "~/.config/notemap/token",
  "picker": "ranger"
}
```

`picker` is `dialog` where unset, or `ranger`, `yazi`, `lf` or `nnn`, which run in the box's
terminal.

`NOTEMAP_URL` and `NOTEMAP_TOKEN` are read first. Mint a token on the daemon's host with
`docker compose exec notemap notemap-daemon token mint --name laptop`; see `docs/running.md`. The store and the draft are kept in
`~/.local/share/notemap/cli` (`~/Library/Application Support/notemap/cli` on macOS), or
`NOTEMAP_DATA`.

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

kitty and Ghostty name the window with `--class=notemap-capture`. On GNOME, a custom shortcut in
Settings → Keyboard running `kitty --class=notemap-capture notemap` opens it, if not floating. On
macOS, a launcher or `skhd` can run `open -na Ghostty --args -e notemap`.

A screenshot straight into the pool:

```sh
grim -g "$(slurp)" - | wl-copy && notemap capture -c -t screenshot
```

## The drain as a service

The home-manager module runs it for you. Without it:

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
