import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user/avatar";
import { useAuth } from "@/context/auth";
import { authClient } from "@/lib/auth-client";
import { userAvatarKey, uploadFile } from "@/lib/s3";
import { invalidateStoredImage } from "@/lib/stored-image";
import { Trash2Icon, UploadIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

const MAX_BYTES = 5 * 1024 * 1024;

export function AvatarUpload() {
  const { user, refreshSession } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const persist = async (image: string | null) => {
    const { error } = await authClient.updateUser({ image });
    if (error) throw new Error("Das Profilbild konnte nicht gespeichert werden.");
    if (user.image) invalidateStoredImage(user.image);
    await refreshSession();
  };

  const handleFile = async (file: File) => {
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Bitte wähle eine Bilddatei aus.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Das Bild ist zu groß (max. 5 MB).");
      return;
    }
    setBusy(true);
    try {
      const key = await uploadFile(file, userAvatarKey(user.id, file.name));
      await persist(key);
      toast.success("Profilbild gespeichert.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unbekannter Fehler");
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemove = async () => {
    setError(null);
    setBusy(true);
    try {
      await persist(null);
      toast.success("Profilbild entfernt.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unbekannter Fehler");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-5">
      <UserAvatar name={user.name} image={user.image} size="xl" />
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            loading={busy}
            loadingText="Wird gespeichert…"
          >
            <UploadIcon />
            {user.image ? "Bild ändern" : "Bild hochladen"}
          </Button>
          {user.image && !busy && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRemove}
            >
              <Trash2Icon />
              Entfernen
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          JPG, PNG oder WebP, max. 5 MB. Quadratische Bilder eignen sich am
          besten.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
      </div>
    </div>
  );
}
