import { EXIT, UsageError } from "#system/exit";

import type { Context } from "./context";

const COMMANDS = "capture drain outbox dismiss tags completion help";

const BASH = `_notemap() {
  local current previous
  current="\${COMP_WORDS[COMP_CWORD]}"
  previous="\${COMP_WORDS[COMP_CWORD-1]}"
  if [ "$COMP_CWORD" -eq 1 ]; then
    COMPREPLY=($(compgen -W "${COMMANDS}" -- "$current"))
    return
  fi
  case "$previous" in
    -t|--tag) COMPREPLY=($(compgen -W "$(notemap tags 2>/dev/null)" -- "$current")) ;;
    -f|--file) COMPREPLY=($(compgen -f -- "$current")) ;;
    *)
      case "\${COMP_WORDS[1]}" in
        capture) COMPREPLY=($(compgen -W "--tag --file --clipboard --arg --edit --wait" -- "$current")) ;;
        drain) COMPREPLY=($(compgen -W "--watch" -- "$current")) ;;
        completion) COMPREPLY=($(compgen -W "bash zsh fish" -- "$current")) ;;
      esac ;;
  esac
}
complete -F _notemap notemap
`;

const ZSH = `#compdef notemap
_notemap() {
  local -a commands
  commands=(${COMMANDS})
  if (( CURRENT == 2 )); then
    _describe command commands
    return
  fi
  case $words[2] in
    capture)
      _arguments \\
        '*'{-t,--tag}'[tag]:tag:($(notemap tags 2>/dev/null))' \\
        '*'{-f,--file}'[attach a file]:file:_files' \\
        {-c,--clipboard}'[attach the picture on the clipboard]' \\
        '*'{-a,--arg}'[TAG.FIELD=VALUE]:argument:' \\
        {-e,--edit}'[write the words in the editor]' \\
        '--wait[wait for the pool]' \\
        '*:words:' ;;
    drain) _arguments '--watch[drain until stopped]' ;;
    completion) _values shell bash zsh fish ;;
  esac
}
compdef _notemap notemap
`;

const FISH = `complete -c notemap -f
complete -c notemap -n __fish_use_subcommand -a "${COMMANDS}"
complete -c notemap -n "__fish_seen_subcommand_from capture" -s t -l tag -x -a "(notemap tags 2>/dev/null)"
complete -c notemap -n "__fish_seen_subcommand_from capture" -s f -l file -r -F
complete -c notemap -n "__fish_seen_subcommand_from capture" -s c -l clipboard
complete -c notemap -n "__fish_seen_subcommand_from capture" -s a -l arg -x
complete -c notemap -n "__fish_seen_subcommand_from capture" -s e -l edit
complete -c notemap -n "__fish_seen_subcommand_from capture" -l wait
complete -c notemap -n "__fish_seen_subcommand_from drain" -l watch
complete -c notemap -n "__fish_seen_subcommand_from completion" -a "bash zsh fish"
`;

const SCRIPTS: Readonly<Record<string, string>> = {
  bash: BASH,
  zsh: ZSH,
  fish: FISH,
};

export function completion(
  argv: readonly string[],
  context: Context,
): Promise<number> {
  const [shell, ...rest] = argv;
  const script = shell === undefined ? undefined : SCRIPTS[shell];
  if (script === undefined || rest.length > 0) {
    throw new UsageError("completion takes bash, zsh or fish");
  }
  context.io.out(script.trimEnd());
  return Promise.resolve(EXIT.done);
}
