import { Modal, Form, Input, Checkbox } from 'antd';
import { Friend } from '@/config/friends';
import { AvatarUpload } from './AvatarUpload';

interface AddFriendModalProps {
  visible: boolean;
  onCancel: () => void;
  onAdd: () => void;
  friend: Friend;
  onFriendChange: (friend: Friend) => void;
  selectedFile: File | null;
  previewUrl: string;
  onFileSelect: (file: File) => void;
  onRemoveFile: () => void;
  isUpdating: boolean;
}

export const AddFriendModal = ({
  visible,
  onCancel,
  onAdd,
  friend,
  onFriendChange,
  selectedFile,
  previewUrl,
  onFileSelect,
  onRemoveFile,
  isUpdating,
}: AddFriendModalProps) => {
  return (
    <Modal
      title="添加友链"
      open={visible}
      onCancel={() => { if (!isUpdating) onCancel(); }}
      onOk={onAdd}
      okText="添加友链"
      okButtonProps={{ disabled: !friend.name.trim() || !friend.link.trim() }}
      confirmLoading={isUpdating}
      cancelButtonProps={{ disabled: isUpdating }}
      maskClosable={false}
    >
      <Form
        layout="vertical"
        disabled={isUpdating}
      >
        <Form.Item label="头像">
          <AvatarUpload
            imageUrl={friend.avatar}
            previewUrl={previewUrl}
            onFileSelect={onFileSelect}
            onRemove={onRemoveFile}
            hasFile={!!selectedFile}
          />
        </Form.Item>
        <Form.Item label="名称" required htmlFor="friend-display-name">
          <Input
            id="friend-display-name"
            placeholder="请输入友链名称"
            value={friend.name}
            onChange={(e) =>
              onFriendChange({ ...friend, name: e.target.value })
            }
          />
        </Form.Item>
        <Form.Item label="标题">
          <Input
            value={friend.title}
            onChange={(e) =>
              onFriendChange({ ...friend, title: e.target.value })
            }
          />
        </Form.Item>
        <Form.Item label="描述">
          <Input
            value={friend.description}
            onChange={(e) =>
              onFriendChange({ ...friend, description: e.target.value })
            }
          />
        </Form.Item>
        <Form.Item label="链接" required htmlFor="friend-website-url">
          <Input
            id="friend-website-url"
            placeholder="https://example.com"
            value={friend.link}
            onChange={(e) =>
              onFriendChange({ ...friend, link: e.target.value })
            }
          />
        </Form.Item>
        <Form.Item label="职位">
          <Input
            value={friend.position || ""}
            onChange={(e) =>
              onFriendChange({ ...friend, position: e.target.value })
            }
          />
        </Form.Item>
        <Form.Item label="地址">
          <Input
            value={friend.location || ""}
            onChange={(e) =>
              onFriendChange({ ...friend, location: e.target.value })
            }
          />
        </Form.Item>
        <Form.Item label="状态">
          <Checkbox
            checked={friend.isApproved}
            onChange={(e) =>
              onFriendChange({ ...friend, isApproved: e.target.checked })
            }
          >
            审核通过
          </Checkbox>
        </Form.Item>
      </Form>
    </Modal>
  );
};
