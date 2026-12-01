"use client";

import AdminCardCover from "@/app/admin/components/AdminCardCover";
import SkillZipUpload from "@/app/admin/components/SkillZipUpload";
import { App as AntApp, Button, Input, Modal, Select } from "antd";
import type { RcFile } from "antd/es/upload";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { FolderPlus, Upload } from "lucide-react";
import { Button as AppButton } from "@/components/ui/button";
import CopyPromptButton from "@/components/CopyPromptButton";
import { getCatalogSkills, type CatalogSkill } from "@/app/business/work-skills";
import type { SkillCategory, SkillCollection } from "@/lib/work-skills";
import { request } from "@/utils/request";
import { skillAgentCommand } from "@/lib/skill-agent-command";
import SkillCategoryDialog from "./SkillCategoryDialog";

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
  const [zipFile, setZipFile] = useState<RcFile>();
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

  function openForm(skill: CatalogSkill | null) {
    setCategoryId(skill?.categoryId ?? skillCollections[0]?.categories[0]?.id ?? "");
    setZipFile(undefined);
    setEditing(skill);
    setError("");
    setSavedHref("");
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
    if (busy || editing === undefined) return;

    const data = new FormData(event.currentTarget);
    const collection = getCollection(categoryId);
    if (!collection) {
      setError("请选择分类。");
      return;
    }
    data.set("categoryId", categoryId);
    if (!editing) {
      if (!zipFile) {
        setError("请先选择 ZIP 文件。");
        return;
      }
      data.set("file", zipFile);
    }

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
      setEditing(undefined);
    } catch (error) {
      setError(error instanceof Error ? error.message : "保存失败，请重试");
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete(skill: CatalogSkill) {
    modal.confirm({
      title: `删除「${skill.title}」？`,
      content: skill.bundled ? "此条目将从公开目录移除。" : "条目及上传的 ZIP 将被删除。",
      okText: "删除",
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

  return (
    <div className="min-w-0 space-y-5">
      <div className="admin-page-heading">
        <h1>Skills 管理</h1>
        <div className="flex flex-wrap gap-2">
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
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {skills.map((skill) => {
            const collection = getCollection(skill.categoryId);
            const category = collection?.categories.find(({ id }) => id === skill.categoryId);
            return (
              <li key={skill.id} className="admin-settings-panel flex flex-col overflow-hidden !p-0">
                <AdminCardCover src={skill.imageUrl} />
                <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                  <div className="min-w-0 space-y-1 break-words">
                    <Link href={`${collection?.href ?? "/work-skills"}/${skill.id}`} className="font-semibold hover:underline">{skill.title}</Link>
                    <p className="text-sm text-muted-foreground">{collection?.title} · {category?.name ?? skill.categoryId}</p>
                  </div>
                  <p className="flex-1 whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">{skill.description}</p>
                  <div className="flex flex-wrap gap-2">
                    <CopyPromptButton text={skillAgentCommand(skill.id, skill.title)} label="复制执行指令" />
                    <Button size="small" disabled={busy} onClick={() => openForm(skill)}>编辑</Button>
                    <Button size="small" danger disabled={busy}
                      onClick={() => confirmDelete(skill)}>删除</Button>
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
        onCancel={() => { if (!busy && !addingCategory) setEditing(undefined); }}
        closable={!busy && !addingCategory}
        keyboard={!busy && !addingCategory}
        maskClosable={false}
        footer={null}
        rootClassName="admin-theme"
      >
        {editing !== undefined && (
          <form key={editing?.id ?? "new"} onSubmit={save} className="mt-4" aria-busy={busy}>
            <fieldset disabled={busy} className="min-w-0 space-y-4">
              <label className="block space-y-1 text-sm font-medium">
                <span>名称</span>
                <Input required name="title" defaultValue={editing?.title} maxLength={80} />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                <span>简介</span>
                <Input.TextArea required name="description" defaultValue={editing?.description} rows={3} maxLength={300} />
              </label>
              <div className="space-y-1 text-sm font-medium">
                <div className="flex items-center justify-between gap-2">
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
              {!editing && (
                <div className="space-y-1">
                  <p className="text-sm font-medium">Skill ZIP</p>
                  <SkillZipUpload
                    file={zipFile}
                    disabled={busy}
                    onChange={(file) => { setZipFile(file); setError(""); }}
                    onInvalid={setError}
                    hint="最大 8 MB，须包含 README.md，可以附带封面和正文图片。"
                  />
                </div>
              )}
              <div className="flex gap-2">
                <Button type="primary" htmlType="submit" loading={busy}>{editing ? "保存修改" : "上传 ZIP"}</Button>
                <Button onClick={() => setEditing(undefined)}>取消</Button>
              </div>
            </fieldset>
            {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
          </form>
        )}
      </Modal>
      {addingCategory && (
        <SkillCategoryDialog
          collections={collections}
          initialHref={(editing !== undefined && getCollection(categoryId)?.href) || collections[0]?.href || ""}
          onClose={() => setAddingCategory(false)}
          onCreated={handleCategoryCreated}
        />
      )}
    </div>
  );
}
