import { useState } from 'react';
import { Card, Input, Popconfirm, Image } from 'antd';
import { DeleteOutlined, HolderOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Frame } from '@worktrace/shared';
import { getFrameImageUrl } from '../../api/frames';

interface FrameCardProps {
  frame: Frame;
  projectId: string;
  onDescriptionChange: (frameId: string, description: string) => void;
  onDelete: (frameId: string) => void;
}

export default function FrameCard({
  frame,
  projectId,
  onDescriptionChange,
  onDelete,
}: FrameCardProps) {
  const { t } = useTranslation();
  const [desc, setDesc] = useState(frame.description ?? '');

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: frame.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    marginBottom: 12,
  };

  const handleBlur = () => {
    if (desc !== (frame.description ?? '')) {
      onDescriptionChange(frame.id, desc);
    }
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <Card
        size="small"
        styles={{ body: { display: 'flex', gap: 12, alignItems: 'flex-start' } }}
      >
        <div
          {...listeners}
          style={{ cursor: 'grab', padding: '8px 4px', color: '#999' }}
        >
          <HolderOutlined style={{ fontSize: 16 }} />
        </div>

        <div style={{ flexShrink: 0 }}>
          <Image
            src={getFrameImageUrl(projectId, frame.id)}
            alt={frame.filename}
            width={120}
            height={80}
            style={{ objectFit: 'cover', borderRadius: 4 }}
            preview={{ mask: false }}
          />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>
            #{frame.index + 1} · {frame.filename}
          </div>
          <Input.TextArea
            rows={2}
            placeholder={t('upload.frameDescriptionPlaceholder')}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            onBlur={handleBlur}
            style={{ resize: 'none' }}
          />
        </div>

        <Popconfirm
          title={t('home.deleteConfirm')}
          onConfirm={() => onDelete(frame.id)}
        >
          <DeleteOutlined style={{ color: '#ff4d4f', cursor: 'pointer', padding: 8 }} />
        </Popconfirm>
      </Card>
    </div>
  );
}
