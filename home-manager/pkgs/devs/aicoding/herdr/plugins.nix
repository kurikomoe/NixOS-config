{
  config,
  lib,
  pkgs,
  ...
}: let
  # Herdr 会执行仓库里的构建脚本，--yes 只配合已确认的完整提交号使用。
  plugins = {
    "structupath.swarm" = {
      repo = "StructuPath/herdr-swarm";
      rev = "da9d609b50f8c5308a5a9f173075c4dfa4030739"; # 0.5.0
    };
    "herdr-dagr" = {
      repo = "aemrebarut/herdr-dagr";
      rev = "52991f9a95a2b8c11518ed66f9530d938c1ba254"; # 0.3.1
    };
    "persiyanov.reviewr" = {
      repo = "persiyanov/herdr-reviewr";
      rev = "bb71050caa5d3a0b1a414527783eb7a772447f9f"; # 0.52.2
    };
    "herdr.auto-title" = {
      repo = "kryptamine/herdr-auto-title";
      rev = "bd46997c5ce4c6898d1e902916fe2560555f5ad7"; # 0.27.0
    };
  };

  syncPlugin = id: {
    repo,
    rev,
  }:
    assert builtins.match "[0-9a-f]{40}" rev != null; "sync_herdr_plugin ${lib.escapeShellArgs [id repo rev]}";
  tools = with pkgs; [herdr git curl gawk gnutar gzip];
in {
  home.activation.herdrPlugins = lib.hm.dag.entryAfter ["linkGeneration"] ''
    (
      export PATH="${lib.makeBinPath tools}:$PATH:$newGenPath/home-path/bin"
      export GIT_TERMINAL_PROMPT=0
      export XDG_CONFIG_HOME=${lib.escapeShellArg config.xdg.configHome}
      unset HERDR_CONFIG_PATH HERDR_SOCKET_PATH HERDR_SESSION
      registry="$XDG_CONFIG_HOME/herdr/plugins.json"

      # 注册表只读，安装和更新交给 Herdr。保留手动禁用、同名本地链接和其他来源。
      sync_herdr_plugin() {
        local id=$1 repo=$2 rev=$3 current
        if [[ -e "$registry" ]]; then
          if ! current=$(jq -er --arg id "$id" --arg repo "$repo" --arg rev "$rev" '
            if type != "array" or any(.[]; (.plugin_id | type) != "string")
            then error("unexpected Herdr registry format") else . end
            | (first(.[] | select(.plugin_id == $id)) // null)
            | if . == null then "install"
              elif .enabled == false then "disabled"
              elif .source.kind != "github" or .source.subdir != null or
                   (.source.owner + "/" + .source.repo | ascii_downcase) != ($repo | ascii_downcase)
              then "conflict"
              elif .source.resolved_commit == $rev then .manifest_path // "install"
              else "install" end
          ' "$registry"); then
            warnEcho "Herdr 无法读取 $registry，跳过 $id"
            return
          fi
          case "$current" in
            disabled) return ;;
            conflict) warnEcho "Herdr 保留来源不同的 $id"; return ;;
            install) ;;
            *) if [[ -f "$current" ]]; then return; fi ;;
          esac
        fi

        if ! run herdr plugin install "$repo" --ref "$rev" --yes; then
          warnEcho "Herdr 插件 $id 安装失败，下次激活时重试"
        fi
      }

      ${lib.concatStringsSep "\n" (lib.mapAttrsToList syncPlugin plugins)}
    )
  '';
}
