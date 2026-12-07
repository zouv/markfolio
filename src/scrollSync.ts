import type { EditorView } from "@codemirror/view";

type Anchor = { line: number; top: number };

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function maxScrollTop(container: HTMLElement) {
  return Math.max(0, container.scrollHeight - container.clientHeight);
}

/**
 * 预览区每个块级元素的源码行号锚点（data-line 由 markdown.ts 写入）。
 * 列表、表格等嵌套块会产生重复行号，只保留文档顺序中第一次出现的位置。
 */
function previewAnchors(preview: HTMLElement): Anchor[] {
  const contentTop = preview.getBoundingClientRect().top - preview.scrollTop;
  const anchors: Anchor[] = [];
  let previousLine = -1;
  for (const element of preview.querySelectorAll<HTMLElement>("[data-line]")) {
    const line = Number(element.dataset.line);
    if (!Number.isInteger(line) || line <= previousLine) continue;
    anchors.push({ line, top: element.getBoundingClientRect().top - contentTop });
    previousLine = line;
  }
  return anchors;
}

/** 把源码行号（可带小数，表示行内位置）换算成预览区滚动距离。 */
function topForLine(anchors: Anchor[], line: number, lines: number, maxTop: number) {
  if (!anchors.length) return maxTop * (line / Math.max(1, lines - 1));
  const first = anchors[0];
  if (line <= first.line)
    return first.line > 0 ? first.top * (line / first.line) : 0;
  for (let index = 1; index < anchors.length; index++) {
    const next = anchors[index];
    if (line <= next.line) {
      const previous = anchors[index - 1];
      const span = next.line - previous.line;
      return previous.top + (next.top - previous.top) * (span > 0 ? (line - previous.line) / span : 0);
    }
  }
  const last = anchors[anchors.length - 1];
  const lastLine = Math.max(last.line, lines - 1);
  const span = maxTop - last.top;
  return span > 0 && lastLine > last.line
    ? last.top + span * ((line - last.line) / (lastLine - last.line))
    : last.top;
}

/** 把预览区滚动距离换算成源码行号（可带小数）。 */
function lineForTop(anchors: Anchor[], top: number, lines: number, maxTop: number) {
  if (!anchors.length) return (lines - 1) * (maxTop > 0 ? top / maxTop : 0);
  const first = anchors[0];
  if (top <= first.top)
    return first.top > 0 ? first.line * (top / first.top) : 0;
  for (let index = 1; index < anchors.length; index++) {
    const next = anchors[index];
    if (top <= next.top) {
      const previous = anchors[index - 1];
      const span = next.top - previous.top;
      return previous.line + (next.line - previous.line) * (span > 0 ? (top - previous.top) / span : 0);
    }
  }
  const last = anchors[anchors.length - 1];
  const lastLine = Math.max(last.line, lines - 1);
  const span = maxTop - last.top;
  return span > 0 && lastLine > last.line
    ? last.line + (lastLine - last.line) * ((top - last.top) / span)
    : last.line;
}

function editorLine(view: EditorView, scrollTop: number) {
  const block = view.lineBlockAtHeight(scrollTop);
  const line = view.state.doc.lineAt(block.from).number - 1;
  const height = Math.max(1, block.bottom - block.top);
  return line + clamp((scrollTop - block.top) / height, 0, 1);
}

function editorTop(view: EditorView, line: number) {
  const lastLine = Math.max(0, view.state.doc.lines - 1);
  const target = clamp(line, 0, lastLine);
  const whole = Math.floor(target);
  const block = view.lineBlockAt(view.state.doc.line(whole + 1).from);
  return block.top + (target - whole) * (block.bottom - block.top);
}

/**
 * 编辑区与预览区双向滚动联动。
 * 以 Markdown 源码行号为锚点，两侧各自把「可见内容顶端」换算成源行再插值到另一侧，
 * 图片、表格、代码块高度不同也能对齐，不会像纯比例同步那样随文档长度漂移。
 */
export function attachScrollSync(view: EditorView, preview: HTMLElement) {
  const editor = view.scrollDOM;
  // 程序化滚动会回传一次 scroll 事件，用它来忽略自己造成的滚动，避免两个方向来回打架。
  let source: "editor" | "preview" | null = null;

  const syncFromEditor = () => {
    if (source === "editor") { source = null; return; }
    const maxTop = maxScrollTop(preview);
    const anchors = previewAnchors(preview);
    const top = clamp(
      topForLine(anchors, editorLine(view, editor.scrollTop), view.state.doc.lines, maxTop),
      0,
      maxTop,
    );
    if (Math.abs(preview.scrollTop - top) < 1) { source = null; return; }
    source = "preview";
    preview.scrollTop = top;
  };

  const syncFromPreview = () => {
    if (source === "preview") { source = null; return; }
    const maxTop = maxScrollTop(preview);
    const anchors = previewAnchors(preview);
    const line = lineForTop(anchors, preview.scrollTop, view.state.doc.lines, maxTop);
    const maxEditorTop = maxScrollTop(editor);
    const top = clamp(editorTop(view, line), 0, maxEditorTop);
    if (Math.abs(editor.scrollTop - top) < 1) { source = null; return; }
    source = "editor";
    editor.scrollTop = top;
  };

  editor.addEventListener("scroll", syncFromEditor, { passive: true });
  preview.addEventListener("scroll", syncFromPreview, { passive: true });
  return () => {
    editor.removeEventListener("scroll", syncFromEditor);
    preview.removeEventListener("scroll", syncFromPreview);
  };
}
