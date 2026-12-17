/**
 * Jalsa Radio 2026 programme, as broadcast on the web stream (Studio 1,
 * English), with the main Jalsa Salana programme nested under each live
 * event. All times are Nigeria time (WAT, UTC+1, no daylight saving).
 *
 * Sources: docs/Jalsa_Radio_program_2026_Final.pdf and
 * docs/72nd-jalsa-salana-nigeria-2026-programme.pdf.
 * An item without `end` runs until the next item starts.
 */

export type Kind = "live" | "studio" | "prayer" | "break" | "test";

export type Credit = { role: string; names: string[] };

type SegmentInput = {
  start: string; // "HH:MM", 24-hour WAT
  end?: string;
  title: string;
  arabic?: string; // Arabic title, shown right-to-left
  topic?: string;
  credits?: Credit[];
};

type ItemInput = SegmentInput & {
  kind: Kind;
  note?: string;
  segments?: SegmentInput[];
  /** Shown without a time; never "on air" by the clock. */
  untimed?: boolean;
  /** At the Jalsa Gah alongside the radio programme: listed, but the clock
   *  never puts it on air (the studio can). */
  parallel?: boolean;
};

type DayInput = {
  date: string; // YYYY-MM-DD
  weekday: string;
  label: string;
  items: ItemInput[];
};

export const EVENT_NAME = "72nd Jalsa Salana Nigeria";
export const EVENT_THEME =
  "Observing Justice and Human Rights: The Foundation for True Global Peace";
export const TIME_ZONE = "Africa/Lagos";
export const TZ_LABEL = "WAT (GMT+1)";
export const FM_FREQUENCIES = [
  { language: "English", mhz: "102.5" },
  { language: "Yoruba", mhz: "104.5" },
  { language: "Hausa", mhz: "94.5" },
  { language: "Etsako", mhz: "92.5" },
];

const AMIR = "Alhaji Alatoye Folorunso Azeez Sahib, Amir, Ahmadiyya Muslim Jama'at Nigeria";
const ANNOUNCEMENTS = "Announcements, Adverts, Jingles & Poems";

const DAYS: DayInput[] = [
  {
    date: "2026-12-17",
    weekday: "Thursday",
    label: "Jalsa Eve",
    items: [
      {
        start: "08:00",
        end: "23:00",
        kind: "test",
        title: "Test broadcasts",
        note: "Jalsa Radio goes on air to test the broadcast ahead of Jalsa Salana. Tune in to check that it plays well on your device.",
      },
    ],
  },
  {
    date: "2026-12-18",
    weekday: "Friday",
    label: "Day 1",
    items: [
      { start: "04:00", end: "04:13", kind: "studio", title: "National Anthem and Studio Jingles" },
      {
        start: "04:30",
        end: "06:15",
        kind: "live",
        title: "Tahajjud, Fajr and Morning Dars",
        segments: [
          {
            start: "04:30",
            end: "05:25",
            title: "Salatul Tahajjud",
            credits: [{ role: "Imam", names: ["Hafiz AbdutTawwab Bello Sahib, Ilaro"] }],
          },
          {
            start: "05:30",
            end: "05:45",
            title: "Adhan for Salatul Fajr",
            credits: [{ role: "Mu'adhin", names: ["Mustapha Ibrahim Aya Sahib, Jamia Ahmadiyya Nigeria"] }],
          },
          { start: "05:45", end: "06:00", title: "Salatul Fajr" },
          {
            start: "06:00",
            end: "06:15",
            title: "Dars",
            topic: "Love for All, Hatred for None: Championing Universal Human Rights and Dignity",
            credits: [{ role: "Facilitator", names: ["Nabeel-Ahmad Oyekola Sahib, Muballigh Silsila, Ilaro"] }],
          },
        ],
      },
      { start: "06:15", end: "06:55", kind: "studio", title: "Nasheed, Qaseedah, Poems and Documentary" },
      {
        start: "07:00",
        end: "07:25",
        kind: "studio",
        title: "News Bulletin",
        credits: [{ role: "Presenter", names: ["Sis. Ismatullah Aderayo AbdulAwwal"] }],
      },
      { start: "07:30", end: "07:44", kind: "studio", title: ANNOUNCEMENTS },
      {
        start: "07:45",
        end: "07:59",
        kind: "studio",
        title: "Jalsa Rules and Regulations: Do's and Don'ts",
        credits: [{ role: "Coordinator", names: ["Sis. Tahirah Ogunsola"] }],
      },
      {
        start: "08:00",
        end: "08:29",
        kind: "studio",
        title: "Interview with the AMSA National President",
        credits: [
          { role: "Host", names: ["Bro. Saula Sheriffdeen"] },
          { role: "Guest", names: ["Al-Hafidh Abdul Qudus Yusuf"] },
        ],
      },
      {
        start: "08:30",
        end: "08:59",
        kind: "studio",
        title: "Interaction with Members at the Jalsa Ground",
        credits: [
          {
            role: "Hosts",
            names: ["Sis. Tahirah Ogunsola", "Sis. Ismatullah Aderayo AbdulAwwal", "Sis. Naseeroh AbdulKareem"],
          },
        ],
      },
      {
        start: "09:00",
        end: "09:59",
        kind: "studio",
        title: "Qur'an Recitation",
        topic: "Surah Al-Kahf and Surah Al-Jumu'ah",
      },
      {
        start: "10:00",
        end: "10:29",
        kind: "studio",
        title: "Jalsa Rules and Regulations: Interaction with a JPC Member",
        credits: [{ role: "Host", names: ["Bro. Sodiq Eniola"] }],
      },
      {
        start: "10:30",
        end: "10:59",
        kind: "studio",
        title: "Jama'at Literature Review: Conditions of Bai'at",
        credits: [{ role: "Presenter", names: ["Bro. Habeeb Jimoh"] }],
      },
      {
        start: "11:00",
        end: "12:15",
        kind: "studio",
        title: "Interactive Studio Programme",
        topic:
          "Love for All, Hatred for None: Championing Universal Human Rights and Dignity · My Best Jalsa Experience · Essence and Benefits of Jalsa · Members on the road to Jalsa (phone-in)",
        credits: [
          {
            role: "Discussants",
            names: [
              "Bro. Abdussalam Rofeeq",
              "Bro. Ibrahim Sulaiman",
              "Sis. Zainab Kadiri-Lawal",
              "Sis. Ayaturahman Timehin",
            ],
          },
        ],
      },
      {
        start: "12:30",
        end: "15:00",
        kind: "live",
        title: "Jumu'ah Service",
        segments: [
          {
            start: "12:30",
            end: "13:00",
            title: "Preparation for Salatul Jumu'ah and First Adhan",
            credits: [{ role: "Mu'adhin", names: ["Hafiz Rufai Saleem Ahmad Sahib, Jamia Ahmadiyya Nigeria"] }],
          },
          {
            start: "13:00",
            end: "13:05",
            title: "Second Adhan",
            credits: [{ role: "Mu'adhin", names: ["Hafiz Rufai Saleem Ahmad Sahib, Jamia Ahmadiyya Nigeria"] }],
          },
          { start: "13:05", end: "13:50", title: "Jumu'ah Service and Asr Prayer" },
          { start: "14:00", end: "15:00", title: "Live Friday Sermon by Huzur (aba)" },
        ],
      },
      {
        start: "15:00",
        end: "15:28",
        kind: "studio",
        title: "Interview with the National Tarbiyya Secretary",
        credits: [
          { role: "Host", names: ["Bro. AbdulHakeem Mustapha"] },
          { role: "Guest", names: ["Alhaji Shittu, National Tarbiyya Secretary"] },
        ],
      },
      {
        start: "15:30",
        end: "15:55",
        kind: "studio",
        title: "Interactive Studio Session",
        topic: "The Battle for Our Attention: Technology, Self-Control and the Importance of Worship",
        credits: [
          {
            role: "Discussants",
            names: ["Bro. Faruq Kelani", "Bro. Sodiq Eniola", "Bro. Ibrahim Sulaiman", "Sis. Baseerah Akinreti"],
          },
        ],
      },
      {
        start: "17:00",
        end: "20:00",
        kind: "live",
        title: "First Session",
        segments: [
          { start: "17:00", end: "17:10", title: "Hoisting of the Liwa-i-Ahmadiyya and Nigerian Flags, with Silent Prayers" },
          { start: "17:10", end: "17:20", title: "Introduction of Guests", credits: [{ role: "By", names: ["Officer Jalsa Gah"] }] },
          {
            start: "17:20",
            end: "17:30",
            title: "Recitation from the Holy Qur'an with Translation",
            credits: [{ role: "Reciter", names: ["Hafiz Sharafadeen Adeleke Sahib, Awoyaya, Lagos Island"] }],
          },
          {
            start: "17:30",
            end: "17:40",
            title: "Arabic Qaseedah with Translation",
            credits: [{ role: "By", names: ["Hafiz AbdurRoqeeb Alaka Sahib, Ilaro"] }],
          },
          {
            start: "17:40",
            end: "18:20",
            title: "Lecture One: Message from Hazrat Khalifatul Masih V (aba) / Inaugural Address",
            credits: [{ role: "Speaker", names: [AMIR] }],
          },
          { start: "18:20", end: "18:35", title: "Yoruba Translation" },
          { start: "18:35", end: "18:50", title: "Hausa Translation" },
          { start: "18:50", end: "19:00", title: "Announcements", credits: [{ role: "By", names: ["Officer Jalsa Gah"] }] },
          {
            start: "19:00",
            end: "19:10",
            title: "Adhan for Maghrib and Isha Prayers",
            credits: [{ role: "Mu'adhin", names: ["Hafiz Makinde Hussain Sahib, Jamia Ahmadiyya Nigeria"] }],
          },
          { start: "19:10", end: "19:30", title: "Maghrib and Isha Prayers" },
          { start: "19:30", end: "20:00", title: "Dinner" },
        ],
      },
      {
        start: "20:05",
        end: "20:25",
        kind: "studio",
        title: "Studio Interview with the Sadr, Majlis Ansarullah",
        credits: [{ role: "Host", names: ["Bro. Mustapha Adeitan"] }],
      },
      {
        start: "20:30",
        end: "20:50",
        kind: "studio",
        title: "Studio Interview with the Sadr, Lajna Imaillah",
        credits: [{ role: "Host", names: ["Sis. Zainab Kadiri-Lawal"] }],
      },
      { start: "20:50", kind: "break", title: "Lights out", untimed: true },
    ],
  },
  {
    date: "2026-12-19",
    weekday: "Saturday",
    label: "Day 2",
    items: [
      { start: "04:00", end: "04:15", kind: "studio", title: "Qur'an Recitation" },
      {
        start: "04:30",
        end: "05:29",
        kind: "prayer",
        title: "Salatul Tahajjud",
        credits: [{ role: "Imam", names: ["Hafiz Faruq Ademoye Sahib, Ilorin Circuit"] }],
      },
      {
        start: "05:30",
        end: "05:34",
        kind: "prayer",
        title: "Adhan for Salatul Fajr",
        credits: [{ role: "Mu'adhin", names: ["Hafiz Hasbiyallah Gbadegeshin Sahib, Jamia Ahmadiyya Nigeria"] }],
      },
      { start: "05:35", end: "05:44", kind: "studio", title: "Qur'an Recitations" },
      { start: "05:45", end: "05:54", kind: "prayer", title: "Salatul Fajr" },
      {
        start: "05:55",
        end: "06:10",
        kind: "live",
        title: "Dars",
        topic:
          "Characteristics of a True Believer: Address of Hazrat Khalifatul Masih V (aba) to the Ijtema, Lajna Imaillah UK 2026",
        credits: [{ role: "Facilitator", names: ["Jubril Akintunde Sahib, Muallim Silsila, Nasarawa"] }],
      },
      { start: "06:10", end: "06:35", kind: "studio", title: "Huzur's Sermon" },
      { start: "06:35", end: "06:59", kind: "studio", title: "National Anthem and Studio Jingles" },
      {
        start: "07:00",
        end: "07:05",
        kind: "studio",
        title: "Welcome to a New Day on Jalsa Radio",
        credits: [{ role: "Presenter", names: ["Bro. Hassan Olalekan Badmus"] }],
      },
      { start: "07:05", end: "07:15", kind: "studio", title: "News Bulletin" },
      { start: "07:20", end: "07:25", kind: "studio", title: ANNOUNCEMENTS },
      {
        start: "07:30",
        end: "08:15",
        kind: "studio",
        title: "Studio Discussion",
        topic: "Breaking Financial Barriers: Navigating Wealth Creation as a Woman",
        credits: [
          { role: "Host", names: ["Sis. Damilola Taopheequat Aiyepola-Olohunseye"] },
          { role: "Guest", names: ["Mrs. Rukayat Odusanya"] },
        ],
      },
      {
        start: "08:20",
        end: "09:00",
        kind: "studio",
        title: "Studio Discussion",
        topic: "Beyond the Smile: Addressing the Silent Mental Health Struggles of Women",
        credits: [
          { role: "Host", names: ["Sis. Tahirah Ogunsola"] },
          { role: "Guest", names: ["Sis. Nimat Ariyo"] },
        ],
      },
      {
        start: "09:05",
        end: "09:30",
        kind: "studio",
        title: "Interview with the Vice Chancellor, Minaret University",
        credits: [
          { role: "Host", names: ["Bro. Ibrahim Sulaiman"] },
          { role: "Guest", names: ["Prof. AbdurRahman Abdullah, Vice Chancellor, Minaret University, Ikirun"] },
        ],
      },
      {
        start: "09:30",
        end: "09:59",
        kind: "studio",
        title: "Studio Discussion",
        topic: "Parenting in the Digital Age: Who Is Raising Our Children, Parents or Technology?",
        credits: [
          { role: "Hosts", names: ["Bro. Ibrahim Sulaiman", "Sis. Tahirah Ogunsola"] },
          { role: "Guests", names: ["Bro. Roqib Akinyemi", "Sis. Ruqayyah Lawal Adiamoh"] },
        ],
      },
      {
        start: "10:00",
        end: "14:15",
        kind: "live",
        title: "Second Session: Special Session with Dignitaries",
        segments: [
          { start: "10:00", end: "10:20", title: "Introduction and Recognition of Guests", credits: [{ role: "By", names: ["Officer Jalsa Gah"] }] },
          {
            start: "10:20",
            end: "10:30",
            title: "Recitation from the Holy Qur'an with English Translation",
            credits: [{ role: "Reciter", names: ["Ahmad Abdullah Sahib, Muallim Silsila, Ilaro"] }],
          },
          {
            start: "10:40",
            end: "10:50",
            title: "Arabic Poem",
            credits: [{ role: "By", names: ["Muhammad AlFayyad Timehin Sahib, Muballigh Silsila, Warri"] }],
          },
          {
            start: "10:50",
            end: "11:20",
            title: "Lecture Two",
            topic: "Observing Justice and Human Rights: The Foundation for True Global Peace",
            credits: [
              {
                role: "Speaker",
                names: [
                  "Dr. Abdussalaam Kofo Alada Sahib, Naib Amir & President, Ahmadi-Muslim Lawyers' Association of Nigeria",
                ],
              },
            ],
          },
          { start: "11:20", end: "11:30", title: "Hausa Translation" },
          { start: "11:30", end: "11:35", title: "Yoruba Translation" },
          {
            start: "11:35",
            end: "11:45",
            title: "Urdu Poem with Translation",
            credits: [{ role: "By", names: ["Fareed Ibrahim AbdulWarith Sahib, Muallim Silsila, Benin City"] }],
          },
          {
            start: "11:45",
            end: "12:25",
            title: "Lecture Three",
            arabic: "ذلك فضل الله يؤتيه من يشاء",
            topic: "Annual Progress Report of the Ahmadiyya Muslim Jama'at Nigeria",
            credits: [{ role: "Speaker", names: [AMIR] }],
          },
          {
            start: "12:25",
            end: "13:25",
            title: "AMJN Academic Merit Awards",
            credits: [{ role: "Coordinator", names: ["Engr. Tajudeen Oladoja Sahib, National Ta'leem Secretary"] }],
          },
          { start: "13:25", end: "14:05", title: "Short Speeches by Guests" },
          { start: "14:05", end: "14:15", title: "Closing of Session and Silent Prayer" },
        ],
      },
      {
        start: "14:20",
        end: "14:45",
        kind: "studio",
        title: "Studio Discussion on Lecture Three",
        topic: "Annual Progress Report of the Ahmadiyya Muslim Jama'at Nigeria",
        credits: [
          { role: "Host", names: ["Bro. Ibrahim Sulaiman"] },
          { role: "Discussants", names: ["Maulvi Nabeel Ahmad Oyekola", "Missionary Sadiq Malomo"] },
        ],
      },
      {
        start: "14:50",
        end: "15:10",
        kind: "studio",
        title: "Poems",
        credits: [{ role: "By", names: ["Hafiz Fawad Owoade", "Abd Qudus Sulaiman"] }],
      },
      {
        start: "15:15",
        end: "15:50",
        kind: "studio",
        title: "Studio Discussion",
        topic: "Raising the Standard: Cultivating a Culture of Academic Excellence in the Jama'at",
        credits: [
          { role: "Hosts", names: ["Sis. Baseerah Akinreti-Raji", "Bro. Ibrahim Sulaiman"] },
          { role: "Guests", names: ["Dr. Moteehat Olu-Lawal", "Bro. Tajudeen Oladoja"] },
        ],
      },
      {
        start: "16:00",
        end: "16:20",
        kind: "prayer",
        title: "Adhan, Zuhr and Asr Prayers",
        credits: [{ role: "Mu'adhin", names: ["Hafiz Abdullah Mustapha Sahib, Jamia Ahmadiyya Nigeria"] }],
      },
      { start: "16:25", end: "16:40", kind: "studio", title: ANNOUNCEMENTS },
      { start: "16:45", end: "16:50", kind: "studio", title: "Preparation for the Third Session (Qaseedah)" },
      {
        start: "16:50",
        end: "18:10",
        kind: "live",
        title: "Third Session",
        segments: [
          {
            start: "16:50",
            end: "17:00",
            title: "Recitation from the Holy Qur'an with Translation",
            credits: [{ role: "Reciter", names: ["Hafiz Habeebullah Akewugberu Sahib, Kano"] }],
          },
          {
            start: "17:00",
            end: "17:10",
            title: "Arabic Qaseedah with Translation",
            credits: [{ role: "By", names: ["A group of Jamia Ahmadiyya Nigeria students"] }],
          },
          {
            start: "17:10",
            end: "17:40",
            title: "Lecture Four",
            arabic: "توكل على الله",
            topic: "A Pious Legacy of the Holy Prophet (sa) and the Promised Messiah (as)",
            credits: [{ role: "Speaker", names: ["Mukarram Adnan Tahir Sahib, Missionary In-charge"] }],
          },
          { start: "17:40", end: "17:50", title: "Hausa Translation" },
          { start: "17:50", end: "18:00", title: "Yoruba Translation" },
          { start: "18:00", end: "18:10", title: "Announcements and Silent Prayers" },
        ],
      },
      {
        start: "18:10",
        end: "18:40",
        kind: "studio",
        title: "Interview with the MASQ Chairman",
        credits: [
          { role: "Host", names: ["Bro. Ibrahim Sulaiman"] },
          { role: "Guest", names: ["Mualim Teslim Sulaiman"] },
        ],
      },
      {
        start: "18:45",
        end: "19:05",
        kind: "studio",
        title: "Announcements and Preparation for Maghrib and Isha",
        segments: [
          {
            start: "19:00",
            end: "19:05",
            title: "Adhan for Maghrib and Isha Prayers",
            credits: [{ role: "Mu'adhin", names: ["Mustapha Ibrahim Aya Sahib, Jamia Ahmadiyya Nigeria"] }],
          },
        ],
      },
      { start: "19:10", end: "19:30", kind: "prayer", title: "Maghrib and Isha Prayers" },
      {
        start: "19:35",
        end: "20:00",
        kind: "studio",
        title: "Studio Discussion",
        topic: "Who Am I Beyond the Roles I Play? Rediscovering Your Identity as a Woman",
        credits: [
          { role: "Host", names: ["Sis. Ismatullah AbdulAwwal"] },
          { role: "Guest", names: ["Sis. Damilola Taopheequat Aiyepola-Olohunseye"] },
        ],
      },
      {
        start: "20:00",
        end: "21:00",
        kind: "live",
        parallel: true,
        title: "Question and Answer Session",
        credits: [
          { role: "Chairman", names: ["Prof. AbdulMajeed Hassan Bello Sahib, President, Qadhaa Board"] },
          {
            role: "Panel",
            names: [
              "Abdur Rasheed Adegbola Sanni Sahib, Muballigh Silsila, Agege",
              "Misbahudeen Akintola Sahib, Muallim Silsila, Akwanga",
              "AbdulHakeem Adetona Awwal Sahib, Muallim Silsila, Ojokoro",
              "Sodiq Kehinde Abdul Raheem Sahib, Muballigh Silsila, Port Harcourt",
              "Zeeshan Sahib, Muballigh Silsila, Ilaro",
            ],
          },
        ],
      },
      {
        start: "20:05",
        end: "20:25",
        kind: "studio",
        title: "Interview with the Sadr, Majlis Khuddamul Ahmadiyya",
        credits: [{ role: "Hosts", names: ["Bro. AbdulHakeem Mustapha", "Bro. Hassan Badmus"] }],
      },
      {
        start: "20:30",
        end: "21:00",
        kind: "studio",
        title: "Amir Sahib's Live Interview",
        credits: [
          { role: "Guest", names: [AMIR] },
          { role: "Hosts", names: ["Bro. Abdussalam Rofeeq", "Bro. Ibrahim Sulaiman"] },
        ],
      },
    ],
  },
  {
    date: "2026-12-20",
    weekday: "Sunday",
    label: "Day 3",
    items: [
      { start: "04:15", end: "04:30", kind: "studio", title: "Qur'an Recitations" },
      {
        start: "04:30",
        end: "05:29",
        kind: "prayer",
        title: "Salatul Tahajjud",
        credits: [{ role: "Imam", names: ["Maulvi Hafiz Abdun Nasiir Abdul Hameed Sahib, Muballigh Silsila, Auchi"] }],
      },
      {
        start: "05:30",
        end: "05:35",
        kind: "prayer",
        title: "Adhan for Salatul Fajr",
        credits: [{ role: "Mu'adhin", names: ["Hafiz Rufai Saleem Ahmad Sahib, Jamia Ahmadiyya Nigeria"] }],
      },
      { start: "05:45", end: "05:59", kind: "prayer", title: "Salatul Fajr" },
      {
        start: "06:00",
        end: "07:40",
        kind: "live",
        title: "Closing Session",
        segments: [
          {
            start: "06:00",
            end: "06:10",
            title: "Recitation from the Holy Qur'an with Translation",
            credits: [{ role: "Reciter", names: ["Hafiz Emanubillah Uthman Sahib, Lagos Island"] }],
          },
          {
            start: "06:10",
            end: "06:20",
            title: "Arabic Qaseedah with Translation",
            credits: [{ role: "By", names: ["Hafiz AbdurRofeeq Alaka Sahib, Sadr Majlis Khuddamul Ahmadiyya Nigeria"] }],
          },
          {
            start: "06:20",
            end: "06:50",
            title: "Lecture Five",
            arabic: "إن الله يأمركم أن تؤدوا الأمانات إلى أهلها",
            topic: "Key to National Growth and Development",
            credits: [{ role: "Speaker", names: ["Prof. AbdurRahman Abdullah Sahib, Vice Chancellor, Minaret University, Ikirun"] }],
          },
          { start: "06:50", end: "07:00", title: "Yoruba Translation" },
          { start: "07:00", end: "07:10", title: "Hausa Translation" },
          { start: "07:10", end: "07:40", title: "Closing Address and Closing Prayers", credits: [{ role: "Speaker", names: [AMIR] }] },
        ],
      },
      { start: "07:40", end: "07:59", kind: "studio", title: ANNOUNCEMENTS },
      {
        start: "08:00",
        end: "08:29",
        kind: "studio",
        title: "Road Safety Tips",
        credits: [{ role: "Presenter", names: ["Sis. Ayaturahman Timehin"] }],
      },
      { start: "08:30", end: "09:00", kind: "studio", title: "Studio Sign-out" },
    ],
  },
];

// ---------------------------------------------------------------------------
// Resolved timeline (absolute times, stable ids for the studio override)

export type Segment = Omit<SegmentInput, "start" | "end"> & {
  id: string;
  startMs: number;
  endMs: number;
};

export type ProgrammeItem = Omit<ItemInput, "start" | "end" | "segments"> & {
  id: string;
  date: string;
  startMs: number;
  endMs: number;
  segments: Segment[];
};

export type ProgrammeDay = Omit<DayInput, "items"> & { items: ProgrammeItem[] };

const at = (date: string, hhmm: string) => Date.parse(`${date}T${hhmm}:00+01:00`);

export const PROGRAMME: ProgrammeDay[] = DAYS.map((day) => ({
  ...day,
  items: day.items.map((item, i) => {
    const startMs = at(day.date, item.start);
    const next = day.items[i + 1];
    const endMs = item.untimed
      ? startMs
      : item.end
        ? at(day.date, item.end)
        : next
          ? at(day.date, next.start)
          : startMs + 15 * 60_000;
    const id = `${day.date}T${item.start}`;
    return {
      ...item,
      id,
      date: day.date,
      startMs,
      endMs,
      segments: (item.segments ?? []).map((seg, j, segs) => {
        const segStart = at(day.date, seg.start);
        const segEnd = seg.end
          ? at(day.date, seg.end)
          : segs[j + 1]
            ? at(day.date, segs[j + 1].start)
            : endMs;
        return { ...seg, id: `${id}/${seg.start}`, startMs: segStart, endMs: segEnd };
      }),
    };
  }),
}));

/** Every item, including ones alongside the radio programme. */
export const ALL_ITEMS: ProgrammeItem[] = PROGRAMME.flatMap((d) => d.items);
/** The radio's own running order: what the clock can put on air. */
export const TIMELINE: ProgrammeItem[] = ALL_ITEMS.filter((it) => !it.parallel);
export const EVENT_START_MS = TIMELINE[0].startMs;
export const EVENT_END_MS = TIMELINE[TIMELINE.length - 1].endMs;

/** Is `id` an item or segment in the programme? */
export function findById(id: string): { item: ProgrammeItem; segment?: Segment } | null {
  for (const item of ALL_ITEMS) {
    if (item.id === id) return { item };
    const segment = item.segments.find((s) => s.id === id);
    if (segment) return { item, segment };
  }
  return null;
}

// ---------------------------------------------------------------------------
// What's on now

/** Set from the studio page; overrides the clock. */
export type OnAirOverride = { id: string; setAt: number } | null;

/** Validates the override stored in the livestream call's custom data. */
export function parseOnAir(raw: unknown): OnAirOverride {
  if (!raw || typeof raw !== "object") return null;
  const { id, setAt } = raw as { id?: unknown; setAt?: unknown };
  return typeof id === "string" && typeof setAt === "number" && findById(id) ? { id, setAt } : null;
}

/** A studio override older than this is ignored (someone forgot to clear it). */
export const OVERRIDE_MAX_AGE_MS = 3 * 60 * 60_000;

export type NowState = {
  phase: "before" | "during" | "after";
  current: ProgrammeItem | null;
  currentSegment: Segment | null;
  next: ProgrammeItem | null;
  nextSegment: Segment | null; // next part within the current live event
  manual: boolean; // current comes from the studio, not the clock
};

export function getNowState(now: number, override: OnAirOverride): NowState {
  const phase = now < EVENT_START_MS ? "before" : now >= EVENT_END_MS ? "after" : "during";

  const forced =
    override && now - override.setAt < OVERRIDE_MAX_AGE_MS ? findById(override.id) : null;

  let current: ProgrammeItem | null;
  let currentSegment: Segment | null;
  if (forced) {
    current = forced.item;
    currentSegment =
      forced.segment ?? forced.item.segments.find((s) => s.startMs <= now && now < s.endMs) ?? null;
  } else {
    current = TIMELINE.find((it) => it.startMs <= now && now < it.endMs) ?? null;
    currentSegment = current?.segments.find((s) => s.startMs <= now && now < s.endMs) ?? null;
  }

  // After a studio-set item, "next" is what the running order has after it.
  const next = current
    ? (TIMELINE.find((it) => it.id !== current.id && it.startMs > current.startMs) ?? null)
    : (TIMELINE.find((it) => it.startMs > now) ?? null);

  let nextSegment: Segment | null = null;
  if (current && currentSegment) {
    nextSegment = current.segments[current.segments.indexOf(currentSegment) + 1] ?? null;
  }

  return {
    phase: forced ? "during" : phase,
    current,
    currentSegment,
    next,
    nextSegment,
    manual: !!forced,
  };
}

/** The programme day to open by default: today in Nigeria (or, once
 *  today's broadcast is over, the next day), else the nearest day. */
export function defaultDayIndex(now: number): number {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
  const idx = PROGRAMME.findIndex((d) => d.date === today);
  if (idx >= 0) {
    const items = PROGRAMME[idx].items;
    const over = now >= Math.max(...items.map((it) => it.endMs));
    return over && idx + 1 < PROGRAMME.length ? idx + 1 : idx;
  }
  return now < EVENT_START_MS ? 0 : PROGRAMME.length - 1;
}

// ---------------------------------------------------------------------------
// Formatting

const watFormat = new Intl.DateTimeFormat("en-NG", {
  timeZone: TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export const formatWAT = (ms: number) => watFormat.format(ms).replace(/\s/g, " ").toUpperCase();

/** The listener's own time, or null when they're on Nigeria time. */
export function formatLocal(ms: number): string | null {
  try {
    const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const off = (tz: string) =>
      new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
        .formatToParts(ms)
        .find((p) => p.type === "timeZoneName")?.value;
    if (!localTz || off(localTz) === off(TIME_ZONE)) return null;
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(ms);
  } catch {
    return null; // older browsers (e.g. iOS < 15.4) lack "shortOffset"
  }
}

export function formatDuration(ms: number): string {
  const mins = Math.max(1, Math.round(ms / 60_000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    const rest = mins % 60;
    return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
  }
  const days = Math.floor(hours / 24);
  const restH = hours % 24;
  const d = days === 1 ? "1 day" : `${days} days`;
  return restH ? `${d} ${restH} hr` : d;
}
