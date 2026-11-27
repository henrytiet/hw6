// site.js: site-wide data every template can read as `site`.
// Edit the nav here once and every page's header changes after a rebuild.
export default {
    author: "Henry Tiet",
    year: 2026,
    nav: [
        { label: "Home", url: "/" },
        { label: "Projects", url: "/projects/" },
        { label: "Resume", url: "/resume/" },
        { label: "Contact", url: "/contact/" },
        { label: "Experiments", url: "/experiments/" }
    ],
    social: [
        { label: "GitHub", url: "https://github.com/henrytiet" },
        { label: "LinkedIn", url: "https://www.linkedin.com/in/henry-tiet" }
    ]
};
