// Minimal CSV parser: handles quoted fields with embedded commas, good enough for the
// session-export shape EHRs typically produce. Not a full RFC4180 implementation.
export function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  function parseLine(line: string): string[] {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  const headers = parseLine(lines[0]);
  const rows = lines.slice(1).map(parseLine);
  return { headers, rows };
}

const STATUS_SYNONYMS: Record<string, string> = {
  completed: "completed",
  complete: "completed",
  attended: "completed",
  "no show": "no-show",
  "no-show": "no-show",
  noshow: "no-show",
  "late cancel": "late-cancel",
  "late-cancel": "late-cancel",
  "latecancel": "late-cancel",
  "client cancel": "client-cancel",
  "client-cancel": "client-cancel",
  "client cancelled": "client-cancel",
  "clinician cancel": "clinician-cancel",
  "clinician-cancel": "clinician-cancel",
  "provider cancel": "clinician-cancel",
};

export function normalizeStatus(raw: string): string | null {
  const key = raw.trim().toLowerCase();
  return STATUS_SYNONYMS[key] ?? null;
}
