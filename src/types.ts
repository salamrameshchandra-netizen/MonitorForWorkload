/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum PlayerRole {
  FAST_BOWLER = 'Fast Bowler',
  SPIN_BOWLER = 'Spin Bowler',
  ALL_ROUNDER = 'All-Rounder',
  BATSMAN = 'Batsman',
  WICKET_KEEPER = 'Wicket-Keeper'
}

export enum SessionType {
  MATCH = 'Match',
  TRAINING = 'Training/Practice',
  REST_DAY = 'Rest Day'
}

export enum IntensityLevel {
  LOW = 'Low Effort',
  MEDIUM = 'Medium Effort',
  HIGH = 'High Effort',
  EXTREME = 'Extreme Effort'
}

export interface BowlingLog {
  oversBowled: number;
  ballsBowled: number;
  effortLevel: IntensityLevel;
}

export interface MatchLog {
  format: 'Test' | 'ODI' | 'T20' | 'First Class';
  oversFaced?: number;
  runsScored?: number;
  fieldingDurationMins: number;
}

export interface WellnessLog {
  sleepHours: number;
  muscleSoreness: number; // 1 to 10 (1 = fresh, 10 = extremely sore)
  energyLevel: number; // 1 to 10 (1 = exhausted, 10 = bursting with energy)
  stressLevel: number; // 1 to 10 (1 = completely calm, 10 = anxious/stressed)
}

export interface WorkloadSession {
  id: string;
  date: string; // ISO String (YYYY-MM-DD)
  type: SessionType;
  durationMins: number;
  rpe: number; // Rating of Perceived Exertion (1 to 10)
  
  // Role specific details
  bowling?: BowlingLog;
  match?: MatchLog;
  wellness: WellnessLog;
  notes?: string;
}

export interface Player {
  id: string;
  name: string;
  age: number;
  role: PlayerRole;
  sessions: WorkloadSession[];
}

export interface WorkloadMetrics {
  acuteLoad: number;   // Last 7 days total training load
  chronicLoad: number; // Last 28 days total training load
  acwr: number;        // Acute-to-Chronic Workload Ratio
  wellnessScore: number; // Calculated overall wellness (0 to 100)
  weeklyOvers: number;  // Overs bowled in the last 7 days
  daysSinceLastRest: number;
  status: 'Fresh' | 'Optimal' | 'Overreaching' | 'Danger' | 'Underprepared';
  statusExplanation: string;
}
