import { test, expect, type Page } from "@playwright/test";
import { openSettings } from "./support";

test.beforeEach(async({page})=>{await page.goto("/tests/ui/fixture.html");await expect(page.getByRole("tablist",{name:"工作目录页签"})).toBeVisible();});

async function source(page: Page) {
  return page.evaluate(async()=>{const {useApp}=await import("/src/store.ts");const state=useApp.getState();return state.sessions.notes.documents[state.sessions.notes.file].text;});
}
async function appModule(page: Page): Promise<string> {
  return page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name).find((name) => name.includes("/src/Editor.tsx")) ?? "/src/Editor.tsx");
}
async function select(page: Page, from: number, to = from) {
  const url = await appModule(page);
  await page.evaluate(async({url,from,to})=>{const {codeMirror}=await import(/* @vite-ignore */ url);const view=codeMirror.view.EditorView.findFromDOM(document.querySelector(".cm-editor")!);view.dispatch({selection:{anchor:from,head:to}});view.focus();},{url,from,to});
  await page.waitForTimeout(150);
}
async function setEditor(page: Page, text: string, editorMode: "markdown"|"rich" = "rich", mode: "editor"|"split"|"preview" = "editor", theme?: "light"|"dark") {
  await page.evaluate(async({text,editorMode,mode,theme})=>{const {useApp}=await import("/src/store.ts");const state=useApp.getState();state.edit("notes",state.sessions.notes.file,text);state.updateSettings({editorMode,mode,...(theme?{theme}:{})});},{text,editorMode,mode,theme});
  await page.waitForTimeout(300);
  if (mode !== "preview") await select(page, text.length);
  await page.waitForTimeout(200);
}

function color(value: string): [number, number, number] {
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : [0, 0, 0];
}
function contrast(first: string, second: string): number {
  const luminance = ([r, g, b]: [number, number, number]) => {
    const channel = (value: number) => {
      const v = value / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const a = luminance(color(first));
  const b = luminance(color(second));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("Markdown 实时预览：非活动行渲染，活动行显示源码", async ({ page }) => {
  const original = "# 标题\n\n普通 **加粗** 和 *斜体*，行内 `代码`，~~删除~~。\n\n- [ ] 待办\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n";
  await setEditor(page, original, "markdown");
  await expect(page.locator(".cm-live-h1")).toHaveCount(1);
  expect(await page.locator(".cm-live-h1").evaluate((element) => [...element.querySelectorAll("span")].every((span) => getComputedStyle(span).textDecorationLine === "none"))).toBe(true);
  await expect(page.locator(".cm-live-strong")).toContainText("加粗");
  await expect(page.locator(".cm-live-em")).toContainText("斜体");
  await expect(page.locator(".cm-live-code")).toContainText("代码");
  await expect(page.locator(".cm-live-strike")).toContainText("删除");
  await expect(page.locator(".cm-live-task input")).toHaveCount(1);
  await expect(page.locator(".cm-live-table")).toHaveCount(1);
  const inactive = await page.locator(".cm-content").textContent();
  expect(inactive).not.toContain("**加粗**");
  expect(inactive).not.toContain("`代码`");
  // 点击段落：只有活动行显示 Markdown 标记
  await page.locator(".cm-line").filter({ hasText: "普通" }).click();
  await expect(page.locator(".cm-content")).toContainText("**加粗**");
  await expect(page.locator(".cm-live-marker").first()).toBeVisible();
  expect(await page.locator(".cm-activeLine").evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await page.keyboard.press("End");
  await page.keyboard.type("新增");
  expect(await source(page)).toBe(original.replace("~~删除~~。", "~~删除~~。新增"));
});

test("渲染标题时不保留标题标记后的空格", async ({ page }) => {
  await setEditor(page, "## 1130\n\n正文。\n", "markdown");
  const heading = page.locator(".cm-live-h2");
  await expect(heading).toHaveCount(1);
  expect((await heading.textContent())?.startsWith("1130")).toBe(true);
});

test("自动链接的地址在实时预览中保持可见", async ({ page }) => {
  const original = "官网:\nhttps://example.com/docs\n\n正文。\n";
  await setEditor(page, original, "markdown", "editor");
  await select(page, 0);
  const link = page.locator(".cm-live-link");
  await expect(link).toContainText("https://example.com/docs");
  expect(await page.locator(".cm-content").textContent()).toContain("https://example.com/docs");
  const colors = await link.evaluate((element) => [
    getComputedStyle(element).color,
    ...[...element.querySelectorAll("span")].map((span) => getComputedStyle(span).color),
  ]);
  expect(new Set(colors).size).toBe(1);
});

test("Ctrl+点击编辑区链接触发外部链接确认", async ({ page }) => {
  const original = "链接：https://example.com/docs\n";
  await setEditor(page, original, "markdown", "editor");
  await select(page, 0);
  await page.locator(".cm-live-link").first().click({ modifiers: ["Control"] });
  const dialog = page.getByRole("dialog", { name: "打开外部链接" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("example.com");
  await dialog.getByRole("button", { name: "取消" }).click();
  await expect(dialog).toBeHidden();
});

test("多行选区背景与正文列对齐，代码块/引用不引入额外左缩进", async ({ page }) => {
  const original = "# 标题\n\n```js\nconst answer = 42;\n```\n\n> 引用文字\n\n普通段落。\n";
  await setEditor(page, original, "markdown", "editor");
  await select(page, 0, original.length);
  const info = await page.evaluate(() => {
    const line = document.querySelector<HTMLElement>(".cm-line")!;
    const style = getComputedStyle(line);
    const lineRect = line.getBoundingClientRect();
    const quote = document.querySelector<HTMLElement>(".cm-live-quote");
    const code = document.querySelector<HTMLElement>(".cm-live-codeblock-source");
    return {
      textLeft: lineRect.left + parseFloat(style.paddingLeft),
      textRight: lineRect.right - parseFloat(style.paddingRight),
      linePadding: parseFloat(style.paddingLeft),
      quotePadding: quote ? parseFloat(getComputedStyle(quote).paddingLeft) : null,
      quoteBackground: quote ? getComputedStyle(quote).backgroundImage : null,
      quoteSelected: quote?.classList.contains("cm-live-selected") ?? false,
      codeClip: code ? getComputedStyle(code).backgroundClip : null,
      rects: [...document.querySelectorAll<HTMLElement>(".cm-selectionBackground")].map((element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, right: rect.right };
      }),
    };
  });
  expect(info.rects.length).toBeGreaterThan(0);
  for (const rect of info.rects) {
    expect(rect.left).toBeGreaterThanOrEqual(info.textLeft - 1);
    expect(rect.right).toBeLessThanOrEqual(info.textRight + 1);
  }
  expect(info.quotePadding).toBe(info.linePadding);
  expect(info.quoteSelected).toBe(true);
  expect(info.quoteBackground).toBe("none");
  expect(info.codeClip).toBe("content-box");
});

test("活动行使用整行色块，有选区时让位给选区色", async ({ page }) => {
  const original = "第一行文字\n第二行文字\n";
  await setEditor(page, original, "markdown", "editor");
  await select(page, 0);
  const cursor = await page.evaluate(() => {
    const line = document.querySelector<HTMLElement>(".cm-activeLine")!;
    return {
      background: getComputedStyle(line).backgroundColor,
      selected: line.classList.contains("cm-live-selected"),
    };
  });
  expect(cursor.selected).toBe(false);
  expect(cursor.background).not.toBe("rgba(0, 0, 0, 0)");

  await select(page, 0, original.length);
  const selected = await page.evaluate(() => {
    const line = document.querySelector<HTMLElement>(".cm-activeLine")!;
    return {
      background: getComputedStyle(line).backgroundColor,
      selected: line.classList.contains("cm-live-selected"),
    };
  });
  expect(selected.selected).toBe(true);
  expect(selected.background).toBe("rgba(0, 0, 0, 0)");
});

test("Markdown 标记与代码高亮在浅色/暗色主题下保持可读", async ({ page }) => {
  const original = "## 标题\n\n```js\nconst answer = 42;\n// comment\n```\n";
  for (const theme of ["light", "dark"] as const) {
    await setEditor(page, original, "markdown", "editor", theme);
    await select(page, 0);
    const token = await page.locator(".cm-live-marker").first().evaluate((element) => ({
      color: getComputedStyle(element).color,
      opacity: getComputedStyle(element).opacity,
      background: getComputedStyle(document.querySelector(".cm-editor")!).backgroundColor,
    }));
    expect(token.opacity).toBe("1");
    expect(contrast(token.color, token.background)).toBeGreaterThanOrEqual(4.5);

    await select(page, original.length);
    const code = await page.evaluate(() => {
      const lines = [...document.querySelectorAll<HTMLElement>(".cm-live-codeblock-line")];
      const background = lines.length ? getComputedStyle(lines[0]).backgroundColor : "";
      const tokens = lines.flatMap((line) => [...line.querySelectorAll<HTMLElement>("span")])
        .map((span) => ({ text: span.textContent ?? "", color: getComputedStyle(span).color }))
        .filter((token) => token.text.trim());
      return { background, tokens };
    });
    expect(code.tokens.some((token) => token.text.includes("const"))).toBe(true);
    for (const token of code.tokens) expect(contrast(token.color, code.background)).toBeGreaterThanOrEqual(4.5);
  }
});

test("富文本模式可直接编辑每一行并写回 Markdown", async ({ page }) => {
  const original = "# 标题\n\n普通段落。\n";
  await setEditor(page, original, "rich");
  await page.locator(".cm-line").filter({ hasText: "普通段落" }).click();
  await page.keyboard.press("End");
  await page.keyboard.type("新增");
  expect(await source(page)).toBe("# 标题\n\n普通段落。新增\n");
});

test("富文本模式：隐藏标记，工具栏按选区切换样式并写回 Markdown", async ({ page }) => {
  const original = "普通段落。\n\n第二段。\n";
  await setEditor(page, original, "rich");
  expect(await page.locator(".cm-content").textContent()).not.toContain("**");
  const from = original.indexOf("段落");
  await select(page, from, from + 2);
  await page.getByRole("button", { name: "加粗", exact: true }).click();
  expect(await source(page)).toBe("普通**段落**。\n\n第二段。\n");
  await page.keyboard.press("Control+z");
  expect(await source(page)).toBe(original);

  await select(page, 0);
  await page.getByRole("button", { name: "标题", exact: true }).click();
  expect(await source(page)).toBe("## 普通段落。\n\n第二段。\n");
  await page.getByRole("button", { name: "标题", exact: true }).click();
  expect(await source(page)).toBe(original);

  await select(page, 0);
  await page.getByRole("button", { name: "待办", exact: true }).click();
  expect(await source(page)).toBe("- [ ] 普通段落。\n\n第二段。\n");
  await page.getByRole("button", { name: "待办", exact: true }).click();
  expect(await source(page)).toBe(original);

  await select(page, 0, 2);
  await page.getByRole("button", { name: "插入链接", exact: true }).click();
  expect(await source(page)).toContain("[普通](链接地址)");
});

test("复杂块渲染为只读，点击进入源码编辑", async ({ page }) => {
  const table = "| A | B |\n| --- | --- |\n| 1 | 2 |\n\n末尾。\n";
  await setEditor(page, table, "rich");
  await expect(page.locator(".cm-live-table")).toHaveCount(1);
  await page.locator(".cm-live-table").click({ position: { x: 20, y: 10 } });
  await expect(page.locator(".cm-live-table")).toHaveCount(0);
  await expect(page.locator(".cm-live-table-source")).toHaveCount(3);

  const code = "```js\nconst x = 1;\n```\n\n末尾。\n";
  await setEditor(page, code, "rich");
  await expect(page.locator(".cm-live-codeblock-line")).toHaveCount(3);
  await page.locator(".cm-live-codeblock-line").filter({ hasText: "const x" }).click();
  await expect(page.locator(".cm-live-codeblock-line")).toHaveCount(0);
  await expect(page.locator(".cm-live-codeblock-source")).toHaveCount(3);

  const math = "$$\nx^2\n$$\n\n末尾。\n";
  await setEditor(page, math, "markdown");
  await expect(page.locator(".cm-live-math")).toHaveCount(1);
  await page.locator(".cm-live-math").click();
  await expect(page.locator(".cm-live-math-source")).toHaveCount(3);

  const front = "---\ntitle: 示例\n---\n\n末尾。\n";
  await setEditor(page, front, "markdown");
  await expect(page.locator(".cm-live-frontmatter")).toHaveCount(1);
  await page.locator(".cm-live-frontmatter").click();
  await expect(page.locator(".cm-live-frontmatter-source")).toHaveCount(3);
});

test("待办复选框直接写回 Markdown", async ({ page }) => {
  const original = "- [ ] 待办一\n- [x] 待办二\n";
  await setEditor(page, original, "rich");
  await page.locator(".cm-live-task input").first().click();
  expect(await source(page)).toBe("- [x] 待办一\n- [x] 待办二\n");
});

test("仅预览：预览铺满整宽，隐藏 Markdown/富文本切换", async ({ page }) => {
  await setEditor(page, "# 标题\n\n正文。\n", "markdown", "preview");
  await expect(page.locator(".editor-pane")).toHaveCount(0);
  await expect(page.getByTitle("Markdown / 富文本切换")).toHaveCount(0);
  const widths = await page.evaluate(() => ({
    preview: document.querySelector(".markdown-preview")?.getBoundingClientRect().width ?? 0,
    panes: document.querySelector(".editing-panes")?.getBoundingClientRect().width ?? 0,
  }));
  expect(widths.panes).toBeGreaterThan(0);
  expect(Math.abs(widths.preview - widths.panes)).toBeLessThanOrEqual(1);
});

test("表格后没有空行时，后续段落保持可编辑且行点击不串行", async ({ page }) => {
  const original = "| A | B |\n| --- | --- |\n| 1 | 2 |\n后续段落。\n\n## 标题\n\n正文。\n";
  await setEditor(page, original, "markdown");
  await expect(page.locator(".cm-live-table")).toHaveCount(1);
  await expect(page.locator(".cm-line").filter({ hasText: "后续段落。" })).toHaveCount(1);
  const heading = page.locator(".cm-line").filter({ hasText: "标题" });
  const box = await heading.boundingBox();
  expect(box).not.toBeNull();
  // 点击标题行右侧空白处应落在标题行，而不是上方的表格
  await page.mouse.click(box!.x + box!.width - 40, box!.y + box!.height / 2);
  await page.keyboard.type("X");
  expect(await source(page)).toBe(original.replace("## 标题", "## 标题X"));
});

test("代码块与分隔线后的行号与正文对齐，点击标题行不会串到下一行", async ({ page }) => {
  const original = "```js\nconst x = 1;\n```\n\n---\n\n## 设置\n\n段落。\n";
  await setEditor(page, original, "markdown");
  await expect(page.locator(".cm-live-codeblock-line")).toHaveCount(3);
  await expect(page.locator(".cm-live-rule")).toHaveCount(1);
  const heading = page.locator(".cm-line").filter({ hasText: "设置" });
  const gutter = page.locator(".cm-lineNumbers .cm-gutterElement").filter({ hasText: /^7$/ });
  const headingBox = await heading.boundingBox();
  const gutterBox = await gutter.boundingBox();
  expect(headingBox).not.toBeNull();
  expect(gutterBox).not.toBeNull();
  expect(Math.abs(gutterBox!.y - headingBox!.y)).toBeLessThanOrEqual(1);
  await page.mouse.click(headingBox!.x + headingBox!.width - 40, headingBox!.y + headingBox!.height / 2);
  await page.keyboard.type("X");
  expect(await source(page)).toBe(original.replace("## 设置", "## 设置X"));
});

test("代码块渲染时保留行号，进入源码不推移下方行号", async ({ page }) => {
  const original = "前言。\n\n```js\nconst x = 1;\n```\n\n后文。\n";
  await setEditor(page, original, "markdown");
  await expect(page.locator(".cm-live-codeblock-line")).toHaveCount(3);
  const gutter = (number: number) => page.locator(".cm-lineNumbers .cm-gutterElement").filter({ hasText: new RegExp(`^${number}$`) });
  for (const number of [3, 4, 5]) await expect(gutter(number)).toHaveCount(1);
  const before = await gutter(7).boundingBox();
  await page.locator(".cm-live-codeblock-line").filter({ hasText: "const x" }).click();
  await expect(page.locator(".cm-live-codeblock-source")).toHaveCount(3);
  const after = await gutter(7).boundingBox();
  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(1);
});

test("编辑区顶部不显示标签与多余留白", async ({ page }) => {
  await expect(page.locator(".pane-label")).toHaveCount(0);
  const paddingTop = await page.locator(".cm-content").evaluate((element) => getComputedStyle(element).paddingTop);
  expect(paddingTop).toBe("0px");
});

test("HTML 粘贴转换为 Markdown，脚本与事件处理器被移除", async ({ page }) => {
  await page.locator(".cm-content").focus();
  await page.locator(".cm-content").evaluate(element => { const data = new DataTransfer(); data.setData("text/html", '<p><strong>Safe paste</strong><script>window.__bad=true</script><img src=x onerror="window.__bad=true"></p>'); element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true })); });
  const result = await page.evaluate(async () => { const { useApp } = await import("/src/store.ts"); const state = useApp.getState(); return { text: state.sessions.notes.documents[state.sessions.notes.file].text, bad: Reflect.get(window, "__bad") }; });
  expect(result.text).toContain("**Safe paste**"); expect(result.text).not.toContain("<script>"); expect(result.text).not.toContain("onerror="); expect(result.bad).toBeUndefined();
});

test("切换语言保留用户文档内容，并翻译设置与列表标签", async ({ page }) => {
  await openSettings(page); const dialog = page.getByRole("dialog", { name: "设置", exact: true });
  await dialog.locator('[data-setting="locale"] select').selectOption("en"); await dialog.getByRole("button", { name: "确定", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en"); await expect(page.getByTitle("Sort by")).toBeVisible();
  await expect(page.getByRole("tab", { name: /我的笔记/ })).toBeVisible(); await expect(page.locator(".cm-content")).toContainText("我的笔记的本地文档");
  await openSettings(page, true);
});

test("白板关闭时保留未保存修改，确认后才关闭", async ({ page }) => {
  await page.keyboard.press("Control+Shift+P"); await page.getByRole("textbox", { name: "搜索命令" }).fill("白板"); await page.locator(".palette-results button").filter({ hasText: "白板" }).first().click();
  const canvas = page.locator(".whiteboard-canvas"); await canvas.click({ position: { x: 100, y: 100 } });
  const reject = (dialog: import("@playwright/test").Dialog) => void dialog.dismiss(); page.once("dialog", reject);
  await page.getByRole("button", { name: "关闭工具" }).click(); await expect(canvas).toBeVisible();
  page.once("dialog", dialog => void dialog.accept()); await page.getByRole("button", { name: "关闭工具" }).click(); await expect(canvas).toHaveCount(0);
});

test("离线 OCR 能使用随应用打包的模型识别生成图片", async ({ page }) => {
  test.setTimeout(60000);
  const result = await page.evaluate(async () => {
    const module = "/src/ocr.ts"; const { createLocalOcrWorker } = await import(module);
    const canvas = document.createElement("canvas"); canvas.width = 1100; canvas.height = 170; const context = canvas.getContext("2d")!; context.fillStyle = "white"; context.fillRect(0, 0, 1100, 170); context.fillStyle = "black"; context.font = "70px Arial"; context.fillText("MARKFOLIO 2026", 30, 110);
    const worker = await createLocalOcrWorker("eng");
    try { return (await worker.recognize(canvas.toDataURL("image/png"))).data.text; } finally { await worker.terminate(); }
  });
  expect(result.toUpperCase()).toContain("MARKFOLIO"); expect(result).toContain("2026");
});

test("跨格式标记的选区写回对应源码位置，失效书签不会写入其他笔记", async ({ page }) => {
  const original = "alpha **same** / same tail.\n\nNext **block** same.\n";
  await setEditor(page, original, "markdown");
  const from = original.indexOf("same"), to = from + 4;
  await select(page, from, to);
  const url = await appModule(page);
  const changed = await page.evaluate(async (url) => {
    const editor = url, store = "/src/store.ts"; const { editorActions } = await import(/* @vite-ignore */ editor); const { useApp } = await import(store);
    const target = editorActions.capture("notes")!;
    editorActions.insertCaptured(target, "TARGET");
    return useApp.getState().sessions.notes.documents[useApp.getState().sessions.notes.file].text;
  }, url);
  expect(changed).toBe(original.slice(0, from) + "TARGET" + original.slice(to));
  const stale = await page.evaluate(async (url) => {
    const editor = url, store = "/src/store.ts"; const { editorActions } = await import(/* @vite-ignore */ editor); const { useApp } = await import(store);
    const target = editorActions.capture("notes")!; editorActions.discardCapture(target);
    const before = useApp.getState().sessions.notes.documents[useApp.getState().sessions.notes.file].text;
    const inserted = editorActions.insertCaptured(target, "must not insert");
    return { inserted, before, after: useApp.getState().sessions.notes.documents[useApp.getState().sessions.notes.file].text };
  }, url);
  expect(stale.inserted).toBe(false); expect(stale.after).toBe(stale.before);
});

test("异步插入书签跟随输入且保留原文档目标", async ({ page }) => {
  const url = await appModule(page);
  const value = await page.evaluate(async (url) => {
    const editor = url, store = "/src/store.ts"; const { editorActions } = await import(/* @vite-ignore */ editor); const { useApp } = await import(store);
    const state = useApp.getState(), path = state.sessions.notes.file; const target = editorActions.capture("notes")!;
    editorActions.insert("notes", "typed "); useApp.getState().activate("work"); editorActions.insertCaptured(target, "delayed ");
    return { original: useApp.getState().sessions.notes.documents[path].text, other: useApp.getState().sessions.work.documents[useApp.getState().sessions.work.file].text };
  }, url);
  expect(value.original).toContain("typed delayed #"); expect(value.other).not.toContain("delayed");
});

test("Markdown 扩展开关同步影响预览并保留源文件", async ({ page }) => {
  const original = "==highlight== and ~sub~ and ^sup^.\n";
  await setEditor(page, original, "markdown", "split");
  await expect(page.locator(".markdown-preview mark")).toHaveCount(1);
  await page.evaluate(async () => { const { useApp } = await import("/src/store.ts"); const state = useApp.getState(); state.updateSettings({ markdownExtensions: { ...state.settings.markdownExtensions, mark: false } }); });
  await expect(page.locator(".markdown-preview mark")).toHaveCount(0);
  await expect(page.locator(".cm-content")).toContainText("==highlight==");
  await page.evaluate(async () => { const { useApp } = await import("/src/store.ts"); const state = useApp.getState(); state.updateSettings({ markdownExtensions: { ...state.settings.markdownExtensions, mark: true } }); });
  await expect(page.locator(".markdown-preview mark")).toHaveCount(1);
  expect(await source(page)).toBe(original);
});

test("源码表格菜单在当前单元格添加列，撤销恢复表格和外部正文", async ({ page }) => {
  const original = "# Before\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\nAfter unchanged.\n";
  await setEditor(page, original, "markdown", "split");
  await page.locator(".cm-live-table").click({ position: { x: 20, y: 10 } });
  await select(page, original.indexOf("2"));
  await page.keyboard.press("Control+Shift+P"); await page.getByRole("textbox", { name: "搜索命令" }).fill("添加表格列"); await page.locator(".palette-results button").filter({ hasText: "添加表格列" }).click();
  await expect(page.locator(".preview-pane table tr").first().locator("th")).toHaveCount(3);
  await page.locator(".cm-content").press("Control+z");
  await expect(page.locator(".preview-pane table tr").first().locator("th")).toHaveCount(2);
  expect(await source(page)).toBe(original);
});

test("文档排序选择按工作目录隔离并在切回页签时恢复", async ({ page }) => {
  await page.evaluate(async () => { const store = "/src/store.ts"; const { useApp } = await import(store); useApp.getState().updateSettings({ perFolderSort: true }); });
  await page.locator(".sort-trigger").click();
  await page.getByRole("menuitemradio", { name: "修改时间", exact: true }).click();
  await page.getByRole("tab", { name: /工作文档/ }).click(); await expect(page.locator(".sort-trigger")).toContainText("名称");
  await page.locator(".sort-trigger").click();
  await page.getByRole("menuitemradio", { name: "大小", exact: true }).click();
  await page.getByRole("tab", { name: /我的笔记/ }).click(); await expect(page.locator(".sort-trigger")).toContainText("修改时间");
});

test("编辑区右键菜单覆盖剪贴板、行操作与全部 Markdown 语法", async ({ page }) => {
  await setEditor(page, "普通段落。\n", "markdown", "editor");
  await page.locator(".cm-line").filter({ hasText: "普通段落" }).click({ button: "right" });
  const menu = page.locator(".editor-context-menu");
  await expect(menu).toBeVisible();
  const labels = [
    "撤销", "重做", "剪切", "复制内容", "粘贴", "粘贴并转换为 Markdown", "全选", "查找 / 替换",
    "加粗", "斜体", "删除线", "下划线", "高亮", "上标", "下标", "行内代码", "链接", "图片", "Wiki 链接", "脚注", "缩写",
    "标题 1", "标题 2", "标题 3", "标题 4", "标题 5", "标题 6", "引用", "无序列表", "有序列表", "待办", "代码块",
    "行内数学公式", "块级数学公式", "Mermaid 图表", "ABC 乐谱", "Fountain 剧本", "表格", "分隔线", "定义列表", "自动目录 [toc]", "插入目录", "Front Matter",
    "上移行", "下移行", "向下复制行", "删除行", "增加缩进", "减少缩进", "升序排列", "降序排列", "切换注释", "选择当前行",
    "添加表格行", "删除表格行", "添加表格列", "删除表格列", "插入日期和时间", "附件", "选择笔记链接",
  ];
  for (const label of labels) await expect(menu.getByRole("menuitem", { name: label, exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
});

test("编辑区右键菜单写入 Markdown 标记并保留选区", async ({ page }) => {
  const original = "普通段落。\n";
  await setEditor(page, original, "markdown", "editor");
  const from = original.indexOf("段落");
  await select(page, from, from + 2);
  const selection = page.locator(".cm-selectionBackground").first();
  const box = await selection.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2, { button: "right" });
  const menu = page.locator(".editor-context-menu");
  await menu.getByRole("menuitem", { name: "加粗", exact: true }).click();
  expect(await source(page)).toBe("普通**段落**。\n");

  await select(page, 0);
  await page.locator(".cm-line").filter({ hasText: "普通" }).click({ button: "right" });
  await page.locator(".editor-context-menu").getByRole("menuitem", { name: "标题 3", exact: true }).click();
  expect(await source(page)).toBe("### 普通**段落**。\n");

  await page.locator(".cm-line").filter({ hasText: "普通" }).click({ button: "right" });
  await page.locator(".editor-context-menu").getByRole("menuitem", { name: "行内数学公式", exact: true }).click();
  expect(await source(page)).toContain("$公式$");

  await page.locator(".cm-line").filter({ hasText: "普通" }).click({ button: "right" });
  await page.locator(".editor-context-menu").getByRole("menuitem", { name: "块级数学公式", exact: true }).click();
  expect(await source(page)).toContain("$$\n公式\n$$");

  await page.locator(".cm-line").filter({ hasText: "普通" }).click({ button: "right" });
  await page.locator(".editor-context-menu").getByRole("menuitem", { name: "表格", exact: true }).click();
  expect(await source(page)).toContain("| A | B |");

  await page.locator(".cm-line").filter({ hasText: "普通" }).click({ button: "right" });
  await page.locator(".editor-context-menu").getByRole("menuitem", { name: "Mermaid 图表", exact: true }).click();
  expect(await source(page)).toContain("```mermaid\ngraph TD");
});

test("编辑区右键落在选区外时移动光标，不破坏选区外内容", async ({ page }) => {
  const original = "第一行文字\n第二行文字\n";
  await setEditor(page, original, "markdown", "editor");
  await select(page, 0, 5);
  const second = page.locator(".cm-line").filter({ hasText: "第二行" });
  await second.click({ button: "right" });
  await page.locator(".editor-context-menu").getByRole("menuitem", { name: "删除线", exact: true }).click();
  const text = await source(page);
  const [firstLine, secondLine] = text.split("\n");
  expect(firstLine).toBe("第一行文字");
  expect(secondLine).toContain("第二行");
  expect(secondLine).toContain("~~删除文本~~");
});

test("查找面板位于编辑区左上角，输入框内 Ctrl+A 只选中输入文本", async ({ page }) => {
  await setEditor(page, "# 标题\n\n正文。\n", "markdown", "editor");
  await page.keyboard.press("Control+f");
  const search = page.locator('.cm-search input[name="search"]');
  await expect(search).toBeVisible();
  const panel = await page.locator(".cm-panels-top .cm-search").boundingBox();
  const editor = await page.locator(".editor-pane").boundingBox();
  expect(panel!.x - editor!.x).toBeLessThan(24);
  expect(panel!.y - editor!.y).toBeLessThan(24);
  await search.fill("标题");
  await search.press("Control+a");
  expect(await search.evaluate((input: HTMLInputElement) => input.selectionStart === 0 && input.selectionEnd === input.value.length)).toBe(true);
  const url = await appModule(page);
  expect(await page.evaluate(async (module) => {
    const { codeMirror } = await import(/* @vite-ignore */ module);
    const view = codeMirror.view.EditorView.findFromDOM(document.querySelector(".cm-editor")!);
    const { from, to } = view.state.selection.main;
    return from === to;
  }, url)).toBe(true);
});

test("编辑与预览并排时，滚动编辑区会按源码行对齐预览区", async ({ page }) => {
  const original = Array.from({ length: 80 }, (_, index) => `## 第 ${index} 节\n\n这是第 ${index} 段的正文内容，用于验证滚动联动。\n`).join("\n");
  await setEditor(page, original, "markdown", "split");
  const url = await appModule(page);
  const result = await page.evaluate(async (module) => {
    const editor = document.querySelector<HTMLElement>(".editor-pane .cm-scroller")!;
    const preview = document.querySelector<HTMLElement>(".preview-pane .markdown-preview")!;
    editor.scrollTop = (editor.scrollHeight - editor.clientHeight) * 0.5;
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const { codeMirror } = await import(/* @vite-ignore */ module);
    const view = codeMirror.view.EditorView.findFromDOM(document.querySelector(".cm-editor")!);
    const editorLine = view.state.doc.lineAt(view.lineBlockAtHeight(editor.scrollTop).from).number - 1;
    const previewTop = preview.getBoundingClientRect().top;
    const anchor = [...preview.querySelectorAll<HTMLElement>("[data-line]")]
      .find((element) => element.getBoundingClientRect().top >= previewTop - 4);
    return { editorScroll: editor.scrollTop, previewScroll: preview.scrollTop, editorLine, previewLine: anchor ? Number(anchor.dataset.line) : -1 };
  }, url);
  expect(result.editorScroll).toBeGreaterThan(0);
  expect(result.previewScroll).toBeGreaterThan(0);
  expect(result.previewLine).toBeGreaterThanOrEqual(0);
  expect(Math.abs(result.editorLine - result.previewLine)).toBeLessThanOrEqual(2);
});

test("Markdown 预览使用 Things 配色且文本对比度可读", async ({ page }) => {
  const original = "# 一级标题\n\n普通 [链接](https://example.com) 与 `code`、==高亮==。\n\n## 二级标题\n\n### 三级标题\n\n#### 四级标题\n\n> 引用文字\n\n| 名称 | 数量 |\n| --- | ---: |\n| Alpha | 12 |\n| Beta | 3 |\n";
  for (const theme of ["light", "dark"] as const) {
    await setEditor(page, original, "markdown", "preview", theme);
    const styles = await page.evaluate(() => {
      const background = (element: Element) => {
        const layers: { rgb: number[]; alpha: number }[] = [];
        for (let node = element; node; node = node.parentElement!) {
          const match = getComputedStyle(node).backgroundColor.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
          if (!match) continue;
          const alpha = match[4] === undefined ? 1 : Number(match[4]);
          if (alpha <= 0) continue;
          layers.push({ rgb: match.slice(1, 4).map(Number), alpha });
          if (alpha >= 1) break;
        }
        const result = layers.length ? [...layers[layers.length - 1].rgb] : [255, 255, 255];
        for (let index = layers.length - 2; index >= 0; index--) {
          const { rgb, alpha } = layers[index];
          for (let channel = 0; channel < 3; channel++)
            result[channel] = Math.round(rgb[channel] * alpha + result[channel] * (1 - alpha));
        }
        return `rgb(${result.join(", ")})`;
      };
      const read = (selector: string) => {
        const element = document.querySelector(selector)!;
        const style = getComputedStyle(element);
        return { color: style.color, background: background(element), style };
      };
      const heading = (selector: string) => getComputedStyle(document.querySelector(selector)!);
      return {
        link: read(".markdown-preview a"),
        code: read(".markdown-preview code"),
        quote: read(".markdown-preview blockquote"),
        head: read(".markdown-preview th"),
        h2Border: heading(".markdown-preview h2").borderBottomWidth,
        h3Color: heading(".markdown-preview h3").color,
        h4Transform: heading(".markdown-preview h4").textTransform,
        markBackground: heading(".markdown-preview mark").backgroundColor,
        codeFont: heading(".markdown-preview code").fontFamily,
      };
    });
    expect(contrast(styles.link.color, styles.link.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(styles.code.color, styles.code.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(styles.quote.color, styles.quote.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(styles.head.color, styles.head.background)).toBeGreaterThanOrEqual(4.5);
    expect(styles.link.style.textDecorationLine).toContain("underline");
    expect(styles.h2Border).toBe("2px");
    expect(styles.h3Color).toBe("rgb(46, 128, 242)");
    expect(styles.h4Transform).toBe("uppercase");
    expect(styles.markBackground).toContain("255, 208, 0");
    expect(styles.codeFont).toContain("JetBrains Mono");
  }
});

test("CommonMark：普通分隔线不被当作 front matter，图片保留 alt，标准链接协议保留 href", async ({ page }) => {
  const original = `---
普通文字
---

![作者写的替代文本](./missing.png)

[tel](tel:+123456) [ftp](ftp://example.com/a) [irc](irc://example.com) [bad](javascript:alert(1))
`;
  await setEditor(page, original, "markdown", "preview");
  await expect(page.locator(".markdown-preview h2")).toHaveText("普通文字");
  const image = page.locator(".markdown-preview img");
  await expect(image).toHaveAttribute("alt", "作者写的替代文本");
  await expect(image).toHaveClass(/markdown-image-error/);
  const links = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLAnchorElement>(".markdown-preview a")]
      .map((link) => [link.textContent, link.getAttribute("href")]),
  );
  expect(links).toContainEqual(["tel", "tel:+123456"]);
  expect(links).toContainEqual(["ftp", "ftp://example.com/a"]);
  expect(links).toContainEqual(["irc", "irc://example.com"]);
  expect(links.some(([, href]) => href?.startsWith("javascript:"))).toBe(false);
});

test("Markdown / 富文本切换按钮显示当前编辑器类型", async ({ page }) => {
  await setEditor(page, "# 标题\n\n正文。\n", "markdown", "editor");
  const toggle = page.getByTitle("Markdown / 富文本切换");
  await expect(toggle).toHaveText("Markdown");
  await toggle.click();
  await expect(toggle).toHaveText("富文本");
  await toggle.click();
  await expect(toggle).toHaveText("Markdown");
});

test("仅编辑的 Markdown 模式应用 Things 强调色", async ({ page }) => {
  await setEditor(page, "### 标题\n\n**加粗** *斜体* `code`\n\n> 引用\n", "markdown", "editor");
  const colors = await page.evaluate(() => ({
    h3: getComputedStyle(document.querySelector(".cm-live-h3")!).color,
    strong: getComputedStyle(document.querySelector(".cm-live-strong")!).color,
    em: getComputedStyle(document.querySelector(".cm-live-em")!).color,
    code: getComputedStyle(document.querySelector(".cm-live-code")!).color,
    quote: getComputedStyle(document.querySelector(".cm-live-quote")!).color,
  }));
  expect(colors.h3).toBe("rgb(46, 128, 242)");
  expect(colors.strong).toBe("rgb(255, 130, 178)");
  expect(colors.em).toBe("rgb(255, 130, 178)");
  expect(colors.code).toBe("rgb(166, 37, 164)");
  expect(colors.quote).toBe("rgb(21, 122, 128)");
});
