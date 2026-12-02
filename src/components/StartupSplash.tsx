import { t } from "../i18n";

/** 独立于主界面的启动欢迎层：主界面就绪后淡出，避免启动白屏或长时间空窗口。 */
export default function StartupSplash({ leaving }: { leaving: boolean }) {
  return (
    <div className={`startup-splash ${leaving ? "leaving" : ""}`} role="status" aria-live="polite">
      <div className="startup-glow" aria-hidden="true" />
      <div className="startup-content">
        <div className="startup-logo">
          <img src="/markfolio-icon.png" alt="" draggable={false} />
        </div>
        <h1>MarkFolio</h1>
        <p className="startup-tagline">YOUR WORDS, YOUR FILES</p>
        <div className="startup-progress" aria-hidden="true"><span /></div>
        <p className="startup-hint">{t("正在打开 MarkFolio…")}</p>
      </div>
    </div>
  );
}
