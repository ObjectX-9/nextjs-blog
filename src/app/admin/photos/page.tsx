"use client";

import AdminCardCover from "@/app/admin/components/AdminCardCover";
import { useState, useEffect } from "react";
import type { IPhoto, PhotoTableItem } from "@/app/model/photo";
import { photosBusiness } from "@/app/business/photos";
import { App as AntApp, Alert, Button, Table, Modal, Input, Space, Drawer, Skeleton } from 'antd';
import { DeleteOutlined, EditOutlined, InfoCircleOutlined } from '@ant-design/icons';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { photoPageSize as PHOTO_PAGE_SIZE } from '../first-page-data';

const AddPhotoDialog = dynamic(() => import('./AddPhotoDialog'), {
  loading: () => <p role="status" className="mb-3 text-sm text-muted-foreground">正在加载照片表单…</p>,
});

function preloadAddPhotoDialog() {
  void import('./AddPhotoDialog').catch(() => {});
}

const PhotoInfo = dynamic(() => import('@/app/album/components/PhotoInfo'), {
  loading: () => <Skeleton active />,
});
const PhotoAnalysisCharts = dynamic(() => import('./PhotoAnalysisCharts'), {
  loading: () => <p role="status" className="text-sm text-neutral-400">正在加载图表…</p>,
});

function AdminPhotoDetails({ photo }: { photo: IPhoto }) {
  const [detail, setDetail] = useState<IPhoto | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [revision, setRevision] = useState(0);
  const id = photo._id;

  useEffect(() => {
    if (!id) return;
    void import('@/app/album/components/PhotoInfo').catch(() => {});
    const controller = new AbortController();
    setLoadError(false);
    photosBusiness.getPhotoDetails(id, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setDetail(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [id, revision]);

  if (!id) return <PhotoInfo photo={photo} analysisCharts={PhotoAnalysisCharts} />;
  if (loadError) return <Alert type="error" showIcon message="无法加载照片详情" action={<Button onClick={() => setRevision(value => value + 1)}>重试</Button>} />;
  return detail ? <PhotoInfo photo={detail} analysisCharts={PhotoAnalysisCharts} /> : <Skeleton active />;
}

export default function PhotosManagementPage() {
  const { message, modal: adminModal } = AntApp.useApp();
  const [photos, setPhotos] = useState<PhotoTableItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [photosRevision, setPhotosRevision] = useState(0);
  const [addPhotoState, setAddPhotoState] = useState<'idle' | 'open' | 'closed'>('idle');
  const [editingPhoto, setEditingPhoto] = useState<{
    photo: IPhoto;
  } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  // 新增状态：照片详情展示
  const [showPhotoInfo, setShowPhotoInfo] = useState(false);
  const [selectedPhotoForInfo, setSelectedPhotoForInfo] = useState<IPhoto | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingPhotos(true);
    setLoadError(false);
    photosBusiness.getPhotoTable(page, PHOTO_PAGE_SIZE, controller.signal)
      .then(({ items, pagination }) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(pagination.total / PHOTO_PAGE_SIZE));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setPhotos(items);
        setTotal(pagination.total);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Error fetching photos:", error);
        setLoadError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingPhotos(false);
      });
    return () => controller.abort();
  }, [page, photosRevision]);

  const refreshPhotos = () => setPhotosRevision(revision => revision + 1);

  // 显示照片详细信息
  const showPhotoDetails = (photo: IPhoto) => {
    setSelectedPhotoForInfo(photo);
    setShowPhotoInfo(true);
  };

  const handleEditPhoto = async () => {
    if (!savingEdit && editingPhoto?.photo.src.trim() && editingPhoto.photo.title.trim()) {
      setSavingEdit(true);
      setPhotoError("");
      try {
        const { _id, src, width, height, title, location, date } = editingPhoto.photo;
        const updatedPhoto = await photosBusiness.updatePhoto({ _id, src, width, height, title, location, date });
        console.log("照片更新成功:", updatedPhoto);

        refreshPhotos();
        setEditingPhoto(null);
        message.success("照片更新成功");
      } catch (error: any) {
        console.error("Error updating photo:", error);
        setPhotoError("更新照片失败，请重试。");
      } finally {
        setSavingEdit(false);
      }
    }
  };

  const handleDeletePhoto = async (id: string) => {
    adminModal.confirm({
      title: '确认删除',
      content: '确定要删除这张照片吗？此操作不可恢复。',
      okText: '确认',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await photosBusiness.deletePhoto(id);
          refreshPhotos();
          message.success('删除成功');
        } catch (error: any) {
          console.error("Error deleting photo:", error);
          message.error(error.message || "删除照片失败，请重试");
        }
      },
    });
  };

  const columns = [
    {
      title: '预览',
      dataIndex: 'src',
      key: 'src',
      render: (src: string) => <AdminCardCover src={src} alt="照片预览" variant="thumbnail" />,
    },
    {
      title: '标题',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
    },
    {
      title: '地点',
      dataIndex: 'location',
      key: 'location',
      responsive: ['md' as const],
      ellipsis: true,
    },
    {
      title: '日期',
      dataIndex: 'date',
      key: 'date',
      responsive: ['sm' as const],
    },
    {
      title: '尺寸',
      key: 'size',
      responsive: ['lg' as const],
      render: (record: IPhoto) => `${record.width}x${record.height}`,
    },
    {
      title: '分析信息',
      key: 'analysisInfo',
      responsive: ['lg' as const],
      render: (record: PhotoTableItem) => (
        <div className="text-xs space-y-1">
          {/* EXIF信息 */}
          {record.exif ? (
            <div>
              {record.exif.Make && record.exif.Model && <div>📷 {record.exif.Make} {record.exif.Model}</div>}
              {record.exif.FocalLength && record.exif.Aperture && record.exif.ShutterSpeed && record.exif.ISO && (
                <div>
                  {record.exif.FocalLength} f/{record.exif.Aperture} {record.exif.ShutterSpeed} ISO{record.exif.ISO}
                </div>
              )}
            </div>
          ) : (
            <span className="text-gray-400">无EXIF信息</span>
          )}

          {/* 影调分析信息 */}
          {record.toneSummary ? (
            <div className="mt-1 pt-1 border-t border-gray-200">
              <div className="text-blue-600 font-medium">
                🎨 {record.toneSummary.type}
              </div>
              <div className="text-gray-500">
                置信度: {Math.round(record.toneSummary.confidence * 100)}%
              </div>
              <div className="text-gray-500">
                记号: {record.toneSummary.notation}
              </div>
            </div>
          ) : (
            <div className="text-gray-400 mt-1 pt-1 border-t border-gray-200">
              无影调分析
            </div>
          )}
        </div>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (record: IPhoto) => (
        <Space wrap size={4}>
          <Button
            icon={<InfoCircleOutlined />}
            onClick={() => showPhotoDetails(record)}
            size="small"
          >
            详情
          </Button>
          <Button
            type="primary"
            icon={<EditOutlined />}
            onClick={() => { setPhotoError(""); setEditingPhoto({ photo: { ...record } }); }}
            size="small"
          >
            编辑
          </Button>
          <Button
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDeletePhoto(record._id!.toString())}
            size="small"
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="min-w-0">
      <div className="admin-page-heading">
        <div>
          <h1 className="text-2xl font-bold">相册管理</h1>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">
            上传时自动提取EXIF信息并进行专业影调分析，支持十大影调类型识别
          </p>
        </div>
        <Space>
          <Button
            type="primary"
            onPointerEnter={preloadAddPhotoDialog}
            onFocus={preloadAddPhotoDialog}
            onClick={() => setAddPhotoState('open')}
          >
            添加照片
          </Button>
        </Space>
      </div>

      {addPhotoState !== 'idle' && (
        <AddPhotoDialog
          open={addPhotoState === 'open'}
          onClose={() => setAddPhotoState('closed')}
          onClosed={() => setAddPhotoState(state => state === 'closed' ? 'idle' : state)}
          onAdded={() => { setPage(1); refreshPhotos(); }}
        />
      )}

      {loadError && <Alert className="mb-4" type="error" showIcon message="无法加载照片" action={<Button onClick={refreshPhotos}>重试</Button>} />}
      <div className="admin-settings-panel admin-table-card">
        <Table
          columns={columns}
          dataSource={photos}
          rowKey={(record) => record._id!.toString()}
          loading={loadingPhotos}
          pagination={{ current: page, pageSize: PHOTO_PAGE_SIZE, total, showSizeChanger: false, onChange: setPage }}
        />
      </div>

      {/* Edit Photo Modal */}
      <Modal
        title="编辑照片"
        open={!!editingPhoto}
        onCancel={() => { if (!savingEdit) setEditingPhoto(null); }}
        footer={[
          <Button key="cancel" onClick={() => setEditingPhoto(null)} disabled={savingEdit}>
            取消
          </Button>,
          <Button key="submit" type="primary" onClick={handleEditPhoto} loading={savingEdit} disabled={!editingPhoto?.photo.src.trim() || !editingPhoto.photo.title.trim()}>
            保存修改
          </Button>,
        ]}
        width={500}
      >
        {editingPhoto && (
          <fieldset className="min-w-0 space-y-4" disabled={savingEdit}>
            {photoError && <Alert type="error" showIcon message={photoError} />}
            <div>
              <Input
                placeholder="请输入图片链接"
                value={editingPhoto.photo.src}
                onChange={(e) =>
                  setEditingPhoto({
                    ...editingPhoto,
                    photo: { ...editingPhoto.photo, src: e.target.value },
                  })
                }
              />
            </div>
            <div>
              <Input
                placeholder="请输入标题"
                value={editingPhoto.photo.title}
                onChange={(e) =>
                  setEditingPhoto({
                    ...editingPhoto,
                    photo: { ...editingPhoto.photo, title: e.target.value },
                  })
                }
              />
            </div>
            <div>
              <Input
                placeholder="请输入地点"
                value={editingPhoto.photo.location}
                onChange={(e) =>
                  setEditingPhoto({
                    ...editingPhoto,
                    photo: { ...editingPhoto.photo, location: e.target.value },
                  })
                }
              />
            </div>

            <div className="flex gap-4">
              <Input
                type="number"
                placeholder="宽度"
                value={editingPhoto.photo.width}
                onChange={(e) =>
                  setEditingPhoto({
                    ...editingPhoto,
                    photo: {
                      ...editingPhoto.photo,
                      width: Number(e.target.value),
                    },
                  })
                }
              />
              <Input
                type="number"
                placeholder="高度"
                value={editingPhoto.photo.height}
                onChange={(e) =>
                  setEditingPhoto({
                    ...editingPhoto,
                    photo: {
                      ...editingPhoto.photo,
                      height: Number(e.target.value),
                    },
                  })
                }
              />
            </div>
          </fieldset>
        )}
      </Modal>

      {/* Photo Info Drawer */}
      <Drawer
        title="照片详细信息"
        placement="right"
        onClose={() => setShowPhotoInfo(false)}
        open={showPhotoInfo}
        width={500}
      >
        {showPhotoInfo && selectedPhotoForInfo && (
          <AdminPhotoDetails key={selectedPhotoForInfo._id} photo={selectedPhotoForInfo} />
        )}
      </Drawer>
    </div>
  );
}
