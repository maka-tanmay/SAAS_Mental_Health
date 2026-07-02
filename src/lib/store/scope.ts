import type { Clinician, Location, PracticeDataset, Team } from "@/lib/data/types";

export interface Identity {
  role: "owner" | "supervisor" | "clinician";
  clinicianId?: string;
  team?: Team;
}

export interface ScopeOptions {
  team?: Team | "all";
  location?: Location | "all";
}

// Clinicians the logged-in identity is permitted to see, further narrowed by any
// in-page team/location filter the user has selected.
export function getScopedClinicians(
  dataset: PracticeDataset,
  identity: Identity,
  opts: ScopeOptions = {},
): Clinician[] {
  let pool = dataset.clinicians.filter((c) => c.active);

  if (identity.role === "clinician" && identity.clinicianId) {
    pool = pool.filter((c) => c.id === identity.clinicianId);
  } else if (identity.role === "supervisor" && identity.team) {
    pool = pool.filter((c) => c.team === identity.team);
  }

  if (opts.team && opts.team !== "all") pool = pool.filter((c) => c.team === opts.team);
  if (opts.location && opts.location !== "all") pool = pool.filter((c) => c.location === opts.location);

  return pool;
}
