{
  pkgs,
  self,
  home-manager,
}:
let
  inherit (pkgs) lib;
  inherit (pkgs.stdenv.hostPlatform) system isLinux isDarwin;
  notemap = self.packages.${system}.notemap;

  homeWith =
    options:
    (home-manager.lib.homeManagerConfiguration {
      inherit pkgs;
      modules = [
        self.homeManagerModules.default
        {
          home = {
            username = "someone";
            homeDirectory = if isDarwin then "/Users/someone" else "/home/someone";
            stateVersion = "26.05";
          };
          programs.notemap = {
            enable = true;
            url = "https://notemap.test";
          }
          // options;
        }
      ];
    }).config;

  home = homeWith {
    tokenFile = "/run/secrets/notemap-token";
    picker = "ranger";
  };

  failing =
    config:
    lib.filter (one: !one.assertion && lib.hasPrefix "programs.notemap" one.message) config.assertions;

  unit = home.xdg.configFile."systemd/user/notemap-drain.service".source;
  agent = home.launchd.agents.notemap-drain.config;
in
{
  cli = pkgs.runCommand "notemap-cli-check" { nativeBuildInputs = [ notemap ]; } ''
    export HOME=$TMPDIR
    test "$(notemap --version)" = ${notemap.version}
    notemap --help > /dev/null
    id=$(NOTEMAP_DATA=$TMPDIR/store notemap capture hello)
    test -n "$id"
    for file in \
      share/bash-completion/completions/notemap.bash \
      share/zsh/site-functions/_notemap \
      share/fish/vendor_completions.d/notemap.fish; do
      test -s ${notemap}/$file
    done
    touch $out
  '';

  home-manager =
    assert failing home == [ ];
    # Home Manager throws on a failed assertion as the config is read.
    assert !(builtins.tryEval (homeWith { tokenFile = "${builtins.storeDir}/abc-token"; }).assertions).success;
    pkgs.runCommand "notemap-home-manager-check" { nativeBuildInputs = [ pkgs.jq ]; } (
    ''
      jq -e '. == {url: "https://notemap.test", tokenFile: "/run/secrets/notemap-token", picker: "ranger"}' \
        ${home.xdg.configFile."notemap/cli.json".source}
    ''
    + lib.optionalString isLinux ''
      grep -Fx 'ExecStart=${lib.getExe notemap} drain --watch' ${unit}
      grep -Fx 'Restart=on-failure' ${unit}
      grep -Fx 'WantedBy=default.target' ${unit}
    ''
    + lib.optionalString isDarwin (
      assert
        agent.ProgramArguments == [
          (lib.getExe notemap)
          "drain"
          "--watch"
        ];
      assert agent.KeepAlive && agent.RunAtLoad;
      assert agent.StandardErrorPath == "/Users/someone/Library/Logs/notemap-drain.log";
      ""
    )
    + ''
      touch $out
    ''
  );
}
