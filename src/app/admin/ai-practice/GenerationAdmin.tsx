"use client";

import { PlusOutlined, UploadOutlined } from "@ant-design/icons";
import { App as AntApp, Button, Input, Modal, Select } from "antd";
import type { RcFile } from "antd/es/upload";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import AdminCardCover from "@/app/admin/components/AdminCardCover";
import PublicContentForm from "@/app/admin/components/PublicContentForm";
import SkillZipUpload from "@/app/admin/components/SkillZipUpload";
import {
  generationKinds,
  getGenerationCover,
  getGenerationDownload,
  type GenerationEntry,
  type GenerationKind,
  type GenerationListItem,
  type GenerationSection,
} from "@/app/ai-practice/generation";
import type { ContentGroup } from "@/lib/public-content";

const urlFields = [
  { name: "image", label: "封面地址" },
  { name: "download", label: "下载地址" },
  { name: "href", label: "外部链接" },
] as const;

export default function GenerationAdmin({ section, initialEntries, settings }: {
  section: GenerationSection;
  initialEntries: GenerationListItem[];
  settings: ContentGroup[];
}) {
  const { modal } = AntApp.useApp();
  const [entries, setEntries] = useState(initialEntries);
  const [filter, setFilter] = useState<GenerationKind | "all">("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<GenerationEntry | null>();
  const [entryKind, setEntryKind] = useState<GenerationKind>("prompt");
  const [zipFile, setZipFile] = useState<RcFile>();
  const [busy, setBusy] = useState(false);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const keyword = query.trim().toLowerCase();
  const visibleEntries = entries.filter((entry) =>
    (filter === "all" || entry.kind === filter) &&
    (!keyword || entry.title.toLowerCase().includes(keyword) || entry.summary.toLowerCase().includes(keyword)),
  );

  async function requestEntry<T>(method: string, id?: string, body?: FormData): Promise<T> {
    const response = await fetch(`/api/public-content/${section}/entries${id ? `?id=${encodeURIComponent(id)}` : ""}`, { method, body });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.error || "操作失败，请重试");
    return result;
  }

  async function openForm(entry: GenerationListItem | GenerationKind) {
    setZipFile(undefined);
    setFormError("");
    setListError("");
    setNotice("");
    if (typeof entry === "string") {
      setEntryKind(entry);
      setEditing(null);
      return;
    }

    setBusy(true);
    try {
      const item = await requestEntry<GenerationEntry>("GET", entry.id);
      setEntryKind(item.kind);
      setEditing(item);
    } catch (error) {
      setListError(error instanceof Error ? error.message : "无法读取条目");
    } finally {
      setBusy(false);
    }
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
    if (entryKind === "skill" && zipFile) form.set("zip", zipFile);
    setBusy(true);
    setFormError("");
    try {
      const result = await requestEntry<GenerationEntry>(editing ? "PUT" : "POST", editing?.id, form);
      const { content, ...entry } = result;
      setEntries((items) => editing ? items.map((item) => item.id === entry.id ? entry : item) : [...items, entry]);
      if (!editing) {
        setQuery("");
        setFilter((current) => current === "all" ? current : entry.kind);
      }
      setZipFile(undefined);
      setEditing(undefined);
      setNotice(editing ? "已保存修改" : "已新增条目");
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
        <Select<GenerationKind | "all">
          aria-label="按类型筛选"
          className="w-32"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "全部类型" },
            ...generationKinds.map(({ id, name }) => ({ value: id, label: name })),
          ]}
        />
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Button type="primary" icon={<PlusOutlined />} disabled={busy} onClick={() => void openForm("prompt")}>新增 Prompt</Button>
          <Button icon={<UploadOutlined />} disabled={busy} onClick={() => void openForm("skill")}>上传 Skill</Button>
        </div>
      </div>
      {listError && <p role="alert" className="text-sm text-destructive">{listError}</p>}
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      {visibleEntries.length ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {visibleEntries.map((entry) => (
            <li key={entry.id} className="admin-settings-panel flex flex-col overflow-hidden !p-0">
              <AdminCardCover src={getGenerationCover(section, entry)} />
              <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                <div className="space-y-1 break-words">
                  <Link href={entry.href || `/ai-practice/${section}/${entry.id}`} prefetch={false} className="font-semibold hover:underline">
                    {entry.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">{generationKinds.find(({ id }) => id === entry.kind)?.name}</p>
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
        title={editing ? "编辑条目" : entryKind === "skill" ? "上传 Skill" : "新增 Prompt"}
        onCancel={() => { if (!busy) setEditing(undefined); }}
        closable={!busy}
        keyboard={!busy}
        maskClosable={false}
        footer={null}
        width={720}
        rootClassName="admin-theme"
      >
        {editing !== undefined && (
          <form key={editing?.id ?? "new"} onSubmit={save} className="mt-4" aria-busy={busy}>
            <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <label className={`block space-y-1 text-sm font-medium ${editing ? "" : "sm:col-span-2"}`}>
                <span>标题</span>
                <Input name="title" required maxLength={80} defaultValue={editing?.title} />
              </label>
              {editing && (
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
              <label className="block space-y-1 text-sm font-medium sm:col-span-2">
                <span>摘要</span>
                <Input.TextArea name="summary" required maxLength={2_000} rows={3} defaultValue={editing?.summary} />
              </label>
              {urlFields.map(({ name, label }) => (
                <label key={name} className="block space-y-1 text-sm font-medium">
                  <span>{label}</span>
                  <Input name={name} maxLength={2_000} defaultValue={editing?.[name]} />
                </label>
              ))}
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
                <span>Markdown 正文</span>
                <Input.TextArea name="content" maxLength={100_000} rows={8} defaultValue={editing?.content}
                  aria-describedby="generation-content-hint" />
                <span id="generation-content-hint" className="block text-xs font-normal text-muted-foreground">
                  {entryKind === "skill"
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
    </>
  );
}
