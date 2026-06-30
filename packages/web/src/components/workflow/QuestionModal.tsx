import { useState } from 'react';
import { Modal, Radio, Input, Typography, Space } from 'antd';
import { useTranslation } from 'react-i18next';
import type { WorkflowQuestion } from '@worktrace/shared';
import { space, colors, font } from '../../theme/tokens';

const { Text } = Typography;

interface QuestionModalProps {
  open: boolean;
  question: WorkflowQuestion;
  onSubmit: (answer: string) => void;
}

export default function QuestionModal({ open, question, onSubmit }: QuestionModalProps) {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState('');

  const handleOk = () => {
    if (answer.trim()) {
      onSubmit(answer.trim());
      setAnswer('');
    }
  };

  return (
    <Modal
      open={open}
      title={t('upload.questionTitle')}
      onOk={handleOk}
      okButtonProps={{ disabled: !answer.trim() }}
      closable={false}
      maskClosable={false}
      okText={t('common.confirm')}
      width={520}
    >
      <div style={{ marginBottom: space[4] }}>
        <Text style={{ fontSize: font.size.md }}>{question.question}</Text>
      </div>

      {question.context && (
        <div
          style={{
            background: colors.bg2,
            padding: space[3],
            borderRadius: 6,
            marginBottom: space[4],
            fontSize: font.size.sm,
            color: colors.fg2,
          }}
        >
          {question.context}
        </div>
      )}

      {question.options && question.options.length > 0 ? (
        <Radio.Group
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          style={{ display: 'flex', flexDirection: 'column', gap: space[2] }}
        >
          <Space direction="vertical">
            {question.options.map((opt) => (
              <Radio key={opt} value={opt}>{opt}</Radio>
            ))}
          </Space>
        </Radio.Group>
      ) : (
        <Input.TextArea
          rows={3}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder={t('common.confirm')}
        />
      )}
    </Modal>
  );
}
