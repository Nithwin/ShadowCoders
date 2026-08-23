import { Socket } from 'socket.io-client';

export interface ExamActivity {
  examId: string;
  attemptId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  currentQuestionIndex: number;
  totalQuestions: number;
  answeredCount: number;
  timeSpent: number;
  lastActivity: Date;
  status: 'active' | 'idle' | 'submitted';
  currentSection?: string;
}

export interface ExamStats {
  totalStudents: number;
  activeStudents: number;
  idleStudents: number;
  submittedStudents: number;
  averageProgress: number;
  activities: ExamActivity[];
}

// Mock socket instance to prevent null pointer exceptions in UI components during Go migration
const mockSocket: any = {
  connected: false,
  on: (_event: string, _fn: any) => mockSocket,
  off: (_event: string, _fn?: any) => mockSocket,
  emit: (_event: string, ..._args: any[]) => mockSocket,
  disconnect: () => mockSocket,
  connect: () => mockSocket,
};

class SocketService {
  private socket: Socket | null = mockSocket;
  private accessToken: string | null = null;

  connect(token: string) {
    this.accessToken = token;
    return mockSocket;
  }

  onReconnect(_callback: () => void) {
    return () => {};
  }

  onDisconnect(_callback: () => void) {
    return () => {};
  }

  disconnect() {
    this.accessToken = null;
  }

  getSocket(): Socket | null {
    return mockSocket;
  }

  isConnected(): boolean {
    return false;
  }

  getReconnectAttempts(): number {
    return 0;
  }
}

export const socketService = new SocketService();
