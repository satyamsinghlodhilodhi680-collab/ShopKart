import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export default function GsapRoute({ children }) {
  const container = useRef(null);
  const location = useLocation();
  const { contextSafe } = useGSAP({ scope: container });

  useGSAP(
    () => {
      const page = container.current?.firstElementChild;
      if (!page) return undefined;

      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          page,
          { autoAlpha: 0, y: 10 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.42,
            ease: "power3.out",
            clearProps: "opacity,transform,visibility",
          }
        );

        const hero = page.querySelector("[data-gsap-hero]");
        if (hero) {
          const heroItems = hero.querySelectorAll("[data-gsap-hero-item]");
          if (heroItems.length) {
            gsap.fromTo(
              heroItems,
              { autoAlpha: 0, y: 16 },
              {
                autoAlpha: 1,
                y: 0,
                duration: 0.62,
                stagger: 0.1,
                ease: "power3.out",
                delay: 0.08,
                clearProps: "opacity,transform,visibility",
              }
            );
          }
          const heroImage = hero.querySelector("[data-gsap-hero-image]");
          if (heroImage) {
            gsap.fromTo(
              heroImage,
              { autoAlpha: 0, x: 18 },
              {
                autoAlpha: 1,
                x: 0,
                duration: 0.7,
                ease: "power3.out",
                delay: 0.2,
                clearProps: "opacity,transform,visibility",
              }
            );
          }
        }

        page.querySelectorAll("[data-gsap-reveal]").forEach((element) => {
          const reveal = gsap.fromTo(
            element,
            { autoAlpha: 0, y: 18 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.58,
              ease: "power3.out",
              clearProps: "opacity,transform,visibility",
              paused: true,
              immediateRender: false,
            }
          );
          ScrollTrigger.create({
            trigger: element,
            start: "top 88%",
            once: true,
            toggleActions: "play none none none",
            animation: reveal,
          });
        });
      });

      return () => media.revert();
    },
    { scope: container, dependencies: [location.pathname], revertOnUpdate: true }
  );

  useEffect(() => {
    const animateItems = contextSafe((scope) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const selector = "[data-gsap-item], [role='alert'], [role='status']";
      const items = [
        ...(scope.matches?.(selector) ? [scope] : []),
        ...scope.querySelectorAll(selector),
      ];
      items.filter((item) => !item.hasAttribute("data-gsap-animated")).forEach((item) => {
        item.dataset.gsapAnimated = "true";
        const index = Array.from(item.parentElement?.querySelectorAll("[data-gsap-item]") || []).indexOf(item);
        gsap.fromTo(
          item,
          { autoAlpha: 0, y: 12 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.45,
            delay: Math.min(index, 7) * 0.045,
            ease: "power2.out",
            clearProps: "opacity,transform,visibility",
          }
        );
      });
    });

    animateItems(container.current);
    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) animateItems(node);
        });
      });
    });
    observer.observe(container.current, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [contextSafe]);

  return (
    <div ref={container} className="gsap-route">
      {children}
    </div>
  );
}
