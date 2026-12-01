import { ObjectId } from '../utils/objectId';

// API interfaces (for frontend use)
export interface WithTimestamps {
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface IDemo extends WithTimestamps {
  _id?: string | ObjectId;
  name: string;
  description: string;
  url?: string;
  gifUrl?: string;
  categoryId: string | ObjectId;
  tags?: string[];
  views: number;
  likes: number;
  completed: boolean;
}

export interface IDemoCategory extends WithTimestamps {
  _id?: string | ObjectId;
  name: string;
  description?: string;
  order?: number;
  demos?: IDemo[];  
}

export const DEMO_ADMIN_PAGE_SIZE = 12;

export type DemoAdminItem = Omit<IDemo, 'createdAt' | 'updatedAt' | 'views' | 'likes' | '_id' | 'categoryId'> & {
  _id: string;
  categoryId: string;
};

export interface DemoAdminPage {
  categories: { _id: string; name: string; description?: string; count: number }[];
  demos: DemoAdminItem[];
  total: number;
}

// Database interfaces (for MongoDB)
export interface IDemoDB extends Omit<IDemo, '_id'> {
  _id?: ObjectId;
}

export interface IDemoCategoryDB extends Omit<IDemoCategory, '_id'> {
  _id?: ObjectId;
}
