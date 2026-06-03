/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Player, WorkloadSession } from '../types';
import { calculateSessionLoad } from '../utils';

interface WorkloadChartProps {
  player: Player;
  referenceDateStr: string;
}

export const WorkloadChart: React.FC<WorkloadChartProps> = ({ player, referenceDateStr }) => {
  // Generate the last 14 dates leading to referenceDateStr in chronological order
  const dates: string[] = [];
  const refDate = new Date(referenceDateStr);

  for (let i = 13; i >= 0; i--) {
    const d = new Date(refDate);
    d.setDate(refDate.getDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }

  // Calculate workloads for each of these 14 days
  const dailyLoads = dates.map(dateStr => {
    const session = player.sessions.find(s => s.date === dateStr);
    const load = session ? calculateSessionLoad(session) : 0;
    const type = session ? session.type : 'None';
    
    // Format visual date (e.g. "May 25")
    const dObj = new Date(dateStr);
    const label = dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    
    return {
      dateStr,
      label,
      load,
      type
    };
  });

  // Calculate running 7-day Acute loads for each of the 14 days to draw a trendline!
  const trendPoints = dailyLoads.map((day, idx) => {
    // 7-day window ending at current dailyLoad index
    let acuteWindowSum = 0;
    const currentMs = new Date(day.dateStr).getTime();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    player.sessions.forEach(s => {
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

  // SVG parameters
  const width = 640;
  const height = 240;
  const paddingLeft = 50;
  const paddingRight = 50;
  const paddingTop = 20;
  const paddingBottom = 40;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  // Find max load for scale
  const maxDailyLoad = Math.max(...trendPoints.map(d => d.load), 500);
  const maxAcuteLoad = Math.max(...trendPoints.map(d => d.acuteLoad), 2000);

  // Helper coordinate getters
  const getX = (index: number) => {
    return paddingLeft + (index / (trendPoints.length - 1)) * chartWidth;
  };

  const getYDaily = (load: number) => {
    return paddingTop + chartHeight - (load / maxDailyLoad) * chartHeight;
  };

  const getYAcute = (acuteLoad: number) => {
    return paddingTop + chartHeight - (acuteLoad / maxAcuteLoad) * chartHeight;
  };

  // Compile trend lines to path
  const linePath = trendPoints.reduce((path, p, i) => {
    const x = getX(i);
    const y = getYAcute(p.acuteLoad);
    return i === 0 ? `M ${x} ${y}` : `${path} L ${x} ${y}`;
  }, '');

  const areaPath = trendPoints.reduce((path, p, i) => {
    const x = getX(i);
    const y = getYAcute(p.acuteLoad);
    if (i === 0) {
      return `M ${x} ${paddingTop + chartHeight} L ${x} ${y}`;
    }
    if (i === trendPoints.length - 1) {
      return `${path} L ${x} ${y} L ${x} ${paddingTop + chartHeight} Z`;
    }
    return `${path} L ${x} ${y}`;
  }, '');

  return (
    <div className="w-full bg-white rounded-2xl border border-slate-100 p-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
        <div>
          <h4 className="text-slate-900 font-display font-semibold text-base">Workload Progression</h4>
          <p className="text-xs text-slate-500">Comparing Daily Fatigue Spikes vs 7-day Accumulation Trend</p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-slate-200 inline-block"></span>
            <span className="text-slate-600 font-medium">Daily Load (AU)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-0.5 border-t border-dashed border-emerald-600 inline-block"></span>
            <span className="text-slate-600 font-medium font-mono">Acute Trend (AU)</span>
          </div>
        </div>
      </div>

      <div className="relative overflow-x-auto">
        <div className="min-w-[500px] w-full">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
            {/* Grid Lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
              const y = paddingTop + chartHeight * ratio;
              const valDaily = Math.round(maxDailyLoad * (1 - ratio));
              const valAcute = Math.round(maxAcuteLoad * (1 - ratio));

              return (
                <g key={idx} className="opacity-40">
                  <line 
                    x1={paddingLeft} 
                    y1={y} 
                    x2={width - paddingRight} 
                    y2={y} 
                    stroke="#e2e8f0" 
                    strokeWidth="1" 
                    strokeDasharray="4 4"
                  />
                  {/* Left axis (Daily Load) labels */}
                  <text 
                    x={paddingLeft - 8} 
                    y={y + 4} 
                    textAnchor="end" 
                    className="fill-slate-400 font-mono text-[9px]"
                  >
                    {valDaily}
                  </text>
                  {/* Right axis (Acute Load) labels */}
                  <text 
                    x={width - paddingRight + 8} 
                    y={y + 4} 
                    textAnchor="start" 
                    className="fill-emerald-600/80 font-mono text-[9px]"
                  >
                    {valAcute}
                  </text>
                </g>
              );
            })}

            {/* Daily Loads as subtle grey rounded bars */}
            {trendPoints.map((p, idx) => {
              const x = getX(idx);
              const barWidth = 14;
              const y = getYDaily(p.load);
              const barHeight = Math.max(0, paddingTop + chartHeight - y);

              // Color coder base
              let barColor = "#cbd5e1"; // default slate-300
              if (p.type === 'Match') barColor = "#3b82f6"; // blue matches
              else if (p.type === 'Rest Day') barColor = "#10b981"; // emerald rests

              return (
                <g key={idx}>
                  <rect
                    x={x - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx="3"
                    fill={barColor}
                    className="transition-all duration-300 hover:opacity-80 cursor-pointer"
                  />
                  {/* Optional small tooltips directly embedded on top of bars that are non-zero */}
                  {p.load > 0 && (
                    <text
                      x={x}
                      y={y - 4}
                      textAnchor="middle"
                      className="fill-slate-700 font-mono text-[8px] font-semibold opacity-0 hover:opacity-100 transition-opacity duration-200"
                    >
                      {p.load}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Area under Acute Trend */}
            {linePath && (
              <path
                d={areaPath}
                fill="url(#grad-acute)"
                className="opacity-15"
              />
            )}

            {/* Acute Trend Line */}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#059669" // emerald-600
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="1"
              />
            )}

            {/* Chart Interaction dots */}
            {trendPoints.map((p, idx) => {
              const x = getX(idx);
              const y = getYAcute(p.acuteLoad);

              return (
                <circle
                  key={idx}
                  cx={x}
                  cy={y}
                  r="3.5"
                  className="fill-emerald-600 stroke-white stroke-2 cursor-pointer hover:r-5 transition-all duration-200"
                  title={`Acute: ${p.acuteLoad} AU`}
                />
              );
            })}

            {/* X-Axis Labels */}
            {trendPoints.map((p, idx) => {
              // Only draw every second label if screen is small, otherwise all
              const isEven = idx % 2 === 0;
              const x = getX(idx);

              return (
                <text
                  key={idx}
                  x={x}
                  y={paddingTop + chartHeight + 18}
                  textAnchor="middle"
                  className={`font-mono text-[9px] ${
                    idx === trendPoints.length - 1 ? 'fill-slate-900 font-semibold' : 'fill-slate-400'
                  }`}
                >
                  {p.label}
                </text>
              );
            })}

            {/* Gradients */}
            <defs>
              <linearGradient id="grad-acute" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#059669" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>
      
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 justify-center text-xs text-slate-500 font-mono">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-blue-500 inline-block"></span>
          <span>Match Exertion</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-slate-300 inline-block"></span>
          <span>Training Load</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block"></span>
          <span>Active Recovery</span>
        </div>
      </div>
    </div>
  );
};
