# Voix de SoonAi (Siwis, Pierre) : fichiers figés

Servis par HomeSoon, jamais modifiés (le numéro de version est dans le nom du dossier : `piper-1`).

- `ort.wasm-core.min.js`, `ort-wasm-simd.wasm`, `ort-wasm.wasm` : onnxruntime-web 1.18.0 (npm, licence MIT, Microsoft).
- `piper_phonemize.js`, `.wasm`, `.data` : @diffusionstudio/piper-wasm 1.0.0 (npm, licence MIT ; espeak-ng, GPL-3.0, pour transformer le texte en sons).
- Les voix (Siwis : `fr_FR-siwis-medium`, Pierre : voix 1 de `fr_FR-upmc-medium`) viennent de rhasspy/piper-voices sur Hugging Face, téléchargées une fois sur le téléphone (Cache Storage `hs-voix-1`). Voir CONVENTIONS.md, « Parler à SoonAi ».
