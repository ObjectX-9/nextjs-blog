import { useState, useCallback, useEffect, useRef } from "react";
import { message } from "antd";
import { SiteWithId, EditableSite, CaptchaDetail, FileState } from "../types";
import { api } from "../api";
import { useLocalCache } from "../../../hooks/useLocalCache";
import { useSiteStore } from "@/store/site";
import { verifyService } from "@/app/business/verify";
import { CaptchaType } from "@/app/model/captcha";

// 缓存键常量
const CACHE_KEYS = {
  SITE_INFO: 'admin_site_info',
};
const displayedServerSites = new WeakSet<SiteWithId>();

// 缓存时间常量（30分钟）
const CACHE_DURATION = 30 * 60 * 1000;

// 默认值
export const defaultSite: SiteWithId = {
  createdAt: new Date(),
  visitCount: 0,
  likeCount: 0,
  favicon: "",
  qrcode: "",
  appreciationCode: "",
  wechatGroup: "",
  wechatGroupName: "",
  wechatKeyword: "",
  googleTagManagerId: "",
  googleAdsenseId: "",
  backgroundImage: "",
  title: "",
  description: "",
  author: {
    name: "",
    avatar: "",
    bio: "",
    description: "",
    education: [],
  },
  seo: {
    keywords: [],
    description: "",
  },
  isOpenVerifyArticle: false,
  verificationCodeExpirationTime: 24,
  workspaceBgUrl1: "",
  workspaceBgUrl2: "",
};

// 编辑时使用的默认值
export const defaultEditableSite: EditableSite = {
  ...defaultSite,
  visitCount: null,
  likeCount: null,
};

function withSiteDefaults(data: SiteWithId): SiteWithId {
  return {
    ...data,
    isOpenVerifyArticle: data.isOpenVerifyArticle ?? false,
    verificationCodeExpirationTime: data.verificationCodeExpirationTime ?? 24,
    wechatGroupName: data.wechatGroupName ?? "",
    wechatKeyword: data.wechatKeyword ?? "",
    googleTagManagerId: data.googleTagManagerId ?? "",
    googleAdsenseId: data.googleAdsenseId ?? "",
    isOpenGtm: data.isOpenGtm ?? false,
    isOpenAdsense: data.isOpenAdsense ?? false,
  };
}

export const useSiteManagement = (initialSite?: SiteWithId) => {
  const [initial] = useState(() => initialSite && !displayedServerSites.has(initialSite)
    ? { source: initialSite, data: withSiteDefaults(initialSite) }
    : undefined);
  const [site, setSite] = useState<SiteWithId>(initial?.data ?? defaultSite);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoadingSite, setIsLoadingSite] = useState(!initial);
  const [loadError, setLoadError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const saving = useRef(false);
  const previewUrls = useRef<Record<string, string>>({});
  const uploadedFiles = useRef(new WeakMap<File, string>());
  const [editedSite, setEditedSite] = useState<EditableSite>(initial?.data ?? defaultEditableSite);
  const [messageApi, contextHolder] = message.useMessage();
  const [fileState, setFileState] = useState<FileState>({
    selectedFiles: {},
    previewUrls: {},
  });
  const [captchas, setCaptchas] = useState<CaptchaDetail[]>([]);
  const [isLoadingCaptchas, setIsLoadingCaptchas] = useState(false);

  const clearPreviews = useCallback(() => {
    Object.values(previewUrls.current).forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current = {};
  }, []);

  useEffect(() => clearPreviews, [clearPreviews]);

  const hasChanges = JSON.stringify(editedSite) !== JSON.stringify(site)
    || Object.keys(fileState.selectedFiles).length > 0;

  // 使用本地缓存钩子
  const { getFromCache, setCache } = useLocalCache(CACHE_DURATION);

  const applySite = useCallback((data: SiteWithId, cache = true) => {
    const siteWithDefaults = withSiteDefaults(data);
    setSite(siteWithDefaults);
    setEditedSite(siteWithDefaults);
    if (cache) setCache(CACHE_KEYS.SITE_INFO, siteWithDefaults);
  }, [setCache]);

  const fetchSite = useCallback(async () => {
    setIsLoadingSite(true);
    setLoadError(undefined);
    try {
      const cachedSite = getFromCache<SiteWithId>(CACHE_KEYS.SITE_INFO);
      if (cachedSite) {
        applySite(cachedSite, false);
        return;
      }

      const data = await api.fetchSite();
      if (!data.success || !data.site) {
        throw new Error(data.error || "获取网站信息失败");
      }
      applySite(data.site);
    } catch {
      setLoadError("暂时无法获取网站信息，请重试。");
    } finally {
      setIsLoadingSite(false);
    }
  }, [getFromCache, applySite]);

  useEffect(() => {
    if (!initial) {
      void fetchSite();
      return;
    }
    displayedServerSites.add(initial.source);
    setCache(CACHE_KEYS.SITE_INFO, initial.data);
  }, [fetchSite, initial, setCache]);

  const handleInputChange = useCallback((field: string, value: any) => {
    setEditedSite((prev) => {
      const fields = field.split(".");
      if (fields.length === 1) {
        if (field === "visitCount" || field === "likeCount") {
          const numValue = value === "" ? null : Number(value);
          return { ...prev, [field]: numValue };
        }
        if (field === "isOpenVerifyArticle" || field === "isOpenGtm" || field === "isOpenAdsense") {
          const boolValue = value === true;
          return { ...prev, [field]: boolValue };
        }
        return { ...prev, [field]: value };
      }

      const [parentField, childField] = fields;
      if (parentField === "author" || parentField === "seo") {
        return {
          ...prev,
          [parentField]: {
            ...prev[parentField],
            [childField]: value,
          },
        };
      }
      return prev;
    });
  }, []);

  const handleFileSelect = useCallback((field: string, file: File) => {
    if (saving.current) return;
    if (!file.type.startsWith("image/")) {
      messageApi.error("请选择图片文件");
      return;
    }

    const previousUrl = previewUrls.current[field];
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    const url = URL.createObjectURL(file);
    previewUrls.current[field] = url;

    setFileState((previous) => ({
      selectedFiles: { ...previous.selectedFiles, [field]: file },
      previewUrls: { ...previous.previewUrls, [field]: url },
    }));
  }, [messageApi]);

  const handleRemoveFile = useCallback((field: string) => {
    if (saving.current) return;
    const url = previewUrls.current[field];
    if (url) URL.revokeObjectURL(url);
    delete previewUrls.current[field];

    setFileState((previous) => {
      const selectedFiles = { ...previous.selectedFiles };
      const urls = { ...previous.previewUrls };
      delete selectedFiles[field];
      delete urls[field];
      return { selectedFiles, previewUrls: urls };
    });
  }, []);

  const fetchAllCaptchas = useCallback(async () => {
    setIsLoadingCaptchas(true);
    try {
      const data = await verifyService.getAllCaptchas();
      setCaptchas(data.success ? data.captchas.map((captcha) => ({
        ...captcha,
        createdAt: new Date(captcha.createdAt),
        expiresAt: new Date(captcha.expiresAt),
        activatedAt: captcha.activatedAt ? new Date(captcha.activatedAt) : undefined,
      })) : []);
    } catch {
      messageApi.error("获取验证码列表失败");
      setCaptchas([]);
    } finally {
      setIsLoadingCaptchas(false);
    }
  }, [messageApi]);

  const handleSave = useCallback(async () => {
    if (saving.current || !isEditing || !hasChanges) return;
    saving.current = true;
    setIsSaving(true);
    setSaveError(undefined);

    try {
      // 定义需要处理的图片字段
      const imageFields = [
        "favicon",
        "qrcode",
        "appreciationCode",
        "wechatGroup",
        "backgroundImage",
        "author.avatar",
        "workspaceBgUrl1",
        "workspaceBgUrl2",
      ] as const;

      type ImageField = typeof imageFields[number];

      // 类型保护函数
      const isValidImageField = (field: string): field is ImageField => {
        return imageFields.includes(field as ImageField);
      };

      const uploads = await Promise.allSettled(
        Object.keys(fileState.selectedFiles).filter(isValidImageField).map(async (field) => {
          const file = fileState.selectedFiles[field];
          const previousUrl = uploadedFiles.current.get(file);
          if (previousUrl) return { field, url: previousUrl };

          try {
            const { url } = await api.uploadFile(file);
            if (!url) throw new Error("缺少图片地址");
            uploadedFiles.current.set(file, url);
            return { field, url };
          } catch {
            throw new Error(`图片「${file.name}」上传失败，请重试。`);
          }
        }),
      );
      const uploadResults = uploads.map((result) => {
        if (result.status === "rejected") throw result.reason;
        return result.value;
      });

      // 更新 editedSite 中的图片 URL
      const updatedSite = { ...editedSite };
      uploadResults.forEach(({ field, url }) => {
        if (field.startsWith("author.")) {
          const [_, authorField] = field.split(".");
          if (authorField === "avatar") {
            updatedSite.author = {
              ...updatedSite.author,
              avatar: url,
            };
          }
        } else {
          switch (field) {
            case "favicon":
              updatedSite.favicon = url;
              break;
            case "qrcode":
              updatedSite.qrcode = url;
              break;
            case "appreciationCode":
              updatedSite.appreciationCode = url;
              break;
            case "wechatGroup":
              updatedSite.wechatGroup = url;
              break;
            case "backgroundImage":
              updatedSite.backgroundImage = url;
              break;
            case "workspaceBgUrl1":
              updatedSite.workspaceBgUrl1 = url;
              break;
            case "workspaceBgUrl2":
              updatedSite.workspaceBgUrl2 = url;
              break;
          }
        }
      });

      // 准备最终的保存数据
      const finalSiteData = {
        ...updatedSite,
        visitCount: updatedSite.visitCount ?? 0,
        likeCount: updatedSite.likeCount ?? 0,
        isOpenVerifyArticle: updatedSite.isOpenVerifyArticle === true,
        verificationCodeExpirationTime: updatedSite.verificationCodeExpirationTime || 24,
        author: {
          ...updatedSite.author,
          education: updatedSite.author?.education || [],
        },
        seo: {
          keywords: Array.isArray(updatedSite.seo?.keywords) ? updatedSite.seo.keywords : [],
          description: updatedSite.seo?.description || "",
        },
      };

      const data = await api.saveSite(finalSiteData);

      if (!data.success || !data.site) {
        throw new Error(data.errors?.join("、") || data.error || "保存网站信息失败，请重试。");
      }

      clearPreviews();
      setFileState({ selectedFiles: {}, previewUrls: {} });
      applySite(data.site);
      setIsEditing(false);

      if (process.env.NODE_ENV !== 'production' || !process.env.NEXT_PUBLIC_API_URL) {
        useSiteStore.setState({ site: data.site });
      }
      messageApi.success("网站信息更新成功");

      if (!site.isOpenVerifyArticle && data.site.isOpenVerifyArticle) {
        try {
          const { captchas } = await verifyService.getAllCaptchas();
          if (!captchas.some((captcha) => captcha.status === "valid")) {
            await verifyService.createCaptcha({
              type: CaptchaType.ALPHANUMERIC,
              target: "verify-page",
            });
          }
          await fetchAllCaptchas();
        } catch {
          messageApi.warning("验证设置已保存，未能生成验证码。可以在验证设置中手动生成。");
        }
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "保存网站信息失败，请重试。");
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }, [isEditing, hasChanges, editedSite, fileState.selectedFiles, clearPreviews, applySite, site.isOpenVerifyArticle, messageApi, fetchAllCaptchas]);

  const handleCancel = useCallback(() => {
    if (saving.current) return;
    clearPreviews();
    setFileState({ selectedFiles: {}, previewUrls: {} });
    setEditedSite(site);
    setIsEditing(false);
    setSaveError(undefined);
  }, [site, clearPreviews]);

  return {
    site,
    isEditing,
    isLoadingSite,
    loadError,
    isSaving,
    saveError,
    hasChanges,
    editedSite,
    contextHolder,
    fileState,
    captchas,
    isLoadingCaptchas,
    fetchSite,
    handleInputChange,
    handleFileSelect,
    handleRemoveFile,
    handleSave,
    handleCancel,
    fetchAllCaptchas,
    setIsEditing,
  };
};
