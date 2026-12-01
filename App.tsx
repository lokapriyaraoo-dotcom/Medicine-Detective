import React, { useEffect, useState } from "react";
import { ActivityIndicator, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import { searchDrugLabels, DrugLabel } from "./src/api/openfda";

type Tab = "home" | "search" | "scan";
const sections: { key: keyof DrugLabel; title: string }[] = [
  { key: "indications_and_usage", title: "Indications & usage" },
  { key: "mechanism_of_action", title: "Mechanism of action" },
  { key: "warnings", title: "Warnings" },
  { key: "warnings_and_cautions", title: "Warnings & precautions" },
  { key: "contraindications", title: "Contraindications" },
  { key: "adverse_reactions", title: "Adverse reactions" },
  { key: "dosage_and_administration", title: "Dosage & administration" }
];

export default function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<DrugLabel[]>([]);
  const [selected, setSelected] = useState<DrugLabel | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [permission, requestPermission] = useCameraPermissions();

  useEffect(() => { if (tab === "scan" && !permission?.granted) requestPermission(); }, [tab, permission]);

  async function search() {
    setLoading(true); setError(""); setSelected(null);
    try { setResults(await searchDrugLabels(term)); }
    catch { setError("Could not reach openFDA. Check your connection and try again."); }
    finally { setLoading(false); }
  }

  const name = (r: DrugLabel) => r.openfda?.brand_name?.[0] || r.openfda?.generic_name?.[0] || r.openfda?.substance_name?.[0] || "Medicine label";
  const body = (value?: string[]) => value?.[0]?.replace(/\s+/g, " ").trim();

  return <SafeAreaView style={styles.safe}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <View><Text style={styles.brand}>MEDICINE<Text style={styles.brandAccent}> DETECTIVE</Text></Text><Text style={styles.tagline}>Investigate. Understand. Verify.</Text></View>
      <Text style={styles.headerMark}>✳</Text>
    </View>
    <View style={styles.nav}>
      {(["home", "search", "scan"] as Tab[]).map(t => <TouchableOpacity key={t} onPress={() => { setTab(t); setSelected(null); }} style={[styles.navItem, tab === t && styles.navActive]}><Text style={[styles.navText, tab === t && styles.navTextActive]}>{t.toUpperCase()}</Text></TouchableOpacity>)}
    </View>
    <ScrollView contentContainerStyle={styles.content}>
      {tab === "home" && <>
        <Text style={styles.eyebrow}>YOUR MEDICINE, INVESTIGATED</Text>
        <Text style={styles.hero}>Know what’s{"\n"}inside the medicine.</Text>
        <Text style={styles.intro}>Explore active ingredients, how medicines work, approved uses and important safety information—all with source references.</Text>
        <TouchableOpacity style={styles.primary} onPress={() => setTab("scan")}><Text style={styles.primaryText}>▣  Scan medicine pack</Text></TouchableOpacity>
        <TouchableOpacity style={styles.secondary} onPress={() => setTab("search")}><Text style={styles.secondaryText}>⌕  Search a medicine</Text></TouchableOpacity>
        <View style={styles.infoCard}><Text style={styles.cardTitle}>What you can investigate</Text><Text style={styles.bullet}>01  Active ingredients & strengths</Text><Text style={styles.bullet}>02  Pharmacology & mechanism</Text><Text style={styles.bullet}>03  Uses, warnings & precautions</Text><Text style={styles.bullet}>04  Brand and generic information</Text></View>
      </>}
      {tab === "search" && <>
        <Text style={styles.eyebrow}>DRUG LABEL LOOKUP</Text><Text style={styles.heading}>Search a medicine</Text>
        <TextInput value={term} onChangeText={setTerm} placeholder="Enter brand, generic or ingredient" placeholderTextColor="#82918C" style={styles.input} onSubmitEditing={search} returnKeyType="search" />
        <TouchableOpacity style={styles.primary} onPress={search} disabled={loading}><Text style={styles.primaryText}>{loading ? "Searching…" : "Investigate medicine  →"}</Text></TouchableOpacity>
        {loading && <ActivityIndicator style={{margin:20}} color="#087C70" />}
        {!!error && <Text style={styles.error}>{error}</Text>}
        {!loading && results.length === 0 && !error && <Text style={styles.muted}>Search uses the public openFDA drug-label database. Try a medicine such as metformin or paracetamol.</Text>}
        {selected ? <View style={styles.resultCard}>
          <TouchableOpacity onPress={() => setSelected(null)}><Text style={styles.back}>← Back to results</Text></TouchableOpacity>
          <Text style={styles.resultTitle}>{name(selected)}</Text>
          <Text style={styles.meta}>Generic: {selected.openfda?.generic_name?.join(", ") || "Not listed"}{"\n"}Ingredient: {selected.openfda?.substance_name?.join(", ") || "Not listed"}{"\n"}Manufacturer: {selected.openfda?.manufacturer_name?.join(", ") || "Not listed"}</Text>
          {sections.map(s => { const value = body(selected[s.key] as string[] | undefined); return value ? <View key={s.key} style={styles.section}><Text style={styles.sectionTitle}>{s.title}</Text><Text style={styles.sectionBody}>{value}</Text></View> : null; })}
          <Text style={styles.source}>Source: US FDA openFDA drug labeling API. Label content may be incomplete or product-specific.</Text>
        </View> : results.map((r,i) => <TouchableOpacity key={r.id || i} style={styles.resultRow} onPress={() => setSelected(r)}><View style={{flex:1}}><Text style={styles.resultTitle}>{name(r)}</Text><Text style={styles.meta}>{r.openfda?.generic_name?.[0] || "Ingredient not listed"} · {r.openfda?.manufacturer_name?.[0] || "Manufacturer not listed"}</Text></View><Text style={styles.arrow}>→</Text></TouchableOpacity>)}
      </>}
      {tab === "scan" && <>
        <Text style={styles.eyebrow}>PACKAGE CAPTURE</Text><Text style={styles.heading}>Scan medicine pack</Text>
        {!permission ? <ActivityIndicator color="#087C70" /> : !permission.granted ? <TouchableOpacity style={styles.primary} onPress={requestPermission}><Text style={styles.primaryText}>Allow camera access</Text></TouchableOpacity> : <View style={styles.camera}><CameraView style={{flex:1}} facing="back" /></View>}
        <Text style={styles.muted}>Place the medicine name and composition in good light. Camera capture is available in this starter; automatic OCR and ingredient verification are not yet implemented.</Text>
        <TouchableOpacity style={styles.secondary} onPress={() => setTab("search")}><Text style={styles.secondaryText}>Enter medicine name manually</Text></TouchableOpacity>
      </>}
      <View style={styles.disclaimer}><Text style={styles.disclaimerTitle}>Important safety note</Text><Text style={styles.disclaimerText}>For education only—not medical advice. Do not start, stop, change or substitute medicines based on this app. Confirm information with a pharmacist or prescriber.</Text></View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
 safe:{flex:1,backgroundColor:"#F5F7F3"},header:{paddingHorizontal:22,paddingTop:14,paddingBottom:18,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},brand:{fontSize:17,fontWeight:"900",letterSpacing:1.2,color:"#173A35"},brandAccent:{color:"#087C70"},tagline:{fontSize:11,color:"#6D7E78",marginTop:4},headerMark:{fontSize:28,color:"#087C70"},nav:{flexDirection:"row",marginHorizontal:20,borderBottomWidth:1,borderColor:"#DDE5DF"},navItem:{paddingVertical:12,paddingHorizontal:16,marginRight:8},navActive:{borderBottomWidth:2,borderColor:"#087C70"},navText:{fontSize:11,fontWeight:"700",letterSpacing:1,color:"#82918C"},navTextActive:{color:"#087C70"},content:{padding:22,paddingBottom:48},eyebrow:{fontSize:10,fontWeight:"800",letterSpacing:1.8,color:"#087C70",marginBottom:12},hero:{fontSize:38,lineHeight:43,fontWeight:"800",color:"#173A35",letterSpacing:-1},heading:{fontSize:28,fontWeight:"800",color:"#173A35",marginBottom:16},intro:{fontSize:15,lineHeight:23,color:"#5C6D67",marginTop:14,marginBottom:24},primary:{backgroundColor:"#087C70",padding:16,borderRadius:10,alignItems:"center",marginBottom:12},primaryText:{color:"#FFFFFF",fontWeight:"800",fontSize:14},secondary:{borderWidth:1,borderColor:"#9DB9AF",padding:15,borderRadius:10,alignItems:"center",marginBottom:20},secondaryText:{color:"#17685F",fontWeight:"700",fontSize:14},infoCard:{backgroundColor:"#EAF0EA",padding:18,borderRadius:12,marginTop:10},cardTitle:{fontSize:15,fontWeight:"800",color:"#173A35",marginBottom:14},bullet:{fontSize:13,color:"#52645D",paddingVertical:7},input:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#D8E2DB",borderRadius:10,padding:15,fontSize:14,color:"#173A35",marginBottom:12},muted:{fontSize:13,lineHeight:20,color:"#73817B",marginVertical:14},error:{color:"#B33A2E",marginVertical:12},resultRow:{backgroundColor:"#FFFFFF",padding:16,borderRadius:10,marginTop:10,flexDirection:"row",alignItems:"center"},resultCard:{backgroundColor:"#FFFFFF",padding:16,borderRadius:12,marginTop:14},resultTitle:{fontSize:17,fontWeight:"800",color:"#173A35"},meta:{fontSize:12,color:"#788780",marginTop:5,lineHeight:18},arrow:{fontSize:20,color:"#087C70",marginLeft:12},back:{color:"#087C70",fontWeight:"700",marginBottom:14},section:{borderTopWidth:1,borderColor:"#E6ECE7",paddingTop:12,marginTop:12},sectionTitle:{fontSize:13,fontWeight:"800",color:"#17685F",marginBottom:6},sectionBody:{fontSize:13,lineHeight:20,color:"#4D5D56"},source:{fontSize:10,lineHeight:16,color:"#89958F",marginTop:16},camera:{height:360,overflow:"hidden",borderRadius:12,marginBottom:14,backgroundColor:"#172E2A"},disclaimer:{borderTopWidth:1,borderColor:"#DDE5DF",paddingTop:16,marginTop:28},disclaimerTitle:{fontSize:12,fontWeight:"800",color:"#8A5A28",marginBottom:5},disclaimerText:{fontSize:11,lineHeight:17,color:"#7B8982"} 
});
