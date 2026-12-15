import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/**
 * Profile photo. The image is requested from /api/files/{id}, which re-checks
 * access on every request, so a photo URL never works for someone who may not
 * see it. Falls back to initials when there is no photo (or it cannot load).
 */
export function PersonPhoto({
  name,
  fileId,
  large = false,
  className,
}: {
  name: string;
  fileId: string | null | undefined;
  large?: boolean;
  className?: string;
}) {
  const src = fileId ? `/api/files/${fileId}${large ? "" : "?variant=thumb"}` : undefined;
  return (
    <Avatar className={cn(large ? "size-24 ring-4 ring-primary/10" : "size-10 ring-2 ring-primary/10", className)}>
      {src && <AvatarImage src={src} alt={`Photo of ${name}`} />}
      <AvatarFallback className="bg-gradient-to-br from-primary/20 to-primary/5 font-semibold text-primary">
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
