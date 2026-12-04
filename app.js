'use strict';
    const SUBJECTS = [
      { id: 'matematika', title: 'Matematika', icon: '∑', desc: 'Aritmetika, pola bilangan, geometri, dan penalaran numerik.' },
      { id: 'bahasa-indonesia', title: 'Bahasa Indonesia', icon: 'Aa', desc: 'Tata bahasa, pemahaman bacaan, dan penggunaan kata.' },
      { id: 'bahasa-inggris', title: 'Bahasa Inggris', icon: 'Ab', desc: 'Vocabulary, grammar, dan pemahaman kalimat.' },
      { id: 'ipa', title: 'Ilmu Pengetahuan Alam (IPA)', icon: '⚗', desc: 'Biologi, fisika, kimia, dan fenomena alam.' },
      { id: 'pengetahuan-umum', title: 'Pengetahuan Umum', icon: '◎', desc: 'Geografi, sejarah, sains, dan pengetahuan sehari-hari.' },
      { id: 'wawasan-kebangsaan', title: 'Wawasan Kebangsaan', icon: '⚑', desc: 'Pancasila, konstitusi, persatuan, dan kewarganegaraan.' }
    ];
    const LETTERS = ['A', 'B', 'C', 'D'];
    const BANK_SIZE = 0;
    let currentUser = null;
    let activeView = 'home';
    let activeSubject = null;
    let activeQuiz = null;
    let selectedSubmission = null;
    let quizTimer = null;
    let lastPrivacyNoticeAt = 0;
    let dataLoaded = false;
    let submissionsCache = [];
    let customQuestionsCache = [];
    let timeSettingsCache = {};
    let locksCache = {};
    let studentUsersCache = [];

    async function loadDatabaseData(user = currentUser) {
      const [submissionsResponse, questionsResponse, timeResponse, locksResponse, usersResponse] = await Promise.all([
        fetch('/api/submissions'), fetch('/api/questions'), fetch('/api/time-settings'), fetch('/api/locks'),
        user?.role === 'admin' ? fetch('/api/admin/users') : Promise.resolve(null)
      ]);
      if (!submissionsResponse.ok || !questionsResponse.ok || !timeResponse.ok || !locksResponse.ok || (usersResponse && !usersResponse.ok)) throw new Error('Database tidak dapat dibaca.');
      submissionsCache = await submissionsResponse.json();
      customQuestionsCache = await questionsResponse.json();
      timeSettingsCache = await timeResponse.json();
      locksCache = await locksResponse.json();
      studentUsersCache = usersResponse ? await usersResponse.json() : [];
      dataLoaded = true;
    }

    function makeQuestion(prompt, correct, alternatives, explanation) {
      const answer = String(correct);
      const choices = [answer, ...alternatives.map(String).filter(value => value !== answer)];
      while (choices.length < 4) choices.push(`Pilihan ${choices.length + 1}`);
      const unique = [...new Set(choices)].slice(0, 4);
      const correctIndex = unique.indexOf(answer);
      return { prompt, choices: unique, answer: correctIndex, explanation: explanation || `Jawaban yang tepat adalah ${answer}.` };
    }
    function mathQuestion(i) {
      const n = Math.floor(i / 10) + 2;
      switch (i % 10) {
        case 0: { const answer = n * (n + 3); return makeQuestion(`Berapakah hasil dari ${n} × ${n + 3}?`, answer, [answer + n, answer - 2, n + n + 3], `${n} × ${n + 3} = ${answer}.`); }
        case 1: { const answer = (n + 4) * 2; return makeQuestion(`Sebuah barisan aritmetika dimulai dari ${n} dengan beda 2. Berapakah suku ke-${n + 4}?`, answer, [answer - 2, answer + 2, n + 4], `U_n = ${n} + (${n + 4} - 1) × 2 = ${answer}.`); }
        case 2: { const base = n * 10; const pct = 10 + (n % 4) * 5; const answer = base * pct / 100; return makeQuestion(`Berapakah ${pct}% dari ${base}?`, answer, [answer + 5, answer * 2, base - answer], `${pct}% × ${base} = ${answer}.`); }
        case 3: { const a = n + 2, b = n + 5, answer = a * b; return makeQuestion(`Sebuah persegi panjang memiliki panjang ${a} cm dan lebar ${b} cm. Berapa luasnya?`, `${answer} cm²`, [`${answer + a} cm²`, `${2 * (a + b)} cm²`, `${answer - b} cm²`], `Luas = panjang × lebar = ${a} × ${b} = ${answer} cm².`); }
        case 4: { const answer = n * n; return makeQuestion(`Akar kuadrat dari ${answer} adalah ...`, n, [n + 1, n - 1, answer / 2], `Karena ${n} × ${n} = ${answer}, akar kuadratnya adalah ${n}.`); }
        case 5: { const answer = n * 3; return makeQuestion(`Jika ${n} buku berharga Rp${(n * 3000).toLocaleString('id-ID')}, berapa harga ${n + 2} buku dengan harga satuan sama?`, `Rp${((n + 2) * 3000).toLocaleString('id-ID')}`, [`Rp${((n + 1) * 3000).toLocaleString('id-ID')}`, `Rp${(n * 6000).toLocaleString('id-ID')}`, `Rp${((n + 3) * 3000).toLocaleString('id-ID')}`], `Harga satu buku Rp3.000, sehingga ${n + 2} buku berharga Rp${((n + 2) * 3000).toLocaleString('id-ID')}.`); }
        case 6: { const answer = n + 7; return makeQuestion(`Jika x − ${n} = 7, nilai x adalah ...`, answer, [answer - 1, answer + 1, n - 7], `Tambahkan ${n} pada kedua ruas: x = 7 + ${n} = ${answer}.`); }
        case 7: { const answer = n * 4; return makeQuestion(`Sebuah sudut siku-siku dibagi menjadi dua. Salah satunya ${n * 4}°. Berapa besar sudut lainnya?`, `${90 - answer}°`, [`${90 + answer}°`, `${answer}°`, `${180 - answer}°`], `Sudut siku-siku besarnya 90°. Jadi 90° − ${answer}° = ${90 - answer}°.`); }
        case 8: { const answer = n * 5; return makeQuestion(`Perbandingan dua besaran adalah 1 : 5. Jika besaran pertama ${n}, besaran kedua adalah ...`, answer, [answer + 1, n + 5, n * 4], `${n} × 5 = ${answer}.`); }
        default: { const answer = n * (n + 1) / 2; return makeQuestion(`Jumlah ${n} bilangan asli pertama adalah ...`, answer, [answer + n, n * n, answer - 1], `Jumlahnya adalah ${n}(${n} + 1) ÷ 2 = ${answer}.`); }
      }
    }
    const ID_WORDS = [
      ['besar kepala', 'sombong'], ['buah tangan', 'oleh-oleh'], ['ringan tangan', 'suka menolong'], ['panjang tangan', 'suka mencuri'], ['kutu buku', 'gemar membaca'],
      ['air', 'kata baku dari aer'], ['risiko', 'kata baku dari resiko'], ['praktik', 'kata baku dari praktek'], ['izin', 'kata baku dari ijin'], ['nasihat', 'kata baku dari nasehat'],
      ['efektif', 'berhasil guna'], ['cermat', 'teliti'], ['lestari', 'tetap terjaga'], ['kendala', 'hambatan'], ['inovasi', 'pembaruan'],
      ['sinonim', 'persamaan makna'], ['antonim', 'lawan makna'], ['deduktif', 'penalaran dari umum ke khusus'], ['induktif', 'penalaran dari khusus ke umum'], ['gagasan utama', 'inti pembahasan paragraf']
    ];
    const EN_WORDS = [
      ['diligent', 'hard-working'], ['ancient', 'very old'], ['rapid', 'fast'], ['assist', 'help'], ['accurate', 'correct'], ['brave', 'courageous'], ['silent', 'quiet'], ['purchase', 'buy'], ['tiny', 'small'], ['begin', 'start'],
      ['protect', 'keep safe'], ['discover', 'find something new'], ['honest', 'truthful'], ['enormous', 'very large'], ['journey', 'a trip'], ['improve', 'make better'], ['choose', 'select'], ['reply', 'answer'], ['dangerous', 'unsafe'], ['polite', 'showing good manners']
    ];
    const IPA_FACTS = [
      ['organ yang memompa darah ke seluruh tubuh', 'jantung', ['paru-paru', 'hati', 'ginjal']], ['proses tumbuhan membuat makanan dengan bantuan cahaya', 'fotosintesis', ['respirasi', 'evaporasi', 'fermentasi']], ['satuan gaya dalam SI', 'newton', ['joule', 'watt', 'pascal']], ['planet terbesar di tata surya', 'Jupiter', ['Mars', 'Venus', 'Merkurius']], ['perubahan wujud cair menjadi gas', 'penguapan', ['pembekuan', 'pengembunan', 'penyubliman']],
      ['gas yang paling banyak terdapat di atmosfer bumi', 'nitrogen', ['oksigen', 'karbon dioksida', 'hidrogen']], ['bagian sel yang mengendalikan aktivitas sel', 'inti sel', ['membran sel', 'sitoplasma', 'dinding sel']], ['gaya yang menarik benda ke pusat bumi', 'gravitasi', ['gesek', 'magnet', 'pegas']], ['rumus kimia air', 'H₂O', ['CO₂', 'O₂', 'NaCl']], ['alat untuk mengukur suhu', 'termometer', ['barometer', 'anemometer', 'higrometer']],
      ['organ pernapasan utama manusia', 'paru-paru', ['jantung', 'lambung', 'pankreas']], ['hewan yang berkembang biak dengan bertelur disebut', 'ovipar', ['vivipar', 'ovovivipar', 'mamalia']], ['sumber energi utama bagi bumi', 'Matahari', ['Bulan', 'angin', 'batu bara']], ['benda yang dapat menghantarkan listrik dengan baik', 'konduktor', ['isolator', 'transistor', 'reflektor']], ['zat hijau daun yang menangkap cahaya', 'klorofil', ['hemoglobin', 'melanin', 'keratin']],
      ['tahap perubahan ulat menjadi kepompong', 'pupa', ['telur', 'larva', 'imago']], ['lapisan bumi tempat makhluk hidup tinggal', 'biosfer', ['atmosfer', 'litosfer', 'stratosfer']], ['campuran homogen antara zat terlarut dan pelarut', 'larutan', ['suspensi', 'emulsi', 'endapan']], ['satuan kuat arus listrik', 'ampere', ['volt', 'ohm', 'watt']], ['proses air meresap ke dalam tanah', 'infiltrasi', ['kondensasi', 'transpirasi', 'presipitasi']]
    ];
    const GENERAL_FACTS = [
      ['ibu kota Provinsi Jawa Barat', 'Bandung', ['Semarang', 'Surabaya', 'Serang']], ['benua tempat negara Mesir berada', 'Afrika', ['Asia', 'Eropa', 'Amerika Selatan']], ['samudra terluas di dunia', 'Samudra Pasifik', ['Samudra Hindia', 'Samudra Atlantik', 'Samudra Arktik']], ['garis khayal yang membagi bumi menjadi belahan utara dan selatan', 'khatulistiwa', ['meridian utama', 'garis balik utara', 'garis tanggal internasional']], ['planet yang dikenal sebagai Planet Merah', 'Mars', ['Venus', 'Saturnus', 'Neptunus']],
      ['alat untuk menunjukkan arah mata angin', 'kompas', ['termometer', 'barometer', 'mikroskop']], ['hewan mamalia terbesar di dunia', 'paus biru', ['gajah Afrika', 'jerapah', 'hiu paus']], ['bahasa resmi negara Brasil', 'Portugis', ['Spanyol', 'Inggris', 'Prancis']], ['negara yang terkenal dengan Menara Eiffel', 'Prancis', ['Italia', 'Jerman', 'Belgia']], ['bahan utama pembuatan kertas', 'serat kayu', ['pasir', 'bijih besi', 'minyak bumi']],
      ['organisasi kesehatan dunia dikenal dengan singkatan', 'WHO', ['WTO', 'UNESCO', 'ILO']], ['mata uang Jepang', 'yen', ['won', 'yuan', 'baht']], ['danau vulkanik terbesar di Indonesia', 'Danau Toba', ['Danau Singkarak', 'Danau Poso', 'Danau Maninjau']], ['bentuk pemerintahan Indonesia', 'republik', ['monarki absolut', 'federasi kerajaan', 'teokrasi']], ['alat musik tradisional dari Jawa Barat', 'angklung', ['sasando', 'tifa', 'kolintang']],
      ['lapisan udara yang menyelimuti bumi', 'atmosfer', ['hidrosfer', 'litosfer', 'biosfer']], ['candi Buddha terbesar di Indonesia', 'Borobudur', ['Prambanan', 'Muara Takus', 'Mendut']], ['sungai terpanjang di dunia menurut sumber geografi yang umum digunakan', 'Sungai Nil', ['Sungai Amazon', 'Sungai Yangtze', 'Sungai Mississippi']], ['bahan bakar fosil yang berbentuk cair', 'minyak bumi', ['batu bara', 'gas alam', 'uranium']], ['bintang terdekat dengan bumi', 'Matahari', ['Sirius', 'Proxima Centauri', 'Vega']]
    ];
    const CIVIC_FACTS = [
      ['dasar negara Indonesia', 'Pancasila', ['UUD 1945', 'Bhinneka Tunggal Ika', 'Proklamasi']], ['konstitusi tertulis Indonesia', 'UUD Negara Republik Indonesia Tahun 1945', ['Piagam Jakarta', 'Dekret Presiden', 'Ketetapan MPR']], ['semboyan negara Indonesia', 'Bhinneka Tunggal Ika', ['Tut Wuri Handayani', 'Jalesveva Jayamahe', 'Ing Ngarsa Sung Tuladha']], ['bentuk negara Indonesia menurut UUD 1945', 'negara kesatuan', ['negara serikat', 'konfederasi', 'monarki']], ['lembaga yang memegang kekuasaan membentuk undang-undang bersama Presiden', 'DPR', ['BPK', 'MA', 'KY']],
      ['sila yang memuat prinsip persatuan Indonesia', 'sila ketiga', ['sila pertama', 'sila kedua', 'sila kelima']], ['hak warga negara untuk memperoleh pendidikan dijamin dalam UUD 1945 pasal', '31', ['27', '28', '30']], ['lembaga pemeriksa pengelolaan dan tanggung jawab keuangan negara', 'BPK', ['DPR', 'DPD', 'KPU']], ['tanggal Proklamasi Kemerdekaan Indonesia', '17 Agustus 1945', ['20 Mei 1908', '1 Juni 1945', '10 November 1945']], ['sikap menghargai perbedaan suku, agama, dan budaya disebut', 'toleransi', ['diskriminasi', 'dominasi', 'segregasi']],
      ['sila pertama Pancasila berbunyi', 'Ketuhanan Yang Maha Esa', ['Kemanusiaan yang adil dan beradab', 'Persatuan Indonesia', 'Keadilan sosial bagi seluruh rakyat Indonesia']], ['bendera negara Indonesia berwarna', 'merah dan putih', ['merah dan biru', 'putih dan hijau', 'kuning dan merah']], ['lagu kebangsaan Indonesia', 'Indonesia Raya', ['Bagimu Negeri', 'Garuda Pancasila', 'Tanah Airku']], ['lembaga yang berwenang mengadili perkara pada tingkat kasasi', 'Mahkamah Agung', ['Mahkamah Konstitusi', 'Komisi Yudisial', 'BPK']], ['pemerintahan daerah provinsi dipimpin oleh', 'gubernur', ['bupati', 'wali kota', 'camat']],
      ['musyawarah untuk mencapai mufakat mencerminkan sila ke', 'empat', ['satu', 'dua', 'lima']], ['lambang negara Indonesia', 'Garuda Pancasila', ['Burung Cenderawasih', 'Elang Jawa', 'Rajawali Nusantara']], ['sikap mengutamakan kepentingan bangsa di atas kepentingan pribadi mencerminkan', 'nasionalisme', ['individualisme', 'primordialisme', 'eksklusivisme']], ['semboyan Bhinneka Tunggal Ika mengandung makna', 'berbeda-beda tetapi tetap satu', ['bersatu karena sama', 'berbeda untuk berpisah', 'satu budaya satu bangsa']], ['pemilihan umum di Indonesia dilaksanakan secara', 'langsung, umum, bebas, rahasia, jujur, dan adil', ['terbatas dan tertutup', 'tidak langsung dan wajib', 'terbuka tanpa asas']]
    ];
    function textQuestion(i, facts, label) {
      const [term, answer, wrong] = facts[i % facts.length];
      const frame = Math.floor(i / facts.length) % 5;
      const prompts = [
        `Manakah jawaban yang tepat terkait ${term}?`,
        `Pilih jawaban yang paling sesuai: ${term} adalah ...`,
        `Dalam materi ${label}, apa jawaban untuk pertanyaan: ${term}?`,
        `Pernyataan atau istilah yang benar untuk "${term}" ialah ...`,
        `Uji pemahaman ${label}: ${term} merujuk pada ...`
      ];
      const explanations = [`${term} merujuk pada ${answer}.`, `Jawaban yang tepat adalah ${answer}.`];
      return makeQuestion(prompts[frame], answer, wrong, explanations[frame % explanations.length]);
    }
    function indonesianQuestion(i) {
      const [term, answer] = ID_WORDS[i % ID_WORDS.length];
      const frame = Math.floor(i / ID_WORDS.length) % 5;
      const options = frame % 2 === 0
        ? [answer, 'lawan kata dari istilah tersebut', 'kata yang tidak baku', 'makna harfiah setiap kata']
        : [answer, 'makna yang berlawanan', 'kata tidak baku', 'makna yang tidak berkaitan'];
      let prompt;
      if (frame === 0 && term.includes(' ')) prompt = `Makna ungkapan "${term}" adalah ...`;
      else if (frame === 1 && term.includes('kata baku')) prompt = `Bentuk baku yang tepat untuk istilah "${term.replace('kata baku dari ', '')}" ialah ...`;
      else if (frame === 2) prompt = `Apa yang dimaksud dengan "${term}" dalam kaidah atau pemahaman bahasa?`;
      else if (frame === 3) prompt = `Pilih penjelasan yang tepat untuk istilah "${term}".`;
      else prompt = `Dalam pembelajaran Bahasa Indonesia, "${term}" berarti ...`;
      return makeQuestion(prompt, answer, options.slice(1), `Istilah "${term}" berarti ${answer}.`);
    }
    function englishQuestion(i) {
      const [term, answer] = EN_WORDS[i % EN_WORDS.length];
      const frame = Math.floor(i / EN_WORDS.length) % 5;
      const distractors = EN_WORDS.filter(entry => entry[1] !== answer).map(entry => entry[1]).slice(0, 3);
      const prompts = [
        `What is the closest meaning of "${term}"?`,
        `Choose the best definition for the word "${term}".`,
        `In English, "${term}" is closest in meaning to ...`,
        `Which phrase can replace "${term}" without changing its meaning?`,
        `Select the correct meaning of "${term}".`
      ];
      return makeQuestion(prompts[frame], answer, distractors, `"${term}" means "${answer}".`);
    }
    function getQuestion(subjectId, index) {
      if (subjectId === 'matematika') return mathQuestion(index);
      if (subjectId === 'bahasa-indonesia') return indonesianQuestion(index);
      if (subjectId === 'bahasa-inggris') return englishQuestion(index);
      if (subjectId === 'ipa') return textQuestion(index, IPA_FACTS, 'IPA');
      if (subjectId === 'pengetahuan-umum') return textQuestion(index, GENERAL_FACTS, 'pengetahuan umum');
      return textQuestion(index, CIVIC_FACTS, 'wawasan kebangsaan');
    }
    function getSubmissions() {
      return submissionsCache;
    }
    function getCustomQuestions() {
      return customQuestionsCache;
    }
    function saveCustomQuestions(questions) {
      customQuestionsCache = questions;
      return true;
    }
    function getQuestionTimeMinutes(subjectId) {
      const minutes = Number(timeSettingsCache[subjectId]);
      return Number.isFinite(minutes) && minutes >= 1 && minutes <= 480 ? minutes : null;
    }
    function saveQuestionTimeMinutes(subjectId, minutes) {
      timeSettingsCache[subjectId] = minutes;
      return true;
    }
    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
    }
    function typesetMath(root = document.getElementById('pageContent')) {
      if (!root || typeof renderMathInElement !== 'function') return;
      renderMathInElement(root, {
        delimiters: [{ left: '$', right: '$', display: false }],
        throwOnError: false,
        ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
      });
    }
    function questionBankSize(subjectId) {
      return BANK_SIZE + getCustomQuestions().filter(question => question.subjectId === subjectId).length;
    }
    function shuffled(items) {
      const result = [...items];
      for (let index = result.length - 1; index > 0; index--) {
        const swap = Math.floor(Math.random() * (index + 1));
        [result[index], result[swap]] = [result[swap], result[index]];
      }
      return result;
    }
    async function saveSubmission(submission) {
      const response = await fetch('/api/submissions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(submission)
      });
      if (!response.ok) throw new Error('Jawaban gagal disimpan ke database.');
      const result = await response.json();
      submission.attemptNumber = result.attemptNumber;
      submissionsCache.unshift(submission);
      locksCache[`${submission.username}:${submission.subjectId}`] = true;
    }
    function setBreadcrumb(label) { document.getElementById('breadcrumb').textContent = label; }
    function setStudentWatermark(visible) {
      const watermark = document.getElementById('studentWatermark');
      const show = visible && currentUser?.role === 'student';
      watermark.classList.toggle('hidden', !show);
      watermark.replaceChildren();
      if (!show) return;
      const label = `${currentUser.name} · @${currentUser.username} · Ruang Uji`;
      for (let index = 0; index < 12; index++) {
        const mark = document.createElement('span');
        mark.textContent = label;
        watermark.appendChild(mark);
      }
    }
    function renderNavigation() {
      const nav = document.getElementById('navList');
      const home = `<button class="nav-item ${activeView === 'home' ? 'active' : ''}" data-view="home"><span class="nav-icon">⌂</span>Beranda</button>`;
      const subjects = SUBJECTS.map(subject => `<button class="nav-item ${activeView === 'subject' && activeSubject?.id === subject.id ? 'active' : ''}" data-subject="${subject.id}"><span class="nav-icon">${subject.icon}</span>${subject.title}</button>`).join('');
      const admin = currentUser?.role === 'admin' ? `<div class="nav-label">Pengelolaan</div><button class="nav-item ${activeView === 'questions' ? 'active' : ''}" data-view="questions"><span class="nav-icon">＋</span>Kelola soal</button><button class="nav-item ${activeView === 'inbox' ? 'active' : ''}" data-view="inbox"><span class="nav-icon">▤</span>Jawaban masuk <span style="margin-left:auto;font-size:10px">${getSubmissions().length}</span></button><button class="nav-item ${activeView === 'accounts' ? 'active' : ''}" data-view="accounts"><span class="nav-icon">♙</span>Akun siswa</button>` : '';
      nav.innerHTML = `${home}${subjects}${admin}`;
      nav.querySelectorAll('[data-view="home"]').forEach(button => button.addEventListener('click', () => showHome()));
      nav.querySelectorAll('[data-subject]').forEach(button => button.addEventListener('click', () => openSubject(button.dataset.subject)));
      nav.querySelectorAll('[data-view="questions"]').forEach(button => button.addEventListener('click', showQuestionManager));
      nav.querySelectorAll('[data-view="inbox"]').forEach(button => button.addEventListener('click', () => showInbox()));
      nav.querySelectorAll('[data-view="accounts"]').forEach(button => button.addEventListener('click', showStudentAccounts));
    }
    function enterApp(user, username) {
      currentUser = { ...user, username };
      document.body.classList.toggle('student-mode', user.role === 'student');
      document.getElementById('appShell').classList.toggle('student-session', user.role === 'student');
      document.getElementById('loginScreen').classList.add('hidden');
      document.getElementById('appShell').classList.remove('hidden');
      document.getElementById('accountName').textContent = user.name;
      document.getElementById('accountRole').textContent = user.role === 'admin' ? 'Pengelola jawaban' : 'Peserta latihan';
      document.getElementById('accountAvatar').textContent = user.name.slice(0, 1).toUpperCase();
      document.getElementById('topbarUser').textContent = `Masuk sebagai ${user.name}`;
      showHome();
    }
    function showHome() {
      activeView = 'home'; activeSubject = null; activeQuiz = null;
      document.getElementById('appShell').classList.remove('quiz-mode');
      setStudentWatermark(false);
      setBreadcrumb('Beranda'); renderNavigation();
      const records = getSubmissions();
      const myRecords = records.filter(record => record.username === currentUser.username);
      const average = myRecords.length ? Math.round(myRecords.reduce((sum, record) => sum + record.percent, 0) / myRecords.length) : 0;
      document.getElementById('pageContent').innerHTML = `
        <div class="page-heading"><div><div class="eyebrow">${currentUser.role === 'admin' ? 'PANEL PENGELOLA' : 'RUANG BELAJAR'}</div><h1>${currentUser.role === 'admin' ? 'Ringkasan jawaban' : `Selamat datang, ${currentUser.name}`}</h1><p>${currentUser.role === 'admin' ? 'Pantau dan tinjau hasil latihan yang telah dikirim peserta.' : 'Pilih bidang latihan dan mulai dengan ritme yang nyaman.'}</div></div>
        <div class="welcome-strip"><div><h2>${currentUser.role === 'admin' ? 'Jawaban tersimpan di database PostgreSQL' : 'Konsisten berlatih, selangkah lebih siap'}</h2><p>${currentUser.role === 'admin' ? `${records.length} kiriman latihan tersimpan di server.` : 'Setiap sesi memuat seluruh soal yang ditambahkan pengelola, tetapi urutan soal dibuat acak.'}</p></div><div class="welcome-icon">${currentUser.role === 'admin' ? '▤' : '✳'}</div></div>
        <div class="stats-grid"><div class="stat"><div class="stat-label">Bidang latihan</div><div class="stat-value">06</div><div class="stat-note">Soal tersedia</div></div><div class="stat"><div class="stat-label">${currentUser.role === 'admin' ? 'Total kiriman' : 'Latihan selesai'}</div><div class="stat-value">${currentUser.role === 'admin' ? records.length : myRecords.length}</div><div class="stat-note">Tersimpan di database</div></div><div class="stat"><div class="stat-label">${currentUser.role === 'admin' ? 'Rata-rata peserta' : 'Rata-rata nilai'}</div><div class="stat-value">${currentUser.role === 'admin' ? (records.length ? Math.round(records.reduce((sum, record) => sum + record.percent, 0) / records.length) : 0) : average}%</div><div class="stat-note">Dari hasil yang tersimpan</div></div></div>
        <h2 class="section-title">Pilih bidang latihan</h2><div class="subject-grid">${SUBJECTS.map(subject => `<article class="subject-card" data-open-subject="${subject.id}" tabindex="0"><div class="subject-top"><span class="subject-emoji">${subject.icon}</span><span class="subject-count">${questionBankSize(subject.id)} soal</span></div><h3>${subject.title}</h3><p>${subject.desc}</p><div class="subject-link">Lihat materi <span aria-hidden="true">→</span></div></article>`).join('')}</div>
        <div class="notice">Soal ini adalah materi latihan orisinal</div>`;
      document.querySelectorAll('[data-open-subject]').forEach(card => {
        card.addEventListener('click', () => openSubject(card.dataset.openSubject));
        card.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') openSubject(card.dataset.openSubject); });
      });
    }
    function openSubject(id) {
      activeSubject = SUBJECTS.find(subject => subject.id === id);
      if (!activeSubject) return;
      document.getElementById('appShell').classList.remove('quiz-mode');
      setStudentWatermark(false);
      activeView = 'subject'; activeQuiz = null; setBreadcrumb(activeSubject.title); renderNavigation();
      const last = getSubmissions().filter(record => record.username === currentUser.username && record.subjectId === id).sort((a, b) => b.createdAt - a.createdAt)[0];
      const timeLimitMinutes = getQuestionTimeMinutes(id);
      const questionCount = questionBankSize(id);
      const completed = currentUser?.role === 'student' && isSubjectLocked(currentUser.username, id);
      const blocked = completed || questionCount < 1 || timeLimitMinutes === null;
      document.getElementById('pageContent').innerHTML = `
        <div class="page-heading"><div><div class="eyebrow">MATERI LATIHAN</div><h1>${activeSubject.title}</h1><p>${activeSubject.desc}</p></div></div>
        <div class="welcome-strip"><div><h2>Soal: ${questionCount} pertanyaan</h2><p>Setiap siswa menerima seluruh ${questionCount} soal dengan urutan acak. ${timeLimitMinutes === null ? 'Waktu materi belum diatur admin.' : `Waktu pengerjaan seluruh materi ${timeLimitMinutes.toLocaleString('id-ID')} menit.`}</p></div><div class="welcome-icon">${activeSubject.icon}</div></div>
        <div class="stats-grid"><div class="stat"><div class="stat-label">Jumlah soal</div><div class="stat-value">${questionCount}</div><div class="stat-note">Semua soal pengelola</div></div><div class="stat"><div class="stat-label">Waktu seluruh materi</div><div class="stat-value">${timeLimitMinutes === null ? '—' : timeLimitMinutes.toLocaleString('id-ID')}</div><div class="stat-note">${timeLimitMinutes === null ? 'Belum diatur admin' : 'Menit untuk semua soal'}</div></div><div class="stat"><div class="stat-label">Nilai terakhir</div><div class="stat-value">${last ? `${last.percent}%` : '—'}</div><div class="stat-note">${last ? new Date(last.createdAt).toLocaleDateString('id-ID') : 'Belum ada sesi'}</div></div></div>
        ${blocked ? `<div class="notice">${completed ? 'Bidang ini sudah selesai dikerjakan. Tombol latihan dikunci sampai Dzaky mereset data Anda.' : questionCount < 1 ? 'Belum ada soal yang ditambahkan pengelola untuk bidang ini.' : 'Admin perlu mengatur waktu sebelum latihan dapat dimulai.'}</div>` : `<button class="primary-btn" id="startQuiz">Mulai latihan <span aria-hidden="true">→</span></button>`}
        ${currentUser?.role === 'student' && blocked ? '' : '<div class="notice">Latihan untuk persiapan akademik; bukan naskah resmi ujian atau materi yang diterbitkan oleh Akademi Militer.</div>'}`;
      if (!blocked) document.getElementById('startQuiz').addEventListener('click', startQuiz);
    }
    function showStudentAccounts() {
      if (currentUser?.role !== 'admin') return showHome();
      document.getElementById('appShell').classList.remove('quiz-mode');
      setStudentWatermark(false);
      activeView = 'accounts'; activeSubject = null; activeQuiz = null;
      setBreadcrumb('Akun siswa'); renderNavigation();
      document.getElementById('pageContent').innerHTML = `
        <div class="page-heading"><div><div class="eyebrow">PENGELOLAAN AKUN</div><h1>Akun siswa</h1><p>Buat akun baru dan lihat daftar akun peserta.</p></div></div>
        <div class="question-manager-layout"><section class="question-form-panel"><h2>Buat akun siswa</h2><form id="studentAccountForm">
          <label class="field-label" for="studentName">Nama siswa</label><input class="field" id="studentName" name="name" required minlength="2" maxlength="80" placeholder="Nama lengkap">
          <label class="field-label" for="studentUsername">Username</label><input class="field" id="studentUsername" name="username" required minlength="3" maxlength="32" pattern="[a-zA-Z0-9_-]+" autocomplete="off" placeholder="Contoh: ruby01"><div class="field-hint">3–32 karakter: huruf, angka, garis bawah, atau tanda hubung.</div>
          <label class="field-label" for="studentPassword">Kata sandi awal</label><input class="field" id="studentPassword" name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="Minimal 8 karakter">
          <div class="login-error" id="studentAccountError" role="status"></div><button class="primary-btn" type="submit" id="createStudentAccount">Buat akun</button>
        </form></section><section class="question-list-panel"><div class="question-list-heading"><h2>Daftar akun siswa</h2><span class="subject-count">${studentUsersCache.length} akun</span></div><div class="submission-table-wrap"><table class="submission-table"><thead><tr><th>Nama</th><th>Username</th><th>Jenis akun</th><th>Aksi</th></tr></thead><tbody id="studentAccountRows"></tbody></table></div></section></div>`;
      renderStudentAccountRows();
      document.getElementById('studentAccountForm').addEventListener('submit', async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const button = document.getElementById('createStudentAccount');
        const errorTarget = document.getElementById('studentAccountError');
        button.disabled = true;
        errorTarget.textContent = '';
        try {
          const response = await fetch('/api/admin/users', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: form.elements.name.value.trim(),
              username: form.elements.username.value.trim().toLowerCase(),
              password: form.elements.password.value
            })
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Akun gagal dibuat.');
          studentUsersCache.push(result);
          form.reset();
          renderStudentAccountRows();
          document.querySelector('.question-list-heading .subject-count').textContent = `${studentUsersCache.length} akun`;
          showToast(`Akun @${result.username} berhasil dibuat.`);
        } catch (error) {
          errorTarget.textContent = error.message;
        } finally {
          button.disabled = false;
        }
      });
    }
    function renderStudentAccountRows() {
      const rows = document.getElementById('studentAccountRows');
      if (!rows) return;
      rows.innerHTML = studentUsersCache.length ? studentUsersCache.map(user => `<tr><td><strong>${escapeHtml(user.name)}</strong></td><td>@${escapeHtml(user.username)}</td><td>Peserta</td><td><button class="detail-btn" type="button" data-delete-student="${escapeHtml(user.username)}">Hapus</button></td></tr>`).join('') : '<tr><td colspan="4">Belum ada akun siswa.</td></tr>';
      rows.querySelectorAll('[data-delete-student]').forEach(button => button.addEventListener('click', async () => {
        const username = button.dataset.deleteStudent;
        if (!confirm(`Hapus akun @${username}? Semua riwayat nilai dan status materi siswa ini juga akan dihapus.`)) return;
        button.disabled = true;
        try {
          const response = await fetch(`/api/admin/users/${encodeURIComponent(username)}`, { method: 'DELETE' });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Akun gagal dihapus.');
          studentUsersCache = studentUsersCache.filter(user => user.username !== username);
          renderStudentAccountRows();
          document.querySelector('.question-list-heading .subject-count').textContent = `${studentUsersCache.length} akun`;
          showToast(`Akun @${username} dan riwayatnya berhasil dihapus.`);
        } catch (error) {
          button.disabled = false;
          showToast(error.message);
        }
      }));
    }
    function showQuestionManager() {
      if (currentUser?.role !== 'admin') return showHome();
      document.getElementById('appShell').classList.remove('quiz-mode');
      setStudentWatermark(false);
      activeView = 'questions'; activeSubject = null; activeQuiz = null;
      setBreadcrumb('Kelola soal'); renderNavigation();
      document.getElementById('pageContent').innerHTML = `
        <div class="page-heading"><div><div class="eyebrow">PENGELOLAAN SOAL</div><h1>Kelola soal</h1><p>Soal dan kunci yang ditambahkan akan tersedia di sesi peserta.</p></div></div>
        <div class="question-manager-layout"><section class="question-form-panel"><h2>Tambah soal pilihan ganda</h2><form id="questionForm">
          <label class="field-label" for="questionSubject">Mata pelajaran</label><select class="field" id="questionSubject" name="subjectId">${SUBJECTS.map(subject => `<option value="${subject.id}">${subject.title}</option>`).join('')}</select>
          <label class="field-label" for="questionTimeLimit">Waktu seluruh materi (menit)</label><input class="field" id="questionTimeLimit" name="timeLimit" type="number" min="1" max="480" step="1" placeholder="Atur waktu" required><div class="field-hint">Waktu ini berlaku untuk seluruh soal pada mata pelajaran terpilih.</div>
          <label class="field-label" for="questionPrompt">Pertanyaan</label><textarea class="field question-textarea" id="questionPrompt" name="prompt" required maxlength="1000" placeholder="Tulis pertanyaan"></textarea><div class="field-hint">Untuk rumus, apit dengan tanda $...$, contoh $x^2$ atau $\frac{1}{2}$.</div>
          <label class="field-label" for="questionImage">Gambar soal (opsional)</label><input class="field file-field" id="questionImage" name="image" type="file" accept="image/*"><div class="field-hint" id="imageHint">Gambar akan diperkecil saat disimpan.</div>
          <div class="field-label">Pilihan jawaban dan kunci</div><div class="answer-edit-list">${LETTERS.map((letter, index) => `<div class="answer-edit-row"><label class="answer-key"><input type="radio" name="correctAnswer" value="${index}" required><span>${letter}</span></label><input class="field" name="choice${index}" required maxlength="300" aria-label="Pilihan ${letter}" placeholder="Jawaban ${letter}"></div>`).join('')}</div>
          <label class="field-label" for="questionExplanation">Pembahasan (opsional)</label><textarea class="field question-textarea explanation-textarea" id="questionExplanation" name="explanation" maxlength="1000" placeholder="Pembahasan singkat untuk hasil peserta"></textarea>
          <button class="primary-btn" type="submit" id="saveQuestion">Simpan soal</button>
        </form></section><section class="question-list-panel"><div class="question-list-heading"><h2>Soal tambahan</h2><span id="customQuestionCount" class="subject-count"></span></div><div id="customQuestionList"></div></section></div>
        <div class="notice">Soal tersimpan di PostgreSQL. Admin dan peserta dapat memakai perangkat yang berbeda tanpa kehilangan data.</div>`;
      const form = document.getElementById('questionForm');
      const timeInput = form.elements.timeLimit;
      timeInput.value = getQuestionTimeMinutes(form.elements.subjectId.value) ?? '';
      form.elements.subjectId.addEventListener('change', () => {
        timeInput.value = getQuestionTimeMinutes(form.elements.subjectId.value) ?? '';
        renderQuestionList();
      });
      timeInput.addEventListener('change', async () => {
        const minutes = Number(timeInput.value);
        if (!Number.isFinite(minutes) || minutes < 1 || minutes > 480) {
          timeInput.value = getQuestionTimeMinutes(form.elements.subjectId.value) ?? '';
          showToast('Waktu materi harus antara 1 dan 480 menit.');
          return;
        }
        try {
          await saveQuestionTimeToApi(form.elements.subjectId.value, minutes);
          showToast(`Waktu disimpan: ${minutes.toLocaleString('id-ID')} menit untuk seluruh materi.`);
        } catch (error) {
          showToast(error.message);
        }
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const submitButton = document.getElementById('saveQuestion');
        submitButton.disabled = true;
        const subjectId = form.elements.subjectId.value;
        try {
          const image = await prepareQuestionImage(form.elements.image.files[0]);
          const question = {
            id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            subjectId,
            prompt: form.elements.prompt.value.trim(),
            image,
            choices: LETTERS.map((_, index) => form.elements[`choice${index}`].value.trim()),
            answer: Number(new FormData(form).get('correctAnswer')),
            explanation: form.elements.explanation.value.trim() || 'Kunci jawaban telah ditetapkan oleh pengelola.'
          };
          await saveCustomQuestionToApi(question);
          form.reset();
          form.elements.subjectId.value = subjectId;
          renderQuestionList(); renderNavigation();
          showToast('Soal tersimpan dan akan masuk ke sesi peserta.');
        } catch (error) {
          showToast(error.message || 'Gambar tidak dapat diproses. Coba berkas gambar lain.');
        } finally {
          submitButton.disabled = false;
        }
      });
      renderQuestionList();
    }
    function renderQuestionList() {
      const subjectId = document.getElementById('questionSubject')?.value;
      if (!subjectId) return;
      const questions = getCustomQuestions().filter(question => question.subjectId === subjectId);
      document.getElementById('customQuestionCount').textContent = `${questions.length} soal`;
      document.getElementById('customQuestionList').innerHTML = questions.length ? questions.map(question => `
        <article class="managed-question"><div class="managed-question-copy"><div class="question-topic">${SUBJECTS.find(subject => subject.id === question.subjectId)?.title || ''}</div><h3>${escapeHtml(question.prompt)}</h3>${question.image ? `<img class="question-image managed-image" src="${escapeHtml(question.image)}" alt="Gambar soal">` : ''}<div class="managed-options">${question.choices.map((choice, index) => `<span class="${index === question.answer ? 'correct-option' : ''}">${LETTERS[index]}. ${escapeHtml(choice)}</span>`).join('')}</div></div><button class="detail-btn delete-question" data-delete-question="${escapeHtml(question.id)}" type="button" aria-label="Hapus soal">Hapus</button></article>`).join('') : '<div class="empty-state">Belum ada soal tambahan untuk mata pelajaran ini.</div>';
      typesetMath(document.getElementById('customQuestionList'));
      document.querySelectorAll('[data-delete-question]').forEach(button => button.addEventListener('click', async () => {
        try {
          await deleteCustomQuestionFromApi(button.dataset.deleteQuestion);
          renderQuestionList(); renderNavigation(); showToast('Soal dihapus dari database.');
        } catch (error) { showToast(error.message); }
      }));
    }
    function prepareQuestionImage(file) {
      if (!file) return Promise.resolve('');
      if (!file.type.startsWith('image/')) return Promise.reject(new Error('Pilih berkas gambar yang valid.'));
      if (file.size > 5 * 1024 * 1024) return Promise.reject(new Error('Ukuran gambar maksimal 5 MB.'));
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Berkas gambar tidak dapat dibaca.'));
        reader.onload = () => {
          const image = new Image();
          image.onerror = () => reject(new Error('Berkas gambar tidak dapat dibuka.'));
          image.onload = () => {
            const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            const context = canvas.getContext('2d');
            context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
            if (dataUrl.length > 480000) reject(new Error('Gambar masih terlalu besar setelah diperkecil. Pilih gambar yang lebih sederhana.'));
            else resolve(dataUrl);
          };
          image.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });
    }
    function startQuiz() {
      if (currentUser?.role === 'student' && isSubjectLocked(currentUser.username, activeSubject.id)) {
        showToast('Bidang ini sudah dikunci. Tunggu reset dari admin Dzaky.');
        openSubject(activeSubject.id);
        return;
      }
      const customQuestions = getCustomQuestions().filter(question => question.subjectId === activeSubject.id);
      if (customQuestions.length < 1) {
        showToast(`Admin belum menambahkan soal untuk ${activeSubject.title}.`);
        return;
      }
      const timeLimitMinutes = getQuestionTimeMinutes(activeSubject.id);
      if (timeLimitMinutes === null) {
        showToast('Admin belum mengatur waktu untuk materi ini.');
        return;
      }
      const questions = shuffled(customQuestions);
      const startedAt = Date.now();
      const timeLimitSeconds = timeLimitMinutes * 60;
      activeQuiz = { questions, answers: Array(questions.length).fill(null), current: 0, startedAt, timeLimitSeconds, deadlineAt: startedAt + timeLimitSeconds * 1000, timedOut: false };
      window.clearInterval(quizTimer);
      activeView = 'quiz'; renderQuiz();
      updateQuizTimer();
      quizTimer = window.setInterval(updateQuizTimer, 1000);
    }
    function updateQuizTimer() {
      if (!activeQuiz) return;
      const remaining = Math.max(0, Math.ceil((activeQuiz.deadlineAt - Date.now()) / 1000));
      const timer = document.getElementById('quizTimer');
      if (timer) {
        timer.textContent = `Sisa waktu ${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
        timer.classList.toggle('urgent', remaining <= Math.max(10, Math.ceil(activeQuiz.timeLimitSeconds * 0.2)));
      }
      if (remaining === 0) {
        activeQuiz.timedOut = true;
        submitQuiz(true);
      }
    }
    function renderQuiz() {
      if (!activeQuiz) return;
      document.getElementById('appShell').classList.add('quiz-mode');
      setStudentWatermark(true);
      const { questions, answers, current } = activeQuiz;
      const question = questions[current];
      const subject = activeSubject;
      setBreadcrumb(subject.title); renderNavigation();
      document.getElementById('pageContent').innerHTML = `
        <div class="page-heading"><div><div class="eyebrow">LATIHAN BERLANGSUNG</div><h1>${subject.title}</h1><p>Pilih satu jawaban terbaik untuk setiap pertanyaan.</p></div></div>
        <div class="quiz-layout"><div class="quiz-main"><div class="quiz-topline"><button class="back-btn" id="quitQuiz">← Kembali ke materi</button><div class="quiz-status"><span class="quiz-count">Soal ${current + 1} dari ${questions.length}</span><span class="quiz-timer" id="quizTimer" role="timer" aria-live="off"></span></div></div><div class="progress-track"><div class="progress-fill" style="width:${((current + 1) / questions.length) * 100}%"></div></div>
        <section class="question-panel"><div class="question-topic">${subject.title} · Pertanyaan ${current + 1}</div><h2>${escapeHtml(question.prompt)}</h2>${question.image ? `<img class="question-image" src="${escapeHtml(question.image)}" alt="Gambar soal">` : ''}<div class="option-list">${question.choices.map((choice, index) => `<button class="option ${answers[current] === index ? 'selected' : ''}" data-option="${index}"><span class="option-letter">${LETTERS[index]}</span><span>${escapeHtml(choice)}</span></button>`).join('')}</div></section>
        <div class="quiz-actions"><button class="primary-btn" id="nextQuestion">${current === questions.length - 1 ? 'Selesai & kirim' : 'Soal berikutnya →'}</button></div></div>
        <aside class="quiz-aside"><h3>Progres soal</h3><div class="question-numbers">${questions.map((_, index) => `<button class="q-number ${answers[index] !== null ? 'done' : ''} ${index === current ? 'current' : ''}" type="button" data-question-index="${index}" aria-label="Soal ${index + 1}, ${answers[index] === null ? 'belum dijawab' : 'sudah dijawab'}" aria-current="${index === current ? 'step' : 'false'}" title="${answers[index] === null ? 'Belum dijawab' : 'Sudah dijawab'}">${index + 1}</button>`).join('')}</div><p class="aside-help">Pilih nomor untuk lompat ke soal. Soal yang belum dijawab tetap kosong dan dinilai nol.</p></aside></div>`;
      typesetMath();
      document.querySelectorAll('[data-option]').forEach(button => button.addEventListener('click', () => { answers[current] = Number(button.dataset.option); renderQuiz(); }));
      document.querySelectorAll('[data-question-index]').forEach(button => button.addEventListener('click', () => {
        activeQuiz.current = Number(button.dataset.questionIndex);
        renderQuiz();
      }));
      document.getElementById('nextQuestion').addEventListener('click', () => {
        if (current < questions.length - 1) {
          activeQuiz.current++;
          renderQuiz();
        }
        else submitQuiz();
      });
      document.getElementById('quitQuiz').addEventListener('click', () => { window.clearInterval(quizTimer); quizTimer = null; activeQuiz = null; openSubject(subject.id); });
      updateQuizTimer();
    }
    async function submitQuiz(timedOut = false) {
      window.clearInterval(quizTimer);
      quizTimer = null;
      const { questions, answers, startedAt } = activeQuiz;
      const correct = questions.reduce((total, question, index) => total + (question.answer === answers[index] ? 1 : 0), 0);
      const submission = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        username: currentUser.username, studentName: currentUser.name,
        subjectId: activeSubject.id, subjectTitle: activeSubject.title,
        correct, total: questions.length, percent: Math.round(correct / questions.length * 100),
        durationSeconds: Math.min(activeQuiz.timeLimitSeconds, Math.max(1, Math.round((Date.now() - startedAt) / 1000))),
        timedOut: timedOut || activeQuiz.timedOut,
        createdAt: Date.now(),
        responses: questions.map((question, index) => ({ prompt: question.prompt, image: question.image || '', choices: question.choices, selected: answers[index], answer: question.answer, explanation: question.explanation }))
      };
      try {
        await saveSubmission(submission);
      } catch (error) {
        showToast(error.message);
      }
      activeQuiz = null;
      showResult(submission);
    }
    function showResult(record) {
      document.getElementById('appShell').classList.remove('quiz-mode');
      setStudentWatermark(true);
      activeView = 'result'; setBreadcrumb('Hasil latihan'); renderNavigation();
      document.getElementById('pageContent').innerHTML = `
        <div class="page-heading"><div><div class="eyebrow">HASIL LATIHAN</div><h1>${record.subjectTitle}</h1><p>Jawaban sudah dikunci dan dinilai. Hasil tersimpan di database PostgreSQL.</p></div></div>
        <section class="result-panel"><div class="result-score"><div class="score-circle">${record.percent}%</div><div><h2>${record.correct} dari ${record.total} jawaban benar</h2><p>${record.timedOut ? 'Waktu habis. ' : ''}Waktu pengerjaan ${Math.floor(record.durationSeconds / 60)} menit ${record.durationSeconds % 60} detik</p></div></div><h2 class="section-title">Tinjau jawaban</h2><div class="review-list">${record.responses.map((response, index) => {
          const isCorrect = response.selected === response.answer;
          const selectedAnswer = response.selected === null ? 'Belum dijawab' : `${LETTERS[response.selected]}. ${response.choices[response.selected]}`;
          return `<article class="review-item ${isCorrect ? 'correct' : 'incorrect'}"><div class="review-q">${index + 1}. ${escapeHtml(response.prompt)}</div>${response.image ? `<img class="question-image review-image" src="${escapeHtml(response.image)}" alt="Gambar soal">` : ''}<div class="review-answer">Jawabanmu: ${escapeHtml(selectedAnswer)} · Kunci: ${LETTERS[response.answer]}. ${escapeHtml(response.choices[response.answer])}<br>${escapeHtml(response.explanation)}</div></article>`;
        }).join('')}</div><button class="primary-btn" id="againBtn">Latihan lagi</button> <button class="secondary-btn" id="homeBtn">Kembali ke beranda</button></section>`;
      typesetMath();
      document.getElementById('againBtn').addEventListener('click', () => openSubject(record.subjectId));
      document.getElementById('homeBtn').addEventListener('click', showHome);
    }
    function showInbox() {
      if (currentUser?.role !== 'admin') return showHome();
      document.getElementById('appShell').classList.remove('quiz-mode');
      setStudentWatermark(false);
      activeView = 'inbox'; activeSubject = null; setBreadcrumb('Jawaban masuk'); renderNavigation();
      const records = getSubmissions();
      const students = [...new Map(records.map(record => [record.username, record.studentName])).entries()];
      const resetControls = students.length ? `<section class="admin-detail"><h3>Reset data peserta</h3>${students.map(([username, name]) => {
        const studentRecords = records.filter(record => record.username === username);
        return `<div class="managed-question"><div class="managed-question-copy"><h3>${escapeHtml(name)} (@${escapeHtml(username)})</h3><div class="managed-options">${studentRecords.map(record => `<span>${escapeHtml(record.subjectTitle)}</span>`).join('')}</div></div><div><button class="secondary-btn" data-reset-all="${escapeHtml(username)}" type="button">Reset semua</button>${studentRecords.map(record => `<button class="detail-btn" data-reset-subject="${escapeHtml(username)}" data-subject-reset-id="${escapeHtml(record.subjectId)}" type="button">Reset ${escapeHtml(record.subjectTitle)}</button>`).join('')}</div></div>`;
      }).join('')}</section>` : '';
      const chartGroups = [];
      for (const record of records) {
        let group = chartGroups.find(item => item.username === record.username && item.subjectId === record.subjectId);
        if (!group) {
          group = { username: record.username, studentName: record.studentName, subjectId: record.subjectId, subjectTitle: record.subjectTitle, attempts: [] };
          chartGroups.push(group);
        }
        group.attempts.push(record);
      }
      const progressChart = chartGroups.length ? `<section class="admin-detail"><h3>Grafik peningkatan per materi</h3>${chartGroups.map(group => {
        const attempts = group.attempts.sort((a,b) => (a.attemptNumber || 1) - (b.attemptNumber || 1));
        const chartWidth = 640;
        const chartHeight = 250;
        const plot = { left: 44, right: 18, top: 18, bottom: 34 };
        const plotWidth = chartWidth - plot.left - plot.right;
        const plotHeight = chartHeight - plot.top - plot.bottom;
        const points = attempts.map((record, index) => ({
          x: attempts.length === 1 ? plot.left + plotWidth / 2 : plot.left + index * plotWidth / (attempts.length - 1),
          y: plot.top + (100 - Number(record.percent)) * plotHeight / 100,
          record,
          attempt: record.attemptNumber || index + 1
        }));
        const linePoints = points.map(point => `${point.x},${point.y}`).join(' ');
        const areaPath = `M ${points[0].x} ${plot.top + plotHeight} L ${points.map(point => `${point.x} ${point.y}`).join(' L ')} L ${points[points.length - 1].x} ${plot.top + plotHeight} Z`;
        const grid = [0, 25, 50, 75, 100].map(value => {
          const y = plot.top + (100 - value) * plotHeight / 100;
          return `<g><line class="score-chart-grid" x1="${plot.left}" y1="${y}" x2="${chartWidth - plot.right}" y2="${y}"/><text class="score-chart-axis" x="${plot.left - 10}" y="${y + 4}" text-anchor="end">${value}%</text></g>`;
        }).join('');
        const labelStep = Math.max(1, Math.ceil(points.length / 7));
        const pointMarkup = points.map((point, index) => {
          const showLabel = index % labelStep === 0 || index === points.length - 1;
          return `<g><circle class="score-chart-point" cx="${point.x}" cy="${point.y}" r="5"><title>Percobaan ${point.attempt}: ${point.record.percent}% (${point.record.correct}/${point.record.total})</title></circle>${showLabel ? `<text class="score-chart-axis score-chart-attempt" x="${point.x}" y="${chartHeight - 8}" text-anchor="middle">${point.attempt}</text>` : ''}</g>`;
        }).join('');
        const change = Number(attempts[attempts.length - 1].percent) - Number(attempts[0].percent);
        const changeLabel = change > 0 ? `Naik ${change} poin` : change < 0 ? `Turun ${Math.abs(change)} poin` : 'Belum berubah';
        const changeClass = change > 0 ? 'positive' : change < 0 ? 'negative' : 'neutral';
        const latest = attempts[attempts.length - 1];
        return `<article class="score-chart-panel"><div class="score-chart-heading"><div><h4>${escapeHtml(group.studentName)} <span>@${escapeHtml(group.username)}</span></h4><p>${escapeHtml(group.subjectTitle)} · ${attempts.length} percobaan</p></div><div class="score-chart-latest"><strong>${latest.percent}%</strong><span class="score-chart-change ${changeClass}">${changeLabel}</span></div></div><div class="score-chart-canvas"><svg viewBox="0 0 ${chartWidth} ${chartHeight}" role="img" aria-label="Grafik nilai ${escapeHtml(group.studentName)} untuk ${escapeHtml(group.subjectTitle)} berdasarkan ${attempts.length} percobaan">${grid}<path class="score-chart-area" d="${areaPath}"/><polyline class="score-chart-line" points="${linePoints}"/>${pointMarkup}</svg></div><div class="score-chart-footer"><span>Nilai benar / total</span><strong>${latest.correct} / ${latest.total} benar pada percobaan terakhir</strong></div></article>`;
      }).join('')}</section>` : '';
      document.getElementById('pageContent').innerHTML = `
        <div class="page-heading"><div><div class="eyebrow">PENGELOLAAN</div><h1>Jawaban masuk</h1><p>Hasil latihan peserta yang tersimpan di database PostgreSQL.</p></div></div>
        ${resetControls}
        ${progressChart}
        ${records.length ? `<div class="submission-table-wrap"><table class="submission-table"><thead><tr><th>Peserta</th><th>Bidang latihan</th><th>Nilai</th><th>Waktu dikirim</th><th>Durasi</th><th>Rincian</th></tr></thead><tbody>${records.map(record => `<tr><td><strong>${record.studentName}</strong><br><span style="color:var(--muted)">@${record.username}</span></td><td>${record.subjectTitle}</td><td><span class="score-tag">${record.correct}/${record.total} · ${record.percent}%</span></td><td>${new Date(record.createdAt).toLocaleString('id-ID')}</td><td>${Math.floor(record.durationSeconds / 60)}m ${record.durationSeconds % 60}d</td><td><button class="detail-btn" data-detail="${record.id}">Lihat jawaban</button></td></tr>`).join('')}</tbody></table></div><div id="submissionDetail"></div>` : `<div class="empty-state">Belum ada jawaban masuk. Kiriman peserta akan tersimpan ke PostgreSQL setelah sesi selesai.</div>`}
        <div class="notice">Reset hanya dapat dilakukan oleh tampilan admin dan mengizinkan peserta mengerjakan bidang tersebut kembali.</div>`;
      document.querySelectorAll('[data-detail]').forEach(button => button.addEventListener('click', () => showSubmissionDetail(button.dataset.detail)));
      document.querySelectorAll('[data-reset-all]').forEach(button => button.addEventListener('click', async () => {
        if (!confirm(`Reset semua hasil latihan untuk @${button.dataset.resetAll}?`)) return;
        const response = await fetch(`/api/submissions/reset/${encodeURIComponent(button.dataset.resetAll)}`, { method: 'POST' });
        if (!response.ok) { showToast('Reset gagal dilakukan.'); return; }
        await loadDatabaseData(); renderNavigation(); showInbox(); showToast('Semua hasil peserta berhasil direset.');
      }));
      document.querySelectorAll('[data-reset-subject]').forEach(button => button.addEventListener('click', async () => {
        const subjectId = button.dataset.subjectResetId;
        if (!confirm(`Reset bidang ${subjectId} untuk @${button.dataset.resetSubject}?`)) return;
        const response = await fetch(`/api/submissions/reset/${encodeURIComponent(button.dataset.resetSubject)}/${encodeURIComponent(subjectId)}`, { method: 'POST' });
        if (!response.ok) { showToast('Reset gagal dilakukan.'); return; }
        await loadDatabaseData(); renderNavigation(); showInbox(); showToast('Data bidang latihan berhasil direset.');
      }));
    }
    function showSubmissionDetail(id) {
      const record = getSubmissions().find(item => item.id === id);
      if (!record) return;
      selectedSubmission = id;
      const target = document.getElementById('submissionDetail');
      target.innerHTML = `<section class="admin-detail"><h3>${escapeHtml(record.studentName)} · ${escapeHtml(record.subjectTitle)} · ${record.percent}%</h3><div class="review-list">${record.responses.map((response, index) => {
        const selectedAnswer = response.selected === null ? 'Belum dijawab' : `${LETTERS[response.selected]}. ${response.choices[response.selected]}`;
        return `<article class="review-item ${response.selected === response.answer ? 'correct' : 'incorrect'}"><div class="review-q">${index + 1}. ${escapeHtml(response.prompt)}</div>${response.image ? `<img class="question-image review-image" src="${escapeHtml(response.image)}" alt="Gambar soal">` : ''}<div class="review-answer">Jawaban: ${escapeHtml(selectedAnswer)} · Kunci: ${LETTERS[response.answer]}. ${escapeHtml(response.choices[response.answer])}<br>${escapeHtml(response.explanation)}</div></article>`;
      }).join('')}</div></section>`;
      typesetMath(target);
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function showToast(message) {
      const root = document.getElementById('toastRoot'); root.innerHTML = `<div class="toast">${message}</div>`;
      window.setTimeout(() => { root.innerHTML = ''; }, 2500);
    }
    function blockStudentAction(event, message) {
      if (currentUser?.role !== 'student') return;
      event.preventDefault();
      const now = Date.now();
      if (now - lastPrivacyNoticeAt > 1800) {
        showToast(message);
        lastPrivacyNoticeAt = now;
      }
    }
    document.addEventListener('copy', event => blockStudentAction(event, 'Menyalin teks dinonaktifkan pada sesi peserta.'));
    document.addEventListener('cut', event => blockStudentAction(event, 'Memotong teks dinonaktifkan pada sesi peserta.'));
    document.addEventListener('contextmenu', event => blockStudentAction(event, 'Menu klik kanan dinonaktifkan pada sesi peserta.'));
    document.addEventListener('dragstart', event => { if (currentUser?.role === 'student') event.preventDefault(); });
    document.addEventListener('keydown', event => {
      if (currentUser?.role !== 'student') return;
      const key = event.key.toLowerCase();
      const modified = event.ctrlKey || event.metaKey;
      const blockedShortcut = modified && ['a', 'c', 'x', 'v', 's', 'p', 'u'].includes(key);
      const screenshotShortcut = event.key === 'PrintScreen' || (event.shiftKey && event.metaKey && ['3', '4', '5', 's'].includes(key));
      if (blockedShortcut || screenshotShortcut) {
        event.preventDefault();
        blockStudentAction(event, screenshotShortcut ? 'Tangkapan layar tidak dapat diblokir sepenuhnya oleh browser.' : 'Pintasan salin, cetak, dan simpan dinonaktifkan.');
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (currentUser?.role !== 'student') return;
      document.getElementById('appShell').classList.toggle('focus-hidden', document.hidden && activeView === 'quiz');
    });
    document.getElementById('loginForm').addEventListener('submit', async event => {
      event.preventDefault();
      const username = document.getElementById('username').value.trim().toLowerCase();
      const password = document.getElementById('password').value;
      try {
        const response = await fetch('/api/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Login gagal.');
        await loadDatabaseData(data);
        document.getElementById('loginError').textContent = '';
        enterApp(data, username);
      } catch (error) {
        document.getElementById('loginError').textContent = error.message;
      }
    });
    document.getElementById('logoutBtn').addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' }).catch(() => {});
      window.clearInterval(quizTimer); quizTimer = null;
      setStudentWatermark(false);
      document.body.classList.remove('student-mode');
      document.getElementById('appShell').classList.remove('student-session', 'focus-hidden', 'quiz-mode');
      currentUser = null; activeQuiz = null;
      document.getElementById('appShell').classList.add('hidden');
      document.getElementById('loginScreen').classList.remove('hidden');
      document.getElementById('loginForm').reset();
    });
    async function saveCustomQuestionToApi(question) {
      const response = await fetch('/api/questions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(question)
      });
      if (!response.ok) throw new Error('Soal gagal disimpan ke database.');
      customQuestionsCache.unshift(question);
    }
    async function deleteCustomQuestionFromApi(id) {
      const response = await fetch(`/api/questions/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Soal gagal dihapus dari database.');
      customQuestionsCache = customQuestionsCache.filter(question => question.id !== id);
    }
    async function saveQuestionTimeToApi(subjectId, minutes) {
      const response = await fetch(`/api/time-settings/${encodeURIComponent(subjectId)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ minutes })
      });
      if (!response.ok) throw new Error('Pengaturan waktu gagal disimpan.');
      timeSettingsCache[subjectId] = minutes;
    }
    function isSubjectLocked(username, subjectId) {
      return locksCache[`${username}:${subjectId}`] === true;
    }
