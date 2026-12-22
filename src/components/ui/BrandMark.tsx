import React from "react";

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = "h-8 w-8" }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="var(--color-primary)" />
      <path
        d="M23.8 11.4C18.9 12.1 15.2 16.3 15.2 21.3C15.2 26.8 19.7 31.2 25.2 31.2C26.9 31.2 28.5 30.8 29.8 30C27.9 31.9 25.2 33 22.3 33C16.2 33 11.2 28 11.2 21.9C11.2 16.1 15.7 11.3 21.4 10.9C22.2 10.9 23 11.1 23.8 11.4Z"
        fill="#FFFFFF"
      />
      <path
        d="M27.4 13.2L28.2 15.3L30.3 16.1L28.2 16.9L27.4 19L26.6 16.9L24.5 16.1L26.6 15.3L27.4 13.2Z"
        fill="var(--color-accent)"
      />
    </svg>
  );
}
