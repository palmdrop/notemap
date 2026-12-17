{
  lib,
  stdenvNoCC,
  bun,
  pnpm_11,
  fetchPnpmDeps,
  pnpmConfigHook,
  installShellFiles,
}:
let
  fs = lib.fileset;

  targets = {
    x86_64-linux = "linux-x64";
    aarch64-linux = "linux-arm64";
    aarch64-darwin = "darwin-arm64";
  };
  system = stdenvNoCC.hostPlatform.system;
  target = targets.${system} or (throw "notemap: no build for ${system}");

  workspace = fs.unions [
    ../package.json
    ../pnpm-workspace.yaml
    ../pnpm-lock.yaml
    ../tsconfig.base.json
    ../apps/cli
    ../packages/client
    ../packages/capture
    ../packages/plumbing/fs
    ../packages/plumbing/text
  ];
  tests = fs.fileFilter (file: lib.hasSuffix ".test.ts" file.name) ../.;
in
stdenvNoCC.mkDerivation (finalAttrs: {
  pname = "notemap";
  version = (lib.importJSON ../package.json).version;

  src = fs.toSource {
    root = ../.;
    fileset = fs.difference workspace tests;
  };

  pnpmWorkspaces = [ "@notemap/cli..." ];
  pnpmInstallFlags = [ "--prod" ];

  pnpmDeps = fetchPnpmDeps {
    inherit (finalAttrs)
      pname
      version
      src
      pnpmWorkspaces
      pnpmInstallFlags
      ;
    pnpm = pnpm_11;
    fetcherVersion = 5;
    hash = "sha256-+HDchvoSJXNRSvYeW3g+Y74gxtLXf5vdi3FlxiuVXMo=";
  };

  nativeBuildInputs = [
    bun
    pnpm_11
    pnpmConfigHook
    installShellFiles
  ];

  buildPhase = ''
    runHook preBuild
    (cd apps/cli && bun scripts/build.ts ${target} dist/notemap)
    runHook postBuild
  '';

  installPhase = ''
    runHook preInstall
    install -Dm755 apps/cli/dist/notemap $out/bin/notemap
    runHook postInstall
  '';

  postInstall = lib.optionalString (stdenvNoCC.buildPlatform.canExecute stdenvNoCC.hostPlatform) ''
    installShellCompletion --cmd notemap \
      --bash <($out/bin/notemap completion bash) \
      --zsh <($out/bin/notemap completion zsh) \
      --fish <($out/bin/notemap completion fish)
  '';

  # Stripping drops the program bun appends to its own executable, leaving plain bun.
  dontStrip = true;

  meta = {
    description = "Capture into Notemap from the command line, offline first";
    homepage = "https://github.com/palmdrop/notemap";
    platforms = lib.attrNames targets;
    mainProgram = "notemap";
  };
})
