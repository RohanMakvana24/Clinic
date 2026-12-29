export function Metrics({
  values,
}: {
  values: Record<string, string | number>;
}) {
  return (
    <div className="ph-metrics">
      {Object.entries(values).map(([label, value]) => (
        <div
          key={label}
          className="rounded-xl border border-[#dfe9e6] bg-white p-4 text-sm text-[#48615c]"
        >
          {label}
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
