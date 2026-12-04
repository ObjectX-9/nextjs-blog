import { NextResponse } from "next/server";
import { storeUpload } from "@/lib/upload-storage";
import { uploadContentType } from "@/lib/local-uploads";
import { skillProductImageExtension, skillProductImageMaxBytes, skillProductMediaDirectory, skillProductVideoExtension, skillProductVideoMaxBytes } from "@/lib/skill-product-media";
import { isSkillStorePost } from "@/lib/skill-zpay";
import { verifyAdmin } from "@/utils/auth";
import { v4 as uuidv4 } from "uuid";

export async function POST(request: Request) {
  if (!(await verifyAdmin())) {
    return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });
  }
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const directory = formData.get("directory") as string || "articles"; // 获取目录参数

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(directory)) {
      return NextResponse.json({ error: "Invalid directory" }, { status: 400 });
    }

    const isSkillProductMedia = directory === skillProductMediaDirectory;

    // 检查文件类型
    const allowedTypes = ["text/markdown", "text/plain", "image/", "video/"];
    const isAllowedType = allowedTypes.some(type =>
      file.type.startsWith(type) || file.name.endsWith(".md")
    );

    if (!isAllowedType && !isSkillProductMedia) {
      return NextResponse.json(
        { error: "Only markdown, image and video files are allowed" },
        { status: 400 }
      );
    }

    // 获取文件扩展名
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!extension) {
      return NextResponse.json(
        { error: "Invalid file extension" },
        { status: 400 }
      );
    }

    if (isSkillProductMedia) {
      if (!isSkillStorePost(request)) return NextResponse.json({ error: "无效上传来源" }, { status: 403 });
      const image = skillProductImageExtension.test(file.name);
      const video = skillProductVideoExtension.test(file.name);
      const type = uploadContentType(file.name);
      if ((!image && !video) || !file.size
        || (file.type && file.type !== "application/octet-stream" && file.type !== type)) {
        return NextResponse.json({ error: "请选择支持的图片或 MP4、WebM 视频文件" }, { status: 400 });
      }
      if (file.size > (image ? skillProductImageMaxBytes : skillProductVideoMaxBytes)) {
        return NextResponse.json({ error: image ? "图片不能超过 4 MB" : "视频不能超过 32 MB" }, { status: 413 });
      }
    }

    // 根据文件类型决定存储路径
    let basePath = "articles";
    if (file.type.startsWith("image/") || (isSkillProductMedia && skillProductImageExtension.test(file.name))) {
      basePath = "images";
    } else if (file.type.startsWith("video/") || isSkillProductMedia) {
      basePath = "videos";
    }
    const filename = `${basePath}/${directory}/${uuidv4()}.${extension}`;

    // 读取文件内容
    const buffer = Buffer.from(await file.arrayBuffer());

    const url = await storeUpload(filename, buffer);

    return NextResponse.json({ url });
  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: error.message || "Upload failed" },
      { status: 500 }
    );
  }
}
