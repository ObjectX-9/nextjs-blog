'use client';

import AdminCardCover from "@/app/admin/components/AdminCardCover";
import { memo, useState } from 'react';
import Image from 'next/image';
import { Button } from 'antd';
import AdminVideoPreview from './AdminVideoPreview';

const initialImageCount = 3;

type RecordImage = { url: string; caption?: string };
type RecordVideo = { url: string; title?: string; thumbnail?: string; isDouyin?: boolean };

export function AdminRecordCover({ image, video }: { image?: RecordImage; video?: RecordVideo }) {
  if (image) return <AdminCardCover src={image.url} alt={image.caption} variant="wide" fit="contain" />;
  if (!video) return null;
  return (
    <AdminCardCover variant="wide">
      <AdminVideoPreview type={video.isDouyin ? "douyin" : "file"} url={video.url} title={video.title} poster={video.thumbnail} />
    </AdminCardCover>
  );
}

export const AdminRecordMedia = memo(function AdminRecordMedia({ title, images = [], videos = [] }: {
  title: string;
  images?: RecordImage[];
  videos?: RecordVideo[];
}) {
  const [showAllImages, setShowAllImages] = useState(false);
  const visibleImages = showAllImages ? images : images.slice(0, initialImageCount);
  const hiddenImageCount = images.length - initialImageCount;

  return (
    <>
      {!!images.length && (
        <div className="mt-4 space-y-2">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {visibleImages.map((image, index) => (
              <div key={`${image.url}:${index}`} className="relative aspect-square overflow-hidden rounded-lg bg-muted">
                <Image src={image.url} alt={image.caption || title} fill
                  sizes="(max-width: 767px) 50vw, (max-width: 1399px) 30vw, 420px" className="object-cover" />
              </div>
            ))}
          </div>
          {hiddenImageCount > 0 && (
            <Button size="small" aria-expanded={showAllImages} onClick={() => setShowAllImages(value => !value)}>
              {showAllImages ? '收起图片' : `查看其余 ${hiddenImageCount} 张图片`}
            </Button>
          )}
        </div>
      )}
      {!!videos.length && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {videos.map((video, index) => (
            <div key={`${video.url}:${index}`} className="relative aspect-video overflow-hidden rounded-lg bg-muted">
              <AdminVideoPreview type={video.isDouyin ? 'douyin' : 'file'} url={video.url} title={video.title} poster={video.thumbnail} />
            </div>
          ))}
        </div>
      )}
    </>
  );
});
