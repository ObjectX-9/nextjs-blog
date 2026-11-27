"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { verticalSkillsConfig, workSkillsConfig } from "@/config/work-skills";
import { Button } from "@/components/ui/button";
import { request } from "@/utils/request";

const skillCollections = [workSkillsConfig, verticalSkillsConfig];
const inputClassName = "block h-9 w-full rounded-md border border-input bg-white px-3 py-1 font-normal";

export default function WorkSkillsAdminPage() {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [uploadedHref, setUploadedHref] = useState("");

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const collection = skillCollections.find(({ categories }) => categories.some(({ id }) => id === data.get("categoryId")));
    setUploading(true);
    setError("");
    setUploadedHref("");
    try {
      const response = await fetch("/api/work-skills", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "上传失败，请重试");
      request.invalidateCachedReads("work-skills");
      setUploadedHref(`${collection?.href ?? workSkillsConfig.href}/${result.id}`);
      form.reset();
    } catch (error) {
      setError(error instanceof Error ? error.message : "上传失败，请重试");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-12 lg:pt-4">
      <h1 className="text-2xl font-bold">上传 Skill</h1>
      <p className="mt-2 text-sm text-gray-600">上传后会显示在所选分类对应的页面。ZIP 内须包含 README.md，可以附带封面和正文图片。</p>
      <form onSubmit={handleUpload} className="mt-6 space-y-4 rounded-xl border border-gray-200 p-4 sm:p-6">
        <label className="block space-y-2 text-sm font-medium">
          <span>名称</span>
          <input required name="title" maxLength={80} className={inputClassName} />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          <span>简介</span>
          <textarea required name="description" rows={3} maxLength={300} className="block w-full rounded-md border border-input px-3 py-2 font-normal" />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          <span>分类</span>
          <select required name="categoryId" className="block h-9 w-full rounded-md border border-input bg-white px-3 font-normal">
            {skillCollections.map(({ title, categories }) => (
              <optgroup key={title} label={title}>
                {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="block space-y-2 text-sm font-medium">
          <span>Skill ZIP</span>
          <input required name="file" type="file" accept=".zip,application/zip" aria-describedby="work-skill-zip-hint" className={inputClassName} />
          <span id="work-skill-zip-hint" className="block font-normal text-gray-600">最大 8 MB。优先使用 cover.png 等以 cover 命名的图片作为封面。</span>
        </label>
        <Button type="submit" disabled={uploading}>{uploading ? "上传中…" : "上传 ZIP"}</Button>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {uploadedHref && (
          <p role="status" className="text-sm text-gray-700">
            上传成功。 <Link href={uploadedHref} className="underline">查看 Skill</Link>
          </p>
        )}
      </form>
    </div>
  );
}
