'use client';

import { useRef } from 'react';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import ArticleTable, { type ArticleTableProps } from './ArticleTable';

interface DraggableRowProps {
  index: number;
  moveRow: (dragIndex: number, hoverIndex: number) => void;
  children?: React.ReactNode;
  rowKey: React.Key;
}

const DraggableRow: React.FC<DraggableRowProps> = ({ index, moveRow, rowKey, children }) => {
  const ref = useRef<HTMLTableRowElement>(null);

  const [{ handlerId }, drop] = useDrop<
    { index: number },
    void,
    { handlerId: unknown }
  >({
    accept: 'row',
    collect(monitor) {
      return {
        handlerId: monitor.getHandlerId(),
      };
    },
    hover(item, monitor) {
      if (!ref.current) {
        return;
      }
      const dragIndex = item.index;
      const hoverIndex = index;

      if (dragIndex === hoverIndex) {
        return;
      }

      const hoverBoundingRect = ref.current?.getBoundingClientRect();
      const hoverMiddleY = (hoverBoundingRect.bottom - hoverBoundingRect.top) / 2;
      const clientOffset = monitor.getClientOffset();
      if (!clientOffset) return;
      const hoverClientY = clientOffset.y - hoverBoundingRect.top;

      if (dragIndex < hoverIndex && hoverClientY < hoverMiddleY) {
        return;
      }

      if (dragIndex > hoverIndex && hoverClientY > hoverMiddleY) {
        return;
      }

      moveRow(dragIndex, hoverIndex);
      item.index = hoverIndex;
    },
  });

  const [{ isDragging }, drag] = useDrag<
    { index: number },
    void,
    { isDragging: boolean }
  >({
    type: 'row',
    item: { index },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  });

  const opacity = isDragging ? 0.5 : 1;

  drag(drop(ref));

  return (
    <tr
      ref={ref}
      style={{ cursor: 'move', opacity }}
      data-handler-id={handlerId}
      data-row-key={rowKey}
    >
      {children}
    </tr>
  );
};

export default function SortableArticleTable({ tableProps, moveRow }: {
  tableProps: ArticleTableProps;
  moveRow: DraggableRowProps['moveRow'];
}) {
  return (
    <DndProvider backend={HTML5Backend}>
      <ArticleTable
        {...tableProps}
        renderRow={(key, index, cells) => tableProps.articles[index]?.editHref ? <tr key={key}>{cells}</tr> : (
          <DraggableRow key={key} rowKey={key} index={index} moveRow={moveRow}>{cells}</DraggableRow>
        )}
      />
    </DndProvider>
  );
}
