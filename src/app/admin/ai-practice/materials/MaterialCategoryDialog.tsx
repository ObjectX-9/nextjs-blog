"use client";

import { App, Button, Input, Modal } from "antd";
import { useState, type FormEvent } from "react";
import type { MaterialSubcategory } from "@/app/ai-practice/generation";

export default function MaterialCategoryDialog({ parentId, title, categories, onClose, onChange }: {
  parentId: string;
  title: string;
  categories: MaterialSubcategory[];
  onClose: () => void;
  onChange: (categories: MaterialSubcategory[], addedId?: string) => void;
}) {
  const { modal } = App.useApp();
  const [editing, setEditing] = useState<MaterialSubcategory>();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function request(method: "POST" | "PATCH" | "DELETE", id?: string) {
    const params = new URLSearchParams({ category: parentId });
    if (id) params.set("id", id);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/public-content/materials/categories?${params}`, {
        method,
        ...(method !== "DELETE" && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result) throw new Error(result?.error || "操作失败，请重试");
      if (method === "DELETE") {
        onChange(categories.filter((category) => category.id !== id));
      } else if (method === "PATCH") {
        onChange(categories.map((category) => category.id === id ? result : category));
      } else {
        onChange([...categories, result], result.id);
      }
      if (method !== "DELETE" || editing?.id === id) {
        setEditing(undefined);
        setName("");
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "操作失败，请重试");
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!busy && name.trim()) void request(editing ? "PATCH" : "POST", editing?.id);
  }

  function remove(category: MaterialSubcategory) {
    modal.confirm({
      title: `删除「${category.name}」？`,
      content: "只有空分类可以删除。",
      okText: "删除",
      okType: "danger",
      cancelText: "取消",
      onOk: () => request("DELETE", category.id),
    });
  }

  return (
    <Modal open title={`${title}分类管理`} footer={null} rootClassName="admin-theme"
      closable={!busy} keyboard={!busy} maskClosable={false} onCancel={() => { if (!busy) onClose(); }}>
      <ul className="mt-4 space-y-2">
        {categories.map((category) => (
          <li key={category.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-2">
            <span className="min-w-0 break-words px-1 text-sm">{category.name}</span>
            <div className="flex shrink-0 gap-2">
              <Button size="small" disabled={busy} onClick={() => {
                setEditing(category);
                setName(category.name);
                setError("");
              }}>改名</Button>
              <Button size="small" danger disabled={busy} onClick={() => remove(category)}>删除</Button>
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={save} className="mt-4 space-y-2" aria-busy={busy}>
        <label htmlFor="material-category-name" className="text-sm font-medium">{editing ? "修改分类名称" : "新增分类"}</label>
        <div className="flex flex-wrap gap-2">
          <Input id="material-category-name" className="min-w-32 flex-1" value={name} disabled={busy}
            maxLength={40} required onChange={(event) => setName(event.target.value)} />
          <Button type="primary" htmlType="submit" loading={busy} disabled={!name.trim()}>{editing ? "保存" : "添加"}</Button>
          {editing && <Button disabled={busy} onClick={() => { setEditing(undefined); setName(""); }}>取消改名</Button>}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>
    </Modal>
  );
}
