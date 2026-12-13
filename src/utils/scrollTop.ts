// The app scrolls inside .page-content (not the browser window), so
// "go to top" has to scroll that container. Used when Edit is clicked so
// the form at the top of the page comes into view.
export function scrollPageTop() {
  document
    .querySelector(".page-content")
    ?.scrollTo({ top: 0, behavior: "smooth" });
  window.scrollTo({ top: 0, behavior: "smooth" });
}
