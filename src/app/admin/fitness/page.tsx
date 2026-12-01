"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { useAdminPagination } from "@/hooks/useAdminPagination";
import { AdminRecordCover, AdminRecordMedia } from "@/app/admin/components/AdminRecordMedia";
import AdminVideoPreview from "@/app/admin/components/AdminVideoPreview";
import { uploadRecordMedia } from "@/app/admin/components/uploadRecordMedia";
import {
    App as AntApp,
    Alert,
    Empty,
    Button,
    Modal,
    Form,
    Input,
    DatePicker,
    Space,
    Card,
    Typography,
    Popconfirm,
    Pagination,
    Spin,
    Switch,
} from "antd";
import {
    PlusOutlined,
    EditOutlined,
    DeleteOutlined,
    VideoCameraOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { fitnessBusiness } from "@/app/business/fitness";
import { IFitnessRecord, IFitnessImage, IFitnessVideo } from "@/app/model/fitness";

const { Text, Paragraph } = Typography;

async function loadPage(page: number, limit: number, signal: AbortSignal) {
  const { records, pagination } = await fitnessBusiness.getFitnessRecordsWithPagination({ page, limit }, signal);
  return { items: records, total: pagination?.total ?? records.length };
}

export default function FitnessAdmin() {
    const { message } = AntApp.useApp();
    const [form] = Form.useForm();
    const { items: records, page, pageSize, total, loading, error, setPage, refresh } = useAdminPagination(loadPage);
    const [editingRecord, setEditingRecord] = useState<IFitnessRecord | null>(null);
    const [expandedDescriptions, setExpandedDescriptions] = useState<{
        [key: string]: boolean;
    }>({});
    const [saving, setSaving] = useState(false);
    const savePending = useRef(false);
    const uploadedFiles = useRef(new WeakMap<File, string>());
    const [saveError, setSaveError] = useState("");
    const [selectedImages, setSelectedImages] = useState<File[]>([]);
    const [selectedVideos, setSelectedVideos] = useState<File[]>([]);
    const [imagePreviewUrls, setImagePreviewUrls] = useState<string[]>([]);
    const [videoPreviewUrls, setVideoPreviewUrls] = useState<string[]>([]);
    const [douyinUrl, setDouyinUrl] = useState('');


    const handleAddRecord = () => {
        const now = new Date();
        setEditingRecord({
            title: "",
            description: "",
            date: now.toISOString().split('T')[0], // YYYY-MM-DD格式
            images: [],
            videos: [],
        });
        form.resetFields();
        clearMedia();
    };

    const handleEditRecord = (record: IFitnessRecord, index: number) => {
        setEditingRecord({ ...record });
        form.setFieldsValue({
            date: dayjs(record.date),
            title: record.title,
            description: record.description,
            isAdminOnly: record.isAdminOnly || false,
        });
        clearMedia();
    };

    const handleDeleteRecord = async (record: IFitnessRecord) => {
        if (!record._id) return;

        try {
            await fitnessBusiness.deleteFitnessRecord(record._id);
            message.success("删除成功");
            refresh();
        } catch (error) {
            console.error("Error deleting fitness record:", error);
            message.error("删除失败，请重试");
        }
    };

    const handleSaveRecord = async () => {
        if (savePending.current) return;
        savePending.current = true;
        setSaving(true);
        setSaveError("");
        try {
            const values = await form.validateFields();

            let finalImages = editingRecord?.images || [];
            let finalVideos = editingRecord?.videos || [];

            // Upload new images
            if (selectedImages.length > 0) {
                try {
                    const imageUrls = await uploadRecordMedia(selectedImages, "fitness", uploadedFiles.current);
                    const newImages: IFitnessImage[] = imageUrls.map(url => ({ url }));
                    finalImages = [...finalImages, ...newImages];
                } catch (error) {
                    console.error("图片上传失败:", error);
                    message.error("图片上传失败，请重试");
                    return;
                }
            }

            // Upload new videos
            if (selectedVideos.length > 0) {
                try {
                    const videoUrls = await uploadRecordMedia(selectedVideos, "fitness", uploadedFiles.current);
                    const newVideos: IFitnessVideo[] = videoUrls.map(url => ({ url }));
                    finalVideos = [...finalVideos, ...newVideos];
                } catch (error) {
                    console.error("视频上传失败:", error);
                    message.error("视频上传失败，请重试");
                    return;
                }
            }

            const recordToSave = {
                ...editingRecord,
                title: values.title,
                description: values.description,
                date: values.date.format('YYYY-MM-DD'),
                images: finalImages,
                videos: finalVideos,
                isAdminOnly: values.isAdminOnly || false,
            };

            // 保存记录
            try {
                if (recordToSave._id) {
                    // 更新记录
                    await fitnessBusiness.updateFitnessRecord(recordToSave);
                } else {
                    // 创建记录
                    await fitnessBusiness.createFitnessRecord(recordToSave);
                }

                message.success("保存成功");
                refresh(!recordToSave._id);
                setEditingRecord(null);
                form.resetFields();
                clearMedia();
            } catch (error: any) {
                console.error("保存健身记录失败:", error);
                const errorMessage = error?.message || "保存失败，请重试";
                setSaveError(errorMessage);
            }
        } catch (error: any) {
            console.error("处理健身记录时出错:", error);
            const errorMessage = error?.message || "操作失败，请重试";
            if (!(typeof error === "object" && error !== null && "errorFields" in error)) {
                setSaveError(errorMessage);
            }
        } finally {
            savePending.current = false;
            setSaving(false);
        }
    };

    const clearMedia = () => {
        uploadedFiles.current = new WeakMap();
        // Clear preview URLs
        imagePreviewUrls.forEach(url => URL.revokeObjectURL(url));
        videoPreviewUrls.forEach(url => URL.revokeObjectURL(url));

        setSelectedImages([]);
        setSelectedVideos([]);
        setImagePreviewUrls([]);
        setVideoPreviewUrls([]);
        setDouyinUrl('');
    };

    const handleAddDouyinVideo = () => {
        if (!douyinUrl.trim()) {
            message.warning('请输入抖音视频链接');
            return;
        }

        // 验证是否是抖音链接
        if (!douyinUrl.includes('douyin.com') && !douyinUrl.includes('v.douyin.com')) {
            message.warning('请输入有效的抖音视频链接');
            return;
        }

        const newVideo: IFitnessVideo = {
            url: douyinUrl.trim(),
            isDouyin: true,
        };

        setEditingRecord(prev => prev ? {
            ...prev,
            videos: [...(prev.videos || []), newVideo]
        } : null);

        setDouyinUrl('');
        message.success('抖音视频已添加');
    };

    const toggleDescription = (id: string) => {
        setExpandedDescriptions((prev) => ({
            ...prev,
            [id]: !prev[id],
        }));
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        // Validate file types
        const imageFiles = files.filter(file => file.type.startsWith("image/"));
        if (imageFiles.length !== files.length) {
            message.warning("只能选择图片文件");
            return;
        }

        // Check file size (limit to 10MB per image, will be compressed if needed)
        const oversizedFiles = imageFiles.filter(file => file.size > 10 * 1024 * 1024);
        if (oversizedFiles.length > 0) {
            message.warning(`以下图片文件超过10MB限制: ${oversizedFiles.map(f => f.name).join(', ')}`);
            return;
        }

        setSelectedImages(prev => [...prev, ...imageFiles]);

        // Create preview URLs
        const newPreviewUrls = imageFiles.map(file => URL.createObjectURL(file));
        setImagePreviewUrls(prev => [...prev, ...newPreviewUrls]);
    };

    const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        // Validate file types
        const videoFiles = files.filter(file => file.type.startsWith("video/"));
        if (videoFiles.length !== files.length) {
            message.warning("只能选择视频文件");
            return;
        }

        // Check file size (limit to 50MB per video)
        const oversizedFiles = videoFiles.filter(file => file.size > 50 * 1024 * 1024);
        if (oversizedFiles.length > 0) {
            message.warning(`以下视频文件超过50MB限制: ${oversizedFiles.map(f => f.name).join(', ')}`);
            return;
        }

        setSelectedVideos(prev => [...prev, ...videoFiles]);

        // Create preview URLs
        const newPreviewUrls = videoFiles.map(file => URL.createObjectURL(file));
        setVideoPreviewUrls(prev => [...prev, ...newPreviewUrls]);
    };

    const removeImage = (index: number, isNew: boolean = true) => {
        if (isNew) {
            // Remove from new images
            URL.revokeObjectURL(imagePreviewUrls[index]);
            setSelectedImages(prev => prev.filter((_, i) => i !== index));
            setImagePreviewUrls(prev => prev.filter((_, i) => i !== index));
        } else {
            // Remove from existing images
            if (editingRecord?.images) {
                const newImages = [...editingRecord.images];
                newImages.splice(index, 1);
                setEditingRecord({ ...editingRecord, images: newImages });
            }
        }
    };

    const removeVideo = (index: number, isNew: boolean = true) => {
        if (isNew) {
            // Remove from new videos
            URL.revokeObjectURL(videoPreviewUrls[index]);
            setSelectedVideos(prev => prev.filter((_, i) => i !== index));
            setVideoPreviewUrls(prev => prev.filter((_, i) => i !== index));
        } else {
            // Remove from existing videos
            if (editingRecord?.videos) {
                const newVideos = [...editingRecord.videos];
                newVideos.splice(index, 1);
                setEditingRecord({ ...editingRecord, videos: newVideos });
            }
        }
    };

    return (
        <div className="min-w-0">
            <div className="admin-page-heading">
                <Typography.Title level={2} style={{ margin: 0 }}>
                    健身打卡管理
                </Typography.Title>
                <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={handleAddRecord}
                >
                    添加打卡记录
                </Button>
            </div>

            {!!error && <Alert type="error" showIcon className="mb-4" message="无法加载健身记录" action={<Button onClick={() => refresh()}>重试</Button>} />}
            <div className="space-y-4">
                {!loading && !error && !records.length && <Empty description="暂无健身记录" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
                {loading ? <Spin /> : records.map((record, index) => {
                    const coverImage = record.images?.find(({ url }) => url);
                    const coverVideo = coverImage ? undefined : record.videos?.find(({ thumbnail }) => thumbnail);
                    return (
                        <Card
                            key={record._id ?? index}
                            className="w-full overflow-hidden"
                            cover={coverImage || coverVideo ? <AdminRecordCover image={coverImage} video={coverVideo} /> : undefined}
                        >
                            <div className="flex flex-col space-y-4">
                                <div className="flex flex-col space-y-2">
                                    <Space align="start" className="flex-wrap">
                                        <Text type="secondary" className="whitespace-nowrap">
                                            {record.date}
                                        </Text>
                                        <div className="flex items-center gap-2">
                                            <Typography.Title
                                                level={4}
                                                style={{ margin: 0, maxWidth: '100%' }}
                                                ellipsis={{ tooltip: record.title }}
                                            >
                                                {record.title}
                                            </Typography.Title>
                                            {record.isAdminOnly && (
                                                <div className="flex items-center bg-orange-100 text-orange-700 px-2 py-1 rounded text-xs whitespace-nowrap">
                                                    🔒 仅管理员可见
                                                </div>
                                            )}
                                        </div>
                                    </Space>

                                    <AdminRecordMedia
                                        title={record.title}
                                        images={coverImage ? record.images?.filter((image) => image !== coverImage) : record.images}
                                        videos={coverVideo ? record.videos?.filter((video) => video !== coverVideo) : record.videos}
                                    />

                                    <Paragraph
                                        ellipsis={
                                            !expandedDescriptions[record._id ?? String(index)]
                                                ? { rows: 3, expandable: true, symbol: "展开" }
                                                : false
                                        }
                                        onClick={() => toggleDescription(record._id ?? String(index))}
                                        className="text-gray-600 mb-0"
                                    >
                                        {record.description}
                                    </Paragraph>
                                </div>

                                <Space className="justify-end" wrap>
                                    <Button
                                        type="default"
                                        icon={<EditOutlined />}
                                        onClick={() => handleEditRecord(record, index)}
                                    >
                                        编辑
                                    </Button>
                                    <Popconfirm
                                        title="确定要删除这个健身记录吗？"
                                        onConfirm={() => handleDeleteRecord(record)}
                                        okText="确认"
                                        cancelText="取消"
                                    >
                                        <Button danger icon={<DeleteOutlined />}>
                                            删除
                                        </Button>
                                    </Popconfirm>
                                </Space>
                            </div>
                        </Card>
                    );
                })}
            </div>
            {total > pageSize && (
              <Pagination
                className="mt-6"
                current={page}
                pageSize={pageSize}
                total={total}
                showSizeChanger={false}
                onChange={setPage}
              />
            )}

            <Modal
                title={editingRecord?._id ? "编辑记录" : "添加记录"}
                open={!!editingRecord}
                onCancel={() => {
                    if (savePending.current) return;
                    setEditingRecord(null);
                    setSaveError("");
                    form.resetFields();
                    clearMedia();
                }}
                onOk={handleSaveRecord}
                okText="保存"
                maskClosable={false}
                confirmLoading={saving}
                cancelButtonProps={{ disabled: saving }}
                width={800}
            >
                <Form
                    form={form}
                    layout="vertical"
                    disabled={saving}
                    initialValues={{
                        date: editingRecord ? dayjs(editingRecord.date) : dayjs(),
                        title: editingRecord?.title || "",
                        description: editingRecord?.description || "",
                        isAdminOnly: editingRecord?.isAdminOnly || false,
                    }}
                >
                    {saveError && <Alert className="mb-4" type="error" showIcon message={saveError} />}
                    <Form.Item
                        label="日期"
                        name="date"
                        rules={[{ required: true, message: "请选择日期" }]}
                    >
                        <DatePicker style={{ width: "100%" }} />
                    </Form.Item>

                    <Form.Item
                        label="标题"
                        name="title"
                        rules={[{ required: true, whitespace: true, message: "请输入标题" }]}
                    >
                        <Input />
                    </Form.Item>

                    <Form.Item
                        label="描述"
                        name="description"
                        rules={[{ required: true, message: "请输入描述" }]}
                    >
                        <Input.TextArea rows={4} />
                    </Form.Item>

                    <Form.Item
                        label="仅管理员可见"
                        name="isAdminOnly"
                        valuePropName="checked"
                    >
                        <Switch />
                    </Form.Item>

                    {/* 现有图片 */}
                    {editingRecord?.images && editingRecord.images.length > 0 && (
                        <Form.Item label="当前图片">
                            <div className="grid grid-cols-3 gap-2">
                                {editingRecord.images.map((image, index) => (
                                    <div key={index} className="relative">
                                        <Image
                                            src={image.url}
                                            alt="Current"
                                            width={120}
                                            height={120}
                                            className="object-cover rounded"
                                        />
                                        <Button
                                            type="text"
                                            danger
                                            icon={<DeleteOutlined />}
                                            size="small"
                                            className="absolute top-0 right-0"
                                            onClick={() => removeImage(index, false)}
                                        />
                                    </div>
                                ))}
                            </div>
                        </Form.Item>
                    )}

                    {/* 新增图片 */}
                    <Form.Item label="添加图片">
                        <div className="space-y-2">
                            <input
                                type="file"
                                multiple
                                accept="image/*"
                                onChange={handleImageChange}
                                className="admin-file-input block w-full text-sm text-muted-foreground"
                            />
                            {imagePreviewUrls.length > 0 && (
                                <div className="grid grid-cols-3 gap-2 mt-2">
                                    {imagePreviewUrls.map((url, index) => (
                                        <div key={index} className="relative">
                                            <Image
                                                src={url}
                                                alt="Preview"
                                                width={120}
                                                height={120}
                                                className="object-cover rounded"
                                            />
                                            <Button
                                                type="text"
                                                danger
                                                icon={<DeleteOutlined />}
                                                size="small"
                                                className="absolute top-0 right-0"
                                                onClick={() => removeImage(index, true)}
                                            />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </Form.Item>

                    {/* 现有视频 */}
                    {editingRecord?.videos && editingRecord.videos.length > 0 && (
                        <Form.Item label="当前视频">
                            <div className="grid grid-cols-2 gap-2">
                                {editingRecord.videos.map((video, index) => (
                                    <div key={index} className="relative h-32 overflow-hidden rounded-lg">
                                        <AdminVideoPreview type={video.isDouyin ? 'douyin' : 'file'} url={video.url} title={video.title} poster={video.thumbnail} />
                                        <Button
                                            type="text"
                                            danger
                                            icon={<DeleteOutlined />}
                                            size="small"
                                            className="absolute top-0 right-0"
                                            onClick={() => removeVideo(index, false)}
                                        />
                                    </div>
                                ))}
                            </div>
                        </Form.Item>
                    )}

                    {/* 新增视频 */}
                    <Form.Item label="添加视频文件">
                        <div className="space-y-2">
                            <input
                                type="file"
                                multiple
                                accept="video/*"
                                onChange={handleVideoChange}
                                className="admin-file-input block w-full text-sm text-muted-foreground"
                            />
                            {videoPreviewUrls.length > 0 && (
                                <div className="grid grid-cols-2 gap-2 mt-2">
                                    {videoPreviewUrls.map((url, index) => (
                                        <div key={index} className="relative">
                                            <video
                                                preload="metadata"
                                                src={url}
                                                controls
                                                className="w-full h-32 object-cover rounded"
                                            />
                                            <Button
                                                type="text"
                                                danger
                                                icon={<DeleteOutlined />}
                                                size="small"
                                                className="absolute top-0 right-0"
                                                onClick={() => removeVideo(index, true)}
                                            />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </Form.Item>

                    {/* 添加抖音视频 */}
                    <Form.Item label="添加抖音视频">
                        <div className="space-y-2">
                            <Space.Compact style={{ width: '100%' }}>
                                <Input
                                    placeholder="粘贴抖音视频链接，如: https://v.douyin.com/xxxxx/"
                                    value={douyinUrl}
                                    onChange={(e) => setDouyinUrl(e.target.value)}
                                    onPressEnter={handleAddDouyinVideo}
                                />
                                <Button
                                    type="primary"
                                    icon={<VideoCameraOutlined />}
                                    onClick={handleAddDouyinVideo}
                                >
                                    添加
                                </Button>
                            </Space.Compact>
                            <Text type="secondary" className="text-xs">
                                支持抖音分享链接，视频将在展示时自动解析
                            </Text>
                        </div>
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
} 