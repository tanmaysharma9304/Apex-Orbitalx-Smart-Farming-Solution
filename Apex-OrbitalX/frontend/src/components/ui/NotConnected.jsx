import { useLanguage } from "../../i18n/LanguageContext";
import Panel from "./Panel";

// A data source the app does not have yet: what it would show, what is needed,
// and where to look meanwhile. Never shows example numbers.
// links: [{ href, name, what }] with `what` an English text key.
function NotConnected({ icon, title, about, needs, links = [], children }) {
  const { t } = useLanguage();
  return (
    <Panel icon={icon} title={title} badge={<span className="pill Fair">{t("Not connected")}</span>}>
      <p className="stage-text">{about}</p>
      {needs && <p className="stage-text"><b>{t("What is needed:")}</b> {needs}</p>}
      {children}
      {links.length > 0 && <LinkList links={links} />}
    </Panel>
  );
}

export function LinkList({ links }) {
  const { t } = useLanguage();
  return (
    <ul className="link-list">
      {links.map((l) => (
        <li key={l.href}>
          <a href={l.href} {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.name}</a>
          <span className="muted">{t(l.what)}</span>
        </li>
      ))}
    </ul>
  );
}

export default NotConnected;
