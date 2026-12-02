import { t } from "./i18n";
import { openExternalLink, openLocalFile } from "./api";
import { useApp } from "./store";
import { displayError, resolveLink } from "./types";

const mediaFile = /\.(pdf|png|jpe?g|gif|webp|svg|mp3|wav|ogg|m4a|mp4|webm)$/i;
const noteFile = /\.(md|markdown|txt)$/i;

/** 在编辑区 Ctrl/Cmd+点击链接时打开目标；内外链与预览使用同一套允许规则。 */
export function openMarkdownLink(workspace: string, path: string, href: string) {
  const state = useApp.getState();
  if (href.startsWith("markfolio-wiki:")) {
    void state
      .openLink(workspace, path, decodeURIComponent(href.slice(15)), true)
      .catch((error) => state.setNotice(displayError(error)));
    return;
  }
  if (href.startsWith("#")) return;
  const resolved = resolveLink(path, href);
  if (resolved && mediaFile.test(resolved)) {
    window.dispatchEvent(new CustomEvent("markfolio-media", { detail: { workspace, path: resolved } }));
    return;
  }
  if (resolved) {
    void (noteFile.test(resolved)
      ? state.openLink(workspace, path, href)
      : openLocalFile(workspace, resolved)
    ).catch((error) => state.setNotice(displayError(error)));
    return;
  }
  try {
    const url = new URL(href);
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error(t("外部链接需要使用 HTTPS"));
    if (!state.settings.externalLinkHosts.includes(url.hostname)) {
      // WebView2 里 window.confirm 可能不显示，改用应用内确认框。
      window.dispatchEvent(
        new CustomEvent("markfolio-external-link", {
          detail: { host: url.hostname, href: url.href },
        }),
      );
      return;
    }
    void openExternalLink(url.href).catch((error) => state.setNotice(displayError(error)));
  } catch (error) {
    state.setNotice(displayError(error));
  }
}
