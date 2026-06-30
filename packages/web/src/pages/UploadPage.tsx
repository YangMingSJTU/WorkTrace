import { useEffect, useCallback, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Input, Typography, Spin, Progress, message } from 'antd';
import { RightOutlined, LoadingOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import StepProgress from '../components/layout/StepProgress';
import FrameUploader from '../components/frames/FrameUploader';
import FrameList from '../components/frames/FrameList';
import QuestionModal from '../components/workflow/QuestionModal';
import { useProjectStore } from '../stores/project.store';
import { useFramesStore } from '../stores/frames.store';
import * as workflowApi from '../api/workflow';
import type { WorkflowGenerationProgress } from '@worktrace/shared';
import { space } from '../theme/tokens';

const { Title } = Typography;

export default function UploadPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentProject, fetchProject, updateProject } = useProjectStore();
  const {
    frames,
    uploading,
    fetchFrames,
    uploadFrames,
    updateFrame,
    deleteFrame,
    reorderFrames,
  } = useFramesStore();

  const [generating, setGenerating] = useState(false);
  const [genProgress, setGenProgress] = useState<WorkflowGenerationProgress | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (id) {
      fetchProject(id);
      fetchFrames(id);
    }
  }, [id, fetchProject, fetchFrames]);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const [goalDraft, setGoalDraft] = useState('');

  useEffect(() => {
    if (currentProject) setGoalDraft(currentProject.globalGoal ?? '');
  }, [currentProject]);

  const handleGoalBlur = useCallback(() => {
    if (id && goalDraft !== (currentProject?.globalGoal ?? '')) {
      updateProject(id, { globalGoal: goalDraft });
    }
  }, [id, goalDraft, currentProject, updateProject]);

  const handleUpload = useCallback(
    async (files: File[]) => {
      if (!id) return;
      try {
        await uploadFrames(id, files);
        message.success(t('upload.frameCount', { count: files.length }));
      } catch {
        message.error('Upload failed');
      }
    },
    [id, uploadFrames, t],
  );

  const handleDescriptionChange = useCallback(
    (frameId: string, description: string) => {
      if (id) updateFrame(id, frameId, { description });
    },
    [id, updateFrame],
  );

  const handleDelete = useCallback(
    (frameId: string) => {
      if (id) deleteFrame(id, frameId);
    },
    [id, deleteFrame],
  );

  const handleReorder = useCallback(
    (frameIds: string[]) => {
      if (id) reorderFrames(id, frameIds);
    },
    [id, reorderFrames],
  );

  const startPolling = useCallback(() => {
    if (!id) return;
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await workflowApi.getGenerationStatus(id);
        const progress = data as WorkflowGenerationProgress;
        setGenProgress(progress);

        if (progress.status === 'completed') {
          if (pollRef.current) clearInterval(pollRef.current);
          setGenerating(false);
          navigate(`/project/${id}/editor`);
        } else if (progress.status === 'error') {
          if (pollRef.current) clearInterval(pollRef.current);
          setGenerating(false);
          message.error(progress.error || 'Generation failed');
        }
      } catch {
        // keep polling
      }
    }, 2000);
  }, [id, navigate]);

  const handleGenerate = useCallback(async () => {
    if (!id) return;
    setGenerating(true);
    setGenProgress({ status: 'generating', currentFrame: 0, totalFrames: frames.length });
    try {
      await workflowApi.generateWorkflow(id);
      startPolling();
    } catch {
      setGenerating(false);
      message.error('Failed to start generation');
    }
  }, [id, frames.length, startPolling]);

  const handleAnswerSubmit = useCallback(async (answer: string) => {
    if (!id) return;
    try {
      await workflowApi.submitAnswer(id, answer);
      setGenProgress((prev) => prev ? { ...prev, status: 'generating', question: undefined } : prev);
    } catch {
      message.error('Failed to submit answer');
    }
  }, [id]);

  const canProceed = frames.length >= 2 && !generating;
  const progressPercent = genProgress && genProgress.totalFrames > 1
    ? Math.round((genProgress.currentFrame / (genProgress.totalFrames - 1)) * 100)
    : 0;

  return (
    <div>
      <StepProgress current={0} />

      <Title level={4}>{t('upload.title')}</Title>

      <div style={{ marginBottom: 24 }}>
        <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
          {t('upload.globalGoal')}
        </label>
        <Input.TextArea
          rows={3}
          style={{ width: '100%' }}
          placeholder={t('upload.globalGoalPlaceholder')}
          value={goalDraft}
          onChange={(e) => setGoalDraft(e.target.value)}
          onBlur={handleGoalBlur}
          disabled={generating}
        />
      </div>

      <FrameUploader onUpload={handleUpload} uploading={uploading} />

      <Spin spinning={uploading} tip={t('common.loading')}>
        {frames.length > 0 && (
          <>
            <div style={{ marginBottom: 12, color: '#666' }}>
              {t('upload.frameCount', { count: frames.length })}
            </div>
            <FrameList
              frames={frames}
              projectId={id!}
              onReorder={handleReorder}
              onDescriptionChange={handleDescriptionChange}
              onDelete={handleDelete}
            />
          </>
        )}
      </Spin>

      {/* Generation progress */}
      {generating && genProgress && (
        <div style={{ marginTop: space[4] }}>
          <div style={{ marginBottom: space[2], display: 'flex', alignItems: 'center', gap: space[2] }}>
            <LoadingOutlined />
            <span>
              {genProgress.status === 'waiting_for_input'
                ? t('upload.questionTitle')
                : t('upload.generatingProgress', {
                    current: genProgress.currentFrame + 1,
                    total: genProgress.totalFrames - 1,
                  })
              }
            </span>
          </div>
          <Progress percent={progressPercent} status="active" />
        </div>
      )}

      <div style={{ textAlign: 'right', marginTop: 24 }}>
        <Button
          type="primary"
          icon={generating ? <LoadingOutlined /> : <RightOutlined />}
          disabled={!canProceed}
          loading={generating && genProgress?.status !== 'waiting_for_input'}
          onClick={handleGenerate}
        >
          {generating ? t('upload.generating') : t('upload.analyze')}
        </Button>
      </div>

      {/* Question modal */}
      {genProgress?.status === 'waiting_for_input' && genProgress.question && (
        <QuestionModal
          open
          question={genProgress.question}
          onSubmit={handleAnswerSubmit}
        />
      )}
    </div>
  );
}
