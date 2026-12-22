import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Input({
  id,
  label,
  error,
  hint,
  className = "",
  ...props
}: InputProps) {
  const inputId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-ink"
      >
        {label}
      </label>
      <input
        id={inputId}
        className={`w-full min-h-12 rounded-[var(--radius-control)] border bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted/70 transition-colors ${error ? "border-absent" : "border-line focus:border-brand"} ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-absent" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Textarea({
  id,
  label,
  error,
  hint,
  className = "",
  rows = 3,
  ...props
}: TextareaProps) {
  const textareaId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={textareaId}
        className="block text-sm font-medium text-ink"
      >
        {label}
      </label>
      <textarea
        id={textareaId}
        rows={rows}
        className={`w-full rounded-[var(--radius-control)] border bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted/70 transition-colors ${error ? "border-absent" : "border-line focus:border-brand"} ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${textareaId}-error` : hint ? `${textareaId}-hint` : undefined
        }
        {...props}
      />
      {error ? (
        <p id={`${textareaId}-error`} className="text-sm text-absent" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${textareaId}-hint`} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
