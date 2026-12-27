"use client";

import React, { useRef } from "react";

interface DragScrollProps {
  label: string;
  children: React.ReactNode;
}

/** Sideways scroller: touch swipes natively, a mouse can grab and drag. */
export function DragScroll({ label, children }: DragScrollProps) {
  const dragRef = useRef<{ startX: number; startLeft: number } | null>(null);
  const movedRef = useRef(false);

  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto overscroll-x-contain select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(event) => {
        movedRef.current = false;
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        dragRef.current = {
          startX: event.clientX,
          startLeft: event.currentTarget.scrollLeft,
        };
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;
        if (!drag) return;
        const distance = event.clientX - drag.startX;
        if (Math.abs(distance) > 4) movedRef.current = true;
        event.currentTarget.scrollLeft = drag.startLeft - distance;
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onPointerLeave={() => {
        dragRef.current = null;
      }}
      onDragStart={(event) => event.preventDefault()}
      onClickCapture={(event) => {
        // Letting go of a drag on top of a link must not open it.
        if (movedRef.current) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      {children}
    </div>
  );
}
