import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white hover:bg-primary-pressed disabled:opacity-60",
  secondary: "border border-hairline bg-canvas text-ink hover:bg-surface-card disabled:opacity-60",
  quiet: "text-body hover:bg-surface-card disabled:opacity-60",
  danger: "text-error hover:bg-error/5 disabled:opacity-60",
};

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      {...props}
      type={type}
      className={`inline-flex min-h-10 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed ${variantClasses[variant]} ${className}`}
    />
  );
}
