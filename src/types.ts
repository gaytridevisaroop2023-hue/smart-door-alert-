export type SystemState = 'DISARMED' | 'ARMED' | 'ENTRY_DELAY' | 'ALARM';

export type ReedType = 'NO' | 'NC';

export type ActiveTab = 'simulator' | 'wiring' | 'code' | 'viva';

export interface EventLogEntry {
  id: string;
  timestamp: string;
  type:
    | 'DOOR_OPEN'
    | 'DOOR_CLOSE'
    | 'SYSTEM_ARMED'
    | 'SYSTEM_DISARMED'
    | 'ENTRY_DELAY'
    | 'ALARM_TRIGGERED'
    | 'TELEGRAM_SENT'
    | 'TELEGRAM_FAILED'
    | 'BOUNCE_FILTERED';
  detail: string;
  state: SystemState;
}

export interface PinMapping {
  id: string;
  component: string;
  componentPin: string;
  espPin: string;
  gpioNum: number;
  mode: 'INPUT_PULLUP' | 'OUTPUT';
  purpose: string;
  vivaReason: string;
}

export interface VivaQuestion {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

export interface ProjectStepItem {
  stepNumber: number;
  title: string;
  status: 'completed' | 'current' | 'upcoming';
  summary: string;
}
