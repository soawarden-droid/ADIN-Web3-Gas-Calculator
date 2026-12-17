// Extracts the pure logic core from index.html and tests it.
// Run: node tests/run-tests.js
const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const core = html.split("// CORE-START")[1].split("// CORE-END")[0];
const api = new Function(core + `
return {UNITS,GAS_PRESETS,parseDecimal,toWei,formatWei,groupDigits,convertAll,weiToHex,hexToWei,
parseGasUnits,gasFeeWei,eip1559,legacyFee,usdExact,formatUSD,maxGasPriceGwei,affordability,
keccak256Hex,checksumAddress,validateAddress,makeQuiz,QUIZ_FACTS};`)();

let pass = 0, fail = 0;
function eq(actual, expected, name) {
  const a = String(actual), e = String(expected);
  if (a === e) { pass++; } else { fail++; console.log("FAIL:", name, "\n  got:", a, "\n  want:", e); }
}
function ok(cond, name) { eq(!!cond, true, name); }
function throws(fn, name) {
  try { fn(); fail++; console.log("FAIL (no throw):", name); } catch (e) { pass++; }
}

// --- unit definitions ---
eq(api.UNITS.length, 8, "8 units");
eq(api.UNITS.find(u => u.id === "gwei").exp, 9, "gwei = 10^9 wei");
eq(api.UNITS.find(u => u.id === "ether").exp, 18, "ETH = 10^18 wei");

// --- exact conversions (textbook values) ---
eq(api.toWei("1", 18), 1000000000000000000n, "1 ETH in wei");
eq(api.toWei("1", 9), 1000000000n, "1 gwei in wei");
eq(api.toWei("1.5", 18), 1500000000000000000n, "1.5 ETH in wei");
eq(api.toWei("0.000000001", 18), 1000000000n, "1e-9 ETH = 1 gwei in wei");
eq(api.toWei("21000", 9), 21000000000000n, "21000 gwei in wei");
eq(api.formatWei(1000000000000000000n, 18), "1", "wei -> 1 ETH");
eq(api.formatWei(1500000000000000000n, 9), "1500000000", "1.5 ETH in gwei");
eq(api.formatWei(1n, 18), "0.000000000000000001", "1 wei in ETH");
eq(api.formatWei(123456789n, 9), "0.123456789", "fractional gwei");
eq(api.formatWei(0n, 18), "0", "zero");
eq(api.formatWei(-1500000000000000000n, 18), "-1.5", "negative formatting");
eq(api.groupDigits("1000000000000000000"), "1,000,000,000,000,000,000", "grouping");
eq(api.groupDigits("0.00042"), "0.00042", "grouping small");
eq(api.groupDigits("-1234567.89"), "-1,234,567.89", "grouping negative decimal");

// round-trip every unit
for (const u of api.UNITS) {
  const v = u.exp === 0 ? "325" : "3.25"; // wei cannot be split
  eq(api.formatWei(api.toWei(v, u.exp), u.exp), v, "round-trip " + u.id);
}
const conv = api.convertAll("1", "ether");
eq(conv.rows.find(r => r.id === "gwei").value, "1000000000", "convertAll 1 ETH -> gwei");
eq(conv.rows.find(r => r.id === "wei").value, "1000000000000000000", "convertAll 1 ETH -> wei");
eq(api.convertAll("1000000000", "wei").rows.find(r => r.id === "gwei").value, "1", "1e9 wei -> 1 gwei");

// --- input honesty ---
throws(() => api.toWei("0.0000000000000000001", 18), "below 1 wei rejected");
throws(() => api.toWei("-1", 18), "negative amount rejected");
throws(() => api.toWei("abc", 18), "letters rejected");
throws(() => api.toWei("1e18", 18), "scientific notation rejected (plain numbers only)");
throws(() => api.toWei("", 18), "empty rejected");
eq(api.toWei("1,000.5", 9), 1000500000000n, "commas accepted");
eq(api.toWei(".5", 18), 500000000000000000n, "leading-dot accepted");

// --- hex ---
eq(api.weiToHex(1000000000000000000n), "0xde0b6b3a7640000", "1 ETH hex (known value)");
eq(api.hexToWei("0xde0b6b3a7640000"), 1000000000000000000n, "hex -> 1 ETH");
throws(() => api.hexToWei("de0b"), "hex without 0x rejected");
throws(() => api.hexToWei("0xzz"), "bad hex rejected");

// --- legacy gas ---
const leg = api.legacyFee("21000", "20");
eq(leg.feeWei, 420000000000000n, "21000 x 20 gwei fee wei");
eq(api.formatWei(leg.feeWei, 18), "0.00042", "21000 x 20 gwei = 0.00042 ETH");
eq(api.gasFeeWei(65000n, "10"), 650000000000000n, "token transfer 65k x 10 gwei");
throws(() => api.legacyFee("0", "20"), "zero gas units rejected");
throws(() => api.legacyFee("21.5", "20"), "fractional gas units rejected");

// --- EIP-1559 ---
const e1 = api.eip1559("21000", "12", "1.5", "30");
eq(api.formatWei(e1.effectiveWeiPerUnit, 9), "13.5", "effective = base+tip under cap");
eq(api.formatWei(e1.expectedFeeWei, 18), "0.0002835", "expected fee ETH");
eq(api.formatWei(e1.maxFeeWei, 18), "0.00063", "max fee ETH");
eq(api.formatWei(e1.refundWei, 18), "0.0003465", "refund ETH");
eq(e1.capped, false, "not capped");
eq(e1.stuck, false, "not stuck");
const e2 = api.eip1559("21000", "50", "2", "30");
eq(api.formatWei(e2.effectiveWeiPerUnit, 9), "30", "effective capped at max");
eq(e2.capped, true, "capped flag");
eq(e2.stuck, true, "stuck when max < base");
const e3 = api.eip1559("21000", "10", "5", "12");
eq(e3.capped, true, "capped when base+tip > max");
eq(e3.stuck, false, "not stuck when max >= base");

// --- USD (user price only) ---
eq(api.usdExact(1000000000000000000n, "3000"), "3000", "1 ETH at $3000");
eq(api.formatUSD(420000000000000n, "3000"), "$1.26", "0.00042 ETH at $3000 = $1.26");
eq(api.formatUSD(1000000000000000n, "3000"), "$3.00", "0.001 ETH at $3000");
eq(api.formatUSD(1000000000000n, "3000"), "$0.003", "tiny fee not shown as $0.00");
eq(api.formatUSD(0n, "3000"), "$0.00", "zero fee");
throws(() => api.formatUSD(1n, "-5"), "negative price rejected");

// --- budget reverse ---
const b1 = api.maxGasPriceGwei("1.26", "3000", "21000");
eq(b1.gwei, "20", "$1.26 budget at $3000 / 21000 units = 20 gwei");
const b2 = api.maxGasPriceGwei("2", "3000", "65000");
ok(api.gasFeeWei(65000n, b2.gwei) <= b2.budgetWei, "reverse price stays inside budget");
throws(() => api.maxGasPriceGwei("0", "3000", "21000"), "zero budget rejected");

// --- affordability ---
const a1 = api.affordability("0.1", 420000000000000n, "0.12");
eq(a1.ok, true, "0.1 send + fee fits 0.12");
eq(api.formatWei(a1.leftoverWei, 18), "0.01958", "leftover exact");
const a2 = api.affordability("0.1", 420000000000000n, "0.1002");
eq(a2.ok, false, "send fits but send+fee does not");
eq(api.formatWei(-a2.leftoverWei, 18), "0.00022", "shortfall exact");

// --- Keccak-256 known vectors ---
eq(api.keccak256Hex(""), "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470", "keccak256 empty");
eq(api.keccak256Hex("abc"), "4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45", "keccak256 abc");

// --- EIP-55 spec examples ---
const spec = [
  "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
  "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359",
  "0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB",
  "0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb"
];
for (const addr of spec) {
  eq(api.checksumAddress(addr.toLowerCase()), addr, "EIP-55 checksum " + addr.slice(0, 10));
  eq(api.validateAddress(addr).kind, "checksummed", "validate checksummed " + addr.slice(0, 10));
}
eq(api.validateAddress("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAEd").kind, "bad-checksum", "one flipped letter caught");
eq(api.validateAddress("0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed").kind, "all-lower", "all-lower has no checksum");
eq(api.validateAddress("0x5AAEB6053F3E94C9B9A09F33669435E7EF1BEAED").kind, "all-upper", "all-upper has no checksum");
eq(api.validateAddress("5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed").kind, "bad-format", "missing 0x caught");
eq(api.validateAddress("0x123").kind, "bad-format", "too short caught");
eq(api.validateAddress("0xZZZZb6053F3E94C9b9A09f33669435E7Ef1BeAed").kind, "bad-format", "non-hex caught");
eq(api.validateAddress("0x0000000000000000000000000000000000000000").isZero, true, "zero address flagged");
eq(api.validateAddress("").kind, "empty", "empty handled");

// --- presets & quiz ---
eq(api.GAS_PRESETS[0].units, 21000, "ETH send preset 21000");
ok(api.GAS_PRESETS.every(p => p.units > 0 && p.note), "presets labelled honestly");
for (let seed = 1; seed <= 50; seed++) {
  const quiz = api.makeQuiz(seed, 5);
  if (quiz.length !== 5) { fail++; console.log("FAIL quiz length seed", seed); continue; }
  for (const q of quiz) {
    if (q.options.length !== 4 || new Set(q.options).size !== 4 || q.answer < 0 || q.answer > 3) {
      fail++; console.log("FAIL quiz shape seed", seed, q.q);
    }
  }
}
pass++; // 50-seed quiz sweep as one check (failures counted above)
eq(JSON.stringify(api.makeQuiz(42, 5)), JSON.stringify(api.makeQuiz(42, 5)), "quiz deterministic per seed");

console.log(pass + "/" + (pass + fail) + " tests passed");
process.exit(fail ? 1 : 0);
