import { useEffect, useRef } from "react";

/**
 * Lazy loading: when this element scrolls into view, `onVisible` loads the next page.
 * It is armed only while `enabled` is true (more rows exist and no page is in flight), so one
 * page loads at a time. Each new page re-arms it, so a short list keeps loading until it fills
 * its container.
 */
export function LoadMoreSentinel({
  enabled,
  onVisible,
}: {
  enabled: boolean;
  onVisible: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onVisibleRef = useRef(onVisible);

  useEffect(() => {
    onVisibleRef.current = onVisible;
  }, [onVisible]);

  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onVisibleRef.current();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled]);

  return <div ref={ref} aria-hidden className="col-span-full h-px" />;
}
