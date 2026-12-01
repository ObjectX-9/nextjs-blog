"use client";

import { Button, Input, Modal, Select } from "antd";
import { useRef, useState, type FormEvent } from "react";
import type { SkillCategory, SkillCollection } from "@/lib/work-skills";

type Props = {
  collections: SkillCollection[];
  initialHref: string;
  onClose: () => void;
  onCreated: (href: string, category: SkillCategory) => void;
};

export default function SkillCategoryDialog({ collections, initialHref, onClose, onCreated }: Props) {
  const [href, setHref] = useState(initialHref);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;

    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!href || !name) {
      setError("请选择集合并填写分类名称。");
      return;
    }

    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/work-skills/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ href, name }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result) throw new Error(result?.error || "新增分类失败，请重试。");
      onCreated(href, result);
    } catch (error) {
      setError(error instanceof Error ? error.message : "新增分类失败，请重试。");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title="新增分类"
      onCancel={() => { if (!saving.current) onClose(); }}
      closable={!busy}
      keyboard={!busy}
      maskClosable={false}
      footer={null}
      rootClassName="admin-theme"
    >
      <form onSubmit={save} className="mt-4 space-y-4" aria-busy={busy}>
        <div className="space-y-1 text-sm font-medium">
          <label htmlFor="skill-category-collection">所属集合</label>
          <Select<string>
            id="skill-category-collection"
            className="w-full"
            value={href || undefined}
            onChange={setHref}
            disabled={busy || collections.length === 1}
            placeholder="选择集合"
            options={collections.map(({ href, title }) => ({ value: href, label: title }))}
          />
        </div>
        <div className="space-y-1 text-sm font-medium">
          <label htmlFor="skill-category-name">分类名称</label>
          <Input id="skill-category-name" name="name" required maxLength={40} disabled={busy} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose} disabled={busy}>取消</Button>
          <Button type="primary" htmlType="submit" loading={busy} disabled={!href}>创建分类</Button>
        </div>
      </form>
    </Modal>
  );
}
