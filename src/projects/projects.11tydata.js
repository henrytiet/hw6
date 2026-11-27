// projects.11tydata.js: settings shared by every Markdown file in src/projects/.
// Each entry only needs its own front matter and body; this file gives all of
// them the same detail template and a URL based on the file name:
//   src/projects/wasu.md  ->  /projects/wasu/
export default {
    layout: "layouts/project.njk",
    mainClass: "boulder",
    permalink: "/projects/{{ page.fileSlug }}/",
    eleventyComputed: {
        pageTitle: (data) => `${data.title} | Projects | Henry Tiet`,
        description: (data) => data.summary
    }
};
