import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import type { LangMode } from '../types';

export function SubSectionCard({
  title,
  subtitle,
  icon: Icon,
  children,
  badge,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  badge?: string;
}) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {Icon && (
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200/70 text-teal-700 flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" />
            </div>
          )}
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
        </div>
        {badge && (
          <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600 shrink-0">
            {badge}
          </span>
        )}
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </section>
  );
}

export function QuestionRow({
  num,
  en,
  ar,
  langMode,
  required,
  badge,
  children,
}: {
  num?: string;
  en: string;
  ar?: string;
  langMode: LangMode;
  required?: boolean;
  badge?: string;
  children: React.ReactNode;
}) {
  const isArOnly = langMode === 'ar';
  return (
    <div className="py-5 px-6" dir={isArOnly ? 'rtl' : 'ltr'}>
      <div className="mb-3 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {num && (
              <span
                dir="ltr"
                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-bold tracking-tight"
              >
                {num}
              </span>
            )}
            {!isArOnly ? (
              <label className="text-sm font-semibold text-slate-900 leading-snug">
                {en} {required && <span className="text-rose-500 ml-0.5">*</span>}
              </label>
            ) : (
              <label className="text-base font-semibold text-slate-900 leading-snug">
                {ar || en} {required && <span className="text-rose-500 mr-0.5">*</span>}
              </label>
            )}
          </div>
          {badge && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
              <ShieldCheck className="w-3 h-3" /> {badge}
            </span>
          )}
        </div>

        {langMode === 'both' && ar && (
          <div
            dir="rtl"
            className="bg-teal-50/50 border-r-2 border-teal-500 px-3 py-1.5 rounded-lg text-right text-sm text-teal-900 leading-relaxed"
          >
            {ar}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

export function ConditionalCallout({
  children,
  title,
}: {
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <div className="mt-4 pl-4 border-l-2 border-teal-400 bg-slate-50/80 rounded-r-xl p-4 space-y-4">
      {title && <div className="text-xs font-bold uppercase tracking-wider text-teal-800">{title}</div>}
      {children}
    </div>
  );
}

export interface ChoiceOption {
  val: string | number;
  en: string;
  ar?: string;
}

export function ChoiceGrid({
  options,
  value,
  onChange,
  langMode,
  multi = false,
  cols = 2,
  disabled = false,
}: {
  options: ChoiceOption[];
  value: any;
  onChange: (val: any) => void;
  langMode: LangMode;
  multi?: boolean;
  cols?: number;
  disabled?: boolean;
}) {
  const isSelected = (v: string | number) =>
    multi ? Array.isArray(value) && value.includes(v) : String(value) === String(v);
  const handleSelect = (v: string | number) => {
    if (disabled) return;
    if (multi) {
      const arr = Array.isArray(value) ? [...value] : [];
      if (arr.includes(v)) onChange(arr.filter((x) => x !== v));
      else onChange([...arr, v]);
    } else {
      onChange(v);
    }
  };

  const colClass =
    cols === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : cols === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : cols === 1
      ? 'grid-cols-1'
      : 'grid-cols-1 sm:grid-cols-2';

  return (
    <div className={`grid ${colClass} gap-2.5`}>
      {options.map((opt) => {
        const val = opt.val;
        const en = opt.en;
        const ar = opt.ar || '';
        const active = isSelected(val);
        return (
          <button
            key={String(val)}
            type="button"
            disabled={disabled}
            onClick={() => handleSelect(val)}
            className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-all flex items-center gap-3 disabled:opacity-60 disabled:cursor-not-allowed ${
              active
                ? 'bg-teal-50/90 border-teal-600 text-teal-950 ring-1 ring-teal-600/20'
                : 'bg-white border-slate-200 text-slate-700 hover:border-teal-400 hover:bg-slate-50/60'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition ${
                active ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 bg-white'
              }`}
            >
              {active && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <div className="flex-1 min-w-0">
              {(langMode !== 'ar' || !ar) && (
                <div
                  dir="ltr"
                  className={`text-sm font-medium leading-tight ${
                    langMode === 'ar' && !ar ? 'font-semibold text-right' : ''
                  } ${active ? 'text-teal-950 font-semibold' : 'text-slate-800'}`}
                >
                  {en}
                </div>
              )}
              {(langMode === 'both' || langMode === 'ar') && ar && (
                <div
                  dir="rtl"
                  className={`leading-tight ${
                    langMode === 'ar'
                      ? 'text-sm font-semibold text-right'
                      : 'text-xs text-slate-500 mt-0.5 text-right'
                  } ${active && langMode !== 'ar' ? 'text-teal-800' : ''}`}
                >
                  {ar}
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function YesNoChoice({
  value,
  onChange,
  langMode,
  disabled = false,
}: {
  value: any;
  onChange: (val: number) => void;
  langMode: LangMode;
  disabled?: boolean;
}) {
  return (
    <ChoiceGrid
      cols={2}
      langMode={langMode}
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={[
        { val: 1, en: 'Yes', ar: 'نعم' },
        { val: 0, en: 'No', ar: 'لا' },
      ]}
    />
  );
}
