import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

export default function AnimatedStat({ value, className }) {
  const valueRef = useRef(null);

  useGSAP(
    () => {
      const match = String(value).match(/^([^0-9]*)([\d,]+)(.*)$/);
      if (!match) return undefined;

      const target = Number(match[2].replaceAll(",", ""));
      if (!Number.isFinite(target)) return undefined;

      const prefix = match[1];
      const suffix = match[3];
      const counter = { value: 0 };
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(counter, {
          value: target,
          duration: 0.72,
          ease: "power2.out",
          onUpdate: () => {
            if (valueRef.current) {
              valueRef.current.textContent = `${prefix}${Math.round(counter.value).toLocaleString("en-IN")}${suffix}`;
            }
          },
        });
      });
      return () => media.revert();
    },
    { scope: valueRef, dependencies: [value], revertOnUpdate: true }
  );

  return (
    <p ref={valueRef} className={className}>
      {value}
    </p>
  );
}
