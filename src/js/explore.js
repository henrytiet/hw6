/*
  explore.js: the project explorer at /projects/explore/ (extra credit SPA).

  Two views, switched without reloading the page:
    Search   /projects/explore/             the form
    Results  /projects/explore/?tool=Python  projects that use that tool

  On submit, the tool is POSTed as JSON to the course endpoint. The value the
  endpoint sends back is what gets filtered on and put in the URL, so the
  results view can be shared, refreshed, and reached with Back/Forward.
*/

const ENDPOINT = "https://api.oq-134b.site/validate-inputs";

const form = document.getElementById("explore-form");
const input = document.getElementById("tool");
const statusEl = document.getElementById("explore-status");
const errorBox = document.getElementById("explore-error");
const errorText = document.getElementById("explore-error-text");
const retryButton = document.getElementById("explore-retry");
const noJsNote = document.getElementById("explore-nojs");
const results = document.getElementById("results");
const resultsHeading = document.getElementById("results-heading");
const resultsList = document.getElementById("results-list");
const backButton = document.getElementById("explore-back");

// Written into the page at build time from src/projects/*.md
const projects = JSON.parse(document.getElementById("project-data").textContent);

let lastTool = "";
let lastMode = "push";
let controller = null;

// Sends the tool to the endpoint, then shows the results view.
// mode "push" adds a history entry (a new search); "replace" doesn't
// (opening a shared ?tool= link, or retrying).
async function checkTool(tool, mode) {
    lastTool = tool;
    lastMode = mode;

    // A newer search replaces one that's still running.
    controller?.abort();
    controller = new AbortController();

    errorBox.hidden = true;
    statusEl.textContent = `Checking "${tool}"…`;

    try {
        const response = await fetch(ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ inputs: { tool } }),
            signal: controller.signal
        });

        // fetch() doesn't reject on 400 or 500, so check the status here.
        if (!response.ok) {
            const body = await response.json().catch(() => ({}));
            throw new Error(body.error ?? `The server answered with HTTP status ${response.status}.`);
        }

        const data = await response.json();
        const confirmed = data?.inputs?.tool;
        if (typeof confirmed !== "string" || confirmed.trim() === "") {
            throw new Error("The server's response didn't include the tool.");
        }

        statusEl.textContent = "";
        showResults(confirmed);

        const url = `?tool=${encodeURIComponent(confirmed)}`;
        if (mode === "push") history.pushState({ tool: confirmed }, "", url);
        else history.replaceState({ tool: confirmed }, "", url);
    } catch (err) {
        if (err.name === "AbortError") return;
        console.error("Project search failed.", err);
        statusEl.textContent = "";

        errorText.textContent = err instanceof TypeError
            ? "Couldn't reach the server. Check your connection and try again."
            : `Couldn't search for "${tool}". ${err.message}`;
        retryButton.hidden = false;
        errorBox.hidden = false;
        retryButton.focus();
    }
}

// Results view: projects with a tool that contains the search text,
// so "react" finds "React Native". Text is set with textContent only.
function showResults(tool) {
    const needle = tool.trim().toLowerCase();
    const matches = projects.filter((p) =>
        p.tools.some((t) => t.toLowerCase().includes(needle))
    );

    resultsList.replaceChildren();
    for (const p of matches) {
        const li = document.createElement("li");
        const article = document.createElement("article");

        const h3 = document.createElement("h3");
        const link = document.createElement("a");
        link.href = p.url;
        link.textContent = p.title;
        h3.append(link);

        const summary = document.createElement("p");
        summary.textContent = p.summary;

        const tags = document.createElement("ul");
        tags.className = "tag-list";
        tags.setAttribute("aria-label", "Tools");
        for (const t of p.tools) {
            const tag = document.createElement("li");
            tag.textContent = t;
            tags.append(tag);
        }

        article.append(h3, summary, tags);
        li.append(article);
        resultsList.append(li);
    }

    resultsHeading.textContent = matches.length
        ? `${matches.length} project${matches.length === 1 ? "" : "s"} using ${tool}`
        : `No projects use "${tool}" yet. Try another tool, or browse all projects.`;

    input.value = tool; // keep the search in the box for the next search
    errorBox.hidden = true;
    results.hidden = false;
    resultsHeading.focus();
}

// Search view. The last search stays in the input.
function showSearch() {
    results.hidden = true;
    errorBox.hidden = true;
    statusEl.textContent = "";
    input.focus();
}

form.addEventListener("submit", (event) => {
    event.preventDefault(); // stay on this page; JavaScript handles the search
    const tool = String(new FormData(form).get("tool") ?? "").trim();
    if (!tool) {
        errorText.textContent = "Type a tool to search for, like Python.";
        retryButton.hidden = true; // nothing to retry
        errorBox.hidden = false;
        input.focus();
        return;
    }
    checkTool(tool, "push");
});

retryButton.addEventListener("click", () => {
    if (lastTool) checkTool(lastTool, lastMode);
});

backButton.addEventListener("click", () => {
    history.pushState({}, "", location.pathname);
    showSearch();
});

// Back/Forward: show the view that matches the history entry.
window.addEventListener("popstate", (event) => {
    const tool = event.state?.tool;
    if (tool) showResults(tool);
    else showSearch();
});

// JavaScript is running, so the "needs JavaScript" note isn't needed.
noJsNote.hidden = true;

// Opening a shared or refreshed results URL rebuilds that view.
const startTool = new URLSearchParams(location.search).get("tool")?.trim();
if (startTool) checkTool(startTool, "replace");
