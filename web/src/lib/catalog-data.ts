// Faculty → department lists for the Fakultas / Jurusan dropdowns.
// Source: unitercih.com university pages (YÖK Atlas program data, 2026), read 7 Dec 2026:
//   https://unitercih.com/universities/bursa-uludag#programlar  (173 programs)
//   https://unitercih.com/universities/bursa-teknik              (34 programs)
//   https://unitercih.com/universities/mudanya                   (78 programs)
// Program variants such as "(KKTC Uyruklu)", "(İngilizce)" or "(M.T.O.K.)" are folded into one department.
// YÖK Atlas covers undergraduate and associate programs only, so graduate institutes (Enstitü) and the
// Turkish language centre (TÖMER) are added by hand without a department list: members type their own.
// Every dropdown also offers "Lainnya" with free text, so a missing program never blocks anyone.
import type { InstitutionUnits } from "./catalog";

export const UNITS: InstitutionUnits[] = [
  {
    institution: "Bursa Uludağ Üniversitesi",
    aliases: ["Uludağ Üniversitesi", "Uludag University", "Bursa Uludag University"],
    units: [
      { name: "Diş Hekimliği Fakültesi", departments: ["Diş Hekimliği"] },
      { name: "Eğitim Fakültesi", aliases: ["Eğtim", "Pendidikan", "Faculty of Education"], departments: ["Almanca Öğretmenliği", "Bilgisayar ve Öğretim Teknolojileri Öğretmenliği", "Fen Bilgisi Öğretmenliği", "Fransızca Öğretmenliği", "İlköğretim Matematik Öğretmenliği", "İngilizce Öğretmenliği", "Okul Öncesi Öğretmenliği", "Özel Eğitim Öğretmenliği", "Rehberlik ve Psikolojik Danışmanlık", "Sınıf Öğretmenliği", "Sosyal Bilgiler Öğretmenliği", "Türkçe Öğretmenliği"] },
      { name: "Fen-Edebiyat Fakültesi", departments: ["Arkeoloji", "Biyoloji", "Coğrafya", "Felsefe", "Fizik", "Kimya", "Matematik", "Moleküler Biyoloji ve Genetik", "Psikoloji", "Sanat Tarihi", "Sosyoloji", "Tarih", "Türk Dili ve Edebiyatı"] },
      { name: "Hukuk Fakültesi", aliases: ["Hukum", "Faculty of Law"], departments: ["Hukuk"] },
      { name: "İktisadi ve İdari Bilimler Fakültesi", aliases: ["İİBF", "IBF", "İktisadi ve İdari", "İktisadi ve İdari Bilimleri", "İktisad ve İdari Bilimleri", "İksadi ve İdari Bilimler", "İktisat ve İdare Bilimler", "İktisat ve İdari Bilimler", "İktisat ve İdari Bilimleri", "Ekonomi dan Ilmu Administrasi", "Economy and Administrative Science", "Economics and Administrative Sciences", "Ekonomik"], departments: ["Çalışma Ekonomisi ve Endüstri İlişkileri", "Ekonometri", "İktisat", "İşletme", "Maliye", "Siyaset Bilimi ve Kamu Yönetimi", "Uluslararası İlişkiler"] },
      { name: "İlahiyat Fakültesi", aliases: ["Illahiyat", "Theology"], departments: ["İlahiyat"] },
      { name: "İnegöl İşletme Fakültesi", aliases: ["İnegöl İşletme"], departments: ["İşletme", "Uluslararası Ticaret ve İşletmecilik", "Yönetim Bilişim Sistemleri"] },
      { name: "Mimarlık Fakültesi", aliases: ["Arsitektur", "Architecture"], departments: ["Mimarlık"] },
      { name: "Mühendislik Fakültesi", aliases: ["Teknik", "Fakultas Teknik", "Engineering"], departments: ["Bilgisayar Mühendisliği", "Çevre Mühendisliği", "Elektrik-Elektronik Mühendisliği", "Endüstri Mühendisliği", "İnşaat Mühendisliği", "Makine Mühendisliği", "Otomotiv Mühendisliği", "Tekstil Mühendisliği"] },
      { name: "Sağlık Bilimleri Fakültesi", departments: ["Beslenme ve Diyetetik", "Fizyoterapi ve Rehabilitasyon", "Hemşirelik"] },
      { name: "Tıp Fakültesi", aliases: ["Kedokteran", "Medicine", "Faculty of Medicine"], departments: ["Tıp"] },
      { name: "Veteriner Fakültesi", aliases: ["Kedokteran Hewan"], departments: ["Veteriner"] },
      { name: "Ziraat Fakültesi", aliases: ["Pertanian", "Agriculture"], departments: ["Bahçe Bitkileri", "Bitki Koruma", "Biyosistem Mühendisliği", "Gıda Mühendisliği", "Peyzaj Mimarlığı", "Tarım Ekonomisi", "Tarla Bitkileri", "Toprak Bilimi ve Bitki Besleme", "Zootekni"] },
      { name: "Büyükorhan Meslek Yüksekokulu", departments: ["Avcılık ve Yaban Hayatı", "Çocuk Gelişimi", "Ormancılık ve Orman Ürünleri"] },
      { name: "Gemlik Asım Kocabıyık Meslek Yüksekokulu", departments: ["Bahçe Tarımı", "Bilgisayar Programcılığı", "Deniz ve Liman İşletmeciliği", "Dış Ticaret", "Gıda Teknolojisi", "Harita ve Kadastro", "Hibrid ve Elektrikli Taşıtlar Teknolojisi", "Makine"] },
      { name: "Harmancık Meslek Yüksekokulu", departments: ["Aşçılık", "Mobilya ve Dekorasyon", "Muhasebe ve Vergi Uygulamaları", "Turizm ve Otel İşletmeciliği"] },
      { name: "İnegöl Meslek Yüksekokulu", departments: ["Çocuk Gelişimi", "Dış Ticaret", "Elektrik Enerjisi Üretim, İletim ve Dağıtımı", "İlk ve Acil Yardım", "İnşaat Teknolojisi", "İşletme Yönetimi", "Makine Resim ve Konstrüksiyonu", "Mobilya ve Dekorasyon", "Muhasebe ve Vergi Uygulamaları", "Pazarlama", "Tekstil Teknolojisi"] },
      { name: "İznik Meslek Yüksekokulu", departments: ["Çini Sanatı ve Tasarımı", "Gıda Teknolojisi", "Harita ve Kadastro", "Mimari Restorasyon", "Seramik ve Cam Tasarımı", "Turist Rehberliği"] },
      { name: "Karacabey Meslek Yüksekokulu", departments: ["Bilgisayar Programcılığı", "Gıda Teknolojisi", "Hayvancılık Teknolojileri ve İşletmeciliği", "İşletme Yönetimi", "Laborant ve Veteriner Sağlık", "Muhasebe ve Vergi Uygulamaları", "Organik Tarım", "Süt ve Ürünleri Teknolojisi"] },
      { name: "Keles Meslek Yüksekokulu", departments: ["Bankacılık ve Sigortacılık", "Bilgisayar Programcılığı", "Gıda Teknolojisi", "İşletme Yönetimi"] },
      { name: "Mennan Pasinli Atçılık Meslek Yüksekokulu", departments: ["Atçılık ve Antrenörlüğü"] },
      { name: "Mustafakemalpaşa Meslek Yüksekokulu", aliases: ["Mustafakemalpaşa"], departments: ["Gıda Teknolojisi", "İşletme Yönetimi", "Muhasebe ve Vergi Uygulamaları", "Organik Tarım", "Pazarlama", "Tohumculuk Teknolojisi"] },
      { name: "Orhaneli Meslek Yüksekokulu", departments: ["Büro Yönetimi ve Yönetici Asistanlığı", "Çağrı Merkezi Hizmetleri", "Giyim Üretim Teknolojisi", "Muhasebe ve Vergi Uygulamaları"] },
      { name: "Orhangazi Yeniköy Asil Çelik Meslek Yüksekokulu", departments: ["Bilgisayar Programcılığı", "Elektronik Teknolojisi", "Makine", "Otomotiv Teknolojisi", "Peyzaj ve Süs Bitkileri Yetiştiriciliği"] },
      { name: "Sağlık Hizmetleri Meslek Yüksekokulu", departments: ["Anestezi", "İlk ve Acil Yardım", "Tıbbi Dokümantasyon ve Sekreterlik", "Tıbbi Görüntüleme Teknikleri", "Tıbbi Laboratuvar Teknikleri"] },
      { name: "Sosyal Bilimler Meslek Yüksekokulu", aliases: ["Sosial Bilimler Meslek Yüksek Okulu"], departments: ["Bankacılık ve Sigortacılık", "Büro Yönetimi ve Yönetici Asistanlığı", "Dış Ticaret", "Emlak Yönetimi", "İşletme Yönetimi", "Lojistik", "Muhasebe ve Vergi Uygulamaları", "Özel Güvenlik ve Koruma", "Pazarlama", "Turizm ve Otel İşletmeciliği"] },
      { name: "Teknik Bilimler Meslek Yüksekokulu", aliases: ["Teknik Bilimler", "Teknik Bilimler Yüksekokulu"], departments: ["Bilgisayar Programcılığı", "Doğalgaz ve Tesisatı Teknolojisi", "Elektrik", "Elektronik Teknolojisi", "Endüstriyel Kalıpçılık", "Et ve Ürünleri Teknolojisi", "Gıda Teknolojisi", "Grafik Tasarımı", "Hibrid ve Elektrikli Taşıtlar Teknolojisi", "İklimlendirme ve Soğutma Teknolojisi", "Makine", "Moda Tasarımı", "Otomotiv Teknolojisi", "Peyzaj ve Süs Bitkileri Yetiştiriciliği", "Robotik ve Yapay Zeka", "Süt ve Ürünleri Teknolojisi", "Tarım Makineleri", "Tekstil Teknolojisi"] },
      { name: "Yenişehir İbrahim Orhan Meslek Yüksekokulu", departments: ["Bitki Koruma", "Çocuk Gelişimi", "Dış Ticaret", "Gıda Teknolojisi", "İklimlendirme ve Soğutma Teknolojisi", "Laborant ve Veteriner Sağlık", "Muhasebe ve Vergi Uygulamaları", "Otomotiv Gövde ve Yüzey İşlem Teknolojileri", "Sivil Hava Ulaştırma İşletmeciliği"] },
      // Added by hand (not in YÖK Atlas): graduate institutes and the language centre.
      { name: "Fen Bilimleri Enstitüsü", departments: [] },
      { name: "Sağlık Bilimleri Enstitüsü", departments: [] },
      { name: "Sosyal Bilimler Enstitüsü", aliases: ["Sosyal Bilimler Enstitu"], departments: [] },
      { name: "TÖMER (Türkçe Hazırlık)", departments: ["Türkçe Hazırlık"] },
    ],
  },
  {
    institution: "Bursa Teknik Üniversitesi",
    aliases: ["BTÜ", "Bursa Technical University"],
    units: [
      { name: "Denizcilik Fakültesi", aliases: ["Maritime"], departments: ["Denizcilik İşletmeleri Yönetimi", "Gemi İnşaatı ve Gemi Makineleri Mühendisliği"] },
      { name: "İnsan ve Toplum Bilimleri Fakültesi", aliases: ["İTBF", "İnsan Bilimleri", "İnsan Toplum Bilimleri", "İnsan ve Toplum Bil", "İnsan ve Toplum Bil Fak", "İnsan ve Toplum Bilimi", "Humanities and Social Sciences", "Humanities and Social Science", "Humaniora dan Ilmu Sosial", "İİBF", "IBF", "İktisadi ve İdari Bilimler"], departments: ["İngilizce Mütercim ve Tercümanlık", "İşletme", "Psikoloji", "Sosyoloji", "Uluslararası İlişkiler", "Uluslararası Ticaret ve Lojistik"] },
      { name: "Mimarlık ve Tasarım Fakültesi", aliases: ["Mimarlık", "Architecture & Design", "Architecture and Design"], departments: ["Mimarlık", "Peyzaj Mimarlığı", "Şehir ve Bölge Planlama"] },
      { name: "Mühendislik ve Doğa Bilimleri Fakültesi", aliases: ["MDBF", "Mühendislik", "Mühendis", "Teknik", "Engineering and Natural Sciences", "Fakultas Teknik dan Ilmu Pengetahuan", "Mühendislik ve Doğa Bilimleri Bölümü", "Bilgisayar Mühendisliği"], departments: ["Bilgisayar Mühendisliği", "Biyomühendislik", "Çevre Mühendisliği", "Elektrik-Elektronik Mühendisliği", "Endüstri Mühendisliği", "Fizik", "Gıda Mühendisliği", "İnşaat Mühendisliği", "Kimya", "Kimya Mühendisliği", "Makine Mühendisliği", "Matematik", "Mekatronik Mühendisliği", "Metalurji ve Malzeme Mühendisliği", "Polimer Malzeme Mühendisliği", "Veri Bilimi ve Analitiği", "Yapay Zeka ve Makine Öğrenmesi"] },
      { name: "Orman Fakültesi", aliases: ["Kehutanan", "Forestry", "Orman Endüstri Mühendisliği", "Orman Endüstrisi Mühendisliği"], departments: ["Orman Endüstrisi Mühendisliği", "Orman Mühendisliği"] },
      // Added by hand (not in YÖK Atlas).
      { name: "Lisansüstü Eğitim Enstitüsü", aliases: ["Lisansüstü Eğitim Enstitüsü - Mimarlık ve Tasarım Fakültesi", "Sosyal Bilimler Enstitüsü", "Fen Bilimleri Enstitüsü"], departments: [] },
      { name: "TÖMER (Türkçe Hazırlık)", departments: ["Türkçe Hazırlık"] },
    ],
  },
  {
    institution: "Mudanya Üniversitesi",
    aliases: ["Mudanya University"],
    units: [
      { name: "Meslek Yüksekokulu", departments: ["Ağız ve Diş Sağlığı", "Anestezi", "Aşçılık", "Bilgisayar Programcılığı", "Dış Ticaret", "Dijital Dönüşüm Elektroniği", "Elektronik Haberleşme Teknolojisi", "Fizyoterapi", "Grafik Tasarımı", "İlk ve Acil Yardım", "İmalat Yürütme Sistemleri Operatörlüğü", "Otomotiv Teknolojisi", "Tele-Sağlık Teknikerliği", "Tıbbi Görüntüleme Teknikleri"] },
      { name: "Mühendislik, Mimarlık ve Tasarım Fakültesi", departments: ["Bilgisayar Mühendisliği", "Biyoteknoloji ve Genetik", "Elektrik-Elektronik Mühendisliği", "Endüstri Mühendisliği", "Endüstriyel Tasarım", "Malzeme Bilimi ve Teknolojileri"] },
      { name: "Sağlık Bilimleri Fakültesi", departments: ["Beslenme ve Diyetetik", "Çocuk Gelişimi", "Dil ve Konuşma Terapisi", "Ebelik", "Fizyoterapi ve Rehabilitasyon", "Hemşirelik"] },
      { name: "Sanat ve Sosyal Bilimler Fakültesi", departments: ["Ekonomi ve Finans", "Gastronomi ve Mutfak Sanatları", "Görsel İletişim Tasarımı", "İngiliz Dili ve Edebiyatı", "İşletme", "Lojistik Yönetimi", "Psikoloji", "Yönetim Bilişim Sistemleri"] },
    ],
  },
];

// Other names members have typed for a department (abbreviations, Indonesian/English names, old program names).
// Only used when that department is in the chosen faculty's list, so "İşletme" → "İşletme Yönetimi" applies
// only in a Meslek Yüksekokulu that has no plain "İşletme". Matching already forgives case, accents,
// punctuation and "-liği/-lik" endings, so those variants need no entry here.
export const DEPT_ALIASES: Record<string, string[]> = {
  "Uluslararası İlişkiler": ["HI", "Uİ", "Hubungan Internasional", "Hub. Internasional", "Hubungan International", "International Relations", "International Relations (English)"],
  "İşletme": ["Manajemen", "Bisnis", "Management", "Managenent", "Business Administration"],
  "İşletme Yönetimi": ["İşletme"],
  "İktisat": ["Ekonomi", "İktisad", "İkstisad", "Economics", "Ilmu Ekonomi"],
  "Siyaset Bilimi ve Kamu Yönetimi": ["SBKY", "Siyaset", "Siyaset Bilim", "Siyaset ve Kamu Yönetimi", "Siyaset Bilim ve Kamu Yönetim", "Ilmu Politik"],
  "Çalışma Ekonomisi ve Endüstri İlişkileri": ["ÇEKO", "Çalışma Ekonomisi", "Çalışma Ekonomi ve Endüstri İlişkileri", "Çalışma Ekonomisi Endüstri İlişkileri"],
  "Ekonometri": ["Ekonometrik", "Ekonometrika", "Econometrics"],
  "Rehberlik ve Psikolojik Danışmanlık": ["PDR", "Bimbingan Konseling"],
  "Bilgisayar ve Öğretim Teknolojileri Öğretmenliği": ["BÖTE", "Bilgisayar Öğretmenliği", "Bilgisayar ve Öğretim Teknolojileri Eğitimi"],
  "İngilizce Öğretmenliği": ["İngilizce Eğitim", "Pendidikan Bahasa Inggris"],
  "İlköğretim Matematik Öğretmenliği": ["Pendidikan Matematika", "Matematik Öğretmenliği"],
  "Psikoloji": ["Psikologi", "Psokologi", "Psikolog", "Psychology"],
  "Kimya": ["Kimia", "Chemistry"],
  "Biyoloji": ["Biologi", "Biology"],
  "Coğrafya": ["Geografi", "Geography"],
  "Sosyoloji": ["Sosioloji", "Sosiologi", "Sociology"],
  "Matematik": ["Matematika", "Mathematics"],
  "Tarih": ["Sejarah", "History"],
  "Bilgisayar Mühendisliği": ["Comp. Eng.", "Computer Engineering", "Teknik Informatika", "Teknik Komputer"],
  "Makine Mühendisliği": ["Teknik Mesin", "Mechanical Engineering"],
  "Çevre Mühendisliği": ["Teknik Lingkungan", "Environmental Engineering"],
  "Endüstri Mühendisliği": ["Teknik Industri", "Industrial Engineering", "Endüstriyel"],
  "Elektrik-Elektronik Mühendisliği": ["Elektrik Elektronik", "Teknik Elektro", "Electrical and Electronics Engineering"],
  "İnşaat Mühendisliği": ["Teknik Sipil", "Civil Engineering"],
  "Metalurji ve Malzeme Mühendisliği": ["Metalurgy", "Metallurgy", "Metalurji ve Mazelme Mühendisliği"],
  "Biyomühendislik": ["Bioengineering"],
  "Mekatronik Mühendisliği": ["Mechatronic Engineering", "Mechatronics Engineering"],
  "Mimarlık": ["Arsitektur", "Architecture"],
  "Hemşirelik": ["Nursing", "Keperawatan"],
  "Moda Tasarımı": ["Moda Tasarım", "Fashion Design"],
  "Veteriner": ["Veteriner Hekimlik", "Veterinerlik", "Kedokteran Hewan"],
  "Tıp": ["Kedokteran", "Medicine", "Tıp Fakültesi"],
  "Hukuk": ["Hukum", "Law"],
  "Zootekni": ["Peternakan", "Animal Science"],
  "Tarım Ekonomisi": ["Tarım Ekonomis"],
  "Biyosistem Mühendisliği": ["Teknik Biosistem"],
  "Yönetim Bilişim Sistemleri": ["Manajemen Sistem Informasi (Yönetim Bilişim Sistemleri)", "Manajemen Sistem Informasi", "Manajement Information System", "Management Information Systems", "YBS"],
  "Uluslararası Ticaret ve İşletmecilik": ["Uluslararası İşletmecilik ve Ticaret", "Uluslararası Ticaret ve İşletme"],
  "Uluslararası Ticaret ve Lojistik": ["International Trade and Logistic", "International Trade and Logistics", "Uluslalarası Ticaret ve Lojistik"],
  "Orman Endüstrisi Mühendisliği": ["Orman Endüstri Mühendisliği", "Insinyur Industri Kehutanan", "Teknik Industri Kehutanan"],
  "Peyzaj Mimarlığı": ["Arsitektur Lanskap", "Arsitektur Landscape", "Landscape Architecture"],
  "Şehir ve Bölge Planlama": ["Urban and Regional Planning", "Şehir Planlama"],
  "Gemi İnşaatı ve Gemi Makineleri Mühendisliği": ["Gemi İnşaatı ve Gemi Makineleri", "Gemi İnşaat ve Gemi Makineleri Mühendislik"],
  "Otomotiv Gövde ve Yüzey İşlem Teknolojileri": ["Yüzey İşlem Teknolojileri"],
  "İlahiyat": ["Illahiyat", "Theology"],
};
