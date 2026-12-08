// ============================================================
// APP.JS - logika utama frontend
// ============================================================

// Ikon SVG (bukan karakter emoji) - supaya tampilan konsisten & pasti muncul di
// semua versi Windows (termasuk Windows 7/8 yang tidak punya font emoji berwarna
// dan akan menampilkan kotak kosong untuk karakter emoji).
const ICON_MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
const ICON_SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>';
const ICON_TRASH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>';

let state = {
  barangList: [],
  cart: [], // {nama_barang, jumlah, harga_satuan, is_jasa}
};

let currentUser = null; // {id, nama, email} - null kalau belum login

// Tanggal hari ini versi LOKAL (bukan UTC) - penting karena new Date().toISOString()
// selalu memakai UTC dan bisa salah hari untuk pengguna di Jakarta (UTC+7),
// terutama dini hari.
function todayLocalStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatRupiah(n) {
  n = Number(n) || 0;
  return 'Rp ' + Math.round(n).toLocaleString('id-ID');
}

function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.background = isError ? '#dc2626' : '#1e293b';
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 2500);
}

// Skeleton placeholder untuk card/angka yang masih dimuat
function skeletonCardValue() {
  return '<span class="skeleton skeleton-text" style="display:inline-block;"></span>';
}
function spinnerRow(text = 'Memuat...') {
  return `<div class="spinner-row"><span class="spinner spinner-muted"></span>${text}</div>`;
}

// ---------------- TAB NAVIGATION ----------------
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-content').forEach(s => s.classList.toggle('hidden', s.id !== 'tab-' + tab));
  if (tab === 'dashboard') { renderBrutoChart(); loadDashboard(); }
  if (tab === 'riwayat') loadRiwayatDefault();
  if (tab === 'barang') loadBarangList();
  if (tab === 'catat') loadBarangMasterIfNeeded();
  if (tab === 'lihat-pengeluaran') loadPengeluaranDefault();
}

// ---------------- DARK / LIGHT MODE ----------------
const themeToggleBtn = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');

function applyThemeIcon() {
  themeIcon.innerHTML = document.documentElement.classList.contains('dark') ? ICON_SUN_SVG : ICON_MOON_SVG;
}
applyThemeIcon();

themeToggleBtn.addEventListener('click', () => {
  document.documentElement.classList.toggle('dark');
  const isDark = document.documentElement.classList.contains('dark');
  localStorage.setItem('toko-theme', isDark ? 'dark' : 'light');
  applyThemeIcon();
});

// ---------------- CONFIG CHECK ----------------
function checkConfig() {
  const status = document.getElementById('config-status');
  if (!CONFIG.API_URL || CONFIG.API_URL.includes('GANTI_DENGAN')) {
    status.textContent = 'API belum dikonfigurasi (lihat config.js)';
    status.classList.add('text-red-500');
    return false;
  }
  return true;
}

// ================= DASHBOARD =================
let dashboardLoadedOnce = false;

async function loadDashboard() {
  if (!checkConfig()) return;
  if (!dashboardLoadedOnce) {
    document.getElementById('dash-bruto').innerHTML = skeletonCardValue();
    document.getElementById('dash-persen').innerHTML = skeletonCardValue();
    document.getElementById('dash-bruto-bulan').innerHTML = skeletonCardValue();
    document.getElementById('dash-netto-container').innerHTML = skeletonCardValue();
    document.getElementById('bruto-chart').innerHTML = spinnerRow('Memuat grafik...');
    document.getElementById('pembelian-list').innerHTML = spinnerRow('Memuat data...');
    document.getElementById('dash-stok-list').innerHTML = spinnerRow('Memuat data...');
  }
  try {
    const d = await Api.get('getDashboard');
    document.getElementById('dash-bruto').textContent = formatRupiah(d.bruto_hari_ini);
    document.getElementById('dash-bruto-bulan').textContent = formatRupiah(d.bulan_ini.bruto);
    const persenEl = document.getElementById('dash-persen');
    const p = d.persen_perubahan;
    persenEl.textContent = (p >= 0 ? '+' : '') + p.toFixed(1) + '%';
    persenEl.className = 'card-value ' + (p >= 0 ? 'text-emerald-600' : 'text-red-500');

    // Netto bulanan: selalu tampil (tidak dikunci). Kalau user sedang melihat bulan
    // sebelumnya, kartu itu tidak diubah oleh refresh Dashboard.
    nettoState.bulanIni = d.bulan_ini;
    isiPilihanBulan(d.bulan_ini.key);
    if (document.getElementById('netto-bulan-select').value === d.bulan_ini.key) {
      renderNettoBulan(d.bulan_ini);
    }

    brutoChart.series = d.bruto_series;
    renderBrutoChart();

    renderPembelianList(d.daftar_pembelian || []);

    const stokList = document.getElementById('dash-stok-list');
    if (!d.stok_menipis.length) {
      stokList.innerHTML = '<p class="text-slate-400">Semua stok aman</p>';
    } else {
      stokList.innerHTML = d.stok_menipis
        .map(b => `<div class="flex justify-between border-b border-slate-100 pb-1"><span>${b.nama_barang}</span><span class="text-red-500 font-medium">Sisa ${b.stok}</span></div>`)
        .join('');
    }
    dashboardLoadedOnce = true;
  } catch (err) {
    showToast(err.message, true);
  }
}

// ================= NETTO BULANAN (pilih bulan) =================
const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const NAMA_BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function labelBulan(key) {
  const p = key.split('-').map(Number);
  return NAMA_BULAN[p[1] - 1] + ' ' + p[0];
}
function labelBulanSingkat(key) {
  const p = key.split('-').map(Number);
  return NAMA_BULAN_SINGKAT[p[1] - 1] + ' ' + String(p[0]).slice(2);
}

const nettoState = { bulanIni: null, token: 0 };

// 24 bulan terakhir. Pakai <select> (bukan <input type="month">) karena input month
// tidak didukung di sebagian browser lama dan Firefox desktop.
function isiPilihanBulan(keyBulanIni) {
  const sel = document.getElementById('netto-bulan-select');
  if (sel.options.length) return;
  let y = Number(keyBulanIni.split('-')[0]);
  let m = Number(keyBulanIni.split('-')[1]);
  for (let i = 0; i < 24; i++) {
    const key = y + '-' + String(m).padStart(2, '0');
    sel.add(new Option(labelBulan(key) + (i === 0 ? ' (bulan ini)' : ''), key));
    m--;
    if (m === 0) { m = 12; y--; }
  }
  sel.value = keyBulanIni;
}

function renderNettoBulan(r) {
  const positif = r.netto >= 0;
  document.getElementById('dash-netto-container').innerHTML =
    `<p class="card-value ${positif ? 'text-emerald-600' : 'text-red-500'}">${formatRupiah(r.netto)}</p>`;
  document.getElementById('dash-netto-note').textContent =
    r.is_final ? '' : 'Angka sementara, bulan ini belum berakhir.';
  document.getElementById('dash-bulan-bruto').textContent = formatRupiah(r.bruto);
  document.getElementById('dash-bulan-pengeluaran').textContent = formatRupiah(r.pengeluaran);
}

document.getElementById('netto-bulan-select').addEventListener('change', async (e) => {
  const key = e.target.value;
  const token = ++nettoState.token;
  if (nettoState.bulanIni && key === nettoState.bulanIni.key) {
    renderNettoBulan(nettoState.bulanIni);
    return;
  }
  document.getElementById('dash-netto-container').innerHTML = skeletonCardValue();
  document.getElementById('dash-netto-note').textContent = '';
  try {
    const r = await Api.get('getNettoBulan', { bulan: key });
    if (token !== nettoState.token) return; // user sudah memilih bulan lain
    renderNettoBulan(r);
  } catch (err) {
    if (token !== nettoState.token) return;
    document.getElementById('dash-netto-container').innerHTML =
      '<p class="text-red-400 text-sm">Gagal memuat netto bulan ini</p>';
    showToast(err.message, true);
  }
});

// ================= GRAFIK BRUTO (SVG, tanpa library) =================
const brutoChart = { mode: 'harian', series: null };

function formatRupiahSingkat(n) {
  const abs = Math.abs(n);
  const f = (v) => v.toLocaleString('id-ID', { maximumFractionDigits: 1 });
  if (abs >= 1e9) return f(n / 1e9) + ' M';
  if (abs >= 1e6) return f(n / 1e6) + ' jt';
  if (abs >= 1e3) return f(n / 1e3) + ' rb';
  return String(Math.round(n));
}

// Batas atas sumbu Y yang "bulat" supaya 4 garis bantu jatuh di angka rapi.
function niceMax(v) {
  if (v <= 0) return 100000;
  const exp = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
  const f = v / exp;
  const opsi = [1, 2, 4, 5, 8, 10];
  for (let i = 0; i < opsi.length; i++) {
    if (f <= opsi[i]) return opsi[i] * exp;
  }
  return 10 * exp;
}

function labelChartPenuh(mode, d) {
  if (mode === 'harian') {
    const p = d.key.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  if (mode === 'mingguan') return 'Minggu ' + d.label + ' - ' + d.label_akhir;
  return labelBulan(d.key);
}
function labelChartSumbu(mode, d) {
  return mode === 'bulanan' ? labelBulanSingkat(d.key) : d.label;
}

function renderBrutoChart() {
  const el = document.getElementById('bruto-chart');
  const data = brutoChart.series && brutoChart.series[brutoChart.mode];
  if (!data) return;

  const W = Math.max(el.clientWidth || 0, 280);
  const H = 240;
  const m = { top: 12, right: 8, bottom: 28, left: 48 };
  const pw = W - m.left - m.right;
  const ph = H - m.top - m.bottom;
  const mode = brutoChart.mode;
  const maxVal = data.reduce((mx, d) => Math.max(mx, d.bruto), 0);
  const yMax = niceMax(maxVal);
  const n = data.length;
  const slot = pw / n;
  const bw = Math.max(2, slot * 0.62);
  const langkah = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(pw / 46))));

  let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik bruto ${mode}">`;
  for (let i = 0; i <= 4; i++) {
    const v = yMax * i / 4;
    const y = m.top + ph - (v / yMax) * ph;
    svg += `<line class="chart-grid" x1="${m.left}" x2="${W - m.right}" y1="${y}" y2="${y}"></line>`;
    svg += `<text class="chart-axis" x="${m.left - 6}" y="${y + 3}" text-anchor="end">${formatRupiahSingkat(v)}</text>`;
  }
  data.forEach((d, i) => {
    const h = (d.bruto / yMax) * ph;
    const x = m.left + i * slot + (slot - bw) / 2;
    const y = m.top + ph - h;
    svg += `<rect class="chart-bar" data-bar="${i}" x="${x}" y="${y}" width="${bw}" height="${d.bruto > 0 ? Math.max(h, 1) : 0}" rx="2"></rect>`;
    if ((n - 1 - i) % langkah === 0) {
      svg += `<text class="chart-axis" x="${m.left + i * slot + slot / 2}" y="${H - 8}" text-anchor="middle">${labelChartSumbu(mode, d)}</text>`;
    }
  });
  // Area sentuh selebar satu slot supaya batang tipis tetap mudah diklik/diketuk
  data.forEach((d, i) => {
    svg += `<rect class="chart-hit" data-i="${i}" x="${m.left + i * slot}" y="${m.top}" width="${slot}" height="${ph}"></rect>`;
  });
  svg += '</svg>';
  el.innerHTML = svg;
  tampilkanInfoChart(null);
}

function tampilkanInfoChart(i) {
  const data = brutoChart.series && brutoChart.series[brutoChart.mode];
  const info = document.getElementById('bruto-chart-info');
  if (!data) return;
  document.querySelectorAll('#bruto-chart .chart-bar').forEach(b => {
    b.classList.toggle('active', i !== null && Number(b.dataset.bar) === i);
  });
  if (i !== null) {
    info.textContent = labelChartPenuh(brutoChart.mode, data[i]) + ': ' + formatRupiah(data[i].bruto);
    return;
  }
  const total = data.reduce((s, d) => s + d.bruto, 0);
  const periode = { harian: '30 hari terakhir', mingguan: '12 minggu terakhir', bulanan: '12 bulan terakhir' }[brutoChart.mode];
  const satuan = { harian: 'hari', mingguan: 'minggu', bulanan: 'bulan' }[brutoChart.mode];
  info.textContent = 'Total ' + periode + ': ' + formatRupiah(total) + ' - rata-rata ' +
    formatRupiah(total / data.length) + ' per ' + satuan + '. Arahkan kursor atau ketuk batang untuk melihat rinciannya.';
}

document.getElementById('bruto-chart-tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.segmented-btn');
  if (!btn) return;
  brutoChart.mode = btn.dataset.mode;
  document.querySelectorAll('#bruto-chart-tabs .segmented-btn').forEach(b => b.classList.toggle('active', b === btn));
  renderBrutoChart();
});
(function () {
  const el = document.getElementById('bruto-chart');
  const idx = (e) => {
    const t = e.target.closest('[data-i]');
    return t ? Number(t.dataset.i) : null;
  };
  el.addEventListener('mouseover', (e) => { const i = idx(e); if (i !== null) tampilkanInfoChart(i); });
  el.addEventListener('click', (e) => { const i = idx(e); if (i !== null) tampilkanInfoChart(i); });
  el.addEventListener('mouseleave', () => tampilkanInfoChart(null));
})();
let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!document.getElementById('tab-dashboard').classList.contains('hidden')) renderBrutoChart();
  }, 150);
});

function renderPembelianList(list) {
  const container = document.getElementById('pembelian-list');
  if (!list.length) {
    container.innerHTML = '<p class="text-slate-400">Belum ada barang di daftar pembelian.</p>';
    return;
  }
  container.innerHTML = list
    .map(item => {
      const jumlahLabel = item.jumlah ? `${item.jumlah}x` : '';
      const hargaLabel = item.harga_estimasi ? ` - est. ${formatRupiah(item.harga_estimasi)}` : '';
      return `<div class="flex justify-between items-center border-b border-slate-100 pb-1.5">
        <span>${jumlahLabel} ${item.nama_barang}<span class="text-slate-400 text-xs">${hargaLabel}</span></span>
        <button class="text-red-400 text-xs pembelian-hapus" data-id="${item.id}">Sudah Dibeli</button>
      </div>`;
    })
    .join('');
}

document.getElementById('btn-tambah-pembelian').addEventListener('click', async () => {
  if (!checkConfig()) return;
  const nama = document.getElementById('pembelian-nama').value.trim();
  const jumlah = document.getElementById('pembelian-jumlah').value;
  const hargaEstimasi = document.getElementById('pembelian-harga-estimasi').value;

  if (!nama) {
    showToast('Isi nama barang yang perlu dibeli', true);
    return;
  }

  const btn = document.getElementById('btn-tambah-pembelian');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner spinner-muted"></span> Menambahkan...';
  try {
    await Api.post('tambahDaftarPembelian', {
      nama_barang: nama,
      jumlah: jumlah || '',
      harga_estimasi: hargaEstimasi || '',
    });
    showToast('Ditambahkan ke daftar pembelian');
    document.getElementById('pembelian-nama').value = '';
    document.getElementById('pembelian-jumlah').value = '';
    document.getElementById('pembelian-harga-estimasi').value = '';
    loadDashboard();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '+ Tambah ke Daftar Pembelian';
  }
});

document.getElementById('pembelian-list').addEventListener('click', async (e) => {
  const btn = e.target.closest('.pembelian-hapus');
  if (!btn) return;

  const originalText = btn.textContent;
  btn.disabled = true;
  btn.style.opacity = '0.5';
  btn.innerHTML = '<span class="spinner spinner-muted"></span>';
  try {
    await Api.post('hapusDaftarPembelian', { id: btn.dataset.id });
    showToast('Barang dihapus dari daftar pembelian');
    loadDashboard();
  } catch (err) {
    showToast(err.message, true);
    btn.disabled = false;
    btn.style.opacity = '';
    btn.textContent = originalText;
  }
});

// ================= RIWAYAT (TAB 2) =================
function loadRiwayatDefault() {
  if (!checkConfig()) return;
  const input = document.getElementById('riwayat-tanggal');
  if (!input.value) {
    input.value = todayLocalStr();
  }
  loadRiwayat();
}

document.getElementById('riwayat-load').addEventListener('click', loadRiwayat);

async function loadRiwayat() {
  const tanggal = document.getElementById('riwayat-tanggal').value;
  if (!tanggal) return;

  const btn = document.getElementById('riwayat-load');
  const tbody = document.getElementById('riwayat-tbody');
  btn.disabled = true;
  const originalBtnText = btn.textContent;
  btn.innerHTML = '<span class="spinner"></span>';
  tbody.innerHTML = `<tr><td colspan="9">${spinnerRow('Memuat transaksi...')}</td></tr>`;

  try {
    const [data, catatan] = await Promise.all([
      Api.get('getTransaksiByDate', { tanggal }),
      Api.get('getCatatanHarian', { tanggal }),
    ]);
    let bruto = 0, totalCash = 0, totalGopay = 0, pendapatanAtk = 0, pendapatanJasa = 0;

    tbody.innerHTML = data
      .sort((a, b) => (a.jam > b.jam ? 1 : -1))
      .map(t => {
        bruto += Number(t.harga_total);
        totalCash += Number(t.nominal_cash) || 0;
        totalGopay += Number(t.nominal_gopay) || 0;

        const isJasa = t.is_jasa === true || t.is_jasa === 'TRUE';
        if (isJasa) pendapatanJasa += Number(t.harga_total);
        else pendapatanAtk += Number(t.harga_total);

        let bayarLabel = t.metode_bayar;
        let badgeClass = 'badge-cash';
        if (t.metode_bayar === 'Campur') {
          bayarLabel = `Campur (Cash ${formatRupiah(t.nominal_cash)}, Gopay ${formatRupiah(t.nominal_gopay)})`;
          badgeClass = 'badge-campur';
        } else if (t.metode_bayar === 'Gopay') {
          badgeClass = 'badge-gopay';
        }

        const kategoriBadge = isJasa
          ? '<span class="category-badge category-jasa">Jasa</span>'
          : '<span class="category-badge category-atk">ATK</span>';

        return `<tr class="border-b border-slate-50 row-${badgeClass} ${isJasa ? 'row-cat-jasa' : 'row-cat-atk'}">
          <td class="py-2 pr-2">${t.jam}</td>
          <td class="py-2 pr-2">${kategoriBadge}</td>
          <td class="py-2 pr-2">${t.nama_barang}</td>
          <td class="py-2 pr-2">${t.jumlah}</td>
          <td class="py-2 pr-2">${formatRupiah(t.harga_satuan)}</td>
          <td class="py-2 pr-2">${formatRupiah(t.harga_total)}</td>
          <td class="py-2 pr-2"><span class="payment-badge ${badgeClass}">${bayarLabel}</span></td>
          <td class="py-2 pr-2 text-xs text-slate-400">${t.dicatat_oleh || '-'}</td>
          <td class="py-2 pr-2"><button class="icon-btn-delete riwayat-hapus" data-id="${t.id}" title="Hapus transaksi ini">${ICON_TRASH_SVG}</button></td>
        </tr>`;
      })
      .join('') || '<tr><td colspan="9" class="py-4 text-center text-slate-400">Tidak ada transaksi</td></tr>';

    document.getElementById('riwayat-bruto').textContent = formatRupiah(bruto);
    document.getElementById('riwayat-cash').textContent = formatRupiah(totalCash);
    document.getElementById('riwayat-gopay').textContent = formatRupiah(totalGopay);
    document.getElementById('riwayat-jumlah').textContent = data.length;
    document.getElementById('riwayat-pendapatan-atk').textContent = formatRupiah(pendapatanAtk);
    document.getElementById('riwayat-pendapatan-jasa').textContent = formatRupiah(pendapatanJasa);

    renderCatatanHarian(tanggal, catatan);
    const dhika = catatan ? Number(catatan.uang_makan_dhika) || 0 : 0;
    const nita = catatan ? Number(catatan.uang_makan_nita) || 0 : 0;
    const insentif = catatan ? Number(catatan.insentif) || 0 : 0;
    const nettoHarian = bruto - dhika - nita - insentif;
    const nettoTunaiOnly = nettoHarian - totalGopay;
    document.getElementById('riwayat-netto-harian').textContent = formatRupiah(nettoHarian);
    document.getElementById('riwayat-netto-tunai').textContent = formatRupiah(nettoTunaiOnly);
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="9" class="py-4 text-center text-red-400">Gagal memuat data</td></tr>';
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = originalBtnText;
  }
}

// Hapus 1 baris transaksi (mis. karena kecatat dobel). Ada konfirmasi dulu,
// stok otomatis dikembalikan kalau barangnya bukan jasa, dan semua total di
// tab ini + Dashboard otomatis direkalkulasi ulang setelah berhasil dihapus.
document.getElementById('riwayat-tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('.riwayat-hapus');
  if (!btn) return;
  if (!confirm('Yakin ingin menghapus transaksi ini? Stok akan otomatis dikembalikan (jika bukan jasa), dan tidak bisa dibatalkan setelah dihapus.')) {
    return;
  }

  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner spinner-muted"></span>';
  try {
    const result = await Api.post('hapusTransaksi', { id: btn.dataset.id });
    showToast('Transaksi berhasil dihapus');
    Api.postSilent('refreshLaporanHarian', { tanggal: result.tanggal }); // background, tidak ditunggu
    state.barangList = []; // stok bisa berubah (dikembalikan), refresh cache barang
    loadBarangMasterIfNeeded(false);
    loadRiwayat(); // rekalkulasi semua total di tab ini
    loadDashboard(); // rekalkulasi bruto/netto di Dashboard juga
  } catch (err) {
    showToast(err.message, true);
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
});

// ================= CATATAN HARIAN (Uang Makan & Insentif) =================
// Kunci Dhika dan Nita terpisah. Insentif tidak punya tombol kunci: otomatis terkunci
// kalau Dhika DAN Nita sudah terkunci (status dihitung di backend).
function renderCatatanHarian(tanggal, catatan) {
  const body = document.getElementById('catatan-harian-body');
  const lockD = !!(catatan && catatan.lock_dhika);
  const lockN = !!(catatan && catatan.lock_nita);
  const lockI = lockD && lockN;
  const nilai = (k) => (catatan ? Number(catatan[k]) || 0 : 0);
  const badge = (teks, kelas) => `<span class="ch-badge ${kelas}">${teks}</span>`;

  const cellUangMakan = (label, inputId, bagian, terkunci, v) => terkunci
    ? `<div class="ch-cell">
        <div class="ch-head"><p class="ch-label">${label}</p>${badge('Terkunci', 'ch-badge-locked')}</div>
        <p class="ch-value">${formatRupiah(v)}</p>
        <button type="button" class="btn-secondary ch-btn" data-aksi="unlock" data-bagian="${bagian}">Buka Kunci</button>
      </div>`
    : `<div class="ch-cell">
        <div class="ch-head"><p class="ch-label">${label}</p>${badge('Belum dikunci', 'ch-badge-open')}</div>
        <input id="${inputId}" type="number" min="0" class="input w-full" placeholder="0" value="${v || ''}" />
        <button type="button" class="btn-primary ch-btn" data-aksi="simpan" data-bagian="${bagian}">Simpan &amp; Kunci</button>
      </div>`;

  const cellInsentif = lockI
    ? `<div class="ch-cell">
        <div class="ch-head"><p class="ch-label">Insentif</p>${badge('Terkunci otomatis', 'ch-badge-locked')}</div>
        <p class="ch-value">${formatRupiah(nilai('insentif'))}</p>
        <p class="ch-hint">Buka kunci Dhika atau Nita untuk mengubah insentif.</p>
      </div>`
    : `<div class="ch-cell">
        <div class="ch-head"><p class="ch-label">Insentif</p>${badge('Belum dikunci', 'ch-badge-open')}</div>
        <input id="ch-insentif" type="number" min="0" class="input w-full" placeholder="0" value="${nilai('insentif') || ''}" />
        <p class="ch-hint">Tersimpan saat Uang Makan Dhika/Nita dikunci.</p>
      </div>`;

  body.innerHTML =
    cellUangMakan('Uang Makan Dhika', 'ch-dhika', 'dhika', lockD, nilai('uang_makan_dhika')) +
    cellUangMakan('Uang Makan Nita', 'ch-nita', 'nita', lockN, nilai('uang_makan_nita')) +
    cellInsentif;

  document.getElementById('catatan-harian-status').textContent =
    catatan && catatan.dicatat_oleh ? 'Terakhir diubah oleh ' + catatan.dicatat_oleh : '';
}

document.getElementById('catatan-harian-body').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-aksi]');
  if (!btn || btn.disabled || !checkConfig()) return;
  const tanggal = document.getElementById('riwayat-tanggal').value;
  if (!tanggal) return;

  const aksi = btn.dataset.aksi;
  const bagian = btn.dataset.bagian;
  const namaOrang = bagian === 'dhika' ? 'Dhika' : 'Nita';
  if (aksi === 'unlock' && !confirm('Buka kunci uang makan ' + namaOrang + ' untuk diedit?')) return;

  const semuaTombol = document.querySelectorAll('#catatan-harian-body [data-aksi]');
  semuaTombol.forEach(b => { b.disabled = true; });
  const htmlAsli = btn.innerHTML;
  btn.innerHTML = '<span class="spinner' + (aksi === 'unlock' ? ' spinner-muted' : '') + '"></span> Memproses...';
  try {
    if (aksi === 'unlock') {
      await Api.post('unlockCatatanHarian', { tanggal, bagian });
      showToast('Uang makan ' + namaOrang + ' terbuka, silakan edit lalu simpan lagi');
    } else {
      const payload = {
        tanggal,
        bagian,
        dicatat_oleh: currentUser ? currentUser.nama : '',
      };
      payload['uang_makan_' + bagian] = document.getElementById('ch-' + bagian).value || 0;
      const insentifEl = document.getElementById('ch-insentif');
      if (insentifEl) payload.insentif = insentifEl.value || 0;
      await Api.post('simpanCatatanHarian', payload);
      showToast('Uang makan ' + namaOrang + ' disimpan dan dikunci');
      Api.postSilent('refreshLaporanHarian', { tanggal }); // background, tidak ditunggu
    }
    await loadRiwayat(); // render ulang kartu + hitung ulang netto harian
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.innerHTML = htmlAsli;
    semuaTombol.forEach(b => { b.disabled = false; });
  }
});

// ================= CATAT PENJUALAN (TAB 3) =================
// state.barangList dipakai bersama oleh Tab Catat Penjualan & Tab Daftar Harga,
// supaya tidak fetch data yang sama dua kali secara terpisah (lebih cepat).
let barangFetchPromise = null;

async function loadBarangMasterIfNeeded(forceShowLoading = true) {
  if (!checkConfig()) return state.barangList;
  if (state.barangList.length) return state.barangList;
  if (!barangFetchPromise) {
    if (forceShowLoading) {
      searchInput.disabled = true;
      searchInput.placeholder = 'Memuat data barang...';
      document.getElementById('search-spinner').classList.remove('hidden');
    }
    barangFetchPromise = Api.get('getBarang')
      .then(list => {
        state.barangList = list;
        return list;
      })
      .catch(err => {
        showToast(err.message, true);
        return [];
      })
      .finally(() => {
        barangFetchPromise = null;
        searchInput.disabled = false;
        searchInput.placeholder = 'Ketik nama barang...';
        document.getElementById('search-spinner').classList.add('hidden');
        if (document.getElementById('tab-barang') && !document.getElementById('tab-barang').classList.contains('hidden')) {
          renderBarangList();
        }
        // Kalau user sempat ngetik search SAAT data masih proses fetch ulang,
        // otomatis re-filter begitu data selesai dimuat (hindari celah "tidak ditemukan" palsu).
        if (searchInput.value.trim()) {
          searchInput.dispatchEvent(new Event('input'));
        }
      });
  }
  return barangFetchPromise;
}

const searchInput = document.getElementById('search-barang');
const autocompleteBox = document.getElementById('autocomplete-list');
let selectedBarang = null;

searchInput.addEventListener('input', () => {
  const q = searchInput.value.trim().toLowerCase();
  selectedBarang = null;
  if (!q) {
    autocompleteBox.classList.add('hidden');
    return;
  }
  const matches = state.barangList.filter(b => b.nama_barang.toLowerCase().includes(q)); // tampilkan semua yang cocok, tidak dibatasi
  if (!matches.length) {
    autocompleteBox.innerHTML = '<div class="autocomplete-item text-slate-400">Tidak ditemukan. Tambahkan dulu di tab Daftar Harga.</div>';
  } else {
    autocompleteBox.innerHTML = matches
      .map(b => `<div class="autocomplete-item" data-nama="${b.nama_barang}">
        <span>${b.nama_barang}</span><span class="text-slate-400">${formatRupiah(b.harga_jual)}</span>
      </div>`)
      .join('');
  }
  autocompleteBox.classList.remove('hidden');
});

autocompleteBox.addEventListener('click', (e) => {
  const item = e.target.closest('.autocomplete-item');
  if (!item || !item.dataset.nama) return;
  const barang = state.barangList.find(b => b.nama_barang === item.dataset.nama);
  if (!barang) return;
  openPilihJumlahModal(barang);
  searchInput.value = '';
  autocompleteBox.classList.add('hidden');
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('#search-barang') && !e.target.closest('#autocomplete-list')) {
    autocompleteBox.classList.add('hidden');
  }
});

// ---- Modal Pilih Jumlah & Mode Beli (Satuan / Per Pak) ----
let pilihJumlahBarang = null;
let pilihJumlahMode = 'satuan';

function openPilihJumlahModal(barang) {
  pilihJumlahBarang = barang;
  pilihJumlahMode = 'satuan';

  document.getElementById('pilih-jumlah-nama').textContent = barang.nama_barang;
  document.getElementById('pilih-jumlah-input').value = 1;

  const punyaPack = barang.harga_pack !== '' && barang.harga_pack !== undefined && Number(barang.harga_pack) > 0;
  const pakBtn = document.getElementById('mode-beli-pak-btn');
  pakBtn.classList.toggle('hidden', !punyaPack);

  document.querySelectorAll('#mode-beli-pill-group .metode-pill').forEach(pill => {
    pill.classList.toggle('active', pill.dataset.mode === 'satuan');
  });

  updatePilihJumlahUI();
  document.getElementById('modal-pilih-jumlah').classList.remove('hidden');
}

function updatePilihJumlahUI() {
  const barang = pilihJumlahBarang;
  if (!barang) return;
  const isPak = pilihJumlahMode === 'pak';
  const hargaDipakai = isPak ? Number(barang.harga_pack) || 0 : Number(barang.harga_jual) || 0;
  const jumlah = Number(document.getElementById('pilih-jumlah-input').value) || 0;

  document.getElementById('pilih-jumlah-label').textContent = isPak ? 'Jumlah (pak)' : 'Jumlah (pcs)';
  let info = `Harga ${isPak ? 'per pak' : 'per satuan'}: ${formatRupiah(hargaDipakai)}`;
  if (isPak && barang.isi_per_pack) info += ` (isi ${barang.isi_per_pack} pcs/pak)`;
  document.getElementById('pilih-jumlah-info').textContent = info;
  document.getElementById('pilih-jumlah-subtotal').textContent = formatRupiah(jumlah * hargaDipakai);
}

document.querySelectorAll('#mode-beli-pill-group .metode-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    if (pill.classList.contains('hidden')) return;
    pilihJumlahMode = pill.dataset.mode;
    document.querySelectorAll('#mode-beli-pill-group .metode-pill').forEach(p => p.classList.toggle('active', p === pill));
    updatePilihJumlahUI();
  });
});

document.getElementById('pilih-jumlah-input').addEventListener('input', updatePilihJumlahUI);

document.getElementById('pilih-jumlah-cancel').addEventListener('click', () => {
  document.getElementById('modal-pilih-jumlah').classList.add('hidden');
});

document.getElementById('pilih-jumlah-tambah').addEventListener('click', () => {
  const barang = pilihJumlahBarang;
  const jumlah = Number(document.getElementById('pilih-jumlah-input').value);
  if (!barang || !jumlah || jumlah <= 0) {
    showToast('Isi jumlah dengan benar', true);
    return;
  }
  const isPak = pilihJumlahMode === 'pak';
  const hargaSatuan = isPak ? Number(barang.harga_pack) || 0 : Number(barang.harga_jual) || 0;

  let stokTerpakai = jumlah; // default: mode satuan, 1 jumlah = 1 pcs stok
  if (isPak) {
    if (barang.isi_per_pack) {
      stokTerpakai = jumlah * Number(barang.isi_per_pack);
    } else {
      stokTerpakai = 0; // tidak tahu isi per pack -> jangan tebak, jangan kurangi stok
      showToast('"Isi per Pack" belum diset di Daftar Harga, stok tidak otomatis berkurang untuk mode Pak ini', true);
    }
  }

  addToCart({
    nama_barang: barang.nama_barang,
    jumlah,
    harga_satuan: hargaSatuan,
    is_jasa: false,
    mode: pilihJumlahMode,
    stok_terpakai: stokTerpakai,
  });

  document.getElementById('modal-pilih-jumlah').classList.add('hidden');
});

function addToCart(item) {
  state.cart.push(item);
  renderCart();
}

function renderCart() {
  const list = document.getElementById('cart-list');
  if (!state.cart.length) {
    list.innerHTML = '<p class="text-slate-400">Belum ada barang.</p>';
  } else {
    list.innerHTML = state.cart
      .map((it, idx) => {
        const satuanLabel = it.mode === 'pak' ? 'pak' : 'pcs';
        return `<div class="cart-item">
        <div class="flex-1">
          <p class="font-medium">${it.nama_barang} ${it.is_jasa ? '<span class="text-xs text-brand">(jasa)</span>' : ''}</p>
          <div class="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
            <span>${it.jumlah} ${satuanLabel} x Rp</span>
            <input type="number" min="0" class="cart-harga-edit" data-idx="${idx}" value="${it.harga_satuan}" title="Edit harga satuan (mis. untuk diskon barang ini saja)" />
          </div>
        </div>
        <div class="flex items-center gap-2">
          <span class="font-semibold">${formatRupiah(it.jumlah * it.harga_satuan)}</span>
          <button data-idx="${idx}" class="cart-remove text-red-400 text-lg leading-none">&times;</button>
        </div>
      </div>`;
      })
      .join('');
  }
  const subtotal = state.cart.reduce((s, it) => s + it.jumlah * it.harga_satuan, 0);
  document.getElementById('cart-subtotal').textContent = formatRupiah(subtotal);
  updateTotalFinal();
}

document.getElementById('cart-list').addEventListener('click', (e) => {
  const btn = e.target.closest('.cart-remove');
  if (!btn) return;
  state.cart.splice(Number(btn.dataset.idx), 1);
  renderCart();
});

// Edit harga per-item di keranjang (mis. ada diskon khusus utk 1 barang saja).
// Pakai 'change' (bukan 'input') supaya tidak re-render tiap ketikan & mengganggu fokus.
document.getElementById('cart-list').addEventListener('change', (e) => {
  const input = e.target.closest('.cart-harga-edit');
  if (!input) return;
  const idx = Number(input.dataset.idx);
  state.cart[idx].harga_satuan = Number(input.value) || 0;
  renderCart();
});

function currentSubtotal() {
  return state.cart.reduce((s, it) => s + it.jumlah * it.harga_satuan, 0);
}

document.getElementById('input-diskon').addEventListener('input', updateTotalFinal);
document.getElementById('input-total-final').addEventListener('input', updateKembalian);
document.getElementById('input-uang-diterima').addEventListener('input', updateKembalian);

function updateTotalFinal() {
  const diskon = Number(document.getElementById('input-diskon').value) || 0;
  const subtotal = currentSubtotal();
  const final = subtotal * (1 - diskon / 100);
  document.getElementById('input-total-final').value = Math.round(final);
  updateKembalian();
}

function updateKembalian() {
  const totalFinal = Number(document.getElementById('input-total-final').value) || 0;
  const diterima = Number(document.getElementById('input-uang-diterima').value) || 0;
  const el = document.getElementById('kembalian-value');
  if (!diterima) {
    el.textContent = 'Rp 0';
    el.className = 'font-semibold';
    return;
  }
  const kembalian = diterima - totalFinal;
  if (kembalian < 0) {
    el.textContent = `Kurang ${formatRupiah(Math.abs(kembalian))}`;
    el.className = 'font-semibold text-red-500';
  } else {
    el.textContent = formatRupiah(kembalian);
    el.className = 'font-semibold text-emerald-600';
  }
}

function setMetodePembayaran(metode) {
  document.getElementById('input-metode').value = metode;
  document.querySelectorAll('.metode-pill').forEach(pill => {
    pill.classList.toggle('active', pill.dataset.metode === metode);
  });
  document.getElementById('campur-fields').classList.toggle('hidden', metode !== 'Campur');
  document.getElementById('cash-kembalian-box').classList.toggle('hidden', metode !== 'Cash');
  if (metode === 'Cash') updateKembalian();
}

document.querySelectorAll('.metode-pill').forEach(pill => {
  pill.addEventListener('click', () => setMetodePembayaran(pill.dataset.metode));
});

// ---- Speech to text ----
document.getElementById('btn-mic').addEventListener('click', () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showToast('Speech-to-text tidak didukung browser ini', true);
    return;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = 'id-ID';
  recognition.interimResults = false;
  recognition.onresult = (e) => {
    searchInput.value = e.results[0][0].transcript;
    searchInput.dispatchEvent(new Event('input'));
  };
  recognition.onerror = () => showToast('Gagal menangkap suara', true);
  recognition.start();
});

// ---- Modal Tambah Item (Jasa / ATK) ----
let itemManualKategori = 'Jasa'; // default sesuai perilaku tombol sebelumnya

function setItemManualKategori(kategori) {
  itemManualKategori = kategori;
  document.querySelectorAll('#item-kategori-pill-group .metode-pill').forEach(pill => {
    pill.classList.toggle('active', pill.dataset.kategori === kategori);
  });
  const isJasa = kategori === 'Jasa';
  document.getElementById('item-nama-label').textContent = isJasa ? 'Jenis Jasa' : 'Nama ATK';
  document.getElementById('item-jasa-select').classList.toggle('hidden', !isJasa);
  document.getElementById('item-atk-nama').classList.toggle('hidden', isJasa);
}

document.querySelectorAll('#item-kategori-pill-group .metode-pill').forEach(pill => {
  pill.addEventListener('click', () => setItemManualKategori(pill.dataset.kategori));
});

document.getElementById('btn-jasa').addEventListener('click', () => {
  setItemManualKategori('Jasa');
  document.getElementById('item-jumlah').value = 1;
  document.getElementById('item-harga').value = '';
  document.getElementById('item-atk-nama').value = '';
  document.getElementById('item-jasa-select').selectedIndex = 0;
  document.getElementById('modal-item-manual').classList.remove('hidden');
});
document.getElementById('item-manual-cancel').addEventListener('click', () => {
  document.getElementById('modal-item-manual').classList.add('hidden');
});
document.getElementById('item-manual-add').addEventListener('click', () => {
  const isJasa = itemManualKategori === 'Jasa';
  const nama = isJasa
    ? document.getElementById('item-jasa-select').value
    : document.getElementById('item-atk-nama').value.trim();
  const jumlah = Number(document.getElementById('item-jumlah').value) || 1;
  const harga = Number(document.getElementById('item-harga').value) || 0;

  if (!nama) {
    showToast(isJasa ? 'Pilih jenis jasa dulu' : 'Isi nama ATK dulu', true);
    return;
  }
  if (harga <= 0) {
    showToast('Isi harga dengan benar', true);
    return;
  }
  addToCart({ nama_barang: nama, jumlah, harga_satuan: harga, is_jasa: isJasa });

  document.getElementById('item-jumlah').value = 1;
  document.getElementById('item-harga').value = '';
  document.getElementById('item-atk-nama').value = '';
  document.getElementById('modal-item-manual').classList.add('hidden');
});

// ---- Simpan transaksi ----
document.getElementById('btn-simpan-transaksi').addEventListener('click', async () => {
  if (!checkConfig()) return;
  if (!state.cart.length) {
    showToast('Keranjang masih kosong', true);
    return;
  }
  const metode = document.getElementById('input-metode').value;
  const totalFinal = Number(document.getElementById('input-total-final').value) || currentSubtotal();
  const diskon = Number(document.getElementById('input-diskon').value) || 0;
  const cash = Number(document.getElementById('input-cash').value) || 0;
  const gopay = Number(document.getElementById('input-gopay').value) || 0;

  if (metode === 'Campur' && cash + gopay !== totalFinal) {
    if (!confirm(`Total cash + gopay (${formatRupiah(cash + gopay)}) tidak sama dengan total akhir (${formatRupiah(totalFinal)}). Tetap simpan?`)) {
      return;
    }
  }

  const btn = document.getElementById('btn-simpan-transaksi');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Menyimpan...';
  try {
    const result = await Api.post('tambahTransaksi', {
      items: JSON.stringify(state.cart),
      metode_bayar: metode,
      nominal_cash: cash,
      nominal_gopay: gopay,
      diskon_persen: diskon,
      total_override: totalFinal,
      dicatat_oleh: currentUser ? currentUser.nama : '',
    });
    const infoTanggal = result.tanggal_tercatat && result.tanggal_tercatat !== todayLocalStr()
      ? ` (tercatat sbg tanggal ${result.tanggal_tercatat}, krn lewat jam 22:00)`
      : '';
    showToast('Transaksi tersimpan' + infoTanggal);
    Api.postSilent('refreshLaporanHarian', { tanggal: result.tanggal_tercatat }); // background, tidak ditunggu
    state.cart = [];
    renderCart();
    document.getElementById('input-diskon').value = '';
    document.getElementById('input-total-final').value = '';
    document.getElementById('input-cash').value = '';
    document.getElementById('input-gopay').value = '';
    document.getElementById('input-uang-diterima').value = '';
    setMetodePembayaran('Cash'); // selalu kembali ke Cash sebagai default tiap transaksi baru
    updateKembalian();
    state.barangList = [];
    loadBarangMasterIfNeeded(false); // langsung fetch ulang di background, jangan tunggu user pindah tab

    // Refresh otomatis supaya data baru langsung terlihat tanpa perlu reload manual
    loadDashboard();
    const riwayatTanggal = document.getElementById('riwayat-tanggal').value;
    if (riwayatTanggal === result.tanggal_tercatat) loadRiwayat();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Simpan Transaksi';
  }
});

// ================= CATAT PENGELUARAN =================
document.getElementById('btn-simpan-pengeluaran').addEventListener('click', async () => {
  if (!checkConfig()) return;
  const jenis = document.getElementById('pengeluaran-jenis').value.trim();
  const nominal = Number(document.getElementById('pengeluaran-nominal').value) || 0;
  const catatan = document.getElementById('pengeluaran-catatan').value.trim();

  if (!jenis) {
    showToast('Isi jenis pengeluaran', true);
    return;
  }
  if (nominal <= 0) {
    showToast('Nominal pengeluaran harus lebih dari 0', true);
    return;
  }

  const btn = document.getElementById('btn-simpan-pengeluaran');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Menyimpan...';
  try {
    const result = await Api.post('tambahPengeluaran', {
      jenis_pengeluaran: jenis,
      nominal,
      catatan,
      dicatat_oleh: currentUser ? currentUser.nama : '',
    });
    const infoTanggal = result.tanggal_tercatat && result.tanggal_tercatat !== todayLocalStr()
      ? ` (tercatat sbg tanggal ${result.tanggal_tercatat}, krn lewat jam 22:00)`
      : '';
    showToast('Pengeluaran tersimpan' + infoTanggal);
    document.getElementById('pengeluaran-jenis').value = '';
    document.getElementById('pengeluaran-nominal').value = '';
    document.getElementById('pengeluaran-catatan').value = '';
    loadDashboard(); // netto bulanan ikut ter-update kalkulasinya
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Simpan Pengeluaran';
  }
});

// ================= LIHAT PENGELUARAN =================
function loadPengeluaranDefault() {
  if (!checkConfig()) return;
  const input = document.getElementById('pengeluaran-bulan-input');
  if (!input.value) {
    const d = new Date();
    input.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  loadPengeluaran();
}

document.getElementById('pengeluaran-load').addEventListener('click', loadPengeluaran);

async function loadPengeluaran() {
  const bulanInput = document.getElementById('pengeluaran-bulan-input').value; // format YYYY-MM
  if (!bulanInput) return;
  const [tahun, bulan] = bulanInput.split('-');

  const btn = document.getElementById('pengeluaran-load');
  const tbody = document.getElementById('pengeluaran-tbody');
  btn.disabled = true;
  const originalText = btn.textContent;
  btn.innerHTML = '<span class="spinner"></span>';
  tbody.innerHTML = `<tr><td colspan="7">${spinnerRow('Memuat pengeluaran...')}</td></tr>`;

  try {
    const data = await Api.get('getPengeluaranByMonth', { tahun, bulan: Number(bulan) });
    let total = 0;
    tbody.innerHTML = data
      .sort((a, b) => (a.tanggal + a.jam < b.tanggal + b.jam ? 1 : -1))
      .map(x => {
        total += Number(x.nominal);
        return `<tr class="border-b border-slate-50">
          <td class="py-2 pr-2">${x.tanggal}</td>
          <td class="py-2 pr-2">${x.jam}</td>
          <td class="py-2 pr-2">${x.jenis_pengeluaran}</td>
          <td class="py-2 pr-2">${formatRupiah(x.nominal)}</td>
          <td class="py-2 pr-2 text-xs text-slate-400">${x.catatan || '-'}</td>
          <td class="py-2 pr-2 text-xs text-slate-400">${x.dicatat_oleh || '-'}</td>
          <td class="py-2 pr-2"><button class="icon-btn-delete-labeled pengeluaran-hapus" data-id="${x.id}">${ICON_TRASH_SVG}<span>Hapus</span></button></td>
        </tr>`;
      })
      .join('') || '<tr><td colspan="7" class="py-4 text-center text-slate-400">Tidak ada pengeluaran</td></tr>';

    document.getElementById('pengeluaran-total').textContent = formatRupiah(total);
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="7" class="py-4 text-center text-red-400">Gagal memuat data</td></tr>';
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

document.getElementById('pengeluaran-tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('.pengeluaran-hapus');
  if (!btn) return;
  if (!confirm('Hapus catatan pengeluaran ini?')) return;

  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.style.opacity = '0.5';
  btn.innerHTML = '<span class="spinner spinner-muted"></span>';

  try {
    await Api.post('hapusPengeluaran', { id: btn.dataset.id });
    showToast('Pengeluaran dihapus');
    loadPengeluaran();
    loadDashboard();
  } catch (err) {
    showToast(err.message, true);
    btn.disabled = false;
    btn.style.opacity = '';
    btn.innerHTML = originalHtml;
  }
});

// ================= DAFTAR HARGA (TAB 4) =================
async function loadBarangList() {
  if (!checkConfig()) return;
  if (!state.barangList.length && !barangFetchPromise) {
    document.getElementById('barang-list').innerHTML =
      '<div class="card"><div class="skeleton skeleton-text mb-2"></div><div class="skeleton skeleton-line"></div></div>'.repeat(3);
  }
  await loadBarangMasterIfNeeded(false);
  renderBarangList();
}

document.getElementById('barang-search').addEventListener('input', renderBarangList);
document.getElementById('barang-sort').addEventListener('change', renderBarangList);

function renderBarangList() {
  const q = document.getElementById('barang-search').value.trim().toLowerCase();
  const sort = document.getElementById('barang-sort').value;
  let list = state.barangList.filter(b => b.nama_barang.toLowerCase().includes(q));

  const sorters = {
    tanggal_desc: (a, b) => (a.tanggal_ditambahkan < b.tanggal_ditambahkan ? 1 : -1),
    tanggal_asc: (a, b) => (a.tanggal_ditambahkan > b.tanggal_ditambahkan ? 1 : -1),
    harga_asc: (a, b) => a.harga_jual - b.harga_jual,
    harga_desc: (a, b) => b.harga_jual - a.harga_jual,
    nama_asc: (a, b) => a.nama_barang.localeCompare(b.nama_barang),
  };
  list = list.sort(sorters[sort]);

  const container = document.getElementById('barang-list');
  if (!list.length) {
    container.innerHTML = '<p class="text-slate-400 text-center py-6">Belum ada barang.</p>';
    return;
  }
  container.innerHTML = list
    .map(b => {
      const infoPack = b.harga_pack
        ? `<p class="text-xs text-slate-400 mt-2">Pack ${formatRupiah(b.harga_pack)}${b.isi_per_pack ? ` (isi ${b.isi_per_pack} pcs)` : ''}</p>`
        : '';
      const stokMenipis = Number(b.stok) <= Number(b.stok_minimum);
      const margin = Number(b.harga_jual) - Number(b.harga_modal);
      return `<div class="card barang-card">
      <div class="flex justify-between items-start mb-3">
        <p class="font-semibold text-base">${b.nama_barang}</p>
        <div class="flex gap-2 shrink-0">
          <button class="btn-secondary text-xs px-2 py-1 barang-edit" data-id="${b.id}">Edit</button>
          <button class="icon-btn-delete-labeled barang-hapus" data-id="${b.id}">${ICON_TRASH_SVG}<span>Hapus</span></button>
        </div>
      </div>
      <div class="barang-stat-grid">
        <div class="barang-stat">
          <p class="barang-stat-label">Harga Modal</p>
          <p class="barang-stat-value">${formatRupiah(b.harga_modal)}</p>
        </div>
        <div class="barang-stat barang-stat-jual">
          <p class="barang-stat-label">Harga Jual</p>
          <p class="barang-stat-value text-emerald-600">${formatRupiah(b.harga_jual)}</p>
          <p class="barang-stat-sub">Untung ${formatRupiah(margin)}</p>
        </div>
        <div class="barang-stat ${stokMenipis ? 'barang-stat-danger' : ''}">
          <p class="barang-stat-label">Stok Sisa</p>
          <p class="barang-stat-value ${stokMenipis ? 'text-red-500' : ''}">${b.stok}</p>
          <p class="barang-stat-sub">Min. ${b.stok_minimum}</p>
        </div>
      </div>
      ${infoPack}
      <p class="text-xs text-slate-300 mt-2">Ditambahkan: ${b.tanggal_ditambahkan}</p>
    </div>`;
    })
    .join('');
}

document.getElementById('barang-list').addEventListener('click', async (e) => {
  const editBtn = e.target.closest('.barang-edit');
  const hapusBtn = e.target.closest('.barang-hapus');
  if (editBtn) openBarangModal(state.barangList.find(b => b.id === editBtn.dataset.id));
  if (hapusBtn) {
    if (!confirm('Hapus barang ini? Histori transaksi lama tetap aman.')) return;

    const originalHtml = hapusBtn.innerHTML;
    hapusBtn.disabled = true;
    hapusBtn.style.opacity = '0.5';
    hapusBtn.innerHTML = '<span class="spinner spinner-muted"></span>';
    // Matikan tombol Edit di baris yang sama juga, supaya tidak diklik saat proses hapus berjalan
    const editBtnSameRow = hapusBtn.closest('.card')?.querySelector('.barang-edit');
    if (editBtnSameRow) editBtnSameRow.disabled = true;

    try {
      await Api.post('hapusBarang', { id: hapusBtn.dataset.id });
      showToast('Barang dihapus');
      state.barangList = []; // WAJIB dikosongkan, supaya loadBarangList fetch ulang dari server
                              // (bukan pakai cache lama yang masih berisi barang yang baru dihapus)
      loadBarangList();
    } catch (err) {
      showToast(err.message, true);
      hapusBtn.disabled = false;
      hapusBtn.style.opacity = '';
      hapusBtn.innerHTML = originalHtml;
      if (editBtnSameRow) editBtnSameRow.disabled = false;
    }
  }
});

document.getElementById('btn-tambah-barang').addEventListener('click', () => openBarangModal(null));
document.getElementById('mb-cancel').addEventListener('click', () => document.getElementById('modal-barang').classList.add('hidden'));

function openBarangModal(barang) {
  document.getElementById('modal-barang-title').textContent = barang ? 'Edit Barang' : 'Tambah Barang';
  document.getElementById('mb-id').value = barang ? barang.id : '';
  document.getElementById('mb-nama').value = barang ? barang.nama_barang : '';
  document.getElementById('mb-modal').value = barang ? barang.harga_modal : '';
  document.getElementById('mb-jual').value = barang ? barang.harga_jual : '';
  document.getElementById('mb-pack').value = barang ? barang.harga_pack : '';
  document.getElementById('mb-isi-pack').value = barang ? barang.isi_per_pack : '';
  document.getElementById('mb-stok').value = barang ? barang.stok : 0;
  document.getElementById('mb-stok-min').value = barang ? barang.stok_minimum : 5;
  document.getElementById('modal-barang').classList.remove('hidden');
}

document.getElementById('mb-save').addEventListener('click', async () => {
  const id = document.getElementById('mb-id').value;
  const payload = {
    nama_barang: document.getElementById('mb-nama').value.trim(),
    harga_modal: Number(document.getElementById('mb-modal').value) || 0,
    harga_jual: Number(document.getElementById('mb-jual').value) || 0,
    harga_pack: document.getElementById('mb-pack').value || '',
    isi_per_pack: document.getElementById('mb-isi-pack').value || '',
    stok: Number(document.getElementById('mb-stok').value) || 0,
    stok_minimum: Number(document.getElementById('mb-stok-min').value) || 5,
  };
  if (!payload.nama_barang) {
    showToast('Nama barang wajib diisi', true);
    return;
  }
  const saveBtn = document.getElementById('mb-save');
  saveBtn.disabled = true;
  saveBtn.innerHTML = '<span class="spinner"></span> Menyimpan...';
  try {
    if (id) {
      await Api.post('editBarang', { id, ...payload });
      showToast('Barang diperbarui');
    } else {
      await Api.post('tambahBarang', payload);
      showToast('Barang ditambahkan');
    }
    document.getElementById('modal-barang').classList.add('hidden');
    state.barangList = [];
    loadBarangList();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Simpan';
  }
});

// ---------------- INIT ----------------
function initApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-container').classList.remove('hidden');
  document.getElementById('current-user-name').textContent = currentUser.nama;
  checkConfig();
  loadDashboard();
  // Prefetch data barang di background sejak awal (bukan menunggu user buka tab
  // Catat Penjualan / Daftar Harga), supaya saat pindah tab terasa instan.
  loadBarangMasterIfNeeded(false);
}

// ================= AUTH (LOGIN / SIGNUP) =================
// Sesi login disimpan di sessionStorage (bukan localStorage) supaya SETIAP KALI
// tab/browser ditutup dan dibuka lagi, user wajib login ulang - sesuai permintaan.
// Selama tab masih terbuka & belum logout, sesi tetap aktif walau pindah-pindah tab app.
const SESSION_KEY = 'toko-user-session';

function getStoredSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setStoredSession(user) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

function clearStoredSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

function showAuthError(msg) {
  const el = document.getElementById('auth-error');
  el.textContent = msg;
  el.classList.remove('hidden');
}
function clearAuthError() {
  document.getElementById('auth-error').classList.add('hidden');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function goToAuthStep(step) {
  document.getElementById('auth-step-email').classList.toggle('hidden', step !== 'email');
  document.getElementById('auth-step-signin').classList.toggle('hidden', step !== 'signin');
  document.getElementById('auth-step-signup').classList.toggle('hidden', step !== 'signup');
  clearAuthError();
}

// --- Step 1: cek email ---
document.getElementById('auth-btn-lanjut').addEventListener('click', handleCekEmail);
document.getElementById('auth-email').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleCekEmail();
});

async function handleCekEmail() {
  if (!checkConfig()) return;
  clearAuthError();
  const email = document.getElementById('auth-email').value.trim().toLowerCase();
  if (!isValidEmail(email)) {
    showAuthError('Masukkan email yang valid');
    return;
  }
  const btn = document.getElementById('auth-btn-lanjut');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Memeriksa...';
  try {
    const result = await Api.post('checkEmail', { email });
    if (result.exists) {
      document.getElementById('auth-signin-email').textContent = email;
      goToAuthStep('signin');
      document.getElementById('auth-signin-password').value = '';
      document.getElementById('auth-signin-password').focus();
    } else {
      document.getElementById('auth-signup-email').textContent = email;
      goToAuthStep('signup');
      document.getElementById('auth-signup-nama').value = '';
      document.getElementById('auth-signup-password').value = '';
      document.getElementById('auth-signup-nama').focus();
    }
  } catch (err) {
    showAuthError(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Lanjut';
  }
}

document.getElementById('auth-back-1').addEventListener('click', () => goToAuthStep('email'));
document.getElementById('auth-back-2').addEventListener('click', () => goToAuthStep('email'));

// --- Step 2a: SIGN IN ---
document.getElementById('auth-btn-signin').addEventListener('click', handleSignIn);
document.getElementById('auth-signin-password').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleSignIn();
});

async function handleSignIn() {
  clearAuthError();
  const email = document.getElementById('auth-signin-email').textContent;
  const password = document.getElementById('auth-signin-password').value;
  if (!password) {
    showAuthError('Masukkan password');
    return;
  }
  const btn = document.getElementById('auth-btn-signin');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Masuk...';
  try {
    const user = await Api.post('login', { email, password });
    currentUser = user;
    setStoredSession(user);
    initApp();
  } catch (err) {
    showAuthError(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Masuk';
  }
}

// --- Step 2b: SIGN UP ---
document.getElementById('auth-btn-signup').addEventListener('click', handleSignUp);
document.getElementById('auth-signup-password').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleSignUp();
});

async function handleSignUp() {
  clearAuthError();
  const email = document.getElementById('auth-signup-email').textContent;
  const nama = document.getElementById('auth-signup-nama').value.trim();
  const password = document.getElementById('auth-signup-password').value;
  if (!nama) {
    showAuthError('Masukkan nama kamu');
    return;
  }
  if (password.length < 4) {
    showAuthError('Password minimal 4 karakter');
    return;
  }
  const btn = document.getElementById('auth-btn-signup');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Mendaftarkan...';
  try {
    const user = await Api.post('signup', { email, nama, password });
    currentUser = user;
    setStoredSession(user);
    initApp();
  } catch (err) {
    showAuthError(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Daftar & Masuk';
  }
}

// --- Logout ---
document.getElementById('btn-logout').addEventListener('click', () => {
  clearStoredSession();
  currentUser = null;
  location.reload();
});

// --- Cek sesi yang masih aktif (tab belum ditutup) saat halaman pertama dibuka ---
(function restoreSessionOrShowLogin() {
  const saved = getStoredSession();
  if (saved) {
    currentUser = saved;
    initApp();
  } else {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('auth-email').focus();
  }
})();
