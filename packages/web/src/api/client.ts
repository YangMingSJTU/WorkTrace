import axios from 'axios';

const client = axios.create({
  baseURL: '/api/v1',
  timeout: 30_000,
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverMessage = error.response?.data?.error;
    if (serverMessage) {
      const wrapped = new Error(serverMessage);
      (wrapped as any).status = error.response?.status;
      return Promise.reject(wrapped);
    }
    return Promise.reject(error);
  },
);

export default client;
