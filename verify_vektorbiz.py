#!/usr/bin/env python3
"""
Verification Suite for VektorBiz VN v2.0 (Grade S — Zero Emoji + B2B Contract Studio + Pro Key Security)
Verifies:
1. Required project files and .assetsignore security rules
2. Zero UI emoji characters across index.html, styles.css, app.js
3. SEO metadata, OpenGraph, JSON-LD, robots.txt, sitemap.xml (#contract included)
4. Tab 3 B2B Legal Service Contract & Acceptance Minutes Studio elements & 1-click tax bridges
5. Real Node.js unit tests on app.js (verifyProKey security, numberToVietnameseWords, calculateInstallments, buildContractPaymentMemo)
6. MBBank 0363936912 integrity (Zero fake account holder name)
7. Live VietQR Business API & VietQR Image API
8. Local HTTP 200 serving
"""

import json
import os
import re
import socket
import subprocess
import sys
import threading
import urllib.error
import urllib.request
from http.server import HTTPServer, SimpleHTTPRequestHandler

PROJECT_DIR = os.path.dirname(os.path.abspath(__file__))

EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001F5FF"
    "\U0001F600-\U0001F64F"
    "\U0001F680-\U0001F6FF"
    "\U0001F700-\U0001F77F"
    "\U0001F900-\U0001F9FF"
    "\U0001FA70-\U0001FAFF"
    "\u2600-\u26FF"
    "\u2700-\u27BF"
    "\u231A-\u231B"
    "\u23E9-\u23FA"
    "\u2B50"
    "\u2B55"
    "\u2139"
    "]",
    flags=re.UNICODE,
)


def log(msg: str, status: str = "INFO") -> None:
    print(f"[{status}] {msg}")


def test_files_and_assetsignore() -> bool:
    required_files = [
        "index.html",
        "styles.css",
        "app.js",
        "robots.txt",
        "sitemap.xml",
        "wrangler.jsonc",
        ".assetsignore",
        ".gitignore",
        "README.md",
    ]
    for rf in required_files:
        path = os.path.join(PROJECT_DIR, rf)
        if not os.path.isfile(path):
            log(f"Missing required file: {rf}", "FAIL")
            return False
        log(f"File verified: {rf} ({os.path.getsize(path)} bytes)", "PASS")

    with open(os.path.join(PROJECT_DIR, ".assetsignore"), "r", encoding="utf-8") as f:
        ai = f.read()
    for blocked in ("wrangler.jsonc", "verify_vektorbiz.py", "DEPLOY_PLAN.md", ".git*", "scripts"):
        assert blocked in ai, f".assetsignore missing blocked entry: {blocked}"
    assert os.path.isfile(os.path.join(PROJECT_DIR, "scripts", "issue_pro_key.py")), "Missing scripts/issue_pro_key.py"
    log(".assetsignore security rules & scripts/issue_pro_key.py verified", "PASS")
    return True


SEO_PAGES = (
    "tra-cuu-ma-so-thue/index.html",
    "mau-hop-dong-dich-vu/index.html",
    "bien-ban-nghiem-thu/index.html",
    "tao-ma-vietqr/index.html",
)


def test_zero_emoji() -> bool:
    targets = ("index.html", "styles.css", "app.js") + SEO_PAGES
    for fname in targets:
        fpath = os.path.join(PROJECT_DIR, fname)
        assert os.path.isfile(fpath), f"Missing target file: {fname}"
        with open(fpath, "r", encoding="utf-8") as f:
            for lineno, line in enumerate(f, start=1):
                m = EMOJI_RE.search(line)
                if m:
                    log(f"Emoji detected in {fname}:{lineno}: {repr(m.group(0))} | {line.strip()[:80]}", "FAIL")
                    return False
                if "cdudu_bot" in line.lower():
                    log(f"CRITICAL SECURITY LEAK: internal bot handle found in {fname}:{lineno}", "FAIL")
                    return False
    log(f"Zero-emoji & zero-bot-leak inspection PASSED across {len(targets)} files (0 hits)", "PASS")
    return True


def test_source_code_integrity() -> bool:
    with open(os.path.join(PROJECT_DIR, "index.html"), "r", encoding="utf-8") as f:
        html = f.read()
    with open(os.path.join(PROJECT_DIR, "styles.css"), "r", encoding="utf-8") as f:
        css = f.read()
    with open(os.path.join(PROJECT_DIR, "app.js"), "r", encoding="utf-8") as f:
        js = f.read()
    with open(os.path.join(PROJECT_DIR, "robots.txt"), "r", encoding="utf-8") as f:
        robots = f.read()
    with open(os.path.join(PROJECT_DIR, "sitemap.xml"), "r", encoding="utf-8") as f:
        sitemap = f.read()

    # 1. SEO & Metadata
    assert "VektorBiz VN" in html, "Missing brand title in index.html"
    assert 'rel="canonical"' in html and "https://biz.ecosy.pro/" in html, "Missing canonical link"
    assert 'application/ld+json' in html and "SoftwareApplication" in html, "Missing JSON-LD schema"
    assert "tabular-nums" in css and "Be Vietnam Pro" in css and "Be+Vietnam+Pro" in html, "Missing Grade S typography/tabular-nums"
    log("SEO, JSON-LD & Grade S typography verified", "PASS")

    # 2. Tab 3 Contract & Acceptance Studio
    for marker in (
        'id="tab-contract"',
        "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM",
        "Độc lập - Tự do - Hạnh phúc",
        "91/2015/QH13",
        "36/2005/QH11",
        "HỢP ĐỒNG DỊCH VỤ",
        "BIÊN BẢN NGHIỆM THU VÀ THANH LÝ HỢP ĐỒNG",
        "ĐIỀU 7. GIẢI QUYẾT TRANH CHẤP VÀ HIỆU LỰC HỢP ĐỒNG",
        "applyToContractPartyA()",
        "applyToContractPartyB()",
        "savePartyBProfile()",
        "exportContractJson()",
        "triggerImportContractJson()",
        'id="contractQrImg"',
        'id="contractSchedule"',
        'id="contractQrMode"',
    ):
        assert marker in html, f"Missing contract studio marker in index.html: {marker}"
    log("Tab 3 B2B Legal Service Contract & Acceptance Studio markup verified", "PASS")

    # 3. Tab 5 Quick VietQR
    assert 'id="tab-quickqr"' in html and 'id="quickQrImg"' in html, "Missing QuickQR tab elements"
    assert "Tạo miễn phí tại" in html, "Missing viral QuickQR footer"
    log("Quick VietQR Standee markup verified", "PASS")

    # 4. Pro Modal MBBank 0363936912 Honesty, No Internal Bot Leak & Security Patch
    assert "0363936912" in html and "MBBank" in html, "Missing MBBank 0363936912 in index.html"
    assert "Xác thực tự động qua NAPAS 247" in html, "Missing honest NAPAS account holder status"
    for fname, content in (("index.html", html), ("styles.css", css), ("app.js", js)):
        assert "cdudu_bot" not in content.lower(), f"CRITICAL SECURITY LEAK: internal bot handle found in {fname}!"
    for support_marker in (
        "support@ecosy.pro",
        "lehongduc.08082002@gmail.com",
        "https://ecosy.pro/support",
        'id="btnSendReceiptEmail"',
        "copyReceiptTemplate()",
        'id="btnSubmitBizReceipt"',
        'id="receiptContactInput"',
        'id="receiptTransferRefInput"',
        'id="receiptSubmitSuccess"',
        "submitBizReceipt()",
    ):
        assert support_marker in html, f"Missing Ecosy Studio support/receipt funnel element: {support_marker}"
    assert "https://api.ecosy.pro/v1/intake/biz-receipt" in js, "Missing live intake endpoint in app.js"
    assert "rawKey.length >= 12" not in js, "CRITICAL: Old Pro Key length>=12 backdoor still present!"
    assert "rawKey.startsWith('VBZ-PRO-')" not in js, "CRITICAL: Weak Pro Key prefix check still present!"
    assert "verifyProKey" in js and "computeProKeyChecksum" in js, "Missing checksummed verifyProKey in app.js"
    log("MBBank 0363936912 integrity, 0 internal bot leak, email receipt funnel & Pro Key security verified", "PASS")

    # 5. CSS responsive & isolated print checks
    assert "@media print" in css, "Missing @media print"
    assert 'data-print-target="contract"' in css and 'data-print-target="quote"' in css, "Missing isolated print targets"
    assert "overflow-x: hidden" in css, "Missing overflow-x hidden guard"
    log("styles.css responsive & isolated A4 print rules verified", "PASS")

    # 6. robots.txt, sitemap.xml & 4 Vietnamese SEO landing pages
    assert "User-agent: *" in robots and "sitemap.xml" in robots, "Invalid robots.txt"
    assert "<urlset" in sitemap and "https://biz.ecosy.pro/#contract" in sitemap, "Missing #contract in sitemap.xml"
    for slug in (
        "tra-cuu-ma-so-thue",
        "mau-hop-dong-dich-vu",
        "bien-ban-nghiem-thu",
        "tao-ma-vietqr",
    ):
        expected_url = f"https://biz.ecosy.pro/{slug}/"
        assert expected_url in sitemap, f"Missing SEO URL in sitemap.xml: {expected_url}"
        page_path = os.path.join(PROJECT_DIR, slug, "index.html")
        with open(page_path, "r", encoding="utf-8") as sf:
            page_html = sf.read()
        assert f'rel="canonical" href="{expected_url}"' in page_html, f"Missing canonical in {slug}/index.html"
        assert '"@type": "FAQPage"' in page_html, f"Missing JSON-LD FAQPage in {slug}/index.html"
        assert '"@type": "SoftwareApplication"' in page_html, f"Missing JSON-LD SoftwareApplication in {slug}/index.html"
        assert f'href="/{slug}/"' in html, f"Missing footer internal link to /{slug}/ in index.html"
    log("robots.txt, sitemap.xml & 4 Vietnamese SEO landing pages verified", "PASS")
    return True


def test_node_unit_tests() -> bool:
    app_js_path = os.path.join(PROJECT_DIR, "app.js").replace("\\", "\\\\")
    node_script = f"""
const assert = require('assert');
const app = require('{app_js_path}');

// 1. Pro Key security tests (must reject random >=12 char strings & fake prefixes)
const badKeys = [
  '',
  'ABCDEFGHIJKL',
  '1234567890123456',
  'VEKTORBIZ-VIP-2026',
  'PRO-MB-0363936912',
  'CEO-DAVID-UNLIMITED',
  'VBZ-PRO-1234',
  'VBZ-PRO-2026-0000',
  'VBZ-PRO-ABCD-FFFF',
  'VBZ-PRO-2026-ZZZZ'
];
for (const k of badKeys) {{
  assert.strictEqual(app.verifyProKey(k), false, 'Expected rejection for bad key: ' + k);
}}

// Must accept legitimately checksummed keys
for (const body of ['2026', 'A9K2', 'B2B9', 'EC01']) {{
  const csum = app.computeProKeyChecksum(body);
  assert.match(csum, /^[0-9A-F]{{4}}$/, 'Checksum must be 4 uppercase hex chars');
  const goodKey = `VBZ-PRO-${{body}}-${{csum}}`;
  assert.strictEqual(app.verifyProKey(goodKey), true, 'Expected acceptance for valid key: ' + goodKey);
  assert.strictEqual(app.verifyProKey(goodKey.toLowerCase()), true, 'Case-insensitive valid key failed');
  const tampered = `VBZ-PRO-${{body}}-${{csum === '0000' ? '0001' : '0000'}}`;
  assert.strictEqual(app.verifyProKey(tampered), false, 'Tampered key must fail: ' + tampered);
}}

// 2. Vietnamese amount-in-words tests (including tricky zero-middle groups)
assert.strictEqual(app.numberToVietnameseWords(0), 'Không đồng chẵn.');
assert.strictEqual(app.numberToVietnameseWords(15), 'Mười lăm đồng chẵn.');
assert.strictEqual(app.numberToVietnameseWords(21), 'Hai mươi mốt đồng chẵn.');
assert.strictEqual(app.numberToVietnameseWords(105), 'Một trăm lẻ năm đồng chẵn.');
assert.strictEqual(app.numberToVietnameseWords(49000), 'Bốn mươi chín nghìn đồng chẵn.');
assert.strictEqual(app.numberToVietnameseWords(1000000), 'Một triệu đồng chẵn.');
assert.strictEqual(app.numberToVietnameseWords(1000005), 'Một triệu không trăm lẻ năm đồng chẵn.');
assert.strictEqual(app.numberToVietnameseWords(21600000), 'Hai mươi mốt triệu sáu trăm nghìn đồng chẵn.');

// 3. Integer installment math (zero rounding drift)
const inst2 = app.calculateInstallments(333333, '2', 33);
assert.strictEqual(inst2.depositAmount + inst2.finalAmount, 333333, 'Installments must sum exactly to grandTotal');
const inst1 = app.calculateInstallments(21600000, '1', 50);
assert.strictEqual(inst1.depositAmount, 21600000);
assert.strictEqual(inst1.finalAmount, 0);

// 4. VietQR memo builder
assert.strictEqual(app.buildContractPaymentMemo('deposit', 'HD-2026-4082'), 'TAM UNG HD20264082');
assert.strictEqual(app.buildContractPaymentMemo('final', 'HD-2026-4082'), 'TAT TOAN HD20264082');
assert.strictEqual(app.buildContractPaymentMemo('full', 'HD-2026-4082'), 'THANH TOAN HD20264082');

// 5. Pro receipt email funnel helpers
const mailto = app.buildProReceiptMailto('VBZ4821', 'month', 49000);
assert.ok(mailto.startsWith('mailto:support@ecosy.pro?cc=lehongduc.08082002@gmail.com&subject='), 'Mailto format invalid');
assert.ok(mailto.includes('VEKTORBIZ%20PRO%20VBZ4821'), 'Mailto missing order code');
const tpl = app.buildProReceiptTemplate('VBZ4821', 'life', 99000);
assert.ok(tpl.includes('VEKTORBIZ PRO VBZ4821') && tpl.includes('0363936912'), 'Receipt template missing fields');
const livePayload = app.buildBizReceiptPayload('vbz4821', 'life', 99000, ' 0909123456 ', ' FT123 ', '');
assert.strictEqual(livePayload.orderCode, 'VBZ4821');
assert.strictEqual(livePayload.plan, 'life');
assert.strictEqual(livePayload.amountVnd, 99000);
assert.strictEqual(livePayload.customerContact, '0909123456');
assert.strictEqual(livePayload.transferRef, 'FT123');
assert.strictEqual(livePayload.website, '');

// 6. Hash route resolver (including #acceptance -> contract/acceptance mode)
const accRoute = app.resolveHashRoute('#acceptance');
assert.strictEqual(accRoute.tab, 'contract');
assert.strictEqual(accRoute.contractMode, 'acceptance');
const taxRoute = app.resolveHashRoute('#tax');
assert.strictEqual(taxRoute.tab, 'tax');
const qrRoute = app.resolveHashRoute('#quickqr');
assert.strictEqual(qrRoute.tab, 'quickqr');

console.log('NODE_UNIT_TESTS_OK');
"""
    proc = subprocess.run(["node", "-e", node_script], capture_output=True, text=True, check=False)
    if proc.returncode != 0 or "NODE_UNIT_TESTS_OK" not in proc.stdout:
        log(f"Node.js unit tests failed (rc={proc.returncode}): {proc.stderr or proc.stdout}", "FAIL")
        return False

    # 6. Cross-verify Python scripts/issue_pro_key.py bit-for-bit parity with Node app.js verifyProKey()
    issuer_script = os.path.join(PROJECT_DIR, "scripts", "issue_pro_key.py")
    py_proc = subprocess.run(
        [sys.executable, issuer_script, "--code", "2026", "--count", "3", "--json"],
        capture_output=True,
        text=True,
        check=False,
    )
    if py_proc.returncode != 0:
        log(f"issue_pro_key.py execution failed: {py_proc.stderr}", "FAIL")
        return False
    issued = json.loads(py_proc.stdout)
    assert issued.get("ok") is True and len(issued.get("keys", [])) == 3
    keys_json = json.dumps(issued["keys"])
    parity_js = f"""
const assert = require('assert');
const app = require('{app_js_path}');
const keys = {keys_json};
for (const k of keys) {{
  assert.strictEqual(app.verifyProKey(k), true, 'JS verifyProKey rejected Python-issued key: ' + k);
}}
console.log('PY_JS_PARITY_OK:' + keys[0]);
"""
    p_proc = subprocess.run(["node", "-e", parity_js], capture_output=True, text=True, check=False)
    if p_proc.returncode != 0 or "PY_JS_PARITY_OK:" not in p_proc.stdout:
        log(f"Python <-> JS Pro Key parity failed: {p_proc.stderr or p_proc.stdout}", "FAIL")
        return False
    log(f"Node.js unit tests & Python<->JS Pro Key parity PASSED ({p_proc.stdout.strip()})", "PASS")
    return True


def test_live_vietqr_apis() -> bool:
    biz_url = "https://api.vietqr.io/v2/business/0100109106"
    req = urllib.request.Request(biz_url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            assert data.get("code") == "00"
            company_name = data.get("data", {}).get("name", "")
            assert "QUÂN ĐỘI" in company_name
            log(f"Live VietQR Business API verified: {company_name}", "PASS")
    except Exception as e:
        log(f"Live VietQR Business API failed: {e}", "FAIL")
        return False

    qr_url = "https://img.vietqr.io/image/MB-0363936912-compact2.png?amount=10800000&addInfo=TAM%20UNG%20HD20264082"
    req_qr = urllib.request.Request(qr_url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req_qr, timeout=12) as resp:
            assert resp.status == 200
            content = resp.read()
            assert len(content) > 1000
            log(f"Live VietQR Contract QR Image verified ({len(content)} bytes)", "PASS")
    except Exception as e:
        log(f"Live VietQR Image failed: {e}", "FAIL")
        return False
    return True


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def test_local_http_serving() -> bool:
    port = find_free_port()
    orig_dir = os.getcwd()
    os.chdir(PROJECT_DIR)

    class QuietHandler(SimpleHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

    httpd = HTTPServer(("127.0.0.1", port), QuietHandler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    base = f"http://127.0.0.1:{port}"
    try:
        for path in (
            "/",
            "/styles.css",
            "/app.js",
            "/robots.txt",
            "/sitemap.xml",
            "/tra-cuu-ma-so-thue/",
            "/mau-hop-dong-dich-vu/",
            "/bien-ban-nghiem-thu/",
            "/tao-ma-vietqr/",
        ):
            with urllib.request.urlopen(f"{base}{path}", timeout=5) as r:
                assert r.status == 200, f"{path} returned {r.status}"
                body = r.read().decode("utf-8")
                if path == "/":
                    assert "tab-contract" in body and "VektorBiz VN" in body
        log("Local HTTP serving verified (200 OK for root, assets, sitemap & 4 SEO landing pages)", "PASS")
        return True
    except Exception as e:
        log(f"Local HTTP serving failed: {e}", "FAIL")
        return False
    finally:
        httpd.shutdown()
        httpd.server_close()
        os.chdir(orig_dir)


def main() -> None:
    log("=== Starting VektorBiz VN v2.0 Verification Suite ===", "INIT")
    checks = [
        test_files_and_assetsignore,
        test_zero_emoji,
        test_source_code_integrity,
        test_node_unit_tests,
        test_live_vietqr_apis,
        test_local_http_serving,
    ]
    for fn in checks:
        if not fn():
            sys.exit(1)
    log("=== ALL VEKTORBIZ VN v2.0 CHECKS PASSED (exit=0) ===", "SUCCESS")
    sys.exit(0)


if __name__ == "__main__":
    main()
