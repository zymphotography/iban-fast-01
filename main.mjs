// Fastest bulk IBAN checksum validator (Node, standard library only).
// Reads candidates one per line from /input/<id>.in (or stdin) and writes
// "<CC> VALID" / "<CC> INVALID" per line to /output/<id>.out (or stdout).
// One byte pass per line: spaces are skipped, letters uppercased in place,
// then the ISO 13616 mod-97 check runs body-first, head last.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

function validateLine(buf, start, end, out) {
  // Normalize into a fixed scratch: strip spaces, uppercase ASCII letters.
  let n = 0;
  for (let i = start; i < end; i++) {
    let c = buf[i];
    if (c === 32) continue; // space
    if (c >= 97 && c <= 122) c -= 32; // a-z -> A-Z
    scratch[n++] = c;
    if (n > 34) break;
  }
  const isLetter = (c) => c >= 65 && c <= 90;
  if (n < 2 || !isLetter(scratch[0]) || !isLetter(scratch[1])) {
    out.push("XX INVALID");
    return;
  }
  const cc = String.fromCharCode(scratch[0], scratch[1]);
  let ok = n >= 15 && n <= 34;
  if (ok) {
    // Check digits at positions 2-3, alphanumerics after.
    if (!(scratch[2] >= 48 && scratch[2] <= 57 && scratch[3] >= 48 && scratch[3] <= 57)) {
      ok = false;
    } else {
      for (let i = 4; i < n; i++) {
        const c = scratch[i];
        if (!((c >= 48 && c <= 57) || isLetter(c))) { ok = false; break; }
      }
    }
  }
  if (ok) {
    // Mod-97 over the rearranged IBAN: body (from index 4), then head.
    let rem = 0;
    for (let k = 0; k < n; k++) {
      const c = scratch[k < n - 4 ? k + 4 : k - (n - 4)];
      if (c <= 57) rem = (rem * 10 + (c - 48)) % 97;
      else rem = (rem * 100 + (c - 55)) % 97; // A=10 .. Z=35
    }
    ok = rem === 1;
  }
  out.push(ok ? cc + " VALID" : cc + " INVALID");
}

const scratch = new Uint8Array(64);

function processBuffer(buf) {
  const out = [];
  let start = 0;
  for (let i = 0; i <= buf.length; i++) {
    if (i === buf.length || buf[i] === 10) {
      let end = i;
      if (end > start && buf[end - 1] === 13) end--; // CR
      // A trailing newline ends the last candidate; it is not a new one.
      if (end > start || i < buf.length) validateLine(buf, start, end, out);
      start = i + 1;
    }
  }
  return out.length ? out.join("\n") + "\n" : "";
}

if (existsSync("/input")) {
  mkdirSync("/output", { recursive: true });
  for (const name of readdirSync("/input")) {
    if (!name.endsWith(".in")) continue;
    const result = processBuffer(readFileSync("/input/" + name));
    writeFileSync("/output/" + name.slice(0, -3) + ".out", result);
  }
} else {
  const chunks = [];
  process.stdin.on("data", (d) => chunks.push(d));
  process.stdin.on("end", () => {
    process.stdout.write(processBuffer(Buffer.concat(chunks)));
  });
}
