import { useState } from 'react';
import { Tag, Button, Popconfirm, Image, Tooltip } from 'antd';
import {
  HolderOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { WorkflowStep } from '@worktrace/shared';
import { getFrameImageUrl } from '../../api/frames';
import { space, colors, radius, font } from '../../theme/tokens';

interface StepCardProps {
  step: WorkflowStep;
  projectId: string;
  onEdit: (step: WorkflowStep) => void;
  onRegenerate: (stepId: string) => Promise<void>;
  onDelete: (stepId: string) => Promise<void>;
}

function actionTypeColor(action: string): string {
  switch (action) {
    case 'click':
    case 'submit':
      return 'blue';
    case 'type':
      return 'cyan';
    case 'select':
    case 'check':
    case 'uncheck':
    case 'toggle':
      return 'purple';
    case 'navigate':
    case 'scroll':
      return 'geekblue';
    case 'wait':
      return 'default';
    case 'drag':
    case 'hover':
      return 'volcano';
    case 'open_dialog':
    case 'close_dialog':
    case 'switch_tab':
      return 'orange';
    case 'open_app':
    case 'import_file':
    case 'export_file':
      return 'green';
    default:
      return 'default';
  }
}

function confidenceDot(confidence: number): { color: string; label: string } {
  if (confidence >= 0.8) return { color: 'var(--success)', label: 'High' };
  if (confidence >= 0.5) return { color: 'var(--warning)', label: 'Medium' };
  return { color: 'var(--danger)', label: 'Low' };
}

export default function StepCard({
  step,
  projectId,
  onEdit,
  onRegenerate,
  onDelete,
}: StepCardProps) {
  const { t } = useTranslation();
  const [regenerating, setRegenerating] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: step.id });

  const containerStyle: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    marginBottom: space[2],
    background: hovered ? colors.bg2 : colors.bg1,
    border: `1px solid ${colors.border0}`,
    borderLeft: step.needsReview ? `3px solid ${colors.warning}` : `1px solid ${colors.border0}`,
    borderRadius: radius.md,
    cursor: 'pointer',
  };

  const handleRegenerate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setRegenerating(true);
    try {
      await onRegenerate(step.id);
    } finally {
      setRegenerating(false);
    }
  };

  const handleToggle = () => {
    setExpanded((prev) => !prev);
  };

  const conf = confidenceDot(step.confidence);
  const hasDetails =
    step.target || step.value || step.expectedResult || step.sourceFrameIds.length > 0;

  return (
    <div
      ref={setNodeRef}
      style={containerStyle}
      {...attributes}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleToggle}
    >
      {/* Collapsed summary row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: space[2],
          padding: `${space[2]}px ${space[3]}px`,
          minHeight: 44,
        }}
      >
        {/* Drag handle */}
        <div
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          style={{
            cursor: 'grab',
            color: colors.muted,
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <HolderOutlined style={{ fontSize: font.size.lg }} />
        </div>

        {/* Step number */}
        <span
          style={{
            fontWeight: font.weight.semibold,
            fontSize: font.size.sm,
            color: colors.fg1,
            width: 28,
            flexShrink: 0,
          }}
        >
          {step.index + 1}.
        </span>

        {/* Description — single line truncated */}
        <span
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: font.size.md,
            color: colors.fg0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {step.description}
        </span>

        {/* Right side: hover → action buttons; default → review icon + tag */}
        {hovered ? (
          <div
            style={{ display: 'flex', gap: space[1], flexShrink: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <Tooltip title={t('common.edit')}>
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                onClick={() => onEdit(step)}
              />
            </Tooltip>
            <Tooltip title={t('editor.regenerate')}>
              <Button
                type="text"
                size="small"
                icon={<ReloadOutlined />}
                loading={regenerating}
                onClick={handleRegenerate}
              />
            </Tooltip>
            <Popconfirm
              title={t('editor.deleteStep') + '?'}
              onConfirm={() => onDelete(step.id)}
            >
              <Tooltip title={t('common.delete')}>
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={(e) => e.stopPropagation()}
                />
              </Tooltip>
            </Popconfirm>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: space[2], flexShrink: 0 }}>
            {step.needsReview && (
              <Tooltip title={t('editor.needsReview')}>
                <ExclamationCircleOutlined style={{ color: colors.warning, fontSize: font.size.md }} />
              </Tooltip>
            )}
            <Tag
              bordered={false}
              color={actionTypeColor(step.action)}
              style={{ fontSize: font.size.xs, margin: 0 }}
            >
              {t(`editor.actionType.${step.action}`, step.action)}
            </Tag>
          </div>
        )}
      </div>

      {/* Expanded detail area */}
      {expanded && hasDetails && (
        <div
          style={{
            borderTop: `1px solid ${colors.border0}`,
            padding: `${space[3]}px ${space[3]}px ${space[3]}px 52px`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {step.target && (
            <div style={{ fontSize: font.size.sm, color: colors.fg1, marginBottom: space[1] }}>
              <span style={{ color: colors.fg2, fontWeight: font.weight.medium }}>
                {t('editor.target')}:
              </span>{' '}
              [{step.target.elementType}] {step.target.label}
              {step.target.location ? ` @ ${step.target.location}` : ''}
            </div>
          )}

          {step.value && (
            <div style={{ fontSize: font.size.sm, color: colors.fg1, marginBottom: space[1] }}>
              <span style={{ color: colors.fg2, fontWeight: font.weight.medium }}>
                {t('editor.value')}:
              </span>{' '}
              {step.value}
            </div>
          )}

          {step.expectedResult && (
            <div style={{ fontSize: font.size.sm, color: colors.fg1, marginBottom: space[1] }}>
              <span style={{ color: colors.fg2, fontWeight: font.weight.medium }}>
                {t('editor.expectedResult')}:
              </span>{' '}
              {step.expectedResult}
            </div>
          )}

          <div style={{ fontSize: font.size.sm, color: colors.fg1, marginBottom: space[1] }}>
            <span style={{ color: colors.fg2, fontWeight: font.weight.medium }}>
              {t('analysis.confidence')}:
            </span>{' '}
            <span
              style={{
                display: 'inline-block',
                width: 8,
                height: 8,
                borderRadius: radius.pill,
                background: conf.color,
                marginRight: 4,
                verticalAlign: 'middle',
              }}
            />
            {conf.label} {step.confidence.toFixed(2)}
          </div>

          {step.sourceFrameIds.length > 0 && (
            <div style={{ display: 'flex', gap: space[2], marginTop: space[2], flexWrap: 'wrap' }}>
              {step.sourceFrameIds.map((fid) => (
                <Image
                  key={fid}
                  src={getFrameImageUrl(projectId, fid)}
                  alt="source frame"
                  width={80}
                  height={54}
                  style={{ objectFit: 'cover', borderRadius: radius.xs }}
                  preview={{ mask: false }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
