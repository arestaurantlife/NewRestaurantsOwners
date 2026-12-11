import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

export const PAGE_FADE_MS = 450;

/**
 * Fades the new page in whenever the path changes. Opacity only (no transform),
 * so fixed headers and dialogs inside keep their positioning; pages are not remounted.
 */
const PageFade = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el?.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const anim = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: PAGE_FADE_MS, easing: "ease-out" });
    return () => anim.cancel();
  }, [pathname]);

  return <div ref={ref} data-testid="page-fade">{children}</div>;
};

export default PageFade;
