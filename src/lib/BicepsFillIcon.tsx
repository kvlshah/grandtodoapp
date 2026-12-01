"use client";

import type { IconProps } from "@phosphor-icons/react";
import { forwardRef, useId } from "react";

/**
 * Solid flexed-biceps glyph for the rail. Phosphor has no biceps, so this fills the
 * outline of Lucide's BicepsFlexed and cuts the muscle crease out with a mask.
 */
export const BicepsFillIcon = forwardRef<SVGSVGElement, IconProps>(function BicepsFillIcon(
  // `weight` is accepted for API parity with Phosphor icons; this glyph is always solid.
  { size = 24, color = "currentColor", weight: _weight, mirrored, style, ...rest },
  ref,
) {
  void _weight;
  const mask = useId();
  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      style={{ ...(mirrored ? { transform: "scaleX(-1)" } : null), ...style }}
      aria-hidden
      {...rest}
    >
      <defs>
        <mask id={mask}>
          <rect width="24" height="24" fill="#fff" />
          <path d="M15.6 14.4a5.4 5.4 0 0 0-8.2 2.1" stroke="#000" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        </mask>
      </defs>
      <path
        mask={`url(#${mask})`}
        d="M12.4 12.6A5.4 5.4 0 0 1 22.8 15c0 4.3-4.3 7.6-9.8 7.6-4.2 0-8.4-.85-10.75-2.6-.5-.37-.75-.97-.74-1.6C1.6 12.5 2.2 1.4 10 1.4a3.6 3.6 0 0 1 3.6 3.6 2.6 2.6 0 0 1-2.6 2.6c-.3 0-.55-.03-.78-.08C8.7 9.2 10.1 13 8.6 15.2Z"
      />
    </svg>
  );
});
