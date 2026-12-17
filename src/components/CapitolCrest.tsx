import React from "react";
import { cn } from "@/lib/utils";

/**
 * Vector recreation of the CAPITOL emblem shown on the top-right of the attached character sheet:
 * - Outer circular seal with "• CAPITOL •" curved lettering
 * - Stylized geometric Capitol eagle with fanned wings holding central arrows
 * - Laurel wreath branches around the lower ring
 * - Bottom circular medallion with crown + "C"
 */
export function CapitolCrest({
  className,
  inkColor = "currentColor",
  fillBg = "transparent",
}: {
  className?: string;
  inkColor?: string;
  fillBg?: string;
}) {
  return (
    <svg
      viewBox="0 0 220 245"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("select-none", className)}
      aria-label="Brasão da Capital"
      role="img"
    >
      <defs>
        <path
          id="capitolTopArc"
          d="M 38,110 A 72,72 0 1,1 182,110"
        />
      </defs>

      {/* Main Seal Outer & Inner Rings */}
      <circle
        cx="110"
        cy="110"
        r="96"
        fill={fillBg}
        stroke={inkColor}
        strokeWidth="4.5"
      />
      <circle
        cx="110"
        cy="110"
        r="90"
        stroke={inkColor}
        strokeWidth="1.5"
      />
      <circle
        cx="110"
        cy="110"
        r="60"
        stroke={inkColor}
        strokeWidth="3"
      />

      {/* Curved "• CAPITOL •" text along top arc */}
      <text
        fill={inkColor}
        fontSize="21"
        fontWeight="800"
        fontFamily="'Barlow Condensed', 'Cinzel', sans-serif"
        letterSpacing="5.5"
      >
        <textPath
          href="#capitolTopArc"
          startOffset="50%"
          textAnchor="middle"
        >
          • CAPITOL •
        </textPath>
      </text>

      {/* Geometric Eagle Emblem inside center circle */}
      {/* Left Wing Feathers */}
      <g fill={inkColor}>
        <polygon points="56,95 96,95 96,101 58,102" />
        <polygon points="59,105 96,103 96,108 63,111" />
        <polygon points="64,115 96,110 96,115 70,120" />
        <polygon points="71,124 96,117 96,122 79,129" />
        <polygon points="81,132 97,124 98,128 88,136" />

        {/* Right Wing Feathers */}
        <polygon points="164,95 124,95 124,101 162,102" />
        <polygon points="161,105 124,103 124,108 157,111" />
        <polygon points="156,115 124,110 124,115 150,120" />
        <polygon points="149,124 124,117 124,122 141,129" />
        <polygon points="139,132 123,124 122,128 132,136" />

        {/* Eagle Upper Arch Shoulders */}
        <path d="M58,92 C66,73 84,65 98,74 L98,92 Z" />
        <path d="M162,92 C154,73 136,65 122,74 L122,92 Z" />

        {/* Eagle Head & Torso Pillar */}
        <path d="M104,68 L113,68 L118,73 L114,76 L114,132 L104,132 Z" />
        {/* Tail Base */}
        <polygon points="99,135 121,135 126,148 94,148" />
      </g>

      {/* Crossed Arrows at Talons */}
      <g stroke={inkColor} strokeWidth="2.2" strokeLinecap="round">
        <line x1="84" y1="145" x2="136" y2="131" />
        <line x1="84" y1="131" x2="136" y2="145" />
        <line x1="82" y1="138" x2="138" y2="138" />
      </g>

      {/* Lower Laurel Wreath Left & Right */}
      <g fill={inkColor}>
        {/* Left Laurel Leaves */}
        <ellipse cx="38" cy="126" rx="6" ry="2.8" transform="rotate(-55 38 126)" />
        <ellipse cx="42" cy="140" rx="6.5" ry="2.8" transform="rotate(-42 42 140)" />
        <ellipse cx="49" cy="153" rx="6.5" ry="2.8" transform="rotate(-30 49 153)" />
        <ellipse cx="59" cy="165" rx="6.5" ry="2.8" transform="rotate(-18 59 165)" />
        <ellipse cx="71" cy="175" rx="6.5" ry="2.8" transform="rotate(-8 71 175)" />
        <ellipse cx="84" cy="182" rx="6" ry="2.6" transform="rotate(5 84 182)" />

        <ellipse cx="47" cy="131" rx="5.5" ry="2.5" transform="rotate(25 47 131)" />
        <ellipse cx="53" cy="144" rx="5.5" ry="2.5" transform="rotate(35 53 144)" />
        <ellipse cx="61" cy="156" rx="5.5" ry="2.5" transform="rotate(45 61 156)" />
        <ellipse cx="72" cy="166" rx="5.5" ry="2.5" transform="rotate(55 72 166)" />

        {/* Right Laurel Leaves */}
        <ellipse cx="182" cy="126" rx="6" ry="2.8" transform="rotate(55 182 126)" />
        <ellipse cx="178" cy="140" rx="6.5" ry="2.8" transform="rotate(42 178 140)" />
        <ellipse cx="171" cy="153" rx="6.5" ry="2.8" transform="rotate(30 171 153)" />
        <ellipse cx="161" cy="165" rx="6.5" ry="2.8" transform="rotate(18 161 165)" />
        <ellipse cx="149" cy="175" rx="6.5" ry="2.8" transform="rotate(8 149 175)" />
        <ellipse cx="136" cy="182" rx="6" ry="2.6" transform="rotate(-5 136 182)" />

        <ellipse cx="173" cy="131" rx="5.5" ry="2.5" transform="rotate(-25 173 131)" />
        <ellipse cx="167" cy="144" rx="5.5" ry="2.5" transform="rotate(-35 167 144)" />
        <ellipse cx="159" cy="156" rx="5.5" ry="2.5" transform="rotate(-45 159 156)" />
        <ellipse cx="148" cy="166" rx="5.5" ry="2.5" transform="rotate(-55 148 166)" />
      </g>

      {/* Bottom Medallion ("C" + Mini Crown) */}
      <circle
        cx="110"
        cy="206"
        r="27"
        fill="var(--sheet-paper, #F3EFE4)"
        stroke={inkColor}
        strokeWidth="3.5"
      />
      <circle
        cx="110"
        cy="206"
        r="22"
        fill="none"
        stroke={inkColor}
        strokeWidth="1.3"
      />
      {/* Mini Crown inside medallion */}
      <polygon
        points="103,194 106,189 110,193 114,189 117,194"
        fill={inkColor}
      />
      <text
        x="110"
        y="219"
        textAnchor="middle"
        fill={inkColor}
        fontSize="26"
        fontWeight="800"
        fontFamily="'Barlow Condensed', sans-serif"
      >
        C
      </text>
      <circle cx="96" cy="208" r="1.8" fill={inkColor} />
      <circle cx="124" cy="208" r="1.8" fill={inkColor} />
    </svg>
  );
}
