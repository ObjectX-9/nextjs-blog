"use client";

import AdminCardCover from "@/app/admin/components/AdminCardCover";
import SkillZipUpload, { SkillCoverUpload } from "@/app/admin/components/SkillZipUpload";
import { App as AntApp, Button, Input, Modal, Select } from "antd";
import type { RcFile } from "antd/es/upload";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { FolderPlus, Upload } from "lucide-react";
import { Button as AppButton } from "@/components/ui/button";
import CopyPromptButton from "@/components/CopyPromptButton";
import { getCatalogSkills, skillCoverBackgrounds, type CatalogSkill } from "@/app/business/work-skills";
import type { SkillBestPractices, SkillCategory, SkillCollection, SkillSaleMode } from "@/lib/work-skills";
import { request } from "@/utils/request";
import { skillAgentCommand } from "@/lib/skill-agent-command";
import { parseSkillPrice, skillPriceAmount } from "@/lib/skill-price";
import CreateCategoryDialog from "@/app/admin/components/CreateCategoryDialog";
import { getSkillDemoVideoUrls, parseSkillDemoVideo } from "@/lib/skill-product-media";
import SkillProductContentFields from "./SkillProductContentFields";

export default function WorkSkillsAdmin({ skillCollections: initialCollections }: { skillCollections: SkillCollection[] }) {
  const [skillCollections, setSkillCollections] = useState(initialCollections);

  function getCollection(categoryId: string) {
    return skillCollections.find(({ categories }) => categories.some(({ id }) => id === categoryId));
  }

  const { modal } = AntApp.useApp();
  const [skills, setSkills] = useState<CatalogSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadRevision, setLoadRevision] = useState(0);
  const [editing, setEditing] = useState<CatalogSkill | null>();
  const [categoryId, setCategoryId] = useState("");
  const [sale, setSale] = useState<SkillSaleMode>("pending");
  const [price, setPrice] = useState("");
  const [publicPreview, setPublicPreview] = useState("");
  const [bestPractices, setBestPractices] = useState<SkillBestPractices>({ image: "", video: "" });
  const [demoVideoUrls, setDemoVideoUrls] = useState<string[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [zipFile, setZipFile] = useState<RcFile>();
  const [coverFile, setCoverFile] = useState<RcFile>();
  const [draft, setDraft] = useState({ title: "", description: "" });
  const editedFields = useRef({ title: false, description: false });
  const previewRequest = useRef<AbortController>();
  const [parsingZip, setParsingZip] = useState(false);
  const [zipError, setZipError] = useState("");
  const [coverError, setCoverError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedHref, setSavedHref] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [categoryNotice, setCategoryNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    void getCatalogSkills(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setSkills(items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError("无法读取 Skills 列表。");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadRevision]);

  useEffect(() => () => previewRequest.current?.abort(), []);

  function openForm(skill: CatalogSkill | null) {
    previewRequest.current?.abort();
    setCategoryId(skill?.categoryId ?? skillCollections[0]?.categories[0]?.id ?? "");
    setSale(!skill || skill.purchasePending ? "pending" : skill.priceFen ? "paid" : "free");
    setPrice(skill?.priceFen ? skillPriceAmount(skill.priceFen) : "");
    setPublicPreview(skill?.publicPreview?.trim() || skill?.description || "");
    setBestPractices(skill?.bestPractices ?? { image: "", video: "" });
    setDemoVideoUrls(skill ? getSkillDemoVideoUrls(skill) : []);
    setUploadingMedia(false);
    setZipFile(undefined);
    setCoverFile(undefined);
    setDraft({ title: skill?.title ?? "", description: skill?.description ?? "" });
    editedFields.current = { title: false, description: false };
    setParsingZip(false);
    setZipError("");
    setCoverError("");
    setEditing(skill);
    setError("");
    setSavedHref("");
  }

  function closeForm() {
    previewRequest.current?.abort();
    setEditing(undefined);
  }

  async function selectArchive(file?: RcFile) {
    previewRequest.current?.abort();
    setZipFile(file);
    setError("");
    setZipError("");
    setParsingZip(Boolean(file));
    if (!editing) {
      setDraft((current) => ({
        title: editedFields.current.title ? current.title : "",
        description: editedFields.current.description ? current.description : "",
      }));
    }
    if (!file) return;

    const controller = new AbortController();
    previewRequest.current = controller;
    const data = new FormData();
    data.set("file", file);
    try {
      const response = await fetch("/api/work-skills/preview", { method: "POST", body: data, signal: controller.signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "无法读取 ZIP，请重试。");
      if (!controller.signal.aborted && !editing) {
        setDraft((current) => ({
          title: editedFields.current.title ? current.title : result.title,
          description: editedFields.current.description ? current.description : result.description,
        }));
      }
    } catch (error) {
      if (!controller.signal.aborted) setZipError(error instanceof Error ? error.message : "无法读取 ZIP，请重试。");
    } finally {
      if (!controller.signal.aborted) setParsingZip(false);
    }
  }

  function updateDraft(field: "title" | "description", value: string) {
    editedFields.current[field] = true;
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleCategoryCreated(href: string, category: SkillCategory) {
    setSkillCollections((current) => current.map((collection) => collection.href === href
      ? { ...collection, categories: [...collection.categories, category] }
      : collection));
    if (editing !== undefined) setCategoryId(category.id);
    setCategoryNotice(`已新增分类「${category.name}」`);
    setAddingCategory(false);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || parsingZip || uploadingMedia || editing === undefined) return;

    const data = new FormData(event.currentTarget);
    const collection = getCollection(categoryId);
    if (!collection) {
      setError("请选择分类。");
      return;
    }
    data.set("categoryId", categoryId);
    const isVerticalSkill = collection.href === "/vertical-skills";
    const eligibleForSale = isVerticalSkill && !editing?.bundled;
    const paid = sale === "paid";
    if (!eligibleForSale && (paid || (editing?.purchasePending && sale === "pending"))) {
      setError("单件买断和暂未开放仅用于垂类 Skills。移动到当前集合前，请明确选择免费下载。");
      return;
    }
    if (paid && !parseSkillPrice(price)) {
      setError("请输入大于 0、最多两位小数的人民币价格。");
      return;
    }
    if (eligibleForSale || editing?.priceFen || editing?.purchasePending) {
      data.set("sale", sale);
    }
    if (paid) data.set("price", price);
    if (isVerticalSkill) {
      const introduction = publicPreview.trim();
      if (!introduction) {
        setError("请填写产品详情介绍。");
        return;
      }
      const videos = demoVideoUrls.map((url) => url.trim()).filter(Boolean);
      const invalidVideo = demoVideoUrls.findIndex((url) => url.trim() && !parseSkillDemoVideo(url));
      if (invalidVideo >= 0) {
        setError(`第 ${invalidVideo + 1} 个视频地址无效，请填写 B 站视频地址或 HTTPS 的 MP4、WebM 直链。`);
        return;
      }
      data.set("publicPreview", introduction);
      data.set("bestPracticeImage", bestPractices.image);
      data.set("bestPracticeVideo", bestPractices.video);
      data.set("demoVideoUrls", videos[0] ?? "");
      for (const video of videos.slice(1)) data.append("demoVideoUrls", video);
    }
    if (!editing && !zipFile) {
      setError("请先选择 ZIP 文件。");
      return;
    }
    if (zipFile) data.set("file", zipFile);
    if (coverFile) data.set("cover", coverFile);

    setBusy(true);
    setError("");
    setSavedHref("");
    try {
      const response = await fetch(editing ? `/api/work-skills/${editing.id}` : "/api/work-skills", {
        method: editing ? "PUT" : "POST",
        body: data,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "保存失败，请重试");
      request.invalidateCachedReads("work-skills");
      setLoadRevision((revision) => revision + 1);
      setSavedHref(`${collection.href}/${result.id}`);
      setZipFile(undefined);
      closeForm();
    } catch (error) {
      setError(error instanceof Error ? error.message : "保存失败，请重试");
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete(skill: CatalogSkill) {
    modal.confirm({
      title: `${skill.publishedForSale ? "下架" : "删除"}「${skill.title}」？`,
      content: skill.publishedForSale ? "商品将从目录移除，已有订单仍可访问已购 ZIP。"
        : skill.bundled ? "此条目将从公开目录移除。" : "条目及上传的 ZIP 将被删除。",
      okText: skill.publishedForSale ? "下架" : "删除",
      okType: "danger",
      cancelText: "取消",
      async onOk() {
        setBusy(true);
        setError("");
        setSavedHref("");
        try {
          const response = await fetch(`/api/work-skills/${skill.id}`, { method: "DELETE" });
          if (!response.ok) throw new Error("删除失败，请重试");
          request.invalidateCachedReads("work-skills");
          setSkills((items) => items.filter(({ id }) => id !== skill.id));
          setLoadRevision((revision) => revision + 1);
        } catch (error) {
          setError(error instanceof Error ? error.message : "删除失败，请重试");
        } finally {
          setBusy(false);
        }
      },
    });
  }

  const collections = editing?.bundled
    ? skillCollections.filter((collection) => collection === getCollection(editing.categoryId))
    : skillCollections;
  const isVerticalSkill = getCollection(categoryId)?.href === "/vertical-skills";
  const canSell = isVerticalSkill && !editing?.bundled;

  return (
    <div className="min-w-0 space-y-5">
      <div className="admin-page-heading">
        <h1>Skills 管理</h1>
        <div className="flex flex-wrap gap-2">
          <AppButton asChild variant="outline" className="admin-action"><Link href="/admin/work-skills/orders">商品订单</Link></AppButton>
          <AppButton type="button" variant="outline" className="admin-action gap-2" disabled={busy || !collections.length}
            onClick={() => { setCategoryNotice(""); setAddingCategory(true); }}>
            <FolderPlus size={16} aria-hidden /> 新增分类
          </AppButton>
          <AppButton type="button" className="admin-action gap-2" disabled={busy} onClick={() => openForm(null)}>
            <Upload size={16} aria-hidden /> 上传 Skill
          </AppButton>
        </div>
      </div>
      {editing === undefined && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {savedHref && <p role="status" className="mt-3 text-sm">已保存。 <Link href={savedHref} className="underline">查看 Skill</Link></p>}
      {editing === undefined && categoryNotice && <p role="status" className="text-sm text-muted-foreground">{categoryNotice}</p>}
      <section aria-labelledby="skill-list-title" aria-busy={loading}>
        <h2 id="skill-list-title" className="sr-only">已有 Skills</h2>
        {loading && !skills.length && <p role="status" className="admin-settings-panel text-muted-foreground">加载中…</p>}
        {loadError && (
          <div className="admin-settings-panel mb-4 flex flex-wrap items-center gap-2">
            <p role="alert">{loadError}</p>
            <Button onClick={() => setLoadRevision((revision) => revision + 1)}>重试</Button>
          </div>
        )}
        {!loading && !loadError && !skills.length && <p className="admin-settings-panel text-muted-foreground">暂无 Skills</p>}
        <ul className="admin-card-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
          {skills.map((skill) => {
            const collection = getCollection(skill.categoryId);
            const categoryIndex = collection?.categories.findIndex(({ id }) => id === skill.categoryId) ?? -1;
            const category = collection?.categories[categoryIndex];
            const coverBackground = skill.bundled && !skill.customCover
              ? undefined
              : skillCoverBackgrounds[Math.max(categoryIndex, 0) % skillCoverBackgrounds.length];
            return (
              <li key={skill.id} className="admin-settings-panel flex flex-col overflow-hidden !p-0">
                <AdminCardCover src={skill.imageUrl} framed backgroundColor={coverBackground} />
                <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                  <div className="min-w-0 space-y-1 break-words">
                    <Link href={`${collection?.href ?? "/work-skills"}/${skill.id}`} className="font-semibold hover:underline">{skill.title}</Link>
                    <p className="text-sm text-muted-foreground">{collection?.title} · {category?.name ?? skill.categoryId}
                      {collection?.href === "/vertical-skills" && (skill.purchasePending ? " · 暂未开放" : skill.priceFen ? ` · ¥${skillPriceAmount(skill.priceFen)}` : " · 免费")}
                    </p>
                  </div>
                  <p className="flex-1 whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">{skill.description}</p>
                  <div className="grid grid-cols-3 gap-2 [&>button]:h-auto [&>button]:min-h-8 [&>button]:gap-1.5 [&>button]:whitespace-normal [&>button]:px-2 [&>button]:py-1 [&_svg]:shrink-0">
                    <CopyPromptButton text={skillAgentCommand(skill.id, skill.title, Boolean(skill.priceFen || skill.purchasePending))} label="复制执行指令" />
                    <AppButton type="button" variant="outline" size="sm" disabled={busy} onClick={() => openForm(skill)}>编辑</AppButton>
                    <AppButton type="button" variant="outline" size="sm" disabled={busy}
                      className="border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
                      onClick={() => confirmDelete(skill)}>{skill.publishedForSale ? "下架" : "删除"}</AppButton>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <Modal
        open={editing !== undefined}
        title={editing ? "编辑 Skill" : "上传 Skill"}
        width={680}
        onCancel={() => { if (!busy && !addingCategory) closeForm(); }}
        closable={!busy && !addingCategory}
        keyboard={!busy && !addingCategory}
        maskClosable={false}
        footer={null}
        rootClassName="admin-theme"
      >
        {editing !== undefined && (
          <form key={editing?.id ?? "new"} onSubmit={save} className="mt-4" aria-busy={busy || parsingZip}>
            <fieldset disabled={busy} className="min-w-0 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <p className="text-sm font-medium">Skill ZIP{editing && <span className="ml-2 text-xs font-normal text-muted-foreground">可选</span>}</p>
                  <SkillZipUpload
                    compact
                    file={zipFile}
                    disabled={busy}
                    onChange={(file) => { void selectArchive(file); }}
                    onInvalid={setZipError}
                    hint="最大 8 MB，须包含 SKILL.md 或 README.md。"
                  />
                  {parsingZip && <p role="status" className="text-sm text-muted-foreground">正在读取 ZIP…</p>}
                  {zipError && <p role="alert" className="text-sm text-destructive">{zipError}</p>}
                </div>
                <div className="min-w-0 space-y-1.5">
                  <p className="text-sm font-medium">封面<span className="ml-2 text-xs font-normal text-muted-foreground">可选</span></p>
                  <SkillCoverUpload
                    compact
                    preview={!coverFile && editing?.imageUrl ? (
                      <AdminCardCover src={editing.imageUrl} variant="thumbnail" fit="contain" />
                    ) : undefined}
                    file={coverFile}
                    disabled={busy}
                    onChange={(file) => { setCoverFile(file); setCoverError(""); }}
                    onInvalid={setCoverError}
                    hint="支持 PNG、JPEG、WebP、GIF、AVIF，最大 4 MB。"
                  />
                  {coverError && <p role="alert" className="text-sm text-destructive">{coverError}</p>}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block min-w-0 space-y-1 text-sm font-medium">
                  <span className="flex h-8 items-center">名称</span>
                  <Input required name="title" value={draft.title} onChange={(event) => updateDraft("title", event.target.value)} maxLength={80} />
                </label>
                <div className="min-w-0 space-y-1 text-sm font-medium">
                  <div className="flex h-8 items-center justify-between gap-2">
                    <label htmlFor="skill-category">分类</label>
                    <AppButton type="button" variant="ghost" size="sm" className="admin-action gap-1.5" disabled={busy || !collections.length}
                      onClick={() => { setCategoryNotice(""); setAddingCategory(true); }}>
                      <FolderPlus size={15} aria-hidden /> 新增分类
                    </AppButton>
                  </div>
                  <Select<string>
                    id="skill-category"
                    className="w-full"
                    value={categoryId || undefined}
                    onChange={setCategoryId}
                    disabled={busy}
                    aria-required="true"
                    placeholder="选择分类"
                    options={collections.map(({ title, categories }) => ({
                      label: title,
                      options: categories.map(({ id, name }) => ({ value: id, label: name })),
                    }))}
                  />
                </div>
              </div>
              <label className="block space-y-1 text-sm font-medium">
                <span>简介</span>
                <Input.TextArea required name="description" value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} rows={3} maxLength={300} />
              </label>
              {isVerticalSkill && (
                <SkillProductContentFields introduction={publicPreview} onIntroductionChange={setPublicPreview}
                  bestPractices={bestPractices} onBestPracticesChange={setBestPractices}
                  videoUrls={demoVideoUrls} onVideoUrlsChange={setDemoVideoUrls} onUploadingChange={setUploadingMedia} disabled={busy} />
              )}
              {(canSell || sale === "paid" || Boolean(editing?.priceFen || editing?.purchasePending)) && (
                <div className="space-y-3 rounded-lg border border-border p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1 text-sm font-medium">
                      <label htmlFor="skill-sale-mode">销售方式</label>
                      <Select<SkillSaleMode> id="skill-sale-mode" className="w-full" value={sale} onChange={setSale}
                        options={[{ value: "pending", label: "暂未开放" }, { value: "free", label: "免费下载" }, { value: "paid", label: "单件买断" }]} />
                    </div>
                    {sale === "paid" && (
                      <label className="block space-y-1 text-sm font-medium">
                        <span>价格（元）</span>
                        <Input required inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="例如 19.90" />
                      </label>
                    )}
                  </div>
                </div>
              )}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button onClick={closeForm}>取消</Button>
                <Button type="primary" htmlType="submit" loading={busy} disabled={parsingZip || uploadingMedia}>{editing ? "保存修改" : "上传 ZIP"}</Button>
              </div>
            </fieldset>
          </form>
        )}
      </Modal>
      {addingCategory && (
        <CreateCategoryDialog
          collections={collections}
          initialHref={(editing !== undefined && getCollection(categoryId)?.href) || collections[0]?.href || ""}
          endpoint="/api/work-skills/categories"
          onClose={() => setAddingCategory(false)}
          onCreated={handleCategoryCreated}
        />
      )}
    </div>
  );
}
