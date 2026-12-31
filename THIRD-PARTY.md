# Third-party parts

The MIT licence of Runtut covers its own code. These parts keep their own licences; the texts are in `licenses/`.

| Part | Version | Licence | Use |
|---|---|---|---|
| [Harper](https://github.com/Automattic/harper) (`harper.js`) | 3.2.0 | Apache-2.0 | English grammar and spelling, compiled to WebAssembly |
| [dictionary-en](https://github.com/wooorm/dictionaries) (SCOWL) | 4 | MIT and BSD | second English word list |
| [nspell](https://github.com/wooorm/nspell), is-buffer | 2, 2 | MIT | reads the word list |
| `src/terms.js` and `src/typos.js`, counted from abstracts on [arXiv](https://huggingface.co/datasets/gfissore/arxiv-abstracts-2021) (CC0 metadata) and [PubMed](https://huggingface.co/datasets/MedRAG/pubmed) | – | single words only, no sentences | about 27,800 scientific words that the dictionaries lack, and about 690 frequent misspellings |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | 1.31.1 | MIT | runs the small language model |
| [Node.js](https://nodejs.org) | 26.15.1 | MIT and others | runs the checker inside the LibreOffice extension; its licence text is in `licences.txt` of the extension |
| [T5-efficient-tiny grammar correction](https://huggingface.co/visheratin/t5-efficient-tiny-grammar-correction) by visheratin | | MIT | optional deep check (`model/`) |
| [Instrument Sans](https://github.com/Instrument/instrument-sans), [STIX Two Text](https://github.com/stipub/stixfonts) (`@fontsource`) | 6.0 | SIL OFL 1.1 | fonts, built into the page |
| Indonesian word list `data/id/kamus/kata.txt` | | LGPL-3.0 | Indonesian checker (switched off in the page); source and history in `data/id/kamus/SUMBER.md` |
| `data/id/inggris.txt`, from dictionary-en | 4 | MIT and BSD | tells foreign words from typing errors in Indonesian text |

The phrase bank is written for Runtut. It links to the Academic Phrasebank of the University of Manchester and copies nothing from it.
Evaluation data (TETRA corpus, CC BY 4.0) is not in this repository; `eval/tetra.py` describes how to read it.

## Only in the add-in for Word

Microsoft WebView2 SDK 1.0.4443.33 (`Microsoft.Web.WebView2.Core.dll`, `Microsoft.Web.WebView2.WinForms.dll`, `WebView2Loader.dll`), licence in `word/addin/WebView2-LICENSE.txt`. The frame of the add-in, the registration and the installer come from Berumus (MIT, the same author).
