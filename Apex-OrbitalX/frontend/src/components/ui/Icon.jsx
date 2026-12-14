// <Icon name="leaf" /> renders <svg class="ic"><use href="#i-leaf"/></svg>,
// the same markup the original dashboard's ic() helper produced, so the
// original .ic CSS (size, stroke, colour) applies unchanged.
function Icon({ name, className = "", style }) {
  return (
    <svg className={`ic ${className}`.trim()} style={style} aria-hidden="true" focusable="false">
      <use href={`#i-${name}`} />
    </svg>
  );
}

export default Icon;
