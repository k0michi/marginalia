import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { samePageHash } from "~/lib/hashLink";

/**
 * Sends every link within the page through the router, so that each jump is a history entry
 * of its own whose scroll position back and forward restore, and scrolls to the target smoothly
 * (instantly under reduced motion) so that it is clear the page did not change.
 *
 * A plain `<a href="#…">` would be a browser navigation the router does not track: all such
 * entries share one scroll position, so going back lands in the wrong place.
 */
export function useSamePageLinks() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!link || link.hasAttribute("download")) return;
      const target = link.getAttribute("target");
      if (target && target !== "_self") return;
      const hash = samePageHash(link.getAttribute("href")!, window.location);
      if (!hash) return;
      const element = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (!element) return;

      // Runs before React Router's own link handler, which skips a prevented click.
      event.preventDefault();
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (hash === window.location.hash) {
        element.scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
        return;
      }
      // The router scrolls to the hash only after the page has rendered again, which can take
      // a while, so a smooth scroll starts here, before the render holds up the page. It has not
      // moved yet when the router saves the position of the entry being left. The root's scroll
      // behaviour keeps the router's own scroll to the same place smooth too, and is reset once
      // the navigation has rendered (below). An instant scroll would move at once, so under
      // reduced motion the router does it alone.
      const { pathname, search } = window.location;
      if (smooth) {
        document.documentElement.style.scrollBehavior = "smooth";
        element.scrollIntoView();
      }
      navigate({ pathname, search, hash });
    }
    window.addEventListener("click", onClick, { capture: true });
    return () => window.removeEventListener("click", onClick, { capture: true });
  }, [navigate]);

  // Passive effects run after the router's scroll, so restoring a position on back or forward
  // stays instant.
  useEffect(() => {
    document.documentElement.style.scrollBehavior = "";
  }, [location]);
}
