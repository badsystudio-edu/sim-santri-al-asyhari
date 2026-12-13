// Fitur lanjutan: info publik di halaman login, pengumuman, kalender, notifikasi wali,
// nilai, raport, pelanggaran, Jumat Amal, dan pengaturan akademik.

const BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function fmtTanggal(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
  return m ? `${parseInt(m[3], 10)} ${BULAN_SINGKAT[parseInt(m[2], 10) - 1]} ${m[1]}` : esc(s);
}
function rupiah(n) { return "Rp " + Number(n || 0).toLocaleString("id-ID"); }
function ringkas(teks, n) { const t = String(teks || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; }
function warnaKategori(k) { return ({ Libur: "#EF4444", Ujian: "#F59E0B", Kegiatan: "#059669", Rapat: "#3B82F6", Lainnya: "#64748B" })[k] || "#64748B"; }
const KATEGORI_AGENDA = ["Kegiatan", "Libur", "Ujian", "Rapat", "Lainnya"];

function tampilToast(judul, isi) {
  let w = document.getElementById("toast-wrap");
  if (!w) { w = document.createElement("div"); w.id = "toast-wrap"; document.body.appendChild(w); }
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = `<b>${esc(judul)}</b><div>${esc(isi)}</div>`;
  t.onclick = () => { Router.go("notifikasi"); t.remove(); };
  w.appendChild(t);
  setTimeout(() => t.remove(), 7000);
}

// ======================= PENGUMUMAN (kartu interaktif: ketuk untuk membuka) =======================

function renderPengumumanList(items) {
  if (!items || items.length === 0) return `<div class="empty-state">Belum ada pengumuman.</div>`;
  return items.map(p => `
    <div class="pgm" data-id="${esc(p.id)}" data-gambar="${p.ada_gambar ? 1 : 0}">
      <div class="pgm-head">
        <div><span class="chip chip-juz">${esc(p.kategori || "Kegiatan")}</span> <span class="text-muted text-sm">${fmtTanggal(p.tanggal)}</span></div>
        <div class="pgm-judul">${esc(p.judul)}</div>
        <div class="pgm-ringkas">${esc(ringkas(p.isi, 110))} <span style="color:var(--azure);">Selengkapnya</span></div>
      </div>
      <div class="pgm-detail" hidden><div class="pgm-gambar"></div><div>${esc(p.isi).replace(/\n/g, "<br>")}</div></div>
    </div>`).join("");
}

function pasangInteraksiPengumuman(root) {
  root.querySelectorAll(".pgm-head").forEach(h => {
    h.addEventListener("click", async () => {
      const kotak = h.parentElement, det = kotak.querySelector(".pgm-detail");
      const buka = det.hidden;
      det.hidden = !buka;
      kotak.classList.toggle("open", buka);
      h.querySelector(".pgm-ringkas").style.display = buka ? "none" : "";
      if (buka && kotak.dataset.gambar === "1" && !kotak.dataset.muat) {
        kotak.dataset.muat = "1";
        try {
          const r = await Api.call("publik.gambar", { id: kotak.dataset.id });
          if (r.data_url) kotak.querySelector(".pgm-gambar").innerHTML = `<img class="pgm-img" alt="Gambar pengumuman" src="${r.data_url}">`;
        } catch (e) { /* gambar opsional */ }
      }
    });
  });
}

// ======================= KALENDER (bisa dilihat semua; admin bisa mengelola agenda) =======================

async function renderKalender(container, opsi) {
  opsi = opsi || {};
  const st = { bulan: bulanIniStr(), hari: null, items: [], edit: null };
  container.innerHTML = `
    <div class="card">
      <div class="kal-nav"><button type="button" data-nav="-1" aria-label="Bulan sebelumnya">‹</button><b id="kal-judul"></b><button type="button" data-nav="1" aria-label="Bulan berikutnya">›</button></div>
      <div class="kal-grid" id="kal-grid"></div>
      <div class="kal-legend">${KATEGORI_AGENDA.map(k => `<span><i style="background:${warnaKategori(k)}"></i>${k}</span>`).join("")}</div>
      <div id="kal-daftar"></div>
    </div>
    <div id="kal-admin"></div>`;

  function agendaPadaHari(tgl) { return st.items.filter(a => a.tanggal_mulai <= tgl && a.tanggal_selesai >= tgl); }

  function gambarGrid() {
    const [thn, bln] = st.bulan.split("-").map(Number);
    const jml = new Date(thn, bln, 0).getDate();
    const offset = (new Date(thn, bln - 1, 1).getDay() + 6) % 7; // Senin = 0
    const hariIni = new Date().toISOString().slice(0, 10);
    const nama = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    let html = nama.map((n, i) => `<div class="kal-nama ${i === 4 ? "jumat" : ""}">${n}</div>`).join("");
    for (let i = 0; i < offset; i++) html += `<div class="kal-hari kosong"></div>`;
    for (let d = 1; d <= jml; d++) {
      const tgl = `${st.bulan}-${String(d).padStart(2, "0")}`;
      const ag = agendaPadaHari(tgl);
      const warna = Array.from(new Set(ag.map(a => warnaKategori(a.kategori)))).slice(0, 4);
      html += `<div class="kal-hari ${tgl === hariIni ? "hari-ini" : ""} ${st.hari === tgl ? "dipilih" : ""}" data-tgl="${tgl}">${d}<div class="kal-titik">${warna.map(w => `<i style="background:${w}"></i>`).join("")}</div></div>`;
    }
    document.getElementById("kal-grid").innerHTML = html;
    document.getElementById("kal-judul").textContent = namaBulanIndo(st.bulan);
    document.querySelectorAll("#kal-grid .kal-hari[data-tgl]").forEach(el => {
      el.addEventListener("click", () => { st.hari = st.hari === el.dataset.tgl ? null : el.dataset.tgl; gambarGrid(); gambarDaftar(); });
    });
  }

  function gambarDaftar() {
    const daftar = st.hari ? agendaPadaHari(st.hari) : st.items;
    const judul = st.hari ? `Agenda ${fmtTanggal(st.hari)}` : `Agenda ${namaBulanIndo(st.bulan)}`;
    document.getElementById("kal-daftar").innerHTML = `<h3 style="margin-top:10px;">${judul}</h3>` + (daftar.length === 0
      ? `<div class="empty-state">Tidak ada agenda.</div>`
      : daftar.map(a => `
        <div class="kal-agenda">
          <div class="bar" style="background:${warnaKategori(a.kategori)}"></div>
          <div style="flex:1;">
            <b>${esc(a.judul)}</b> <span class="chip chip-nonaktif">${esc(a.kategori)}</span>${opsi.admin && a.kategori === "Libur" ? (a.blokir === "tidak" ? ` <span class="chip chip-hadir">Input guru boleh</span>` : ` <span class="chip chip-alpa">🔒 Input guru dikunci</span>`) : ""}
            <div class="text-muted text-sm">${fmtTanggal(a.tanggal_mulai)}${a.tanggal_selesai !== a.tanggal_mulai ? " – " + fmtTanggal(a.tanggal_selesai) : ""}</div>
            ${a.keterangan ? `<div class="text-sm">${esc(a.keterangan)}</div>` : ""}
            ${opsi.admin ? `<div class="mt-1"><button class="btn btn-secondary btn-sm" data-edit="${esc(a.id)}">Edit</button> <button class="btn btn-danger btn-sm" data-hapus="${esc(a.id)}">Hapus</button></div>` : ""}
          </div>
        </div>`).join(""));
    if (opsi.admin) {
      document.querySelectorAll("#kal-daftar [data-edit]").forEach(b => b.addEventListener("click", () => { st.edit = st.items.find(a => a.id === b.dataset.edit); gambarFormAdmin(); document.getElementById("kal-admin").scrollIntoView({ behavior: "smooth" }); }));
      document.querySelectorAll("#kal-daftar [data-hapus]").forEach(b => b.addEventListener("click", async () => {
        if (!confirm("Hapus agenda ini?")) return;
        try { await Api.call("agenda.hapus", { id: b.dataset.hapus }); await muat(); } catch (err) { alert(err.message); }
      }));
    }
  }

  function gambarFormAdmin() {
    const e = st.edit, v = (f) => e ? esc(e[f] || "") : "";
    document.getElementById("kal-admin").innerHTML = `
      <div class="card">
        <h3>${e ? "Edit Agenda" : "Tambah Agenda"}</h3>
        <form id="form-agenda">
          <div class="field"><label>Judul Agenda</label><input type="text" id="ag-judul" value="${v("judul")}" required></div>
          <div class="grid-2">
            <div class="field"><label>Kategori</label><select id="ag-kategori">${KATEGORI_AGENDA.map(k => `<option ${e && e.kategori === k ? "selected" : ""}>${k}</option>`).join("")}</select></div>
            <div class="field"><label>Tanggal Mulai</label><input type="date" id="ag-mulai" value="${v("tanggal_mulai") || st.hari || ""}" required></div>
          </div>
          <div class="field"><label>Tanggal Selesai (kosongkan jika 1 hari)</label><input type="date" id="ag-selesai" value="${e && e.tanggal_selesai !== e.tanggal_mulai ? v("tanggal_selesai") : ""}"></div>
          <div class="field" id="ag-blokir-wrap"><label style="display:flex;align-items:center;gap:8px;font-weight:600;"><input type="checkbox" id="ag-blokir" ${!e || e.blokir !== "tidak" ? "checked" : ""}> Kunci input guru (presensi &amp; jurnal) pada tanggal libur ini</label>
            <div class="text-muted text-sm mt-1">Hanya berlaku untuk kategori Libur. Hilangkan centang bila guru tetap boleh input pada hari tersebut.</div></div>
          <div class="field"><label>Keterangan (opsional)</label><textarea id="ag-ket" rows="2">${v("keterangan")}</textarea></div>
          <button class="btn btn-primary btn-block" type="submit">${e ? "Simpan Perubahan" : "Tambah Agenda"}</button>
          ${e ? `<button type="button" class="btn btn-secondary btn-block mt-1" id="ag-batal">Batal Edit</button>` : ""}
          <div id="ag-pesan" class="mt-1"></div>
        </form>
      </div>`;
    const batal = document.getElementById("ag-batal");
    if (batal) batal.addEventListener("click", () => { st.edit = null; gambarFormAdmin(); });
    const aturBlokir = () => { document.getElementById("ag-blokir-wrap").style.display = document.getElementById("ag-kategori").value === "Libur" ? "block" : "none"; };
    document.getElementById("ag-kategori").addEventListener("change", aturBlokir);
    aturBlokir();
    document.getElementById("form-agenda").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const btn = ev.target.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        await Api.call("agenda.save", { data: {
          id: e ? e.id : undefined, judul: document.getElementById("ag-judul").value,
          kategori: document.getElementById("ag-kategori").value, tanggal_mulai: document.getElementById("ag-mulai").value,
          tanggal_selesai: document.getElementById("ag-selesai").value, keterangan: document.getElementById("ag-ket").value,
          blokir: document.getElementById("ag-blokir").checked ? "ya" : "tidak"
        } });
        st.edit = null;
        gambarFormAdmin();
        await muat();
      } catch (err) {
        document.getElementById("ag-pesan").innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
        btn.disabled = false;
      }
    });
  }

  async function muat() {
    document.getElementById("kal-daftar").innerHTML = `<div class="loading">Memuat agenda...</div>`;
    try {
      const d = await Api.call("publik.agenda", { bulan: st.bulan });
      st.items = d.items || [];
      gambarGrid();
      gambarDaftar();
    } catch (err) { document.getElementById("kal-daftar").innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
  }

  container.querySelectorAll("[data-nav]").forEach(b => b.addEventListener("click", () => {
    let [y, m] = st.bulan.split("-").map(Number);
    m += Number(b.dataset.nav);
    if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
    st.bulan = `${y}-${String(m).padStart(2, "0")}`;
    st.hari = null;
    muat();
  }));

  if (opsi.admin) gambarFormAdmin();
  await muat();
}

Router.add("kalender", async (root) => {
  root.innerHTML = Shell("kalender", `<div id="kal-wrap"></div>`);
  await renderKalender(document.getElementById("kal-wrap"), { admin: Auth.boleh("admin") });
});

// ======================= HALAMAN PENGUMUMAN =======================

Router.add("pengumuman", async (root) => {
  root.innerHTML = Shell("pengumuman", `<div class="loading">Memuat...</div>`);
  const main = document.querySelector("main.content");
  const isAdmin = Auth.boleh("admin");
  const st = { edit: null };

  async function gambar() {
    try {
      let daftarHtml;
      let items = [];
      if (isAdmin) {
        items = (await Api.call("pengumuman.list", {})).items || [];
        daftarHtml = items.length === 0 ? `<div class="empty-state">Belum ada pengumuman.</div>` : items.map(p => `
          <div class="pgm"><div class="pgm-head" style="cursor:default;">
            <span class="chip chip-juz">${esc(p.kategori)}</span> <span class="text-muted text-sm">${fmtTanggal(p.tanggal)}</span>
            ${p.status === "sembunyi" ? `<span class="chip chip-nonaktif">Disembunyikan</span>` : ""}${p.ada_gambar === "ya" ? ` <span class="chip chip-hadir">Ada gambar</span>` : ""}
            <div class="pgm-judul">${esc(p.judul)}</div><div class="pgm-ringkas">${esc(ringkas(p.isi, 140))}</div>
            <div class="mt-1"><button class="btn btn-secondary btn-sm" data-edit="${esc(p.id)}">Edit</button> <button class="btn btn-danger btn-sm" data-hapus="${esc(p.id)}">Hapus</button></div>
          </div></div>`).join("");
      } else {
        const d = await Api.call("publik.info", {});
        daftarHtml = renderPengumumanList(d.pengumuman);
      }
      const e = st.edit, v = (f) => e ? esc(e[f] || "") : "";
      main.innerHTML = `
        ${isAdmin ? `
        <div class="card">
          <h3>${e ? "Edit Pengumuman" : "Buat Pengumuman / Postingan Kegiatan"}</h3>
          <div class="text-muted text-sm mb-1">Pengumuman tampil di halaman login (bisa dilihat siapa saja) dan di Beranda semua akun.</div>
          <form id="form-pgm">
            <div class="grid-2">
              <div class="field"><label>Tanggal</label><input type="date" id="pg-tanggal" value="${v("tanggal") || new Date().toISOString().slice(0, 10)}" required></div>
              <div class="field"><label>Kategori</label><select id="pg-kategori">${["Kegiatan", "Penting", "Libur", "Prestasi", "Lainnya"].map(k => `<option ${e && e.kategori === k ? "selected" : ""}>${k}</option>`).join("")}</select></div>
            </div>
            <div class="field"><label>Judul</label><input type="text" id="pg-judul" value="${v("judul")}" required></div>
            <div class="field"><label>Isi</label><textarea id="pg-isi" rows="5" required>${v("isi")}</textarea></div>
            <div class="field"><label>Gambar / poster (opsional, otomatis dikecilkan)</label><input type="file" id="pg-gambar" accept="image/*"><div id="pg-prev" class="mt-1"></div></div>
            <div class="field"><label>Status</label><select id="pg-status"><option value="tampil" ${e && e.status !== "sembunyi" ? "selected" : ""}>Tampil</option><option value="sembunyi" ${e && e.status === "sembunyi" ? "selected" : ""}>Sembunyikan</option></select></div>
            <button class="btn btn-primary btn-block" type="submit">${e ? "Simpan Perubahan" : "Terbitkan"}</button>
            ${e ? `<button type="button" class="btn btn-secondary btn-block mt-1" id="pg-batal">Batal Edit</button>` : ""}
            <div id="pg-pesan" class="mt-1"></div>
          </form>
        </div>` : ""}
        <div class="card"><h3>${isAdmin ? "Semua Pengumuman" : "Pengumuman Terbaru"}</h3><div id="pgm-daftar">${daftarHtml}</div></div>`;

      if (!isAdmin) pasangInteraksiPengumuman(main);
      if (isAdmin) {
        main.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => { st.edit = items.find(p => p.id === b.dataset.edit); gambar(); window.scrollTo(0, 0); }));
        main.querySelectorAll("[data-hapus]").forEach(b => b.addEventListener("click", async () => {
          if (!confirm("Hapus pengumuman ini?")) return;
          try { await Api.call("pengumuman.hapus", { id: b.dataset.hapus }); gambar(); } catch (err) { alert(err.message); }
        }));
        const batal = document.getElementById("pg-batal");
        if (batal) batal.addEventListener("click", () => { st.edit = null; gambar(); });
        document.getElementById("pg-gambar").addEventListener("change", async (ev) => {
          const f = ev.target.files[0], prev = document.getElementById("pg-prev");
          if (!f) { prev.innerHTML = ""; return; }
          try { const h = await kompresFoto(f, 480, 0.7, 46000, false); prev.innerHTML = `<img src="${h}" style="max-width:100%;max-height:160px;border-radius:8px;"><div class="text-muted text-sm">${Math.round(h.length / 1024)} KB setelah dikecilkan</div>`; }
          catch (err) { prev.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
        });
        document.getElementById("form-pgm").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const btn = ev.target.querySelector("button[type=submit]");
          const pesan = document.getElementById("pg-pesan");
          btn.disabled = true; btn.textContent = "Menyimpan...";
          try {
            const payload = { data: {
              id: e ? e.id : undefined, tanggal: document.getElementById("pg-tanggal").value, kategori: document.getElementById("pg-kategori").value,
              judul: document.getElementById("pg-judul").value, isi: document.getElementById("pg-isi").value, status: document.getElementById("pg-status").value
            } };
            const f = document.getElementById("pg-gambar").files[0];
            if (f) payload.gambar_base64 = await kompresFoto(f, 480, 0.7, 46000, false);
            const hasil = await Api.call("pengumuman.save", payload);
            if (hasil.peringatan) alert(hasil.peringatan);
            st.edit = null;
            gambar();
          } catch (err) {
            pesan.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
            btn.disabled = false; btn.textContent = e ? "Simpan Perubahan" : "Terbitkan";
          }
        });
      }
    } catch (err) { tampilkanGalat(main, err); }
  }
  await gambar();
});

// ======================= INFO DI BERANDA (pengumuman, agenda, Jumat Amal) =======================

async function renderInfoBeranda(container) {
  const d = await Api.call("info.beranda", {});
  tampilPopupAgenda(d.agenda, "beranda");
  container.innerHTML = `
    <div class="card">
      <div class="flex-between"><h3 style="margin:0;">📢 Pengumuman</h3><a href="#/pengumuman" class="text-sm" style="color:var(--azure);">Lihat semua</a></div>
      <div class="mt-1">${renderPengumumanList(d.pengumuman)}</div>
    </div>
    <div class="card">
      <div class="flex-between"><h3 style="margin:0;">📅 Agenda Terdekat</h3><a href="#/kalender" class="text-sm" style="color:var(--azure);">Buka kalender</a></div>
      <div class="mt-1">${(d.agenda || []).length === 0 ? `<div class="empty-state">Belum ada agenda mendatang.</div>` : d.agenda.map(a => `
        <div class="kal-agenda"><div class="bar" style="background:${warnaKategori(a.kategori)}"></div><div><b>${esc(a.judul)}</b>
        <div class="text-muted text-sm">${fmtTanggal(a.tanggal_mulai)}${a.tanggal_selesai !== a.tanggal_mulai ? " – " + fmtTanggal(a.tanggal_selesai) : ""} · ${esc(a.kategori)}</div></div></div>`).join("")}</div>
    </div>
    </div>`;
  pasangInteraksiPengumuman(container);
}

// ======================= NOTIFIKASI WALI (cek berkala, bukan push) =======================

const NotifState = {
  belum: 0, ts: 0, timer: null, berjalan: false,
  mulai() {
    if (this.berjalan) return;
    this.berjalan = true; this.ts = 0; this.belum = 0;
    this.cek();
    this.timer = setInterval(() => this.cek(), 45000);
    document.addEventListener("visibilitychange", NotifState._vis);
  },
  berhenti() {
    clearInterval(this.timer);
    this.berjalan = false; this.ts = 0; this.belum = 0;
    document.removeEventListener("visibilitychange", NotifState._vis);
  },
  _vis() { if (!document.hidden && NotifState.berjalan) NotifState.cek(); },
  async cek() {
    if (document.hidden || !Auth.isLoggedIn() || Auth.peran() !== "wali_santri") return;
    try {
      const d = await Api.call("notif.cek", { sejak: this.ts });
      if (d.belum_dibaca !== null && d.belum_dibaca !== undefined) this.belum = d.belum_dibaca;
      (d.baru || []).slice(0, 3).reverse().forEach(n => tampilToast(n.judul, n.isi));
      if (d.ts) this.ts = Math.max(this.ts, d.ts);
      this.perbaruiBadge();
      if (d.baru && d.baru.length) {
        const k = document.getElementById("notif-kartu");
        if (k) renderKartuNotif(k);
      }
    } catch (e) { /* diam: dicoba lagi pada siklus berikutnya */ }
  },
  perbaruiBadge() {
    const b = document.getElementById("notif-badge");
    if (b) { b.textContent = this.belum > 9 ? "9+" : this.belum; b.style.display = this.belum > 0 ? "flex" : "none"; }
  }
};

const IKON_NOTIF = { hafalan: "📖", nilai: "🧮", presensi: "✅", pelanggaran: "⚠️", prestasi: "🏅", pesan: "💬" };

function itemNotifHtml(n) {
  return `<div class="notif-item ${n.dibaca === "ya" ? "" : "baru"}"><div style="font-size:20px;">${IKON_NOTIF[n.jenis] || "🔔"}</div>
    <div><b>${esc(n.judul)}</b><div>${esc(n.isi)}</div><div class="text-muted" style="font-size:11px;">${esc(String(n.waktu).slice(0, 16))}</div></div></div>`;
}

async function renderKartuNotif(container) {
  try {
    const d = await Api.call("notif.list", {});
    const items = (d.items || []).slice(0, 5);
    container.innerHTML = `<div class="card"><div class="flex-between"><h3 style="margin:0;">🔔 Perkembangan Terbaru</h3><a href="#/notifikasi" class="text-sm" style="color:var(--azure);">Semua</a></div>
      <div class="mt-1">${items.length === 0 ? `<div class="empty-state">Belum ada perkembangan baru. Pemberitahuan akan muncul otomatis di sini.</div>` : items.map(itemNotifHtml).join("")}</div></div>`;
  } catch (e) { container.innerHTML = ""; }
}

Router.add("notifikasi", async (root) => {
  root.innerHTML = Shell("notifikasi", `<div class="loading">Memuat...</div>`);
  const main = document.querySelector("main.content");
  try {
    const d = await Api.call("notif.list", {});
    const items = d.items || [];
    main.innerHTML = `<div class="card"><h3>Perkembangan Anak</h3>${items.length === 0 ? `<div class="empty-state">Belum ada notifikasi.</div>` : items.map(itemNotifHtml).join("")}</div>`;
    if (items.some(n => n.dibaca !== "ya")) {
      Api.call("notif.tandai", {}).then(() => { NotifState.belum = 0; NotifState.perbaruiBadge(); }).catch(() => {});
    }
  } catch (err) { tampilkanGalat(main, err); }
});

// ======================= LAPORAN JUMAT AMAL PUBLIK (transparansi, tampil di halaman login) =======================

function kartuJumatAmalPublik(ja) {
  if (!ja) return "";
  const baris = ja.terbaru || [];
  return `
    <div class="card">
      <h3>🤲 Laporan Jumat Amal</h3>
      <div class="text-muted text-sm">Dilaporkan setiap pekan untuk transparansi.</div>
      <div class="stat-card mt-1 mb-1"><div class="num">${rupiah(ja.total_bulan_ini)}</div><div class="label">Terkumpul bulan ${namaBulanIndo(ja.bulan)} (${ja.jumlah_pekan} pekan)</div></div>
      ${baris.length === 0 ? `<div class="empty-state">Belum ada laporan Jumat Amal.</div>` : `
      <div class="table-wrap"><table class="data-table">
        <tr><th>Tanggal</th><th>Terkumpul</th><th>Peserta</th><th>Penyaluran</th></tr>
        ${baris.map(a => `<tr><td style="white-space:nowrap;">${fmtTanggal(a.tanggal)}</td><td><b>${rupiah(a.total)}</b></td><td>${a.jumlah_peserta || "-"}</td><td style="min-width:140px;">${esc(a.keterangan) || "-"}</td></tr>`).join("")}
      </table></div>`}
    </div>`;
}

// ======================= HALAMAN LOGIN (dengan informasi publik interaktif) =======================

Router.add("login", async (root) => {
  root.innerHTML = `
    <div class="login-page">
      <div class="login-card">
        <img class="logo" src="assets/logo.png" alt="Logo" onerror="this.style.display='none'">
        <h1>SIM Santri</h1>
        <p class="sub">Pesantren Tahfidz Al Asyhari &mdash; Rogojampi</p>
        <div id="login-alert"></div>
        <form id="form-login">
          <div class="field" style="text-align:left;">
            <label>Username <span class="text-muted" style="font-weight:400;">(wali santri: gunakan NIS)</span></label>
            <input type="text" id="login-username" required autocomplete="username" autocapitalize="off">
          </div>
          <div class="field" style="text-align:left;">
            <label>Sandi</label>
            <input type="password" id="login-password" required autocomplete="current-password">
          </div>
          <button type="submit" class="btn btn-primary btn-block" id="btn-login">Masuk</button>
        </form>
      </div>
      <div class="login-info" id="login-info"><div class="card"><div class="loading">Memuat informasi pesantren...</div></div></div>
    </div>`;

  document.getElementById("form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("btn-login");
    const alertBox = document.getElementById("login-alert");
    alertBox.innerHTML = "";
    btn.disabled = true; btn.textContent = "Memproses...";
    try {
      const data = await Api.call("login", {
        username: document.getElementById("login-username").value.trim(),
        password: document.getElementById("login-password").value
      });
      Auth.setSesi(data.token, data.profil);
      resetPopupAgenda(); // tampilkan popup agenda lagi di Beranda akun ini
      if (data.profil.peran === "wali_santri") NotifState.mulai(); else prefetchSemua();
      Router.go(data.profil.wajib_ganti ? "profil" : Router.berandaUntukPeran()); // sandi sementara: arahkan ganti sandi dulu
    } catch (err) {
      alertBox.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
      btn.disabled = false; btn.textContent = "Masuk";
    }
  });

  // Informasi publik (tanpa login): pengumuman + kalender
  try {
    const d = await Api.call("publik.info", {});
    const info = document.getElementById("login-info");
    if (!info) return;
    tampilPopupAgenda(d.agenda, "login");
    info.innerHTML = `
      <div class="card"><h3>📢 Pengumuman &amp; Kegiatan</h3>${renderPengumumanList(d.pengumuman)}</div>
      ${kartuJumatAmalPublik(d.jumat_amal)}
      <div id="login-kalender"></div>`;
    pasangInteraksiPengumuman(info);
    await renderKalender(document.getElementById("login-kalender"), { admin: false });
  } catch (err) {
    const info = document.getElementById("login-info");
    if (info) info.innerHTML = "";
  }
});

// ======================= UTIL TANGGAL LOKAL (hindari selisih hari akibat UTC) =======================

function tglLokal(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function tglHariIni() { return tglLokal(new Date()); }
function jumatTerakhir() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 2) % 7)); // mundur ke hari Jumat terdekat (termasuk hari ini bila Jumat)
  return tglLokal(d);
}

// ======================= PENGATURAN AKADEMIK (tahun ajaran, semester aktif, bobot) =======================

async function renderPengaturanAkademik(container) {
  const isAdmin = Auth.boleh("admin");
  try {
    const p = await Api.call("pengaturan.get", {});
    container.innerHTML = `
      <div class="card">
        <h3>Tahun Ajaran, Semester &amp; Bobot Nilai</h3>
        <div class="text-muted text-sm mb-1">Dipakai untuk input nilai dan raport. Nilai akhir = rata-rata tertimbang dari komponen yang sudah ada (PTS memakai harian + PTS; Semester memakai harian + PTS + PAS).</div>
        <form id="form-akademik">
          <div class="grid-2">
            <div class="field"><label>Tahun Ajaran</label><input type="text" id="pa-tahun" value="${esc(p.tahun_ajaran)}" placeholder="2026/2027" ${isAdmin ? "" : "disabled"}></div>
            <div class="field"><label>Semester Aktif</label><select id="pa-semester" ${isAdmin ? "" : "disabled"}><option ${p.semester_aktif === "Ganjil" ? "selected" : ""}>Ganjil</option><option ${p.semester_aktif === "Genap" ? "selected" : ""}>Genap</option></select></div>
          </div>
          <div class="grid-2" style="grid-template-columns:repeat(3,1fr);">
            <div class="field"><label>Bobot Harian %</label><input type="number" id="pa-h" min="0" max="100" value="${p.bobot_harian}" ${isAdmin ? "" : "disabled"}></div>
            <div class="field"><label>Bobot PTS %</label><input type="number" id="pa-p" min="0" max="100" value="${p.bobot_pts}" ${isAdmin ? "" : "disabled"}></div>
            <div class="field"><label>Bobot PAS %</label><input type="number" id="pa-a" min="0" max="100" value="${p.bobot_pas}" ${isAdmin ? "" : "disabled"}></div>
          </div>
          <div class="field"><label>Komponen Nilai Tambahan (opsional)</label>
            <div class="text-muted text-sm mb-1">Tambahkan komponen di luar Harian/PTS/PAS (mis. Ujian Praktik, Tahfidz) dengan bobotnya sendiri. Total semua bobot harus 100. Setelah dibuat, komponen ini bisa dipilih pada <b>Data Master &rarr; Jenis Ujian</b> dan tampil sebagai kolom di raport.</div>
            <div id="pa-komp"></div>
            ${isAdmin ? `<button type="button" class="btn btn-secondary btn-sm" id="pa-komp-tambah">+ Tambah Komponen</button>` : ""}
            <div id="pa-total" class="text-sm mt-1"></div></div>
          <div class="field"><label>Kunci input guru pada hari Minggu &amp; hari libur</label>
            <select id="pa-blokir" ${isAdmin ? "" : "disabled"}><option value="ya" ${p.blokir_hari_libur !== "tidak" ? "selected" : ""}>Aktif</option><option value="tidak" ${p.blokir_hari_libur === "tidak" ? "selected" : ""}>Nonaktif</option></select>
            <div class="text-muted text-sm mt-1">Jika Aktif, presensi dan jurnal oleh guru ditolak pada hari Minggu dan pada agenda berkategori <b>Libur</b> (admin selalu boleh; blokir bisa dimatikan per hari libur di Kalender).</div></div>
          ${isAdmin ? `<button class="btn btn-primary btn-block" type="submit">Simpan Pengaturan</button>` : ""}
          <div id="pa-pesan" class="mt-1"></div>
        </form>
      </div>`;
    const komp = (p.komponen_tambahan || []).map(k => Object.assign({}, k));
    const gambarKomp = () => {
      document.getElementById("pa-komp").innerHTML = komp.length === 0 ? `<div class="text-muted text-sm">Belum ada komponen tambahan.</div>` : komp.map((k, i) => `
        <div class="komp-baris">
          <input type="text" data-i="${i}" data-f="nama" value="${esc(k.nama)}" placeholder="Nama (mis. Ujian Praktik)" ${isAdmin ? "" : "disabled"}>
          <input type="text" data-i="${i}" data-f="kode" value="${esc(k.kode)}" placeholder="Kode" maxlength="12" style="max-width:96px;" ${isAdmin ? "" : "disabled"}>
          <input type="number" data-i="${i}" data-f="bobot" value="${esc(k.bobot)}" min="0" max="100" style="max-width:76px;" ${isAdmin ? "" : "disabled"}>
          <label class="komp-pts"><input type="checkbox" data-i="${i}" data-f="masuk_pts" ${k.masuk_pts === "ya" ? "checked" : ""} ${isAdmin ? "" : "disabled"}> ikut raport PTS</label>
          ${isAdmin ? `<button type="button" class="btn btn-danger btn-sm" data-hapus="${i}">✕</button>` : ""}
        </div>`).join("");
      const total = ["pa-h", "pa-p", "pa-a"].reduce((s, id) => s + (Number(document.getElementById(id).value) || 0), 0) + komp.reduce((s, k) => s + (Number(k.bobot) || 0), 0);
      document.getElementById("pa-total").innerHTML = `Total bobot: <b style="color:${Math.abs(total - 100) < 0.001 ? "#047857" : "#B91C1C"};">${total}%</b> ${Math.abs(total - 100) < 0.001 ? "✓" : "(harus 100)"}`;
    };
    gambarKomp();
    ["pa-h", "pa-p", "pa-a"].forEach(id => document.getElementById(id).addEventListener("input", gambarKomp));
    document.getElementById("pa-komp").addEventListener("input", (e) => {
      const t = e.target; if (!t || !t.dataset || t.dataset.f === undefined) return;
      const k = komp[Number(t.dataset.i)]; if (!k) return;
      k[t.dataset.f] = t.dataset.f === "masuk_pts" ? (t.checked ? "ya" : "tidak") : t.value;
      if (t.dataset.f === "bobot") gambarTotalSaja();
    });
    function gambarTotalSaja() {
      const total = ["pa-h", "pa-p", "pa-a"].reduce((s, id) => s + (Number(document.getElementById(id).value) || 0), 0) + komp.reduce((s, k) => s + (Number(k.bobot) || 0), 0);
      document.getElementById("pa-total").innerHTML = `Total bobot: <b style="color:${Math.abs(total - 100) < 0.001 ? "#047857" : "#B91C1C"};">${total}%</b> ${Math.abs(total - 100) < 0.001 ? "✓" : "(harus 100)"}`;
    }
    document.getElementById("pa-komp").addEventListener("click", (e) => {
      const t = e.target && e.target.closest ? e.target.closest("[data-hapus]") : null;
      if (!t) return;
      komp.splice(Number(t.dataset.hapus), 1); gambarKomp();
    });
    const tambah = document.getElementById("pa-komp-tambah");
    if (tambah) tambah.addEventListener("click", () => { komp.push({ kode: "", nama: "", bobot: 0, masuk_pts: "ya" }); gambarKomp(); });
    if (isAdmin) {
      document.getElementById("form-akademik").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector("button[type=submit]");
        const pesan = document.getElementById("pa-pesan");
        btn.disabled = true;
        try {
          await Api.call("pengaturan.save", { data: {
            tahun_ajaran: document.getElementById("pa-tahun").value.trim(), semester_aktif: document.getElementById("pa-semester").value,
            bobot_harian: document.getElementById("pa-h").value, bobot_pts: document.getElementById("pa-p").value, bobot_pas: document.getElementById("pa-a").value, blokir_hari_libur: document.getElementById("pa-blokir").value, komponen_tambahan: komp.map(k => ({ kode: k.kode, nama: k.nama, bobot: Number(k.bobot) || 0, masuk_pts: k.masuk_pts }))
          } });
          RefCache.invalidate("pengaturan");
          pesan.innerHTML = `<div class="alert alert-success">Pengaturan disimpan.</div>`;
        } catch (err) { pesan.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
        btn.disabled = false;
      });
    }
  } catch (err) { tampilkanGalat(container, err); }
}

// ======================= NILAI (harian & ujian) =======================

Router.add("nilai", async (root) => {
  root.innerHTML = Shell("nilai", `<div class="loading">Memuat...</div>`);
  const main = document.querySelector("main.content");
  const profil = Auth.getProfil();
  const bisaInput = profil.peran === "admin" || profil.peran === "guru_mapel" || profil.peran === "pengajar_tpq";
  const guru = profil.peran === "guru_mapel" || profil.peran === "pengajar_tpq";
  try {
    const [kelasRes, kelompokRes, lembagaRes, mapelRes, ujianRes, santriRes, peng] = await Promise.all([Ref.kelas(), Ref.kelompok(), Ref.lembaga(), Ref.mapel(), Ref.jenisUjian(), Ref.santriSemua(), Ref.pengaturan()]);
    const lembaga = lembagaRes.items || [];
    const csv = (s) => String(s || "").split(",").map(x => x.trim()).filter(Boolean);
    // Semua kelas (lembaga sekolah) dan kelompok (lembaga TPQ) yang boleh dipilih akun ini.
    const grupList = [];
    (kelasRes.items || []).forEach(k => { if (!guru || csv(profil.kelas_diampu).indexOf(k.id) !== -1) grupList.push({ tipe: "kelas", id: k.id, nama: k.nama_kelas, tingkat: k.tingkat, lembaga: lembagaGrup(lembaga, k, "kelas") }); });
    (kelompokRes.items || []).forEach(k => { if (!guru || csv(profil.kelompok_diampu).indexOf(k.id) !== -1) grupList.push({ tipe: "kelompok", id: k.id, nama: k.nama_kelompok, tingkat: k.tingkat, lembaga: lembagaGrup(lembaga, k, "kelompok") }); });
    const mapelSaya = csv(profil.mapel);
    const mapelMaster = (mapelRes.items || []).filter(m => m.status !== "nonaktif");
    const jenisUjian = (ujianRes.items || []).filter(u => u.status !== "nonaktif");
    const santriAktif = (santriRes.items || []).filter(s => s.status === "aktif");
    const namaLembaga = (id) => { const l = lembaga.find(x => String(x.id) === String(id)); return l ? l.nama : "Lainnya"; };
    const optGrup = () => {
      const peta = {};
      grupList.forEach(g => { (peta[g.lembaga] = peta[g.lembaga] || []).push(g); });
      const kunci = Object.keys(peta);
      if (kunci.length === 0) return `<option value="">(belum ada kelas/kelompok)</option>`;
      return kunci.map(l => `<optgroup label="${esc(namaLembaga(l))}">${peta[l].map(g => `<option value="${g.tipe}:${esc(g.id)}">${esc(g.nama)}${g.tipe === "kelompok" ? " (kelompok)" : ""}</option>`).join("")}</optgroup>`).join("");
    };

    main.innerHTML = `
      <div class="card">
        <h3>${bisaInput ? "Input Nilai" : "Pantauan Nilai"}</h3>
        <div class="text-muted text-sm mb-1">Tahun ajaran <b>${esc(peng.tahun_ajaran)}</b> · Semester aktif <b>${esc(peng.semester_aktif)}</b>. Mata pelajaran yang tampil menyesuaikan lembaga kelas/kelompok yang dipilih.</div>
        <div class="grid-2">
          <div class="field"><label>Kelas / Kelompok</label><select id="nl-kelas">${optGrup()}</select></div>
          <div class="field"><label>Mata Pelajaran</label><select id="nl-mapel"></select></div>
        </div>
        ${bisaInput ? `
        <div class="grid-2">
          <div class="field"><label>Jenis Penilaian</label>
            <select id="nl-jenis"><option value="harian">Nilai Harian</option>${jenisUjian.map(u => `<option value="ujian|${esc(u.id)}">${esc(u.nama)}</option>`).join("")}</select></div>
          <div class="field"><label>Tanggal</label><input type="date" id="nl-tanggal" value="${tglHariIni()}"></div>
        </div>
        <div class="field" id="nl-nama-wrap"><label>Judul Bab / Penilaian (tambah sebanyak bab yang ada, tiap bab satu judul)</label><input type="text" id="nl-nama" value="Ulangan Harian" placeholder="mis. Bab 2 Pecahan, Tugas 1, Kuis"></div>
        <div id="nl-daftar" class="mt-1"></div>
        <div id="nl-bab" class="mt-1"></div>` : ""}
      </div>
      <div class="card"><h3>Riwayat Nilai</h3><div id="nl-riwayat"><div class="loading">Memuat...</div></div></div>`;

    let barisNilai = [];
    const el = (id) => document.getElementById(id);
    const grupTerpilih = () => {
      const [tipe, id] = String(el("nl-kelas").value || "").split(":");
      return { tipe, id: id || "", g: grupList.find(x => x.tipe === tipe && x.id === id) };
    };
    // Isi pilihan mapel sesuai lembaga grup yang dipilih (+ mapel yang diampu bila akun guru).
    function isiMapel() {
      const { g } = grupTerpilih();
      // mapel milik lembaga grup ini; mapel khusus tingkat hanya muncul di kelas/kelompok bertingkat yang sesuai
      const tingkatCocok = (m) => { const t = String(m.tingkat || "").split(/[,;]/).map(x => x.trim().toLowerCase()).filter(Boolean); return t.length === 0 || (g && String(g.tingkat || "").trim() !== "" && t.indexOf(String(g.tingkat).trim().toLowerCase()) !== -1); };
      let nama = mapelMaster.filter(m => (!m.id_lembaga || (g && String(m.id_lembaga) === String(g.lembaga))) && tingkatCocok(m)).map(m => m.nama_mapel);
      if (guru && mapelSaya.length) nama = nama.filter(n => mapelSaya.indexOf(n) !== -1);
      el("nl-mapel").innerHTML = (bisaInput ? "" : `<option value="">(semua mapel)</option>`) + (nama.length === 0 && bisaInput
        ? `<option value="">(belum ada mapel untuk kelas/kelompok ini — periksa Tingkat & penugasan mapel)</option>` : nama.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join(""));
    }
    const pilihan = () => {
      const jenisVal = bisaInput ? el("nl-jenis").value : "harian";
      const [jenis, idUjian] = jenisVal.split("|");
      const gt = grupTerpilih();
      return { tipe: gt.tipe, grupId: gt.id, mapel: el("nl-mapel").value.trim(), jenis, idUjian,
        namaPenilaian: bisaInput ? el("nl-nama").value.trim() : "", tanggal: bisaInput ? el("nl-tanggal").value : "" };
    };
    const kunciGrup = (p) => p.tipe === "kelompok" ? { kelompok_id: p.grupId } : { kelas_id: p.grupId };
    const semesterTerpilih = () => {
      const p = pilihan();
      if (p.jenis === "ujian") { const u = jenisUjian.find(x => x.id === p.idUjian); if (u) return u.semester; }
      return peng.semester_aktif;
    };

    async function muatData() {
      const p = pilihan();
      if (!p.grupId) { barisNilai = []; gambarRiwayat(); return; }
      try {
        const d = await Api.call("nilai.list", Object.assign(kunciGrup(p), { mapel: p.mapel || undefined, semester: semesterTerpilih() }));
        barisNilai = d.items || [];
      } catch (err) { el("nl-riwayat").innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; return; }
      gambarRiwayat();
      if (bisaInput && el("nl-daftar").dataset.aktif === "1") gambarDaftar();
    }

    function gambarRiwayat() {
      const grup = {};
      barisNilai.forEach(r => {
        const k = [r.jenis, r.nama_penilaian, r.jenis === "harian" ? r.tanggal : "", r.mapel].join("|");
        const g = grup[k] || (grup[k] = { mapel: r.mapel, nama: r.nama_penilaian, tanggal: r.tanggal, jenis: r.jenis, ids: [], nilai: [] });
        g.ids.push(r.id); g.nilai.push(Number(r.nilai));
      });
      const daftar = Object.keys(grup).map(k => grup[k]);
      el("nl-riwayat").innerHTML = daftar.length === 0 ? `<div class="empty-state">Belum ada nilai untuk pilihan ini (semester ${esc(semesterTerpilih())}).</div>` : `
        <div class="table-wrap"><table class="data-table">
          <tr><th>Mapel</th><th>Penilaian</th><th>Tanggal</th><th>Santri</th><th>Rata-rata</th>${bisaInput ? "<th></th>" : ""}</tr>
          ${daftar.map((g, i) => `<tr><td>${esc(g.mapel)}</td><td>${esc(g.nama)}${g.jenis === "ujian" ? ` <span class="chip chip-juz">Ujian</span>` : ""}</td><td>${g.jenis === "harian" ? fmtTanggal(g.tanggal) : "-"}</td>
            <td>${g.ids.length}</td><td>${(g.nilai.reduce((a, b) => a + b, 0) / g.nilai.length).toFixed(1)}</td>
            ${bisaInput ? `<td><button class="btn btn-danger btn-sm" data-hapus="${i}">Hapus</button></td>` : ""}</tr>`).join("")}
        </table></div>`;
      el("nl-riwayat").querySelectorAll("[data-hapus]").forEach(b => b.addEventListener("click", async () => {
        if (!confirm("Hapus kelompok nilai ini untuk semua santri?")) return;
        try { await Api.call("nilai.hapus", { ids: daftar[Number(b.dataset.hapus)].ids }); await muatData(); } catch (err) { alert(err.message); }
      }));
    }

    function gambarDaftar() {
      const p = pilihan();
      const wadah = el("nl-daftar");
      wadah.dataset.aktif = "1";
      if (!p.grupId || !p.mapel) { wadah.innerHTML = `<div class="alert alert-error">Pilih kelas/kelompok dan mata pelajaran dulu.</div>`; return; }
      if (p.jenis === "harian" && !p.namaPenilaian) { wadah.innerHTML = `<div class="alert alert-error">Isi nama penilaian (mis. Ulangan Bab 2).</div>`; return; }
      const nama = p.jenis === "ujian" ? (jenisUjian.find(u => u.id === p.idUjian) || {}).nama : p.namaPenilaian;
      const ada = {}, adaCatatan = {};
      barisNilai.forEach(r => {
        if (r.mapel === p.mapel && r.jenis === p.jenis && r.nama_penilaian === nama && (p.jenis === "ujian" || r.tanggal === p.tanggal)) { ada[String(r.id_santri)] = r.nilai; adaCatatan[String(r.id_santri)] = r.catatan || ""; }
      });
      const bidang = p.tipe === "kelompok" ? "id_kelompok" : "id_kelas";
      const roster = santriAktif.filter(s => String(s[bidang]) === String(p.grupId)).sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
      wadah.innerHTML = roster.length === 0 ? `<div class="empty-state">Belum ada santri pada ${p.tipe === "kelompok" ? "kelompok" : "kelas"} ini.</div>` : `
        <div class="text-muted text-sm mb-1">${esc(p.mapel)} · ${esc(nama)} · Kosongkan nilai santri yang belum dinilai. Nilai yang sudah ada otomatis terisi dan akan diperbarui.</div>
        <div class="table-wrap"><table class="data-table"><tr><th>Nama</th><th style="width:100px;">Nilai (0-100)</th><th>Catatan (opsional)</th></tr>
          ${roster.map(s => `<tr><td>${esc(s.nama)}</td><td><input type="number" step="0.1" min="0" max="100" inputmode="decimal" data-santri="${esc(s.id)}" value="${ada[String(s.id)] !== undefined ? esc(ada[String(s.id)]) : ""}" style="height:38px;"></td><td><input type="text" maxlength="300" data-catatan="${esc(s.id)}" value="${esc(adaCatatan[String(s.id)] || "")}" placeholder="catatan untuk bab ini" style="height:38px;min-width:140px;"></td></tr>`).join("")}
        </table></div>
        <button class="btn btn-primary btn-block mt-2" id="nl-simpan">Simpan Nilai</button><div id="nl-pesan" class="mt-1"></div>
        <div class="card mt-2" id="nl-cm"><h3>Catatan Mapel per Santri</h3>
          <div class="text-muted text-sm mb-1">Catatan untuk <b>seluruh mata pelajaran ini</b> (bukan per bab); tampil di bawah baris mapel pada raport.</div>
          <div class="table-wrap"><table class="data-table"><tr><th>Nama</th><th>Catatan mapel</th></tr>
            ${roster.map(s => `<tr><td>${esc(s.nama)}</td><td><input type="text" maxlength="500" data-cm="${esc(s.id)}" placeholder="catatan mapel" style="height:38px;min-width:180px;"></td></tr>`).join("")}</table></div>
          <button class="btn btn-secondary btn-block mt-1" id="nl-cm-simpan">Simpan Catatan Mapel</button><div id="nl-cm-pesan" class="mt-1"></div></div>`;
      // catatan mapel: isi dari server, simpan terpisah
      (async () => {
        try {
          const cm = await Api.call("catatanmapel.list", Object.assign(kunciGrup(p), { mapel: p.mapel, semester: semesterTerpilih() }));
          const peta = {}; (cm.items || []).forEach(i => { peta[i.id_santri] = i.catatan; });
          wadah.querySelectorAll("input[data-cm]").forEach(i => { i.value = peta[i.dataset.cm] || ""; });
        } catch (e) { /* abaikan */ }
      })();
      const simpanCm = el("nl-cm-simpan");
      if (simpanCm) simpanCm.addEventListener("click", async () => {
        simpanCm.disabled = true;
        const items = Array.from(wadah.querySelectorAll("input[data-cm]")).map(i => ({ id_santri: i.dataset.cm, catatan: i.value }));
        try {
          await Api.call("catatanmapel.simpan", Object.assign(kunciGrup(p), { mapel: p.mapel, semester: semesterTerpilih(), items }));
          el("nl-cm-pesan").innerHTML = `<div class="alert alert-success">Catatan mapel tersimpan.</div>`;
        } catch (err) { el("nl-cm-pesan").innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
        simpanCm.disabled = false;
      });
      const simpan = el("nl-simpan");
      if (!simpan) return;
      simpan.addEventListener("click", async () => {
        simpan.disabled = true; simpan.textContent = "Menyimpan...";
        const catatanPer = {};
        Array.from(wadah.querySelectorAll("input[data-catatan]")).forEach(i => { catatanPer[i.dataset.catatan] = i.value; });
        const items = Array.from(wadah.querySelectorAll("input[data-santri]")).filter(i => i.value !== "").map(i => ({ id_santri: i.dataset.santri, nilai: i.value, catatan: catatanPer[i.dataset.santri] || "" }));
        try {
          const hasil = await Api.call("nilai.saveBatch", Object.assign(kunciGrup(p), { mapel: p.mapel, jenis: p.jenis, id_ujian: p.idUjian, nama_penilaian: p.namaPenilaian, tanggal: p.tanggal, items }));
          const pesanOk = `<div class="alert alert-success">${hasil.tersimpan} nilai tersimpan (semester ${esc(hasil.semester)}, ${esc(hasil.tahun_ajaran)}). Wali santri diberi tahu otomatis.</div>`;
          await muatData();
          if (el("nl-pesan")) el("nl-pesan").innerHTML = pesanOk;
        } catch (err) { el("nl-pesan").innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
        simpan.disabled = false; simpan.textContent = "Simpan Nilai";
      });
    }

    const tombolMuat = `<button class="btn btn-secondary btn-block" id="nl-muat">Tampilkan Daftar Santri</button>`;
    const resetDaftar = () => { if (!bisaInput) return; el("nl-daftar").dataset.aktif = "0"; el("nl-daftar").innerHTML = tombolMuat; el("nl-muat").addEventListener("click", gambarDaftar); };
    const perbarui = () => { if (bisaInput) el("nl-nama-wrap").style.display = pilihan().jenis === "harian" ? "block" : "none"; muatData(); };
    el("nl-kelas").addEventListener("change", () => { isiMapel(); resetDaftar(); perbarui(); });
    el("nl-mapel").addEventListener("change", () => { resetDaftar(); perbarui(); });
    if (bisaInput) {
      el("nl-jenis").addEventListener("change", () => { resetDaftar(); perbarui(); });
      ["nl-nama", "nl-tanggal"].forEach(id => el(id).addEventListener("input", resetDaftar));
      resetDaftar();
    }
    isiMapel();
    await muatData();

    // ---- input nilai per bab: bab dibuat admin di Data Master; guru tinggal mengisi angka
    async function gambarBab() {
      const wadah = el("nl-bab");
      if (!bisaInput || !wadah) return;
      const p = pilihan();
      if (!p.grupId || !p.mapel || p.jenis !== "harian") { wadah.innerHTML = ""; return; }
      try {
        const d = await Api.call("nilai.babGet", Object.assign(kunciGrup(p), { mapel: p.mapel }));
        if (d.bab.length === 0) { wadah.innerHTML = ""; return; }
        wadah.innerHTML = `<div class="card"><h3>Input per Bab — ${esc(p.mapel)}</h3>
          <div class="text-muted text-sm mb-1">Bab ditetapkan admin di <b>Data Master → Bab Mapel</b>. Cukup isi nilai tiap bab (kosongkan bila belum ada) dan, bila perlu, <b>catatan</b> di bawah angkanya; yang sudah ada dapat diubah. Predikat tiap bab dihitung otomatis.</div>
          <div class="table-wrap"><table class="data-table"><tr><th>Nama</th>${d.bab.map(b => `<th>${esc(b.kode)}<div class="text-sm" style="font-weight:400;">${esc(b.judul)}</div></th>`).join("")}</tr>
          ${d.santri.map(s => `<tr><td>${esc(s.nama)}</td>${d.bab.map(b => { const v = (d.nilai[s.id] || {})[b.id]; return `<td><input type="number" step="0.1" min="0" max="100" inputmode="decimal" data-s="${esc(s.id)}" data-b="${esc(b.id)}" value="${v ? esc(v.nilai) : ""}" style="height:36px;min-width:64px;"><input type="text" maxlength="300" data-cs="${esc(s.id)}" data-cb="${esc(b.id)}" value="${v ? esc(v.catatan) : ""}" placeholder="catatan" style="height:30px;margin-top:4px;font-size:12px;min-width:92px;"></td>`; }).join("")}</tr>`).join("")}</table></div>
          <button class="btn btn-primary btn-block mt-1" id="nb-simpan">Simpan Nilai Bab</button><div id="nb-pesan" class="mt-1"></div></div>`;
        el("nb-simpan").addEventListener("click", async (e) => {
          const catatan = {};
          Array.from(wadah.querySelectorAll("input[data-cs]")).filter(i => i.dataset.cs !== undefined).forEach(i => { catatan[i.dataset.cs + "|" + i.dataset.cb] = i.value; });
          const items = Array.from(wadah.querySelectorAll("input[data-s]")).filter(i => i.dataset.s !== undefined && i.value !== "").map(i => ({ id_santri: i.dataset.s, id_bab: i.dataset.b, nilai: i.value, catatan: catatan[i.dataset.s + "|" + i.dataset.b] || "" }));
          if (items.length === 0) { el("nb-pesan").innerHTML = `<div class="alert alert-error">Isi minimal satu nilai.</div>`; return; }
          e.target.disabled = true;
          try {
            const h = await Api.call("nilai.saveBatch", Object.assign(kunciGrup(p), { mapel: p.mapel, jenis: "harian", tanggal: el("nl-tanggal").value, items }));
            el("nb-pesan").innerHTML = `<div class="alert alert-success">${esc(h.tersimpan)} nilai bab tersimpan.</div>`;
            muatData();
          } catch (err) { el("nb-pesan").innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
          e.target.disabled = false;
        });
      } catch (err) { wadah.innerHTML = ""; }
    }
    if (bisaInput) { ["nl-kelas", "nl-mapel", "nl-jenis"].forEach(id => el(id).addEventListener("change", gambarBab)); gambarBab(); }
  } catch (err) { tampilkanGalat(main, err); }
});

// ======================= RAPORT (PTS & Semester) =======================

function barisPeringkatFE(r) {
  const k = r.ranking, hasil = [];
  if (k.tampil_kelas) hasil.push([`Peringkat di ${r.santri.grup_label}`, k.kelas ? `Ke-${k.kelas} dari ${k.jumlah_kelas} santri` : "-"]);
  if (k.tampil_paralel) hasil.push(["Peringkat Paralel", k.paralel ? `Ke-${k.paralel} dari ${k.jumlah_paralel} santri (tingkat ${r.santri.tingkat})` : "-"]);
  return hasil;
}

function dasarPeringkatFE(r) {
  const kel = r.santri.grup_label === "Kelompok";
  let s = `Berdasarkan ${r.jenis === "hafalan" ? "total halaman setoran baru" : "rata-rata nilai akhir"} seluruh santri ${kel ? "sekelompok" : "sekelas"}`;
  if (r.ranking.tampil_paralel) s += `; peringkat paralel membandingkan seluruh ${kel ? "kelompok" : "kelas"} pada tingkat ${r.santri.tingkat}`;
  return s;
}

function kotakRingkasFE(judul, baris) {
  return `<div class="ringkas-kotak"><h4>${judul}</h4><dl>${baris.map(b => `<dt>${b[0]}</dt><dd>${b[1]}</dd>`).join("")}</dl></div>`;
}

function angkaFE(n) { return n === null || n === undefined ? "-" : String(n).replace(".", ","); }
function predFE(label) { return `<span class="${/[\u0600-\u06FF]/.test(String(label)) ? "arab" : ""}">${esc(label)}</span>`; }

function skalaFE(r) {
  return r.skala.map((s, i) => `${predFE(s.label)} ${i === 0 ? "≥ " + s.min : s.min + "–&lt;" + r.skala[i - 1].min}${s.ket ? " (" + esc(s.ket) + ")" : ""}`).join(" · ");
}

function rincianBabFE(b, kolom) {
  const bagian = [];
  if (b.bab && b.bab.length) {
    let t = b.bab.map(x => `${esc(x.judul || "Penilaian")} (${angkaFE(x.nilai)})`).join(" · ");
    if (b.bab.length > 1) t += ` — Jumlah <b>${angkaFE(b.jumlah_bab)}</b>, Rata-rata <b>${angkaFE(b.harian)}</b>`;
    bagian.push("Rincian: " + t);
    const cat = b.bab.filter(x => x.catatan).map(x => `${esc(x.judul || "Penilaian")}: ${esc(x.catatan)}`);
    if (cat.length) bagian.push("Catatan bab: " + cat.join("; "));
  }
  if (b.catatan_mapel) bagian.push("Catatan: " + esc(b.catatan_mapel));
  return bagian.length ? `<tr class="rincian-bab"><td colspan="${kolom}">${bagian.join("<br>")}</td></tr>` : "";
}

function hasilRaportHtml(r) {
  const peringkat = barisPeringkatFE(r).map(b => [esc(b[0]), esc(b[1])]);
  const adaPeringkat = peringkat.length > 0;
  const catatanKotak = r.tampil.catatan ? kotakRingkasFE("Catatan " + esc(r.teks.jabatan_wali_kelas), [["", r.catatan_walas ? esc(r.catatan_walas).replace(/\n/g, "<br>") : "-"]]) : "";
  const tambahan = (r.tambahan || []).map(b => {
    let sub = "";
    return `<div class="tambahan-kotak"><h4>${esc(b.judul)}${b.tipe === "kategori" ? ` <span class="text-muted">(${b.pilihan.map(esc).join(" / ")})</span>` : ""}</h4><table class="data-table">
      ${b.rows.map(x => { let h = ""; if (x.sub && x.sub !== sub) { sub = x.sub; h = `<tr><th colspan="2" style="text-align:left;">${esc(x.sub)}</th></tr>`; } return `${h}<tr><td>${esc(x.uraian)}</td><td style="width:90px;text-align:center;"><b>${esc(x.teks)}</b></td></tr>`; }).join("")}</table></div>`;
  }).join("");
  const kehadiran = r.kehadiran ? kotakRingkasFE("Kehadiran" + (r.kehadiran.mode === "manual" ? " (diisi manual)" : ""), [["Sakit", `${r.kehadiran.sakit} hari`], ["Izin", `${r.kehadiran.izin} hari`], ["Alpa", `${r.kehadiran.alpa} hari`], ["Hadir", `${r.kehadiran.hadir} hari${r.kehadiran.persen !== null ? ` (${r.kehadiran.persen}%)` : ""}`]]) : "";
  const bawah = (kehadiran || catatanKotak) ? `<div class="ringkas-raport">${kehadiran}${catatanKotak}</div>` : "";
  if (r.jenis === "hafalan") {
    const h = r.hafalan, k = h.kehadiran;
    return `<div class="card">
      <h3>${esc(r.teks.judul)} — ${esc(r.istilah_periode || "Semester")} ${esc(r.semester_label || r.semester)} ${esc(r.tahun_ajaran)}</h3>
      <div class="text-sm mb-1"><b>${esc(r.santri.nama)}</b> · NIS ${esc(r.santri.nis)} · ${esc(r.santri.grup_label)} ${esc(r.santri.kelas)} · ${esc(r.lembaga.nama)}</div>
      ${r.rows.length === 0 ? `<div class="empty-state">Belum ada setoran hafalan pada semester ini.</div>` : `
      <div class="table-wrap"><table class="data-table"><tr><th>No</th><th>Tanggal</th><th>Juz</th><th>Surah</th><th>Halaman</th><th>Jenis</th><th>Catatan</th></tr>
        ${r.rows.map(b => `<tr><td>${b.no}</td><td>${fmtTanggal(b.tanggal)}</td><td>${esc(b.juz)}</td><td>${esc(b.surah)}</td><td>${esc(b.halaman)}</td><td>${esc(b.jenis)}</td><td>${esc(b.catatan) || "-"}</td></tr>`).join("")}
      </table></div>`}
      <div class="ringkas-raport">
        ${kotakRingkasFE("Ringkasan Hafalan", [
          ["Periode", `${esc(h.periode.dari)} s.d. ${esc(h.periode.sampai)}`], ["Jumlah Setoran", `${h.jumlah_setoran} (baru ${h.jumlah_baru}, murajaah ${h.jumlah_murajaah})`],
          ["Halaman Setoran Baru", `${h.halaman_baru} halaman`], ["Juz Tertinggi", h.juz_tertinggi ? `Juz ${h.juz_tertinggi}` : "-"],
          ["Kehadiran Halaqah", k.total ? `${k.Hadir} hadir dari ${k.total} pertemuan (${k.persen}%)` : "-"]].concat(peringkat))}
        ${kotakRingkasFE("Keterangan", [["Halaman", "Halaman mushaf (1–604)"], ["Sakit / Izin / Alpa", k.total ? `${k.Sakit} / ${k.Izin} / ${k.Alpa}` : "-"]].concat(adaPeringkat ? [["Peringkat", esc(dasarPeringkatFE(r))]] : []))}
      </div>${catatanKotak ? `<div class="ringkas-raport">${catatanKotak}</div>` : ""}${tambahan}</div>`;
  }
  const sem = r.jenis === "semester", komp = r.komponen || [], terb = r.tampil.terbilang;
  const kolom = 6 + (sem ? 1 : 0) + komp.length + (terb === "semua" ? 1 : 0);
  const tTerb = (t) => terb !== "tidak" && t ? `<br><small class="terbilang">${esc(t)}</small>` : "";
  const nmk = r.skema_nama || { harian: "Harian", pts: "PTS", pas: "PAS" };
  const bobotTeks = `${esc(nmk.harian)} ${r.bobot.harian}%, ${esc(nmk.pts)} ${r.bobot.pts}%${sem ? `, ${esc(nmk.pas)} ${r.bobot.pas}%` : ""}${komp.map(k => `, ${esc(k.nama)} ${k.bobot}%`).join("")}`;
  return `<div class="card">
    <h3>${esc(r.teks.judul)} — ${esc(r.istilah_periode || "Semester")} ${esc(r.semester_label || r.semester)} ${esc(r.tahun_ajaran)}</h3>
    <div class="text-sm mb-1"><b>${esc(r.santri.nama)}</b> · NIS ${esc(r.santri.nis)} · ${esc(r.santri.grup_label)} ${esc(r.santri.kelas)} · ${esc(r.lembaga.nama)}</div>
    ${r.rows.length === 0 ? `<div class="empty-state">Belum ada nilai pada semester &amp; tahun ajaran ini.</div>` : `
    <div class="table-wrap"><table class="data-table">
      <tr><th>Mata Pelajaran</th><th>${esc(r.skema_nama ? r.skema_nama.harian : "Harian")}</th><th>${esc(r.skema_nama ? r.skema_nama.pts : "PTS")}</th>${sem ? `<th>${esc(r.skema_nama ? r.skema_nama.pas : "PAS")}</th>` : ""}${komp.map(k => `<th>${esc(k.nama)}</th>`).join("")}<th>Nilai Akhir</th>${terb === "semua" ? "<th>Terbilang</th>" : ""}<th>Predikat</th></tr>
      ${r.rows.map(b => `<tr><td>${esc(b.mapel)}</td><td>${angkaFE(b.harian)}</td><td>${angkaFE(b.pts)}</td>${sem ? `<td>${angkaFE(b.pas)}</td>` : ""}${komp.map(k => `<td>${angkaFE(b.komponen[k.kode])}</td>`).join("")}<td><b>${angkaFE(b.akhir)}</b></td>${terb === "semua" ? `<td><small class="terbilang">${esc(b.akhir_terbilang)}</small></td>` : ""}<td>${predFE(b.predikat)}</td></tr>${r.tampil.bab ? rincianBabFE(b, kolom) : (b.catatan_mapel ? rincianBabFE({ bab: [], catatan_mapel: b.catatan_mapel }, kolom) : "")}`).join("")}
    </table></div>
    <div class="ringkas-raport">
      ${kotakRingkasFE("Ringkasan Hasil", [["Jumlah Nilai Akhir", angkaFE(r.jumlah) + tTerb(r.jumlah_terbilang)], ["Rata-rata Nilai Akhir", angkaFE(r.rata_rata) + tTerb(r.rata_rata_terbilang)], ["Predikat", predFE(r.predikat) + (r.predikat_ket ? " — " + esc(r.predikat_ket) : "")]].concat(peringkat))}
      ${kotakRingkasFE("Keterangan", [["Bobot penilaian", bobotTeks], ["Predikat", skalaFE(r)]].concat(adaPeringkat ? [["Peringkat", esc(dasarPeringkatFE(r))]] : []).concat([["Tanda \"-\"", "Belum ada nilai"]]))}
    </div>`}
    ${bawah}${tambahan}
  </div>`;
}

// Istilah & nama periode/komponen per lembaga (diatur admin di Profil Lembaga -> Skema Penilaian).
function skemaFE(daftarLembaga, idLembaga) {
  const l = (daftarLembaga || []).find(x => String(x.id) === String(idLembaga));
  let k = null;
  try { k = l && l.skema ? JSON.parse(l.skema) : null; } catch (e) { k = null; }
  return { istilah: (k && k.istilah_periode) || "Semester", periode: Object.assign({ Ganjil: "Ganjil", Genap: "Genap" }, (k && k.periode) || {}), nama: Object.assign({ harian: "Harian", pts: "PTS", pas: "PAS" }, (k && k.nama) || {}) };
}
function opsiPeriode(sk, terpilih) {
  return ["Ganjil", "Genap"].map(k => `<option value="${k}" ${k === terpilih ? "selected" : ""}>${esc(sk.periode[k])}</option>`).join("");
}

// ---- pembantu pratinjau & cetak raport ----
function urlAplikasi() {
  let u = String(window.location.href || "").split("#")[0];
  if (u && u.charAt(u.length - 1) !== "/" && !/\.html?$/i.test(u)) u += "/";
  return u.replace(/index\.html?$/i, "");
}
function isiHtmlPenuh(h) { // dokumen HTML dari server -> isi <body> saja
  return String(h || "").replace(/^[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
}
function srcdocPratinjau(h) {
  return `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap" rel="stylesheet"><style>body{margin:0;padding:26px 32px;background:#fff;font-family:Arial,Helvetica,sans-serif;}img{max-width:100%;}</style></head><body>${isiHtmlPenuh(h)}</body></html>`;
}
function bukaJendelaCetak() { // dibuka saat klik agar tidak diblokir peramban; diisi setelah data siap
  const w = window.open("", "_blank");
  if (w) { try { w.document.write(`<p style="font-family:Arial;padding:24px;">Menyiapkan raport untuk dicetak...</p>`); } catch (e) { /* abaikan */ } }
  return w;
}
function isiJendelaCetak(w, daftarHtml, judul) {
  const isi = daftarHtml.map((h, i) => `<div style="${i < daftarHtml.length - 1 ? "page-break-after:always;" : ""}">${isiHtmlPenuh(h)}</div>`).join("");
  w.document.open();
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(judul || "Raport")}</title><link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap" rel="stylesheet"><style>@page{size:A4;margin:14mm 12mm;}body{margin:0;font-family:Arial,Helvetica,sans-serif;}img{max-width:100%;}table{page-break-inside:auto;}tr{page-break-inside:avoid;}</style></head><body>${isi}</body></html>`);
  w.document.close(); w.focus();
  setTimeout(() => { try { w.print(); } catch (e) { /* abaikan */ } }, 700);
}
function unduhBase64(b64, nama, mime) {
  const a = document.createElement("a");
  a.href = `data:${mime || "application/pdf"};base64,${b64}`; a.download = nama; a.click();
}

Router.add("raport", async (root) => {
  root.innerHTML = Shell("raport", `<div class="loading">Memuat...</div>`);
  const main = document.querySelector("main.content");
  const profil = Auth.getProfil();
  const isWali = profil.peran === "wali_santri";
  const guru = profil.peran === "guru_mapel" || profil.peran === "pengajar_tpq";
  const csv = (s) => String(s || "").split(",").map(x => x.trim()).filter(Boolean);
  try {
    const [kelasRes, kelompokRes, lembagaRes, jenisRes, santriRes, peng] = await Promise.all([
      isWali ? { items: [] } : Ref.kelas(), isWali ? { items: [] } : Ref.kelompok(), isWali ? { items: [] } : Ref.lembaga(), Ref.jenisRaport(), isWali ? { items: [] } : Ref.santriSemua(), Ref.pengaturan()]);
    const lembaga = lembagaRes.items || [];
    let jenisList = (jenisRes.items || []).filter(j => j.status !== "nonaktif");
    let anak = null;
    if (isWali) {
      anak = (await Api.call("santri.detail", { id: profil.id_santri_anak })).santri;
      jenisList = jenisList.filter(j => j.jenis_lembaga === "tpq" ? !!anak.id_kelompok : !!anak.id_kelas);
    } else if (guru) {
      jenisList = jenisList.filter(j => j.jenis_lembaga === "tpq" ? csv(profil.kelompok_diampu).length > 0 : csv(profil.kelas_diampu).length > 0);
    }
    const santriAktif = (santriRes.items || []).filter(s => s.status === "aktif");

    main.innerHTML = jenisList.length === 0 ? `<div class="card"><div class="empty-state">Belum ada jenis raport yang dapat Anda gunakan. Hubungi admin.</div></div>` : `
      <div class="card">
        <h3>Raport</h3>
        <div class="field"><label>Jenis Raport</label><select id="rp-jenis">${jenisList.map(j => `<option value="${esc(j.id)}">${esc(j.nama)} (${esc(j.nama_lembaga)})</option>`).join("")}</select></div>
        ${isWali ? "" : `<div class="grid-2">
          <div class="field"><label id="rp-label-grup">Kelas</label><select id="rp-kelas"></select></div>
          <div class="field"><label>Santri</label><select id="rp-santri"></select></div></div>`}
        <div class="grid-2">
          <div class="field"><label id="rp-label-semester">Semester</label><select id="rp-semester"><option value="Ganjil" ${peng.semester_aktif === "Ganjil" ? "selected" : ""}>Ganjil</option><option value="Genap" ${peng.semester_aktif === "Genap" ? "selected" : ""}>Genap</option></select></div>
          <div class="field"><label>Tahun Ajaran</label><input type="text" id="rp-tahun" value="${esc(peng.tahun_ajaran)}"></div>
        </div>
        <div class="seg" id="rp-mode"><button type="button" class="seg-btn aktif" data-mode="cetak">Pratinjau Cetak</button><button type="button" class="seg-btn" data-mode="layar">Tampilan Layar</button></div>
        <div class="flex gap-1 mt-1" style="flex-wrap:wrap;"><button class="btn btn-primary" id="rp-tampil">Segarkan</button><button class="btn btn-accent" id="rp-cetak">🖨️ Cetak</button><button class="btn btn-secondary" id="rp-pdf">⬇ Unduh PDF</button></div>
      </div>
      <div id="rp-hasil"></div>
      ${isWali ? "" : `<div id="rp-banyak"></div><div id="leger-wrap"></div>`}`;
    if (jenisList.length === 0) return;

    const el = (id) => document.getElementById(id);
    const jenisTerpilih = () => jenisList.find(j => j.id === el("rp-jenis").value) || jenisList[0];
    const isiPeriode = () => { // istilah & nama periode mengikuti lembaga jenis raport yang dipilih
      const sk = skemaFE(lembaga, jenisTerpilih().id_lembaga), skrg = el("rp-semester").value || peng.semester_aktif;
      el("rp-label-semester").textContent = sk.istilah; el("rp-semester").innerHTML = opsiPeriode(sk, skrg);
    };
    el("rp-jenis").addEventListener("change", isiPeriode); isiPeriode();
    function isiGrup() {
      if (isWali) return;
      const j = jenisTerpilih(), tpq = j.jenis_lembaga === "tpq";
      el("rp-label-grup").textContent = tpq ? "Kelompok" : "Kelas";
      const sumber = tpq ? (kelompokRes.items || []) : (kelasRes.items || []);
      const diampu = csv(tpq ? profil.kelompok_diampu : profil.kelas_diampu);
      const daftar = sumber.filter(g => lembagaGrup(lembaga, g, tpq ? "kelompok" : "kelas") === String(j.id_lembaga) && (!guru || diampu.indexOf(g.id) !== -1));
      el("rp-kelas").innerHTML = daftar.length === 0 ? `<option value="">(belum ada)</option>` : daftar.map(g => `<option value="${esc(g.id)}">${esc(tpq ? g.nama_kelompok : g.nama_kelas)}</option>`).join("");
      isiSantri();
    }
    function isiSantri() {
      if (isWali) return;
      const tpq = jenisTerpilih().jenis_lembaga === "tpq", bidang = tpq ? "id_kelompok" : "id_kelas";
      el("rp-santri").innerHTML = santriAktif.filter(s => String(s[bidang]) === String(el("rp-kelas").value)).sort((a, b) => String(a.nama).localeCompare(String(b.nama)))
        .map(s => `<option value="${esc(s.id)}">${esc(s.nama)}</option>`).join("");
    }
    if (!isWali) { el("rp-jenis").addEventListener("change", () => { isiGrup(); el("rp-hasil").innerHTML = ""; if (typeof pasangLeger === "function") pasangLeger(paramLeger); }); el("rp-kelas").addEventListener("change", isiSantri); isiGrup(); }
    const param = () => ({
      id_santri: isWali ? profil.id_santri_anak : el("rp-santri").value, jenis_raport_id: el("rp-jenis").value,
      semester: el("rp-semester").value, tahun_ajaran: el("rp-tahun").value.trim()
    });
    const paramLeger = () => {
      const tpq = jenisTerpilih().jenis_lembaga === "tpq", g = el("rp-kelas").value;
      return Object.assign({ jenis_raport_id: el("rp-jenis").value, semester: el("rp-semester").value, tahun_ajaran: el("rp-tahun").value.trim() }, tpq ? { kelompok_id: g } : { kelas_id: g });
    };

    // ---- pratinjau real-time: diperbarui otomatis tiap pilihan berubah (tanpa unduh)
    let mode = "cetak", nomor = 0, penunda = null, cache = {};
    const kunciParam = (prm) => JSON.stringify(prm);
    async function perbarui(paksa) {
      const hasilEl = el("rp-hasil"), prm = param();
      if (!prm.id_santri) { hasilEl.innerHTML = `<div class="empty-state">Pilih santri untuk melihat raport.</div>`; return; }
      const saya = ++nomor;
      hasilEl.innerHTML = `<div class="loading">${mode === "cetak" ? "Menyusun pratinjau cetak..." : "Menghitung raport..."}</div>`;
      try {
        if (mode === "layar") { const d = await Api.call("raport.get", prm); if (saya === nomor) hasilEl.innerHTML = hasilRaportHtml(d); return; }
        const kunci = kunciParam(prm);
        let r = !paksa && cache[kunci] ? cache[kunci] : await Api.call("raport.html", prm);
        if (r.engine === "docs") { // template Google Docs: pratinjau = PDF hasil template
          if (!(cache[kunci] && cache[kunci].pdf) || paksa) { const p = await Api.call("raport.pdf", Object.assign({ verif_url: urlAplikasi() }, prm)); r = Object.assign({}, r, { pdf: p }); }
          else r = cache[kunci];
        }
        cache[kunci] = r;
        if (saya !== nomor) return; // pilihan sudah berganti
        if (r.engine === "docs") {
          hasilEl.innerHTML = `<div class="card"><div class="flex gap-1" style="flex-wrap:wrap;margin-bottom:8px;"><b>Pratinjau dari template Google Docs</b><span class="spacer"></span><button class="btn btn-secondary btn-sm" id="rp-cadangan">Pratinjau format bawaan</button></div>
            ${r.pdf.peringatan ? `<div class="alert alert-error">${esc(r.pdf.peringatan)}</div>` : ""}
            <iframe class="rp-pdf-frame" id="rp-frame" title="Pratinjau raport" src="data:application/pdf;base64,${r.pdf.base64}"></iframe></div>`;
          const cad = el("rp-cadangan");
          if (cad) cad.addEventListener("click", async () => { try { const b = await Api.call("raport.html", Object.assign({ paksa_bawaan: true }, prm)); hasilEl.innerHTML = `<div class="rp-kertas"><iframe id="rp-frame" class="rp-frame" sandbox="allow-same-origin" title="Pratinjau raport" srcdoc="${esc(srcdocPratinjau(b.html))}"></iframe></div>`; } catch (err) { alert(err.message); } });
        } else {
          hasilEl.innerHTML = `<div class="rp-kertas"><iframe id="rp-frame" class="rp-frame" sandbox="allow-same-origin" title="Pratinjau raport" srcdoc="${esc(srcdocPratinjau(r.html))}"></iframe></div>
            <div class="text-muted text-sm mt-1">Inilah tampilan yang akan tercetak. Kotak barcode terisi saat dicetak (dokumen sah diterbitkan saat itu).</div>`;
          const fr = el("rp-frame");
          if (fr) fr.addEventListener("load", () => { try { fr.style.height = (fr.contentDocument.documentElement.scrollHeight + 8) + "px"; } catch (e) { /* abaikan */ } });
        }
      } catch (err) { if (saya === nomor) tampilkanGalat(hasilEl, err); }
    }
    const jadwalkan = () => { clearTimeout(penunda); penunda = setTimeout(() => perbarui(false), 350); };
    el("rp-tampil").addEventListener("click", () => { cache = {}; perbarui(true); });
    el("rp-mode").addEventListener("click", (e) => {
      const t = e.target && e.target.closest ? e.target.closest("[data-mode]") : null;
      if (!t) return;
      mode = t.dataset.mode;
      ["cetak", "layar"].forEach(m => { const b = document.querySelector(`#rp-mode [data-mode="${m}"]`); if (b && b.classList) b.classList.toggle("aktif", m === mode); });
      perbarui(false);
    });
    ["rp-jenis", "rp-semester", "rp-tahun"].concat(isWali ? [] : ["rp-kelas", "rp-santri"]).forEach(id => { el(id).addEventListener("change", jadwalkan); });
    el("rp-tahun").addEventListener("input", jadwalkan);

    // ---- cetak (jendela cetak peramban; menerbitkan kode dokumen & barcode)
    el("rp-cetak").addEventListener("click", async (e) => {
      const prm = param();
      if (!prm.id_santri) { alert("Pilih santri dulu."); return; }
      const btn = e.target, w = bukaJendelaCetak();
      btn.disabled = true;
      try {
        const r = await Api.call("raport.html", Object.assign({ terbitkan: true, verif_url: urlAplikasi() }, prm));
        if (r.engine === "docs") { if (w) w.close(); const p = await Api.call("raport.pdf", Object.assign({ verif_url: urlAplikasi() }, prm)); unduhBase64(p.base64, p.nama_file); if (p.peringatan) alert(p.peringatan); }
        else if (w) isiJendelaCetak(w, [r.html], "Raport " + r.nama);
        else alert("Jendela cetak diblokir peramban. Izinkan pop-up untuk situs ini.");
      } catch (err) { if (w) w.close(); alert(err.message); }
      btn.disabled = false;
    });

    // ---- cetak banyak: seluruh santri satu kelas/kelompok (atau yang dipilih) sekaligus
    function gambarBanyak() {
      const wadah = el("rp-banyak");
      if (isWali || !wadah) return;
      const tpq = jenisTerpilih().jenis_lembaga === "tpq", bidang = tpq ? "id_kelompok" : "id_kelas";
      const daftar = santriAktif.filter(s => String(s[bidang]) === String(el("rp-kelas").value)).sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
      wadah.innerHTML = daftar.length === 0 ? "" : `<div class="card"><h3>Cetak Banyak</h3>
        <div class="text-muted text-sm mb-1">Cetak raport seluruh santri ${tpq ? "kelompok" : "kelas"} ini sekaligus. Dibuka dalam satu jendela cetak (tiap santri berganti halaman); pilih "Simpan sebagai PDF" untuk satu berkas. Untuk raport ber-template Google Docs, hasilnya diunduh sebagai ZIP berisi PDF per santri.</div>
        <div class="flex gap-1 mb-1"><button class="btn btn-secondary btn-sm" id="rb-semua">Pilih semua</button><button class="btn btn-secondary btn-sm" id="rb-kosong">Kosongkan</button><span class="spacer"></span><span class="text-sm" id="rb-jumlah">${daftar.length} dipilih</span></div>
        <div class="rb-daftar" id="rb-daftar">${daftar.map(s => `<label class="rb-baris"><input type="checkbox" data-id="${esc(s.id)}" checked> ${esc(s.nama)}</label>`).join("")}</div>
        <button class="btn btn-primary btn-block mt-1" id="rb-cetak">🖨️ Cetak yang Dipilih</button><div id="rb-pesan" class="mt-1"></div></div>`;
      const dipilih = () => Array.from(wadah.querySelectorAll("input[data-id]")).filter(i => i.checked).map(i => ({ id: i.dataset.id, nama: (daftar.find(s => String(s.id) === i.dataset.id) || {}).nama || "" }));
      const hitung = () => { const n = dipilih().length; el("rb-jumlah").textContent = n + " dipilih"; };
      el("rb-semua").addEventListener("click", () => { wadah.querySelectorAll("input[data-id]").forEach(i => { i.checked = true; }); hitung(); });
      el("rb-kosong").addEventListener("click", () => { wadah.querySelectorAll("input[data-id]").forEach(i => { i.checked = false; }); hitung(); });
      el("rb-daftar").addEventListener("change", hitung);
      el("rb-cetak").addEventListener("click", () => cetakBanyak(daftar, dipilih));
    }
    async function cetakBanyak(daftar, dipilih) {
      const pilih = dipilih(), pesan = el("rb-pesan"), btn = el("rb-cetak");
      if (pilih.length === 0) { pesan.innerHTML = `<div class="alert alert-error">Pilih minimal satu santri.</div>`; return; }
      const dasar = { jenis_raport_id: el("rp-jenis").value, semester: el("rp-semester").value, tahun_ajaran: el("rp-tahun").value.trim(), terbitkan: true, verif_url: urlAplikasi() };
      const w = bukaJendelaCetak();
      btn.disabled = true;
      const html = [], gagal = [];
      try {
        const awal = await Api.call("raport.htmlBanyak", Object.assign({ ids: [pilih[0].id] }, dasar));
        if (awal.items[0] && awal.items[0].engine === "docs") { // template Google Docs: PDF per santri -> ZIP
          if (w) w.close();
          const berkas = [];
          for (let i = 0; i < pilih.length; i++) {
            pesan.innerHTML = `<div class="loading">Menyusun PDF ${i + 1} dari ${pilih.length}: ${esc(pilih[i].nama)}...</div>`;
            try { const p = await Api.call("raport.pdf", Object.assign({}, dasar, { id_santri: pilih[i].id })); berkas.push({ nama: p.nama_file, base64: p.base64 }); }
            catch (err) { gagal.push(pilih[i].nama + ": " + err.message); }
          }
          if (berkas.length) {
            if (typeof JSZip !== "undefined") { const z = new JSZip(); berkas.forEach(b => z.file(b.nama, b.base64, { base64: true })); const blob = await z.generateAsync({ type: "base64" }); unduhBase64(blob, "Raport-banyak.zip", "application/zip"); }
            else berkas.forEach(b => unduhBase64(b.base64, b.nama));
          }
        } else {
          for (let i = 0; i < pilih.length; i += 10) {
            const potong = pilih.slice(i, i + 10);
            pesan.innerHTML = `<div class="loading">Menyiapkan ${Math.min(i + 10, pilih.length)} dari ${pilih.length} raport...</div>`;
            const r = await Api.call("raport.htmlBanyak", Object.assign({ ids: potong.map(p => p.id) }, dasar));
            r.items.forEach((it, k) => { if (it.html) html.push(it.html); else gagal.push((potong[k] ? potong[k].nama : it.id_santri) + ": " + (it.error || "gagal")); });
          }
          if (html.length && w) isiJendelaCetak(w, html, "Raport banyak"); else if (w) w.close();
          if (html.length && !w) alert("Jendela cetak diblokir peramban. Izinkan pop-up untuk situs ini.");
        }
        pesan.innerHTML = `<div class="alert ${gagal.length ? "alert-error" : "alert-success"}">${html.length || pilih.length - gagal.length} raport disiapkan.${gagal.length ? " Gagal: " + gagal.map(esc).join("; ") : ""}</div>`;
      } catch (err) { if (w) w.close(); pesan.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
      btn.disabled = false;
    }
    if (!isWali) { gambarBanyak(); ["rp-jenis", "rp-kelas"].forEach(id => el(id).addEventListener("change", gambarBanyak)); }
    setTimeout(() => perbarui(false), 60); // pratinjau langsung tampil untuk pilihan awal

    if (!isWali) pasangLeger(paramLeger);

    el("rp-pdf").addEventListener("click", async (e) => {
      const btn = e.target, prm = param();
      if (!prm.id_santri) { alert("Pilih santri dulu."); return; }
      btn.disabled = true; btn.textContent = "Menyusun PDF...";
      try {
        const d = await Api.call("raport.pdf", Object.assign({ verif_url: urlAplikasi() }, prm));
        unduhBase64(d.base64, d.nama_file);
        if (d.peringatan) alert(d.peringatan);
      } catch (err) { alert(err.message); }
      btn.disabled = false; btn.textContent = "⬇ Unduh PDF";
    });
  } catch (err) { tampilkanGalat(main, err); }
});

// ======================= PELANGGARAN =======================

Router.add("pelanggaran", async (root) => {
  root.innerHTML = Shell("pelanggaran", `<div class="loading">Memuat...</div>`);
  const main = document.querySelector("main.content");
  const profil = Auth.getProfil();
  const bisaInput = ["admin", "guru_mapel", "pengajar_tpq"].indexOf(profil.peran) !== -1;
  try {
    const [santriRes, kelasRes, jenisRes] = await Promise.all([Ref.santriSemua(), Ref.kelas(), Ref.jenisPelanggaran()]);
    const kelasMap = {};
    (kelasRes.items || []).forEach(k => { kelasMap[k.id] = k.nama_kelas; });
    const santriAktif = (santriRes.items || []).filter(s => s.status === "aktif").sort((a, b) => String(a.nama).localeCompare(String(b.nama)));

    main.innerHTML = `
      ${bisaInput ? `
      <div class="card">
        <h3>Catat Pelanggaran</h3>
        <form id="form-plg">
          <div class="field"><label>Cari Santri</label><input type="text" id="pl-cari" placeholder="Ketik nama atau NIS"></div>
          <div class="field"><label>Nama Santri (kelas ditampilkan otomatis)</label><select id="pl-santri" required></select></div>
          <div class="grid-2">
            <div class="field"><label>Tanggal</label><input type="date" id="pl-tanggal" value="${tglHariIni()}" required></div>
            <div class="field"><label>Jenis Pelanggaran</label><input type="text" id="pl-jenis" list="pl-jenis-list" required placeholder="Pilih atau ketik">
              <datalist id="pl-jenis-list">${(jenisRes.items || []).map(j => `<option value="${esc(j.nama)}"></option>`).join("")}</datalist></div>
          </div>
          <div class="field"><label>Penanganan</label><textarea id="pl-penanganan" rows="3" required placeholder="Tindakan yang dilakukan, mis. teguran lisan, panggilan orang tua"></textarea></div>
          <div class="field"><label>Yang Menangani (guru/asatidz)</label><input type="text" id="pl-penangan" value="${esc(profil.nama)}" required></div>
          <button class="btn btn-primary btn-block" type="submit">Simpan Catatan</button>
          <div class="text-muted text-sm mt-1">Wali santri akan mendapat pemberitahuan otomatis.</div>
          <div id="pl-pesan" class="mt-1"></div>
        </form>
      </div>` : ""}
      <div class="card">
        <h3>Daftar Pelanggaran</h3>
        <div class="field"><label>Bulan</label><input type="month" id="pl-bulan" value="${bulanIniStr()}"></div>
        <div id="pl-list"><div class="loading">Memuat...</div></div>
      </div>`;

    const el = (id) => document.getElementById(id);
    if (bisaInput) {
      const isiPilihan = (kata) => {
        const f = String(kata || "").toLowerCase();
        el("pl-santri").innerHTML = `<option value="">-- Pilih santri --</option>` + santriAktif
          .filter(s => !f || (s.nama + " " + s.nis).toLowerCase().indexOf(f) !== -1).slice(0, 100)
          .map(s => `<option value="${esc(s.id)}">${esc(s.nama)} (${esc(s.nis)}) - ${esc(kelasMap[s.id_kelas] || "tanpa kelas")}</option>`).join("");
      };
      isiPilihan("");
      el("pl-cari").addEventListener("input", (e) => isiPilihan(e.target.value));
      el("form-plg").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector("button[type=submit]");
        const pesan = el("pl-pesan");
        btn.disabled = true; btn.textContent = "Menyimpan...";
        try {
          await Api.call("pelanggaran.save", { data: {
            id_santri: el("pl-santri").value, tanggal: el("pl-tanggal").value, jenis_pelanggaran: el("pl-jenis").value,
            penanganan: el("pl-penanganan").value, penangan: el("pl-penangan").value
          } });
          el("pl-penanganan").value = ""; el("pl-jenis").value = "";
          pesan.innerHTML = `<div class="alert alert-success">Catatan tersimpan.</div>`;
          muat();
        } catch (err) { pesan.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
        btn.disabled = false; btn.textContent = "Simpan Catatan";
      });
    }

    async function muat() {
      const listEl = el("pl-list");
      listEl.innerHTML = `<div class="loading">Memuat...</div>`;
      try {
        const d = await Api.call("pelanggaran.list", { bulan: el("pl-bulan").value });
        const items = d.items || [];
        listEl.innerHTML = items.length === 0 ? `<div class="empty-state">Tidak ada catatan pelanggaran pada bulan ini.</div>` : `
          <div class="table-wrap"><table class="data-table">
            <tr><th>Tanggal</th><th>Nama</th><th>Kelas</th><th>Jenis</th><th>Penanganan</th><th>Yang Menangani</th>${bisaInput ? "<th></th>" : ""}</tr>
            ${items.map(p => `<tr><td style="white-space:nowrap;">${fmtTanggal(p.tanggal)}</td><td>${esc(p.nama_santri)}</td><td>${esc(p.nama_kelas)}</td><td>${esc(p.jenis_pelanggaran)}</td>
              <td style="min-width:160px;">${esc(p.penanganan)}</td><td>${esc(p.penangan)}</td>
              ${bisaInput ? `<td><button class="btn btn-danger btn-sm" data-hapus="${esc(p.id)}">Hapus</button></td>` : ""}</tr>`).join("")}
          </table></div>`;
        listEl.querySelectorAll("[data-hapus]").forEach(b => b.addEventListener("click", async () => {
          if (!confirm("Hapus catatan ini?")) return;
          try { await Api.call("pelanggaran.hapus", { id: b.dataset.hapus }); muat(); } catch (err) { alert(err.message); }
        }));
      } catch (err) { tampilkanGalat(listEl, err); }
    }
    el("pl-bulan").addEventListener("change", muat);
    await muat();
  } catch (err) { tampilkanGalat(main, err); }
});

// ======================= LAPORAN JUMAT AMAL (mingguan) =======================

Router.add("jumatamal", async (root) => {
  root.innerHTML = Shell("jumatamal", `<div class="loading">Memuat...</div>`);
  const main = document.querySelector("main.content");
  const profil = Auth.getProfil();
  const bisaInput = ["admin", "guru_mapel", "pengajar_tpq"].indexOf(profil.peran) !== -1;
  const st = { edit: null, items: [] };
  const el = (id) => document.getElementById(id);

  function gambarForm() {
    const e = st.edit, v = (f, d) => e ? esc(e[f] === undefined ? d : e[f]) : (d === undefined ? "" : d);
    return `
      <div class="card">
        <h3>${e ? "Edit Laporan Jumat Amal" : "Laporan Jumat Amal Pekan Ini"}</h3>
        <form id="form-amal">
          <div class="grid-2">
            <div class="field"><label>Tanggal (hari Jumat)</label><input type="date" id="am-tanggal" value="${e ? esc(e.tanggal) : jumatTerakhir()}" required></div>
            <div class="field"><label>Jumlah Terkumpul (Rp)</label><input type="number" id="am-total" min="0" inputmode="numeric" value="${v("total")}" required></div>
          </div>
          <div class="field"><label>Jumlah Santri Berpartisipasi (opsional)</label><input type="number" id="am-peserta" min="0" value="${v("jumlah_peserta")}"></div>
          <div class="field"><label>Keterangan / Penyaluran</label><textarea id="am-ket" rows="2" placeholder="mis. disalurkan untuk santunan yatim, renovasi mushola">${v("keterangan")}</textarea>
            <div class="text-sm mt-1" style="color:#B45309;">Laporan ini <b>tampil di halaman login (bisa dilihat siapa saja)</b>. Jangan menulis nama atau identitas penerima.</div></div>
          <button class="btn btn-primary btn-block" type="submit">${e ? "Simpan Perubahan" : "Simpan Laporan"}</button>
          ${e ? `<button type="button" class="btn btn-secondary btn-block mt-1" id="am-batal">Batal Edit</button>` : ""}
          <div id="am-pesan" class="mt-1"></div>
        </form>
      </div>`;
  }

  function pasangForm() {
    if (!bisaInput) return;
    el("form-wrap").innerHTML = gambarForm();
    const batal = el("am-batal");
    if (batal) batal.addEventListener("click", () => { st.edit = null; pasangForm(); });
    el("form-amal").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const btn = ev.target.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        await Api.call("amal.save", { data: { id: st.edit ? st.edit.id : undefined, tanggal: el("am-tanggal").value, total: el("am-total").value, jumlah_peserta: el("am-peserta").value, keterangan: el("am-ket").value } });
        st.edit = null; pasangForm(); muat();
      } catch (err) { el("am-pesan").innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; btn.disabled = false; }
    });
  }

  async function muat() {
    const listEl = el("am-list");
    listEl.innerHTML = `<div class="loading">Memuat...</div>`;
    try {
      const d = await Api.call("amal.list", { bulan: el("am-bulan").value });
      st.items = d.items || [];
      listEl.innerHTML = `<div class="stat-card mb-1"><div class="num">${rupiah(d.total_bulan)}</div><div class="label">Total ${namaBulanIndo(d.bulan)} (${st.items.length} pekan)</div></div>` + (st.items.length === 0
        ? `<div class="empty-state">Belum ada laporan pada bulan ini.</div>` : `
        <div class="table-wrap"><table class="data-table">
          <tr><th>Tanggal</th><th>Terkumpul</th><th>Peserta</th><th>Keterangan</th><th>Dicatat</th>${bisaInput ? "<th></th>" : ""}</tr>
          ${st.items.map(a => `<tr><td style="white-space:nowrap;">${fmtTanggal(a.tanggal)}</td><td><b>${rupiah(a.total)}</b></td><td>${a.jumlah_peserta || "-"}</td><td style="min-width:140px;">${esc(a.keterangan) || "-"}</td><td>${esc(a.dicatat_oleh)}</td>
            ${bisaInput ? `<td style="white-space:nowrap;"><button class="btn btn-secondary btn-sm" data-edit="${esc(a.id)}">Edit</button> <button class="btn btn-danger btn-sm" data-hapus="${esc(a.id)}">Hapus</button></td>` : ""}</tr>`).join("")}
        </table></div>`);
      listEl.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => { st.edit = st.items.find(a => a.id === b.dataset.edit); pasangForm(); window.scrollTo(0, 0); }));
      listEl.querySelectorAll("[data-hapus]").forEach(b => b.addEventListener("click", async () => {
        if (!confirm("Hapus laporan ini?")) return;
        try { await Api.call("amal.hapus", { id: b.dataset.hapus }); muat(); } catch (err) { alert(err.message); }
      }));
    } catch (err) { tampilkanGalat(listEl, err); }
  }

  main.innerHTML = `<div id="form-wrap"></div>
    <div class="card"><h3>Rekap Jumat Amal <span class="chip chip-hadir">Tampil publik di halaman login</span></h3><div class="field"><label>Bulan</label><input type="month" id="am-bulan" value="${bulanIniStr()}"></div><div id="am-list"></div></div>`;
  pasangForm();
  el("am-bulan").addEventListener("change", muat);
  await muat();
});

// ======================= AKUN WALI MASSAL (username = NIS) =======================

function pasangWaliMassal(container) {
  container.innerHTML = `
    <div class="card">
      <h3>Akun Wali Santri Massal (login memakai NIS)</h3>
      <div class="text-muted text-sm mb-1">Membuat akun untuk semua santri aktif yang belum punya akun wali: <b>username = NIS</b>, sandi acak. Sandi hanya ditampilkan sekali di sini &mdash; segera unduh daftarnya dan bagikan ke wali.</div>
      <button class="btn btn-accent btn-block" id="btn-wali-massal">Buat Akun Wali untuk Semua Santri</button>
      <div id="wali-massal-hasil" class="mt-1"></div>
    </div>`;
  document.getElementById("btn-wali-massal").addEventListener("click", async (e) => {
    if (!confirm("Buat akun wali untuk semua santri aktif yang belum punya akun?")) return;
    const btn = e.target, hasilEl = document.getElementById("wali-massal-hasil");
    btn.disabled = true; btn.textContent = "Membuat akun...";
    try {
      const d = await Api.call("akun.buatWaliMassal", {});
      const dibuat = d.dibuat || [], lewat = d.dilewati || [];
      hasilEl.innerHTML = `
        <div class="alert ${dibuat.length ? "alert-success" : "alert-error"}">${dibuat.length} akun dibuat${lewat.length ? `, ${lewat.length} dilewati (NIS kosong atau sudah dipakai akun lain)` : ""}.</div>
        ${dibuat.length ? `<button class="btn btn-primary btn-block mb-1" id="btn-unduh-wali">Unduh Daftar (CSV)</button>
        <div class="table-wrap"><table class="data-table"><tr><th>NIS (username)</th><th>Nama Santri</th><th>Sandi</th></tr>
        ${dibuat.map(x => `<tr><td>${esc(x.nis)}</td><td>${esc(x.nama)}</td><td><code>${esc(x.sandi)}</code></td></tr>`).join("")}</table></div>` : ""}`;
      const unduh = document.getElementById("btn-unduh-wali");
      if (unduh) unduh.addEventListener("click", () => {
        const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
        const csv = "\ufeffNIS,Nama Santri,Sandi\n" + dibuat.map(x => [q(x.nis), q(x.nama), q(x.sandi)].join(",")).join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
        a.download = "akun_wali_santri.csv"; a.click();
      });
    } catch (err) { hasilEl.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
    btn.disabled = false; btn.textContent = "Buat Akun Wali untuk Semua Santri";
  });
}

// ======================= POPUP AGENDA (login & beranda setiap akun) =======================

// Agenda yang tampil di popup: sedang berlangsung hari ini, atau dimulai dalam 3 hari ke depan.
function pilihAgendaPopup(agenda, hariIni) {
  const tgl = (s) => new Date(s + "T00:00:00");
  const hasil = [];
  (agenda || []).forEach(a => {
    const mulai = String(a.tanggal_mulai), selesai = String(a.tanggal_selesai || a.tanggal_mulai);
    if (selesai < hariIni) return;
    if (mulai <= hariIni) {
      hasil.push(Object.assign({}, a, { label: mulai === hariIni ? "Hari ini" : "Sedang berlangsung", urut: 0 }));
    } else {
      const selisih = Math.round((tgl(mulai) - tgl(hariIni)) / 86400000);
      if (selisih <= 3) hasil.push(Object.assign({}, a, { label: selisih === 1 ? "Besok" : selisih + " hari lagi", urut: selisih }));
    }
  });
  return hasil.sort((a, b) => a.urut - b.urut);
}

function resetPopupAgenda() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.indexOf("popup_") === 0) sessionStorage.removeItem(k);
    }
  } catch (e) { /* abaikan */ }
}

function tampilPopupAgenda(agenda, scope) {
  try {
    const hariIni = tglHariIni();
    const kunci = `popup_${scope}_${hariIni}`;
    if (sessionStorage.getItem(kunci)) return; // sudah tampil pada sesi ini
    const daftar = pilihAgendaPopup(agenda, hariIni);
    if (daftar.length === 0) return;
    sessionStorage.setItem(kunci, "1");

    const tampil = daftar.slice(0, 5);
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `
      <div class="modal-box" role="dialog" aria-modal="true" aria-label="Agenda pesantren">
        <div class="modal-kepala"><span>📅</span> Agenda Pesantren</div>
        <div class="modal-isi">
          ${tampil.map(a => `
            <div class="kal-agenda">
              <div class="bar" style="background:${warnaKategori(a.kategori)}"></div>
              <div style="flex:1;">
                <span class="chip" style="background:${warnaKategori(a.kategori)};color:#fff;">${esc(a.label)}</span>
                <div style="font-weight:700;margin-top:4px;">${esc(a.judul)}</div>
                <div class="text-muted text-sm">${fmtTanggal(a.tanggal_mulai)}${a.tanggal_selesai && a.tanggal_selesai !== a.tanggal_mulai ? " – " + fmtTanggal(a.tanggal_selesai) : ""} · ${esc(a.kategori)}</div>
                ${a.keterangan ? `<div class="text-sm">${esc(a.keterangan)}</div>` : ""}
              </div>
            </div>`).join("")}
          ${daftar.length > tampil.length ? `<div class="text-muted text-sm mt-1">dan ${daftar.length - tampil.length} agenda lainnya.</div>` : ""}
        </div>
        <div class="modal-aksi">
          ${Auth.isLoggedIn() ? `<a href="#/kalender" class="btn btn-secondary" data-tutup="1">Lihat Kalender</a>` : ""}
          <button type="button" class="btn btn-primary" data-tutup="1">Mengerti</button>
        </div>
      </div>`;
    const tutup = () => { overlay.remove(); document.removeEventListener("keydown", tombol); };
    const tombol = (e) => { if (e.key === "Escape") tutup(); };
    overlay.addEventListener("click", (e) => { if (e.target === overlay || (e.target.dataset && e.target.dataset.tutup)) tutup(); });
    document.addEventListener("keydown", tombol);
    document.body.appendChild(overlay);
  } catch (e) { /* popup bersifat tambahan: jangan ganggu halaman */ }
}

// ======================= HARI LIBUR: peringatan di form =======================

async function cekLiburTanggal(tanggal) {
  if (!tanggal) return { diblokir: false, alasan: "", admin_dikecualikan: false };
  try { return await Api.call("libur.cek", { tanggal }); }
  catch (e) { return { diblokir: false, alasan: "", admin_dikecualikan: false }; }
}

function pesanLiburHtml(info) {
  if (!info || !info.diblokir) return "";
  return info.admin_dikecualikan
    ? `<div class="alert alert-error">Tanggal ini adalah <b>${esc(info.alasan)}</b>. Guru tidak dapat menginput, tetapi sebagai admin Anda tetap bisa.</div>`
    : `<div class="alert alert-error">Tanggal ini adalah <b>${esc(info.alasan)}</b>. Input presensi dan jurnal oleh guru dinonaktifkan pada hari libur; hubungi admin bila perlu.</div>`;
}

// ======================= JURNAL MENGAJAR (guru mengisi; admin/guru dapat mengubah & menghapus) =======================

function labelJamSlot(s) {
  return s.mulai ? `${s.label} (${s.mulai}${s.selesai ? "–" + s.selesai : ""})` : s.label;
}

Router.add("jurnal", async (root) => {
  root.innerHTML = Shell("jurnal", `<div class="loading">Memuat...</div>`);
  const main = document.querySelector("main.content");
  const profil = Auth.getProfil();
  const isAdmin = profil.peran === "admin";
  const penginput = profil.peran === "guru_mapel" || profil.peran === "pengajar_tpq";
  const pemantau = !penginput; // admin & pimpinan melihat semua jurnal
  const st = { edit: null };
  const el = (id) => document.getElementById(id);

  try {
    const [jamRes, kelasRes, kelompokRes, mapelRes, lembagaRes] = await Promise.all([Ref.jam(), Ref.kelas(), Ref.kelompok(), Ref.mapel(), Ref.lembaga()]);
    const lembagaItems = lembagaRes.items || [];
    const slotJam = (jamRes.items || []).filter(s => s.jenis === "jam");
    const semuaMapel = (mapelRes.items || []).map(m => m.nama_mapel);
    const mapelSaya = (profil.mapel || "").split(",").map(s => s.trim()).filter(Boolean);

    // Daftar kelas/kelompok yang boleh dipilih pada form (admin: semua, sesuai jenis jurnal yang diedit)
    function opsiRef(jenisJurnal) {
      if (isAdmin) return jenisJurnal === "sekolah"
        ? { list: kelasRes.items || [], label: "Kelas", field: "nama_kelas" }
        : { list: kelompokRes.items || [], label: "Kelompok PTQ", field: "nama_kelompok" };
      if (profil.peran === "guru_mapel") {
        const d = (profil.kelas_diampu || "").split(",");
        return { list: (kelasRes.items || []).filter(k => d.indexOf(k.id) !== -1), label: "Kelas", field: "nama_kelas" };
      }
      const d = (profil.kelompok_diampu || "").split(",");
      return { list: (kelompokRes.items || []).filter(k => d.indexOf(k.id) !== -1), label: "Kelompok PTQ", field: "nama_kelompok" };
    }

    main.innerHTML = `
      <div id="jr-form"></div>
      <div class="card">
        <h3>${pemantau ? "Pantauan Jurnal Guru" : "Jurnal Saya"}</h3>
        <div class="grid-2">
          <div class="field"><label>Bulan</label><input type="month" id="jr-bulan" value="${bulanIniStr()}"></div>
          ${pemantau ? `<div class="field"><label>Guru</label><select id="jr-guru"><option value="">Semua guru</option></select></div>` : ""}
        </div>
        <div id="jr-ringkasan"></div>
        <div id="jr-list"><div class="loading">Memuat jurnal...</div></div>
      </div>`;

    function gambarForm() {
      const wadah = el("jr-form");
      const e = st.edit;
      if (!penginput && !e) {
        wadah.innerHTML = isAdmin ? `<div class="card"><div class="text-muted text-sm">Jurnal diisi oleh guru. Sebagai admin, Anda dapat <b>mengubah</b> atau <b>menghapus</b> jurnal yang salah lewat tombol di tabel di bawah.</div><div id="jr-pesan" class="mt-1"></div></div>` : "";
        return;
      }
      // Saat mengisi baru, guru memilih dari SEMUA kelas (SMP) dan kelompok (TPQ) yang diampu; saat mengubah, jenisnya tetap.
      const csvJ = (s) => String(s || "").split(",").map(x => x.trim()).filter(Boolean);
      const gabung = (!e && !isAdmin) ? []
        .concat((kelasRes.items || []).filter(k => csvJ(profil.kelas_diampu).indexOf(k.id) !== -1).map(k => ({ jenis: "sekolah", id: k.id, nama: k.nama_kelas, lem: lembagaGrup(lembagaItems, k, "kelas") })))
        .concat((kelompokRes.items || []).filter(k => csvJ(profil.kelompok_diampu).indexOf(k.id) !== -1).map(k => ({ jenis: "ptq", id: k.id, nama: k.nama_kelompok, lem: lembagaGrup(lembagaItems, k, "kelompok") }))) : null;
      const jenisJurnal = e ? e.jenis : (profil.peran === "guru_mapel" ? "sekolah" : "ptq");
      const ref = opsiRef(jenisJurnal);
      const namaLemJ = (id) => { const l = lembagaItems.find(x => String(x.id) === String(id)); return l ? l.nama : "Lainnya"; };
      const optRef = gabung ? (gabung.length === 0 ? `<option value="">(belum ditugaskan)</option>` : Object.keys(gabung.reduce((a, g) => { a[g.lem] = 1; return a; }, {})).map(l => `<optgroup label="${esc(namaLemJ(l))}">${gabung.filter(g => g.lem === l).map(g => `<option value="${g.jenis}:${esc(g.id)}">${esc(g.nama)}${g.jenis === "ptq" ? " (kelompok)" : ""}</option>`).join("")}</optgroup>`).join(""))
        : (ref.list.length === 0 ? `<option value="">(belum ditugaskan)</option>` : ref.list.map(k => `<option value="${esc(k.id)}" ${e && String(e.id_ref) === String(k.id) ? "selected" : ""}>${esc(k[ref.field])}</option>`).join(""));
      const mapelPilihan = (isAdmin || mapelSaya.length === 0) ? null : mapelSaya.slice();
      if (mapelPilihan && e && mapelPilihan.indexOf(e.mapel) === -1) mapelPilihan.push(e.mapel);
      const jamLabel = slotJam.map(s => s.label);
      if (e && e.jam_ke && jamLabel.indexOf(e.jam_ke) === -1) jamLabel.push(e.jam_ke);
      const v = (f) => e ? esc(e[f] || "") : "";
      wadah.innerHTML = `
        <div class="card">
          <h3>${e ? "Ubah Jurnal" + (isAdmin ? " (koreksi admin" + (e.nama_guru ? " — " + esc(e.nama_guru) : "") + ")" : "") : "Isi Jurnal Mengajar"}</h3>
          <form id="form-jurnal">
            <div class="grid-2">
              <div class="field"><label>Tanggal</label><input type="date" id="jr-tanggal" value="${e ? esc(e.tanggal) : tglHariIni()}" required></div>
              <div class="field"><label>${gabung ? "Kelas / Kelompok" : ref.label}</label>
                <select id="jr-ref" required>${optRef}</select>
              </div>
            </div>
            <div id="jr-libur"></div>
            <div class="grid-2">
              <div class="field"><label>Jam ke-</label>
                ${jamLabel.length === 0 ? `<input type="text" id="jr-jam" value="${v("jam_ke")}" placeholder="mis. Jam ke-1" required>`
                  : `<select id="jr-jam" required>${jamLabel.map(l => { const s = slotJam.find(x => x.label === l); return `<option value="${esc(l)}" ${e && e.jam_ke === l ? "selected" : ""}>${esc(s ? labelJamSlot(s) : l)}</option>`; }).join("")}</select>`}
              </div>
              <div class="field"><label>Mata Pelajaran</label>
                ${mapelPilihan
                  ? `<select id="jr-mapel" required>${mapelPilihan.map(m => `<option value="${esc(m)}" ${e && e.mapel === m ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>`
                  : `<input type="text" id="jr-mapel" list="jr-mapel-list" value="${v("mapel")}" placeholder="mis. Tahfidz" required><datalist id="jr-mapel-list">${semuaMapel.map(m => `<option value="${esc(m)}"></option>`).join("")}</datalist>`}
              </div>
            </div>
            <div class="field"><label>Materi yang Diajarkan</label><textarea id="jr-materi" rows="3" required placeholder="Tuliskan materi/pokok bahasan">${v("materi")}</textarea></div>
            <div class="field"><label>Catatan (opsional)</label><input type="text" id="jr-catatan" value="${v("catatan")}" placeholder="mis. tugas, kendala, santri yang perlu perhatian"></div>
            <button class="btn btn-primary btn-block" type="submit" id="jr-simpan">${e ? "Simpan Perubahan" : "Simpan Jurnal"}</button>
            ${e ? `<button type="button" class="btn btn-secondary btn-block mt-1" id="jr-batal">Batal Ubah</button>` : ""}
            <div id="jr-pesan" class="mt-1"></div>
          </form>
        </div>`;

      const periksa = async () => {
        const info = await cekLiburTanggal(el("jr-tanggal").value);
        el("jr-libur").innerHTML = pesanLiburHtml(info);
        el("jr-simpan").disabled = info.diblokir && !info.admin_dikecualikan;
      };
      el("jr-tanggal").addEventListener("change", periksa);
      periksa();
      const batal = el("jr-batal");
      if (batal) batal.addEventListener("click", () => { st.edit = null; gambarForm(); });

      el("form-jurnal").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const btn = el("jr-simpan"), pesanEl = el("jr-pesan");
        btn.disabled = true; btn.textContent = "Menyimpan...";
        pesanEl.innerHTML = "";
        try {
          await Api.call("jurnal.save", { data: {
            id: e ? e.id : undefined, tanggal: el("jr-tanggal").value, id_ref: gabung ? el("jr-ref").value.split(":")[1] : el("jr-ref").value, jenis: gabung ? el("jr-ref").value.split(":")[0] : undefined, jam_ke: el("jr-jam").value,
            mapel: el("jr-mapel").value, materi: el("jr-materi").value, catatan: el("jr-catatan").value
          } });
          const sebelumnya = !!e;
          st.edit = null;
          gambarForm();
          const kotakPesan = el("jr-pesan");
          if (kotakPesan) kotakPesan.innerHTML = `<div class="alert alert-success">${sebelumnya ? "Perubahan jurnal tersimpan." : "Jurnal tersimpan."}</div>`;
          muatJurnal();
        } catch (err) {
          pesanEl.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
          btn.disabled = false; btn.textContent = e ? "Simpan Perubahan" : "Simpan Jurnal";
        }
      });
    }

    let semuaItems = [];
    function gambarList() {
      const listEl = el("jr-list");
      const guruTerpilih = pemantau ? el("jr-guru").value : "";
      const items = guruTerpilih ? semuaItems.filter(j => String(j.id_guru) === guruTerpilih) : semuaItems;

      if (pemantau) {
        const per = {};
        semuaItems.forEach(j => {
          const k = per[j.id_guru] || (per[j.id_guru] = { nama: j.nama_guru, jumlah: 0, hari: {} });
          k.jumlah++; k.hari[j.tanggal] = true;
        });
        const baris = Object.keys(per).map(id => per[id]).sort((a, b) => b.jumlah - a.jumlah);
        el("jr-ringkasan").innerHTML = baris.length === 0 ? "" : `
          <div class="text-muted text-sm mb-1">Ringkasan bulan ini: jumlah jurnal yang sudah diisi tiap guru.</div>
          <div class="table-wrap mb-1"><table class="data-table">
            <tr><th>Guru</th><th>Jumlah Jurnal</th><th>Hari Mengisi</th></tr>
            ${baris.map(b => `<tr><td>${esc(b.nama)}</td><td>${b.jumlah}</td><td>${Object.keys(b.hari).length}</td></tr>`).join("")}
          </table></div>`;
      }

      const bisaKelola = penginput || isAdmin;
      if (items.length === 0) { listEl.innerHTML = `<div class="empty-state">Belum ada jurnal pada bulan ini.</div>`; return; }
      listEl.innerHTML = `<div class="table-wrap"><table class="data-table">
        <tr><th>Tanggal</th><th>Jam</th><th>${pemantau ? "Guru" : "Kelas/Kelompok"}</th>${pemantau ? "<th>Kelas/Kelompok</th>" : ""}<th>Mapel</th><th>Materi</th><th>Catatan</th>${bisaKelola ? "<th></th>" : ""}</tr>
        ${items.map(j => `<tr>
          <td style="white-space:nowrap;">${esc(j.tanggal)}</td>
          <td style="white-space:nowrap;">${esc(j.jam_ke)}</td>
          <td>${esc(pemantau ? j.nama_guru : j.nama_ref)}</td>
          ${pemantau ? `<td>${esc(j.nama_ref)}</td>` : ""}
          <td>${esc(j.mapel)}</td>
          <td style="min-width:180px;">${esc(j.materi)}</td>
          <td>${esc(j.catatan) || "-"}</td>
          ${bisaKelola ? `<td style="white-space:nowrap;"><button class="btn btn-secondary btn-sm" data-edit="${esc(j.id)}">Ubah</button> <button class="btn btn-danger btn-sm" data-hapus="${esc(j.id)}">Hapus</button></td>` : ""}
        </tr>`).join("")}
      </table></div>`;
      listEl.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => {
        st.edit = semuaItems.find(j => j.id === b.dataset.edit);
        gambarForm();
        window.scrollTo(0, 0);
      }));
      listEl.querySelectorAll("[data-hapus]").forEach(b => b.addEventListener("click", async () => {
        if (!confirm("Hapus jurnal ini?")) return;
        try { await Api.call("jurnal.hapus", { id: b.dataset.hapus }); if (st.edit && st.edit.id === b.dataset.hapus) { st.edit = null; gambarForm(); } muatJurnal(); }
        catch (err) { alert(err.message); }
      }));
    }

    async function muatJurnal() {
      const listEl = el("jr-list");
      listEl.innerHTML = `<div class="loading">Memuat jurnal...</div>`;
      try {
        const data = await Api.call("jurnal.list", { bulan: el("jr-bulan").value });
        semuaItems = data.items || [];
        if (pemantau) {
          const sel = el("jr-guru");
          const dipilih = sel.value;
          const guru = {};
          semuaItems.forEach(j => { guru[j.id_guru] = j.nama_guru; });
          sel.innerHTML = `<option value="">Semua guru</option>` + Object.keys(guru).map(id => `<option value="${esc(id)}" ${id === dipilih ? "selected" : ""}>${esc(guru[id])}</option>`).join("");
        }
        gambarList();
      } catch (err) { tampilkanGalat(listEl, err); }
    }

    el("jr-bulan").addEventListener("change", muatJurnal);
    if (pemantau) el("jr-guru").addEventListener("change", gambarList);
    gambarForm();
    await muatJurnal();
  } catch (err) { tampilkanGalat(main, err); }
});
