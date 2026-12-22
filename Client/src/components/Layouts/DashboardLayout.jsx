
import React, { useContext } from "react";
import { UserContext } from "../../context/user-context";
import Navbar from "./Navbar";

const DashboardLayout = ({ children }) => {
  const { user } = useContext(UserContext);

  return (
    <div className="min-h-screen bg-[#F4F1FA]">
      <Navbar />
      {user && (
        <main className="min-h-[calc(100vh-64px)]">
          {children}
        </main>
      )}
    </div>
  );
};

export default DashboardLayout;
