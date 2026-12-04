self:
{
  config,
  lib,
  pkgs,
  ...
}:
let
  cfg = config.programs.notemap;
  system = pkgs.stdenv.hostPlatform.system;

  configFile = (pkgs.formats.json { }).generate "notemap-cli.json" (
    {
      inherit (cfg) url;
    }
    // lib.optionalAttrs (cfg.tokenFile != null) { inherit (cfg) tokenFile; }
    // lib.optionalAttrs (cfg.picker != null) { inherit (cfg) picker; }
  );

  # A service does not inherit the login shell's environment, and the store
  # it drains has to be the one `notemap capture` writes to.
  environment = {
    XDG_CONFIG_HOME = config.xdg.configHome;
    XDG_DATA_HOME = config.xdg.dataHome;
  };
in
{
  options.programs.notemap = {
    enable = lib.mkEnableOption "Notemap's command line";

    package = lib.mkOption {
      type = lib.types.package;
      default = self.packages.${system}.notemap;
      defaultText = lib.literalExpression "notemap.packages.\${pkgs.stdenv.hostPlatform.system}.notemap";
      description = "The notemap package to install.";
    };

    url = lib.mkOption {
      type = lib.types.str;
      example = "https://notemap.example.org";
      description = "Where the Notemap daemon answers.";
    };

    tokenFile = lib.mkOption {
      type = with lib.types; nullOr nonEmptyStr;
      default = null;
      example = "/run/secrets/notemap-token";
      description = ''
        A file holding an access token, read when a command runs, and never
        one in the Nix store, which anyone on the machine can read.
      '';
    };

    picker = lib.mkOption {
      type = with lib.types; nullOr (enum [ "dialog" "ranger" "yazi" "lf" "nnn" ]);
      default = null;
      example = "ranger";
      description = ''
        What attaches files on Ctrl+O in the capture box: the system's file
        dialog, or a file manager run in the terminal. Unset is the dialog. The
        file manager is not installed by this module.
      '';
    };

    drain.enable = lib.mkOption {
      type = lib.types.bool;
      default = true;
      description = "Whether to run `notemap drain --watch` as a user service.";
    };
  };

  config = lib.mkIf cfg.enable (
    lib.mkMerge [
      {
        assertions = [
          {
            assertion = cfg.tokenFile == null || !lib.hasPrefix builtins.storeDir cfg.tokenFile;
            message = "programs.notemap.tokenFile is in the Nix store, where anyone on the machine can read it.";
          }
        ];
        home.packages = [ cfg.package ];
        xdg.configFile."notemap/cli.json".source = configFile;
      }

      (lib.mkIf (cfg.drain.enable && pkgs.stdenv.hostPlatform.isLinux) {
        systemd.user.services.notemap-drain = {
          Unit = {
            Description = "Send what Notemap's outbox holds";
            X-Restart-Triggers = [ "${configFile}" ];
          };
          Service = {
            ExecStart = "${lib.getExe cfg.package} drain --watch";
            Environment = lib.mapAttrsToList (name: value: "${name}=${value}") environment;
            Restart = "on-failure";
            RestartSec = 5;
          };
          Install.WantedBy = [ "default.target" ];
        };
      })

      (lib.mkIf (cfg.drain.enable && pkgs.stdenv.hostPlatform.isDarwin) {
        launchd.agents.notemap-drain = {
          enable = true;
          restartTriggers = [ "${configFile}" ];
          config = {
            ProgramArguments = [
              (lib.getExe cfg.package)
              "drain"
              "--watch"
            ];
            EnvironmentVariables = environment;
            KeepAlive = true;
            RunAtLoad = true;
            StandardErrorPath = "${config.home.homeDirectory}/Library/Logs/notemap-drain.log";
          };
        };
      })
    ]
  );
}
