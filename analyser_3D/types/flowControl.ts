// Tipos para el sistema de control de flujo con LangChain

import type { ChatState } from '../components/ChatBot';

export interface StateContext {
  state: ChatState;
  expectedResponseType: 'date' | 'description' | 'yesno' | 'selection' | 'scale';
  expectedInfo: string;
  validExamples: string[];
  invalidExamples: string[];
  nextState?: ChatState;
}

export interface ClaudeDecision {
  response: string;
  decision: 'ADVANCE' | 'STAY' | 'CLARIFY';
  cleanResponse: string;
  extractedData?: any;
  confidence?: 'high' | 'medium' | 'low';
}

export interface ProtocolStep {
  state: ChatState;
  question: string;
  expectedType: 'date' | 'description' | 'yesno' | 'selection' | 'scale';
  expectedInfo: string;
  nextState?: ChatState;
  examples: string[];
}

export interface ConversationMemory {
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
  }>;
  extractedData: Map<ChatState, any>;
  currentState: ChatState;
  stateHistory: ChatState[];
}

export interface FlowMetrics {
  totalDeviations: number;
  averageDeviationsPerSession: number;
  redirectionSuccessRate: number;
  averageCompletionTime: number;
  fallbackActivations: number;
  stayDecisions: number;
  advanceDecisions: number;
  clarifyDecisions: number;
}
