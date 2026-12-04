"use client";

import AdminCardCover from "@/app/admin/components/AdminCardCover";
import AdminMarkdownEditor from "@/app/admin/components/AdminMarkdownEditor";
import { Button, Input } from "antd";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { ContentGroup, ContentSection } from "@/lib/public-content";

export default function PublicContentForm({ section, groups, richMarkdown = false }: {
  section: ContentSection;
  groups: ContentGroup[];
  richMarkdown?: boolean;
}) {
  const savedValues = useRef<Record<string, string>>({});
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; failed: boolean }>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const defaults = Object.fromEntries(groups.flatMap(({ fields }) => fields.map(({ key, value }) => [key, value])));
    const values = Object.fromEntries(Array.from(new FormData(form)).filter(([key, value]) =>
      value !== (savedValues.current[key] ?? defaults[key]),
    ));
    if (!Object.keys(values).length) {
      setFeedback({ message: "内容没有变更", failed: false });
      return;
    }
    setSaving(true);
    setFeedback(undefined);
    try {
      const response = await fetch(`/api/public-content/${section}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "保存失败，请重试");
      const saved: Record<string, string> = result.values;
      Object.assign(savedValues.current, saved);
      setDraftValues((current) => ({ ...current, ...saved }));
      setFeedback({ message: "已保存", failed: false });
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "保存失败，请重试", failed: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={save} className="min-w-0 space-y-3">
      <fieldset disabled={saving} className="min-w-0 space-y-3">
        {groups.map(({ title, fields }, index) => {
          const image = fields.find(({ key, type }) => type === "url" && (key === "image" || key.endsWith("-image")));
          const coverUrl = image && (savedValues.current[image.key] ?? image.value);
          return (
            <div key={fields[0].key} className="admin-settings-panel overflow-hidden !p-0">
              <AdminCardCover src={coverUrl} variant="wide" fit="contain" />
              <details open={index === 0 ? true : undefined} className="p-4 sm:p-5">
                <summary className="cursor-pointer font-medium">{title}</summary>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {fields.map(({ key, label, value, type, optional }) => {
                    if (richMarkdown && type === "markdown") {
                      return (
                        <div key={key} className="min-w-0 space-y-1 md:col-span-2">
                          <p className="text-sm font-medium">{label}</p>
                          <input type="hidden" name={key} value={draftValues[key] ?? value} />
                          <div className="h-[65vh] min-h-[24rem] overflow-hidden rounded-lg border border-border">
                            <AdminMarkdownEditor
                              initialContent={value}
                              onChange={(content) => setDraftValues((current) => ({ ...current, [key]: content }))}
                            />
                          </div>
                        </div>
                      );
                    }
                    const props = {
                      name: key,
                      value: draftValues[key] ?? value,
                      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                        const nextValue = event.target.value;
                        setDraftValues((current) => ({ ...current, [key]: nextValue }));
                      },
                      required: !optional,
                      maxLength: type === "markdown" ? 100_000 : 2_000,
                    };
                    return (
                      <label key={key} className={`block min-w-0 space-y-1 text-sm font-medium ${type === "markdown" || type === "textarea" ? "md:col-span-2" : ""}`}>
                        <span>{label}{type === "markdown" ? "（Markdown）" : ""}</span>
                        {type === "markdown" || type === "textarea"
                          ? <Input.TextArea {...props} rows={type === "markdown" ? 10 : 3} />
                          : <Input {...props} placeholder={type === "url" ? "/站内路径 或 https://…" : undefined} />}
                      </label>
                    );
                  })}
                </div>
              </details>
            </div>
          );
        })}
      </fieldset>
      <div className="flex items-center gap-3">
        <Button type="primary" htmlType="submit" loading={saving}>保存</Button>
        {feedback && <p role={feedback.failed ? "alert" : "status"}>{feedback.message}</p>}
      </div>
    </form>
  );
}
