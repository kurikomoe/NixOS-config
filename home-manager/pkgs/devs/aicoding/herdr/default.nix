{pkgs, ...}: {
  home.packages = with pkgs; [
    herdr
    herdr-core
  ];

  xdg.configFile."herdr/config.toml".source = ./config.toml;
}
