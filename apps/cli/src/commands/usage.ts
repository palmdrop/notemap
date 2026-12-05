export const USAGE = `notemap — capture into a Notemap pool, online or not

  notemap                         open the capture box
  notemap capture [WORDS…]        hold a capture and exit
      -t, --tag TAG[,TAG…]          tag it; any number of times
      -f, --file PATH               attach a file; any number of times
      -c, --clipboard               attach the picture on the clipboard
      -a, --arg TAG.FIELD=VALUE     what a trigger tag's template asks
      -e, --edit                    write the words in $EDITOR
          --wait                    wait up to 30s for the pool to have it
      WORDS of - , or none with a pipe, are read from standard input
  notemap drain [--watch]         send what waits; --watch until stopped
  notemap outbox                  list what waits
  notemap dismiss ID              let go of one operation
  notemap tags [--by name]        the tags the cache holds, by frecency or by name
  notemap completion SHELL        bash, zsh or fish

Configured by ~/.config/notemap/cli.json ({ "url", "tokenFile", "picker" }),
or NOTEMAP_URL and NOTEMAP_TOKEN. picker is what ^O in the box opens:
dialog (the default), ranger, yazi, lf or nnn.`;
