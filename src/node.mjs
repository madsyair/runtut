import fs from 'fs';
import * as H from 'harper.js';
import { binaryInlined } from 'harper.js/binaryInlined';
import nspell from 'nspell';
import dict from 'dictionary-en';
import { Engine } from './engine.js';
import { make as makeId } from './id/mesin.js';
const R = f => fs.readFileSync(new URL('../data/id/' + f, import.meta.url), 'utf8');
export const indonesian = () => makeId({ aturan: JSON.parse(R('aturan.json')), kata: R('kamus/kata.txt'), inggris: R('inggris.txt') });
export async function make(d = 0) {
  const l = new H.LocalLinter({ binary: binaryInlined, dialect: d }); await l.setup();
  const sp = nspell(Buffer.from(dict.aff), Buffer.from(dict.dic)); const e = new Engine(l, w => sp.correct(w), indonesian()); await e.init(); return e;
}
