{
  pkgs,
  root,
  config,
  kutils,
  repos,
  ...
}: let
  home = config.home.homeDirectory;
  helper = kutils.age.agehelper;

  http_proxy = "http://localhost:8899";
  socks_proxy = "socks5://localhost:8899";

  prompt_dir = ".config/opencode/prompts";

  age_secrets_filelist =
    {}
    // (helper "opencode/config/opencode.jsonc" "${home}/.config/opencode/opencode.jsonc")
    // (helper "opencode/config/tui.jsonc" "${home}/.config/opencode/tui.jsonc");

  # oc：给 opencode 套一层代理，参数原样传下去
  oc = pkgs.writeShellScriptBin "oc" ''
    set -euo pipefail

    export http_proxy="${http_proxy}"
    export https_proxy="${http_proxy}"
    export socks_proxy="${socks_proxy}"
    export all_proxy="${socks_proxy}"

    exec opencode "$@"
  '';
in {
  home.packages = with pkgs; [
    # repos.pkgs-kuriko-nur.opencode-bin
    # repos.pkgs-unstable.opencode
    # oc
  ];

  home.file = {
    # "${prompt_dir}/build.md".source = ./prompts/build.md;
    # "${prompt_dir}/plan.md".source = ./prompts/plan.md;
    # "${prompt_dir}/read-paper.md".source = ./prompts/read-paper.md;
  };

  home.shellAliases = {
    # oc 已经改成 packages 里的脚本，见上面的 writeShellScriptBin
    # oc = "opencode";
  };

  # age.secrets = age_secrets_filelist;
}
