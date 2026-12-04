"use client";

import { PlusOutlined, UploadOutlined } from "@ant-design/icons";
import { App as AntApp, Button, Input, Modal, Select } from "antd";
import type { RcFile } from "antd/es/upload";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import AdminCardCover from "@/app/admin/components/AdminCardCover";
import AdminVideoPreview from "@/app/admin/components/AdminVideoPreview";
import CreateCategoryDialog from "@/app/admin/components/CreateCategoryDialog";
import PublicContentForm from "@/app/admin/components/PublicContentForm";
import SkillZipUpload, { SkillCoverUpload } from "@/app/admin/components/SkillZipUpload";
import {
  generationKinds,
  getGenerationCover,
  getGenerationDownload,
  isMaterialVideo,
  materialsAdminPath,
  materialsPath,
  resolveMaterialCategory,
  uncategorizedGeneration,
  type GenerationCategory,
  type GenerationEntry,
  type GenerationKind,
  type GenerationListItem,
  type GenerationSection,
  type MaterialSubcategory,
} from "@/app/ai-practice/generation";
import type { ContentGroup } from "@/lib/public-content";
import MaterialCategoryDialog from "./materials/MaterialCategoryDialog";

const urlFields = [
  { name: "image", label: "封面地址" },
  { name: "download", label: "下载地址" },
  { name: "href", label: "外部链接" },
] as const;

const materialUrlLabels = {
  image: "预览媒体地址",
  download: "素材下载地址（可选）",
  href: "来源链接（可选）",
};

export default function GenerationAdmin({ section, initialEntries, initialCategories, settings, materialCategory, initialSubcategories = [] }: {
  section: GenerationSection;
  initialEntries: GenerationListItem[];
  initialCategories: GenerationCategory[];
  settings: ContentGroup[];
  materialCategory?: GenerationCategory;
  initialSubcategories?: MaterialSubcategory[];
}) {
  const router = useRouter();
  const { modal } = AntApp.useApp();
  const isMaterials = section === "materials";
  const [entries, setEntries] = useState(initialEntries);
  const [categories, setCategories] = useState(initialCategories);
  const [subcategories, setSubcategories] = useState(initialSubcategories);
  const [filter, setFilter] = useState<GenerationKind | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<GenerationEntry | null>();
  const [entryKind, setEntryKind] = useState<GenerationKind>("prompt");
  const [entryCategoryId, setEntryCategoryId] = useState(uncategorizedGeneration.id);
  const [subcategoryId, setSubcategoryId] = useState("");
  const [subcategoryFilter, setSubcategoryFilter] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [managingSubcategories, setManagingSubcategories] = useState(false);
  const [zipFile, setZipFile] = useState<RcFile>();
  const [coverFile, setCoverFile] = useState<RcFile>();
  const uploadedCover = useRef<{ file: RcFile; url: string }>();
  const [busy, setBusy] = useState(false);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const categoryOptions = [...categories, uncategorizedGeneration].map(({ id, name }) => ({ value: id, label: name }));
  const targetCategory = materialCategory?.id ?? entryCategoryId;
  const scopedSubcategories = subcategories.filter(({ parentId }) => parentId === targetCategory);
  const subcategoryOptions = scopedSubcategories.map(({ id, name }) => ({ value: id, label: name }));
  const keyword = query.trim().toLowerCase();
  const visibleEntries = entries.filter((entry) =>
    (filter === "all" || entry.kind === filter) &&
    (categoryFilter === "all" || (entry.categoryId ?? uncategorizedGeneration.id) === categoryFilter) &&
    (!subcategoryFilter || entry.subcategoryId === subcategoryFilter) &&
    (!keyword || entry.title.toLowerCase().includes(keyword) || entry.summary.toLowerCase().includes(keyword)),
  );

  async function requestEntry<T>(method: string, id?: string, body?: FormData): Promise<T> {
    const params = new URLSearchParams();
    if (id) params.set("id", id);
    if (materialCategory) params.set("category", materialCategory.id);
    const search = params.toString();
    const response = await fetch(`/api/public-content/${section}/entries${search ? `?${search}` : ""}`, { method, body });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.error || "操作失败，请重试");
    return result;
  }

  async function openForm(entry: GenerationListItem | GenerationKind) {
    setZipFile(undefined);
    setCoverFile(undefined);
    uploadedCover.current = undefined;
    setFormError("");
    setListError("");
    setNotice("");
    setSubcategoryId(subcategoryFilter);
    if (typeof entry === "string") {
      setEntryKind(entry);
      const defaultCategory = isMaterials ? categories[0]?.id : undefined;
      setEntryCategoryId(materialCategory?.id ?? (categoryFilter === "all" ? defaultCategory ?? uncategorizedGeneration.id : categoryFilter));
      setEditing(null);
      return;
    }

    setBusy(true);
    try {
      const item = await requestEntry<GenerationEntry>("GET", entry.id);
      setEntryKind(item.kind);
      setEntryCategoryId(isMaterials ? resolveMaterialCategory(item.categoryId, categories).id : item.categoryId ?? uncategorizedGeneration.id);
      setSubcategoryId(subcategories.some(({ id }) => id === item.subcategoryId) ? item.subcategoryId ?? "" : "");
      setEditing(item);
    } catch (error) {
      setListError(error instanceof Error ? error.message : "无法读取条目");
    } finally {
      setBusy(false);
    }
  }

  async function uploadMaterialCover(file: RcFile) {
    if (uploadedCover.current?.file === file) return uploadedCover.current.url;
    const body = new FormData();
    body.set("file", file);
    body.set("directory", "ai-materials");
    const response = await fetch("/api/upload", { method: "POST", body });
    const result = await response.json().catch(() => null);
    if (!response.ok || typeof result?.url !== "string" || !result.url) {
      throw new Error(result?.error || "预览图片上传失败，请重试");
    }
    uploadedCover.current = { file, url: result.url };
    return result.url;
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || editing === undefined) return;
    if (editing === null && entryKind === "skill" && !zipFile) {
      setFormError("请先选择 Skill ZIP。");
      return;
    }

    const form = new FormData(event.currentTarget);
    form.set("kind", entryKind);
    form.set("categoryId", targetCategory === uncategorizedGeneration.id ? "" : targetCategory);
    if (isMaterials) form.set("subcategoryId", subcategoryId);
    if (entryKind === "skill" && zipFile) form.set("zip", zipFile);
    setBusy(true);
    setFormError("");
    try {
      if (isMaterials && !String(form.get("content") ?? "").trim()) {
        throw new Error("请填写可复制的 Prompt");
      }
      if (isMaterials && coverFile) form.set("image", await uploadMaterialCover(coverFile));
      const result = await requestEntry<GenerationEntry>(editing ? "PUT" : "POST", editing?.id, form);
      const { content, ...entry } = result;
      setEntries((items) => editing ? items.map((item) => item.id === entry.id ? entry : item) : [...items, entry]);
      if (!editing) {
        setQuery("");
        setFilter((current) => current === "all" ? current : entry.kind);
        setCategoryFilter((current) => current === "all" ? current : entry.categoryId ?? uncategorizedGeneration.id);
        setSubcategoryFilter((current) => current ? entry.subcategoryId ?? "" : "");
      }
      setZipFile(undefined);
      setCoverFile(undefined);
      setEditing(undefined);
      setNotice(editing ? "已保存修改" : "已新增条目");
      if (isMaterials) router.refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "保存失败，请重试");
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete(entry: GenerationListItem) {
    modal.confirm({
      title: `删除「${entry.title}」？`,
      content: "删除后，博客将移除此条目。",
      okText: "删除",
      okType: "danger",
      cancelText: "取消",
      async onOk() {
        setBusy(true);
        setNotice("");
        setListError("");
        try {
          await requestEntry<{ id: string }>("DELETE", entry.id);
          setEntries((items) => items.filter((item) => item.id !== entry.id));
          setNotice("已删除条目");
          if (isMaterials) router.refresh();
        } catch (error) {
          setListError(error instanceof Error ? error.message : "删除失败，请重试");
        } finally {
          setBusy(false);
        }
      },
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Input aria-label="搜索条目" placeholder="搜索标题或摘要" value={query} allowClear
          onChange={(event) => setQuery(event.target.value)} className="max-w-xs" />
        {!isMaterials && <Select<GenerationKind | "all">
          aria-label="按类型筛选"
          className="w-32"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "全部类型" },
            ...generationKinds.map(({ id, name }) => ({ value: id, label: name })),
          ]}
        />}
        {!isMaterials && <Select
          aria-label="按分类筛选"
          className="w-40"
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={[{ value: "all", label: "全部分类" }, ...categoryOptions]}
        />}
        {materialCategory && subcategoryOptions.length > 0 && <Select
          aria-label="按物料分类筛选"
          className="w-40"
          value={subcategoryFilter}
          onChange={setSubcategoryFilter}
          options={[{ value: "", label: "全部分类" }, ...subcategoryOptions]}
        />}
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          {materialCategory ? (
            <Button disabled={busy} onClick={() => setManagingSubcategories(true)}>管理分类</Button>
          ) : (
            <Button icon={<PlusOutlined />} disabled={busy} onClick={() => setAddingCategory(true)}>{isMaterials ? "新增栏目" : "新增分类"}</Button>
          )}
          <Button type="primary" icon={<PlusOutlined />} disabled={busy} onClick={() => void openForm("prompt")}>{isMaterials ? "新增物料" : "新增 Prompt"}</Button>
          {!isMaterials && <Button icon={<UploadOutlined />} disabled={busy} onClick={() => void openForm("skill")}>上传 Skill</Button>}
        </div>
      </div>
      {listError && <p role="alert" className="text-sm text-destructive">{listError}</p>}
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      {visibleEntries.length ? (
        <ul className="admin-card-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
          {visibleEntries.map((entry) => (
            <li key={entry.id} className="admin-settings-panel flex flex-col overflow-hidden !p-0">
              {isMaterials && isMaterialVideo(entry.image) ? (
                <AdminCardCover><AdminVideoPreview type="file" url={entry.image} title={entry.title} /></AdminCardCover>
              ) : <AdminCardCover src={getGenerationCover(section, entry)} fit={isMaterials ? "contain" : undefined} />}
              <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                <div className="space-y-1 break-words">
                  <Link href={isMaterials
                    ? `${materialsPath(resolveMaterialCategory(entry.categoryId, categories).id)}#material-${entry.id}`
                    : entry.href || `/ai-practice/${section}/${entry.id}`} prefetch={false} className="font-semibold hover:underline">
                    {entry.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {!isMaterials && `${generationKinds.find(({ id }) => id === entry.kind)?.name} · `}
                    {categories.find(({ id }) => id === entry.categoryId)?.name ?? uncategorizedGeneration.name}
                    {subcategories.filter(({ id }) => id === entry.subcategoryId).map(({ id, name }) => (
                      <span key={id}> · {name}</span>
                    ))}
                  </p>
                </div>
                <p className="flex-1 whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">{entry.summary}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="small" disabled={busy} onClick={() => void openForm(entry)}>编辑</Button>
                  <Button size="small" danger disabled={busy}
                    onClick={() => confirmDelete(entry)}>删除</Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="admin-settings-panel text-muted-foreground">{entries.length ? "没有符合条件的条目" : "暂无条目"}</p>}
      {settings.length > 0 && (
        <details>
          <summary className="mb-3 cursor-pointer font-medium">页面设置</summary>
          <PublicContentForm section={section} groups={settings} />
        </details>
      )}

      <Modal
        open={editing !== undefined}
        title={isMaterials ? (editing ? "编辑物料" : "新增物料") : editing ? "编辑条目" : entryKind === "skill" ? "上传 Skill" : "新增 Prompt"}
        onCancel={() => { if (!busy && !addingCategory && !managingSubcategories) setEditing(undefined); }}
        closable={!busy && !addingCategory && !managingSubcategories}
        keyboard={!busy && !addingCategory && !managingSubcategories}
        maskClosable={false}
        footer={null}
        width={720}
        rootClassName="admin-theme"
      >
        {editing !== undefined && (
          <form key={editing?.id ?? "new"} onSubmit={save} className="mt-4" aria-busy={busy}>
            <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <label className={`block space-y-1 text-sm font-medium ${editing && !isMaterials ? "" : "sm:col-span-2"}`}>
                <span>标题</span>
                <Input name="title" required maxLength={80} defaultValue={editing?.title} />
              </label>
              {editing && !isMaterials && (
                <div className="space-y-1 text-sm font-medium">
                  <label htmlFor="generation-kind">类型</label>
                  <Select<GenerationKind>
                    id="generation-kind"
                    className="w-full"
                    value={entryKind}
                    onChange={setEntryKind}
                    disabled={busy}
                    options={generationKinds.map(({ id, name }) => ({ value: id, label: name }))}
                  />
                </div>
              )}
              {materialCategory ? (
                <p className="text-sm text-muted-foreground sm:col-span-2">栏目 · {materialCategory.name}</p>
              ) : <div className="space-y-1 text-sm font-medium sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="generation-category">{isMaterials ? "栏目" : "分类"}</label>
                  <Button type="text" size="small" icon={<PlusOutlined />} disabled={busy} onClick={() => setAddingCategory(true)}>
                    {isMaterials ? "新增栏目" : "新增分类"}
                  </Button>
                </div>
                <Select
                  id="generation-category"
                  className="w-full"
                  value={entryCategoryId}
                  onChange={(id) => { setEntryCategoryId(id); setSubcategoryId(""); }}
                  disabled={busy}
                  options={categoryOptions}
                />
              </div>}
              {isMaterials && (
                <div className="space-y-1 text-sm font-medium sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="material-subcategory">物料分类</label>
                    <Button type="text" size="small" disabled={busy} onClick={() => setManagingSubcategories(true)}>管理分类</Button>
                  </div>
                  <Select
                    id="material-subcategory"
                    className="w-full"
                    value={subcategoryId}
                    onChange={setSubcategoryId}
                    disabled={busy}
                    options={[
                      { value: "", label: "未分类" },
                      ...subcategoryOptions,
                    ]}
                  />
                </div>
              )}
              <label className="block space-y-1 text-sm font-medium sm:col-span-2">
                <span>摘要</span>
                <Input.TextArea name="summary" required maxLength={2_000} rows={3} defaultValue={editing?.summary} />
              </label>
              {urlFields.map(({ name, label }) => (
                <label key={name} className="block space-y-1 text-sm font-medium">
                  <span>{isMaterials ? materialUrlLabels[name] : label}</span>
                  <Input name={name} maxLength={2_000} defaultValue={editing?.[name]} />
                </label>
              ))}
              {isMaterials && (
                <div className="space-y-1 text-sm font-medium sm:col-span-2">
                  <p>上传预览图（可选）</p>
                  <SkillCoverUpload
                    compact
                    file={coverFile}
                    disabled={busy}
                    onChange={(file) => { setCoverFile(file); setFormError(""); }}
                    onInvalid={setFormError}
                    hint="图片或 GIF 最大 4 MB。视频预览可填 MP4 或 WebM 地址。"
                  />
                </div>
              )}
              {entryKind === "skill" && (
                <div className="space-y-2 sm:col-span-2">
                  <p className="text-sm font-medium">Skill ZIP</p>
                  {editing?.archive && (
                    <a href={getGenerationDownload(section, editing)} download className="admin-text-link block break-words text-sm">
                      当前文件：{editing.archive.filename}
                    </a>
                  )}
                  <SkillZipUpload
                    file={zipFile}
                    disabled={busy}
                    onChange={(file) => { setZipFile(file); setFormError(""); }}
                    onInvalid={setFormError}
                    hint="最大 8 MB，须包含 README.md 或 SKILL.md。上传的 ZIP 将作为下载文件。"
                  />
                </div>
              )}
              <label className="block space-y-1 text-sm font-medium sm:col-span-2">
                <span>{isMaterials ? "Prompt" : "Markdown 正文"}</span>
                <Input.TextArea name="content" required={isMaterials} maxLength={100_000} rows={8} defaultValue={editing?.content}
                  aria-describedby="generation-content-hint" />
                <span id="generation-content-hint" className="block text-xs font-normal text-muted-foreground">
                  {isMaterials ? "博客会复制这里填写的原文，保留换行。" : entryKind === "skill"
                    ? "留空正文或封面地址时，会使用 ZIP 内的文档或封面。也可填写正文或外部链接。"
                    : "正文和外部链接至少填写一项。Prompt 正文中的 text 代码块会生成复制按钮。"}
                </span>
              </label>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="primary" htmlType="submit" loading={busy}>
                  {editing === null && entryKind === "skill" ? "上传 ZIP" : "保存"}
                </Button>
                <Button onClick={() => setEditing(undefined)}>取消</Button>
              </div>
            </fieldset>
            {formError && <p role="alert" className="mt-3 text-sm text-destructive">{formError}</p>}
          </form>
        )}
      </Modal>
      {managingSubcategories && (
        <MaterialCategoryDialog parentId={targetCategory} categories={scopedSubcategories}
          title={categories.find(({ id }) => id === targetCategory)?.name ?? uncategorizedGeneration.name}
          onClose={() => setManagingSubcategories(false)}
          onChange={(items, addedId) => {
            setSubcategories((current) => [...current.filter(({ parentId }) => parentId !== targetCategory), ...items]);
            setSubcategoryId((current) => editing !== undefined && addedId ? addedId : items.some(({ id }) => id === current) ? current : "");
            setSubcategoryFilter((current) => items.some(({ id }) => id === current) ? current : "");
          }}
        />
      )}
      {addingCategory && (
        <CreateCategoryDialog
          collections={[{ href: section, title: isMaterials ? "AI 物料" : section === "image" ? "AI 生图" : "AI 生视频" }]}
          initialHref={section}
          endpoint={`/api/public-content/${section}/categories`}
          onClose={() => setAddingCategory(false)}
          onCreated={(_, category) => {
            setAddingCategory(false);
            if (isMaterials && editing === undefined) {
              router.push(materialsAdminPath(category.id));
              return;
            }
            setCategories((current) => [...current, category]);
            if (editing !== undefined) {
              setEntryCategoryId(category.id);
              setSubcategoryId("");
            }
            setNotice(`已新增分类「${category.name}」`);
            if (isMaterials) router.refresh();
          }}
        />
      )}
    </>
  );
}
