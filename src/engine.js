import { mask, unmap, paragraphs, isLatex } from './mask.js';
import { RULES } from './rules.js';
import { FIELDS, TERMS } from './fields.js';
import { documentChecks, VARIANTS } from './document.js';
import { language } from './id/mesin.js';

// Only these Harper rules are used. Harper has about 970; on 42,000 words of papers the others gave next to nothing, while reviewers kept finding
// correct sentences that one of them broke. A rule enters this list only after it was seen to be right on academic sentences (test/ronde*.mjs, eval/).
const KEEP = new Set(`AdvantageOf AllowTo AmountsFor AnA AnAnother AnotherAn AnotherThings AsEvidentBy AsFollows AspireTo AtLeasToLeast AvoidAndAlso AwareOf AwaitFor BeAllowed BellowBelow BoarderBorder CantWay CauseItIsBecause CommitmentTo CompoundNouns CompoundSubjectI ComprisesOf ConstituteAs
CriteriaPhenomena DependOf DespiteItIs DespiteOf DidPast Didnt Discuss DoMistake DoesOrDose DontCan DoubleModal EachOthersPossessive EverEvery ExceptOf ExpandBecause ExpandThrough ExpandWithout ExtendOrExtent HadOf HavePassed HavePronoun HowTo InspiredBy InterestedIn InvestIn IsBeenAuxSequence ItAreTheOne ItCan ItsContraction ItsPossessive
JohnsHopkins LikelyHood LookForwardTo MayOfPronoun ModalOf ModalSeem NeedToNoun NoLonger NotOnlyInversion NotTo Nowadays NumericRangeEnDash ObsessPreposition OneOfTheSingular OpenCompounds OxfordComma PassedPast PhrasalVerbAsCompoundNoun PluralDecades PluralWrongWordOfPhrase PreferenceAsVerb PrincipleToPrincipalRoleNoun PronounAre PronounInflectionBe PronounVerbAgreement
QuantifierNeedsOf QuestionVerbAgreement RedundantAcronyms RedundantAdditiveAdverbs RedundantSuperlatives RegularIrregulars RelayOnForRely RepeatedWords Respond ResponsibilityFor ResponsibleFor RiseTheQuestion SameAs SimilarLike SimplePastToPastParticiple SomeOfThe SomeWithoutArticle SufficientEnough SummarySummery SupposedTo TendTo ThatThan ThatThis TheMy TheProperNounPossessive TheirToThere TheirToTheyre ThenThan ThereIsAgreement
ThereOwn ThereToTheir ThesesThese ThisTypeOfThing ToTo ToTooIdioms TooTo TrustIn UseToUsedTo VeryKnown VeryLess WasAloud WasComprisedOf WereWhere Whereas WillContain WillNonLemma Without WorthToDo`.split(/\s+/));
const KIND = { Spelling: 'usage', Typo: 'usage', Style: 'tone', Enhancement: 'tone', Readability: 'tone', Redundancy: 'tone', WordChoice: 'usage', Formatting: 'notation', Regionalism: 'uniformity' };
const KIND_ID = { Spelling: 'Kata ini tidak ada di kamus. Periksa ejaannya, atau tambahkan ke kamus jika ini istilah bidang Anda.', Agreement: 'Bentuk kata ini tidak sesuai dengan kata di sekitarnya.', Punctuation: 'Periksa tanda bacanya.', Capitalization: 'Periksa huruf kapitalnya.', Repetition: 'Kata ini berulang.', Redundancy: 'Ada kata yang mubazir.', Grammar: 'Periksa tata bahasa bagian ini.', Style: 'Ada bentuk yang lebih baik.', Typo: 'Kemungkinan salah ketik.' };

const ACADEMIC = new Set('collinear lognormal sphericity conjugacy minimaxity loess lowess invertible detrended bridewealth stepfamily counterurbanization transmigrants interactionism materiality desecularization orientalism ableism femininities masculinities embeddedness structuration santri abangan desa cytometry monocyte monocytes immunotherapy brachytherapy stenting catheterization tracheostomy benzodiazepine azithromycin vancomycin gentamicin methicillin carbapenem falciparum vivax chikungunya toxoplasmosis steatosis cholestasis proteinuria albuminuria glomerulonephritis episiotomy ferritin transferrin retinol chemokine titer titers leucocyte leucocytes coeliac sarcopenia periodontitis endodontic hemolysis telehealth exergetic heatsink syngas pyrolysis gasifier digester electrolyzer martensitic cementite fractography eigenfrequency hydrograph photodiode photodetector kaizen makespan jobshop defuzzification fuzzification midspan cryptosystem triplestore lemmatizer sigmoid homography pointcloud treewidth wireframe wireframes andragogical literacies washback flipbook plasmid plasmids transcriptome metagenomic congeneric copepod copepods zooxanthellae demersal amphiphilic surfactant kaolinite montmorillonite humic fulvic hemicellulose terpenoids hexane enantiomer photocatalyst nanorods crystallinity boson redshift mudstone siltstone colluvial magmatic fumarole erodibility understory bioassay instars insolation albedo phylogenies atm ppb cmol metre metres kilometre kilometres demoulded demolded demoulding spalling polycarboxylate biosorbent anthropometry fecundability arthroplasty cronbach cronbach\'s tukey vygotsky bourdieu giddens mays gambiae mellitus tertiles quintile quintiles quartiles downweighted upweighted interquartile quasilikelihood loglikelihood cumulants cumulant sigmoidal cloglog periodogram splined equicorrelated orthonormal monotonicity nonidentifiability variogram semivariogram dendrogram varimax oblimin communality communalities equivariant equivariance misclassification backcasting nowcasting nowcast topcoding deidentified shapefile kabupaten kecamatan kelurahan ultrapoor tariffication disutility quasilinear isoquant isocost annuitized procyclical countercyclical acyclical sukuk murabaha zakat excludable duopolist oligopsony homothetic misallocation covariates amenorrhea abortifacient underenumeration periurban peri-urban rurality exogamous endogamous patrilineal matrilineal polygyny polygynous constructivist constructivism heteronormativity ethnonationalist diasporic responsibilization performativity fieldnotes emplotment adat musyawarah dramaturgical mediatization platformization othered enculturation glomerular resected adjuvant neoadjuvant hepatocellular nephrology nephrotic thrombolysis arrhythmias erythema pruritus afebrile bacteremia empyema pleural pneumothorax bronchoscopy spirometry bronchodilator corticosteroid corticosteroids dexamethasone ceftriaxone ciprofloxacin rifampicin isoniazid ethambutol statin statins lipoprotein transaminase hematocrit lymphopenia eosinophilia seropositivity viremia leptospirosis helminth helminths filariasis parasitemia epidemiologic nosocomial iatrogenic parous macrosomia undernutrition hemolytic thalassemia hypovolemia hypervolemia hypokalemia hypernatremia hypocalcemia hypercalcemia hypoxemia hypercapnia ketoacidosis alkalosis intrathecal radiograph radiographs echocardiography ultrasonography pharmacokinetics pharmacodynamics bioavailability crystallite tribological pneumatics hydrostatic turbomachinery vorticity advection emissivity isochoric recuperator psychrometric hygrothermal formability nanoindentation toolpath delamination debonding cementitious workability posttensioned shotcrete piezometer inclinometer penetrometer oedometer asphaltic hypereutectoid carburizing weldment optocoupler thyristor undervoltage busbar switchgear islanding pyranometer magnetorheological teleoperation quadcopter hexacopter livelock upsampled downsampled binarization saliency keystream webpages stemmer kernelized medoid medoids ensembling scaffolded unscaffolded connectivism cognitivism multiliteracies oracy graphophonic translingual hyflex summatively formatively dyscalculia distractor distractors polytomous dichotomously unidimensionality ethnomathematics aboveground belowground spectrophotometry litterfall polybags latosol andesite stratigraphy subduction lahar tephra pyroclastic seismicity seismometer hypocenter bathymetry bathymetric thermocline downwelling epiphytic epiphytes anthocyanin anthocyanins stomatal rhizosphere mycorrhizal mycorrhiza rhizobia nodulation germplasm introgression haplotype haplotypes heterozygosity monophyletic paraphyletic polyphyletic holotype sympatric allopatric ectotherms endotherms herbivory frugivores detritivores estuarine lacustrine lentic lotic oligotrophic mesotrophic hypereutrophic coliform coliforms leachate biochar vermicompost ammonification orthophosphate chelate chelating ligand ligands nanocomposite perovskite spinel sintered sintering titrant titrated triterpenoids saponins phenolic larvicidal bandgap photoluminescence diffractogram diffractometer deadweight comparator discretized discretize discretization glucometer ferricyanide irrigators irrigator heteroscedastic homoscedastic heteroskedastic homoskedastic heteroscedasticity heteroskedasticity stationarity winsorized winsorization unbiasedness skewness multinomial studentized exchangeability estimability identifiability probit tobit kriging changepoint supremum infimum nonignorable reparameterization reparametrization misspecification misspecified decile deciles tertile boxplot boxplots loglinear regressor regressors capita pseudonymization underreporting undercoverage deflator deflators deseasonalized externality externalities unbanked underbanked securitization tradable tradables nontradable nontradables collateralized monopsonistic singulate endogamy exogamy infecundity inmigration outmigration multiparous primiparous nulliparous intercensal matrilocal patrilocal virilocal othering racialized racialization decoloniality indigeneity patrimonialism clientelistic interpretivist interpretivism subjectivities lifeworld biopolitics transnationalism memoing vitro dyspnea normotensive hypotension hyperlipidemia hyperkalemia hyponatremia leukocytosis thrombocytopenia neutropenia cytokine cytokines troponin antiretroviral thromboembolism retinopathy neuropathy intubation extubation seropositive seronegative seroconversion preeclampsia eclampsia hemodialysis polypharmacy irradiance anisotropic elastoplastic flexural pozzolan pozzolanic bainite pearlite electrodeposition dynamometer photovoltaics exergy enthalpy isentropic biodiesel gasification finetuned undersampling argmax regularizer minibatch stopword stopwords ontologies syllabi heutagogy translanguaging edtech mentee mentees tutee tutees pesantren mol mmol nmol coli molarity molality sonicated sonication lyophilized pipetted aliquot aliquots homogenate electrophoresis agarose amplicon amplicons eluted eluent elution desorption calcination stoichiometric stoichiometry seagrass peatland peatlands mesocosm throughfall edaphic allelopathic metabolomics proteomics transcriptomic flavonoid flavonoids phytochemical phytochemicals photocatalytic photocatalysis bioremediation lithology petrography speciation phenology endemism conspecific purposive granularity granularities operationalize operationalized operationalization decomposition decompositions compositionality testbed facto priori posteriori tunable likert scikit discriminative linearization typologically vectorial parametrization parametrizations triangulation generalizability replicability reproducibility codebook underexplored understudied subgroup subgroups crosstabulation snowballing thematically theorize theorized problematize'.split(' '));

const INDO = /^(?:yang|dan|untuk|dengan|dari|tidak|bahwa|terhadap|pada|adalah|ini|itu|dalam|oleh|sebagai|akan|saya|kami|atau|juga|karena|telah|sudah|dapat|bisa|ke|di|lebih|penelitian|antara|secara|hasil|ada|kalau|sangat)$/i;
const isIndonesian = s => { const w = s.match(/[a-z]+/gi) || []; const n = w.filter(x => INDO.test(x)).length; return w.length > 2 && n > 1 && n / w.length >= .14 && !/\b(?:the|is|are|was|were|of|which|with)\b/i.test(s); };
const vowel = w => /^(?:[aeio]|u(?!ni|s[eu]|ti|ra)|hour|honest|honou?r)/i.test(w);
// Damerau-Levenshtein distance: how far a spelling suggestion is from the word
function dist(a, b) { a = a.toLowerCase(); b = b.toLowerCase(); const d = [...Array(a.length + 1)].map((_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); } return d[a.length][b.length]; }
// Terms with a learned ending: the nearest word in the dictionary is then usually another term, so none is offered.
const LEARNED = /(?:o[sz]is|itis|a?emia|aemia|uria|lysis|ectomy|ostomy|metry|genic|genesis|cene|stone|tropic|trophic|philic|phobic|mycin|cillin|genous|graphy|scopy|plasty|pathy)$/i;
const OPPOSITE = [['hypo', 'hyper'], ['intra', 'inter'], ['ante', 'anti'], ['endo', 'exo']];
function spellFixes(w, fx) { if (/^childrens$/i.test(w)) return [w.slice(0, -1)]; const name = /^[A-Z]/.test(w); if (w.length > 6 && LEARNED.test(w)) return [];
  return fx.filter(x => !/^[A-Z]/.test(x) || name).filter(x => dist(w, x) <= (w.length < 6 || name ? 1 : 2) && !OPPOSITE.some(([p, q]) => (w.toLowerCase().startsWith(p) && x.toLowerCase().startsWith(q)) || (w.toLowerCase().startsWith(q) && x.toLowerCase().startsWith(p)))); }

const CAT_ID = { 'Tanda baca': 'notation', 'Angka dan singkatan': 'notation', Ragam: 'tone', Gaya: 'tone', 'Frasa klise': 'tone', Istilah: 'terms' };
function longSentences(text, push) {
  for (const m of text.matchAll(/[^.!?]+(?:[.!?](?=\S)[^.!?]*)*[.!?]*/g)) { const n = (m[0].match(/[\p{L}\p{N}’'-]+/gu) || []).length;
    if (n > 40) { const lead = m[0].length - m[0].trimStart().length, w = /^\S+(?: \S+)?/.exec(m[0].trimStart()); if (w) push(m.index + lead, m.index + lead + w[0].length, { rule: 'long-sentence', cat: 'tone', sev: 1, info: true, fix: [], en: `This sentence has ${n} words. Consider splitting it.`, idn: `Kalimat ini ${n} kata. Pertimbangkan untuk memecahnya.`, src: 'runtut' }); } } }

export class Engine {
  // linter: a set-up harper.js linter; known(word) -> bool: a second dictionary
  // id: the Indonesian checker (src/id/mesin.js)
  constructor(linter, known = () => false, id = null) { this.linter = linter; this.known = known; this.id = id; this.words = new Set(); this.cache = new Map(); this.old = new Map(); this.spell = new Map(); this.more = false; this.left = 200; }
  tools = { mask, paragraphs };
  async init() {
    const c = await this.linter.getLintConfig(); for (const k in c) if (!KEEP.has(k)) c[k] = false;
    this.config = { ...c, SpellCheck: false }; this.speller = Object.fromEntries(Object.keys(c).map(k => [k, k === 'SpellCheck'])); this.spell.clear();
    await this.linter.setLintConfig(this.config);
  }
  // Harper needs about 20 ms to look for the correction of one unknown word, so each word is looked up once and at most 200 words in one check (`more` says that some are left).
  async lookup(words) {
    const todo = [...new Set(words)].filter(w => !this.spell.has(w)); if (todo.length > this.left) { this.more = true; todo.length = this.left; } if (!todo.length) return; this.left -= todo.length;
    await this.linter.setLintConfig(this.speller);
    try { for (let i = 0; i < todo.length; i += 10) { const part = todo.slice(i, i + 10), text = part.join(' .\n\n') + ' .', g = await this.linter.organizedLints(text, { language: 'plaintext' }); for (const w of part) this.spell.set(w, null);
      for (const l of g.SpellCheck || []) { const sp = l.span(), w = text.slice(sp.start, sp.end); if (this.spell.has(w)) this.spell.set(w, spellFixes(w, l.suggestions().slice(0, 3).map(s => s.get_replacement_text()).filter(x => x !== w))); } } }
    finally { await this.linter.setLintConfig(this.config); }
    if (this.spell.size > 20000) this.spell = new Map([...this.spell].slice(-10000));
  }
  setWords(ws) { this.words = new Set([...ws].map(w => w.toLowerCase())); this.id?.setWords(ws); this.clear(); }
  clear() { this.cache.clear(); this.old.clear(); }

  async paragraph(src, latex, field = FIELDS.general) {
    const key = (latex ? 'L' : 'T') + (this.gb ? 'g' : '') + field.en + '|' + src; const hit = this.cache.get(key) || this.old.get(key); if (hit) { this.cache.set(key, hit); return hit; }
    const { text, map } = mask(src, latex); const out = [];
    const quoted = []; if (((text.match(/"/g) || []).length % 2) === 0) for (const m of text.matchAll(/"[^"]+"/g)) quoted.push([m.index, m.index + m[0].length]); for (const m of text.matchAll(/“[^”]+”/g)) quoted.push([m.index, m.index + m[0].length]);
    for (const m of text.matchAll(/(?<![\p{L}\p{N}])(?:‘[^‘\n]+?’(?![\p{L}])|'\p{L}(?:[^'\n]|'(?=\p{L}))*'(?!\p{L}))/gu)) if (/ .* /.test(m[0])) quoted.push([m.index, m.index + m[0].length]);      // ‘speech of an informant’
    const foreign = []; for (const m of text.matchAll(/[^.!?]+[.!?]*/g)) if (isIndonesian(m[0])) foreign.push([m.index, m.index + m[0].length]);
    const within = (L, a, b) => L.some(([x, y]) => a >= x && b <= y);
    const push = (a, b, o) => { if (within(quoted, a, b) || within(foreign, a, b)) return;                  // quotations and Indonesian text stay as they are
      const art = /\b(an?) $/i.exec(text.slice(0, a)); if (art && o.fix.length && /^[a-z]/i.test(o.fix[0]) && vowel(o.fix[0]) !== /n$/i.test(art[1]) && vowel(text.slice(a, b)) === /n$/i.test(art[1])) { a -= art[0].length; o = { ...o, fix: o.fix.map(x => (vowel(x) ? art[1][0] + 'n ' : art[1][0] + ' ') + x) }; }
      const s = unmap(map, a, b); if (s) out.push({ start: s[0], end: s[1], text: src.slice(s[0], s[1]), ...o }); };
    for (const r of [...field.rules, ...RULES]) for (const m of text.matchAll(r.re)) {
      if (r.skip && r.skip(m, text)) continue;
      const fix = r.fix(m); if (!fix) continue;
      const [a, b] = m.indices[r.part]; const cur = text.slice(a, b);
      push(a, b, { rule: r.id, cat: r.cat, sev: r.sev, fix: fix.filter(x => x != null && x !== cur), noop: fix.length > 0 && !fix.some(x => x != null && x !== cur), en: r.en, idn: r.idn, src: 'runtut' });
    }
    const groups = await this.linter.organizedLints(text, { language: 'plaintext' });
    for (const [rule, ls] of Object.entries(groups)) for (const l of ls) {
      const sp = l.span(); const a = sp.start, b = sp.end; const cur = text.slice(a, b); const kind = l.lint_kind();
      if (rule === 'SpellCheck' || (rule === 'OxfordComma' && this.gb) || (kind === 'Repetition' && /^(?:had had|that that)$/i.test(cur))) continue;
      if (rule === 'AnA' && /^\s+[a-z]?[a-z]*[A-Z\d]/.test(text.slice(b)) && /^\s+(?:[A-Za-z][a-z]*[A-Z\d]|[a-z]\w*[A-Z\d])/.test(text.slice(b))) continue;      // HbA1c, mRNA: read letter by letter or not, only the author knows
      if (rule === 'AnA' && cur === 'A' && /\S\s+$/.test(text.slice(0, a)) && !/[.!?:]["”’)]*\s+$/.test(text.slice(0, a))) continue;
      if (rule === 'ThereIsAgreement' && /^['’]/.test(text.slice(b))) continue;      // there is students' work
      if (rule === 'HowTo' && !/^\s+(?:use|make|do|apply|get|solve|find|build|write|calculate|compute|measure|create|develop|improve|determine|implement)\s+(?:the|a|an|this|these|those|it|them|our|their)\b/i.test(text.slice(b))) continue;
      if (rule === 'AnA' && /^\/|^\s*[/\]|]/.test(text.slice(b))) continue;
      if (rule === 'RepeatedWords' && /^is is$/i.test(cur) && /\b(?:what|who|which|how|where)\b[^.!?]*$/i.test(text.slice(0, a))) continue;
      if (rule === 'AnA' && /[(\[]$/.test(text.slice(0, a))) continue;
      let fix = l.suggestions().slice(0, 3).map(s => s.kind() === 1 ? '' : s.kind() === 2 ? cur + s.get_replacement_text() : s.get_replacement_text()).filter(x => x !== cur);
      if (rule === 'CompoundNouns' && /^(?:birth|death) rates?$/i.test(cur)) continue;
      push(a, b, { rule, cat: KIND[kind] || 'usage', sev: kind === 'Spelling' || kind === 'Agreement' || kind === 'Grammar' ? 3 : 2, fix, en: l.message(), idn: KIND_ID[kind] || 'Periksa bagian ini.', src: 'harper', kind });
    }
    const odd = []; for (const m of text.matchAll(/(?<![\p{L}\p{N}_@#/\\'’])\p{L}[\p{L}\p{M}'’]*(?![\p{N}_@#/\\])/gu)) { const w = m[0].replace(/['’]+$/, ''); if (!this.skipSpelling(w, text, m.index, field)) odd.push([w, m.index]); }
    await this.lookup(odd.map(x => x[0])); let sure = true;
    for (const [w, a] of odd) { const fix = this.spell.get(w); if (fix === null) continue; if (!fix) sure = false; push(a, a + w.length, { rule: 'SpellCheck', cat: 'usage', word: true, unsure: !fix, sev: 3, fix: fix || [], en: 'This word is not in the dictionary. Check its spelling, or add it to your dictionary if it is a term of your field.', idn: KIND_ID.Spelling, src: 'harper', kind: 'Spelling' }); }
    longSentences(text, push);
    const res = { issues: dedupe(out.filter(i => !i.noop)), clean: text, map };
    if (foreign.length && !within(quoted, ...foreign[0])) { const [a, b] = foreign[0], lead = text.slice(a, b).length - text.slice(a, b).trimStart().length, w = /^\S+(?: \S+)?/.exec(text.slice(a + lead, b)), s = unmap(map, a + lead, a + lead + w[0].length); if (s) res.issues = dedupe(res.issues.concat({ start: s[0], end: s[1], text: src.slice(...s), rule: 'indonesian', cat: 'usage', sev: 2, fix: [], src: 'runtut', en: 'This part looks Indonesian. It is not checked. Translate it first.', idn: 'Bagian ini tampaknya berbahasa Indonesia, jadi tidak diperiksa. Terjemahkan dulu ke bahasa Inggris.' })); }
    if (sure) this.cache.set(key, res); return res;
  }
  indonesian(src, latex, fieldName, style) {
    const key = 'I' + (latex ? 'L' : 'T') + fieldName + style + '|' + src; const hit = this.cache.get(key) || this.old.get(key); if (hit) { this.cache.set(key, hit); return hit; }
    const { text, map } = mask(src, latex), out = []; const push = (a, b, o) => { const s = unmap(map, a, b); if (s) out.push({ start: s[0], end: s[1], text: src.slice(...s), src: 'runtut', lang: 'id', ...o }); };
    for (const x of this.id.check(text, { bidang: fieldName })) if (x.sev > 1 || style) push(x.a, x.b, { rule: x.rule, cat: CAT_ID[x.kel] || 'usage', sev: x.sev, fix: x.fix, word: x.kel === 'Ejaan', ...this.id.info[x.rule] });
    longSentences(text, push);
    const res = { issues: dedupe(out), clean: text, map }; this.cache.set(key, res); return res;
  }
  skipSpelling(w, text, a, field) {
    if (TERMS.has(w.toLowerCase()) || VARIANTS.has(w.toLowerCase())) return true;
    if (this.words.has(w.toLowerCase()) || ACADEMIC.has(w.toLowerCase())) return true;
    if (/[\d_@#/\\]|[a-z][A-Z]|^[A-Z]{2,}s?$|[^\u0000-\u024f’]/.test(w)) return true;          // codes, camelCase, acronyms, other scripts
    if (w.length < 3) return true;
    const LAT = /^[a-z]{3,}(?:a|ae|i|us|um|is|as|os|es|ys|ens|ans|or|ix|ax)$/, before = /([A-Z][a-z]{2,}) $/.exec(text.slice(0, a)), after = /^ ([a-z]{3,})/.exec(text.slice(a + w.length));
    if (LAT.test(w) && before && !this.known(before[1].toLowerCase())) return true;
    if (/^[A-Z][a-z]{2,}$/.test(w) && after && LAT.test(after[1]) && !this.known(after[1])) return true;
    const start = /(?:^|[.!?:] ["“(]?)$/.test(text.slice(0, a));
    if (/^[A-Z]/.test(w) && !start) return true;                                              // names
    if (/^[A-Z]/.test(w) && /^\s+(?:et al|and [A-Z]|\()/.test(text.slice(a + w.length))) return true;
    const bare = w.replace(/['’]s$/, ''); if (/^[A-Z]/.test(w) && bare !== w && !this.known(bare) && !this.known(bare.toLowerCase())) return true;      // Tukey's test
    if (ACADEMIC.has(bare.toLowerCase())) return true;
    if (this.known(bare) || this.known(bare.toLowerCase())) return true;
    const p = /^(?:non|pre|post|sub|multi|co|re|un|inter|intra|anti|semi|hyper|meta|micro|macro|bi|tri|over|under|pseudo|super|auto|cross|neuro|bio|geo|psycho|socio)-?(\p{L}{4,})$/iu.exec(bare);
    return !!p && (this.known(p[1].toLowerCase()));
  }
  async check(text, opts = {}, alive = () => true) {
    const field = (Object.hasOwn(FIELDS, opts.field) ? FIELDS[opts.field] : FIELDS.general); const latex = opts.latex ?? isLatex(text); const lists = referenceLists(text), [refAt, refEnd] = lists.at(-1) || [-1, text.length]; let t0 = Date.now(), told = false;
    this.gb = opts.dialect === 'gb'; this.more = false; this.left = 200; const paras = paragraphs(text, latex); const all = []; const cleaned = []; const indo = opts.dialect === 'id' && this.id, langs = { id: 0, en: 0 };
    for (const p of paras) {
      if (lists.some(([a, b]) => p.start >= a && p.start < b)) continue;
      if (Date.now() - t0 > 50) { await new Promise(r => setTimeout(r)); if (!alive(p.start / text.length)) return null; t0 = Date.now(); }      // let a newer text take over
      const lang = language(p.text), own = indo && lang !== 'en'; if (lang) langs[lang] += p.text.length;      // an English abstract in an Indonesian manuscript is checked as English
      const r = own ? this.indonesian(p.text, latex, Object.hasOwn(FIELDS, opts.field) ? opts.field : 'general', !!opts.style) : await this.paragraph(p.text, latex, field); cleaned.push({ ...p, clean: r.clean, map: r.map, lang: own ? 'id' : 'en' });
      for (const i of r.issues) { if (i.rule === 'indonesian') { if (told || indo) continue; told = true; } all.push({ ...i, start: i.start + p.start, end: i.end + p.start }); }
    }
    this.old = this.cache; this.cache = new Map();
    const terms = repeated(all); let issues = all.filter(i => !TYPO.has(i.rule) || !terms.has(i.text.toLowerCase()));
    const doc = documentChecks(text, cleaned, { refAt, refEnd, lists, dialect: opts.dialect || 'us', latex, field, words: this.id?.rules });
    issues = dedupe(issues.concat(doc.issues.map(i => ({ ...i, doc: true }))));
    issues.forEach(i => i.key = i.rule + '|' + i.text + '|' + text.slice(Math.max(0, i.start - 12), i.end + 12));
    return { issues, stats: doc.stats, latex, lists, refAt, refEnd, lang: langs.id > langs.en ? 'id' : langs.en ? 'en' : null, terms: [...terms], more: this.more };
  }
}
const TYPO = new Set(['SpellCheck', 'ejaan']);
// An unknown word used three times or more is a term, unless a known word is only one slip away ("seperate").
export function repeated(issues) {
  const n = new Map(); for (const i of issues) if (TYPO.has(i.rule)) { const w = i.text.toLowerCase(), o = n.get(w) || { n: 0, near: false }; o.n++; o.near ||= i.unsure || i.rule === 'SpellCheck' && w.length > 4 && i.text === w && i.fix.length > 0 && dist(w, i.fix[0]) < 2; n.set(w, o); }
  return new Set([...n].filter(([, o]) => o.n > 2 && !o.near).map(x => x[0]));
}
export function referenceLists(t) {                       // [start, end) of every reference list; a thesis may have one in each chapter
  const heads = [...t.matchAll(/^(?:#+\s*)?(?:\d+\.?\s+)?(?:references|bibliography|daftar pustaka|daftar referensi|daftar rujukan|referensi|works cited)\s*:?\s*$/gim)];
  return heads.map((m, k) => { const from = m.index + m[0].length, next = heads[k + 1]?.index ?? t.length, e = /^(?:#+\s*)?(?:(?:appendix|appendices|lampiran|supplementary|acknowledge?ments?|funding|author contributions?|conflicts? of interest|data availability|declarations?|footnotes|catatan kaki|ucapan terima kasih)\b.{0,80}|(?:chapter|bab|part)\s+(?:\d+|[IVXLC]+)\b.{0,120}|(?:tables?|figures?)(?: \d+.{0,120})?)$/im.exec(t.slice(from, next)); return [m.index, e ? from + e.index : next]; });
}
function dedupe(a) {                                       // own rules win over Harper on the same words
  const rank = i => (i.src === 'runtut' ? 0 : 1) + (i.fix.length ? 0 : .5) + (i.info ? 3 : 0);
  const out = [], box = new Map(); for (const i of [...a].sort((x, y) => rank(x) - rank(y) || y.sev - x.sev)) {      // boxes of 256 characters, so that not every pair is compared
    const e = Math.max(i.end, i.start + 1), from = i.start >> 8, to = (e - 1) >> 8; let free = true; for (let k = from; free && k <= to; k++) if (box.get(k)?.some(o => i.start < Math.max(o.end, o.start + 1) && e > o.start)) free = false;
    if (free) { out.push(i); for (let k = from; k <= to; k++) box.has(k) ? box.get(k).push(i) : box.set(k, [i]); } }
  return out.sort((x, y) => x.start - y.start);
}
