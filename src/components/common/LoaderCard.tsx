import { FaTruck } from "react-icons/fa";

// The loader artwork: a gradient ring orbiting the FleetMaster truck,
// with a short label underneath. Used by the page overlay and by the
// full-screen "checking login" screen.
const LoaderCard = ({ label = "Loading data" }: { label?: string }) => (
  <div className="loader-card">
    <div className="loader-stage">
      <div className="loader-ring" />
      <div className="loader-core">
        <FaTruck />
      </div>
    </div>
    <div className="loader-label">
      {label}
      <span className="loader-dots" aria-hidden="true" />
    </div>
  </div>
);

export default LoaderCard;
