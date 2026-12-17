import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  CODE_CONCEPTS,
  STEP2_ARDUINO_SKETCH,
  STEP3_ARDUINO_SKETCH,
  STEP4_ARDUINO_SKETCH,
  STEP5_ARDUINO_SKETCH,
} from '../data/projectData';

export const CodeView: React.FC = () => {
  const [selectedStep, setSelectedStep] = useState<'step2' | 'step3' | 'step4' | 'step5'>('step5');
  const [copied, setCopied] = useState(false);
  const [activeConceptId, setActiveConceptId] = useState<string>(CODE_CONCEPTS[0].id);

  const activeSketch =
    selectedStep === 'step5'
      ? STEP5_ARDUINO_SKETCH
      : selectedStep === 'step4'
      ? STEP4_ARDUINO_SKETCH
      : selectedStep === 'step3'
      ? STEP3_ARDUINO_SKETCH
      : STEP2_ARDUINO_SKETCH;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeSketch);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Code Panel */}
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {selectedStep === 'step5'
                ? 'Step 5 Sketch · Persistent Event Logging (LittleFS)'
                : selectedStep === 'step4'
                ? 'Step 4 Sketch · Wi-Fi + Telegram Alert'
                : selectedStep === 'step3'
                ? 'Step 3 Sketch · State Machine & Entry Delay'
                : 'Step 2 Sketch · Reed Switch to Buzzer & LEDs'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Arduino IDE (C++) · ESP32 Dev Module · 115200 baud Serial Monitor
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['step2', 'step3', 'step4', 'step5'] as const).map((stepKey, idx) => (
                <button
                  key={stepKey}
                  onClick={() => setSelectedStep(stepKey)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    selectedStep === stepKey
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Step {idx + 2}
                </button>
              ))}
            </div>

            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Sketch</span>
                </>
              )}
            </button>
          </div>
        </div>

        <pre className="p-5 bg-slate-950 text-slate-100 text-xs leading-relaxed overflow-x-auto font-mono max-h-[600px]">
          <code>{activeSketch}</code>
        </pre>
      </section>

      {/* Concept Breakdown Deck */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Key Firmware Concepts
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Select a concept to review how it works in your ESP32 firmware.
          </p>

          <div className="mt-4 space-y-2.5">
            {CODE_CONCEPTS.map((concept) => {
              const isOpen = concept.id === activeConceptId;
              return (
                <button
                  key={concept.id}
                  onClick={() => setActiveConceptId(concept.id)}
                  className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                    isOpen
                      ? 'bg-sky-50 border-sky-200'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    {concept.title}
                  </div>
                  <div className="text-[11px] font-mono text-sky-700 mt-1 truncate">
                    {concept.codeRef}
                  </div>
                  {isOpen && (
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                      {concept.explanation}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
};
