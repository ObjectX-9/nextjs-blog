import OSS from "ali-oss";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { uploadContentType, uploadPath } from "@/lib/local-uploads";

let ossStorage: { client: OSS; origin: string } | undefined;

function getOssStorage() {
  if (ossStorage) return ossStorage;
  const options = {
    region: process.env.OSS_REGION || process.env.NEXT_PUBLIC_OSS_REGION,
    accessKeyId: process.env.OSS_ACCESS_KEY_ID || process.env.NEXT_PUBLIC_OSS_ACCESS_KEY_ID,
    accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET || process.env.NEXT_PUBLIC_OSS_ACCESS_KEY_SECRET,
    bucket: process.env.OSS_BUCKET || process.env.NEXT_PUBLIC_OSS_BUCKET,
  };
  if (Object.values(options).some(value => !value)) {
    throw new Error("Missing OSS configuration");
  }
  ossStorage = {
    client: new OSS(options as OSS.Options),
    origin: `https://${options.bucket}.${options.region}.aliyuncs.com`,
  };
  return ossStorage;
}

export async function storeUpload(filename: string, buffer: Buffer): Promise<string> {
  if (process.env.LOCAL_UPLOAD_ENABLED === "true") {
    if (!uploadContentType(filename)) throw new Error("Unsupported local file type");
    const destination = uploadPath(filename.split("/"));
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, buffer, { flag: "wx" });
    return `/uploads/${filename}`;
  }

  const { client, origin } = getOssStorage();
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await client.put(filename, buffer);
      return `${origin}/${filename}`;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)));
    }
  }
  throw new Error("Upload failed");
}
