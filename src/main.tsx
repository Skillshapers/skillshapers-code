import "@fontsource-variable/jetbrains-mono/wght.css";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import "./ui/styles.css";

createRoot(document.getElementById("root")!).render(<App />);
