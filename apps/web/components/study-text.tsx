import type { ReactNode } from "react";

function cells(line: string) {
  const trimmed = line.trim();
  return trimmed.startsWith("|") && trimmed.endsWith("|")
    ? trimmed
        .slice(1, -1)
        .split("|")
        .map((s) => s.trim())
    : [];
}

// Tables are plain text. Never insert HTML from models or uploaded documents.
export function StudyText({ text }: { text?: string | null }) {
  if (!text) return null;
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  for (let i = 0; i < lines.length;) {
    const start = i;
    const header = cells(lines[i]);
    if (header.length < 2) {
      do {
        i++;
      } while (i < lines.length && cells(lines[i]).length < 2);
      blocks.push(
        <p key={start} className="whitespace-pre-wrap wrap-anywhere">
          {lines.slice(start, i).join("\n")}
        </p>,
      );
      continue;
    }
    i++;
    const rows: string[][] = [];
    while (i < lines.length && cells(lines[i]).length >= 2)
      rows.push(cells(lines[i++]));
    if (!rows.length || rows.some((row) => row.length !== header.length)) {
      blocks.push(
        <p key={start} className="whitespace-pre-wrap">
          {lines.slice(start, i).join("\n")}
        </p>,
      );
      continue;
    }
    if (rows[0].every((c) => /^:?-{2,}:?$/.test(c))) rows.shift();
    const numeric = header.map(
      (title, j) =>
        /debit|debet|kredit|nominal|jumlah|harga|saldo|rupiah|\brp\b/i.test(
          title,
        ) || rows.every((row) => /^(?:Rp\s*)?[\d.,%()\s–—-]*$/i.test(row[j])),
    );

    blocks.push(
      <div
        key={start}
        className="my-3 overflow-x-auto rounded-xl border border-border bg-white focus-visible:outline-accent"
        role="region"
        aria-label={"Tabel " + header.join(", ")}
        tabIndex={0}
      >
        <table className="w-full text-left text-sm whitespace-normal tabular-nums">
          <thead className="bg-soft text-accent">
            <tr>
              {header.map((v, j) => (
                <th
                  key={j}
                  scope="col"
                  className={
                    "px-3 py-2 font-bold whitespace-nowrap " +
                    (numeric[j] ? "text-right" : "")
                  }
                >
                  {v}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, n) => (
              <tr key={n} className="border-t border-border even:bg-pale">
                {row.map((v, j) => (
                  <td
                    key={j}
                    className={
                      "px-3 py-2 align-top " +
                      (numeric[j]
                        ? "text-right whitespace-nowrap"
                        : "min-w-28 wrap-anywhere")
                    }
                  >
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
    );
  }
  return <div className="min-w-0 max-w-full leading-relaxed">{blocks}</div>;
}
