import { CROP_GROUPS } from "../../data/cropGroups";
import { useLanguage } from "../../i18n/LanguageContext";
import DataBadge from "../ui/DataBadge";
import Icon from "../ui/Icon";
import Panel from "../ui/Panel";

// Tile artwork ported from the original cropTile(): deterministic patterns.
function tileShapes(id) {
  let seed = id.length * 13 + 3;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const shapes = [];
  if (id === "Cereals") {
    for (let i = 0; i < 14; i++) {
      const x = 6 + i * 9.5;
      shapes.push(<path key={`s${i}`} d={`M${x} 52 L${x} 14`} stroke="#9b6b1e" strokeWidth="1.2" />);
      for (let k = 0; k < 5; k++) {
        shapes.push(<ellipse key={`g${i}-${k}`} cx={x + (k % 2 ? 2.5 : -2.5)} cy={12 + k * 4} rx="1.8" ry="3.2" fill="#e6b84e" />);
      }
    }
  } else if (id === "Pulses") {
    for (let i = 0; i < 26; i++) {
      shapes.push(<ellipse key={i} cx={rand() * 134} cy={rand() * 52} rx="7" ry="5" fill={i % 3 ? "#7ab33a" : "#9ccc4e"} stroke="#3a6a1e" strokeWidth=".8" />);
    }
  } else if (id === "Oilseeds") {
    for (let i = 0; i < 30; i++) {
      const x = rand() * 134, y = rand() * 52;
      shapes.push(<circle key={`a${i}`} cx={x} cy={y} r="6" fill="#ffd21f" />, <circle key={`b${i}`} cx={x} cy={y} r="2.2" fill="#6b4310" />);
    }
  } else if (id === "Commercial") {
    for (let i = 0; i < 9; i++) {
      const x = 10 + rand() * 114, y = 8 + rand() * 34;
      shapes.push(
        <circle key={`a${i}`} cx={x} cy={y} r="6.5" fill="#fff" />,
        <circle key={`b${i}`} cx={x - 4} cy={y + 3} r="4.5" fill="#f4f4f4" />,
        <circle key={`c${i}`} cx={x + 4} cy={y + 3} r="4.5" fill="#fafafa" />
      );
    }
  } else {
    for (let i = 0; i < 14; i++) {
      const x = 8 + rand() * 118, y = 8 + rand() * 38;
      shapes.push(
        <circle key={`a${i}`} cx={x} cy={y} r="8" fill={i % 2 ? "#e03a2a" : "#c92418"} />,
        <path key={`b${i}`} d={`M${x - 4} ${y - 7}l4 3 4-3`} stroke="#2f7a1f" strokeWidth="2" fill="none" />
      );
    }
  }
  return shapes;
}

function CropTile({ group }) {
  const [a, b] = group.bg;
  return (
    <svg viewBox="0 0 134 52" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`cg-${group.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={b} /><stop offset="1" stopColor={a} />
        </linearGradient>
      </defs>
      <rect width="134" height="52" fill={`url(#cg-${group.id})`} />
      {tileShapes(group.id)}
    </svg>
  );
}

// On Home the tiles open the Crop Groups page. On that page, pass
// selected + onSelect and the tiles pick a group instead (no "View All").
function CropGroupsPanel({ onNavigate, selected, onSelect }) {
  const { t } = useLanguage();
  return (
    <Panel
      icon="leaf"
      small={false}
      title={t("Crop Groups")}
      badge={<DataBadge kind="guidance" />}
      action={
        onSelect ? null : (
          <button type="button" className="link" onClick={() => onNavigate("crops")}>
            {t("View All")} <Icon name="arrow" />
          </button>
        )
      }
    >
      <div className="cg">
        {CROP_GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            aria-pressed={onSelect ? selected === group.id : undefined}
            onClick={() => (onSelect ? onSelect(group.id) : onNavigate("crops"))}
          >
            <CropTile group={group} />
            <b>{t(group.name)}</b>
            <small>({t(group.examples)})</small>
          </button>
        ))}
      </div>
    </Panel>
  );
}

export default CropGroupsPanel;
