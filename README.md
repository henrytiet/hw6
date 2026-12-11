# Henry Tiet — Portfolio

## Links

Repository:  https://github.com/henrytiet/hw6

Website:  https://henryhw6.netlify.app/ 

Component Page URL: https://henryhw6.netlify.app/projects/wasu/

## Build and Preview

Built with [Eleventy](https://www.11ty.dev/) 3. Tested with **Node 24** (v24.14.1); the version is pinned in `.nvmrc`.

```bash
npm ci            # install the exact dependencies from package-lock.json
npm run build     # build the whole site into _site/
npm run preview   # serve _site/ at http://localhost:8080
```

- **Output folder:** `_site/`. It contains every page, stylesheet, script, and image, so the site can be moved by uploading that folder to any static host.
- **While editing:** `npm start` rebuilds on save and live-reloads at http://localhost:8080.
- **Deployment:** Netlify builds from this repository with `npm run build` and publishes `_site` (see `netlify.toml`). Another host can use the same command and folder.
- **Base path:** links are root-relative (`/projects/`) and no domain is hard-coded. To host in a subfolder, build with `npx eleventy --pathprefix=/folder/`; the `HtmlBasePlugin` in `eleventy.config.js` rewrites the URLs.

## Rebuild Checks

### Part 1: Shared layout

Every page uses one layout, [src/_includes/layouts/base.njk](src/_includes/layouts/base.njk), which includes:

- [src/_includes/partials/header.njk](src/_includes/partials/header.njk): the main navigation and theme toggle
- [src/_includes/partials/footer.njk](src/_includes/partials/footer.njk): the footer links
- [src/_data/site.js](src/_data/site.js): the nav and social links both partials read

**To check:** edit the footer text in `footer.njk` (or add a nav link in `site.js`), run `npm run build`, and the change appears on every page:

- https://henryhw6.netlify.app/
- https://henryhw6.netlify.app/projects/
- https://henryhw6.netlify.app/projects/wasu/ (and every other project page)
- https://henryhw6.netlify.app/resume/
- https://henryhw6.netlify.app/contact/
- https://henryhw6.netlify.app/experiments/

### Part 2: Projects collection

- **Source:** one Markdown file per project in [src/projects/](src/projects/). The front matter holds `title`, `summary`, `role`, `dates`, `tools`, `links`, and `order`; the body is the write-up.
- **Index template:** [src/projects.njk](src/projects.njk) loops over the `projects` collection, which is defined and sorted by `order` in [eleventy.config.js](eleventy.config.js).
- **Detail template:** [src/_includes/layouts/project.njk](src/_includes/layouts/project.njk) builds every project page. [src/projects/projects.11tydata.js](src/projects/projects.11tydata.js) gives every file in the folder that template and the URL `/projects/<file-name>/`.

**To check:** the collection started with WasU and Self-Driving RC Car. Adding [src/projects/generative-ai-apps.md](src/projects/generative-ai-apps.md), and changing nothing else, then rebuilding:

- added it to the index: https://henryhw6.netlify.app/projects/
- created its detail page: https://henryhw6.netlify.app/projects/generative-ai-apps/

To repeat this, copy any entry to a new file such as `src/projects/new-project.md`, change its `title` and `summary`, and rebuild. It appears on the index (where its `order` places it) and gets its own page at `/projects/new-project/`. Renaming a project's `title` in its file changes it on both the index and the detail page.

## Portfolio Walkthrough
1. Visitor Task and Design Decisions
   My site is designed mainly for recruiters curious to see what my experience and background is like. They typically will browse and try to understand what kind of skills and passions I have that may be of value. 
   
   From the homepage, the visitor can scroll up and down, navigate between different pages, switch the light or dark mode, and interact with some of the components. 
   
   I placed my web component in my projects because it can fetch my App Store release of the app I created as a personal project. It helps stay up to date with what I have been working on.

   base.njk, header.njk, footer.njk, site.js, index.css, and theme.js are the main shared layout files. Page content can be found in index.njk, resume.njk, contact.njk, and experiments.njk. Components can be found at app-release.js, app-release-page.js, and app-release.css.

   The generator produces a fully static site to _site/.

   When a visitor uses the component, the page first loads with the element. The saved region is restored from localstorage, and then the request goes out to fetch the app store release version. The response gets checked and then shows the relase.



2. Testing and Failure Recovery

   Testing my app release component, upon successful request, the status line first shows a loading message, and then populates the panel with the app icon, version number, and most recent update.  [src/js/app-release.js](src/js/app-release.js)

   When blocking the app release fetch, I switched region to trigger a new request, and a message appears stating that the respective region release could not be loaded, and to check your connection. There's also a try again button. The rest of the page still functioned without it.

   After unblocking, the component returned back to normal.

   With javascript disabled, everything still worked normally except for the app release component. With JS disabled, the component shows a message that it depends on JavaScript, but includes a link directly to the App Store as a workaround. [src/_includes/layouts/project.njk](src/_includes/layouts/project.njk)




3. B
   Fetch resolves when the server sends any response, including 404. The (!response.ok) checks for HTTP error. When met with an error, the visitor will see a message saying "Couldn't load the [Region] release. The App Store answered with HTTP Status [error code]."


4. A
   One design approach would be to cache the last successful response so that the visitor can at least see something somewhat recent, if not full up to date. This could be labelled that it is not up to date to inform the user. Doing this would mean we need to save the last successful fetch in localstorage. This can be accessed whenever the API fails to fetch and can fallback on this data.


5. AI Code Review (with screenshot)

   **What already makes it easy to maintain: there's only one way the region gets applied.** `applyRegion()` is called both for the saved region at startup and for a new choice in the `change` handler. That means the radio button and the `country` attribute can't drift apart, because no code path updates one without the other. If a developer later needs a third effect, such as updating a label, an analytics event, or the URL, they add it in one place and both the restore and change paths pick it up. The helpers around it also have narrow jobs. `readRegion` and `saveRegion` each handle their own storage failure and always return something usable. So someone reading `applyRegion` doesn't have to think about storage errors, and someone changing storage doesn't have to touch the DOM code.

   **One specific improvement: stop keeping the list of regions in two places.**

   Right now the supported regions exist twice: in `REGIONS = ["us", "jp"]` and in the `value` attributes of the radio buttons in your HTML. Say next month's developer adds a UK option by putting `<input type="radio" value="gb">` in the markup. The new button will appear, but clicking it does nothing, because the `change` handler drops any value that isn't in `REGIONS`. There's no error, nothing in the console, and nothing in the HTML pointing to the JS file. That's the most likely bug in this code, and it's the kind that wastes an afternoon.

   You could make the markup the single source of truth:

   ```javascript
   const releasePanel = document.querySelector("app-release");
   const regionControl = document.querySelector("#release-control");

   // The radio buttons define which regions exist. The one marked `checked`
   // in the HTML is the default.
   const radios = regionControl
      ? [...regionControl.querySelectorAll('input[type="radio"]')]
      : [];
   const REGIONS = radios.map((radio) => radio.value);
   const DEFAULT_REGION =
      radios.find((radio) => radio.defaultChecked)?.value ?? REGIONS[0];
   ```

   Everything else stays the same. Adding a region becomes a one-file change, at least on the page side.

   **Benefit:** To extend it, you edit one place, and the JS can't disagree with what the user actually sees. The allowlist check still protects you from stale or tampered localStorage values. It just checks against the real buttons now, not a copy of them.

   **Tradeoff:** The HTML becomes a contract the JS depends on, and that's less visible. A reader of the JS file can no longer see which regions exist. A typo in a `value` attribute, like `"jpn"`, now counts as a valid region and gets passed straight to `<app-release>`, where before the allowlist would have caught it. There's also a hidden rule: one radio should carry `checked` in the HTML, or the default falls back to the first button. If `<app-release>` has its own list of supported countries, it may be the better authority to read from, since the component is what has to actually handle the value.

   **How to verify behavior is unchanged:** these are the cases worth checking, by hand in DevTools or as a test in Playwright or Vitest with jsdom:

   1. Nothing saved: the default radio is checked and `country="us"` is set on the component.
   2. `"jp"` saved in localStorage, then reload: JP is checked and `country="jp"`.
   3. An unknown value saved (`localStorage.setItem("app-release-country", "xx")`): it falls back to the default without an error.
   4. Storage throws (block site data in browser settings, or stub `localStorage.getItem` to throw): the page still works and you see one console warning.
   5. Clicking a region updates the radio, the attribute, and localStorage.
   6. JavaScript disabled: the control stays hidden.
   7. The new check: add a radio to the HTML and confirm clicking it works without touching the JS.

   Cases 1–6 should pass the same before and after the change. That's what tells you it was a refactor and not a behavior change. Case 7 should fail on the old code and pass on the new.

   A minimal Playwright version of case 2:

   ```javascript
   test("restores saved region", async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem("app-release-country", "jp"));
      await page.goto("/");
      await expect(page.locator("app-release")).toHaveAttribute("country", "jp");
      await expect(page.locator('#release-control input[value="jp"]')).toBeChecked();
   });
   ```

   **Context that would sharpen the review:**
   - The HTML for `#release-control`: whether the radios share a `name`, whether one is `checked`, and whether it's a `<fieldset>` with a `<legend>`.
   - Whether `<app-release>` validates `country` itself or has its own list of countries. That decides whether the markup or the component should own the region list.
   - How the script is loaded (`type="module"`, `defer`, or at the end of `<body>`). The code assumes the elements already exist when it runs.

---

   **My (Henry) Evaluation**
   
   Claude said that my applyRegion() only having one way of being used was good. However, it suggested to stop listing regions in two different places, as adding new regions will become tedious for future maintenance. This actually was a good suggestion. Digging deeper, the regions are actually stored in 4 different places: REGIONS in app-release-page.js, radio values in project.njk, STORE_NAMES in app-release.js, and the default US region in DEFAULT_REGION. Unfortunately, since I only showed one file to Claude, it's proposed fix did not cover the entire scope of the issue at hand. I would adopt the suggestion but extend it to include all the locations in which Region is referenced.

## Extra Credit: Project Explorer (SPA)

**Live:** https://henryhw6.netlify.app/projects/explore/ (linked from the top of the [Projects](https://henryhw6.netlify.app/projects/) page)

**Visitor task:** a recruiter looking for experience with a specific tool types it in (for example "Python" or "React") and sees which of my projects use it, with links to each project's page.

**Views:** the search form, and the results at `/projects/explore/?tool=<tool>`. Example shareable result: https://henryhw6.netlify.app/projects/explore/?tool=Python. Opening, refreshing, or pasting that URL into a new tab rebuilds the result. Back and Forward move between the search and results views, and the last search stays in the input. If nothing matches, the heading says so: `No projects use "Rust" yet.`

**Files:** [src/explore.njk](src/explore.njk) (page and form), [src/js/explore.js](src/js/explore.js) (app logic), [src/css/explore.css](src/css/explore.css). The project data is written into the page as JSON at build time from the same `src/projects/*.md` collection as the index, using the `projectData` filter in [eleventy.config.js](eleventy.config.js).

**Implementation notes**
- **Submit handler:** [explore.js:142](src/js/explore.js#L142) listens for the form's `submit` event, calls `event.preventDefault()`, reads the value with `FormData`, rejects a blank value without sending a request, and calls `checkTool()`.
- **The `fetch()` call:** [explore.js:49-54](src/js/explore.js#L49-L54).
  - method: `POST`
  - headers: `{ "Content-Type": "application/json" }`
  - body: `JSON.stringify({ inputs: { tool } })`, for example `{"inputs":{"tool":"Python"}}`
- **Loading and errors:** a `role="status"` line shows `Checking "Python"…` while waiting. [Line 57](src/js/explore.js#L57) checks `response.ok`, because `fetch()` doesn't reject on a 400 or 500. A 400 shows the endpoint's own `error` message. A network failure (`TypeError`) shows "Couldn't reach the server." Either way a **Try again** button reruns the same request without reloading.
- **Updating the result:** the tool the endpoint sends back (`data.inputs.tool`) is passed to `showResults()` ([line 90](src/js/explore.js#L90)), which filters the projects and builds the result cards with `textContent`. The same returned value goes into the URL with `history.pushState` ([line 72](src/js/explore.js#L72)). The `popstate` listener ([line 165](src/js/explore.js#L165)) handles Back/Forward, and [line 175](src/js/explore.js#L175) rebuilds the result when the page is opened with `?tool=` already in the URL.
- **Without `preventDefault()`:** the browser would do the form's default action and navigate to `/projects/explore/?tool=Python` with a full page reload. The `fetch()` would be cut off as the page unloaded, so the POST would probably never finish, the result view and any error message would be lost, and the history entries the app manages would be replaced by an ordinary page load. The reloaded page would only show results because of the startup code that reads `?tool=`.
- **Without JavaScript:** the page shows a note that the search needs JavaScript, with a link to the full [Projects](https://henryhw6.netlify.app/projects/) list. The rest of the site still works through ordinary links.