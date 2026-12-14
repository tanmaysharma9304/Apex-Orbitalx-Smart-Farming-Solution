// Small banner for success / info / error messages shown above a form.
// notice = { type: "success" | "info" | "error", text: string }
function Notice({ notice }) {
  const className =
    notice.type === "error"
      ? "error-message"
      : notice.type === "success"
        ? "success-message"
        : "info-message";

  return (
    <div className={className} role={notice.type === "error" ? "alert" : "status"}>
      {notice.text}
    </div>
  );
}

export default Notice;
