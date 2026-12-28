"use client";

import { BarChart3, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Button,
  FormField,
  Input,
  Select,
} from "@/components/admin/ui";
import { formatShortDate } from "@/lib/admin-format";
import type { LabTestResult, PatientDocument } from "@/lib/admin-types";

type LabResultsComparisonPanelProps = {
  labReports: PatientDocument[];
  isArchived: boolean;
  onSaveTestResult: (reportId: string, result: LabTestResult) => void;
};

export function LabResultsComparisonPanel({
  labReports,
  isArchived,
  onSaveTestResult,
}: LabResultsComparisonPanelProps) {
  const [selectedReportId, setSelectedReportId] = useState(
    labReports[0]?.id ?? "",
  );
  const [testName, setTestName] = useState("");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("");
  const [referenceRange, setReferenceRange] = useState("");
  const [error, setError] = useState("");

  // Build comparable series strictly where testName + unit match!
  const comparableSeries = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        testName: string;
        unit: string;
        referenceRange: string;
        points: Array<{ date: string; label: string; value: number; reportId: string }>;
      }
    >();

    for (const rep of labReports) {
      for (const r of rep.testResults ?? []) {
        const cleanName = r.testName.trim();
        const cleanUnit = r.unit.trim();
        if (!cleanName || !cleanUnit) continue;
        const key = `${cleanName.toLowerCase()}::${cleanUnit.toLowerCase()}`;
        const existing = groups.get(key) ?? {
          key,
          testName: cleanName,
          unit: cleanUnit,
          referenceRange: r.referenceRange,
          points: [],
        };
        existing.points.push({
          date: rep.date,
          label: formatShortDate(rep.date),
          value: r.value,
          reportId: rep.id,
        });
        groups.set(key, existing);
      }
    }

    return Array.from(groups.values())
      .map((g) => ({
        ...g,
        points: g.points.sort((a, b) => a.date.localeCompare(b.date)),
      }))
      .sort((a, b) => b.points.length - a.points.length || a.testName.localeCompare(b.testName));
  }, [labReports]);

  const [selectedSeriesKey, setSelectedSeriesKey] = useState("");
  const activeSeries =
    comparableSeries.find((s) => s.key === selectedSeriesKey) ??
    comparableSeries[0] ??
    null;

  const handleAddResult = () => {
    const targetId = selectedReportId || labReports[0]?.id;
    if (!targetId) {
      setError("Upload a lab report first to attach test results.");
      return;
    }
    if (!testName.trim()) {
      setError("Enter the test parameter name.");
      return;
    }
    const numeric = Number(value);
    if (!value.trim() || !Number.isFinite(numeric)) {
      setError("Enter a valid numeric test value.");
      return;
    }
    if (!unit.trim()) {
      setError("Enter the measurement unit (e.g. g/dL, mg/dL, %).");
      return;
    }

    onSaveTestResult(targetId, {
      id: `tr-${Date.now()}`,
      testName: testName.trim(),
      value: numeric,
      unit: unit.trim(),
      referenceRange: referenceRange.trim() || "As per lab report",
    });
    setTestName("");
    setValue("");
    setUnit("");
    setReferenceRange("");
    setError("");
  };

  if (labReports.length === 0) return null;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Manual Result Entry */}
      <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-5">
        <h4 className="text-[14px] font-semibold text-[#162123]">
          Enter Lab Test Result
        </h4>
        <p className="mt-0.5 text-[12px] text-[#647175]">
          Record exact numeric values with report-provided reference ranges. No
          automated diagnosis or interpretation is generated.
        </p>

        <div className="mt-4 space-y-3">
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#f5c2c0] bg-[#fef3f2] px-3 py-2 text-[12px] text-[#b42318]"
            >
              {error}
            </p>
          )}
          <FormField label="Target Lab Report" htmlFor="lr-report">
            <Select
              id="lr-report"
              value={selectedReportId || labReports[0]?.id || ""}
              disabled={isArchived}
              onChange={(e) => setSelectedReportId(e.target.value)}
              options={labReports.map((r) => ({
                value: r.id,
                label: `${r.name} (${r.date})`,
              }))}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Test Name" htmlFor="lr-name">
              <Input
                id="lr-name"
                disabled={isArchived}
                placeholder="e.g. Hemoglobin"
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
              />
            </FormField>
            <FormField label="Numeric Value" htmlFor="lr-val">
              <Input
                id="lr-val"
                type="number"
                step="0.01"
                disabled={isArchived}
                placeholder="e.g. 12.8"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Unit" htmlFor="lr-unit">
              <Input
                id="lr-unit"
                disabled={isArchived}
                placeholder="e.g. g/dL"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </FormField>
            <FormField label="Report Ref. Range" htmlFor="lr-ref">
              <Input
                id="lr-ref"
                disabled={isArchived}
                placeholder="e.g. 12.0–15.5"
                value={referenceRange}
                onChange={(e) => setReferenceRange(e.target.value)}
              />
            </FormField>
          </div>

          <div className="flex justify-end pt-1">
            <Button
              size="sm"
              icon={Plus}
              disabled={isArchived}
              onClick={handleAddResult}
            >
              Add Result
            </Button>
          </div>
        </div>
      </section>

      {/* Historical Matching-Unit Comparison */}
      <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-[14px] font-semibold text-[#162123]">
              <BarChart3 className="size-4 text-[#046c4b]" aria-hidden="true" />
              <span>Historical Test Comparison</span>
            </h4>
            <p className="mt-0.5 text-[12px] text-[#647175]">
              Compares recorded values only when test name and unit match.
            </p>
          </div>
          {comparableSeries.length > 0 && (
            <div className="w-[180px]">
              <Select
                aria-label="Select lab test to compare"
                value={activeSeries?.key ?? ""}
                onChange={(e) => setSelectedSeriesKey(e.target.value)}
                options={comparableSeries.map((s) => ({
                  value: s.key,
                  label: `${s.testName} (${s.unit})`,
                }))}
              />
            </div>
          )}
        </div>

        {!activeSeries ? (
          <p className="py-12 text-center text-[13px] text-[#6d7a7d]">
            Add structured test values to view historical comparisons.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={activeSeries.points}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef1f3" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#647175" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#647175" }} />
                  <Tooltip
                    formatter={(val) => [`${val} ${activeSeries.unit}`, activeSeries.testName]}
                    contentStyle={{
                      borderRadius: 10,
                      borderColor: "#dce3e1",
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#046c4b"
                    strokeWidth={2.2}
                    dot={{ r: 4, fill: "#046c4b" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fafbfb] px-3 py-2 text-[12px] text-[#526063]">
              <span>
                Report ref. range:{" "}
                <strong className="text-[#162123]">
                  {activeSeries.referenceRange} {activeSeries.unit}
                </strong>
              </span>
              <span className="tabular-nums">
                {activeSeries.points.length} reading
                {activeSeries.points.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
