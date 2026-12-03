# Medicine Detective

**Investigate. Understand. Verify.**

An Android-first medicine-information companion built with Expo, React Native and TypeScript. It presents public regulatory label data with explicit source and jurisdiction context.

## Implemented in this upgrade

- Modern mobile navigation and dashboard.
- Medicine lookup against the public US FDA openFDA drug-label API.
- Label details for indications, ingredients, pharmacology, warnings, contraindications, adverse reactions, interaction text and other available sections.
- Camera permission, package photo capture, on-device OCR via expo-ocr-kit, and a human-confirmed text review/search workflow.
- Current-session medicine list with remove and share-summary actions.
- Preliminary exact-string duplicate-ingredient screening using ingredient fields returned by the label.
- Display of interaction information written on each medicine's own label.
- Explicit safety disclaimers and a link to the official CDSCO website for Indian regulatory verification.
- Improved API validation, result limits, 404 handling and typed label fields.

## Run locally

```bash
npm install
npx expo start
```

For an Android build:

```bash
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
```

## Android CI

Pull requests targeting `main`, pushes to `main`, and manual workflow dispatch run the Android build workflow. The generated APK is uploaded as a workflow artifact.

## Important data and clinical limitations

- openFDA drug-label records are US regulatory label data. They are not an Indian medicine registry and do not establish CDSCO approval.
- On-device OCR extracts visible package text from a captured image. OCR can misread names, strengths and ingredients; users must review every extracted character against the physical package before searching. OCR output is not a verified medicine identity.
- The duplicate check is a preliminary exact-string screen only. It can miss combination products, synonyms, spelling variants and incomplete ingredient records.
- Interaction text is displayed from each individual label. The app does **not** compute pairwise clinical drug interactions, allergy risk, dose appropriateness, contraindications for an individual patient, or whether a combination is safe.
- The medicine list and recent searches are in-memory session data. They are not persisted, encrypted, synchronized or backed up.
- No validated Indian brand-to-salt catalogue is bundled. Confirm Indian brand, composition, strength, manufacturer and regulatory status from the pack and authoritative sources such as CDSCO or a licensed pharmacist.
- A missing field or search result does not prove that a medicine is safe, ineffective, unapproved or unavailable.
- This app is informational only. Never start, stop, substitute or change treatment based on the app. Consult a qualified pharmacist or prescriber.

## Planned work requiring validated integrations

1. On-device OCR with confidence scores and human confirmation.
2. A maintained, licensed and authoritative Indian product catalogue.
3. Clinically validated interaction, allergy and duplicate-therapy data.
4. Encrypted persistent history, privacy controls and secure report storage.
5. Pharmacist-reviewed content, automated tests and localization.

## License

MIT
