"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { useAdminPagination } from "@/hooks/useAdminPagination";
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
    Rate,
    Select,
    InputNumber,
} from "antd";
import {
    PlusOutlined,
    EditOutlined,
    DeleteOutlined,
    EnvironmentOutlined,
    TeamOutlined,
    DollarOutlined,
    StarOutlined,
    VideoCameraOutlined,
} from "@ant-design/icons";
import { AdminRecordCover, AdminRecordMedia } from "@/app/admin/components/AdminRecordMedia";
import AdminVideoPreview from "@/app/admin/components/AdminVideoPreview";
import { uploadRecordMedia } from "@/app/admin/components/uploadRecordMedia";
import dayjs from "dayjs";
import { travelBusiness } from "@/app/business/travel";
import { ITravelRecord, ITravelImage, ITravelVideo } from "@/app/model/travel";

const { Text, Paragraph } = Typography;

async function loadPage(page: number, limit: number, signal: AbortSignal) {
  const { records, pagination } = await travelBusiness.getTravelRecordsWithPagination({ page, limit }, signal);
  return { items: records, total: pagination?.total ?? records.length };
}
const { Option } = Select;

export default function TravelAdmin() {
    const { message } = AntApp.useApp();
    const [form] = Form.useForm();
    const { items: records, page, pageSize, total, loading, error, setPage, refresh } = useAdminPagination(loadPage);
    const [editingRecord, setEditingRecord] = useState<ITravelRecord | null>(null);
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
            date: now.toISOString().split('T')[0],
            images: [],
            videos: [],
            companions: [],
            tags: [],
        });
        form.resetFields();
        clearMedia();
    };

    const handleEditRecord = (record: ITravelRecord, index: number) => {
        setEditingRecord({ ...record });
        form.setFieldsValue({
            date: dayjs(record.date),
            title: record.title,
            description: record.description,
            destination: record.destination || "",
            weather: record.weather || "",
            companions: record.companions || [],
            transportation: record.transportation || "",
            cost: record.cost || 0,
            rating: record.rating || 0,
            tags: record.tags || [],
            isAdminOnly: record.isAdminOnly || false,
        });
        clearMedia();
    };

    const handleDeleteRecord = async (record: ITravelRecord) => {
        if (!record._id) return;

        try {
            await travelBusiness.deleteTravelRecord(record._id);
            message.success("删除成功");
            refresh();
        } catch (error) {
            console.error("Error deleting travel record:", error);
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
                    const imageUrls = await uploadRecordMedia(selectedImages, "travel", uploadedFiles.current);
                    const newImages: ITravelImage[] = imageUrls.map(url => ({ url }));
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
                    const videoUrls = await uploadRecordMedia(selectedVideos, "travel", uploadedFiles.current);
                    const newVideos: ITravelVideo[] = videoUrls.map(url => ({ url }));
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
                destination: values.destination || "",
                weather: values.weather || "",
                companions: values.companions || [],
                transportation: values.transportation || "",
                cost: values.cost || 0,
                rating: values.rating || 0,
                images: finalImages,
                videos: finalVideos,
                tags: values.tags || [],
                isAdminOnly: values.isAdminOnly || false,
            };

            // 保存记录
            try {
                if (recordToSave._id) {
                    // 更新记录
                    await travelBusiness.updateTravelRecord(recordToSave);
                } else {
                    // 创建记录
                    await travelBusiness.createTravelRecord(recordToSave);
                }

                message.success("保存成功");
                refresh(!recordToSave._id);
                setEditingRecord(null);
                form.resetFields();
                clearMedia();
            } catch (error: any) {
                console.error("保存旅行记录失败:", error);
                const errorMessage = error?.message || "保存失败，请重试";
                setSaveError(errorMessage);
            }
        } catch (error: any) {
            console.error("处理旅行记录时出错:", error);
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
        if (!douyinUrl.includes('douyin.com') && !douyinUrl.includes('v.douyin.com')) {
            message.warning('请输入有效的抖音视频链接');
            return;
        }
        const newVideo: ITravelVideo = {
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

        const imageFiles = files.filter(file => file.type.startsWith("image/"));
        if (imageFiles.length !== files.length) {
            message.warning("只能选择图片文件");
            return;
        }

        const oversizedFiles = imageFiles.filter(file => file.size > 10 * 1024 * 1024);
        if (oversizedFiles.length > 0) {
            message.warning(`以下图片文件超过10MB限制: ${oversizedFiles.map(f => f.name).join(', ')}`);
            return;
        }

        setSelectedImages(prev => [...prev, ...imageFiles]);

        const newPreviewUrls = imageFiles.map(file => URL.createObjectURL(file));
        setImagePreviewUrls(prev => [...prev, ...newPreviewUrls]);
    };

    const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const videoFiles = files.filter(file => file.type.startsWith("video/"));
        if (videoFiles.length !== files.length) {
            message.warning("只能选择视频文件");
            return;
        }

        const oversizedFiles = videoFiles.filter(file => file.size > 50 * 1024 * 1024);
        if (oversizedFiles.length > 0) {
            message.warning(`以下视频文件超过50MB限制: ${oversizedFiles.map(f => f.name).join(', ')}`);
            return;
        }

        setSelectedVideos(prev => [...prev, ...videoFiles]);

        const newPreviewUrls = videoFiles.map(file => URL.createObjectURL(file));
        setVideoPreviewUrls(prev => [...prev, ...newPreviewUrls]);
    };

    const removeImage = (index: number, isNew: boolean = true) => {
        if (isNew) {
            URL.revokeObjectURL(imagePreviewUrls[index]);
            setSelectedImages(prev => prev.filter((_, i) => i !== index));
            setImagePreviewUrls(prev => prev.filter((_, i) => i !== index));
        } else {
            if (editingRecord?.images) {
                const newImages = [...editingRecord.images];
                newImages.splice(index, 1);
                setEditingRecord({ ...editingRecord, images: newImages });
            }
        }
    };

    const removeVideo = (index: number, isNew: boolean = true) => {
        if (isNew) {
            URL.revokeObjectURL(videoPreviewUrls[index]);
            setSelectedVideos(prev => prev.filter((_, i) => i !== index));
            setVideoPreviewUrls(prev => prev.filter((_, i) => i !== index));
        } else {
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
                    旅行记录管理
                </Typography.Title>
                <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={handleAddRecord}
                >
                    添加旅行记录
                </Button>
            </div>

            {!!error && <Alert type="error" showIcon className="mb-4" message="无法加载旅行记录" action={<Button onClick={() => refresh()}>重试</Button>} />}
            <div className="space-y-4">
                {!loading && !error && !records.length && <Empty description="暂无旅行记录" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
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
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <Typography.Title
                                                level={4}
                                                style={{ margin: 0, maxWidth: '100%' }}
                                                ellipsis={{ tooltip: record.title }}
                                            >
                                                {record.title}
                                            </Typography.Title>
                                            {record.destination && (
                                                <div className="flex items-center bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs whitespace-nowrap">
                                                    <EnvironmentOutlined className="mr-1" />
                                                    {record.destination}
                                                </div>
                                            )}
                                            {record.rating && (
                                                <div className="flex items-center bg-yellow-100 text-yellow-700 px-2 py-1 rounded text-xs whitespace-nowrap">
                                                    <StarOutlined className="mr-1" />
                                                    {record.rating}分
                                                </div>
                                            )}
                                            {record.isAdminOnly && (
                                                <div className="flex items-center bg-orange-100 text-orange-700 px-2 py-1 rounded text-xs whitespace-nowrap">
                                                    🔒 仅管理员可见
                                                </div>
                                            )}
                                        </div>
                                    </Space>

                                    {/* 额外信息 */}
                                    {(record.weather || record.companions?.length || record.transportation || record.cost) && (
                                        <div className="flex flex-wrap gap-2 text-sm text-gray-600">
                                            {record.weather && <span>☀️ {record.weather}</span>}
                                            {record.companions && record.companions.length > 0 && (
                                                <span>👥 {record.companions.join(', ')}</span>
                                            )}
                                            {record.transportation && <span>🚗 {record.transportation}</span>}
                                            {record.cost && <span>💰 ¥{record.cost}</span>}
                                        </div>
                                    )}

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

                                    {/* 标签 */}
                                    {record.tags && record.tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1">
                                            {record.tags.map((tag, tagIndex) => (
                                                <span
                                                    key={tagIndex}
                                                    className="inline-block bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs"
                                                >
                                                    #{tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}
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
                                        title="确定要删除这个旅行记录吗？"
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
                width={900}
            >
                <Form
                    form={form}
                    layout="vertical"
                    disabled={saving}
                    initialValues={{
                        date: editingRecord ? dayjs(editingRecord.date) : dayjs(),
                        title: editingRecord?.title || "",
                        description: editingRecord?.description || "",
                        destination: editingRecord?.destination || "",
                        weather: editingRecord?.weather || "",
                        companions: editingRecord?.companions || [],
                        transportation: editingRecord?.transportation || "",
                        cost: editingRecord?.cost || 0,
                        rating: editingRecord?.rating || 0,
                        tags: editingRecord?.tags || [],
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
                        label="目的地"
                        name="destination"
                    >
                        <Input prefix={<EnvironmentOutlined />} placeholder="旅行目的地" />
                    </Form.Item>

                    <div className="grid gap-x-4 sm:grid-cols-2">
                        <Form.Item label="天气" name="weather">
                            <Select placeholder="选择天气情况">
                                <Option value="晴天">☀️ 晴天</Option>
                                <Option value="多云">⛅ 多云</Option>
                                <Option value="阴天">☁️ 阴天</Option>
                                <Option value="小雨">🌦️ 小雨</Option>
                                <Option value="大雨">🌧️ 大雨</Option>
                                <Option value="雪天">❄️ 雪天</Option>
                            </Select>
                        </Form.Item>

                        <Form.Item label="交通方式" name="transportation">
                            <Select placeholder="选择交通方式">
                                <Option value="飞机">✈️ 飞机</Option>
                                <Option value="火车">🚄 火车</Option>
                                <Option value="汽车">🚗 汽车</Option>
                                <Option value="轮船">🚢 轮船</Option>
                                <Option value="自驾">🚙 自驾</Option>
                                <Option value="步行">🚶 步行</Option>
                                <Option value="自行车">🚴 自行车</Option>
                            </Select>
                        </Form.Item>
                    </div>

                    <Form.Item label="同行人员" name="companions">
                        <Select
                            mode="tags"
                            placeholder="添加同行人员"
                            style={{ width: "100%" }}
                        />
                    </Form.Item>

                    <div className="grid gap-x-4 sm:grid-cols-2">
                        <Form.Item label="费用 (¥)" name="cost">
                            <InputNumber
                                min={0}
                                precision={2}
                                prefix={<DollarOutlined />}
                                style={{ width: "100%" }}
                                placeholder="0.00"
                            />
                        </Form.Item>

                        <Form.Item label="评分" name="rating">
                            <Rate />
                        </Form.Item>
                    </div>

                    <Form.Item
                        label="描述"
                        name="description"
                        rules={[{ required: true, message: "请输入描述" }]}
                    >
                        <Input.TextArea rows={4} />
                    </Form.Item>

                    <Form.Item label="标签" name="tags">
                        <Select
                            mode="tags"
                            placeholder="添加标签"
                            style={{ width: "100%" }}
                        />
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
                                    <div key={index} className="relative aspect-video">
                                        <AdminVideoPreview type={video.isDouyin ? 'douyin' : 'file'} url={video.url} title={video.title} poster={video.thumbnail} />
                                        <Button
                                            type="text"
                                            danger
                                            icon={<DeleteOutlined />}
                                            size="small"
                                            className="absolute top-0 right-0 z-10"
                                            onClick={() => removeVideo(index, false)}
                                        />
                                    </div>
                                ))}
                            </div>
                        </Form.Item>
                    )}

                    {/* 新增视频文件 */}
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