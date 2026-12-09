import { useEffect, useState } from "react";
import { subscribeLoading } from "../../utils/httpAuth";

// Shows a spinner over the page while data is being fetched, and hides
// itself automatically once everything has loaded. A short delay avoids a
// flash on very quick requests.
const SHOW_AFTER_MS = 150;

const LoadingOverlay = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let timer: number | undefined;

    const unsubscribe = subscribeLoading((count) => {
      if (count > 0) {
        if (timer === undefined) {
          timer = window.setTimeout(() => setVisible(true), SHOW_AFTER_MS);
        }
      } else {
        window.clearTimeout(timer);
        timer = undefined;
        setVisible(false);
      }
    });

    return () => {
      unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-spinner" />
      <span className="loading-text">Loading data…</span>
    </div>
  );
};

export default LoadingOverlay;
