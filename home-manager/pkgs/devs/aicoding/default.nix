{
  pkgs,
  root,
  config,
  kutils,
  repos,
  ...
}: let
in {
  home.packages = with pkgs; [
    herdr
    herdr-core
  ];
}
