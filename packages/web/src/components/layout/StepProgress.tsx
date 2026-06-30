import { Steps } from 'antd';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

interface StepProgressProps {
  current: number;
}

const stepPaths = ['upload', 'editor'];

export default function StepProgress({ current }: StepProgressProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: projectId } = useParams<{ id: string }>();

  const items = [
    { title: t('steps.upload') },
    { title: t('steps.editor') },
  ];

  const handleChange = (step: number) => {
    if (projectId && step !== current) {
      navigate(`/project/${projectId}/${stepPaths[step]}`);
    }
  };

  return (
    <Steps
      current={current}
      items={items}
      onChange={handleChange}
      style={{ marginBottom: 24, cursor: 'pointer' }}
    />
  );
}
