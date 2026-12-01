"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Alert,
  Button,
  Input,
  Tabs,
  Card,
  Statistic,
  Modal,
  Skeleton,
  type DatePickerProps,
} from "antd";
import { Pencil, Save } from "lucide-react";
import dayjs from "dayjs";
import { BasicInfoTab } from "./components/BasicInfoTab";
import { ImageUpload } from "./components/ImageUpload";
import { useSiteManagement } from "./hooks/useSiteManagement";
import type { SiteWithId } from "./types";
import "./site-settings.css";

const loadingTab = () => <Skeleton active />;
const SiteDatePicker = dynamic<DatePickerProps>(() => import("antd/es/date-picker"), {
  loading: () => <Skeleton.Input active block />,
});
const AuthorInfoTab = dynamic(() => import("./components/AuthorInfoTab").then(module => module.AuthorInfoTab), { loading: loadingTab });
const SeoSettingsTab = dynamic(() => import("./components/SeoSettingsTab").then(module => module.SeoSettingsTab), { loading: loadingTab });
const VerificationTab = dynamic(() => import("./components/VerificationTab").then(module => module.VerificationTab), { loading: loadingTab });
const AnalyticsTab = dynamic(() => import("./components/AnalyticsTab").then(module => module.AnalyticsTab), { loading: loadingTab });
const CommentsTab = dynamic(() => import("./components/CommentsTab").then(module => module.CommentsTab), { loading: loadingTab });

export default function SiteManagement({ initialSite }: { initialSite?: SiteWithId }) {
  const {
    site,
    isEditing,
    editedSite,
    isLoadingSite,
    loadError,
    isSaving,
    saveError,
    hasChanges,
    contextHolder,
    fileState,
    captchas,
    isLoadingCaptchas,
    handleInputChange,
    handleFileSelect,
    handleRemoveFile,
    handleSave,
    handleCancel,
    fetchAllCaptchas,
    setIsEditing,
    fetchSite,
  } = useSiteManagement(initialSite);

  const [activeTab, setActiveTab] = useState("basic");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const canEdit = isEditing && !isSaving;

  useEffect(() => { setHydrated(true); }, []);

  useEffect(() => {
    if (activeTab === "verification") {
      fetchAllCaptchas();
    }
  }, [activeTab, fetchAllCaptchas]);

  useEffect(() => {
    if (!isEditing || !hasChanges) return;
    const preventClose = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", preventClose);
    return () => window.removeEventListener("beforeunload", preventClose);
  }, [hasChanges, isEditing]);

  const renderImageUpload = (field: string, label: string, value: string) => (
    <ImageUpload
      field={field}
      label={label}
      value={value}
      isEditing={canEdit}
      fileState={fileState}
      handleInputChange={handleInputChange}
      handleFileSelect={handleFileSelect}
      handleRemoveFile={handleRemoveFile}
    />
  );

  const tabItems = [
    {
      key: "basic",
      label: "基本信息",
      children: (
        <BasicInfoTab
          editedSite={editedSite}
          isEditing={canEdit}
          handleInputChange={handleInputChange}
          renderImageUpload={renderImageUpload}
        />
      ),
    },
    {
      key: "author",
      label: "作者信息",
      children: (
        <AuthorInfoTab
          editedSite={editedSite}
          isEditing={canEdit}
          handleInputChange={handleInputChange}
          renderImageUpload={renderImageUpload}
        />
      ),
    },
    {
      key: "seo",
      label: "SEO 设置",
      children: (
        <SeoSettingsTab
          editedSite={editedSite}
          isEditing={canEdit}
          handleInputChange={handleInputChange}
        />
      ),
    },
    {
      key: "verification",
      label: "验证设置",
      children: (
        <VerificationTab
          editedSite={editedSite}
          isEditing={canEdit}
          handleInputChange={handleInputChange}
          captchas={captchas}
          isLoadingCaptchas={isLoadingCaptchas}
          refreshCaptchas={fetchAllCaptchas}
        />
      ),
    },
    {
      key: "analytics",
      label: "统计分析",
      children: (
        <AnalyticsTab
          editedSite={editedSite}
          isEditing={canEdit}
          handleInputChange={handleInputChange}
        />
      ),
    },
    {
      key: "comments",
      label: "评论配置",
      children: (
        <CommentsTab
          editedSite={editedSite}
          isEditing={canEdit}
          handleInputChange={handleInputChange}
        />
      ),
    },
  ];

  const createdAt = dayjs(site.createdAt);
  const cancelEdit = () => {
    if (hasChanges) setConfirmDiscard(true);
    else handleCancel();
  };

  return (
    <div className="site-settings w-full min-w-0" data-ssr={hydrated ? undefined : ""}>
      {contextHolder}

      <header className="site-settings-toolbar">
        <div className="site-settings-title">
          <h1>网站信息管理</h1>
          {isEditing && (
            <span className="site-settings-state" data-dirty={hasChanges} role="status">
              {isSaving ? "正在保存" : hasChanges ? "有未保存的修改" : "编辑模式"}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isEditing ? (
            <>
              <Button onClick={cancelEdit} disabled={isSaving}>取消</Button>
              <Button type="primary" icon={<Save size={15} />} onClick={handleSave} loading={isSaving} disabled={!hasChanges}>
                保存
              </Button>
            </>
          ) : (
            <Button type="primary" icon={<Pencil size={15} />} onClick={() => setIsEditing(true)} disabled={!hydrated || isLoadingSite || !!loadError}>
              编辑
            </Button>
          )}
        </div>
      </header>

      {isLoadingSite ? (
        <div className="admin-settings-panel" role="status" aria-label="正在加载网站信息">
          <Skeleton active paragraph={{ rows: 4 }} />
        </div>
      ) : loadError ? (
        <Alert type="error" showIcon message={loadError} action={<Button onClick={fetchSite}>重试</Button>} />
      ) : (
        <>
          {saveError && <Alert className="mb-4" type="error" showIcon message={saveError} />}
          <div className="site-settings-metrics">
            <Card>
              {isEditing ? (
                <>
                  <label htmlFor="site-visit-count" className="site-settings-metric-label">访问人数</label>
                  <Input
                    id="site-visit-count"
                    type="number"
                    value={editedSite.visitCount ?? ""}
                    onChange={(event) => handleInputChange("visitCount", event.target.value)}
                    disabled={isSaving}
                  />
                </>
              ) : <Statistic title="访问人数" value={site.visitCount} />}
            </Card>
            <Card>
              {isEditing ? (
                <>
                  <label htmlFor="site-like-count" className="site-settings-metric-label">点赞数</label>
                  <Input
                    id="site-like-count"
                    type="number"
                    value={editedSite.likeCount ?? ""}
                    onChange={(event) => handleInputChange("likeCount", event.target.value)}
                    disabled={isSaving}
                  />
                </>
              ) : <Statistic title="点赞数" value={site.likeCount} />}
            </Card>
            <Card className="site-settings-date">
              {isEditing ? (
                <>
                  <label htmlFor="site-created-at" className="site-settings-metric-label">创建时间</label>
                  <SiteDatePicker
                    id="site-created-at"
                    className="w-full"
                    showTime
                    allowClear={false}
                    value={dayjs(editedSite.createdAt)}
                    onChange={(date) => { if (date) handleInputChange("createdAt", date.toDate()); }}
                    disabled={isSaving}
                  />
                </>
              ) : (
                <Statistic
                  title="创建时间"
                  value={createdAt.isValid() ? createdAt.format("YYYY年MM月DD日") : "—"}
                  formatter={value => <span suppressHydrationWarning>{value}</span>}
                />
              )}
            </Card>
          </div>

          <div className="admin-settings-panel" aria-busy={isSaving}>
            <div className="site-settings-tab-picker">
              <label htmlFor="site-settings-section">设置分类</label>
              <select className="admin-field" id="site-settings-section" value={activeTab} onChange={(event) => setActiveTab(event.target.value)}>
                {tabItems.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            <Tabs className="site-settings-tabs" activeKey={activeTab} onChange={setActiveTab} items={tabItems} />
          </div>
        </>
      )}

      <Modal
        title="放弃未保存的修改？"
        open={confirmDiscard}
        onCancel={() => setConfirmDiscard(false)}
        onOk={() => {
          handleCancel();
          setConfirmDiscard(false);
        }}
        okText="放弃修改"
        okButtonProps={{ danger: true }}
        cancelText="继续编辑"
      >
        本次输入和选择的图片会一并清除。
      </Modal>
    </div>
  );
}
