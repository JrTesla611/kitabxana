import "@fontsource-variable/geist";
import "./styles.css";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { api } from "./lib";
import { Landing } from "./Landing";
import { Dashboard } from "./Dashboard";
import { UpdateFrame } from "./UpdateFrame";

function App() {
  const [state, setState] = useState<"loading" | "setup" | "login" | "in">("loading");
  useEffect(() => {
    api.status().then((s) => setState(s.hasPassword ? "login" : "setup"));
  }, []);
  if (state === "loading") return null;
  if (state === "in") return <Dashboard onLogout={() => api.logout().then(() => setState("login"))} />;
  return <Landing setup={state === "setup"} onIn={() => setState("in")} />;
}

createRoot(document.getElementById("root")!).render(<><App /><UpdateFrame /></>);
