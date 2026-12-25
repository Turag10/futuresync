import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./styles.css";

// Expose base-aware hero background URL for both local (/) and GitHub Pages (/futuresync/)
document.documentElement.style.setProperty(
  "--hero-bg",
  `url("${import.meta.env.BASE_URL}images/hero-scenery.jpg")`
);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
