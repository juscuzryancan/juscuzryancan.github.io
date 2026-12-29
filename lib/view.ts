// Who gets the text version (/text/, built by scripts/build-text.mjs) instead of this page.
//
// The script runs in <head>, before anything is drawn. A visitor's own choice wins: the
// "Go to plain site" and "3D version" links save it. Without one, everyone gets 3D, phones
// included, except with reduced motion or on a screen too short for a 3D section. It only
// ever leaves the front page, and only in production: `next dev` doesn't serve /text/.
// Search engines and link previews are never sent away, so the front page stays the main result.
//
// window.toText(true) is called when 3D can't run or fails (components/three-d-provider.tsx),
// which overrides a saved choice of 3D.

declare global {
  interface Window {
    /** Goes to the text version; unless `failed`, not if the visitor chose 3D. True if leaving. */
    toText?: (failed?: boolean) => boolean
  }
}

const UNSUITED = "(prefers-reduced-motion: reduce), (max-height: 32em)"

// Google's renderer usually has no GPU, so without this it would count as a failed device.
const CRAWLER = "bot|crawl|spider|slurp|lighthouse|inspectiontool|facebookexternalhit|preview"

export const VIEW_SCRIPT = `(function(){
var choice = new URLSearchParams(location.search).get("view")
function save(v){ try { localStorage.setItem("view", v) } catch (e) {} }
if (choice === "3d" || choice === "text") save(choice)
else try { choice = localStorage.getItem("view") } catch (e) {}
addEventListener("click", function(e){
  var link = e.target.closest && e.target.closest("[data-view]")
  if (link) save(link.getAttribute("data-view"))
})
window.toText = function(failed){
  if (${process.env.NODE_ENV !== "production"} || (choice === "3d" && !failed) || location.pathname !== "/" || /${CRAWLER}/i.test(navigator.userAgent)) return false
  var at = location.hash.slice(1).replace(/^job-.*/, "experience").replace(/^project-.*/, "projects")
  location.replace("/text/" + (/^(about|experience|skills|projects)$/.test(at) ? at : ""))
  return true
}
if (choice === "text" || matchMedia("${UNSUITED}").matches) window.toText()
})()`
