/**
 * ScanForm — create or edit a scheduled scan. Covers the full ScanConfig plus
 * the schedule cadence, validated with Zod before submit. Renders inside the
 * Scans page (inline panel or modal).
 */
import { useMemo, useState } from "react";
import { z } from "zod";

import {
  SCHEDULE_OPTIONS,
  scheduledScanInputSchema,
  type ScheduledScan,
  type ScheduledScanInput,
} from "@/types";

const AREA_TYPES = ["county", "city", "outskirts", "radius"] as const;
const PROPERTY_TYPES = ["residential_land", "farm", "recreational", "timber"];

// Form-level schema: validate the flat fields, then assemble a ScanConfig.
// Cross-field rule (min<=max) is enforced with a refinement.
const formSchema = z
  .object({
    area_name: z.string().min(1, "Required"),
    area: z.string().min(1, "Required"),
    area_type: z.enum(AREA_TYPES),
    property_type: z.string().min(1),
    min_acres: z.number().positive("Must be > 0"),
    max_acres: z.number().positive("Must be > 0"),
    max_price: z.number().nonnegative("Must be ≥ 0"),
    discount_threshold: z.number().min(0).max(1),
    max_drive_time_min: z.number().positive().nullable(),
    schedule: z.enum(SCHEDULE_OPTIONS),
    enabled: z.boolean(),
  })
  .refine((v) => v.min_acres <= v.max_acres, {
    path: ["max_acres"],
    message: "Max acres must be ≥ min acres",
  });

type FormState = z.infer<typeof formSchema>;

function initialState(scan?: ScheduledScan): FormState {
  const c = scan?.config;
  return {
    area_name: c?.area_name ?? "",
    area: c?.area ?? "",
    area_type: (c?.area_type as (typeof AREA_TYPES)[number]) ?? "county",
    property_type: "residential_land",
    min_acres: c?.min_acres ?? 5,
    max_acres: c?.max_acres ?? 50,
    max_price: c?.max_price ?? 250_000,
    discount_threshold: c?.discount_threshold ?? 0.2,
    max_drive_time_min: c?.max_drive_time_min ?? 30,
    schedule: (scan?.schedule as (typeof SCHEDULE_OPTIONS)[number]) ?? "daily",
    enabled: scan?.enabled ?? true,
  };
}

export function ScanForm({
  scan,
  busy = false,
  onSubmit,
  onCancel,
}: {
  /** Present => edit mode; absent => create. */
  scan?: ScheduledScan;
  busy?: boolean;
  onSubmit: (input: ScheduledScanInput) => void;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => initialState(scan));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = Boolean(scan);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const outskirts = form.area_type === "outskirts";

  // Live-validate for inline error display without blocking typing.
  const parsed = useMemo(() => formSchema.safeParse(form), [form]);

  function submit() {
    const result = formSchema.safeParse(form);
    if (!result.success) {
      const map: Record<string, string> = {};
      for (const issue of result.error.issues) {
        map[String(issue.path[0])] = issue.message;
      }
      setErrors(map);
      return;
    }
    setErrors({});
    const v = result.data;
    const input: ScheduledScanInput = {
      scan_id: scan?.scan_id,
      schedule: v.schedule,
      enabled: v.enabled,
      config: {
        area_name: v.area_name,
        area: v.area,
        area_type: v.area_type,
        min_acres: v.min_acres,
        max_acres: v.max_acres,
        max_price: v.max_price,
        discount_threshold: v.discount_threshold,
        max_drive_time_min: outskirts ? v.max_drive_time_min : null,
        schedule: v.schedule,
      },
    };
    // Guard: ensure the assembled payload matches the wire schema too.
    const wire = scheduledScanInputSchema.safeParse(input);
    if (!wire.success) {
      setErrors({ area_name: "Invalid configuration" });
      return;
    }
    onSubmit(wire.data);
  }

  return (
    <div className="sheet p-5">
      <p className="eyebrow mb-4">{isEdit ? "Edit scan" : "New scheduled scan"}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Scan name" error={errors.area_name} span2>
          <input
            className={inputCls}
            value={form.area_name}
            placeholder="e.g. Smith County weekly"
            onChange={(e) => set("area_name", e.target.value)}
          />
        </Field>

        <Field label="Area" error={errors.area}>
          <input
            className={inputCls}
            value={form.area}
            placeholder="e.g. Smith County"
            onChange={(e) => set("area", e.target.value)}
          />
        </Field>

        <Field label="Area type">
          <select
            className={inputCls}
            value={form.area_type}
            onChange={(e) =>
              set("area_type", e.target.value as FormState["area_type"])
            }
          >
            {AREA_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Property type">
          <select
            className={inputCls}
            value={form.property_type}
            onChange={(e) => set("property_type", e.target.value)}
          >
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Schedule">
          <select
            className={inputCls}
            value={form.schedule}
            onChange={(e) =>
              set("schedule", e.target.value as FormState["schedule"])
            }
          >
            {SCHEDULE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Min acres" error={errors.min_acres}>
          <input
            type="number"
            min={0}
            className={inputCls}
            value={form.min_acres}
            onChange={(e) => set("min_acres", Number(e.target.value))}
          />
        </Field>

        <Field label="Max acres" error={errors.max_acres}>
          <input
            type="number"
            min={0}
            className={inputCls}
            value={form.max_acres}
            onChange={(e) => set("max_acres", Number(e.target.value))}
          />
        </Field>

        <Field label="Max price" error={errors.max_price} span2>
          <input
            type="number"
            min={0}
            step={5000}
            className={inputCls}
            value={form.max_price}
            onChange={(e) => set("max_price", Number(e.target.value))}
          />
        </Field>

        <Field
          label={`Discount threshold · ${Math.round(form.discount_threshold * 100)}%`}
          span2
        >
          <input
            type="range"
            min={0}
            max={0.6}
            step={0.05}
            value={form.discount_threshold}
            onChange={(e) => set("discount_threshold", Number(e.target.value))}
            className="w-full accent-stake"
          />
        </Field>

        {outskirts && (
          <Field
            label={`Max drive time · ${form.max_drive_time_min ?? 30} min`}
            span2
          >
            <input
              type="range"
              min={5}
              max={90}
              step={5}
              value={form.max_drive_time_min ?? 30}
              onChange={(e) => set("max_drive_time_min", Number(e.target.value))}
              className="w-full accent-stake"
            />
          </Field>
        )}

        <label className="flex cursor-pointer items-center gap-2 sm:col-span-2">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => set("enabled", e.target.checked)}
            className="h-4 w-4 accent-stake"
          />
          <span className="font-mono text-[11px] uppercase tracking-wide text-ink">
            Enabled (scheduler will run automatically)
          </span>
        </label>
      </div>

      <div className="mt-5 flex gap-2">
        {onCancel && (
          <button
            type="button"
            className="btn-quiet flex-1"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          className="btn-stake flex-[2]"
          onClick={submit}
          disabled={busy || !parsed.success}
          title={!parsed.success ? "Fix validation errors first" : undefined}
        >
          {busy ? "Saving…" : isEdit ? "Save changes" : "Create scan"}
        </button>
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-sm border border-parchment-line bg-parchment px-3 py-2 " +
  "font-mono text-sm text-ink placeholder:text-ink-faint focus:border-field";

function Field({
  label,
  error,
  span2 = false,
  children,
}: {
  label: string;
  error?: string;
  span2?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${span2 ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint">
        {label}
      </span>
      {children}
      {error && (
        <span className="mt-1 block font-mono text-[10px] text-rose-700">
          {error}
        </span>
      )}
    </label>
  );
}
