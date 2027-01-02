import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import {
  agents, checking, closeOverlay, focused, nextCommand, notify, openOverlay, panes, props, run, theme,
} from "herdr";
import { moveTerminal } from "./move.js";

const directions = { h: "left", j: "down", k: "up", l: "right" };
const arrows = Object.values(directions);
const commands = {
  c: ["tab.new"],
  ",": ["tab.rename"], T: ["tab.rename"],
  p: ["tab.prev"], "ctrl-p": ["tab.prev"],
  n: ["tab.next"], "ctrl-n": ["tab.next"],
  B: ["tab.move", { by: -1 }], "<": ["tab.move", { by: -1 }],
  F: ["tab.move", { by: 1 }], ">": ["tab.move", { by: 1 }],
  z: ["pane.zoom"],
  s: ["mod.open", { name: "picker" }],
  w: ["mod.open", { name: "picker" }],
  g: ["mod.open", { name: "picker" }],
  "$": ["space.rename"], W: ["space.rename"],
  "(": ["space.prev"], ")": ["space.next"],
  "alt-s": ["app.settings"],
  space: ["app.palette"],
  d: ["window.minimize"],
};

const help = [
  ["c   , / T   &", "新建、重命名、关闭标签页"],
  ["p / n    1–9   0", "上一个、下一个、指定标签页、第一页"],
  ["B / F    < / >", "左移、右移标签页"],
  ["v   |   \\   %     ·     -   _   \"", "向右分屏、向下分屏"],
  ["h j k l   或方向键", "移动焦点，也可加 Ctrl"],
  ["H J K L   或 Ctrl / Alt + 方向键", "调整窗格大小"],
  ["o / Tab    ; / a / S", "轮换窗格、回到上一个窗格"],
  ["x    z    !    @", "关闭、缩放、移到新标签页或新工作区"],
  ["[    Y    Space", "复制模式、复制目录、命令面板"],
  ["s / w / g    ( / )", "查找、切换工作区"],
  ["C / N    $ / W    X", "新建、重命名、关闭工作区"],
  ["O    Alt+S    d", "最近需要关注的助手、设置、最小化"],
  ["Ctrl+A    R    Esc", "发送 Ctrl+A、查看热重载提示、取消"],
];

// Windows 可能同时报告 Shift+数字和对应的标点。优先使用当前键盘布局给出的字符。
const shifted = {
  1: "!", 2: "@", 4: "$", 5: "%", 7: "&", 9: "(", 0: ")",
  ",": "<", ".": ">", "/": "?", "'": '"', "\\": "|", "-": "_",
};

function keyName(e) {
  const { control, alt, shift, platform } = e.modifiers;
  if (control || alt || platform) return e.keystroke;
  if (e.key === "space" || e.key_char === " ") return "space";
  if (e.key_char && /^[!-~]$/.test(e.key_char)) return e.key_char;
  if (shift) return shifted[e.key] ?? e.key.toUpperCase();
  return e.key;
}

// 模块在弹窗关闭后仍然保留。只记住用前缀访问过的窗格，不写入桌面会话。
const history = new Map();
function cycle(f, previous) {
  const list = panes().filter(p => p.tab === f.tab).map(p => p.pane);
  if (list.length < 2 || !list.includes(f.pane)) return;
  const last = history.get(f.tab)?.find(id => id !== f.pane && list.includes(id));
  const next = list[(list.indexOf(f.pane) + 1) % list.length];
  run("pane.focus", { pane: previous && last ? last : next });
}

function confirmClose(f, kind) {
  const id = f?.[kind];
  if (!id) return;
  const name = { pane: "窗格", tab: "标签页", space: "工作区" }[kind];
  const args = kind === "pane" ? { pane: id } : { id, confirmed: true };
  openOverlay({
    mod: "confirm", kind: "dialog", width: 400, height: 158,
    props: {
      title: `关闭当前${name}？`, detail: `这会结束${name}中的终端进程。`,
      command: { name: kind + ".close", args },
    },
  });
}

function dispatch(key, f, cx) {
  if (Object.hasOwn(commands, key)) return run(...commands[key]);
  if (/^[0-9]$/.test(key)) return run("tab.select", { index: Number(key) || 1 });
  if (["|", "\\", "%", "v"].includes(key)) return run("pane.split", { direction: "right" });
  if (["-", "_", '"'].includes(key)) return run("pane.split", { direction: "down" });

  const base = key.replace(/^(ctrl|alt)-/, "");
  if (arrows.includes(base)) return run(key === base ? "pane.go" : "pane.resize", { direction: base });
  if (/^(ctrl-)?[hjkl]$/.test(key)) return run("pane.go", { direction: directions[base] });
  if (/^[HJKL]$/.test(key)) return run("pane.resize", { direction: directions[key.toLowerCase()] });

  switch (key) {
    case "ctrl-a":
      if (f?.terminal) run("terminal.send_key", { terminal: f.terminal, keys: "ctrl-a" });
      break;
    case "x": return confirmClose(f, "pane");
    case "&": return confirmClose(f, "tab");
    case "X": return confirmClose(f, "space");
    case "o": case "tab": if (f?.pane) cycle(f, false); break;
    case ";": case "a": case "S": if (f?.pane) cycle(f, true); break;
    case "C": case "N":
      return openOverlay({
        mod: "prompt", kind: "dialog", width: 400, height: 184,
        props: { title: "新建工作区", command: { name: "space.new" } },
      });
    case "Y":
      if (f?.cwd) cx.write_to_clipboard(f.cwd);
      else notify({ title: "当前窗格没有可复制的目录" });
      break;
    case "O": {
      const target = agents().filter(a => ["blocked", "done"].includes(a.status))
        .sort((a, b) => b.seq - a.seq)[0];
      if (target) run("agent.focus", { terminal: target.address });
      else notify({ title: "没有等待处理或刚完成的助手" });
      break;
    }
    case "R": return notify({ title: "App 会在保存文件后自动重载配置" });
    case "?": return openOverlay({
      mod: "tui-prefix", kind: "dialog", width: 574, height: 410, props: { help: true },
    });
  }
}

const motions = {
  pageup: "page_up", pagedown: "page_down", "ctrl-u": "page_up", "ctrl-d": "page_down",
  g: "home", G: "end", "0": "line_start", "$": "line_end",
};

export default class Prefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.help = props()?.help;
    this.focus = focused();
    const f = this.focus;
    if (f?.pane) {
      const recent = history.get(f.tab) ?? [];
      history.set(f.tab, [f.pane, ...recent.filter(id => id !== f.pane)].slice(0, 2));
    }
    if (checking()) return;
    // App 的全局快捷键有时先于 on_key_down 收到事件。
    cx.spawn(async cx => {
      for (;;) {
        const command = await nextCommand();
        if (command === "literal") this.press("ctrl-a", cx);
        if (command.startsWith("resize-")) this.press("alt-" + command.slice(7), cx);
      }
    });
  }

  copyKey(key) {
    const terminal = this.focus.terminal;
    const selection = focused()?.selection;
    if (key === "v" && selection) {
      run("terminal.select", { terminal, at: selection.end });
    } else if (["y", "enter", "escape", "q"].includes(key)) {
      if (selection && focused()?.terminal === terminal && ["y", "enter"].includes(key)) run("terminal.copy");
      this.done();
    } else {
      const direction = arrows.includes(key) ? key : directions[key] ?? motions[key];
      if (direction) run("terminal.adjust_selection", { terminal, direction });
    }
  }

  done() {
    this.finished = true;
    closeOverlay(props().overlay);
  }

  async close() {
    if (this.cancelMove) await this.cancelMove();
    if (this.copying) run("terminal.clear_selection", { terminal: this.focus.terminal });
  }

  press(key, cx) {
    if (this.finished || this.moving) return;
    if (this.copying) return this.copyKey(key);
    const f = this.focus;
    if (key === "[" && f?.terminal) {
      this.copying = true;
      run("terminal.select", { terminal: f.terminal, at: "cursor" });
      cx.notify();
      return;
    }
    if (key === "!" || key === "@") {
      this.moving = true;
      cx.notify();
      this.cancelMove = moveTerminal(f, key === "@", cx, () => this.done());
      return;
    }
    this.done();
    if (!this.help || key !== "?") dispatch(key, f, cx);
  }

  render() {
    const t = theme();
    const root = v_flex().id("prefix").track_focus(this.handle)
      .on_key_down((e, cx) => {
        cx.stop_propagation();
        if (!e.is_held || this.copying) this.press(keyName(e), cx);
      })
      .size_full().min_h(0).p(14).gap(8).bg(t.popover).text_size(13).text_color(t.foreground)
      .child(h_flex().items_center()
        .child(div().flex_1().font_semibold().text_color(t.accent)
          .child(this.copying ? "复制模式" : this.moving ? "正在移动终端…" : "Ctrl+A"))
        .child(div().text_color(t.muted).child(this.moving ? "" : "Esc  取消")));
    if (this.copying) return root.child("方向键 / h j k l  移动     v  设起点     y  复制     PgUp / PgDn  翻页");
    if (this.moving) return root.child("等待 Core 更新窗格");
    if (!this.help) return root.child("c  新标签页      v / -  分屏      s  工作区      Space  命令面板      ?  全部");
    return root.child(v_flex().flex_1().min_h(0).overflow_y_scrollbar().gap(7)
      .children(help.map(([key, label]) => h_flex()
        .child(div().w(232).text_color(t.accent).child(key)).child(label))));
  }
}
