/*
  app-release.js: the <app-release> Web Component.

  Shows the latest App Store release of an app: version, release date,
  release notes, and rating, for one App Store region (storefront).

    <app-release app-id="6790273930" country="us">
        ...fallback HTML, shown when JavaScript is off...
    </app-release>

  Observed attributes:
    app-id   the App Store id of the app
    country  two-letter storefront code ("us", "jp"). Changing it fetches
             that store's data without reloading the page. The page control
             in app-release-page.js sets it.

  Data comes from Apple's public iTunes Lookup API, which allows requests
  from any website (Access-Control-Allow-Origin: *).
*/

const LOOKUP_URL = "https://itunes.apple.com/lookup";

// Names for the storefronts the page offers. Unknown codes are shown in capitals.
const STORE_NAMES = {
    us: "United States",
    jp: "Japan"
};

class AppRelease extends HTMLElement {
    static get observedAttributes() {
        return ["app-id", "country"];
    }

    constructor() {
        super();
        this.controller = null; // AbortController for the request in progress
        this.built = false;
    }

    connectedCallback() {
        if (!this.built) {
            this.build();
        }
        this.load();
    }

    disconnectedCallback() {
        // Stop a pending request if the element is removed from the page.
        this.controller?.abort();
    }

    // Runs when app-id or country changes, for example from the page control.
    attributeChangedCallback(name, oldValue, newValue) {
        if (this.built && oldValue !== newValue) {
            this.load();
        }
    }

    get appId() {
        return (this.getAttribute("app-id") || "").trim();
    }

    get country() {
        const code = (this.getAttribute("country") || "us").trim().toLowerCase();
        // Storefront codes are two letters; anything else falls back to the US store.
        return /^[a-z]{2}$/.test(code) ? code : "us";
    }

    get storeName() {
        return STORE_NAMES[this.country] || this.country.toUpperCase();
    }

    // Builds the component's markup once. Remote text is only ever written
    // with textContent, never innerHTML, so it can't inject HTML.
    build() {
        // Remove the no-JavaScript fallback that was written in the HTML.
        this.replaceChildren();

        // Status line, announced by screen readers when it changes.
        this.status = document.createElement("p");
        this.status.className = "release-status";
        this.status.setAttribute("role", "status");

        // Shown after a failed request.
        this.retryButton = document.createElement("button");
        this.retryButton.type = "button";
        this.retryButton.textContent = "Try again";
        this.retryButton.hidden = true;
        this.retryButton.addEventListener("click", () => this.load());

        // The release details, filled in after a successful request.
        this.details = document.createElement("div");
        this.details.className = "release-details";
        this.details.hidden = true;

        const header = document.createElement("div");
        header.className = "release-header";

        this.icon = document.createElement("img");
        this.icon.className = "release-icon";
        this.icon.alt = ""; // decorative: the app's name is right beside it
        this.icon.width = 64;
        this.icon.height = 64;

        const titleBox = document.createElement("div");
        this.appName = document.createElement("p");
        this.appName.className = "release-app-name";
        this.version = document.createElement("p");
        this.version.className = "release-version";
        titleBox.append(this.appName, this.version);
        header.append(this.icon, titleBox);

        // Facts about the release, as a description list.
        const facts = document.createElement("dl");
        facts.className = "release-facts";
        this.released = this.addFact(facts, "Released");
        this.rating = this.addFact(facts, "Rating in this store");
        this.requires = this.addFact(facts, "Requires");

        const notesHeading = document.createElement("h3");
        notesHeading.textContent = "What's new";
        this.notes = document.createElement("p");
        this.notes.className = "release-notes";

        this.storeLink = document.createElement("a");
        this.storeLink.className = "release-link";
        this.storeLink.hidden = true;

        this.checkedAt = document.createElement("p");
        this.checkedAt.className = "release-checked";

        this.details.append(header, facts, notesHeading, this.notes, this.storeLink, this.checkedAt);
        this.append(this.status, this.retryButton, this.details);
        this.built = true;
    }

    // Adds a <dt>/<dd> pair and returns the <dd> to fill in later.
    addFact(list, label) {
        const row = document.createElement("div");
        const term = document.createElement("dt");
        term.textContent = label;
        const value = document.createElement("dd");
        row.append(term, value);
        list.append(row);
        return value;
    }

    setStatus(message, state) {
        this.status.textContent = message;
        this.status.dataset.state = state; // CSS styles "loading" and "error"
        this.setAttribute("aria-busy", state === "loading" ? "true" : "false");
    }

    // Requests the release for the current app-id and country.
    async load() {
        // A newer request replaces an older one (for example when the region
        // changes while a request is still running).
        this.controller?.abort();
        const controller = new AbortController();
        this.controller = controller;

        const store = this.storeName;
        this.retryButton.hidden = true;
        this.setStatus(`Checking the ${store} App Store…`, "loading");

        try {
            if (!/^\d+$/.test(this.appId)) {
                throw new Error("This panel is missing a valid App Store id.");
            }

            const url = new URL(LOOKUP_URL);
            url.searchParams.set("id", this.appId);
            url.searchParams.set("country", this.country);

            const response = await fetch(url, { signal: controller.signal });

            // fetch() only rejects when the request can't be made at all.
            // An HTTP error such as 404 or 503 still resolves, so check it here.
            if (!response.ok) {
                throw new Error(`The App Store answered with HTTP status ${response.status}.`);
            }

            const data = await response.json(); // throws SyntaxError on bad JSON
            const release = this.checkRelease(data);

            this.showRelease(release);
            this.setStatus(`Showing the latest release in the ${store} App Store.`, "ok");
        } catch (error) {
            // An aborted request was replaced by a newer one: nothing to show.
            if (error.name === "AbortError") {
                return;
            }
            console.error("Could not load the App Store release.", error);

            let reason = error.message;
            if (error instanceof TypeError) {
                reason = "The request didn't reach the App Store. Check your connection.";
            } else if (error instanceof SyntaxError) {
                reason = "The App Store sent a response this page couldn't read.";
            }

            // Details from an earlier success stay visible but are marked as
            // not matching the current request.
            this.setStatus(`Couldn't load the ${store} release. ${reason}`, "error");
            this.details.classList.add("is-stale");
            this.retryButton.hidden = false;
        } finally {
            if (this.controller === controller) {
                this.controller = null;
            }
        }
    }

    // Checks the fields this component uses and returns a clean object.
    // Throws an Error when the response can't be used.
    checkRelease(data) {
        if (!Array.isArray(data?.results)) {
            throw new Error("The App Store response was missing its results.");
        }
        if (data.results.length === 0) {
            throw new Error(`This app isn't listed in the ${this.storeName} App Store.`);
        }

        const app = data.results[0];
        if (typeof app.version !== "string" || app.version.trim() === "") {
            throw new Error("The App Store response didn't include a version number.");
        }

        const releaseDate = new Date(app.currentVersionReleaseDate);

        return {
            name: this.cleanText(app.trackName) || "This app",
            version: app.version.trim(),
            releaseDate: Number.isNaN(releaseDate.getTime()) ? null : releaseDate,
            notes: this.cleanText(app.releaseNotes),
            rating: Number.isFinite(app.averageUserRating) ? app.averageUserRating : null,
            ratingCount: Number.isInteger(app.userRatingCount) ? app.userRatingCount : 0,
            minimumOs: this.cleanText(app.minimumOsVersion),
            storeUrl: this.safeUrl(app.trackViewUrl, "apps.apple.com"),
            iconUrl: this.safeUrl(app.artworkUrl100, "mzstatic.com")
        };
    }

    cleanText(value) {
        return typeof value === "string" ? value.trim() : "";
    }

    // Returns the URL only if it is https and on the expected Apple domain.
    safeUrl(value, domain) {
        try {
            const url = new URL(value);
            const host = url.hostname;
            if (url.protocol === "https:" && (host === domain || host.endsWith("." + domain))) {
                return url.href;
            }
        } catch {
            // Not a valid URL.
        }
        return null;
    }

    showRelease(release) {
        this.appName.textContent = release.name;
        this.version.textContent = `Version ${release.version}`;

        if (release.iconUrl) {
            this.icon.src = release.iconUrl;
            this.icon.hidden = false;
        } else {
            this.icon.hidden = true;
        }

        if (release.releaseDate) {
            const time = document.createElement("time");
            time.dateTime = release.releaseDate.toISOString();
            time.textContent = release.releaseDate.toLocaleDateString("en-US", {
                year: "numeric", month: "long", day: "numeric"
            });
            this.released.replaceChildren(time, ` (${this.timeAgo(release.releaseDate)})`);
        } else {
            this.released.textContent = "Unknown";
        }

        if (release.rating !== null && release.ratingCount > 0) {
            const plural = release.ratingCount === 1 ? "rating" : "ratings";
            this.rating.textContent = `${release.rating.toFixed(1)} out of 5 (${release.ratingCount} ${plural})`;
        } else {
            this.rating.textContent = "No ratings yet";
        }

        this.requires.textContent = release.minimumOs ? `iOS ${release.minimumOs} or later` : "Not listed";
        this.notes.textContent = release.notes || "No release notes for this version.";

        if (release.storeUrl) {
            this.storeLink.href = release.storeUrl;
            this.storeLink.textContent = `Open ${release.name} in the ${this.storeName} App Store`;
            this.storeLink.hidden = false;
        } else {
            this.storeLink.hidden = true;
        }

        const now = new Date();
        this.checkedAt.textContent = `Checked at ${now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.`;

        this.details.classList.remove("is-stale");
        this.details.hidden = false;
    }

    // "today", "yesterday", "3 days ago", ... counted in calendar days in
    // the visitor's time zone, so it matches the date shown beside it.
    timeAgo(date) {
        const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
        if (days <= 0) return "today";
        if (days === 1) return "yesterday";
        if (days < 60) return `${days} days ago`;
        const months = Math.floor(days / 30);
        if (months < 24) return `${months} months ago`;
        return `${Math.floor(days / 365)} years ago`;
    }
}

customElements.define("app-release", AppRelease);
