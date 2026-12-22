import "@fontsource-variable/jetbrains-mono/wght.css";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import "./ui/styles.css";

const show = () => createRoot(document.getElementById("root")!).render(<App />);
// Blockly meet de tekst op de blokken één keer. Is het lettertype er dan nog niet, dan valt tekst buiten het blok.
const font = document.fonts.load("700 12pt 'Plus Jakarta Sans Variable'").catch(() => {});
void Promise.race([font, new Promise((r) => setTimeout(r, 2500))]).then(show);
