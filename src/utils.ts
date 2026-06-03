/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Player, PlayerRole, SessionType, IntensityLevel, WorkloadSession, WorkloadMetrics } from './types';

/**
 * Calculates training load in Arbitrary Units (AU) for a single session.
 */
export function calculateSessionLoad(session: WorkloadSession): number {
  if (session.type === SessionType.REST_DAY) {
    return 0;
  }

  // Base RPE load: Duration in mins * Rate of Perceived Exertion (1-10)
  let load = session.durationMins * session.rpe;

  // Add Bowling Multipliers if bowling occurred
  if (session.bowling && session.bowling.ballsBowled > 0) {
    let intensityMultiplier = 1.0;
    switch (session.bowling.effortLevel) {
      case IntensityLevel.LOW:
        intensityMultiplier = 1.1;
        break;
      case IntensityLevel.MEDIUM:
        intensityMultiplier = 1.3;
        break;
      case IntensityLevel.HIGH:
        intensityMultiplier = 1.7;
        break;
      case IntensityLevel.EXTREME:
        intensityMultiplier = 2.4;
        break;
    }
    
    // Bowling stress scaling
    const bowlingStress = session.bowling.ballsBowled * 8.5 * intensityMultiplier;
    load += bowlingStress;
  }

  return Math.round(load);
}

/**
 * Calculates overall wellness score from 0 to 100
 */
export function calculateWellnessScore(session: WorkloadSession): number {
  const { sleepHours, muscleSoreness, energyLevel, stressLevel } = session.wellness;

  // Sleep component: 35 points max (ideal is 8+ hours)
  const sleepScore = Math.min((sleepHours / 8) * 35, 35);

  // Muscle Soreness component: 30 points max (1 is fresh, 10 is extremely sore)
  const sorenessScore = Math.max(((10 - muscleSoreness) / 9) * 30, 0);

  // Energy Level component: 20 points max (1-10)
  const energyScore = (energyLevel / 10) * 20;

  // Stress Level component: 15 points max (1 is calm, 10 is highly stressed)
  const stressScore = Math.max(((10 - stressLevel) / 9) * 15, 0);

  return Math.round(sleepScore + sorenessScore + energyScore + stressScore);
}

/**
 * Computes workload metrics for a athlete on a specific reference date (usually "today")
 */
export function calculatePlayerMetrics(player: Player, referenceDateStr: string = '2026-06-02'): WorkloadMetrics {
  const referenceDate = new Date(referenceDateStr);
  
  // Daily loads list
  const activeSessions = player.sessions;
  
  // Sort sessions descending to find last rest, current wellness, etc.
  const sortedSessions = [...activeSessions].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  // 1. Calculate DAYS SINCE LAST REST
  let daysSinceLastRest = 0;
  const lastRestSession = sortedSessions.find(s => s.type === SessionType.REST_DAY);
  if (lastRestSession) {
    const diffTime = Math.abs(referenceDate.getTime() - new Date(lastRestSession.date).getTime());
    daysSinceLastRest = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  } else {
    daysSinceLastRest = activeSessions.length > 0 ? activeSessions.length : 0;
  }

  // 2. Fetch recent wellness (from the most recent logged session, capped to 3 days ago)
  let wellnessScore = 80; // default healthy baseline
  const mostRecentSession = sortedSessions[0];
  if (mostRecentSession) {
    wellnessScore = calculateWellnessScore(mostRecentSession);
  }

  // 3. Define date ranges for Acute (last 7 days window) and Chronic (last 28 days window)
  const acuteMs = 7 * 24 * 60 * 60 * 1000;
  const chronicMs = 28 * 24 * 60 * 60 * 1000;

  let acuteLoadSum = 0;
  let chronicLoadSum = 0;
  let weeklyOversSum = 0;

  activeSessions.forEach(session => {
    const sessionDate = new Date(session.date);
    const diffMs = referenceDate.getTime() - sessionDate.getTime();

    // Skip future sessions
    if (sessionDate > referenceDate) return;

    const sessionLoad = calculateSessionLoad(session);

    // In 7 days acute window
    if (diffMs >= 0 && diffMs < acuteMs) {
      acuteLoadSum += sessionLoad;
      if (session.bowling) {
        weeklyOversSum += session.bowling.oversBowled;
      }
    }

    // In 28 days chronic window
    if (diffMs >= 0 && diffMs < chronicMs) {
      chronicLoadSum += sessionLoad;
    }
  });

  // Sports Science standard: ACWR = Acute Workload (sum of last 7 days) / Chronic Workload Average (sum of last 28 days / 4)
  // Let's protect against division by zero and underprepared states
  const weeklyChronicAverage = chronicLoadSum / 4 || 100; // default baseline to prevent Infinity
  const acwr = Number((acuteLoadSum / weeklyChronicAverage).toFixed(2));

  // Determine fatigue state & action items
  let status: WorkloadMetrics['status'] = 'Optimal';
  let statusExplanation = '';

  if (acwr <= 0.4) {
    status = 'Underprepared';
    statusExplanation = 'Workload is extremely low. High risk of injury if introduced to heavy play. Gradually increase conditioning intensity.';
  } else if (acwr > 0.4 && acwr < 0.8) {
    status = 'Underprepared';
    statusExplanation = 'Training volume is below conditioning baseline. Needs structured progression to reach peak match fitness.';
  } else if (acwr >= 0.8 && acwr <= 1.3) {
    if (wellnessScore < 50) {
      status = 'Optimal'; // Still workload-optimal, but tired
      statusExplanation = 'Perfect load sweet-spot! However, general muscle soreness or poor sleep is depressing recovery. Focus on physical therapy and rest.';
    } else if (wellnessScore >= 80) {
      status = 'Fresh';
      statusExplanation = 'Excellent workload-to-recovery balance. Player is fully conditioned, well-rested, and ready for high-intensity match play.';
    } else {
      status = 'Optimal';
      statusExplanation = 'Conditioning sweet spot (0.8 - 1.3 ACWR). Excellent progression path, maintaining maximum capacity with controlled injury risk.';
    }
  } else if (acwr > 1.3 && acwr <= 1.5) {
    status = 'Overreaching';
    statusExplanation = 'Entering warning zone. Workload is increasing rapidly. Recommend capping delivery counts and shortening training run-ups.';
  } else {
    // acwr > 1.5
    status = 'Danger';
    statusExplanation = 'CRITICAL: ACWR exceeds 1.5. Bowling shoulder/back injury risk is highly elevated. Immediate workload reduction and active recovery mandatory.';
  }

  return {
    acuteLoad: acuteLoadSum,
    chronicLoad: chronicLoadSum,
    acwr,
    wellnessScore,
    weeklyOvers: Number(weeklyOversSum.toFixed(1)),
    daysSinceLastRest,
    status,
    statusExplanation
  };
}

/**
 * Returns dynamic dates relative to a reference date
 */
function getOffsetDateString(referenceDateStr: string, offsetDays: number): string {
  const d = new Date(referenceDateStr);
  d.setDate(d.getDate() - offsetDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates 30 days of realistic training/match sequence for cricketers
 */
export function generateHistoricData(referenceDateStr: string = '2026-06-02'): Player[] {
  const players: Player[] = [
    {
      id: 'jasprit-bumrah',
      name: 'Jasprit Bumrah',
      age: 32,
      role: PlayerRole.FAST_BOWLER,
      sessions: []
    },
    {
      id: 'ravindra-jadeja',
      name: 'Ravindra Jadeja',
      age: 37,
      role: PlayerRole.ALL_ROUNDER,
      sessions: []
    },
    {
      id: 'virat-kohli',
      name: 'Virat Kohli',
      age: 37,
      role: PlayerRole.BATSMAN,
      sessions: []
    },
    {
      id: 'rishabh-pant',
      name: 'Rishabh Pant',
      age: 28,
      role: PlayerRole.WICKET_KEEPER,
      sessions: []
    }
  ];

  // Bumrah (Fast Bowler - High bowling loads, needs rigorous scheduled rests, ACWR sweet spot but recently spike-tested)
  const bumrahSessions: WorkloadSession[] = [];
  // Populate last 30 days
  for (let i = 29; i >= 0; i--) {
    const curDate = getOffsetDateString(referenceDateStr, i);
    const dayOfWeek = (30 - i) % 7; // 0 to 6

    if (dayOfWeek === 1 || dayOfWeek === 5) {
      // Resting days
      bumrahSessions.push({
        id: `jb-s-${i}`,
        date: curDate,
        type: SessionType.REST_DAY,
        durationMins: 0,
        rpe: 1,
        wellness: {
          sleepHours: 8.5 + (Math.sin(i) * 0.5),
          muscleSoreness: Math.max(1, Math.round(3 - (Math.sin(i) * 1.5))),
          energyLevel: 8,
          stressLevel: 2
        },
        notes: "Scheduled physiotherapeutic ice-bath recovery and light flexibility drills."
      });
    } else if (dayOfWeek === 3) {
      // Big Match Day
      const isExtremeMatch = i < 6; // Heavy load in the last week
      bumrahSessions.push({
        id: `jb-s-${i}`,
        date: curDate,
        type: SessionType.MATCH,
        durationMins: 240,
        rpe: isExtremeMatch ? 9 : 8,
        bowling: {
          oversBowled: isExtremeMatch ? 10 : 8, // Intense Fast Bowling
          ballsBowled: isExtremeMatch ? 60 : 48,
          effortLevel: isExtremeMatch ? IntensityLevel.EXTREME : IntensityLevel.HIGH
        },
        match: {
          format: 'ODI',
          fieldingDurationMins: 240
        },
        wellness: {
          sleepHours: isExtremeMatch ? 6.5 : 7.5,
          muscleSoreness: isExtremeMatch ? 8 : 5, // elevated soreness after match
          energyLevel: isExtremeMatch ? 5 : 7,
          stressLevel: isExtremeMatch ? 6 : 4
        },
        notes: isExtremeMatch ? "Exhausting full ODI spell. Spell includes match-deciding death overs." : "Standard ODI Match spell, bowling feels smooth."
      });
    } else {
      // Training Day
      bumrahSessions.push({
        id: `jb-s-${i}`,
        date: curDate,
        type: SessionType.TRAINING,
        durationMins: 90,
        rpe: 6,
        bowling: {
          oversBowled: 4,
          ballsBowled: 24,
          effortLevel: IntensityLevel.MEDIUM
        },
        wellness: {
          sleepHours: 8,
          muscleSoreness: 3,
          energyLevel: 7,
          stressLevel: 3
        },
        notes: "Run-up monitoring and target-stump bowling drills."
      });
    }
  }

  // Jadeja (All-Rounder - constant workload on batting & bowling, rarely gets total rest but maintains high body efficiency)
  const jadejaSessions: WorkloadSession[] = [];
  for (let i = 29; i >= 0; i--) {
    const curDate = getOffsetDateString(referenceDateStr, i);
    const dayOfWeek = (30 - i) % 7;

    if (dayOfWeek === 0) {
      jadejaSessions.push({
        id: `rj-s-${i}`,
        date: curDate,
        type: SessionType.REST_DAY,
        durationMins: 0,
        rpe: 1,
        wellness: {
          sleepHours: 8.0,
          muscleSoreness: 2,
          energyLevel: 9,
          stressLevel: 1
        },
        notes: "Full body rest and massage."
      });
    } else if (dayOfWeek === 3 || dayOfWeek === 6) {
      // Matches twice a week (T20 League schedule - recently heavy load)
      const isRecent = i < 5;
      jadejaSessions.push({
        id: `rj-s-${i}`,
        date: curDate,
        type: SessionType.MATCH,
        durationMins: 180,
        rpe: isRecent ? 8 : 7,
        bowling: {
          oversBowled: 4, // Spin Bowlers bowl 4 overs in T20
          ballsBowled: 24,
          effortLevel: IntensityLevel.MEDIUM
        },
        match: {
          format: 'T20',
          oversFaced: 3.2,
          runsScored: 28,
          fieldingDurationMins: 90
        },
        wellness: {
          sleepHours: 7,
          muscleSoreness: isRecent ? 6 : 4,
          energyLevel: 7,
          stressLevel: 3
        },
        notes: "Excellent T20 play, active in deep fielding and middle-order finishing."
      });
    } else {
      jadejaSessions.push({
        id: `rj-s-${i}`,
        date: curDate,
        type: SessionType.TRAINING,
        durationMins: 100,
        rpe: 5,
        bowling: {
          oversBowled: 3,
          ballsBowled: 18,
          effortLevel: IntensityLevel.LOW
        },
        wellness: {
          sleepHours: 7.5,
          muscleSoreness: 3,
          energyLevel: 8,
          stressLevel: 2
        },
        notes: "Spin control practice and extended throwing/fielding drills."
      });
    }
  }

  // Kohli (Batsman - extreme athletic cardiovascular training load, but no bowling load)
  const kohliSessions: WorkloadSession[] = [];
  for (let i = 29; i >= 0; i--) {
    const curDate = getOffsetDateString(referenceDateStr, i);
    const dayOfWeek = (30 - i) % 7;

    if (dayOfWeek === 1) {
      kohliSessions.push({
        id: `vk-s-${i}`,
        date: curDate,
        type: SessionType.REST_DAY,
        durationMins: 0,
        rpe: 1,
        wellness: {
          sleepHours: 9.0,
          muscleSoreness: 1,
          energyLevel: 9,
          stressLevel: 1
        },
        notes: "Active mobility, hyperbaric oxygen therapy session."
      });
    } else if (dayOfWeek === 3 || dayOfWeek === 6) {
      kohliSessions.push({
        id: `vk-s-${i}`,
        date: curDate,
        type: SessionType.MATCH,
        durationMins: 200,
        rpe: 7,
        match: {
          format: 'T20',
          oversFaced: 12.0,
          runsScored: 75,
          fieldingDurationMins: 90
        },
        wellness: {
          sleepHours: 8,
          muscleSoreness: 3,
          energyLevel: 8,
          stressLevel: 2
        },
        notes: "Full-duration batting masterclass. High cardiovascular running load (shuttle run between stumps)."
      });
    } else {
      kohliSessions.push({
        id: `vk-s-${i}`,
        date: curDate,
        type: SessionType.TRAINING,
        durationMins: 120,
        rpe: 7,
        wellness: {
          sleepHours: 8,
          muscleSoreness: 4,
          energyLevel: 8,
          stressLevel: 3
        },
        notes: "Heavy fitness conditioning: high-intensity interval training (HIIT) and net practice facing fast bowling."
      });
    }
  }

  // Rishabh Pant (Wicket-Keeper - extremely sore squatting knees, recent severe matches have overloaded his knees, high ACWR)
  const pantSessions: WorkloadSession[] = [];
  for (let i = 29; i >= 0; i--) {
    const curDate = getOffsetDateString(referenceDateStr, i);
    const dayOfWeek = (30 - i) % 7;

    if (dayOfWeek === 2) {
      pantSessions.push({
        id: `rp-s-${i}`,
        date: curDate,
        type: SessionType.REST_DAY,
        durationMins: 0,
        rpe: 1,
        wellness: {
          sleepHours: 8.5,
          muscleSoreness: 3,
          energyLevel: 8,
          stressLevel: 2
        },
        notes: "Physio dry-needling for leg recovery."
      });
    } else if (dayOfWeek === 0 || dayOfWeek === 4) {
      // Extensive test cricket/first class match scenario
      const isSevereSore = i < 8; // Recently extreme fatigue
      pantSessions.push({
        id: `rp-s-${i}`,
        date: curDate,
        type: SessionType.MATCH,
        durationMins: 360,
        rpe: isSevereSore ? 9 : 8,
        match: {
          format: 'First Class',
          fieldingDurationMins: 360, // long time crouched behind the stumps!
          runsScored: 42
        },
        wellness: {
          sleepHours: isSevereSore ? 6.0 : 7.5,
          muscleSoreness: isSevereSore ? 9 : 6, // high knee and back soreness
          energyLevel: isSevereSore ? 4 : 7,
          stressLevel: isSevereSore ? 5 : 3
        },
        notes: "Kept wickets for 90 overs straight. Severe hamstring and back fatigue from crouching."
      });
    } else {
      pantSessions.push({
        id: `rp-s-${i}`,
        date: curDate,
        type: SessionType.TRAINING,
        durationMins: 90,
        rpe: 6,
        wellness: {
          sleepHours: 8,
          muscleSoreness: 4,
          energyLevel: 7,
          stressLevel: 2
        },
        notes: "Catching drills with specialized keeping coach. Flexibility routine."
      });
    }
  }

  players[0].sessions = bumrahSessions;
  players[1].sessions = jadejaSessions;
  players[2].sessions = kohliSessions;
  players[3].sessions = pantSessions;

  return players;
}
