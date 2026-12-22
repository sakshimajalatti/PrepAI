import React, { useContext } from "react";
import { UserContext } from "../../context/user-context";
import Navbar from "./Navbar";

/** Shell of every logged-in page: navbar + page content. (Routes are guarded by ProtectedRoute.) */
const DashboardLayout = ({ children }) => {
  const { user } = useContext(UserContext);
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      {user && <main>{children}</main>}
    </div>
  );
};

export default DashboardLayout;
