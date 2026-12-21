"use client";

export type ImageStorageBucket =
  | "jericho-avatars"
  | "jericho-public-gallery"
  | "jericho-member-gallery"
  | "jericho-event-covers"
  | "jericho-music";

export type OptimizedImageUpload = {
  path: string;
  thumbnailPath: string;
};

export function thumbnailPathFor(path: string): string {
  return path.replace(/\.webp$/i, ".thumb.webp");
}

export async function uploadOptimizedImage(
  file: File,
  bucket: ImageStorageBucket,
  folder: string,
): Promise<OptimizedImageUpload> {
  const form = new FormData();
  form.set("file", file);
  form.set("bucket", bucket);
  form.set("folder", folder);

  const response = await fetch("/api/member/images", {
    method: "POST",
    body: form,
    credentials: "same-origin",
  });

  const payload = (await response.json().catch(() => ({}))) as {
    path?: string;
    thumbnailPath?: string;
    error?: string;
  };

  if (!response.ok || !payload.path || !payload.thumbnailPath) {
    throw new Error(payload.error || "The image could not be processed and uploaded.");
  }

  return { path: payload.path, thumbnailPath: payload.thumbnailPath };
}
