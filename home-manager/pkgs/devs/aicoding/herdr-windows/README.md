# Herdr App · Windows

这份配置把 [NixOS 上的 Herdr TUI 键位](../herdr/config.toml)带到 Windows 桌面 App。按 `Ctrl+A`，松开，再按 `?` 就能看到快捷键。连按两次 `Ctrl+A` 才会把原来的组合键送给终端，例如让 fish 把光标移到行首。

已用 Herdr App 0.1.21 和 WSL NixOS 里的 herdr-core 0.1.20 验证。桌面 App 和 [TUI 使用不同的配置和会话](https://herdr.dev/app/)。这里的文件由 PowerShell 部署，Home Manager 继续管理旁边的 `herdr/`。

## 换机安装

1. 先启动一次 Herdr App，使它生成默认键位。Scoop 安装时，配置目录通常是 `$env:HERDR_APP_HOME`，指向 `~/scoop/apps/herdr-app/current/data`，实际数据保存在 `~/scoop/persist/herdr-app/data`。其他安装方式默认使用 `~/.config/herdr-app`。
2. 要沿用这台机器的终端，在 Settings → Machines 为 This computer 选择 WSL 发行版 `NixOS`，按 App 提示重启。WSL 里的 `~/.config/herdr-core/config.toml` 用下面这一行启动 fish。新标签页和分屏会继承当前终端的目录。

   ```toml
   shell = ["/run/current-system/sw/bin/fish", "-l"]
   ```

3. 在 Windows 本地的 `herdr-windows` 目录中，用 PowerShell 7.3 或更新版本执行以下命令。若仓库在 WSL 共享路径下，先把本目录复制到 Windows 本地，避免 RemoteSigned 拦截共享路径下的脚本。

   ```powershell
   .\Install.ps1
   $appHome = $env:HERDR_APP_HOME ?? (Join-Path $HOME '.config\herdr-app')
   herdr-app check (Join-Path $appHome 'mods\tui-prefix')
   herdr-app status
   ```

也可以用 `./Install.ps1 -AppHome 'D:\Herdr\data'` 显式指定已初始化的配置目录。检查时，`herdr-app status` 应连接同一目录，`errors` 应为空。App 会热加载键位、主题和扩展。

`keys.json` 和 `settings.json` 都是**增量配置**，直接覆盖会丢失原有设置。脚本合并同名项，保留其他快捷键、WSL 选择、字号和缩放。原机选用 NixOS、字号 12、缩放 110%。主题使用 [Catppuccin Mocha](https://catppuccin.com/palette/) 深色配色。App 的滚动速度是倍率，保留 1 倍，无法指定每格恰好一行。脚本不复制工作区、终端历史和账号数据。

## 前缀快捷键

以下按键都在 `Ctrl+A` 之后使用。大写字母需要 Shift。原有的 Windows 直接快捷键仍可用。

| 按键 | 操作 |
| --- | --- |
| `c` · `,` / `T` · `&` | 新建、重命名、确认关闭标签页 |
| `p` / `n` 或加 Ctrl · `1…9` · `0` | 上一页、下一页、按编号选择、第一页 |
| `B` / `F` 或 `<` / `>` | 向左、右移动标签页 |
| `v` / `%` / `\` / `\|` · `-` / `_` / `"` | 向右、向下分屏 |
| `h j k l` 或加 Ctrl · 方向键 | 移动焦点 |
| `H J K L` · Ctrl 或 Alt 加方向键 | 调整窗格大小 |
| `o` / Tab · `;` / `a` / `S` | 轮换、回到上次打开前缀时的窗格。没有记录时轮换 |
| `z` · `x` · `!` · `@` | 缩放、确认关闭、移到新标签页、移到新工作区 |
| `[` · `Y` | 复制模式、复制当前路径到 Windows 剪贴板 |
| `s` / `w` / `g` · `(` / `)` | 打开 App 的工作区与标签页选择器、上一个或下一个工作区 |
| `C` / `N` · `$` / `W` · `X` | 输入新工作区名称、重命名、确认关闭 |
| Space · `Alt+S` · `O` | App 命令面板、设置、跳到最近等待处理或完成的助手 |
| `d` · `R` · `?` · Esc | 最小化窗口、显示自动重载提示、前缀帮助、取消 |

复制模式里用 `h j k l` 或方向键移动，`v` 设起点，`y` 或 Enter 复制，Esc 或 `q` 退出。可用 PgUp / PgDn 翻页，`g` / `G` 跳到开头或末尾。

[前缀扩展](mods/tui-prefix/main.js)通过弹窗接收第二个按键，做法参考 [Herdr 的前缀示例](https://herdr.dev/mods/herdrdev/tmux-prefix/)。Space 调用桌面端内置面板。TUI 的 Palette、Swarm、Dagr、Reviewr、Auto Title 插件和注册表留在 WSL。

[`!` 和 `@`](mods/tui-prefix/move.js) 只处理本机的普通终端，包含选为本机的 WSL。扩展核对 Core 标签，用 `terminal.park` 暂时移出窗格，再用 `hc label` 让 App 在新位置接管同一个进程。`!` 对已独占标签页的窗格不做移动。移动时等提示消失再操作。如果 Core 恰好断开，重连后可用 `herdr-core ls` 查地址，用 `herdr-core attach <地址>` 接回终端。

## 回滚

安装前的原件保存在脚本输出的 `backups\tui-prefix-时间戳\` 中，重复执行且内容相同时不会再写入。把该次备份中的文件按原相对路径复制回配置目录即可。首次安装前没有同名扩展和主题时，还可以把 `mods\tui-prefix` 和 `themes\catppuccin-mocha.json` 移到配置目录外。若安装后另改过键位或外观，先对比备份，只恢复要撤销的项。
