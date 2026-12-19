import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./assets/styles.css";
import { cache } from "./lib/api";
import { AuthProvider } from "./context/Auth";
import { App } from "./App";
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <QueryClientProvider client={cache}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </QueryClientProvider>
  </BrowserRouter>,
);
