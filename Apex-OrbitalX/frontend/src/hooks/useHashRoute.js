import { useCallback, useEffect, useState } from "react";
import { DEFAULT_PAGE, findPage } from "../config/navigation";

// Page navigation without a router package.
// The current page lives in the URL hash ("#/weather"), so:
//   - refreshing the browser keeps you on the same page,
//   - the Back/Forward buttons work,
//   - links can point at a page.
function pageFromHash() {
  const id = window.location.hash.replace(/^#\/?/, "").split(/[?/]/)[0];
  return findPage(id)?.id ?? DEFAULT_PAGE; // old ids resolve to their new page
}

export function useHashRoute() {
  const [page, setPage] = useState(pageFromHash);

  useEffect(() => {
    const onHashChange = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = useCallback((id) => {
    const target = findPage(id)?.id ?? DEFAULT_PAGE;
    if (window.location.hash !== `#/${target}`) window.location.hash = `/${target}`;
    else setPage(target);
  }, []);

  return { page, navigate };
}
