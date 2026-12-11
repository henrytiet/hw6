//explore.js

const ENDPOINT = "https://api.oq-134b.site/validate-inputs";

const form = document.getElementById("explore-form");
const input = document.getElementById("tool");
const statusEl = document.getElementById("explore-status");
const errorBox = document.getElementById("explore-error");
const errorText = document.getElementById("explore-error-text");
const retryButton = document.getElementById("explore-retry");
const results = document.getElementById("results");
const resultsHeading = document.getElementById("results-heading");
const resultsList = document.getElementById("results-list");
const backButton = document.getElementById("explore-back");


const projects = JSON.parse(document.getElementById("project-data").textContent);

let lastTool = "";
let lastMode = "push";
let controller = null;

async function checkTool(tool, mode) {
    lastTool = tool;
    lastMode = mode;

    controller?.abort();
    controller = new AbortController();

    errorBox.hidden = true;
    statusEl.textContent = 'Checking "${tool}"...';
    
    try {
        const response = await fetch(ENDPOINT, {
            method: "POST",
            headers: {body: "application/json" },
            body: JSON.stringify({ inputs: { tool }}),
            signal: controller.signal
        });

        if (!response.ok) {
            const body = await response.json().catch( () => ({}));
            throw new Error(body.error ?? 'Request failed (${response.status})');
        }

        const data = await response.json();
        const confirmed = data.inputs.tool;

        showResults(confirmed);
        statusEl.textContent = "";

        const url = '?tool=${encodeURIComponent(confirmed)}';
        if (mode === "push") history.pushState({ tool: confirmed }, "", url);
        else history.replaceState({ tool: confirmed }, "", url);
    } catch (error) {
        if (err.name === "AbortError") return;
        statusEl.textContent = "";

        errorText.textContent = err instanceof TypeError
            ? "Couldn't reach the server. Check your connection."
            : err.message;
        errorBox.hidden = false;
    }
}


function showResults(tool) {
    const needle = tool.toLowerCase();
    const matches = projects.filter((p) => p.tools.some((t) => t.toLowerCase() === needle));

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
        article.append(h3, summary);
        li.append(article);
        resultsList.append(li);
    }

    resultsHeading.textContent = matches.length
        ? '${matches.length} project${matches.length === 1 ? "" : "s"} using ${tool}'
        : 'No projects use "${tool}" yet';
    
    input.value = tool;
    results.hidden = false;
    resultsHeading.focus();
}

function showSearch() {
    results.hidden = true;
    errorBox.hidden = true;
    statusEl.textContent = "";
    input.focus();
}

form.addEventListener("submit", (event) => {
    event.preventDefault();
    const tool = new FormData(form).get("tool").trim();
    checkTool(tool, "push");
});

retryButton.addEventListener("click", () => checkTool(lastTool, lastMode));
backButton.addEventListener("click", () => {
    history.pushState({}, "", location.pathname);
    showSearch();
});

window.addEventListener("popstate", (event) => {
    const tool = event.state?.tool;
    if (tool) showResults(tool);
    else showSearch();
});

const startTool = new URLSearchParams(location.search).get("tool");
if (startTool) checkTool(startTool.trim(), "replace");