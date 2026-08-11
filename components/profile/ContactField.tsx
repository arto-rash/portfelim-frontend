"use client";

/**
 * One contact channel. Shared by the profile editor and the onboarding wizard so
 * the two cannot drift into looking like different products.
 */
export function ContactField({
  labelText,
  value,
  onChange,
  required = false,
}: {
  labelText: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-24 shrink-0 text-sm text-slate-600">
        {labelText}
        {required && <span className="text-rose-500"> *</span>}
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-brand-500"
      />
    </label>
  );
}
