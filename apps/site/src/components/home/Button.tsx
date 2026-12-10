import { cva, type VariantProps } from "class-variance-authority";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { cn } from "./cn";

// Same look as the app's Button (apps/web/src/components/ui/button.tsx).
const buttonVariants = cva(
  "cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px]",
  {
    variants: {
      variant: {
        default:
          "bg-primary bg-linear-to-b from-white/10 to-black/5 text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.25)] hover:from-white/15",
        outline:
          "border bg-input/30 bg-linear-to-b from-white/6 to-transparent border-input shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] hover:bg-input/50",
        ghost: "hover:bg-accent/50 hover:text-accent-foreground",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 px-6 has-[>svg]:px-4",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

type Props = VariantProps<typeof buttonVariants> & {
  className?: string;
  /** Style the single child element (e.g. an <a>) instead of rendering a <button>. */
  asChild?: boolean;
  children: ReactNode;
};

export function Button({ className, variant, size, asChild, children }: Props) {
  const classes = buttonVariants({ variant, size, className });
  if (asChild && isValidElement(children)) {
    const child = children as ReactElement<{ className?: string }>;
    return cloneElement(child, { className: cn(classes, child.props.className) });
  }
  return <button className={cn(classes)}>{children}</button>;
}
