import React from "react";

interface GeometricPatternProps {
  className?: string;
}

export function GeometricPattern({ className = "" }: GeometricPatternProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width="100%"
      height="100%"
    >
      <defs>
        <pattern
          id="fajr-star-grid"
          width="48"
          height="48"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M24 4L29 19L44 24L29 29L24 44L19 29L4 24L19 19Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.75"
          />
          <circle
            cx="24"
            cy="24"
            r="3"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.75"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#fajr-star-grid)" />
    </svg>
  );
}
