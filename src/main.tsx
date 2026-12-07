import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initializeMediaDelivery } from "./lib/mediaDelivery";

const root = document.getElementById("root");
if (root) {
  // Fail closed for private media, but keep the rest of the site usable.
  initializeMediaDelivery().catch(() => {}).finally(() => {
    createRoot(root).render(<StrictMode><App /></StrictMode>);
  });
}
