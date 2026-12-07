import { api } from '@/lib/api';

/** Minimal exam shape used by admin API helpers. */
export interface Exam {
  id: string;
  title: string;
  description?: string | null;
  isPublished?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Pagination and filtering options for the admin exam list. */
export interface ListExamsParams {
  q?: string;
  page?: number;
  pageSize?: number;
  status?: 'PUBLISHED' | 'DRAFT';
}

/**
 * Thin client for admin endpoints not covered by the feature modules.
 *
 * Each method returns the response body unchanged so callers can decide how to
 * type or display it.
 */
export const AdminAPI = {
  /**
   * Lists exams with optional search, status, and pagination filters.
   *
   * @param params - Optional list filters.
   * @returns Paginated exams and metadata.
   */
  async listExams(params: ListExamsParams = {}) {
    const { data } = await api.get('/admin/exams', { params });
    return data as {
      data: Exam[];
      meta: { page: number; pageSize: number; totalCount: number; totalPages: number };
    };
  },

  /**
   * Publishes an exam.
   *
   * @param examId - Exam to publish.
   * @returns The API response body.
   */
  async publishExam(examId: string) {
    const { data } = await api.post(`/admin/exams/${examId}/publish`);
    return data;
  },

  /**
   * Deletes an exam.
   *
   * @param examId - Exam to delete.
   * @returns The API response body.
   */
  async deleteExam(examId: string) {
    const { data } = await api.delete(`/admin/exams/${examId}`);
    return data;
  },

  /**
   * Updates editable exam fields.
   *
   * @param examId - Exam to update.
   * @param payload - Partial exam fields.
   * @returns The API response body.
   */
  async updateExam(examId: string, payload: Partial<Exam>) {
    const { data } = await api.put(`/admin/exams/${examId}`, payload);
    return data;
  },

  /**
   * Assigns an exam to students or groups.
   *
   * @param examId - Exam to assign.
   * @param payload - Assignment payload.
   * @returns The API response body.
   */
  async assignExam(examId: string, payload: Record<string, unknown>) {
    const { data } = await api.post(`/admin/exams/${examId}/assign`, payload);
    return data;
  },

  /**
   * Lists attempts for one exam.
   *
   * @param examId - Exam whose attempts should be listed.
   * @param params - Optional pagination.
   * @returns The API response body.
   */
  async listAttemptsForExam(examId: string, params?: { page?: number; pageSize?: number }) {
    const { data } = await api.get(`/admin/attempts/exam/${examId}`, { params });
    return data;
  },

  /**
   * Fetches one attempt with its responses.
   *
   * @param attemptId - Attempt to fetch.
   * @returns The API response body.
   */
  async getAttempt(attemptId: string) {
    const { data } = await api.get(`/admin/attempts/${attemptId}`);
    return data;
  },

  /**
   * Uploads an asset used by exam questions.
   *
   * @param form - Multipart form containing the file and metadata.
   * @returns The API response body.
   */
  async uploadAsset(form: FormData) {
    const { data } = await api.post('/admin/assets', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  /**
   * Creates a section inside an exam.
   *
   * @param examId - Parent exam.
   * @param payload - Section fields.
   * @returns The API response body.
   */
  async createSection(examId: string, payload: Record<string, unknown>) {
    const { data } = await api.post(`/admin/exams/${examId}/sections`, payload);
    return data;
  },

  /**
   * Adds questions to a section.
   *
   * @param sectionId - Target section.
   * @param payload - Question ids and ordering.
   * @returns The API response body.
   */
  async addQuestionsToSection(sectionId: string, payload: Record<string, unknown>) {
    const { data } = await api.post(`/admin/sections/${sectionId}/questions`, payload);
    return data;
  },

  /**
   * Updates a section.
   *
   * @param sectionId - Section to update.
   * @param payload - Section fields.
   * @returns The API response body.
   */
  async updateSection(sectionId: string, payload: Record<string, unknown>) {
    const { data } = await api.put(`/admin/sections/${sectionId}`, payload);
    return data;
  },

  /**
   * Deletes a section.
   *
   * @param sectionId - Section to delete.
   * @returns The API response body.
   */
  async deleteSection(sectionId: string) {
    const { data } = await api.delete(`/admin/sections/${sectionId}`);
    return data;
  },

  /**
   * Removes a question from a section.
   *
   * @param sectionId - Section containing the question.
   * @param questionId - Question to remove.
   * @returns The API response body.
   */
  async removeQuestionFromSection(sectionId: string, questionId: string) {
    const { data } = await api.delete(`/admin/sections/${sectionId}/questions/${questionId}`);
    return data;
  },

  /**
   * Adds questions directly to an exam.
   *
   * @param examId - Target exam.
   * @param payload - Question payload.
   * @returns The API response body.
   */
  async addQuestionsToExam(examId: string, payload: Record<string, unknown>) {
    const { data } = await api.post(`/admin/exams/${examId}/questions`, payload);
    return data;
  },

  /**
   * Updates a question.
   *
   * @param questionId - Question to update.
   * @param payload - Question fields.
   * @returns The API response body.
   */
  async updateQuestion(questionId: string, payload: Record<string, unknown>) {
    const { data } = await api.put(`/admin/questions/${questionId}`, payload);
    return data;
  },

  /**
   * Deletes a question.
   *
   * @param questionId - Question to delete.
   * @returns The API response body.
   */
  async deleteQuestion(questionId: string) {
    const { data } = await api.delete(`/admin/questions/${questionId}`);
    return data;
  },

  /**
   * Lists rubrics with optional pagination and search.
   *
   * @param params - Optional list filters.
   * @returns The API response body.
   */
  async listRubrics(params?: { page?: number; pageSize?: number; q?: string }) {
    const { data } = await api.get('/admin/rubrics', { params });
    return data;
  },

  /**
   * Fetches one rubric.
   *
   * @param rubricId - Rubric to fetch.
   * @returns The API response body.
   */
  async getRubric(rubricId: string) {
    const { data } = await api.get(`/admin/rubrics/${rubricId}`);
    return data;
  },

  /**
   * Creates a rubric.
   *
   * @param payload - Rubric fields.
   * @returns The API response body.
   */
  async createRubric(payload: Record<string, unknown>) {
    const { data } = await api.post('/admin/rubrics', payload);
    return data;
  },

  /**
   * Updates a rubric.
   *
   * @param rubricId - Rubric to update.
   * @param payload - Rubric fields.
   * @returns The API response body.
   */
  async updateRubric(rubricId: string, payload: Record<string, unknown>) {
    const { data } = await api.put(`/admin/rubrics/${rubricId}`, payload);
    return data;
  },

  /**
   * Deletes a rubric.
   *
   * @param rubricId - Rubric to delete.
   * @returns The API response body.
   */
  async deleteRubric(rubricId: string) {
    const { data } = await api.delete(`/admin/rubrics/${rubricId}`);
    return data;
  },
};
