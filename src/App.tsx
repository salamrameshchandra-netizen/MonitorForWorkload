/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Plus, 
  Trash2, 
  Award, 
  Clock, 
  Calendar, 
  Heart, 
  TrendingUp, 
  ShieldAlert, 
  ClipboardList, 
  ChevronRight, 
  LogOut, 
  CheckCircle, 
  Flame, 
  Moon, 
  Info, 
  Users, 
  AlertTriangle,
  UserCheck,
  Save
} from 'lucide-react';
import { Player, PlayerRole, SessionType, IntensityLevel, WorkloadSession, WorkloadMetrics } from './types';
import { generateHistoricData, calculatePlayerMetrics, calculateSessionLoad, calculateWellnessScore } from './utils';
import { WorkloadChart } from './components/WorkloadChart';
import { AcwrSlider } from './components/AcwrSlider';

export default function App() {
  const REFERENCE_DATE = '2026-06-02';

  // 1. Core State
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('jasprit-bumrah');
  const [viewMode, setViewMode] = useState<'individual' | 'squad'>('individual');
  const [isAddingPlayer, setIsAddingPlayer] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'sessions' | 'logs'>('overview');
  const [showUserGuide, setShowUserGuide] = useState<boolean>(false);

  // States for in-app safe deletion confirmations
  const [playerToDeleteId, setPlayerToDeleteId] = useState<string | null>(null);
  const [sessionToDeleteId, setSessionToDeleteId] = useState<string | null>(null);

  // Non-blocking toast state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showNotification = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // 2. Forms State
  // Player Creation
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerAge, setNewPlayerAge] = useState<number>(24);
  const [newPlayerRole, setNewPlayerRole] = useState<PlayerRole>(PlayerRole.FAST_BOWLER);

  // Session Logger
  const [sessionType, setSessionType] = useState<SessionType>(SessionType.TRAINING);
  const [sessionDate, setSessionDate] = useState<string>(REFERENCE_DATE);
  const [sessionDuration, setSessionDuration] = useState<number>(90);
  const [sessionRpe, setSessionRpe] = useState<number>(6);
  const [sessionNotes, setSessionNotes] = useState('');

  // Bowling details
  const [includeBowling, setIncludeBowling] = useState<boolean>(true);
  const [bowlingOvers, setBowlingOvers] = useState<number>(10);
  const [bowlingEffort, setBowlingEffort] = useState<IntensityLevel>(IntensityLevel.MEDIUM);

  // Match details
  const [matchFormat, setMatchFormat] = useState<'Test' | 'ODI' | 'T20' | 'First Class'>('ODI');
  const [matchRuns, setMatchRuns] = useState<number>(0);
  const [matchOversFaced, setMatchOversFaced] = useState<number>(0);

  // Wellness ratings
  const [wellSleep, setWellSleep] = useState<number>(8);
  const [wellSoreness, setWellSoreness] = useState<number>(3);
  const [wellEnergy, setWellEnergy] = useState<number>(8);
  const [wellStress, setWellStress] = useState<number>(2);

  // 3. Load & Initialize Players LocalStorage
  useEffect(() => {
    const savedData = localStorage.getItem('cricket_players_workloads');
    if (savedData) {
      try {
        setPlayers(JSON.parse(savedData));
      } catch (err) {
        console.error("Failed loading local storage logs", err);
        const defaults = generateHistoricData(REFERENCE_DATE);
        setPlayers(defaults);
        localStorage.setItem('cricket_players_workloads', JSON.stringify(defaults));
      }
    } else {
      const defaults = generateHistoricData(REFERENCE_DATE);
      setPlayers(defaults);
      localStorage.setItem('cricket_players_workloads', JSON.stringify(defaults));
    }
  }, []);

  // Save changes
  const savePlayersState = (updatedPlayers: Player[]) => {
    setPlayers(updatedPlayers);
    localStorage.setItem('cricket_players_workloads', JSON.stringify(updatedPlayers));
  };

  // 4. Selections & Metrics
  const activePlayer = players.find(p => p.id === selectedPlayerId) || players[0];
  const activeMetrics = activePlayer ? calculatePlayerMetrics(activePlayer, REFERENCE_DATE) : null;

  // Auto handle form display elements on active player shifts
  useEffect(() => {
    if (activePlayer) {
      const isBowlerOrAllRounder = 
        activePlayer.role === PlayerRole.FAST_BOWLER || 
        activePlayer.role === PlayerRole.SPIN_BOWLER || 
        activePlayer.role === PlayerRole.ALL_ROUNDER;
      setIncludeBowling(isBowlerOrAllRounder);
    }
  }, [selectedPlayerId, activePlayer]);

  // 5. Handlers
  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;

    const newId = newPlayerName.toLowerCase().replace(/\s+/g, '-');
    const existing = players.find(p => p.id === newId);
    if (existing) {
      showNotification("A player with this name already exists in the squad.", "error");
      return;
    }

    const createdPlayer: Player = {
      id: newId,
      name: newPlayerName,
      age: newPlayerAge,
      role: newPlayerRole,
      sessions: [
        {
          id: `initial-s-new-${newId}`,
          date: REFERENCE_DATE,
          type: SessionType.TRAINING,
          durationMins: 60,
          rpe: 5,
          wellness: {
            sleepHours: 8,
            muscleSoreness: 2,
            energyLevel: 8,
            stressLevel: 2
          },
          notes: "Inaugural profile setup session."
        }
      ]
    };

    const newTeamList = [...players, createdPlayer];
    savePlayersState(newTeamList);
    setSelectedPlayerId(createdPlayer.id);
    setIsAddingPlayer(false);
    // Reset inputs
    setNewPlayerName('');
    setNewPlayerAge(24);
    setNewPlayerRole(PlayerRole.FAST_BOWLER);
    showNotification(`Registered ${createdPlayer.name} into the squad.`, "success");
  };

  const deletePlayer = (playerId: string) => {
    if (players.length <= 1) {
      showNotification("You must maintain at least one cricketer in the roster.", "error");
      return;
    }
    setPlayerToDeleteId(playerId);
  };

  const handleConfirmDeletePlayer = () => {
    if (!playerToDeleteId) return;
    const foundPlayer = players.find(p => p.id === playerToDeleteId);
    const targetName = foundPlayer ? foundPlayer.name : "this cricketer";
    
    const filtered = players.filter(p => p.id !== playerToDeleteId);
    savePlayersState(filtered);
    if (selectedPlayerId === playerToDeleteId) {
      setSelectedPlayerId(filtered[0]?.id || '');
    }
    showNotification(`Removed ${targetName} from the roster.`, "success");
    setPlayerToDeleteId(null);
  };

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlayer) return;

    // Build the payload
    const newSession: WorkloadSession = {
      id: `s-custom-${Date.now()}`,
      date: sessionDate,
      type: sessionType,
      durationMins: sessionType === SessionType.REST_DAY ? 0 : Number(sessionDuration),
      rpe: sessionType === SessionType.REST_DAY ? 1 : Number(sessionRpe),
      notes: sessionNotes.trim() || `${sessionType} session.`,
      wellness: {
        sleepHours: Number(wellSleep),
        muscleSoreness: Number(wellSoreness),
        energyLevel: Number(wellEnergy),
        stressLevel: Number(wellStress)
      }
    };

    // Roll bowling details if relevant
    if (sessionType !== SessionType.REST_DAY && includeBowling) {
      newSession.bowling = {
        oversBowled: Number(bowlingOvers),
        ballsBowled: Number(bowlingOvers * 6),
        effortLevel: bowlingEffort
      };
    }

    // Roll match details if relevant
    if (sessionType === SessionType.MATCH) {
      newSession.match = {
        format: matchFormat,
        oversFaced: Number(matchOversFaced),
        runsScored: Number(matchRuns),
        fieldingDurationMins: Number(sessionDuration)
      };
    }

    // Insert session, sorting sessions on save
    const updatedSessions = [...activePlayer.sessions, newSession].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    const updatedPlayers = players.map(p => {
      if (p.id === activePlayer.id) {
        return {
          ...p,
          sessions: updatedSessions
        };
      }
      return p;
    });

    savePlayersState(updatedPlayers);
    // Reset form states
    setSessionDuration(90);
    setSessionRpe(6);
    setSessionNotes('');
    setMatchRuns(0);
    setMatchOversFaced(0);
    showNotification(`Successfully logged ${sessionType} session! Metrics updated.`, "success");
  };

  const deleteSession = (sessionId: string) => {
    if (!activePlayer) return;
    setSessionToDeleteId(sessionId);
  };

  const handleConfirmDeleteSession = () => {
    if (!sessionToDeleteId || !activePlayer) return;
    const filteredSessions = activePlayer.sessions.filter(s => s.id !== sessionToDeleteId);
    const updatedPlayers = players.map(p => {
      if (p.id === activePlayer.id) {
        return { ...p, sessions: filteredSessions };
      }
      return p;
    });
    savePlayersState(updatedPlayers);
    showNotification("Session log erased.", "success");
    setSessionToDeleteId(null);
  };

  const exportPlayerReportPDF = () => {
    if (!activePlayer || !activeMetrics) return;

    // Generate the last 14 dates leading to REFERENCE_DATE in chronological order
    const dates: string[] = [];
    const refDate = new Date(REFERENCE_DATE);

    for (let i = 13; i >= 0; i--) {
      const d = new Date(refDate);
      d.setDate(refDate.getDate() - i);
      dates.push(d.toISOString().slice(0, 10));
    }

    // Calculate workloads for each of these 14 days
    const dailyLoads = dates.map(dateStr => {
      const session = activePlayer.sessions.find(s => s.date === dateStr);
      const load = session ? calculateSessionLoad(session) : 0;
      const type = session ? session.type : 'None';
      
      const dObj = new Date(dateStr);
      const label = dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
      
      return {
        dateStr,
        label,
        load,
        type
      };
    });

    // Calculate running 7-day Acute loads for each of the 14 days
    const trendPoints = dailyLoads.map((day, idx) => {
      let acuteWindowSum = 0;
      const currentMs = new Date(day.dateStr).getTime();
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

      activePlayer.sessions.forEach(s => {
        const sDate = new Date(s.date);
        const diff = currentMs - sDate.getTime();
        if (diff >= 0 && diff < sevenDaysMs) {
          acuteWindowSum += calculateSessionLoad(s);
        }
      });

      return {
        ...day,
        acuteLoad: acuteWindowSum
      };
    });

    // SVG parameters for neat fit
    const svgWidth = 640;
    const svgHeight = 220;
    const paddingLeft = 55;
    const paddingRight = 55;
    const paddingTop = 30;
    const paddingBottom = 40;

    const chartWidth = svgWidth - paddingLeft - paddingRight;
    const chartHeight = svgHeight - paddingTop - paddingBottom;

    // Find max load for scale
    const maxDailyLoad = Math.max(...trendPoints.map(d => d.load), 500);
    const maxAcuteLoad = Math.max(...trendPoints.map(d => d.acuteLoad), 2000);

    // Helper coordinate getters
    const getXCoord = (index: number) => {
      return paddingLeft + (index / (trendPoints.length - 1)) * chartWidth;
    };

    const getYDailyCoord = (load: number) => {
      return paddingTop + chartHeight - (load / maxDailyLoad) * chartHeight;
    };

    const getYAcuteCoord = (acuteLoad: number) => {
      return paddingTop + chartHeight - (acuteLoad / maxAcuteLoad) * chartHeight;
    };

    // Compile trend lines to path
    const linePathStr = trendPoints.reduce((path, p, i) => {
      const x = getXCoord(i);
      const y = getYAcuteCoord(p.acuteLoad);
      return i === 0 ? `M ${x} ${y}` : `${path} L ${x} ${y}`;
    }, '');

    const areaPathStr = trendPoints.reduce((path, p, i) => {
      const x = getXCoord(i);
      const y = getYAcuteCoord(p.acuteLoad);
      if (i === 0) {
        return `M ${x} ${paddingTop + chartHeight} L ${x} ${y}`;
      }
      if (i === trendPoints.length - 1) {
        return `${path} L ${x} ${y} L ${x} ${paddingTop + chartHeight} Z`;
      }
      return `${path} L ${x} ${y}`;
    }, '');

    // Grid lines HTML (Daily/Acute axis markers)
    const gridLinesHtml = [0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
      const y = paddingTop + chartHeight * ratio;
      const valDaily = Math.round(maxDailyLoad * (1 - ratio));
      const valAcute = Math.round(maxAcuteLoad * (1 - ratio));
      return `
        <line x1="${paddingLeft}" y1="${y}" x2="${svgWidth - paddingRight}" y2="${y}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4 4" opacity="0.6" />
        <text x="${paddingLeft - 8}" y="${y + 4}" text-anchor="end" fill="#64748b" style="font-family: monospace; font-size: 8px;">${valDaily}</text>
        <text x="${svgWidth - paddingRight + 8}" y="${y + 4}" text-anchor="start" fill="#059669" style="font-family: monospace; font-size: 8px;">${valAcute}</text>
      `;
    }).join('');

    // Bars HTML with specific color coders matching primary theme
    const barsHtml = trendPoints.map((p, idx) => {
      const x = getXCoord(idx);
      const barWidth = 14;
      const y = getYDailyCoord(p.load);
      const barHeight = Math.max(0, paddingTop + chartHeight - y);
      
      let barColor = "#cbd5e1"; // grey
      if (p.type === 'Match') barColor = "#3b82f6"; // blue
      else if (p.type === 'Rest Day') barColor = "#10b981"; // green

      return `
        <rect x="${x - barWidth / 2}" y="${y}" width="${barWidth}" height="${barHeight}" rx="2" fill="${barColor}" />
      `;
    }).join('');

    // Dots HTML
    const dotsHtml = trendPoints.map((p, idx) => {
      const x = getXCoord(idx);
      const y = getYAcuteCoord(p.acuteLoad);
      return `<circle cx="${x}" cy="${y}" r="3.5" fill="#059669" stroke="#ffffff" stroke-width="1.5" />`;
    }).join('');

    // X-axis text HTML
    const xAxisHtml = trendPoints.map((p, idx) => {
      const x = getXCoord(idx);
      return `<text x="${x}" y="${paddingTop + chartHeight + 16}" text-anchor="middle" fill="#64748b" style="font-family: monospace; font-size: 8px;">${p.label}</text>`;
    }).join('');

    const chartSvgHtml = `
      <svg viewBox="0 0 ${svgWidth} ${svgHeight}" style="width: 100%; max-width: 640px; height: auto; display: block; margin: 0 auto; outline: none;">
        <defs>
          <linearGradient id="pdf-grad-acute" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#059669" stop-opacity="0.25" stop-opacity="0.25" />
            <stop offset="100%" stop-color="#10b981" stop-opacity="0" />
          </linearGradient>
        </defs>
        ${gridLinesHtml}
        ${barsHtml}
        <path d="${areaPathStr}" fill="url(#pdf-grad-acute)" />
        <path d="${linePathStr}" fill="none" stroke="#059669" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        ${dotsHtml}
        ${xAxisHtml}
      </svg>
    `;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showNotification("Please allow pop-up windows to download/export the conditioning PDF.", "error");
      return;
    }

    const sessionsHtml = activePlayer.sessions.map((s, index) => {
      const sessionLoad = calculateSessionLoad(s);
      return `
        <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
          <td style="padding: 10px; font-family: monospace; white-space: nowrap;">${s.date}</td>
          <td style="padding: 10px; font-weight: 600;">${s.type}</td>
          <td style="padding: 10px;">${s.type === 'Rest Day' ? '—' : s.durationMins + ' mins'}</td>
          <td style="padding: 10px; font-family: monospace;">${s.type === 'Rest Day' ? '—' : s.rpe + ' / 10'}</td>
          <td style="padding: 10px; font-size: 10px; max-width: 200px; color: #475569;">
            ${s.bowling ? `Spells: ${s.bowling.oversBowled} ov (${s.bowling.ballsBowled} balls)` : '—'}
          </td>
          <td style="padding: 10px; font-size: 10px; color: #475569;">
            ${s.match ? `Runs: ${s.match.runsScored || 0} (${s.match.format})` : '—'}
          </td>
          <td style="padding: 10px; font-weight: bold; font-family: monospace; text-align: right;">
            ${sessionLoad} AU
          </td>
        </tr>
      `;
    }).join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Conditioning & Workload Portfolio - ${activePlayer.name}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@700&display=swap');
            body {
              font-family: 'Inter', -apple-system, sans-serif;
              color: #1e293b;
              padding: 40px;
              background: #ffffff;
              line-height: 1.4;
            }
            .header {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 2px solid #D4AF37;
              padding-bottom: 18px;
              margin-bottom: 25px;
            }
            .title {
              font-family: 'Playfair Display', Georgia, serif;
              font-size: 24px;
              font-weight: bold;
              color: #0f172a;
              margin: 0;
            }
            .subtitle {
              font-size: 11px;
              color: #64748b;
              text-transform: uppercase;
              letter-spacing: 0.8px;
              margin-top: 4px;
            }
            .meta-grid {
              display: grid;
              grid-template-cols: repeat(4, 1fr);
              gap: 15px;
              margin-bottom: 25px;
            }
            .meta-card {
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              padding: 12px;
              border-radius: 6px;
            }
            .meta-label {
              font-size: 9px;
              font-weight: bold;
              color: #64748b;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            .meta-value {
              font-size: 16px;
              font-weight: bold;
              color: #0f172a;
              margin-top: 4px;
            }
            .recommendation {
              background: #fffbeb;
              border-left: 4px solid #D4AF37;
              padding: 15px;
              border-radius: 4px;
              margin-bottom: 25px;
            }
            .section-title {
              font-family: 'Playfair Display', Georgia, serif;
              font-size: 15px;
              font-weight: bold;
              color: #0f172a;
              border-bottom: 1px solid #e2e8f0;
              padding-bottom: 6px;
              margin-bottom: 12px;
              margin-top: 30px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 10px;
            }
            th {
              background: #f1f5f9;
              text-align: left;
              padding: 8px 10px;
              font-size: 10px;
              font-weight: bold;
              text-transform: uppercase;
              color: #475569;
              border-bottom: 1px solid #e2e8f0;
            }
            .chart-box {
              border: 1px solid #e2e8f0;
              border-radius: 12px;
              padding: 16px;
              background: #ffffff;
              margin-bottom: 25px;
            }
            .chart-legend {
              display: flex;
              justify-content: center;
              gap: 20px;
              font-size: 10px;
              font-family: monospace;
              color: #64748b;
              margin-top: 8px;
            }
            .legend-item {
              display: flex;
              align-items: center;
              gap: 5px;
            }
            @media print {
              body { padding: 0; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">ATHLETE WORKLOAD PORTFOLI0</h1>
              <div class="subtitle">Cricket High Performance Hub • Medical & Conditioning Audit</div>
            </div>
            <div style="text-align: right;">
              <div style="font-weight: bold; font-size: 15px; color: #0f172a;">${activePlayer.name}</div>
              <div style="font-size: 11px; color: #64748b;">${activePlayer.role} • Age ${activePlayer.age}</div>
            </div>
          </div>

          <div class="meta-grid">
            <div class="meta-card">
              <div class="meta-label">Acute Load (7D)</div>
              <div class="meta-value">${activeMetrics.acuteLoad} AU</div>
            </div>
            <div class="meta-card">
              <div class="meta-label">Chronic Load (28D)</div>
              <div class="meta-value">${Math.round(activeMetrics.chronicLoad)} AU</div>
            </div>
            <div class="meta-card">
              <div class="meta-label">ACWR Index</div>
              <div class="meta-value" style="color: ${activeMetrics.acwr > 1.5 ? '#dc2626' : activeMetrics.acwr >= 0.8 ? '#15803d' : '#2563eb'}">${activeMetrics.acwr}</div>
            </div>
            <div class="meta-card">
              <div class="meta-label">Health Status</div>
              <div class="meta-value">${activeMetrics.status}</div>
            </div>
          </div>

          <div class="recommendation">
            <div style="font-weight: bold; font-size: 10px; text-transform: uppercase; color: #854d0e; margin-bottom: 4px;">Diagnostic & conditioning Recommendation</div>
            <div style="font-size: 12px; color: #451a03; line-height: 1.5;">${activeMetrics.statusExplanation}</div>
          </div>

          <div class="section-title">Workload Trend & Cumulative Progression</div>
          <div class="chart-box">
            ${chartSvgHtml}
            <div class="chart-legend">
              <div class="legend-item"><span style="width: 8px; height: 8px; background: #cbd5e1; display: inline-block; border-radius: 1px;"></span> Training Session</div>
              <div class="legend-item"><span style="width: 8px; height: 8px; background: #3b82f6; display: inline-block; border-radius: 1px;"></span> Match Day</div>
              <div class="legend-item"><span style="width: 8px; height: 8px; background: #10b981; display: inline-block; border-radius: 1px;"></span> Active Recovery / Rest Info</div>
              <div class="legend-item"><span style="width: 12px; height: 2px; background: #059669; display: inline-block;"></span> 7-Day Accumulation Trendline</div>
            </div>
          </div>

          <div class="section-title">Physical Recovery Scores</div>
          <div class="meta-grid">
            <div class="meta-card">
              <div class="meta-label">Wellness Index</div>
              <div class="meta-value">${activeMetrics.wellnessScore}%</div>
            </div>
            <div class="meta-card">
              <div class="meta-label">Days Since Rest</div>
              <div class="meta-value">${activeMetrics.daysSinceLastRest} days</div>
            </div>
            <div class="meta-card">
              <div class="meta-label">Overs Bowled (7D)</div>
              <div class="meta-value">${activeMetrics.weeklyOvers} overs</div>
            </div>
            <div class="meta-card">
              <div class="meta-label">Total Logs Count</div>
              <div class="meta-value">${activePlayer.sessions.length} records</div>
            </div>
          </div>

          <div class="section-title">Workout & Session Records Registry</div>
          <table>
            <thead>
              <tr>
                <th style="padding: 10px;">Date</th>
                <th style="padding: 10px;">Activity Type</th>
                <th style="padding: 10px;">Duration</th>
                <th style="padding: 10px;">RPE (1-10)</th>
                <th style="padding: 10px;">Bowling Spells</th>
                <th style="padding: 10px;">Match Cards</th>
                <th style="padding: 10px; text-align: right;">Load (AU)</th>
              </tr>
            </thead>
            <tbody>
              ${sessionsHtml}
            </tbody>
          </table>

          <div style="margin-top: 40px; font-size: 9px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 10px;">
            Report compiled automatically on ${REFERENCE_DATE}. Valid only for performance coaching and conditioning audit.
          </div>

          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 500);
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Helper styles for roles and safety margins
  const getRoleBadgeClass = (role: PlayerRole) => {
    switch (role) {
      case PlayerRole.FAST_BOWLER:
        return 'bg-red-950/40 text-red-400 border-red-900/30';
      case PlayerRole.SPIN_BOWLER:
        return 'bg-violet-950/40 text-violet-400 border-violet-900/30';
      case PlayerRole.ALL_ROUNDER:
        return 'bg-amber-950/40 text-amber-400 border-amber-900/30';
      case PlayerRole.BATSMAN:
        return 'bg-emerald-950/40 text-emerald-400 border-emerald-900/30';
      case PlayerRole.WICKET_KEEPER:
        return 'bg-blue-950/40 text-blue-400 border-blue-900/30';
      default:
        return 'bg-slate-900/60 text-slate-300 border-slate-800/50';
    }
  };

  const getStatusColor = (status: WorkloadMetrics['status']) => {
    switch (status) {
      case 'Fresh':
        return {
          badge: 'bg-teal-950/60 text-teal-400 border-teal-900/40',
          dot: 'bg-teal-500',
          bg: 'bg-teal-600',
          text: 'text-teal-400'
        };
      case 'Optimal':
        return {
          badge: 'bg-emerald-950/60 text-emerald-400 border-emerald-900/40',
          dot: 'bg-emerald-500',
          bg: 'bg-emerald-500',
          text: 'text-emerald-400'
        };
      case 'Overreaching':
        return {
          badge: 'bg-amber-950/60 text-amber-400 border-amber-900/40',
          dot: 'bg-amber-500',
          bg: 'bg-amber-500',
          text: 'text-amber-400'
        };
      case 'Danger':
        return {
          badge: 'bg-rose-950/80 text-rose-400 border-rose-900/60 animate-pulse',
          dot: 'bg-rose-500 animate-ping',
          bg: 'bg-rose-600',
          text: 'text-rose-400 font-bold'
        };
      case 'Underprepared':
        return {
          badge: 'bg-sky-950/60 text-sky-400 border-sky-900/40',
          dot: 'bg-sky-500',
          bg: 'bg-sky-500',
          text: 'text-sky-400'
        };
    }
  };

  if (players.length === 0 || !activePlayer) {
    return (
      <div className="min-h-screen bg-[#07080a] flex flex-col items-center justify-center text-slate-300 font-sans gap-4" id="applet-loading">
        <Activity className="w-10 h-10 text-[#D4AF37] animate-pulse" />
        <p className="text-xs font-mono tracking-widest text-[#D4AF37] uppercase">Loading Athlete Intelligence Engine...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07080a] flex flex-col antialiased text-slate-300 font-sans" id="applet-viewport">
      {/* 1. Header Bar */}
      <header className="bg-[#0f1115] border-b border-[#212631] sticky top-0 z-40 shadow-xl" id="global-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1a1cf0/0] to-black flex items-center justify-center text-[#D4AF37] font-black shadow-lg border border-[#D4AF37]/20">
              <Activity className="w-5 h-5 text-[#D4AF37] stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-xl font-serif font-bold tracking-wide text-white">
                CRICKET WORKLOAD <span className="text-[#D4AF37] italic font-medium font-serif">MONITOR</span>
              </h1>
              <p className="text-xs text-slate-400 font-medium tracking-wide">
                Sports Science Performance Deck • Acute-to-Chronic Load Ratio (ACWR) Analysis
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => { setViewMode('individual'); }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold font-display shadow-sm border transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'individual' 
                  ? 'bg-gradient-to-b from-[#1c1f26] to-[#0f1115] text-[#D4AF37] border-[#D4AF37]/60 shadow-[#D4AF37]/5' 
                  : 'bg-[#13151a] text-slate-400 border-[#212631] hover:text-white hover:border-slate-600'
              }`}
              id="btn-nav-individual"
            >
              <Award className="w-3.5 h-3.5" />
              Athlete Radar
            </button>
            <button
              onClick={() => { setViewMode('squad'); }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold font-display shadow-sm border transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'squad' 
                  ? 'bg-gradient-to-b from-[#1c1f26] to-[#0f1115] text-[#D4AF37] border-[#D4AF37]/60 shadow-[#D4AF37]/5' 
                  : 'bg-[#13151a] text-slate-400 border-[#212631] hover:text-white hover:border-slate-600'
              }`}
              id="btn-nav-squad"
            >
              <Users className="w-3.5 h-3.5" />
              Squad Health Desk
            </button>
            <div className="h-6 w-px bg-[#212631] mx-1"></div>
            <button
              onClick={() => setShowUserGuide(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold font-display shadow-sm border border-[#D4AF37]/45 text-[#D4AF37] bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 transition-all cursor-pointer flex items-center gap-1"
              id="btn-nav-guide"
            >
              <Info className="w-3.5 h-3.5" />
              How to Use
            </button>
            <div className="flex items-center gap-1.5 bg-[#13151a] border border-[#212631]/80 px-2.5 py-1.5 rounded-lg text-xs select-none font-mono font-medium text-slate-400">
              <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>UTC: {REFERENCE_DATE}</span>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full" id="main-content-layout">
        
        {/* VIEW 1: INDIVIDUAL RADAR (DEFAULT) */}
        {viewMode === 'individual' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" id="athlete-radar-grid">
                       {/* LEFT PROFILE ROSTER - COLUMN OF 4 SPACES */}
            <div className="lg:col-span-4 flex flex-col gap-6" id="squad-sidebar">
              <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-5 shadow-xl">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-serif font-bold text-slate-100 text-sm tracking-tight flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#D4AF37]" />
                    Squad Roster
                  </h3>
                  <button
                    onClick={() => setIsAddingPlayer(!isAddingPlayer)}
                    className="p-1.5 px-3 text-xs font-semibold rounded-lg bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/30 hover:bg-[#D4AF37]/20 transition-all cursor-pointer flex items-center gap-1"
                    id="btn-toggle-add-player"
                  >
                    <Plus className="w-3 h-3" />
                    Add Player
                  </button>
                </div>

                {/* Conditional Collapsible Player Form */}
                {isAddingPlayer && (
                  <form onSubmit={handleAddPlayer} className="mb-6 p-4 bg-[#14161d] border border-[#212631]/50 rounded-xl flex flex-col gap-3" id="form-add-player">
                    <p className="text-[11px] font-bold text-[#D4AF37] uppercase tracking-wider mb-1">Cricketer Profile Registry</p>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">Athlete Full Name</label>
                      <input 
                        type="text" 
                        required
                        value={newPlayerName} 
                        onChange={(e) => setNewPlayerName(e.target.value)}
                        placeholder="e.g., Jasprit Bumrah"
                        className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] transition-colors"
                        id="input-player-name"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">Age</label>
                      <input 
                        type="number" 
                        required
                        min="15" max="50"
                        value={newPlayerAge} 
                        onChange={(e) => setNewPlayerAge(Number(e.target.value))}
                        className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] transition-colors"
                        id="input-player-age"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">On-Field Squad Role</label>
                      <select 
                        value={newPlayerRole} 
                        onChange={(e) => setNewPlayerRole(e.target.value as PlayerRole)} 
                        className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] transition-colors font-medium"
                        id="select-player-role"
                      >
                        {Object.values(PlayerRole).map(role => (
                          <option key={role} value={role} className="bg-[#0f1115]">{role}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2 justify-end mt-2">
                      <button 
                        type="button" 
                        onClick={() => setIsAddingPlayer(false)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer transition-colors"
                        id="btn-cancel-player"
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit" 
                        className="px-3.5 py-1.5 text-xs font-semibold bg-[#D4AF37] text-slate-950 hover:bg-[#eec54e] rounded-lg cursor-pointer flex items-center gap-1 transition-colors"
                        id="btn-submit-player"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Enroll Cricketer
                      </button>
                    </div>
                  </form>
                )}

                {/* Player list cards stream */}
                <div className="flex flex-col gap-2.5 max-h-[500px] overflow-y-auto pr-1" id="squad-list-container">
                  {players.map(player => {
                    const metrics = calculatePlayerMetrics(player, REFERENCE_DATE);
                    const isSelected = player.id === selectedPlayerId;
                    const statusTheme = getStatusColor(metrics.status);

                    return (
                      <div
                        key={player.id}
                        onClick={() => setSelectedPlayerId(player.id)}
                        className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 group relative ${
                          isSelected 
                            ? 'bg-gradient-to-r from-[#171a22] to-[#111318] text-white border-[#D4AF37] shadow-[0_0_15px_rgba(212,175,55,0.06)]' 
                            : 'bg-[#121419]/90 text-slate-300 border-[#212631]/50 hover:border-slate-700 hover:bg-[#14171d]'
                        }`}
                        id={`player-row-${player.id}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-serif font-bold border shrink-0 ${
                            isSelected ? 'bg-[#D4AF37]/10 text-[#D4AF37] border-[#D4AF37]/45' : 'bg-[#1a1e26] text-slate-400 border-slate-800'
                          }`}>
                            {player.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className={`font-serif font-bold text-xs truncate leading-normal ${
                                isSelected ? 'text-[#D4AF37]' : 'text-slate-100'
                              }`}>
                                {player.name}
                              </h4>
                              {metrics.daysSinceLastRest > 7 && (
                                <span className="bg-rose-950/80 border border-rose-800 text-rose-400 text-[8px] px-1.5 py-0.5 rounded-full font-mono flex items-center gap-0.5 shrink-0 animate-pulse" title={`No rest for ${metrics.daysSinceLastRest} consecutive days`}>
                                  <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                                  Needs Rest
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] truncate text-slate-400 mt-0.5">
                              {player.role}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="flex flex-col items-end gap-1">
                            <span className={`text-[10px] py-0.5 px-2 rounded-full font-semibold border ${
                              isSelected ? 'bg-black/20 border-[#D4AF37]/30 text-[#D4AF37]' : statusTheme.badge
                            }`}>
                              {metrics.status}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              ACWR: <strong className={`font-bold ${isSelected ? 'text-[#D4AF37]' : 'text-white'}`}>{metrics.acwr}</strong>
                            </span>
                          </div>

                          {/* Redesigned safe inline click actions and stop propagation helper */}
                          <button
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              deletePlayer(player.id); 
                            }}
                            className="p-1.5 rounded-lg bg-[#1a1c24] hover:bg-rose-950/50 border border-slate-800 hover:border-rose-900/60 text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
                            title="Remove athlete from roster"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Injury risk guidelines */}
              <div className="bg-gradient-to-br from-[#0f1115] to-[#07080a] border border-[#D4AF37]/20 rounded-2xl p-5 shadow-lg flex flex-col gap-3 animate-gold-glow">
                <h4 className="text-[#D4AF37] font-serif font-semibold text-xs tracking-wider uppercase flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#D4AF37]" />
                  Sports Medicine Benchmarks
                </h4>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Calculated using state-of-the-art <strong>Acute-to-Chronic Workload Ratio (ACWR)</strong> logic based on the Session RPE method (Overs * efforts * multipliers).
                </p>
                <div className="flex flex-col gap-2 pt-2.5 border-t border-[#212631] text-[10px]">
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-400 font-semibold font-mono bg-emerald-500/10 px-1.5 py-0.5 rounded">0.8 to 1.3</span>
                    <span className="text-slate-400">The Sweet Spot (Optimal training load)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-amber-400 font-semibold font-mono bg-amber-500/10 px-1.5 py-0.5 rounded">1.3 to 1.5</span>
                    <span className="text-slate-400">Overreaching (Injury caution buffer)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-rose-400 font-semibold font-mono bg-rose-500/10 px-1.5 py-0.5 rounded">&gt; 1.5</span>
                    <span className="text-slate-400">Danger Zone (Heavy injury overload risk)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT WORKSPACE - FOCUSED PLAYER SELECTION */}
            <div className="lg:col-span-8 flex flex-col gap-8" id="active-athlete-workspace">
              
              {/* Athlete Banner details */}
              <div className="bg-gradient-to-br from-[#0f1115] to-[#13151c] rounded-3xl border border-[#212631]/80 p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6" id="athlete-profile-banner">
                <div className="flex items-center gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#1a1e27] to-[#121419] text-[#D4AF37] flex items-center justify-center text-2xl font-serif font-bold border border-[#D4AF37]/30 ring-4 ring-[#1f242e]">
                    {activePlayer.name.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h2 className="text-2xl font-serif font-semibold text-white tracking-tight">
                        {activePlayer.name}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className={`text-xs py-0.5 px-2.5 rounded-md border font-medium ${getRoleBadgeClass(activePlayer.role)}`}>
                        {activePlayer.role}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        Age: <strong className="text-white font-semibold">{activePlayer.age} y/o</strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 md:items-end shrink-0 w-full md:w-auto">
                  <div className="flex flex-col items-start md:items-end gap-1.5 py-4 px-5 bg-[#171a22] rounded-2xl border border-[#222733] md:min-w-[180px] w-full">
                    <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Active Diagnostic</span>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${getStatusColor(activeMetrics!.status).dot}`}></span>
                      <span className={`text-sm font-bold font-serif tracking-wide ${getStatusColor(activeMetrics!.status).text}`}>
                        {activeMetrics!.status.toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 mt-1">
                      Sleep wellness: <span className="text-white font-medium">{activeMetrics!.wellnessScore}%</span>
                    </span>
                  </div>
                  <button
                    onClick={exportPlayerReportPDF}
                    className="py-2 px-4 text-xs font-semibold rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#e7c65f] text-slate-950 hover:bg-[#ffdf6b] flex items-center justify-center gap-1.5 shadow-lg border border-[#D4AF37]/35 transition-all text-center cursor-pointer w-full md:w-auto"
                    id="btn-active-export-pdf"
                    title="Export Athlete Conditioning Report to PDF"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Export PDF Report
                  </button>
                </div>
              </div>

              {/* Recovery Suggestion Visual Notification Banner */}
              {activeMetrics && activeMetrics.daysSinceLastRest > 7 && (
                <div className="bg-[#240a0c]/80 border border-rose-500/25 rounded-3xl p-6 flex flex-col sm:flex-row items-stretching sm:items-center gap-5 shadow-[0_8px_30px_rgb(0,0,0,0.5)] text-slate-100 animate-fade-in relative overflow-hidden" id="recovery-suggestion-banner">
                  <div className="absolute right-0 bottom-0 opacity-[0.03] pointer-events-none transform translate-y-1/4 translate-x-1/4">
                    <Flame className="w-64 h-64 text-rose-500" />
                  </div>
                  <div className="p-3 bg-rose-500/10 text-rose-400 rounded-2xl border border-rose-500/15 shrink-0 flex items-center justify-center w-12 h-12">
                    <Flame className="w-6 h-6 animate-pulse text-rose-450" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-white font-serif font-bold text-sm tracking-wider uppercase">RECOVERY SUGGESTION DIALECTIC</h4>
                      <span className="text-[9px] py-0.5 px-2 rounded bg-rose-500/10 border border-rose-500/20 text-rose-400 font-mono font-bold uppercase shrink-0 animate-pulse">
                        Sustained Load Alert
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                      This athlete has performed consecutive daily workloads for <strong className="text-rose-400 font-mono font-bold">{activeMetrics.daysSinceLastRest} days</strong> with no logged resting intervals. Risk of muscle pulling or back soreness is highly elevated. High-performance models suggest a scheduled <strong>Rest Day / active recuperation session</strong>.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          setActiveTab('sessions');
                          setSessionType(SessionType.REST_DAY);
                          showNotification("Pre-configured REST DAY action. Please review and save.", "info");
                        }}
                        className="py-1.5 px-3.5 text-[10px] font-bold rounded-lg bg-rose-650 hover:bg-rose-500 text-white transition-all cursor-pointer shadow-md inline-flex items-center gap-1.5"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        Log suggested rest day now
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Sub-Tabs for details (Dashboard Overview vs Logging vs Past Logs List) */}
              <div className="flex border-b border-[#212631] gap-6" id="dashboard-tab-navigation">
                <button
                  onClick={() => setActiveTab('overview')}
                  className={`pb-3 text-xs font-semibold font-serif tracking-wide border-b-2 transition-all cursor-pointer ${
                    activeTab === 'overview' 
                      ? 'border-[#D4AF37] text-[#D4AF37]' 
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                  id="tab-btn-overview"
                >
                  Workload Overview
                </button>
                <button
                  onClick={() => setActiveTab('sessions')}
                  className={`pb-3 text-xs font-semibold font-serif tracking-wide border-b-2 transition-all cursor-pointer ${
                    activeTab === 'sessions' 
                      ? 'border-[#D4AF37] text-[#D4AF37]' 
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                  id="tab-btn-sessions"
                >
                  Log Workout / Match
                </button>
                <button
                  onClick={() => setActiveTab('logs')}
                  className={`pb-3 text-xs font-semibold font-serif tracking-wide border-b-2 transition-all cursor-pointer ${
                    activeTab === 'logs' 
                      ? 'border-[#D4AF37] text-[#D4AF37]' 
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                  id="tab-btn-logs"
                >
                  Activity Logs ({activePlayer.sessions.length})
                </button>
              </div>

              {/* TAB 1: WORKLOAD OVERVIEW (DEFAULT) */}
              {activeTab === 'overview' && (
                <div className="flex flex-col gap-8" id="tab-overview-content">
                  
                  {/* Status Banner Card with contextual diagnostic */}
                  <div className="bg-[#0f1115] rounded-2xl border border-[#D4AF37]/35 p-6 text-slate-100 flex items-start gap-4 animate-gold-glow">
                    <div className="p-3 bg-black/40 rounded-xl text-[#D4AF37] border border-[#D4AF37]/15">
                      <Flame className="w-5 h-5 text-[#D4AF37]" />
                    </div>
                    <div>
                      <h4 className="text-white font-serif font-semibold text-sm tracking-wide">
                        Sports science medical recommendation:
                      </h4>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                        {activeMetrics!.statusExplanation}
                      </p>
                    </div>
                  </div>

                  {/* ACWR meter and Graph details side by side */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
                    <div className="md:col-span-4 flex flex-col gap-6">
                      <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-5 shadow-xl flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="text-white font-serif font-semibold text-sm">Conditioning Sweet Spot</h4>
                          <p className="text-[10px] text-slate-400 mb-4">Acute vs Chronic ratio</p>
                        </div>
                        <AcwrSlider acwr={activeMetrics!.acwr} />
                        <div className="text-[11px] text-slate-400 italic mt-3 bg-[#13151c]/90 p-2.5 rounded-lg border border-[#212631]/50">
                          <strong className="text-white">Note:</strong> Bowlers scoring above 1.5 ratio show a 4x higher risk of hamstring pull or back pain in tests.
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-8">
                      <WorkloadChart player={activePlayer} referenceDateStr={REFERENCE_DATE} />
                    </div>
                  </div>

                  {/* METRICS GRID PANELS */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6" id="dashboard-metric-cards">
                    {/* CARD 1: ACUTE WORKLOAD */}
                    <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-5 shadow-xl">
                      <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest block mb-1">Acute Load (7 Days)</span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-mono font-bold text-white">{activeMetrics!.acuteLoad}</span>
                        <span className="text-xs text-slate-400 font-medium font-mono">AU</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2">Combined fatigue index</p>
                    </div>

                    {/* CARD 2: CHRONIC WORKLOAD */}
                    <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-5 shadow-xl">
                      <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest block mb-1">Chronic Load (4 Wks)</span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-mono font-bold text-white">{Math.round(activeMetrics!.chronicLoad)}</span>
                        <span className="text-xs text-slate-400 font-medium font-mono">AU</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2">Historic endurance metric</p>
                    </div>

                    {/* CARD 3: RECOVERY / WELLNESS SCORE */}
                    <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-5 shadow-xl">
                      <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest block mb-1">Recovery Score</span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-mono font-bold text-white">{activeMetrics!.wellnessScore}%</span>
                      </div>
                      <div className="w-full bg-[#13151c] h-1.5 rounded-full mt-3 overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${
                            activeMetrics!.wellnessScore >= 80 ? 'bg-emerald-500' :
                            activeMetrics!.wellnessScore >= 50 ? 'bg-amber-400' : 'bg-rose-500'
                          }`}
                          style={{ width: `${activeMetrics!.wellnessScore}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* CARD 4: DAYS SINCE REST */}
                    <div className={`rounded-2xl border p-5 shadow-xl transition-all duration-300 ${
                      activeMetrics!.daysSinceLastRest > 7 
                        ? 'bg-gradient-to-br from-[#0f1115] to-[#1e0a0d] border-rose-500/35 shadow-[0_0_20px_rgba(244,63,94,0.08)] animate-pulse' 
                        : 'bg-[#0f1115] border-[#212631]/80'
                    }`}>
                      <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest block mb-1">Consecutive Days Active</span>
                      <div className="flex items-baseline gap-2">
                        <span className={`text-2xl font-mono font-bold ${activeMetrics!.daysSinceLastRest > 7 ? 'text-rose-400' : 'text-white'}`}>
                          {activeMetrics!.daysSinceLastRest}
                        </span>
                        <span className="text-xs text-slate-400 font-medium">days</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2">
                        {activeMetrics!.daysSinceLastRest > 7 ? (
                          <span className="text-rose-400 font-bold flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            Suggest Recovery Day!
                          </span>
                        ) : activeMetrics!.daysSinceLastRest > 6 ? (
                          <span className="text-rose-450 font-semibold">• Needs rest day soon</span>
                        ) : (
                          <span className="text-slate-400">• Optimal rest sequence</span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Athlete Wellness metrics details */}
                  <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-6 shadow-xl flex flex-col gap-6" id="wellness-gauge-panel">
                    <div>
                      <h4 className="text-white font-serif font-semibold text-base mb-1">Athlete Recuperation & Wellness Indicators</h4>
                      <p className="text-xs text-slate-400">Collected from self-reported physical survey during morning sign-in</p>
                    </div>

                    {activePlayer.sessions[0] ? (
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
                        {/* Sleep metric */}
                        <div className="p-4 bg-[#14161d] rounded-xl border border-[#212631]/60">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                              <Moon className="w-3.5 h-3.5 text-blue-400" />
                              Sleep Log
                            </span>
                            <span className="text-xs font-mono font-bold text-white">
                              {activePlayer.sessions[0].wellness.sleepHours} hrs
                            </span>
                          </div>
                          <div className="w-full bg-[#0a0b0f] h-1.5 rounded-full overflow-hidden">
                            <div className="bg-blue-500 h-full" style={{ width: `${Math.min((activePlayer.sessions[0].wellness.sleepHours / 9) * 100, 100)}%` }}></div>
                          </div>
                          <p className="text-[9px] text-[#D4AF37] mt-2">Required standard: 8+ hours</p>
                        </div>

                        {/* Muscle soreness */}
                        <div className="p-4 bg-[#14161d] rounded-xl border border-[#212631]/60">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                              <Heart className="w-3.5 h-3.5 text-red-400" />
                              Muscle Soreness
                            </span>
                            <span className="text-xs font-mono font-bold text-white">
                              {activePlayer.sessions[0].wellness.muscleSoreness} / 10
                            </span>
                          </div>
                          <div className="w-full bg-[#0a0b0f] h-1.5 rounded-full overflow-hidden">
                            {/* Soreness is negative metric so higher soreness shows fuller bar in red */}
                            <div 
                              className={`h-full ${activePlayer.sessions[0].wellness.muscleSoreness > 6 ? 'bg-[#D4AF37]' : 'bg-teal-500'}`} 
                              style={{ width: `${(activePlayer.sessions[0].wellness.muscleSoreness / 10) * 100}%` }}
                            ></div>
                          </div>
                          <p className="text-[9px] text-slate-400 mt-2">1 = Fresh, 10 = Extreme fatigue</p>
                        </div>

                        {/* Energy level */}
                        <div className="p-4 bg-[#14161d] rounded-xl border border-[#212631]/60">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                              <Flame className="w-3.5 h-3.5 text-amber-400" />
                              Energy Reserve
                            </span>
                            <span className="text-xs font-mono font-bold text-white">
                              {activePlayer.sessions[0].wellness.energyLevel} / 10
                            </span>
                          </div>
                          <div className="w-full bg-[#0a0b0f] h-1.5 rounded-full overflow-hidden">
                            <div className="bg-amber-500 h-full" style={{ width: `${(activePlayer.sessions[0].wellness.energyLevel / 10) * 100}%` }}></div>
                          </div>
                          <p className="text-[9px] text-[#D4AF37] mt-2">Cricketer stamina levels</p>
                        </div>

                        {/* Physical Stress */}
                        <div className="p-4 bg-[#14161d] rounded-xl border border-[#212631]/60">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                              <Info className="w-3.5 h-3.5 text-purple-400" />
                              Central Stress
                            </span>
                            <span className="text-xs font-mono font-bold text-white">
                              {activePlayer.sessions[0].wellness.stressLevel} / 10
                            </span>
                          </div>
                          <div className="w-full bg-[#0a0b0f] h-1.5 rounded-full overflow-hidden">
                            <div 
                              className={`h-full ${activePlayer.sessions[0].wellness.stressLevel > 6 ? 'bg-amber-450' : 'bg-indigo-500'}`} 
                              style={{ width: `${(activePlayer.sessions[0].wellness.stressLevel / 10) * 100}%` }}
                            ></div>
                          </div>
                          <p className="text-[9px] text-slate-400 mt-2">Nervous system sympathetic state</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic">No wellness log registered for today yet.</p>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: LOG SESSIONS FORM PAGE */}
              {activeTab === 'sessions' && (
                <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-6 shadow-xl" id="tab-log-session">
                  <div className="mb-6">
                    <h3 className="text-white font-serif font-bold text-lg">Record Daily Physical Workload</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Register cricketer activity data, physical surveys, and bowling efforts to keep safety radar recalibrated.
                    </p>
                  </div>

                  <form onSubmit={handleAddSession} className="flex flex-col gap-6" id="form-log-session">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                      
                      {/* Left Block in Form: Logistics */}
                      <div className="md:col-span-6 flex flex-col gap-5">
                        <div className="p-4 border border-[#212631]/60 rounded-xl bg-[#13151c]/95">
                          <h4 className="text-[#D4AF37] font-serif font-semibold text-xs uppercase tracking-wider mb-3">Event Logistics</h4>
                          
                          <div className="flex flex-col gap-3">
                            <div>
                              <label className="block text-[11px] font-medium text-slate-400 mb-1">Session Type</label>
                              <select 
                                value={sessionType} 
                                onChange={(e) => setSessionType(e.target.value as SessionType)}
                                className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] font-medium"
                                id="log-session-type"
                              >
                                {Object.values(SessionType).map(type => (
                                  <option key={type} value={type} className="bg-[#0f1115]">{type}</option>
                                ))}
                              </select>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-400 mb-1">Record Date</label>
                                <input 
                                  type="date" 
                                  required
                                  value={sessionDate} 
                                  onChange={(e) => setSessionDate(e.target.value)}
                                  className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] font-mono font-medium"
                                  id="log-session-date"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-400 mb-1">Duration (Min)</label>
                                <input 
                                  type="number" 
                                  required
                                  disabled={sessionType === SessionType.REST_DAY}
                                  min="0" max="600"
                                  value={sessionType === SessionType.REST_DAY ? 0 : sessionDuration} 
                                  onChange={(e) => setSessionDuration(Number(e.target.value))}
                                  className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] disabled:bg-[#13151c] disabled:opacity-40"
                                  id="log-session-duration"
                                />
                              </div>
                            </div>

                            {sessionType !== SessionType.REST_DAY && (
                              <div>
                                <div className="flex justify-between items-center mb-1">
                                  <label className="block text-[11px] font-medium text-slate-400">Rate of Perceived Exertion (RPE): <strong className="font-mono text-[#D4AF37]">{sessionRpe}/10</strong></label>
                                  <span className="text-[9px] text-[#D4AF37]/85 italic">Borg Rating Scale</span>
                                </div>
                                <input 
                                  type="range" 
                                  min="1" max="10" 
                                  value={sessionRpe}
                                  onChange={(e) => setSessionRpe(Number(e.target.value))}
                                  className="w-full h-1.5 bg-[#0a0b0f] rounded-lg appearance-none cursor-pointer accent-[#D4AF37]"
                                  id="log-session-rpe"
                                />
                                <div className="flex justify-between text-[8px] font-mono text-slate-500 mt-1 select-none">
                                  <span>1 (Rest)</span>
                                  <span>5 (Moderate)</span>
                                  <span>8 (Hard)</span>
                                  <span>10 (Max Effort)</span>
                                </div>
                              </div>
                            )}

                            <div>
                              <label className="block text-[11px] font-medium text-slate-400 mb-1">Comments & Notes</label>
                              <textarea 
                                rows={2}
                                value={sessionNotes}
                                onChange={(e) => setSessionNotes(e.target.value)}
                                placeholder="Details about training focus, body adjustments, or specific matches..."
                                className="w-full text-xs p-2.5 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] placeholder-slate-500"
                                id="log-session-notes"
                              ></textarea>
                            </div>
                          </div>
                        </div>

                        {/* Optional Bowling Log panel for bowlers and all rounders */}
                        {sessionType !== SessionType.REST_DAY && (
                          <div className="p-4 border border-[#212631]/60 rounded-xl bg-[#13151c]/95">
                            <div className="flex items-center justify-between mb-3">
                              <h4 className="text-[#D4AF37] font-serif font-semibold text-xs uppercase tracking-wider">Bowling Intensity Spell</h4>
                              <div className="flex items-center gap-1.5">
                                <label className="text-[10px] font-bold text-slate-400 cursor-pointer select-none" htmlFor="toggle-include-bowling">INCLUDE SPELL</label>
                                <input 
                                  type="checkbox" 
                                  id="toggle-include-bowling" 
                                  checked={includeBowling}
                                  onChange={(e) => setIncludeBowling(e.target.checked)}
                                  className="w-3.5 h-3.5 accent-[#D4AF37] rounded cursor-pointer"
                                />
                              </div>
                            </div>

                            {includeBowling ? (
                              <div className="flex flex-col gap-3">
                                <div>
                                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Overs bowled</label>
                                  <input 
                                    type="number" 
                                    required
                                    min="0.1" step="0.1" max="50"
                                    value={bowlingOvers}
                                    onChange={(e) => setBowlingOvers(Number(e.target.value))}
                                    className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] font-mono"
                                    id="log-bowling-overs"
                                  />
                                  <span className="text-[9px] text-[#D4AF37]/80 font-mono">({Math.round(bowlingOvers * 6)} balls tracked)</span>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Effort Intensity Level</label>
                                  <select 
                                    value={bowlingEffort} 
                                    onChange={(e) => setBowlingEffort(e.target.value as IntensityLevel)}
                                    className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-slate-100 focus:outline-none focus:border-[#D4AF37] font-medium"
                                    id="log-bowling-effort"
                                  >
                                    {Object.values(IntensityLevel).map(eff => (
                                      <option key={eff} value={eff} className="bg-[#0f1115]">{eff}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            ) : (
                              <p className="text-[11px] text-slate-500 italic">No bowling stress recorded in this session workload portfolio.</p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Right Block in Form: Wellness Morning Sign-in Survey & Match Logs */}
                      <div className="md:col-span-6 flex flex-col gap-5">
                        
                        {/* Survey stats always recorded */}
                        <div className="p-4 border border-[#212631]/60 rounded-xl bg-[#13151c]/95">
                          <h4 className="text-[#D4AF37] font-serif font-semibold text-xs uppercase tracking-wider mb-3">Recovery & Wellness Survey</h4>
                          
                          <div className="flex flex-col gap-4">
                            {/* Sleep Hours */}
                            <div>
                              <div className="flex justify-between items-center mb-1">
                                <label className="block text-[11px] font-medium text-slate-400">Hours of Sleep: <strong className="font-mono text-white">{wellSleep} hrs</strong></label>
                                <span className={`text-[10px] font-semibold ${wellSleep >= 8 ? 'text-[#D4AF37]' : 'text-slate-500'}`}>
                                  {wellSleep >= 8 ? 'Adequate' : 'Sub-optimal'}
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="4" max="14" step="0.5"
                                value={wellSleep}
                                onChange={(e) => setWellSleep(Number(e.target.value))}
                                className="w-full h-1.5 bg-[#0a0b0f] rounded-lg appearance-none cursor-pointer accent-[#D4AF37]"
                                id="log-wellness-sleep"
                              />
                            </div>

                            {/* Muscle Soreness Index */}
                            <div>
                              <div className="flex justify-between items-center mb-1">
                                <label className="block text-[11px] font-medium text-slate-400">Muscle Soreness rating: <strong className="font-mono text-white">{wellSoreness}/10</strong></label>
                                <span className={`text-[10px] font-semibold ${wellSoreness > 6 ? 'text-[#D4AF37] font-bold animate-pulse' : 'text-slate-400'}`}>
                                  {wellSoreness > 7 ? 'HIGH FATIGUE' : wellSoreness > 4 ? 'Moderate' : 'Fresh'}
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="1" max="10"
                                value={wellSoreness}
                                onChange={(e) => setWellSoreness(Number(e.target.value))}
                                className="w-full h-1.5 bg-[#0a0b0f] rounded-lg appearance-none cursor-pointer accent-orange-500"
                                id="log-wellness-soreness"
                              />
                            </div>

                            {/* Energy Level Index */}
                            <div>
                              <div className="flex justify-between items-center mb-1">
                                <label className="block text-[11px] font-medium text-slate-400">Energy Level: <strong className="font-mono text-white">{wellEnergy}/10</strong></label>
                              </div>
                              <input 
                                type="range" 
                                min="1" max="10"
                                value={wellEnergy}
                                onChange={(e) => setWellEnergy(Number(e.target.value))}
                                className="w-full h-1.5 bg-[#0a0b0f] rounded-lg appearance-none cursor-pointer accent-yellow-500"
                                id="log-wellness-energy"
                              />
                            </div>

                            {/* Stress Index */}
                            <div>
                              <div className="flex justify-between items-center mb-1">
                                <label className="block text-[11px] font-medium text-slate-400">Stress / Anxiety rating: <strong className="font-mono text-white">{wellStress}/10</strong></label>
                              </div>
                              <input 
                                type="range" 
                                min="1" max="10"
                                value={wellStress}
                                onChange={(e) => setWellStress(Number(e.target.value))}
                                className="w-full h-1.5 bg-[#0a0b0f] rounded-lg appearance-none cursor-pointer accent-purple-500"
                                id="log-wellness-stress"
                              />
                            </div>
                          </div>
                        </div>

                        {/* If match chosen, expand match scorecard details */}
                        {sessionType === SessionType.MATCH && (
                          <div className="p-4 border border-[#D4AF37]/25 rounded-xl bg-[#211e13]">
                            <h4 className="text-[#D4AF37] font-serif font-semibold text-xs uppercase tracking-wider mb-3">Match Scorecard Details</h4>
                            
                            <div className="flex flex-col gap-3">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-400 mb-1">Match Format</label>
                                <select 
                                  value={matchFormat}
                                  onChange={(e) => setMatchFormat(e.target.value as any)}
                                  className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] font-medium font-serif"
                                  id="log-match-format"
                                >
                                  <option value="T20" className="bg-[#0f1115]">T20 (Short & Intense)</option>
                                  <option value="ODI" className="bg-[#0f1115]">ODI (Medium Continuous)</option>
                                  <option value="Test" className="bg-[#0f1115]">Test (Extreme Multi-day fatigue)</option>
                                  <option value="First Class" className="bg-[#0f1115]">First Class</option>
                                </select>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Runs Scored</label>
                                  <input 
                                    type="number" 
                                    value={matchRuns}
                                    onChange={(e) => setMatchRuns(Number(e.target.value))}
                                    className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] font-mono"
                                    id="log-match-runs"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Overs faced (Batting)</label>
                                  <input 
                                    type="number" 
                                    step="0.1"
                                    value={matchOversFaced}
                                    onChange={(e) => setMatchOversFaced(Number(e.target.value))}
                                    className="w-full text-xs p-2 rounded-lg bg-[#0a0b0f] border border-[#232936] text-white focus:outline-none focus:border-[#D4AF37] font-mono"
                                    id="log-match-overs-faced"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-[#212631]">
                      <button 
                        type="button" 
                        onClick={() => setActiveTab('overview')}
                        className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white border border-[#212631] hover:bg-[#151921] rounded-lg cursor-pointer transition-all"
                        id="btn-form-cancel"
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit"
                        className="px-5 py-2 text-xs font-semibold bg-[#D4AF37] text-slate-950 rounded-lg cursor-pointer flex items-center gap-1.5 shadow-[#D4AF37]/15 shadow-md hover:bg-[#eec54e] transition-all font-serif"
                        id="btn-form-submit"
                      >
                        <Save className="w-4 h-4" />
                        Log Workout & Compute ACWR
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 3: ACTIVITY LOGS TABLE STREAM */}
              {activeTab === 'logs' && (
                <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-6 shadow-xl flex flex-col gap-4" id="tab-past-logs">
                  <div>
                    <h3 className="text-white font-serif font-bold text-base">Historical Play & Recurrence Logs</h3>
                    <p className="text-xs text-slate-400">Every single logged event for {activePlayer.name}. All loads are computed inside.</p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse" id="past-logs-table">
                      <thead>
                        <tr className="border-b border-[#212631] text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-[#13151c]">
                          <th className="p-3">Reference Date</th>
                          <th className="p-3">Activity Type</th>
                          <th className="p-3">Cardio Duration</th>
                          <th className="p-3 font-mono">Exertion (RPE)</th>
                          <th className="p-3">Bowling Intensity</th>
                          <th className="p-3 font-mono text-center">Load Value</th>
                          <th className="p-3 text-right">Delete</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1c202a] text-xs">
                        {activePlayer.sessions.map((sess, index) => {
                          const computedLoad = calculateSessionLoad(sess);

                          return (
                            <tr key={sess.id} className="hover:bg-[#141720]/45 transition-colors">
                              <td className="p-3 font-mono font-medium text-slate-300">{sess.date}</td>
                              <td className="p-3">
                                <span className={`inline-block py-0.5 px-2 rounded-full font-semibold text-[10px] border ${
                                  sess.type === SessionType.MATCH ? 'bg-[#D4AF37]/10 text-[#D4AF37] border-[#D4AF37]/35' :
                                  sess.type === SessionType.TRAINING ? 'bg-indigo-950/45 text-indigo-300 border-indigo-900/35' :
                                  'bg-slate-800 text-slate-300 border-slate-700/50'
                                }`}>
                                  {sess.type}
                                </span>
                                {sess.match && (
                                  <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                                    Format: <strong className="text-white">{sess.match.format}</strong> (Scope: {sess.match.runsScored} runs)
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-slate-300">
                                {sess.type === SessionType.REST_DAY ? '—' : `${sess.durationMins} mins`}
                              </td>
                              <td className="p-3 font-mono font-bold text-slate-300">
                                {sess.type === SessionType.REST_DAY ? '—' : `${sess.rpe} / 10`}
                              </td>
                              <td className="p-3">
                                {sess.bowling ? (
                                  <div className="flex flex-col gap-0.5 text-[10px]">
                                    <span className="text-slate-200 font-medium">Spells: <strong className="text-[#D4AF37]">{sess.bowling.oversBowled} ov</strong> ({sess.bowling.ballsBowled} balls)</span>
                                    <span className="text-slate-400 font-mono">Effort: {sess.bowling.effortLevel}</span>
                                  </div>
                                ) : (
                                  <span className="text-slate-500 italic">No balls</span>
                                )}
                              </td>
                              <td className="p-3 font-mono text-center font-bold text-[#D4AF37]">
                                {computedLoad > 0 ? `${computedLoad} AU` : '0 AU (Rest)'}
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  onClick={() => deleteSession(sess.id)}
                                  className="p-1 px-1.5 rounded-md hover:bg-rose-950/60 text-slate-400 hover:text-rose-450 border border-transparent hover:border-rose-900/40 transition-colors cursor-pointer inline-block"
                                  title="Erase log"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
          {/* VIEW 2: TEAM SQUAD COMPARISONS */}
        {viewMode === 'squad' && (
          <div className="flex flex-col gap-8 animate-fade-in" id="team-squad-dashboard">
            
            {/* Squad level summary overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Aggregated availability */}
              <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-6 shadow-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Squad Match Availability</span>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-4xl font-serif font-black text-white">
                    {players.filter(p => calculatePlayerMetrics(p, REFERENCE_DATE).status !== 'Danger').length}
                  </span>
                  <span className="text-slate-405 text-sm">/ {players.length} active roster</span>
                </div>
                <div className="w-full bg-[#13151c] h-1.5 rounded-full overflow-hidden mt-4">
                  <div 
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${(players.filter(p => calculatePlayerMetrics(p, REFERENCE_DATE).status !== 'Danger').length / players.length) * 100}%` }}
                  ></div>
                </div>
                <p className="text-[10px] text-slate-400 mt-2">Healthy available benchmark ratio</p>
              </div>

              {/* Injury Red Flags */}
              <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-6 shadow-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Red Flag Risk Index</span>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className={`text-4xl font-serif font-black ${
                    players.filter(p => calculatePlayerMetrics(p, REFERENCE_DATE).status === 'Danger').length > 0 ? 'text-[#D4AF37] animate-pulse' : 'text-slate-400'
                  }`}>
                    {players.filter(p => calculatePlayerMetrics(p, REFERENCE_DATE).status === 'Danger').length}
                  </span>
                  <span className="text-slate-405 text-sm">cricketers in Danger Zone</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-4 leading-relaxed flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  Fast bowlers with ACWR &gt; 1.5 need immediate withdrawal.
                </p>
              </div>

              {/* Team average wellness */}
              <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-6 shadow-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Squad Average Wellness</span>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-4xl font-serif font-black text-white">
                    {Math.round(players.reduce((sum, p) => sum + calculatePlayerMetrics(p, REFERENCE_DATE).wellnessScore, 0) / players.length)}%
                  </span>
                  <span className="text-slate-405 text-sm">Average</span>
                </div>
                <div className="w-full bg-[#13151c] h-1.5 rounded-full overflow-hidden mt-4">
                  <div 
                    className="h-full bg-blue-500 rounded-full"
                    style={{ width: `${players.reduce((sum, p) => sum + calculatePlayerMetrics(p, REFERENCE_DATE).wellnessScore, 0) / players.length}%` }}
                  ></div>
                </div>
                <p className="text-[10px] text-slate-400 mt-2">Based on sleep, soreness, energy metrics</p>
              </div>
            </div>

            {/* In-depth Comparison Chart Grid */}
            <div className="bg-[#0f1115] rounded-2xl border border-[#212631]/80 p-6 shadow-xl">
              <div className="mb-6">
                <h3 className="text-white font-serif font-bold text-lg">Workload and Fast Bowling Intensity Matrix</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Side-by-side comparison of active cricketer conditioning states. Gold highlights show sweet spots or safety levels.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                
                {/* 1. ACWR Comparison Visual Bars */}
                <div className="p-5 bg-[#14161d] rounded-xl border border-[#212631]/50">
                  <h4 className="text-[#D4AF37] font-serif font-semibold text-xs uppercase tracking-wider mb-4">Acute-to-Chronic Workload Ratio (ACWR)</h4>
                  
                  <div className="flex flex-col gap-4">
                    {players.map(p => {
                      const m = calculatePlayerMetrics(p, REFERENCE_DATE);
                      // scale bar width to represent ACWR up to 2.2
                      const widthPct = Math.min((m.acwr / 2.2) * 100, 100);
                      const barTheme = getStatusColor(m.status);

                      return (
                        <div key={p.id} className="flex flex-col gap-1">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-semibold text-slate-200">{p.name} <span className="text-[10px] text-slate-500 font-normal">({p.role})</span></span>
                            <span className={`font-mono font-bold ${barTheme.text}`}>{m.acwr}</span>
                          </div>
                          
                          <div className="relative w-full bg-[#0a0b0f] h-4 rounded-md overflow-hidden flex border border-[#212631]/50">
                            {/* Standard markers as background lines in columns */}
                            <div className="absolute top-0 bottom-0 left-[36.3%] w-0.5 bg-slate-700 opacity-60 border-r border-dashed" title="0.8 line"></div>
                            <div className="absolute top-0 bottom-0 left-[59%] w-0.5 bg-slate-700 opacity-60 border-r border-dashed" title="1.3 line"></div>
                            <div className="absolute top-0 bottom-0 left-[68.1%] w-0.5 bg-slate-700 opacity-60 border-r border-dashed" title="1.5 line"></div>

                            <div 
                              className={`h-full ${barTheme.bg} transition-all duration-500`}
                              style={{ width: `${widthPct}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  
                  {/* Markers Legend */}
                  <div className="flex justify-between text-[8px] font-mono text-slate-500 mt-2 px-1">
                    <span>0.0</span>
                    <span>0.8 (Sweet Spot)</span>
                    <span>1.3 (Limit Override)</span>
                    <span>1.5+ (Critical)</span>
                  </div>
                </div>

                {/* 2. Bowler Overs Spell Tracker */}
                <div className="p-5 bg-[#14161d] rounded-xl border border-[#212631]/50 flex flex-col justify-between">
                  <div>
                    <h4 className="text-[#D4AF37] font-serif font-semibold text-xs uppercase tracking-wider mb-3">Weekly Bowling Spell Load (Overs)</h4>
                    <p className="text-[10px] text-slate-400 mb-4 leading-relaxed">
                      Tracking consecutive delivery accumulation over the current week (7 days limit matches). Safe limit is <strong>15-20 overs</strong> for fast seamers.
                    </p>
                  </div>

                  <div className="flex flex-col gap-4">
                    {players.map(p => {
                      const m = calculatePlayerMetrics(p, REFERENCE_DATE);
                      const overs = m.weeklyOvers;
                      // Maximum bowler physical capacity weekly is roughly 30 overs
                      const pct = Math.min((overs / 30) * 100, 100);

                      return (
                        <div key={p.id} className="flex flex-col gap-1">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-semibold text-slate-200">{p.name}</span>
                            <span className="font-mono font-bold text-[#D4AF37]">{overs} overs</span>
                          </div>
                          
                          <div className="w-full bg-[#0a0b0f] h-2.5 rounded-full overflow-hidden border border-[#212631]/50">
                            <div 
                              className={`h-full rounded-full ${
                                overs > 22 ? 'bg-rose-500' :
                                overs > 14 ? 'bg-[#D4AF37]' : 'bg-emerald-500'
                              }`} 
                              style={{ width: `${pct}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-[9px] text-slate-500 mt-4 leading-normal italic">
                    *Note: batsmen and wicketkeepers (Rishabh Pant, Virat Kohli) do not register active bowling spells. High cardiovascular running exertion is computed under base training loads.
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Action Plan Board */}
            <div className="bg-[#0f1115] text-slate-100 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-center gap-6 justify-between border border-[#D4AF37]/30 animate-gold-glow">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-black/40 border border-[#D4AF37]/15 rounded-xl text-[#D4AF37] shrink-0">
                  <UserCheck className="w-6 h-6 text-[#D4AF37]" />
                </div>
                <div>
                  <h4 className="text-white font-serif font-bold text-base tracking-wide">Tomorrow's Squad Action Directives</h4>
                  <p className="text-xs text-slate-400 mt-1 lines-relaxed">
                    Based on dynamic mathematical analysis of cricketer soreness, consecutive games, and recovery data.
                  </p>
                  
                  <ul className="text-slate-300 text-[11px] list-disc pl-4 mt-3 flex flex-col gap-1.5">
                    {players.map(p => {
                      const m = calculatePlayerMetrics(p, REFERENCE_DATE);
                      let act = "";
                      if (m.daysSinceLastRest > 7) act = `Mandatory active recovery session. Active for ${m.daysSinceLastRest} consecutive days. Sports science warns of heightened back strain and shoulder fatigue.`;
                      else if (m.status === 'Danger') act = "Bench immediately. Mandate physiotherapy, ice baths, and massage.";
                      else if (m.status === 'Overreaching') act = "Bowl a restricted spell (max 4 overs). Short run-up only.";
                      else if (m.status === 'Underprepared') act = "Progressive workload. Increase training session duration by 15 mins.";
                      else act = "Approved for full intense match workload - peak condition.";

                      return (
                        <li key={p.id}>
                          <strong className="text-[#D4AF37]">{p.name}:</strong> {act}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              <button
                onClick={() => { setViewMode('individual'); setActiveTab('sessions'); }}
                className="px-5 py-2.5 rounded-xl font-serif font-semibold bg-[#D4AF37] hover:bg-[#eec54e] text-slate-950 text-xs shadow-md hover:scale-[1.01] transition-all cursor-pointer inline-flex items-center gap-2 shrink-0"
              >
                <Plus className="w-4 h-4 text-slate-95 stroke-[2.5]" />
                Log Today's Play
              </button>
            </div>
          </div>
        )}
      </main>
      
      {/* 4. Interactive User Guide Onboarding Modal */}
      {showUserGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fade-in" id="user-guide-modal">
          <div className="bg-[#0f1115] border border-[#D4AF37]/35 rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[85vh] overflow-y-auto" id="user-guide-container">
            {/* Header info */}
            <div className="flex items-center justify-between border-b border-[#212631] pb-4 mb-6">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-[#D4AF37]/10 rounded-lg text-[#D4AF37] border border-[#D4AF37]/25">
                  <ClipboardList className="w-5 h-5 text-[#D4AF37]" />
                </div>
                <div>
                  <h3 className="text-lg font-serif font-bold text-white tracking-wide">
                    CRICKET WORKLOAD MONITOR GUIDE
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">Athlete Intelligence System Operations Manual</p>
                </div>
              </div>
              <button
                onClick={() => setShowUserGuide(false)}
                className="p-1 px-2.5 rounded-lg bg-[#14161d] border border-[#212631] text-slate-400 hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                id="btn-close-guide"
              >
                ✕ Close
              </button>
            </div>

            {/* Guide Sections */}
            <div className="flex flex-col gap-5 text-xs text-slate-300 leading-relaxed" id="user-guide-body">
              <div>
                <h4 className="text-[#D4AF37] font-serif font-semibold text-sm mb-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]"></span>
                  1. Athlete Management & Deletion
                </h4>
                <p className="pl-4 text-slate-400">
                  Manage your squad roster in the <strong className="text-white">Squad Roster</strong> sidebar on the left. 
                  You can register a new cricketer at any time using the <strong className="text-white">"Add Player"</strong> button. 
                  You are allowed to delete and remove any of the preloaded cricketers by clicking on the red trash icon next to their names.
                </p>
              </div>

              <div>
                <h4 className="text-[#D4AF37] font-serif font-semibold text-sm mb-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]"></span>
                  2. Acute-to-Chronic Ratio (ACWR) Standard
                </h4>
                <p className="pl-4 text-slate-400">
                  Workload ratios are computed dynamically from logged session intensities. 
                  Ratios between <strong className="text-emerald-400 font-semibold font-mono">0.8 to 1.3</strong> denote the <strong className="text-white">"Sweet Spot"</strong> – optimal training with maximum fitness progression. 
                  Ratios above <strong className="text-rose-400 font-semibold font-mono">1.5</strong> indicate heavy injury overload risk, requiring immediate rest.
                </p>
              </div>

              <div>
                <h4 className="text-[#D4AF37] font-serif font-semibold text-sm mb-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]"></span>
                  3. Logging Training Sessions, Matches, and Rest Days
                </h4>
                <p className="pl-4 text-slate-400">
                  Keep records updated using the <strong className="text-white">"Log Workout / Match"</strong> tab. 
                  Choose between Practice nets, competitive Match cards, or recovery Rest days. 
                  You can log customized exertion values (RPE) and input daily wellness indicators like sleep quality, stress levels, and muscle soreness.
                </p>
              </div>

              <div>
                <h4 className="text-[#D4AF37] font-serif font-semibold text-sm mb-1.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]"></span>
                  4. Export Executive Conditioning Reports
                </h4>
                <p className="pl-4 text-slate-400">
                  You can extract an official conditioning report. Click on <strong className="text-white">"Export PDF Report"</strong> inside any athlete's active profile banner. 
                  This opens a customized diagnostic report template optimized for high-contrast presentation, ready to be printed or saved directly as a PDF.
                </p>
              </div>
            </div>

            {/* Bottom action bar */}
            <div className="mt-8 pt-4 border-t border-[#212631] flex justify-end">
              <button
                onClick={() => setShowUserGuide(false)}
                className="px-5 py-2.5 whitespace-nowrap rounded-xl text-xs font-semibold text-slate-950 bg-[#D4AF37] hover:bg-[#eec54e] transition-all cursor-pointer shadow-md"
                id="btn-confirm-guide"
              >
                Let's Monitor!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Footer */}
      <footer className="bg-[#0b0c10] border-t border-[#1b1e26] py-8" id="applet-footer">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-500">
          <p>© 2026 Cricket High Performance Hub • Built on Scientific Borg RPE Metric Models</p>
        </div>
      </footer>

      {/* 6. Safe Modals: In-App Deletion Confirmations */}
      {playerToDeleteId && (() => {
        const p = players.find(player => player.id === playerToDeleteId);
        if (!p) return null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fade-in" id="delete-player-modal">
            <div className="bg-[#0f1115] border border-rose-900/60 rounded-2xl max-w-sm w-full p-6 shadow-2xl text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-rose-950/40 text-rose-450 border border-rose-900/40 flex items-center justify-center mb-4">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <h3 className="text-base font-serif font-bold text-white mb-2">Remove Athlete?</h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-6">
                Are you sure you want to remove <strong className="text-rose-400 font-semibold">{p.name}</strong> from the squad roster? This change is permanent.
              </p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={() => setPlayerToDeleteId(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#14161d] border border-[#212631] text-slate-400 hover:text-white cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmDeletePlayer}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer transition-colors"
                >
                  Yes, Remove
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {sessionToDeleteId && (() => {
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fade-in" id="delete-session-modal">
            <div className="bg-[#0f1115] border border-rose-900/60 rounded-2xl max-w-sm w-full p-6 shadow-2xl text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-rose-950/40 text-rose-450 border border-rose-900/40 flex items-center justify-center mb-4">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <h3 className="text-base font-serif font-bold text-white mb-2">Delete Workload Record?</h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-6">
                Are you sure you want to delete this session log? This will permanently recalculate active athlete metrics and performance indices.
              </p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={() => setSessionToDeleteId(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#14161d] border border-[#212631] text-slate-400 hover:text-white cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmDeleteSession}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer transition-colors"
                >
                  Yes, Delete Record
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 5. Custom Floating Non-Blocking Toast Notification */}
      {toast && (
        <div 
          className="fixed bottom-6 right-6 z-55 flex items-center gap-3 bg-[#11131a] border border-[#D4AF37]/40 text-white rounded-xl py-3 px-4 shadow-[0_4px_20px_rgba(0,0,0,0.6)] animate-fade-in max-w-sm" 
          id="toast-notification"
        >
          {toast.type === 'success' ? (
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertTriangle className="w-5 h-5 text-rose-450 shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-[#D4AF37] shrink-0" />
          )}
          <span className="text-xs font-medium text-slate-200">{toast.message}</span>
          <button 
            onClick={() => setToast(null)} 
            className="text-slate-400 hover:text-white font-bold ml-2 text-xs transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
