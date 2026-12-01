"use client";

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import type { IPhoto } from '@/app/model/photo';
import { formatPhotoDateTime } from '@/utils/time';
import { photosBusiness } from '@/app/business/photos';
import { useNearViewport } from '@/hooks/useNearViewport';
import type { PhotoChartsComponent } from './ImageAnalysisDisplay';

const ImageAnalysisDisplay = dynamic(() => import('./ImageAnalysisDisplay'), {
    loading: () => <p role="status" className="text-sm text-neutral-400">正在加载影调分析…</p>,
});

function PhotoAnalysisSection({ photo, charts }: { photo: IPhoto; charts?: PhotoChartsComponent }) {
    const { _id: id, imageAnalysis: embeddedAnalysis, updatedAt } = photo;
    const { ref, nearViewport } = useNearViewport<HTMLDivElement>();
    const [analysis, setAnalysis] = useState<IPhoto['imageAnalysis'] | null>();
    const imageAnalysis = embeddedAnalysis ?? analysis;

    useEffect(() => {
        if (!nearViewport || !id || embeddedAnalysis) return;

        const controller = new AbortController();
        photosBusiness.getPhotoAnalysis(id, updatedAt, controller.signal).then((data) => {
            if (!controller.signal.aborted) setAnalysis(data);
        }).catch((error) => {
            if (!controller.signal.aborted) {
                setAnalysis(null);
                console.error('获取照片影调分析失败:', error);
            }
        });
        return () => controller.abort();
    }, [id, embeddedAnalysis, updatedAt, nearViewport]);

    if (!imageAnalysis && (!id || analysis === null)) return null;

    return (
        <section ref={ref} className={nearViewport || imageAnalysis ? 'border-t border-white/10 py-4' : 'h-px'} aria-label="影调分析">
            {(nearViewport || imageAnalysis) && (
                <>
                    <h3 className="mb-3 text-sm font-semibold text-neutral-100">影调分析</h3>
                    {imageAnalysis && nearViewport ? (
                        <ImageAnalysisDisplay imageAnalysis={imageAnalysis} charts={charts} />
                    ) : (
                        <p role="status" className="text-sm text-neutral-400">正在加载影调分析…</p>
                    )}
                </>
            )}
        </section>
    );
}

interface PhotoInfoProps {
    photo: IPhoto;
    variant?: 'overlay' | 'modal' | 'sidebar';
    className?: string;
    analysisCharts?: PhotoChartsComponent;
}

type InfoField = [label: string, value: string | number | undefined];

function InfoSection({ title, fields }: { title: string; fields: InfoField[] }) {
    const visibleFields = fields.filter(([, value]) => value != null && value !== '');
    if (!visibleFields.length) return null;

    return (
        <section className="border-t border-white/10 py-4">
            <h3 className="mb-2 text-sm font-semibold text-neutral-100">{title}</h3>
            <dl className="space-y-1.5 text-[13px] leading-5">
                {visibleFields.map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[minmax(5rem,auto)_minmax(0,1fr)] gap-3">
                        <dt className="text-neutral-400">{label}</dt>
                        <dd className="text-right tabular-nums text-neutral-200 [overflow-wrap:anywhere]">{value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

const PhotoInfo: React.FC<PhotoInfoProps> = ({ photo, variant, className = '', analysisCharts }) => {
    const { exif, width, height } = photo;
    const hasDimensions = width > 0 && height > 0;
    const camera = [exif?.Make, exif?.Model].filter(Boolean).join(' ');

    return (
        <div
            className={`h-full w-full overflow-y-auto overscroll-contain bg-neutral-900 text-neutral-100 [scrollbar-color:#525252_transparent] [scrollbar-width:thin] ${variant === 'sidebar' ? 'border-l border-white/10' : 'rounded-xl'} ${className}`}
        >
            <div className="mx-auto max-w-2xl px-5 pb-3 sm:px-6">
                <header className="py-5">
                    <h2 className="text-lg font-semibold leading-snug tracking-tight [overflow-wrap:anywhere]">{photo.title || '照片详情'}</h2>
                    {photo.location && <p className="mt-1 text-sm text-neutral-400 [overflow-wrap:anywhere]">{photo.location}</p>}
                </header>

                <InfoSection title="基本信息" fields={[
                    ['拍摄时间', formatPhotoDateTime(exif?.DateTimeOriginal)],
                    ['尺寸', hasDimensions ? `${width} × ${height} px` : undefined],
                    ['像素', hasDimensions ? `${((width * height) / 1_000_000).toFixed(1)} MP` : undefined],
                    ['文件名', exif?.FileName],
                    ['颜色空间', exif?.ColorSpace],
                    ['编辑软件', exif?.Software],
                ]} />

                <InfoSection title="拍摄参数" fields={[
                    ['焦距', exif?.FocalLength],
                    ['光圈', exif?.Aperture ? `f/${exif.Aperture}` : undefined],
                    ['快门', exif?.ShutterSpeed],
                    ['ISO', exif?.ISO],
                ]} />

                <InfoSection title="设备信息" fields={[
                    ['相机', camera],
                    ['镜头', exif?.LensModel],
                    ['固件版本', exif?.CanonFirmwareVersion],
                    ['相机分类', exif?.CameraType],
                    ['闪光灯', exif?.Flash],
                ]} />

                <InfoSection title="曝光参数" fields={[
                    ['曝光模式', exif?.ExposureProgram],
                    ['测光模式', exif?.MeteringMode],
                    ['曝光补偿', exif?.ExposureCompensation],
                    ['白平衡模式', exif?.WhiteBalance],
                    ['色温', exif?.ColorTemperature ? `${exif.ColorTemperature} K` : undefined],
                ]} />

                <PhotoAnalysisSection key={JSON.stringify([photo._id, photo.updatedAt])} photo={photo} charts={analysisCharts} />

                <InfoSection title="图片风格" fields={[
                    ['图片风格', exif?.PictureStyle],
                    ['清晰度', exif?.Clarity],
                    ['锐度强度', exif?.Sharpness],
                    ['锐度精细度', exif?.UnsharpMaskFineness],
                    ['锐度临界值', exif?.UnsharpMaskThreshold],
                    ['反差/对比度', exif?.Contrast],
                    ['饱和度', exif?.Saturation],
                    ['色调偏移', exif?.ColorTone],
                ]} />

            </div>
        </div>
    );
};

export default React.memo(PhotoInfo);
