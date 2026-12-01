'use client';

import AdminCardCover from "@/app/admin/components/AdminCardCover";
import { useState } from 'react';
import { App as AntApp, Alert, Card, Input, Button, Typography, Space, Spin, Descriptions, Image } from 'antd';
import { SearchOutlined, CopyOutlined, PlayCircleOutlined, DownloadOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

interface VideoInfo {
    videoUrl: string;
    coverUrl: string;
    title: string;
    author: string;
    authorAvatar?: string;
    videoId: string;
}

export default function DouyinParsePage() {
    const { message } = AntApp.useApp();
    const [url, setUrl] = useState('');
    const [loading, setLoading] = useState(false);
    const [parseError, setParseError] = useState('');
    const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);

    const handleParse = async () => {
        if (loading) return;
        const link = url.match(/https?:\/\/[^\s<>"，。！、]+/gi)?.find((candidate) => {
            try {
                const host = new URL(candidate).hostname.toLowerCase();
                return host === 'douyin.com' || host.endsWith('.douyin.com')
                    || host === 'iesdouyin.com' || host.endsWith('.iesdouyin.com')
                    || host === 'vm.tiktok.com';
            } catch {
                return false;
            }
        });
        if (!link) {
            setParseError('请输入有效的抖音分享链接，可直接粘贴完整分享文案。');
            return;
        }

        setParseError('');
        setLoading(true);
        setVideoInfo(null);

        try {
            const res = await fetch('/api/douyin/parse', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: link }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || '解析失败');
            }

            setVideoInfo(data);
            message.success('解析成功');
        } catch (error) {
            setParseError(error instanceof Error ? error.message : '解析失败，请重试。');
        } finally {
            setLoading(false);
        }
    };


    const copyToClipboard = async (text: string, label: string) => {
        try {
            await navigator.clipboard.writeText(text);
            message.success(`${label}已复制`);
        } catch {
            message.error('复制失败，可从结果中手动复制链接。');
        }
    };

    return (
        <div className="min-w-0">
            <Title level={2}>抖音视频解析</Title>
            <Text type="secondary" className="mb-6 block">
                输入抖音分享链接，获取无水印视频地址
            </Text>

            <Card className="mb-6">
                <Space.Compact style={{ width: '100%' }}>
                    <Input
                        size="large"
                        placeholder="粘贴抖音分享链接，如: https://v.douyin.com/xxxxx/"
                        aria-label="抖音分享链接"
                        value={url}
                        disabled={loading}
                        onChange={(e) => { setUrl(e.target.value); setParseError(''); }}
                        onPressEnter={handleParse}
                        allowClear
                    />
                    <Button
                        type="primary"
                        size="large"
                        icon={<SearchOutlined />}
                        onClick={handleParse}
                        loading={loading}
                        disabled={!url.trim()}
                    >
                        解析
                    </Button>
                </Space.Compact>
                {parseError && <Alert className="mt-3" type="error" showIcon message={parseError} />}
            </Card>

            {loading && (
                <Card>
                    <div className="text-center py-8">
                        <Spin size="large" />
                        <div className="mt-4 text-gray-500">正在解析视频...</div>
                    </div>
                </Card>
            )}

            {videoInfo && !loading && (
                <Card
                    title="解析结果"
                    className="overflow-hidden"
                    cover={videoInfo.coverUrl ? <AdminCardCover src={videoInfo.coverUrl} variant="wide" fit="contain" /> : undefined}
                >
                    <div>
                        <div className="flex-1">
                            <Descriptions column={1} size="small">
                                <Descriptions.Item label="标题">
                                    <Text>{videoInfo.title || '无标题'}</Text>
                                </Descriptions.Item>
                                <Descriptions.Item label="作者">
                                    <Space>
                                        {videoInfo.authorAvatar && (
                                            <Image
                                                src={videoInfo.authorAvatar}
                                                alt="作者头像"
                                                width={24}
                                                height={24}
                                                style={{ borderRadius: '50%' }}
                                                preview={false}
                                            />
                                        )}
                                        <Text>{videoInfo.author || '未知'}</Text>
                                    </Space>
                                </Descriptions.Item>
                                <Descriptions.Item label="视频ID">
                                    <Text code>{videoInfo.videoId}</Text>
                                </Descriptions.Item>
                            </Descriptions>

                            <div className="mt-4 space-y-3">
                                {/* 视频地址 */}
                                {videoInfo.videoUrl && (
                                    <div>
                                        <Text type="secondary" className="block mb-1">无水印视频地址:</Text>
                                        <Input.TextArea
                                            value={videoInfo.videoUrl}
                                            readOnly
                                            autoSize={{ minRows: 2, maxRows: 4 }}
                                        />
                                        <Space className="mt-2">
                                            <Button
                                                icon={<CopyOutlined />}
                                                onClick={() => copyToClipboard(videoInfo.videoUrl, '视频地址')}
                                            >
                                                复制地址
                                            </Button>
                                            <Button
                                                icon={<PlayCircleOutlined />}
                                                onClick={() => window.open(videoInfo.videoUrl, '_blank')}
                                            >
                                                播放视频
                                            </Button>
                                            <Button
                                                icon={<DownloadOutlined />}
                                                type="primary"
                                                onClick={() => {
                                                    const a = document.createElement('a');
                                                    a.href = videoInfo.videoUrl;
                                                    a.download = `${videoInfo.videoId}.mp4`;
                                                    a.click();
                                                }}
                                            >
                                                下载视频
                                            </Button>
                                        </Space>
                                    </div>
                                )}


                                {/* 封面地址 */}
                                {videoInfo.coverUrl && (
                                    <div>
                                        <Text type="secondary" className="block mb-1">封面地址:</Text>
                                        <Input.TextArea
                                            value={videoInfo.coverUrl}
                                            readOnly
                                            autoSize={{ minRows: 2, maxRows: 4 }}
                                        />
                                        <Button
                                            icon={<CopyOutlined />}
                                            className="mt-2"
                                            onClick={() => copyToClipboard(videoInfo.coverUrl, '封面地址')}
                                        >
                                            复制封面地址
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </Card>
            )}

            <Card className="mt-6" size="small">
                <Title level={5}>支持的链接格式</Title>
                <ul className="text-gray-500 text-sm space-y-1">
                    <li>• 短链接: https://v.douyin.com/xxxxx/</li>
                    <li>• 完整链接: https://www.douyin.com/video/7123456789012345678</li>
                    <li>• 分享文本中的链接也可以直接粘贴</li>
                </ul>
            </Card>
        </div>
    );
}