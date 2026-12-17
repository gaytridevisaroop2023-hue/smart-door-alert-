/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { CodeView } from './components/CodeView';
import { HardwareStage } from './components/HardwareStage';
import { VivaView } from './components/VivaView';
import { WiringView } from './components/WiringView';
import { ActiveTab, EventLogEntry, ReedType, SystemState } from './types';

function formatClockTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('en-GB', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('simulator');

  // Firmware simulation mode: Step 2 direct reed test vs full state machine preview
  const [simMode, setSimMode] = useState<'step2' | 'full'>('full');
  const [systemState, setSystemState] = useState<SystemState>('DISARMED');
  const [isDoorOpen, setIsDoorOpen] = useState<boolean>(false);
  const [reedType, setReedType] = useState<ReedType>('NO');
  const [wifiConnected, setWifiConnected] = useState<boolean>(true);
  const [entryDelayTotal, setEntryDelayTotal] = useState<number>(10);
  const [entryDelayLeft, setEntryDelayLeft] = useState<number>(10);
  const [debounceActive, setDebounceActive] = useState<boolean>(false);
  const [blinkPhase, setBlinkPhase] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [lastTelegramMsg, setLastTelegramMsg] = useState<{
    time: string;
    delivered: boolean;
    text: string;
  } | null>(null);

  const [eventLog, setEventLog] = useState<EventLogEntry[]>([
    {
      id: 'init-1',
      timestamp: formatClockTime(),
      type: 'SYSTEM_DISARMED',
      detail: 'ESP32 booted · Reed GPIO 27 initialized (INPUT_PULLUP)',
      state: 'DISARMED',
    },
  ]);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const appendLog = useCallback(
    (type: EventLogEntry['type'], detail: string, state: SystemState) => {
      setEventLog((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: formatClockTime(),
          type,
          detail,
          state,
        },
        ...prev.slice(0, 24),
      ]);
    },
    []
  );

  // Trigger a short piezo tone when audio is enabled by the user
  const playBuzzerBeep = useCallback(
    (durationMs = 140, freq = 2200) => {
      if (!audioEnabled || typeof window === 'undefined') return;
      try {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new Ctx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.03, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + durationMs / 1000);
      } catch {
        // Ignore audio errors if blocked by browser policy
      }
    },
    [audioEnabled]
  );

  // Derive LED & Buzzer hardware outputs from active simulation mode & state
  const buzzerOn =
    simMode === 'step2' ? isDoorOpen : systemState === 'ALARM';

  const redLedOn =
    simMode === 'step2'
      ? isDoorOpen
      : systemState === 'ARMED' ||
        systemState === 'ALARM' ||
        (systemState === 'ENTRY_DELAY' && blinkPhase);

  const greenLedOn =
    simMode === 'step2' ? !isDoorOpen : systemState === 'DISARMED';

  // Blink interval for ENTRY_DELAY and periodic buzzer pulse for ALARM
  useEffect(() => {
    if (simMode !== 'full') return;
    if (systemState !== 'ENTRY_DELAY' && systemState !== 'ALARM') {
      setBlinkPhase(false);
      return;
    }

    const timer = setInterval(() => {
      setBlinkPhase((prev) => !prev);
      if (systemState === 'ALARM') {
        playBuzzerBeep(180, 2400);
      } else if (systemState === 'ENTRY_DELAY') {
        playBuzzerBeep(60, 1600);
      }
    }, 500);

    return () => clearInterval(timer);
  }, [simMode, systemState, playBuzzerBeep]);

  // Step 2 continuous beep trigger when door opens
  useEffect(() => {
    if (simMode === 'step2' && isDoorOpen) {
      playBuzzerBeep(220, 2200);
    }
  }, [simMode, isDoorOpen, playBuzzerBeep]);

  // Entry delay 1-second countdown -> transitions to ALARM
  useEffect(() => {
    if (simMode !== 'full' || systemState !== 'ENTRY_DELAY') return;

    const countdown = setInterval(() => {
      setEntryDelayLeft((prev) => {
        if (prev <= 1) {
          clearInterval(countdown);
          setSystemState('ALARM');
          const ts = formatClockTime();
          appendLog('ALARM_TRIGGERED', 'Entry delay expired -> Buzzer ON', 'ALARM');

          if (wifiConnected) {
            const msg = `ALERT: Front door opened at ${ts}. Alarm active.`;
            setLastTelegramMsg({ time: ts, delivered: true, text: msg });
            appendLog('TELEGRAM_SENT', 'Bot API returned HTTP 200 OK', 'ALARM');
          } else {
            const msg = `Local alarm sounding (Wi-Fi offline). Telegram alert could not be sent at ${ts}.`;
            setLastTelegramMsg({ time: ts, delivered: false, text: msg });
            appendLog(
              'TELEGRAM_FAILED',
              'Wi-Fi down -> Local buzzer active without cloud delay',
              'ALARM'
            );
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdown);
  }, [simMode, systemState, wifiConnected, appendLog]);

  // Handle opening or closing the door
  const handleToggleDoor = () => {
    const nextOpen = !isDoorOpen;
    setDebounceActive(true);
    setTimeout(() => setDebounceActive(false), 180);
    setIsDoorOpen(nextOpen);

    if (simMode === 'step2') {
      appendLog(
        nextOpen ? 'DOOR_OPEN' : 'DOOR_CLOSE',
        nextOpen
          ? 'Step 2 direct mode -> Red LED & Buzzer ON'
          : 'Step 2 direct mode -> Green LED ON, Buzzer OFF',
        'DISARMED'
      );
      return;
    }

    if (nextOpen) {
      if (systemState === 'ARMED') {
        setEntryDelayLeft(entryDelayTotal);
        setSystemState('ENTRY_DELAY');
        appendLog(
          'ENTRY_DELAY',
          `Door opened while ARMED -> ${entryDelayTotal}s disarm window started`,
          'ENTRY_DELAY'
        );
      } else {
        appendLog(
          'DOOR_OPEN',
          `Door opened while ${systemState} (no alarm)`,
          systemState
        );
      }
    } else {
      appendLog('DOOR_CLOSE', 'Door closed -> magnet aligned with reed switch', systemState);
    }
  };

  // Handle Arm / Disarm push button press on GPIO 26
  const handlePressButton = () => {
    if (simMode === 'step2') {
      appendLog(
        'SYSTEM_DISARMED',
        'Button pressed (GPIO 26 active starting in Step 3)',
        'DISARMED'
      );
      return;
    }

    if (systemState === 'DISARMED') {
      if (isDoorOpen) {
        appendLog(
          'SYSTEM_DISARMED',
          'Close the door before arming the sensor',
          'DISARMED'
        );
        return;
      }
      setSystemState('ARMED');
      appendLog('SYSTEM_ARMED', 'System armed via GPIO 26 push button', 'ARMED');
    } else {
      setSystemState('DISARMED');
      setEntryDelayLeft(entryDelayTotal);
      appendLog(
        'SYSTEM_DISARMED',
        `Disarmed from ${systemState} via GPIO 26`,
        'DISARMED'
      );
    }
  };

  // Simulate rapid mechanical contact bounce filtered by 50ms debounce
  const handleTestBounce = () => {
    setDebounceActive(true);
    setTimeout(() => setDebounceActive(false), 220);
    appendLog(
      'BOUNCE_FILTERED',
      '4 micro-bounces (<12 ms) ignored by 50 ms settle debounce',
      systemState
    );
  };

  // Reset system to safe initial state
  const handleReset = () => {
    setSystemState('DISARMED');
    setIsDoorOpen(false);
    setEntryDelayLeft(entryDelayTotal);
    setLastTelegramMsg(null);
    setDebounceActive(false);
    appendLog('SYSTEM_DISARMED', 'System reset to DISARMED, door CLOSED', 'DISARMED');
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'simulator', label: 'Simulator' },
    { id: 'wiring', label: 'Wiring & Pins' },
    { id: 'code', label: 'Arduino Code' },
    { id: 'viva', label: 'Viva Prep' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones, gap-8, single-line */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-8">
          <a
            href="#simulator"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('simulator');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Smart Door Alert
          </a>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {navItems.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`text-sm font-medium pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-slate-900 border-sky-600'
                      : 'text-slate-500 border-transparent hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={handleReset}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset System
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-6 py-6">
        {activeTab === 'simulator' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left Stage (~65%) */}
            <div className="xl:col-span-8">
              <HardwareStage
                systemState={simMode === 'step2' ? (isDoorOpen ? 'ALARM' : 'DISARMED') : systemState}
                isDoorOpen={isDoorOpen}
                reedType={reedType}
                wifiConnected={wifiConnected}
                entryDelayLeft={entryDelayLeft}
                entryDelayTotal={entryDelayTotal}
                redLedOn={redLedOn}
                greenLedOn={greenLedOn}
                buzzerOn={buzzerOn}
                debounceActive={debounceActive}
                lastTelegramMsg={lastTelegramMsg}
                onToggleDoor={handleToggleDoor}
                onPressButton={handlePressButton}
              />
            </div>

            {/* Right Control & Event Log Deck (~35%) */}
            <aside className="xl:col-span-4 space-y-6">
              {/* Hardware Controls */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Hardware Controls
                  </h2>
                  <button
                    onClick={() => setAudioEnabled((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                    title="Toggle Web Audio buzzer tone"
                  >
                    {audioEnabled ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-sky-600" />
                        <span>Buzzer Sound: On</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                        <span>Buzzer Sound: Off</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Firmware Mode Selector */}
                <div>
                  <div className="text-xs font-medium text-slate-600 mb-2">
                    Firmware Mode
                  </div>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      onClick={() => {
                        setSimMode('step2');
                        setSystemState('DISARMED');
                      }}
                      className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        simMode === 'step2'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Step 2 Direct
                    </button>
                    <button
                      onClick={() => setSimMode('full')}
                      className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        simMode === 'full'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Full State Machine
                    </button>
                  </div>
                </div>

                {/* Primary Physical Input Buttons */}
                <div className="space-y-2.5">
                  <button
                    onClick={handleToggleDoor}
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isDoorOpen
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-sky-600 hover:bg-sky-700 text-white'
                    }`}
                  >
                    {isDoorOpen ? 'Close Door (Align Magnet)' : 'Open Door (Trigger Reed)'}
                  </button>

                  {simMode === 'full' && (
                    <button
                      onClick={handlePressButton}
                      className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                    >
                      {systemState === 'DISARMED'
                        ? 'Arm System (Press GPIO 26)'
                        : 'Disarm / Silence (Press GPIO 26)'}
                    </button>
                  )}

                  <button
                    onClick={handleTestBounce}
                    className="w-full py-2 px-4 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                  >
                    Simulate Contact Bounce (50 ms Filter)
                  </button>
                </div>

                {/* Parameters: Entry Delay, Reed Switch Type, Wi-Fi */}
                <div className="pt-3 border-t border-slate-200 space-y-4">
                  {simMode === 'full' && (
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <label htmlFor="entry-delay-slider" className="font-medium text-slate-700">
                          Entry Delay Window
                        </label>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {entryDelayTotal} s
                        </span>
                      </div>
                      <input
                        id="entry-delay-slider"
                        type="range"
                        min={5}
                        max={20}
                        step={5}
                        value={entryDelayTotal}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setEntryDelayTotal(val);
                          if (systemState !== 'ENTRY_DELAY') {
                            setEntryDelayLeft(val);
                          }
                        }}
                        className="w-full accent-sky-600 cursor-pointer"
                      />
                      <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-0.5">
                        <span>5s</span>
                        <span>10s</span>
                        <span>15s</span>
                        <span>20s</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-700">
                      Reed Switch Logic
                    </span>
                    <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                      {(['NO', 'NC'] as ReedType[]).map((type) => (
                        <button
                          key={type}
                          onClick={() => setReedType(type)}
                          className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                            reedType === type
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>

                  {simMode === 'full' && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-700">
                        Home Wi-Fi Status
                      </span>
                      <button
                        onClick={() => setWifiConnected((w) => !w)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                          wifiConnected
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-800'
                        }`}
                      >
                        {wifiConnected ? 'Connected' : 'Disconnected'}
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* Event Log */}
              <section className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Event Log
                  </h3>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {eventLog.length} events
                  </span>
                </div>

                <div className="mt-3 space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {eventLog.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-slate-800">{entry.type}</span>
                        <span className="text-slate-400 tabular-nums">{entry.timestamp}</span>
                      </div>
                      <p className="text-slate-600 mt-0.5 leading-snug">{entry.detail}</p>
                    </div>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        )}

        {activeTab === 'wiring' && <WiringView />}
        {activeTab === 'code' && <CodeView />}
        {activeTab === 'viva' && <VivaView />}
      </main>
    </div>
  );
}
