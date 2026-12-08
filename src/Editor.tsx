import { t } from "./i18n";
import { english } from "./translations";
import { useEffect, useRef } from "react";
import * as codeMirrorState from "@codemirror/state";
import * as codeMirrorView from "@codemirror/view";
import { basicSetup } from "codemirror";
import { EditorState, Compartment, type Extension } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import { HighlightStyle, syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import {
  undo,
  redo,
  indentMore,
  indentLess,
  moveLineUp, moveLineDown, copyLineUp, copyLineDown, deleteLine, toggleComment,
  selectAll, selectLine, indentSelection,
} from "@codemirror/commands";
import { openSearchPanel, search } from "@codemirror/search";
import { useApp, type Buffer } from "./store";
import type { Settings } from "./types";
import { parentPath, relativeLink, displayError } from "./types";
import { fileAsBase64, htmlToMarkdown } from "./conversion";
import { writeAsset } from "./api";
import { sortSelectedLines } from "./metadata";
import { vim } from "@replit/codemirror-vim";
import { emacs } from "@replit/codemirror-emacs";
import { livePreview } from "./livePreview";
import { openMarkdownLink } from "./linkActions";
import { editTable,type TableAction } from "./tableEditing";
import { attachScrollSync } from "./scrollSync";
import { workspaceMode } from "./settings";

const states = new Map<string, EditorState>();
export const codeMirror = { state: codeMirrorState, view: codeMirrorView };
const views = new Map<string, EditorView>();
const pluginExtensions = new Map<string, Map<string, Extension>>();
const configuration = new Compartment();
const extensionConfiguration = new Compartment();
const liveConfiguration = new Compartment();
const bookmarkEffect = codeMirrorState.StateEffect.define<{ id: string; from?: number; to?: number }>();
const bookmarks = codeMirrorState.StateField.define<Map<string, { from: number; to: number }>>({
  create: () => new Map(),
  update(value, transaction) {
    const next = new Map([...value].map(([id, range]) => {const collapsed=range.from===range.to;return [id, { from: transaction.changes.mapPos(range.from,collapsed?1:-1), to: transaction.changes.mapPos(range.to, 1) }];}));
    for (const effect of transaction.effects) if (effect.is(bookmarkEffect)) {
      if (effect.value.from === undefined) next.delete(effect.value.id);
      else next.set(effect.value.id, { from: effect.value.from, to: effect.value.to ?? effect.value.from });
    }
    return next;
  },
});
function key(workspace: string, path: string) {
  return `${workspace}:${path}`;
}
// 默认高亮色是为浅色背景设计的（深色主题下 URL/关键字接近不可读）；
// 这里统一改用主题变量，浅色与暗色都保持可读。
const syntaxColors = HighlightStyle.define([
  { tag: [tags.keyword, tags.modifier, tags.controlKeyword, tags.operatorKeyword], color: "var(--syntax-keyword)" },
  { tag: [tags.atom, tags.bool, tags.number, tags.null], color: "var(--syntax-number)" },
  { tag: [tags.string, tags.special(tags.string), tags.regexp, tags.escape], color: "var(--syntax-string)" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment], color: "var(--syntax-comment)", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.macroName], color: "var(--syntax-function)" },
  { tag: [tags.typeName, tags.className, tags.namespace, tags.tagName], color: "var(--syntax-type)" },
  { tag: [tags.variableName, tags.propertyName, tags.attributeName, tags.definition(tags.variableName), tags.local(tags.variableName)], color: "var(--syntax-variable)" },
  { tag: [tags.url, tags.link], color: "var(--syntax-url)" },
  { tag: tags.invalid, color: "var(--syntax-invalid)" },
  { tag: [tags.meta, tags.processingInstruction, tags.contentSeparator, tags.punctuation, tags.bracket], color: "var(--marker)" },
  // 这些标记的正文颜色交给 .cm-live-* 装饰（Things 主题的 h3/h4/h5、粗斜体、行内代码与引用），
  // 不在语法高亮里写死 text/muted，否则会把装饰颜色盖掉。
  { tag: tags.heading, fontWeight: "600", textDecoration: "none" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: tags.monospace },
  { tag: tags.quote },
]);
function theme(settings: Settings): Extension {
  return [
    EditorView.theme(
      {
        "&": {
          height: "100%",
          fontSize: `${settings.fontSize}px`,
          color: "var(--text)",
          backgroundColor: "var(--editor)",
        },
        ".cm-scroller": {
          fontFamily: settings.fontFamily,
          lineHeight: String(settings.lineHeight),
          overflow: "auto",
        },
        ".cm-content": { padding: "0 0 80px", minHeight: "100%" },
        // 水平内边距放在行上而不是内容上：CodeMirror 的整行选区从 content 左边界 + 行内边距
        // 开始绘制，放在 content 上会让选区背景比正文多出左侧 18px。
        ".cm-line": { padding: "0 20px 0 24px" },
        ".cm-gutters": {
          background: "var(--editor)",
          color: "var(--muted)",
          border: "none",
        },
        ".cm-lineNumbers .cm-gutterElement": {
          minWidth: "38px",
          padding: "0 8px",
        },
        ".cm-activeLine": { background: "var(--active-line)", boxShadow: "none" },
        ".cm-activeLineGutter": { background: "transparent", color: "var(--text)" },
        ".cm-cursor": { borderLeftColor: "var(--text)" },
        ".cm-selectionBackground": {
          background: "var(--selection) !important",
        },
        ".cm-panels": { background: "var(--surface)", color: "var(--text)" },
        // 查找 / 替换面板：参考 VS Code 的浮动卡片，固定在编辑区左上角。
        // 选择器故意多带一层类名，压过 @codemirror/search 的 baseTheme。
        ".cm-panels.cm-panels-top": {
          position: "absolute",
          top: "8px",
          left: "8px",
          right: "auto",
          width: "min(620px, calc(100% - 16px))",
          background: "transparent",
          border: "none",
        },
        ".cm-panels .cm-panel.cm-search": {
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "4px",
          padding: "6px 30px 6px 8px",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "6px",
          boxShadow: "0 6px 20px rgba(0, 0, 0, .22)",
          fontFamily: "inherit",
        },
        // 第一行：查找输入框、大小写 / 正则 / 全字匹配开关、上一处 / 下一处、全选；
        // 第二行：替换输入框与替换按钮。close 固定在右上角。
        ".cm-panels .cm-search br": { order: "6", flex: "0 0 100%", height: "0" },
        ".cm-panels .cm-search input[name=search]": { order: "1" },
        ".cm-panels .cm-search .cm-button[name=next]": { order: "3" },
        ".cm-panels .cm-search .cm-button[name=prev]": { order: "4" },
        ".cm-panels .cm-search .cm-button[name=select]": { order: "5" },
        ".cm-panels .cm-search input[name=replace]": { order: "7" },
        ".cm-panels .cm-search .cm-button[name=replace]": { order: "8" },
        ".cm-panels .cm-search .cm-button[name=replaceAll]": { order: "9" },
        ".cm-panels .cm-search .cm-textfield": {
          flex: "1 1 150px",
          minWidth: "100px",
          height: "26px",
          margin: "0",
          padding: "0 8px",
          border: "1px solid var(--border)",
          borderRadius: "4px",
          outline: "none",
          background: "var(--editor)",
          color: "var(--text)",
          fontFamily: "inherit",
          fontSize: "13px",
        },
        ".cm-panels .cm-search .cm-textfield:focus": { borderColor: "var(--accent)" },
        ".cm-panels .cm-search .cm-button": {
          height: "26px",
          margin: "0",
          padding: "0 8px",
          border: "1px solid transparent",
          borderRadius: "4px",
          background: "transparent",
          color: "var(--text)",
          fontFamily: "inherit",
          fontSize: "12px",
          cursor: "pointer",
        },
        ".cm-panels .cm-search .cm-button:hover": { background: "var(--hover)" },
        // 上一处 / 下一处只显示箭头，文字保留给读屏软件。
        ".cm-panels .cm-search .cm-button[name=next], .cm-panels .cm-search .cm-button[name=prev]": {
          width: "24px",
          padding: "0",
          fontSize: "0",
        },
        ".cm-panels .cm-search .cm-button[name=next]::before": { content: '"↓"', fontSize: "14px" },
        ".cm-panels .cm-search .cm-button[name=prev]::before": { content: '"↑"', fontSize: "14px" },
        // 三个选项做成 VS Code 风格的紧凑开关（Aa / .* / \\b），文字保留给读屏软件。
        ".cm-panels .cm-search label": {
          order: "2",
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "24px",
          height: "24px",
          margin: "0",
          borderRadius: "4px",
          color: "var(--muted)",
          fontFamily: "inherit",
          fontSize: "0",
          lineHeight: "1",
          whiteSpace: "nowrap",
          cursor: "pointer",
        },
        ".cm-panels .cm-search label:hover": { background: "var(--hover)", color: "var(--text)" },
        ".cm-panels .cm-search label:has(input:checked)": { background: "var(--selection)", color: "var(--text)" },
        ".cm-panels .cm-search label:has(input:focus-visible)": { outline: "1px solid var(--accent)" },
        ".cm-panels .cm-search label input[type=checkbox]": {
          position: "absolute",
          inset: "0",
          width: "100%",
          height: "100%",
          margin: "0",
          opacity: "0",
          cursor: "inherit",
        },
        ".cm-panels .cm-search label:nth-of-type(1)::after": { content: '"Aa"', fontSize: "11px", lineHeight: "24px" },
        ".cm-panels .cm-search label:nth-of-type(2)::after": { content: '".*"', fontSize: "11px", lineHeight: "24px" },
        ".cm-panels .cm-search label:nth-of-type(3)::after": { content: '"\\\\b"', fontSize: "11px", lineHeight: "24px" },
        ".cm-panels .cm-search .cm-button[name=close]": {
          position: "absolute",
          top: "6px",
          right: "6px",
          width: "22px",
          height: "22px",
          margin: "0",
          padding: "0",
          border: "none",
          borderRadius: "4px",
          background: "transparent",
          color: "var(--muted)",
          fontSize: "16px",
          lineHeight: "20px",
        },
        ".cm-panels .cm-search .cm-button[name=close]:hover": { background: "var(--hover)", color: "var(--text)" },
        ".cm-lineNumbers": { display: settings.lineNumbers ? "flex" : "none" },
      },
      { dark: settings.theme === "dark" },
    ),
    settings.wordWrap ? EditorView.lineWrapping : [],
    settings.lineNumbers ? lineNumbers() : [],
    EditorView.contentAttributes.of({ spellcheck: String(settings.spellcheck), lang: settings.locale }),
    settings.tabMovesFocus ? [] : keymap.of([{ key: "Tab", run: indentMore }, { key: "Shift-Tab", run: indentLess }]),
    settings.keyMode === "vim" ? vim() : settings.keyMode === "emacs" ? emacs() : [],
  ];
}
function language(locale: Settings["locale"]): Extension {
  // 直接按当前设置取文案，不依赖 i18n 的全局 setLocale 时序（子组件 effect 先于 App 的同步 effect）。
  const phrase = (message: string) => locale === "en" ? english[message] ?? message : message;
  return EditorState.phrases.of({
    Find: phrase("查找文本"),
    Replace: phrase("替换文本"),
    next: phrase("下一个"),
    previous: phrase("上一个"),
    all: phrase("全选"),
    "match case": phrase("区分大小写"),
    regexp: phrase("正则表达式"),
    "by word": phrase("全字匹配"),
    replace: phrase("替换"),
    "replace all": phrase("全部替换"),
    close: phrase("关闭查找"),
    "current match": phrase("当前匹配"),
    "on line": phrase("位于行"),
    "Go to line": phrase("跳转到行"),
    Go: phrase("跳转"),
  });
}
function extensionsFor(workspace: string): Extension[] {
  return [...(pluginExtensions.get(workspace)?.values() ?? [])];
}
function liveOptions(workspace: string, path: string, settings: Settings, readOnly: boolean) {
  return {
    workspace,
    path,
    mode: settings.editorMode,
    math: settings.math,
    rawHtml: settings.rawHtml,
    extensions: settings.markdownExtensions,
    inlineWidgets: settings.inlineWidgets,
    readOnly,
  };
}
function createEditorState(
  workspace: string,
  buffer: Buffer,
  settings: Settings,
  readOnly = false,
): EditorState {
  const id = key(workspace, buffer.path);
  return EditorState.create({
    doc: buffer.text,
    extensions: [
      basicSetup,
      // 查找面板固定在编辑区顶部（样式上浮动在左上角）。
      search({ top: true }),
      syntaxHighlighting(syntaxColors),
      bookmarks,
      liveConfiguration.of(livePreview(liveOptions(workspace, buffer.path, settings, readOnly))),
      markdown({ base: markdownLanguage, codeLanguages: languages }),
      configuration.of([theme(settings), language(settings.locale)]),
      extensionConfiguration.of(extensionsFor(workspace)),
      EditorView.domEventHandlers({
        contextmenu(event, view) {
          // WebView2 的原生菜单会遮住编辑器；统一交给 App 渲染自定义右键菜单。
          event.preventDefault();
          const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
          // 右键落在选区外时，像桌面编辑器一样把光标移到点击位置；落在选区内则保留选区。
          if (pos !== null && !view.state.selection.ranges.some((range) => pos >= range.from && pos <= range.to))
            view.dispatch({ selection: { anchor: pos } });
          view.focus();
          window.dispatchEvent(new CustomEvent("markfolio-editor-menu", {
            detail: { workspace, path: buffer.path, x: event.clientX, y: event.clientY },
          }));
          return true;
        },
        mousedown(event, view) {
          if (event.button !== 0 || !(event.ctrlKey || event.metaKey)) return false;
          const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
          if (pos === null) return false;
          const href = linkTargetAt(view.state, pos);
          if (!href) return false;
          event.preventDefault();
          event.stopPropagation();
          openMarkdownLink(workspace, buffer.path, href);
          return true;
        },
        paste(event, view) {
          if (view.state.readOnly) return false;
          const items = [...(event.clipboardData?.items ?? [])];
          const images = items.filter(item => item.kind === "file" && item.type.startsWith("image/"));
          if (images.length) {
            event.preventDefault();
            const token = crypto.randomUUID();
            view.dispatch({ effects: bookmarkEffect.of({ id: token, from: view.state.selection.main.from, to: view.state.selection.main.to }) });
            void (async () => {
              const references: string[] = [];
              for (const item of images) {
                const file = item.getAsFile(); if (!file) continue;
                const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
                const path = await writeAsset(workspace, parentPath(buffer.path), `paste-${Date.now()}-${crypto.randomUUID().slice(0,8)}.${ext}`, await fileAsBase64(file));
                references.push(t("![图片]({0})", relativeLink(buffer.path, path)));
              }
              const cached = views.get(id)?.state ?? states.get(id);
              const range = cached?.field(bookmarks).get(token);
              if (range && useApp.getState().sessions[workspace]?.documents[buffer.path]) editorActions.change(workspace, buffer.path, range.from, range.to, references.join("\n"));
              await useApp.getState().refresh(workspace);
            })().catch(error => useApp.getState().setNotice(displayError(error))).finally(()=>editorActions.discardCapture({workspace,path:buffer.path,token}));
            return true;
          }
          const html = event.clipboardData?.getData("text/html");
          if (html && useApp.getState().settings.htmlPaste) {
            event.preventDefault();
            view.dispatch(view.state.replaceSelection(htmlToMarkdown(html)));
            return true;
          }
          return false;
        },
      }),
      EditorView.updateListener.of((update) => {
        states.set(id, update.state);
        if (update.docChanged)
          useApp
            .getState()
            .edit(workspace, buffer.path, update.state.doc.toString());
      }),
    ],
  });
}
function historyAction(workspace: string, action: typeof undo) {
  const session = useApp.getState().sessions[workspace];
  if (!session?.file) return;
  const id = key(workspace, session.file);
  const view = views.get(id);
  if (view) {
    action(view);
    return;
  }
  const state = states.get(id);
  if (!state) return;
  action({
    state,
    dispatch(transaction) {
      states.set(id, transaction.state);
      useApp
        .getState()
        .edit(workspace, session.file, transaction.state.doc.toString());
    },
  });
}

function currentState(workspace: string, path: string): EditorState | undefined {
  const view = views.get(key(workspace, path));
  const session = useApp.getState().sessions[workspace];
  const buffer = session?.documents[path];
  if (!buffer) return undefined;
  let state = view?.state ?? states.get(key(workspace, path));
  if (!state || state.doc.toString() !== buffer.text) state = createEditorState(workspace, buffer, useApp.getState().settings, session.mutating);
  return state;
}
function applyTransaction(workspace: string, path: string, transaction: codeMirrorState.Transaction) {
  const view = views.get(key(workspace, path));
  if (view) view.dispatch(transaction);
  else {
    states.set(key(workspace, path), transaction.state);
    useApp.getState().edit(workspace, path, transaction.state.doc.toString());
  }
}
function toggleInline(state: EditorState, marker: string, placeholder: string) {
  const { from, to } = state.selection.main;
  const doc = state.doc;
  const before = doc.sliceString(Math.max(0, from - marker.length), from);
  const after = doc.sliceString(to, Math.min(doc.length, to + marker.length));
  const left = doc.sliceString(Math.max(0, from - 6), from);
  const right = doc.sliceString(to, Math.min(doc.length, to + 6));
  const leftRun = /(\*+)$/.exec(left)?.[1].length ?? 0;
  const rightRun = /^(\*+)/.exec(right)?.[1].length ?? 0;
  const wrapped =
    marker === "**"
      ? leftRun >= 2 && rightRun >= 2
      : marker === "*"
        ? leftRun % 2 === 1 && rightRun % 2 === 1
        : before === marker && after === marker;
  if (wrapped) {
    return {
      changes: [
        { from: from - marker.length, to: from, insert: "" },
        { from: to, to: to + marker.length, insert: "" },
      ],
      selection: { anchor: from - marker.length, head: to - marker.length },
    };
  }
  if (from === to) {
    const insert = marker + placeholder + marker;
    return {
      changes: { from, to, insert },
      selection: { anchor: from + marker.length, head: from + marker.length + placeholder.length },
    };
  }
  return {
    changes: [
      { from, to: from, insert: marker },
      { from: to, to, insert: marker },
    ],
    selection: { anchor: from + marker.length, head: to + marker.length },
  };
}
function linkNode(state: EditorState, from: number, to: number) {
  let node = syntaxTree(state).resolveInner(from, 1);
  while (node && node.name !== "Link") node = node.parent!;
  return node && node.from <= from && node.to >= to ? node : null;
}
/** Ctrl/Cmd+点击命中的链接目标；裸地址与自动链接的可见文本就是地址。 */
function linkTargetAt(state: EditorState, pos: number): string | null {
  let node = syntaxTree(state).resolveInner(pos, 1);
  while (node && !["Link", "Autolink", "URL"].includes(node.name)) node = node.parent!;
  if (!node) return null;
  const target = node.name === "Link" ? node.getChild("URL") : node;
  if (!target) return null;
  const href = state.doc
    .sliceString(target.from, target.to)
    .trim()
    .replace(/^<|>$/g, "");
  return href || null;
}
function toggleLink(state: EditorState) {
  const { from, to } = state.selection.main;
  const node = linkNode(state, from, to);
  if (node) {
    const changes: { from: number; to: number; insert: string }[] = [];
    for (let child = node.firstChild; child; child = child.nextSibling)
      if (["LinkMark", "URL", "LinkTitle"].includes(child.name)) changes.push({ from: child.from, to: child.to, insert: "" });
    if (!changes.length) return null;
    const changeSet = state.changes(changes);
    return { changes, selection: state.selection.map(changeSet, 1) };
  }
  const label = t("链接文本"), url = t("链接地址");
  if (from === to) {
    const insert = `[${label}](${url})`;
    return { changes: { from, to, insert }, selection: { anchor: from + 1, head: from + 1 + label.length } };
  }
  return {
    changes: [
      { from, to: from, insert: "[" },
      { from: to, to, insert: `](${url})` },
    ],
    selection: { anchor: from + 1, head: to + 1 },
  };
}
function toggleLinePrefix(state: EditorState, prefix: string, pattern: RegExp, alternates: RegExp[] = []) {
  const { from, to } = state.selection.main;
  const start = state.doc.lineAt(from).number;
  const end = state.doc.lineAt(to).number;
  const changes: { from: number; to?: number; insert: string }[] = [];
  for (let number = start; number <= end; number++) {
    const line = state.doc.line(number);
    const indent = /^[ \t]*/.exec(line.text)![0];
    const rest = line.text.slice(indent.length);
    const match = pattern.exec(rest);
    if (match) changes.push({ from: line.from + indent.length, to: line.from + indent.length + match[0].length, insert: "" });
    else {
      const alternate = alternates.map((alternatePattern) => alternatePattern.exec(rest)).find(Boolean);
      changes.push(
        alternate
          ? { from: line.from + indent.length, to: line.from + indent.length + alternate[0].length, insert: prefix }
          : { from: line.from + indent.length, insert: prefix },
      );
    }
  }
  const changeSet = state.changes(changes);
  return { changes, selection: state.selection.map(changeSet, 1) };
}
function codeNode(state: EditorState, from: number, to: number) {
  let node = syntaxTree(state).resolveInner(from, 1);
  while (node && !["FencedCode", "CodeBlock"].includes(node.name)) node = node.parent!;
  return node && node.from <= from && node.to >= to ? node : null;
}
function toggleCodeBlock(state: EditorState) {
  const { from, to } = state.selection.main;
  const doc = state.doc;
  const node = codeNode(state, from, to);
  if (node?.name === "FencedCode") {
    const openEnd = doc.lineAt(node.from).to;
    const closeStart = doc.lineAt(Math.max(node.from, node.to - 1)).from;
    const changes: { from: number; to: number; insert: string }[] = [{ from: closeStart, to: node.to, insert: "" }];
    if (openEnd < closeStart) changes.unshift({ from: node.from, to: openEnd + 1, insert: "" });
    const changeSet = state.changes(changes);
    return { changes, selection: state.selection.map(changeSet, 1) };
  }
  const start = doc.lineAt(from).from, end = doc.lineAt(to).to;
  if (from === to) {
    const before = from === 0 || doc.sliceString(from - 1, from) === "\n" ? "" : "\n";
    const after = from === doc.length || doc.sliceString(from, from + 1) === "\n" ? "" : "\n";
    const insert = `${before}\`\`\`\n${t("代码")}\n\`\`\`${after}`;
    return { changes: { from, to, insert }, selection: { anchor: from + before.length + 4, head: from + before.length + 4 + t("代码").length } };
  }
  const changes = [
    { from: start, to: start, insert: "```\n" },
    { from: end, to: end, insert: "\n```" },
  ];
  const changeSet = state.changes(changes);
  return { changes, selection: state.selection.map(changeSet, 1) };
}
function toggleHeading(state: EditorState, level: number) {
  const { from, to } = state.selection.main;
  const doc = state.doc;
  const start = doc.lineAt(from).number;
  const end = doc.lineAt(to).number;
  const prefix = `${"#".repeat(level)} `;
  const headingPattern = /^(#{1,6})\s+/;
  // 选区内每一行都已是同一级标题时再点一次取消；否则统一改成目标级别。
  let sameLevel = true;
  for (let number = start; number <= end; number++) {
    const indent = /^[ \t]*/.exec(doc.line(number).text)![0];
    const match = headingPattern.exec(doc.line(number).text.slice(indent.length));
    if (!match || match[1].length !== level) sameLevel = false;
  }
  const changes: { from: number; to?: number; insert: string }[] = [];
  for (let number = start; number <= end; number++) {
    const line = doc.line(number);
    const indent = /^[ \t]*/.exec(line.text)![0];
    const match = headingPattern.exec(line.text.slice(indent.length));
    if (sameLevel && match)
      changes.push({ from: line.from + indent.length, to: line.from + indent.length + match[0].length, insert: "" });
    else if (match)
      changes.push({ from: line.from + indent.length, to: line.from + indent.length + match[0].length, insert: prefix });
    else changes.push({ from: line.from + indent.length, insert: prefix });
  }
  const changeSet = state.changes(changes);
  return { changes, selection: state.selection.map(changeSet, 1) };
}

/** 把选区包成围栏代码块；没有选区时插入占位正文。 */
function fenceBlock(state: EditorState, language: string, placeholder: string) {
  const { from, to } = state.selection.main;
  const doc = state.doc;
  const body = doc.sliceString(from, to) || placeholder;
  const before = from === 0 || doc.sliceString(from - 1, from) === "\n" ? "" : "\n";
  const after = to === doc.length || doc.sliceString(to, to + 1) === "\n" ? "" : "\n";
  const open = `\`\`\`${language}\n`;
  const insert = `${before}${open}${body}\n\`\`\`${after}`;
  const bodyStart = from + before.length + open.length;
  return { changes: { from, to, insert }, selection: { anchor: bodyStart, head: bodyStart + body.length } };
}

function insertFootnote(state: EditorState) {
  const doc = state.doc;
  const used = new Set([...doc.toString().matchAll(/\[\^(\d+)\]/g)].map((match) => Number(match[1])));
  let number = 1;
  while (used.has(number)) number++;
  const label = `[^${number}]`;
  const definition = `\n\n${label}: ${t("脚注内容")}`;
  const { from, to } = state.selection.main;
  if (from === doc.length && to === doc.length) {
    const insert = label + definition;
    return { changes: { from, to, insert }, selection: { anchor: from + label.length } };
  }
  return {
    changes: [
      { from, to, insert: label },
      { from: doc.length, to: doc.length, insert: definition },
    ],
    selection: { anchor: from + label.length },
  };
}

function formatChange(state: EditorState, name: string) {
  switch (name) {
    case "bold": return toggleInline(state, "**", t("加粗文本"));
    case "italic": return toggleInline(state, "*", t("斜体文本"));
    case "strikethrough": return toggleInline(state, "~~", t("删除文本"));
    case "ins": return toggleInline(state, "++", t("下划线文本"));
    case "mark": return toggleInline(state, "==", t("高亮文本"));
    case "sup": return toggleInline(state, "^^", t("上标文本"));
    case "sub": return toggleInline(state, "~", t("下标文本"));
    case "code": return toggleInline(state, "`", t("代码"));
    case "mathInline": return toggleInline(state, "$", t("公式"));
    case "heading": return toggleHeading(state, 2);
    case "heading1": return toggleHeading(state, 1);
    case "heading2": return toggleHeading(state, 2);
    case "heading3": return toggleHeading(state, 3);
    case "heading4": return toggleHeading(state, 4);
    case "heading5": return toggleHeading(state, 5);
    case "heading6": return toggleHeading(state, 6);
    case "bullet": return toggleLinePrefix(state, "- ", /^(?![-+*]\s+\[[ xX]\]\s+)[-+*]\s+/, [/^[-+*]\s+\[[ xX]\]\s+/, /^\d+[.)]\s+/]);
    case "numbered": return toggleLinePrefix(state, "1. ", /^\d+[.)]\s+/, [/^[-+*]\s+\[[ xX]\]\s+/, /^[-+*]\s+/]);
    case "task": return toggleLinePrefix(state, "- [ ] ", /^[-+*]\s+\[[ xX]\]\s+/, [/^[-+*]\s+/, /^\d+[.)]\s+/]);
    case "quote": return toggleLinePrefix(state, "> ", /^>\s?/);
    case "link": return toggleLink(state);
    case "image": {
      const { from, to } = state.selection.main;
      const alt = state.sliceDoc(from, to) || t("图片描述");
      const insert = `![${alt}](${t("图片路径")})`;
      return { changes: { from, to, insert }, selection: { anchor: from + 2, head: from + 2 + alt.length } };
    }
    case "wikiLink": {
      const { from, to } = state.selection.main;
      const label = state.sliceDoc(from, to) || t("笔记名称");
      const insert = `[[${label}]]`;
      return { changes: { from, to, insert }, selection: { anchor: from + 2, head: from + 2 + label.length } };
    }
    case "footnote": return insertFootnote(state);
    case "abbr": {
      const { from, to } = state.selection.main;
      const insert = `\n*[${t("缩写")}]: ${t("全称")}\n`;
      return { changes: { from, to, insert }, selection: { anchor: from + insert.length } };
    }
    case "deflist": {
      const { from, to } = state.selection.main;
      const insert = `\n${t("术语")}\n: ${t("定义")}\n`;
      return { changes: { from, to, insert }, selection: { anchor: from + insert.length } };
    }
    case "codeBlock": return toggleCodeBlock(state);
    case "mermaid": return fenceBlock(state, "mermaid", "graph TD\n  A --> B");
    case "abc": return fenceBlock(state, "abc", "X:1\nT:示例\nK:C\nC D E F|");
    case "fountain": return fenceBlock(state, "fountain", "Title: 示例\n\nINT. 房间 - 白天\n\n角色\n台词。");
    case "mathBlock": {
      const { from, to } = state.selection.main;
      const doc = state.doc;
      const body = doc.sliceString(from, to) || t("公式");
      const before = from === 0 || doc.sliceString(from - 1, from) === "\n" ? "" : "\n";
      const after = to === doc.length || doc.sliceString(to, to + 1) === "\n" ? "" : "\n";
      const insert = `${before}$$\n${body}\n$$${after}`;
      const bodyStart = from + before.length + 3;
      return { changes: { from, to, insert }, selection: { anchor: bodyStart, head: bodyStart + body.length } };
    }
    case "tocMarker": {
      const { from, to } = state.selection.main;
      return { changes: { from, to, insert: "[toc]" }, selection: { anchor: from + 5, head: from + 5 } };
    }
    case "frontmatter": {
      if (/^---\r?\n/.test(state.doc.toString())) return null;
      const insert = "---\ntitle: \n---\n\n";
      return { changes: { from: 0, to: 0, insert }, selection: { anchor: insert.length } };
    }
    case "rule": {
      const { from, to } = state.selection.main, insert = "\n---\n";
      return { changes: { from, to, insert }, selection: { anchor: from + insert.length, head: from + insert.length } };
    }
    case "table": {
      const { from, to } = state.selection.main, insert = "\n| A | B |\n| --- | --- |\n|  |  |\n";
      return { changes: { from, to, insert }, selection: { anchor: from + insert.length, head: from + insert.length } };
    }
    default: return null;
  }
}

export const editorActions = {
  capture(workspace:string) {
    const session=useApp.getState().sessions[workspace];
    if(!session?.file||!session.documents[session.file]||session.mutating)return undefined;
    const path=session.file,id=key(workspace,path);
    const state=currentState(workspace,path);
    if(!state)return undefined;
    const range=state.selection.main;
    const token=crypto.randomUUID();
    const transaction=state.update({effects:bookmarkEffect.of({id:token,from:range.from,to:range.to})});
    const view=views.get(id);if(view)view.dispatch(transaction);else states.set(id,transaction.state);
    return {workspace,path,token};
  },
  insertCaptured(target:{workspace:string;path:string;token:string},text:string) {
    const {workspace,path,token}=target,id=key(workspace,path);
    const state=views.get(id)?.state??states.get(id),range=state?.field(bookmarks).get(token);
    const session=useApp.getState().sessions[workspace];
    if(!range||!session?.documents[path]||session.mutating||state!.doc.toString()!==session.documents[path].text)return false;
    if(!this.change(workspace,path,range.from,range.to,text))return false;
    this.discardCapture(target);
    return true;
  },
  discardCapture(target:{workspace:string;path:string;token:string}) {
    const {workspace,path,token}=target,id=key(workspace,path);
    const view=views.get(id),current=view?.state??states.get(id);
    if(current){const transaction=current.update({effects:bookmarkEffect.of({id:token})});if(view)view.dispatch(transaction);else states.set(id,transaction.state);}
  },
  change(workspace: string, path: string, from: number, to: number, insert: string) {
    const current = useApp.getState(); const session = current.sessions[workspace];
    const buffer = session?.documents[path]; if (!buffer || session.mutating) return false;
    const id = key(workspace, path); const view = views.get(id);
    let state = view?.state ?? states.get(id);
    if (!state || state.doc.toString() !== buffer.text) state = createEditorState(workspace, buffer, current.settings);
    from = Math.min(from, state.doc.length); to = Math.min(to, state.doc.length);
    const transaction = state.update({ changes: { from, to, insert }, selection: { anchor: from + insert.length }, userEvent: "input" });
    if (view) view.dispatch(transaction);
    else { states.set(id, transaction.state); current.edit(workspace, path, transaction.state.doc.toString()); }
    return true;
  },
  replaceDocument(workspace: string, path: string, text: string) {
    const buffer = useApp.getState().sessions[workspace]?.documents[path];
    if (!buffer || buffer.text===text) return;
    let from=0;while(from<buffer.text.length&&from<text.length&&buffer.text[from]===text[from])from++;
    let oldEnd=buffer.text.length,newEnd=text.length;while(oldEnd>from&&newEnd>from&&buffer.text[oldEnd-1]===text[newEnd-1]){oldEnd--;newEnd--;}
    this.change(workspace,path,from,oldEnd,text.slice(from,newEnd));
  },
  command(workspace: string, name: string) {
    const session = useApp.getState().sessions[workspace];
    const view = session && views.get(key(workspace, session.file));
    if (!view || view.state.readOnly) return;
    const actions: Record<string, (view: EditorView) => boolean> = { moveLineUp, moveLineDown, copyLineUp, copyLineDown, deleteLine, toggleComment, selectAll, selectLine, indentSelection, indentMore, indentLess };
    if(name.startsWith("table"))view.dispatch({changes:editTable(view.state.doc.toString(),view.state.selection.main.from,name as TableAction),userEvent:"input"});
    else if (name === "sortLines" || name === "sortLinesReverse") view.dispatch({ changes: sortSelectedLines(view.state.doc.toString(), view.state.selection.main.from, view.state.selection.main.to, name === "sortLinesReverse") });
    else actions[name]?.(view);
    view.focus();
  },
  format(workspace: string, name: string) {
    const session = useApp.getState().sessions[workspace];
    if (!session?.file || session.mutating || workspaceMode(useApp.getState().settings, workspace) === "preview") return;
    const state = currentState(workspace, session.file);
    if (!state || state.readOnly) return;
    const result = formatChange(state, name);
    if (!result) return;
    applyTransaction(workspace, session.file, state.update({ ...result, userEvent: "input" }));
    views.get(key(workspace, session.file))?.focus();
  },
  insert(
    workspace: string,
    text: string,
    before = "",
    after = "",
    replace = false,
  ) {
    const session = useApp.getState().sessions[workspace];
    if (!session?.file) return;
    if (session.mutating) return;
    const id = key(workspace, session.file);
    const view = views.get(id);
    let state = view?.state ?? states.get(id);
    if (!state) {
      const buffer = session.documents[session.file];
      if (!buffer) return;
      state = createEditorState(workspace, buffer, useApp.getState().settings);
    }
    const selected = state.sliceDoc(
      state.selection.main.from,
      state.selection.main.to,
    );
    const insert =
      before +
      (replace || (!before && !after) ? text : selected || text) +
      after;
    const transaction = state.update({
      changes: {
        from: state.selection.main.from,
        to: state.selection.main.to,
        insert,
      },
      selection: { anchor: state.selection.main.from + insert.length },
      userEvent: "input",
    });
    if (view) {
      view.dispatch(transaction);
      view.focus();
    } else {
      states.set(id, transaction.state);
      useApp
        .getState()
        .edit(workspace, session.file, transaction.state.doc.toString());
    }
  },
  undo(workspace: string) {
    historyAction(workspace, undo);
  },
  redo(workspace: string) {
    historyAction(workspace, redo);
  },
  find(workspace: string) {
    const session = useApp.getState().sessions[workspace];
    const view = session && views.get(key(workspace, session.file));
    if (view) openSearchPanel(view);
  },
  select(workspace: string): string {
    const session = useApp.getState().sessions[workspace];
    const state =
      session &&
      (views.get(key(workspace, session.file))?.state ??
        states.get(key(workspace, session.file)));
    return (
      state?.sliceDoc(state.selection.main.from, state.selection.main.to) ?? ""
    );
  },
  readOnly(workspace: string): boolean {
    const session = useApp.getState().sessions[workspace];
    if (!session?.file) return false;
    const state = views.get(key(workspace, session.file))?.state ?? states.get(key(workspace, session.file));
    return !!state?.readOnly;
  },
  copy(workspace: string) {
    const text = this.select(workspace);
    if (!text) return false;
    void navigator.clipboard
      .writeText(text)
      .then(() => useApp.getState().setNotice(t("已复制所选内容")))
      .catch((error) => useApp.getState().setNotice(displayError(error)));
    return true;
  },
  cut(workspace: string) {
    const session = useApp.getState().sessions[workspace];
    const path = session?.file;
    const state = path && (views.get(key(workspace, path))?.state ?? states.get(key(workspace, path)));
    if (!path || !state || state.readOnly || state.selection.main.empty) return false;
    const { from, to } = state.selection.main;
    const text = state.sliceDoc(from, to);
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        this.change(workspace, path, from, to, "");
        useApp.getState().setNotice(t("已剪切所选内容"));
      })
      .catch((error) => useApp.getState().setNotice(displayError(error)));
    return true;
  },
  focus(workspace: string) {
    const session = useApp.getState().sessions[workspace];
    if (session) views.get(key(workspace, session.file))?.focus();
  },
  addExtension(workspace: string, pluginId: string, extension: Extension) {
    const registered = pluginExtensions.get(workspace) ?? new Map();
    registered.set(pluginId, extension);
    pluginExtensions.set(workspace, registered);
    for (const [id, view] of views)
      if (id.startsWith(`${workspace}:`))
        view.dispatch({
          effects: extensionConfiguration.reconfigure(extensionsFor(workspace)),
        });
    return () => {
      registered.delete(pluginId);
      for (const [id, view] of views)
        if (id.startsWith(`${workspace}:`))
          view.dispatch({
            effects: extensionConfiguration.reconfigure(
              extensionsFor(workspace),
            ),
          });
    };
  },
  clear(workspace: string) {
    for (const id of states.keys())
      if (id.startsWith(`${workspace}:`)) states.delete(id);
    pluginExtensions.delete(workspace);
  },
  trim(workspace: string, keepPath: string) {
    const documents = useApp.getState().sessions[workspace]?.documents ?? {};
    for (const id of states.keys()) {
      if (!id.startsWith(`${workspace}:`)) continue;
      const path = id.slice(workspace.length + 1);
      // 保留当前文档与未保存文档的撤销历史，其余暖态文档按需从缓冲重建。
      if (path !== keepPath && !documents[path]?.dirty) states.delete(id);
    }
  },
  prune(workspace: string) {
    const documents = useApp.getState().sessions[workspace]?.documents ?? {};
    for (const id of states.keys()) if (id.startsWith(`${workspace}:`) && !(id.slice(workspace.length + 1) in documents) && !views.has(id)) states.delete(id);
  },
};

export default function Editor({
  workspace,
  buffer,
  settings,
  readOnly = false,
}: {
  workspace: string;
  buffer: Buffer;
  settings: Settings;
  readOnly?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>();
  const viewMode = workspaceMode(settings, workspace);
  useEffect(() => {
    if (!container.current) return;
    const id = key(workspace, buffer.path);
    let state = states.get(id);
    if (!state || state.doc.toString() !== buffer.text)
      state = createEditorState(workspace, buffer, settings, readOnly);
    const view = new EditorView({ state, parent: container.current });
    views.set(id, view);
    viewRef.current = view;
    view.dispatch({
      effects: extensionConfiguration.reconfigure(extensionsFor(workspace)),
    });
    return () => {
      states.set(id, view.state);
      views.delete(id);
      view.destroy();
      viewRef.current = undefined;
      editorActions.prune(workspace);
    };
    // Buffer content is synchronized separately; recreating on each keystroke destroys undo history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace, buffer.path]);
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: [configuration.reconfigure([
        theme(settings),
        language(settings.locale),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]), liveConfiguration.reconfigure(livePreview(liveOptions(workspace, buffer.path, settings, readOnly)))],
    });
  }, [settings, readOnly]);
  useEffect(() => {
    const view = viewRef.current;
    if (view && view.state.doc.toString() !== buffer.text)
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: buffer.text },
      });
  }, [buffer.text]);
  useEffect(() => {
    const view = viewRef.current;
    const preview = container.current
      ?.closest(".editing-panes")
      ?.querySelector<HTMLElement>(".preview-pane .markdown-preview");
    if (viewMode !== "split" || !view || !preview) return;
    return attachScrollSync(view, preview);
  }, [viewMode, workspace, buffer.path]);
  return (
    <div className="editor-host" ref={container} aria-label={t("Markdown 编辑器")} />
  );
}
