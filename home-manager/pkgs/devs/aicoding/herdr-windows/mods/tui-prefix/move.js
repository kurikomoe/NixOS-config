import { focused, hc, notify, panes, run } from "herdr";

// App 0.1.21 没有 pane.move。park 保留运行中的进程，两个新标签让 App 重新接管终端。
function newId(prefix) {
  return prefix + "x".repeat(32).replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

async function relabel(terminal, space, tab) {
  const result = await hc(["label", terminal, "herdr.space=" + space, "herdr.tab=" + tab]);
  if (result.code !== 0) throw new Error("Core 无法更新终端标签");
}

async function waitForLayout(cx, ready) {
  for (let n = 0; n < 50; n++) {
    if (ready()) return true;
    await new Promise(resolve => cx.timer.after(60, () => resolve()));
  }
  return ready();
}

export function moveTerminal(f, newSpace, cx, done) {
  if (!f?.terminal || !f.pane || f.shown || f.terminal.includes("/") ||
      !panes().some(p => p.pane === f.pane && p.terminal === f.terminal)) {
    notify({ title: "只能移动本机的普通终端窗格" });
    return done();
  }
  if (!newSpace && panes().filter(p => p.tab === f.tab).length === 1) {
    notify({ title: "当前窗格已经独占一个标签页" });
    return done();
  }

  const { terminal, space, tab } = f;
  const destination = newSpace ? newId("sp") : space;
  const nextTab = newId("tb");
  const current = () => panes().find(p => p.terminal === terminal);
  let parked = false;
  let cancelled = false;
  cx.spawn(async cx => {
    try {
      // 核对 Core 的地址与当前布局，避免用错 WSL 环境或作用到别的窗格。
      const result = await hc(["get", terminal, "--json"]);
      const labels = result.code === 0 && JSON.parse(result.stdout).labels;
      if (cancelled) return;
      if (labels?.["herdr.space"] !== space || labels?.["herdr.tab"] !== tab ||
          focused()?.pane !== f.pane || current()?.pane !== f.pane) {
        throw new Error("终端与工作区不匹配，已取消移动");
      }
      run("terminal.park", { terminal });
      parked = true;
      if (!await waitForLayout(cx, () => !current())) throw new Error("等待移出窗格超时");
      if (cancelled) return;
      await relabel(terminal, destination, nextTab);
      parked = false;
      if (!await waitForLayout(cx, () => current()?.tab === nextTab)) {
        throw new Error("Core 已更新，等待桌面端同步超时");
      }
      if (newSpace) run("space.select", { id: destination });
      run("tab.select", { id: nextTab });
    } catch (error) {
      if (parked && !current()) {
        try {
          await relabel(terminal, space, tab);
        } catch {
          notify({ title: "恢复窗格失败", body: `终端 ${terminal} 可用 hc attach ${terminal} 重新连接`, level: "error" });
        }
      }
      parked = false;
      notify({ title: "未完成窗格移动", body: String(error), level: "warning" });
    } finally {
      if (!cancelled) done();
    }
  });

  // 用户在 Core 响应前关掉弹窗时，尽量恢复已移出的终端。
  return async () => {
    cancelled = true;
    if (parked && !current()) await relabel(terminal, space, tab);
  };
}
