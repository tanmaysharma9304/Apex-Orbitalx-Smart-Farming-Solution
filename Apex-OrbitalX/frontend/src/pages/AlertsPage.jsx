import { useState } from "react";
import AlertCard from "../components/farm/AlertCard";
import DataBadge from "../components/ui/DataBadge";
import { LinkList } from "../components/ui/NotConnected";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import WidgetStatus from "../components/widgets/WidgetStatus";
import { useForecast } from "../context/ForecastContext";
import { ELEPHANT_SAFETY, WILDLIFE_CONTACTS } from "../data/wildlife";
import { useLanguage } from "../i18n/LanguageContext";
import { ALERT_TABS, NOT_CONNECTED, buildAlerts } from "../lib/alerts";
import PageHeader from "./PageHeader";

const OFFICIAL = [
  { href: "https://mausam.imd.gov.in/", name: "IMD", what: "Official weather warnings for India" },
  { href: "https://sachet.ndma.gov.in/", name: "SACHET (NDMA)", what: "Official disaster alerts for your area" },
  { href: "https://ffs.india-water.gov.in/", name: "Central Water Commission", what: "Official flood forecast for rivers" },
  { href: "https://www.ksndmc.org/", name: "KSNDMC", what: "Karnataka drought, rain and disaster monitoring" },
];

// Weather, disaster and elephant alerts in one place.
function AlertsPage({ onNavigate }) {
  const { t } = useLanguage();
  const { status, data, risks, error, retry } = useForecast();
  const [tab, setTab] = useState("all");
  const alerts = buildAlerts(risks, data?.days).filter((a) => tab === "all" || a.group === tab);
  const missing = NOT_CONNECTED.filter((n) => tab === "all" || n.group === tab);

  return (
    <>
      <PageHeader title={t("Alerts and Notifications")} subtitle={t("Weather, disaster and elephant alerts")} />
      <div className="work">
        <div className="tabs" role="group" aria-label={t("Kind of alert")}>
          {ALERT_TABS.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{t(label)}</button>)}
        </div>

        {tab !== "elephant" && (
          <Panel icon="bell" title={t("Next 16 days")} badge={<DataBadge kind="estimate" />}>
            <WidgetStatus status={status} error={error} onRetry={retry}>
              <div className="alert-list">
                {alerts.length === 0 && <p className="stage-text">{t("The forecast shows no alert of this kind.")}</p>}
                {alerts.map((a) => <AlertCard key={a.id} alert={a} updated={data?.fetchedAt} />)}
              </div>
            </WidgetStatus>
            <p className="muted small-note">{t("Worked out from the live forecast with simple rules. These are not official warnings.")}</p>
            <button type="button" className="link" onClick={() => onNavigate("weather")}>{t("See the full forecast")}</button>
          </Panel>
        )}

        {tab !== "weather" && (
          <Panel icon="info" title={t("Not connected yet")}>
            <p className="stage-text"><b>{t("No alert here does not mean it is safe.")}</b></p>
            <ul className="care-list">
              {missing.map((n) => <li key={n.id} className="off"><b>{t(n.name)}</b> {t(n.text)}</li>)}
              {tab !== "disaster" && <li className="off"><b>{t("Elephants")}</b> {t("The app receives no elephant tracking or forest alerts. Ask the forest department.")}</li>}
            </ul>
          </Panel>
        )}

        {(tab === "all" || tab === "elephant") && (
          <Panel icon="paw" title={t("Elephant nearby? Call now")}>
            <LinkList links={WILDLIFE_CONTACTS} />
            {tab === "elephant" && <ul className="stage-planned">{ELEPHANT_SAFETY.map((text) => <li key={text}>{t(text)}</li>)}</ul>}
            <PageLinks ids={["wildlife"]} onNavigate={onNavigate} />
          </Panel>
        )}
        {tab !== "elephant" && <Panel icon="alert" title={t("Official warnings")}><LinkList links={OFFICIAL} /></Panel>}
      </div>
    </>
  );
}

export default AlertsPage;
