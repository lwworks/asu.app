import { cn } from "@/lib/cn";
import { initials, useStoredImage } from "@/lib/stored-image";

const sizeStyles = {
  sm: "size-5 text-[10px]",
  md: "size-8 text-xs",
  lg: "size-16 text-lg",
};

export const OrgLogo = ({
  name,
  logoUrl,
  size = "md",
  className,
}: {
  name: string;
  logoUrl: string | null;
  size?: keyof typeof sizeStyles;
  className?: string;
}) => {
  const resolved = useStoredImage(logoUrl);

  const base = cn(
    "relative rounded shrink-0 flex items-center justify-center overflow-hidden bg-muted text-muted-foreground font-medium uppercase",
    sizeStyles[size],
    className
  );

  if (logoUrl && resolved) {
    return (
      <div className={base}>
        <img
          src={resolved}
          alt={name}
          className="w-full h-full object-cover object-center"
        />
      </div>
    );
  }

  return <span className={base}>{initials(name)}</span>;
};
