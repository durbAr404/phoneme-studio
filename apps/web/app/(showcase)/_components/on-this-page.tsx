"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";

type Item = readonly [id: string, label: string];

/** Space kept above a section when it is scrolled to: matches `scroll-mt-28` (7rem = 112px) on each section. */
const OFFSET = 112;

/**
 * Table of contents for long pages.
 * - Clicking an entry scrolls its section to the top of the screen (just under the navbar).
 * - The entry for the section at the top of the screen gets a green (primary) underline.
 */
export function OnThisPage({ items }: { items: readonly Item[] }) {
  const [active, setActive] = useState<string>(items[0]?.[0] ?? "");
  // After a click, keep that entry underlined until the reader scrolls by hand.
  const locked = useRef<string | null>(null);

  const update = useCallback(() => {
    if (locked.current) return;
    let current = items[0]?.[0] ?? "";
    for (const [id] of items) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= OFFSET + 8) current = id;
    }
    setActive(current);
  }, [items]);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const release = () => {
      locked.current = null;
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchmove", release, { passive: true });
    window.addEventListener("keydown", release);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchmove", release);
      window.removeEventListener("keydown", release);
    };
  }, [update]);

  function go(event: MouseEvent<HTMLAnchorElement>, id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    event.preventDefault();
    locked.current = id;
    setActive(id);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - OFFSET,
      behavior: reduceMotion ? "auto" : "smooth",
    });
    history.replaceState(null, "", `#${id}`);
  }

  return (
    <nav aria-label="On this page" className="hidden lg:block">
      <ul className="sticky top-28 space-y-1 text-[15px]">
        {items.map(([id, label]) => {
          const isActive = id === active;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={(event) => go(event, id)}
                aria-current={isActive ? "location" : undefined}
                className={`block rounded-lg px-3 py-1.5 hover:bg-sunken hover:text-ink ${
                  isActive
                    ? "font-medium text-ink underline decoration-primary decoration-2 underline-offset-[6px]"
                    : "text-ink-soft"
                }`}
              >
                {label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}