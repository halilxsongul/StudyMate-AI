/* ================================================
   StudyMate AI - Ana JavaScript Uygulama Dosyası
   Yapay zeka destekli akıllı ders asistanı
   ================================================ */

const App = {
    // ===== DURUM YÖNETİMİ =====
    state: {
        notes: [],
        summaries: [],
        quizResults: [],
        tasks: [],
        currentSection: 'dashboard',
        currentQuiz: null,
        currentQuestionIndex: 0,
        userAnswers: [],
        editingNoteId: null,
        weekOffset: 0,
        achievements: []
    },

    // Ders isimleri (Türkçe)
    subjectNames: {
        matematik: 'Matematik',
        fizik: 'Fizik',
        kimya: 'Kimya',
        biyoloji: 'Biyoloji',
        tarih: 'Tarih',
        edebiyat: 'Edebiyat',
        cografya: 'Coğrafya',
        ingilizce: 'İngilizce',
        diger: 'Diğer'
    },

    // Gün isimleri
    dayNames: ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'],
    dayNamesShort: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
    monthNames: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],

    charts: {},

    // ===== BAŞLATMA =====
    init() {
        this.loadState();
        this.setupEventListeners();
        this.renderAll();
        this.updateDashboard();
        this.initCharts();
        this.checkAchievements();
        console.log('StudyMate AI başlatıldı ✨');
    },

    // ===== YEREL DEPOLAMA =====
    loadState() {
        try {
            const saved = localStorage.getItem('studymate_state');
            if (saved) {
                const parsed = JSON.parse(saved);
                this.state = { ...this.state, ...parsed };
            }
        } catch (e) {
            console.error('Durum yüklenemedi:', e);
        }
    },

    saveState() {
        try {
            const toSave = {
                notes: this.state.notes,
                summaries: this.state.summaries,
                quizResults: this.state.quizResults,
                tasks: this.state.tasks,
                achievements: this.state.achievements
            };
            localStorage.setItem('studymate_state', JSON.stringify(toSave));
        } catch (e) {
            console.error('Durum kaydedilemedi:', e);
        }
    },

    // ===== ETKİNLİK DİNLEYİCİLER =====
    setupEventListeners() {
        // Navigasyon
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                this.navigate(section);
            });
        });

        // Mobil menü
        const mobileBtn = document.getElementById('mobileMenuBtn');
        const overlay = document.getElementById('sidebarOverlay');
        if (mobileBtn) {
            mobileBtn.addEventListener('click', () => this.toggleSidebar());
        }
        if (overlay) {
            overlay.addEventListener('click', () => this.closeSidebar());
        }

        // Modal dışı tıklama
        document.getElementById('noteModalOverlay').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) this.closeNoteModal();
        });
        document.getElementById('taskModalOverlay').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) this.closeTaskModal();
        });
        document.getElementById('noteViewOverlay').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) this.closeNoteView();
        });

        // Not filtresi
        document.getElementById('noteFilterSubject').addEventListener('change', () => {
            this.renderNotes();
        });

        // Arama
        document.getElementById('globalSearch').addEventListener('input', (e) => {
            this.handleSearch(e.target.value);
        });

        // Klavye
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeNoteModal();
                this.closeTaskModal();
                this.closeNoteView();
                this.closeSidebar();
            }
        });
    },

    // ===== NAVİGASYON =====
    navigate(section) {
        this.state.currentSection = section;

        // Aktif nav güncelle
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.section === section);
        });

        // Bölüm göster/gizle
        document.querySelectorAll('.page-section').forEach(s => {
            s.classList.remove('active');
        });
        const target = document.getElementById('section-' + section);
        if (target) target.classList.add('active');

        // Sayfa başlığı güncelle
        const titles = {
            dashboard: 'Ana Sayfa',
            notes: 'Notlarım',
            summary: 'AI Özet',
            quiz: 'Quiz',
            plan: 'Çalışma Planı',
            progress: 'İlerleme'
        };
        document.getElementById('pageTitle').textContent = titles[section] || 'StudyMate AI';

        // Bölüme özel render
        if (section === 'dashboard') this.updateDashboard();
        if (section === 'notes') this.renderNotes();
        if (section === 'summary') this.renderSummaries();
        if (section === 'quiz') this.renderQuizList();
        if (section === 'plan') this.renderPlan();
        if (section === 'progress') this.updateProgress();

        this.closeSidebar();
    },

    toggleSidebar() {
        document.getElementById('sidebar').classList.toggle('open');
        document.getElementById('sidebarOverlay').classList.toggle('show');
    },

    closeSidebar() {
        document.getElementById('sidebar').classList.remove('open');
        document.getElementById('sidebarOverlay').classList.remove('show');
    },

    // ===== TÜM RENDER =====
    renderAll() {
        this.renderNotes();
        this.renderSummaries();
        this.renderQuizList();
        this.renderPlan();
    },

    // ===== DASHBOARD =====
    updateDashboard() {
        // İstatistikler
        document.getElementById('statNotes').textContent = this.state.notes.length;
        document.getElementById('statSummaries').textContent = this.state.summaries.length;
        document.getElementById('statQuizzes').textContent = this.state.quizResults.length;

        const avgScore = this.state.quizResults.length > 0
            ? Math.round(this.state.quizResults.reduce((a, b) => a + b.score, 0) / this.state.quizResults.length)
            : 0;
        document.getElementById('statScore').textContent = avgScore + '%';

        // Son notlar
        this.renderRecentNotes();

        // Haftalık grafik güncelle
        this.updateWeeklyChart();
    },

    renderRecentNotes() {
        const container = document.getElementById('recentNotes');
        const recent = [...this.state.notes].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);

        if (recent.length === 0) {
            container.innerHTML = `
                <div class="empty-state small">
                    <span class="material-icons-outlined">note_add</span>
                    <p>Henüz not eklemediniz</p>
                </div>`;
            return;
        }

        container.innerHTML = recent.map(note => this.createNoteCardHTML(note)).join('');
    },

    // ===== NOTLAR =====
    openNoteModal(noteId = null) {
        this.state.editingNoteId = noteId;
        const modal = document.getElementById('noteModalOverlay');

        if (noteId) {
            const note = this.state.notes.find(n => n.id === noteId);
            if (note) {
                document.getElementById('noteModalTitle').textContent = 'Notu Düzenle';
                document.getElementById('noteTitle').value = note.title;
                document.getElementById('noteSubject').value = note.subject;
                document.getElementById('noteContent').value = note.content;
            }
        } else {
            document.getElementById('noteModalTitle').textContent = 'Yeni Not Ekle';
            document.getElementById('noteTitle').value = '';
            document.getElementById('noteSubject').value = 'matematik';
            document.getElementById('noteContent').value = '';
        }

        modal.classList.add('show');
        setTimeout(() => document.getElementById('noteTitle').focus(), 200);
    },

    closeNoteModal() {
        document.getElementById('noteModalOverlay').classList.remove('show');
        this.state.editingNoteId = null;
    },

    saveNote() {
        const title = document.getElementById('noteTitle').value.trim();
        const subject = document.getElementById('noteSubject').value;
        const content = document.getElementById('noteContent').value.trim();

        if (!title) {
            this.showToast('Lütfen not başlığı girin.', 'error');
            return;
        }
        if (!content) {
            this.showToast('Lütfen not içeriği girin.', 'error');
            return;
        }
        if (content.length < 20) {
            this.showToast('Not içeriği en az 20 karakter olmalıdır.', 'warning');
            return;
        }

        if (this.state.editingNoteId) {
            // Güncelleme
            const idx = this.state.notes.findIndex(n => n.id === this.state.editingNoteId);
            if (idx !== -1) {
                this.state.notes[idx].title = title;
                this.state.notes[idx].subject = subject;
                this.state.notes[idx].content = content;
                this.state.notes[idx].updatedAt = Date.now();
                this.showToast('Not güncellendi! ✅', 'success');
            }
        } else {
            // Yeni not
            const note = {
                id: 'note_' + Date.now(),
                title,
                subject,
                content,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
            this.state.notes.push(note);
            this.showToast('Not eklendi! 📝', 'success');
            this.unlockAchievement('first-note');
            if (this.state.notes.length >= 5) this.unlockAchievement('five-notes');
        }

        this.saveState();
        this.closeNoteModal();
        this.renderNotes();
        this.updateDashboard();
    },

    deleteNote(noteId) {
        if (!confirm('Bu notu silmek istediğinizden emin misiniz?')) return;

        this.state.notes = this.state.notes.filter(n => n.id !== noteId);
        // İlişkili özetleri de sil
        this.state.summaries = this.state.summaries.filter(s => s.noteId !== noteId);
        this.saveState();
        this.renderNotes();
        this.renderSummaries();
        this.updateDashboard();
        this.showToast('Not silindi.', 'info');
    },

    viewNote(noteId) {
        const note = this.state.notes.find(n => n.id === noteId);
        if (!note) return;

        document.getElementById('noteViewTitle').textContent = note.title;
        document.getElementById('noteViewMeta').innerHTML = `
            <span class="note-card-subject subject-${note.subject}">${this.subjectNames[note.subject]}</span>
            <span class="note-card-date">${this.formatDate(note.createdAt)}</span>
        `;
        document.getElementById('noteViewContent').textContent = note.content;
        document.getElementById('noteViewOverlay').classList.add('show');
    },

    closeNoteView() {
        document.getElementById('noteViewOverlay').classList.remove('show');
    },

    renderNotes() {
        const container = document.getElementById('notesGrid');
        const filter = document.getElementById('noteFilterSubject').value;
        const emptyState = document.getElementById('notesEmptyState');

        let filtered = [...this.state.notes];
        if (filter !== 'all') {
            filtered = filtered.filter(n => n.subject === filter);
        }
        filtered.sort((a, b) => b.createdAt - a.createdAt);

        if (filtered.length === 0) {
            container.innerHTML = '';
            if (emptyState) {
                container.appendChild(emptyState.cloneNode(true));
                container.lastChild.style.display = '';
            } else {
                container.innerHTML = `
                    <div class="empty-state">
                        <span class="material-icons-outlined">description</span>
                        <h3>Not bulunamadı</h3>
                        <p>Seçilen filtreye uygun not yok.</p>
                    </div>`;
            }
            return;
        }

        container.innerHTML = filtered.map(note => this.createNoteCardHTML(note)).join('');
    },

    createNoteCardHTML(note) {
        const preview = note.content.substring(0, 120) + (note.content.length > 120 ? '...' : '');
        return `
            <div class="note-card" onclick="App.viewNote('${note.id}')">
                <div class="note-card-header">
                    <span class="note-card-title">${this.escapeHtml(note.title)}</span>
                    <span class="note-card-subject subject-${note.subject}">${this.subjectNames[note.subject]}</span>
                </div>
                <p class="note-card-preview">${this.escapeHtml(preview)}</p>
                <div class="note-card-footer">
                    <span class="note-card-date">${this.formatDate(note.createdAt)}</span>
                    <div class="note-card-actions" onclick="event.stopPropagation()">
                        <button class="note-action-btn ai-btn" onclick="App.generateSummary('${note.id}')" title="AI Özet">
                            <span class="material-icons-outlined">auto_awesome</span>
                        </button>
                        <button class="note-action-btn" onclick="App.openNoteModal('${note.id}')" title="Düzenle">
                            <span class="material-icons-outlined">edit</span>
                        </button>
                        <button class="note-action-btn delete-btn" onclick="App.deleteNote('${note.id}')" title="Sil">
                            <span class="material-icons-outlined">delete</span>
                        </button>
                    </div>
                </div>
            </div>`;
    },

    // ===== AI ÖZET =====
    generateSummary(noteId) {
        const note = this.state.notes.find(n => n.id === noteId);
        if (!note) return;

        // Daha önce özet var mı?
        const existing = this.state.summaries.find(s => s.noteId === noteId);
        if (existing) {
            if (!confirm('Bu not için zaten bir özet var. Yeniden oluşturmak ister misiniz?')) return;
            this.state.summaries = this.state.summaries.filter(s => s.noteId !== noteId);
        }

        this.showToast('AI özet oluşturuluyor... ✨', 'info');

        // Simüle edilmiş AI işleme (gerçek uygulamada API çağrısı yapılır)
        setTimeout(() => {
            const summary = this.createAISummary(note);
            this.state.summaries.push(summary);
            this.saveState();
            this.renderSummaries();
            this.updateDashboard();
            this.showToast('AI özet oluşturuldu! 🎉', 'success');
            this.unlockAchievement('first-summary');

            // Quiz oluştur
            this.generateQuizFromNote(note);
        }, 1500);
    },

    createAISummary(note) {
        const content = note.content;
        const sentences = content.match(/[^.!?]+[.!?]+/g) || [content];
        
        // Anahtar cümleler (ilk ve uzun cümleler)
        const keyPoints = [];
        const usedIdxs = new Set();

        // İlk cümleyi ekle
        if (sentences.length > 0) {
            keyPoints.push(sentences[0].trim());
            usedIdxs.add(0);
        }

        // Uzun ve önemli cümleleri bul
        const scoredSentences = sentences.map((s, i) => ({
            text: s.trim(),
            index: i,
            score: s.length + (s.includes(':') ? 10 : 0) + (s.includes(',') ? 5 : 0)
        })).sort((a, b) => b.score - a.score);

        for (const s of scoredSentences) {
            if (keyPoints.length >= 4) break;
            if (!usedIdxs.has(s.index) && s.text.length > 15) {
                keyPoints.push(s.text);
                usedIdxs.add(s.index);
            }
        }

        // Anahtar kelimeler
        const words = content.toLowerCase()
            .replace(/[^\wğüşıöçĞÜŞİÖÇa-zA-Z\s]/g, '')
            .split(/\s+/)
            .filter(w => w.length > 3);

        const stopWords = new Set(['için', 'olan', 'bile', 'daha', 'gibi', 'olan', 'veya', 'kadar', 'sonra', 'ancak', 'bunun', 'aynı', 'elde', 'olarak', 'üzerinde', 'birlikte', 'tarafından', 'üzerinden', 'arasında', 'ilgili', 'bulunan', 'yapılan', 'edilmesi', 'nedeniyle', 'dolayı', 'çünkü', 'böylece', 'şekilde', 'yoluyla', 'sayesinde', 'olduğu', 'olduğunu', 'olması', 'olmak', 'olmayan', 'olmadığı', 'olmadığını', 'olan', 'değil', 'sadece', 'henüz', 'hala', 'bile']);

        const wordFreq = {};
        words.forEach(w => {
            if (!stopWords.has(w)) {
                wordFreq[w] = (wordFreq[w] || 0) + 1;
            }
        });

        const keywords = Object.entries(wordFreq)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([word]) => word);

        // Kısa özet
        const summaryText = keyPoints.length > 1
            ? keyPoints.slice(0, 2).join(' ')
            : content.substring(0, 200);

        return {
            id: 'sum_' + Date.now(),
            noteId: note.id,
            noteTitle: note.title,
            subject: note.subject,
            summaryText: summaryText.trim(),
            keyPoints: keyPoints,
            keywords: keywords,
            createdAt: Date.now()
        };
    },

    deleteSummary(summaryId) {
        if (!confirm('Bu özeti silmek istediğinizden emin misiniz?')) return;
        this.state.summaries = this.state.summaries.filter(s => s.id !== summaryId);
        this.saveState();
        this.renderSummaries();
        this.updateDashboard();
        this.showToast('Özet silindi.', 'info');
    },

    renderSummaries() {
        const container = document.getElementById('summariesList');

        if (this.state.summaries.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <span class="material-icons-outlined">auto_awesome</span>
                    <h3>Henüz özet oluşturulmadı</h3>
                    <p>Notlarınızdan AI özet oluşturmak için Notlarım bölümünden bir notun ✨ butonuna tıklayın.</p>
                    <button class="btn btn-primary" onclick="App.navigate('notes')">
                        <span class="material-icons-outlined">description</span>
                        Notlarıma Git
                    </button>
                </div>`;
            return;
        }

        container.innerHTML = [...this.state.summaries]
            .sort((a, b) => b.createdAt - a.createdAt)
            .map(summary => `
                <div class="summary-card">
                    <div class="summary-card-header">
                        <span class="summary-card-title">
                            <span class="material-icons-outlined">auto_awesome</span>
                            ${this.escapeHtml(summary.noteTitle)}
                        </span>
                        <button class="summary-card-delete" onclick="App.deleteSummary('${summary.id}')" title="Sil">
                            <span class="material-icons-outlined">delete</span>
                        </button>
                    </div>
                    <div class="summary-content">
                        <div class="summary-section">
                            <h5>📋 Özet</h5>
                            <p>${this.escapeHtml(summary.summaryText)}</p>
                        </div>
                        <div class="summary-section">
                            <h5>📌 Anahtar Noktalar</h5>
                            <ul>
                                ${summary.keyPoints.map(p => `<li>${this.escapeHtml(p)}</li>`).join('')}
                            </ul>
                        </div>
                        <div class="summary-section">
                            <h5>🏷️ Anahtar Kelimeler</h5>
                            <div class="summary-keywords">
                                ${summary.keywords.map(k => `<span class="keyword-tag">${this.escapeHtml(k)}</span>`).join('')}
                            </div>
                        </div>
                    </div>
                    <div class="summary-footer">
                        <span class="summary-source">
                            <span class="note-card-subject subject-${summary.subject}">${this.subjectNames[summary.subject]}</span>
                            ${this.formatDate(summary.createdAt)}
                        </span>
                    </div>
                </div>
            `).join('');
    },

    // ===== QUIZ =====
    generateQuizFromNote(note) {
        const content = note.content;
        const sentences = content.match(/[^.!?]+[.!?]+/g) || [];
        if (sentences.length < 2) return;

        const questions = [];
        const usedSentences = new Set();

        // Cümleleri karıştır
        const shuffled = [...sentences]
            .map((s, i) => ({ text: s.trim(), index: i }))
            .filter(s => s.text.length > 20)
            .sort(() => Math.random() - 0.5);

        for (const sentence of shuffled) {
            if (questions.length >= 5) break;
            if (usedSentences.has(sentence.index)) continue;

            const words = sentence.text.split(/\s+/).filter(w => w.length > 3);
            if (words.length < 3) continue;

            // Anahtar kelimeyi bul (orta-uzun kelime)
            const keyWord = words.sort((a, b) => b.length - a.length)[0];
            if (!keyWord || keyWord.length < 3) continue;

            // Yanlış seçenekler oluştur
            const allWords = content.split(/\s+/)
                .filter(w => w.length > 3 && w.toLowerCase() !== keyWord.toLowerCase())
                .filter((v, i, a) => a.indexOf(v) === i);

            if (allWords.length < 3) continue;

            const wrongOptions = [];
            const shuffledAll = allWords.sort(() => Math.random() - 0.5);
            for (const w of shuffledAll) {
                if (wrongOptions.length >= 3) break;
                if (w.toLowerCase() !== keyWord.toLowerCase()) {
                    wrongOptions.push(w.replace(/[.,!?;:]/g, ''));
                }
            }

            if (wrongOptions.length < 3) continue;

            // Soru oluştur
            const questionText = sentence.text.replace(
                new RegExp(keyWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
                '______'
            );

            if (questionText === sentence.text) continue; // Değişiklik olmadıysa atla

            const options = [...wrongOptions, keyWord.replace(/[.,!?;:]/g, '')].sort(() => Math.random() - 0.5);

            questions.push({
                question: `Boşluğu doldurun: "${questionText}"`,
                options: options,
                correctAnswer: options.indexOf(keyWord.replace(/[.,!?;:]/g, '')),
                type: 'fill'
            });

            usedSentences.add(sentence.index);
        }

        if (questions.length === 0) return;

        // Quiz kaydet
        const quiz = {
            id: 'quiz_' + Date.now(),
            noteId: note.id,
            noteTitle: note.title,
            subject: note.subject,
            questions: questions,
            createdAt: Date.now()
        };

        // Varolan quizi güncelle
        const existingIdx = this.state.quizzes
            ? this.state.quizzes.findIndex(q => q.noteId === note.id)
            : -1;

        if (!this.state.quizzes) this.state.quizzes = [];

        if (existingIdx !== -1) {
            this.state.quizzes[existingIdx] = quiz;
        } else {
            this.state.quizzes.push(quiz);
        }

        this.saveQuizzes();
    },

    saveQuizzes() {
        try {
            localStorage.setItem('studymate_quizzes', JSON.stringify(this.state.quizzes || []));
        } catch (e) {
            console.error('Quiz kaydedilemedi:', e);
        }
    },

    loadQuizzes() {
        try {
            const saved = localStorage.getItem('studymate_quizzes');
            this.state.quizzes = saved ? JSON.parse(saved) : [];
        } catch (e) {
            this.state.quizzes = [];
        }
    },

    renderQuizList() {
        this.loadQuizzes();
        const container = document.getElementById('quizAvailable');
        const quizzes = this.state.quizzes || [];

        if (quizzes.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <span class="material-icons-outlined">quiz</span>
                    <h3>Quiz hazır değil</h3>
                    <p>Quiz oluşturmak için önce not ekleyin ve AI özet çıkarın. Quiz otomatik olarak oluşturulacak.</p>
                    <button class="btn btn-primary" onclick="App.navigate('notes')">
                        <span class="material-icons-outlined">description</span>
                        Not Ekle
                    </button>
                </div>`;
        } else {
            container.innerHTML = quizzes.map(quiz => `
                <div class="quiz-card">
                    <div class="quiz-card-header">
                        <div class="quiz-card-icon">
                            <span class="material-icons-outlined">quiz</span>
                        </div>
                        <div class="quiz-card-info">
                            <h4>${this.escapeHtml(quiz.noteTitle)}</h4>
                            <span class="note-card-subject subject-${quiz.subject}">${this.subjectNames[quiz.subject]}</span>
                        </div>
                    </div>
                    <div class="quiz-card-meta">
                        <span class="quiz-meta-item">
                            <span class="material-icons-outlined">help_outline</span>
                            ${quiz.questions.length} soru
                        </span>
                        <span class="quiz-meta-item">
                            <span class="material-icons-outlined">schedule</span>
                            ~${quiz.questions.length * 30} sn
                        </span>
                    </div>
                    <button class="quiz-card-btn" onclick="App.startQuiz('${quiz.id}')">
                        Quize Başla →
                    </button>
                </div>
            `).join('');
        }

        // Geçmiş sonuçlar
        const resultsHeader = document.getElementById('pastResultsHeader');
        const resultsList = document.getElementById('quizResultsList');

        if (this.state.quizResults.length > 0) {
            resultsHeader.style.display = '';
            resultsList.innerHTML = [...this.state.quizResults]
                .sort((a, b) => b.completedAt - a.completedAt)
                .slice(0, 10)
                .map(result => {
                    const scoreClass = result.score >= 80 ? 'high' : result.score >= 50 ? 'medium' : 'low';
                    return `
                        <div class="quiz-result-item">
                            <div class="quiz-result-info">
                                <h5>${this.escapeHtml(result.quizTitle)}</h5>
                                <span>${this.formatDate(result.completedAt)} • ${result.correct}/${result.total} doğru</span>
                            </div>
                            <span class="quiz-result-score ${scoreClass}">${result.score}%</span>
                        </div>`;
                }).join('');
        } else {
            resultsHeader.style.display = 'none';
            resultsList.innerHTML = '';
        }
    },

    startQuiz(quizId) {
        this.loadQuizzes();
        const quiz = (this.state.quizzes || []).find(q => q.id === quizId);
        if (!quiz) {
            this.showToast('Quiz bulunamadı.', 'error');
            return;
        }

        this.state.currentQuiz = quiz;
        this.state.currentQuestionIndex = 0;
        this.state.userAnswers = new Array(quiz.questions.length).fill(-1);

        document.getElementById('quizListView').style.display = 'none';
        document.getElementById('quizResultView').style.display = 'none';
        document.getElementById('quizTakingView').style.display = 'block';
        document.getElementById('quizTitle').textContent = quiz.noteTitle;

        this.renderQuestion();
    },

    renderQuestion() {
        const quiz = this.state.currentQuiz;
        const idx = this.state.currentQuestionIndex;
        const question = quiz.questions[idx];
        const total = quiz.questions.length;

        document.getElementById('quizProgress').textContent = `Soru ${idx + 1}/${total}`;
        document.getElementById('quizProgressFill').style.width = `${((idx + 1) / total) * 100}%`;
        document.getElementById('questionNumber').textContent = `Soru ${idx + 1}`;
        document.getElementById('questionText').textContent = question.question;

        const letters = ['A', 'B', 'C', 'D', 'E'];
        document.getElementById('questionOptions').innerHTML = question.options.map((opt, i) => `
            <button class="option-btn ${this.state.userAnswers[idx] === i ? 'selected' : ''}"
                    onclick="App.selectAnswer(${i})">
                <span class="option-letter">${letters[i]}</span>
                <span>${this.escapeHtml(opt)}</span>
            </button>
        `).join('');

        // Butonları güncelle
        document.getElementById('quizPrevBtn').disabled = idx === 0;
        if (idx === total - 1) {
            document.getElementById('quizNextBtn').style.display = 'none';
            document.getElementById('quizFinishBtn').style.display = '';
        } else {
            document.getElementById('quizNextBtn').style.display = '';
            document.getElementById('quizFinishBtn').style.display = 'none';
        }
    },

    selectAnswer(optionIndex) {
        this.state.userAnswers[this.state.currentQuestionIndex] = optionIndex;
        this.renderQuestion();
    },

    nextQuestion() {
        if (this.state.currentQuestionIndex < this.state.currentQuiz.questions.length - 1) {
            this.state.currentQuestionIndex++;
            this.renderQuestion();
        }
    },

    prevQuestion() {
        if (this.state.currentQuestionIndex > 0) {
            this.state.currentQuestionIndex--;
            this.renderQuestion();
        }
    },

    finishQuiz() {
        const quiz = this.state.currentQuiz;
        let correct = 0;

        quiz.questions.forEach((q, i) => {
            if (this.state.userAnswers[i] === q.correctAnswer) correct++;
        });

        const total = quiz.questions.length;
        const score = Math.round((correct / total) * 100);

        // Sonucu kaydet
        const result = {
            id: 'res_' + Date.now(),
            quizId: quiz.id,
            quizTitle: quiz.noteTitle,
            subject: quiz.subject,
            score: score,
            correct: correct,
            total: total,
            completedAt: Date.now()
        };

        this.state.quizResults.push(result);
        this.saveState();

        // Başarım kontrolü
        this.unlockAchievement('first-quiz');
        if (score === 100) this.unlockAchievement('perfect-quiz');
        if (this.state.quizResults.length >= 10) this.unlockAchievement('ten-quizzes');

        // Sonuç görünümü
        this.showQuizResult(quiz, correct, total, score);
    },

    showQuizResult(quiz, correct, total, score) {
        document.getElementById('quizTakingView').style.display = 'none';
        document.getElementById('quizResultView').style.display = 'block';

        document.getElementById('resultScore').textContent = score + '%';
        document.getElementById('resultCorrect').textContent = correct;
        document.getElementById('resultWrong').textContent = total - correct;
        document.getElementById('resultTotal').textContent = total;

        let message = '';
        if (score === 100) message = 'Mükemmel! Tüm soruları doğru cevapladın! 🏆';
        else if (score >= 80) message = 'Harika! Konuya çok iyi hakimsin! 🌟';
        else if (score >= 60) message = 'İyi! Biraz daha çalışmayla daha da iyileşebilirsin. 💪';
        else if (score >= 40) message = 'Fena değil, ama tekrar etmen gerekiyor. 📖';
        else message = 'Bu konuyu tekrar gözden geçirmeni öneririm. 🔁';

        document.getElementById('resultMessage').textContent = message;

        // Tekrar çöz butonu
        document.getElementById('retakeQuizBtn').onclick = () => this.startQuiz(quiz.id);

        // İnceleme listesi
        const reviewList = document.getElementById('reviewList');
        reviewList.innerHTML = quiz.questions.map((q, i) => {
            const isCorrect = this.state.userAnswers[i] === q.correctAnswer;
            const userAnswer = this.state.userAnswers[i] >= 0 ? q.options[this.state.userAnswers[i]] : 'Cevaplanmadı';
            const correctAnswer = q.options[q.correctAnswer];

            return `
                <div class="review-item ${isCorrect ? 'correct-review' : 'wrong-review'}">
                    <div class="review-question">Soru ${i + 1}: ${this.escapeHtml(q.question)}</div>
                    <div class="review-answer">
                        Senin cevabın: <span class="${isCorrect ? 'correct-text' : 'wrong-text'}">${this.escapeHtml(userAnswer)}</span>
                        ${!isCorrect ? `<br>Doğru cevap: <span class="correct-text">${this.escapeHtml(correctAnswer)}</span>` : ''}
                    </div>
                </div>`;
        }).join('');
    },

    showQuizList() {
        document.getElementById('quizTakingView').style.display = 'none';
        document.getElementById('quizResultView').style.display = 'none';
        document.getElementById('quizListView').style.display = '';
        this.renderQuizList();
    },

    // ===== ÇALIŞMA PLANI =====
    getWeekDates(offset = 0) {
        const now = new Date();
        const currentDay = now.getDay();
        const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;
        const monday = new Date(now);
        monday.setDate(now.getDate() + mondayOffset + (offset * 7));
        monday.setHours(0, 0, 0, 0);

        const dates = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            dates.push(d);
        }
        return dates;
    },

    renderPlan() {
        const dates = this.getWeekDates(this.state.weekOffset);
        const grid = document.getElementById('planGrid');
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Hafta etiketi
        const startDate = dates[0];
        const endDate = dates[6];
        const label = `${startDate.getDate()} ${this.monthNames[startDate.getMonth()]} - ${endDate.getDate()} ${this.monthNames[endDate.getMonth()]}`;
        document.getElementById('weekLabel').textContent = this.state.weekOffset === 0 ? `Bu Hafta (${label})` : label;

        grid.innerHTML = dates.map((date, dayIndex) => {
            const dateStr = date.toISOString().split('T')[0];
            const isToday = date.getTime() === today.getTime();
            const dayTasks = this.state.tasks.filter(t => t.date === dateStr);

            return `
                <div class="plan-day ${isToday ? 'today' : ''}">
                    <div class="plan-day-header">
                        <div class="plan-day-name">${this.dayNamesShort[dayIndex]}</div>
                        <div class="plan-day-date">${date.getDate()}</div>
                    </div>
                    <div class="plan-tasks">
                        ${dayTasks.map(task => `
                            <div class="plan-task ${task.completed ? 'completed' : ''}" onclick="App.toggleTask('${task.id}')">
                                <button class="plan-task-check" onclick="event.stopPropagation(); App.toggleTask('${task.id}')">
                                    ${task.completed ? '✓' : ''}
                                </button>
                                <span class="plan-task-text">${this.escapeHtml(task.title)}</span>
                                <button class="plan-task-delete" onclick="event.stopPropagation(); App.deleteTask('${task.id}')" title="Sil">
                                    <span class="material-icons-outlined">close</span>
                                </button>
                            </div>
                        `).join('')}
                    </div>
                </div>`;
        }).join('');

        this.updatePlanProgress();
    },

    openTaskModal() {
        document.getElementById('taskModalOverlay').classList.add('show');
        document.getElementById('taskTitle').value = '';
        setTimeout(() => document.getElementById('taskTitle').focus(), 200);
    },

    closeTaskModal() {
        document.getElementById('taskModalOverlay').classList.remove('show');
    },

    saveTask() {
        const title = document.getElementById('taskTitle').value.trim();
        const dayIndex = parseInt(document.getElementById('taskDay').value);
        const subject = document.getElementById('taskSubject').value;
        const type = document.getElementById('taskType').value;

        if (!title) {
            this.showToast('Lütfen görev adı girin.', 'error');
            return;
        }

        const dates = this.getWeekDates(this.state.weekOffset);
        const date = dates[dayIndex].toISOString().split('T')[0];

        const task = {
            id: 'task_' + Date.now(),
            title,
            date,
            subject,
            type,
            completed: false,
            createdAt: Date.now()
        };

        this.state.tasks.push(task);
        this.saveState();
        this.closeTaskModal();
        this.renderPlan();
        this.showToast('Görev eklendi! ✅', 'success');
    },

    toggleTask(taskId) {
        const task = this.state.tasks.find(t => t.id === taskId);
        if (task) {
            task.completed = !task.completed;
            this.saveState();
            this.renderPlan();
        }
    },

    deleteTask(taskId) {
        this.state.tasks = this.state.tasks.filter(t => t.id !== taskId);
        this.saveState();
        this.renderPlan();
        this.showToast('Görev silindi.', 'info');
    },

    prevWeek() {
        this.state.weekOffset--;
        this.renderPlan();
    },

    nextWeek() {
        this.state.weekOffset++;
        this.renderPlan();
    },

    updatePlanProgress() {
        const dates = this.getWeekDates(this.state.weekOffset);
        const weekStart = dates[0].toISOString().split('T')[0];
        const weekEnd = dates[6].toISOString().split('T')[0];

        const weekTasks = this.state.tasks.filter(t => t.date >= weekStart && t.date <= weekEnd);
        const completed = weekTasks.filter(t => t.completed).length;
        const total = weekTasks.length;
        const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

        document.getElementById('planProgressFill').style.width = pct + '%';
        document.getElementById('planProgressText').textContent = total > 0
            ? `${pct}% tamamlandı (${completed}/${total} görev)`
            : 'Bu hafta henüz görev yok';
    },

    // ===== İLERLEME =====
    updateProgress() {
        // Genel istatistikler
        document.getElementById('progNotes').textContent = this.state.notes.length;
        document.getElementById('progSummaries').textContent = this.state.summaries.length;
        document.getElementById('progQuizzes').textContent = this.state.quizResults.length;
        document.getElementById('progTasks').textContent = this.state.tasks.filter(t => t.completed).length;

        // Genel skor
        const avgScore = this.state.quizResults.length > 0
            ? Math.round(this.state.quizResults.reduce((a, b) => a + b.score, 0) / this.state.quizResults.length)
            : 0;
        document.getElementById('overallScore').textContent = avgScore + '%';

        // Score ring animasyonu
        const ring = document.getElementById('scoreRing');
        const circumference = 2 * Math.PI * 52;
        const offset = circumference - (avgScore / 100) * circumference;
        ring.style.strokeDasharray = circumference;
        ring.style.strokeDashoffset = offset;
        ring.style.stroke = avgScore >= 80 ? '#10b981' : avgScore >= 50 ? '#f59e0b' : '#ef4444';

        // Grafikleri güncelle
        this.updateQuizScoreChart();
        this.updateSubjectChart();
        this.checkAchievements();
    },

    // ===== GRAFİKLER =====
    initCharts() {
        // Chart.js varsayılan ayarlar
        if (typeof Chart !== 'undefined') {
            Chart.defaults.color = '#94a3b8';
            Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.08)';
            Chart.defaults.font.family = 'Inter, sans-serif';

            this.createWeeklyChart();
            this.createQuizScoreChart();
            this.createSubjectChart();
        }
    },

    createWeeklyChart() {
        const ctx = document.getElementById('weeklyChart');
        if (!ctx) return;

        this.charts.weekly = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: this.dayNamesShort,
                datasets: [{
                    label: 'Aktivite',
                    data: [0, 0, 0, 0, 0, 0, 0],
                    backgroundColor: 'rgba(0, 212, 255, 0.3)',
                    borderColor: '#00d4ff',
                    borderWidth: 2,
                    borderRadius: 6,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                aspectRatio: 2.5,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 },
                        grid: { color: 'rgba(255, 255, 255, 0.05)' }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });
    },

    updateWeeklyChart() {
        if (!this.charts.weekly) return;

        const dates = this.getWeekDates(0);
        const data = dates.map(date => {
            const dateStr = date.toISOString().split('T')[0];
            let count = 0;
            count += this.state.notes.filter(n => new Date(n.createdAt).toISOString().split('T')[0] === dateStr).length;
            count += this.state.summaries.filter(s => new Date(s.createdAt).toISOString().split('T')[0] === dateStr).length;
            count += this.state.quizResults.filter(q => new Date(q.completedAt).toISOString().split('T')[0] === dateStr).length;
            count += this.state.tasks.filter(t => t.date === dateStr && t.completed).length;
            return count;
        });

        this.charts.weekly.data.datasets[0].data = data;
        this.charts.weekly.update('none');
    },

    createQuizScoreChart() {
        const ctx = document.getElementById('quizScoreChart');
        if (!ctx) return;

        this.charts.quizScore = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Puan',
                    data: [],
                    borderColor: '#8b5cf6',
                    backgroundColor: 'rgba(139, 92, 246, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#8b5cf6',
                    pointBorderColor: '#8b5cf6',
                    pointRadius: 4,
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                aspectRatio: 2,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        ticks: { callback: v => v + '%' },
                        grid: { color: 'rgba(255, 255, 255, 0.05)' }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });
    },

    updateQuizScoreChart() {
        if (!this.charts.quizScore) return;

        const results = [...this.state.quizResults]
            .sort((a, b) => a.completedAt - b.completedAt)
            .slice(-10);

        this.charts.quizScore.data.labels = results.map((_, i) => `Quiz ${i + 1}`);
        this.charts.quizScore.data.datasets[0].data = results.map(r => r.score);
        this.charts.quizScore.update('none');
    },

    createSubjectChart() {
        const ctx = document.getElementById('subjectChart');
        if (!ctx) return;

        this.charts.subject = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: [],
                datasets: [{
                    data: [],
                    backgroundColor: [
                        '#00d4ff', '#8b5cf6', '#10b981', '#ec4899',
                        '#f59e0b', '#ef4444', '#0ea5e9', '#a855f7', '#94a3b8'
                    ],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                aspectRatio: 1.5,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 16,
                            usePointStyle: true,
                            pointStyle: 'circle'
                        }
                    }
                }
            }
        });
    },

    updateSubjectChart() {
        if (!this.charts.subject) return;

        const counts = {};
        this.state.notes.forEach(n => {
            const name = this.subjectNames[n.subject] || n.subject;
            counts[name] = (counts[name] || 0) + 1;
        });

        this.charts.subject.data.labels = Object.keys(counts);
        this.charts.subject.data.datasets[0].data = Object.values(counts);
        this.charts.subject.update('none');
    },

    // ===== BAŞARIMLAR =====
    checkAchievements() {
        const grid = document.getElementById('achievementsGrid');
        if (!grid) return;

        const achievements = this.state.achievements || [];

        grid.querySelectorAll('.achievement-card').forEach(card => {
            const name = card.dataset.achievement;
            if (achievements.includes(name)) {
                card.classList.remove('locked');
                card.classList.add('unlocked');
            }
        });
    },

    unlockAchievement(name) {
        if (!this.state.achievements) this.state.achievements = [];
        if (this.state.achievements.includes(name)) return;

        this.state.achievements.push(name);
        this.saveState();

        const card = document.querySelector(`[data-achievement="${name}"]`);
        if (card) {
            card.classList.remove('locked');
            card.classList.add('unlocked');
        }

        const titles = {
            'first-note': 'İlk Adım',
            'five-notes': 'Koleksiyoncu',
            'first-summary': 'AI Ustası',
            'first-quiz': 'Quiz Avcısı',
            'perfect-quiz': 'Mükemmeliyetçi',
            'ten-quizzes': 'Ateş Topu'
        };

        this.showToast(`🏆 Başarım açıldı: ${titles[name] || name}`, 'success');
    },

    // ===== ARAMA =====
    handleSearch(query) {
        if (!query.trim()) {
            this.renderNotes();
            return;
        }

        const q = query.toLowerCase();
        const results = this.state.notes.filter(n =>
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            this.subjectNames[n.subject].toLowerCase().includes(q)
        );

        // Not bölümüne yönlendir ve filtrelenmiş sonuçları göster
        this.navigate('notes');
        const container = document.getElementById('notesGrid');
        if (results.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <span class="material-icons-outlined">search_off</span>
                    <h3>Sonuç bulunamadı</h3>
                    <p>"${this.escapeHtml(query)}" ile eşleşen not bulunamadı.</p>
                </div>`;
        } else {
            container.innerHTML = results.map(note => this.createNoteCardHTML(note)).join('');
        }
    },

    // ===== TOAST BİLDİRİMLER =====
    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        const icons = {
            success: 'check_circle',
            error: 'error',
            info: 'info',
            warning: 'warning'
        };

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <span class="material-icons-outlined">${icons[type]}</span>
            <span>${message}</span>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('toast-out');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    // ===== YARDIMCI FONKSİYONLAR =====
    formatDate(timestamp) {
        const date = new Date(timestamp);
        const day = date.getDate();
        const month = this.monthNames[date.getMonth()];
        const hours = String(date.getHours()).padStart(2, '0');
        const mins = String(date.getMinutes()).padStart(2, '0');
        return `${day} ${month}, ${hours}:${mins}`;
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Uygulama başlat
document.addEventListener('DOMContentLoaded', () => App.init());
