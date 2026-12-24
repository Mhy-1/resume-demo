import { normalise } from './text';

/** Headings that parsers look for, by the section they open. */
const names: Record<string, string> = {
  profile:
    'profile, summary, about, about me, professional summary, career summary, executive summary, personal statement, objective, career objective, introduction, الملخص, نبذة, نبذة عني, نبذة شخصية, نبذة مهنية, الملخص المهني, الملف الشخصي, الهدف الوظيفي, الهدف المهني, عني',
  contact:
    'contact, contact me, contact details, contact information, personal details, personal information, التواصل, للتواصل, تواصل معي, بيانات التواصل, معلومات التواصل, معلومات الاتصال, بيانات الاتصال, البيانات الشخصية, المعلومات الشخصية',
  experience:
    'experience, work experience, professional experience, relevant experience, employment, employment history, work history, career history, career, الخبرة, الخبرات, الخبرة العملية, الخبرات العملية, الخبرة المهنية, الخبرات المهنية, الخبرات الوظيفية, المسيرة المهنية, التاريخ الوظيفي',
  education:
    'education, education and training, academic background, academic qualifications, qualifications, studies, التعليم, المؤهلات, المؤهلات العلمية, المؤهل العلمي, المؤهلات الأكاديمية, التعليم والتدريب, الدراسة',
  skills:
    'skills, technical skills, key skills, core skills, core competencies, competencies, expertise, tools, tools and technologies, technologies, skills and tools, software, المهارات, مهارات, المهارات التقنية, المهارات الفنية, المهارات الشخصية, الأدوات, التقنيات, الأدوات والتقنيات, البرامج',
  projects:
    'projects, selected projects, personal projects, side projects, selected work, portfolio, المشاريع, مشاريع, مشاريع مختارة, أعمال مختارة, معرض الأعمال, أبرز المشاريع',
  certificates:
    'certifications, certificates, certifications and licenses, licenses, courses, training, professional development, الشهادات, الشهادات المهنية, الدورات, الدورات التدريبية, التدريب, الشهادات والدورات, الرخص المهنية',
  languages: 'languages, language skills, اللغات, لغات',
  awards:
    'awards, honors, honours, honors and awards, awards and honors, achievements, الجوائز, الإنجازات, جوائز, التكريم, الجوائز والتكريم',
  publications:
    'publications, papers, talks, speaking, publications and talks, المنشورات, الأبحاث, الأبحاث المنشورة, المشاركات',
  volunteering:
    'volunteering, volunteer work, volunteer experience, community, العمل التطوعي, التطوع, الأعمال التطوعية',
  interests:
    'interests, hobbies, hobbies and interests, outside work, activities, الاهتمامات, الهوايات, خارج العمل, الأنشطة',
  references: 'references, referees, المراجع, المعرفون',
};

export const headings: ReadonlyMap<string, string> = new Map(
  Object.entries(names).flatMap(([section, list]) =>
    list.split(',').map((name) => [normalise(name.trim()), section] as const),
  ),
);
