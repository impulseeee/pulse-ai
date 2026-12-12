import {createRoot} from "react-dom/client";
import Reader from "./Reader";

const initial = JSON.parse(document.getElementById("initial")!.textContent!);
createRoot(document.getElementById("root")!).render(<Reader initial={initial} at={Date.now()} />);
