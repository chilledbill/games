import { $ } from "./ui/dom.js";
if (!window.THREE) {
  $("desc").textContent =
    "The 3D library did not load. Check your connection and reload.";
  $("go").style.display = "none";
} else {
  import("./core/app.js")
    .then(({ startApp }) => startApp())
    .catch((error) => {
      console.error(error);
      $("desc").textContent = "The game did not load. Reload to try again.";
      $("go").style.display = $("goLab").style.display = "none";
    });
}
