import { ImageIcon } from "lucide-react";

export function ProductPhotoPending({ label }: { label: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 bg-muted px-4 text-center text-sm text-muted-foreground">
      <ImageIcon aria-hidden="true" className="size-6" strokeWidth={1.5} />
      {label}
    </div>
  );
}
