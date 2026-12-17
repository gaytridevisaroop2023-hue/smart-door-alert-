import React, { useState } from 'react';
import { PIN_MAPPINGS } from '../data/projectData';

export const WiringView: React.FC = () => {
  const [selectedPinId, setSelectedPinId] = useState<string>('reed');

  const selectedPin =
    PIN_MAPPINGS.find((item) => item.id === selectedPinId) ?? PIN_MAPPINGS[0];

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Step 1: Pin Mapping Table
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Select any row to inspect the viva justification for that GPIO assignment.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            ESP32 DevKit · 3.3V Logic
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3 pr-4">Component</th>
                <th className="py-3 px-4">Component Pins</th>
                <th className="py-3 px-4">ESP32 Pin</th>
                <th className="py-3 px-4">Pin Mode</th>
                <th className="py-3 pl-4">Function</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {PIN_MAPPINGS.map((row) => {
                const isSelected = row.id === selectedPinId;
                return (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedPinId(row.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3.5 pr-4 font-semibold text-slate-900">
                      {row.component}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 text-xs font-mono">
                      {row.componentPin}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-sky-700 tabular-nums">
                      {row.espPin}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                      {row.mode}
                    </td>
                    <td className="py-3.5 pl-4 text-slate-600 text-xs leading-relaxed">
                      {row.purpose}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Selected pin viva explanation */}
        <div className="mt-5 rounded-lg bg-slate-50 border border-slate-200 p-4">
          <div className="text-xs font-semibold text-slate-700">
            Engineering Rationale · {selectedPin.component} (GPIO {selectedPin.gpioNum})
          </div>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            {selectedPin.vivaReason}
          </p>
        </div>
      </section>

      {/* Resistor Math & Breadboard Checklist */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900">
            220 Ω LED Resistor Calculation
          </h3>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            ESP32 GPIO pins output 3.3V and should stay well below 12–20 mA continuous current per pin.
          </p>
          <div className="mt-4 rounded-lg bg-slate-900 text-slate-100 p-4 font-mono text-xs space-y-1.5">
            <div>V_gpio = 3.3 V · V_led ≈ 2.0 V</div>
            <div>I_led  = (3.3 V - 2.0 V) / 220 Ω = 5.9 mA</div>
            <div className="text-emerald-400">Result: Safe GPIO load with clear brightness</div>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900">
            Breadboard Assembly Checks
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
            <li>
              <span className="font-semibold text-slate-900">4-Pin Push Button:</span>{' '}
              Place across the center breadboard trench or use diagonal opposite corners so internally shorted pins don’t keep GPIO 26 permanently LOW.
            </li>
            <li>
              <span className="font-semibold text-slate-900">LED Polarity:</span>{' '}
              Long leg (+) connects to the 220 Ω resistor; short leg / flat edge (-) goes to the GND rail.
            </li>
            <li>
              <span className="font-semibold text-slate-900">Reed Switch:</span>{' '}
              Non-polarized—either wire can connect to GPIO 27 and the other to GND.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
};
