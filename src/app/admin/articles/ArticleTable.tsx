import type { Key, ReactNode } from 'react';
import { Pagination, Spin, type PaginationProps } from 'antd';
import type { ArticleTableItem } from '@/app/model/article';
import styles from './article-table.module.css';

export interface ArticleColumn {
  key: string;
  title: string;
  className?: string;
  width?: number;
  render: (article: ArticleTableItem, index: number) => ReactNode;
}

export interface ArticleTableProps {
  columns: ArticleColumn[];
  articles: ArticleTableItem[];
  loading: boolean;
  empty: ReactNode;
  pagination: PaginationProps;
  renderRow?: (key: Key, index: number, cells: ReactNode) => ReactNode;
}

export default function ArticleTable({ columns, articles, loading, empty, pagination, renderRow }: ArticleTableProps) {
  return (
    <Spin spinning={loading}>
      <div className={styles.frame}>
        <table className={styles.table} aria-label="文章列表">
          <thead>
            <tr>
              {columns.map(column => (
                <th key={column.key} scope="col" className={column.className} style={{ width: column.width }}>
                  {column.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {articles.map((article, index) => {
              const key = article._id ?? index;
              const cells = columns.map(column => (
                <td key={column.key} className={column.className}>{column.render(article, index)}</td>
              ));
              return renderRow ? renderRow(key, index, cells) : <tr key={key} data-row-key={key}>{cells}</tr>;
            })}
            {articles.length === 0 && <tr><td colSpan={columns.length}>{empty}</td></tr>}
          </tbody>
        </table>
      </div>
      {!!pagination.total && <Pagination {...pagination} align="end" className={styles.pagination} />}
    </Spin>
  );
}
