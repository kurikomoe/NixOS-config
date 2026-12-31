p @ {
  inputs,
  pkgs,
  root,
  repos,
  ...
}: let
in {
  imports = [
    "${root.hm-pkgs}/libs/openssl.nix"
    # "${root.hm-pkgs}/libs/musl.nix"

    "${root.hm-pkgs}/tools/direnv.nix"

    ./buildsystems.nix
    ./tools.nix
    ./gdb

    ./aicoding/opencode.nix
    ./aicoding/codex.nix
    ./aicoding/default.nix

    # ./frameworks/tauri.nix
  ];

  age.secrets."cachix/cachix.dhall" = {
    file = "${root.base}/res/cachix/cachix.dhall.age";
    path = ".config/cachix/cachix.dhall";
  };

  home.packages = with pkgs; [
    # Shell Tools
    (lib.hiPrio binutils)

    # Let's replace it with rust!
    # coreutils-full
    (lib.hiPrio repos.pkgs-unstable.uutils-findutils)
    (lib.hiPrio repos.pkgs-unstable.uutils-diffutils)
    (lib.hiPrio repos.pkgs-unstable.uutils-coreutils-noprefix)

    # (repos.pkgs-unstable.claude-code)
    (repos.pkgs-kuriko-nur.claude-code)
    (repos.pkgs-kuriko-nur.hermes-agent)
    socat

    asdf-vm

    wget
    curl

    htop
    bottom
    which

    dust # du-dust
    fd # find
    fend
    ripgrep # search tools

    # compress
    p7zip
    zip
    xz
    unzip
    rar
    gzip

    # Git
    git
    git-ignore

    # dev
    cachix

    # openapi
    openapi-generator-cli

    protobuf
    protoscope
  ];
}
