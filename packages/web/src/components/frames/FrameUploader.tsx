import { useCallback } from 'react';
import { Upload, message } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_IMAGE_TYPES } from '@worktrace/shared';

const { Dragger } = Upload;

interface FrameUploaderProps {
  onUpload: (files: File[]) => Promise<void>;
  uploading: boolean;
}

export default function FrameUploader({ onUpload, uploading }: FrameUploaderProps) {
  const { t } = useTranslation();

  const handleBeforeUpload = useCallback(
    (_file: File, fileList: File[]) => {
      const validFiles = fileList.filter((f) => SUPPORTED_IMAGE_TYPES.includes(f.type));
      if (validFiles.length !== fileList.length) {
        message.warning(t('upload.dropzoneHint'));
      }
      if (validFiles.length > 0) {
        onUpload(validFiles);
      }
      return false;
    },
    [onUpload, t],
  );

  return (
    <Dragger
      multiple
      showUploadList={false}
      accept={SUPPORTED_IMAGE_TYPES.join(',')}
      beforeUpload={handleBeforeUpload}
      disabled={uploading}
      style={{ marginBottom: 24 }}
    >
      <p className="ant-upload-drag-icon">
        <InboxOutlined />
      </p>
      <p className="ant-upload-text">{t('upload.dropzoneText')}</p>
      <p className="ant-upload-hint">{t('upload.dropzoneHint')}</p>
    </Dragger>
  );
}
