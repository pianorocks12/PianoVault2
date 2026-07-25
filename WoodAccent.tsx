/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { getThemeById } from "../themes";

interface WoodAccentProps {
  themeId: string;
  opacity?: number; // Overrides the default opacity
  woodGrainOpacity?: number; // Explicit wood grain opacity
  className?: string; // Additional classes for placement
  variant?: "full" | "border-top" | "header" | "radial-flare";
  patternOverride?: string;
  accentColorOverride?: string;
}

export default function WoodAccent({ 
  themeId, 
  opacity, 
  woodGrainOpacity,
  className = "", 
  variant = "full",
  patternOverride,
  accentColorOverride
}: WoodAccentProps) {
  const theme = getThemeById(themeId);
  const grain = { ...(theme.woodGrain || { patternType: "concert-ebony", opacity: 0.05, color1: "#E5C185", color2: "#8A6A4A" }) };
  
  if (patternOverride && patternOverride !== "inherit") {
    grain.patternType = patternOverride as any;
    // Map colors from standard premium themes for accuracy
    const patternThemeMap: Record<string, { c1: string, c2: string }> = {
      "concert-ebony": { c1: "#D4AF37", c2: "#F3CD5F" },
      "rosewood": { c1: "#5A2225", c2: "#CD9D64" },
      "walnut": { c1: "#513D2F", c2: "#C59B6D" },
      "macassar": { c1: "#392A21", c2: "#E5C185" },
      "bubinga": { c1: "#6F2222", c2: "#D36C45" },
      "koa": { c1: "#573D1E", c2: "#D97706" },
      "cherry": { c1: "#D6BFB1", c2: "#A63A2B" },
      "birdseye": { c1: "#E2D9CD", c2: "#CCA772" },
      "satin-maple": { c1: "#E8DEC9", c2: "#C19E6D" },
      "mahogany": { c1: "#4F261F", c2: "#C59755" },
      "claro-walnut": { c1: "#3D2B21", c2: "#A87C53" },
      "olive-ash": { c1: "#D2CCA9", c2: "#878E65" },
      "santos-rosewood": { c1: "#4E2121", c2: "#AD4F4F" }
    };
    
    const colors = patternThemeMap[patternOverride];
    if (colors) {
      grain.color1 = colors.c1;
      grain.color2 = colors.c2;
    }
  }

  if (accentColorOverride) {
    grain.color2 = accentColorOverride;
  }

  const resolvedOpacity = woodGrainOpacity ?? opacity ?? grain.opacity;

  // Render a decorative top border with the grain colors
  if (variant === "border-top") {
    return (
      <div 
        className={`absolute top-0 left-0 right-0 h-1.5 transition-all duration-700 overflow-hidden rounded-t-xl ${className}`}
        style={{
          background: `linear-gradient(90deg, ${grain.color1}, ${grain.color2 || grain.color1}, ${grain.color1})`,
          opacity: 0.85
        }}
      >
        {/* Underlay a tiny grain line on the border itself */}
        <div className="w-full h-full opacity-30 bg-[linear-gradient(45deg,rgba(0,0,0,0.3)_25%,transparent_25%,transparent_50%,rgba(0,0,0,0.3)_50%,rgba(0,0,0,0.3)_75%,transparent_75%,transparent)] bg-[length:8px_8px]" />
      </div>
    );
  }

  // Draw procedural vector grain
  const renderGrainPaths = () => {
    const c1 = grain.color1;
    const c2 = grain.color2 || "#ffffff";

    switch (grain.patternType) {
      case "rosewood":
      case "santos-rosewood":
        return (
          <g stroke={c1} strokeWidth="1" fill="none">
            {/* Elegant vertical wavy ribbons */}
            <path d="M 10,-20 Q 35,150 15,320 T 25,620" strokeWidth="1.5" />
            <path d="M 40,-20 Q 15,180 45,340 T 35,620" strokeWidth="1" />
            <path d="M 70,-20 Q 95,140 75,310 T 85,620" strokeWidth="2" />
            <path d="M 100,-20 Q 75,200 105,360 T 95,620" strokeWidth="1.2" />
            <path d="M 130,-20 Q 155,160 135,330 T 145,620" strokeWidth="1.8" />
            <path d="M 160,-20 Q 135,220 165,380 T 155,620" strokeWidth="1" />
            <path d="M 190,-20 Q 215,180 195,350 T 205,620" strokeWidth="2.2" />
            <path d="M 220,-20 Q 195,240 225,400 T 215,620" strokeWidth="1.2" />
            <path d="M 250,-20 Q 275,200 255,370 T 265,620" strokeWidth="1.6" />
            <path d="M 280,-20 Q 255,260 285,420 T 275,620" strokeWidth="1" />
            <path d="M 310,-20 Q 335,220 315,390 T 325,620" strokeWidth="2.5" fill="none" stroke={c2} opacity="0.5" />
            <path d="M 340,-20 Q 315,280 345,440 T 335,620" strokeWidth="1.2" />
            <path d="M 370,-20 Q 395,240 375,410 T 385,620" strokeWidth="1.8" />
            <path d="M 400,-20 Q 375,300 405,460 T 395,620" strokeWidth="1" />
          </g>
        );

      case "walnut":
      case "claro-walnut":
        return (
          <g stroke={c1} strokeWidth="1.2" fill="none">
            {/* Concentric rich marble swirling rings */}
            <path d="M 50,-50 C 150,100 -50,250 80,400 C 180,520 20,620 50,700" />
            <path d="M 100,-50 C 200,120 0,270 130,420 C 230,540 70,640 100,700" strokeWidth="0.8" />
            <path d="M 150,-50 C 250,140 50,290 180,440 C 280,560 120,660 150,700" strokeWidth="1.6" />
            {/* Nested swirly wood knot center */}
            <ellipse cx="200" cy="280" rx="35" ry="75" transform="rotate(15 200 280)" strokeWidth="2" />
            <ellipse cx="200" cy="280" rx="20" ry="45" transform="rotate(15 200 280)" strokeWidth="1.2" />
            <ellipse cx="200" cy="280" rx="8" ry="18" transform="rotate(15 200 280)" strokeWidth="0.8" />
            {/* Outer flowing layers */}
            <path d="M 0,200 Q 120,280 150,220 T 400,320" stroke={c2} opacity="0.4" strokeWidth="2" />
            <path d="M 0,220 Q 120,300 150,240 T 400,340" strokeWidth="1" />
            <path d="M 0,450 C 150,380 250,550 400,480" strokeWidth="1.5" />
          </g>
        );

      case "macassar":
        return (
          <g stroke={c1} strokeWidth="1" fill="none">
            {/* Dramatic alternating dark stripes of macassar ebony */}
            <rect x="15" y="-10" width="12" height="640" fill={c1} opacity="0.6" stroke="none" />
            <rect x="65" y="-10" width="6" height="640" fill={c1} opacity="0.4" stroke="none" />
            <rect x="110" y="-10" width="28" height="640" fill={c1} opacity="0.75" stroke="none" />
            <rect x="180" y="-10" width="4" height="640" fill={c2} opacity="0.3" stroke="none" />
            <rect x="210" y="-10" width="18" height="640" fill={c1} opacity="0.55" stroke="none" />
            <rect x="270" y="-10" width="8" height="640" fill={c1} opacity="0.4" stroke="none" />
            <rect x="320" y="-10" width="35" height="640" fill={c1} opacity="0.7" stroke="none" />
            <rect x="385" y="-10" width="14" height="640" fill={c2} opacity="0.4" stroke="none" />
            {/* Fine grain lines running through macassar stripes */}
            <line x1="3" y1="-10" x2="3" y2="630" strokeWidth="0.6" />
            <line x1="45" y1="-10" x2="45" y2="630" strokeWidth="0.8" />
            <line x1="90" y1="-10" x2="90" y2="630" strokeWidth="1" />
            <line x1="150" y1="-10" x2="150" y2="630" strokeWidth="0.5" />
            <line x1="245" y1="-10" x2="245" y2="630" strokeWidth="1.2" />
            <line x1="300" y1="-10" x2="300" y2="630" strokeWidth="0.7" />
            <line x1="370" y1="-10" x2="370" y2="630" strokeWidth="1.5" />
          </g>
        );

      case "bubinga":
        return (
          <g stroke={c1} strokeWidth="1.5" fill="none">
            {/* Bubbling exotic curly figures */}
            <path d="M 20,20 C 50,5 80,45 110,15 C 140,-15 180,30 210,10" />
            <path d="M 15,35 C 45,20 75,60 105,30 C 135,0 175,45 205,25" strokeWidth="0.8" />
            
            <path d="M 100,120 C 150,80 120,180 200,140 C 280,100 250,220 320,170" strokeWidth="2" />
            <path d="M 95,135 C 145,95 115,195 195,155 C 275,115 245,235 315,185" strokeWidth="1" />

            <path d="M -10,300 C 60,250 40,380 120,330 C 200,280 180,420 260,370" strokeWidth="1.8" />
            <path d="M -15,315 C 55,265 35,395 115,345 C 195,295 175,435 255,385" strokeWidth="0.9" />

            {/* Bubble curly knots */}
            <circle cx="70" cy="80" r="15" strokeWidth="1" />
            <circle cx="70" cy="80" r="8" strokeWidth="0.6" />
            <circle cx="280" cy="280" r="22" strokeWidth="1.2" />
            <circle cx="280" cy="280" r="12" strokeWidth="0.8" stroke={c2} opacity="0.5" />
            <circle cx="150" cy="450" r="18" strokeWidth="1" />
            <circle cx="150" cy="450" r="6" strokeWidth="0.5" />
          </g>
        );

      case "koa":
        return (
          <g stroke={c1} strokeWidth="1.5" fill="none">
            {/* Beautiful horizontal/diagonal wavy flame pattern with vertical ribbons */}
            {/* Vertical primary growth ribbons */}
            <path d="M 20,-10 C 15,200 45,350 30,650" strokeWidth="2.5" opacity="0.6" />
            <path d="M 120,-10 C 130,200 100,350 115,650" strokeWidth="3" opacity="0.7" />
            <path d="M 220,-10 C 205,200 235,350 210,650" strokeWidth="2" opacity="0.5" />
            <path d="M 320,-10 C 330,200 305,350 325,650" strokeWidth="3.2" opacity="0.8" />

            {/* Horizontal chatoyant ripple waves */}
            <path d="M -10,40 Q 100,100 200,40 T 410,40" strokeWidth="1" />
            <path d="M -10,80 Q 100,140 200,80 T 410,80" strokeWidth="1.5" stroke={c2} opacity="0.6" />
            <path d="M -10,120 Q 100,180 200,120 T 410,120" strokeWidth="0.8" />
            <path d="M -10,180 Q 100,240 200,180 T 410,180" strokeWidth="1.2" />
            <path d="M -10,240 Q 100,300 200,240 T 410,240" strokeWidth="2" />
            <path d="M -10,300 Q 100,360 200,300 T 410,300" strokeWidth="1" />
            <path d="M -10,380 Q 100,440 200,380 T 410,380" strokeWidth="1.8" stroke={c2} opacity="0.5" />
            <path d="M -10,440 Q 100,500 200,440 T 410,440" strokeWidth="1.1" />
            <path d="M -10,500 Q 100,560 200,500 T 410,500" strokeWidth="2.2" />
          </g>
        );

      case "cherry":
      case "mahogany":
      case "satin-maple":
        return (
          <g stroke={c1} strokeWidth="0.8" fill="none">
            {/* Clean, straight, luxurious vertical grain lines */}
            <line x1="12" y1="-10" x2="12" y2="630" strokeWidth="0.6" />
            <line x1="32" y1="-10" x2="32" y2="630" strokeWidth="1.2" />
            <line x1="52" y1="-10" x2="52" y2="630" strokeWidth="0.8" />
            <line x1="82" y1="-10" x2="82" y2="630" strokeWidth="1.5" stroke={c2} opacity="0.5" />
            <line x1="102" y1="-10" x2="102" y2="630" strokeWidth="0.5" />
            <line x1="122" y1="-10" x2="122" y2="630" strokeWidth="1" />
            <line x1="152" y1="-10" x2="152" y2="630" strokeWidth="0.8" />
            <line x1="172" y1="-10" x2="172" y2="630" strokeWidth="1.8" />
            <line x1="192" y1="-10" x2="192" y2="630" strokeWidth="0.6" />
            <line x1="222" y1="-10" x2="222" y2="630" strokeWidth="1.2" />
            <line x1="242" y1="-10" x2="242" y2="630" strokeWidth="0.7" />
            <line x1="272" y1="-10" x2="272" y2="630" strokeWidth="1.5" stroke={c2} opacity="0.4" />
            <line x1="292" y1="-10" x2="292" y2="630" strokeWidth="0.5" />
            <line x1="312" y1="-10" x2="312" y2="630" strokeWidth="1" />
            <line x1="342" y1="-10" x2="342" y2="630" strokeWidth="0.9" />
            <line x1="362" y1="-10" x2="362" y2="630" strokeWidth="1.6" />
            <line x1="382" y1="-10" x2="382" y2="630" strokeWidth="0.7" />
          </g>
        );

      case "birdseye":
        return (
          <g stroke={c1} strokeWidth="1" fill="none">
            {/* Clustered "birdseye" small concentric swirly dots */}
            <circle cx="40" cy="50" r="6" />
            <circle cx="40" cy="50" r="3" strokeWidth="0.6" />
            <path d="M 20,40 Q 40,65 60,40" strokeWidth="0.5" />

            <circle cx="160" cy="110" r="7" />
            <circle cx="160" cy="110" r="4" strokeWidth="0.6" />
            <circle cx="160" cy="110" r="1.5" fill={c1} stroke="none" />
            <path d="M 130,100 C 150,130 170,120 190,100" strokeWidth="0.8" />

            <circle cx="280" cy="70" r="5" />
            <circle cx="280" cy="70" r="2" strokeWidth="0.5" />

            <circle cx="90" cy="240" r="8" stroke={c2} opacity="0.5" />
            <circle cx="90" cy="240" r="4" strokeWidth="0.7" />
            <path d="M 60,220 Q 90,260 120,230" strokeWidth="0.6" />

            <circle cx="210" cy="290" r="7" />
            <circle cx="210" cy="290" r="3" strokeWidth="0.6" />

            <circle cx="320" cy="220" r="6" />
            <circle cx="320" cy="220" r="2.5" strokeWidth="0.5" />

            <circle cx="60" cy="410" r="8" />
            <circle cx="60" cy="410" r="4" strokeWidth="0.6" />

            <circle cx="180" cy="450" r="7" stroke={c2} opacity="0.5" />
            <circle cx="180" cy="450" r="3" strokeWidth="0.6" />

            <circle cx="290" cy="390" r="5" />
            <circle cx="290" cy="390" r="2" strokeWidth="0.5" />
          </g>
        );

      case "olive-ash":
        return (
          <g stroke={c1} strokeWidth="1" fill="none">
            {/* Irregular olive wood curly wisps & marbled waves */}
            <path d="M 0,50 C 120,10 80,110 200,60 C 320,10 280,130 400,90" strokeWidth="1.5" />
            <path d="M 0,70 C 120,30 80,130 200,80 C 320,30 280,150 400,110" strokeWidth="0.7" />

            <path d="M 0,220 C 100,280 180,150 250,230 C 320,310 350,190 400,240" strokeWidth="1.8" />
            <path d="M -5,235 C 95,295 175,165 245,245 C 315,325 345,205 395,255" strokeWidth="0.9" stroke={c2} opacity="0.6" />

            <path d="M 0,380 C 150,330 110,480 250,420 C 390,360 300,490 400,430" strokeWidth="2.2" />
            <path d="M 0,400 C 150,350 110,500 250,440 C 390,380 300,510 400,450" strokeWidth="1.1" />

            {/* Marbled inclusions */}
            <path d="M 120,160 Q 150,180 180,150 T 210,170" strokeWidth="0.8" />
            <path d="M 115,170 Q 150,190 185,160 T 215,180" strokeWidth="0.5" />
          </g>
        );

      case "concert-ebony":
      default:
        return (
          <g fill="none">
            {/* Highly polished, premium lacquer gloss: soft champagne/gold diagonal reflections */}
            {/* Top-left to bottom-right light flare streaks */}
            <path d="M -50,-50 L 450,450" stroke={c1} strokeWidth="3.5" opacity="0.85" />
            <path d="M -10,-50 L 450,410" stroke={c1} strokeWidth="2.5" opacity="0.65" />
            <path d="M -90,-50 L 410,450" stroke={c1} strokeWidth="1.8" opacity="0.55" />

            <path d="M -50,150 L 250,450" stroke={c2} strokeWidth="4.5" opacity="0.6" />
            <path d="M 150,-50 L 450,250" stroke={c2} strokeWidth="3" opacity="0.7" />

            {/* Ultra-soft parallel radial reflections to simulate glossy cabinet curves */}
            <path d="M -100,200 A 600,600 0 0,0 400,-300" stroke={c1} strokeWidth="1.5" opacity="0.65" />
            <path d="M -100,230 A 600,600 0 0,0 430,-300" stroke={c1} strokeWidth="1.2" opacity="0.5" />
            <path d="M -100,260 A 600,600 0 0,0 460,-300" stroke={c2} strokeWidth="1.8" opacity="0.6" />
          </g>
        );
    }
  };

  // Render a full-screen or full-element background overlay
  return (
    <div 
      className={`absolute inset-0 pointer-events-none select-none transition-all duration-[800ms] ease-in-out ${className}`}
      style={{ opacity: resolvedOpacity }}
    >
      <svg 
        width="100%" 
        height="100%" 
        viewBox="0 0 400 600" 
        preserveAspectRatio="none" 
        className="w-full h-full"
      >
        {renderGrainPaths()}
      </svg>
      {/* If Concert Ebony, add a secondary radial gloss shine for that extreme piano lacquer look */}
      {grain.patternType === "concert-ebony" && (
        <div 
          className="absolute inset-0"
          style={{
            background: "radial-gradient(circle at 15% 15%, rgba(253,251,247,0.06) 0%, rgba(212,175,55,0.02) 40%, transparent 70%)"
          }}
        />
      )}
    </div>
  );
}
