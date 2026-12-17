'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  HeartPulse,
  Activity,
  AlertTriangle,
  Volume2,
  VolumeX,
  Phone,
  ShieldAlert,
  ArrowLeft,
  CheckCircle2,
  Clock,
  UserCheck
} from 'lucide-react';
import {
  EMERGENCY_PROTOCOLS,
  EmergencyProtocol,
  buildParamedicHandoffCard,
} from '@/lib/emergency-aid';

interface OfflineEmergencyViewProps {
  onClose?: () => void;
}

export function OfflineEmergencyView({ onClose }: OfflineEmergencyViewProps) {
  const [selectedId, setSelectedId] = useState<string>('cpr_adult');
  const [isPlayingCpr, setIsPlayingCpr] = useState<boolean>(false);
  const [beatCount, setBeatCount] = useState<number>(0);
  const [showHandoffCard, setShowHandoffCard] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const protocol: EmergencyProtocol = EMERGENCY_PROTOCOLS[selectedId] || EMERGENCY_PROTOCOLS['cpr_adult'];
  const handoff = buildParamedicHandoffCard();

  // Web Audio CPR Click Generator (100% offline, zero audio file download required)
  const playClick = () => {
    try {
      if (!audioCtxRef.current) {
        const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new AudioContextClass();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      const osc = audioCtxRef.current.createOscillator();
      const gain = audioCtxRef.current.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, audioCtxRef.current.currentTime);
      gain.gain.setValueAtTime(0.3, audioCtxRef.current.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtxRef.current.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(audioCtxRef.current.destination);

      osc.start();
      osc.stop(audioCtxRef.current.currentTime + 0.08);

      setBeatCount((prev) => (prev >= 30 ? 1 : prev + 1));
    } catch {
      // Audio context may be blocked by autoplay policies
    }
  };

  useEffect(() => {
    if (isPlayingCpr) {
      const bpm = protocol.cprBpm || 110;
      const intervalMs = (60 / bpm) * 1000;
      playClick();
      timerRef.current = setInterval(playClick, intervalMs);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setBeatCount(0);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlayingCpr, protocol.cprBpm]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 overflow-y-auto">
      {/* Top Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-rose-900/60 bg-rose-950/90 backdrop-blur px-4 py-3">
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg bg-rose-900/40 text-rose-200 hover:bg-rose-900/60 transition"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
            </span>
            <h1 className="font-bold text-lg text-white tracking-wide flex items-center gap-1.5">
              <ShieldAlert className="w-5 h-5 text-rose-400" />
              Emergency First Aid (Offline)
            </h1>
          </div>
        </div>

        <a
          href="tel:112"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm shadow-lg shadow-rose-900/50 transition animate-pulse"
        >
          <Phone className="w-4 h-4 fill-white" />
          <span>Call 112 / 911</span>
        </a>
      </header>

      {/* Protocol Tabs */}
      <div className="flex gap-2 overflow-x-auto p-3 border-b border-slate-800 bg-slate-900/60 scrollbar-none">
        {Object.values(EMERGENCY_PROTOCOLS).map((p) => {
          const isSelected = p.id === selectedId;
          return (
            <button
              key={p.id}
              onClick={() => {
                setSelectedId(p.id);
                setIsPlayingCpr(false);
              }}
              className={`flex-shrink-0 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                isSelected
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-900/40 ring-1 ring-rose-400/50'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {p.name.split(' (')[0]}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <main className="flex-1 p-4 max-w-2xl mx-auto w-full space-y-4">
        {/* Protocol Title & Overview Card */}
        <div className="p-4 rounded-2xl border border-rose-900/40 bg-gradient-to-b from-rose-950/40 to-slate-900/90 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-rose-400 px-2 py-0.5 rounded bg-rose-950 border border-rose-800/60 inline-block mb-1">
                {protocol.severity.replace('-', ' ')}
              </span>
              <h2 className="text-xl font-bold text-white">{protocol.name}</h2>
            </div>
            <Activity className="w-7 h-7 text-rose-400 flex-shrink-0" />
          </div>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">{protocol.overview}</p>
        </div>

        {/* CPR Metronome Box (If Cardiac CPR) */}
        {protocol.cprBpm && (
          <div className="p-4 rounded-2xl border border-rose-500/30 bg-slate-900 shadow-lg flex flex-col items-center text-center">
            <div className="flex items-center gap-2 text-rose-400 mb-1">
              <HeartPulse className={`w-6 h-6 ${isPlayingCpr ? 'animate-bounce text-rose-400' : 'text-slate-500'}`} />
              <span className="font-bold text-sm tracking-wide">Audio CPR Rhythm Pacer</span>
            </div>
            <p className="text-xs text-slate-400 mb-3">100–120 compressions/min cadence. Push hard & fast.</p>

            <div className="flex items-center gap-6 my-2">
              <div className="flex flex-col items-center">
                <span className="text-3xl font-extrabold text-white font-mono">{protocol.cprBpm}</span>
                <span className="text-[10px] uppercase text-slate-400 font-semibold">BPM Target</span>
              </div>
              <div className="h-8 w-px bg-slate-800" />
              <div className="flex flex-col items-center">
                <span className={`text-3xl font-extrabold font-mono ${beatCount >= 30 ? 'text-amber-400' : 'text-rose-400'}`}>
                  {beatCount}
                </span>
                <span className="text-[10px] uppercase text-slate-400 font-semibold">Beat / 30</span>
              </div>
            </div>

            <button
              onClick={() => setIsPlayingCpr(!isPlayingCpr)}
              className={`mt-2 flex items-center gap-2 px-6 py-2.5 rounded-full font-bold text-sm transition shadow-lg ${
                isPlayingCpr
                  ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-900/40'
                  : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-900/40'
              }`}
            >
              {isPlayingCpr ? (
                <>
                  <VolumeX className="w-4 h-4" />
                  <span>Pause Metronome</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>Start CPR Beat</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Step-by-Step Instructions */}
        <div className="space-y-3">
          <h3 className="font-bold text-sm uppercase tracking-wider text-slate-400 px-1">Action Steps</h3>
          {protocol.steps.map((s) => (
            <div
              key={s.step}
              className="p-3.5 rounded-xl border border-slate-800/80 bg-slate-900/90 shadow-sm flex items-start gap-3.5"
            >
              <div className="flex-shrink-0 flex items-center justify-center w-7 h-7 rounded-full bg-rose-600 text-white font-bold text-xs shadow">
                {s.step}
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-sm text-slate-100">{s.title}</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{s.instruction}</p>
                {s.caution && (
                  <div className="mt-2 flex items-start gap-1.5 p-2 rounded-lg bg-amber-950/60 border border-amber-800/50 text-amber-200 text-[11px] leading-snug">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                    <span>{s.caution}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Red Flags Alert */}
        <div className="p-3.5 rounded-xl border border-rose-900/60 bg-rose-950/30 text-rose-200">
          <div className="flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider text-rose-300 mb-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            <span>Emergency Red Flags (Immediate Ambulance Call)</span>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-rose-100/90">
            {protocol.redFlags.map((flag, idx) => (
              <li key={idx} className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 flex-shrink-0" />
                <span>{flag}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Paramedic Handoff Card Accordion */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden">
          <button
            onClick={() => setShowHandoffCard(!showHandoffCard)}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-800/50 transition"
          >
            <div className="flex items-center gap-2.5">
              <UserCheck className="w-5 h-5 text-sky-400" />
              <div>
                <h4 className="font-bold text-sm text-white">Paramedic Handoff Card</h4>
                <p className="text-xs text-slate-400">Blood group, allergies, medications & confirmed negatives</p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300">
              {showHandoffCard ? 'Hide' : 'View'}
            </span>
          </button>

          {showHandoffCard && (
            <div className="p-4 border-t border-slate-800 bg-slate-950/70 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Patient</span>
                  <span className="font-bold text-white text-sm">{handoff.patient.name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Blood Group</span>
                  <span className="font-bold text-rose-400 text-sm">{handoff.patient.bloodType}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Age / Sex</span>
                  <span className="text-slate-200">{handoff.patient.age} / {handoff.patient.sex}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Timestamp</span>
                  <span className="text-slate-400">{new Date(handoff.generatedAt).toLocaleTimeString()}</span>
                </div>
              </div>

              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-1">Critical Allergies</span>
                <div className="flex flex-wrap gap-1">
                  {handoff.criticalAllergies.map((a, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-rose-950 border border-rose-800/60 text-rose-300 font-medium text-[11px]">
                      {a}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-1">Active Medications</span>
                <div className="flex flex-wrap gap-1">
                  {handoff.activeMedications.map((m, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-sky-950 border border-sky-800/60 text-sky-300 font-medium text-[11px]">
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              {handoff.confirmedNegatives.length > 0 && (
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-1">Pertinent Ruled-Out Negatives</span>
                  <div className="flex flex-wrap gap-1">
                    {handoff.confirmedNegatives.map((n, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-800/60 text-emerald-300 font-medium text-[11px] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        {n}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
