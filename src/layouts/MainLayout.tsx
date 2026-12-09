import { Outlet } from "react-router-dom";
import Sidebar from "../components/layout/Sidebar";
import Header from "../components/layout/Header";
import LoadingOverlay from "../components/common/LoadingOverlay";

const MainLayout = () => {

  return (

    <div className="main-layout">

      <Sidebar />

      <div className="layout-content">

        <Header />

        <div className="page-shell">

          <main className="page-content">

            <Outlet />

          </main>

          <LoadingOverlay />

        </div>

      </div>

    </div>

  );

};

export default MainLayout;