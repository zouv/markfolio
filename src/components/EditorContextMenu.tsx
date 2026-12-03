import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  ArrowUpAZ,
  Bold,
  BookMarked,
  BookOpen,
  Brackets,
  Braces,
  CalendarClock,
  Clapperboard,
  ClipboardPaste,
  ClipboardType,
  Code2,
  Copy,
  CopyPlus,
  FileSearch,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Highlighter,
  Image,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link,
  Link2,
  List,
  ListOrdered,
  ListTree,
  MessageSquare,
  Minus,
  Music,
  Paperclip,
  Quote,
  Radical,
  Redo2,
  Scissors,
  Search,
  Sigma,
  SquareCheck,
  Strikethrough,
  Subscript,
  Superscript,
  Table,
  Table2,
  TextSelect,
  Trash2,
  Type,
  Underline,
  Undo2,
  Workflow,
} from "lucide-react";
import { t } from "../i18n";
import { editorActions } from "../Editor";

type MenuItem = {
  id: string;
  label: string;
  icon: ReactNode;
  shortcut?: string;
  disabled?: boolean;
  action(): void;
};
type MenuGroup = { title: string; items: MenuItem[] };

/** 编辑区右键菜单：剪贴板、行操作与所有受支持的 Markdown 语法。 */
export default function EditorContextMenu({
  workspace,
  x,
  y,
  close,
  run,
}: {
  workspace: string;
  x: number;
  y: number;
  close(): void;
  run(id: string): void;
}) {
  const mutating = editorActions.readOnly(workspace);
  const hasSelection = !!editorActions.select(workspace);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const rect = menuRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition({
      left: Math.max(8, Math.min(x, window.innerWidth - rect.width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - rect.height - 8)),
    });
  }, [x, y]);

  useEffect(() => {
    const closeOnPointer = (event: PointerEvent) => {
      if (!(event.target as Element).closest(".editor-context-menu")) close();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
    };
    window.addEventListener("pointerdown", closeOnPointer, true);
    window.addEventListener("keydown", closeOnEscape, true);
    return () => {
      window.removeEventListener("pointerdown", closeOnPointer, true);
      window.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [close]);

  const format = (name: string) => {
    close();
    editorActions.format(workspace, name);
  };
  const command = (id: string) => {
    close();
    run(id);
  };
  const formatItem = (icon: ReactNode, label: string, name: string, shortcut?: string): MenuItem => ({
    id: `format.${name}`,
    icon,
    label,
    shortcut,
    disabled: mutating,
    action: () => format(name),
  });
  const commandItem = (icon: ReactNode, label: string, id: string, shortcut?: string, disabled = false): MenuItem => ({
    id,
    icon,
    label,
    shortcut,
    disabled,
    action: () => command(id),
  });

  const groups: MenuGroup[] = [
    {
      title: t("编辑"),
      items: [
        commandItem(<Undo2 size={14} />, t("撤销"), "edit.undo", "Ctrl+Z"),
        commandItem(<Redo2 size={14} />, t("重做"), "edit.redo", "Ctrl+Shift+Z"),
        {
          id: "edit.cut",
          icon: <Scissors size={14} />,
          label: t("剪切"),
          shortcut: "Ctrl+X",
          disabled: !hasSelection || mutating,
          action: () => { close(); editorActions.cut(workspace); },
        },
        {
          id: "edit.copy",
          icon: <Copy size={14} />,
          label: t("复制内容"),
          shortcut: "Ctrl+C",
          disabled: !hasSelection,
          action: () => { close(); editorActions.copy(workspace); },
        },
        commandItem(<ClipboardPaste size={14} />, t("粘贴"), "edit.pastePlain", "Ctrl+V"),
        commandItem(<ClipboardType size={14} />, t("粘贴并转换为 Markdown"), "edit.pasteMarkdown"),
        commandItem(<TextSelect size={14} />, t("全选"), "edit.selectAll", "Ctrl+A"),
        commandItem(<Search size={14} />, t("查找 / 替换"), "edit.find", "Ctrl+F"),
      ],
    },
    {
      title: t("行内格式"),
      items: [
        formatItem(<Bold size={14} />, t("加粗"), "bold", "Ctrl+B"),
        formatItem(<Italic size={14} />, t("斜体"), "italic", "Ctrl+I"),
        formatItem(<Strikethrough size={14} />, t("删除线"), "strikethrough"),
        formatItem(<Underline size={14} />, t("下划线"), "ins"),
        formatItem(<Highlighter size={14} />, t("高亮"), "mark"),
        formatItem(<Superscript size={14} />, t("上标"), "sup"),
        formatItem(<Subscript size={14} />, t("下标"), "sub"),
        formatItem(<Code2 size={14} />, t("行内代码"), "code"),
        formatItem(<Link size={14} />, t("链接"), "link"),
        formatItem(<Image size={14} />, t("图片"), "image"),
        formatItem(<Link2 size={14} />, t("Wiki 链接"), "wikiLink"),
        formatItem(<BookMarked size={14} />, t("脚注"), "footnote"),
        formatItem(<Type size={14} />, t("缩写"), "abbr"),
      ],
    },
    {
      title: t("块格式"),
      items: [
        formatItem(<Heading1 size={14} />, t("标题 1"), "heading1"),
        formatItem(<Heading2 size={14} />, t("标题 2"), "heading2"),
        formatItem(<Heading3 size={14} />, t("标题 3"), "heading3"),
        formatItem(<Heading4 size={14} />, t("标题 4"), "heading4"),
        formatItem(<Heading5 size={14} />, t("标题 5"), "heading5"),
        formatItem(<Heading6 size={14} />, t("标题 6"), "heading6"),
        formatItem(<Quote size={14} />, t("引用"), "quote"),
        formatItem(<List size={14} />, t("无序列表"), "bullet"),
        formatItem(<ListOrdered size={14} />, t("有序列表"), "numbered"),
        formatItem(<SquareCheck size={14} />, t("待办"), "task"),
        formatItem(<Braces size={14} />, t("代码块"), "codeBlock"),
        formatItem(<Radical size={14} />, t("行内数学公式"), "mathInline"),
        formatItem(<Sigma size={14} />, t("块级数学公式"), "mathBlock"),
        formatItem(<Workflow size={14} />, t("Mermaid 图表"), "mermaid"),
        formatItem(<Music size={14} />, t("ABC 乐谱"), "abc"),
        formatItem(<Clapperboard size={14} />, t("Fountain 剧本"), "fountain"),
        formatItem(<Table size={14} />, t("表格"), "table"),
        formatItem(<Minus size={14} />, t("分隔线"), "rule"),
        formatItem(<BookOpen size={14} />, t("定义列表"), "deflist"),
        formatItem(<ListTree size={14} />, t("自动目录 [toc]"), "tocMarker"),
        commandItem(<FileText size={14} />, t("插入目录"), "format.toc"),
        formatItem(<Brackets size={14} />, t("Front Matter"), "frontmatter"),
      ],
    },
    {
      title: t("行与表格"),
      items: [
        commandItem(<ArrowUp size={14} />, t("上移行"), "edit.moveLineUp", "Alt+Up"),
        commandItem(<ArrowDown size={14} />, t("下移行"), "edit.moveLineDown", "Alt+Down"),
        commandItem(<CopyPlus size={14} />, t("向下复制行"), "edit.copyLineDown"),
        commandItem(<Trash2 size={14} />, t("删除行"), "edit.deleteLine"),
        commandItem(<IndentIncrease size={14} />, t("增加缩进"), "edit.indentMore", "Ctrl+]"),
        commandItem(<IndentDecrease size={14} />, t("减少缩进"), "edit.indentLess", "Ctrl+["),
        commandItem(<ArrowUpAZ size={14} />, t("升序排列"), "edit.sortLines"),
        commandItem(<ArrowDownAZ size={14} />, t("降序排列"), "edit.sortLinesReverse"),
        commandItem(<MessageSquare size={14} />, t("切换注释"), "edit.toggleComment", "Ctrl+/"),
        commandItem(<TextSelect size={14} />, t("选择当前行"), "edit.selectLine"),
        commandItem(<Table2 size={14} />, t("添加表格行"), "edit.tableAddRow"),
        commandItem(<Table2 size={14} />, t("删除表格行"), "edit.tableDeleteRow"),
        commandItem(<Table2 size={14} />, t("添加表格列"), "edit.tableAddColumn"),
        commandItem(<Table2 size={14} />, t("删除表格列"), "edit.tableDeleteColumn"),
      ],
    },
    {
      title: t("插入"),
      items: [
        commandItem(<CalendarClock size={14} />, t("插入日期和时间"), "edit.dateTime"),
        commandItem(<Paperclip size={14} />, t("附件"), "file.attach"),
        commandItem(<FileSearch size={14} />, t("选择笔记链接"), "file.chooseLink", "Ctrl+Alt+L"),
      ],
    },
  ];

  return (
    <div
      ref={menuRef}
      className="context-menu editor-context-menu"
      style={{ left: position.left, top: position.top }}
      role="menu"
      aria-label={t("编辑器菜单")}
    >
      {groups.map((group, groupIndex) => (
        <div className="context-menu-group" key={group.title}>
          {groupIndex > 0 && <div className="app-menu-separator" role="separator" />}
          <div className="context-menu-label" role="presentation">{group.title}</div>
          {group.items.map((item) => (
            <button
              key={item.id}
              role="menuitem"
              aria-label={item.label}
              disabled={item.disabled}
              title={item.label}
              onClick={item.action}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.shortcut && <span className="context-menu-shortcut">{item.shortcut}</span>}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
