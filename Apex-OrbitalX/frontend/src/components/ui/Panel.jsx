import Icon from "./Icon";

// The original dashboard card: <section class="panel"><div class="ph"><h3>…
// small=true gives the smaller heading (h3.s) used by most widgets.
function Panel({ icon, iconStyle, title, small = true, badge, action, className = "", children }) {
  return (
    <section className={`panel ${className}`.trim()}>
      <div className="ph">
        <h3 className={small ? "s" : undefined}>
          {icon && <Icon name={icon} style={iconStyle} />}
          {title}
        </h3>
        {badge}
        {action}
      </div>
      {children}
    </section>
  );
}

export default Panel;
