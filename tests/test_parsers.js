// Tes parser impor prompt (fungsi murni dari js/card.js). Jalankan: node tests/test_parsers.js
const fs = require("fs");
const path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js", "card.js"), "utf8");
const start = src.indexOf("function parseTxtPrompts");
const { parseTxtPrompts, parseCsvPrompts } = new Function(`${src.slice(start)}; return { parseTxtPrompts, parseCsvPrompts };`)();

let failed = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${ok ? "" : `\n     dapat:  ${JSON.stringify(got)}\n     harapan: ${JSON.stringify(want)}`}`);
}

eq("txt: baris kosong diabaikan", parseTxtPrompts("satu\n\n  dua  \r\ntiga\n"), ["satu", "dua", "tiga"]);
eq("csv: kolom pertama tanpa header", parseCsvPrompts("satu\ndua\n"), ["satu", "dua"]);
eq("csv: header 'prompt' dipakai", parseCsvPrompts("id,prompt,catatan\n1,kucing lucu,a\n2,anjing,b\n"), ["kucing lucu", "anjing"]);
eq("csv: koma di dalam tanda kutip", parseCsvPrompts('"malam, hujan",x\n"sore",y\n'), ["malam, hujan", "sore"]);
eq("csv: tanda kutip ganda di dalam field", parseCsvPrompts('"dia bilang ""halo""",x\n'), ['dia bilang "halo"']);
eq("csv: BOM dan CRLF", parseCsvPrompts("\uFEFFprompt\r\nsatu\r\ndua\r\n"), ["satu", "dua"]);
eq("csv: kosong", parseCsvPrompts(""), []);

console.log(failed ? `\n${failed} tes gagal.` : "\nSemua tes parser lolos.");
process.exit(failed ? 1 : 0);
