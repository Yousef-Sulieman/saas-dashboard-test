
export type Locale = 'en' | 'ar';

export enum DecisionType {
  KEEP = 'KEEP',
  FIX = 'FIX',
  STOP = 'STOP'
}

export interface DecisionTicket {
  id: string;
  type: DecisionType;
  reason: string;
  evidence: string;
  owner: string;
  deadline: string;
  outcomeNote?: string;
}

export interface DataHealth {
  source: string;
  lastSync: string;
  status: 'healthy' | 'warning' | 'error';
}

export interface MetricBlock {
  label: string;
  value: string | number;
  change: number;
  period: '1D' | '7D';
}
