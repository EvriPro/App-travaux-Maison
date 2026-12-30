pdf.js 6.5.438 (Mozilla, licence Apache 2.0), copié tel quel du paquet npm `pdfjs-dist` : `legacy/build`, trois décodeurs
d'images (`wasm/`) et les polices de remplacement (`polices/`, dossier `standard_fonts` du paquet).
Chargé seulement quand quelqu'un ouvre un devis PDF (assets/js/devis-pdf.js). Le PDF est lu sur l'appareil.
Pour le mettre à jour : nouveau dossier avec le nouveau numéro, et DP_LIB dans devis-pdf.js.
