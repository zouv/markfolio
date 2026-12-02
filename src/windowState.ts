import { LogicalSize, PhysicalPosition } from "@tauri-apps/api/dpi";
import { availableMonitors, type Window } from "@tauri-apps/api/window";

const KEY = "markfolio.window.main";
const MIN_WIDTH = 800;
const MIN_HEIGHT = 560;

type WindowState = {
  width: number;
  height: number;
  x: number;
  y: number;
  maximized: boolean;
};

function read(): WindowState | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<WindowState> | null;
    if (!saved || typeof saved !== "object") return null;
    const { width, height, x, y } = saved;
    if (
      typeof width !== "number" ||
      typeof height !== "number" ||
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width < MIN_WIDTH ||
      height < MIN_HEIGHT
    )
      return null;
    return {
      width,
      height,
      x: typeof x === "number" && Number.isFinite(x) ? x : 0,
      y: typeof y === "number" && Number.isFinite(y) ? y : 0,
      maximized: saved.maximized === true,
    };
  } catch {
    return null;
  }
}

function write(state: WindowState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 存储不可用时保持默认窗口状态 */
  }
}

/** 在窗口显示前恢复上次的尺寸与位置；返回是否需要最大化（由调用方在首帧后再应用）。 */
export async function restoreWindowState(win: Window): Promise<boolean> {
  const saved = read();
  if (!saved) return false;
  try {
    await win.setSize(new LogicalSize(saved.width, saved.height));
    const monitors = await availableMonitors();
    const visible =
      !monitors.length ||
      monitors.some((monitor) => {
        const { x, y } = monitor.position;
        const { width, height } = monitor.size;
        return (
          saved.x + 80 < x + width &&
          saved.x + saved.width > x &&
          saved.y + 40 < y + height &&
          saved.y + saved.height > y
        );
      });
    if (visible) await win.setPosition(new PhysicalPosition(saved.x, saved.y));
  } catch {
    /* 窗口状态恢复失败时保留默认几何 */
  }
  return saved.maximized;
}

/** 监听尺寸、位置与关闭事件，节流后写入 localStorage；返回取消监听的函数。 */
export function trackWindowState(win: Window): () => void {
  let timer: number | undefined;
  let lastNormal: WindowState | undefined;
  let disposed = false;

  const save = async () => {
    if (disposed) return;
    try {
      const maximized = await win.isMaximized();
      if (!maximized) {
        const [size, position, scale] = await Promise.all([
          win.innerSize(),
          win.outerPosition(),
          win.scaleFactor(),
        ]);
        const logical = size.toLogical(scale);
        if (logical.width >= MIN_WIDTH && logical.height >= MIN_HEIGHT)
          lastNormal = {
            width: logical.width,
            height: logical.height,
            x: position.x,
            y: position.y,
            maximized: false,
          };
      }
      const base = lastNormal ?? read();
      if (base) write({ ...base, maximized });
    } catch {
      /* 读取窗口状态失败时跳过本次保存 */
    }
  };

  const schedule = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = undefined;
      void save();
    }, 300);
  };

  const stops: Promise<() => void>[] = [win.onResized(schedule), win.onMoved(schedule)];
  let stopClose: (() => void) | undefined;
  void win
    .onCloseRequested((event) => {
      // 该监听只负责落盘；preventDefault 阻止 Tauri 的 onCloseRequested 包装器
      // 在本监听里自行 destroy 窗口（是否关闭由 App 的关闭流程决定）。
      event.preventDefault();
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
      void save();
    })
    .then((stop) => {
      if (disposed) stop();
      else stopClose = stop;
    });

  return () => {
    disposed = true;
    if (timer !== undefined) window.clearTimeout(timer);
    for (const pending of stops) void pending.then((stop) => stop());
    stopClose?.();
  };
}
