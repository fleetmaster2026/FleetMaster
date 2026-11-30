import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getIdleMinutes } from "../utils/idleSettings";

// How long a user can sit idle (no mouse/keyboard/scroll/touch activity)
// before being logged out automatically. The person chooses this on the
// Settings page (default 2 hours) - see utils/idleSettings.ts.
// Show a short on-screen warning this long before actually logging out,
// so an idle-but-still-there user gets a chance to notice.
const WARNING_BEFORE_MS = 60 * 1000;

const ACTIVITY_EVENTS = [
  "mousemove",
  "mousedown",
  "keydown",
  "scroll",
  "touchstart",
  "click",
];

const IdleLogoutGuard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showWarning, setShowWarning] = useState(false);

  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const clearTimers = () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
      if (warningTimer.current) clearTimeout(warningTimer.current);
    };

    if (!user) {
      clearTimers();
      setShowWarning(false);
      return;
    }

    const doLogout = () => {
      clearTimers();
      logout();
      navigate("/login", { replace: true });
    };

    const resetTimers = () => {
      clearTimers();
      setShowWarning(false);

      const idleMinutes = getIdleMinutes();
      // 0 = idle auto-logout switched off (the 8-hour session limit
      // in AuthContext still applies).
      if (idleMinutes === 0) return;

      const idleMs = idleMinutes * 60 * 1000;

      warningTimer.current = setTimeout(() => {
        setShowWarning(true);
      }, Math.max(idleMs - WARNING_BEFORE_MS, 0));

      idleTimer.current = setTimeout(doLogout, idleMs);
    };

    resetTimers();
    ACTIVITY_EVENTS.forEach((evt) =>
      window.addEventListener(evt, resetTimers, { passive: true })
    );

    return () => {
      clearTimers();
      ACTIVITY_EVENTS.forEach((evt) =>
        window.removeEventListener(evt, resetTimers)
      );
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (!showWarning) return null;

  return (
    <div className="idle-logout-banner">
      You've been inactive - you'll be logged out soon for security. Move
      your mouse or click anywhere to stay signed in.
    </div>
  );
};

export default IdleLogoutGuard;
