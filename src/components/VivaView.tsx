import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { PROJECT_STEPS, VIVA_QUESTIONS } from '../data/projectData';

export const VivaView: React.FC = () => {
  const [openId, setOpenId] = useState<string>(VIVA_QUESTIONS[0].id);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Viva Questions */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          BSCS Viva Defense Questions
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Practice explaining interrupt safety, debouncing, and offline alarm reliability.
        </p>

        <div className="mt-5 space-y-3">
          {VIVA_QUESTIONS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className="border border-slate-200 rounded-lg overflow-hidden"
              >
                <button
                  onClick={() => setOpenId(isOpen ? '' : item.id)}
                  className="w-full flex items-center justify-between gap-4 p-4 text-left bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-sky-700">
                      {item.topic}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {item.question}
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="p-4 bg-white border-t border-slate-200 text-sm text-slate-600 leading-relaxed">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 7-Step Build Roadmap */}
      <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-base font-semibold text-slate-900">
          Project Build Roadmap
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Confirmed step-by-step delivery schedule.
        </p>

        <ol className="mt-5 space-y-3">
          {PROJECT_STEPS.map((step) => {
            const statusText =
              step.status === 'completed'
                ? 'Done'
                : step.status === 'current'
                ? 'In Progress'
                : 'Next';

            return (
              <li
                key={step.stepNumber}
                className={`rounded-lg border p-3.5 ${
                  step.status === 'current'
                    ? 'bg-sky-50/70 border-sky-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    0{step.stepNumber}. {step.title}
                  </span>
                  <span
                    className={`text-[11px] font-mono font-semibold ${
                      step.status === 'completed'
                        ? 'text-emerald-700'
                        : step.status === 'current'
                        ? 'text-sky-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {statusText}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {step.summary}
                </p>
              </li>
            );
          })}
        </ol>
      </aside>
    </div>
  );
};
