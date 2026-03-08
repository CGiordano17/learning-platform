import axios, { AxiosInstance, AxiosError } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const API_VERSION = 'v1';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

class ApiClient {
  private instance: AxiosInstance;
  private tokens: StoredTokens | null = null;

  constructor() {
    this.instance = axios.create({
      baseURL: `${API_URL}/api/${API_VERSION}`,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add request interceptor for auth
    this.instance.interceptors.request.use(
      (config) => {
        const token = this.getAccessToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Add response interceptor for error handling
    this.instance.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        if (error.response?.status === 401) {
          // Try to refresh token
          const refreshed = await this.refreshToken();
          if (!refreshed) {
            // Clear auth and redirect to login
            this.clearTokens();
            if (typeof window !== 'undefined') {
              window.location.href = '/auth/login';
            }
          }
        }
        return Promise.reject(error);
      }
    );

    // Load tokens from localStorage if available
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('auth_tokens');
      if (stored) {
        try {
          this.tokens = JSON.parse(stored);
        } catch {
          this.clearTokens();
        }
      }
    }
  }

  // ==================== AUTHENTICATION ====================

  async signup(
    email: string,
    password: string,
    fullName: string,
    preferences?: any
  ) {
    const response = await this.instance.post('/auth/signup', {
      email,
      password,
      full_name: fullName,
      learning_style_self_assessed: preferences?.learningStyle,
      modality_preference: preferences?.modality,
      pacing_preference: preferences?.pacing,
    });
    this.setTokens(response.data.data);
    return response.data.data;
  }

  async login(email: string, password: string) {
    const response = await this.instance.post('/auth/login', {
      email,
      password,
    });
    this.setTokens(response.data.data);
    return response.data.data;
  }

  async logout() {
    await this.instance.post('/auth/logout');
    this.clearTokens();
  }

  async getCurrentUser() {
    const response = await this.instance.get('/auth/me');
    return response.data.data;
  }

  async updatePreferences(preferences: any) {
    const response = await this.instance.put('/auth/preferences', preferences);
    return response.data.data;
  }

  // ==================== ADMIN ENDPOINTS ====================

  async uploadProgram(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await this.instance.post('/admin/programs/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data.data;
  }

  async getProgramStatus(programId: string) {
    const response = await this.instance.get(
      `/admin/programs/${programId}/status`
    );
    return response.data.data;
  }

  async publishProgram(programId: string) {
    const response = await this.instance.post(
      `/admin/programs/${programId}/publish`
    );
    return response.data.data;
  }

  async getProgramContent(programId: string, filters?: any) {
    const response = await this.instance.get(
      `/admin/programs/${programId}/content`,
      { params: filters }
    );
    return response.data.data;
  }

  async updateContent(programId: string, contentId: string, data: any) {
    const response = await this.instance.put(
      `/admin/programs/${programId}/content/${contentId}`,
      data
    );
    return response.data.data;
  }

  // ==================== INSTRUCTOR ENDPOINTS ====================

  async createClassroom(classroom: any) {
    const response = await this.instance.post('/instructor/classrooms', classroom);
    return response.data.data;
  }

  async getClassroomLearners(classroomId: string) {
    const response = await this.instance.get(
      `/instructor/classrooms/${classroomId}/learners`
    );
    return response.data.data;
  }

  async createOverride(classroomId: string, override: any) {
    const response = await this.instance.post(
      `/instructor/classrooms/${classroomId}/override`,
      override
    );
    return response.data.data;
  }

  async updateOverride(classroomId: string, overrideId: string, data: any) {
    const response = await this.instance.put(
      `/instructor/classrooms/${classroomId}/override/${overrideId}`,
      data
    );
    return response.data.data;
  }

  async inviteLearners(classroomId: string, emails: string[]) {
    const response = await this.instance.post('/instructor/invite-learners', {
      classroom_id: classroomId,
      emails,
    });
    return response.data.data;
  }

  // ==================== LEARNER ENDPOINTS ====================

  async getClassrooms() {
    const response = await this.instance.get('/learner/classrooms');
    return response.data.data;
  }

  async joinClassroom(enrollmentCode: string) {
    const response = await this.instance.post('/learner/join-classroom', {
      enrollment_code: enrollmentCode,
    });
    return response.data.data;
  }

  async getNextContent(classroomId: string) {
    const response = await this.instance.get('/learner/next-content', {
      params: { classroom_id: classroomId },
    });
    return response.data.data;
  }

  async submitResponse(data: any) {
    const response = await this.instance.post('/learner/respond', data);
    return response.data.data;
  }

  async getProgress(classroomId: string) {
    const response = await this.instance.get('/learner/progress', {
      params: { classroom_id: classroomId },
    });
    return response.data.data;
  }

  // ==================== EMPLOYER ENDPOINTS ====================

  async getEmployerDashboard() {
    const response = await this.instance.get('/employer/dashboard');
    return response.data.data;
  }

  async getEmployerLearners(filters?: any) {
    const response = await this.instance.get('/employer/learners', {
      params: filters,
    });
    return response.data.data;
  }

  async notifyLearner(learnerId: string, notification: any) {
    const response = await this.instance.post(
      `/employer/learner/${learnerId}/notify`,
      notification
    );
    return response.data.data;
  }

  // ==================== TOKEN MANAGEMENT ====================

  private getAccessToken(): string | null {
    if (!this.tokens) return null;

    // Check if token is expired
    if (this.tokens.expiresAt < Date.now()) {
      return null;
    }

    return this.tokens.accessToken;
  }

  private setTokens(data: any) {
    this.tokens = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + (data.expires_in * 1000 || 15 * 60 * 1000),
    };

    // Save to localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_tokens', JSON.stringify(this.tokens));
    }
  }

  private clearTokens() {
    this.tokens = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_tokens');
    }
  }

  private async refreshToken(): Promise<boolean> {
    if (!this.tokens?.refreshToken) return false;

    try {
      const response = await axios.post(
        `${API_URL}/api/${API_VERSION}/auth/refresh`,
        {
          refresh_token: this.tokens.refreshToken,
        }
      );

      const data = response.data.data;
      this.tokens.accessToken = data.access_token;
      this.tokens.expiresAt = Date.now() + (data.expires_in * 1000);

      if (typeof window !== 'undefined') {
        localStorage.setItem('auth_tokens', JSON.stringify(this.tokens));
      }

      return true;
    } catch {
      return false;
    }
  }
}

export const apiClient = new ApiClient();
