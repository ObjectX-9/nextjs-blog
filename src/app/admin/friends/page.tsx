"use client";

import { useState, useEffect } from "react";
import { Friend } from "@/config/friends";
import { App as AntApp, Alert, Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { FriendWithId } from "./types";
import { FriendTable } from "./components/FriendTable";
import { useAdminPagination } from "@/hooks/useAdminPagination";
import { adminFriendsListUrl, friendPageSize } from "../first-page-data";
import { AddFriendModal } from "./components/AddFriendModal";
import { EditFriendModal } from "./components/EditFriendModal";
import { FriendDetailModal } from "./components/FriendDetailModal";

async function loadPage(page: number, limit: number, signal: AbortSignal) {
  const response = await fetch(adminFriendsListUrl(page, limit), { signal });
  if (!response.ok) throw new Error("获取友链失败");
  const data: { success: boolean; friends: FriendWithId[]; total: number } = await response.json();
  if (!data.success) throw new Error("获取友链失败");
  return { items: data.friends, total: data.total };
}

export default function FriendsManagementPage() {
  const { message, modal: adminModal } = AntApp.useApp();
  const { items: friends, loading, error, page, pageSize, total, setPage, refresh } = useAdminPagination(loadPage, friendPageSize);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [editingFriend, setEditingFriend] = useState<{
    index: number;
    friend: FriendWithId;
  } | null>(null);
  const [newFriend, setNewFriend] = useState<Friend>({
    avatar: "",
    name: "",
    title: "",
    description: "",
    link: "",
    position: "",
    location: "",
    isApproved: false,
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [actionModalFriend, setActionModalFriend] = useState<{
    friend: FriendWithId;
    index: number;
  } | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [editingFile, setEditingFile] = useState<File | null>(null);
  const [editingPreviewUrl, setEditingPreviewUrl] = useState<string>("");

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      if (editingPreviewUrl) {
        URL.revokeObjectURL(editingPreviewUrl);
      }
    };
  }, [previewUrl, editingPreviewUrl]);

  const isOssUrl = (url: string) => {
    return url.includes(".aliyuncs.com/");
  };

  const uploadImageFromUrl = async (imageUrl: string) => {
    try {
      const response = await fetch(
        `/api/proxy-image?url=${encodeURIComponent(imageUrl)}`
      );
      if (!response.ok) {
        throw new Error("Failed to download image");
      }

      const blob = await response.blob();
      const urlParts = imageUrl.split("/");
      const fileName = urlParts[urlParts.length - 1];
      const fileExt = fileName.split(".").pop() || "jpg";
      const file = new File([blob], `avatar.${fileExt}`, { type: blob.type });

      return await uploadImage(file);
    } catch (error) {
      console.error("Error uploading image from URL:", error);
      throw new Error("Failed to transfer image to OSS");
    }
  };

  const handleFileSelect = (file: File, isEditing: boolean = false) => {
    if (file.size > 10 * 1024 * 1024) {
      message.error("图片大小不能超过10MB");
      return;
    }

    if (isEditing) {
      if (editingPreviewUrl) {
        URL.revokeObjectURL(editingPreviewUrl);
      }
      setEditingFile(file);
      setEditingPreviewUrl(URL.createObjectURL(file));
    } else {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleRemoveFile = (isEditing: boolean = false) => {
    if (isEditing) {
      if (editingPreviewUrl) {
        URL.revokeObjectURL(editingPreviewUrl);
      }
      setEditingFile(null);
      setEditingPreviewUrl("");
      if (editingFriend) {
        setEditingFriend({
          ...editingFriend,
          friend: {
            ...editingFriend.friend,
            avatar: "",
          },
        });
      }
    } else {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(null);
      setPreviewUrl("");
    }
  };

  const uploadImage = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("directory", "friendsAvatar");

    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error("Failed to upload image");
    }

    const data = await response.json();
    if (!data.url) {
      throw new Error("No URL returned from upload");
    }

    return data.url;
  };

  const handleAddFriend = async () => {
    if (!isUpdating && newFriend.name.trim() && newFriend.link.trim()) {
      setIsUpdating(true);
      try {
        let avatarUrl = newFriend.avatar;

        if (selectedFile) {
          avatarUrl = await uploadImage(selectedFile);
        } else if (avatarUrl && !isOssUrl(avatarUrl)) {
          avatarUrl = await uploadImageFromUrl(avatarUrl);
        }

        const response = await fetch("/api/friends", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...newFriend,
            avatar: avatarUrl,
          }),
        });

        const data = await response.json();
        if (data.success) {
          refresh(true);
          setNewFriend({
            avatar: "",
            name: "",
            title: "",
            description: "",
            link: "",
            position: "",
            location: "",
            isApproved: false,
          });
          setSelectedFile(null);
          setPreviewUrl("");
          setShowAddFriend(false);
          message.success("添加成功");
        } else {
          throw new Error(data.error || "Failed to add friend");
        }
      } catch (error) {
        console.error("Error adding friend:", error);
        message.error("添加友链失败，请重试");
      } finally {
        setIsUpdating(false);
      }
    }
  };

  const handleDeleteFriend = async (_id: string) => {
    adminModal.confirm({
      title: "确认删除",
      content: "确定要删除这个友链吗？此操作不可恢复。",
      okText: "确认",
      cancelText: "取消",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          const response = await fetch(`/api/friends?id=${_id}`, {
            method: "DELETE",
          });

          const data = await response.json();
          if (data.success) {
            refresh();
            message.success("删除成功");
          } else {
            throw new Error(data.error || "Failed to delete friend");
          }
        } catch (error) {
          console.error("Error deleting friend:", error);
          message.error("删除失败，请重试");
        }
      },
    });
  };

  const handleEditFriendSave = async () => {
    if (editingFriend) {
      setIsUpdating(true);
      try {
        let avatarUrl = editingFriend.friend.avatar;

        if (editingFile) {
          avatarUrl = await uploadImage(editingFile);
        } else if (
          avatarUrl &&
          !isOssUrl(avatarUrl) &&
          editingFriend.friend.isApproved
        ) {
          avatarUrl = await uploadImageFromUrl(avatarUrl);
        }

        const response = await fetch(
          `/api/friends?id=${editingFriend.friend._id}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              ...editingFriend.friend,
              avatar: avatarUrl,
            }),
          }
        );

        const data = await response.json();
        if (data.success) {
          refresh();
          setEditingFriend(null);
          setEditingFile(null);
          setEditingPreviewUrl("");
          message.success("更新成功");
        } else {
          throw new Error(data.error || "Failed to update friend");
        }
      } catch (error) {
        console.error("Error updating friend:", error);
        message.error("更新友链失败，请重试");
      } finally {
        setIsUpdating(false);
      }
    }
  };

  return (
    <div className="min-w-0">
      <div className="admin-page-heading">
        <h1>友链管理</h1>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setShowAddFriend(true)}
        >
          添加友链
        </Button>
      </div>

      {!!error && <Alert className="mb-4" type="error" showIcon message="无法加载友链" action={<Button onClick={() => refresh()}>重试</Button>} />}
      <div className="admin-settings-panel admin-table-card">
        <FriendTable
          loading={loading}
          friends={friends}
          pagination={{ current: page, pageSize, total, showSizeChanger: false, onChange: setPage }}
          onEdit={(friend, index) => setEditingFriend({ index, friend })}
          onDelete={(id) => handleDeleteFriend(id)}
        />
      </div>

      {showAddFriend && (
        <AddFriendModal
          visible={showAddFriend}
          onCancel={() => setShowAddFriend(false)}
          onAdd={handleAddFriend}
          friend={newFriend}
          onFriendChange={setNewFriend}
          selectedFile={selectedFile}
          previewUrl={previewUrl}
          onFileSelect={(file) => handleFileSelect(file, false)}
          onRemoveFile={() => handleRemoveFile(false)}
          isUpdating={isUpdating}
        />
      )}

      {editingFriend && (
        <EditFriendModal
          visible={!!editingFriend}
          onCancel={() => setEditingFriend(null)}
          onSave={handleEditFriendSave}
          friend={editingFriend.friend}
          onFriendChange={(friend) =>
            setEditingFriend({ ...editingFriend, friend })
          }
          editingFile={editingFile}
          editingPreviewUrl={editingPreviewUrl}
          onFileSelect={(file) => handleFileSelect(file, true)}
          onRemoveFile={() => handleRemoveFile(true)}
          isUpdating={isUpdating}
        />
      )}

      {actionModalFriend && (
        <FriendDetailModal
          friend={actionModalFriend.friend}
          visible={!!actionModalFriend}
          onCancel={() => setActionModalFriend(null)}
          onEdit={() => {
            setEditingFriend({
              index: actionModalFriend.index,
              friend: { ...actionModalFriend.friend },
            });
            setActionModalFriend(null);
          }}
          onDelete={() => {
            handleDeleteFriend(actionModalFriend.friend._id);
            setActionModalFriend(null);
          }}
        />
      )}
    </div>
  );
}
