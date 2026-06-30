import { useEffect } from 'react';
import { Modal, Form, Input, Select, Row, Col } from 'antd';
import { useTranslation } from 'react-i18next';
import type { WorkflowStep, ActionType } from '@worktrace/shared';
import { space, colors, radius } from '../../theme/tokens';

const ACTION_TYPES: ActionType[] = [
  'click',
  'type',
  'select',
  'check',
  'uncheck',
  'toggle',
  'navigate',
  'scroll',
  'drag',
  'hover',
  'submit',
  'open_dialog',
  'close_dialog',
  'switch_tab',
  'wait',
  'open_app',
  'import_file',
  'export_file',
  'unknown',
];

interface StepEditModalProps {
  open: boolean;
  step: WorkflowStep | null;
  onSave: (values: {
    action: ActionType;
    target: { elementType: string; label: string; location?: string };
    value?: string;
    description: string;
    expectedResult?: string;
  }) => void;
  onCancel: () => void;
}

export default function StepEditModal({ open, step, onSave, onCancel }: StepEditModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm();

  useEffect(() => {
    if (open && step) {
      form.setFieldsValue({
        action: step.action,
        elementType: step.target?.elementType ?? '',
        label: step.target?.label ?? '',
        location: step.target?.location ?? '',
        value: step.value ?? '',
        description: step.description,
        expectedResult: step.expectedResult ?? '',
      });
    } else if (open) {
      form.resetFields();
    }
  }, [open, step, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      onSave({
        action: values.action,
        target: {
          elementType: values.elementType,
          label: values.label,
          location: values.location || undefined,
        },
        value: values.value || undefined,
        description: values.description,
        expectedResult: values.expectedResult || undefined,
      });
    } catch {
      // validation failed
    }
  };

  return (
    <Modal
      open={open}
      title={step ? t('editor.editStep') : t('editor.addStep')}
      onOk={handleOk}
      onCancel={onCancel}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      width={560}
    >
      <Form form={form} layout="vertical">
        {/* Description first — the most important field */}
        <Form.Item
          name="description"
          label={t('editor.description')}
          rules={[{ required: true }]}
        >
          <Input.TextArea rows={3} />
        </Form.Item>

        {/* Action type + Value side by side */}
        <Row gutter={space[4]}>
          <Col span={12}>
            <Form.Item
              name="action"
              label={t('editor.action')}
              rules={[{ required: true }]}
            >
              <Select>
                {ACTION_TYPES.map((a) => (
                  <Select.Option key={a} value={a}>
                    {t(`editor.actionType.${a}`, a)}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="value" label={t('editor.value')}>
              <Input />
            </Form.Item>
          </Col>
        </Row>

        {/* Target section — grouped */}
        <div
          style={{
            background: colors.bg2,
            borderRadius: radius.md,
            padding: space[4],
            marginBottom: space[4],
          }}
        >
          <div
            style={{
              fontSize: 13,
              color: colors.fg2,
              fontWeight: 500,
              marginBottom: space[2],
            }}
          >
            {t('editor.targetSection')}
          </div>
          <Row gutter={space[4]}>
            <Col span={12}>
              <Form.Item
                name="elementType"
                label={t('editor.targetElementType')}
                rules={[{ required: true }]}
                style={{ marginBottom: space[3] }}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="label"
                label={t('editor.targetLabel')}
                rules={[{ required: true }]}
                style={{ marginBottom: space[3] }}
              >
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="location"
            label={t('editor.targetLocation')}
            style={{ marginBottom: 0 }}
          >
            <Input />
          </Form.Item>
        </div>

        {/* Expected result */}
        <Form.Item name="expectedResult" label={t('editor.expectedResult')}>
          <Input.TextArea rows={2} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
