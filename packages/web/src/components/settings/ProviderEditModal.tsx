import { useEffect, useRef, useState, useCallback } from 'react';
import { Modal, Form, Input, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import type { LLMProviderConfig, ProviderType, LLMModel } from '@worktrace/shared';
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
};

const DEFAULT_MODELS: Record<ProviderType, string> = {
  anthropic: 'claude-sonnet-4-20250514',
  openai: 'gpt-4o',
};

export default function ProviderEditModal({
  open,
  provider,
  onClose,
}: ProviderEditModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const isEdit = provider !== null;

  const { addProvider, updateProvider, probeModels, fetchSettings } =
    useSettingsStore();

  const [saving, setSaving] = useState(false);
  const [probeStatus, setProbeStatus] = useState<ProbeStatus>('idle');
  const [probeError, setProbeError] = useState('');
  const [probedModels, setProbedModels] = useState<LLMModel[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset form when modal opens
  useEffect(() => {
    if (open) {
      setProbeStatus('idle');
      setProbeError('');
      if (provider) {
        form.setFieldsValue({
          name: provider.name,
          type: provider.type,
          baseUrl: provider.baseUrl,
          apiKey: provider.apiKey,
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

  // Auto-probe when type/baseUrl/apiKey change
  const triggerProbe = useCallback(async () => {
    const values = form.getFieldsValue();
    const { type, baseUrl, apiKey, name } = values;
    if (!type || !baseUrl || !apiKey) return;

    // First save the provider so the backend can use the credentials for probing
    const providerName = isEdit ? provider!.name : name;
    if (!providerName) return;

    setProbeStatus('pending');
    setProbeError('');

    try {
      // Ensure the provider exists on the backend with current credentials
      if (isEdit) {
        await updateProvider(providerName, {
          type,
          baseUrl,
          apiKey,
          defaultModel: values.defaultModel,
        });
      } else {
        try {
          await addProvider({
            name: providerName,
            type,
            baseUrl,
            apiKey,
            defaultModel: values.defaultModel || DEFAULT_MODELS[type as ProviderType],
          });
        } catch {
          // Provider may already exist from a previous attempt — try updating instead
          await updateProvider(providerName, {
            type,
            baseUrl,
            apiKey,
            defaultModel: values.defaultModel,
          });
        }
      }

      const result = await probeModels(providerName);
      if (result.error) {
        setProbeStatus('error');
        setProbeError(result.error);
      } else {
        const models = result.models ?? [];
        setProbedModels(models);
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
  }, [form, isEdit, provider, addProvider, updateProvider, probeModels]);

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
    });
    debouncedProbe();
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      if (isEdit) {
        await updateProvider(provider!.name, {
          type: values.type,
          baseUrl: values.baseUrl,
          apiKey: values.apiKey,
          defaultModel: values.defaultModel,
        });
      } else {
        try {
          await addProvider({
            name: values.name,
            type: values.type,
            baseUrl: values.baseUrl,
            apiKey: values.apiKey,
            defaultModel: values.defaultModel,
          });
        } catch {
          // May already exist from probe; just update
          await updateProvider(values.name, {
            type: values.type,
            baseUrl: values.baseUrl,
            apiKey: values.apiKey,
            defaultModel: values.defaultModel,
          });
        }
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
          </Select>
        </Form.Item>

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
          rules={[{ required: true }]}
        >
          <Input.Password
            placeholder="sk-..."
            onChange={() => debouncedProbe()}
          />
        </Form.Item>

        <ModelProbeBanner
          status={probeStatus}
          modelCount={probedModels.length}
          error={probeError}
        />

        <Form.Item
          name="defaultModel"
          label={t('settings.defaultModel')}
          style={{ marginTop: 16 }}
          rules={[{ required: true }]}
        >
          {modelOptions.length > 0 ? (
            <Select
              showSearch
              options={modelOptions}
              placeholder={t('settings.defaultModel')}
            />
          ) : (
            <Input placeholder="e.g. gpt-4o" />
          )}
        </Form.Item>
      </Form>
    </Modal>
  );
}
