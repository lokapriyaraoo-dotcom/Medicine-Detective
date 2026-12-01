export type DrugLabel = {
  id?: string;
  openfda?: {
    brand_name?: string[];
    generic_name?: string[];
    manufacturer_name?: string[];
    substance_name?: string[];
    route?: string[];
    product_type?: string[];
  };
  indications_and_usage?: string[];
  warnings?: string[];
  warnings_and_cautions?: string[];
  contraindications?: string[];
  adverse_reactions?: string[];
  dosage_and_administration?: string[];
  mechanism_of_action?: string[];
};

export async function searchDrugLabels(term: string): Promise<DrugLabel[]> {
  const clean = term.trim();
  if (!clean) return [];
  const escaped = clean.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const query = `openfda.brand_name:"${escaped}" OR openfda.generic_name:"${escaped}" OR openfda.substance_name:"${escaped}"`;
  const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(query)}&limit=10`;
  const response = await fetch(url);
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`openFDA request failed (${response.status})`);
  const data = await response.json();
  return (data.results ?? []) as DrugLabel[];
}
