import { NextResponse } from "next/server";
import { storeUpload } from "@/lib/upload-storage";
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

    if (!file) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(directory)) {
      return NextResponse.json({ error: "Invalid directory" }, { status: 400 });
    }

    // 检查文件类型
    const allowedTypes = ["text/markdown", "text/plain", "image/", "video/"];
    const isAllowedType = allowedTypes.some(type =>
      file.type.startsWith(type) || file.name.endsWith(".md")
    );

    if (!isAllowedType) {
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

    // 根据文件类型决定存储路径
    let basePath = "articles";
    if (file.type.startsWith("image/")) {
      basePath = "images";
    } else if (file.type.startsWith("video/")) {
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
