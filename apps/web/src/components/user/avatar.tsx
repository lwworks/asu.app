import { cn } from "@/lib/cn";
import { initials, useStoredImage } from "@/lib/stored-image";

const sizeStyles = {
  xs: "size-5 text-[9px]",
  sm: "size-6 text-[10px]",
  md: "size-8 text-xs",
  lg: "size-10 text-sm",
  xl: "size-20 text-2xl",
};

export const UserAvatar = ({
  name,
  image,
  size = "md",
  className,
}: {
  name: string;
  image: string | null | undefined;
  size?: keyof typeof sizeStyles;
  className?: string;
}) => {
  const resolved = useStoredImage(image);

  const base = cn(
    "relative rounded-full shrink-0 flex items-center justify-center overflow-hidden bg-muted text-muted-foreground font-medium uppercase select-none",
    sizeStyles[size],
    className
  );

  if (image && resolved) {
    return (
      <span className={base}>
        <img
          src={resolved}
          alt=""
          className="size-full object-cover object-center"
        />
      </span>
    );
  }

  return (
    <span className={base} aria-hidden="true">
      {initials(name) || "?"}
    </span>
  );
};
