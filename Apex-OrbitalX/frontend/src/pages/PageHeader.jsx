// Original head(title, sub): <div class="pagehead"><div><h2/><p/></div></div>
function PageHeader({ title, subtitle }) {
  return (
    <div className="pagehead">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
  );
}

export default PageHeader;
