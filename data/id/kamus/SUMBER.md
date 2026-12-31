# Source of kata.txt

`kata.txt` is derived from the Hunspell dictionary id_ID and is therefore covered by the GNU Lesser General Public License, version 3 (`LGPL-3.0.txt`, which adds to `GPL-3.0.txt`). It is kept apart from the MIT-licensed code; anyone may replace it with another word list in the same format.

- Dictionary: hunspell-id, https://github.com/shuLhan/hunspell-id, SPDX `LGPL-3.0-only`. Author: Benitius Brevoort; maintained by Shulhan and contributors. The author states in `libreoffice-extension/info/long-description.txt` that the files were GPL from 2004 to 2014 and MPL 2.0 / LGPL 3+ from 30 June 2014.
- The word list of 2004 goes back to Kurniadi, Volker Müller and Arno Brevoort, "covered by their original LGPL license" according to `debian/copyright`. No written consent of these contributors was found in the repository.
- How it was made: base words and the word forms that the affix rules allow and that occur in texts, one word a line. `!` marks a base word. The number is the base-2 logarithm of the count of Indonesian Wikipedia articles (dump of 1 November 2023, first part, 65,350 articles) that hold the word; it is our own count, not a published frequency list. `tools/buat_kata_id.py` makes the file.
