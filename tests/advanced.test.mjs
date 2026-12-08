import { test } from "node:test";
import assert from "node:assert/strict";
import { readMetadata, updateMetadata, metadataPatch, splitFrontMatter } from "../src/metadata.ts";
import { mergeWindowSettings } from "../src/settings.ts";
import { setLocale, t } from "../src/i18n.ts";
import { defaultSettings } from "../src/types.ts";
import { validateFields } from "../src/plugins/sdk.ts";
import { validateWhiteboard } from "../src/whiteboard.ts";
import { prepareMarkdown,createRenderer } from "../src/markdown.ts";
import { renderFountain } from "../src/fountain.ts";
import { imageRanges, mathRanges } from "../src/livePreview.ts";
import { nextEditorLayout, settingsDraftPatch, noteSortFor, noteSortPatch, workspaceMode, workspaceModePatch } from "../src/settings.ts";
import { editTable } from "../src/tableEditing.ts";
import { visibleNotes } from "../src/components/NoteManagement.tsx";
import { documentStatistics } from "../src/noteTools.ts";

test("editing one note property preserves unknown YAML types, comments and the Markdown body", () => {
  const text = "---\r\n# keep this comment\r\ntitle: 'Original'\r\ncustom: { nested: [1, 2] }\r\ndue: 2030-01-02\r\ntype: journal\r\n---\r\n# Body\r\n\r\n[reference](note.md)\r\n";
  const base = readMetadata(text);
  assert.equal(updateMetadata(text,metadataPatch(base,base)),text);
  const changed = updateMetadata(text,metadataPatch(base,{...base,tags:["work"]}));
  assert.match(changed,/# keep this comment/);
  assert.match(changed,/type: journal/);
  assert.match(changed,/custom:.*nested/);
  assert.match(changed,/due: 2030-01-02/);
  assert.ok(changed.endsWith("# Body\r\n\r\n[reference](note.md)\r\n"));
  assert.deepEqual(readMetadata(changed).tags,["work"]);
  assert.doesNotThrow(()=>readMetadata("---\nvalue: *missing\n---\nbody"));
  assert.throws(()=>updateMetadata("---\n[broken\n---\nbody",{title:"X"}));
});
test("settings from stale windows merge only changed values and preserve other workspaces and plugin fields", () => {
  const base = {...defaultSettings,plugins:{a:{p:{enabled:true,data:{left:1,right:1},permissions:["editor"]}}},sessions:{a:{file:"a.md",folder:"",expanded:[""]}},activeWorkspace:"a"};
  const current = {...base,theme:"dark",plugins:{a:{p:{...base.plugins.a.p,data:{left:2,right:1}}}},sessions:{a:{...base.sessions.a,file:"b.md"}}};
  const proposed = {...base,fontSize:18,plugins:{a:{p:{...base.plugins.a.p,data:{left:1,right:2}}}}};
  const merged = mergeWindowSettings(current,base,proposed);
  assert.equal(merged.theme,"dark");assert.equal(merged.fontSize,18);
  assert.equal(merged.sessions.a.file,"b.md");
  assert.deepEqual(merged.plugins.a.p.data,{left:2,right:2});
  assert.deepEqual(merged.plugins.a.p.permissions,["editor"]);
  const draft={...base,markdownExtensions:{...base.markdownExtensions,mark:false}};
  const latest={...current,markdownExtensions:{...current.markdownExtensions,abbr:false}};
  assert.equal(settingsDraftPatch(latest,base,draft).markdownExtensions.abbr,false);
  assert.equal(settingsDraftPatch(latest,base,draft).markdownExtensions.mark,false);
});
test("application translations interpolate whole messages and leave unknown user content intact", () => {
  setLocale("en");
  try {assert.equal(t("已选 {0} 项",2),"2 items selected");assert.equal(t("我的私人文档"),"我的私人文档");}
  finally {setLocale("zh-CN");}
});
test("plugin form and whiteboard input reject prototype keys, duplicates and invalid drawing data", () => {
  assert.throws(()=>validateFields([{key:"constructor",label:"X",type:"text"}]));
  assert.throws(()=>validateFields([{key:"x",label:"X",type:"text"},{key:"x",label:"Again",type:"text"}]));
  assert.throws(()=>validateWhiteboard({format:"markfolio-whiteboard",shapes:[{id:"x",type:"pen",color:"url(evil)",width:3,points:[[1,2]]}]}));
  assert.throws(()=>validateWhiteboard({format:"markfolio-whiteboard",shapes:[{id:"x",type:"pen",color:"#333333",width:3,points:[[NaN,2]]}]}));
  assert.equal(validateWhiteboard({format:"markfolio-whiteboard",shapes:[]}).length,0);
});
test("wiki preprocessing and editor widgets preserve front matter, inline code, indented code and long fences", () => {
  const source="---\ncustom: '[[metadata]]'\n---\n[[note]]\n`[[inline]]`\n\n    [[indented]]\n\n````\n[[fenced]]\n```\n![hidden](hidden.png)\n````\n\n$$\nx^2 + y^2\n$$\n\n![real](real.png)\n";
  const prepared=prepareMarkdown(source);
  assert.ok(prepared.includes("markfolio-wiki:note"));assert.ok(prepared.includes("`[[inline]]`"));assert.ok(prepared.includes("    [[indented]]"));assert.ok(prepared.includes("[[fenced]]"));assert.ok(!prepared.includes("[[metadata]]"));
  const math=mathRanges(source);assert.equal(math.length,1);assert.equal(math[0].source,"x^2 + y^2");
  const images=imageRanges(source);assert.equal(images.length,1);assert.equal(images[0].source,"real.png");assert.equal(images[0].alt,"real");
});

test("todo filtering and sort direction keep pinned and unfinished notes at the top",()=>{
  const note=(path,patch={})=>({path,title:path,modified:1,created:1,size:1,metadata:{...readMetadata(""),...patch}});
  const session={info:{id:"workspace"},catalog:[note("a.md"),note("b.md",{todo:true}),note("c.md",{todo:true,completed:true}),note("z.md",{pinned:true})],documents:{},view:"all",tag:"",folder:""};
  const settings={...defaultSettings,reverseSort:true,showCompletedTodos:false};
  assert.deepEqual(visibleNotes(session,settings).map(n=>n.path),["z.md","b.md","a.md"]);
  assert.equal(nextEditorLayout("split","editor-preview"),"editor");
  assert.equal(nextEditorLayout("editor","editor-preview"),"preview");
  assert.equal(nextEditorLayout("preview","editor-preview"),"editor");
  const stats=documentStatistics("---\ntitle: test\n---\n中文 Hello\n");assert.equal(stats.characters,9);assert.equal(stats.bytes,new TextEncoder().encode("---\ntitle: test\n---\n中文 Hello\n").length);
});
test("workspace editor layout falls back to the global default and saves per workspace",()=>{
  const settings={...defaultSettings,mode:"split",workspaceModes:{notes:"preview",work:"editor"}};
  assert.equal(workspaceMode(settings,"notes"),"preview");
  assert.equal(workspaceMode(settings,"other"),"split");
  assert.equal(workspaceMode(settings,""),"split");
  assert.deepEqual(workspaceModePatch(settings,"notes","editor"),{workspaceModes:{notes:"editor",work:"editor"}});
  assert.deepEqual(workspaceModePatch(settings,"","preview"),{mode:"preview"});
});
test("disabled Markdown extensions retain literal text and Fountain renders script structure",()=>{
  const source="==marked== ~sub~ ^sup^ ++insert++\n";
  const enabled=createRenderer().render(source),disabled=createRenderer(false,{extensions:{mark:false,sub:false,sup:false,ins:false}}).render(source);
  assert.match(enabled,/<mark>marked<\/mark>/);assert.doesNotMatch(disabled,/<(?:mark|sub|sup|ins)>/);assert.match(disabled,/==marked==/);
  const script=renderFountain("INT. LIBRARY - DAY\n\nALICE\nHello.\n\nCUT TO:\n");assert.match(script,/<h3>INT\. LIBRARY - DAY<\/h3>/);assert.match(script,/<h4>ALICE<\/h4>/);assert.match(script,/<p>Hello\.<\/p>/);
});

test("table row and column operations preserve surrounding source, escaped pipes and alignment",()=>{
  const source="# Before\n\n| A | B |\n| :--- | ---: |\n| a\\|b | `x\\|y` |\n\nAfter *unchanged*.\n";
  const apply=(text,position,action)=>{const change=editTable(text,position,action);return text.slice(0,change.from)+change.insert+text.slice(change.to);};
  const column=apply(source,source.indexOf("`x"),"tableAddColumn");
  assert.ok(column.startsWith("# Before\n\n"));assert.ok(column.endsWith("\n\nAfter *unchanged*.\n"));
  assert.match(column,/\| :--- \| ---: \| --- \|/);assert.ok(column.includes("a\\|b"));assert.ok(column.includes("`x\\|y`"));
  const deleted=apply(column,column.indexOf("`x"),"tableDeleteColumn");assert.ok(!deleted.includes("`x\\|y`"));assert.ok(deleted.includes("a\\|b"));
  const row=apply(source,source.indexOf("a\\|b"),"tableAddRow");assert.ok(row.includes("|  |  |\n\nAfter"));
  assert.throws(()=>editTable(source,source.indexOf("| A"),"tableDeleteRow"));
  const one="| A |\n| --- |\n| X |";assert.throws(()=>editTable(one,one.indexOf("X"),"tableDeleteColumn"));
  assert.throws(()=>editTable(source,1,"tableAddRow"));
});

test("folder sort choices stay separate by directory and workspace, including concurrent settings drafts",()=>{
  const base={...defaultSettings,perFolderSort:true};
  let next={...base,...noteSortPatch(base,"a","docs","folder",{sort:"modified",reverseSort:true})};
  next={...next,...noteSortPatch(next,"b","docs","folder",{sort:"size"})};
  next={...next,...noteSortPatch(next,"a","other","folder",{sort:"created"})};
  assert.deepEqual(noteSortFor(next,"a","docs"),{sort:"modified",reverseSort:true});
  assert.equal(noteSortFor(next,"b","docs").sort,"size");assert.equal(noteSortFor(next,"a","other").sort,"created");
  assert.equal(noteSortFor(next,"a","docs","all").sort,base.sort);
  const draft={...base,...noteSortPatch(base,"c","notes","folder",{sort:"manual"})};
  const merged={...next,...settingsDraftPatch(next,base,draft)};
  assert.equal(noteSortFor(merged,"a","docs").sort,"modified");assert.equal(noteSortFor(merged,"c","notes").sort,"manual");
  const global=noteSortPatch({...merged,perFolderSort:false},"a","docs","folder",{reverseSort:true});assert.deepEqual(global,{reverseSort:true});
});

test("CommonMark 标准结构渲染完整，front matter 只识别合法 YAML 映射", () => {
  assert.equal(splitFrontMatter("---\n普通文字\n---\n").header, "");
  assert.equal(splitFrontMatter("---\n- a\n- b\n---\n").header, "");
  assert.match(splitFrontMatter("---\ntitle: x\n---\n# 正文\n").header, /title: x/);

  const source = `标题
===

副标题
---

---

> 引用
>
> > 嵌套

    indented code

3. 第三项
4. 第四项

- [ ] 待办
- [x] 完成

| A | B |
| :- | -: |
| 1 | 2 |

~~删除~~ **加粗** *斜体* \`code\`

[链接][ref] 与 ![图片][img]

[ref]: https://example.com "t"
[img]: https://example.com/a.png

<https://example.com> <user@example.com>

<span class="x">HTML</span> &amp; &copy;

行尾${"  "}
换行

脚注[^1]

[^1]: 注释
`;
  const html = createRenderer(false, { rawHtml: true }).render(prepareMarkdown(source));
  assert.match(html, /<h1[^>]*>标题<\/h1>/);
  assert.match(html, /<h2[^>]*>副标题<\/h2>/);
  assert.match(html, /<hr[^>]*>/);
  assert.match(html, /<blockquote[\s\S]*嵌套[\s\S]*<\/blockquote>/);
  assert.match(html, /<pre[^>]*><code>indented code/);
  assert.match(html, /<ol start="3"/);
  assert.match(html, /task-list-item/);
  assert.match(html, /checked=""/);
  assert.match(html, /<table[\s\S]*text-align:left[\s\S]*text-align:right/);
  assert.match(html, /<s>删除<\/s>[\s\S]*<strong>加粗<\/strong>[\s\S]*<em>斜体<\/em>[\s\S]*<code>code<\/code>/);
  assert.match(html, /<a href="https:\/\/example.com" title="t">链接<\/a>/);
  assert.match(html, /<img alt="图片"[^>]*data-local-src="https:\/\/example.com\/a.png"/);
  assert.match(html, /<a href="https:\/\/example.com">https:\/\/example.com<\/a>/);
  assert.match(html, /<a href="mailto:user@example.com">user@example.com<\/a>/);
  assert.match(html, /<span class="x">HTML<\/span>/);
  assert.match(html, /&amp; ©/);
  assert.match(html, /行尾<br>\n换行/);
  assert.match(html, /class="footnote-ref"/);
  assert.match(html, /class="footnotes"/);

  const plain = createRenderer(false, { rawHtml: true }).render(prepareMarkdown("---\n普通文字\n---\n"));
  assert.match(plain, /<hr[^>]*>/);
  assert.match(plain, /<h2[^>]*>普通文字<\/h2>/);
  const withFrontMatter = createRenderer(false, { rawHtml: true }).render(prepareMarkdown("---\ntitle: x\n---\n# 正文\n"));
  assert.ok(!withFrontMatter.includes("title: x"));
  assert.match(withFrontMatter, /<h1[^>]*>正文<\/h1>/);
});
