import {randomUUID} from "node:crypto";
import {NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import sharp from "sharp";
import {createClient} from "@/lib/supabase/server";
import {canWriteWorkspaceSection,isManagerAccount} from "@/lib/role-permissions";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const IMAGE_BUCKETS = new Set([
  "jericho-avatars",
  "jericho-public-gallery",
  "jericho-member-gallery",
  "jericho-event-covers",
  "jericho-music",
]);

type SharpFactory = typeof sharp;

function safeFolder(value: string): string {
  const parts = value
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.replace(/[^a-zA-Z0-9_-]/g, ""));
  if (!parts.length || parts.some((part) => !part || part === "." || part === "..")) {
    throw new Error("A valid upload folder is required.");
  }
  return parts.join("/");
}

function isHeic(buffer: Buffer): boolean {
  if (buffer.length < 16 || buffer.toString("ascii", 4, 8) !== "ftyp") return false;
  const brand = buffer.toString("ascii", 8, 16).toLowerCase();
  return /heic|heix|hevc|hevx|mif1|msf1/.test(brand);
}

async function decodeWithFallback(input: Buffer): Promise<Buffer> {
  try {
    await sharp(input, {animated: true, limitInputPixels: 100_000_000}).metadata();
    return input;
  } catch (sharpError) {
    if (isHeic(input)) {
      const module = await import("heic-convert");
      const convert = (module.default ?? module) as unknown as (options: {
        buffer: Buffer;
        format: "JPEG";
        quality: number;
      }) => Promise<Buffer | Uint8Array>;
      const decoded = await convert({buffer: input, format: "JPEG", quality: 0.96});
      return Buffer.from(decoded);
    }

    // LibRaw handles common camera-RAW containers (for example CR2, NEF, ARW and DNG).
    try {
      const module = await import("libraw-wasm");
      const Decoder = module.default as unknown as new () => {
        open(data: Uint8Array, settings?: Record<string, unknown>): Promise<void>;
        imageData(): Promise<{width: number; height: number; data: Uint8Array}>;
        dispose(): void;
      };
      const decoder = new Decoder();
      try {
        await decoder.open(new Uint8Array(input));
        const rendered = await decoder.imageData();
        const width = Number(rendered?.width);
        const height = Number(rendered?.height);
        const pixels = rendered?.data;
        if (!width || !height || !pixels || pixels.length < width * height * 3) {
          throw new Error("The RAW decoder did not return a complete RGB image.");
        }
        return await sharp(Buffer.from(pixels), {
          raw: {width, height, channels: 3},
          limitInputPixels: 100_000_000,
        }).jpeg({quality: 94}).toBuffer();
      } finally {
        decoder.dispose();
      }
    } catch {
      throw new Error(
        sharpError instanceof Error
          ? "This file could not be decoded as an image. Try exporting it as JPEG or PNG."
          : "This file could not be decoded as an image.",
      );
    }
  }
}

async function makeWebpVariants(input: Buffer, sharpFactory: SharpFactory) {
  const source = sharpFactory(input, {animated: true, limitInputPixels: 100_000_000});
  const metadata = await source.metadata();
  if (!metadata.width || !metadata.height) throw new Error("The uploaded file is not a readable image.");

  const standard = await sharpFactory(input, {animated: true, limitInputPixels: 100_000_000})
    .rotate()
    .resize({width: 1600, height: 1600, fit: "inside", withoutEnlargement: true})
    .webp({quality: 82, effort: 5})
    .toBuffer();

  const thumbnail = await sharpFactory(input, {animated: true, limitInputPixels: 100_000_000})
    .rotate()
    .resize({width: 400, height: 400, fit: "inside", withoutEnlargement: true})
    .webp({quality: 76, effort: 4})
    .toBuffer();

  const outputMetadata = await sharpFactory(standard).metadata();
  return {
    standard,
    thumbnail,
    width: outputMetadata.width ?? 0,
    height: outputMetadata.height ?? 0,
    animated: (metadata.pages ?? 1) > 1,
  };
}

async function authorizeUpload(
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: {id: string; email?: string},
  bucket: string,
  folder: string,
): Promise<void> {
  const {data: profile, error: profileError} = await supabase
    .from("profiles")
    .select("member_status,roles")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile || !["active", "pending", "visitor"].includes(profile.member_status)) {
    throw new Error("Your account cannot upload images.");
  }

  if (bucket === "jericho-avatars") {
    if (folder !== user.id && !folder.startsWith(user.id + "/")) {
      throw new Error("Profile photos can only be uploaded to your own account.");
    }
    return;
  }

  if (profile.member_status !== "active") throw new Error("An approved member account is required.");

  const {data:assigned, error:roleError} = await supabase
    .from("user_roles")
    .select("role_name")
    .eq("user_id", user.id);
  if (roleError) throw roleError;

  const roles = [...new Set([
    ...(Array.isArray(profile.roles) ? profile.roles : []),
    ...(assigned ?? []).map((row) => row.role_name),
  ])];
  if (isManagerAccount(user.email) && !roles.includes("manager")) roles.push("manager");

  const section = bucket === "jericho-event-covers" ? "events" : bucket === "jericho-music" ? "songs" : "gallery";
  if (!canWriteWorkspaceSection(section, roles)) {
    throw new Error("You do not have permission to upload to this area.");
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {data: {user}, error: authError} = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({error: "Sign in required."}, {status: 401});

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({error: "Choose an image file."}, {status: 400});
    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({error: "Images must be no larger than 50 MB."}, {status: 413});
    }

    const bucket = String(form.get("bucket") ?? "");
    if (!IMAGE_BUCKETS.has(bucket)) return NextResponse.json({error: "Unsupported image destination."}, {status: 400});

    const folderInput = String(form.get("folder") ?? "");
    const folder = bucket === "jericho-avatars" ? user.id : safeFolder(folderInput);
    await authorizeUpload(supabase, user, bucket, folder);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return NextResponse.json({error: "Image processing is not configured on the server."}, {status: 503});
    }

    const admin = createSupabaseClient(url, serviceKey, {
      auth: {autoRefreshToken: false, persistSession: false},
    });
    const input = Buffer.from(await file.arrayBuffer());
    const decodable = await decodeWithFallback(input);
    const variants = await makeWebpVariants(decodable, sharp);

    const baseName = randomUUID();
    const standardPath = folder + "/" + baseName + ".webp";
    const thumbnailPath = folder + "/" + baseName + ".thumb.webp";
    const originalPath = user.id + "/" + bucket + "/" + baseName + ".source";

    const {error:backupError} = await admin.storage.from("jericho-image-originals").upload(
      originalPath,
      input,
      {contentType: "application/octet-stream", cacheControl: "31536000", upsert: false},
    );
    if (backupError) throw new Error("The original image backup could not be stored: " + backupError.message);

    const storage = admin.storage.from(bucket);
    const {error:standardError} = await storage.upload(standardPath, variants.standard, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false,
    });
    if (standardError) throw standardError;

    const {error:thumbnailError} = await storage.upload(thumbnailPath, variants.thumbnail, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false,
    });
    if (thumbnailError) {
      await storage.remove([standardPath]);
      throw thumbnailError;
    }

    return NextResponse.json({
      path: standardPath,
      thumbnailPath,
      width: variants.width,
      height: variants.height,
      animated: variants.animated,
    });
  } catch (error) {
    console.error("Jericho image upload failed:", error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "The image could not be processed.",
    }, {status: 400});
  }
}
