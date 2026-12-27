import React, { useEffect } from "react";
import AppRoutes from "./routes/AppRoutes";


function App() {
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref && ref !== "conexa") {
      localStorage.setItem("conexa_ref", ref);
    }
  }, []);

  return <AppRoutes />;

   

}

export default App; 