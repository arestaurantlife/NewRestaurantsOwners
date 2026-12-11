import { useEffect } from "react";

/**
 * Apple-style scroll reveal: every <section> inside <main> that starts below the
 * fold glides up and fades in once as it scrolls into view. State lives in a
 * `data-reveal` attribute (React never rewrites it), sections already on screen are
 * left untouched, and nothing is hidden for reduced-motion visitors or while the
 * page editor is open (`main[data-no-reveal]`).
 */
const ScrollReveal = () => {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.reveal = "shown";
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0 },
    );

    const scan = () => {
      document.querySelectorAll<HTMLElement>("main:not([data-no-reveal]) section:not([data-reveal])").forEach((el) => {
        if (el.parentElement?.closest("section")) return; // only outermost sections move
        if (el.getBoundingClientRect().top < window.innerHeight) {
          el.dataset.reveal = "shown";
          return;
        }
        el.dataset.reveal = "hidden";
        io.observe(el);
      });
    };

    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(scan);
    };
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
      io.disconnect();
    };
  }, []);

  return null;
};

export default ScrollReveal;
