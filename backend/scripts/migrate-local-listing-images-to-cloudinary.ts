import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { QueryTypes } from "sequelize";
import { env } from "../src/config/env.js";
import { sequelize } from "../src/database/sequelize.js";
import { CloudinaryPublicImageStorage } from "../src/integrations/storage/cloudinary-public-image.storage.js";
import { detectImageType } from "../src/modules/uploads/public-image.validation.js";

interface LegacyListingImageRow {
  id: string;
  listing_id: string;
  image_url: string;
  secure_url: string | null;
  storage_key: string | null;
  public_id: string | null;
}

const APPLY = process.argv.includes("--apply");

function safeMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isLegacyLocalUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("/uploads/")) return true;

  try {
    const parsed = new URL(url);
    return parsed.pathname.startsWith("/uploads/");
  } catch {
    return false;
  }
}

function localPathCandidates(row: LegacyListingImageRow): string[] {
  const root = path.resolve(env.UPLOAD_STORAGE_PATH);
  let pathname = row.image_url;

  if (/^https?:\/\//i.test(pathname)) {
    try {
      pathname = new URL(pathname).pathname;
    } catch {
      return [];
    }
  }

  let relative = decodeURIComponent(pathname);
  const prefix = `/${env.UPLOAD_PUBLIC_PREFIX.replace(/^\/+|\/+$/g, "")}/`;
  if (relative.startsWith(prefix)) {
    relative = relative.slice(prefix.length);
  } else if (relative.startsWith("/uploads/")) {
    relative = relative.slice("/uploads/".length);
  }
  relative = relative.replace(/^\/+/, "");

  const keys = [relative];
  if (
    row.storage_key &&
    !row.storage_key.startsWith("dev:") &&
    !/^https?:\/\//i.test(row.storage_key)
  ) {
    keys.push(row.storage_key.replace(/^\/+/, ""));
  }

  const candidates: string[] = [];
  for (const key of keys) {
    candidates.push(path.resolve(root, key));
    if (key.startsWith("public/")) {
      candidates.push(path.resolve(root, key.slice("public/".length)));
    } else {
      candidates.push(path.resolve(root, "public", key));
    }
  }

  return [...new Set(candidates)].filter(
    (candidate) => candidate === root || candidate.startsWith(`${root}${path.sep}`),
  );
}

async function findLocalFile(row: LegacyListingImageRow): Promise<string | null> {
  for (const candidate of localPathCandidates(row)) {
    try {
      await access(candidate);
      return candidate;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") throw error;
    }
  }
  return null;
}

async function main(): Promise<void> {
  await sequelize.authenticate();

  const rows = await sequelize.query<LegacyListingImageRow>(
    `SELECT id, listing_id, image_url, secure_url, storage_key, public_id
     FROM produce_listing_images
     WHERE image_url LIKE '/uploads/%'
        OR image_url LIKE '%localhost:5000/uploads%'
        OR image_url LIKE '%127.0.0.1:5000/uploads%'
     ORDER BY created_at ASC`,
    { type: QueryTypes.SELECT },
  );

  const storage = new CloudinaryPublicImageStorage();
  const summary = {
    apply: APPLY,
    scanned: rows.length,
    migrated: 0,
    would_migrate: 0,
    missing_file: 0,
    invalid_image: 0,
    failed: 0,
  };

  for (const row of rows) {
    if (!isLegacyLocalUrl(row.image_url)) {
      continue;
    }

    let localFile: string | null;
    try {
      localFile = await findLocalFile(row);
    } catch (error) {
      summary.failed += 1;
      console.log(JSON.stringify({
        id: row.id,
        listing_id: row.listing_id,
        status: "local_file_check_failed",
        error: safeMessage(error),
      }));
      continue;
    }

    if (!localFile) {
      summary.missing_file += 1;
      console.log(JSON.stringify({
        id: row.id,
        listing_id: row.listing_id,
        image_url: row.image_url,
        status: "local_file_missing",
      }));
      continue;
    }

    const buffer = await readFile(localFile);
    const detected = detectImageType(buffer);
    if (!detected) {
      summary.invalid_image += 1;
      console.log(JSON.stringify({
        id: row.id,
        listing_id: row.listing_id,
        local_file: localFile,
        status: "invalid_image",
      }));
      continue;
    }

    if (!APPLY) {
      summary.would_migrate += 1;
      console.log(JSON.stringify({
        id: row.id,
        listing_id: row.listing_id,
        local_file: localFile,
        mime_type: detected.mimeType,
        status: "would_migrate",
      }));
      continue;
    }

    try {
      const stored = await storage.saveImage({
        folder: "listings",
        buffer,
        mimeType: detected.mimeType,
        extension: detected.extension,
        ownerId: row.listing_id,
      });

      await sequelize.query(
        `UPDATE produce_listing_images
         SET image_url = :imageUrl,
             secure_url = :secureUrl,
             public_id = :publicId,
             storage_key = :storageKey
         WHERE id = :id`,
        {
          replacements: {
            imageUrl: stored.imageUrl,
            secureUrl: stored.imageUrl,
            publicId: stored.publicId,
            storageKey: stored.publicId,
            id: row.id,
          },
        },
      );

      summary.migrated += 1;
      console.log(JSON.stringify({
        id: row.id,
        listing_id: row.listing_id,
        local_file: localFile,
        image_url: stored.imageUrl,
        public_id: stored.publicId,
        status: "migrated",
      }));
    } catch (error) {
      summary.failed += 1;
      console.log(JSON.stringify({
        id: row.id,
        listing_id: row.listing_id,
        local_file: localFile,
        status: "cloudinary_upload_failed",
        error: safeMessage(error),
      }));
    }
  }

  console.log(JSON.stringify(summary));
}

main()
  .catch((error: unknown) => {
    console.error("migrate-local-listing-images-to-cloudinary failed:", safeMessage(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await sequelize.close();
    } catch (error) {
      console.error(
        "migrate-local-listing-images-to-cloudinary close failed:",
        safeMessage(error),
      );
    }
  });
