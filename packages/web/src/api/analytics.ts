import client from './client';

export function listAllExecutions() {
  return client.get('/executions');
}
