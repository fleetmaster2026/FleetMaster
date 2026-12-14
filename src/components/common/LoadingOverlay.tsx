import { useEffect, useState } from "react";
import { subscribeLoading } from "../../utils/httpAuth";
import LoaderCard from "./LoaderCard";

// Shows the loader over the page while data is being fetched or saved, and
// hides it by itself when everything has finished.
//
//  - SHOW_AFTER_MS : very quick requests never flash the loader.
//  - HIDE_AFTER_MS : a page often makes several requests one after another.
//                    Waiting a moment before hiding keeps the loader
//                    steady through the tiny gaps between them (this is
//                    what stops it blinking on a slow server).
//  - MIN_VISIBLE_MS: once shown, it stays long enough to be seen.
const SHOW_AFTER_MS = 120;
const HIDE_AFTER_MS = 700;
const MIN_VISIBLE_MS = 600;

const LoadingOverlay = () => {
  const [active, setActive] = useState(false);

  useEffect(() => {
    let showTimer: number | undefined;
    let hideTimer: number | undefined;
    let shownAt = 0;
    let visible = false;

    const unsubscribe = subscribeLoading((count) => {
      if (count > 0) {
        window.clearTimeout(hideTimer);
        hideTimer = undefined;

        if (!visible && showTimer === undefined) {
          showTimer = window.setTimeout(() => {
            showTimer = undefined;
            visible = true;
            shownAt = Date.now();
            setActive(true);
          }, SHOW_AFTER_MS);
        }
      } else {
        window.clearTimeout(showTimer);
        showTimer = undefined;

        if (visible && hideTimer === undefined) {
          const wait = Math.max(
            HIDE_AFTER_MS,
            MIN_VISIBLE_MS - (Date.now() - shownAt)
          );

          hideTimer = window.setTimeout(() => {
            hideTimer = undefined;
            visible = false;
            setActive(false);
          }, wait);
        }
      }
    });

    return () => {
      unsubscribe();
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  return (
    <div
      className={`loading-overlay${active ? " is-active" : ""}`}
      role="status"
      aria-live="polite"
      aria-hidden={!active}
    >
      <div className="loading-bar" />
      <LoaderCard />
    </div>
  );
};

export default LoadingOverlay;
