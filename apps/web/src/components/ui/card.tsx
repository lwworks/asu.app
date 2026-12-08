import * as React from "react"
import { Slot } from "@radix-ui/react-slot"

import { cn } from "@/lib/utils"

/**
 * Two-layer card: `Card` is the outer frame, `CardContent` the panel laid
 * flush into it. `CardHeader` and `CardFooter` sit in the frame, above/below
 * the panel. A header rendered as a link (`asChild`) tints the whole frame to
 * the border color on hover.
 */
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "group/card bg-card-frame text-card-foreground flex flex-col rounded-xl border shadow-sm transition-colors has-[>a[data-slot=card-header]:hover]:bg-border has-[>a[data-slot=card-header]:focus-visible]:bg-border",
        className
      )}
      {...props}
    />
  )
}

function CardHeader({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "div"
  return (
    <Comp
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-5 py-3.5 outline-none has-data-[slot=card-action]:grid-cols-[1fr_auto]",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("text-muted-foreground text-base leading-tight font-medium transition-colors group-has-[>a[data-slot=card-header]:hover]/card:text-foreground group-has-[>a[data-slot=card-header]:focus-visible]/card:text-foreground", className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("bg-card -mx-px rounded-xl border [border-color:inherit] p-6 first:-mt-px last:-mb-px", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-4 py-3", className)}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
