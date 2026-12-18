// Bulk IBAN checksum validator (entrypoint main.ts), Node stdlib only.
// Input: /input/<id>.in, one candidate per line (stdin if no /input).
// Output: /output/<id>.out, "<CC> VALID" or "<CC> INVALID" per line;
// XX when the first two non-space bytes are not ASCII letters.
// Rules: spaces stripped, ASCII letters uppercased, length 15..34,
// two letters + two digits + alphanumerics, rearranged mod-97 == 1.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const scratch = new Uint8Array(64); // reused per line, no allocation
const letter = (c: number) => c >= 65 && c <= 90;
const digit = (c: number) => c >= 48 && c <= 57;

function judge(buf: Buffer, start: number, end: number, out: string[]) {
  let n = 0;
  for (let i = start; i < end; i++) {
    let c = buf[i];
    if (c === 32) continue;
    if (c >= 97 && c <= 122) c -= 32;
    scratch[n++] = c;
    if (n > 34) break;
  }
  if (n < 2 || !letter(scratch[0]) || !letter(scratch[1])) {
    out.push("XX INVALID");
    return;
  }
  const cc = String.fromCharCode(scratch[0], scratch[1]);
  let ok = n >= 15 && n <= 34 && digit(scratch[2]) && digit(scratch[3]);
  for (let i = 4; ok && i < n; i++) {
    const c = scratch[i];
    if (!digit(c) && !letter(c)) ok = false;
  }
  if (ok) {
    let rem = 0;
    for (let k = 0; k < n; k++) {
      const c = scratch[k < n - 4 ? k + 4 : k - (n - 4)];
      rem = digit(c) ? (rem * 10 + c - 48) % 97 : (rem * 100 + c - 55) % 97;
    }
    ok = rem === 1;
  }
  out.push(cc + (ok ? " VALID" : " INVALID"));
}

function run(buf: Buffer): string {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i <= buf.length; i++) {
    if (i === buf.length || buf[i] === 10) {
      let end = i;
      if (end > start && buf[end - 1] === 13) end--;
      if (end > start || i < buf.length) judge(buf, start, end, out);
      start = i + 1;
    }
  }
  return out.length ? out.join("\n") + "\n" : "";
}

if (existsSync("/input")) {
  mkdirSync("/output", { recursive: true });
  for (const name of readdirSync("/input")) {
    if (name.endsWith(".in")) {
      writeFileSync("/output/" + name.slice(0, -3) + ".out", run(readFileSync("/input/" + name)));
    }
  }
} else {
  const chunks: Buffer[] = [];
  process.stdin.on("data", (d: Buffer) => chunks.push(d));
  process.stdin.on("end", () => process.stdout.write(run(Buffer.concat(chunks))));
}
