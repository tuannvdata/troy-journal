export type Lang = 'vi' | 'en';
export const dict = {
  vi: {
    brand: 'Troy · Development Journal', title: 'Hành trình xây dựng Troy',
    inProgress: 'Đang làm', plansDone: 'Plan hoàn thành', tests: 'Test đạt', modules: 'Thành phần',
    moduleUnit: 'module', days: 'Ngày phát triển', dayUnit: 'ngày', map: 'Bản đồ tiến trình',
    activity: 'Hoạt động phát triển · 12 tháng', less: 'Ít', more: 'Nhiều', commitUnit: 'commit',
    testsOverTime: 'Số test đạt theo thời gian', testsUnit: 'test đạt',
    commitsPerDay: 'Commit mỗi ngày · 30 ngày', today: 'hôm nay',
    journal: 'Nhật ký', milestones: 'Mốc tự động', notTranslated: 'chưa dịch', back: '← Về trang chính',
    updated: 'Cập nhật', date: 'Ngày', value: 'Giá trị',
  },
  en: {
    brand: 'Troy · Development Journal', title: 'Building Troy',
    inProgress: 'In progress', plansDone: 'Plans done', tests: 'Tests passing', modules: 'Components',
    moduleUnit: 'modules', days: 'Days building', dayUnit: 'days', map: 'Progress map',
    activity: 'Development activity · 12 months', less: 'Less', more: 'More', commitUnit: 'commits',
    testsOverTime: 'Passing tests over time', testsUnit: 'tests passing',
    commitsPerDay: 'Commits per day · 30 days', today: 'today',
    journal: 'Journal', milestones: 'Auto milestones', notTranslated: 'not translated yet', back: '← Back to home',
    updated: 'Updated', date: 'Date', value: 'Value',
  },
} as const;
export type Key = keyof typeof dict.vi;
export const t = (lang: Lang, key: Key): string => dict[lang][key];
export const href = (lang: Lang, path: string) => (lang === 'vi' ? '' : '/en') + '/' + path.replace(/^\//, '');
export const locale = (lang: Lang) => (lang === 'vi' ? 'vi-VN' : 'en-US');
