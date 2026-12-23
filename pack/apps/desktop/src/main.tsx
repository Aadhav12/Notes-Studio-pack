import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@notes/tokens/tokens.css";
import "@notes/ui/fonts.css";
import "@notes/ui/ui.css";
import "./app.css";
import { App } from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
