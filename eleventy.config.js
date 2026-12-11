// eleventy.config.js: one build produces the whole portfolio.
//   Source:  src/    (pages, layouts, project entries, CSS, JS, images)
//   Output:  _site/  (upload this folder to any static host)
import { HtmlBasePlugin } from "@11ty/eleventy";

export default function (eleventyConfig) {
    // Copy styles, scripts, and images to the output unchanged.
    eleventyConfig.addPassthroughCopy("src/css");
    eleventyConfig.addPassthroughCopy("src/js");
    eleventyConfig.addPassthroughCopy("src/images");

    // Links in the templates are root-relative ("/projects/"). If the site is
    // ever hosted in a subfolder, build with --pathprefix=/folder/ and this
    // plugin rewrites every URL in the generated HTML. No domain is hard-coded.
    eleventyConfig.addPlugin(HtmlBasePlugin);

    // The Projects collection: every Markdown file in src/projects/, sorted by
    // the "order" field in its front matter. The homepage, the projects index,
    // and the detail pages all read from this one list.
    eleventyConfig.addCollection("projects", function (collectionApi) {
        return collectionApi
            .getFilteredByGlob("src/projects/*.md")
            .sort((a, b) => (a.data.order ?? 99) - (b.data.order ?? 99));
    });

    // Project explorer (/projects/explore/): every tool used across the
    // projects, without duplicates, sorted A-Z.
    eleventyConfig.addFilter("toolList", function (projects) {
        const tools = new Set(projects.flatMap((project) => project.data.tools ?? []));
        return [...tools].sort((a, b) => a.localeCompare(b));
    });

    // Project explorer: the fields explore.js needs, as JSON for a
    // <script type="application/json"> block. "<" is escaped so no text
    // in a project can close the script tag early.
    eleventyConfig.addFilter("projectData", function (projects) {
        const data = projects.map((project) => ({
            title: project.data.title,
            summary: project.data.summary,
            tools: project.data.tools ?? [],
            url: project.url
        }));
        return JSON.stringify(data).replace(/</g, "\\u003c");
    });

    // "2026-11" -> "Nov 2026" for project dates.
    eleventyConfig.addFilter("monthYear", function (value) {
        const [year, month] = String(value).split("-").map(Number);
        const date = new Date(Date.UTC(year, (month || 1) - 1, 1));
        return date.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
    });

    return {
        dir: {
            input: "src",
            includes: "_includes", // src/_includes: layouts and partials
            data: "_data",         // src/_data: site-wide data (nav links)
            output: "_site"
        },
        markdownTemplateEngine: "njk",
        htmlTemplateEngine: "njk"
    };
}
