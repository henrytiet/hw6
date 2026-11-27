/*
  app-release-page.js: the "App Store region" control OUTSIDE <app-release>.

  Choosing a region sets the component's observed "country" attribute, and
  the choice is saved in localStorage so it's restored on the next visit.
  Without JavaScript the control stays hidden, since it couldn't do anything.
*/

const REGION_KEY = "app-release-country";
const REGIONS = ["us", "jp"];
const DEFAULT_REGION = "us";

const releasePanel = document.querySelector("app-release");
const regionControl = document.querySelector("#release-control");

// Reads the saved region. Missing, unknown, or unreadable values give the default.
function readRegion() {
    try {
        const saved = localStorage.getItem(REGION_KEY);
        if (REGIONS.includes(saved)) {
            return saved;
        }
    } catch (error) {
        console.warn("The saved App Store region could not be read.", error);
    }
    return DEFAULT_REGION;
}

function saveRegion(region) {
    try {
        localStorage.setItem(REGION_KEY, region);
    } catch (error) {
        console.warn("The App Store region could not be saved.", error);
    }
}

// One path for both the restored preference and a new choice:
// check the matching radio button and set the component's attribute.
function applyRegion(region) {
    const radio = regionControl.querySelector(`input[value="${region}"]`);
    if (radio) {
        radio.checked = true;
    }
    releasePanel.setAttribute("country", region);
}

if (releasePanel && regionControl) {
    applyRegion(readRegion());

    regionControl.addEventListener("change", (event) => {
        const region = event.target.value;
        if (REGIONS.includes(region)) {
            applyRegion(region);
            saveRegion(region);
        }
    });

    regionControl.hidden = false;
}
