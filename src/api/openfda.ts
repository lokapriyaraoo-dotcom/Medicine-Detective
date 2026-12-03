export type DrugLabel = {
  id?: string;
  effective_time?: string;
  set_id?: string;
  openfda?: {
    brand_name?: string[];
    generic_name?: string[];
    manufacturer_name?: string[];
    substance_name?: string[];
    route?: string[];
    product_type?: string[];
    application_number?: string[];
    rxcui?: string[];
    spl_id?: string[];
  };
  indications_and_usage?: string[];
  mechanism_of_action?: string[];
  clinical_pharmacology?: string[];
  pharmacokinetics?: string[];
  warnings?: string[];
  warnings_and_cautions?: string[];
  contraindications?: string[];
  adverse_reactions?: string[];
  drug_interactions?: string[];
  use_in_specific_populations?: string[];
  pregnancy?: string[];
  pediatric_use?: string[];
  geriatric_use?: string[];
  dosage_and_administration?: string[];
  overdosage?: string[];
  description?: string[];
  inactive_ingredient?: string[];
  purpose?: string[];
  ask_doctor?: string[];
  stop_use?: string[];
  do_not_use?: string[];
  keep_out_of_reach_of_children?: string[];
};

export type DrugSearchResult = {
  results: DrugLabel[];
  total: number;
  source: "openFDA";
  jurisdiction: "United States";
  retrievedAt: string;
};

const FDA_BASE = "https://api.fda.gov/drug/label.json";
const cleanTerm = (value: string) => value.trim().replace(/[\\"]/g, " ").replace(/\s+/g, " ");

export async function searchDrugLabels(term: string, limit = 15): Promise<DrugLabel[]> {
  const clean = cleanTerm(term);
  if (!clean) return [];
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const exact = clean.replace(/'/g, "\\'");
  const fields = ["openfda.brand_name", "openfda.generic_name", "openfda.substance_name"];
  const query = fields.map(field => `${field}:"${exact}"`).join(" OR ");
  const url = `${FDA_BASE}?search=${encodeURIComponent(query)}&limit=${safeLimit}`;
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`openFDA request failed (${response.status})`);
  const data = await response.json();
  return Array.isArray(data.results) ? data.results as DrugLabel[] : [];
}

export async function getDrugLabelById(id: string): Promise<DrugLabel | null> {
  const clean = cleanTerm(id);
  if (!clean) return null;
  const response = await fetch(`${FDA_BASE}?search=${encodeURIComponent(`id:"${clean}"`)}&limit=1`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`openFDA request failed (${response.status})`);
  const data = await response.json();
  return Array.isArray(data.results) ? (data.results[0] as DrugLabel | undefined) ?? null : null;
}

export function firstLabelText(value?: string[]): string {
  return value?.filter(Boolean).join("\n\n").replace(/\s+/g, " ").trim() ?? "";
}

export function medicineName(label: DrugLabel): string {
  return label.openfda?.brand_name?.[0]
    || label.openfda?.generic_name?.[0]
    || label.openfda?.substance_name?.[0]
    || "Medicine label";
}

export function ingredientsFor(label: DrugLabel): string[] {
  return (label.openfda?.substance_name ?? label.openfda?.generic_name ?? [])
    .flatMap(value => value.split(/[,;+]/))
    .map(value => value.trim().toLowerCase())
    .filter(Boolean);
}
