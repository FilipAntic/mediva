import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonBase = cva(
  "group/btn inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,color,box-shadow,transform] duration-200 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // White on navy: 11.8:1
        primary: "bg-navy text-white shadow-[0_1px_0_rgb(255_255_255/0.08)_inset,0_6px_16px_-6px_rgb(21_59_83/0.5)] hover:bg-navy-700",
        secondary: "border border-line-strong bg-white text-ink shadow-soft hover:border-navy/30 hover:bg-canvas",
        ghost: "text-ink hover:bg-clinical",
        // On navy backgrounds
        light: "bg-white text-navy shadow-[0_8px_24px_-8px_rgb(0_0_0/0.4)] hover:bg-clinical",
        outlineLight: "border border-white/25 text-white hover:border-white/50 hover:bg-white/5",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        md: "h-11 px-5 text-[0.9375rem]",
        lg: "h-12 px-6 text-base",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

/**
 * Class names are merged with tailwind-merge so a caller's `className` wins over the base classes
 * (e.g. "hidden lg:inline-flex" must override the base "inline-flex", otherwise the element shows on phones).
 */
export const buttonVariants = (props?: Parameters<typeof buttonBase>[0]) => cn(buttonBase(props));

export type ButtonVariants = VariantProps<typeof buttonBase>;

export function Button({ className, variant, size, type = "button", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & ButtonVariants) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
