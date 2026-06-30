import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Empty, Modal, Form, Input, Row, Col, Tag, Popconfirm, Spin } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useProjectStore } from '../stores/project.store';
import type { ProjectStatus } from '@worktrace/shared';

const statusColorMap: Record<ProjectStatus, string> = {
  draft: 'default',
  frames_uploaded: 'blue',
  analyzing: 'processing',
  analyzed: 'cyan',
  error: 'red',
  workflow_generated: 'green',
  exported: 'gold',
};

function getProjectRoute(projectId: string, status: ProjectStatus): string {
  switch (status) {
    case 'analyzed':
    case 'analyzing':
    case 'error':
      return `/project/${projectId}/upload`;
    case 'workflow_generated':
      return `/project/${projectId}/editor`;
    case 'exported':
      return `/project/${projectId}/editor`;
    default:
      return `/project/${projectId}/upload`;
  }
}

export default function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { projects, loading, fetchProjects, createProject, deleteProject } = useProjectStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      setCreating(true);
      const project = await createProject(values);
      setModalOpen(false);
      form.resetFields();
      navigate(`/project/${project.id}/upload`);
    } catch {
      // validation failed
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h2 style={{ margin: 0 }}>{t('home.title')}</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
          {t('home.createProject')}
        </Button>
      </div>

      <Spin spinning={loading}>
        {projects.length === 0 && !loading ? (
          <Empty description={<span>{t('home.emptyTitle')}<br />{t('home.emptyDescription')}</span>} />
        ) : (
          <Row gutter={[16, 16]}>
            {projects.map((project) => (
              <Col key={project.id} xs={24} sm={12} lg={8} xl={6}>
                <Card
                  hoverable
                  onClick={() => navigate(getProjectRoute(project.id, project.status))}
                  actions={[
                    <Popconfirm
                      key="delete"
                      title={t('home.deleteConfirm')}
                      onConfirm={(e) => {
                        e?.stopPropagation();
                        deleteProject(project.id);
                      }}
                      onCancel={(e) => e?.stopPropagation()}
                    >
                      <DeleteOutlined onClick={(e) => e.stopPropagation()} />
                    </Popconfirm>,
                  ]}
                >
                  <Card.Meta
                    title={project.name}
                    description={
                      <div>
                        <div style={{ marginBottom: 8, color: '#666', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {project.globalGoal || '-'}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Tag color={statusColorMap[project.status]}>{project.status}</Tag>
                          <span style={{ fontSize: 12, color: '#999' }}>
                            {project.frameCount} frames
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                          {new Date(project.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    }
                  />
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Spin>

      <Modal
        open={modalOpen}
        title={t('home.createProject')}
        onOk={handleCreate}
        onCancel={() => { setModalOpen(false); form.resetFields(); }}
        confirmLoading={creating}
        okText={t('common.create')}
        cancelText={t('common.cancel')}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label={t('home.projectName')}
            rules={[{ required: true, message: t('home.enterProjectName') }]}
          >
            <Input placeholder={t('home.enterProjectName')} />
          </Form.Item>
          <Form.Item
            name="globalGoal"
            label={t('home.globalGoal')}
          >
            <Input.TextArea rows={3} placeholder={t('home.enterGlobalGoal')} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
