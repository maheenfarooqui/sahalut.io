import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// Route badalne par upar se shuru karo; "/#features" jaise links par us section tak scroll karo
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }
    // Lazy page render hone ka thora intezar
    const id = setTimeout(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    }, 50);
    return () => clearTimeout(id);
  }, [pathname, hash]);

  return null;
}
