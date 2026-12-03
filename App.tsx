import React, { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, Image, SafeAreaView, ScrollView, Share, StyleSheet,
  Text, TextInput, TouchableOpacity, View, Linking
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import { recognizeText } from "expo-ocr-kit";
import { DrugLabel, firstLabelText, ingredientsFor, medicineName, searchDrugLabels } from "./src/api/openfda";

type Tab = "home" | "search" | "scan" | "cabinet" | "safety";
type Section = { key: keyof DrugLabel; title: string };
const sections: Section[] = [
  { key: "indications_and_usage", title: "Approved uses on this label" },
  { key: "description", title: "Description" },
  { key: "purpose", title: "Purpose" },
  { key: "mechanism_of_action", title: "Mechanism of action" },
  { key: "clinical_pharmacology", title: "Clinical pharmacology" },
  { key: "pharmacokinetics", title: "Pharmacokinetics" },
  { key: "warnings", title: "Warnings" },
  { key: "warnings_and_cautions", title: "Warnings and precautions" },
  { key: "contraindications", title: "Contraindications" },
  { key: "drug_interactions", title: "Drug interactions stated on label" },
  { key: "adverse_reactions", title: "Adverse reactions" },
  { key: "use_in_specific_populations", title: "Use in specific populations" },
  { key: "pregnancy", title: "Pregnancy" },
  { key: "pediatric_use", title: "Pediatric use" },
  { key: "geriatric_use", title: "Geriatric use" },
  { key: "dosage_and_administration", title: "Dosage and administration (label)" },
  { key: "overdosage", title: "Overdosage" }
];

const colors = { ink: "#173A35", green: "#087C70", muted: "#71817A", line: "#DFE7E1", paper: "#F4F7F3", white: "#FFFFFF", pale: "#E8F0EA", amber: "#8A5A28", red: "#A83C32" };

function Button({ title, onPress, secondary = false, disabled = false }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.buttonSecondary, disabled && { opacity: 0.5 }]}>
    <Text style={[styles.buttonText, secondary && styles.buttonSecondaryText]}>{title}</Text>
  </TouchableOpacity>;
}

function LabelCard({ label, onPress, action }: { label: DrugLabel; onPress?: () => void; action?: string }) {
  return <TouchableOpacity disabled={!onPress} onPress={onPress} style={styles.resultCard}>
    <View style={{ flex: 1 }}>
      <Text style={styles.cardTitle}>{medicineName(label)}</Text>
      <Text style={styles.meta}>{label.openfda?.generic_name?.join(", ") || "Generic name not listed"} · {label.openfda?.manufacturer_name?.[0] || "Manufacturer not listed"}</Text>
      <Text style={styles.tiny}>Ingredient: {label.openfda?.substance_name?.join(", ") || "Not listed in this record"}</Text>
    </View>
    {action ? <Text style={styles.linkText}>{action}</Text> : onPress ? <Text style={styles.linkText}>VIEW ›</Text> : null}
  </TouchableOpacity>;
}

export default function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<DrugLabel[]>([]);
  const [selected, setSelected] = useState<DrugLabel | null>(null);
  const [cabinet, setCabinet] = useState<DrugLabel[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [permission, requestPermission] = useCameraPermissions();
  const [photoUri, setPhotoUri] = useState("");
  const [scanText, setScanText] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState("");
  const cameraRef = useRef<any>(null);

  const duplicateIngredients = useMemo(() => {
    const seen = new Map<string, string[]>();
    cabinet.forEach(item => ingredientsFor(item).forEach(ingredient => {
      const existing = seen.get(ingredient) ?? [];
      seen.set(ingredient, [...existing, medicineName(item)]);
    }));
    return [...seen.entries()].filter(([, names]) => names.length > 1);
  }, [cabinet]);

  const interactionLabels = useMemo(() => cabinet.filter(item => firstLabelText(item.drug_interactions)), [cabinet]);

  async function search(query = term) {
    if (!query.trim()) { setError("Enter a medicine or ingredient name first."); return; }
    setLoading(true); setError(""); setSelected(null);
    try {
      const found = await searchDrugLabels(query);
      setResults(found);
      setHistory(old => [query.trim(), ...old.filter(x => x.toLowerCase() !== query.trim().toLowerCase())].slice(0, 12));
      if (!found.length) setError("No matching US FDA label was found. This does not mean the medicine is unavailable or unsafe. Try the generic ingredient name.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reach openFDA. Check your internet connection.");
    } finally { setLoading(false); }
  }

  function addToCabinet(label: DrugLabel) {
    const key = label.id || medicineName(label);
    if (cabinet.some(item => (item.id || medicineName(item)) === key)) {
      Alert.alert("Already in medicine list", "This label is already in your current session list.");
      return;
    }
    setCabinet(old => [...old, label]);
    Alert.alert("Added to medicine list", "This is a session-only list. It is not saved to a medical record.");
  }

  async function capturePhoto() {
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.75, skipProcessing: true });
      if (photo?.uri) { setPhotoUri(photo.uri); setCameraOpen(false); setScanText(""); setOcrError(""); setOcrLoading(true); try { const recognized = await recognizeText(photo.uri); setScanText(recognized.text || ""); if (!recognized.text?.trim()) setOcrError("No readable text was detected. Try a clearer photo or type the printed details manually."); } catch { setOcrError("On-device text recognition could not process this image. You can still enter the printed details manually."); } finally { setOcrLoading(false); } }
    } catch { Alert.alert("Capture failed", "Please try again or enter the medicine details manually."); }
  }

  async function shareReport() {
    const lines = cabinet.map(item => {
      const ingredient = item.openfda?.substance_name?.join(", ") || item.openfda?.generic_name?.join(", ") || "Not listed";
      return `• ${medicineName(item)} — ${ingredient}`;
    });
    const duplicateText = duplicateIngredients.length
      ? duplicateIngredients.map(([ingredient, names]) => `Possible duplicate ingredient: ${ingredient} appears in ${names.join(" and ")}`).join("\n")
      : "No exact duplicate ingredient was detected from the available label fields.";
    const report = `MEDICINE DETECTIVE — INFORMATION SUMMARY\nGenerated: ${new Date().toLocaleString()}\n\nCURRENT MEDICINE LIST\n${lines.join("\n") || "No medicines added"}\n\nSCREENING NOTES\n${duplicateText}\n\nThis is an informational summary, not a clinical medication review. It does not establish that combinations are safe. Confirm all medicines with a pharmacist or prescriber. Source records are US FDA labels and may be incomplete.`;
    try { await Share.share({ message: report, title: "Medicine Detective summary" }); } catch { Alert.alert("Share unavailable", "Could not open the sharing menu."); }
  }

  const renderDetail = () => {
    if (!selected) return null;
    return <View style={styles.panel}>
      <TouchableOpacity onPress={() => setSelected(null)}><Text style={styles.linkText}>‹ BACK TO RESULTS</Text></TouchableOpacity>
      <Text style={styles.detailTitle}>{medicineName(selected)}</Text>
      <Text style={styles.meta}>Generic: {selected.openfda?.generic_name?.join(", ") || "Not listed"}{"\n"}Active substance: {selected.openfda?.substance_name?.join(", ") || "Not listed"}{"\n"}Manufacturer: {selected.openfda?.manufacturer_name?.join(", ") || "Not listed"}{"\n"}Route: {selected.openfda?.route?.join(", ") || "Not listed"}{"\n"}Label effective date: {selected.effective_time || "Not provided"}</Text>
      <View style={styles.notice}><Text style={styles.noticeTitle}>Source and jurisdiction</Text><Text style={styles.noticeText}>US FDA drug-label record via openFDA. This is not an Indian regulatory approval or a patient-specific recommendation.</Text></View>
      {sections.map(section => {
        const value = firstLabelText(selected[section.key] as string[] | undefined);
        return value ? <View key={section.key} style={styles.section}><Text style={styles.sectionTitle}>{section.title}</Text><Text style={styles.sectionBody}>{value}</Text></View> : null;
      })}
      <Button title="＋ Add to my medicine list" onPress={() => addToCabinet(selected)} />
      <Text style={styles.tiny}>A missing section means the field was not present in this returned label; it does not mean there is no risk.</Text>
    </View>;
  };

  return <SafeAreaView style={styles.safe}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <View><Text style={styles.brand}>MEDICINE <Text style={{ color: colors.green }}>DETECTIVE</Text></Text><Text style={styles.tagline}>Investigate. Understand. Verify.</Text></View>
      <View style={styles.logo}><Text style={{ color: colors.green, fontSize: 23 }}>✳</Text></View>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.nav} contentContainerStyle={styles.navContent}>
      {([{ id: "home", title: "HOME" }, { id: "search", title: "SEARCH" }, { id: "scan", title: "SCAN" }, { id: "cabinet", title: "MY MEDS" }, { id: "safety", title: "SAFETY" }] as { id: Tab; title: string }[]).map(item =>
        <TouchableOpacity key={item.id} onPress={() => { setTab(item.id); setSelected(null); }} style={[styles.navItem, tab === item.id && styles.navActive]}>
          <Text style={[styles.navText, tab === item.id && styles.navTextActive]}>{item.title}</Text>
        </TouchableOpacity>)}
    </ScrollView>

    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {tab === "home" && <>
        <Text style={styles.eyebrow}>YOUR MEDICINE INFORMATION COMPANION</Text>
        <Text style={styles.hero}>Understand what's inside. Check what matters.</Text>
        <Text style={styles.intro}>Explore medicine labels, active substances, pharmacology and safety information with clear source attribution.</Text>
        <Button title="⌕  Investigate a medicine" onPress={() => setTab("search")} />
        <Button title="▣  Capture medicine packaging" secondary onPress={() => { setTab("scan"); setCameraOpen(true); }} />
        <View style={styles.metrics}>
          <View style={styles.metric}><Text style={styles.metricNumber}>{cabinet.length}</Text><Text style={styles.metricLabel}>MEDICINES</Text></View>
          <View style={styles.metric}><Text style={styles.metricNumber}>{history.length}</Text><Text style={styles.metricLabel}>RECENT SEARCHES</Text></View>
          <View style={styles.metric}><Text style={styles.metricNumber}>{duplicateIngredients.length}</Text><Text style={styles.metricLabel}>DUPLICATES</Text></View>
        </View>
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Investigation toolkit</Text>
          {["Active ingredients and strengths", "Label indications and pharmacology", "Warnings, contraindications and adverse reactions", "Label-listed interaction information", "Ingredient duplication screening", "Medicine list and shareable summary"].map((line, i) => <Text key={line} style={styles.listLine}>{String(i + 1).padStart(2, "0")}   {line}</Text>)}
        </View>
        <View style={styles.notice}><Text style={styles.noticeTitle}>India data transparency</Text><Text style={styles.noticeText}>The connected search source is US FDA openFDA, not a validated Indian brand database. Indian brand/salt identity must be confirmed from the physical pack and an authoritative Indian source. No automatic Indian approval claim is made.</Text><TouchableOpacity onPress={() => Linking.openURL("https://cdsco.gov.in/opencms/opencms/en/Home/")}><Text style={styles.linkText}>OPEN CDSCO OFFICIAL WEBSITE ↗</Text></TouchableOpacity></View>
      </>}

      {tab === "search" && <>
        <Text style={styles.eyebrow}>REGULATORY LABEL LOOKUP</Text><Text style={styles.heading}>Investigate medicine</Text>
        <TextInput value={term} onChangeText={setTerm} placeholder="Brand, generic or active ingredient" placeholderTextColor="#91A099" style={styles.input} onSubmitEditing={() => search()} returnKeyType="search" />
        <Button title={loading ? "Searching…" : "Search medicine  →"} onPress={() => search()} disabled={loading} />
        {loading && <ActivityIndicator style={{ margin: 18 }} color={colors.green} />}
        {!!error && <Text style={styles.error}>{error}</Text>}
        {!selected && results.map((item, i) => <LabelCard key={item.id || String(i)} label={item} onPress={() => setSelected(item)} />)}
        {renderDetail()}
        {!results.length && !loading && <Text style={styles.muted}>Try a generic name such as metformin. Search results are US FDA drug-label records and may not cover every product or country.</Text>}
        {!!history.length && <View style={styles.panel}><Text style={styles.panelTitle}>Recent searches (this session)</Text>{history.slice(0, 6).map(item => <TouchableOpacity key={item} onPress={() => { setTerm(item); search(item); }}><Text style={styles.historyLine}>↻  {item}</Text></TouchableOpacity>)}</View>}
      </>}

      {tab === "scan" && <>
        <Text style={styles.eyebrow}>PACKAGE CAPTURE AND REVIEW</Text><Text style={styles.heading}>Scan medicine pack</Text>
        {!permission?.granted ? <View><Text style={styles.muted}>Camera permission is needed to photograph the medicine package.</Text><Button title="Allow camera access" onPress={requestPermission} /></View> : cameraOpen ? <View style={styles.cameraWrap}><CameraView ref={cameraRef} style={styles.camera} facing="back" /><Button title="Capture package" onPress={capturePhoto} /><Button title="Cancel camera" secondary onPress={() => setCameraOpen(false)} /></View> : <Button title="Open camera" onPress={() => setCameraOpen(true)} />}
        {!!photoUri && <View style={styles.panel}><Image source={{ uri: photoUri }} style={styles.photo} /><Text style={styles.tiny}>{ocrLoading ? "Recognizing package text on this device…" : "OCR result detected. Check every character against the physical package before searching."}</Text>{!!ocrError && <Text style={styles.error}>{ocrError}</Text>}<Button title="Retake photo" secondary onPress={() => { setPhotoUri(""); setCameraOpen(true); }} /></View>}
        <Text style={styles.sectionTitle}>Medicine text from package</Text>
        <TextInput value={scanText} onChangeText={setScanText} placeholder="Type the medicine name or composition printed on the pack" placeholderTextColor="#91A099" multiline style={[styles.input, styles.multiline]} />
        <Button title="Search entered medicine text" onPress={() => { setTerm(scanText); setTab("search"); if (scanText.trim()) search(scanText); }} disabled={!scanText.trim()} />
        <View style={styles.notice}><Text style={styles.noticeTitle}>Identification status: OCR-assisted, human-confirmed</Text><Text style={styles.noticeText}>On-device OCR extracts visible text but can misread medicine names, strengths and ingredients. Search results are candidate labels, not verified product identity. Confirm every detail against the original pack and a pharmacist.</Text></View>
      </>}

      {tab === "cabinet" && <>
        <Text style={styles.eyebrow}>CURRENT SESSION LIST</Text><Text style={styles.heading}>My medicines</Text>
        <Text style={styles.muted}>Add label records from Search. This list is held in app memory for this session only; it is not a persistent medical record or cloud backup.</Text>
        <Button title="＋ Find a medicine to add" onPress={() => setTab("search")} />
        <Button title="Share medicine summary" secondary onPress={shareReport} disabled={!cabinet.length} />
        {cabinet.length === 0 ? <Text style={styles.muted}>No medicines added yet.</Text> : cabinet.map((item, index) => <View key={item.id || String(index)}><LabelCard label={item} /><TouchableOpacity onPress={() => setCabinet(old => old.filter((_, i) => i !== index))}><Text style={styles.remove}>REMOVE FROM SESSION LIST</Text></TouchableOpacity></View>)}
      </>}

      {tab === "safety" && <>
        <Text style={styles.eyebrow}>PRELIMINARY SAFETY SCREEN</Text><Text style={styles.heading}>Review your medicine list</Text>
        <View style={styles.notice}><Text style={styles.noticeTitle}>Not a clinical interaction checker</Text><Text style={styles.noticeText}>This version can flag exact ingredient duplicates present in the returned FDA label fields and display interaction warnings written on individual labels. It does not calculate pairwise clinical interactions, allergy risk, dose safety or patient-specific contraindications.</Text></View>
        <Text style={styles.panelTitle}>Duplicate ingredient screening</Text>
        {!cabinet.length ? <Text style={styles.muted}>Add medicines to your list to begin.</Text> : duplicateIngredients.length ? duplicateIngredients.map(([ingredient, names]) => <View key={ingredient} style={styles.warning}><Text style={styles.warningTitle}>Possible duplicate: {ingredient}</Text><Text style={styles.meta}>{names.join(" · ")}</Text><Text style={styles.tiny}>Ask a pharmacist to confirm. Similar names and combination products may not be detected.</Text></View>) : <View style={styles.good}><Text style={styles.goodTitle}>No exact duplicate found in available fields</Text><Text style={styles.tiny}>This is not proof that the medicine combination is safe.</Text></View>}
        <Text style={[styles.panelTitle, { marginTop: 22 }]}>Label interaction sections</Text>
        {!interactionLabels.length ? <Text style={styles.muted}>No label interaction section is available for the medicines currently in your list.</Text> : interactionLabels.map((item, i) => <View key={item.id || String(i)} style={styles.warning}><Text style={styles.warningTitle}>{medicineName(item)}</Text><Text style={styles.sectionBody}>{firstLabelText(item.drug_interactions)}</Text></View>)}
        <Text style={[styles.panelTitle, { marginTop: 22 }]}>Next steps</Text>
        <Text style={styles.listLine}>• Ask a pharmacist to review the complete medicine list.</Text>
        <Text style={styles.listLine}>• Include prescription, OTC, herbal and supplement products.</Text>
        <Text style={styles.listLine}>• Seek urgent care for severe or rapidly worsening symptoms.</Text>
      </>}
      <View style={styles.footer}><Text style={styles.footerTitle}>MEDICAL SAFETY NOTICE</Text><Text style={styles.footerText}>For education and information only—not diagnosis, prescribing or medical advice. Do not start, stop, change or substitute a medicine based on this app. Confirm medicine identity and treatment decisions with a qualified pharmacist or prescriber.</Text><Text style={styles.footerText}>A missing label field is not evidence of safety. Source records may be incomplete, outdated or jurisdiction-specific.</Text></View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: 21, paddingTop: 12, paddingBottom: 13, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brand: { fontSize: 16, fontWeight: "900", letterSpacing: 1.1, color: colors.ink },
  tagline: { fontSize: 10, color: colors.muted, marginTop: 4, letterSpacing: 0.4 },
  logo: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.pale, alignItems: "center", justifyContent: "center" },
  nav: { flexGrow: 0, borderBottomWidth: 1, borderColor: colors.line },
  navContent: { paddingHorizontal: 12 },
  navItem: { paddingVertical: 13, paddingHorizontal: 13, marginHorizontal: 2 },
  navActive: { borderBottomWidth: 2, borderColor: colors.green },
  navText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8, color: "#89968F" },
  navTextActive: { color: colors.green },
  content: { padding: 20, paddingBottom: 46 },
  eyebrow: { fontSize: 9, fontWeight: "900", letterSpacing: 1.6, color: colors.green, marginBottom: 11 },
  hero: { fontSize: 33, lineHeight: 39, fontWeight: "900", color: colors.ink, letterSpacing: -0.8 },
  heading: { fontSize: 27, lineHeight: 33, fontWeight: "900", color: colors.ink, marginBottom: 15 },
  intro: { fontSize: 14, lineHeight: 22, color: "#607169", marginTop: 13, marginBottom: 21 },
  button: { backgroundColor: colors.green, padding: 15, borderRadius: 11, alignItems: "center", marginBottom: 10 },
  buttonText: { color: colors.white, fontSize: 13, fontWeight: "800" },
  buttonSecondary: { backgroundColor: "transparent", borderWidth: 1, borderColor: "#A7BDB3" },
  buttonSecondaryText: { color: "#17685F" },
  metrics: { flexDirection: "row", gap: 9, marginVertical: 12 },
  metric: { flex: 1, backgroundColor: colors.white, padding: 13, borderRadius: 11, borderWidth: 1, borderColor: colors.line },
  metricNumber: { fontSize: 23, fontWeight: "900", color: colors.green },
  metricLabel: { fontSize: 8, color: colors.muted, fontWeight: "800", marginTop: 4 },
  panel: { backgroundColor: colors.white, padding: 16, borderRadius: 13, borderWidth: 1, borderColor: colors.line, marginTop: 13, marginBottom: 12 },
  panelTitle: { fontSize: 15, fontWeight: "900", color: colors.ink, marginBottom: 10 },
  listLine: { fontSize: 12, lineHeight: 20, color: "#56675F", paddingVertical: 5 },
  notice: { backgroundColor: "#F1EDE2", padding: 14, borderRadius: 11, marginVertical: 13 },
  noticeTitle: { fontSize: 12, fontWeight: "900", color: colors.amber, marginBottom: 5 },
  noticeText: { fontSize: 11, lineHeight: 17, color: "#6F6757" },
  linkText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.5, color: colors.green, marginTop: 10 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: "#D8E2DB", borderRadius: 10, padding: 14, fontSize: 14, color: colors.ink, marginBottom: 11 },
  multiline: { minHeight: 90, textAlignVertical: "top" },
  muted: { fontSize: 12, lineHeight: 19, color: colors.muted, marginVertical: 12 },
  error: { fontSize: 12, lineHeight: 18, color: colors.red, marginVertical: 10 },
  resultCard: { backgroundColor: colors.white, padding: 14, borderRadius: 11, borderWidth: 1, borderColor: colors.line, marginTop: 9, flexDirection: "row", alignItems: "center" },
  cardTitle: { fontSize: 14, fontWeight: "900", color: colors.ink },
  meta: { fontSize: 10, lineHeight: 16, color: colors.muted, marginTop: 5 },
  tiny: { fontSize: 9, lineHeight: 15, color: "#89958F", marginTop: 7 },
  detailTitle: { fontSize: 23, fontWeight: "900", color: colors.ink, marginTop: 13 },
  section: { borderTopWidth: 1, borderColor: "#E8EDE8", paddingTop: 12, marginTop: 12 },
  sectionTitle: { fontSize: 12, fontWeight: "900", color: "#17685F", marginBottom: 6 },
  sectionBody: { fontSize: 12, lineHeight: 19, color: "#4F6058" },
  historyLine: { fontSize: 12, color: colors.green, paddingVertical: 7 },
  cameraWrap: { height: 440, marginBottom: 15 },
  camera: { height: 330, borderRadius: 12, overflow: "hidden", marginBottom: 10, backgroundColor: "#18342F" },
  photo: { height: 220, width: "100%", borderRadius: 9, resizeMode: "contain", backgroundColor: "#E9EFEB" },
  remove: { color: colors.red, fontSize: 9, fontWeight: "900", textAlign: "right", padding: 8 },
  warning: { borderWidth: 1, borderColor: "#E9D6C7", backgroundColor: "#FBF4EF", borderRadius: 10, padding: 13, marginTop: 9 },
  warningTitle: { fontSize: 12, fontWeight: "900", color: "#914B2E", marginBottom: 5 },
  good: { backgroundColor: "#E8F0EA", borderRadius: 10, padding: 13, marginTop: 9 },
  goodTitle: { fontSize: 12, fontWeight: "900", color: "#27664D" },
  footer: { borderTopWidth: 1, borderColor: colors.line, marginTop: 22, paddingTop: 15 },
  footerTitle: { fontSize: 10, fontWeight: "900", color: colors.amber, letterSpacing: 0.7, marginBottom: 6 },
  footerText: { fontSize: 10, lineHeight: 16, color: "#7C8982", marginBottom: 6 }
});
