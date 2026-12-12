import { http, post } from '../../../shared/api/http';

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'reviewer';
}

export const authApi = {
  me: () => http<User>('/auth/me'),
  login: (email: string, password: string) => post<User>('/auth/login', { email, password }),
  logout: () => post<null>('/auth/logout'),
};
