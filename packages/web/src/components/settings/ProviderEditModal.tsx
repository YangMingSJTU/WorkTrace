import { useEffect, useRef, useState, useCallback } from 'react';
import { Alert, Modal, Form, Input, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import type {
  CreateProviderInput,
  LLMProviderConfig,
  LLMModel,
  ProbeProviderInput,
  ProviderCliStatus,
  ProviderType,
  UpdateProviderInput,
} from '@worktrace/shared';
import { useSettingsStore } from '../../stores/settings.store';
import ModelProbeBanner, { type ProbeStatus } from './ModelProbeBanner';

interface ProviderEditModalProps {
  open: boolean;
  provider: LLMProviderConfig | null; // null = creating new
  onClose: () => void;
}

const DEFAULT_URLS: Record<ProviderType, string> = {
  anthropic: 'https://api.anthropic.com',
  openai: 'https://api.openai.com/v1',
  codex: '',
};

const DEFAULT_MODELS: Record<ProviderType, string> = {
  anthropic: 'claude-sonnet-4-20250514',
  openai: 'gpt-4o',
  codex: '',
};

export default function ProviderEditModal({
  open,
  provider,
  onClose,
}: ProviderEditModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const isEdit = provider !== null;

  const { addProvider, updateProvider, probeProviderConfig, fetchSettings } =
    useSettingsStore();

  const [saving, setSaving] = useState(false);
  const [probeStatus, setProbeStatus] = useState<ProbeStatus>('idle');
  const [probeError, setProbeError] = useState('');
  const [probedModels, setProbedModels] = useState<LLMModel[]>([]);
  const [cliStatus, setCliStatus] = useState<ProviderCliStatus>('unknown');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedType = Form.useWatch('type', form) as ProviderType | undefined;
  const isCodex = selectedType === 'codex';

  // Reset form when modal opens
  useEffect(() => {
    if (open) {
      form.resetFields();
      setProbeStatus('idle');
      setProbeError('');
      setCliStatus(provider?.type === 'codex' ? provider.cliStatus ?? 'unknown' : 'unknown');
      if (provider) {
        form.setFieldsValue({
          name: provider.name,
          type: provider.type,
          baseUrl: provider.type === 'codex' ? '' : provider.baseUrl,
          apiKey: '',
          defaultModel: provider.defaultModel,
        });
        setProbedModels(provider.models ?? []);
      } else {
        form.setFieldsValue({
          name: '',
          type: 'openai' as ProviderType,
          baseUrl: DEFAULT_URLS.openai,
          apiKey: '',
          defaultModel: DEFAULT_MODELS.openai,
        });
        setProbedModels([]);
      }
    }
  }, [open, provider, form]);

  // Probe transient provider config without saving it.
  const triggerProbe = useCallback(async () => {
    const values = form.getFieldsValue();
    const type = values.type as ProviderType | undefined;
    if (!type) return;

    let payload: ProbeProviderInput;
    if (type === 'codex') {
      payload = {
        type: 'codex',
        defaultModel: values.defaultModel || '',
      };
    } else {
      const baseUrl = values.baseUrl?.trim();
      const apiKey = values.apiKey?.trim();
      if (!baseUrl || !apiKey) return;
      payload = {
        type,
        baseUrl,
        apiKey,
        defaultModel: values.defaultModel || DEFAULT_MODELS[type],
      };
    }

    setProbeStatus('pending');
    setProbeError('');

    try {
      const result = await probeProviderConfig(payload);
      if (result.error) {
        setProbeStatus('error');
        setProbeError(result.error);
      } else {
        const models = result.models ?? [];
        setProbedModels(models);
        setCliStatus(result.cliStatus ?? 'unknown');
        setProbeStatus('ok');

        // Auto-select model if current is not in list
        const currentModel = form.getFieldValue('defaultModel');
        if (models.length > 0 && !models.some((m) => m.id === currentModel)) {
          form.setFieldValue('defaultModel', models[0].id);
        }
      }
    } catch (err: any) {
      setProbeStatus('error');
      setProbeError(err?.response?.data?.message || err.message || String(err));
    }
  }, [form, probeProviderConfig]);

  const debouncedProbe = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      triggerProbe();
    }, 400);
  }, [triggerProbe]);

  // Clean up debounce timer
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleTypeChange = (type: ProviderType) => {
    form.setFieldsValue({
      baseUrl: DEFAULT_URLS[type],
      defaultModel: DEFAULT_MODELS[type],
      apiKey: '',
    });
    setProbedModels([]);
    setProbeStatus('idle');
    setProbeError('');
    setCliStatus('unknown');
    debouncedProbe();
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const type = values.type as ProviderType;

      if (isEdit) {
        const update: UpdateProviderInput = buildUpdatePayload(type, values);
        await updateProvider(provider!.name, update);
      } else {
        const create: CreateProviderInput = buildCreatePayload(type, values);
        await addProvider(create);
      }

      await fetchSettings();
      onClose();
    } catch {
      // validation or API error
    } finally {
      setSaving(false);
    }
  };

  const modelOptions = probedModels.map((m) => ({
    label: m.label || m.id,
    value: m.id,
  }));

  return (
    <Modal
      open={open}
      title={isEdit ? t('settings.editProvider') : t('settings.createProvider')}
      onOk={handleSave}
      onCancel={onClose}
      confirmLoading={saving}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      destroyOnClose
      width={520}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          name="name"
          label={t('settings.name')}
          rules={[{ required: true, message: t('settings.name') }]}
        >
          <Input disabled={isEdit} placeholder="e.g. default" />
        </Form.Item>

        <Form.Item
          name="type"
          label={t('settings.protocolType')}
          rules={[{ required: true }]}
        >
          <Select onChange={handleTypeChange}>
            <Select.Option value="anthropic">
              {t('settings.anthropicMessages')}
            </Select.Option>
            <Select.Option value="openai">
              {t('settings.openaiCompatible')}
            </Select.Option>
            <Select.Option value="codex">
              {t('settings.codexLocalAccount')}
            </Select.Option>
          </Select>
        </Form.Item>

        {isCodex ? (
          <Alert
            type={cliStatus === 'unavailable' ? 'warning' : 'info'}
            showIcon
            message={t('settings.codexCliTitle')}
            description={t('settings.codexCliHint')}
            style={{ marginBottom: 16 }}
          />
        ) : (
          <>
            <Form.Item
              name="baseUrl"
              label={t('settings.baseUrl')}
              rules={[{ required: true }]}
            >
              <Input
                placeholder="https://..."
                onChange={() => debouncedProbe()}
              />
            </Form.Item>

            <Form.Item
              name="apiKey"
              label={t('settings.apiKey')}
              rules={[{ required: !isEdit }]}
              extra={isEdit ? t('settings.leaveBlankKeepKey') : undefined}
            >
              <Input.Password
                placeholder={isEdit ? t('settings.leaveBlankKeepKey') : 'sk-...'}
                onChange={() => debouncedProbe()}
              />
            </Form.Item>
          </>
        )}

        <ModelProbeBanner
          status={probeStatus}
          modelCount={probedModels.length}
          error={probeError}
        />

        <Form.Item
          name="defaultModel"
          label={t('settings.defaultModel')}
          style={{ marginTop: 16 }}
          rules={[{ required: !isCodex }]}
          extra={isCodex ? t('settings.codexDefaultModelHint') : undefined}
        >
          {modelOptions.length > 0 ? (
            <Select
              showSearch
              options={modelOptions}
              placeholder={t('settings.defaultModel')}
            />
          ) : (
            <Input
              placeholder={isCodex ? t('settings.codexDefaultModelPlaceholder') : 'e.g. gpt-4o'}
              onChange={() => debouncedProbe()}
            />
          )}
        </Form.Item>
      </Form>
    </Modal>
  );
}

function buildCreatePayload(
  type: ProviderType,
  values: Record<string, string>,
): CreateProviderInput {
  if (type === 'codex') {
    return {
      name: values.name,
      type: 'codex',
      defaultModel: values.defaultModel || '',
    };
  }

  return {
    name: values.name,
    type,
    baseUrl: values.baseUrl,
    apiKey: values.apiKey,
    defaultModel: values.defaultModel || DEFAULT_MODELS[type],
  };
}

function buildUpdatePayload(
  type: ProviderType,
  values: Record<string, string>,
): UpdateProviderInput {
  if (type === 'codex') {
    return {
      type: 'codex',
      defaultModel: values.defaultModel || '',
    };
  }

  const update: {
    type: 'anthropic' | 'openai';
    baseUrl: string;
    defaultModel: string;
    apiKey?: string;
  } = {
    type,
    baseUrl: values.baseUrl,
    defaultModel: values.defaultModel || DEFAULT_MODELS[type],
  };

  const apiKey = values.apiKey?.trim();
  if (apiKey) {
    update.apiKey = apiKey;
  }

  return update satisfies UpdateProviderInput;
}
