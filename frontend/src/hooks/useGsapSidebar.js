import { useGSAP } from "@gsap/react";
import gsap from "gsap";

export default function useGsapSidebar(sidebarRef) {
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          sidebarRef.current,
          { autoAlpha: 0, x: -14 },
          {
            autoAlpha: 1,
            x: 0,
            duration: 0.5,
            ease: "power3.out",
            clearProps: "opacity,transform,visibility",
          }
        );
        gsap.fromTo(
          sidebarRef.current.querySelectorAll("nav a"),
          { autoAlpha: 0, y: 7 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.36,
            stagger: 0.045,
            delay: 0.12,
            ease: "power2.out",
            clearProps: "opacity,transform,visibility",
          }
        );
      });
      return () => media.revert();
    },
    { scope: sidebarRef }
  );
}
