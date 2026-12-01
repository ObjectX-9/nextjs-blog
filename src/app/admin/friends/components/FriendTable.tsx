import { Avatar, Button, Empty, Space, Table, Tag, type TablePaginationConfig } from "antd";
import { EditOutlined, DeleteOutlined } from "@ant-design/icons";
import Image from "next/image";
import type { ColumnsType } from "antd/es/table";
import { FriendWithId } from "../types";

interface FriendTableProps {
  friends: FriendWithId[];
  loading: boolean;
  pagination: TablePaginationConfig;
  onEdit: (friend: FriendWithId, index: number) => void;
  onDelete: (id: string) => void;
}

export const FriendTable = ({
  friends,
  loading,
  pagination,
  onEdit,
  onDelete,
}: FriendTableProps) => {
  const columns: ColumnsType<FriendWithId> = [
    {
      title: "头像",
      dataIndex: "avatar",
      key: "avatar",
      width: 80,
      render: (avatar: string, record) => (
        <Avatar
          src={<Image src={avatar} alt={record.name} width={32} height={32} />}
        />
      ),
    },
    {
      title: "名称",
      dataIndex: "name",
      key: "name",
      ellipsis: true,
    },
    {
      title: "标题",
      dataIndex: "title",
      key: "title",
      ellipsis: true,
      responsive: ["md"],
    },
    {
      title: "描述",
      dataIndex: "description",
      key: "description",
      ellipsis: true,
      responsive: ["md"],
    },
    {
      title: "链接",
      dataIndex: "link",
      key: "link",
      ellipsis: true,
      responsive: ["md"],
      render: (link: string) => (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="admin-text-link"
        >
          {link}
        </a>
      ),
    },
    {
      title: "职位",
      dataIndex: "position",
      key: "position",
      ellipsis: true,
      responsive: ["md"],
    },
    {
      title: "地址",
      dataIndex: "location",
      key: "location",
      ellipsis: true,
      responsive: ["md"],
    },
    {
      title: "状态",
      dataIndex: "isApproved",
      key: "isApproved",
      render: (isApproved: boolean) => (
        <Tag color={isApproved ? "success" : "warning"}>{isApproved ? "已审核" : "待审核"}</Tag>
      ),
    },
    {
      title: "操作",
      key: "action",
      width: 150,
      render: (_, record, index) => (
        <Space wrap size={4}>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => onEdit(record, index)}
          >
            编辑
          </Button>
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => onDelete(record._id)}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Table columns={columns} dataSource={friends} loading={loading} rowKey="_id" pagination={pagination} locale={{ emptyText: <Empty description="暂无友链" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }} />
  );
};
