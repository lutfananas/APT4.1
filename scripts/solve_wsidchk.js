/**
 * Solver tantangan anti-bot "wsidchk" di ppm.unita.ac.id.
 * Menjalankan skrip challenge halaman asli dalam vm Node dengan stub DOM,
 * menangkap field form (id/ts/wsidchk/pdata/cttl), GET endpoint → simpan cookie,
 * lalu unduh halaman target yang sesungguhnya.
 * Pakai: node scripts/solve_wsidchk.js <url> <outfile.html> [cookiejar]
 */
const fs = require('fs');
const vm = require('vm');
const { execSync } = require('child_process');
const crypto = require('crypto');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function curl(url, jar, extra = '') {
  try {
    return execSync(
      `curl -s --compressed -b ${jar} -c ${jar} -A "${UA}" ${extra} "${url}"`,
      { maxBuffer: 64 * 1024 * 1024 },
    ).toString();
  } catch (e) {
    return '';
  }
}

async function main() {
  const [url, out, jarArg] = process.argv.slice(2);
  const jar = jarArg || '/tmp/wsidchk.jar';

  // 1. Ambil halaman (kemungkinan besar halaman tantangan)
  let html = curl(url, jar);
  const m = html.match(/<script nonce="[^"]*">\s*(var a0f[\s\S]*?)<\/script>/);
  if (!m) {
    // langsung dapat konten (sudah lewat challenge)
    fs.writeFileSync(out, html);
    console.log('LANGSUNG_OK (tanpa tantangan)');
    return;
  }
  const script = m[1];

  // 2. Jalankan skrip dalam sandbox dengan stub
  let captured = null;
  const sandbox = {
    navigator: {
      userAgent: UA,
      appVersion: '5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      language: 'id-ID',
      languages: ['id-ID', 'en-US', 'en'],
      plugins: { length: 0, __proto__: {} },
      mimeTypes: { length: 0, __proto__: {} },
    },
    window: null,
    document: null,
    Plugin: function () {},
    PluginArray: function () {},
    MimeType: function () {},
    MimeTypeArray: function () {},
    URLSearchParams,
    XMLHttpRequest: function () {
      this.open = (m, u) => console.log('XHR branch dipakai:', m, u);
      this.send = (b) => console.log('XHR body:', b);
    },
    setTimeout: (fn, t) => { console.log('setTimeout dipanggil t=' + t); fn(); },
    console,
  };
  sandbox.window = sandbox;
  sandbox.outerWidth = 1920;
  sandbox.outerHeight = 1080;
  sandbox.navigator.plugins.__proto__ = sandbox.PluginArray.prototype;
  sandbox.navigator.mimeTypes.__proto__ = sandbox.MimeTypeArray.prototype;
  sandbox.globalThis = sandbox;
  const el = () => {
    const e = { attrs: {}, children: [], style: {} };
    e.appendChild = (c) => e.children.push(c);
    e.submit = () => {
      console.log('submit() dipanggil; fields:', e.children.map(c => c.name).join(','));
      captured = {};
      for (const c of e.children) captured[c.name] = c.value;
      captured.__action = e.action;
      captured.__method = e.method;
    };
    return e;
  };
  sandbox.document = {
    getElementById: () => el(),
    createElement: () => el(),
    readyState: 'complete',
    addEventListener: (ev, fn) => { try { fn(); } catch (e) { console.error('cb err:', e.message); } },
    body: { appendChild: () => {} },
  };
  sandbox.window.addEventListener = (ev, fn) => { try { fn(); } catch (e) { console.error('cb err:', e.message); } };
  vm.createContext(sandbox);
  vm.runInContext(script, sandbox, { timeout: 5000 });
  if (sandbox.a0w) {
    for (const [n, f] of Object.entries(sandbox.a0w)) {
      let r; try { r = f(); } catch (e) { r = 'ERR:' + e.message; }
      console.log('check', n, '=', r);
    }
  }

  if (!captured || !captured.wsidchk) {
    console.error('!! gagal menangkap field wsidchk');
    process.exit(1);
  }
  console.log('field:', JSON.stringify(captured));

  // 3. GET endpoint challenge dengan cookie jar
  const qs = new URLSearchParams();
  for (const k of ['id', 'ts', 'wsidchk', 'pdata', 'cttl']) qs.append(k, captured[k] || '');
  const endpoint = captured.__action + '?' + qs.toString();
  execSync(`curl -s -D /tmp/chal_headers.txt -b ${jar} -c ${jar} -A "${UA}" \\
    -H "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8" \\
    -H "Accept-Language: id-ID,id;q=0.9,en;q=0.8" \\
    -H "Accept-Encoding: gzip, deflate, br" --compressed \\
    -H "Referer: ${url}" \\
    -H "Sec-Fetch-Dest: document" -H "Sec-Fetch-Mode: navigate" -H "Sec-Fetch-Site: same-origin" \\
    -H "Upgrade-Insecure-Requests: 1" \\
    -H "sec-ch-ua: \\"Not_A Brand\\";v=\\"8\\", \\"Chromium\\";v=\\"120\\", \\"Google Chrome\\";v=\\"120\\"" \\
    -H "sec-ch-ua-mobile: ?0" -H "sec-ch-ua-platform: \\"Windows\\"" \\
    -e "${url}" "https://ppm.unita.ac.id${endpoint}" -o /tmp/chal_resp.html -w "endpoint: %{http_code}\\n"`);
  console.log('resp endpoint:', fs.readFileSync('/tmp/chal_resp.html').toString().slice(0, 120).replace(/\n/g, ' '));

  // 4. Unduh ulang halaman target dengan cookie
  html = curl(url, jar);
  fs.writeFileSync(out, html);
  const ok = !/One moment|wsidchk/.test(html) && html.length > 5000;
  console.log(ok ? 'OK konten utuh' : `!! masih tantangan (len=${html.length})`);
  process.exit(ok ? 0 : 2);
}

main().catch(e => { console.error(e); process.exit(1); });
