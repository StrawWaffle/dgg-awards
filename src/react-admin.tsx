import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Admin as App } from "@/admin/Admin";
import { reportClientErrors } from "@/lib/clientErrors";
import { watchVersion } from "@/lib/version";
import { keepEmoteSheet } from "@/lib/emoteSheet";

// Errors go to the server log. The admin page never reloads itself for a
// new build (an editor may hold unsaved work); the version only labels reports.
reportClientErrors();
watchVersion();
keepEmoteSheet();

function start() {
  const root = createRoot(document.querySelector("body")!);
  if (process.env.NODE_ENV === "production") {
    root.render(<App />);
  } else {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}
