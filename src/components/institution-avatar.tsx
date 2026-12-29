import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-9 rounded-lg text-sm",
  lg: "size-14 rounded-2xl text-2xl",
};

/** The institution's logo, or its first letter when no logo URL has been added yet. */
export function InstitutionAvatar({
  name,
  logoUrl,
  size = "sm",
}: {
  name: string;
  logoUrl: string | null;
  size?: keyof typeof SIZES;
}) {
  if (logoUrl) {
    return (
      // Logos come from any URL an admin pastes, so next/image's fixed host list does not fit.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        loading="lazy"
        className={cn("shrink-0 border bg-white object-contain p-1", SIZES[size])}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center bg-ink font-heading font-bold text-white",
        SIZES[size],
      )}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
