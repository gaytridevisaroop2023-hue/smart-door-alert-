import React from 'react';
import { BellRing, Lock, ShieldAlert, ShieldCheck, Timer, Wifi, WifiOff } from 'lucide-react';
import { ReedType, SystemState } from '../types';

interface HardwareStageProps {
  systemState: SystemState;
  isDoorOpen: boolean;
  reedType: ReedType;
  wifiConnected: boolean;
  entryDelayLeft: number;
  entryDelayTotal: number;
  redLedOn: boolean;
  greenLedOn: boolean;
  buzzerOn: boolean;
  debounceActive: boolean;
  lastTelegramMsg: { time: string; delivered: boolean; text: string } | null;
  onToggleDoor: () => void;
  onPressButton: () => void;
}

const STATE_FLOW: { id: SystemState; label: string; hint: string }[] = [
  { id: 'DISARMED', label: 'DISARMED', hint: 'Green LED ON · Safe' },
  { id: 'ARMED', label: 'ARMED', hint: 'Monitoring GPIO 27' },
  { id: 'ENTRY_DELAY', label: 'ENTRY_DELAY', hint: 'Disarm window active' },
  { id: 'ALARM', label: 'ALARM', hint: 'Buzzer + Telegram alert' },
];

export const HardwareStage: React.FC<HardwareStageProps> = ({
  systemState,
  isDoorOpen,
  reedType,
  wifiConnected,
  entryDelayLeft,
  entryDelayTotal,
  redLedOn,
  greenLedOn,
  buzzerOn,
  debounceActive,
  lastTelegramMsg,
  onToggleDoor,
  onPressButton,
}) => {
  // Compute GPIO 27 electrical voltage level based on NO vs NC switch type
  const reedPinHigh = reedType === 'NO' ? isDoorOpen : !isDoorOpen;
  const reedVoltage = reedPinHigh ? 'HIGH (3.3V)' : 'LOW (0V)';

  const stateBadge = () => {
    switch (systemState) {
      case 'DISARMED':
        return {
          icon: <ShieldCheck className="w-4 h-4 text-emerald-700" />,
          text: 'DISARMED — Green LED Active',
          classes: 'text-emerald-800 bg-emerald-50 border-emerald-200',
        };
      case 'ARMED':
        return {
          icon: <Lock className="w-4 h-4 text-sky-700" />,
          text: 'ARMED — Watching Reed Interrupt',
          classes: 'text-sky-800 bg-sky-50 border-sky-200',
        };
      case 'ENTRY_DELAY':
        return {
          icon: <Timer className="w-4 h-4 text-amber-700" />,
          text: `ENTRY_DELAY — Disarm within ${entryDelayLeft}s`,
          classes: 'text-amber-900 bg-amber-50 border-amber-200',
        };
      case 'ALARM':
        return {
          icon: <ShieldAlert className="w-4 h-4 text-red-700" />,
          text: 'ALARM — Local Siren Active',
          classes: 'text-red-800 bg-red-50 border-red-200',
        };
    }
  };

  const statusMeta = stateBadge();

  return (
    <div className="space-y-6">
      {/* Primary Interactive Hardware Stage */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Interactive Hardware Bench
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click the door leaf or tactile button directly, or use the controls on the right.
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold tabular-nums ${statusMeta.classes}`}
          >
            {statusMeta.icon}
            <span>{statusMeta.text}</span>
          </div>
        </div>

        {/* SVG Hardware Diagram */}
        <div className="mt-5 bg-slate-50 border border-slate-200 rounded-lg p-4 overflow-x-auto">
          <svg
            viewBox="0 0 820 340"
            className="w-full h-auto min-w-[620px]"
            role="img"
            aria-label="Interactive ESP32 Smart Door Alert Circuit Diagram"
          >
            {/* Subtle engineering grid */}
            <defs>
              <pattern id="benchGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path
                  d="M 24 0 L 0 0 0 24"
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="0.7"
                />
              </pattern>
            </defs>
            <rect width="820" height="340" fill="url(#benchGrid)" rx="6" />

            {/* Connection Wires (SVG paths) */}
            {/* GPIO 27 -> Reed Switch */}
            <path
              d="M 330 115 L 250 115 L 250 165 L 205 165"
              fill="none"
              stroke={reedPinHigh ? '#0284c7' : '#64748b'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* GPIO 26 -> Push Button */}
            <path
              d="M 330 155 L 245 155 L 245 270 L 205 270"
              fill="none"
              stroke="#475569"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* GPIO 25 -> Active Buzzer */}
            <path
              d="M 490 115 L 590 115 L 590 85 L 635 85"
              fill="none"
              stroke={buzzerOn ? '#dc2626' : '#64748b'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* GPIO 32 -> Red LED (via 220R) */}
            <path
              d="M 490 155 L 635 155"
              fill="none"
              stroke={redLedOn ? '#dc2626' : '#64748b'}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {/* GPIO 33 -> Green LED (via 220R) */}
            <path
              d="M 490 195 L 590 195 L 590 250 L 635 250"
              fill="none"
              stroke={greenLedOn ? '#059669' : '#64748b'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* LEFT ZONE: Door Frame + Magnetic Reed Switch (Clickable) */}
            <g
              onClick={onToggleDoor}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={isDoorOpen ? 'Close Door' : 'Open Door'}
            >
              <rect
                x="24"
                y="24"
                width="186"
                height="182"
                rx="8"
                fill="#ffffff"
                stroke="#cbd5e1"
                strokeWidth="1.5"
              />
              <text x="38" y="46" fontSize="11" fontWeight="600" fill="#475569">
                DOOR &amp; REED SWITCH
              </text>
              <text x="38" y="61" fontSize="10" fill="#64748b">
                Click door to {isDoorOpen ? 'close' : 'open'}
              </text>

              {/* Door Frame */}
              <rect
                x="44"
                y="76"
                width="110"
                height="112"
                rx="4"
                fill="#f1f5f9"
                stroke="#94a3b8"
                strokeWidth="1.5"
              />
              {/* Swinging Door Leaf */}
              <g
                style={{
                  transformOrigin: '48px 184px',
                  transform: isDoorOpen ? 'perspective(400px) rotateY(-38deg)' : 'none',
                  transition: 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                <rect
                  x="48"
                  y="80"
                  width="102"
                  height="104"
                  rx="2"
                  fill={isDoorOpen ? '#fef2f2' : '#ecfdf5'}
                  stroke={isDoorOpen ? '#dc2626' : '#059669'}
                  strokeWidth="2"
                />
                {/* Door handle */}
                <circle cx="136" cy="134" r="4" fill="#475569" />
                {/* Magnet attached to door */}
                <rect
                  x="136"
                  y="94"
                  width="10"
                  height="20"
                  rx="2"
                  fill="#0f172a"
                />
                <text
                  x="98"
                  y="138"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={isDoorOpen ? '#b91c1c' : '#047857'}
                >
                  {isDoorOpen ? 'OPEN' : 'CLOSED'}
                </text>
              </g>

              {/* Fixed Reed Switch housing on right jamb */}
              <rect
                x="159"
                y="94"
                width="12"
                height="24"
                rx="2"
                fill="#334155"
              />
              <text x="159" y="132" fontSize="9" fontWeight="600" fill="#334155">
                REED
              </text>
              <text
                x="158"
                y="178"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill={reedPinHigh ? '#0284c7' : '#475569'}
              >
                {reedVoltage}
              </text>
            </g>

            {/* LEFT BOTTOM: Tactile Arm/Disarm Push Button (Clickable) */}
            <g
              onClick={onPressButton}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Press Arm or Disarm Push Button"
            >
              <rect
                x="24"
                y="222"
                width="186"
                height="94"
                rx="8"
                fill="#ffffff"
                stroke="#cbd5e1"
                strokeWidth="1.5"
              />
              <text x="38" y="244" fontSize="11" fontWeight="600" fill="#475569">
                ARM / DISARM BUTTON
              </text>
              <rect
                x="44"
                y="256"
                width="146"
                height="42"
                rx="6"
                fill="#f8fafc"
                stroke="#94a3b8"
                strokeWidth="1.2"
              />
              <circle cx="72" cy="277" r="12" fill="#0f172a" />
              <circle cx="72" cy="277" r="6" fill="#38bdf8" />
              <text x="94" y="274" fontSize="11" fontWeight="600" fill="#0f172a">
                Press GPIO 26
              </text>
              <text x="94" y="289" fontSize="9.5" fill="#64748b">
                {systemState === 'DISARMED' ? 'Click to Arm' : 'Click to Disarm'}
              </text>
            </g>

            {/* CENTER: ESP32 DevKit Board */}
            <g>
              <rect
                x="330"
                y="34"
                width="160"
                height="272"
                rx="10"
                fill="#1e293b"
                stroke="#0f172a"
                strokeWidth="2"
              />
              {/* Metal RF Shield (ESP-WROOM-32) */}
              <rect
                x="355"
                y="50"
                width="110"
                height="78"
                rx="4"
                fill="#cbd5e1"
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <text
                x="410"
                y="84"
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#1e293b"
              >
                ESP-WROOM-32
              </text>
              <text
                x="410"
                y="101"
                textAnchor="middle"
                fontSize="9"
                fontFamily="IBM Plex Mono, monospace"
                fill="#475569"
              >
                {wifiConnected ? 'Wi-Fi: UP' : 'Wi-Fi: DOWN'}
              </text>

              {/* Left GPIO Pins */}
              <circle cx="336" cy="115" r="5" fill={reedPinHigh ? '#38bdf8' : '#94a3b8'} />
              <text
                x="348"
                y="119"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#f8fafc"
              >
                GPIO 27
              </text>

              <circle cx="336" cy="155" r="5" fill="#94a3b8" />
              <text
                x="348"
                y="159"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#f8fafc"
              >
                GPIO 26
              </text>

              {/* Right GPIO Pins */}
              <circle cx="484" cy="115" r="5" fill={buzzerOn ? '#f87171' : '#94a3b8'} />
              <text
                x="472"
                y="119"
                textAnchor="end"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#f8fafc"
              >
                GPIO 25
              </text>

              <circle cx="484" cy="155" r="5" fill={redLedOn ? '#f87171' : '#94a3b8'} />
              <text
                x="472"
                y="159"
                textAnchor="end"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#f8fafc"
              >
                GPIO 32
              </text>

              <circle cx="484" cy="195" r="5" fill={greenLedOn ? '#34d399' : '#94a3b8'} />
              <text
                x="472"
                y="199"
                textAnchor="end"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fill="#f8fafc"
              >
                GPIO 33
              </text>

              {/* Debounce status readout inside ESP32 */}
              <rect x="348" y="224" width="124" height="44" rx="5" fill="#0f172a" />
              <text
                x="410"
                y="243"
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="IBM Plex Mono, monospace"
                fill="#94a3b8"
              >
                ISR + DEBOUNCE
              </text>
              <text
                x="410"
                y="259"
                textAnchor="middle"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill={debounceActive ? '#fbbf24' : '#38bdf8'}
              >
                {debounceActive ? 'SETTLING 50ms' : systemState}
              </text>

              {/* Micro-USB connector */}
              <rect x="388" y="286" width="44" height="20" rx="2" fill="#94a3b8" />
            </g>

            {/* RIGHT TOP: Active Buzzer */}
            <g>
              <rect
                x="635"
                y="28"
                width="162"
                height="86"
                rx="8"
                fill="#ffffff"
                stroke={buzzerOn ? '#dc2626' : '#cbd5e1'}
                strokeWidth={buzzerOn ? '2' : '1.5'}
              />
              <circle
                cx="672"
                cy="71"
                r="22"
                fill={buzzerOn ? '#fee2e2' : '#f1f5f9'}
                stroke={buzzerOn ? '#dc2626' : '#64748b'}
                strokeWidth="2"
              />
              <circle cx="672" cy="71" r="6" fill="#0f172a" />
              {buzzerOn && (
                <path
                  d="M 700 57 Q 710 71 700 85 M 708 50 Q 722 71 708 92"
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
              <text x="724" y="60" fontSize="11" fontWeight="600" fill="#0f172a">
                Active Buzzer
              </text>
              <text
                x="724"
                y="78"
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill={buzzerOn ? '#dc2626' : '#64748b'}
              >
                {buzzerOn ? 'SOUNDING' : 'SILENT'}
              </text>
              <text x="724" y="94" fontSize="9.5" fill="#64748b">
                GPIO 25
              </text>
            </g>

            {/* RIGHT MIDDLE: Red LED + 220R */}
            <g>
              <rect
                x="635"
                y="128"
                width="162"
                height="78"
                rx="8"
                fill="#ffffff"
                stroke={redLedOn ? '#dc2626' : '#cbd5e1'}
                strokeWidth={redLedOn ? '2' : '1.5'}
              />
              {/* 220 ohm resistor glyph */}
              <rect x="647" y="161" width="22" height="10" rx="2" fill="#fde68a" stroke="#b45309" />
              <text x="646" y="185" fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#64748b">
                220Ω
              </text>
              <circle
                cx="692"
                cy="166"
                r="14"
                fill={redLedOn ? '#ef4444' : '#e2e8f0'}
                stroke={redLedOn ? '#b91c1c' : '#94a3b8'}
                strokeWidth="1.5"
              />
              <text x="720" y="156" fontSize="11" fontWeight="600" fill="#0f172a">
                Red LED
              </text>
              <text
                x="720"
                y="174"
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill={redLedOn ? '#dc2626' : '#64748b'}
              >
                {redLedOn ? 'ON' : 'OFF'}
              </text>
              <text x="720" y="190" fontSize="9.5" fill="#64748b">
                GPIO 32
              </text>
            </g>

            {/* RIGHT BOTTOM: Green LED + 220R */}
            <g>
              <rect
                x="635"
                y="220"
                width="162"
                height="78"
                rx="8"
                fill="#ffffff"
                stroke={greenLedOn ? '#059669' : '#cbd5e1'}
                strokeWidth={greenLedOn ? '2' : '1.5'}
              />
              <rect x="647" y="253" width="22" height="10" rx="2" fill="#fde68a" stroke="#b45309" />
              <text x="646" y="277" fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#64748b">
                220Ω
              </text>
              <circle
                cx="692"
                cy="258"
                r="14"
                fill={greenLedOn ? '#10b981' : '#e2e8f0'}
                stroke={greenLedOn ? '#047857' : '#94a3b8'}
                strokeWidth="1.5"
              />
              <text x="720" y="248" fontSize="11" fontWeight="600" fill="#0f172a">
                Green LED
              </text>
              <text
                x="720"
                y="266"
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill={greenLedOn ? '#059669' : '#64748b'}
              >
                {greenLedOn ? 'ON' : 'OFF'}
              </text>
              <text x="720" y="282" fontSize="9.5" fill="#64748b">
                GPIO 33
              </text>
            </g>
          </svg>
        </div>
      </section>

      {/* State Machine Progression + Telegram Alert Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Firmware State Machine
            </h3>
            {systemState === 'ENTRY_DELAY' && (
              <span className="text-xs font-mono font-semibold text-amber-700 tabular-nums">
                Countdown: {entryDelayLeft}s / {entryDelayTotal}s
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {STATE_FLOW.map((step) => {
              const active = systemState === step.id;
              return (
                <div
                  key={step.id}
                  className={`rounded-lg border p-3 transition-colors ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="text-xs font-mono font-semibold">{step.label}</div>
                  <div
                    className={`text-[11px] mt-1 leading-snug ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {step.hint}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-slate-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Telegram Bot Preview
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              {wifiConnected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Wi-Fi Connected</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-red-600" />
                  <span>Wi-Fi Offline</span>
                </>
              )}
            </span>
          </div>

          {lastTelegramMsg ? (
            <div
              className={`rounded-lg border p-3 text-xs ${
                lastTelegramMsg.delivered
                  ? 'bg-sky-50 border-sky-200 text-slate-800'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[11px] text-slate-500 mb-1">
                <span>@SmartDoorAlertBot</span>
                <span className="tabular-nums">{lastTelegramMsg.time}</span>
              </div>
              <p className="font-medium leading-relaxed">{lastTelegramMsg.text}</p>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 leading-relaxed">
              Arm the system and open the door to trigger an entry delay and timestamped Telegram alert.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
