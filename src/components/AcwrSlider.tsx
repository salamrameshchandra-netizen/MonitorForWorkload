/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface AcwrSliderProps {
  acwr: number;
}

export const AcwrSlider: React.FC<AcwrSliderProps> = ({ acwr }) => {
  // Cap the ACWR for visual display percentage calculations between 0.0 and 2.2
  const minAcwr = 0.0;
  const maxAcwr = 2.2;
  const percentage = Math.min(Math.max(((acwr - minAcwr) / (maxAcwr - minAcwr)) * 100, 0), 100);

  // Determine current label and color theme based on ACWR
  let trackText = "Optimal Sweet Spot";
  let activeColor = "bg-emerald-500 border-emerald-600 shadow-emerald-200";
  let textColor = "text-emerald-700";
  
  if (acwr < 0.8) {
    trackText = "Underprepared (Deconditioned)";
    activeColor = "bg-sky-500 border-sky-600 shadow-sky-200";
    textColor = "text-sky-700";
  } else if (acwr >= 0.8 && acwr <= 1.3) {
    trackText = "Workload Sweet Spot";
    activeColor = "bg-emerald-500 border-emerald-600 shadow-emerald-200";
    textColor = "text-emerald-700";
  } else if (acwr > 1.3 && acwr <= 1.5) {
    trackText = "Overreaching Warning";
    activeColor = "bg-amber-500 border-amber-600 shadow-amber-200";
    textColor = "text-amber-700";
  } else {
    trackText = "CRITICAL Injury Danger";
    activeColor = "bg-rose-500 border-rose-600 shadow-rose-200";
    textColor = "text-rose-700";
  }

  return (
    <div className="w-full bg-slate-50 border border-slate-100/80 rounded-2xl p-5">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-semibold text-slate-500 font-display uppercase tracking-wider">
          ACWR Safety Gauge
        </span>
        <span className={`text-xs font-display font-bold py-0.5 px-2.5 rounded-full ${activeColor.split(' ')[0]} bg-opacity-10 ${textColor}`}>
          {trackText} ({acwr})
        </span>
      </div>

      <div className="relative mt-6 mb-2">
        {/* Color Track Zones */}
        <div className="h-3.5 w-full rounded-full flex overflow-hidden bg-slate-200 border border-slate-305">
          {/* Underprepared: 0.0 to 0.8 -> 36.3% */}
          <div className="h-full bg-slate-300 w-[36.3%] relative group cursor-pointer" title="Underprepared (<0.8)">
            <span className="sr-only">Underprepared</span>
          </div>
          {/* Sweet Spot: 0.8 to 1.3 -> 22.7% */}
          <div className="h-full bg-emerald-500 w-[22.7%] relative group cursor-pointer" title="Optimal sweet spot (0.8 - 1.3)">
            <span className="sr-only">Optimal Sweet Spot</span>
          </div>
          {/* Overreaching: 1.3 to 1.5 -> 9.1% */}
          <div className="h-full bg-amber-400 w-[9.1%] relative group cursor-pointer" title="Overreaching (1.3 - 1.5)">
            <span className="sr-only">Overreaching Limit</span>
          </div>
          {/* Danger: 1.5 to 2.2 -> 31.9% */}
          <div className="h-full bg-rose-500 w-[31.9%] relative group cursor-pointer" title="Danger Zone (>1.5)">
            <span className="sr-only">Danger Zone</span>
          </div>
        </div>

        {/* Floating Indicator Button */}
        <div 
          className="absolute -top-3.5 transition-all duration-500 ease-out flex flex-col items-center group"
          style={{ left: `calc(${percentage}% - 14px)` }}
        >
          {/* Pulse Ripple */}
          <span className={`absolute top-2 w-7 h-7 rounded-full opacity-35 animate-ping ${activeColor.split(' ')[0]}`}></span>
          {/* Physical pin indicator */}
          <div className={`w-7 h-7 rounded-full border-1.5 shadow-md flex items-center justify-center text-white text-[11px] font-mono font-bold select-none ${activeColor}`}>
            {acwr}
          </div>
          <div className="w-1.5 h-1.5 bg-slate-900 rotate-45 mt-0.5"></div>
        </div>
      </div>

      {/* Axis Scale Markers */}
      <div className="flex text-[10px] font-mono text-slate-400 font-semibold justify-between px-1 mt-3">
        <div className="text-left w-[36%]">
          <span>0.0</span>
          <p className="text-[8px] text-slate-400 font-sans font-normal">Under-trained</p>
        </div>
        <div className="text-center w-[23%]">
          <span>0.8</span>
          <p className="text-[8px] text-emerald-600 font-sans font-normal">Sweet Spot</p>
        </div>
        <div className="text-center w-[9%]">
          <span>1.3</span>
          <p className="text-[8px] text-amber-600 font-sans font-normal">Caution</p>
        </div>
        <div className="text-right w-[32%]">
          <span>1.5+</span>
          <p className="text-[8px] text-rose-500 font-sans font-normal">High Risk</p>
        </div>
      </div>
    </div>
  );
};
