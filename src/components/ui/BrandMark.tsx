import React from "react";
import Image from "next/image";

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = "h-8 w-8" }: BrandMarkProps) {
  return (
    <Image
      src="/icons/icon-192.png"
      alt=""
      width={48}
      height={48}
      priority
      className={`rounded-[25%] object-cover ${className}`}
    />
  );
}
