/*
 * The opening plays every time someone arrives. Whether it should has to be known before the first paint, or the page
 * would flash up ahead of it. So a line of script at the top of the page decides, and keeps the page blank until the
 * opening has loaded and takes over. If it never does, the page comes back by itself after a few seconds.
 *
 * Not for a link straight to a tab, for someone stepping back from a page they went on to, for anyone who has asked for
 * less motion, or for crawlers, which should see the page.
 */
export const BLANK = "opening-blank";

export const DECIDE = `try {
  var came = performance.getEntriesByType("navigation")[0];
  if ((!location.hash || location.hash === "#identity") && !(came && came.type === "back_forward") && !matchMedia("(prefers-reduced-motion: reduce)").matches && !/bot|crawl|spider|preview|lighthouse/i.test(navigator.userAgent)) {
    var blank = document.createElement("style"); blank.id = "${BLANK}";
    blank.textContent = "@keyframes back{to{visibility:visible}} body{visibility:hidden;animation:back 0s 7s forwards}";
    document.head.append(blank);
  }
} catch (e) {}`;
