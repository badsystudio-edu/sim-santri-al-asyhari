// ======================= PEMBUAT KODE QR (tanpa pustaka luar) =======================
// Mode byte (UTF-8), tingkat koreksi L/M/Q/H, versi 1-40. Hasil: matriks boolean (true = modul gelap).

var QR_ECC_PER_BLOCK = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
};
var QR_NUM_BLOCKS = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
  H: [-1, 1, 1, 2, 4, 4, 6, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
};
var QR_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

function qrRawModules(ver) {
  var r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    var n = Math.floor(ver / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (ver >= 7) r -= 36;
  }
  return r;
}
function qrDataCodewords(ver, ecl) {
  return Math.floor(qrRawModules(ver) / 8) - QR_ECC_PER_BLOCK[ecl][ver] * QR_NUM_BLOCKS[ecl][ver];
}
function qrAlign(ver) {
  if (ver === 1) return [];
  var n = Math.floor(ver / 7) + 2;
  var step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
  var hasil = [6];
  for (var pos = ver * 4 + 10; hasil.length < n; pos -= step) hasil.splice(1, 0, pos);
  return hasil;
}
function qrGfKali(x, y) {
  var z = 0;
  for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; }
  return z;
}
function qrRsPembagi(derajat) {
  var hasil = [];
  for (var i = 0; i < derajat - 1; i++) hasil.push(0);
  hasil.push(1);
  var akar = 1;
  for (var a = 0; a < derajat; a++) {
    for (var j = 0; j < hasil.length; j++) {
      hasil[j] = qrGfKali(hasil[j], akar);
      if (j + 1 < hasil.length) hasil[j] ^= hasil[j + 1];
    }
    akar = qrGfKali(akar, 2);
  }
  return hasil;
}
function qrRsSisa(data, pembagi) {
  var hasil = pembagi.map(function () { return 0; });
  data.forEach(function (b) {
    var faktor = b ^ hasil.shift();
    hasil.push(0);
    pembagi.forEach(function (koef, i) { hasil[i] ^= qrGfKali(koef, faktor); });
  });
  return hasil;
}

function qrBuat(teks, ecl) {
  ecl = ecl || 'M';
  var utf8 = unescape(encodeURIComponent(String(teks)));
  var bytes = [];
  for (var i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));
  var ver, kapasitasBit;
  for (ver = 1; ver <= 40; ver++) {
    kapasitasBit = qrDataCodewords(ver, ecl) * 8;
    if (4 + (ver <= 9 ? 8 : 16) + bytes.length * 8 <= kapasitasBit) break;
  }
  if (ver > 40) throw new Error('Data terlalu panjang untuk kode QR');

  // ---- aliran bit data
  var bit = [];
  var taruh = function (nilai, panjang) { for (var k = panjang - 1; k >= 0; k--) bit.push((nilai >>> k) & 1); };
  taruh(4, 4); taruh(bytes.length, ver <= 9 ? 8 : 16);
  bytes.forEach(function (b) { taruh(b, 8); });
  taruh(0, Math.min(4, kapasitasBit - bit.length));
  taruh(0, (8 - bit.length % 8) % 8);
  for (var pad = 0xEC; bit.length < kapasitasBit; pad ^= 0xEC ^ 0x11) taruh(pad, 8);
  var data = [];
  for (var d = 0; d < bit.length; d += 8) { var v = 0; for (var e = 0; e < 8; e++) v = (v << 1) | bit[d + e]; data.push(v); }

  // ---- koreksi kesalahan Reed-Solomon + interleave
  var nBlok = QR_NUM_BLOCKS[ecl][ver], eccLen = QR_ECC_PER_BLOCK[ecl][ver];
  var mentah = Math.floor(qrRawModules(ver) / 8), nPendek = nBlok - mentah % nBlok, lenPendek = Math.floor(mentah / nBlok);
  var pembagi = qrRsPembagi(eccLen), blok = [];
  for (var bI = 0, kI = 0; bI < nBlok; bI++) {
    var dat = data.slice(kI, kI + lenPendek - eccLen + (bI < nPendek ? 0 : 1));
    kI += dat.length;
    var ecc = qrRsSisa(dat, pembagi);
    if (bI < nPendek) dat.push(0);
    blok.push(dat.concat(ecc));
  }
  var kode = [];
  for (var x = 0; x < blok[0].length; x++) blok.forEach(function (b, j) { if (x !== lenPendek - eccLen || j >= nPendek) kode.push(b[x]); });

  // ---- gambar pola fungsi
  var ukuran = ver * 4 + 17;
  var gelap = [], fungsi = [];
  for (var r = 0; r < ukuran; r++) { gelap.push(new Array(ukuran).fill(false)); fungsi.push(new Array(ukuran).fill(false)); }
  var set = function (cx, cy, g) { gelap[cy][cx] = g; fungsi[cy][cx] = true; };
  for (var t = 0; t < ukuran; t++) { set(6, t, t % 2 === 0); set(t, 6, t % 2 === 0); }
  var finder = function (cx, cy) {
    for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
      var dist = Math.max(Math.abs(dx), Math.abs(dy)), xx = cx + dx, yy = cy + dy;
      if (xx >= 0 && xx < ukuran && yy >= 0 && yy < ukuran) set(xx, yy, dist !== 2 && dist !== 4);
    }
  };
  finder(3, 3); finder(ukuran - 4, 3); finder(3, ukuran - 4);
  var al = qrAlign(ver);
  al.forEach(function (ay, iy) { al.forEach(function (ax, ix) {
    if ((iy === 0 && ix === 0) || (iy === 0 && ix === al.length - 1) || (iy === al.length - 1 && ix === 0)) return;
    for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }); });
  var formatBit = function (mask) {
    var dataF = (QR_FORMAT_BITS[ecl] << 3) | mask, rem = dataF;
    for (var q = 0; q < 10; q++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((dataF << 10) | rem) ^ 0x5412;
    var gb = function (i) { return ((bits >>> i) & 1) !== 0; };
    for (var a = 0; a <= 5; a++) set(8, a, gb(a));
    set(8, 7, gb(6)); set(8, 8, gb(7)); set(7, 8, gb(8));
    for (var b2 = 9; b2 < 15; b2++) set(14 - b2, 8, gb(b2));
    for (var c2 = 0; c2 < 8; c2++) set(ukuran - 1 - c2, 8, gb(c2));
    for (var d2 = 8; d2 < 15; d2++) set(8, ukuran - 15 + d2, gb(d2));
    set(8, ukuran - 8, true);
  };
  formatBit(0);
  if (ver >= 7) {
    var rem2 = ver;
    for (var q2 = 0; q2 < 12; q2++) rem2 = (rem2 << 1) ^ ((rem2 >>> 11) * 0x1F25);
    var bitsV = (ver << 12) | rem2;
    for (var vi = 0; vi < 18; vi++) {
      var gV = ((bitsV >>> vi) & 1) !== 0, aV = ukuran - 11 + vi % 3, bV = Math.floor(vi / 3);
      set(aV, bV, gV); set(bV, aV, gV);
    }
  }

  // ---- tempatkan data zigzag
  var idx = 0;
  for (var kanan = ukuran - 1; kanan >= 1; kanan -= 2) {
    if (kanan === 6) kanan = 5;
    for (var vert = 0; vert < ukuran; vert++) for (var j2 = 0; j2 < 2; j2++) {
      var xx2 = kanan - j2, naik = ((kanan + 1) & 2) === 0, yy2 = naik ? ukuran - 1 - vert : vert;
      if (!fungsi[yy2][xx2] && idx < kode.length * 8) { gelap[yy2][xx2] = ((kode[idx >>> 3] >>> (7 - (idx & 7))) & 1) !== 0; idx++; }
    }
  }

  // ---- pilih masker terbaik
  var terapkan = function (mask) {
    for (var yy = 0; yy < ukuran; yy++) for (var xx3 = 0; xx3 < ukuran; xx3++) {
      var inv;
      switch (mask) {
        case 0: inv = (xx3 + yy) % 2 === 0; break; case 1: inv = yy % 2 === 0; break; case 2: inv = xx3 % 3 === 0; break; case 3: inv = (xx3 + yy) % 3 === 0; break;
        case 4: inv = (Math.floor(xx3 / 3) + Math.floor(yy / 2)) % 2 === 0; break; case 5: inv = xx3 * yy % 2 + xx3 * yy % 3 === 0; break;
        case 6: inv = (xx3 * yy % 2 + xx3 * yy % 3) % 2 === 0; break; default: inv = ((xx3 + yy) % 2 + xx3 * yy % 3) % 2 === 0;
      }
      if (!fungsi[yy][xx3] && inv) gelap[yy][xx3] = !gelap[yy][xx3];
    }
  };
  var penalti = function () {
    var p = 0, y, x, i;
    for (y = 0; y < ukuran; y++) { var run = 1; for (x = 1; x < ukuran; x++) { if (gelap[y][x] === gelap[y][x - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
    for (x = 0; x < ukuran; x++) { var run2 = 1; for (y = 1; y < ukuran; y++) { if (gelap[y][x] === gelap[y - 1][x]) { run2++; if (run2 === 5) p += 3; else if (run2 > 5) p++; } else run2 = 1; } }
    for (y = 0; y < ukuran - 1; y++) for (x = 0; x < ukuran - 1; x++) { var c = gelap[y][x]; if (c === gelap[y][x + 1] && c === gelap[y + 1][x] && c === gelap[y + 1][x + 1]) p += 3; }
    var jumlahGelap = 0;
    for (y = 0; y < ukuran; y++) for (i = 0; i < ukuran; i++) if (gelap[y][i]) jumlahGelap++;
    p += Math.floor(Math.abs(jumlahGelap * 20 - ukuran * ukuran * 10) / (ukuran * ukuran)) * 10;
    return p;
  };
  var terbaik = 0, penaltiTerkecil = Infinity;
  for (var m = 0; m < 8; m++) {
    terapkan(m); formatBit(m);
    var pm = penalti();
    if (pm < penaltiTerkecil) { penaltiTerkecil = pm; terbaik = m; }
    terapkan(m);
  }
  terapkan(terbaik); formatBit(terbaik);
  return { versi: ver, ukuran: ukuran, modul: gelap };
}

// ---- keluaran: tabel HTML (aman untuk HTML->PDF), SVG, dan PNG (untuk Google Docs)
function qrTabelHtml(teks, px) {
  var q = qrBuat(teks, 'M'), s = px || 3, tepi = 4, n = q.ukuran + tepi * 2, baris = '';
  for (var y = 0; y < n; y++) {
    baris += '<tr>';
    for (var x = 0; x < n; x++) {
      var yy = y - tepi, xx = x - tepi, g = yy >= 0 && yy < q.ukuran && xx >= 0 && xx < q.ukuran && q.modul[yy][xx];
      baris += '<td style="width:' + s + 'px;height:' + s + 'px;padding:0;background:' + (g ? '#000000' : '#FFFFFF') + ';"></td>';
    }
    baris += '</tr>';
  }
  return '<table style="border-collapse:collapse;border-spacing:0;table-layout:fixed;">' + baris + '</table>';
}
function qrSvg(teks, px) {
  var q = qrBuat(teks, 'M'), tepi = 4, n = q.ukuran + tepi * 2, d = '';
  for (var y = 0; y < q.ukuran; y++) for (var x = 0; x < q.ukuran; x++) if (q.modul[y][x]) d += 'M' + (x + tepi) + ',' + (y + tepi) + 'h1v1h-1z';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" width="' + (px || 120) + '" height="' + (px || 120) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
}
var QR_CRC_TABEL = null;
function qrCrc32(bytes) {
  if (!QR_CRC_TABEL) { QR_CRC_TABEL = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; QR_CRC_TABEL[n] = c >>> 0; } }
  var crc = 0xFFFFFFFF;
  for (var i = 0; i < bytes.length; i++) crc = QR_CRC_TABEL[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function qrPngBytes(teks, skala) {
  var q = qrBuat(teks, 'M'), s = skala || 4, tepi = 4, n = (q.ukuran + tepi * 2) * s;
  var baris = Math.ceil(n / 8), raw = [];
  for (var y = 0; y < n; y++) {
    raw.push(0);
    var rowBytes = new Array(baris).fill(255); // 1 = putih
    for (var x = 0; x < n; x++) {
      var yy = Math.floor(y / s) - tepi, xx = Math.floor(x / s) - tepi;
      if (yy >= 0 && yy < q.ukuran && xx >= 0 && xx < q.ukuran && q.modul[yy][xx]) rowBytes[x >> 3] &= ~(0x80 >> (x & 7));
    }
    for (var b = 0; b < baris; b++) raw.push(rowBytes[b]);
  }
  var z = [0x78, 0x01], pos = 0;
  while (pos < raw.length) {
    var len = Math.min(65535, raw.length - pos), akhir = pos + len >= raw.length ? 1 : 0;
    z.push(akhir, len & 255, len >>> 8, (~len) & 255, ((~len) >>> 8) & 255);
    for (var i = 0; i < len; i++) z.push(raw[pos + i]);
    pos += len;
  }
  var a = 1, bb = 0;
  raw.forEach(function (v) { a = (a + v) % 65521; bb = (bb + a) % 65521; });
  z.push((bb >>> 8) & 255, bb & 255, (a >>> 8) & 255, a & 255);
  var u32 = function (v) { return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; };
  var chunk = function (tipe, isi) {
    var tb = [tipe.charCodeAt(0), tipe.charCodeAt(1), tipe.charCodeAt(2), tipe.charCodeAt(3)];
    return u32(isi.length).concat(tb, isi, u32(qrCrc32(tb.concat(isi))));
  };
  return [137, 80, 78, 71, 13, 10, 26, 10].concat(chunk('IHDR', u32(n).concat(u32(n), [1, 0, 0, 0, 0])), chunk('IDAT', z), chunk('IEND', []));
}
var QR_B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function qrBase64(bytes) {
  var s = '';
  for (var i = 0; i < bytes.length; i += 3) {
    var b0 = bytes[i], b1 = i + 1 < bytes.length ? bytes[i + 1] : 0, b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    s += QR_B64.charAt(b0 >> 2) + QR_B64.charAt(((b0 & 3) << 4) | (b1 >> 4)) + (i + 1 < bytes.length ? QR_B64.charAt(((b1 & 15) << 2) | (b2 >> 6)) : '=') + (i + 2 < bytes.length ? QR_B64.charAt(b2 & 63) : '=');
  }
  return s;
}
function qrPngBase64(teks, skala) { return qrBase64(qrPngBytes(teks, skala)); }
