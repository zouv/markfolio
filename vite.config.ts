import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 开发端口只在 tauri.conf.json 的 build.devUrl 定义，避免 Vite 与 Tauri 各写一份。
const tauriConf = JSON.parse(
  readFileSync(new URL("./src-tauri/tauri.conf.json", import.meta.url), "utf8"),
) as { build: { devUrl: string } };
const devUrl = new URL(tauriConf.build.devUrl);

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    host: devUrl.hostname,
    port: Number(devUrl.port || (devUrl.protocol === "https:" ? 443 : 80)),
    strictPort: true,
    // dist/ 是打包发布目录：开发服务器若监视它，会持有目录句柄，导致 package 移动旧产物时报 Access denied。
    watch: { ignored: ["**/src-tauri/**", "**/dist/**", "**/.runtime/**"] },
  },
  build: {
    outDir: "dist/web",
    sourcemap: false,
  },
});
