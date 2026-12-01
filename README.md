# Medicine Detective

**Investigate. Understand. Verify.**

An Android-first pharmaceutical information app that helps users investigate medicines through ingredient lookup, pharmacology summaries, safety information and source-linked regulatory data.

## Current starter features
- Search medicines using the openFDA drug label API.
- View ingredient, indications, warnings, contraindications and adverse-reaction sections when present in official labels.
- Camera screen for capturing medicine packaging (OCR/recognition adapter is a next implementation step).
- Clear source attribution and jurisdiction-aware information.
- Safety disclaimer: informational only; not a prescribing or diagnosis tool.

## Stack
- Expo + React Native + TypeScript
- Expo Camera
- openFDA Drug Label API (public endpoint)
- GitHub Actions Android debug APK build

## Run locally
```bash
npm install
npx expo start
```

For an Android native project and local debug build:
```bash
npx expo prebuild --platform android
cd android
./gradlew assembleDebug
```

## Android APK
Push to `main` or manually run **Android APK** in GitHub Actions. The workflow builds a debug APK and uploads it as an artifact.

## Data and safety notes
- openFDA results are label records, not individualized medical advice.
- A missing label field does not mean a medicine is safe or that no warning exists.
- Brand names and ingredient matches must be confirmed against the physical package and an authoritative source.
- Do not use this app to start, stop, substitute or change a medicine. Ask a qualified pharmacist or prescriber.
- This starter does not yet perform OCR, clinical interaction checking, authentication, cloud sync or a validated Indian brand-to-salt mapping.

## Roadmap
1. On-device OCR and verified ingredient matching.
2. India-specific brand/generic mapping with authoritative sources.
3. Evidence-linked mechanism of action and pharmacokinetics.
4. Drug-drug, food-drug, allergy and duplicate-ingredient screening.
5. Secure local history, report export and multilingual support.
6. Pharmacist-reviewed content and automated safety tests.

## License
MIT
